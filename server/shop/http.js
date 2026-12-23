// Utilidades comunes de los endpoints de la tienda.
import { dbConfigured, ShopError } from './db.js';

export const host = (req) => String(req.headers['x-forwarded-host'] || req.headers.host || '');
export const siteUrl = (req) => `${process.env.SHOP_DEV ? 'http' : 'https'}://${host(req)}`;

export function readBody(req) {
  // Exigir JSON obliga al navegador a pedir permiso (CORS) a otras webs.
  if (!String(req.headers['content-type'] || '').startsWith('application/json')) {
    throw new ShopError('content-type', 'Petición no válida.', 415);
  }
  let origin = '';
  try {
    origin = new URL(req.headers.origin).host;
  } catch {
    // sin cabecera Origin válida
  }
  if (origin !== host(req)) throw new ShopError('origin', 'Petición no permitida.', 403);
  const b = typeof req.body === 'string' ? JSON.parse(req.body) : req.body;
  if (!b || typeof b !== 'object') throw new ShopError('body', 'Petición no válida.');
  return b;
}

export async function handle(req, res, fn) {
  try {
    if (!dbConfigured()) throw new ShopError('not-configured', 'Falta conectar la base de datos de la tienda.', 503);
    await fn();
  } catch (e) {
    res.setHeader('Cache-Control', 'no-store');
    if (e instanceof ShopError) return res.status(e.status).json({ error: e.code, message: e.message, ...e.extra });
    console.error('[shop]', req.method, req.url?.split('?')[0], e);
    return res.status(500).json({ error: 'server', message: 'Ha fallado el servidor. Inténtalo de nuevo en unos segundos.' });
  }
  return undefined;
}
