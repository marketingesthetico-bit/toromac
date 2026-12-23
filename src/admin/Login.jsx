import { useEffect, useState } from 'react';
import { ArrowLeft, Mail } from 'lucide-react';
import { post } from './api';
import { Button, TextField } from './ui';

export default function Login({ onLogin }) {
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [wait, setWait] = useState(0);

  useEffect(() => {
    if (wait <= 0) return undefined;
    const id = setTimeout(() => setWait(wait - 1), 1000);
    return () => clearTimeout(id);
  }, [wait]);

  const run = async (fn) => {
    setBusy(true);
    setError('');
    try {
      await fn();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  const request = () =>
    run(async () => {
      await post('login.request', { email });
      setSent(true);
      setCode('');
      setWait(45);
    });
  const verify = (value) => run(async () => onLogin((await post('login.verify', { email, code: value })).user));

  return (
    <div className="grid min-h-dvh place-items-center bg-toro-black px-4 py-10">
      <main className="w-full max-w-md">
        <p className="mb-6 text-center font-heading text-2xl font-extrabold tracking-wide text-white">TOROMAC</p>
        <form
          className="space-y-5 rounded-2xl bg-white p-6 sm:p-8"
          onSubmit={(e) => {
            e.preventDefault();
            if (busy) return;
            if (sent) verify(code);
            else request();
          }}
        >
          {!sent ? (
            <>
              <div>
                <h1 className="font-heading text-2xl font-extrabold tracking-tight">Entrar en el panel</h1>
                <p className="mt-1.5 text-[15px] text-toro-gray-mid">Te enviamos un código por email. No hace falta contraseña.</p>
              </div>
              <TextField label="Tu email" type="email" autoComplete="email" autoFocus required value={email} onChange={setEmail} error={error} />
              <Button type="submit" size="lg" busy={busy} icon={Mail} className="w-full">
                Enviarme el código
              </Button>
            </>
          ) : (
            <>
              <div>
                <h1 className="font-heading text-2xl font-extrabold tracking-tight">Escribe el código</h1>
                <p className="mt-1.5 text-[15px] text-toro-gray-mid">
                  Si <strong className="break-all text-toro-black">{email}</strong> tiene acceso, le acaba de llegar un código de 6 cifras. Mira
                  también en correo no deseado.
                </p>
              </div>
              <TextField
                label="Código"
                inputMode="numeric"
                autoComplete="one-time-code"
                autoFocus
                maxLength={7}
                value={code}
                error={error}
                style={{ height: 60, fontSize: 28, letterSpacing: '0.3em', textAlign: 'center', fontWeight: 700 }}
                onChange={(v) => {
                  const digits = v.replace(/\D/g, '').slice(0, 6);
                  setCode(digits);
                  if (digits.length === 6 && !busy) verify(digits);
                }}
              />
              <Button type="submit" size="lg" busy={busy} disabled={code.length !== 6} className="w-full">
                Entrar
              </Button>
              <div className="flex items-center justify-between">
                <Button
                  variant="ghost"
                  size="sm"
                  icon={ArrowLeft}
                  className="-ml-3"
                  onClick={() => {
                    setSent(false);
                    setError('');
                  }}
                >
                  Cambiar email
                </Button>
                <Button variant="ghost" size="sm" className="-mr-3" disabled={wait > 0 || busy} onClick={request}>
                  {wait > 0 ? `Reenviar en ${wait} s` : 'Reenviar código'}
                </Button>
              </div>
            </>
          )}
        </form>
      </main>
    </div>
  );
}
