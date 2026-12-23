// Normaliza un producto del catálogo inicial (src/shop/catalog.js) a la forma
// completa que se guarda en la base y edita el panel (ver productSchema).
const bi = (v) => (v == null ? { es: '', en: '' } : typeof v === 'object' ? v : { es: String(v), en: String(v) });

export function toRecord(p) {
  return {
    id: p.id,
    sku: p.sku || '',
    status: p.status || 'active',
    slug: p.slug,
    brand: p.brand || '',
    category: p.category,
    family: p.family || '',
    familyLabel: bi(p.familyLabel),
    variantLabel: bi(p.variantLabel),
    featured: !!p.featured,
    name: bi(p.name),
    short: bi(p.short),
    description: bi(p.description),
    images: p.images,
    unit: bi(p.unit),
    price: p.price,
    tiers: p.tiers || [],
    minQty: p.minQty || 1,
    step: p.step || 1,
    availability: p.availability || 'always',
    whenOut: p.whenOut || 'block',
    options: (p.options || []).map((o) => ({
      id: o.id.toLowerCase(),
      label: bi(o.label),
      values: o.values.map((v) => ({ id: v.id, label: bi(v.label), price: v.price ?? null })),
    })),
    specs: (p.specs || []).map((s) => ({ label: bi(s.label), value: bi(s.value) })),
    catalogProduct: p.catalogProduct || '',
  };
}
