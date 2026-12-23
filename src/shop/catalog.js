// Catálogo de la tienda de consumibles (VISTA PREVIA).
// PRECIOS DE EJEMPLO, sin IVA. No son precios reales de Toromac.
//
// Modelo:
// - Cada entrada es una referencia vendible (SKU) con su ficha.
// - `family` agrupa referencias hermanas (p. ej. capacidades de un cangilón o
//   materiales de una cadena); la ficha muestra un selector para saltar entre ellas.
// - `options` son elecciones dentro de la misma referencia. Un valor con
//   `price` sustituye al precio base (p. ej. longitud del perfil guía); sin
//   `price` es solo una especificación del pedido (p. ej. para qué cangilón es la cadena).
// - `brand`: marca que se muestra en la etiqueta destacada.
// - `tiers`: descuento por cantidad, aplicado a toda la línea.

const BUCKET_TIERS = [
  { min: 1, discount: 0 },
  { min: 50, discount: 0.08 },
  { min: 200, discount: 0.15 },
];
const CHAIN_TIERS = [
  { min: 1, discount: 0 },
  { min: 20, discount: 0.05 },
  { min: 50, discount: 0.1 },
];
const GUIDE_TIERS = [
  { min: 1, discount: 0 },
  { min: 10, discount: 0.06 },
  { min: 30, discount: 0.12 },
];

export const SHOP_CATEGORIES = [
  { id: 'cangilones', label: { es: 'Cangilones', en: 'Buckets' } },
  { id: 'cadenas', label: { es: 'Cadenas', en: 'Chains' } },
  { id: 'guias', label: { es: 'Perfiles guía', en: 'Guide profiles' } },
];

const BRAND = 'Marobera';

const UNIT = { es: 'ud.', en: 'pc' };
const METRE = { es: 'm', en: 'm' };

const IN_STOCK = { es: 'En stock · envío en 24/48 h', en: 'In stock · ships in 24/48 h' };
const ON_REQUEST = { es: 'Bajo pedido · envío en 5-7 días', en: 'Made to order · ships in 5-7 days' };

function bucket({ line, cap, price, image, gallery, stock = IN_STOCK, featured = false }) {
  const natural = line === 'natural';
  const id = natural ? `calyon-natural-${cap}l` : `calyon-x-${cap}l`;
  return {
    id,
    slug: {
      es: natural ? `cangilon-calyon-natural-${cap}l` : `cangilon-calyon-x-metal-detectable-${cap}l`,
      en: natural ? `calyon-natural-bucket-${cap}l` : `calyon-x-metal-detectable-bucket-${cap}l`,
    },
    brand: BRAND,
    category: 'cangilones',
    family: natural ? 'calyon-natural' : 'calyon-x',
    familyLabel: { es: 'Capacidad', en: 'Capacity' },
    variantLabel: `${cap} L`,
    featured,
    name: {
      es: natural ? `Cangilón Marobera CALYON Natural ${cap} L` : `Cangilón Marobera CALYON X Metal-Detectable ${cap} L`,
      en: natural ? `Marobera CALYON Natural bucket ${cap} L` : `Marobera CALYON X Metal-Detectable bucket ${cap} L`,
    },
    short: {
      es: natural
        ? `Recambio para elevadores Marobera. Poliamida PA6 apta para contacto alimentario, ${cap} litros.`
        : `Recambio para elevadores Marobera. Poliamida detectable por metales, ${cap} litros.`,
      en: natural
        ? `Spare part for Marobera elevators. Food-contact PA6 polyamide, ${cap} litres.`
        : `Spare part for Marobera elevators. Metal-detectable polyamide, ${cap} litres.`,
    },
    description: {
      es: natural
        ? 'Cangilón de recambio marca Marobera, inyectado en poliamida PA6 virgen y apto para contacto alimentario. Pared interior nervada y geometría sin ángulos de retención para un vaciado completo y una limpieza rápida. Bulones laterales integrados para el montaje sobre cadena. Para elevadores de cangilones Marobera y Toromac tipo Z, C, O y móvil.'
        : 'Cangilón de recambio marca Marobera en poliamida con aditivo metálico: si se desprende un fragmento, el detector de metales de la línea lo identifica y lo rechaza. Requisito habitual en farma, nutracéutica y líneas alimentarias certificadas. Misma geometría y montaje que la gama Natural, para elevadores Marobera y Toromac tipo Z, C, O y móvil.',
      en: natural
        ? 'Marobera replacement bucket, injection-moulded in virgin food-contact PA6 polyamide. Ribbed inner wall and no-retention geometry for complete emptying and quick cleaning. Integrated side pins for chain mounting. For Marobera and Toromac Z, C, O and mobile bucket elevators.'
        : 'Marobera replacement bucket in polyamide with a metallic additive: if a fragment breaks off, the line metal detector identifies and rejects it. A common requirement in pharma, nutraceutical and certified food lines. Same geometry and mounting as the Natural range, for Marobera and Toromac Z, C, O and mobile elevators.',
    },
    images: [image, ...(gallery || [])],
    unit: UNIT,
    price,
    tiers: BUCKET_TIERS,
    minQty: 1,
    step: 1,
    stock,
    specs: [
      { label: { es: 'Marca', en: 'Brand' }, value: BRAND },
      { label: { es: 'Capacidad', en: 'Capacity' }, value: `${cap} L` },
      {
        label: { es: 'Material', en: 'Material' },
        value: natural
          ? { es: 'Poliamida PA6 virgen', en: 'Virgin PA6 polyamide' }
          : { es: 'Poliamida PA6 metal-detectable', en: 'Metal-detectable PA6 polyamide' },
      },
      {
        label: { es: 'Color', en: 'Colour' },
        value: natural ? { es: 'Azul', en: 'Blue' } : { es: 'Azul grisáceo', en: 'Steel blue' },
      },
      { label: { es: 'Contacto alimentario', en: 'Food contact' }, value: { es: 'Sí', en: 'Yes' } },
      {
        label: { es: 'Detectable por metales', en: 'Metal detectable' },
        value: natural ? { es: 'No', en: 'No' } : { es: 'Sí', en: 'Yes' },
      },
      {
        label: { es: 'Compatibilidad', en: 'Compatibility' },
        value: { es: 'Elevadores Marobera y Toromac tipo Z, C, O y móvil', en: 'Marobera and Toromac Z, C, O and mobile elevators' },
      },
    ],
    catalogProduct: natural ? `cangilon-calyon-natural-${cap}l` : `cangilon-calyon-x-metal-detectable-${cap}l`,
  };
}

const IMG = '/images/products/';

export const SHOP_PRODUCTS = [
  bucket({
    line: 'natural', cap: 2, price: 3.9, featured: true,
    image: `${IMG}cangilon-calyon-natural-2l.webp`, gallery: [`${IMG}cangilon-calyon-natural-2l-detalle.webp`],
  }),
  bucket({
    line: 'natural', cap: 5, price: 6.4,
    image: `${IMG}cangilon-calyon-natural-5l.webp`, gallery: [`${IMG}cangilon-calyon-natural-5l-detalle.webp`],
  }),
  bucket({ line: 'natural', cap: 7, price: 8.9, image: `${IMG}cangilon-calyon-natural-7l.jpg`, stock: ON_REQUEST }),
  bucket({ line: 'natural', cap: 10, price: 12.5, image: `${IMG}cangilon-calyon-natural-10l.jpg`, stock: ON_REQUEST }),
  bucket({
    line: 'x', cap: 2, price: 6.2, featured: true,
    image: `${IMG}cangilon-calyon-x-metal-detectable-2l.webp`,
    gallery: [`${IMG}cangilon-calyon-x-metal-detectable-2l-detalle.webp`],
  }),
  bucket({
    line: 'x', cap: 5, price: 9.8,
    image: `${IMG}cangilon-calyon-x-metal-detectable-5l.webp`,
    gallery: [`${IMG}cangilon-calyon-x-metal-detectable-5l-detalle.webp`],
  }),
  bucket({ line: 'x', cap: 7, price: 13.4, image: `${IMG}cangilon-calyon-x-metal-detectable-7l.jpg`, stock: ON_REQUEST }),
  bucket({ line: 'x', cap: 10, price: 18.9, image: `${IMG}cangilon-calyon-x-metal-detectable-10l.jpg`, stock: ON_REQUEST }),

  ...['carbono', 'inox'].map((mat) => {
    const inox = mat === 'inox';
    return {
      id: `cadena-10b-${mat}`,
      slug: {
        es: `cadena-10b-bulones-prolongados-${inox ? 'inox' : 'acero-carbono'}`,
        en: `10b-chain-extended-pins-${inox ? 'stainless-steel' : 'carbon-steel'}`,
      },
      brand: BRAND,
      category: 'cadenas',
      family: 'cadena-10b',
      familyLabel: { es: 'Material', en: 'Material' },
      variantLabel: inox ? { es: 'Inox', en: 'Stainless' } : { es: 'Acero al carbono', en: 'Carbon steel' },
      featured: true,
      name: {
        es: `Cadena 10B para elevador Marobera · ${inox ? 'inox' : 'acero al carbono'}`,
        en: `10B chain for Marobera elevators · ${inox ? 'stainless steel' : 'carbon steel'}`,
      },
      short: {
        es: inox
          ? 'Con bulones prolongados para cangilones Marobera, en acero inoxidable. Venta por metros.'
          : 'Con bulones prolongados para cangilones Marobera, en acero al carbono. Venta por metros.',
        en: inox
          ? 'Extended pins for Marobera buckets, in stainless steel. Sold by the metre.'
          : 'Extended pins for Marobera buckets, in carbon steel. Sold by the metre.',
      },
      description: {
        es: inox
          ? 'Cadena de rodillos simple ISO 606 10B-1 en acero inoxidable, adaptada a elevadores de cangilones Marobera: los bulones prolongados permiten el montaje directo de los cangilones de 2L, 5L, 7L y 10L. Indicada para alimentación, farma y entornos de lavado frecuente donde el acero al carbono se corroe. Se suministra cortada a medida con eslabón de unión.'
          : 'Cadena de rodillos simple ISO 606 10B-1 en acero al carbono, adaptada a elevadores de cangilones Marobera: los bulones prolongados permiten el montaje directo de los cangilones de 2L, 5L, 7L y 10L. La opción más económica para elevadores en entornos secos. Se suministra cortada a medida con eslabón de unión.',
        en: inox
          ? 'ISO 606 10B-1 single-strand stainless steel roller chain adapted to Marobera bucket elevators: its extended pins take the 2L, 5L, 7L and 10L buckets directly. Suited to food, pharma and frequent wash-down environments where carbon steel corrodes. Supplied cut to length with a connecting link.'
          : 'ISO 606 10B-1 single-strand carbon steel roller chain adapted to Marobera bucket elevators: its extended pins take the 2L, 5L, 7L and 10L buckets directly. The most economical option for elevators in dry environments. Supplied cut to length with a connecting link.',
      },
      images: inox
        ? [`${IMG}cadena-10b-bulones-prolongados-inox.webp`, `${IMG}cadena-10b-bulones-prolongados-inox-detalle.webp`]
        : [
            `${IMG}cadena-10b-bulones-prolongados-acero-carbono.webp`,
            `${IMG}cadena-10b-bulones-prolongados-acero-carbono-detalle.webp`,
          ],
      unit: METRE,
      price: inox ? 68 : 24.5,
      tiers: CHAIN_TIERS,
      minQty: 1,
      step: 1,
      stock: IN_STOCK,
      options: [
        {
          id: 'bucketSize',
          label: { es: 'Tipo de cangilón', en: 'Bucket type' },
          values: [
            { id: '2l', label: { es: 'Para cangilón de 2L', en: 'For 2L bucket' } },
            { id: '5-10l', label: { es: 'Para cangilón de 5L, 7L y 10L', en: 'For 5L, 7L and 10L buckets' } },
          ],
        },
      ],
      specs: [
        { label: { es: 'Marca', en: 'Brand' }, value: BRAND },
        {
          label: { es: 'Compatibilidad', en: 'Compatibility' },
          value: { es: 'Elevadores de cangilones Marobera', en: 'Marobera bucket elevators' },
        },
        { label: { es: 'Norma', en: 'Standard' }, value: 'ISO 606 10B-1' },
        { label: { es: 'Paso', en: 'Pitch' }, value: '15,875 mm (5/8")' },
        { label: { es: 'Diámetro de rodillo', en: 'Roller diameter' }, value: '10,16 mm' },
        { label: { es: 'Ancho interior', en: 'Inner width' }, value: '9,65 mm' },
        {
          label: { es: 'Material', en: 'Material' },
          value: inox ? { es: 'Acero inoxidable', en: 'Stainless steel' } : { es: 'Acero al carbono', en: 'Carbon steel' },
        },
        {
          label: { es: 'Bulones', en: 'Pins' },
          value: { es: 'Prolongados, a un lado', en: 'Extended, one side' },
        },
      ],
      catalogProduct: `cadena-elevador-marobera-10b-${inox ? 'inox' : 'acero-carbono'}`,
    };
  }),

  {
    id: 'perfil-guia-uhmw',
    slug: { es: 'perfil-guia-cadena-uhmw-pe', en: 'uhmw-pe-chain-guide-profile' },
    brand: BRAND,
    category: 'guias',
    featured: true,
    name: { es: 'Perfil guía de cadena para elevador Marobera', en: 'Chain guide profile for Marobera elevators' },
    short: {
      es: 'Polietileno UHMW-PE de baja fricción para guiar la cadena 10B del elevador.',
      en: 'Low-friction UHMW-PE polyethylene to guide the 10B elevator chain.',
    },
    description: {
      es: 'Perfil guía mecanizado en UHMW-PE con canal escalonado para el guiado de la cadena de rodillos 10B en elevadores de cangilones Marobera. Bajo coeficiente de fricción, alta resistencia al desgaste y autolubricante: reduce el ruido y alarga la vida de la cadena. Se suministra con taladros avellanados para tornillería inox.',
      en: 'Machined UHMW-PE guide profile with a stepped channel for guiding the 10B roller chain in Marobera bucket elevators. Low friction, high wear resistance and self-lubricating: reduces noise and extends chain life. Supplied with countersunk holes for stainless fasteners.',
    },
    images: [`${IMG}perfil-guia-cadena-uhmw-pe.webp`, `${IMG}perfil-guia-cadena-uhmw-pe-detalle.webp`],
    unit: UNIT,
    price: 14.9,
    tiers: GUIDE_TIERS,
    minQty: 1,
    step: 1,
    stock: IN_STOCK,
    options: [
      {
        id: 'length',
        label: { es: 'Longitud', en: 'Length' },
        values: [
          { id: '1000', label: { es: '1 m', en: '1 m' }, price: 14.9 },
          { id: '2000', label: { es: '2 m', en: '2 m' }, price: 27.5 },
          { id: '3000', label: { es: '3 m', en: '3 m' }, price: 39.9 },
        ],
      },
    ],
    specs: [
      { label: { es: 'Marca', en: 'Brand' }, value: BRAND },
      {
        label: { es: 'Compatibilidad', en: 'Compatibility' },
        value: { es: 'Elevadores de cangilones Marobera', en: 'Marobera bucket elevators' },
      },
      { label: { es: 'Material', en: 'Material' }, value: 'UHMW-PE 1000' },
      { label: { es: 'Color', en: 'Colour' }, value: { es: 'Verde', en: 'Green' } },
      { label: { es: 'Cadena compatible', en: 'Compatible chain' }, value: '10B-1' },
      { label: { es: 'Temperatura de uso', en: 'Service temperature' }, value: '-100 / +80 °C' },
      { label: { es: 'Fijación', en: 'Fastening' }, value: { es: 'Taladros avellanados', en: 'Countersunk holes' } },
    ],
    catalogProduct: 'perfil-guia-cadena-elevador-marobera',
  },
];

export const SHIPPING = {
  freeFrom: 250, // base imponible a partir de la que el envío estándar es gratis
  methods: [
    { id: 'standard', label: { es: 'Estándar 24/48 h', en: 'Standard 24/48 h' }, price: 14.9 },
    { id: 'express', label: { es: 'Urgente 24 h', en: 'Express 24 h' }, price: 29.9 },
  ],
};

export const VAT = 0.21;

// ── Helpers ──────────────────────────────────────────────────────────────

export function tr(value, lang) {
  if (value == null) return '';
  if (typeof value === 'string' || typeof value === 'number') return String(value);
  return value[lang] ?? value.es ?? '';
}

export function getShopProduct(slug, lang) {
  return SHOP_PRODUCTS.find((p) => p.slug[lang] === slug || p.slug.es === slug || p.id === slug) || null;
}

export function getShopProductById(id) {
  return SHOP_PRODUCTS.find((p) => p.id === id) || null;
}

export function getFamily(product) {
  if (!product?.family) return [];
  return SHOP_PRODUCTS.filter((p) => p.family === product.family);
}

export function defaultOptions(product) {
  const out = {};
  for (const o of product.options || []) out[o.id] = o.values[0].id;
  return out;
}

// ¿Las opciones guardadas siguen existiendo en la ficha? (carritos antiguos)
export function hasValidOptions(product, options = {}) {
  return (product.options || []).every((o) => o.values.some((v) => v.id === options[o.id]));
}

// Precio unitario antes de descuento, según opciones elegidas.
export function unitPrice(product, options = {}) {
  let price = product.price;
  for (const o of product.options || []) {
    const v = o.values.find((x) => x.id === options[o.id]);
    if (v?.price != null) price = v.price;
  }
  return price;
}

export function tierFor(product, qty) {
  const tiers = product.tiers || [{ min: 1, discount: 0 }];
  return [...tiers].reverse().find((t) => qty >= t.min) || tiers[0];
}

export function fromPrice(product) {
  const prices = (product.options || []).flatMap((o) => o.values.map((v) => v.price).filter((p) => p != null));
  return prices.length ? Math.min(...prices) : product.price;
}

export function lineTotals(product, options, qty) {
  const unit = unitPrice(product, options);
  const tier = tierFor(product, qty);
  const gross = unit * qty;
  const discount = gross * tier.discount;
  return { unit, tier, gross, discount, net: gross - discount, unitNet: unit * (1 - tier.discount) };
}

export function formatPrice(value, lang) {
  return new Intl.NumberFormat(lang === 'en' ? 'en-IE' : 'es-ES', {
    style: 'currency',
    currency: 'EUR',
  }).format(value);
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
