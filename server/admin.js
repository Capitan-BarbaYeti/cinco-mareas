// API del panel de administración. Solo llega aquí quien está en ADMIN_USERNAMES
// (o, cuando se active, el correo de administrador verificado por Google).
import express from 'express';
import { HttpError } from './errors.js';
import { CARD_BY_ID, HERO_BY_ID, COSMETIC_BY_ID } from '../shared/cards.js';
import { currentSeason } from './services/seasons.js';

export function createAdminApi(db, lobby, wrap) {
  const r = express.Router();
  const userId = req => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) throw new HttpError(400, 'Jugador no válido.');
    return id;
  };
  const log = (t, uid, amount, detail) => t.query(`INSERT INTO ledger (user_id, amount, reason, detail) VALUES ($1, $2, 'admin', $3)`,
    [uid, amount, JSON.stringify(detail)]);

  r.get('/overview', wrap(async () => {
    const season = await currentSeason(db);
    const c = await db.one(`SELECT
      (SELECT count(*)::int FROM users) AS users,
      (SELECT count(*)::int FROM users WHERE created_at > now() - interval '1 day') AS users_today,
      (SELECT count(*)::int FROM matches WHERE ended_at IS NOT NULL) AS matches,
      (SELECT count(*)::int FROM matches WHERE ended_at > now() - interval '1 day') AS matches_today,
      (SELECT coalesce(sum(coins), 0)::int FROM users) AS coins_total,
      (SELECT count(*)::int FROM users WHERE suspended_until > now()) AS suspended`);
    const events = await db.many(`SELECT id, name, description, multiplier::float AS multiplier, starts_at, ends_at,
      (starts_at <= now() AND ends_at > now()) AS active FROM game_events ORDER BY ends_at DESC LIMIT 20`);
    return { ok: true, counts: { ...c, online: lobby.onlineCount(), liveMatches: lobby.matches.size, queue: lobby.queue.length },
      season: { id: season.id, name: season.name, startsAt: season.starts_at, endsAt: season.ends_at }, events };
  }));

  r.get('/users', wrap(async req => {
    const q = String(req.query.q || '').trim().toLowerCase().slice(0, 30);
    const rows = await db.many(
      `SELECT id, username, coins, created_at, last_seen_at, suspended_until, suspend_reason
         FROM users WHERE ($1 = '' OR username_lc LIKE '%' || $1 || '%')
        ORDER BY last_seen_at DESC LIMIT 50`, [q]);
    return { ok: true, users: rows.map(u => ({ ...u, online: lobby.isOnline(u.id) })) };
  }));

  r.get('/users/:id', wrap(async req => {
    const id = userId(req);
    const u = await db.one(`SELECT id, username, coins, created_at, last_seen_at, suspended_until, suspend_reason, hero_id FROM users WHERE id = $1`, [id]);
    if (!u) throw new HttpError(404, 'Jugador no encontrado.');
    const collection = Object.fromEntries((await db.many('SELECT card_id, qty FROM collection WHERE user_id = $1 AND qty > 0', [id])).map(x => [x.card_id, x.qty]));
    const owned = (await db.many('SELECT item_id FROM owned_items WHERE user_id = $1', [id])).map(x => x.item_id);
    const stats = await db.one(`SELECT coalesce(sum(wins),0)::int AS wins, coalesce(sum(losses),0)::int AS losses, coalesce(sum(draws),0)::int AS draws
      FROM season_stats WHERE user_id = $1`, [id]);
    const ledger = await db.many('SELECT amount, reason, detail, created_at FROM ledger WHERE user_id = $1 ORDER BY id DESC LIMIT 15', [id]);
    return { ok: true, user: { ...u, online: lobby.isOnline(id) }, collection, owned, stats, ledger };
  }));

  r.post('/users/:id/coins', wrap(async req => {
    const id = userId(req);
    const amount = Math.trunc(Number(req.body?.amount));
    if (!amount || Math.abs(amount) > 1_000_000) throw new HttpError(400, 'Cantidad no válida.');
    return db.tx(async t => {
      const u = await t.one('SELECT coins FROM users WHERE id = $1 FOR UPDATE', [id]);
      if (!u) throw new HttpError(404, 'Jugador no encontrado.');
      const coins = Math.max(0, u.coins + amount);
      await t.query('UPDATE users SET coins = $1 WHERE id = $2', [coins, id]);
      await log(t, id, coins - u.coins, { by: req.user.username, action: 'doblones' });
      return { ok: true, coins };
    });
  }));

  r.post('/users/:id/cards', wrap(async req => {
    const id = userId(req);
    const cardId = req.body?.cardId, amount = Math.trunc(Number(req.body?.amount));
    if (!CARD_BY_ID[cardId]) throw new HttpError(400, 'Carta inexistente.');
    if (!amount || Math.abs(amount) > 99) throw new HttpError(400, 'Cantidad no válida.');
    return db.tx(async t => {
      const cur = await t.one('SELECT qty FROM collection WHERE user_id = $1 AND card_id = $2 FOR UPDATE', [id, cardId]);
      const qty = Math.max(0, (cur?.qty || 0) + amount);
      await t.query(`INSERT INTO collection (user_id, card_id, qty) VALUES ($1, $2, $3)
        ON CONFLICT (user_id, card_id) DO UPDATE SET qty = EXCLUDED.qty`, [id, cardId, qty]);
      await log(t, id, 0, { by: req.user.username, action: 'cartas', cardId, change: amount });
      return { ok: true, qty };
    });
  }));

  r.post('/users/:id/items', wrap(async req => {
    const id = userId(req);
    const itemId = req.body?.itemId;
    if (!HERO_BY_ID[itemId] && !COSMETIC_BY_ID[itemId]) throw new HttpError(400, 'Objeto inexistente.');
    if (req.body?.give) {
      await db.query('INSERT INTO owned_items (user_id, item_id) VALUES ($1, $2) ON CONFLICT DO NOTHING', [id, itemId]);
    } else {
      const free = HERO_BY_ID[itemId]?.free || COSMETIC_BY_ID[itemId]?.free;
      if (free) throw new HttpError(400, 'Los objetos gratuitos no se pueden quitar.');
      await db.query('DELETE FROM owned_items WHERE user_id = $1 AND item_id = $2', [id, itemId]);
      await db.query(`UPDATE users SET hero_id = CASE WHEN hero_id = $2 THEN 'h_barbaferro' ELSE hero_id END,
        card_back = CASE WHEN card_back = $2 THEN 'back_classic' ELSE card_back END WHERE id = $1`, [id, itemId]);
    }
    await db.query(`INSERT INTO ledger (user_id, amount, reason, detail) VALUES ($1, 0, 'admin', $2)`,
      [id, JSON.stringify({ by: req.user.username, action: req.body?.give ? 'dar_objeto' : 'quitar_objeto', itemId })]);
    return { ok: true };
  }));

  r.post('/users/:id/suspend', wrap(async req => {
    const id = userId(req);
    if (id === req.user.id) throw new HttpError(400, 'No puedes suspender tu propia cuenta.');
    const days = Number(req.body?.days);
    const reason = String(req.body?.reason || '').slice(0, 200);
    if (!(days >= 0) || days > 3650) throw new HttpError(400, 'Duración no válida.');
    if (days === 0) {
      await db.query('UPDATE users SET suspended_until = NULL, suspend_reason = NULL WHERE id = $1', [id]);
      return { ok: true, suspendedUntil: null };
    }
    const u = await db.one(`UPDATE users SET suspended_until = now() + ($2 || ' hours')::interval, suspend_reason = $3
      WHERE id = $1 RETURNING suspended_until`, [id, String(Math.round(days * 24)), reason || null]);
    if (!u) throw new HttpError(404, 'Jugador no encontrado.');
    lobby.kick(id);
    return { ok: true, suspendedUntil: u.suspended_until };
  }));

  r.post('/events', wrap(async req => {
    const { name, description = '', multiplier, days } = req.body || {};
    if (typeof name !== 'string' || !name.trim() || name.length > 60) throw new HttpError(400, 'Pon un nombre (máximo 60 letras).');
    const m = Number(multiplier), d = Number(days);
    if (!(m > 0 && m <= 10)) throw new HttpError(400, 'El multiplicador debe estar entre 0.1 y 10.');
    if (!(d > 0 && d <= 365)) throw new HttpError(400, 'La duración debe estar entre 1 y 365 días.');
    const e = await db.one(`INSERT INTO game_events (name, description, multiplier, starts_at, ends_at)
      VALUES ($1, $2, $3, now(), now() + ($4 || ' hours')::interval) RETURNING id`,
      [name.trim(), String(description).slice(0, 200), m, String(Math.round(d * 24))]);
    return { ok: true, id: e.id };
  }));
  r.delete('/events/:id', wrap(async req => {
    await db.query('UPDATE game_events SET ends_at = now() WHERE id = $1 AND ends_at > now()', [Number(req.params.id)]);
    return { ok: true };
  }));

  r.post('/season/close', wrap(async () => {
    const s = await currentSeason(db);
    await db.query('UPDATE seasons SET ends_at = now() WHERE id = $1', [s.id]);
    const n = await currentSeason(db);
    return { ok: true, closed: s.name, next: n.name };
  }));

  return r;
}
