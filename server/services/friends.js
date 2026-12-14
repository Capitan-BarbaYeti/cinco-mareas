import { HttpError } from '../errors.js';

// Solo se expone el nombre de pirata, el avatar y el estado de conexión.
export async function listFriends(db, userId, isOnline, isPlaying = () => false) {
  const rows = await db.many(
    `SELECT f.requester, f.addressee, f.status, u.id, u.username, CASE WHEN u.avatar = 'pirate' THEN 'pirate:' || COALESCE(u.look::text, '') ELSE u.avatar END AS avatar
       FROM friendships f
       JOIN users u ON u.id = CASE WHEN f.requester = $1 THEN f.addressee ELSE f.requester END
      WHERE f.requester = $1 OR f.addressee = $1
      ORDER BY u.username_lc`, [userId]);
  const friends = [], incoming = [], outgoing = [];
  for (const r of rows) {
    const p = { id: r.id, username: r.username, avatar: r.avatar };
    if (r.status === 'accepted') friends.push({ ...p, online: isOnline(r.id), playing: isOnline(r.id) && isPlaying(r.id) });
    else if (r.addressee === userId) incoming.push(p);
    else outgoing.push(p);
  }
  friends.sort((a, b) => Number(b.online) - Number(a.online));
  return { friends, incoming, outgoing };
}

export async function friendIds(db, userId) {
  const rows = await db.many(
    `SELECT CASE WHEN requester = $1 THEN addressee ELSE requester END AS id
       FROM friendships WHERE status = 'accepted' AND (requester = $1 OR addressee = $1)`, [userId]);
  return rows.map(r => r.id);
}

export async function areFriends(db, a, b) {
  return !!(await db.one(
    `SELECT 1 FROM friendships WHERE status = 'accepted' AND
       ((requester = $1 AND addressee = $2) OR (requester = $2 AND addressee = $1))`, [a, b]));
}

export async function sendRequest(db, userId, username) {
  if (typeof username !== 'string' || !username.trim()) throw new HttpError(400, 'Escribe un nombre de pirata.');
  const target = await db.one('SELECT id, username FROM users WHERE username_lc = $1', [username.trim().toLowerCase()]);
  if (!target) throw new HttpError(404, 'No existe ningún pirata con ese nombre.');
  if (target.id === userId) throw new HttpError(400, 'No puedes añadirte a ti mismo.');
  const existing = await db.one(
    `SELECT requester, status FROM friendships WHERE (requester = $1 AND addressee = $2) OR (requester = $2 AND addressee = $1)`,
    [userId, target.id]);
  if (existing?.status === 'accepted') throw new HttpError(400, 'Ya sois amigos.');
  if (existing && existing.requester === userId) throw new HttpError(400, 'Ya le enviaste una solicitud.');
  if (existing) { // él ya me la había enviado: se acepta directamente
    await db.query(`UPDATE friendships SET status = 'accepted' WHERE requester = $1 AND addressee = $2`, [target.id, userId]);
    return { targetId: target.id, accepted: true };
  }
  await db.query(`INSERT INTO friendships (requester, addressee, status) VALUES ($1, $2, 'pending')`, [userId, target.id]);
  return { targetId: target.id, accepted: false };
}

export async function respond(db, userId, fromId, accept) {
  const r = accept
    ? await db.query(`UPDATE friendships SET status = 'accepted' WHERE requester = $1 AND addressee = $2 AND status = 'pending'`, [fromId, userId])
    : await db.query(`DELETE FROM friendships WHERE requester = $1 AND addressee = $2 AND status = 'pending'`, [fromId, userId]);
  if (!r.rowCount) throw new HttpError(404, 'Solicitud no encontrada.');
}

export async function removeFriend(db, userId, otherId) {
  await db.query(`DELETE FROM friendships WHERE (requester = $1 AND addressee = $2) OR (requester = $2 AND addressee = $1)`, [userId, otherId]);
}
