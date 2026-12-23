// Pedidos: creación (web y manual), estados, cobro y avisos.
import { z } from 'zod';
import { calcTotals, hasValidOptions, ORDER_STATUS, optionsLabel, tr, variantKey } from '../../src/shop/model.js';
import { customerSchema, orderSchema } from '../../src/shop/schema.js';
import { bumpRev, db, ShopError } from './db.js';
import { sendOrderToCustomer, sendOrderToShop, sendShipped } from './mail.js';
import { getSettings, livePayments, moveStock, parse } from './store.js';
import { createCheckout, expireCheckout } from './stripe.js';

const COLS = `id, number, status, payment_status AS "paymentStatus", payment_method AS "paymentMethod", source,
  is_test AS "isTest", lang, customer, lines, totals, notes, internal_notes AS "internalNotes", tracking,
  stripe_session AS "stripeSession", version, created_at AS "createdAt", updated_at AS "updatedAt"`;

const log = (q, id, text, by) => q('INSERT INTO shop_order_events (order_id, text, by_email) VALUES ($1, $2, $3)', [id, text, by]);

// Descuenta del inventario las líneas de productos con control de unidades.
async function takeStock(q, orderId, lines, reason, by) {
  const need = new Map();
  for (const l of lines) {
    if (!l.tracked) continue;
    const k = `${l.id}|${l.variant}`;
    const prev = need.get(k);
    need.set(k, { ...l, qty: (prev?.qty || 0) + l.qty });
  }
  // Orden fijo: dos pedidos simultáneos no pueden bloquearse entre sí.
  for (const [, l] of [...need].sort(([a], [b]) => (a < b ? -1 : 1))) {
    if (l.whenOut === 'block') {
      const { rows } = await q('SELECT qty FROM shop_inventory WHERE product_id = $1 AND variant = $2 FOR UPDATE', [l.id, l.variant]);
      const left = Math.max(0, rows[0]?.qty ?? 0);
      if (left < l.qty) {
        throw new ShopError('stock', `No quedan unidades suficientes de «${tr(l.name, 'es')}» (disponibles: ${left}).`, 409, {
          productId: l.id,
          variant: l.variant,
          left,
        });
      }
    }
    // El producto puede haberse borrado (al reabrir un pedido antiguo): entonces no hay inventario.
    const exists = await q('SELECT 1 FROM shop_products WHERE id = $1', [l.id]);
    if (exists.rows.length) {
      await moveStock(q, { productId: l.id, variant: l.variant, delta: -l.qty, reason, orderId, by });
    }
  }
}

async function returnStock(q, orderId, lines, reason, by) {
  for (const l of lines) {
    if (!l.tracked) continue;
    const exists = await q('SELECT 1 FROM shop_products WHERE id = $1', [l.id]);
    if (exists.rows.length) await moveStock(q, { productId: l.id, variant: l.variant, delta: l.qty, reason, orderId, by });
  }
}

const manualSchema = orderSchema.extend({
  customer: customerSchema
    .extend({
      contact: z.string().trim().max(120),
      email: z.union([z.literal(''), z.string().trim().email('El email no es válido')]),
      address: z.string().trim().max(240),
      city: z.string().trim().max(120),
      postcode: z.string().trim().max(20),
      country: z.string().trim().max(80),
    })
    .refine((c) => c.company || c.contact, { message: 'Escribe la empresa o la persona de contacto', path: ['company'] }),
});

async function insertOrder(input, { source, isTest = false, by = null, key = null }) {
  const d = await db();
  return d.tx(async (q) => {
    if (key) {
      // Doble clic o reintento de red: se devuelve el pedido que ya se creó.
      await q('SELECT pg_advisory_xact_lock(hashtext($1))', [key]);
      const { rows } = await q(`SELECT ${COLS} FROM shop_orders WHERE idempotency_key = $1`, [key]);
      if (rows.length) return { order: rows[0], existing: true };
    }
    const settings = await getSettings(q);
    if (source === 'web') {
      if (!settings.ordersEnabled) throw new ShopError('orders-disabled', 'La tienda todavía no acepta pedidos.', 403);
      if (!livePayments(settings)[input.paymentMethod]) throw new ShopError('payment', 'Forma de pago no disponible.');
    }
    if (!settings.shipping.methods.some((m) => m.id === input.shippingMethod)) {
      throw new ShopError('shipping', 'Método de envío no disponible.');
    }
    const { rows } = await q('SELECT data FROM shop_products WHERE id = ANY($1::text[])', [input.lines.map((l) => l.id)]);
    const byId = new Map(rows.map((r) => [r.data.id, r.data]));
    const lines = input.lines.map((l) => {
      const product = byId.get(l.id);
      if (!product || (source === 'web' && product.status !== 'active') || !hasValidOptions(product, l.options)) {
        throw new ShopError('changed', 'Un producto del carrito ya no está disponible.', 409, { productId: l.id });
      }
      if (source === 'web' && (l.qty < product.minQty || (l.qty - product.minQty) % product.step !== 0)) {
        throw new ShopError('changed', `Revisa la cantidad de «${tr(product.name, 'es')}».`, 409, { productId: l.id });
      }
      return { product, options: l.options, qty: l.qty };
    });
    const t = calcTotals(lines, settings, input.shippingMethod);
    // El cliente confirma un importe concreto: si ha cambiado, tiene que verlo antes.
    if (source === 'web' && Math.abs((input.expectedTotal ?? -1) - t.total) > 0.005) {
      throw new ShopError('changed', 'El precio ha cambiado desde que abriste la página.', 409);
    }
    const snapshot = t.lines.map((l) => ({
      id: l.product.id,
      sku: l.product.sku,
      name: l.product.name,
      image: l.product.images[0] || '',
      unit: l.product.unit,
      options: l.options,
      optionsLabel: { es: optionsLabel(l.product, l.options, 'es'), en: optionsLabel(l.product, l.options, 'en') },
      variant: variantKey(l.product, l.options),
      qty: l.qty,
      unitPrice: l.unit,
      discount: l.tier.discount,
      unitNet: l.unitNet,
      net: l.net,
      tracked: l.product.availability === 'track' && !isTest,
      whenOut: l.product.whenOut,
    }));
    const totals = {
      gross: t.gross,
      discount: t.discount,
      subtotal: t.subtotal,
      shipping: t.shipping,
      shippingMethod: t.method.id,
      shippingLabel: t.method.label,
      vatRate: t.vatRate,
      vat: t.vat,
      total: t.total,
    };
    const status = source === 'web' && input.paymentMethod === 'card' ? 'pending_payment' : 'new';
    const ins = await q(
      `INSERT INTO shop_orders (status, payment_status, payment_method, source, is_test, lang, customer, lines, totals, notes, idempotency_key)
       VALUES ($1, 'pending', $2, $3, $4, $5, $6::jsonb, $7::jsonb, $8::jsonb, $9, $10) RETURNING id`,
      [
        status,
        input.paymentMethod,
        source,
        isTest,
        input.lang,
        JSON.stringify(input.customer),
        JSON.stringify(snapshot),
        JSON.stringify(totals),
        input.notes,
        key,
      ]
    );
    const id = ins.rows[0].id;
    // Contador propio por año (y otro para las pruebas): el `serial` de la base
    // de datos salta números cuando el servidor se reinicia.
    const series = `${isTest ? 'P' : 'T'}${String(new Date().getFullYear()).slice(2)}`;
    const count = await q(
      `INSERT INTO shop_meta (key, value) VALUES ($1, 1)
       ON CONFLICT (key) DO UPDATE SET value = shop_meta.value + 1 RETURNING value`,
      [`orders-${series}`]
    );
    const number = `${series}-${String(count.rows[0].value).padStart(4, '0')}`;
    const upd = await q(`UPDATE shop_orders SET number = $2 WHERE id = $1 RETURNING ${COLS}`, [id, number]);
    await takeStock(q, id, snapshot, `Pedido ${number}`, by);
    await log(q, id, isTest ? 'Pedido de prueba creado' : source === 'web' ? 'Pedido recibido desde la web' : 'Pedido creado a mano', by);
    await bumpRev(q);
    return { order: upd.rows[0], settings };
  });
}

// Un fallo del correo nunca debe tumbar un pedido ya guardado: queda anotado.
async function notify(order, label, fn) {
  try {
    await fn();
  } catch (e) {
    console.error(`[shop] email ${label} ${order.number}:`, e.message);
    await log((await db()).query, order.id, `No se pudo enviar el email: ${label}`, null);
  }
}

async function announce(order, settings, siteUrl) {
  await Promise.all([
    notify(order, 'aviso de pedido nuevo', () => sendOrderToShop(order, settings.notifyEmail, siteUrl)),
    notify(order, 'confirmación al cliente', () => sendOrderToCustomer(order, settings)),
  ]);
}

export async function createWebOrder(body, { siteUrl, returnPath }) {
  const input = parse(orderSchema, body);
  const key = /^[\w-]{16,64}$/.test(body.key || '') ? body.key : null;
  if (!key) throw new ShopError('key', 'Petición no válida.');
  const { order, settings, existing } = await insertOrder(input, { source: 'web', key });
  if (existing && order.status === 'cancelled') {
    throw new ShopError('changed', 'Ese pedido se canceló. Vuelve a confirmarlo.', 409);
  }
  if (order.paymentMethod !== 'card') {
    if (!existing) await announce(order, settings, siteUrl);
    return { number: order.number };
  }
  if (order.status !== 'pending_payment') return { number: order.number };
  try {
    // Reintento: se cierra el pago anterior para que no se pueda cobrar dos veces.
    if (order.stripeSession) await expireCheckout(order.stripeSession);
    const session = await createCheckout(order, { siteUrl, returnPath });
    await (await db()).query('UPDATE shop_orders SET stripe_session = $2 WHERE id = $1', [order.id, session.id]);
    return { number: order.number, redirect: session.url };
  } catch (e) {
    console.error('[shop] stripe checkout', e.message);
    await cancelUnpaid(order.id, 'No se pudo abrir el pago con tarjeta');
    throw new ShopError('stripe', 'No se ha podido abrir el pago con tarjeta. Inténtalo de nuevo o elige otra forma de pago.', 502);
  }
}

export async function createManualOrder(body, by) {
  const { order } = await insertOrder(parse(manualSchema, body), { source: 'manual', isTest: !!body.isTest, by });
  return { id: order.id };
}

// ── Stripe ──────────────────────────────────────────────────────────────

export async function markPaid(orderId, siteUrl) {
  const d = await db();
  const result = await d.tx(async (q) => {
    const { rows } = await q(`SELECT ${COLS} FROM shop_orders WHERE id = $1 FOR UPDATE`, [orderId]);
    const o = rows[0];
    if (!o || o.paymentStatus === 'paid') return null; // Stripe puede repetir el aviso
    const cancelled = o.status === 'cancelled';
    const upd = await q(
      `UPDATE shop_orders SET payment_status = 'paid', status = CASE WHEN status = 'pending_payment' THEN 'new' ELSE status END,
         version = version + 1, updated_at = now() WHERE id = $1 RETURNING ${COLS}`,
      [orderId]
    );
    await log(
      q,
      orderId,
      cancelled ? 'ATENCIÓN: cobrado en Stripe después de cancelarse. Reabre el pedido o devuelve el importe.' : 'Pago con tarjeta confirmado',
      null
    );
    return { order: upd.rows[0], settings: await getSettings(q) };
  });
  if (result) await announce(result.order, result.settings, siteUrl);
}

export async function cancelUnpaid(orderId, reason) {
  const d = await db();
  await d.tx(async (q) => {
    const { rows } = await q(
      `UPDATE shop_orders SET status = 'cancelled', version = version + 1, updated_at = now()
       WHERE id = $1 AND status = 'pending_payment' RETURNING ${COLS}`,
      [orderId]
    );
    if (!rows.length) return;
    await returnStock(q, orderId, rows[0].lines, `Pedido ${rows[0].number} sin pagar`, null);
    await log(q, orderId, reason, null);
    await bumpRev(q);
  });
}

// ── Panel ───────────────────────────────────────────────────────────────

export async function listOrders({ status = '', search = '', before = '' }) {
  const d = await db();
  const where = [];
  const params = [];
  const add = (sql, v) => {
    params.push(v);
    where.push(sql.replaceAll('?', `$${params.length}`));
  };
  if (status === 'open') where.push(`status IN ('new', 'preparing')`);
  else if (status === 'unpaid') where.push(`payment_status = 'pending' AND status NOT IN ('cancelled', 'pending_payment')`);
  else if (status) add('status = ?', String(status));
  const s = String(search).trim().slice(0, 100);
  if (s) {
    add(
      `(number ILIKE ? OR customer->>'company' ILIKE ? OR customer->>'contact' ILIKE ? OR customer->>'email' ILIKE ? OR customer->>'phone' ILIKE ?)`,
      `%${s.replace(/[\\%_]/g, '\\$&')}%`
    );
  }
  if (Number.isInteger(Number(before)) && Number(before) > 0) add('id < ?', Number(before));
  const { rows } = await d.query(
    `SELECT ${COLS} FROM shop_orders ${where.length ? `WHERE ${where.join(' AND ')}` : ''} ORDER BY id DESC LIMIT 51`,
    params
  );
  return { orders: rows.slice(0, 50), more: rows.length > 50 };
}

export async function getOrder(id) {
  const d = await db();
  const n = Number(id);
  if (!Number.isInteger(n)) throw new ShopError('not-found', 'Ese pedido no existe.', 404);
  const { rows } = await d.query(`SELECT ${COLS} FROM shop_orders WHERE id = $1`, [n]);
  if (!rows.length) throw new ShopError('not-found', 'Ese pedido no existe.', 404);
  const events = await d.query('SELECT id, text, by_email AS by, at FROM shop_order_events WHERE order_id = $1 ORDER BY id DESC', [n]);
  return { order: rows[0], events: events.rows };
}

const updateSchema = z.object({
  id: z.number().int(),
  version: z.number().int(),
  status: z.enum(['new', 'preparing', 'shipped', 'delivered', 'cancelled']).optional(),
  paymentStatus: z.enum(['pending', 'paid', 'refunded']).optional(),
  internalNotes: z.string().max(5000).optional(),
  customer: z.record(z.string().trim().max(240)).optional(),
  tracking: z
    .object({
      carrier: z.string().trim().max(80),
      code: z.string().trim().max(120),
      url: z.union([z.literal(''), z.string().trim().url('El enlace de seguimiento no es válido').regex(/^https?:/i, 'El enlace debe empezar por https://')]),
    })
    .optional(),
  notify: z.boolean().optional(),
});

const PAID_TEXT = { pending: 'Marcado como pendiente de cobro', paid: 'Marcado como pagado', refunded: 'Marcado como devuelto' };

export async function updateOrder(body, by) {
  const u = parse(updateSchema, body);
  const d = await db();
  const { order, expire } = await d.tx(async (q) => {
    const { rows } = await q(`SELECT ${COLS} FROM shop_orders WHERE id = $1 FOR UPDATE`, [u.id]);
    const o = rows[0];
    if (!o) throw new ShopError('not-found', 'Ese pedido no existe.', 404);
    if (o.version !== u.version) {
      throw new ShopError('conflict', 'El pedido ha cambiado mientras lo mirabas. Se ha actualizado: revisa y repite.', 409);
    }
    const next = { ...o };
    if (u.status && u.status !== o.status) {
      if (o.status === 'pending_payment' && u.status !== 'cancelled') {
        throw new ShopError('unpaid', 'El cliente todavía no ha completado el pago con tarjeta.');
      }
      if (u.status === 'cancelled') await returnStock(q, o.id, o.lines, `Pedido ${o.number} cancelado`, by);
      else if (o.status === 'cancelled') await takeStock(q, o.id, o.lines, `Pedido ${o.number} reabierto`, by);
      next.status = u.status;
      await log(q, o.id, `Estado: ${ORDER_STATUS[u.status].label}`, by);
    }
    if (u.paymentStatus && u.paymentStatus !== o.paymentStatus) {
      next.paymentStatus = u.paymentStatus;
      await log(q, o.id, PAID_TEXT[u.paymentStatus], by);
    }
    if (u.tracking) next.tracking = u.tracking;
    if (u.internalNotes !== undefined) next.internalNotes = u.internalNotes;
    if (u.customer) {
      const customer = { ...o.customer };
      for (const k of Object.keys(customerSchema.shape)) if (u.customer[k] !== undefined) customer[k] = u.customer[k];
      next.customer = parse(manualSchema.shape.customer, customer);
      await log(q, o.id, 'Datos del cliente corregidos', by);
    }
    const upd = await q(
      `UPDATE shop_orders SET status = $2, payment_status = $3, internal_notes = $4, tracking = $5::jsonb, customer = $6::jsonb,
         version = version + 1, updated_at = now() WHERE id = $1 RETURNING ${COLS}`,
      [o.id, next.status, next.paymentStatus, next.internalNotes, JSON.stringify(next.tracking), JSON.stringify(next.customer)]
    );
    await bumpRev(q);
    return { order: upd.rows[0], expire: o.status === 'pending_payment' && next.status === 'cancelled' ? o.stripeSession : null };
  });
  if (expire) await expireCheckout(expire).catch((e) => console.error('[shop] stripe expire', e.message));
  if (u.notify && order.status === 'shipped' && !order.isTest) {
    try {
      await sendShipped(order);
      await log(d.query, order.id, `Email de envío mandado a ${order.customer.email}`, by);
    } catch (e) {
      console.error('[shop] email envío', e.message);
      await log(d.query, order.id, 'No se pudo enviar el email de envío al cliente', by);
      return { warning: 'El pedido se ha guardado, pero el email al cliente no se ha podido enviar.' };
    }
  }
  return {};
}

export async function deleteTestOrder({ id }) {
  const d = await db();
  const { rows } = await d.query('DELETE FROM shop_orders WHERE id = $1 AND is_test RETURNING id', [Number(id)]);
  if (!rows.length) throw new ShopError('not-test', 'Solo se pueden borrar los pedidos de prueba. Los reales se cancelan.');
}

export async function summary() {
  const d = await db();
  const [counts, sales, latest] = await Promise.all([
    d.query(`SELECT
        count(*) FILTER (WHERE status = 'new')::int AS "new",
        count(*) FILTER (WHERE status = 'preparing')::int AS preparing,
        count(*) FILTER (WHERE payment_status = 'pending' AND status NOT IN ('cancelled', 'pending_payment'))::int AS unpaid,
        coalesce(max(id), 0)::int AS last
      FROM shop_orders`),
    d.query(`SELECT count(*)::int AS orders, coalesce(sum((totals->>'subtotal')::numeric), 0)::float AS subtotal
      FROM shop_orders WHERE NOT is_test AND status NOT IN ('cancelled', 'pending_payment') AND created_at > now() - interval '30 days'`),
    d.query(`SELECT ${COLS} FROM shop_orders ORDER BY id DESC LIMIT 5`),
  ]);
  return { counts: counts.rows[0], sales: sales.rows[0], latest: latest.rows };
}
