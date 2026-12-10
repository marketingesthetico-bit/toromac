import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';

import es from './locales/es.json';
import en from './locales/en.json';

export const SUPPORTED_LANGS = ['es', 'en'];
export const DEFAULT_LANG = 'es';

export function detectLangFromPath(pathname) {
  if (pathname === '/en' || pathname.startsWith('/en/')) return 'en';
  return 'es';
}

// El idioma lo decide SIEMPRE la URL (ES sin prefijo, EN bajo /en). Antes se
// usaba i18next-browser-languagedetector con orden path > localStorage: en las
// rutas ES (sin prefijo de idioma) ganaba localStorage, y quien habia visitado
// /en veia /compania, /productos... en ingles (contenido distinto a la URL y
// errores de hidratacion con el HTML prerenderizado).
const initialLang =
  typeof window !== 'undefined' ? detectLangFromPath(window.location.pathname) : DEFAULT_LANG;

i18n
  .use(initReactI18next)
  .init({
    lng: initialLang,
    resources: {
      es: { translation: es },
      en: { translation: en },
    },
    fallbackLng: DEFAULT_LANG,
    supportedLngs: SUPPORTED_LANGS,
    nonExplicitSupportedLngs: true,
    interpolation: { escapeValue: false },
    react: { useSuspense: false },
  });

export default i18n;
