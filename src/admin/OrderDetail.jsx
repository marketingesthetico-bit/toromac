import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Check, Mail, PackageCheck, Pencil, Phone, Printer, RotateCcw, Trash2, Truck, Wallet, XCircle } from 'lucide-react';
import { ORDER_STATUS, PAYMENT_METHOD, tr } from '../shop/model';
import { get, post } from './api';
import {
  Button, Card, dateLong, dateTime, ErrorBox, euro, Loading, Modal, PageHeader, PaymentPill, Pill, StatusPill, Switch, TextArea, TextField, Thumb,
  useAdmin,
} from './ui';

export const CUSTOMER_FIELDS = [
  ['company', 'Empresa'],
  ['taxId', 'NIF / CIF'],
  ['contact', 'Persona de contacto'],
  ['email', 'Email', { type: 'email' }],
  ['phone', 'Teléfono', { type: 'tel' }],
  ['address', 'Dirección'],
  ['postcode', 'Código postal'],
  ['city', 'Ciudad'],
  ['country', 'País'],
];

const STEPS = ['new', 'preparing', 'shipped', 'delivered'];

export default function OrderDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { notify, fail, confirm, reload, refreshSummary } = useAdmin();
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState('');
  const [modal, setModal] = useState('');

  const load = useCallback(
    () =>
      get('order', { id })
        .then((r) => {
          setData(r);
          setError(null);
        })
        .catch(setError),
    [id]
  );
  useEffect(() => {
    setData(null);
    load();
  }, [load]);

  if (error && !data) return <ErrorBox error={error} onRetry={load} />;
  if (!data) return <Loading />;
  const { order: o, events } = data;
  const c = o.customer;
  const T = o.totals;

  const update = async (patch, done, key = 'main') => {
    setBusy(key);
    try {
      const r = await post('order.update', { id: o.id, version: o.version, ...patch });
      if (r.warning) fail(new Error(r.warning));
      else notify(done);
      setModal('');
      return true;
    } catch (e) {
      fail(e);
      return false;
    } finally {
      setBusy('');
      load();
      refreshSummary().catch(() => {});
      if (patch.status) reload().catch(() => {}); // cancelar o reabrir mueve stock
    }
  };

  const cancel = async () => {
    const yes = await confirm({
      title: `¿Cancelar el pedido ${o.number}?`,
      text: `Las unidades vuelven al inventario.${o.paymentStatus === 'paid' ? ' Está pagado: devuelve el dinero aparte y márcalo como devuelto.' : ''} Al cliente no se le avisa automáticamente.`,
      action: 'Cancelar pedido',
      danger: true,
    });
    if (yes) update({ status: 'cancelled' }, 'Pedido cancelado', 'cancel');
  };
  const removeTest = async () => {
    if (!(await confirm({ title: '¿Borrar este pedido de prueba?', text: 'Se borrará del todo.', action: 'Borrar', danger: true }))) return;
    try {
      await post('order.delete', { id: o.id });
      refreshSummary().catch(() => {});
      navigate('/admin/pedidos');
      notify('Pedido de prueba borrado');
    } catch (e) {
      fail(e);
    }
  };

  const next = {
    new: { label: 'Empezar a preparar', icon: PackageCheck, run: () => update({ status: 'preparing' }, 'Pedido en preparación') },
    preparing: { label: 'Marcar como enviado', icon: Truck, run: () => setModal('ship') },
    shipped: { label: 'Marcar como entregado', icon: Check, run: () => update({ status: 'delivered' }, 'Pedido entregado') },
    cancelled: { label: 'Reabrir pedido', icon: RotateCcw, run: () => update({ status: 'new' }, 'Pedido reabierto') },
  }[o.status];
  const at = STEPS.indexOf(o.status);
  const track = /^https?:\/\//.test(o.tracking?.url || '') ? o.tracking.url : '';

  return (
    <>
      <PageHeader title={`Pedido ${o.number}`} subtitle={dateLong(o.createdAt)} back={{ to: '/admin/pedidos', label: 'Pedidos' }}>
        <Button variant="secondary" size="sm" icon={Printer} onClick={() => window.print()}>
          Imprimir albarán
        </Button>
        {o.isTest && (
          <Button variant="dangerGhost" size="sm" icon={Trash2} onClick={removeTest}>
            Borrar prueba
          </Button>
        )}
      </PageHeader>

      <div className="grid items-start gap-4 lg:grid-cols-[1fr_320px] print:hidden">
        <div className="space-y-4">
          <Card>
            <div className="mb-5 flex flex-wrap gap-2">
              <StatusPill order={o} />
              <PaymentPill order={o} />
              {o.isTest && <Pill>Pedido de prueba</Pill>}
              {o.source === 'manual' && !o.isTest && <Pill>Creado a mano</Pill>}
            </div>
            {at >= 0 && (
              <ol className="mb-6 grid grid-cols-4 gap-1.5" aria-label="Progreso del pedido">
                {STEPS.map((s, i) => (
                  <li key={s} aria-current={i === at ? 'step' : undefined}>
                    <span className={`block h-1.5 rounded-full ${i <= at ? 'bg-toro-blue' : 'bg-toro-black/10'}`} />
                    <span className={`mt-1.5 block text-xs leading-tight sm:text-sm ${i === at ? 'font-semibold' : 'text-toro-gray-mid'}`}>{ORDER_STATUS[s].label}</span>
                  </li>
                ))}
              </ol>
            )}
            {o.status === 'pending_payment' && <p className="mb-5 text-[15px] text-toro-gray-mid">El cliente está pagando con tarjeta. Si no termina, el pedido se cancela solo.</p>}
            <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
              {next && (
                <Button icon={next.icon} busy={busy === 'main'} onClick={next.run}>
                  {next.label}
                </Button>
              )}
              {o.paymentStatus === 'pending' && !['cancelled', 'pending_payment'].includes(o.status) && (
                <Button variant="secondary" icon={Wallet} busy={busy === 'pay'} onClick={() => update({ paymentStatus: 'paid' }, 'Marcado como pagado', 'pay')}>
                  Marcar como pagado
                </Button>
              )}
              {o.paymentStatus === 'paid' && (
                <Button
                  variant="ghost"
                  busy={busy === 'pay'}
                  onClick={() => update({ paymentStatus: o.status === 'cancelled' ? 'refunded' : 'pending' }, 'Cobro actualizado', 'pay')}
                >
                  {o.status === 'cancelled' ? 'Marcar como devuelto' : 'Quitar «pagado»'}
                </Button>
              )}
              {!['cancelled', 'delivered'].includes(o.status) && (
                <Button variant="dangerGhost" icon={XCircle} busy={busy === 'cancel'} onClick={cancel}>
                  Cancelar pedido
                </Button>
              )}
            </div>
          </Card>

          <Card title="Productos">
            <ul className="divide-y divide-toro-black/[0.07]">
              {o.lines.map((l, i) => (
                <li key={i} className="flex gap-3 py-3 first:pt-0">
                  <Thumb src={l.image} />
                  <div className="min-w-0 flex-1">
                    <p className="text-[15px] font-medium leading-snug">{tr(l.name, 'es')}</p>
                    <p className="text-sm text-toro-gray-mid">{[l.optionsLabel.es, l.sku && `Ref. ${l.sku}`].filter(Boolean).join(' · ')}</p>
                    <p className="mt-0.5 text-sm tabular-nums">
                      <strong className="font-semibold">
                        {l.qty} {tr(l.unit, 'es')}
                      </strong>{' '}
                      × {euro(l.unitNet)}
                      {l.discount > 0 && <span className="text-emerald-700"> (−{Math.round(l.discount * 1000) / 10} %)</span>}
                    </p>
                  </div>
                  <p className="text-[15px] font-semibold tabular-nums">{euro(l.net)}</p>
                </li>
              ))}
            </ul>
            <dl className="space-y-1.5 border-t border-toro-black/10 pt-4 text-[15px] tabular-nums">
              {[
                ['Productos', T.subtotal],
                [`Envío · ${tr(T.shippingLabel, 'es')}`, T.shipping],
                [`IVA (${Math.round(T.vatRate * 1000) / 10} %)`, T.vat],
              ].map(([k, v]) => (
                <div key={k} className="flex justify-between gap-4 text-toro-gray-mid">
                  <dt>{k}</dt>
                  <dd>{euro(v)}</dd>
                </div>
              ))}
              <div className="flex justify-between gap-4 pt-1.5 text-lg font-bold">
                <dt>Total</dt>
                <dd>{euro(T.total)}</dd>
              </div>
            </dl>
          </Card>

          {o.notes && (
            <Card title="Lo que ha escrito el cliente">
              <p className="whitespace-pre-line text-[15px]">{o.notes}</p>
            </Card>
          )}
          <Notes key={o.version} order={o} busy={busy === 'notes'} onSave={(internalNotes) => update({ internalNotes }, 'Notas guardadas', 'notes')} />
        </div>

        <div className="space-y-4">
          <Card
            title="Cliente"
            action={
              <Button variant="ghost" size="sm" icon={Pencil} className="-mr-2 -mt-1.5" onClick={() => setModal('customer')}>
                Editar
              </Button>
            }
          >
            <Address c={c} />
            <div className="mt-4 flex flex-col gap-2">
              {c.phone && (
                <Button as="a" href={`tel:${c.phone.replace(/[^\d+]/g, '')}`} variant="secondary" size="sm" icon={Phone}>
                  {c.phone}
                </Button>
              )}
              {c.email && (
                <Button as="a" href={`mailto:${encodeURIComponent(c.email).replace('%40', '@')}?subject=${encodeURIComponent(`Pedido ${o.number}`)}`} variant="secondary" size="sm" icon={Mail}>
                  <span className="truncate">{c.email}</span>
                </Button>
              )}
            </div>
          </Card>
          <Card title="Pago y envío">
            <dl className="space-y-3 text-[15px]">
              <Item k="Forma de pago" v={PAYMENT_METHOD[o.paymentMethod].es} />
              <Item k="Envío" v={tr(T.shippingLabel, 'es')} />
              {o.tracking?.carrier && <Item k="Transportista" v={o.tracking.carrier} />}
              {o.tracking?.code && <Item k="Seguimiento" v={o.tracking.code} />}
            </dl>
            {track && (
              <a href={track} target="_blank" rel="noreferrer" className="mt-3 inline-block text-[15px] font-medium text-toro-blue hover:underline">
                Seguir el envío
              </a>
            )}
            {['shipped', 'delivered'].includes(o.status) && (
              <Button variant="secondary" size="sm" className="mt-4 w-full" onClick={() => setModal('ship')}>
                Cambiar datos de envío
              </Button>
            )}
          </Card>
          <Card title="Historial">
            <ol className="space-y-3.5 border-l border-toro-black/15 pl-4">
              {events.map((e) => (
                <li key={e.id} className="relative text-[15px] leading-snug before:absolute before:-left-[21px] before:top-1.5 before:h-2 before:w-2 before:rounded-full before:bg-toro-black/30">
                  {e.text}
                  <span className="block break-words text-sm text-toro-gray-mid">{[dateTime(e.at), e.by].filter(Boolean).join(' · ')}</span>
                </li>
              ))}
            </ol>
          </Card>
        </div>
      </div>

      <PackingSlip order={o} />
      {modal === 'ship' && <ShipModal order={o} busy={busy === 'ship'} onClose={() => setModal('')} onSave={(patch) => update(patch, patch.notify ? 'Guardado. Cliente avisado por email.' : 'Datos de envío guardados', 'ship')} />}
      {modal === 'customer' && <CustomerModal order={o} busy={busy === 'customer'} onClose={() => setModal('')} onSave={(customer) => update({ customer }, 'Datos del cliente guardados', 'customer')} />}
    </>
  );
}

const Item = ({ k, v }) => (
  <div>
    <dt className="text-sm text-toro-gray-mid">{k}</dt>
    <dd className="break-words font-medium">{v}</dd>
  </div>
);

const Address = ({ c }) => (
  <address className="break-words text-[15px] not-italic leading-relaxed">
    <strong className="font-semibold">{c.company || c.contact}</strong>
    {[c.company && c.contact, c.taxId && `NIF ${c.taxId}`, c.address, [c.postcode, c.city].filter(Boolean).join(' '), c.country].filter(Boolean).map((x) => (
      <span key={x} className="block">
        {x}
      </span>
    ))}
  </address>
);

function Notes({ order, onSave, busy }) {
  const [text, setText] = useState(order.internalNotes);
  return (
    <Card title="Notas internas" hint="Solo se ven en este panel.">
      <TextArea rows={3} value={text} onChange={setText} maxLength={5000} aria-label="Notas internas" />
      {text !== order.internalNotes && (
        <Button size="sm" className="mt-3" busy={busy} onClick={() => onSave(text)}>
          Guardar notas
        </Button>
      )}
    </Card>
  );
}

function ShipModal({ order, onSave, onClose, busy }) {
  const first = order.status === 'preparing';
  const [t, setT] = useState({ carrier: '', code: '', url: '', ...order.tracking });
  const [email, setEmail] = useState(first && !!order.customer.email && !order.isTest);
  return (
    <Modal
      title={first ? 'Marcar como enviado' : 'Datos de envío'}
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Volver
          </Button>
          <Button busy={busy} icon={Truck} onClick={() => onSave({ ...(first ? { status: 'shipped' } : {}), tracking: t, notify: email })}>
            {first ? 'Confirmar envío' : 'Guardar'}
          </Button>
        </>
      }
    >
      <div className="space-y-5">
        <TextField label="Transportista" optional value={t.carrier} onChange={(carrier) => setT({ ...t, carrier })} maxLength={80} />
        <TextField label="Número de seguimiento" optional value={t.code} onChange={(code) => setT({ ...t, code })} maxLength={120} />
        <TextField label="Enlace de seguimiento" optional type="url" inputMode="url" placeholder="https://" value={t.url} onChange={(url) => setT({ ...t, url })} />
        <Switch
          label="Avisar al cliente por email"
          hint={order.isTest ? 'Los pedidos de prueba no envían emails.' : order.customer.email || 'Este pedido no tiene email.'}
          checked={email}
          disabled={!order.customer.email || order.isTest || !(first || order.status === 'shipped')}
          onChange={setEmail}
        />
      </div>
    </Modal>
  );
}

function CustomerModal({ order, onSave, onClose, busy }) {
  const [c, setC] = useState(order.customer);
  return (
    <Modal
      title="Datos del cliente"
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Volver
          </Button>
          <Button busy={busy} onClick={() => onSave(c)}>
            Guardar
          </Button>
        </>
      }
    >
      <CustomerFields value={c} onChange={setC} />
    </Modal>
  );
}

export function CustomerFields({ value, onChange, errors = {} }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {CUSTOMER_FIELDS.map(([k, label, props]) => (
        <TextField key={k} label={label} value={value[k]} error={errors[k]} onChange={(v) => onChange({ ...value, [k]: v })} className={['company', 'address'].includes(k) ? 'sm:col-span-2' : ''} autoComplete="off" {...props} />
      ))}
    </div>
  );
}

// Solo aparece al imprimir: albarán sin precios para meter en la caja.
function PackingSlip({ order: o }) {
  return (
    <div className="hidden text-black print:block">
      <div className="flex justify-between border-b-2 border-black pb-4">
        <p className="text-2xl font-extrabold tracking-wide">TOROMAC</p>
        <p className="text-right">
          <strong className="text-lg">Albarán {o.number}</strong>
          <br />
          {new Date(o.createdAt).toLocaleDateString('es-ES')}
        </p>
      </div>
      <div className="my-6 grid grid-cols-2 gap-8">
        <div>
          <p className="mb-1 text-sm">Entregar a</p>
          <Address c={o.customer} />
          {o.customer.phone && <p>Tel. {o.customer.phone}</p>}
        </div>
        <div>
          <p className="mb-1 text-sm">Envío</p>
          <p>{tr(o.totals.shippingLabel, 'es')}</p>
          <p>{[o.tracking?.carrier, o.tracking?.code].filter(Boolean).join(' · ')}</p>
        </div>
      </div>
      <table className="w-full border-collapse text-left">
        <thead>
          <tr className="border-b border-black">
            <th className="py-2">Producto</th>
            <th className="py-2">Referencia</th>
            <th className="py-2 text-right">Cantidad</th>
          </tr>
        </thead>
        <tbody>
          {o.lines.map((l, i) => (
            <tr key={i} className="break-inside-avoid border-b border-neutral-300 align-top">
              <td className="py-2.5 pr-4">
                {tr(l.name, 'es')}
                {l.optionsLabel.es && <span className="block text-sm">{l.optionsLabel.es}</span>}
              </td>
              <td className="py-2.5 pr-4">{l.sku}</td>
              <td className="whitespace-nowrap py-2.5 text-right font-bold">
                {l.qty} {tr(l.unit, 'es')}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {o.notes && <p className="mt-6 whitespace-pre-line">Observaciones: {o.notes}</p>}
    </div>
  );
}
