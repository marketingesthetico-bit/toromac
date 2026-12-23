// API del panel /admin. Todo exige sesión salvo pedir y validar el código.
import { clientIp, currentUser, logout, requestCode, sessionCookie, verifyCode } from '../server/shop/auth.js';
import { ShopError } from '../server/shop/db.js';
import { handle, readBody } from '../server/shop/http.js';
import { createManualOrder, deleteTestOrder, getOrder, listOrders, summary, updateOrder } from '../server/shop/orders.js';
import {
  adjustStock,
  adminCatalog,
  deleteProduct,
  orderProducts,
  patchProduct,
  saveImage,
  saveProduct,
  saveSettings,
  stockHistory,
} from '../server/shop/store.js';

const READ = {
  session: async (_q, user) => ({ user }),
  catalog: () => adminCatalog(),
  summary: () => summary(),
  orders: (q) => listOrders(q),
  order: (q) => getOrder(q.id),
  'stock-history': async (q) => ({ moves: await stockHistory(String(q.id)) }),
};

const WRITE = {
  'product.save': saveProduct,
  'product.patch': patchProduct,
  'product.delete': deleteProduct,
  'products.order': orderProducts,
  'stock.adjust': adjustStock,
  'settings.save': saveSettings,
  'image.upload': saveImage,
  'order.create': createManualOrder,
  'order.update': updateOrder,
  'order.delete': deleteTestOrder,
};

export default function handler(req, res) {
  return handle(req, res, async () => {
    res.setHeader('Cache-Control', 'no-store');
    if (req.method === 'POST') {
      const body = readBody(req);
      if (body.action === 'login.request') {
        await requestCode(body.email, clientIp(req));
        return res.status(200).json({ ok: true });
      }
      if (body.action === 'login.verify') {
        const { email, token } = await verifyCode(body.email, body.code, clientIp(req));
        res.setHeader('Set-Cookie', sessionCookie(token));
        return res.status(200).json({ user: email });
      }
      if (body.action === 'logout') {
        await logout(req);
        res.setHeader('Set-Cookie', sessionCookie(''));
        return res.status(200).json({ ok: true });
      }
      const user = await currentUser(req);
      if (!user) throw new ShopError('auth', 'Tu sesión ha caducado. Vuelve a entrar.', 401);
      const fn = Object.hasOwn(WRITE, body.action) ? WRITE[body.action] : null;
      if (!fn) throw new ShopError('action', 'Acción desconocida.', 404);
      return res.status(200).json((await fn(body, user)) || { ok: true });
    }
    if (req.method !== 'GET') throw new ShopError('method', 'Método no permitido.', 405);
    const user = await currentUser(req);
    if (!user) throw new ShopError('auth', 'Entra para continuar.', 401);
    const r = String(req.query?.r || '');
    const fn = Object.hasOwn(READ, r) ? READ[r] : null;
    if (!fn) throw new ShopError('action', 'Recurso desconocido.', 404);
    return res.status(200).json(await fn(req.query, user));
  });
}
