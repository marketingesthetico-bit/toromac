// Pruebas de la API de la tienda contra una base en memoria (sin red ni emails).
// Uso: npm run test:shop
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { PGlite } from '@electric-sql/pglite';
import { setDriver } from '../server/shop/db.js';
import { setMailer } from '../server/shop/mail.js';
import shop from '../api/shop.js';
import admin from '../api/shop-admin.js';
import image from '../api/shop-image.js';
import { POST as webhook } from '../api/stripe-webhook.js';

process.env.ADMIN_EMAILS = 'admin@toromac.test';
process.env.CONTACT_EMAIL = 'avisos@toromac.test';
const lite = await PGlite.create();
setDriver({ query: (t, p) => lite.query(t, p), tx: (f) => lite.transaction((x) => f((t, p) => x.query(t, p))) });
const mails = [];
setMailer(async (m) => mails.push(m));

let cookie = '';
async function call(fn, method, query, body, headers = {}) {
  const res = {
    code: 200, headers: {}, body: null,
    setHeader(k, v) { this.headers[k] = v; },
    status(c) { this.code = c; return this; },
    json(o) { this.body = JSON.parse(JSON.stringify(o)); return this; },
    send(b) { this.body = b; return this; },
  };
  await fn({ method, query, body, url: '/x', headers: { host: 'toromac.test', origin: 'https://toromac.test', 'content-type': 'application/json', cookie, ...headers } }, res);
  return res;
}
const post = (action, data) => call(admin, 'POST', {}, { action, ...data });
const get = (r, q) => call(admin, 'GET', { r, ...q });
const pub = async (rev) => (await call(shop, 'GET', { rev })).body;
const ok = (r) => { assert.equal(r.code, 200, JSON.stringify(r.body)); return r.body; };
const fails = (r, code, error) => { assert.equal(r.code, code, JSON.stringify(r.body)); if (error) assert.equal(r.body.error, error); return r.body; };

const tests = {
  'catálogo inicial y revisión': async () => {
    const c = await pub();
    assert.equal(c.products.length, 11);
    assert.equal(c.settings.ordersEnabled, false);
    assert.ok(!('notifyEmail' in c.settings) && !('transferInfo' in c.settings));
    assert.deepEqual(await pub(c.rev), { rev: c.rev, same: true });
  },
  'todo el panel exige sesión': async () => {
    for (const r of ['session', 'catalog', 'summary', 'orders', 'order', 'stock-history']) fails(await get(r), 401, 'auth');
    for (const a of ['product.save', 'product.patch', 'product.delete', 'products.order', 'stock.adjust', 'settings.save', 'image.upload', 'order.create', 'order.update', 'order.delete']) fails(await post(a), 401, 'auth');
  },
  'peticiones de otras webs rechazadas': async () => {
    fails(await call(admin, 'POST', {}, { action: 'logout' }, { origin: 'https://evil.test' }), 403, 'origin');
    fails(await call(admin, 'POST', {}, { action: 'logout' }, { origin: undefined }), 403, 'origin');
    fails(await call(admin, 'POST', {}, 'x=1', { 'content-type': 'text/plain' }), 415);
  },
  'acceso por código': async () => {
    ok(await post('login.request', { email: 'intruso@x.test' }));
    assert.equal(mails.length, 0);
    ok(await post('login.request', { email: ' Admin@Toromac.test ' }));
    const code = mails.pop().subject.slice(0, 6);
    const bad = code === '000000' ? '111111' : '000000';
    for (let i = 0; i < 5; i++) fails(await post('login.verify', { email: 'admin@toromac.test', code: bad }), 401);
    fails(await post('login.verify', { email: 'admin@toromac.test', code }), 401); // bloqueado tras 5 fallos
    ok(await post('login.request', { email: 'admin@toromac.test' }));
    const good = mails.pop().subject.slice(0, 6);
    const r = await post('login.verify', { email: 'admin@toromac.test', code: good });
    ok(r);
    assert.match(r.headers['Set-Cookie'], /HttpOnly; Secure; SameSite=Strict/);
    cookie = r.headers['Set-Cookie'].split(';')[0];
    fails(await post('login.verify', { email: 'admin@toromac.test', code: good }), 401); // un solo uso
    assert.equal(ok(await get('session')).user, 'admin@toromac.test');
  },
  'editar producto se ve en la web': async () => {
    const { products } = ok(await get('catalog'));
    const { version, updatedAt: _a, updatedBy: _b, ...p } = products[0];
    p.price = 4.25;
    p.name.es = 'Nombre nuevo';
    ok(await post('product.save', { product: p, version }));
    const live = (await pub()).products.find((x) => x.id === p.id);
    assert.equal(live.price, 4.25);
    assert.equal(live.name.es, 'Nombre nuevo');
    fails(await post('product.save', { product: p, version }), 409, 'conflict');
    fails(await post('product.save', { product: { ...p, price: -1 }, version: version + 1 }), 400, 'validation');
    fails(await post('product.save', { product: { ...p, slug: { ...p.slug, es: products[1].slug.es } }, version: version + 1 }), 400, 'validation');
    fails(await post('product.save', { product: { ...p, images: ['https://evil.test/a.jpg'] }, version: version + 1 }), 400, 'validation');
  },
  'crear, ocultar, ordenar y borrar': async () => {
    const { products } = ok(await get('catalog'));
    const { version: _v, updatedAt: _a, updatedBy: _b, ...p } = products[0];
    const n = { ...p, id: 'nuevo-1', slug: { es: 'nuevo-1', en: 'new-1' } };
    ok(await post('product.save', { product: n, version: null }));
    fails(await post('product.save', { product: { ...n, slug: { es: 'nuevo-2', en: 'new-2' } }, version: null }), 409, 'exists');
    assert.equal((await pub()).products.length, 12);
    ok(await post('product.patch', { id: 'nuevo-1', patch: { status: 'hidden' } }));
    assert.equal((await pub()).products.length, 11);
    ok(await post('products.order', { ids: ['nuevo-1', ...products.map((x) => x.id)] }));
    assert.equal(ok(await get('catalog')).products[0].id, 'nuevo-1');
    ok(await post('product.delete', { id: 'nuevo-1' }));
    assert.equal(ok(await get('catalog')).products.length, 11);
  },
  'inventario por variante e historial': async () => {
    const { products } = ok(await get('catalog'));
    const { version, updatedAt: _a, updatedBy: _b, ...p } = products.find((x) => x.id === 'perfil-guia-uhmw');
    ok(await post('product.save', { product: { ...p, availability: 'track' }, version, stock: [{ variant: 'length=1000', delta: 10, low: 3 }] }));
    assert.deepEqual((await pub()).products.find((x) => x.id === p.id).stock, { 'length=1000': 10 });
    fails(await post('stock.adjust', { productId: p.id, changes: [{ variant: 'length=9', delta: 1 }] }), 409, 'variant');
    fails(await post('stock.adjust', { productId: p.id, changes: [{ variant: 'length=1000', delta: 1.5 }] }), 400);
    const h = ok(await get('stock-history', { id: p.id })).moves;
    assert.equal(h.length, 1);
    assert.equal(h[0].by, 'admin@toromac.test');
  },
  'dejar de controlar unidades y volver': async () => {
    const id = 'perfil-guia-uhmw';
    const one = async () => (await pub()).products.find((x) => x.id === id);
    ok(await post('product.patch', { id, patch: { availability: 'always' } }));
    assert.equal((await one()).availability, 'always');
    ok(await post('product.patch', { id, patch: { availability: 'track' } }));
    assert.equal((await one()).stock['length=1000'], 10); // las unidades se conservan
  },
  'pedidos web cerrados por defecto': async () => fails(await call(shop, 'POST', {}, webOrder()), 403, 'orders-disabled'),
  'abrir pedidos exige datos bancarios': async () => {
    const { settings } = ok(await get('catalog'));
    const { version, ...s } = settings;
    fails(await post('settings.save', { settings: { ...s, ordersEnabled: true }, version }), 400, 'transfer');
    fails(await post('settings.save', { settings: { ...s, ordersEnabled: true, payments: { card: true, transfer: false, terms: false } }, version }), 400, 'payments');
    fails(await post('settings.save', { settings: { ...s, categories: s.categories.slice(1) }, version }), 400, 'category');
    ok(await post('settings.save', { settings: { ...s, ordersEnabled: true, transferInfo: { es: 'IBAN DE PRUEBA', en: '' } }, version }));
    assert.equal((await pub()).settings.ordersEnabled, true);
  },
  'pedido web: importes, stock, emails y doble envío': async () => {
    mails.length = 0;
    const b = webOrder({ qty: 4, key: 'clave-repetida-0001' });
    b.lines[0].price = 0.01; // el precio del navegador se ignora
    fails(await call(shop, 'POST', {}, { ...b, expectedTotal: 1, key: 'importe-manipulado-1' }), 409, 'changed');
    const n = ok(await call(shop, 'POST', {}, b)).number;
    assert.equal(ok(await call(shop, 'POST', {}, b)).number, n);
    const o = ok(await get('orders')).orders;
    assert.equal(o.length, 1);
    assert.deepEqual([o[0].totals.subtotal, o[0].totals.shipping, o[0].totals.vat, o[0].totals.total], [59.6, 14.9, 15.65, 90.15]);
    assert.equal((await pub()).products.find((x) => x.id === 'perfil-guia-uhmw').stock['length=1000'], 6);
    assert.equal(mails.length, 2);
    assert.ok(mails.some((m) => m.to[0] === 'cliente@x.test' && m.html.includes('IBAN DE PRUEBA')));
    fails(await call(shop, 'POST', {}, webOrder({ qty: 7 })), 409, 'stock');
    assert.equal(ok(await get('orders')).orders.length, 1);
    fails(await call(shop, 'POST', {}, webOrder({ pay: 'terms' })), 400, 'payment');
    fails(await call(shop, 'POST', {}, { ...webOrder(), notes: 'x'.repeat(60000) }), 413, 'size');
    fails(await call(shop, 'POST', {}, webOrder({ email: 'no' })), 400, 'validation');
  },
  'estados, cobro, cancelar y reabrir': async () => {
    let { order } = ok(await get('order', { id: 1 }));
    const step = async (u) => { ok(await post('order.update', { id: order.id, version: order.version, ...u })); ({ order } = ok(await get('order', { id: order.id }))); };
    const left = async () => (await pub()).products.find((x) => x.id === 'perfil-guia-uhmw').stock['length=1000'];
    mails.length = 0;
    await step({ paymentStatus: 'paid' });
    await step({ status: 'shipped', tracking: { carrier: 'SEUR', code: 'A1', url: 'https://seur.test/A1' }, notify: true });
    assert.equal(mails.length, 1);
    await step({ status: 'cancelled' });
    assert.equal(await left(), 10);
    await step({ status: 'new' });
    assert.equal(await left(), 6);
    fails(await post('order.update', { id: 1, version: 1, status: 'cancelled' }), 409, 'conflict');
    fails(await post('order.update', { id: 1, version: order.version, tracking: { carrier: '', code: '', url: 'javascript:alert(1)' } }), 400);
    fails(await post('order.delete', { id: 1 }), 400, 'not-test');
  },
  'pedido manual de prueba no toca stock ni manda emails': async () => {
    mails.length = 0;
    const b = webOrder({ qty: 2 });
    const nobody = fails(await post('order.create', { ...b, customer: { ...b.customer, company: '', contact: '' }, isTest: true }), 400, 'validation');
    assert.equal(nobody.issues[0].path, 'customer.company');
    const { id } = ok(await post('order.create', { ...b, customer: { ...b.customer, email: '', address: '' }, isTest: true }));
    assert.match(ok(await get('order', { id })).order.number, /^P\d\d-0001$/);
    assert.equal((await pub()).products.find((x) => x.id === 'perfil-guia-uhmw').stock['length=1000'], 6);
    assert.equal(mails.length, 0);
    const sum = ok(await get('summary'));
    assert.equal(sum.sales.orders, 1); // las pruebas no cuentan como ventas
    ok(await post('order.delete', { id }));
    assert.equal(ok(await get('orders', { search: 'ACME%' })).orders.length, 0);
    assert.equal(ok(await get('orders', { search: 'acme' })).orders.length, 1);
  },
  'pago con tarjeta (Stripe simulado)': async () => {
    process.env.STRIPE_SECRET_KEY = 'sk_test_falsa';
    process.env.STRIPE_WEBHOOK_SECRET = 'whsec_falsa';
    const { settings } = ok(await get('catalog'));
    const { version, ...s } = settings;
    ok(await post('settings.save', { settings: { ...s, payments: { ...s.payments, card: true } }, version }));
    const real = globalThis.fetch;
    let sent;
    let down = false;
    globalThis.fetch = async (_u, o) => {
      sent = o.body;
      return down ? new Response('{}', { status: 500 }) : new Response(JSON.stringify({ id: 'cs_1', url: 'https://checkout.stripe.test/1' }));
    };
    const event = async (type, id, extra = {}) => {
      const raw = JSON.stringify({ type, data: { object: { metadata: { order_id: String(id) }, ...extra } } });
      const t = Math.floor(Date.now() / 1000);
      const sig = createHmac('sha256', process.env.STRIPE_WEBHOOK_SECRET).update(`${t}.${raw}`).digest('hex');
      const make = (h) => new Request('https://toromac.test/api/stripe-webhook', { method: 'POST', body: raw, headers: { 'stripe-signature': h } });
      assert.equal((await webhook(make(`t=${t},v1=${'0'.repeat(64)}`))).status, 400);
      assert.equal((await webhook(make(`t=${t},v1=${sig}`))).status, 200);
    };
    const last = async () => ok(await get('orders')).orders[0];
    const left = async () => (await pub()).products.find((x) => x.id === 'perfil-guia-uhmw').stock['length=1000'];
    assert.equal(ok(await call(shop, 'POST', {}, webOrder({ pay: 'card' }))).redirect, 'https://checkout.stripe.test/1');
    let o = await last();
    assert.equal(sent.get('line_items[0][price_data][unit_amount]'), String(Math.round(o.totals.total * 100)));
    assert.equal(o.status, 'pending_payment');
    assert.match(o.number, /^T\d\d-0002$/); // ni los intentos fallidos ni las pruebas dejan huecos
    await event('checkout.session.completed', o.id, { payment_status: 'paid' });
    await event('checkout.session.completed', o.id, { payment_status: 'paid' });
    o = await last();
    assert.deepEqual([o.status, o.paymentStatus], ['new', 'paid']);
    ok(await call(shop, 'POST', {}, webOrder({ pay: 'card' })));
    assert.equal(await left(), 4);
    await event('checkout.session.expired', (await last()).id);
    assert.equal((await last()).status, 'cancelled');
    assert.equal(await left(), 5);
    down = true;
    fails(await call(shop, 'POST', {}, webOrder({ pay: 'card' })), 502, 'stripe');
    assert.equal(await left(), 5);
    globalThis.fetch = real;
  },
  'fotos: solo imágenes reales': async () => {
    fails(await post('image.upload', { data: Buffer.from('<svg onload=alert(1)>'.repeat(20)).toString('base64') }), 400, 'image');
    const bytes = Buffer.concat([Buffer.from('RIFF\0\0\0\0WEBPVP8 '), Buffer.alloc(300)]);
    const { url } = ok(await post('image.upload', { data: bytes.toString('base64') }));
    const r = await call(image, 'GET', { id: url.split('=')[1] });
    assert.equal(r.headers['Content-Type'], 'image/webp');
    assert.ok(Buffer.compare(r.body, bytes) === 0);
    assert.equal((await call(image, 'GET', { id: '../../etc' })).code, 404);
  },
  'cerrar sesión y quitar permisos': async () => {
    process.env.ADMIN_EMAILS = 'otro@toromac.test';
    fails(await get('session'), 401);
    process.env.ADMIN_EMAILS = 'admin@toromac.test';
    ok(await get('session'));
    ok(await post('logout'));
    fails(await get('session'), 401);
  },
};

let k = 0;
const TOTAL = (qty) => Math.round((Math.round(qty * 14.9 * 100) / 100 + 14.9) * 121) / 100;
function webOrder({ qty = 1, key, pay = 'transfer', email = 'cliente@x.test' } = {}) {
  return {
    key: key || `clave-de-prueba-${++k}`, lang: 'es', shippingMethod: 'standard', paymentMethod: pay, notes: '', expectedTotal: TOTAL(qty),
    customer: { company: 'ACME SL', taxId: 'B00000000', contact: 'Ana', email, phone: '', address: 'Calle 1', city: 'Jaén', postcode: '23000', country: 'España' },
    lines: [{ id: 'perfil-guia-uhmw', options: { length: '1000' }, qty }],
  };
}

for (const [name, fn] of Object.entries(tests)) {
  try {
    await fn();
    console.log(`  ok  ${name}`);
  } catch (e) {
    console.log(`FALLO ${name}\n`, e);
    process.exit(1);
  }
}
console.log(`${Object.keys(tests).length} pruebas correctas`);
process.exit(0);
