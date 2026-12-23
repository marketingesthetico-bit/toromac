import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useShop } from './data';
import { calcTotals, hasValidOptions } from './model';

// Carrito de la tienda (VISTA PREVIA): vive en el navegador; los
// precios y el stock salen siempre de los datos vivos (data.jsx).
// Se guarda en localStorage para sobrevivir a recargas. El estado inicial es
// siempre vacío y se rellena tras montar, para que el primer render del cliente
// coincida con el HTML prerenderizado (que se genera sin carrito).

const STORAGE_KEY = 'toromac-shop-preview-cart';
const CartContext = createContext(null);

const lineKey = (id, options) =>
  `${id}|${Object.entries(options || {})
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([k, v]) => `${k}=${v}`)
    .join('&')}`;

export function CartProvider({ children }) {
  const { products, settings, ready, live } = useShop();
  const [lines, setLines] = useState([]);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [lastAdded, setLastAdded] = useState(null);
  const [shippingMethod, setShippingMethod] = useState('standard');
  // Estado (no ref): evita guardar el carrito vacío inicial antes de leer el guardado.
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    try {
      const saved = JSON.parse(window.localStorage.getItem(STORAGE_KEY) || 'null');
      if (saved?.lines) {
        setLines(saved.lines);
        if (saved.shippingMethod) setShippingMethod(saved.shippingMethod);
      }
    } catch {
      // almacenamiento no disponible: carrito solo en memoria
    }
    setLoaded(true);
  }, []);

  useEffect(() => {
    if (!loaded) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ lines, shippingMethod }));
    } catch {
      // ignorar
    }
  }, [loaded, lines, shippingMethod]);

  // Descarta líneas de productos u opciones que ya no existen en la tienda.
  useEffect(() => {
    if (!loaded || !live) return;
    setLines((prev) => {
      const valid = prev.filter((l) => {
        const p = products.find((x) => x.id === l.id);
        return p && hasValidOptions(p, l.options);
      });
      return valid.length === prev.length ? prev : valid;
    });
  }, [loaded, live, products]);

  const add = useCallback((id, options, qty) => {
    const key = lineKey(id, options);
    setLines((prev) => {
      const found = prev.find((l) => l.key === key);
      if (found) return prev.map((l) => (l.key === key ? { ...l, qty: l.qty + qty } : l));
      return [...prev, { key, id, options: options || {}, qty }];
    });
    setLastAdded({ key, at: Date.now() });
    setDrawerOpen(true);
  }, []);

  const setQty = useCallback((key, qty) => {
    setLines((prev) => prev.map((l) => (l.key === key ? { ...l, qty: Math.max(1, qty) } : l)));
  }, []);

  const remove = useCallback((key) => setLines((prev) => prev.filter((l) => l.key !== key)), []);
  const clear = useCallback(() => setLines([]), []);

  const totals = useMemo(() => {
    const items = lines
      .map((l) => ({ ...l, product: products.find((p) => p.id === l.id) }))
      .filter((l) => l.product && hasValidOptions(l.product, l.options));
    return calcTotals(items, settings, shippingMethod);
  }, [lines, products, settings, shippingMethod]);

  const value = useMemo(
    () => ({
      lines,
      totals,
      ready: loaded && ready,
      add,
      setQty,
      remove,
      clear,
      drawerOpen,
      openDrawer: () => setDrawerOpen(true),
      closeDrawer: () => setDrawerOpen(false),
      lastAdded,
      shippingMethod,
      setShippingMethod,
    }),
    [lines, totals, loaded, ready, add, setQty, remove, clear, drawerOpen, lastAdded, shippingMethod]
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error('useCart fuera de CartProvider');
  return ctx;
}
