// Destinatarios del formulario de contacto (api/contact.js).
//
// - `to`: CONTACT_EMAIL (obligatoria). Lista separada por comas.
// - `cc`: copia interna. CONTACT_EMAIL_CC (lista separada por comas); si no
//   esta definida se usa DEFAULT_CONTACT_CC. Definida pero vacia = sin copia.
//
// Las direcciones de `cc` que ya estan en `to` se descartan para que nadie
// reciba el mismo mensaje dos veces (comparacion sin distinguir mayusculas).

export const DEFAULT_CONTACT_CC = 'jtoro@marobera.com';

function parseList(value) {
  return String(value ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
}

export function resolveContactRecipients(env = process.env) {
  const to = parseList(env.CONTACT_EMAIL);
  const toLower = new Set(to.map((a) => a.toLowerCase()));
  const ccRaw = env.CONTACT_EMAIL_CC === undefined ? DEFAULT_CONTACT_CC : env.CONTACT_EMAIL_CC;
  const cc = parseList(ccRaw).filter((a) => !toLower.has(a.toLowerCase()));
  return { to, cc };
}
