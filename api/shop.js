// API pública de la tienda.
// GET  /api/shop?rev=N  -> catálogo, stock y configuración ({ same: true } si no hay cambios)
// POST /api/shop        -> crear pedido (bloqueado mientras los pedidos estén cerrados)
import { shopPath } from '../src/shop/paths.js';
import { clientIp } from '../server/shop/auth.js';
import { allow, ShopError } from '../server/shop/db.js';
import { handle, readBody, siteUrl } from '../server/shop/http.js';
import { createWebOrder } from '../server/shop/orders.js';
import { publicCatalog } from '../server/shop/store.js';

export default function handler(req, res) {
  return handle(req, res, async () => {
    if (req.method === 'GET') {
      const data = await publicCatalog(req.query?.rev);
      // 2 s en la CDN: protege la base de datos sin que se note al guardar.
      res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=2');
      return res.status(200).json(data);
    }
    if (req.method !== 'POST') {
      res.setHeader('Allow', 'GET, POST');
      throw new ShopError('method', 'Método no permitido.', 405);
    }
    const body = readBody(req);
    if (JSON.stringify(body).length > 50000) throw new ShopError('size', 'Petición demasiado grande.', 413);
    if (body.website) return res.status(200).json({ number: '' }); // trampa para bots
    if (!(await allow(`order:${clientIp(req)}`, 20, 3600))) {
      throw new ShopError('rate', 'Demasiados pedidos seguidos. Espera un poco o llámanos.', 429);
    }
    const lang = body.lang === 'en' ? 'en' : 'es';
    const out = await createWebOrder(body, { siteUrl: siteUrl(req), returnPath: shopPath.checkout(lang) });
    res.setHeader('Cache-Control', 'no-store');
    return res.status(200).json(out);
  });
}
