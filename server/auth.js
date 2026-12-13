// Cuentas propias: usuario + contraseña (scrypt) y sesiones con token.
// El token se guarda en el navegador; en la base de datos solo su hash.
import { randomBytes, scrypt as _scrypt, timingSafeEqual, createHash } from 'node:crypto';
import { promisify } from 'node:util';
const scrypt = promisify(_scrypt);

export const USERNAME_RE = /^[A-Za-z0-9_]{3,16}$/;
const SESSION_DAYS = 60;

export async function hashPassword(password, salt = randomBytes(16).toString('hex')) {
  const buf = await scrypt(password, salt, 64);
  return { hash: buf.toString('hex'), salt };
}
export async function verifyPassword(password, hash, salt) {
  const buf = await scrypt(password, salt, 64);
  const ref = Buffer.from(hash, 'hex');
  return ref.length === buf.length && timingSafeEqual(ref, buf);
}
export const hashToken = t => createHash('sha256').update(String(t)).digest('hex');

export async function createSession(db, userId) {
  const token = randomBytes(32).toString('base64url');
  await db.query(
    `INSERT INTO sessions (token_hash, user_id, expires_at) VALUES ($1, $2, now() + ($3 || ' days')::interval)`,
    [hashToken(token), userId, String(SESSION_DAYS)]);
  return token;
}
export async function userFromToken(db, token) {
  if (!token || typeof token !== 'string' || token.length > 200) return null;
  return db.one(
    `SELECT u.id, u.username FROM sessions s JOIN users u ON u.id = s.user_id
      WHERE s.token_hash = $1 AND s.expires_at > now()`, [hashToken(token)]);
}
export async function destroySession(db, token) {
  await db.query('DELETE FROM sessions WHERE token_hash = $1', [hashToken(token)]);
}

// Limitador sencillo en memoria para inicios de sesión.
const attempts = new Map();
export function rateLimit(key, max = 10, windowMs = 60_000) {
  const now = Date.now();
  const rec = attempts.get(key) || { n: 0, t: now };
  if (now - rec.t > windowMs) { rec.n = 0; rec.t = now; }
  rec.n++;
  attempts.set(key, rec);
  return rec.n <= max;
}
