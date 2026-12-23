import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { DEFAULT_SETTINGS, SHOP_PRODUCTS } from './catalog';

// Datos vivos de la tienda. El HTML prerenderizado se genera con el catálogo
// inicial y, al abrir la página, se sustituye por lo que hay en el panel
// /admin. Después se comprueba cada pocos segundos si algo ha cambiado.
//
// - ready: ya se puede pintar precio y stock (antes se muestra un hueco).
// - live: los datos vienen de la API. Si falla, se enseña el catálogo inicial,
//   pero no se puede comprar con él.

const POLL_MS = 10000;
const SEED = { rev: null, products: SHOP_PRODUCTS, settings: { ...DEFAULT_SETTINGS, ordersEnabled: false }, ready: false, live: false };
let cache = SEED; // sobrevive al navegar entre la tienda y el resto de la web

// También fuera del proveedor: selector de idioma de la cabecera.
export const findShopProduct = (slug, lang) =>
  cache.products.find((p) => p.slug[lang] === slug || p.slug.es === slug || p.id === slug) || null;

const ShopContext = createContext(null);

export function ShopDataProvider({ children }) {
  const [state, setState] = useState(cache);
  const busy = useRef(false);

  const refresh = useCallback(async () => {
    if (busy.current) return;
    busy.current = true;
    try {
      const r = await fetch(`/api/shop${cache.rev ? `?rev=${cache.rev}` : ''}`, { signal: AbortSignal.timeout(8000) });
      if (!r.ok) throw new Error(String(r.status));
      const data = await r.json();
      if (!data.same) {
        cache = { rev: data.rev, products: data.products, settings: data.settings, ready: true, live: true };
        setState(cache);
      }
    } catch {
      // Sin conexión o API sin configurar: se mantiene lo último que se tenía.
      if (!cache.ready) {
        cache = { ...cache, ready: true };
        setState(cache);
      }
    } finally {
      busy.current = false;
    }
  }, []);

  useEffect(() => {
    refresh();
    const tick = () => document.visibilityState === 'visible' && refresh();
    const id = setInterval(tick, POLL_MS);
    document.addEventListener('visibilitychange', tick);
    return () => {
      clearInterval(id);
      document.removeEventListener('visibilitychange', tick);
    };
  }, [refresh]);

  const value = useMemo(() => ({ ...state, refresh }), [state, refresh]);
  return <ShopContext.Provider value={value}>{children}</ShopContext.Provider>;
}

export function useShop() {
  const ctx = useContext(ShopContext);
  if (!ctx) throw new Error('useShop fuera de ShopDataProvider');
  return ctx;
}
