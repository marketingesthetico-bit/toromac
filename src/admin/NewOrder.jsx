import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Check, Plus, Trash2 } from 'lucide-react';
import { calcTotals, defaultOptions, PAYMENT_METHOD, tr, unitPrice } from '../shop/model';
import { post } from './api';
import { CustomerFields } from './OrderDetail';
import { Button, Card, euro, IconButton, NumberInput, PageHeader, Select, Switch, TextArea, Thumb, useAdmin, useUnsavedWarning } from './ui';

const EMPTY = { company: '', taxId: '', contact: '', email: '', phone: '', address: '', city: '', postcode: '', country: 'España' };

// Pedidos por teléfono o email, y pedidos de prueba para conocer el panel.
export default function NewOrder() {
  const { products, settings, notify, fail, reload, refreshSummary } = useAdmin();
  const navigate = useNavigate();
  const [customer, setCustomer] = useState(EMPTY);
  const [lines, setLines] = useState([]);
  const [shippingMethod, setShipping] = useState(settings.shipping.methods[0].id);
  const [paymentMethod, setPayment] = useState('transfer');
  const [notes, setNotes] = useState('');
  const [isTest, setIsTest] = useState(false);
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  useUnsavedWarning(!busy && lines.length > 0);

  const edit = (i, patch) => setLines(lines.map((l, j) => (j === i ? { ...l, ...patch } : l)));
  const full = lines.map((l) => ({ ...l, qty: Number.isInteger(l.qty) && l.qty > 0 ? l.qty : 0, product: products.find((p) => p.id === l.id) })).filter((l) => l.product);
  const t = calcTotals(full, settings, shippingMethod);
  const ready = full.length > 0 && full.every((l) => l.qty > 0);

  const save = async () => {
    setBusy(true);
    try {
      const { id } = await post('order.create', { lang: 'es', customer, notes, shippingMethod, paymentMethod, isTest, lines });
      reload().catch(() => {});
      refreshSummary().catch(() => {});
      notify(isTest ? 'Pedido de prueba creado. No descuenta stock ni envía emails.' : 'Pedido creado');
      navigate(`/admin/pedidos/${id}`, { replace: true });
    } catch (e) {
      setErrors(Object.fromEntries((e.issues || []).map((i) => [i.path.replace('customer.', ''), i.message])));
      fail(e);
      setBusy(false);
    }
  };

  return (
    <>
      <PageHeader title="Crear pedido" subtitle="Para pedidos por teléfono o email. Al cliente no se le envía nada." back={{ to: '/admin/pedidos', label: 'Pedidos' }} />
      <div className="space-y-4">
        <Card title="Productos">
          {lines.length > 0 && (
            <ul className="mb-4 divide-y divide-toro-black/[0.07]">
              {full.map((l, i) => (
                <li key={i} className="flex gap-3 py-4 first:pt-0">
                  <Thumb src={l.product.images[0]} />
                  <div className="min-w-0 flex-1">
                    <p className="text-[15px] font-medium leading-snug">{l.product.name.es}</p>
                    <div className="mt-2 flex flex-wrap items-center gap-2">
                      {l.product.options.map((o) => (
                        <select
                          key={o.id}
                          aria-label={tr(o.label, 'es')}
                          value={l.options[o.id]}
                          onChange={(e) => edit(i, { options: { ...l.options, [o.id]: e.target.value } })}
                          className="h-11 max-w-full rounded-lg border border-toro-black/15 bg-white px-3 text-base sm:text-[15px]"
                        >
                          {o.values.map((v) => (
                            <option key={v.id} value={v.id}>
                              {tr(v.label, 'es')}
                            </option>
                          ))}
                        </select>
                      ))}
                      <NumberInput integer value={lines[i].qty} error={!l.qty} onChange={(qty) => edit(i, { qty })} suffix={tr(l.product.unit, 'es')} aria-label={`Cantidad de ${l.product.name.es}`} className="w-28" />
                      <span className="text-sm text-toro-gray-mid tabular-nums">× {euro(unitPrice(l.product, l.options) * (1 - t.lines[i].tier.discount))}</span>
                    </div>
                  </div>
                  <div className="flex flex-col items-end justify-between">
                    <span className="text-[15px] font-semibold tabular-nums">{euro(t.lines[i].net)}</span>
                    <IconButton icon={Trash2} label={`Quitar ${l.product.name.es}`} onClick={() => setLines(lines.filter((_, j) => j !== i))} />
                  </div>
                </li>
              ))}
            </ul>
          )}
          <label className="flex items-center gap-2">
            <Plus className="h-5 w-5 shrink-0 text-toro-blue" aria-hidden />
            <span className="sr-only">Añadir producto</span>
            <select
              value=""
              onChange={(e) => {
                const p = products.find((x) => x.id === e.target.value);
                setLines([...lines, { id: p.id, options: defaultOptions(p), qty: p.minQty }]);
              }}
              className="h-12 w-full min-w-0 rounded-lg border border-toro-black/15 bg-white px-3 text-base font-medium"
            >
              <option value="" disabled>
                Añadir un producto…
              </option>
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name.es}
                  {p.status === 'hidden' ? ' (oculto)' : ''}
                </option>
              ))}
            </select>
          </label>
        </Card>

        <Card title="Cliente" hint="Basta con la empresa o la persona de contacto.">
          <CustomerFields value={customer} onChange={setCustomer} errors={errors} />
        </Card>

        <Card title="Pago y envío">
          <div className="grid gap-4 sm:grid-cols-2">
            <Select label="Forma de pago" value={paymentMethod} onChange={setPayment}>
              {Object.entries(PAYMENT_METHOD).map(([id, l]) => (
                <option key={id} value={id}>
                  {l.es}
                </option>
              ))}
            </Select>
            <Select label="Envío" value={shippingMethod} onChange={setShipping}>
              {settings.shipping.methods.map((m) => (
                <option key={m.id} value={m.id}>
                  {tr(m.label, 'es')} · {euro(m.price)}
                </option>
              ))}
            </Select>
            <TextArea label="Observaciones" optional rows={2} value={notes} onChange={setNotes} maxLength={2000} className="sm:col-span-2" />
          </div>
          <div className="mt-5 border-t border-toro-black/10 pt-5">
            <Switch label="Es un pedido de prueba" hint="No descuenta stock ni cuenta como venta, y se puede borrar." checked={isTest} onChange={setIsTest} />
          </div>
        </Card>

        <Card>
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="tabular-nums">
              <span className="block text-2xl font-extrabold">{euro(t.total)}</span>
              <span className="text-sm text-toro-gray-mid">
                Productos {euro(t.subtotal)} + envío {euro(t.shipping)} + IVA {euro(t.vat)}
              </span>
            </p>
            <Button size="lg" icon={Check} busy={busy} disabled={!ready} onClick={save}>
              Crear pedido
            </Button>
          </div>
        </Card>
      </div>
    </>
  );
}
