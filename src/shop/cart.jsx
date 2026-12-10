import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { getShopProductById, lineTotals, SHIPPING, VAT } from './catalog';

// Carrito de la tienda (VISTA PREVIA): vive en el navegador, sin backend.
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
  const [lines, setLines] = useState([]);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [lastAdded, setLastAdded] = useState(null);
  const [shippingMethod, setShippingMethod] = useState('standard');
  const loaded = useRef(false);

  useEffect(() => {
    try {
      const saved = JSON.parse(window.localStorage.getItem(STORAGE_KEY) || 'null');
      if (saved?.lines) {
        setLines(saved.lines.filter((l) => getShopProductById(l.id)));
        if (saved.shippingMethod) setShippingMethod(saved.shippingMethod);
      }
    } catch {
      // almacenamiento no disponible: carrito solo en memoria
    }
    loaded.current = true;
  }, []);

  useEffect(() => {
    if (!loaded.current) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ lines, shippingMethod }));
    } catch {
      // ignorar
    }
  }, [lines, shippingMethod]);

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
    const detailed = lines
      .map((l) => {
        const product = getShopProductById(l.id);
        return product ? { ...l, product, ...lineTotals(product, l.options, l.qty) } : null;
      })
      .filter(Boolean);
    const gross = detailed.reduce((s, l) => s + l.gross, 0);
    const discount = detailed.reduce((s, l) => s + l.discount, 0);
    const subtotal = gross - discount;
    const method = SHIPPING.methods.find((m) => m.id === shippingMethod) || SHIPPING.methods[0];
    const freeStandard = subtotal >= SHIPPING.freeFrom;
    const shipping = detailed.length === 0 ? 0 : method.id === 'standard' && freeStandard ? 0 : method.price;
    const taxBase = subtotal + shipping;
    const vat = taxBase * VAT;
    return {
      lines: detailed,
      count: detailed.reduce((s, l) => s + (l.product.unit.es === 'm' ? 1 : l.qty), 0),
      gross,
      discount,
      subtotal,
      shipping,
      method,
      freeStandard,
      toFree: Math.max(0, SHIPPING.freeFrom - subtotal),
      vat,
      total: taxBase + vat,
    };
  }, [lines, shippingMethod]);

  const value = useMemo(
    () => ({
      lines,
      totals,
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
    [lines, totals, add, setQty, remove, clear, drawerOpen, lastAdded, shippingMethod]
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error('useCart fuera de CartProvider');
  return ctx;
}
