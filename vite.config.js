import { defineConfig } from 'vite';
import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import react from '@vitejs/plugin-react';
import Sitemap from 'vite-plugin-sitemap';
import shopDevApi from './server/shop/dev.js';

const SITE_URL = 'https://toromac.com';
const __dirname = dirname(fileURLToPath(import.meta.url));
const productsData = JSON.parse(readFileSync(join(__dirname, 'src/data/products/products.json'), 'utf8'));

const STATIC_ROUTES = [
  '/productos',
  '/compania',
  '/novedades',
  '/contacto',
  '/presupuesto',
  '/en',
  '/en/products',
  '/en/company',
  '/en/news',
  '/en/contact',
  '/en/quote',
];

const PRODUCT_ROUTES_ES = productsData.map((p) => `/productos/${p.slug?.es || p.id}`);
const PRODUCT_ROUTES_EN = productsData.map((p) => `/en/products/${p.slug?.en || p.id}`);

// Lee los artículos (objetos bilingues) y genera sus rutas en ambos idiomas.
function readArticles() {
  const out = [];
  for (const sub of ['es', 'en']) {
    const dir = join(__dirname, 'src', 'data', 'articles', sub);
    let files = [];
    try {
      files = readdirSync(dir).filter((f) => f.endsWith('.json'));
    } catch {
      continue;
    }
    for (const f of files) {
      try {
        const a = JSON.parse(readFileSync(join(dir, f), 'utf8'));
        if (a?.id) out.push(a);
      } catch {
        // ignorar JSON inválido en build de sitemap
      }
    }
  }
  // dedupe por id
  const byId = new Map();
  for (const a of out) if (!byId.has(a.id)) byId.set(a.id, a);
  return [...byId.values()];
}

const ARTICLES = readArticles();
const ARTICLE_ROUTES_ES = ARTICLES.map((a) => `/novedades/${a.slug?.es || a.id}`);
const ARTICLE_ROUTES_EN = ARTICLES.map((a) => `/en/news/${a.slug?.en || a.id}`);

// Fechas reales por URL: los articulos usan updatedAt/publishedAt; el resto, la
// fecha del ultimo build (un lastmod identico en todas las URLs no aporta senal).
const BUILD_DATE = new Date();
const LASTMOD = { '/': BUILD_DATE };
for (const a of ARTICLES) {
  const d = new Date(a.updatedAt || a.publishedAt || BUILD_DATE);
  LASTMOD[`/novedades/${a.slug?.es || a.id}`] = d;
  LASTMOD[`/en/news/${a.slug?.en || a.id}`] = d;
}

// Prioridad por tipo de pagina: home > listados > fichas de producto > articulos.
const PRIORITY = { '/': 1.0, '/en': 0.9 };
for (const r of STATIC_ROUTES) PRIORITY[r] = 0.8;
for (const r of [...PRODUCT_ROUTES_ES, ...PRODUCT_ROUTES_EN]) PRIORITY[r] = 0.7;
for (const r of [...ARTICLE_ROUTES_ES, ...ARTICLE_ROUTES_EN]) PRIORITY[r] = 0.6;

const ALL_ROUTES = [
  ...STATIC_ROUTES,
  ...PRODUCT_ROUTES_ES,
  ...PRODUCT_ROUTES_EN,
  ...ARTICLE_ROUTES_ES,
  ...ARTICLE_ROUTES_EN,
];

// Modulo virtual con los metadatos de todos los articulos (sin `content` ni
// `faq`). Los listados y la home solo necesitan esto; el cuerpo de cada
// articulo se carga bajo demanda (useArticles.loadArticle), asi el bundle no
// crece con cada articulo que publica el Writer.
function articlesIndex() {
  const ID = 'virtual:articles-index';
  const RESOLVED = '\0' + ID;
  const words = (blocks = []) => {
    let n = 0;
    for (const b of blocks) {
      if (b.text) n += b.text.split(/\s+/).length;
      if (Array.isArray(b.items)) n += b.items.join(' ').split(/\s+/).length;
      if (Array.isArray(b.rows)) n += b.rows.flat().join(' ').split(/\s+/).length;
    }
    return n;
  };
  return {
    name: 'toromac-articles-index',
    resolveId: (id) => (id === ID ? RESOLVED : null),
    load(id) {
      if (id !== RESOLVED) return null;
      const byId = new Map();
      for (const sub of ['es', 'en']) {
        const dir = join(__dirname, 'src', 'data', 'articles', sub);
        let files = [];
        try {
          files = readdirSync(dir).filter((f) => f.endsWith('.json'));
        } catch {
          continue;
        }
        for (const f of files) {
          const file = join(dir, f);
          this.addWatchFile(file);
          try {
            const a = JSON.parse(readFileSync(file, 'utf8'));
            if (!a?.id || byId.has(a.id)) continue;
            const { content, faq: _faq, ...meta } = a;
            meta.file = `${sub}/${f}`;
            meta.readingMinutes = {
              es: Math.max(1, Math.round(words(content?.es) / 200)),
              en: Math.max(1, Math.round(words(content?.en || content?.es) / 200)),
            };
            byId.set(a.id, meta);
          } catch {
            // JSON invalido: se ignora
          }
        }
      }
      return `export default ${JSON.stringify([...byId.values()])};`;
    },
  };
}

export default defineConfig({
  plugins: [
    react(),
    articlesIndex(),
    shopDevApi(),
    Sitemap({
      hostname: SITE_URL,
      dynamicRoutes: ALL_ROUTES,
      readable: true,
      changefreq: 'weekly',
      priority: PRIORITY,
      lastmod: LASTMOD,
      // robots.txt propio en public/ (bloquea /api/). Sin esto el plugin lo
      // sobrescribe con uno generico que deja /api/ abierto.
      generateRobotsTxt: false,
    }),
  ],
  server: {
    port: 5173,
    open: false,
    // Compilar con el servidor abierto lo tumbaba en Windows (EBUSY).
    watch: { ignored: ['**/dist-ssr/**', '**/fotos por producto/**'] },
  },
  build: {
    target: 'es2020',
    sourcemap: false,
    cssCodeSplit: true,
    rollupOptions: {
      output: {
        // Librerias en su propio chunk: cambian poco y quedan en cache entre
        // despliegues (cada articulo nuevo solo invalida el chunk de la app).
        manualChunks(id) {
          if (id.includes('node_modules')) return 'vendor';
        },
      },
    },
  },
});
