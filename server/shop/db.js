// Acceso a PostgreSQL de la tienda.
// - Producción: DATABASE_URL (o POSTGRES_URL) definida en Vercel.
// - Desarrollo: server/shop/dev.js inyecta una base local (PGlite).
import pg from 'pg';
import { DEFAULT_SETTINGS, SHOP_PRODUCTS } from '../../src/shop/catalog.js';
import { toRecord } from './seed.js';

let driver = null;
let ready = null;

const url = () => process.env.DATABASE_URL || process.env.POSTGRES_URL || '';
export const dbConfigured = () => !!driver || !!url();

export function setDriver(d) {
  driver = d;
  ready = null;
}

function pgDriver() {
  const pool = new pg.Pool({
    connectionString: url(),
    max: 3,
    idleTimeoutMillis: 10000,
    connectionTimeoutMillis: 8000,
  });
  pool.on('error', (e) => console.error('[shop/db] pool', e.message));
  return {
    query: (text, params) => pool.query(text, params),
    async tx(fn) {
      const client = await pool.connect();
      let broken;
      try {
        await client.query('BEGIN');
        const out = await fn((text, params) => client.query(text, params));
        await client.query('COMMIT');
        return out;
      } catch (e) {
        await client.query('ROLLBACK').catch((err) => {
          broken = err;
        });
        throw e;
      } finally {
        client.release(broken);
      }
    },
  };
}

const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS shop_meta (key text PRIMARY KEY, value int NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS shop_settings (
     id int PRIMARY KEY CHECK (id = 1), data jsonb NOT NULL, version int NOT NULL DEFAULT 1,
     updated_at timestamptz NOT NULL DEFAULT now(), updated_by text)`,
  `CREATE TABLE IF NOT EXISTS shop_products (
     id text PRIMARY KEY, data jsonb NOT NULL, position int NOT NULL DEFAULT 0, version int NOT NULL DEFAULT 1,
     created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(), updated_by text)`,
  `CREATE TABLE IF NOT EXISTS shop_inventory (
     product_id text NOT NULL REFERENCES shop_products(id) ON DELETE CASCADE, variant text NOT NULL DEFAULT '',
     qty int NOT NULL DEFAULT 0, low int NOT NULL DEFAULT 5, PRIMARY KEY (product_id, variant))`,
  `CREATE TABLE IF NOT EXISTS shop_stock_moves (
     id serial PRIMARY KEY, product_id text NOT NULL, variant text NOT NULL, delta int NOT NULL, qty_after int NOT NULL,
     reason text NOT NULL, order_id int, by_email text, at timestamptz NOT NULL DEFAULT now())`,
  `CREATE INDEX IF NOT EXISTS shop_stock_moves_product ON shop_stock_moves (product_id, id DESC)`,
  `CREATE TABLE IF NOT EXISTS shop_orders (
     id serial PRIMARY KEY, number text UNIQUE, status text NOT NULL, payment_status text NOT NULL,
     payment_method text NOT NULL, source text NOT NULL DEFAULT 'web', is_test boolean NOT NULL DEFAULT false,
     lang text NOT NULL DEFAULT 'es', customer jsonb NOT NULL, lines jsonb NOT NULL, totals jsonb NOT NULL,
     notes text NOT NULL DEFAULT '', internal_notes text NOT NULL DEFAULT '', tracking jsonb,
     stripe_session text, idempotency_key text UNIQUE, version int NOT NULL DEFAULT 1,
     created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now())`,
  `CREATE INDEX IF NOT EXISTS shop_orders_status ON shop_orders (status, id DESC)`,
  `CREATE TABLE IF NOT EXISTS shop_order_events (
     id serial PRIMARY KEY, order_id int NOT NULL REFERENCES shop_orders(id) ON DELETE CASCADE,
     text text NOT NULL, by_email text, at timestamptz NOT NULL DEFAULT now())`,
  `CREATE TABLE IF NOT EXISTS shop_images (
     id text PRIMARY KEY, type text NOT NULL, bytes bytea NOT NULL, created_at timestamptz NOT NULL DEFAULT now())`,
  `CREATE TABLE IF NOT EXISTS shop_login_codes (
     email text PRIMARY KEY, hash text NOT NULL, attempts int NOT NULL DEFAULT 0, expires_at timestamptz NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS shop_sessions (
     hash text PRIMARY KEY, email text NOT NULL, created_at timestamptz NOT NULL DEFAULT now(), expires_at timestamptz NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS shop_rate (key text PRIMARY KEY, hits int NOT NULL, reset_at timestamptz NOT NULL)`,
];

// Crea las tablas y, solo la primera vez, carga el catálogo inicial.
async function init(d) {
  const done = await d
    .query(`SELECT value FROM shop_meta WHERE key = 'schema'`)
    .then((r) => r.rows[0]?.value === 1)
    .catch(() => false); // la tabla aún no existe
  if (done) return;
  await d.tx(async (q) => {
    await q('SELECT pg_advisory_xact_lock(727001)');
    for (const sql of SCHEMA) await q(sql);
    const { rows } = await q(`SELECT 1 FROM shop_meta WHERE key = 'schema'`);
    if (rows.length) return;
    await q(`INSERT INTO shop_settings (id, data) VALUES (1, $1::jsonb)`, [JSON.stringify(DEFAULT_SETTINGS)]);
    for (const [i, p] of SHOP_PRODUCTS.entries()) {
      await q(`INSERT INTO shop_products (id, data, position) VALUES ($1, $2::jsonb, $3)`, [
        p.id,
        JSON.stringify(toRecord(p)),
        i,
      ]);
    }
    await q(`INSERT INTO shop_meta (key, value) VALUES ('rev', 1), ('schema', 1)`);
  });
}

export async function db() {
  if (!driver) driver = pgDriver();
  if (!ready) {
    ready = init(driver).catch((e) => {
      ready = null;
      throw e;
    });
  }
  await ready;
  return driver;
}

// Cada cambio visible en la web sube la revisión: los navegadores abiertos la
// consultan y solo descargan el catálogo cuando ha cambiado.
export const bumpRev = (q) => q(`UPDATE shop_meta SET value = value + 1 WHERE key = 'rev'`);

export class ShopError extends Error {
  constructor(code, message, status = 400, extra = {}) {
    super(message || code);
    this.code = code;
    this.status = status;
    this.extra = extra;
  }
}

// Límite de peticiones por clave y ventana de tiempo. true = permitido.
export async function allow(key, limit, seconds) {
  const d = await db();
  const { rows } = await d.query(
    `INSERT INTO shop_rate (key, hits, reset_at) VALUES ($1, 1, now() + make_interval(secs => $2::int))
     ON CONFLICT (key) DO UPDATE SET
       hits = CASE WHEN shop_rate.reset_at < now() THEN 1 ELSE shop_rate.hits + 1 END,
       reset_at = CASE WHEN shop_rate.reset_at < now() THEN excluded.reset_at ELSE shop_rate.reset_at END
     RETURNING hits`,
    [key, seconds]
  );
  return rows[0].hits <= limit;
}
