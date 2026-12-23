// Lógica de la tienda compartida por la web, el panel /admin y la API.
// Sin dependencias del navegador ni de React: también se ejecuta en Node.

export const round2 = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100;

export function tr(value, lang) {
  if (value == null) return '';
  if (typeof value === 'string' || typeof value === 'number') return String(value);
  return value[lang] || value.es || value.en || '';
}

export function formatPrice(value, lang) {
  return new Intl.NumberFormat(lang === 'en' ? 'en-IE' : 'es-ES', { style: 'currency', currency: 'EUR' }).format(value);
}

export function slugify(text) {
  return String(text || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 90)
    .replace(/-+$/, '');
}

// ── Opciones y variantes ────────────────────────────────────────────────

export function defaultOptions(product) {
  const out = {};
  for (const o of product.options || []) out[o.id] = o.values[0].id;
  return out;
}

// ¿Las opciones guardadas siguen existiendo en la ficha? (carritos antiguos)
export function hasValidOptions(product, options = {}) {
  return (product.options || []).every((o) => o.values.some((v) => v.id === options?.[o.id]));
}

export function optionsLabel(product, options, lang) {
  return (product.options || [])
    .map((o) => {
      const v = o.values.find((x) => x.id === options?.[o.id]);
      return v ? `${tr(o.label, lang)}: ${tr(v.label, lang)}` : null;
    })
    .filter(Boolean)
    .join(' · ');
}

// Clave de inventario: una por combinación de opciones ('' si no tiene).
export function variantKey(product, options = {}) {
  return (product.options || []).map((o) => `${o.id}=${options?.[o.id] ?? ''}`).join('&');
}

export function listVariants(product) {
  let combos = [{}];
  for (const o of product.options || []) {
    combos = combos.flatMap((c) => o.values.map((v) => ({ ...c, [o.id]: v.id })));
  }
  return combos.map((options) => ({
    key: variantKey(product, options),
    options,
    label: (product.options || [])
      .map((o) => tr(o.values.find((v) => v.id === options[o.id])?.label, 'es'))
      .join(' · '),
  }));
}

export function getFamily(products, product) {
  if (!product?.family) return [];
  return products.filter((p) => p.family === product.family);
}

// ── Precios ─────────────────────────────────────────────────────────────

// Precio unitario antes de descuento, según opciones elegidas.
export function unitPrice(product, options = {}) {
  let price = product.price;
  for (const o of product.options || []) {
    const v = o.values.find((x) => x.id === options?.[o.id]);
    if (v?.price != null) price = v.price;
  }
  return price;
}

export function productTiers(product) {
  const tiers = [...(product.tiers || [])].sort((a, b) => a.min - b.min);
  return tiers.length && tiers[0].min <= 1 ? tiers : [{ min: 1, discount: 0 }, ...tiers];
}

export function tierFor(product, qty) {
  const tiers = productTiers(product);
  return [...tiers].reverse().find((t) => qty >= t.min) || tiers[0];
}

export function fromPrice(product) {
  const prices = (product.options || []).flatMap((o) => o.values.map((v) => v.price).filter((p) => p != null));
  return prices.length ? Math.min(...prices) : product.price;
}

export function lineTotals(product, options, qty) {
  const unit = unitPrice(product, options);
  const tier = tierFor(product, qty);
  const gross = round2(unit * qty);
  const net = round2(unit * qty * (1 - tier.discount));
  return { unit, tier, gross, net, discount: round2(gross - net), unitNet: unit * (1 - tier.discount) };
}

// Totales de un carrito o pedido. La API usa esta misma función: el importe que
// ve el cliente y el que se guarda en el pedido no pueden divergir.
export function calcTotals(lines, settings, shippingMethod) {
  const detailed = lines.map((l) => ({ ...l, ...lineTotals(l.product, l.options, l.qty) }));
  const gross = round2(detailed.reduce((s, l) => s + l.gross, 0));
  const subtotal = round2(detailed.reduce((s, l) => s + l.net, 0));
  const { methods, freeFrom } = settings.shipping;
  const method = methods.find((m) => m.id === shippingMethod) || methods[0];
  const freeStandard = freeFrom != null && subtotal >= freeFrom;
  const shipping = detailed.length === 0 ? 0 : method.freeEligible && freeStandard ? 0 : method.price;
  const vat = round2((subtotal + shipping) * settings.vat);
  return {
    lines: detailed,
    gross,
    discount: round2(gross - subtotal),
    subtotal,
    shipping,
    method,
    freeStandard,
    toFree: freeFrom == null ? 0 : Math.max(0, round2(freeFrom - subtotal)),
    vatRate: settings.vat,
    vat,
    total: round2(subtotal + shipping + vat),
  };
}

// ── Disponibilidad ──────────────────────────────────────────────────────

// Devuelve { state: 'in' | 'request' | 'out', max } para unas opciones, o para
// el producto en conjunto si no se pasan. `max` es null cuando no hay límite.
export function stockState(product, options) {
  if (product.availability === 'request') return { state: 'request', max: null };
  if (product.availability !== 'track') return { state: 'in', max: null };
  const stock = product.stock || {};
  const qty = options
    ? stock[variantKey(product, options)] || 0
    : Math.max(0, ...listVariants(product).map((v) => stock[v.key] || 0));
  if (product.whenOut === 'request') return { state: qty > 0 ? 'in' : 'request', max: null };
  return qty >= (product.minQty || 1) ? { state: 'in', max: qty } : { state: 'out', max: 0 };
}

// ── Pedidos ─────────────────────────────────────────────────────────────

export const ORDER_STATUS = {
  pending_payment: { label: 'Esperando pago', tone: 'amber' },
  new: { label: 'Nuevo', tone: 'blue' },
  preparing: { label: 'En preparación', tone: 'violet' },
  shipped: { label: 'Enviado', tone: 'cyan' },
  delivered: { label: 'Entregado', tone: 'green' },
  cancelled: { label: 'Cancelado', tone: 'gray' },
};
export const PAYMENT_STATUS = {
  pending: { label: 'Pendiente de cobro', tone: 'amber' },
  paid: { label: 'Pagado', tone: 'green' },
  refunded: { label: 'Devuelto', tone: 'gray' },
};
export const PAYMENT_METHOD = {
  card: { es: 'Tarjeta', en: 'Card' },
  transfer: { es: 'Transferencia', en: 'Bank transfer' },
  terms: { es: 'Pago a 30 días', en: '30-day terms' },
};
