// Endpoint protegido que recibe artículos generados por n8n y los publica
// haciendo commit a GitHub vía la GitHub API. Vercel detecta el push y lanza
// build automático, dejando el artículo en producción.
//
// Contrato: POST con header `Authorization: Bearer <PUBLISH_SECRET>` y body
//   { "articleEs": { ...articulo bilingue... }, "articleEn": { ...articulo bilingue... } }
// Cada articulo se escribe en src/data/articles/es/<slug-es>.json y
// src/data/articles/en/<slug-en>.json. El hook useArticles deduplica por `id`.

import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const config = { runtime: 'nodejs' };

// Slugs retirados con redirect 301 en vercel.json: publicar ahí dejaría el
// artículo inaccesible (el redirect gana). Se leen en arranque.
const __dirname = path.dirname(fileURLToPath(import.meta.url));
let REDIRECTED = new Set();
try {
  const vercel = JSON.parse(readFileSync(path.join(__dirname, '..', 'vercel.json'), 'utf8'));
  REDIRECTED = new Set((vercel.redirects || []).map((r) => r.source.replace(/\/$/, '')));
} catch {
  // sin vercel.json no hay redirects que comprobar
}

// Catálogo: fuente de verdad de la categoría y la foto de cada producto.
const PRODUCTS = new Map(
  JSON.parse(
    readFileSync(path.join(__dirname, '..', 'src', 'data', 'products', 'products.json'), 'utf8')
  ).map((p) => [p.id, p])
);

// La categoría y la imagen se toman de la ficha del producto relacionado, no de
// lo que envíe el Writer (asigna una categoría por defecto y supone .jpg).
function withProductData(article) {
  const product = PRODUCTS.get(article.relatedProduct);
  if (!product) return article;
  return { ...article, category: product.category, heroImage: product.image || article.heroImage };
}

const GITHUB_API = 'https://api.github.com';

function slugSafe(value) {
  return String(value || '')
    .toLowerCase()
    .replace(/[^a-z0-9-]/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
}

function ghHeaders(token) {
  return {
    Authorization: `Bearer ${token}`,
    Accept: 'application/vnd.github+json',
    'Content-Type': 'application/json',
    'User-Agent': 'toromac-publish-article',
  };
}

// Devuelve el sha del archivo si existe en main, o null.
async function getSha({ repo, token, path: filePath }) {
  const res = await fetch(`${GITHUB_API}/repos/${repo}/contents/${filePath}`, { headers: ghHeaders(token) });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`GitHub GET ${filePath} failed: ${res.status}`);
  return (await res.json()).sha;
}

async function putFile({ repo, token, path: filePath, contentObj, message, sha }) {
  const url = `${GITHUB_API}/repos/${repo}/contents/${filePath}`;
  const headers = ghHeaders(token);

  const content = Buffer.from(JSON.stringify(contentObj, null, 2) + '\n', 'utf8').toString('base64');
  const res = await fetch(url, {
    method: 'PUT',
    headers,
    body: JSON.stringify({ message, content, sha }),
  });

  if (!res.ok) {
    const detail = await res.text();
    throw new Error(`GitHub PUT ${filePath} failed: ${res.status} ${detail}`);
  }
  return res.json();
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ ok: false, error: 'method-not-allowed' });
  }

  // Autenticación Bearer.
  const auth = req.headers.authorization || '';
  const expected = `Bearer ${process.env.PUBLISH_SECRET || ''}`;
  if (!process.env.PUBLISH_SECRET || auth !== expected) {
    return res.status(401).json({ ok: false, error: 'unauthorized' });
  }

  if (!process.env.GITHUB_TOKEN || !process.env.GITHUB_REPO) {
    console.error('[api/publish-article] missing env: GITHUB_TOKEN or GITHUB_REPO');
    return res.status(500).json({ ok: false, error: 'config' });
  }

  let body = req.body;
  if (typeof body === 'string') {
    try { body = JSON.parse(body); } catch { body = {}; }
  }

  const { articleEs, articleEn } = body || {};
  if (!articleEs || !articleEn) {
    return res.status(400).json({ ok: false, error: 'missing-articles' });
  }

  const slugEs = slugSafe(articleEs.slug?.es || articleEs.id);
  const slugEn = slugSafe(articleEn.slug?.en || articleEn.id);
  if (!slugEs || !slugEn) {
    return res.status(400).json({ ok: false, error: 'invalid-slug' });
  }

  if (REDIRECTED.has(`/novedades/${slugEs}`) || REDIRECTED.has(`/en/news/${slugEn}`)) {
    return res.status(409).json({ ok: false, error: 'slug-redirected', slugEs, slugEn });
  }

  const repo = process.env.GITHUB_REPO;
  const token = process.env.GITHUB_TOKEN;
  const pathEs = `src/data/articles/es/${slugEs}.json`;
  const pathEn = `src/data/articles/en/${slugEn}.json`;
  // Sobrescribir un artículo existente solo si se pide explícitamente. Sin esta
  // guarda, un Writer que repite keyword reescribe el mismo archivo en bucle.
  const overwrite = body.overwrite === true;

  try {
    const [shaEs, shaEn] = await Promise.all([
      getSha({ repo, token, path: pathEs }),
      getSha({ repo, token, path: pathEn }),
    ]);
    if ((shaEs || shaEn) && !overwrite) {
      return res.status(409).json({ ok: false, error: 'already-exists', slugEs, slugEn });
    }

    await putFile({
      repo,
      token,
      path: pathEs,
      contentObj: withProductData(articleEs),
      message: `Publica artículo ES: ${slugEs}`,
      sha: shaEs || undefined,
    });
    await putFile({
      repo,
      token,
      path: pathEn,
      contentObj: withProductData(articleEn),
      message: `Publica artículo EN: ${slugEn}`,
      sha: shaEn || undefined,
    });

    return res.status(200).json({
      ok: true,
      urlEs: `https://toromac.com/novedades/${slugEs}`,
      urlEn: `https://toromac.com/en/news/${slugEn}`,
    });
  } catch (err) {
    console.error('[api/publish-article] error:', err.message);
    return res.status(502).json({ ok: false, error: 'github' });
  }
}
