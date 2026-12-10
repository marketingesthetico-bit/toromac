import ARTICLES_INDEX from 'virtual:articles-index';
import { getCategoryLabel } from './useProducts';

// Metadatos de todos los articulos (titulo, slug, fechas, imagen, SEO...) sin
// el cuerpo. Los genera el plugin `articlesIndex` de vite.config.js a partir de
// src/data/articles/{es,en}/*.json, deduplicando por `id` (n8n escribe el mismo
// articulo bilingue en ambas carpetas, ver api/publish-article.js).
const ARTICLES = [...ARTICLES_INDEX].sort(
  (a, b) => new Date(b.publishedAt || 0) - new Date(a.publishedAt || 0)
);

// El cuerpo (`content`, `faq`) de cada articulo va en su propio chunk y se
// carga bajo demanda.
const loaders = import.meta.glob('../data/articles/*/*.json', { import: 'default' });
const cache = new Map();

export function getAllArticles() {
  return ARTICLES;
}

export function getLatestArticles(limit = 3) {
  return ARTICLES.slice(0, limit);
}

export function getArticlesByCategory(categoryId) {
  if (!categoryId) return ARTICLES;
  return ARTICLES.filter((a) => a.category === categoryId);
}

export function getArticleBySlug(slug, lang = 'es') {
  return ARTICLES.find((a) => a.slug?.[lang] === slug || a.id === slug);
}

// Articulo completo si ya esta cargado (sincrono, para render e hidratacion).
export function getLoadedArticle(id) {
  return cache.get(id) || null;
}

// Carga el articulo completo. Devuelve null si el slug no existe.
export async function loadArticle(slug, lang = 'es') {
  const meta = getArticleBySlug(slug, lang);
  if (!meta) return null;
  if (cache.has(meta.id)) return cache.get(meta.id);
  const load = loaders[`../data/articles/${meta.file}`];
  if (!load) return null;
  const full = await load();
  cache.set(meta.id, full);
  return full;
}

// Precarga el articulo de una ruta de detalle antes de renderizar/hidratar,
// para que el HTML prerenderizado y el primer render del cliente coincidan.
export function preloadForPath(pathname) {
  const m = /^\/(novedades|en\/news)\/([^/]+)\/?$/.exec(pathname || '');
  if (!m) return Promise.resolve(null);
  return loadArticle(decodeURIComponent(m[2]), m[1] === 'novedades' ? 'es' : 'en').catch(() => null);
}

export function getRelatedArticles(article, _lang = 'es', limit = 3) {
  if (!article) return [];
  const sameCategory = ARTICLES.filter(
    (a) => a.id !== article.id && a.category === article.category
  );
  const pool = sameCategory.length >= limit
    ? sameCategory
    : [...sameCategory, ...ARTICLES.filter((a) => a.id !== article.id && a.category !== article.category)];
  return pool.slice(0, limit);
}

// Categorias presentes en al menos un articulo, en el orden de la taxonomia
// de producto (reutilizamos las mismas categorias).
const CATEGORY_ORDER = [
  'elevacion-transporte',
  'recambios-cangilones',
  'procesado',
  'dosificacion',
  'otros',
];

export function getArticleCategories() {
  const present = new Set(ARTICLES.map((a) => a.category).filter(Boolean));
  return CATEGORY_ORDER.filter((id) => present.has(id));
}

export { getCategoryLabel };

// Lectura estimada en minutos (precalculada en el indice de articulos).
export function getReadingMinutes(article, lang = 'es') {
  return article?.readingMinutes?.[lang] || article?.readingMinutes?.es || 1;
}
