// Productos, configuración, inventario y fotos.
import { randomUUID } from 'node:crypto';
import { listVariants } from '../../src/shop/model.js';
import { issues, productSchema, settingsSchema } from '../../src/shop/schema.js';
import { bumpRev, db, ShopError } from './db.js';
import { stripeReady } from './stripe.js';

const conflict = () =>
  new ShopError('conflict', 'Otra persona ha cambiado esto mientras lo editabas. Recarga para ver la última versión.', 409);

export function parse(schema, input) {
  const r = schema.safeParse(input);
  if (r.success) return r.data;
  const list = issues(r.error);
  throw new ShopError('validation', list[0].message, 400, { issues: list });
}

export async function getSettings(q) {
  const run = q || (await db()).query;
  const { rows } = await run('SELECT data, version FROM shop_settings WHERE id = 1');
  return { ...rows[0].data, version: rows[0].version };
}

// Formas de pago que se pueden usar de verdad ahora mismo.
export function livePayments(settings) {
  return {
    transfer: settings.payments.transfer,
    terms: settings.payments.terms,
    card: settings.payments.card && stripeReady(),
  };
}

// ── Web pública ─────────────────────────────────────────────────────────

export async function publicCatalog(knownRev) {
  const d = await db();
  const rev = (await d.query(`SELECT value FROM shop_meta WHERE key = 'rev'`)).rows[0].value;
  if (String(rev) === String(knownRev)) return { rev, same: true };
  const [products, inventory, settings] = await Promise.all([
    d.query(`SELECT data FROM shop_products WHERE data->>'status' = 'active' ORDER BY position, id`),
    d.query('SELECT product_id, variant, qty FROM shop_inventory'),
    getSettings(),
  ]);
  const stock = {};
  for (const r of inventory.rows) (stock[r.product_id] ||= {})[r.variant] = Math.max(0, r.qty);
  const payments = livePayments(settings);
  return {
    rev,
    products: products.rows.map(({ data }) => (data.availability === 'track' ? { ...data, stock: stock[data.id] || {} } : data)),
    settings: {
      ordersEnabled: settings.ordersEnabled && Object.values(payments).some(Boolean),
      payments,
      vat: settings.vat,
      shipping: settings.shipping,
      stockTexts: settings.stockTexts,
      categories: settings.categories,
    },
  };
}

// ── Panel ───────────────────────────────────────────────────────────────

const productRow = (r) => ({ ...r.data, version: r.version, updatedAt: r.updated_at, updatedBy: r.updated_by });

export async function adminCatalog() {
  const d = await db();
  const [products, inventory, settings] = await Promise.all([
    d.query('SELECT data, version, updated_at, updated_by FROM shop_products ORDER BY position, id'),
    d.query('SELECT product_id, variant, qty, low FROM shop_inventory'),
    getSettings(),
  ]);
  const inv = {};
  for (const r of inventory.rows) (inv[r.product_id] ||= {})[r.variant] = { qty: r.qty, low: r.low };
  return {
    products: products.rows.map(productRow),
    inventory: inv,
    settings,
    integrations: { stripe: stripeReady(), email: !!process.env.RESEND_API_KEY },
  };
}

async function assertUnique(q, p) {
  for (const l of ['es', 'en']) {
    const { rows } = await q(`SELECT data->'name'->>'es' AS name FROM shop_products WHERE id <> $1 AND data->'slug'->>$2 = $3`, [
      p.id,
      l,
      p.slug[l],
    ]);
    if (rows.length) {
      throw new ShopError('validation', `La dirección web «${p.slug[l]}» ya la usa «${rows[0].name}».`, 400, {
        issues: [{ path: `slug.${l}`, message: 'Esta dirección ya la usa otro producto' }],
      });
    }
  }
}

async function assertCategory(q, p) {
  const { categories } = await getSettings(q);
  if (!categories.some((c) => c.id === p.category)) {
    throw new ShopError('validation', 'La categoría ya no existe. Elige otra.', 400, {
      issues: [{ path: 'category', message: 'Elige una categoría' }],
    });
  }
}

// Suma (o resta) unidades y lo anota en el historial.
export async function moveStock(q, { productId, variant, delta, reason, orderId = null, by = null }) {
  const { rows } = await q(
    `INSERT INTO shop_inventory (product_id, variant, qty) VALUES ($1, $2, $3)
     ON CONFLICT (product_id, variant) DO UPDATE SET qty = shop_inventory.qty + excluded.qty RETURNING qty`,
    [productId, variant, delta]
  );
  await q(
    `INSERT INTO shop_stock_moves (product_id, variant, delta, qty_after, reason, order_id, by_email)
     VALUES ($1, $2, $3, $4, $5, $6, $7)`,
    [productId, variant, delta, rows[0].qty, reason, orderId, by]
  );
  return rows[0].qty;
}

// changes: [{ variant, delta, low }]. Se guarda la DIFERENCIA y no el total:
// una venta que entre mientras se edita no se pierde.
async function applyStock(q, product, changes, reason, by) {
  const valid = new Set(listVariants(product).map((v) => v.key));
  for (const c of changes) {
    if (!valid.has(c.variant)) throw new ShopError('variant', 'Esa variante ya no existe. Recarga la página.', 409);
    if (c.delta != null && (!Number.isInteger(c.delta) || Math.abs(c.delta) > 1000000)) {
      throw new ShopError('stock', 'Las unidades deben ser un número entero.');
    }
    if (c.low != null && (!Number.isInteger(c.low) || c.low < 0 || c.low > 1000000)) {
      throw new ShopError('stock', 'El aviso de stock bajo debe ser un número entero.');
    }
    if (c.delta) await moveStock(q, { productId: product.id, variant: c.variant, delta: c.delta, reason, by });
    if (c.low != null) {
      await q(
        `INSERT INTO shop_inventory (product_id, variant, low) VALUES ($1, $2, $3)
         ON CONFLICT (product_id, variant) DO UPDATE SET low = excluded.low`,
        [product.id, c.variant, c.low]
      );
    }
  }
}

export async function saveProduct({ product, version, stock = [] }, by) {
  const p = parse(productSchema, product);
  p.tiers.sort((a, b) => a.min - b.min);
  const d = await db();
  await d.tx(async (q) => {
    await assertUnique(q, p);
    await assertCategory(q, p);
    if (version == null) {
      const r = await q(
        `INSERT INTO shop_products (id, data, position, updated_by)
         VALUES ($1, $2::jsonb, (SELECT coalesce(max(position), 0) + 1 FROM shop_products), $3)
         ON CONFLICT (id) DO NOTHING RETURNING id`,
        [p.id, JSON.stringify(p), by]
      );
      if (!r.rows.length) throw new ShopError('exists', 'Ya existe un producto con ese identificador. Vuelve a intentarlo.', 409);
    } else {
      const r = await q(
        `UPDATE shop_products SET data = $2::jsonb, version = version + 1, updated_at = now(), updated_by = $4
         WHERE id = $1 AND version = $3 RETURNING id`,
        [p.id, JSON.stringify(p), version, by]
      );
      if (!r.rows.length) throw conflict();
    }
    await applyStock(q, p, stock, 'Ajuste desde la ficha', by);
    await bumpRev(q);
  });
}

// Cambios rápidos desde el listado (publicar/ocultar, destacar, precio).
export async function patchProduct({ id, patch }, by) {
  const d = await db();
  await d.tx(async (q) => {
    const { rows } = await q('SELECT data FROM shop_products WHERE id = $1 FOR UPDATE', [id]);
    if (!rows.length) throw new ShopError('not-found', 'Ese producto ya no existe.', 404);
    const next = { ...rows[0].data };
    for (const k of ['status', 'featured', 'price', 'availability', 'whenOut']) if (patch?.[k] !== undefined) next[k] = patch[k];
    const p = parse(productSchema, next);
    await q('UPDATE shop_products SET data = $2::jsonb, version = version + 1, updated_at = now(), updated_by = $3 WHERE id = $1', [
      id,
      JSON.stringify(p),
      by,
    ]);
    await bumpRev(q);
  });
}

export async function deleteProduct({ id }) {
  const d = await db();
  await d.tx(async (q) => {
    await q('DELETE FROM shop_products WHERE id = $1', [id]);
    await bumpRev(q);
  });
}

export async function orderProducts({ ids }) {
  if (!Array.isArray(ids) || ids.length > 1000) throw new ShopError('order', 'Orden no válido.');
  const d = await db();
  await d.tx(async (q) => {
    for (const [i, id] of ids.entries()) await q('UPDATE shop_products SET position = $2 WHERE id = $1', [String(id), i]);
    await bumpRev(q);
  });
}

export async function adjustStock({ productId, changes, reason }, by) {
  if (!Array.isArray(changes) || changes.length > 200) throw new ShopError('stock', 'Cambio no válido.');
  const d = await db();
  await d.tx(async (q) => {
    const { rows } = await q('SELECT data FROM shop_products WHERE id = $1', [productId]);
    if (!rows.length) throw new ShopError('not-found', 'Ese producto ya no existe.', 404);
    await applyStock(q, rows[0].data, changes, String(reason || 'Ajuste manual').slice(0, 200), by);
    await bumpRev(q);
  });
}

export async function stockHistory(productId) {
  const d = await db();
  const { rows } = await d.query(
    `SELECT m.id, m.variant, m.delta, m.qty_after AS after, m.reason, m.order_id AS "orderId", m.by_email AS by, m.at
     FROM shop_stock_moves m WHERE m.product_id = $1 ORDER BY m.id DESC LIMIT 100`,
    [productId]
  );
  return rows;
}

export async function saveSettings({ settings, version }, by) {
  const s = parse(settingsSchema, settings);
  if (s.ordersEnabled && !Object.values(livePayments(s)).some(Boolean)) {
    throw new ShopError('payments', 'Para abrir los pedidos activa al menos una forma de pago que esté configurada.');
  }
  if (s.ordersEnabled && s.payments.transfer && !s.transferInfo.es) {
    throw new ShopError('transfer', 'Escribe los datos bancarios para la transferencia antes de abrir los pedidos.', 400, {
      issues: [{ path: 'transferInfo.es', message: 'Escribe los datos bancarios' }],
    });
  }
  const d = await db();
  await d.tx(async (q) => {
    const used = await q(`SELECT DISTINCT data->>'category' AS c FROM shop_products`);
    const missing = used.rows.find((r) => !s.categories.some((c) => c.id === r.c));
    if (missing) throw new ShopError('category', 'No se puede quitar una categoría que todavía tiene productos.');
    const r = await q(
      `UPDATE shop_settings SET data = $1::jsonb, version = version + 1, updated_at = now(), updated_by = $3
       WHERE id = 1 AND version = $2 RETURNING id`,
      [JSON.stringify(s), version, by]
    );
    if (!r.rows.length) throw conflict();
    await bumpRev(q);
  });
}

// ── Fotos ───────────────────────────────────────────────────────────────

const MAGIC = {
  'image/webp': (b) => b.toString('latin1', 0, 4) === 'RIFF' && b.toString('latin1', 8, 12) === 'WEBP',
  'image/jpeg': (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff,
  'image/png': (b) => b.toString('latin1', 1, 4) === 'PNG',
};

export async function saveImage({ data }) {
  const bytes = Buffer.from(String(data || ''), 'base64');
  const type = Object.keys(MAGIC).find((t) => bytes.length > 100 && MAGIC[t](bytes));
  if (!type) throw new ShopError('image', 'El archivo no es una foto válida (JPG, PNG o WebP).');
  if (bytes.length > 2_500_000) throw new ShopError('image', 'La foto pesa demasiado.');
  const id = randomUUID();
  const d = await db();
  // Limpieza: fotos subidas hace más de 7 días que no usa ningún producto ni pedido.
  await d.query(
    `DELETE FROM shop_images i WHERE created_at < now() - interval '7 days'
       AND NOT EXISTS (SELECT 1 FROM shop_products p WHERE position(i.id IN p.data::text) > 0)
       AND NOT EXISTS (SELECT 1 FROM shop_orders o WHERE position(i.id IN o.lines::text) > 0)`
  );
  await d.query('INSERT INTO shop_images (id, type, bytes) VALUES ($1, $2, $3)', [id, type, bytes]);
  return { url: `/api/shop-image?id=${id}` };
}

export async function getImage(id) {
  if (!/^[a-f0-9-]{36}$/.test(String(id))) return null;
  const { rows } = await (await db()).query('SELECT type, bytes FROM shop_images WHERE id = $1', [id]);
  return rows[0] ? { type: rows[0].type, bytes: Buffer.from(rows[0].bytes) } : null;
}
