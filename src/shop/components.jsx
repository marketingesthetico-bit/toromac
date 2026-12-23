import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, Minus, Plus, ShoppingCart, Trash2, Truck, X } from 'lucide-react';
import PageSeo from '../components/seo/PageSeo';
import BrandTag from '../components/ui/BrandTag';
import { useLang } from '../hooks/useLang';
import { useCart } from './cart';
import { useShop } from './data';
import { defaultOptions, formatPrice, fromPrice, optionsLabel, stockState, tr } from './model';
import { shopPath } from './paths';
import { shopText } from './text';

// Las fotos .jpg antiguas llenan el marco; el resto se ve completa.
const imageFit = (src = '') => (src.endsWith('.jpg') ? 'object-cover' : 'object-contain');

// SEO de todas las páginas de la tienda: SIEMPRE noindex mientras sea vista previa.
export function ShopSeo({ title, description }) {
  const { lang } = useLang();
  const t = shopText(lang);
  return (
    <PageSeo
      title={title ? `${title} | Toromac` : t.seoTitle}
      description={description || t.seoDescription}
      noindex
    />
  );
}

// Precio que espera a los datos vivos: nunca se enseña uno que pueda haber cambiado.
export function Price({ value, className = '' }) {
  const { lang } = useLang();
  const { ready } = useShop();
  if (ready) return <span className={className}>{formatPrice(value, lang)}</span>;
  return (
    <span className={className} aria-hidden>
      <span className="inline-block h-[0.8em] w-[3.6em] animate-pulse rounded bg-toro-black/10 align-baseline" />
    </span>
  );
}

export function QuantityStepper({ value, onChange, min = 1, max = null, step = 1, unit, size = 'md', label }) {
  const { lang } = useLang();
  const t = shopText(lang);
  const h = size === 'sm' ? 'h-9' : 'h-11';
  const w = size === 'sm' ? 'w-9' : 'w-11';
  // Siempre min, min + step, min + 2·step… sin pasar del stock disponible.
  const set = (n) => {
    const top = max == null ? Infinity : max;
    const wanted = Math.min(top, Math.max(min, Number.isFinite(n) ? n : min));
    const up = min + Math.ceil((wanted - min) / step) * step;
    onChange(Math.max(min, up <= top ? up : up - step));
  };
  return (
    <div className={`inline-flex items-stretch rounded-lg border border-toro-black/15 bg-white ${h}`}>
      <button
        type="button"
        onClick={() => set(value - step)}
        disabled={value <= min}
        aria-label={t.decrease}
        className={`${w} grid place-items-center text-toro-black/70 hover:text-toro-black disabled:opacity-30 transition-colors`}
      >
        <Minus className="h-4 w-4" aria-hidden />
      </button>
      <label className="flex items-center gap-1 border-x border-toro-black/10 px-1">
        <span className="sr-only">{label || t.quantity}</span>
        <input
          type="number"
          inputMode="numeric"
          min={min}
          max={max ?? undefined}
          step={step}
          value={value}
          onChange={(e) => set(parseInt(e.target.value, 10))}
          className="w-12 bg-transparent text-center text-sm font-semibold tabular-nums focus:outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
        />
        {unit && <span className="pr-1 text-xs text-toro-gray-mid">{unit}</span>}
      </label>
      <button
        type="button"
        onClick={() => set(value + step)}
        disabled={max != null && value + step > max}
        aria-label={t.increase}
        className={`${w} grid place-items-center text-toro-black/70 hover:text-toro-black disabled:opacity-30 transition-colors`}
      >
        <Plus className="h-4 w-4" aria-hidden />
      </button>
    </div>
  );
}

export function StockDot({ product, options }) {
  const { lang } = useLang();
  const { settings, ready } = useShop();
  const { state } = stockState(product, options);
  const dot = { in: 'bg-emerald-500', request: 'bg-amber-500', out: 'bg-red-500' }[state];
  if (!ready) return <span aria-hidden className="block h-4 w-40 animate-pulse rounded bg-toro-black/[0.06]" />;
  return (
    <span className="inline-flex items-center gap-1.5 text-xs text-toro-gray-mid">
      <span aria-hidden className={`h-1.5 w-1.5 rounded-full ${dot}`} />
      {tr(settings.stockTexts[state], lang)}
    </span>
  );
}

export function ShopProductCard({ product, categoryLabel }) {
  const { lang } = useLang();
  const t = shopText(lang);
  const { add } = useCart();
  const { ready } = useShop();
  const [justAdded, setJustAdded] = useState(false);
  const href = shopPath.product(lang, product.slug[lang]);
  const name = tr(product.name, lang);
  // Opciones sin precio propio (tipo de cangilón en cadenas): hay que elegir en la ficha.
  // Agotado o con stock por variante: también se resuelve en la ficha.
  const single = stockState(product, defaultOptions(product));
  const mustChoose =
    (product.options || []).some((o) => o.values.length > 1 && o.values.every((v) => v.price == null)) || single.state === 'out';
  const hasOptions = (product.options || []).some((o) => o.values.some((v) => v.price != null));

  useEffect(() => {
    if (!justAdded) return undefined;
    const id = setTimeout(() => setJustAdded(false), 1600);
    return () => clearTimeout(id);
  }, [justAdded]);

  return (
    <article className="group relative flex flex-col overflow-hidden rounded-xl border border-toro-black/10 bg-white transition-all duration-300 ease-out-soft hover:border-toro-black/20 hover:shadow-lg hover:-translate-y-0.5">
      <Link to={href} className="relative block overflow-hidden bg-toro-gray-cold aspect-square focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-toro-blue/40">
        <img
          src={product.images[0]}
          alt={name}
          loading="lazy"
          width="600"
          height="600"
          className={`h-full w-full transition-transform duration-500 ease-out-soft group-hover:scale-[1.04] ${imageFit(product.images[0])}`}
        />
        <span aria-hidden className="absolute inset-y-0 left-0 w-[3px] bg-toro-blue scale-y-0 origin-bottom transition-transform duration-300 ease-out-soft group-hover:scale-y-100" />
        {tr(product.variantLabel, lang) && (
          <span className="absolute left-3 top-3 rounded-full bg-white/90 px-2.5 py-1 font-mono text-[11px] font-semibold uppercase tracking-wider text-toro-black backdrop-blur">
            {tr(product.variantLabel, lang)}
          </span>
        )}
        <BrandTag brand={product.brand} lang={lang} size="sm" className="absolute bottom-3 left-3" />
      </Link>
      <div className="flex flex-1 flex-col gap-2 p-4 sm:p-5">
        {categoryLabel && (
          <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-toro-blue">{categoryLabel}</span>
        )}
        <h3 className="font-heading text-base sm:text-lg font-bold leading-snug text-toro-black">
          <Link to={href} className="hover:text-toro-blue">
            {name}
          </Link>
        </h3>
        <p className="text-sm text-toro-gray-mid leading-relaxed line-clamp-2">{tr(product.short, lang)}</p>
        <StockDot product={product} />
        <div className="mt-auto flex items-end justify-between gap-3 pt-3">
          <div className="leading-tight">
            {hasOptions && <span className="block text-[11px] text-toro-gray-mid">{t.from}</span>}
            <span className="font-display text-xl font-extrabold tabular-nums text-toro-black">
              <Price value={fromPrice(product)} />
            </span>
            <span className="ml-1 text-xs text-toro-gray-mid">
              {t.perUnit(tr(product.unit, lang))} · {t.exVat}
            </span>
          </div>
          {mustChoose ? (
            <Link
              to={href}
              aria-label={`${t.choose}: ${name}`}
              className="inline-flex h-10 shrink-0 items-center rounded-lg bg-toro-blue px-3.5 text-sm font-medium text-white transition-colors hover:bg-toro-blue-light focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-toro-blue/40"
            >
              {t.choose}
            </Link>
          ) : (
            <button
              type="button"
              disabled={!ready}
              onClick={() => {
                add(product.id, defaultOptions(product), product.minQty || 1);
                setJustAdded(true);
              }}
              aria-label={`${t.addToCart}: ${name}`}
              className={`inline-flex h-10 shrink-0 items-center gap-1.5 rounded-lg px-3.5 text-sm font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-toro-blue/40 ${
                justAdded ? 'bg-emerald-600 text-white' : 'bg-toro-blue text-white hover:bg-toro-blue-light'
              }`}
            >
              {justAdded ? <Check className="h-4 w-4" aria-hidden /> : <ShoppingCart className="h-4 w-4" aria-hidden />}
              <span className="hidden sm:inline">{justAdded ? t.added : t.add}</span>
            </button>
          )}
        </div>
      </div>
    </article>
  );
}

export function FreeShippingBar({ totals }) {
  const { lang } = useLang();
  const t = shopText(lang);
  const { settings } = useShop();
  const { freeFrom, methods } = settings.shipping;
  if (freeFrom == null || !methods.some((m) => m.freeEligible)) return null;
  const pct = freeFrom === 0 ? 100 : Math.min(100, (totals.subtotal / freeFrom) * 100);
  return (
    <div className="space-y-2">
      <p className="flex items-center gap-2 text-xs text-toro-black/80">
        <Truck className="h-4 w-4 text-toro-blue" aria-hidden />
        {totals.freeStandard ? t.freeReached : t.toFree(formatPrice(totals.toFree, lang))}
      </p>
      <div className="h-1.5 overflow-hidden rounded-full bg-toro-black/[0.07]">
        <div
          className={`h-full rounded-full transition-all duration-500 ease-out-soft ${totals.freeStandard ? 'bg-emerald-500' : 'bg-toro-blue'}`}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}

export function CartLine({ line, compact = false }) {
  const { lang } = useLang();
  const t = shopText(lang);
  const { setQty, remove } = useCart();
  const p = line.product;
  const opts = optionsLabel(p, line.options, lang);
  const stock = stockState(p, line.options);
  const short = stock.max != null && line.qty > stock.max;
  return (
    <li className="flex gap-3 sm:gap-4 py-4">
      <Link
        to={shopPath.product(lang, p.slug[lang])}
        className="h-20 w-20 sm:h-24 sm:w-24 shrink-0 overflow-hidden rounded-lg bg-toro-gray-cold"
      >
        <img
          src={p.images[0]}
          alt=""
          width="96"
          height="96"
          loading="lazy"
          className={`h-full w-full ${imageFit(p.images[0])}`}
        />
      </Link>
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <div className="flex items-start justify-between gap-3">
          <Link to={shopPath.product(lang, p.slug[lang])} className="text-sm font-semibold leading-snug text-toro-black hover:text-toro-blue">
            {tr(p.name, lang)}
          </Link>
          <span className="shrink-0 text-sm font-semibold tabular-nums">{formatPrice(line.net, lang)}</span>
        </div>
        <BrandTag brand={p.brand} lang={lang} size="sm" />
        {opts && <p className="text-xs text-toro-gray-mid">{opts}</p>}
        <p className="text-xs text-toro-gray-mid tabular-nums">
          {formatPrice(line.unitNet, lang)} {t.perUnit(tr(p.unit, lang))}
          {line.tier.discount > 0 && (
            <span className="ml-2 rounded bg-emerald-50 px-1.5 py-0.5 font-medium text-emerald-700">
              −{Math.round(line.tier.discount * 100)} %
            </span>
          )}
        </p>
        {short && <p className="text-xs font-medium text-red-600">{t.onlyLeft(stock.max, tr(p.unit, lang))}</p>}
        <div className="mt-1 flex items-center justify-between gap-3">
          <QuantityStepper
            size="sm"
            value={line.qty}
            min={p.minQty || 1}
            max={stock.max}
            step={p.step || 1}
            unit={compact ? undefined : tr(p.unit, lang)}
            onChange={(q) => setQty(line.key, q)}
          />
          <button
            type="button"
            onClick={() => remove(line.key)}
            className="inline-flex items-center gap-1 text-xs text-toro-gray-mid hover:text-red-600 transition-colors"
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden />
            <span className={compact ? 'sr-only' : ''}>{t.remove}</span>
          </button>
        </div>
      </div>
    </li>
  );
}

export function SummaryRows({ totals }) {
  const { lang } = useLang();
  const t = shopText(lang);
  const row = (label, value, cls = '') => (
    <div className={`flex items-center justify-between gap-4 ${cls}`}>
      <dt>{label}</dt>
      <dd className="tabular-nums">{value}</dd>
    </div>
  );
  return (
    <dl className="space-y-2.5 text-sm">
      {row(t.subtotal, formatPrice(totals.gross, lang), 'text-toro-black/80')}
      {totals.discount > 0 &&
        row(t.volumeDiscount, `−${formatPrice(totals.discount, lang)}`, 'text-emerald-700')}
      {row(
        `${t.shipping} · ${tr(totals.method.label, lang)}`,
        totals.shipping === 0 && totals.lines.length ? t.shippingFree : formatPrice(totals.shipping, lang),
        'text-toro-black/80'
      )}
      {row(t.vat(totals.vatRate), formatPrice(totals.vat, lang), 'text-toro-black/80')}
      <div className="flex items-baseline justify-between gap-4 border-t border-toro-black/10 pt-3">
        <dt className="font-semibold">{t.total}</dt>
        <dd className="font-display text-2xl font-extrabold tabular-nums">{formatPrice(totals.total, lang)}</dd>
      </div>
    </dl>
  );
}

export function CartDrawer() {
  const { lang } = useLang();
  const t = shopText(lang);
  const { drawerOpen, closeDrawer, totals } = useCart();
  const panelRef = useRef(null);

  useEffect(() => {
    if (!drawerOpen) return undefined;
    const onKey = (e) => e.key === 'Escape' && closeDrawer();
    document.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    panelRef.current?.focus();
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [drawerOpen, closeDrawer]);

  return (
    <div
      className={`fixed inset-0 z-[70] ${drawerOpen ? '' : 'pointer-events-none'}`}
      // Cerrado: fuera del orden de tabulación y del árbol de accesibilidad.
      {...(drawerOpen ? {} : { inert: '' })}
    >
      <div
        onClick={closeDrawer}
        className={`absolute inset-0 bg-toro-black/40 backdrop-blur-[2px] transition-opacity duration-300 ${drawerOpen ? 'opacity-100' : 'opacity-0'}`}
      />
      <aside
        ref={panelRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label={t.cartTitle}
        className={`absolute right-0 top-0 flex h-full w-full max-w-md flex-col bg-white outline-none transition-transform duration-300 ease-out-soft ${
          drawerOpen ? 'translate-x-0 shadow-2xl' : 'translate-x-full'
        }`}
      >
        <div className="flex items-center justify-between border-b border-toro-black/10 px-5 py-4">
          <p className="font-heading text-lg font-bold">
            {t.cartTitle}{' '}
            <span className="font-body text-sm font-normal text-toro-gray-mid">({t.items(totals.lines.length)})</span>
          </p>
          <button
            type="button"
            onClick={closeDrawer}
            aria-label={t.close}
            className="grid h-9 w-9 place-items-center rounded-md text-toro-black/70 hover:bg-toro-gray-cold hover:text-toro-black"
          >
            <X className="h-5 w-5" aria-hidden />
          </button>
        </div>

        {totals.lines.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-4 p-8 text-center">
            <ShoppingCart className="h-10 w-10 text-toro-black/20" aria-hidden />
            <p className="text-toro-gray-mid">{t.cartEmpty}</p>
            <button type="button" onClick={closeDrawer} className="text-sm font-medium text-toro-blue hover:underline">
              {t.continueShopping}
            </button>
          </div>
        ) : (
          <>
            <div className="border-b border-toro-black/10 px-5 py-4">
              <FreeShippingBar totals={totals} />
            </div>
            <ul className="flex-1 divide-y divide-toro-black/10 overflow-y-auto px-5">
              {totals.lines.map((l) => (
                <CartLine key={l.key} line={l} compact />
              ))}
            </ul>
            <div className="space-y-4 border-t border-toro-black/10 bg-toro-gray-cold/50 px-5 py-5">
              <SummaryRows totals={totals} />
              <div className="grid grid-cols-2 gap-2">
                <Link
                  to={shopPath.cart(lang)}
                  onClick={closeDrawer}
                  className="inline-flex h-11 items-center justify-center rounded-lg border border-toro-black/15 bg-white text-sm font-medium hover:border-toro-black/30"
                >
                  {t.viewCart}
                </Link>
                <Link
                  to={shopPath.checkout(lang)}
                  onClick={closeDrawer}
                  className="inline-flex h-11 items-center justify-center rounded-lg bg-toro-blue text-sm font-medium text-white hover:bg-toro-blue-light"
                >
                  {t.checkout}
                </Link>
              </div>
            </div>
          </>
        )}
      </aside>
    </div>
  );
}

export function ShippingChoice() {
  const { lang } = useLang();
  const t = shopText(lang);
  const { settings } = useShop();
  const { setShippingMethod, totals } = useCart();
  return (
    <fieldset className="space-y-2">
      <legend className="mb-2 text-sm font-medium">{t.shippingMethod}</legend>
      {settings.shipping.methods.map((m) => {
        const free = m.freeEligible && totals.freeStandard;
        const active = totals.method.id === m.id;
        return (
          <label
            key={m.id}
            className={`flex cursor-pointer items-center justify-between gap-3 rounded-lg border px-3.5 py-3 text-sm transition-colors ${
              active ? 'border-toro-blue bg-toro-blue/5' : 'border-toro-black/15 hover:border-toro-black/30'
            }`}
          >
            <span className="flex items-center gap-2.5">
              <input
                type="radio"
                name="shipping"
                value={m.id}
                checked={active}
                onChange={() => setShippingMethod(m.id)}
                className="h-4 w-4 accent-toro-blue"
              />
              {tr(m.label, lang)}
            </span>
            <span className={`tabular-nums ${free ? 'font-medium text-emerald-700' : ''}`}>
              {free ? t.shippingFree : formatPrice(m.price, lang)}
            </span>
          </label>
        );
      })}
    </fieldset>
  );
}
