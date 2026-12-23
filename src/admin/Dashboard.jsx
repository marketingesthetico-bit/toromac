import { Link } from 'react-router-dom';
import { ArrowRight, Boxes, Euro, Lock, PackagePlus, ShoppingBag, Unlock, Wallet } from 'lucide-react';
import { listVariants, tr } from '../shop/model';
import { Button, Card, dateTime, euro, PageHeader, Pill, StatusPill, Thumb, useAdmin } from './ui';

// Variantes con stock bajo o agotado de los productos que controlan unidades.
export function lowStock(products, inventory) {
  return products
    .filter((p) => p.availability === 'track')
    .flatMap((p) =>
      listVariants(p).map((v) => {
        const { qty = 0, low = 5 } = inventory[p.id]?.[v.key] || {};
        return { product: p, variant: v, qty, low };
      })
    )
    .filter((x) => x.qty <= x.low)
    .sort((a, b) => a.qty - b.qty);
}

export default function Dashboard() {
  const { products, inventory, settings, summary } = useAdmin();
  const low = lowStock(products, inventory);
  const c = summary?.counts;
  const todo = c ? c.new + c.preparing : null;
  const tiles = [
    { to: '/admin/pedidos', icon: ShoppingBag, label: 'Pedidos por atender', value: todo, alert: todo > 0 },
    { to: '/admin/pedidos?ver=unpaid', icon: Wallet, label: 'Pendientes de cobro', value: c?.unpaid },
    { to: '/admin/inventario?ver=low', icon: Boxes, label: 'Con poco stock', value: low.length, alert: low.length > 0 },
    { to: '/admin/pedidos?ver=all', icon: Euro, label: 'Ventas en 30 días, sin IVA', value: summary ? euro(summary.sales.subtotal) : null },
  ];

  return (
    <>
      <PageHeader title="Inicio">
        <Button as={Link} to="/admin/pedidos/nuevo" variant="secondary" icon={ShoppingBag}>
          Crear pedido
        </Button>
        <Button as={Link} to="/admin/productos/nuevo" icon={PackagePlus}>
          Añadir producto
        </Button>
      </PageHeader>

      <Link
        to="/admin/configuracion"
        className={`mb-4 flex items-center gap-4 rounded-xl border p-4 transition-colors sm:px-6 ${
          settings.ordersEnabled ? 'border-emerald-200 bg-emerald-50 hover:border-emerald-400' : 'border-amber-200 bg-amber-50 hover:border-amber-400'
        }`}
      >
        {settings.ordersEnabled ? <Unlock className="h-5 w-5 shrink-0 text-emerald-700" aria-hidden /> : <Lock className="h-5 w-5 shrink-0 text-amber-700" aria-hidden />}
        <span className="min-w-0 flex-1">
          <span className="block font-semibold">{settings.ordersEnabled ? 'La tienda acepta pedidos' : 'La tienda no acepta pedidos todavía'}</span>
          <span className="block text-sm text-toro-black/65">
            {settings.ordersEnabled ? 'Los clientes pueden comprar.' : 'Se puede ver, pero no comprar. Se abre desde Ajustes.'}
          </span>
        </span>
        <ArrowRight className="h-5 w-5 shrink-0 text-toro-black/40" aria-hidden />
      </Link>

      <div className="mb-4 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        {tiles.map(({ to, icon: Icon, label, value, alert }) => (
          <Link key={label} to={to} className="flex flex-col justify-between gap-4 rounded-xl border border-toro-black/10 bg-white p-4 transition-colors hover:border-toro-blue sm:p-5">
            <Icon className={`h-5 w-5 ${alert ? 'text-toro-blue' : 'text-toro-gray-mid'}`} aria-hidden />
            <span>
              <span className="block font-heading text-2xl font-extrabold tabular-nums tracking-tight sm:text-[28px]">{value ?? '–'}</span>
              <span className="mt-0.5 block text-sm leading-snug text-toro-gray-mid">{label}</span>
            </span>
          </Link>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="Últimos pedidos" action={<MoreLink to="/admin/pedidos?ver=all" />}>
          {!summary?.latest.length ? (
            <p className="text-[15px] text-toro-gray-mid">Todavía no hay pedidos. Aparecerán aquí en cuanto entre el primero.</p>
          ) : (
            <ul className="-mx-2 divide-y divide-toro-black/[0.07]">
              {summary.latest.map((o) => (
                <li key={o.id}>
                  <Link to={`/admin/pedidos/${o.id}`} className="flex items-center justify-between gap-3 rounded-lg px-2 py-3 hover:bg-toro-gray-cold">
                    <span className="min-w-0">
                      <span className="block truncate text-[15px] font-medium">{o.customer.company || o.customer.contact}</span>
                      <span className="block text-sm text-toro-gray-mid">
                        {o.number} · {dateTime(o.createdAt)}
                      </span>
                    </span>
                    <span className="flex shrink-0 flex-col items-end gap-1">
                      <span className="text-[15px] font-semibold tabular-nums">{euro(o.totals.total)}</span>
                      <StatusPill order={o} />
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>
        <Card title="Poco stock" action={<MoreLink to="/admin/inventario" />}>
          {low.length === 0 ? (
            <p className="text-[15px] text-toro-gray-mid text-pretty">
              {products.some((p) => p.availability === 'track')
                ? 'Todo en orden: ningún producto está por debajo de su aviso.'
                : 'Ningún producto controla unidades todavía. Actívalo en Inventario para recibir avisos.'}
            </p>
          ) : (
            <ul className="divide-y divide-toro-black/[0.07]">
              {low.slice(0, 6).map(({ product, variant, qty }) => (
                <li key={product.id + variant.key} className="flex items-center gap-3 py-2.5">
                  <Thumb src={product.images[0]} className="h-11 w-11" />
                  <span className="min-w-0 flex-1 text-[15px] leading-snug">
                    {tr(product.name, 'es')}
                    {variant.label && <span className="block text-sm text-toro-gray-mid">{variant.label}</span>}
                  </span>
                  <Pill tone={qty <= 0 ? 'red' : 'amber'}>
                    {qty <= 0 ? 'Agotado' : `Quedan ${qty} ${tr(product.unit, 'es')}`}
                  </Pill>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </>
  );
}

const MoreLink = ({ to }) => (
  <Link to={to} className="shrink-0 py-1 text-sm font-medium text-toro-blue hover:underline">
    Ver todo
  </Link>
);
