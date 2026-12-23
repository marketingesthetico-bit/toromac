// Prerenderizado estatico (SSG) tras `vite build`.
// 1. Compila src/entry-server.jsx en modo SSR (dist-ssr/).
// 2. Renderiza cada ruta del sitio y escribe dist/<ruta>.html con el contenido,
//    el <head> de Helmet (title, meta, canonical, hreflang, JSON-LD) y el bundle
//    del cliente, que hidrata la pagina.
// 3. Genera dist/404.html (noindex) para URLs inexistentes.
// Vercel sirve /productos -> productos.html gracias a cleanUrls (vercel.json).
import { build } from 'vite';
import { readFileSync, writeFileSync, mkdirSync, rmSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dist = join(root, 'dist');
const ssrOut = join(root, 'dist-ssr');

await build({
  root,
  logLevel: 'warn',
  build: { ssr: 'src/entry-server.jsx', outDir: ssrOut, emptyOutDir: true },
});

const { render, SHOP_PRODUCTS, shopPath } = await import(pathToFileURL(join(ssrOut, 'entry-server.js')).href);

// Tienda de consumibles (vista previa, noindex): se prerenderiza para que la URL
// directa responda 200, pero NO entra en el sitemap (vite.config.js).
const shopRoutes = ['es', 'en'].flatMap((l) => [
  shopPath.home(l),
  shopPath.cart(l),
  shopPath.checkout(l),
  ...SHOP_PRODUCTS.map((p) => shopPath.product(l, p.slug[l])),
]);

// Rutas: las mismas que el sitemap (vite.config.js) + la home.
const products = JSON.parse(readFileSync(join(root, 'src/data/products/products.json'), 'utf8'));
const articles = new Map();
for (const sub of ['es', 'en']) {
  for (const f of readdirSync(join(root, 'src/data/articles', sub)).filter((x) => x.endsWith('.json'))) {
    const a = JSON.parse(readFileSync(join(root, 'src/data/articles', sub, f), 'utf8'));
    if (a?.id && !articles.has(a.id)) articles.set(a.id, a);
  }
}
const routes = [
  '/', '/productos', '/compania', '/novedades', '/contacto', '/presupuesto',
  '/en', '/en/products', '/en/company', '/en/news', '/en/contact', '/en/quote',
  // Legales (noindex, fuera del sitemap)
  '/aviso-legal', '/politica-privacidad', '/politica-cookies', '/en/legal', '/en/privacy', '/en/cookies',
  ...shopRoutes,
  ...products.map((p) => `/productos/${p.slug?.es || p.id}`),
  ...products.map((p) => `/en/products/${p.slug?.en || p.id}`),
  ...[...articles.values()].map((a) => `/novedades/${a.slug?.es || a.id}`),
  ...[...articles.values()].map((a) => `/en/news/${a.slug?.en || a.id}`),
];

const template = readFileSync(join(dist, 'index.html'), 'utf8')
  // El <head> de cada ruta lo aporta Helmet: se quitan los valores por defecto.
  .replace(/<title>[\s\S]*?<\/title>\s*/, '')
  .replace(/<meta name="description"[^>]*>\s*/, '')
  .replace(/<meta property="og:type"[^>]*>\s*/, '')
  .replace(/<meta property="og:image"[^>]*>\s*/, '')
  // Sin VITE_GSC_VERIFICATION, Vite deja el placeholder literal: se elimina.
  .replace(/<meta name="google-site-verification" content="%[^"]*%"\s*\/>\s*/, '');

function page(html, helmet, lang) {
  const head = helmet
    ? ['title', 'meta', 'link', 'script'].map((k) => helmet[k].toString()).join('\n    ')
    : '';
  return template
    .replace(/<html lang="[^"]*"/, `<html lang="${lang}"`)
    .replace('</head>', `    ${head}\n  </head>`)
    .replace('<div id="root"></div>', `<div id="root">${html}</div>`);
}

function outFile(route) {
  if (route === '/') return join(dist, 'index.html');
  return join(dist, `${route.slice(1)}.html`);
}

let count = 0;
for (const route of routes) {
  const { html, helmet } = await render(route);
  const lang = route === '/en' || route.startsWith('/en/') ? 'en' : 'es';
  const file = outFile(route);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, page(html, helmet, lang));
  count++;
}

// 404: cualquier ruta inexistente renderiza NotFound (noindex).
const nf = await render('/__404__');
// data-shell="404": el cliente no hidrata este HTML (se sirve para cualquier
// URL inexistente, asi que no coincide con lo que renderizaria React en ella)
// sino que monta la app de cero.
writeFileSync(
  join(dist, '404.html'),
  page(nf.html, nf.helmet, 'es').replace('<div id="root">', '<div id="root" data-shell="404">')
);

// app-shell: HTML sin contenido (noindex) para rutas que solo existen en el
// navegador: /admin y productos creados en el panel tras el último despliegue
// (rewrites en vercel.json).
writeFileSync(
  join(dist, 'app-shell.html'),
  template.replace('</head>', '    <title data-rh="true">Toromac</title>\n    <meta name="robots" content="noindex, nofollow">\n  </head>')
);

rmSync(ssrOut, { recursive: true, force: true });
console.log(`[prerender] ${count} rutas + 404.html`);
