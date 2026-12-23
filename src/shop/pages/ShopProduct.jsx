import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowUpRight, Check, ChevronRight, ShoppingCart } from 'lucide-react';
import BrandTag from '../../components/ui/BrandTag';
import Container from '../../components/ui/Container';
import NotFound from '../../pages/NotFound';
import { useLang } from '../../hooks/useLang';
import { useSetAlternates } from '../../hooks/useAlternates';
import { getProductById } from '../../hooks/useProducts';
import { useCart } from '../cart';
import { useShop } from '../data';
import {
  defaultOptions,
  formatPrice,
  getFamily,
  hasValidOptions,
  lineTotals,
  productTiers,
  stockState,
  tierFor,
  tr,
  unitPrice,
} from '../model';
import { Price, QuantityStepper, ShopProductCard, ShopSeo, StockDot } from '../components';
import { shopPath } from '../paths';
import { shopText } from '../text';

export default function ShopProduct() {
  const { slug } = useParams();
  const { lang } = useLang();
  const { products, ready } = useShop();
  const product = products.find((p) => p.slug[lang] === slug || p.slug.es === slug || p.id === slug) || null;
  useSetAlternates(
    product ? { es: shopPath.product('es', product.slug.es), en: shopPath.product('en', product.slug.en) } : null
  );
  // Producto creado en el panel después de publicar: aún se están pidiendo los datos.
  if (!product && !ready) return <ProductSkeleton />;
  if (!product) return <NotFound />;
  // key: al saltar entre variantes (otra URL) se reinicia el estado de la ficha.
  return <ProductView key={product.id} product={product} />;
}

function ProductSkeleton() {
  return (
    <>
      <ShopSeo />
      <Container className="grid min-h-[70vh] gap-10 py-16 lg:grid-cols-12 lg:gap-14" aria-busy="true">
        <div className="aspect-square animate-pulse rounded-xl bg-toro-gray-cold lg:col-span-7" />
        <div className="space-y-5 lg:col-span-5">
          <div className="h-10 w-4/5 animate-pulse rounded bg-toro-gray-cold" />
          <div className="h-24 animate-pulse rounded bg-toro-gray-cold" />
        </div>
      </Container>
    </>
  );
}

function ProductView({ product }) {
  const { lang } = useLang();
  const t = shopText(lang);
  const { add } = useCart();
  const [image, setImage] = useState(0);
  const { products, settings, ready } = useShop();
  const [chosen, setOptions] = useState(() => defaultOptions(product));
  // Si las opciones cambian en el panel con la ficha abierta, se vuelve a la primera.
  const options = hasValidOptions(product, chosen) ? chosen : defaultOptions(product);
  const [wanted, setQty] = useState(product.minQty || 1);
  const [added, setAdded] = useState(false);

  useEffect(() => {
    if (!added) return undefined;
    const id = setTimeout(() => setAdded(false), 1800);
    return () => clearTimeout(id);
  }, [added]);

  const name = tr(product.name, lang);
  const unit = tr(product.unit, lang);
  const family = getFamily(products, product);
  const stock = stockState(product, options);
  const soldOut = stock.state === 'out';
  const shown = Math.min(image, product.images.length - 1);
  const qty = stock.max == null ? wanted : Math.max(product.minQty || 1, Math.min(wanted, stock.max));
  const totals = lineTotals(product, options, qty);
  const activeTier = tierFor(product, qty);
  const tiers = productTiers(product);
  const base = unitPrice(product, options);
  const category = settings.categories.find((c) => c.id === product.category);
  // Ficha técnica del catálogo principal, si la referencia existe allí.
  const sheet = product.catalogProduct ? getProductById(product.catalogProduct) : null;
  const related = useMemo(
    () =>
      products.filter((p) => p.id !== product.id && (!product.family || p.family !== product.family))
        .sort((a, b) => Number(b.category !== product.category) - Number(a.category !== product.category))
        .slice(0, 4),
    [product, products]
  );

  const onAdd = () => {
    add(product.id, options, qty);
    setAdded(true);
  };

  const addBtn = (extra = '') => (
    <button
      type="button"
      onClick={onAdd}
      disabled={!ready || soldOut}
      className={`inline-flex h-12 items-center justify-center gap-2 whitespace-nowrap rounded-lg px-5 font-heading font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-toro-blue/40 disabled:cursor-not-allowed ${
        soldOut ? 'bg-toro-black/30 text-white' : added ? 'bg-emerald-600 text-white' : 'bg-toro-blue text-white hover:bg-toro-blue-light active:bg-toro-blue-dark'
      } ${extra}`}
    >
      {added ? <Check className="h-5 w-5" aria-hidden /> : <ShoppingCart className="h-5 w-5" aria-hidden />}
      {soldOut ? tr(settings.stockTexts.out, lang) : added ? t.added : t.addToCart}
    </button>
  );

  return (
    <>
      <ShopSeo title={name} description={tr(sheet?.seo?.[lang]?.description || product.short, lang)} />

      <div className="border-b border-toro-black/[0.06] bg-toro-gray-cold/40">
        <Container className="py-4">
          <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1.5 text-xs text-toro-gray-mid">
            <Link to={shopPath.home(lang)} className="hover:text-toro-black">
              {t.breadcrumbShop}
            </Link>
            <ChevronRight className="h-3 w-3" aria-hidden />
            <span>{tr(category?.label, lang)}</span>
            <ChevronRight className="h-3 w-3" aria-hidden />
            <span aria-current="page" className="text-toro-black">
              {name}
            </span>
          </nav>
        </Container>
      </div>

      <section className="bg-white">
        <Container className="grid gap-10 py-10 pb-28 lg:grid-cols-12 lg:gap-14 lg:py-16 lg:pb-16">
          {/* Galería */}
          <div className="lg:col-span-7">
            <div className="lg:sticky lg:top-40">
              <div className="relative overflow-hidden rounded-xl bg-toro-gray-cold">
                {product.images.map((src, i) => (
                  <img
                    key={src}
                    src={src}
                    alt={i === 0 ? name : ''}
                    width="1200"
                    height="1200"
                    loading={i === 0 ? 'eager' : 'lazy'}
                    className={`aspect-square w-full transition-opacity duration-300 ${
                      src.endsWith('.jpg') ? 'object-cover' : 'object-contain'
                    } ${i === shown ? 'relative opacity-100' : 'absolute inset-0 opacity-0'}`}
                  />
                ))}
              </div>
              {product.images.length > 1 && (
                <div className="mt-3 flex flex-wrap gap-3">
                  {product.images.map((src, i) => (
                    <button
                      key={src}
                      type="button"
                      onClick={() => setImage(i)}
                      aria-label={`${name} · ${i + 1}`}
                      aria-pressed={i === shown}
                      className={`h-20 w-20 overflow-hidden rounded-lg bg-toro-gray-cold ring-2 transition ${
                        i === shown ? 'ring-toro-blue' : 'ring-transparent hover:ring-toro-black/20'
                      }`}
                    >
                      <img src={src} alt="" width="80" height="80" loading="lazy" className="h-full w-full object-contain" />
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Compra */}
          <div className="space-y-7 lg:col-span-5">
            <div className="space-y-3">
              <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-toro-blue">{tr(category?.label, lang)}</p>
              <BrandTag brand={product.brand} lang={lang} />
              <h1 className="font-display text-3xl font-extrabold leading-tight tracking-tight text-balance lg:text-4xl">{name}</h1>
              <p className="leading-relaxed text-toro-gray-mid text-pretty">{tr(product.short, lang)}</p>
              <StockDot product={product} options={options} />
            </div>

            <div className="flex items-baseline gap-2 border-y border-toro-black/10 py-5">
              <span className="font-display text-4xl font-extrabold tabular-nums">
                <Price value={totals.unitNet} />
              </span>
              <span className="text-sm text-toro-gray-mid">
                {t.perUnit(unit)} · {t.exVat}
              </span>
              {ready && activeTier.discount > 0 && (
                <span className="ml-auto text-sm text-toro-gray-mid line-through tabular-nums">{formatPrice(base, lang)}</span>
              )}
            </div>

            {/* Variantes de la familia (capacidad / material) */}
            {family.length > 1 && (
              <fieldset>
                <legend className="mb-2.5 text-sm font-medium">{tr(product.familyLabel, lang)}</legend>
                <div className="flex flex-wrap gap-2">
                  {family.map((v) => {
                    const active = v.id === product.id;
                    return (
                      <Link
                        key={v.id}
                        to={shopPath.product(lang, v.slug[lang])}
                        aria-current={active ? 'true' : undefined}
                        className={`rounded-lg border px-4 py-2 text-sm font-medium transition-colors ${
                          active
                            ? 'border-toro-blue bg-toro-blue/5 text-toro-blue'
                            : 'border-toro-black/15 text-toro-black hover:border-toro-black/40'
                        }`}
                      >
                        {tr(v.variantLabel, lang)}
                      </Link>
                    );
                  })}
                </div>
              </fieldset>
            )}

            {/* Opciones de la referencia */}
            {(product.options || []).map((o) => (
              <fieldset key={o.id}>
                <legend className="mb-2.5 text-sm font-medium">{tr(o.label, lang)}</legend>
                <div className="flex flex-wrap gap-2">
                  {o.values.map((v) => {
                    const active = options[o.id] === v.id;
                    return (
                      <button
                        key={v.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setOptions((prev) => ({ ...prev, [o.id]: v.id }))}
                        className={`rounded-lg border px-4 py-2 text-sm font-medium transition-colors ${
                          active
                            ? 'border-toro-blue bg-toro-blue/5 text-toro-blue'
                            : 'border-toro-black/15 text-toro-black hover:border-toro-black/40'
                        }`}
                      >
                        {tr(v.label, lang)}
                        {v.price != null && (
                          <span className={`ml-2 tabular-nums ${active ? 'text-toro-blue/70' : 'text-toro-gray-mid'}`}>
                            <Price value={v.price} />
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </fieldset>
            ))}

            {/* Precio por volumen */}
            {tiers.length > 1 && (
            <div className="rounded-xl border border-toro-black/10 p-4">
              <p className="mb-3 text-sm font-medium">{t.volumePricing}</p>
              <div className={`grid gap-2 ${tiers.length === 2 ? 'grid-cols-2' : 'grid-cols-3'}`}>
                {tiers.map((tier) => {
                  const active = tier.min === activeTier.min;
                  return (
                    <button
                      key={tier.min}
                      type="button"
                      onClick={() => setQty(tier.min)}
                      className={`rounded-lg px-2 py-2.5 text-center transition-colors ${
                        active ? 'bg-toro-black text-white' : 'bg-toro-gray-cold text-toro-black hover:bg-toro-black/5'
                      }`}
                    >
                      <span className={`block text-[11px] ${active ? 'text-white/60' : 'text-toro-gray-mid'}`}>
                        {t.tierFrom(tier.min, unit)}
                      </span>
                      <span className="block text-sm font-semibold tabular-nums">
                        <Price value={base * (1 - tier.discount)} />
                      </span>
                      {tier.discount > 0 && (
                        <span className={`block text-[11px] font-medium ${active ? 'text-emerald-300' : 'text-emerald-700'}`}>
                          −{Math.round(tier.discount * 100)} %
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
            )}

            {/* Cantidad + total + añadir (escritorio y tablet) */}
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <QuantityStepper value={qty} onChange={setQty} min={product.minQty || 1} max={stock.max} step={product.step || 1} unit={unit} />
                <div className="text-right">
                  <p className="text-xs text-toro-gray-mid">
                    {t.lineTotal} · {t.exVat}
                  </p>
                  <p className="font-display text-2xl font-extrabold tabular-nums">
                    <Price value={totals.net} />
                  </p>
                  {ready && totals.discount > 0 && (
                    <p className="text-xs font-medium text-emerald-700">{t.youSave(formatPrice(totals.discount, lang))}</p>
                  )}
                </div>
              </div>
              {addBtn('hidden w-full sm:inline-flex')}
            </div>

            {/* Descripción y especificaciones */}
            <div className="space-y-3 border-t border-toro-black/10 pt-7">
              <h2 className="font-display text-lg font-bold">{t.description}</h2>
              <p className="text-sm leading-relaxed text-toro-black/80 whitespace-pre-line text-pretty">{tr(product.description, lang)}</p>
            </div>
            <div className="space-y-3">
              <h2 className="font-display text-lg font-bold">{t.specs}</h2>
              <dl className="divide-y divide-toro-black/10 rounded-xl border border-toro-black/10 text-sm">
                {product.specs.map((s, i) => (
                  <div key={i} className="grid grid-cols-2 gap-4 px-4 py-2.5">
                    <dt className="text-toro-gray-mid">{tr(s.label, lang)}</dt>
                    <dd className="font-medium">{tr(s.value, lang)}</dd>
                  </div>
                ))}
              </dl>
              {sheet && (
                <Link
                  to={lang === 'en' ? `/en/products/${sheet.slug.en}` : `/productos/${sheet.slug.es}`}
                  className="inline-flex items-center gap-1 text-sm font-medium text-toro-blue hover:gap-2 transition-all"
                >
                  {t.techSheet}
                  <ArrowUpRight className="h-4 w-4" aria-hidden />
                </Link>
              )}
            </div>
          </div>
        </Container>
      </section>

      {/* Relacionados */}
      <section className="bg-toro-gray-cold">
        <Container className="py-14 lg:py-20">
          <h2 className="mb-8 font-display text-2xl font-extrabold lg:text-3xl">{t.related}</h2>
          <div className="grid grid-cols-1 gap-4 min-[420px]:grid-cols-2 sm:gap-6 lg:grid-cols-4">
            {related.map((p) => (
              <ShopProductCard
                key={p.id}
                product={p}
                categoryLabel={tr(settings.categories.find((c) => c.id === p.category)?.label, lang)}
              />
            ))}
          </div>
        </Container>
      </section>

      {/* Barra fija inferior en móvil */}
      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-toro-black/10 bg-white/95 px-4 py-3 backdrop-blur sm:hidden">
        <div className="flex items-center gap-3">
          <div className="min-w-0 flex-1 leading-tight">
            <p className="truncate text-xs text-toro-gray-mid">
              {qty} {unit} · {t.exVat}
            </p>
            <p className="font-display text-xl font-extrabold tabular-nums">
              <Price value={totals.net} />
            </p>
          </div>
          {addBtn('flex-[1.3]')}
        </div>
      </div>
    </>
  );
}
