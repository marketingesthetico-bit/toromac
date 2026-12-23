import { useState } from 'react';
import { CheckCircle2, Circle, Plus, Trash2 } from 'lucide-react';
import { slugify } from '../shop/model';
import { issues, settingsSchema } from '../shop/schema';
import { post } from './api';
import { LangTabs } from './ProductEditor';
import { Button, Card, IconButton, NumberField, NumberInput, PageHeader, SaveBar, Switch, TextArea, TextField, useAdmin, useUnsavedWarning } from './ui';

const strip = ({ version: _v, ...s }) => s;
const rid = () => Math.random().toString(36).slice(2, 7);

export default function Settings() {
  const { settings } = useAdmin();
  return <Form key={settings.version} saved={settings} />;
}

function Form({ saved }) {
  const { products, integrations, reload, notify, fail, confirm } = useAdmin();
  const [base] = useState(() => strip(saved));
  const [s, setS] = useState(base);
  const [lang, setLang] = useState('es');
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const dirty = JSON.stringify(s) !== JSON.stringify(base);
  useUnsavedWarning(dirty);

  const set = (patch) => setS((prev) => ({ ...prev, ...patch }));
  const setShip = (patch) => set({ shipping: { ...s.shipping, ...patch } });
  const method = (i, patch) => setShip({ methods: s.shipping.methods.map((m, j) => (j === i ? { ...m, ...patch } : m)) });
  const category = (i, v) => set({ categories: s.categories.map((c, j) => (j === i ? { ...c, label: { ...c.label, [lang]: v } } : c)) });

  const usable = { card: s.payments.card && integrations.stripe, transfer: s.payments.transfer && !!s.transferInfo.es.trim(), terms: s.payments.terms };
  const checks = [
    { ok: usable.card || usable.transfer || usable.terms, text: 'Al menos una forma de pago lista' },
    { ok: integrations.email, text: 'Emails de confirmación funcionando' },
  ];

  const showErrors = (list) => {
    setErrors(Object.fromEntries(list.map((i) => [i.path, i.message])));
    if (list[0]?.path.endsWith('.es')) setLang('es');
    setTimeout(() => document.querySelector('[data-error="true"]')?.scrollIntoView({ block: 'center', behavior: 'smooth' }), 60);
  };

  const save = async () => {
    const check = settingsSchema.safeParse(s);
    if (!check.success) {
      const list = issues(check.error);
      showErrors(list);
      fail(new Error(list[0].message));
      return;
    }
    if (s.ordersEnabled && !base.ordersEnabled) {
      const yes = await confirm({
        title: '¿Abrir la tienda a pedidos?',
        text: 'Desde este momento cualquiera que entre en la tienda podrá hacer pedidos reales. Comprueba antes los precios, el envío y que las condiciones de venta estén publicadas.',
        action: 'Abrir pedidos',
      });
      if (!yes) return;
    }
    setBusy(true);
    try {
      await post('settings.save', { settings: s, version: saved.version });
      notify('Ajustes guardados. La tienda ya los usa.');
      await reload();
    } catch (e) {
      if (e.issues?.length) showErrors(e.issues);
      fail(e);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <PageHeader title="Ajustes" subtitle="Se aplican a toda la tienda." />
      <div className="space-y-4">
        <Card>
          <Switch
            label="Aceptar pedidos"
            hint={s.ordersEnabled ? 'Los clientes pueden comprar.' : 'Apagado: la tienda se ve, pero no se puede comprar.'}
            checked={s.ordersEnabled}
            onChange={(ordersEnabled) => set({ ordersEnabled })}
          />
          <ul className="mt-5 space-y-2 border-t border-toro-black/10 pt-5 text-[15px]">
            {checks.map((c) => (
              <li key={c.text} className="flex items-center gap-2.5">
                {c.ok ? <CheckCircle2 className="h-5 w-5 text-emerald-600" aria-label="Listo:" /> : <Circle className="h-5 w-5 text-toro-black/30" aria-label="Falta:" />}
                <span className={c.ok ? '' : 'text-toro-gray-mid'}>{c.text}</span>
              </li>
            ))}
          </ul>
        </Card>

        <Card title="Formas de pago">
          <div className="space-y-5">
            <Switch
              label="Tarjeta"
              hint={integrations.stripe ? 'Se cobra con Stripe.' : 'Se podrá activar cuando Stripe esté conectado.'}
              checked={s.payments.card}
              disabled={!integrations.stripe && !s.payments.card}
              onChange={(card) => set({ payments: { ...s.payments, card } })}
            />
            <Switch label="Transferencia" checked={s.payments.transfer} onChange={(transfer) => set({ payments: { ...s.payments, transfer } })} />
            {s.payments.transfer && (
              <TextArea
                label="Datos para la transferencia"
                hint="El cliente los recibe en el email del pedido: banco, titular e IBAN."
                rows={3}
                value={s.transferInfo.es}
                error={errors['transferInfo.es']}
                maxLength={1000}
                onChange={(es) => set({ transferInfo: { ...s.transferInfo, es } })}
              />
            )}
            <Switch label="Pago a 30 días" hint="Actívalo solo si quieres ofrecerlo a todos los clientes." checked={s.payments.terms} onChange={(terms) => set({ payments: { ...s.payments, terms } })} />
          </div>
        </Card>

        <Card title="Envío e IVA" action={<LangTabs lang={lang} onChange={setLang} />}>
          <ul className="space-y-3">
            {s.shipping.methods.map((m, i) => {
              const e = errors[`shipping.methods.${i}.label.es`] || errors[`shipping.methods.${i}.price`];
              return (
                <li key={m.id} data-error={e ? 'true' : undefined} className="rounded-lg border border-toro-black/10 p-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      value={m.label[lang]}
                      placeholder={lang === 'en' ? m.label.es : 'Ej. Urgente 24 h'}
                      aria-label={`Nombre del envío ${i + 1}`}
                      maxLength={80}
                      onChange={(ev) => method(i, { label: { ...m.label, [lang]: ev.target.value } })}
                      className="h-11 min-w-0 flex-1 basis-full rounded-lg sm:basis-0 border border-toro-black/15 px-3.5 text-base focus:border-toro-blue focus:outline-none focus:ring-4 focus:ring-toro-blue/10 sm:text-[15px]"
                    />
                    <NumberInput value={m.price} onChange={(price) => method(i, { price })} suffix="€" aria-label={`Precio de ${m.label.es}`} className="w-28 flex-1 sm:flex-none" />
                    <IconButton icon={Trash2} label={`Quitar ${m.label.es || 'envío'}`} disabled={s.shipping.methods.length === 1} onClick={() => setShip({ methods: s.shipping.methods.filter((_, j) => j !== i) })} />
                  </div>
                  {s.shipping.freeFrom != null && (
                    <label className="mt-2 flex min-h-[36px] items-center gap-2.5 text-[15px]">
                      <input type="checkbox" checked={m.freeEligible} onChange={(ev) => method(i, { freeEligible: ev.target.checked })} className="h-[18px] w-[18px] accent-toro-blue" />
                      Gratis en pedidos grandes
                    </label>
                  )}
                  {e && <p className="mt-1 text-sm text-red-600">{e}</p>}
                </li>
              );
            })}
          </ul>
          {s.shipping.methods.length < 6 && (
            <Button size="sm" variant="secondary" icon={Plus} className="mt-3" onClick={() => setShip({ methods: [...s.shipping.methods, { id: `envio-${rid()}`, label: { es: '', en: '' }, price: 0, freeEligible: false }] })}>
              Añadir envío
            </Button>
          )}
          <div className="mt-6 grid gap-5 border-t border-toro-black/10 pt-5 sm:grid-cols-2">
            <NumberField label="Envío gratis a partir de" hint="Sin IVA. Vacío: nunca es gratis." suffix="€" value={s.shipping.freeFrom} error={errors['shipping.freeFrom']} onChange={(freeFrom) => setShip({ freeFrom })} />
            <NumberField label="IVA" suffix="%" scale={100} value={s.vat} error={errors.vat} onChange={(vat) => set({ vat })} />
          </div>
        </Card>

        <Card title="Avisos de disponibilidad" hint="El texto que ve el cliente junto a cada producto." action={<LangTabs lang={lang} onChange={setLang} />}>
          <div className="grid gap-5 sm:grid-cols-3">
            {[
              ['in', 'Disponible'],
              ['request', 'Bajo pedido'],
              ['out', 'Agotado'],
            ].map(([k, label]) => (
              <TextField
                key={k}
                label={label}
                value={s.stockTexts[k][lang]}
                placeholder={lang === 'en' ? s.stockTexts[k].es : ''}
                error={errors[`stockTexts.${k}.${lang}`]}
                maxLength={80}
                onChange={(v) => set({ stockTexts: { ...s.stockTexts, [k]: { ...s.stockTexts[k], [lang]: v } } })}
              />
            ))}
          </div>
        </Card>

        <Card title="Categorías" action={<LangTabs lang={lang} onChange={setLang} />}>
          <ul className="space-y-2.5">
            {s.categories.map((c, i) => {
              const n = products.filter((p) => p.category === c.id).length;
              const e = errors[`categories.${i}.label.es`];
              return (
                <li key={c.id} data-error={e ? 'true' : undefined}>
                  <div className="flex items-center gap-2">
                    <input
                      value={c.label[lang]}
                      placeholder={lang === 'en' ? c.label.es : 'Ej. Rodamientos'}
                      aria-label={`Categoría ${i + 1}`}
                      maxLength={60}
                      onChange={(ev) => category(i, ev.target.value)}
                      className="h-11 min-w-0 flex-1 rounded-lg border border-toro-black/15 px-3.5 text-base focus:border-toro-blue focus:outline-none focus:ring-4 focus:ring-toro-blue/10 sm:text-[15px]"
                    />
                    <span className="w-24 text-sm text-toro-gray-mid">{n === 1 ? '1 producto' : `${n} productos`}</span>
                    <IconButton icon={Trash2} label={n ? 'No se puede quitar: tiene productos' : `Quitar ${c.label.es || 'categoría'}`} disabled={n > 0 || s.categories.length === 1} onClick={() => set({ categories: s.categories.filter((_, j) => j !== i) })} />
                  </div>
                  {e && <p className="mt-1 text-sm text-red-600">{e}</p>}
                </li>
              );
            })}
          </ul>
          {s.categories.length < 20 && (
            <Button size="sm" variant="secondary" icon={Plus} className="mt-3" onClick={() => set({ categories: [...s.categories, { id: slugify(`cat-${rid()}`), label: { es: '', en: '' } }] })}>
              Añadir categoría
            </Button>
          )}
        </Card>

        <Card title="Avisos de pedidos">
          <TextField
            label="Email que recibe los pedidos nuevos"
            hint="Vacío: se usa el mismo que recibe los formularios de contacto."
            type="email"
            value={s.notifyEmail}
            error={errors.notifyEmail}
            onChange={(notifyEmail) => set({ notifyEmail })}
          />
        </Card>
      </div>
      <SaveBar
        dirty={dirty}
        busy={busy}
        onSave={save}
        onDiscard={() => {
          setS(base);
          setErrors({});
        }}
      />
    </>
  );
}
