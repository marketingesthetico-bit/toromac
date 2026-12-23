import { createContext, useContext, useEffect, useId, useRef, useState } from 'react';
import { AlertCircle, ArrowLeft, Check, Loader2, Minus, Plus, X } from 'lucide-react';
import { Link } from 'react-router-dom';
import { ORDER_STATUS, PAYMENT_STATUS } from '../shop/model';

// Contexto del panel: datos cargados, avisos y confirmaciones (AdminApp.jsx).
export const AdminContext = createContext(null);
export const useAdmin = () => useContext(AdminContext);

export const euro = (v) => new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR' }).format(v || 0);
export const dateTime = (v) =>
  new Intl.DateTimeFormat('es-ES', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }).format(new Date(v));
export const dateLong = (v) => new Intl.DateTimeFormat('es-ES', { dateStyle: 'long', timeStyle: 'short' }).format(new Date(v));

const inputBase =
  'w-full rounded-lg border bg-white px-3.5 text-base text-toro-black placeholder:text-toro-gray-mid/60 transition-colors focus:border-toro-blue focus:outline-none focus:ring-4 focus:ring-toro-blue/10 disabled:bg-toro-gray-cold sm:text-[15px]';
export const inputClass = (error) => `${inputBase} h-11 ${error ? 'border-red-500' : 'border-toro-black/15'}`;

export function Button({ as: As = 'button', variant = 'primary', size = 'md', busy, icon: Icon, className = '', children, ...props }) {
  const styles = {
    primary: 'bg-toro-blue text-white hover:bg-toro-blue-light active:bg-toro-blue-dark',
    secondary: 'border border-toro-black/15 bg-white text-toro-black hover:border-toro-black/35',
    ghost: 'text-toro-gray-mid hover:bg-toro-black/5 hover:text-toro-black',
    danger: 'bg-red-600 text-white hover:bg-red-700',
    dangerGhost: 'text-red-600 hover:bg-red-50',
  };
  const sizes = { sm: 'h-10 px-3.5 text-sm', md: 'h-11 px-5 text-[15px]', lg: 'h-12 px-6 text-base' };
  return (
    <As
      {...(As === 'button' ? { type: 'button', disabled: busy || props.disabled } : {})}
      {...props}
      className={`inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-lg font-medium transition-colors focus:outline-none focus-visible:ring-4 focus-visible:ring-toro-blue/25 disabled:cursor-not-allowed disabled:opacity-50 ${styles[variant]} ${sizes[size]} ${className}`}
    >
      {busy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : Icon ? <Icon className="h-4 w-4" aria-hidden /> : null}
      {children}
    </As>
  );
}

export function IconButton({ label, icon: Icon, className = '', ...props }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={`grid h-10 w-10 shrink-0 place-items-center rounded-lg text-toro-gray-mid transition-colors hover:bg-toro-black/5 hover:text-toro-black focus:outline-none focus-visible:ring-4 focus-visible:ring-toro-blue/25 disabled:opacity-30 ${className}`}
      {...props}
    >
      <Icon className="h-[18px] w-[18px]" aria-hidden />
    </button>
  );
}

export function PageHeader({ title, subtitle, back, children }) {
  return (
    <header className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between print:hidden">
      <div className="min-w-0">
        {back && (
          <Link to={back.to} className="-ml-1 mb-2 inline-flex h-9 items-center gap-1.5 pr-2 text-sm font-medium text-toro-gray-mid hover:text-toro-black">
            <ArrowLeft className="h-4 w-4" aria-hidden />
            {back.label}
          </Link>
        )}
        <h1 className="font-heading text-2xl font-extrabold tracking-tight text-balance sm:text-[28px]">{title}</h1>
        {subtitle && <p className="mt-1 text-[15px] text-toro-gray-mid">{subtitle}</p>}
      </div>
      {children && <div className="flex flex-wrap gap-2 sm:shrink-0 max-sm:[&>*]:flex-1 max-sm:[&>*]:px-3">{children}</div>}
    </header>
  );
}

export function Card({ title, hint, action, className = '', children, id }) {
  return (
    <section id={id} className={`scroll-mt-24 rounded-xl border border-toro-black/10 bg-white p-4 sm:p-6 ${className}`}>
      {(title || action) && (
        <div className="mb-5">
          <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
            <h2 className="font-heading text-lg font-bold leading-snug">{title}</h2>
            {action}
          </div>
          {hint && <p className="mt-1 max-w-xl text-sm text-toro-gray-mid text-pretty">{hint}</p>}
        </div>
      )}
      {children}
    </section>
  );
}

// ── Campos ──────────────────────────────────────────────────────────────

export function Field({ label, hint, error, optional, className = '', children }) {
  const id = useId();
  return (
    <div className={className} data-error={error ? 'true' : undefined}>
      {label && (
        <label htmlFor={id} className="mb-1.5 block text-sm font-medium">
          {label}
          {optional && <span className="ml-1.5 font-normal text-toro-gray-mid">(opcional)</span>}
        </label>
      )}
      {children(id)}
      {error ? (
        <p role="alert" className="mt-1.5 flex items-center gap-1.5 text-sm text-red-600">
          <AlertCircle className="h-4 w-4 shrink-0" aria-hidden />
          {error}
        </p>
      ) : (
        hint && <p className="mt-1.5 text-sm text-toro-gray-mid text-pretty">{hint}</p>
      )}
    </div>
  );
}

export function TextField({ label, hint, error, optional, className, value, onChange, prefix, ...props }) {
  return (
    <Field {...{ label, hint, error, optional, className }}>
      {(id) =>
        prefix ? (
          <div className={`flex items-center overflow-hidden rounded-lg border bg-white focus-within:border-toro-blue focus-within:ring-4 focus-within:ring-toro-blue/10 ${error ? 'border-red-500' : 'border-toro-black/15'}`}>
            <span className="hidden shrink-0 pl-3.5 text-sm text-toro-gray-mid sm:block">{prefix}</span>
            <input id={id} value={value ?? ''} onChange={(e) => onChange(e.target.value)} className="h-11 min-w-0 flex-1 bg-transparent px-3.5 text-base outline-none sm:pl-1 sm:text-[15px]" {...props} />
          </div>
        ) : (
          <input id={id} value={value ?? ''} onChange={(e) => onChange(e.target.value)} aria-invalid={!!error || undefined} className={inputClass(error)} {...props} />
        )
      }
    </Field>
  );
}

export function TextArea({ label, hint, error, optional, className, value, onChange, rows = 4, ...props }) {
  return (
    <Field {...{ label, hint, error, optional, className }}>
      {(id) => (
        <textarea
          id={id}
          rows={rows}
          value={value ?? ''}
          onChange={(e) => onChange(e.target.value)}
          className={`${inputBase} py-2.5 leading-relaxed ${error ? 'border-red-500' : 'border-toro-black/15'}`}
          {...props}
        />
      )}
    </Field>
  );
}

const show = (v, scale, money) => {
  if (v == null || Number.isNaN(v)) return '';
  const n = Math.round(v * scale * 10000) / 10000;
  // Importes: 3,9 -> 3,90 (los redondos se quedan como 250).
  return (money && Math.round(n * 10) / 10 === n && !Number.isInteger(n) ? n.toFixed(2) : String(n)).replace('.', ',');
};

// Número con coma o punto decimal. `scale` 100 muestra 0,08 como 8 (%).
// Vacío devuelve null; un texto que no es un número, NaN (lo rechaza la validación).
export function NumberInput({ id, value, onChange, scale = 1, integer = false, suffix, error, className = '', ...props }) {
  const money = suffix === '€';
  const [text, setText] = useState(() => show(value, scale, money));
  const last = useRef(value);
  useEffect(() => {
    // Cambio desde fuera (guardar, deshacer, botones + y -).
    if (!Object.is(last.current, value)) {
      last.current = value;
      setText(show(value, scale, money));
    }
  }, [value, scale, money]);
  return (
    <div className={`relative ${className}`}>
      <input
        id={id}
        inputMode={integer ? 'numeric' : 'decimal'}
        autoComplete="off"
        value={text}
        aria-invalid={!!error || undefined}
        onFocus={(e) => e.target.select()}
        onChange={(e) => {
          const raw = e.target.value;
          setText(raw);
          const clean = raw.trim().replace(/\s|€|%/g, '');
          // 1.234,50 -> 1234.50 · 12,5 -> 12.5 · 12.5 -> 12.5 · 1.234 -> 1234 (importes y unidades)
          const thousands = (money || integer) && /^\d{1,3}(\.\d{3})+$/.test(clean);
          const n = clean === '' ? null : Number(clean.includes(',') || thousands ? clean.replace(/\./g, '').replace(',', '.') : clean);
          const out = n == null ? null : integer && !Number.isInteger(n) ? NaN : scale === 1 ? n : Math.round((n / scale) * 1e6) / 1e6;
          last.current = out;
          onChange(out);
        }}
        className={`${inputClass(error)} tabular-nums ${suffix ? 'pr-12' : ''}`}
        {...props}
      />
      {suffix && <span className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-sm text-toro-gray-mid">{suffix}</span>}
    </div>
  );
}

export function NumberField({ label, hint, error, optional, className, ...props }) {
  return (
    <Field {...{ label, hint, error, optional, className }}>{(id) => <NumberInput id={id} error={error} {...props} />}</Field>
  );
}

export function Select({ label, hint, error, optional, className, value, onChange, children }) {
  return (
    <Field {...{ label, hint, error, optional, className }}>
      {(id) => (
        <select id={id} value={value} onChange={(e) => onChange(e.target.value)} className={inputClass(error)}>
          {children}
        </select>
      )}
    </Field>
  );
}

export function Switch({ checked, onChange, label, hint, disabled, hideLabel }) {
  return (
    <label className={`flex items-center justify-between gap-4 ${disabled ? 'opacity-50' : 'cursor-pointer'}`}>
      <span className={hideLabel ? 'sr-only' : 'min-w-0'}>
        <span className="block text-[15px] font-medium">{label}</span>
        {hint && <span className="mt-0.5 block text-sm text-toro-gray-mid text-pretty">{hint}</span>}
      </span>
      <span className="relative inline-flex h-7 w-12 shrink-0">
        <input
          type="checkbox"
          role="switch"
          checked={checked}
          disabled={disabled}
          onChange={(e) => onChange(e.target.checked)}
          className="peer absolute inset-0 z-10 h-full w-full cursor-[inherit] opacity-0"
        />
        <span className="h-7 w-12 rounded-full bg-toro-black/20 transition-colors peer-checked:bg-emerald-600 peer-focus-visible:ring-4 peer-focus-visible:ring-toro-blue/25" />
        <span className="absolute left-1 top-1 h-5 w-5 rounded-full bg-white shadow transition-transform peer-checked:translate-x-5" />
      </span>
    </label>
  );
}

export function RadioCards({ value, onChange, options, name, className = 'sm:grid-cols-3' }) {
  return (
    <div className={`grid gap-2 ${className}`}>
      {options.map((o) => (
        <label
          key={o.id}
          className={`flex cursor-pointer gap-3 rounded-lg border p-3.5 transition-colors ${
            value === o.id ? 'border-toro-blue bg-toro-blue/5' : 'border-toro-black/15 hover:border-toro-black/35'
          }`}
        >
          <input type="radio" name={name} checked={value === o.id} onChange={() => onChange(o.id)} className="mt-0.5 h-[18px] w-[18px] shrink-0 accent-toro-blue" />
          <span>
            <span className="block text-[15px] font-medium leading-snug">{o.label}</span>
            {o.hint && <span className="mt-0.5 block text-sm text-toro-gray-mid">{o.hint}</span>}
          </span>
        </label>
      ))}
    </div>
  );
}

export function Stepper({ value, onChange, min = -1000000, label }) {
  const n = Number.isFinite(value) ? value : 0;
  return (
    <div className="inline-flex items-center rounded-lg border border-toro-black/15 bg-white">
      <IconButton icon={Minus} label={`Quitar una unidad: ${label}`} disabled={n <= min} onClick={() => onChange(Math.max(min, n - 1))} />
      <NumberInput integer value={value} onChange={onChange} aria-label={label} className="w-[72px] [&>input]:h-10 [&>input]:border-0 [&>input]:px-1 [&>input]:text-center [&>input]:font-semibold [&>input]:focus:ring-0" />
      <IconButton icon={Plus} label={`Añadir una unidad: ${label}`} onClick={() => onChange(n + 1)} />
    </div>
  );
}

// ── Estado ──────────────────────────────────────────────────────────────

const TONES = {
  blue: 'bg-toro-blue/10 text-toro-blue-dark',
  green: 'bg-emerald-100 text-emerald-800',
  amber: 'bg-amber-100 text-amber-900',
  red: 'bg-red-100 text-red-800',
  violet: 'bg-violet-100 text-violet-800',
  cyan: 'bg-cyan-100 text-cyan-900',
  gray: 'bg-toro-black/[0.07] text-toro-black/70',
};
export const Pill = ({ tone = 'gray', children }) => (
  <span className={`inline-flex h-6 w-fit items-center whitespace-nowrap rounded-full px-2.5 text-xs font-semibold ${TONES[tone]}`}>{children}</span>
);
export const StatusPill = ({ order }) => <Pill tone={ORDER_STATUS[order.status].tone}>{ORDER_STATUS[order.status].label}</Pill>;
export const PaymentPill = ({ order }) => <Pill tone={PAYMENT_STATUS[order.paymentStatus].tone}>{PAYMENT_STATUS[order.paymentStatus].label}</Pill>;

export function Chips({ value, onChange, options, label }) {
  return (
    <div role="group" aria-label={label} className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:px-0 [&::-webkit-scrollbar]:hidden">
      {options.map((o) => (
        <button
          key={o.id}
          type="button"
          aria-pressed={value === o.id}
          onClick={() => onChange(o.id)}
          className={`inline-flex h-10 shrink-0 items-center gap-2 rounded-full px-4 text-sm font-medium transition-colors ${
            value === o.id ? 'bg-toro-black text-white' : 'border border-toro-black/10 bg-white hover:border-toro-black/30'
          }`}
        >
          {o.label}
          {o.count != null && <span className={`tabular-nums ${value === o.id ? 'text-white/60' : 'text-toro-gray-mid'}`}>{o.count}</span>}
        </button>
      ))}
    </div>
  );
}

export function Empty({ icon: Icon, title, children }) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed border-toro-black/15 bg-white px-6 py-14 text-center">
      {Icon && <Icon className="h-9 w-9 text-toro-black/20" aria-hidden />}
      <p className="font-heading text-lg font-bold">{title}</p>
      <div className="max-w-md text-[15px] text-toro-gray-mid text-pretty">{children}</div>
    </div>
  );
}

export const Loading = () => (
  <div className="grid min-h-[40vh] place-items-center" role="status" aria-label="Cargando">
    <Loader2 className="h-7 w-7 animate-spin text-toro-blue" aria-hidden />
  </div>
);

export function ErrorBox({ error, onRetry }) {
  return (
    <Empty icon={AlertCircle} title="No se ha podido cargar">
      <p className="mb-4">{error.message}</p>
      {onRetry && <Button onClick={onRetry}>Reintentar</Button>}
    </Empty>
  );
}

export function Thumb({ src, className = 'h-14 w-14' }) {
  return (
    <span className={`block shrink-0 overflow-hidden rounded-lg bg-toro-gray-cold ${className}`}>
      {src && <img src={src} alt="" width="80" height="80" loading="lazy" className="h-full w-full object-contain" />}
    </span>
  );
}

// ── Ventanas ────────────────────────────────────────────────────────────

export function Modal({ title, onClose, children, footer }) {
  const ref = useRef(null);
  const close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    const el = ref.current;
    if (!el.open) el.showModal(); // <dialog>: foco atrapado, Escape y fondo de serie
    const cancel = (e) => {
      e.preventDefault();
      close.current();
    };
    el.addEventListener('cancel', cancel);
    document.body.style.overflow = 'hidden';
    return () => {
      el.removeEventListener('cancel', cancel);
      document.body.style.overflow = '';
      el.close();
    };
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label={title}
      onClick={(e) => e.target === ref.current && onClose()}
      className="m-0 mt-auto max-h-[92dvh] w-full max-w-none overflow-hidden rounded-t-2xl bg-white p-0 text-toro-black shadow-2xl backdrop:bg-toro-black/50 sm:m-auto sm:max-w-lg sm:rounded-2xl"
    >
      <div className="flex max-h-[92dvh] flex-col">
        <div className="flex items-center justify-between gap-4 border-b border-toro-black/10 py-3 pl-5 pr-3">
          <h2 className="font-heading text-lg font-bold">{title}</h2>
          <IconButton icon={X} label="Cerrar" onClick={onClose} />
        </div>
        <div className="overflow-y-auto p-5">{children}</div>
        {footer && (
          <div className="flex flex-col-reverse gap-2 border-t border-toro-black/10 p-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:flex-row sm:justify-end">
            {footer}
          </div>
        )}
      </div>
    </dialog>
  );
}

export function SaveBar({ dirty, busy, onSave, onDiscard, label = 'Guardar cambios', isNew }) {
  if (!dirty && !isNew) return null;
  return (
    <div className="fixed inset-x-0 bottom-0 z-40 border-t border-toro-black/10 bg-white px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] shadow-[0_-8px_24px_rgba(0,0,0,0.06)] lg:left-60">
      <div className="mx-auto flex max-w-5xl items-center justify-between gap-3">
        <p className="hidden items-center gap-2 text-sm text-toro-gray-mid sm:flex">
          <span className="h-2 w-2 rounded-full bg-amber-500" aria-hidden />
          {isNew ? 'Producto nuevo sin guardar' : 'Tienes cambios sin guardar'}
        </p>
        <div className="flex flex-1 gap-2 sm:flex-none">
          <Button variant="secondary" onClick={onDiscard} disabled={busy}>
            Descartar
          </Button>
          <Button onClick={onSave} busy={busy} icon={Check} className="flex-1 sm:flex-none">
            {label}
          </Button>
        </div>
      </div>
    </div>
  );
}

// Avisa antes de cerrar la pestaña con cambios sin guardar.
export function useUnsavedWarning(dirty) {
  useEffect(() => {
    if (!dirty) return undefined;
    const warn = (e) => e.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);
}
