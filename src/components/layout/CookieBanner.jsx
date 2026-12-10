import { useEffect, useId, useState } from 'react';
import { Link } from 'react-router-dom';
import { useLang } from '../../hooks/useLang';
import { getConsent, setConsent, onConsentEvent } from '../../utils/consent';
import { analyticsConfigured } from '../../utils/analytics';

// Banner de consentimiento de cookies (criterios de la guia AEPD 2023):
// - Aparece en la primera visita, antes de cargar nada no esencial.
// - "Rechazar" y "Aceptar" en la primera capa, con el mismo peso visual.
// - "Configurar" permite elegir por categoria; analiticas desactivadas por defecto.
// - Reabrible desde "Configurar cookies" en el footer.
// Se monta solo en cliente (estado inicial oculto) para no romper la
// hidratacion del HTML prerenderizado.

const TEXT = {
  es: {
    title: 'Cookies en toromac.com',
    body: 'Usamos cookies de analítica (Google Analytics) para medir de forma agregada el uso del sitio, solo si lo aceptas. Las técnicas, necesarias para que la web funcione, no requieren consentimiento.',
    policy: 'Política de cookies',
    reject: 'Rechazar',
    accept: 'Aceptar',
    settings: 'Configurar',
    save: 'Guardar selección',
    necessary: 'Técnicas',
    necessaryDesc: 'Imprescindibles para el funcionamiento del sitio y para recordar esta elección. Siempre activas.',
    analytics: 'Analíticas',
    analyticsDesc: 'Google Analytics 4: páginas visitadas y origen de las visitas, con IP anonimizada. Cookies _ga y _ga_*, hasta 2 años.',
    alwaysOn: 'Siempre activas',
  },
  en: {
    title: 'Cookies on toromac.com',
    body: 'We use analytics cookies (Google Analytics) to measure site usage in aggregate, only if you accept. Technical cookies, needed for the site to work, do not require consent.',
    policy: 'Cookie policy',
    reject: 'Reject',
    accept: 'Accept',
    settings: 'Settings',
    save: 'Save selection',
    necessary: 'Technical',
    necessaryDesc: 'Required for the site to work and to remember this choice. Always on.',
    analytics: 'Analytics',
    analyticsDesc: 'Google Analytics 4: pages visited and traffic sources, with IP anonymisation. Cookies _ga and _ga_*, up to 2 years.',
    alwaysOn: 'Always on',
  },
};

const btn =
  'inline-flex items-center justify-center rounded-lg px-5 py-2.5 text-sm font-medium font-heading transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-toro-blue/40';
// Aceptar y Rechazar comparten estilo: ninguna opcion se destaca sobre la otra.
const choiceBtn = `${btn} bg-toro-blue text-white hover:bg-toro-blue-light`;
const ghostBtn = `${btn} border border-toro-black/15 text-toro-black hover:border-toro-black/40`;

export default function CookieBanner() {
  const { lang, isEn } = useLang();
  const t = TEXT[lang] || TEXT.es;
  const titleId = useId();
  const [open, setOpen] = useState(false);
  const [detail, setDetail] = useState(false);
  const [analytics, setAnalytics] = useState(false);

  useEffect(() => {
    if (!analyticsConfigured()) return undefined;
    if (!getConsent()) setOpen(true);
    return onConsentEvent((e) => {
      if (e.type === 'open') {
        setAnalytics(!!getConsent()?.analytics);
        setDetail(true);
        setOpen(true);
      }
    });
  }, []);

  if (!open) return null;

  const choose = (value) => {
    setConsent({ analytics: value });
    setOpen(false);
    setDetail(false);
  };

  return (
    <div
      role="dialog"
      aria-modal="false"
      aria-labelledby={titleId}
      className="fixed inset-x-0 bottom-0 z-[60] p-3 sm:p-5"
    >
      <div className="mx-auto max-w-3xl rounded-xl border border-toro-black/10 bg-white p-5 shadow-2xl sm:p-6">
        <p id={titleId} className="font-heading text-base font-bold text-toro-black">
          {t.title}
        </p>
        <p className="mt-2 text-sm leading-relaxed text-toro-gray-mid">
          {t.body}{' '}
          <Link
            to={isEn ? '/en/cookies' : '/politica-cookies'}
            className="underline hover:text-toro-blue"
          >
            {t.policy}
          </Link>
          .
        </p>

        {detail && (
          <div className="mt-4 divide-y divide-toro-black/10 rounded-lg border border-toro-black/10">
            <div className="flex items-start justify-between gap-4 p-4">
              <div>
                <p className="text-sm font-semibold text-toro-black">{t.necessary}</p>
                <p className="mt-1 text-xs leading-relaxed text-toro-gray-mid">{t.necessaryDesc}</p>
              </div>
              <span className="shrink-0 text-xs font-medium text-toro-gray-mid">{t.alwaysOn}</span>
            </div>
            <label className="flex cursor-pointer items-start justify-between gap-4 p-4">
              <span>
                <span className="block text-sm font-semibold text-toro-black">{t.analytics}</span>
                <span className="mt-1 block text-xs leading-relaxed text-toro-gray-mid">{t.analyticsDesc}</span>
              </span>
              <input
                type="checkbox"
                checked={analytics}
                onChange={(e) => setAnalytics(e.target.checked)}
                className="mt-1 h-5 w-5 shrink-0 accent-toro-blue"
              />
            </label>
          </div>
        )}

        <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-end">
          {detail ? (
            <button type="button" className={ghostBtn} onClick={() => choose(analytics)}>
              {t.save}
            </button>
          ) : (
            <button type="button" className={ghostBtn} onClick={() => setDetail(true)}>
              {t.settings}
            </button>
          )}
          <button type="button" className={choiceBtn} onClick={() => choose(false)}>
            {t.reject}
          </button>
          <button type="button" className={choiceBtn} onClick={() => choose(true)}>
            {t.accept}
          </button>
        </div>
      </div>
    </div>
  );
}
