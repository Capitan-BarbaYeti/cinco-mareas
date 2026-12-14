// API del panel de administración. Solo llega aquí quien está en ADMIN_USERNAMES
// (o, cuando se active, el correo de administrador verificado por Google).
import express from 'express';
import { HttpError } from './errors.js';
import { CARD_BY_ID, HERO_BY_ID, COSMETIC_BY_ID } from '../shared/cards.js';
import { PIRATE_CATS, pirateItem, pirateItemKey, normalizeLook, DEFAULT_LOOK } from '../shared/pirate.js';
const isPx = k => typeof k === 'string' && k.startsWith('px:') && !!pirateItem(...k.slice(3).split(':'));
const ALL_PX = PIRATE_CATS.flatMap(c => c.items.filter(i => i.price > 0 || i.unlockRank != null || i.pass).map(i => pirateItemKey(c.id, i.id)));
import { currentSeason } from './services/seasons.js';
import * as shop from './services/shop.js';
import * as arenas from './services/arenas.js';
import { CARDS } from '../shared/cards.js';
import { unlockPortraits, portraitText } from './services/trade.js';
import { hashPassword, USERNAME_RE } from './auth.js';
import { randomBytes } from 'node:crypto';
import { setSetting, announcement, maintenance, currentTide, getSetting } from './settings.js';
import { TIDES } from '../shared/tides.js';
import { devLogEntries, clearDevLog, startedAt } from './devlog.js';
import { GAME_CONFIG } from '../shared/config.js';
import { rankDelta } from '../shared/ranks.js';

export function createAdminApi(db, lobby, wrap) {
  const r = express.Router();
  const userId = req => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) throw new HttpError(400, 'Jugador no válido.');
    return id;
  };
  // Registro de auditoría: cada cambio que hace el administrador queda apuntado.
  r.use((req, res, next) => {
    if (req.method !== 'GET') {
      res.on('finish', () => {
        if (res.statusCode >= 400) return;
        const detail = { path: req.path, body: req.body && Object.keys(req.body).length ? req.body : undefined };
        db.query('INSERT INTO admin_log (admin_id, admin_name, action, detail) VALUES ($1, $2, $3, $4)',
          [req.user.id, req.user.username, `${req.method} ${req.path}`, JSON.stringify(detail)]).catch(() => {});
      });
    }
    next();
  });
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
    const t0 = performance.now(); await db.query('SELECT 1'); const dbMs = Math.round((performance.now() - t0) * 10) / 10;
    const extra = await db.one(`SELECT pg_database_size(current_database())::bigint AS bytes,
      (SELECT count(*)::int FROM messages) AS messages, (SELECT count(*)::int FROM messages WHERE created_at > now() - interval '1 day') AS messages_today,
      (SELECT count(*)::int FROM reports WHERE resolved_at IS NULL) AS reports_open,
      (SELECT count(*)::int FROM users WHERE last_seen_at > now() - interval '1 day') AS active_today,
      (SELECT count(*)::int FROM users WHERE last_seen_at > now() - interval '7 days') AS active_week`);
    const mem = process.memoryUsage();
    const system = { uptimeS: Math.round((Date.now() - startedAt) / 1000), memMB: Math.round(mem.rss / 1048576), heapMB: Math.round(mem.heapUsed / 1048576),
      node: process.version, commit: (process.env.RENDER_GIT_COMMIT || '').slice(0, 7) || 'local', dbMs, dbMB: Math.round(Number(extra.bytes) / 1048576 * 10) / 10,
      rooms: lobby.rooms.size, errors: devLogEntries().filter(e => e.level === 'error').length };
    return { ok: true, counts: { ...c, ...extra, bytes: undefined, online: lobby.onlineCount(), liveMatches: lobby.matches.size, queue: lobby.queue.length },
      system, announcement: announcement(), maintenance: maintenance(), tide: currentTide(), tideMode: getSetting('tide_mode', 'random'), tides: TIDES.map(t => ({ id: t.id, name: t.name, icon: t.icon })),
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
    const u = await db.one(`SELECT id, username, coins, created_at, last_seen_at, suspended_until, suspend_reason, hero_id, chat_muted_until,
      (google_sub IS NOT NULL) AS google, avatar, trophies, arena FROM users WHERE id = $1`, [id]);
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
    const res = await db.tx(async t => {
      const cur = await t.one('SELECT qty FROM collection WHERE user_id = $1 AND card_id = $2 FOR UPDATE', [id, cardId]);
      const qty = Math.max(0, (cur?.qty || 0) + amount);
      await t.query(`INSERT INTO collection (user_id, card_id, qty) VALUES ($1, $2, $3)
        ON CONFLICT (user_id, card_id) DO UPDATE SET qty = EXCLUDED.qty`, [id, cardId, qty]);
      await log(t, id, 0, { by: req.user.username, action: 'cartas', cardId, change: amount });
      return { ok: true, qty };
    });
    for (const text of portraitText(await unlockPortraits(db, id))) lobby.send(id, 'notice', { text });
    return res;
  }));

  r.post('/users/:id/items', wrap(async req => {
    const id = userId(req);
    const itemId = req.body?.itemId;
    if (!HERO_BY_ID[itemId] && !COSMETIC_BY_ID[itemId] && !isPx(itemId)) throw new HttpError(400, 'Objeto inexistente.');
    if (req.body?.give) {
      await db.query('INSERT INTO owned_items (user_id, item_id) VALUES ($1, $2) ON CONFLICT DO NOTHING', [id, itemId]);
    } else {
      const free = HERO_BY_ID[itemId]?.free || COSMETIC_BY_ID[itemId]?.free;
      if (free) throw new HttpError(400, 'Los objetos gratuitos no se pueden quitar.');
      await db.query('DELETE FROM owned_items WHERE user_id = $1 AND item_id = $2', [id, itemId]);
      if (isPx(itemId)) { // si lo llevaba puesto, vuelve a la pieza gratis
        const [, cat, piece] = itemId.split(':');
        const u = await db.one('SELECT look FROM users WHERE id = $1', [id]);
        const L = normalizeLook(u?.look);
        if (Array.isArray(L[cat])) L[cat] = L[cat].filter(x => x !== piece); else if (L[cat] === piece) L[cat] = DEFAULT_LOOK[cat];
        await db.query('UPDATE users SET look = $2 WHERE id = $1', [id, JSON.stringify(L)]);
      }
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

  // ---------- Partidas en directo ----------
  r.get('/live', wrap(async () => {
    const matches = [...lobby.matches.values()].map(m => ({
      id: m.id, mode: m.mode, round: m.round, phase: m.phase,
      players: m.players.map(p => ({ id: p.userId, username: p.username, hp: p.hp, connected: p.connected !== false, confirmed: !!p.confirmed,
        board: (p.board || []).map(l => l.map(u => ({ cardId: u.cardId, atk: u.atk, hp: u.hp }))), hand: (p.hand || []).length })),
    }));
    const queue = lobby.queue.map(q => ({ userId: q.userId, username: lobby.names.get(q.userId), since: q.since }));
    const rooms = [...lobby.rooms.entries()].map(([code, room]) => ({ code, members: (room.members || []).map(m => lobby.names.get(m.userId ?? m) || String(m.userId ?? m)) }));
    return { ok: true, matches, queue, rooms };
  }));
  r.post('/live/:id/end', wrap(async req => {
    const m = lobby.matches.get(req.params.id);
    if (!m) throw new HttpError(404, 'Esa partida ya no está en curso.');
    await m.finish(null, 'admin');
    return { ok: true };
  }));

  // ---------- Anuncio y mantenimiento ----------
  r.post('/announce', wrap(async req => {
    const text = String(req.body?.text || '').trim().slice(0, 300);
    const hours = Number(req.body?.hours) || 24;
    if (!text) throw new HttpError(400, 'Escribe el anuncio.');
    const value = { text, until: new Date(Date.now() + Math.min(hours, 24 * 60) * 3600_000).toISOString(), by: req.user.username };
    await setSetting(db, 'announcement', value);
    lobby.io.emit('announce', value);
    return { ok: true };
  }));
  r.delete('/announce', wrap(async () => { await setSetting(db, 'announcement', null); lobby.io.emit('announce', null); return { ok: true }; }));
  r.post('/maintenance', wrap(async req => {
    const on = !!req.body?.on;
    const message = String(req.body?.message || '').trim().slice(0, 200) || 'El juego está en mantenimiento. Vuelve en un rato.';
    await setSetting(db, 'maintenance', on ? { on: true, message } : null);
    lobby.io.emit('maintenance', on ? { on: true, message } : null);
    return { ok: true };
  }));

  // ---------- Herramientas sobre un jugador ----------
  r.post('/users/:id/all-cards', wrap(async req => {
    const id = userId(req);
    const qty = Math.max(1, Math.min(10, Math.trunc(Number(req.body?.qty) || 2)));
    if (!(await db.one('SELECT 1 FROM users WHERE id = $1', [id]))) throw new HttpError(404, 'Jugador no encontrado.');
    await db.tx(async t => {
      for (const c of CARDS) {
        await t.query(`INSERT INTO collection (user_id, card_id, qty) VALUES ($1, $2, $3)
          ON CONFLICT (user_id, card_id) DO UPDATE SET qty = GREATEST(collection.qty, EXCLUDED.qty)`, [id, c.id, qty]);
      }
      await log(t, id, 0, { by: req.user.username, action: 'todas_las_cartas', qty });
    });
    for (const text of portraitText(await unlockPortraits(db, id))) lobby.send(id, 'notice', { text });
    return { ok: true, cards: CARDS.length };
  }));
  // Reparar puntos de rango de la temporada actual: recalcula todas las partidas
  // públicas en orden. GET = vista previa (no cambia nada). POST = aplicar.
  const rankReplay = async () => {
    const season = await currentSeason(db);
    const ms = await db.many(`SELECT id, p0, p1, winner FROM matches WHERE season_id = $1 AND mode = 'public' AND ended_at IS NOT NULL ORDER BY ended_at, started_at`, [season.id]);
    const st = new Map(), deltas = [];
    const get = u => { if (!st.has(u)) st.set(u, { points: 0, wins: 0, losses: 0, draws: 0 }); return st.get(u); };
    for (const m of ms) {
      [m.p0, m.p1].forEach((u, i) => {
        const r = m.winner == null ? 'draw' : m.winner === i ? 'win' : 'loss';
        const x = get(u), d = rankDelta(r, x.points);
        x.points = Math.max(0, x.points + d); x[r === 'win' ? 'wins' : r === 'loss' ? 'losses' : 'draws']++;
        deltas.push({ match: m.id, user: u, d });
      });
    }
    const cur = await db.many(`SELECT s.user_id, u.username, s.points, s.wins, s.losses, s.draws FROM season_stats s JOIN users u ON u.id = s.user_id WHERE s.season_id = $1`, [season.id]);
    const curBy = new Map(cur.map(c => [c.user_id, c]));
    const names = new Map((await db.many('SELECT id, username FROM users WHERE id = ANY($1)', [[...st.keys()]])).map(u => [u.id, u.username]));
    const changes = [...st.entries()].map(([u, f]) => ({ userId: u, username: names.get(u), now: curBy.get(u) ? { points: curBy.get(u).points, wins: curBy.get(u).wins, losses: curBy.get(u).losses, draws: curBy.get(u).draws } : { points: 0, wins: 0, losses: 0, draws: 0 }, fixed: f }))
      .filter(c => c.now.points !== c.fixed.points || c.now.wins !== c.fixed.wins || c.now.losses !== c.fixed.losses || c.now.draws !== c.fixed.draws)
      .sort((a, b) => b.fixed.points - a.fixed.points);
    return { season, matches: ms.length, changes, deltas };
  };
  r.get('/rank-repair', wrap(async () => { const x = await rankReplay(); return { ok: true, season: x.season.name, matches: x.matches, changes: x.changes }; }));
  r.post('/rank-repair', wrap(async req => {
    const x = await rankReplay();
    await db.tx(async t => {
      for (const c of x.changes) await t.query(`INSERT INTO season_stats (season_id, user_id, points, wins, losses, draws) VALUES ($1, $2, $3, $4, $5, $6)
        ON CONFLICT (season_id, user_id) DO UPDATE SET points = EXCLUDED.points, wins = EXCLUDED.wins, losses = EXCLUDED.losses, draws = EXCLUDED.draws, updated_at = now()`,
        [x.season.id, c.userId, c.fixed.points, c.fixed.wins, c.fixed.losses, c.fixed.draws]);
      for (const d of x.deltas) await t.query('UPDATE match_rewards SET rank_points = $3 WHERE match_id = $1 AND user_id = $2', [d.match, d.user, d.d]);
    });
    return { ok: true, changed: x.changes.length };
  }));

  r.post('/users/:id/all-items', wrap(async req => {
    const id = userId(req);
    for (const it of [...Object.keys(COSMETIC_BY_ID), ...ALL_PX])
      await db.query('INSERT INTO owned_items (user_id, item_id) VALUES ($1, $2) ON CONFLICT DO NOTHING', [id, it]);
    return { ok: true };
  }));
  r.post('/users/:id/password', wrap(async req => {
    const id = userId(req);
    const temp = randomBytes(6).toString('base64url').replace(/[-_]/g, 'x').slice(0, 10);
    const { hash, salt } = await hashPassword(temp);
    const u = await db.one('UPDATE users SET pass_hash = $1, pass_salt = $2 WHERE id = $3 RETURNING username', [hash, salt, id]);
    if (!u) throw new HttpError(404, 'Jugador no encontrado.');
    if (id !== req.user.id) { await db.query('DELETE FROM sessions WHERE user_id = $1', [id]); lobby.kick(id); }
    return { ok: true, username: u.username, password: temp };
  }));
  r.post('/users/:id/rename', wrap(async req => {
    const id = userId(req);
    const name = String(req.body?.username || '').trim();
    if (!USERNAME_RE.test(name)) throw new HttpError(400, 'El nombre debe tener entre 3 y 16 caracteres: letras, números o _.');
    const taken = await db.one('SELECT id FROM users WHERE username_lc = $1 AND id <> $2', [name.toLowerCase(), id]);
    if (taken) throw new HttpError(409, 'Ese nombre ya lo tiene otro jugador.');
    await db.query('UPDATE users SET username = $1, username_lc = $2 WHERE id = $3', [name, name.toLowerCase(), id]);
    lobby.names.set(id, name);
    return { ok: true };
  }));
  r.post('/users/:id/mute', wrap(async req => {
    const id = userId(req);
    const hours = Number(req.body?.hours);
    if (!(hours >= 0) || hours > 24 * 3650) throw new HttpError(400, 'Duración no válida.');
    await db.query(`UPDATE users SET chat_muted_until = CASE WHEN $2::float = 0 THEN NULL ELSE now() + ($2::float * interval '1 hour') END WHERE id = $1`, [id, hours]);
    return { ok: true };
  }));
  r.post('/users/:id/kick', wrap(async req => {
    const id = userId(req);
    if (id === req.user.id) throw new HttpError(400, 'No te puedes echar a ti mismo.');
    lobby.kick(id);
    return { ok: true };
  }));
  r.post('/users/:id/notify', wrap(async req => {
    const id = userId(req);
    const text = String(req.body?.text || '').trim().slice(0, 200);
    if (!text) throw new HttpError(400, 'Escribe el aviso.');
    lobby.send(id, 'notice', { text: `📢 ${text}` });
    return { ok: true, online: lobby.isOnline(id) };
  }));
  r.get('/users/:id/matches', wrap(async req => {
    const id = userId(req);
    const rows = await db.many(`SELECT m.id, m.mode, m.winner, m.reason, m.rounds, m.final_hp, m.started_at, m.ended_at,
        CASE WHEN m.p0 = $1 THEN 0 ELSE 1 END AS side, u.username AS opponent
      FROM matches m JOIN users u ON u.id = CASE WHEN m.p0 = $1 THEN m.p1 ELSE m.p0 END
      WHERE m.p0 = $1 OR m.p1 = $1 ORDER BY m.started_at DESC LIMIT 30`, [id]);
    return { ok: true, matches: rows };
  }));
  r.get('/users/:id/decks', wrap(async req => {
    const id = userId(req);
    return { ok: true, decks: await db.many('SELECT id, name, cards, (id = (SELECT active_deck_id FROM users WHERE id = $1)) AS active FROM decks WHERE user_id = $1 ORDER BY id', [id]) };
  }));

  // ---------- Economía ----------
  r.post('/bulk/coins', wrap(async req => {
    const amount = Math.trunc(Number(req.body?.amount));
    const note = String(req.body?.note || '').slice(0, 100);
    if (!(amount > 0 && amount <= 10000)) throw new HttpError(400, 'Entre 1 y 10.000 doblones.');
    const n = await db.tx(async t => {
      const ids = (await t.many('UPDATE users SET coins = coins + $1 WHERE suspended_until IS NULL OR suspended_until < now() RETURNING id', [amount])).map(x => x.id);
      for (const uid of ids) await log(t, uid, amount, { by: req.user.username, action: 'regalo_a_todos', note });
      return ids.length;
    });
    lobby.io.emit('notice', { text: `🎁 ¡Regalo para toda la tripulación: +${amount} doblones!${note ? ' ' + note : ''}` });
    return { ok: true, players: n };
  }));
  // Regalar cofres: a un jugador o a toda la tripulación. Se abren cuando quieran.
  r.post('/users/:id/chests', wrap(async req => {
    const id = userId(req);
    const { chest, n } = await shop.giftChests(db, [id], String(req.body?.chestId || ''), req.body?.count, String(req.body?.note || '').slice(0, 100), req.user.username);
    lobby.send(id, 'notice', { text: `🎁 ¡Te han regalado ${n > 1 ? n + ' × ' : 'un '}${chest.name}!${req.body?.note ? ' «' + String(req.body.note).slice(0, 100) + '»' : ''} Ábrelo en Inicio cuando quieras.` });
    lobby.send(id, 'gift:update', {});
    return { ok: true, n };
  }));
  r.post('/users/:id/trophies', wrap(async req => {
    const id = userId(req), v = Math.trunc(Number(req.body?.value));
    if (!Number.isFinite(v) || v < 0 || v > 100000) throw new HttpError(400, 'Valor no válido.');
    const u = await db.one('SELECT trophies FROM users WHERE id = $1', [id]);
    if (req.body?.resetArena) await db.query('UPDATE users SET trophies = $2, arena = 1 WHERE id = $1', [id, 0]);
    const res = await arenas.addTrophies(db, lobby, id, v - (req.body?.resetArena ? 0 : u.trophies), 'admin');
    return { ok: true, trophies: res?.trophies ?? v, arena: res?.arena };
  }));
  r.post('/bulk/chests', wrap(async req => {
    const ids = (await db.many('SELECT id FROM users WHERE suspended_until IS NULL OR suspended_until < now()')).map(x => x.id);
    const note = String(req.body?.note || '').slice(0, 100);
    const { chest, n } = await shop.giftChests(db, ids, String(req.body?.chestId || ''), req.body?.count, note, req.user.username);
    lobby.io.emit('notice', { text: `🎁 ¡Regalo para toda la tripulación: ${n > 1 ? n + ' × ' : ''}${chest.name}!${note ? ' ' + note : ''} Ábrelo en Inicio.` });
    lobby.io.emit('gift:update', {});
    return { ok: true, players: ids.length, n };
  }));
  // Marea de la semana: aleatoria (por defecto), desactivada o una fija.
  r.post('/tide', wrap(async req => {
    const mode = String(req.body?.mode || 'random');
    if (!['random', 'none', ...TIDES.map(t => t.id)].includes(mode)) throw new HttpError(400, 'Marea no válida.');
    await setSetting(db, 'tide_mode', mode === 'random' ? null : mode);
    const t = currentTide();
    lobby.io.emit('notice', { text: t ? `${t.icon} Nueva marea: ${t.name}. ${t.desc}` : '🌊 Esta semana no hay marea especial.' });
    return { ok: true, tide: t };
  }));
  r.get('/ledger', wrap(async req => {
    const rows = await db.many(`SELECT l.id, l.amount, l.reason, l.detail, l.created_at, u.username FROM ledger l JOIN users u ON u.id = l.user_id
      ORDER BY l.id DESC LIMIT 150`);
    return { ok: true, ledger: rows };
  }));

  // ---------- Denuncias de mensajes ----------
  r.get('/reports', wrap(async () => {
    const rows = await db.many(`SELECT r.id, r.reason, r.created_at, r.resolved_at, m.id AS message_id, m.body, m.deleted, m.created_at AS sent_at,
        a.id AS from_id, a.username AS from_name, b.username AS reporter
      FROM reports r JOIN messages m ON m.id = r.message_id JOIN users a ON a.id = m.from_id JOIN users b ON b.id = r.reporter_id
      ORDER BY (r.resolved_at IS NULL) DESC, r.id DESC LIMIT 100`);
    return { ok: true, reports: rows.map(x => ({ ...x, message_id: Number(x.message_id) })) };
  }));
  r.post('/reports/:id/resolve', wrap(async req => {
    const rep = await db.one('SELECT r.id, m.id AS message_id, m.from_id FROM reports r JOIN messages m ON m.id = r.message_id WHERE r.id = $1', [Number(req.params.id)]);
    if (!rep) throw new HttpError(404, 'Denuncia no encontrada.');
    if (req.body?.deleteMessage) await db.query('UPDATE messages SET deleted = true WHERE id = $1', [rep.message_id]);
    const hours = Number(req.body?.muteHours) || 0;
    if (hours > 0) await db.query(`UPDATE users SET chat_muted_until = now() + ($2::float * interval '1 hour') WHERE id = $1`, [rep.from_id, hours]);
    await db.query('UPDATE reports SET resolved_at = now() WHERE message_id = $1', [rep.message_id]);
    return { ok: true };
  }));

  // ---------- Estadísticas ----------
  r.get('/stats', wrap(async () => {
    const owned = await db.many(`SELECT card_id, sum(qty)::int AS copies, count(*)::int AS players FROM collection WHERE qty > 0 GROUP BY card_id`);
    const inDecks = await db.many(`SELECT c AS card_id, count(*)::int AS n FROM decks d JOIN users u ON u.active_deck_id = d.id, jsonb_array_elements_text(d.cards::jsonb) AS c GROUP BY c`).catch(() => []);
    const byDay = await db.many(`SELECT to_char(date_trunc('day', ended_at), 'YYYY-MM-DD') AS day, count(*)::int AS n FROM matches
      WHERE ended_at > now() - interval '14 days' AND reason <> 'server_restart' GROUP BY 1 ORDER BY 1`);
    const signups = await db.many(`SELECT to_char(date_trunc('day', created_at), 'YYYY-MM-DD') AS day, count(*)::int AS n FROM users
      WHERE created_at > now() - interval '14 days' GROUP BY 1 ORDER BY 1`);
    const reasons = await db.many(`SELECT reason, count(*)::int AS n FROM matches WHERE ended_at IS NOT NULL GROUP BY reason ORDER BY n DESC`);
    const economy = await db.one(`SELECT coalesce(sum(coins),0)::int AS total, coalesce(round(avg(coins)),0)::int AS avg, coalesce(max(coins),0)::int AS max FROM users`);
    const spend = await db.many(`SELECT reason, sum(amount)::int AS total, count(*)::int AS n FROM ledger WHERE created_at > now() - interval '30 days' GROUP BY reason ORDER BY reason`);
    const O = Object.fromEntries(owned.map(x => [x.card_id, x])), D = Object.fromEntries(inDecks.map(x => [x.card_id, x.n]));
    return { ok: true, cards: CARDS.map(c => ({ id: c.id, copies: O[c.id]?.copies || 0, players: O[c.id]?.players || 0, inActiveDecks: D[c.id] || 0 })),
      byDay, signups, reasons, economy, spend };
  }));

  // ---------- Registro y copia de seguridad ----------
  r.get('/logs', wrap(async () => ({ ok: true, server: devLogEntries(),
    admin: await db.many('SELECT id, admin_name, action, detail, created_at FROM admin_log ORDER BY id DESC LIMIT 100') })));
  r.delete('/logs', wrap(async () => { clearDevLog(); return { ok: true }; }));
  r.get('/export', wrap(async (req, res) => {
    const data = {
      exportedAt: new Date().toISOString(), version: 1,
      users: await db.many('SELECT id, username, avatar, hero_id, card_back, coins, active_deck_id, created_at, last_seen_at, suspended_until FROM users ORDER BY id'),
      collection: await db.many('SELECT user_id, card_id, qty FROM collection WHERE qty > 0 ORDER BY user_id'),
      owned_items: await db.many('SELECT user_id, item_id FROM owned_items ORDER BY user_id'),
      decks: await db.many('SELECT id, user_id, name, cards FROM decks ORDER BY id'),
      season_stats: await db.many('SELECT * FROM season_stats'),
      seasons: await db.many('SELECT * FROM seasons ORDER BY id'),
    };
    res.setHeader('Content-Disposition', `attachment; filename="cinco-mareas-copia-${new Date().toISOString().slice(0, 10)}.json"`);
    return data;
  }));
  r.get('/config', wrap(async () => ({ ok: true, config: GAME_CONFIG })));

  return r;
}
