import { StrictMode } from 'react';
import { createRoot, hydrateRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { HelmetProvider } from 'react-helmet-async';

import './i18n';
import './index.css';
import App from './App';
import { AlternatesProvider } from './hooks/useAlternates';
import { initAnalytics } from './utils/analytics';
import { preloadForPath } from './hooks/useArticles';

if (!window.location.pathname.startsWith('/admin')) initAnalytics();

// En produccion cada ruta llega prerenderizada (scripts/prerender.mjs): se
// hidrata ese HTML. En desarrollo el root llega vacio y se monta de cero.
const container = document.getElementById('root');
const app = (
  <StrictMode>
    <HelmetProvider>
      <BrowserRouter>
        <AlternatesProvider>
          <App />
        </AlternatesProvider>
      </BrowserRouter>
    </HelmetProvider>
  </StrictMode>
);

// En un articulo, su cuerpo se carga antes de hidratar para que el primer
// render del cliente coincida con el HTML prerenderizado.
preloadForPath(window.location.pathname).then(() => {
  // Se hidrata el HTML prerenderizado salvo en la 404 (sirve para cualquier
  // URL) y en URLs con query (?category=, ?product=), cuyo estado inicial no
  // existe en el HTML estatico: ahi se monta la app de cero.
  const canHydrate =
    container.hasChildNodes() && container.dataset.shell !== '404' && !window.location.search;
  if (canHydrate) {
    hydrateRoot(container, app);
  } else {
    container.textContent = '';
    createRoot(container).render(app);
  }
});
