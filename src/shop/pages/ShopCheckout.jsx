import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { AlertCircle, ArrowLeft, Building2, CheckCircle2, CreditCard, Landmark, Lock, ShieldAlert } from 'lucide-react';
import Container from '../../components/ui/Container';
import { useLang } from '../../hooks/useLang';
import { useCart } from '../cart';
import { useShop } from '../data';
import { formatPrice, optionsLabel, stockState, tr } from '../model';
import { customerSchema } from '../schema';
import { ShippingChoice, ShopSeo, SummaryRows } from '../components';
import { shopPath } from '../paths';
import { shopText } from '../text';

// Checkout. Mientras los pedidos estén cerrados en /admin > Configuración, el
// formulario se ve completo pero no se envía nada a ningún servidor.
const newKey = () => crypto.randomUUID();

export default function ShopCheckout() {
  const { lang } = useLang();
  const t = shopText(lang);
  const { settings, live, refresh } = useShop();
  const { totals, clear } = useCart();
  const [params] = useSearchParams();
  const open = live && settings.ordersEnabled;
  const [choice, setPay] = useState('');
  const [tried, setTried] = useState(false);
  const [invalid, setInvalid] = useState([]);
  const [error, setError] = useState(params.get('pago') === 'cancelado' ? t.payCancelled : '');
  const [sending, setSending] = useState(false);
  const [done, setDone] = useState(params.get('pago') === 'ok' ? params.get('pedido') || '—' : '');
  const orderKey = useRef(null); // el mismo intento se reenvía con la misma clave: nunca se duplica

  const paidByCard = params.get('pago') === 'ok';
  useEffect(() => {
    if (paidByCard) clear();
  }, [paidByCard, clear]);

  const input =
    'w-full rounded-md border border-toro-black/15 bg-white px-3.5 py-2.5 text-base sm:text-sm placeholder:text-toro-gray-mid/70 focus:border-toro-blue focus:outline-none focus:ring-2 focus:ring-toro-blue/15';
  const field = (id, label, props = {}, span = '') => (
    <label className={`block ${span}`} htmlFor={`co-${id}`}>
      <span className="mb-1.5 block text-sm font-medium">{label}</span>
      <input
        id={`co-${id}`}
        name={id}
        aria-invalid={invalid.includes(id) || undefined}
        className={`${input} ${invalid.includes(id) ? '!border-red-500 !ring-2 !ring-red-500/15' : ''}`}
        {...props}
      />
    </label>
  );

  const steps = [t.stepCart, t.stepData, t.stepPayment];
  const payments = [
    { id: 'card', icon: CreditCard, label: t.payCard },
    { id: 'transfer', icon: Landmark, label: t.payTransfer },
    { id: 'terms', icon: Building2, label: t.payTerms },
  ].filter((p) => !open || settings.payments[p.id]);
  const pay = payments.some((p) => p.id === choice) ? choice : payments[0]?.id;
  const shortStock = totals.lines.some((l) => {
    const { max } = stockState(l.product, l.options);
    return max != null && l.qty > max;
  });

  const submit = async (e) => {
    e.preventDefault();
    if (!open) {
      setTried(true);
      return;
    }
    if (sending || !totals.lines.length || shortStock) return;
    const form = new FormData(e.currentTarget);
    const customer = Object.fromEntries(Object.keys(customerSchema.shape).map((k) => [k, String(form.get(k) || '')]));
    const check = customerSchema.safeParse(customer);
    const bad = check.success ? [] : check.error.issues.map((i) => i.path[0]);
    setInvalid(bad);
    if (bad.length) {
      setError(t.required);
      document.getElementById(`co-${bad[0]}`)?.focus();
      return;
    }
    if (!form.get('accept')) {
      setError(t.acceptError);
      return;
    }
    setError('');
    setSending(true);
    orderKey.current ||= newKey();
    try {
      const r = await fetch('/api/shop', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          key: orderKey.current,
          lang,
          customer,
          website: String(form.get('website') || ''),
          notes: String(form.get('notes') || ''),
          shippingMethod: totals.method.id,
          paymentMethod: pay,
          expectedTotal: totals.total,
          lines: totals.lines.map(({ id, options, qty }) => ({ id, options, qty })),
        }),
      });
      const data = await r.json().catch(() => ({}));
      if (!r.ok) {
        orderKey.current = null; // el servidor lo rechazó: el siguiente es un intento nuevo
        await refresh();
        setError(r.status === 409 ? t.changedError : t.orderError);
        return;
      }
      if (data.redirect) {
        window.location.assign(data.redirect);
        return;
      }
      orderKey.current = null;
      clear();
      setDone(data.number);
      window.scrollTo({ top: 0 });
    } catch {
      setError(t.orderError); // sin respuesta: se conserva la clave para reintentar
    } finally {
      setSending(false);
    }
  };

  if (done) {
    return (
      <>
        <ShopSeo title={t.doneTitle} />
        <Container className="flex min-h-[55vh] flex-col items-center justify-center gap-5 py-20 text-center">
          <CheckCircle2 className="h-14 w-14 text-emerald-600" aria-hidden />
          <h1 className="font-display text-3xl font-extrabold tracking-tight lg:text-5xl">{t.doneTitle}</h1>
          <p className="max-w-lg text-toro-gray-mid">{t.doneText(done)}</p>
          <Link to={shopPath.home(lang)} className="text-sm font-medium text-toro-blue hover:underline">
            {t.continueShopping}
          </Link>
        </Container>
      </>
    );
  }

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
                  {i < steps.length - 1 && <span aria-hidden className="h-px w-2.5 bg-toro-black/15 sm:mx-1 sm:w-6" />}
                </li>
              ))}
            </ol>
          </div>

          <form
            className="grid gap-10 lg:grid-cols-12 lg:gap-14"
            onSubmit={submit}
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
                  <textarea id="co-notes" name="notes" rows={3} maxLength={2000} className={input} />
                </label>
              </fieldset>
              <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden className="hidden" />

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
                            className="h-full w-full object-contain"
                          />
                        </span>
                        <span className="min-w-0 flex-1 text-sm leading-snug">
                          <span className="line-clamp-2 font-medium">{tr(l.product.name, lang)}</span>
                          <span className="block text-xs text-toro-gray-mid">
                            {l.product.brand && `${l.product.brand} · `}
                            {l.qty} {tr(l.product.unit, lang)}
                            {optionsLabel(l.product, l.options, lang) && ` · ${optionsLabel(l.product, l.options, lang)}`}
                          </span>
                        </span>
                        <span className="text-sm font-semibold tabular-nums">{formatPrice(l.net, lang)}</span>
                      </li>
                    ))}
                  </ul>
                )}
                <SummaryRows totals={totals} />

                {tried && !open && (
                  <div role="alert" className="flex gap-3 rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
                    <ShieldAlert className="h-5 w-5 shrink-0" aria-hidden />
                    <div>
                      <p className="font-semibold">{t.disabledTitle}</p>
                      <p className="mt-1 text-amber-900/80">{t.disabledText}</p>
                    </div>
                  </div>
                )}

                {error && (
                  <p role="alert" className="flex gap-2.5 rounded-lg border border-red-200 bg-red-50 p-3.5 text-sm text-red-800">
                    <AlertCircle className="h-5 w-5 shrink-0" aria-hidden />
                    {error}
                  </p>
                )}
                {open && (
                  <label className="flex items-start gap-2.5 text-sm">
                    <input type="checkbox" name="accept" className="mt-0.5 h-4 w-4 accent-toro-blue" />
                    <span>
                      {t.acceptPre}
                      <Link
                        to={lang === 'en' ? '/en/privacy' : '/politica-privacidad'}
                        target="_blank"
                        className="font-medium text-toro-blue hover:underline"
                      >
                        {t.acceptLink}
                      </Link>
                      .
                    </span>
                  </label>
                )}
                {open ? (
                  <button
                    type="submit"
                    disabled={sending || !totals.lines.length || shortStock}
                    className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-lg bg-toro-blue font-heading font-medium text-white transition-colors hover:bg-toro-blue-light disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <Lock className="h-4 w-4" aria-hidden />
                    {sending ? t.sending : `${pay === 'card' ? t.placeOrder : t.placeOrderTransfer} · ${formatPrice(totals.total, lang)}`}
                  </button>
                ) : (
                  <>
                    <button
                      type="submit"
                      aria-disabled="true"
                      className="inline-flex h-12 w-full cursor-not-allowed items-center justify-center gap-2 rounded-lg bg-toro-black/30 font-heading font-medium text-white"
                    >
                      <Lock className="h-4 w-4" aria-hidden />
                      {t.placeOrder} · {formatPrice(totals.total, lang)}
                    </button>
                    <p className="text-center text-xs text-toro-gray-mid">{t.disabledTitle}</p>
                  </>
                )}
              </div>
            </aside>
          </form>
        </Container>
      </section>
    </>
  );
}
