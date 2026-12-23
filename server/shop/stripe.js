// Pago con tarjeta (Stripe Checkout). Se activa solo al definir en Vercel
// STRIPE_SECRET_KEY y STRIPE_WEBHOOK_SECRET; sin ellas no se ofrece tarjeta.
// Webhook: https://toromac.com/api/stripe-webhook con los eventos
// checkout.session.completed, checkout.session.async_payment_succeeded,
// checkout.session.async_payment_failed y checkout.session.expired.
import { createHmac, timingSafeEqual } from 'node:crypto';

export const stripeReady = () => !!process.env.STRIPE_SECRET_KEY && !!process.env.STRIPE_WEBHOOK_SECRET;

async function call(path, params) {
  const r = await fetch(`https://api.stripe.com/v1/${path}`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${process.env.STRIPE_SECRET_KEY}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: new URLSearchParams(params),
    signal: AbortSignal.timeout(12000),
  });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(`stripe ${r.status}: ${data.error?.message || 'error'}`);
  return data;
}

export function createCheckout(order, { siteUrl, returnPath }) {
  const back = `${siteUrl}${returnPath}`;
  return call('checkout/sessions', {
    mode: 'payment',
    'line_items[0][quantity]': '1',
    'line_items[0][price_data][currency]': 'eur',
    'line_items[0][price_data][unit_amount]': String(Math.round(order.totals.total * 100)),
    'line_items[0][price_data][product_data][name]': `${order.lang === 'en' ? 'Order' : 'Pedido'} ${order.number} · Toromac`,
    customer_email: order.customer.email,
    client_reference_id: String(order.id),
    'metadata[order_id]': String(order.id),
    locale: order.lang,
    success_url: `${back}?pago=ok&pedido=${encodeURIComponent(order.number)}`,
    cancel_url: `${back}?pago=cancelado`,
    expires_at: String(Math.floor(Date.now() / 1000) + 31 * 60),
  });
}

export const expireCheckout = (session) => call(`checkout/sessions/${encodeURIComponent(session)}/expire`, {});

export function verifyWebhook(raw, header, now = Date.now()) {
  const parts = String(header || '').split(',').map((p) => p.trim().split('='));
  const t = parts.find(([k]) => k === 't')?.[1];
  if (!t || Math.abs(now / 1000 - Number(t)) > 300) return null;
  const expected = createHmac('sha256', process.env.STRIPE_WEBHOOK_SECRET).update(`${t}.${raw}`).digest();
  const ok = parts.some(([k, v]) => {
    if (k !== 'v1') return false;
    const got = Buffer.from(v || '', 'hex');
    return got.length === expected.length && timingSafeEqual(got, expected);
  });
  return ok ? JSON.parse(raw) : null;
}
