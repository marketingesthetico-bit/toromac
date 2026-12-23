import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowDown, ArrowUp, ArrowUpDown, Check, ChevronRight, PackagePlus, Search } from 'lucide-react';
import { fromPrice, listVariants, tr } from '../shop/model';
import { drafts, post } from './api';
import { Button, Chips, Empty, euro, IconButton, NumberInput, PageHeader, Pill, Switch, Thumb, useAdmin } from './ui';

export function StockPill({ product, inventory }) {
  if (product.availability === 'request') return <Pill tone="amber">Bajo pedido</Pill>;
  if (product.availability !== 'track') return <Pill tone="green">Siempre disponible</Pill>;
  const list = listVariants(product).map((v) => inventory[product.id]?.[v.key]?.qty || 0);
  const total = list.reduce((s, n) => s + Math.max(0, n), 0);
  if (total === 0) return product.whenOut === 'request' ? <Pill tone="amber">Sin unidades · bajo pedido</Pill> : <Pill tone="red">Agotado</Pill>;
  return (
    <Pill tone={list.some((n) => n <= 0) ? 'amber' : 'green'}>
      {total} {tr(product.unit, 'es')}
    </Pill>
  );
}

const plain = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

export default function Products() {
  const { products, inventory, settings, reload, notify, fail } = useAdmin();
  const [q, setQ] = useState('');
  const [cat, setCat] = useState('');
  const [sorting, setSorting] = useState(null); // lista de ids mientras se ordena
  const [busy, setBusy] = useState('');

  const list = useMemo(() => {
    if (sorting) return sorting.map((id) => products.find((p) => p.id === id)).filter(Boolean);
    const needle = plain(q.trim());
    return products.filter(
      (p) =>
        (!cat || (cat === 'hidden' ? p.status === 'hidden' : p.category === cat)) &&
        (!needle || plain(`${p.name.es} ${p.name.en} ${p.sku} ${tr(p.variantLabel, 'es')}`).includes(needle))
    );
  }, [products, q, cat, sorting]);

  const run = async (key, fn, done) => {
    setBusy(key);
    try {
      await fn();
      await reload();
      notify(done);
      return true;
    } catch (e) {
      fail(e);
      return false;
    } finally {
      setBusy('');
    }
  };

  const move = (i, d) =>
    setSorting((ids) => {
      const next = [...ids];
      [next[i], next[i + d]] = [next[i + d], next[i]];
      return next;
    });

  const hidden = products.filter((p) => p.status === 'hidden').length;
  const chips = [
    { id: '', label: 'Todos', count: products.length },
    ...settings.categories.map((c) => ({ id: c.id, label: tr(c.label, 'es'), count: products.filter((p) => p.category === c.id).length })),
    ...(hidden ? [{ id: 'hidden', label: 'Ocultos', count: hidden }] : []),
  ];

  return (
    <>
      <PageHeader title="Productos" subtitle="Toca un producto para cambiar sus fotos, textos, precio o stock.">
        {sorting ? (
          <>
            <Button variant="secondary" onClick={() => setSorting(null)}>
              Cancelar
            </Button>
            <Button
              icon={Check}
              busy={busy === 'order'}
              onClick={async () => {
                if (await run('order', () => post('products.order', { ids: sorting }), 'Orden guardado')) setSorting(null);
              }}
            >
              Guardar orden
            </Button>
          </>
        ) : (
          <>
            <Button variant="secondary" icon={ArrowUpDown} onClick={() => setSorting(products.map((p) => p.id))}>
              Ordenar
            </Button>
            <Button as={Link} to="/admin/productos/nuevo" icon={PackagePlus}>
              Añadir producto
            </Button>
          </>
        )}
      </PageHeader>

      {!sorting && (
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
          <Chips label="Filtrar productos" value={cat} onChange={setCat} options={chips} />
        </div>
      )}
      {sorting && <p className="mb-4 text-[15px] text-toro-gray-mid">Usa las flechas para cambiar el orden en que aparecen en la tienda. Los destacados salen siempre primero.</p>}

      {list.length === 0 ? (
        <Empty icon={Search} title="No hay productos que coincidan">
          Prueba con otra palabra o quita los filtros.
        </Empty>
      ) : (
        <ul className="divide-y divide-toro-black/[0.07] overflow-hidden rounded-xl border border-toro-black/10 bg-white">
          {list.map((p, i) => (
            <li key={p.id} className={`flex items-center gap-3 p-3 sm:gap-4 sm:px-5 ${p.status === 'hidden' ? 'bg-toro-gray-cold/60' : ''}`}>
              <Link to={`/admin/productos/${p.id}`} className="group flex min-w-0 flex-1 items-center gap-3 sm:gap-4">
                <Thumb src={p.images[0]} className={`h-16 w-16 ${p.status === 'hidden' ? 'opacity-50' : ''}`} />
                <span className="min-w-0 flex-1">
                  <span className="line-clamp-2 text-[15px] font-semibold leading-snug group-hover:text-toro-blue">{p.name.es}</span>
                  <span className="mt-1.5 flex flex-wrap items-center gap-1.5">
                    <StockPill product={p} inventory={inventory} />
                    {p.featured && <Pill tone="blue">Destacado</Pill>}
                    {p.status === 'hidden' && <Pill>Oculto</Pill>}
                    {drafts.get(p.id) && <Pill tone="amber">Sin guardar</Pill>}
                    <span className="text-[15px] font-semibold tabular-nums md:hidden">{euro(fromPrice(p))}</span>
                  </span>
                </span>
              </Link>
              {sorting ? (
                <span className="flex">
                  <IconButton icon={ArrowUp} label={`Subir ${p.name.es}`} disabled={i === 0} onClick={() => move(i, -1)} />
                  <IconButton icon={ArrowDown} label={`Bajar ${p.name.es}`} disabled={i === list.length - 1} onClick={() => move(i, 1)} />
                </span>
              ) : (
                <>
                  <span className="hidden md:block">
                    <QuickPrice
                      product={p}
                      busy={busy === `price-${p.id}`}
                      onSave={(price) => run(`price-${p.id}`, () => post('product.patch', { id: p.id, patch: { price } }), 'Precio cambiado. Ya se ve en la tienda.')}
                    />
                  </span>
                  <Switch
                    hideLabel
                    label={`Visible en la tienda: ${p.name.es}`}
                    checked={p.status === 'active'}
                    disabled={busy === `status-${p.id}`}
                    onChange={(on) =>
                      run(
                        `status-${p.id}`,
                        () => post('product.patch', { id: p.id, patch: { status: on ? 'active' : 'hidden' } }),
                        on ? 'Producto visible en la tienda' : 'Producto oculto: ya no se ve en la tienda'
                      )
                    }
                  />
                  <ChevronRight className="hidden h-5 w-5 text-toro-black/25 sm:block" aria-hidden />
                </>
              )}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

// Precio editable sin abrir la ficha. Si depende de una opción, se cambia dentro.
function QuickPrice({ product, busy, onSave }) {
  const [value, setValue] = useState(product.price);
  const [base, setBase] = useState(product.price);
  if (base !== product.price) {
    setBase(product.price);
    setValue(product.price);
  }
  if (product.options.some((o) => o.values.some((v) => v.price != null))) {
    return <span className="block w-32 pr-3 text-right text-[15px] font-semibold tabular-nums">desde {euro(fromPrice(product))}</span>;
  }
  const changed = value !== product.price;
  const valid = Number.isFinite(value) && value >= 0;
  return (
    <form
      className="flex items-center gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        if (changed && valid) onSave(value);
      }}
    >
      {changed && (
        <Button type="submit" size="sm" busy={busy} disabled={!valid}>
          Guardar
        </Button>
      )}
      <NumberInput value={value} onChange={setValue} suffix="€" error={!valid} aria-label={`Precio de ${product.name.es}`} className="w-32 [&>input]:text-right" />
    </form>
  );
}
