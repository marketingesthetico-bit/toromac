import { Link } from 'react-router-dom';
import { ArrowLeft, ArrowRight, ShoppingCart } from 'lucide-react';
import Container from '../../components/ui/Container';
import { useLang } from '../../hooks/useLang';
import { useCart } from '../cart';
import { CartLine, FreeShippingBar, ShippingChoice, ShopSeo, SummaryRows } from '../components';
import { shopPath } from '../paths';
import { shopText } from '../text';

export default function ShopCart() {
  const { lang } = useLang();
  const t = shopText(lang);
  const { totals, ready } = useCart();

  return (
    <>
      <ShopSeo title={t.cartTitle} />
      <section className="bg-white">
        <Container className="py-10 lg:py-16">
          <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
            <h1 className="font-display text-3xl font-extrabold tracking-tight lg:text-5xl">{t.cartTitle}</h1>
            <Link
              to={shopPath.home(lang)}
              className="inline-flex items-center gap-1.5 text-sm font-medium text-toro-gray-mid hover:text-toro-black"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden />
              {t.continueShopping}
            </Link>
          </div>

          {!ready ? (
            <div aria-busy="true" className="h-64 animate-pulse rounded-xl bg-toro-gray-cold" />
          ) : totals.lines.length === 0 ? (
            <div className="flex flex-col items-center gap-5 rounded-xl border border-dashed border-toro-black/15 px-6 py-16 text-center">
              <ShoppingCart className="h-10 w-10 text-toro-black/20" aria-hidden />
              <p className="text-toro-gray-mid">{t.cartEmpty}</p>
              <Link
                to={shopPath.home(lang)}
                className="inline-flex h-11 items-center rounded-lg bg-toro-blue px-6 text-sm font-medium text-white hover:bg-toro-blue-light"
              >
                {t.cartEmptyCta}
              </Link>
            </div>
          ) : (
            <div className="grid gap-10 lg:grid-cols-12 lg:gap-14">
              <div className="lg:col-span-8">
                <p className="mb-2 font-mono text-[11px] uppercase tracking-[0.18em] text-toro-gray-mid">
                  {t.items(totals.lines.length)}
                </p>
                <ul className="divide-y divide-toro-black/10 border-y border-toro-black/10">
                  {totals.lines.map((l) => (
                    <CartLine key={l.key} line={l} />
                  ))}
                </ul>
              </div>
              <aside className="lg:col-span-4">
                <div className="space-y-6 rounded-xl border border-toro-black/10 bg-toro-gray-cold/50 p-5 lg:sticky lg:top-40 lg:p-6">
                  <h2 className="font-display text-lg font-bold">{t.summary}</h2>
                  <FreeShippingBar totals={totals} />
                  <ShippingChoice />
                  <SummaryRows totals={totals} />
                  <Link
                    to={shopPath.checkout(lang)}
                    className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-lg bg-toro-blue font-heading font-medium text-white hover:bg-toro-blue-light"
                  >
                    {t.checkout}
                    <ArrowRight className="h-4 w-4" aria-hidden />
                  </Link>
                </div>
              </aside>
            </div>
          )}
        </Container>
      </section>
    </>
  );
}
