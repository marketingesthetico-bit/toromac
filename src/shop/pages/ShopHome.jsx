import { useMemo, useState } from 'react';
import { BadgeEuro, FileText, Headset, Search, Truck, X } from 'lucide-react';
import Container from '../../components/ui/Container';
import Eyebrow from '../../components/marketing/Eyebrow';
import { useLang } from '../../hooks/useLang';
import { useShop } from '../data';
import { formatPrice, fromPrice, tr } from '../model';
import { ShopProductCard, ShopSeo } from '../components';
import { shopText } from '../text';

export default function ShopHome() {
  const { lang } = useLang();
  const t = shopText(lang);
  const { products, settings } = useShop();
  const [cat, setCat] = useState('');
  const [q, setQ] = useState('');
  const [sort, setSort] = useState('featured');

  const counts = useMemo(() => {
    const c = {};
    for (const p of products) c[p.category] = (c[p.category] || 0) + 1;
    return c;
  }, [products]);

  const list = useMemo(() => {
    const needle = q.trim().toLowerCase();
    let items = products.filter((p) => !cat || p.category === cat);
    if (needle) {
      items = items.filter((p) =>
        `${tr(p.name, lang)} ${tr(p.short, lang)}`.toLowerCase().includes(needle)
      );
    }
    const sorted = [...items];
    if (sort === 'priceAsc') sorted.sort((a, b) => fromPrice(a) - fromPrice(b));
    if (sort === 'priceDesc') sorted.sort((a, b) => fromPrice(b) - fromPrice(a));
    if (sort === 'name') sorted.sort((a, b) => tr(a.name, lang).localeCompare(tr(b.name, lang), lang));
    if (sort === 'featured') sorted.sort((a, b) => Number(b.featured || 0) - Number(a.featured || 0));
    return sorted;
  }, [products, cat, q, sort, lang]);

  const benefits = [
    {
      icon: Truck,
      title: t.benefitShip,
      text: settings.shipping.freeFrom == null ? '' : t.benefitShipText(formatPrice(settings.shipping.freeFrom, lang)),
    },
    { icon: BadgeEuro, title: t.benefitVolume, text: t.benefitVolumeText },
    { icon: FileText, title: t.benefitInvoice, text: t.benefitInvoiceText },
    { icon: Headset, title: t.benefitSupport, text: t.benefitSupportText },
  ];

  const chip = (active) =>
    `shrink-0 inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-medium transition-colors ${
      active ? 'bg-toro-black text-white' : 'bg-toro-gray-cold text-toro-black hover:bg-toro-black/5'
    }`;

  return (
    <>
      <ShopSeo />

      {/* Hero */}
      <section className="relative overflow-hidden bg-toro-black text-white">
        <div aria-hidden className="absolute inset-0 bg-grid-lines opacity-60" />
        <Container className="relative grid gap-10 py-14 lg:grid-cols-12 lg:items-center lg:py-20">
          <div className="space-y-6 lg:col-span-7">
            <Eyebrow className="text-toro-blue-light">{t.heroEyebrow}</Eyebrow>
            <h1 className="font-display text-4xl sm:text-5xl lg:text-6xl font-extrabold leading-[1.02] tracking-tight text-balance">
              {t.heroTitle}
            </h1>
            <p className="max-w-2xl text-lg text-white/70 leading-relaxed text-pretty">{t.heroLead}</p>
          </div>
          <div className="hidden lg:col-span-5 lg:grid grid-cols-2 gap-3">
            {['cangilon-calyon-natural-2l', 'cadena-10b-bulones-prolongados-inox', 'cangilon-calyon-x-metal-detectable-5l', 'perfil-guia-cadena-uhmw-pe'].map(
              (img, i) => (
                <div
                  key={img}
                  className={`overflow-hidden rounded-xl bg-toro-gray-cold animate-scale-in ${i % 2 ? 'translate-y-6' : ''}`}
                  style={{ animationDelay: `${i * 80}ms` }}
                >
                  <img
                    src={`/images/products/${img}.webp`}
                    alt=""
                    aria-hidden
                    width="300"
                    height="300"
                    className="aspect-square w-full object-contain"
                  />
                </div>
              )
            )}
          </div>
        </Container>
      </section>

      {/* Ventajas */}
      <section className="border-b border-toro-black/[0.06] bg-toro-gray-cold">
        <Container className="grid grid-cols-2 gap-x-6 gap-y-5 py-6 lg:grid-cols-4">
          {benefits.map(({ icon: Icon, title, text }) => (
            <div key={title} className="flex items-start gap-3">
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-white text-toro-blue">
                <Icon className="h-[18px] w-[18px]" aria-hidden />
              </span>
              <div className="leading-tight">
                <p className="text-sm font-semibold">{title}</p>
                <p className="mt-0.5 text-xs text-toro-gray-mid">{text}</p>
              </div>
            </div>
          ))}
        </Container>
      </section>

      {/* Catálogo */}
      <section className="bg-white">
        <Container className="py-12 lg:py-16">
          <div className="mb-8 flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
            <div
              className="-mx-6 flex gap-2 overflow-x-auto px-6 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0"
              role="tablist"
              aria-label={t.catalog}
            >
              <button type="button" role="tab" aria-selected={!cat} onClick={() => setCat('')} className={chip(!cat)}>
                {t.all}
                <span className={`text-xs tabular-nums ${!cat ? 'text-white/60' : 'text-toro-gray-mid'}`}>{products.length}</span>
              </button>
              {settings.categories.filter((c) => counts[c.id]).map((c) => (
                <button
                  key={c.id}
                  type="button"
                  role="tab"
                  aria-selected={cat === c.id}
                  onClick={() => setCat(c.id)}
                  className={chip(cat === c.id)}
                >
                  {tr(c.label, lang)}
                  <span className={`text-xs tabular-nums ${cat === c.id ? 'text-white/60' : 'text-toro-gray-mid'}`}>
                    {counts[c.id] || 0}
                  </span>
                </button>
              ))}
            </div>
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
              <label className="relative flex-1 sm:w-72 sm:flex-none">
                <span className="sr-only">{t.search}</span>
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-toro-gray-mid" aria-hidden />
                <input
                  type="search"
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                  placeholder={t.search}
                  className="h-10 w-full rounded-lg border border-toro-black/15 bg-white pl-9 pr-9 text-sm placeholder:text-toro-gray-mid/80 focus:border-toro-blue focus:outline-none focus:ring-2 focus:ring-toro-blue/15"
                />
                {q && (
                  <button
                    type="button"
                    onClick={() => setQ('')}
                    aria-label={t.clearFilters}
                    className="absolute right-2 top-1/2 grid h-6 w-6 -translate-y-1/2 place-items-center rounded text-toro-gray-mid hover:text-toro-black"
                  >
                    <X className="h-3.5 w-3.5" aria-hidden />
                  </button>
                )}
              </label>
              <label className="flex items-center gap-2 text-sm">
                <span className="text-toro-gray-mid">{t.sort}</span>
                <select
                  value={sort}
                  onChange={(e) => setSort(e.target.value)}
                  className="h-10 flex-1 rounded-lg border border-toro-black/15 bg-white px-3 text-sm focus:border-toro-blue focus:outline-none focus:ring-2 focus:ring-toro-blue/15"
                >
                  <option value="featured">{t.sortFeatured}</option>
                  <option value="priceAsc">{t.sortPriceAsc}</option>
                  <option value="priceDesc">{t.sortPriceDesc}</option>
                  <option value="name">{t.sortName}</option>
                </select>
              </label>
            </div>
          </div>

          <p className="mb-5 font-mono text-[11px] uppercase tracking-[0.18em] text-toro-gray-mid" aria-live="polite">
            {t.results(list.length)}
          </p>

          {list.length === 0 ? (
            <div className="rounded-xl border border-dashed border-toro-black/15 p-12 text-center">
              <p className="mb-4 text-toro-gray-mid">{t.noResults}</p>
              <button
                type="button"
                onClick={() => {
                  setQ('');
                  setCat('');
                }}
                className="text-sm font-medium text-toro-blue hover:underline"
              >
                {t.clearFilters}
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 min-[420px]:grid-cols-2 sm:gap-6 lg:grid-cols-3 xl:grid-cols-4">
              {list.map((p) => (
                <ShopProductCard
                  key={p.id}
                  product={p}
                  categoryLabel={tr(settings.categories.find((c) => c.id === p.category)?.label, lang)}
                />
              ))}
            </div>
          )}
        </Container>
      </section>
    </>
  );
}
