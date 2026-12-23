import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Copy, ExternalLink, ImagePlus, Loader2, PackageX, Plus, Star, Trash2 } from 'lucide-react';
import { getAllProducts } from '../hooks/useProducts';
import { fromPrice, listVariants, slugify, tr } from '../shop/model';
import { shopPath } from '../shop/paths';
import { issues, productSchema } from '../shop/schema';
import { drafts, post, uploadImage } from './api';
import {
  Button, Card, Empty, euro, Field, IconButton, NumberField, NumberInput, PageHeader, Pill, RadioCards, SaveBar, Select, Stepper, Switch,
  TextArea, TextField, useAdmin, useUnsavedWarning,
} from './ui';

const bi = (es = '', en = '') => ({ es, en });
const rid = () => Math.random().toString(36).slice(2, 8);

const blank = (category) => ({
  id: `p-${Date.now().toString(36)}${rid()}`,
  sku: '',
  status: 'active',
  slug: bi(),
  brand: 'Marobera',
  category,
  family: '',
  familyLabel: bi(),
  variantLabel: bi(),
  featured: false,
  name: bi(),
  short: bi(),
  description: bi(),
  images: [],
  unit: bi('ud.', 'pc'),
  price: null,
  tiers: [],
  minQty: 1,
  step: 1,
  availability: 'always',
  whenOut: 'block',
  options: [],
  specs: [],
  catalogProduct: '',
});

const strip = ({ version: _v, updatedAt: _a, updatedBy: _b, ...p }) => p;
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

export default function ProductEditor() {
  const { id } = useParams();
  const { products } = useAdmin();
  const [round, setRound] = useState(0); // al subir, la ficha se abre otra vez desde lo guardado
  const isNew = id === 'nuevo';
  const saved = products.find((p) => p.id === id);
  if (!isNew && !saved) {
    return (
      <Empty icon={PackageX} title="Este producto ya no existe">
        <Link to="/admin/productos" className="font-medium text-toro-blue hover:underline">
          Volver a productos
        </Link>
      </Empty>
    );
  }
  return <Editor key={`${id}-${round}`} saved={saved} isNew={isNew} reopen={() => setRound((n) => n + 1)} />;
}

function Editor({ saved, isNew, reopen }) {
  const admin = useAdmin();
  const { settings, inventory, reload, notify, fail, confirm, products } = admin;
  const navigate = useNavigate();
  const draftKey = isNew ? 'nuevo' : saved.id;

  // Lo guardado en el momento de empezar a editar. Si otra persona guarda
  // mientras tanto, el servidor lo detecta por la versión.
  const [initial] = useState(() => {
    const draft = drafts.get(draftKey);
    const base = isNew ? null : strip(saved);
    return {
      base,
      version: draft?.version ?? (isNew ? null : saved.version),
      product: draft?.product || base || blank(settings.categories[0].id),
      stock: draft?.stock || {},
    };
  });
  const [p, setP] = useState(initial.product);
  const [stock, setStock] = useState(initial.stock); // { variante: { delta, low } }
  const [lang, setLang] = useState('es');
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const finished = useRef(false);

  const dirty = Object.keys(stock).length > 0 || (isNew ? true : !same(p, initial.base));
  const started = !isNew || !same({ ...p, id: '' }, { ...blank(settings.categories[0].id), id: '' });
  useUnsavedWarning(dirty && started);
  useEffect(() => {
    if (!finished.current) drafts.set(draftKey, dirty && started ? { product: p, stock, version: initial.version } : null);
  }, [draftKey, dirty, started, p, stock, initial.version]);

  const set = (patch) => setP((prev) => ({ ...prev, ...patch }));
  const setBi = (key, value) => setP((prev) => ({ ...prev, [key]: { ...prev[key], [lang]: value } }));
  const err = (path) => errors[path];
  const biErr = (path) => errors[`${path}.${lang}`] || (lang === 'en' ? undefined : errors[path]);

  const missingEn = useMemo(() => {
    const pairs = [p.name, p.short, p.description, p.unit, p.familyLabel, p.variantLabel];
    p.specs.forEach((s) => pairs.push(s.label, s.value));
    p.options.forEach((o) => pairs.push(o.label, ...o.values.map((v) => v.label)));
    return pairs.filter((x) => x.es && !x.en).length;
  }, [p]);

  const showErrors = (list) => {
    setErrors(Object.fromEntries(list.map((i) => [i.path, i.message])));
    // El primer error puede estar en el otro idioma.
    if (list[0].path.endsWith('.es')) setLang('es');
    if (list[0].path.endsWith('.en')) setLang('en');
    setTimeout(() => document.querySelector('[data-error="true"]')?.scrollIntoView({ block: 'center', behavior: 'smooth' }), 60);
  };

  // Cada aviso rojo desaparece en cuanto se corrige su campo.
  useEffect(() => {
    setErrors((prev) => {
      if (!Object.keys(prev).length) return prev;
      const still = new Set(validate(p).list.map((i) => i.path));
      return Object.fromEntries(Object.entries(prev).filter(([k]) => still.has(k)));
    });
  }, [p]);

  const save = async () => {
    const { product, list } = validate(p);
    if (list.length) {
      showErrors(list);
      fail(new Error(list.length > 1 ? `Hay ${list.length} datos por corregir: ${list[0].message}` : list[0].message));
      return;
    }
    if (Object.values(stock).some((s) => (s.delta != null && !Number.isInteger(s.delta)) || (s.low != null && !(Number.isInteger(s.low) && s.low >= 0)))) {
      fail(new Error('Las unidades deben ser números enteros.'));
      return;
    }
    setBusy(true);
    try {
      const valid = new Set(listVariants(product).map((v) => v.key));
      await post('product.save', {
        product,
        version: initial.version,
        stock: product.availability === 'track' ? Object.entries(stock).filter(([k]) => valid.has(k)).map(([variant, s]) => ({ variant, ...s })) : [],
      });
      finished.current = true;
      drafts.set(draftKey, null);
      await reload();
      notify(product.status === 'active' ? 'Guardado. Ya se ve en la tienda.' : 'Guardado. El producto está oculto.', product.status === 'active' ? { href: shopPath.product('es', product.slug.es), linkLabel: 'Verlo' } : {});
      if (isNew) navigate(`/admin/productos/${product.id}`, { replace: true });
      else reopen();
      admin.refreshSummary().catch(() => {});
    } catch (e) {
      if (e.issues?.length) showErrors(e.issues);
      if (e.code === 'conflict') {
        setBusy(false);
        if (
          await confirm({
            title: 'Alguien ha cambiado este producto',
            text: 'Otra persona lo ha guardado mientras lo editabas. Puedes cargar su versión (perderás tus cambios) o volver para copiar antes lo que necesites.',
            action: 'Cargar la última versión',
          })
        ) {
          discardNow();
        }
      } else fail(e);
    } finally {
      setBusy(false);
    }
  };

  const discardNow = async () => {
    finished.current = true;
    drafts.set(draftKey, null);
    await reload().catch(() => {});
    if (isNew) navigate('/admin/productos', { replace: true });
    else reopen();
  };
  const discard = async () => {
    if (!started) return navigate('/admin/productos');
    const yes = await confirm({
      title: isNew ? '¿Descartar este producto?' : '¿Descartar los cambios?',
      text: isNew ? 'Se perderá lo que has escrito.' : 'El producto volverá a quedar como estaba guardado.',
      action: 'Descartar',
      danger: true,
    });
    if (yes) discardNow();
    return undefined;
  };

  const remove = async () => {
    const yes = await confirm({
      title: '¿Eliminar este producto?',
      text: `«${saved.name.es}» desaparecerá de la tienda con sus precios, textos y stock. No se puede deshacer. Los pedidos antiguos no cambian. Si solo quieres que no se vea, ocúltalo.`,
      action: 'Eliminar para siempre',
      danger: true,
    });
    if (!yes) return;
    try {
      await post('product.delete', { id: saved.id });
      finished.current = true;
      drafts.set(draftKey, null);
      navigate('/admin/productos', { replace: true });
      await reload();
      notify('Producto eliminado');
    } catch (e) {
      fail(e);
    }
  };

  const duplicate = () => {
    const copy = { ...strip(saved), id: blank('').id, status: 'hidden', sku: '', name: bi(`${saved.name.es} (copia)`, saved.name.en ? `${saved.name.en} (copy)` : ''), slug: bi() };
    drafts.set('nuevo', { product: copy, stock: {}, version: null });
    navigate('/admin/productos/nuevo');
  };

  const title = p.name.es || (isNew ? 'Producto nuevo' : 'Sin nombre');
  const pricedOption = p.options.find((o) => o.values.some((v) => v.price != null));

  return (
    <>
      <PageHeader title={title} back={{ to: '/admin/productos', label: 'Productos' }}>
        {!isNew && (
          <>
            <Button variant="secondary" size="sm" icon={Copy} onClick={duplicate}>
              Duplicar
            </Button>
            {saved.status === 'active' && (
              <Button as="a" variant="secondary" size="sm" icon={ExternalLink} href={shopPath.product('es', saved.slug.es)} target="_blank" rel="noreferrer">
                Ver en la tienda
              </Button>
            )}
          </>
        )}
      </PageHeader>

      <div className="space-y-4">
        <Card>
          <div className="grid gap-5 sm:grid-cols-2 sm:gap-10">
            <Switch label="Visible en la tienda" hint="Apágalo para esconderlo sin borrarlo." checked={p.status === 'active'} onChange={(on) => set({ status: on ? 'active' : 'hidden' })} />
            <Switch label="Destacado" hint="Aparece entre los primeros." checked={p.featured} onChange={(featured) => set({ featured })} />
          </div>
        </Card>

        <Images images={p.images} error={err('images')} onChange={(images) => set({ images })} />

        <Card
          title="Nombre y textos"
          hint={missingEn ? `Faltan ${missingEn} textos en inglés. Mientras tanto, la tienda inglesa muestra el español.` : undefined}
          action={<LangTabs lang={lang} onChange={setLang} />}
        >
          <div className="space-y-5">
            <TextField label="Nombre" value={p.name[lang]} onChange={(v) => setBi('name', v)} error={biErr('name')} maxLength={160} placeholder={lang === 'en' ? p.name.es : 'Ej. Cangilón Marobera CALYON Natural 2 L'} />
            <TextArea label="Frase corta" hint="Se ve en el listado, debajo del nombre." rows={2} value={p.short[lang]} onChange={(v) => setBi('short', v)} error={biErr('short')} maxLength={400} placeholder={lang === 'en' ? p.short.es : ''} />
            <TextArea label="Descripción" rows={6} value={p.description[lang]} onChange={(v) => setBi('description', v)} error={biErr('description')} maxLength={6000} placeholder={lang === 'en' ? p.description.es : ''} />
            <div className="grid gap-5 sm:grid-cols-2">
              <Select label="Categoría" value={p.category} onChange={(category) => set({ category })} error={err('category')}>
                {settings.categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {tr(c.label, 'es')}
                  </option>
                ))}
              </Select>
              <TextField label="Marca" hint="Sale en la etiqueta azul. Vacío: sin etiqueta." value={p.brand} onChange={(brand) => set({ brand })} maxLength={60} />
            </div>
          </div>
        </Card>

        <Card title="Precio" hint="Siempre sin IVA. El IVA se suma al final del pedido.">
          <div className="grid gap-5 sm:grid-cols-3">
            {pricedOption ? (
              <div>
                <p className="mb-1.5 text-sm font-medium">Precio</p>
                <p className="flex min-h-11 items-center text-[15px] text-toro-gray-mid">Depende de «{tr(pricedOption.label, 'es')}». Cámbialo en Opciones.</p>
              </div>
            ) : (
              <NumberField label="Precio" suffix="€" value={p.price} onChange={(price) => set({ price })} error={err('price')} />
            )}
            <TextField label={lang === 'en' ? 'Se vende por (en inglés)' : 'Se vende por'} hint="ud., m, kg, caja…" value={p.unit[lang]} onChange={(v) => setBi('unit', v)} error={biErr('unit')} maxLength={20} />
            <div className="grid grid-cols-2 gap-3">
              <NumberField label="Compra mínima" integer value={p.minQty} onChange={(minQty) => set({ minQty })} error={err('minQty')} />
              <NumberField label="Múltiplos de" integer value={p.step} onChange={(step) => set({ step })} error={err('step')} />
            </div>
          </div>
          <Tiers p={p} onChange={(tiers) => set({ tiers })} errors={errors} />
        </Card>

        <Options p={p} lang={lang} setLang={setLang} onChange={(options) => set({ options })} errors={errors} />

        <StockCard p={p} set={set} stock={stock} setStock={setStock} inventory={isNew ? {} : inventory[p.id] || {}} />

        <Specs p={p} lang={lang} setLang={setLang} onChange={(specs) => set({ specs })} errors={errors} />

        <Advanced p={p} set={set} setBi={setBi} lang={lang} setLang={setLang} errors={errors} products={products} isNew={isNew} />

        {!isNew && (
          <div className="flex justify-center pt-4">
            <Button variant="dangerGhost" icon={Trash2} onClick={remove}>
              Eliminar producto
            </Button>
          </div>
        )}
      </div>

      <SaveBar dirty={dirty} isNew={isNew} busy={busy} onSave={save} onDiscard={discard} label={isNew ? 'Crear producto' : 'Guardar cambios'} />
    </>
  );
}

// Lo que se envía al guardar (dirección web y precio calculados) y sus errores.
function validate(p) {
  const product = {
    ...p,
    price: priceFromOptions(p) ?? p.price,
    slug: { es: p.slug.es || slugify(p.name.es), en: p.slug.en || slugify(p.name.en || p.name.es) },
  };
  const check = productSchema.safeParse(product);
  // Sin nombre no hay dirección web: basta con pedir el nombre.
  const list = check.success ? [] : issues(check.error).filter((i) => p.name.es.trim() || !i.path.startsWith('slug.'));
  return { product, list };
}

function priceFromOptions(p) {
  const priced = p.options.some((o) => o.values.some((v) => v.price != null));
  return priced ? fromPrice(p) : null;
}

export function LangTabs({ lang, onChange }) {
  return (
    <div role="group" aria-label="Idioma de los textos" className="flex shrink-0 rounded-lg bg-toro-gray-cold p-1">
      {[
        ['es', 'Español'],
        ['en', 'Inglés'],
      ].map(([l, label]) => (
        <button
          key={l}
          type="button"
          aria-pressed={lang === l}
          onClick={() => onChange(l)}
          className={`h-9 rounded-md px-3 text-sm font-medium transition-colors ${lang === l ? 'bg-white text-toro-black shadow-sm' : 'text-toro-gray-mid hover:text-toro-black'}`}
        >
          {label}
        </button>
      ))}
    </div>
  );
}

function Images({ images, onChange, error }) {
  const { fail } = useAdmin();
  const [uploading, setUploading] = useState(0);
  const latest = useRef(images);
  latest.current = images;

  const add = async (files) => {
    const list = [...files].slice(0, 12 - images.length);
    setUploading(list.length);
    for (const file of list) {
      try {
        const url = await uploadImage(file);
        latest.current = [...latest.current, url];
        onChange(latest.current);
      } catch (e) {
        fail(e);
      }
      setUploading((n) => n - 1);
    }
  };
  const swap = (i, j) => {
    const next = [...images];
    [next[i], next[j]] = [next[j], next[i]];
    onChange(next);
  };

  return (
    <Card title="Fotos" hint="La primera es la principal. Mejor cuadradas y con fondo claro.">
      <div
        data-error={error ? 'true' : undefined}
        className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4"
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          if (e.dataTransfer.files.length) add(e.dataTransfer.files);
        }}
      >
        {images.map((src, i) => (
          <figure key={src} className="overflow-hidden rounded-lg border border-toro-black/10">
            <div className="relative aspect-square bg-toro-gray-cold">
              <img src={src} alt={`Foto ${i + 1}`} className="h-full w-full object-contain" />
              {i === 0 && (
                <span className="absolute left-2 top-2">
                  <Pill tone="blue">Principal</Pill>
                </span>
              )}
            </div>
            <figcaption className="flex items-center justify-between">
              {i === 0 ? (
                <span className="h-10" />
              ) : (
                <span className="flex">
                  <IconButton icon={ArrowLeft} label={`Mover la foto ${i + 1} a la izquierda`} onClick={() => swap(i, i - 1)} />
                  {i > 1 && <IconButton icon={Star} label={`Hacer principal la foto ${i + 1}`} onClick={() => onChange([src, ...images.filter((x) => x !== src)])} />}
                </span>
              )}
              <span className="flex">
                {i < images.length - 1 && i === 0 && <IconButton icon={ArrowRight} label="Mover la foto 1 a la derecha" onClick={() => swap(0, 1)} />}
                <IconButton icon={Trash2} label={`Quitar la foto ${i + 1}`} onClick={() => onChange(images.filter((x) => x !== src))} />
              </span>
            </figcaption>
          </figure>
        ))}
        {images.length < 12 && (
          <label className="flex aspect-square cursor-pointer flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed border-toro-black/20 p-3 text-center text-[15px] font-medium text-toro-blue transition-colors focus-within:ring-4 focus-within:ring-toro-blue/20 hover:border-toro-blue hover:bg-toro-blue/5">
            {uploading ? <Loader2 className="h-7 w-7 animate-spin" aria-hidden /> : <ImagePlus className="h-7 w-7" aria-hidden />}
            {uploading ? 'Subiendo…' : 'Añadir fotos'}
            <input
              type="file"
              accept="image/*"
              multiple
              className="sr-only"
              disabled={uploading > 0}
              onChange={(e) => {
                add([...e.target.files]);
                e.target.value = '';
              }}
            />
          </label>
        )}
      </div>
      {error && <p className="mt-2 text-sm text-red-600">{error}</p>}
    </Card>
  );
}

function Tiers({ p, onChange, errors }) {
  const tiers = p.tiers;
  const visible = tiers.map((t, i) => ({ t, i })).filter(({ t }) => !(t.min <= 1 && t.discount === 0));
  const base = priceFromOptions(p) ?? p.price;
  const edit = (i, patch) => onChange(tiers.map((t, j) => (j === i ? { ...t, ...patch } : t)));
  const lastMin = Math.max(1, ...tiers.map((t) => t.min || 0));
  return (
    <div className="mt-6 border-t border-toro-black/10 pt-5">
      <p className="text-[15px] font-medium">Descuentos por cantidad</p>
      <p className="mb-3 text-sm text-toro-gray-mid">Se aplican solos a toda la línea cuando el cliente llega a esa cantidad.</p>
      {visible.length > 0 && (
        <ul className="mb-3 space-y-2.5">
          {visible.map(({ t, i }) => {
            const error = errors[`tiers.${i}.min`] || errors[`tiers.${i}.discount`];
            return (
              <li key={i} data-error={error ? 'true' : undefined}>
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1.5 text-[15px]">
                  <span>Desde</span>
                  <NumberInput integer value={t.min} onChange={(min) => edit(i, { min })} suffix={tr(p.unit, 'es')} aria-label="Cantidad" className="w-28" />
                  <NumberInput scale={100} value={t.discount} onChange={(discount) => edit(i, { discount })} suffix="%" aria-label="Descuento" className="w-24" />
                  {Number.isFinite(base) && Number.isFinite(t.discount) && <span className="text-sm text-toro-gray-mid tabular-nums">= {euro(base * (1 - t.discount))}</span>}
                  <IconButton icon={Trash2} label="Quitar descuento" className="ml-auto" onClick={() => onChange(tiers.filter((_, j) => j !== i))} />
                </div>
                {error && <p className="mt-1 text-sm text-red-600">{error}</p>}
              </li>
            );
          })}
        </ul>
      )}
      {errors.tiers && <p className="mb-2 text-sm text-red-600">{errors.tiers}</p>}
      {tiers.length < 8 && (
        <Button size="sm" variant="secondary" icon={Plus} onClick={() => onChange([...tiers, { min: lastMin < 10 ? 10 : lastMin * 2, discount: 0.05 }])}>
          Añadir descuento
        </Button>
      )}
    </div>
  );
}

function Options({ p, lang, setLang, onChange, errors }) {
  const edit = (i, patch) => onChange(p.options.map((o, j) => (j === i ? { ...o, ...patch } : o)));
  const editValue = (i, k, patch) => edit(i, { values: p.options[i].values.map((v, j) => (j === k ? { ...v, ...patch } : v)) });
  const other = lang === 'en' ? 'es' : null;
  return (
    <Card
      title="Opciones que elige el cliente"
      hint="Por ejemplo la longitud o el tipo de cangilón. Si el producto no tiene, déjalo vacío."
      action={p.options.length > 0 && <LangTabs lang={lang} onChange={setLang} />}
    >
      <div className="space-y-4">
        {p.options.map((o, i) => {
          const priced = o.values.some((v) => v.price != null);
          const e = errors[`options.${i}.label.${lang}`];
          return (
            <div key={o.id} className="rounded-lg border border-toro-black/10 p-4">
              <div className="flex items-end gap-2">
                <TextField className="flex-1" label="Nombre de la opción" value={o.label[lang]} error={e} maxLength={60} placeholder={other ? o.label.es : 'Ej. Longitud'} onChange={(v) => edit(i, { label: { ...o.label, [lang]: v } })} />
                <IconButton icon={Trash2} label="Quitar opción" className="mb-0.5" onClick={() => onChange(p.options.filter((_, j) => j !== i))} />
              </div>
              <div className="my-4">
                <Switch
                  label="Cada valor tiene su precio"
                  checked={priced}
                  onChange={(on) => edit(i, { values: o.values.map((v) => ({ ...v, price: on ? p.price ?? 0 : null })) })}
                />
              </div>
              <ul className="space-y-2.5">
                {o.values.map((v, k) => {
                  const ve = errors[`options.${i}.values.${k}.label.${lang}`] || errors[`options.${i}.values.${k}.price`];
                  return (
                    <li key={v.id} data-error={ve ? 'true' : undefined}>
                      <div className="flex items-center gap-2">
                        <input
                          value={v.label[lang]}
                          onChange={(ev) => editValue(i, k, { label: { ...v.label, [lang]: ev.target.value } })}
                          placeholder={other ? v.label.es : 'Ej. 2 m'}
                          aria-label={`Valor ${k + 1}`}
                          maxLength={80}
                          className="h-11 min-w-0 flex-1 rounded-lg border border-toro-black/15 px-3.5 text-base focus:border-toro-blue focus:outline-none focus:ring-4 focus:ring-toro-blue/10 sm:text-[15px]"
                        />
                        {priced && <NumberInput value={v.price} onChange={(price) => editValue(i, k, { price: price ?? NaN })} suffix="€" aria-label={`Precio de ${v.label.es || 'este valor'}`} className="w-28 shrink-0" />}
                        <IconButton icon={Trash2} label={`Quitar ${v.label.es || 'valor'}`} disabled={o.values.length === 1} onClick={() => edit(i, { values: o.values.filter((_, j) => j !== k) })} />
                      </div>
                      {ve && <p className="mt-1 text-sm text-red-600">{ve}</p>}
                    </li>
                  );
                })}
              </ul>
              <Button size="sm" variant="ghost" icon={Plus} className="-ml-2 mt-2" disabled={o.values.length >= 20} onClick={() => edit(i, { values: [...o.values, { id: `v-${rid()}`, label: bi(), price: priced ? p.price ?? 0 : null }] })}>
                Añadir valor
              </Button>
            </div>
          );
        })}
        {errors.options && <p data-error="true" className="text-sm text-red-600">{errors.options}</p>}
        {p.options.length < 3 && (
          <Button
            size="sm"
            variant="secondary"
            icon={Plus}
            onClick={() => onChange([...p.options, { id: `o-${rid()}`, label: bi(), values: [{ id: `v-${rid()}`, label: bi(), price: null }, { id: `v-${rid()}`, label: bi(), price: null }] }])}
          >
            Añadir opción
          </Button>
        )}
      </div>
    </Card>
  );
}

const AVAILABILITY = [
  { id: 'always', label: 'Siempre disponible', hint: 'No se cuentan unidades.' },
  { id: 'request', label: 'Bajo pedido', hint: 'Se puede comprar, tarda más.' },
  { id: 'track', label: 'Controlar unidades', hint: 'Cada venta las descuenta.' },
];

function StockCard({ p, set, stock, setStock, inventory }) {
  const variants = listVariants(p);
  return (
    <Card title="Stock" id="stock">
      <RadioCards name="availability" value={p.availability} onChange={(availability) => set({ availability })} options={AVAILABILITY} />
      {p.availability === 'track' && (
        <div className="mt-5 space-y-5">
          <ul className="divide-y divide-toro-black/[0.07] rounded-lg border border-toro-black/10">
            {variants.map((v) => {
              const saved = inventory[v.key] || { qty: 0, low: 5 };
              const s = stock[v.key] || {};
              const patch = (next) => {
                const merged = { ...s, ...next };
                if (merged.delta === 0) delete merged.delta;
                if (merged.low === saved.low) delete merged.low;
                const { [v.key]: _old, ...rest } = stock;
                setStock(Object.keys(merged).length ? { ...rest, [v.key]: merged } : rest);
              };
              const qty = s.delta === undefined ? saved.qty : saved.qty + s.delta;
              return (
                <li key={v.key} className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 p-4">
                  <p className="min-w-[8rem] flex-1 text-[15px] font-medium">
                    {v.label || 'Unidades disponibles'}
                    <span className="block text-sm font-normal text-toro-gray-mid">en {tr(p.unit, 'es')}</span>
                  </p>
                  <Stepper label={`Unidades ${v.label}`} value={qty} onChange={(n) => patch({ delta: n == null ? NaN : n - saved.qty })} />
                  <label className="flex items-center gap-2 text-sm text-toro-gray-mid">
                    Avisar si quedan
                    <NumberInput integer value={s.low ?? saved.low} onChange={(low) => patch({ low: low ?? NaN })} className="w-[72px] [&>input]:px-2 [&>input]:text-center" aria-label={`Avisar cuando queden (${v.label || 'unidades'})`} />
                  </label>
                </li>
              );
            })}
          </ul>
          <div>
            <p className="mb-2 text-[15px] font-medium">Cuando se agote</p>
            <RadioCards
              name="whenOut"
              className="sm:grid-cols-2"
              value={p.whenOut}
              onChange={(whenOut) => set({ whenOut })}
              options={[
                { id: 'block', label: 'No dejar comprar', hint: 'Se muestra como agotado.' },
                { id: 'request', label: 'Vender bajo pedido', hint: 'Se muestra el plazo de bajo pedido.' },
              ]}
            />
          </div>
        </div>
      )}
    </Card>
  );
}

function Specs({ p, lang, setLang, onChange, errors }) {
  const edit = (i, key, v) => onChange(p.specs.map((s, j) => (j === i ? { ...s, [key]: { ...s[key], [lang]: v } } : s)));
  const cell = 'h-11 w-full min-w-0 rounded-lg border border-toro-black/15 px-3.5 text-base focus:border-toro-blue focus:outline-none focus:ring-4 focus:ring-toro-blue/10 sm:text-[15px]';
  return (
    <Card title="Características" hint="La tabla de especificaciones de la ficha." action={<LangTabs lang={lang} onChange={setLang} />}>
      <ul className="space-y-3 sm:space-y-2">
        {p.specs.map((s, i) => {
          const e = errors[`specs.${i}.label.es`];
          return (
            <li key={i} data-error={e ? 'true' : undefined}>
              <div className="flex items-center gap-2">
                <div className="grid min-w-0 flex-1 gap-1.5 sm:grid-cols-[2fr_3fr] sm:gap-2">
                  <input className={`${cell} font-medium`} value={s.label[lang]} onChange={(ev) => edit(i, 'label', ev.target.value)} placeholder={lang === 'en' ? s.label.es : 'Ej. Material'} aria-label={`Característica ${i + 1}`} maxLength={80} />
                  <input className={cell} value={s.value[lang]} onChange={(ev) => edit(i, 'value', ev.target.value)} placeholder={lang === 'en' ? s.value.es : 'Ej. Acero inoxidable'} aria-label={`Valor de ${s.label.es || `la característica ${i + 1}`}`} maxLength={300} />
                </div>
                <IconButton icon={Trash2} label={`Quitar ${s.label.es || 'característica'}`} onClick={() => onChange(p.specs.filter((_, j) => j !== i))} />
              </div>
              {e && <p className="mt-1 text-sm text-red-600">{e}</p>}
            </li>
          );
        })}
      </ul>
      {p.specs.length < 40 && (
        <Button size="sm" variant="secondary" icon={Plus} className="mt-4" onClick={() => onChange([...p.specs, { label: bi(), value: bi() }])}>
          Añadir característica
        </Button>
      )}
    </Card>
  );
}

function Advanced({ p, set, setBi, lang, setLang, errors, products, isNew }) {
  const families = [...new Set(products.map((x) => x.family).filter(Boolean))];
  const siblings = p.family ? products.filter((x) => x.family === p.family && x.id !== p.id) : [];
  const hasError = ['slug.es', 'slug.en'].some((k) => errors[k]);
  const [open, setOpen] = useState(false);
  return (
    <details open={open || hasError} onToggle={(e) => setOpen(e.currentTarget.open)} className="group rounded-xl border border-toro-black/10 bg-white">
      <summary className="flex min-h-[60px] cursor-pointer items-center justify-between gap-4 rounded-xl px-4 font-heading text-lg font-bold focus:outline-none focus-visible:ring-4 focus-visible:ring-toro-blue/25 sm:px-6">
        Más ajustes
        <span className="font-body text-sm font-normal text-toro-gray-mid group-open:hidden">Referencia, grupo, dirección web</span>
      </summary>
      <div className="space-y-6 px-4 pb-6 sm:px-6">
        <div className="grid gap-5 sm:grid-cols-2">
          <TextField label="Referencia interna" optional hint="Sale en los pedidos." value={p.sku} onChange={(sku) => set({ sku })} maxLength={60} />
          <Select label="Ficha técnica enlazada" hint="Añade un enlace a esa página de la web." value={p.catalogProduct} onChange={(catalogProduct) => set({ catalogProduct })}>
            <option value="">Ninguna</option>
            {getAllProducts().map((c) => (
              <option key={c.id} value={c.id}>
                {tr(c.name, 'es')}
              </option>
            ))}
          </Select>
        </div>
        <div className="border-t border-toro-black/10 pt-5">
          <div className="mb-4 flex items-start justify-between gap-4">
            <div>
              <p className="text-[15px] font-medium">Grupo de productos hermanos</p>
              <p className="text-sm text-toro-gray-mid text-pretty">
                Une varias fichas para saltar de una a otra, como los cangilones de 2, 5, 7 y 10 L.
                {siblings.length > 0 && ` Ahora: ${siblings.map((s) => tr(s.variantLabel, 'es') || s.name.es).join(', ')}.`}
              </p>
            </div>
            <LangTabs lang={lang} onChange={setLang} />
          </div>
          <div className="grid gap-5 sm:grid-cols-3">
            <Field label="Nombre del grupo" hint="El mismo en todos los hermanos.">
              {(id) => (
                <>
                  <input id={id} list="familias" value={p.family} onChange={(e) => set({ family: e.target.value })} maxLength={80} className="h-11 w-full rounded-lg border border-toro-black/15 px-3.5 text-base focus:border-toro-blue focus:outline-none focus:ring-4 focus:ring-toro-blue/10 sm:text-[15px]" />
                  <datalist id="familias">
                    {families.map((f) => (
                      <option key={f} value={f} />
                    ))}
                  </datalist>
                </>
              )}
            </Field>
            <TextField label="Qué los diferencia" hint="Ej. Capacidad" value={p.familyLabel[lang]} onChange={(v) => setBi('familyLabel', v)} maxLength={60} />
            <TextField label="Este producto es" hint="Ej. 2 L" value={p.variantLabel[lang]} onChange={(v) => setBi('variantLabel', v)} maxLength={60} />
          </div>
        </div>
        <div className="grid gap-5 border-t border-toro-black/10 pt-5">
          {['es', 'en'].map((l) => (
            <TextField
              key={l}
              label={l === 'es' ? 'Dirección web' : 'Dirección web en inglés'}
              hint={l === 'en' ? undefined : isNew ? 'Vacía: se crea sola a partir del nombre.' : 'Si la cambias, los enlaces antiguos a esta ficha dejan de funcionar.'}
              prefix={`…/${l === 'es' ? 'producto' : 'product'}/`}
              value={p.slug[l]}
              error={errors[`slug.${l}`]}
              placeholder={slugify(p.name[l] || p.name.es)}
              onChange={(v) => set({ slug: { ...p.slug, [l]: v.toLowerCase().replace(/\s+/g, '-') } })}
            />
          ))}
        </div>
      </div>
    </details>
  );
}

