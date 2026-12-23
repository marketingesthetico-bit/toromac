import { Link, NavLink, Outlet } from 'react-router-dom';
import { Eye, ShoppingCart } from 'lucide-react';
import Container from '../components/ui/Container';
import { useLang } from '../hooks/useLang';
import { CartProvider, useCart } from './cart';
import { CartDrawer } from './components';
import { ShopDataProvider, useShop } from './data';
import { shopPath } from './paths';
import { shopText } from './text';

// Envoltorio de todas las páginas de la tienda: aviso de vista previa, barra
// propia de la tienda (sticky bajo el header de la web) y cajón del carrito.
export default function ShopLayout() {
  return (
    <ShopDataProvider>
      <CartProvider>
        <PreviewBanner />
        <ShopBar />
        <Outlet />
        <CartDrawer />
      </CartProvider>
    </ShopDataProvider>
  );
}

function PreviewBanner() {
  const { lang } = useLang();
  const { settings } = useShop();
  const t = shopText(lang);
  return (
    <div className="bg-amber-50 border-b border-amber-200 text-amber-900">
      <Container className="flex items-center justify-center gap-2 py-2 text-center text-xs sm:text-[13px]">
        <Eye className="h-3.5 w-3.5 shrink-0" aria-hidden />
        <span>
          <strong className="font-semibold">{t.previewTag}</strong>
          {!settings.ordersEnabled && (
            <>
              <span className="mx-1.5 opacity-50">·</span>
              {t.previewNote}
            </>
          )}
        </span>
      </Container>
    </div>
  );
}

function ShopBar() {
  const { lang } = useLang();
  const t = shopText(lang);
  const { totals, openDrawer } = useCart();
  const count = totals.lines.length;
  const tab = ({ isActive }) =>
    `rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
      isActive ? 'bg-white/10 text-white' : 'text-white/70 hover:text-white'
    }`;
  return (
    <div className="sticky top-16 lg:top-20 z-30 bg-toro-black text-white">
      <Container className="flex h-12 items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3 sm:gap-5">
          <Link to={shopPath.home(lang)} className="flex items-center gap-2 font-heading text-sm font-bold tracking-tight">
            <span aria-hidden className="h-2 w-2 rounded-sm bg-toro-blue" />
            <span className="truncate">{t.shopName}</span>
          </Link>
          <nav aria-label={t.shopName} className="hidden sm:flex items-center gap-1">
            <NavLink to={shopPath.home(lang)} end className={tab}>
              {t.catalog}
            </NavLink>
            <NavLink to={shopPath.cart(lang)} className={tab}>
              {t.cart}
            </NavLink>
          </nav>
        </div>
        <button
          type="button"
          onClick={openDrawer}
          aria-label={`${t.openCart} (${count})`}
          className="relative inline-flex h-9 items-center gap-2 rounded-lg bg-toro-blue px-3 text-sm font-medium hover:bg-toro-blue-light transition-colors"
        >
          <ShoppingCart className="h-4 w-4" aria-hidden />
          <span className="hidden sm:inline">{t.cart}</span>
          <span
            className={`grid h-5 min-w-5 place-items-center rounded-full px-1 text-[11px] font-bold tabular-nums transition-colors ${
              count ? 'bg-white text-toro-blue' : 'bg-white/20 text-white'
            }`}
          >
            {count}
          </span>
        </button>
      </Container>
    </div>
  );
}
