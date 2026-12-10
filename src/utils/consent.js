// Consentimiento de cookies (LSSI art. 22.2 + RGPD, guía AEPD de cookies).
// - Nada no esencial se carga antes de que el usuario elija.
// - La elección se guarda en localStorage (no es una cookie) durante 12 meses;
//   al caducar o cambiar CONSENT_VERSION se vuelve a preguntar.
// - El usuario puede cambiar su elección en cualquier momento (enlace
//   "Configurar cookies" del footer -> openConsentSettings()).

const KEY = 'toromac-consent';
export const CONSENT_VERSION = 1;
const MAX_AGE_MS = 365 * 24 * 60 * 60 * 1000;

const listeners = new Set();

export function getConsent() {
  if (typeof window === 'undefined') return null;
  try {
    const c = JSON.parse(window.localStorage.getItem(KEY) || 'null');
    if (!c || c.v !== CONSENT_VERSION || Date.now() - c.ts > MAX_AGE_MS) return null;
    return c;
  } catch {
    return null;
  }
}

export function setConsent({ analytics }) {
  const c = { v: CONSENT_VERSION, ts: Date.now(), analytics: !!analytics };
  try {
    window.localStorage.setItem(KEY, JSON.stringify(c));
  } catch {
    // modo privado sin almacenamiento: la eleccion vale solo para esta visita
  }
  listeners.forEach((fn) => fn({ type: 'change', consent: c }));
  return c;
}

export function openConsentSettings() {
  listeners.forEach((fn) => fn({ type: 'open' }));
}

export function onConsentEvent(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}
