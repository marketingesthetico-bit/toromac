// Plugin de Vite: sirve la API de la tienda en local (`npm run dev` y
// `npm run preview`) con una base PGlite en la carpeta temporal del sistema
// (dentro del proyecto, en un disco lento, no llega a arrancar; borrar la
// carpeta la reinicia). No envía emails: el código de acceso y los avisos se
// escriben en la consola del servidor.
import { existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const ROUTES = {
  '/api/shop': () => import('../../api/shop.js'),
  '/api/shop-admin': () => import('../../api/shop-admin.js'),
  '/api/shop-image': () => import('../../api/shop-image.js'),
};

let started = null;
async function start() {
  process.env.SHOP_DEV = '1';
  process.env.ADMIN_EMAILS ||= 'admin@toromac.test';
  const [{ PGlite }, db, mail] = await Promise.all([import('@electric-sql/pglite'), import('./db.js'), import('./mail.js')]);
  const lite = await PGlite.create(process.env.SHOP_DEV_DB || join(tmpdir(), 'toromac-shop-dev'));
  db.setDriver({
    query: (t, p) => lite.query(t, p),
    tx: (fn) => lite.transaction((tx) => fn((t, p) => tx.query(t, p))),
  });
  mail.setMailer(async (m) => console.log(`[shop-dev] EMAIL a ${m.to}: ${m.subject}`));
}

function middleware(server) {
  server.middlewares.use(async (req, res, next) => {
    const url = new URL(req.url, 'http://localhost');
    const route = ROUTES[url.pathname];
    if (!route) return next();
    try {
      await (started ||= start());
      const chunks = [];
      for await (const c of req) chunks.push(c);
      const raw = Buffer.concat(chunks).toString();
      req.query = Object.fromEntries(url.searchParams);
      try {
        req.body = raw ? JSON.parse(raw) : undefined;
      } catch {
        req.body = raw;
      }
      res.status = (c) => {
        res.statusCode = c;
        return res;
      };
      res.json = (o) => {
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.end(JSON.stringify(o));
      };
      res.send = (b) => res.end(b);
      await (await route()).default(req, res);
    } catch (e) {
      console.error('[shop-dev]', e);
      res.statusCode = 500;
      res.end('{}');
    }
    return undefined;
  });
}

// `npm run preview` sirve dist/ como Vercel (cleanUrls + rewrites): sin esto
// devolvería la portada en todas las rutas y la hidratación fallaría.
const SHELL = /^\/admin(\/|$)|^\/(tienda-preview-k7q3m\/producto|en\/shop-preview-k7q3m\/product)\/[^/]+$/;
function likeVercel(server) {
  middleware(server);
  const dist = join(server.config.root, server.config.build.outDir);
  server.middlewares.use((req, _res, next) => {
    const { pathname, search } = new URL(req.url, 'http://localhost');
    const page = pathname.replace(/\/$/, '');
    if (page && !/\.\w+$/.test(page)) {
      const file = existsSync(join(dist, `${page}.html`)) ? page : SHELL.test(page) ? '/app-shell' : '/404';
      req.url = `${file}.html${search}`;
    }
    next();
  });
}

export default function shopDevApi() {
  return { name: 'toromac-shop-dev-api', configureServer: middleware, configurePreviewServer: likeVercel };
}
