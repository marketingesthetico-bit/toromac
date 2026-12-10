import { useLocation } from 'react-router-dom';
import { detectLang, getAlternatePath, normalizePath } from '../utils/seo';
import { getProductBySlug } from './useProducts';
import { getArticleBySlug } from './useArticles';
import { SHOP_BASE, shopPath } from '../shop/paths';
import { getShopProduct } from '../shop/catalog';

// Ruta equivalente en el otro idioma para fichas de producto y articulos,
// resuelta de forma sincrona a partir de la URL (vale tambien en el
// prerenderizado, donde los efectos de useSetAlternates no se ejecutan).
function dynamicOverrides(pathname) {
  const p = normalizePath(pathname);
  for (const lang of ['es', 'en']) {
    const prefix = shopPath.product(lang, '');
    if (p.startsWith(prefix) && p.startsWith(SHOP_BASE[lang])) {
      const prod = getShopProduct(decodeURIComponent(p.slice(prefix.length)), lang);
      return prod ? { es: shopPath.product('es', prod.slug.es), en: shopPath.product('en', prod.slug.en) } : {};
    }
  }
  const m = /^\/(productos|en\/products|novedades|en\/news)\/([^/]+)$/.exec(p);
  if (!m) return {};
  const lang = m[1].startsWith('en') ? 'en' : 'es';
  const slug = decodeURIComponent(m[2]);
  if (m[1] === 'productos' || m[1] === 'en/products') {
    const prod = getProductBySlug(slug, lang);
    return prod ? { es: `/productos/${prod.slug.es}`, en: `/en/products/${prod.slug.en}` } : {};
  }
  const art = getArticleBySlug(slug, lang);
  return art ? { es: `/novedades/${art.slug.es}`, en: `/en/news/${art.slug.en}` } : {};
}

export function useLang() {
  const { pathname } = useLocation();
  const lang = detectLang(pathname);
  const isEs = lang === 'es';
  const isEn = lang === 'en';
  const home = isEn ? '/en' : '/';
  return { lang, isEs, isEn, home, pathname };
}

export function useAlternatePath(overrides = {}) {
  const { pathname } = useLocation();
  const o = overrides?.es && overrides?.en ? overrides : dynamicOverrides(pathname);
  return getAlternatePath(pathname, o);
}
