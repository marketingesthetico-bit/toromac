// Rutas de la tienda de consumibles (VISTA PREVIA INTERNA).
//
// La tienda vive en una URL no enlazada desde la web, con noindex (meta +
// cabecera X-Robots-Tag en vercel.json) y fuera del sitemap. NO se añade a
// robots.txt a propósito: robots.txt es público y revelaría la ruta.
// Para publicarla: cambiar SHOP_BASE por /tienda y /en/shop, quitar noindex en
// ShopSeo y las cabeceras de vercel.json, y añadir enlaces y rutas al sitemap.

export const SHOP_BASE = {
  es: '/tienda-preview-k7q3m',
  en: '/en/shop-preview-k7q3m',
};

const SEG = {
  es: { product: 'producto', cart: 'carrito', checkout: 'checkout' },
  en: { product: 'product', cart: 'cart', checkout: 'checkout' },
};

export const shopPath = {
  home: (lang) => SHOP_BASE[lang],
  product: (lang, slug) => `${SHOP_BASE[lang]}/${SEG[lang].product}/${slug}`,
  cart: (lang) => `${SHOP_BASE[lang]}/${SEG[lang].cart}`,
  checkout: (lang) => `${SHOP_BASE[lang]}/${SEG[lang].checkout}`,
};

export const SHOP_ROUTES = {
  es: {
    home: SHOP_BASE.es,
    product: `${SHOP_BASE.es}/${SEG.es.product}/:slug`,
    cart: `${SHOP_BASE.es}/${SEG.es.cart}`,
    checkout: `${SHOP_BASE.es}/${SEG.es.checkout}`,
  },
  en: {
    home: SHOP_BASE.en,
    product: `${SHOP_BASE.en}/${SEG.en.product}/:slug`,
    cart: `${SHOP_BASE.en}/${SEG.en.cart}`,
    checkout: `${SHOP_BASE.en}/${SEG.en.checkout}`,
  },
};

// Equivalentes ES <-> EN de las rutas fijas de la tienda (selector de idioma).
export const SHOP_STATIC_MAP = {
  [shopPath.home('es')]: shopPath.home('en'),
  [shopPath.cart('es')]: shopPath.cart('en'),
  [shopPath.checkout('es')]: shopPath.checkout('en'),
};

export function isShopPath(pathname = '') {
  return pathname.startsWith(SHOP_BASE.es) || pathname.startsWith(SHOP_BASE.en);
}
