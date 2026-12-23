// Emails de la tienda (Resend). En desarrollo, setMailer() evita envíos reales.
import { Resend } from 'resend';
import { formatPrice, PAYMENT_METHOD, tr } from '../../src/shop/model.js';

let send = async (msg) => {
  if (!process.env.RESEND_API_KEY) throw new Error('RESEND_API_KEY no configurada');
  const from = process.env.SENDER_EMAIL || 'Toromac <noreply@toromac.com>';
  const r = await new Resend(process.env.RESEND_API_KEY).emails.send({ from, ...msg });
  if (r.error) throw new Error(r.error.message || 'resend');
};
export const setMailer = (fn) => {
  send = fn;
};

const esc = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const nl = (s) => esc(s).replace(/\n/g, '<br>');

const shell = (title, body) => `<!doctype html><html><head><meta charset="utf-8"></head>
<body style="margin:0;background:#F4F4F6;font-family:'Helvetica Neue',Arial,sans-serif;color:#0A0A0A">
<div style="max-width:600px;margin:0 auto;padding:24px 12px">
<div style="background:#0A0A0A;color:#fff;padding:18px 24px;border-radius:10px 10px 0 0;font-weight:800;letter-spacing:1px">TOROMAC</div>
<div style="background:#fff;padding:28px 24px;border-radius:0 0 10px 10px;font-size:15px;line-height:1.55">
<h1 style="margin:0 0 16px;font-size:21px">${esc(title)}</h1>${body}</div></div></body></html>`;

export function sendLoginCode(email, code) {
  return send({
    to: [email],
    subject: `${code} es tu código de acceso a Toromac`,
    text: `Tu código de acceso al panel de Toromac es ${code}. Caduca en 10 minutos. Si no lo has pedido, ignora este mensaje.`,
    html: shell(
      'Tu código de acceso',
      `<p style="margin:0 0 16px">Escríbelo en la pantalla de entrada del panel:</p>
       <p style="margin:0 0 16px;font-size:34px;font-weight:800;letter-spacing:8px;color:#2B4FBF">${code}</p>
       <p style="margin:0;color:#6B7280;font-size:13px">Caduca en 10 minutos. Si no lo has pedido, ignora este mensaje: nadie puede entrar sin el código.</p>`
    ),
  });
}

function linesTable(order, lang) {
  const row = (a, b, bold) =>
    `<tr><td style="padding:6px 0;${bold ? 'font-weight:700' : 'color:#6B7280'}">${a}</td><td style="padding:6px 0;text-align:right;white-space:nowrap;${bold ? 'font-weight:700' : ''}">${b}</td></tr>`;
  const T = order.totals;
  const en = lang === 'en';
  return `<table style="width:100%;border-collapse:collapse;font-size:14px;margin:18px 0">
    ${order.lines
      .map(
        (l) => `<tr><td style="padding:10px 0;border-bottom:1px solid #E5E7EB"><strong>${esc(tr(l.name, lang))}</strong><br>
        <span style="color:#6B7280">${esc([tr(l.optionsLabel, lang), `${l.qty} ${tr(l.unit, lang)} × ${formatPrice(l.unitNet, lang)}`].filter(Boolean).join(' · '))}</span></td>
        <td style="padding:10px 0;border-bottom:1px solid #E5E7EB;text-align:right;white-space:nowrap">${formatPrice(l.net, lang)}</td></tr>`
      )
      .join('')}
    ${row(en ? 'Subtotal' : 'Subtotal', formatPrice(T.subtotal, lang))}
    ${row(`${en ? 'Shipping' : 'Envío'} · ${esc(tr(T.shippingLabel, lang))}`, formatPrice(T.shipping, lang))}
    ${row(`${en ? 'VAT' : 'IVA'} (${Math.round(T.vatRate * 1000) / 10} %)`, formatPrice(T.vat, lang))}
    ${row('Total', formatPrice(T.total, lang), true)}</table>`;
}

const addressBlock = (c) =>
  [c.company, c.taxId, c.contact, c.address, [c.postcode, c.city].filter(Boolean).join(' '), c.country, c.phone, c.email]
    .filter(Boolean)
    .map(esc)
    .join('<br>');

export function sendOrderToShop(order, to, siteUrl) {
  const list = (to || process.env.CONTACT_EMAIL || '').split(',').map((s) => s.trim()).filter(Boolean);
  if (!list.length) return Promise.resolve();
  return send({
    to: list,
    replyTo: order.customer.email || undefined,
    subject: `[Toromac] Nuevo pedido ${order.number} · ${formatPrice(order.totals.total, 'es')}`,
    text: `Nuevo pedido ${order.number}. Ábrelo en ${siteUrl}/admin/pedidos/${order.id}`,
    html: shell(
      `Nuevo pedido ${order.number}`,
      `<p style="margin:0">${addressBlock(order.customer)}</p>${linesTable(order, 'es')}
       <p>Pago: <strong>${esc(PAYMENT_METHOD[order.paymentMethod].es)}</strong></p>
       ${order.notes ? `<p>Observaciones: ${nl(order.notes)}</p>` : ''}
       <p><a href="${siteUrl}/admin/pedidos/${order.id}" style="display:inline-block;background:#2B4FBF;color:#fff;padding:12px 20px;border-radius:8px;text-decoration:none;font-weight:600">Abrir el pedido</a></p>`
    ),
  });
}

export function sendOrderToCustomer(order, settings) {
  if (!order.customer.email) return Promise.resolve();
  const en = order.lang === 'en';
  const info = order.paymentMethod === 'transfer' && order.paymentStatus === 'pending' ? tr(settings.transferInfo, order.lang) : '';
  return send({
    to: [order.customer.email],
    subject: en ? `Order ${order.number} received · Toromac` : `Pedido ${order.number} recibido · Toromac`,
    text: en ? `We have received your order ${order.number}.` : `Hemos recibido tu pedido ${order.number}.`,
    html: shell(
      en ? `Order ${order.number} received` : `Pedido ${order.number} recibido`,
      `<p style="margin:0">${en ? 'We have received your order. We will contact you when it ships.' : 'Hemos recibido tu pedido. Te avisaremos cuando salga.'}</p>
       ${linesTable(order, order.lang)}
       <p>${en ? 'Payment' : 'Pago'}: <strong>${esc(tr(PAYMENT_METHOD[order.paymentMethod], order.lang))}</strong></p>
       ${info ? `<p style="background:#F4F4F6;padding:14px;border-radius:8px">${nl(info)}<br>${en ? 'Reference' : 'Concepto'}: <strong>${order.number}</strong></p>` : ''}`
    ),
  });
}

export function sendShipped(order) {
  if (!order.customer.email) throw new Error('El pedido no tiene email');
  const en = order.lang === 'en';
  const t = order.tracking || {};
  const link = /^https?:\/\//.test(t.url || '') ? t.url : '';
  return send({
    to: [order.customer.email],
    subject: en ? `Order ${order.number} shipped · Toromac` : `Pedido ${order.number} enviado · Toromac`,
    text: `${en ? 'Your order is on its way' : 'Tu pedido está en camino'}. ${t.carrier || ''} ${t.code || ''} ${link}`,
    html: shell(
      en ? 'Your order is on its way' : 'Tu pedido está en camino',
      `<p style="margin:0">${en ? 'Order' : 'Pedido'} <strong>${order.number}</strong></p>
       ${t.carrier ? `<p>${en ? 'Carrier' : 'Transportista'}: <strong>${esc(t.carrier)}</strong></p>` : ''}
       ${t.code ? `<p>${en ? 'Tracking number' : 'Número de seguimiento'}: <strong>${esc(t.code)}</strong></p>` : ''}
       ${link ? `<p><a href="${esc(link)}" style="color:#2B4FBF;font-weight:600">${en ? 'Track shipment' : 'Seguir el envío'}</a></p>` : ''}`
    ),
  });
}
