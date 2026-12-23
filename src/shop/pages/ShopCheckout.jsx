import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Building2, CreditCard, Landmark, Lock, ShieldAlert } from 'lucide-react';
import Container from '../../components/ui/Container';
import { useLang } from '../../hooks/useLang';
import { useCart } from '../cart';
import { formatPrice, optionsLabel, tr } from '../catalog';
import { ShippingChoice, ShopSeo, SummaryRows } from '../components';
import { shopPath } from '../paths';
import { shopText } from '../text';

// Checkout de la VISTA PREVIA: el formulario se muestra completo pero el pago
// está desactivado. No se envía nada a ningún servidor.
export default function ShopCheckout() {
  const { lang } = useLang();
  const t = shopText(lang);
  const { totals } = useCart();
  const [pay, setPay] = useState('card');
  const [tried, setTried] = useState(false);

  const input =
    'w-full rounded-md border border-toro-black/15 bg-white px-3.5 py-2.5 text-sm placeholder:text-toro-gray-mid/70 focus:border-toro-blue focus:outline-none focus:ring-2 focus:ring-toro-blue/15';
  const field = (id, label, props = {}, span = '') => (
    <label className={`block ${span}`} htmlFor={`co-${id}`}>
      <span className="mb-1.5 block text-sm font-medium">{label}</span>
      <input id={`co-${id}`} name={id} className={input} {...props} />
    </label>
  );

  const steps = [t.stepCart, t.stepData, t.stepPayment];
  const payments = [
    { id: 'card', icon: CreditCard, label: t.payCard },
    { id: 'transfer', icon: Landmark, label: t.payTransfer },
    { id: 'terms', icon: Building2, label: t.payTerms },
  ];

  return (
    <>
      <ShopSeo title={t.checkoutTitle} />
      <section className="bg-white">
        <Container className="py-10 lg:py-16">
          <div className="mb-8 flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
            <div className="space-y-4">
              <Link
                to={shopPath.cart(lang)}
                className="inline-flex items-center gap-1.5 text-sm font-medium text-toro-gray-mid hover:text-toro-black"
              >
                <ArrowLeft className="h-4 w-4" aria-hidden />
                {t.backToCart}
              </Link>
              <h1 className="font-display text-3xl font-extrabold tracking-tight lg:text-5xl">{t.checkoutTitle}</h1>
            </div>
            <ol className="flex items-center gap-2 text-xs font-medium sm:text-sm">
              {steps.map((s, i) => (
                <li key={s} className="flex items-center gap-2">
                  <span
                    className={`grid h-6 w-6 place-items-center rounded-full text-[11px] font-bold ${
                      i === 0 ? 'bg-emerald-600 text-white' : i === 1 ? 'bg-toro-blue text-white' : 'bg-toro-gray-cold text-toro-gray-mid'
                    }`}
                  >
                    {i + 1}
                  </span>
                  <span className={i === 2 ? 'text-toro-gray-mid' : ''}>{s}</span>
                  {i < steps.length - 1 && <span aria-hidden className="mx-1 h-px w-6 bg-toro-black/15" />}
                </li>
              ))}
            </ol>
          </div>

          <form
            className="grid gap-10 lg:grid-cols-12 lg:gap-14"
            onSubmit={(e) => {
              e.preventDefault();
              setTried(true);
            }}
            noValidate
          >
            <div className="space-y-10 lg:col-span-7">
              <fieldset className="space-y-5">
                <legend className="mb-4 font-display text-lg font-bold">{t.companyData}</legend>
                <div className="grid gap-4 sm:grid-cols-2">
                  {field('company', t.company, { autoComplete: 'organization' })}
                  {field('taxId', t.taxId)}
                  {field('contact', t.contactName, { autoComplete: 'name' })}
                  {field('email', t.email, { type: 'email', autoComplete: 'email' })}
                  {field('phone', t.phone, { type: 'tel', autoComplete: 'tel' })}
                  {field('country', t.country, { defaultValue: lang === 'en' ? 'Spain' : 'España', autoComplete: 'country-name' })}
                  {field('address', t.address, { autoComplete: 'street-address' }, 'sm:col-span-2')}
                  {field('city', t.city, { autoComplete: 'address-level2' })}
                  {field('postcode', t.postcode, { autoComplete: 'postal-code', inputMode: 'numeric' })}
                </div>
                <label className="block" htmlFor="co-notes">
                  <span className="mb-1.5 block text-sm font-medium">{t.notes}</span>
                  <textarea id="co-notes" rows={3} className={input} />
                </label>
              </fieldset>

              <ShippingChoice />

              <fieldset>
                <legend className="mb-3 font-display text-lg font-bold">{t.payment}</legend>
                <div className="grid gap-2 sm:grid-cols-3">
                  {payments.map(({ id, icon: Icon, label }) => (
                    <label
                      key={id}
                      className={`flex cursor-pointer flex-col gap-2 rounded-lg border p-3.5 text-sm transition-colors ${
                        pay === id ? 'border-toro-blue bg-toro-blue/5' : 'border-toro-black/15 hover:border-toro-black/30'
                      }`}
                    >
                      <span className="flex items-center justify-between">
                        <Icon className={`h-5 w-5 ${pay === id ? 'text-toro-blue' : 'text-toro-gray-mid'}`} aria-hidden />
                        <input
                          type="radio"
                          name="pay"
                          checked={pay === id}
                          onChange={() => setPay(id)}
                          className="h-4 w-4 accent-toro-blue"
                        />
                      </span>
                      <span className="font-medium leading-snug">{label}</span>
                    </label>
                  ))}
                </div>
              </fieldset>
            </div>

            <aside className="lg:col-span-5">
              <div className="space-y-6 rounded-xl border border-toro-black/10 bg-toro-gray-cold/50 p-5 lg:sticky lg:top-40 lg:p-6">
                <div className="flex items-center justify-between">
                  <h2 className="font-display text-lg font-bold">{t.summary}</h2>
                  <Link to={shopPath.cart(lang)} className="text-sm font-medium text-toro-blue hover:underline">
                    {t.edit}
                  </Link>
                </div>
                {totals.lines.length === 0 ? (
                  <p className="text-sm text-toro-gray-mid">{t.cartEmpty}</p>
                ) : (
                  <ul className="max-h-72 space-y-3 overflow-y-auto pr-1">
                    {totals.lines.map((l) => (
                      <li key={l.key} className="flex items-center gap-3">
                        <span className="relative h-14 w-14 shrink-0 overflow-hidden rounded-md bg-white">
                          <img
                            src={l.product.images[0]}
                            alt=""
                            width="56"
                            height="56"
                            className={`h-full w-full ${l.product.images[0].endsWith('.webp') ? 'object-contain' : 'object-cover'}`}
                          />
                        </span>
                        <span className="min-w-0 flex-1 text-sm leading-snug">
                          <span className="line-clamp-2 font-medium">{tr(l.product.name, lang)}</span>
                          <span className="block text-xs text-toro-gray-mid">
                            {l.product.brand} · {l.qty} {tr(l.product.unit, lang)}
                            {optionsLabel(l.product, l.options, lang) && ` · ${optionsLabel(l.product, l.options, lang)}`}
                          </span>
                        </span>
                        <span className="text-sm font-semibold tabular-nums">{formatPrice(l.net, lang)}</span>
                      </li>
                    ))}
                  </ul>
                )}
                <SummaryRows totals={totals} />

                {tried && (
                  <div role="alert" className="flex gap-3 rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
                    <ShieldAlert className="h-5 w-5 shrink-0" aria-hidden />
                    <div>
                      <p className="font-semibold">{t.disabledTitle}</p>
                      <p className="mt-1 text-amber-900/80">{t.disabledText}</p>
                    </div>
                  </div>
                )}

                <button
                  type="submit"
                  aria-disabled="true"
                  className="inline-flex h-12 w-full cursor-not-allowed items-center justify-center gap-2 rounded-lg bg-toro-black/30 font-heading font-medium text-white"
                >
                  <Lock className="h-4 w-4" aria-hidden />
                  {t.placeOrder} · {formatPrice(totals.total, lang)}
                </button>
                <p className="text-center text-xs text-toro-gray-mid">{t.disabledTitle}</p>
              </div>
            </aside>
          </form>
        </Container>
      </section>
    </>
  );
}
