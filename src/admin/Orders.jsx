import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Download, Plus, Search, ShoppingBag } from 'lucide-react';
import { ORDER_STATUS, PAYMENT_METHOD, PAYMENT_STATUS } from '../shop/model';
import { get } from './api';
import { Button, Chips, dateTime, Empty, ErrorBox, euro, Loading, PageHeader, PaymentPill, Pill, StatusPill, useAdmin } from './ui';

const VIEWS = [
  { id: 'open', label: 'Por atender' },
  { id: 'unpaid', label: 'Pendientes de cobro' },
  { id: 'shipped', label: 'Enviados' },
  { id: 'delivered', label: 'Entregados' },
  { id: 'cancelled', label: 'Cancelados' },
  { id: 'all', label: 'Todos' },
];

export default function Orders() {
  const { summary, fail } = useAdmin();
  const [params, setParams] = useSearchParams();
  const view = VIEWS.some((v) => v.id === params.get('ver')) ? params.get('ver') : 'open';
  const [q, setQ] = useState('');
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState('');
  const request = useRef(0);

  const query = useCallback((extra = {}) => ({ status: view === 'all' ? '' : view, search: q.trim(), ...extra }), [view, q]);

  const load = useCallback(async () => {
    const n = ++request.current;
    try {
      const r = await get('orders', query());
      if (n !== request.current) return; // llegó tarde: ya hay otra búsqueda en marcha
      setData(r);
      setError(null);
    } catch (e) {
      if (n === request.current) setError(e);
    }
  }, [query]);

  // Se recarga al cambiar el filtro, al escribir y cuando entra o cambia un pedido.
  const signature = JSON.stringify(summary?.counts);
  useEffect(() => {
    const id = setTimeout(load, 200);
    return () => clearTimeout(id);
  }, [load, signature]);

  const more = async () => {
    setBusy('more');
    try {
      const r = await get('orders', query({ before: data.orders.at(-1).id }));
      setData((prev) => ({ orders: [...prev.orders, ...r.orders], more: r.more }));
    } catch (e) {
      fail(e);
    } finally {
      setBusy('');
    }
  };

  const exportCsv = async () => {
    setBusy('csv');
    try {
      const all = [];
      let page;
      do {
        page = await get('orders', query(all.length ? { before: all.at(-1).id } : {}));
        all.push(...page.orders);
      } while (page.more);
      download(all);
    } catch (e) {
      fail(e);
    } finally {
      setBusy('');
    }
  };

  const counts = { open: summary ? summary.counts.new + summary.counts.preparing : null, unpaid: summary?.counts.unpaid };

  return (
    <>
      <PageHeader title="Pedidos">
        <Button variant="secondary" icon={Download} busy={busy === 'csv'} disabled={!data?.orders.length} onClick={exportCsv}>
          Exportar
        </Button>
        <Button as={Link} to="/admin/pedidos/nuevo" icon={Plus}>
          Crear pedido
        </Button>
      </PageHeader>

      <div className="mb-4 space-y-3">
        <label className="relative block">
          <span className="sr-only">Buscar pedido</span>
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-toro-gray-mid" aria-hidden />
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Número, empresa, nombre, email o teléfono"
            className="h-12 w-full rounded-lg border border-toro-black/10 bg-white pl-11 pr-4 text-base focus:border-toro-blue focus:outline-none focus:ring-4 focus:ring-toro-blue/10"
          />
        </label>
        <Chips
          label="Filtrar pedidos"
          value={view}
          onChange={(v) => {
            setData(null);
            setParams(v === 'open' ? {} : { ver: v }, { replace: true });
          }}
          options={VIEWS.map((v) => ({ ...v, count: counts[v.id] }))}
        />
      </div>

      {error && !data ? (
        <ErrorBox error={error} onRetry={load} />
      ) : !data ? (
        <Loading />
      ) : data.orders.length === 0 ? (
        <Empty icon={ShoppingBag} title={q ? 'Ningún pedido coincide' : view === 'open' ? 'Nada pendiente' : 'No hay pedidos aquí'}>
          {q ? 'Prueba con otro dato o busca en «Todos».' : view === 'open' ? 'Los pedidos nuevos aparecen aquí solos, sin recargar la página.' : 'Cambia de filtro para ver el resto.'}
        </Empty>
      ) : (
        <>
          <ul className="divide-y divide-toro-black/[0.07] overflow-hidden rounded-xl border border-toro-black/10 bg-white">
            {data.orders.map((o) => {
              const units = o.lines.length;
              return (
                <li key={o.id}>
                  <Link to={`/admin/pedidos/${o.id}`} className="grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-2 p-4 transition-colors hover:bg-toro-gray-cold sm:px-5 md:grid-cols-[1fr_auto_7rem]">
                    <span className="min-w-0">
                      <span className="flex items-center gap-2">
                        <span className="truncate text-[15px] font-semibold">{o.customer.company || o.customer.contact}</span>
                        {o.isTest && <Pill>Prueba</Pill>}
                      </span>
                      <span className="block text-sm text-toro-gray-mid">
                        {o.number} · {dateTime(o.createdAt)} · {units === 1 ? '1 producto' : `${units} productos`}
                      </span>
                    </span>
                    <span className="text-right text-[15px] font-semibold tabular-nums md:order-3">{euro(o.totals.total)}</span>
                    <span className="col-span-2 flex flex-wrap gap-1.5 md:order-2 md:col-span-1">
                      <StatusPill order={o} />
                      {!['cancelled', 'pending_payment'].includes(o.status) && <PaymentPill order={o} />}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
          {data.more && (
            <div className="mt-4 text-center">
              <Button variant="secondary" busy={busy === 'more'} onClick={more}>
                Ver más
              </Button>
            </div>
          )}
        </>
      )}
    </>
  );
}

function download(orders) {
  const n = (v) => String(v).replace('.', ',');
  const cell = (v) => {
    const s = String(v ?? '');
    // Un texto que empieza por = + - @ se ejecutaría como fórmula en Excel.
    return `"${(/^[=+\-@\t\r]/.test(s) && !/^-?[\d,]+$/.test(s) ? `'${s}` : s).replace(/"/g, '""')}"`;
  };
  const rows = [
    ['Número', 'Fecha', 'Estado', 'Cobro', 'Forma de pago', 'Prueba', 'Empresa', 'NIF', 'Contacto', 'Email', 'Teléfono', 'Dirección', 'CP', 'Ciudad', 'País', 'Productos', 'Base productos', 'Envío', 'IVA', 'Total'],
    ...orders.map((o) => [
      o.number,
      new Date(o.createdAt).toLocaleString('es-ES'),
      ORDER_STATUS[o.status].label,
      PAYMENT_STATUS[o.paymentStatus].label,
      PAYMENT_METHOD[o.paymentMethod].es,
      o.isTest ? 'Sí' : 'No',
      o.customer.company,
      o.customer.taxId,
      o.customer.contact,
      o.customer.email,
      o.customer.phone,
      o.customer.address,
      o.customer.postcode,
      o.customer.city,
      o.customer.country,
      o.lines.map((l) => `${l.qty} x ${l.name.es}${l.optionsLabel.es ? ` (${l.optionsLabel.es})` : ''}`).join(' | '),
      n(o.totals.subtotal),
      n(o.totals.shipping),
      n(o.totals.vat),
      n(o.totals.total),
    ]),
  ];
  // BOM y punto y coma: Excel en español lo abre bien a la primera.
  const blob = new Blob([`\ufeff${rows.map((r) => r.map(cell).join(';')).join('\r\n')}`], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `pedidos-toromac-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
