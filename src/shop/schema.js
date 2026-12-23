// Validación compartida por el panel y la API (Zod). Los mensajes se muestran
// tal cual al usuario del panel.
import { z } from 'zod';

const text = (max, msg) => (msg ? z.string().trim().min(1, msg).max(max) : z.string().trim().max(max));
const bi = (max, msg) => z.object({ es: text(max, msg), en: text(max) });
const id = z.string().trim().regex(/^[a-z0-9][a-z0-9-]{0,79}$/, 'Identificador no válido');
const slug = (msg) => z.string().trim().max(90).regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, msg);
const price = z
  .number({ invalid_type_error: 'Escribe un precio' })
  .min(0, 'El precio no puede ser negativo')
  .max(1000000, 'Precio demasiado alto');
const unique = (list) => new Set(list).size === list.length;

export const productSchema = z
  .object({
    id,
    sku: text(60).default(''),
    status: z.enum(['active', 'hidden']),
    slug: z.object({
      es: slug('La dirección web solo admite minúsculas, números y guiones'),
      en: slug('La dirección web en inglés solo admite minúsculas, números y guiones'),
    }),
    brand: text(60),
    category: z.string().trim().min(1, 'Elige una categoría').max(60),
    family: text(80),
    familyLabel: bi(60),
    variantLabel: bi(60),
    featured: z.boolean(),
    name: bi(160, 'Escribe el nombre del producto'),
    short: bi(400),
    description: bi(6000),
    images: z
      .array(z.string().regex(/^\/(images\/products\/[\w.-]+|api\/shop-image\?id=[a-f0-9-]{36})$/, 'Imagen no válida'))
      .max(12, 'Máximo 12 fotos'),
    unit: bi(20, 'Indica la unidad de venta (ud., m…)'),
    price,
    tiers: z
      .array(
        z.object({
          min: z.number({ invalid_type_error: 'Indica la cantidad del descuento' }).int().min(1).max(1000000),
          discount: z
            .number({ invalid_type_error: 'Indica el porcentaje del descuento' })
            .min(0)
            .max(0.95, 'El descuento máximo es del 95 %'),
        })
      )
      .max(8)
      .refine((t) => unique(t.map((x) => x.min)), 'Hay dos descuentos con la misma cantidad'),
    minQty: z.number({ invalid_type_error: 'Indica la cantidad mínima' }).int().min(1, 'La cantidad mínima es 1').max(100000),
    step: z.number({ invalid_type_error: 'Indica de cuánto en cuánto se vende' }).int().min(1).max(100000),
    availability: z.enum(['always', 'request', 'track']),
    whenOut: z.enum(['block', 'request']),
    options: z
      .array(
        z.object({
          id,
          label: bi(60, 'Pon nombre a la opción'),
          values: z
            .array(z.object({ id, label: bi(80, 'Pon nombre a cada valor de la opción'), price: price.nullable() }))
            .min(1, 'Cada opción necesita al menos un valor')
            .max(20)
            .refine((v) => unique(v.map((x) => x.id)), 'Hay valores repetidos en una opción'),
        })
      )
      .max(3, 'Máximo 3 opciones por producto')
      .refine((o) => unique(o.map((x) => x.id)), 'Hay opciones repetidas')
      .refine(
        (o) => o.filter((x) => x.values.some((v) => v.price != null)).length <= 1,
        'Solo una de las opciones puede cambiar el precio'
      ),
    specs: z.array(z.object({ label: bi(80, 'Falta el nombre de una característica'), value: bi(300) })).max(40),
    catalogProduct: text(120),
  })
  .refine((p) => p.status !== 'active' || p.images.length > 0, {
    message: 'Añade al menos una foto para publicarlo',
    path: ['images'],
  })
  .refine((p) => p.options.reduce((n, o) => n * o.values.length, 1) <= 100, {
    message: 'Demasiadas combinaciones de opciones (máximo 100)',
    path: ['options'],
  });

export const settingsSchema = z.object({
  ordersEnabled: z.boolean(),
  payments: z.object({ card: z.boolean(), transfer: z.boolean(), terms: z.boolean() }),
  transferInfo: bi(1000),
  vat: z.number({ invalid_type_error: 'Indica el IVA' }).min(0).max(0.5, 'El IVA no puede superar el 50 %'),
  shipping: z.object({
    freeFrom: price.nullable(),
    methods: z
      .array(z.object({ id, label: bi(80, 'Pon nombre a cada método de envío'), price, freeEligible: z.boolean() }))
      .min(1, 'Hace falta al menos un método de envío')
      .max(6)
      .refine((m) => unique(m.map((x) => x.id)), 'Hay métodos de envío repetidos'),
  }),
  stockTexts: z.object({
    in: bi(80, 'Falta el texto de «disponible»'),
    request: bi(80, 'Falta el texto de «bajo pedido»'),
    out: bi(80, 'Falta el texto de «agotado»'),
  }),
  categories: z
    .array(z.object({ id, label: bi(60, 'Pon nombre a cada categoría') }))
    .min(1, 'Hace falta al menos una categoría')
    .max(20)
    .refine((c) => unique(c.map((x) => x.id)), 'Hay categorías repetidas'),
  notifyEmail: z.union([z.literal(''), z.string().trim().email('El email de avisos no es válido')]),
});

export const customerSchema = z.object({
  company: text(160),
  taxId: text(40),
  contact: text(120, 'required'),
  email: z.string().trim().email('email').max(160),
  phone: text(40),
  address: text(240, 'required'),
  city: text(120, 'required'),
  postcode: text(20, 'required'),
  country: text(80, 'required'),
});

export const orderSchema = z.object({
  lang: z.enum(['es', 'en']).default('es'),
  customer: customerSchema,
  notes: text(2000).default(''),
  shippingMethod: z.string().max(80),
  paymentMethod: z.enum(['card', 'transfer', 'terms']),
  expectedTotal: z.number().optional(),
  lines: z
    .array(
      z.object({
        id: z.string().max(80),
        options: z.record(z.string().max(80)).default({}),
        qty: z.number().int().min(1).max(100000),
      })
    )
    .min(1)
    .max(60),
});

// Mensajes de error legibles: [{ path: 'name.es', message }]
export const issues = (error) => error.issues.map((i) => ({ path: i.path.join('.'), message: i.message }));
