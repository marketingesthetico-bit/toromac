import { Routes, Route, useLocation } from 'react-router-dom';
import { lazy, Suspense, useEffect } from 'react';
import { useTranslation } from 'react-i18next';

import Layout from './components/layout/Layout';
import NotFound from './pages/NotFound';
import DesignSystem from './pages/DesignSystem';
import LegalPage, { LEGAL_ROUTES } from './pages/LegalPage';

// Tienda de consumibles: VISTA PREVIA interna (URL no enlazada, noindex).
import ShopLayout from './shop/ShopLayout';
import ShopHome from './shop/pages/ShopHome';
import ShopProduct from './shop/pages/ShopProduct';
import ShopCart from './shop/pages/ShopCart';
import ShopCheckout from './shop/pages/ShopCheckout';
import { SHOP_ROUTES } from './shop/paths';

import HomeEs from './pages/es/Home';
import CompaniaEs from './pages/es/Compania';
import ProductosEs from './pages/es/Productos';
import ProductoDetalleEs from './pages/es/ProductoDetalle';
import NovedadesEs from './pages/es/Novedades';
import ArticuloDetalleEs from './pages/es/ArticuloDetalle';
import ContactoEs from './pages/es/Contacto';
import PresupuestoEs from './pages/es/Presupuesto';

import HomeEn from './pages/en/Home';
import CompanyEn from './pages/en/Company';
import ProductsEn from './pages/en/Products';
import ProductDetailEn from './pages/en/ProductDetail';
import NewsEn from './pages/en/News';
import ArticleDetailEn from './pages/en/ArticleDetail';
import ContactEn from './pages/en/Contact';
import QuoteEn from './pages/en/Quote';

import { detectLang } from './utils/seo';
import { trackPageview } from './utils/analytics';

// Panel de la tienda: en su propio chunk, la web pública no lo descarga.
const AdminApp = lazy(() => import('./admin/AdminApp'));

function LangSync() {
  const location = useLocation();
  const { i18n } = useTranslation();
  useEffect(() => {
    const lang = detectLang(location.pathname);
    if (i18n.language !== lang) i18n.changeLanguage(lang);
    if (typeof document !== 'undefined') document.documentElement.lang = lang;
  }, [location.pathname, i18n]);
  return null;
}

function ScrollToTop() {
  const location = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' });
    // GA4: pageview por cada cambio de ruta (SPA).
    if (!location.pathname.startsWith('/admin')) trackPageview(location.pathname);
  }, [location.pathname]);
  return null;
}

const isDev = import.meta.env.DEV;

export default function App() {
  return (
    <>
      <LangSync />
      <ScrollToTop />
      <Routes>
        <Route
          path="/admin/*"
          element={
            <Suspense fallback={null}>
              <AdminApp />
            </Suspense>
          }
        />
        <Route element={<Layout />}>
          {/* ES */}
          <Route path="/" element={<HomeEs />} />
          <Route path="/compania" element={<CompaniaEs />} />
          <Route path="/productos" element={<ProductosEs />} />
          <Route path="/productos/:slug" element={<ProductoDetalleEs />} />
          <Route path="/novedades" element={<NovedadesEs />} />
          <Route path="/novedades/:slug" element={<ArticuloDetalleEs />} />
          <Route path="/contacto" element={<ContactoEs />} />
          <Route path="/presupuesto" element={<PresupuestoEs />} />

          {/* EN */}
          <Route path="/en" element={<HomeEn />} />
          <Route path="/en/company" element={<CompanyEn />} />
          <Route path="/en/products" element={<ProductsEn />} />
          <Route path="/en/products/:slug" element={<ProductDetailEn />} />
          <Route path="/en/news" element={<NewsEn />} />
          <Route path="/en/news/:slug" element={<ArticleDetailEn />} />
          <Route path="/en/contact" element={<ContactEn />} />
          <Route path="/en/quote" element={<QuoteEn />} />

          {/* Legales ES + EN */}
          {LEGAL_ROUTES.map((r) => (
            <Route key={r.path} path={r.path} element={<LegalPage doc={r.doc} lang={r.lang} />} />
          ))}

          {/* Tienda de consumibles (vista previa, ES + EN) */}
          {['es', 'en'].map((l) => (
            <Route key={`shop-${l}`} element={<ShopLayout />}>
              <Route path={SHOP_ROUTES[l].home} element={<ShopHome />} />
              <Route path={SHOP_ROUTES[l].product} element={<ShopProduct />} />
              <Route path={SHOP_ROUTES[l].cart} element={<ShopCart />} />
              <Route path={SHOP_ROUTES[l].checkout} element={<ShopCheckout />} />
            </Route>
          ))}

          {isDev && <Route path="/_design-system" element={<DesignSystem />} />}
          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
    </>
  );
}
