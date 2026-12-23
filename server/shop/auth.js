// Acceso al panel: código de 6 cifras por email, solo para ADMIN_EMAILS.
import { createHash, randomBytes, randomInt, timingSafeEqual } from 'node:crypto';
import { allow, db, ShopError } from './db.js';
import { sendLoginCode } from './mail.js';

const COOKIE = 'tm_admin';
const DAYS = 14;
const sha = (s) => createHash('sha256').update(s).digest('hex');
const norm = (e) => String(e || '').trim().toLowerCase();

export const adminEmails = () => (process.env.ADMIN_EMAILS || '').split(',').map(norm).filter(Boolean);

export const clientIp = (req) => sha(String(req.headers['x-real-ip'] || req.headers['x-forwarded-for'] || 'local').split(',')[0]).slice(0, 24);

const tooMany = () => new ShopError('rate', 'Demasiados intentos. Espera unos minutos y vuelve a probar.', 429);

export async function requestCode(rawEmail, ip) {
  const email = norm(rawEmail);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 160) {
    throw new ShopError('email', 'Escribe un email válido.');
  }
  // Los límites se aplican igual a emails no autorizados, para no revelar cuáles lo están.
  if (!(await allow(`code-ip:${ip}`, 15, 3600)) || !(await allow(`code:${email}`, 6, 1800))) throw tooMany();
  if (!adminEmails().includes(email)) return;
  const code = String(randomInt(0, 1000000)).padStart(6, '0');
  const d = await db();
  await d.query(
    `INSERT INTO shop_login_codes (email, hash, expires_at) VALUES ($1, $2, now() + interval '10 minutes')
     ON CONFLICT (email) DO UPDATE SET hash = excluded.hash, expires_at = excluded.expires_at, attempts = 0`,
    [email, sha(`${email}:${code}`)]
  );
  await sendLoginCode(email, code);
}

export async function verifyCode(rawEmail, rawCode, ip) {
  const email = norm(rawEmail);
  const code = String(rawCode || '').replace(/\D/g, '');
  if (!(await allow(`verify:${ip}`, 30, 900))) throw tooMany();
  const d = await db();
  // El intento se cuenta antes de comparar: 5 por código, también en paralelo.
  const { rows } = await d.query(
    `UPDATE shop_login_codes SET attempts = attempts + 1
     WHERE email = $1 AND expires_at > now() AND attempts < 5 RETURNING hash`,
    [email]
  );
  const ok =
    rows[0] &&
    adminEmails().includes(email) &&
    timingSafeEqual(Buffer.from(rows[0].hash), Buffer.from(sha(`${email}:${code}`)));
  if (!ok) throw new ShopError('code', 'El código no es correcto o ha caducado. Pide uno nuevo si hace falta.', 401);
  // Un solo uso, aunque lleguen dos peticiones a la vez.
  const used = await d.query('DELETE FROM shop_login_codes WHERE email = $1 AND hash = $2 RETURNING email', [email, rows[0].hash]);
  if (!used.rows.length) throw new ShopError('code', 'Ese código ya se ha usado. Pide uno nuevo.', 401);
  const token = randomBytes(32).toString('base64url');
  await d.query(`INSERT INTO shop_sessions (hash, email, expires_at) VALUES ($1, $2, now() + make_interval(days => $3::int))`, [
    sha(token),
    email,
    DAYS,
  ]);
  await d.query('DELETE FROM shop_sessions WHERE expires_at < now()');
  await d.query(`DELETE FROM shop_rate WHERE reset_at < now() - interval '1 day'`);
  return { email, token };
}

const readToken = (req) =>
  String(req.headers.cookie || '')
    .split(';')
    .map((c) => c.trim())
    .find((c) => c.startsWith(`${COOKIE}=`))
    ?.slice(COOKIE.length + 1);

export async function currentUser(req) {
  const token = readToken(req);
  if (!token) return null;
  const d = await db();
  const { rows } = await d.query('SELECT email FROM shop_sessions WHERE hash = $1 AND expires_at > now()', [sha(token)]);
  // Si se quita un email de ADMIN_EMAILS, sus sesiones dejan de valer al momento.
  return rows[0] && adminEmails().includes(rows[0].email) ? rows[0].email : null;
}

export async function logout(req) {
  const token = readToken(req);
  if (token) await (await db()).query('DELETE FROM shop_sessions WHERE hash = $1', [sha(token)]);
}

export function sessionCookie(token) {
  const secure = process.env.SHOP_DEV ? '' : ' Secure;';
  return `${COOKIE}=${token || ''}; Path=/; HttpOnly;${secure} SameSite=Strict; Max-Age=${token ? DAYS * 86400 : 0}`;
}
