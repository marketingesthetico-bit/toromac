// GA4 condicionado al consentimiento (src/utils/consent.js).
// - Sin VITE_GA_ID no se carga nada.
// - Con VITE_GA_ID, gtag.js solo se descarga si el usuario ha aceptado las
//   cookies analiticas. Antes de eso no hay peticiones a Google ni cookies _ga.
// - Si retira el consentimiento: Consent Mode -> denied, GA desactivado y se
//   borran las cookies _ga del dominio.
import { getConsent, onConsentEvent } from './consent';

const GA_ID = import.meta.env.VITE_GA_ID;
const enabled = () => !!GA_ID && GA_ID.startsWith('G-') && typeof window !== 'undefined';

function loadGa() {
  if (window.__gaInited) {
    window[`ga-disable-${GA_ID}`] = false;
    window.gtag('consent', 'update', { analytics_storage: 'granted' });
    return;
  }
  window.__gaInited = true;
  window.dataLayer = window.dataLayer || [];
  function gtag() {
    window.dataLayer.push(arguments);
  }
  window.gtag = gtag;
  // Consent Mode v2: publicidad siempre denegada (el sitio no la usa).
  gtag('consent', 'default', {
    analytics_storage: 'granted',
    ad_storage: 'denied',
    ad_user_data: 'denied',
    ad_personalization: 'denied',
  });
  gtag('js', new Date());
  gtag('config', GA_ID, {
    anonymize_ip: true,
    send_page_view: false, // Lo dispara trackPageview() en cada cambio de ruta.
  });
  const s = document.createElement('script');
  s.async = true;
  s.src = `https://www.googletagmanager.com/gtag/js?id=${GA_ID}`;
  document.head.appendChild(s);
}

function disableGa() {
  if (!window.__gaInited) return;
  window[`ga-disable-${GA_ID}`] = true;
  window.gtag('consent', 'update', { analytics_storage: 'denied' });
  const host = window.location.hostname;
  const domains = ['', host, `.${host}`, `.${host.replace(/^www\./, '')}`];
  for (const name of document.cookie.split(';').map((c) => c.split('=')[0].trim())) {
    if (name === '_ga' || name.startsWith('_ga_') || name === '_gid') {
      for (const d of domains) {
        document.cookie = `${name}=; Max-Age=0; path=/${d ? `; domain=${d}` : ''}`;
      }
    }
  }
}

export function initAnalytics() {
  if (!enabled()) return;
  if (getConsent()?.analytics) loadGa();
  onConsentEvent((e) => {
    if (e.type !== 'change') return;
    if (e.consent.analytics) {
      loadGa();
      trackPageview(window.location.pathname);
    } else {
      disableGa();
    }
  });
}

// Indica si hay algo que pedir: sin GA configurado el sitio no usa cookies y
// no hace falta banner.
export function analyticsConfigured() {
  return !!GA_ID && GA_ID.startsWith('G-');
}

// Llamar en cada cambio de ruta del SPA.
export function trackPageview(path) {
  if (!enabled() || !window.gtag || !getConsent()?.analytics) return;
  window.gtag('event', 'page_view', {
    page_path: path,
    page_location: window.location.href,
    page_title: document.title,
  });
}
