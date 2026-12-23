// Avisos de Stripe. Firma web estándar (Request/Response) porque la
// comprobación de la firma necesita el cuerpo exacto, sin procesar.
import { cancelUnpaid, markPaid } from '../server/shop/orders.js';
import { stripeReady, verifyWebhook } from '../server/shop/stripe.js';

export async function POST(request) {
  if (!stripeReady()) return new Response('not configured', { status: 503 });
  const event = verifyWebhook(await request.text(), request.headers.get('stripe-signature'));
  if (!event) return new Response('bad signature', { status: 400 });
  const session = event.data?.object || {};
  const id = Number(session.metadata?.order_id);
  try {
    if (Number.isInteger(id) && id > 0) {
      const paid = event.type === 'checkout.session.async_payment_succeeded' ||
        (event.type === 'checkout.session.completed' && session.payment_status === 'paid');
      if (paid) await markPaid(id, new URL(request.url).origin);
      else if (event.type === 'checkout.session.expired') await cancelUnpaid(id, 'El cliente no completó el pago con tarjeta');
      else if (event.type === 'checkout.session.async_payment_failed') await cancelUnpaid(id, 'El pago ha sido rechazado');
    }
  } catch (e) {
    console.error('[stripe-webhook]', event.type, e);
    return new Response('error', { status: 500 }); // Stripe lo reintenta
  }
  return new Response('ok');
}
