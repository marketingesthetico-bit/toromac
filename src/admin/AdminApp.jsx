import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, NavLink, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { AlertCircle, Boxes, CheckCircle2, ExternalLink, Home, LogOut, Package, Settings as Cog, ShoppingBag } from 'lucide-react';
import { shopPath } from '../shop/paths';
import { get, post, setOnExpired } from './api';
import { AdminContext, Button, ErrorBox, Loading, Modal } from './ui';
import Login from './Login';
import Dashboard from './Dashboard';
import Products from './Products';
import ProductEditor from './ProductEditor';
import Inventory from './Inventory';
import Orders from './Orders';
import OrderDetail from './OrderDetail';
import NewOrder from './NewOrder';
import Settings from './Settings';

const NAV = [
  { to: '/admin', label: 'Inicio', icon: Home, end: true },
  { to: '/admin/pedidos', label: 'Pedidos', icon: ShoppingBag, badge: 'new' },
  { to: '/admin/productos', label: 'Productos', icon: Package },
  { to: '/admin/inventario', label: 'Inventario', icon: Boxes },
  { to: '/admin/configuracion', label: 'Ajustes', icon: Cog },
];

export default function AdminApp() {
  // undefined: comprobando · null: sin sesión · string: email
  const [user, setUser] = useState(undefined);
  const [error, setError] = useState(null);

  const check = useCallback(() => {
    setError(null);
    get('session')
      .then((r) => setUser(r.user))
      .catch((e) => (e.status === 401 ? setUser(null) : setError(e)));
  }, []);

  useEffect(() => {
    setOnExpired(() => setUser(null));
    check();
  }, [check]);

  return (
    <div className="min-h-dvh bg-toro-gray-cold font-body text-toro-black">
      <Helmet>
        <html lang="es" />
        <title>Panel de la tienda · Toromac</title>
        <meta name="robots" content="noindex, nofollow" />
      </Helmet>
      {error ? (
        <div className="mx-auto max-w-lg px-4 py-24">
          <ErrorBox error={error} onRetry={check} />
        </div>
      ) : user === undefined ? (
        <Loading />
      ) : user === null ? (
        <Login onLogin={setUser} />
      ) : (
        <Panel user={user} onLogout={() => setUser(null)} />
      )}
    </div>
  );
}

function Panel({ user, onLogout }) {
  const [catalog, setCatalog] = useState(null);
  const [summary, setSummary] = useState(null);
  const [error, setError] = useState(null);
  const [toast, setToast] = useState(null);
  const [dialog, setDialog] = useState(null);
  const lastOrder = useRef(null);
  const location = useLocation();

  const notify = useCallback((text, opts = {}) => setToast({ text, ...opts, at: Date.now() }), []);
  const fail = useCallback((e) => setToast({ text: e.message, tone: 'error', at: Date.now() }), []);
  const confirm = useCallback((opts) => new Promise((resolve) => setDialog({ ...opts, resolve })), []);

  const reload = useCallback(async () => {
    const data = await get('catalog');
    setCatalog(data);
    setError(null);
    return data;
  }, []);

  const refreshSummary = useCallback(async () => {
    const s = await get('summary');
    if (lastOrder.current != null && s.counts.last > lastOrder.current && s.latest[0]?.source === 'web') {
      notify(`Nuevo pedido ${s.latest[0].number}`, { link: `/admin/pedidos/${s.latest[0].id}`, linkLabel: 'Abrir' });
    }
    lastOrder.current = s.counts.last;
    setSummary(s);
  }, [notify]);

  useEffect(() => {
    reload().catch(setError);
    refreshSummary().catch(() => {});
    const tick = () => document.visibilityState === 'visible' && refreshSummary().catch(() => {});
    const id = setInterval(tick, 15000);
    document.addEventListener('visibilitychange', tick);
    return () => {
      clearInterval(id);
      document.removeEventListener('visibilitychange', tick);
    };
  }, [reload, refreshSummary]);

  useEffect(() => {
    if (!toast) return undefined;
    const id = setTimeout(() => setToast(null), toast.tone === 'error' ? 8000 : 5000);
    return () => clearTimeout(id);
  }, [toast]);

  const ctx = useMemo(
    () => ({ user, ...catalog, summary, reload, refreshSummary, notify, fail, confirm }),
    [user, catalog, summary, reload, refreshSummary, notify, fail, confirm]
  );

  const logout = async () => {
    await post('logout').catch(() => {});
    onLogout();
  };

  const badge = (n) =>
    n > 0 && <span className="grid h-5 min-w-5 place-items-center rounded-full bg-toro-blue px-1.5 text-[11px] font-bold tabular-nums text-white">{n}</span>;
  // En la ficha de un producto la barra de guardar ocupa el lugar del menú inferior.
  const editing = /^\/admin\/productos\/.+/.test(location.pathname);

  return (
    <AdminContext.Provider value={ctx}>
      {/* Escritorio: menú lateral */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-60 flex-col bg-toro-black text-white lg:flex print:hidden">
        <Link to="/admin" className="px-6 pb-6 pt-7 font-heading text-lg font-extrabold tracking-wide">
          TOROMAC
          <span className="block text-xs font-medium tracking-normal text-white/55">Panel de la tienda</span>
        </Link>
        <nav aria-label="Panel" className="flex-1 space-y-1 px-3">
          {NAV.map(({ to, label, icon: Icon, end, badge: b }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                `flex h-11 items-center gap-3 rounded-lg px-3 text-[15px] font-medium transition-colors ${
                  isActive ? 'bg-white/[0.12] text-white' : 'text-white/65 hover:bg-white/[0.06] hover:text-white'
                }`
              }
            >
              <Icon className="h-[18px] w-[18px]" aria-hidden />
              <span className="flex-1">{label}</span>
              {b && badge(summary?.counts[b])}
            </NavLink>
          ))}
        </nav>
        <div className="space-y-1 border-t border-white/10 p-3">
          <a href={shopPath.home('es')} target="_blank" rel="noreferrer" className="flex h-11 items-center gap-3 rounded-lg px-3 text-sm text-white/65 hover:bg-white/[0.06] hover:text-white">
            <ExternalLink className="h-4 w-4" aria-hidden />
            Ver la tienda
          </a>
          <button type="button" onClick={logout} className="flex h-11 w-full items-center gap-3 rounded-lg px-3 text-sm text-white/65 hover:bg-white/[0.06] hover:text-white">
            <LogOut className="h-4 w-4" aria-hidden />
            Salir
          </button>
          <p className="truncate px-3 pt-1 text-xs text-white/40" title={user}>
            {user}
          </p>
        </div>
      </aside>

      {/* Móvil y tablet: cabecera y menú inferior */}
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between bg-toro-black pl-4 pr-2 text-white lg:hidden print:hidden">
        <Link to="/admin" className="font-heading font-extrabold tracking-wide">
          TOROMAC <span className="ml-1 text-xs font-medium tracking-normal text-white/55">Panel</span>
        </Link>
        <div className="flex">
          <a href={shopPath.home('es')} target="_blank" rel="noreferrer" aria-label="Ver la tienda" className="grid h-11 w-11 place-items-center text-white/75">
            <ExternalLink className="h-5 w-5" aria-hidden />
          </a>
          <button type="button" onClick={logout} aria-label="Salir" className="grid h-11 w-11 place-items-center text-white/75">
            <LogOut className="h-5 w-5" aria-hidden />
          </button>
        </div>
      </header>
      {!editing && (
        <nav aria-label="Panel" className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-toro-black/10 bg-white pb-[env(safe-area-inset-bottom)] lg:hidden print:hidden">
          {NAV.map(({ to, label, icon: Icon, end, badge: b }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                `relative flex h-16 flex-col items-center justify-center gap-1 text-[11px] font-medium ${isActive ? 'text-toro-blue' : 'text-toro-gray-mid'}`
              }
            >
              <Icon className="h-[22px] w-[22px]" aria-hidden />
              {label}
              {b && <span className="absolute left-1/2 top-1.5 ml-1.5">{badge(summary?.counts[b])}</span>}
            </NavLink>
          ))}
        </nav>
      )}

      <main id="main" className="px-4 pb-32 pt-6 sm:px-6 lg:ml-60 lg:px-10 lg:pt-10 print:m-0 print:p-0">
        <div className="mx-auto max-w-5xl">
          {error && !catalog ? (
            <ErrorBox error={error} onRetry={() => reload().catch(setError)} />
          ) : !catalog ? (
            <Loading />
          ) : (
            <Routes>
              <Route index element={<Dashboard />} />
              <Route path="productos" element={<Products />} />
              <Route path="productos/:id" element={<ProductEditor />} />
              <Route path="inventario" element={<Inventory />} />
              <Route path="pedidos" element={<Orders />} />
              <Route path="pedidos/nuevo" element={<NewOrder />} />
              <Route path="pedidos/:id" element={<OrderDetail />} />
              <Route path="configuracion" element={<Settings />} />
              <Route path="*" element={<Navigate to="/admin" replace />} />
            </Routes>
          )}
        </div>
      </main>

      <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-24 z-50 flex justify-center px-4 lg:left-60 print:hidden">
        {toast && (
          <div key={toast.at} className={`pointer-events-auto flex max-w-lg animate-fade-up items-center gap-3 rounded-xl px-4 py-3 text-[15px] text-white shadow-xl ${toast.tone === 'error' ? 'bg-red-700' : 'bg-toro-black'}`}>
            {toast.tone === 'error' ? <AlertCircle className="h-5 w-5 shrink-0" aria-hidden /> : <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-400" aria-hidden />}
            <span>{toast.text}</span>
            {toast.link && (
              <Link to={toast.link} onClick={() => setToast(null)} className="shrink-0 font-semibold underline underline-offset-4">
                {toast.linkLabel}
              </Link>
            )}
            {toast.href && (
              <a href={toast.href} target="_blank" rel="noreferrer" className="shrink-0 font-semibold underline underline-offset-4">
                {toast.linkLabel}
              </a>
            )}
          </div>
        )}
      </div>

      {dialog && (
        <Modal
          title={dialog.title}
          onClose={() => {
            dialog.resolve(false);
            setDialog(null);
          }}
          footer={
            <>
              <Button
                variant="secondary"
                onClick={() => {
                  dialog.resolve(false);
                  setDialog(null);
                }}
              >
                {dialog.cancel || 'Volver'}
              </Button>
              <Button
                variant={dialog.danger ? 'danger' : 'primary'}
                onClick={() => {
                  dialog.resolve(true);
                  setDialog(null);
                }}
              >
                {dialog.action}
              </Button>
            </>
          }
        >
          <p className="text-[15px] leading-relaxed text-toro-black/80">{dialog.text}</p>
        </Modal>
      )}
    </AdminContext.Provider>
  );
}
