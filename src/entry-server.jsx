// Entrada de render en servidor (solo build). scripts/prerender.mjs la usa
// para generar un HTML estatico por ruta: los rastreadores reciben contenido,
// H1, canonical, hreflang y JSON-LD sin tener que ejecutar JavaScript.
import { renderToString } from 'react-dom/server';
import { StaticRouter } from 'react-router-dom/server';
import { HelmetProvider } from 'react-helmet-async';

import i18n from './i18n';
import App from './App';
import { AlternatesProvider } from './hooks/useAlternates';
import { detectLang } from './utils/seo';
import { preloadForPath } from './hooks/useArticles';

export async function render(url) {
  await i18n.changeLanguage(detectLang(url));
  await preloadForPath(url);
  const helmetContext = {};
  const html = renderToString(
    <HelmetProvider context={helmetContext}>
      <StaticRouter location={url}>
        <AlternatesProvider>
          <App />
        </AlternatesProvider>
      </StaticRouter>
    </HelmetProvider>
  );
  return { html, helmet: helmetContext.helmet };
}

// Para scripts/prerender.mjs: rutas de la tienda (vista previa).
export { SHOP_PRODUCTS } from './shop/catalog';
export { shopPath } from './shop/paths';
