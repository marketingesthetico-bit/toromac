import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Boxes, Check, History, Search } from 'lucide-react';
import { listVariants, tr } from '../shop/model';
import { get, post } from './api';
import { lowStock } from './Dashboard';
import { StockPill } from './Products';
import { Button, Chips, dateTime, Empty, Loading, Modal, NumberInput, PageHeader, Pill, Stepper, Thumb, useAdmin, useUnsavedWarning } from './ui';

const MODES = [
  { id: 'always', label: 'Siempre disponible', done: 'Ahora está siempre disponible en la tienda.' },
  { id: 'request', label: 'Bajo pedido', done: 'Ahora se vende bajo pedido.' },
  { id: 'track', label: 'Controlar unidades', done: 'Control activado. Escribe ahora las unidades que tienes.' },
];
const REASONS = ['Recuento', 'Entrada de mercancía', 'Venta fuera de la web', 'Material dañado'];

export default function Inventory() {
  const { products, inventory } = useAdmin();
  const [params, setParams] = useSearchParams();
  const view = params.get('ver') || '';
  const [q, setQ] = useState('');
  const [history, setHistory] = useState(null);

  const low = useMemo(() => new Set(lowStock(products, inventory).map((x) => x.product.id)), [products, inventory]);
  const tracked = products.filter((p) => p.availability === 'track');
  const needle = q.trim().toLowerCase();
  const list = products.filter(
    (p) =>
      (!view || (view === 'low' ? low.has(p.id) : p.availability === 'track')) &&
      (!needle || `${p.name.es} ${p.sku}`.toLowerCase().includes(needle))
  );

  return (
    <>
      <PageHeader title="Inventario" subtitle="Cada pedido descuenta sus unidades. Si se cancela, vuelven solas." />
      <div className="mb-4 space-y-3">
        <label className="relative block">
          <span className="sr-only">Buscar producto</span>
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-toro-gray-mid" aria-hidden />
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Buscar por nombre o referencia"
            className="h-12 w-full rounded-lg border border-toro-black/10 bg-white pl-11 pr-4 text-base focus:border-toro-blue focus:outline-none focus:ring-4 focus:ring-toro-blue/10"
          />
        </label>
        <Chips
          label="Filtrar inventario"
          value={view}
          onChange={(v) => setParams(v ? { ver: v } : {}, { replace: true })}
          options={[
            { id: '', label: 'Todos', count: products.length },
            { id: 'track', label: 'Con control de unidades', count: tracked.length },
            { id: 'low', label: 'Poco stock', count: low.size },
          ]}
        />
      </div>

      {list.length === 0 ? (
        <Empty icon={Boxes} title={view === 'low' ? 'No falta stock' : 'No hay productos que coincidan'}>
          {view === 'low' ? 'Ningún producto está por debajo de su aviso.' : 'Prueba con otra palabra o quita los filtros.'}
        </Empty>
      ) : (
        <ul className="space-y-3">
          {list.map((p) => (
            <Row key={p.id} product={p} stock={inventory[p.id] || {}} onHistory={() => setHistory(p)} />
          ))}
        </ul>
      )}
      {history && <HistoryModal product={history} onClose={() => setHistory(null)} />}
    </>
  );
}

function Row({ product: p, stock, onHistory }) {
  const { reload, notify, fail, confirm } = useAdmin();
  const [edits, setEdits] = useState({}); // { variante: { delta, low } }
  const [reason, setReason] = useState(REASONS[0]);
  const [busy, setBusy] = useState(false);
  const dirty = Object.keys(edits).length > 0;
  useUnsavedWarning(dirty);

  const run = async (fn, done) => {
    setBusy(true);
    try {
      await fn();
      await reload();
      setEdits({});
      notify(done);
    } catch (e) {
      fail(e);
    } finally {
      setBusy(false);
    }
  };
  const setMode = async (id) => {
    const mode = MODES.find((m) => m.id === id);
    const patch = { availability: id };
    if (p.availability === 'track') {
      const yes = await confirm({
        title: '¿Dejar de controlar unidades?',
        text: `${p.name.es} pasará a «${mode.label}» y los pedidos dejarán de descontar unidades. Las que hay apuntadas se guardan por si vuelves a activarlo.`,
        action: 'Dejar de controlar',
      });
      if (!yes) return;
    }
    const known = Object.keys(stock).length > 0;
    // Mientras no se escriban las unidades reales, se sigue pudiendo comprar bajo pedido.
    if (id === 'track' && !known) patch.whenOut = 'request';
    run(
      () => post('product.patch', { id: p.id, patch }),
      id === 'track' && known ? 'Control activado. Revisa que las unidades sean correctas.' : mode.done
    );
  };
  const save = () => {
    const changes = Object.entries(edits).map(([variant, e]) => ({ variant, ...e }));
    if (changes.some((c) => (c.delta !== undefined && !Number.isInteger(c.delta)) || (c.low !== undefined && !(Number.isInteger(c.low) && c.low >= 0)))) {
      fail(new Error('Las unidades deben ser números enteros.'));
      return;
    }
    run(() => post('stock.adjust', { productId: p.id, changes, reason }), 'Stock guardado. La tienda ya está al día.');
  };

  return (
    <li className="rounded-xl border border-toro-black/10 bg-white">
      <div className="flex flex-wrap items-center gap-3 p-4 sm:px-5">
        <Thumb src={p.images[0]} className="h-12 w-12" />
        <div className="min-w-[10rem] flex-1">
          <Link to={`/admin/productos/${p.id}`} className="text-[15px] font-semibold leading-snug hover:text-toro-blue">
            {p.name.es}
          </Link>
          <div className="mt-1 flex flex-wrap gap-1.5">
            <StockPill product={p} inventory={{ [p.id]: stock }} />
            {p.status === 'hidden' && <Pill>Oculto</Pill>}
          </div>
        </div>
        <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
          {p.availability === 'track' && (
            <Button variant="ghost" size="sm" icon={History} onClick={onHistory} className="order-2 sm:order-none">
              Movimientos
            </Button>
          )}
          <select
            aria-label={`Disponibilidad de ${p.name.es}`}
            value={p.availability}
            disabled={busy}
            onChange={(e) => setMode(e.target.value)}
            className="h-11 w-full rounded-lg border border-toro-black/15 bg-white px-3 text-base font-medium disabled:opacity-50 sm:w-52 sm:text-sm"
          >
            {MODES.map((m) => (
              <option key={m.id} value={m.id}>
                {m.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {p.availability === 'track' && (
        <ul className="divide-y divide-toro-black/[0.07] border-t border-toro-black/[0.07]">
          {listVariants(p).map((v) => {
            const saved = stock[v.key] || { qty: 0, low: 5 };
            const e = edits[v.key] || {};
            const patch = (next) => {
              const merged = { ...e, ...next };
              if (merged.delta === 0) delete merged.delta;
              if (merged.low === saved.low) delete merged.low;
              const { [v.key]: _old, ...rest } = edits;
              setEdits(Object.keys(merged).length ? { ...rest, [v.key]: merged } : rest);
            };
            const qty = e.delta === undefined ? saved.qty : saved.qty + e.delta;
            return (
              <li key={v.key} className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 px-4 py-3 sm:px-5">
                <span className="min-w-[8rem] flex-1 text-[15px]">
                  {v.label || 'Unidades disponibles'}
                  {saved.qty < 0 && <span className="block text-sm text-red-600">Vendidas de más: faltan {-saved.qty}</span>}
                  {e.delta ? (
                    <span className="block text-sm text-toro-gray-mid tabular-nums">
                      Antes {saved.qty} ({e.delta > 0 ? '+' : ''}
                      {e.delta})
                    </span>
                  ) : null}
                </span>
                <span className="flex items-center gap-2">
                  <Stepper label={`${p.name.es} ${v.label}`} value={qty} onChange={(n) => patch({ delta: n == null ? NaN : n - saved.qty })} />
                  <span className="w-7 text-sm text-toro-gray-mid">{tr(p.unit, 'es')}</span>
                </span>
                <label className="flex items-center gap-2 text-sm text-toro-gray-mid">
                  Avisar si quedan
                  <NumberInput
                    integer
                    value={e.low ?? saved.low}
                    onChange={(n) => patch({ low: n ?? NaN })}
                    aria-label={`Avisar cuando queden: ${p.name.es} ${v.label}`}
                    className="w-[72px] [&>input]:h-10 [&>input]:px-2 [&>input]:text-center"
                  />
                </label>
              </li>
            );
          })}
        </ul>
      )}

      {dirty && (
        <div className="flex flex-col gap-2 rounded-b-xl border-t border-toro-black/[0.07] bg-toro-blue/5 p-3 sm:flex-row sm:items-center sm:justify-end sm:px-5">
          <label className="flex flex-1 items-center gap-2 text-sm text-toro-gray-mid">
            Motivo
            <select value={reason} onChange={(e) => setReason(e.target.value)} className="h-10 min-w-0 flex-1 rounded-lg border border-toro-black/15 bg-white px-3 text-base text-toro-black sm:max-w-[240px] sm:text-sm">
              {REASONS.map((r) => (
                <option key={r}>{r}</option>
              ))}
            </select>
          </label>
          <div className="flex gap-2">
            <Button size="sm" variant="secondary" onClick={() => setEdits({})} disabled={busy}>
              Descartar
            </Button>
            <Button size="sm" icon={Check} busy={busy} onClick={save} className="flex-1">
              Guardar stock
            </Button>
          </div>
        </div>
      )}
    </li>
  );
}

function HistoryModal({ product, onClose }) {
  const [moves, setMoves] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => {
    get('stock-history', { id: product.id })
      .then((r) => setMoves(r.moves))
      .catch((e) => setError(e.message));
  }, [product.id]);
  const names = Object.fromEntries(listVariants(product).map((v) => [v.key, v.label]));
  return (
    <Modal title="Movimientos de stock" onClose={onClose}>
      <p className="mb-4 text-[15px] font-medium">{product.name.es}</p>
      {error ? (
        <p className="text-red-600">{error}</p>
      ) : !moves ? (
        <Loading />
      ) : moves.length === 0 ? (
        <p className="text-[15px] text-toro-gray-mid">Todavía no hay movimientos.</p>
      ) : (
        <ul className="divide-y divide-toro-black/[0.07]">
          {moves.map((m) => (
            <li key={m.id} className="flex items-center justify-between gap-4 py-3">
              <span className="min-w-0 text-[15px]">
                {m.orderId ? (
                  <Link to={`/admin/pedidos/${m.orderId}`} className="font-medium text-toro-blue hover:underline">
                    {m.reason}
                  </Link>
                ) : (
                  m.reason
                )}
                <span className="block break-words text-sm text-toro-gray-mid">
                  {[names[m.variant], dateTime(m.at), m.by].filter(Boolean).join(' · ')}
                </span>
              </span>
              <span className="shrink-0 text-right tabular-nums">
                <span className={`block font-semibold ${m.delta > 0 ? 'text-emerald-700' : 'text-red-600'}`}>
                  {m.delta > 0 ? '+' : ''}
                  {m.delta}
                </span>
                <span className="text-sm text-toro-gray-mid">quedan {m.after}</span>
              </span>
            </li>
          ))}
        </ul>
      )}
    </Modal>
  );
}
