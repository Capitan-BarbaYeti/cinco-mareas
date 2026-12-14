// Mensajes privados entre jugadores. Sencillo: texto, leído/no leído,
// bloquear a alguien y denunciar un mensaje.
import { HttpError } from '../errors.js';

export const MAX_LEN = 300;
const recent = new Map(); // userId -> [timestamps]  (límite de frecuencia en memoria)

function rate(userId, now = Date.now()) {
  const list = (recent.get(userId) || []).filter(t => now - t < 60_000);
  if (list.length && now - list[list.length - 1] < 800) throw new HttpError(429, 'Vas muy rápido. Espera un segundo.');
  if (list.length >= 20) throw new HttpError(429, 'Has enviado muchos mensajes seguidos. Espera un minuto.');
  list.push(now); recent.set(userId, list);
}

export function cleanBody(body) {
  const text = String(body ?? '').replace(/[\u0000-\u0008\u000B-\u001F\u007F]/g, '').replace(/\s+\n/g, '\n').trim();
  if (!text) throw new HttpError(400, 'El mensaje está vacío.');
  if (text.length > MAX_LEN) throw new HttpError(400, `Máximo ${MAX_LEN} caracteres.`);
  return text;
}

export function chatMuteMessage(u) {
  if (u?.chat_muted_until && new Date(u.chat_muted_until) > new Date())
    return `Tu chat está silenciado hasta el ${new Date(u.chat_muted_until).toLocaleString('es-ES')}.`;
  return null;
}

const pub = m => ({ id: Number(m.id), from: m.from_id, to: m.to_id, body: m.deleted ? null : m.body, deleted: m.deleted, at: m.created_at, read: !!m.read_at });

export async function conversations(db, uid) {
  const rows = await db.many(`
    WITH last AS (
      SELECT DISTINCT ON (other) other, id, body, from_id, created_at, deleted FROM (
        SELECT CASE WHEN from_id = $1 THEN to_id ELSE from_id END AS other, id, body, from_id, created_at, deleted
          FROM messages WHERE from_id = $1 OR to_id = $1) x
      ORDER BY other, id DESC)
    SELECT l.other AS user_id, u.username, CASE WHEN u.avatar = 'pirate' THEN 'pirate:' || COALESCE(u.look::text, '') ELSE u.avatar END AS avatar, l.body, l.from_id, l.created_at, l.deleted,
      (SELECT count(*)::int FROM messages m WHERE m.to_id = $1 AND m.from_id = l.other AND m.read_at IS NULL) AS unread,
      EXISTS (SELECT 1 FROM blocks b WHERE b.user_id = $1 AND b.blocked_id = l.other) AS blocked
    FROM last l JOIN users u ON u.id = l.other ORDER BY l.created_at DESC LIMIT 100`, [uid]);
  return rows.map(r => ({ userId: r.user_id, username: r.username, avatar: r.avatar, last: r.deleted ? '(mensaje borrado)' : r.body,
    mine: r.from_id === uid, at: r.created_at, unread: r.unread, blocked: r.blocked }));
}

export async function unreadCount(db, uid) {
  return (await db.one('SELECT count(*)::int AS n FROM messages WHERE to_id = $1 AND read_at IS NULL', [uid])).n;
}

export async function thread(db, uid, otherId, { before } = {}) {
  const other = await db.one(`SELECT id, username, CASE WHEN avatar = 'pirate' THEN 'pirate:' || COALESCE(look::text, '') ELSE avatar END AS avatar FROM users WHERE id = $1`, [otherId]);
  if (!other) throw new HttpError(404, 'Ese pirata no existe.');
  const rows = await db.many(`SELECT * FROM messages
    WHERE LEAST(from_id, to_id) = LEAST($1::int, $2::int) AND GREATEST(from_id, to_id) = GREATEST($1::int, $2::int)
      AND ($3::bigint IS NULL OR id < $3) ORDER BY id DESC LIMIT 60`, [uid, otherId, before || null]);
  await db.query('UPDATE messages SET read_at = now() WHERE to_id = $1 AND from_id = $2 AND read_at IS NULL', [uid, otherId]);
  const blocked = !!(await db.one('SELECT 1 FROM blocks WHERE user_id = $1 AND blocked_id = $2', [uid, otherId]));
  return { user: { id: other.id, username: other.username, avatar: other.avatar }, blocked, messages: rows.reverse().map(pub) };
}

export async function send(db, lobby, sender, target, body) {
  const text = cleanBody(body);
  const me = await db.one(`SELECT id, username, CASE WHEN avatar = 'pirate' THEN 'pirate:' || COALESCE(look::text, '') ELSE avatar END AS avatar, chat_muted_until FROM users WHERE id = $1`, [sender.id]);
  const muted = chatMuteMessage(me);
  if (muted) throw new HttpError(403, muted);
  const to = typeof target === 'number'
    ? await db.one('SELECT id, username FROM users WHERE id = $1', [target])
    : await db.one('SELECT id, username FROM users WHERE username_lc = $1', [String(target || '').trim().toLowerCase()]);
  if (!to) throw new HttpError(404, 'No hay ningún pirata con ese nombre.');
  if (to.id === me.id) throw new HttpError(400, 'No puedes escribirte a ti mismo.');
  if (await db.one('SELECT 1 FROM blocks WHERE user_id = $1 AND blocked_id = $2', [to.id, me.id])) throw new HttpError(403, `${to.username} no acepta tus mensajes.`);
  if (await db.one('SELECT 1 FROM blocks WHERE user_id = $1 AND blocked_id = $2', [me.id, to.id])) throw new HttpError(403, `Tienes bloqueado a ${to.username}. Desbloquéalo para escribirle.`);
  rate(me.id);
  const m = await db.one('INSERT INTO messages (from_id, to_id, body) VALUES ($1, $2, $3) RETURNING *', [me.id, to.id, text]);
  const out = { ...pub(m), fromName: me.username, fromAvatar: me.avatar, toName: to.username };
  lobby?.send(to.id, 'chat:message', out);
  lobby?.send(me.id, 'chat:message', out); // otras pestañas del remitente
  return out;
}

export async function setBlock(db, uid, otherId, block) {
  if (uid === otherId) throw new HttpError(400, 'No puedes bloquearte a ti mismo.');
  if (block) await db.query('INSERT INTO blocks (user_id, blocked_id) VALUES ($1, $2) ON CONFLICT DO NOTHING', [uid, otherId]);
  else await db.query('DELETE FROM blocks WHERE user_id = $1 AND blocked_id = $2', [uid, otherId]);
}

export async function report(db, uid, messageId, reason) {
  const m = await db.one('SELECT id, to_id FROM messages WHERE id = $1', [messageId]);
  if (!m || m.to_id !== uid) throw new HttpError(404, 'Solo puedes denunciar mensajes que te han enviado.');
  await db.query('INSERT INTO reports (reporter_id, message_id, reason) VALUES ($1, $2, $3) ON CONFLICT DO NOTHING', [uid, messageId, String(reason || '').slice(0, 200) || null]);
}
