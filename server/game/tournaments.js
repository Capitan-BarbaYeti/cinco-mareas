// ============================================================
// TORNEOS (eliminatoria directa)
// - Oficiales: los crea el administrador. Entrada gratis; el premio lo pone el juego.
// - De jugadores: públicos o solo para amigos. El creador puede poner un premio de
//   su bolsillo y/o una inscripción; todo va a un bote que se reparte al final.
// Los doblones se cobran al apuntarse/crear y se devuelven si el torneo se cancela.
// Las partidas de torneo no dan recompensa normal ni cuentan para el rango.
// ============================================================
import { randomInt } from 'node:crypto';
import { GAME_CONFIG } from '../../shared/config.js';
import { HttpError } from '../errors.js';
import { areFriends, friendIds } from '../services/friends.js';
import * as missions from '../services/missions.js';
import * as arenas from '../services/arenas.js';
import { TROPHIES } from '../../shared/arenas.js';

const TC = () => GAME_CONFIG.tournaments;
const nextPow2 = n => { let p = 2; while (p < n) p *= 2; return p; };
const ROUND_NAME = (round, total) => {
  const left = total - round;
  return left === 0 ? 'Final' : left === 1 ? 'Semifinales' : left === 2 ? 'Cuartos de final' : `Ronda ${round}`;
};

export class Tournaments {
  constructor(db, lobby) {
    this.db = db;
    this.lobby = lobby;
    this.busy = Promise.resolve();
    this.timer = setInterval(() => this.tick().catch(e => console.error('[torneos]', e)), 10_000);
    this.timer.unref?.();
  }
  shutdown() { clearInterval(this.timer); }

  // Ejecuta las operaciones de una en una para que no se pisen.
  serial(fn) {
    const run = this.busy.then(fn, fn);
    this.busy = run.catch(() => {});
    return run;
  }

  notify(userId, text) { if (userId) this.lobby.send(userId, 'notice', { text }); }
  changed(t) {
    this.lobby.io?.emit('tournament:update', { id: t?.id ?? null });
  }

  // ---------- consultas ----------
  async get(id) {
    const t = await this.db.one('SELECT * FROM tournaments WHERE id = $1', [id]);
    if (!t) throw new HttpError(404, 'Torneo no encontrado.');
    return t;
  }
  async players(id) {
    return this.db.many(`SELECT p.user_id, u.username, CASE WHEN u.avatar = 'pirate' THEN 'pirate:' || COALESCE(u.look::text, '') ELSE u.avatar END AS avatar FROM tournament_players p JOIN users u ON u.id = p.user_id
      WHERE p.tournament_id = $1 ORDER BY p.joined_at`, [id]);
  }
  async canSee(t, userId, isAdmin) {
    if (t.official || t.visibility === 'public' || isAdmin) return true;
    if (t.creator_id === userId) return true;
    if (await this.db.one('SELECT 1 FROM tournament_players WHERE tournament_id = $1 AND user_id = $2', [t.id, userId])) return true;
    return t.creator_id ? areFriends(this.db, t.creator_id, userId) : false;
  }
  pool(t, nPlayers) { return t.prize + t.entry_fee * nPlayers; }

  async list(userId, isAdmin) {
    const friends = await friendIds(this.db, userId);
    const rows = await this.db.many(`SELECT t.*, u.username AS creator_name,
        (SELECT count(*)::int FROM tournament_players p WHERE p.tournament_id = t.id) AS players,
        EXISTS (SELECT 1 FROM tournament_players p WHERE p.tournament_id = t.id AND p.user_id = $1) AS joined
      FROM tournaments t LEFT JOIN users u ON u.id = t.creator_id
      WHERE t.status IN ('open', 'running') OR (t.finished_at > now() - interval '3 days')
      ORDER BY t.official DESC, (t.status = 'open') DESC, t.id DESC LIMIT 100`, [userId]);
    return rows.filter(t => t.official || t.visibility === 'public' || isAdmin || t.joined || t.creator_id === userId || friends.includes(t.creator_id))
      .map(t => this.summary(t));
  }
  summary(t) {
    return { id: t.id, name: t.name, official: t.official, visibility: t.visibility, creator: t.creator_name ?? null, creatorId: t.creator_id,
      size: t.size, players: t.players, joined: !!t.joined, entryFee: t.entry_fee, prize: t.prize, pool: this.pool(t, t.players ?? 0),
      status: t.status, round: t.round, startsAt: t.starts_at, createdAt: t.created_at, finishedAt: t.finished_at,
      code: t.code, winnerId: t.winner_id, runnerId: t.runner_id };
  }

  async detail(id, userId, isAdmin) {
    const t = await this.get(id);
    if (!(await this.canSee(t, userId, isAdmin))) throw new HttpError(403, 'Este torneo es solo para los amigos de su creador.');
    const players = await this.players(id);
    const creator = t.creator_id ? await this.db.one('SELECT username FROM users WHERE id = $1', [t.creator_id]) : null;
    const matches = await this.db.many(`SELECT m.*, a.username AS n0, b.username AS n1 FROM tournament_matches m
      LEFT JOIN users a ON a.id = m.p0 LEFT JOIN users b ON b.id = m.p1 WHERE m.tournament_id = $1 ORDER BY m.round, m.slot`, [id]);
    const totalRounds = t.status === 'open' ? null : Math.log2(nextPow2(Math.max(2, players.length)));
    const names = Object.fromEntries(players.map(p => [p.user_id, p.username]));
    return {
      ...this.summary({ ...t, creator_name: creator?.username, players: players.length, joined: players.some(p => p.user_id === userId) }),
      players: players.map(p => ({ id: p.user_id, username: p.username, avatar: p.avatar })),
      totalRounds,
      rounds: matches.reduce((acc, m) => {
        (acc[m.round - 1] ||= { round: m.round, name: ROUND_NAME(m.round, totalRounds), matches: [] }).matches.push({
          id: m.id, slot: m.slot, p0: m.p0, p1: m.p1, n0: m.n0, n1: m.n1, ready0: m.ready0, ready1: m.ready1, status: m.status,
          winner: m.winner, winnerName: names[m.winner] || null, note: m.note, deadline: m.deadline, live: !!(m.match_id && this.lobby.matches.has(m.match_id)), matchId: m.match_id });
        return acc;
      }, []),
      payout: t.payout,
      split: TC().split,
      canManage: isAdmin || t.creator_id === userId,
    };
  }

  // ---------- crear / apuntarse ----------
  async create(user, isAdmin, body) {
    return this.serial(async () => {
      const name = String(body?.name || '').trim().replace(/\s+/g, ' ');
      if (name.length < 3 || name.length > 40) throw new HttpError(400, 'El nombre debe tener entre 3 y 40 caracteres.');
      const size = Number(body?.size);
      if (!TC().sizes.includes(size)) throw new HttpError(400, 'El torneo debe ser de 4, 8 o 16 piratas.');
      const official = !!body?.official;
      if (official && !isAdmin) throw new HttpError(403, 'Solo el administrador crea torneos oficiales.');
      const visibility = official ? 'public' : body?.visibility === 'friends' ? 'friends' : 'public';
      const entryFee = official ? 0 : Math.trunc(Number(body?.entryFee) || 0);
      const prize = Math.trunc(Number(body?.prize) || 0);
      if (entryFee < 0 || entryFee > TC().maxEntryFee) throw new HttpError(400, `La inscripción va de 0 a ${TC().maxEntryFee} doblones.`);
      if (prize < 0 || prize > (official ? TC().maxOfficialPrize : TC().maxCreatorPrize)) throw new HttpError(400, 'Premio no válido.');
      let startsAt = null;
      if (body?.startsAt) {
        const d = new Date(body.startsAt);
        if (isNaN(d) || d < new Date(Date.now() - 60_000) || d > new Date(Date.now() + 30 * 86400_000)) throw new HttpError(400, 'Fecha de inicio no válida.');
        startsAt = d.toISOString();
      }
      const code = Array.from({ length: 6 }, () => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[randomInt(0, 32)]).join('');
      const id = await this.db.tx(async t => {
        if (!official) {
          const open = (await t.one(`SELECT count(*)::int AS n FROM tournaments WHERE creator_id = $1 AND status IN ('open','running') AND NOT official`, [user.id])).n;
          if (open >= TC().maxOpenPerCreator) throw new HttpError(400, `Ya tienes ${open} torneos en marcha. Espera a que acaben.`);
          if (prize > 0) {
            const u = await t.one('UPDATE users SET coins = coins - $1 WHERE id = $2 AND coins >= $1 RETURNING coins', [prize, user.id]);
            if (!u) throw new HttpError(400, 'No tienes suficientes doblones para ese premio.');
            await t.query(`INSERT INTO ledger (user_id, amount, reason, detail) VALUES ($1, $2, 'torneo_premio', $3)`, [user.id, -prize, JSON.stringify({ name })]);
          }
        }
        const r = await t.one(`INSERT INTO tournaments (name, official, creator_id, visibility, code, size, entry_fee, prize, starts_at)
          VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9) RETURNING id`, [name, official, user.id, visibility, code, size, entryFee, prize, startsAt]);
        return r.id;
      });
      const t = await this.get(id);
      this.changed(t);
      if (official) this.lobby.io?.emit('notice', { text: `🏆 Nuevo torneo oficial: «${name}». ¡Apúntate gratis en Torneos!` });
      return { id, code };
    });
  }

  async join(user, id) {
    return this.serial(async () => {
      const t = await this.get(id);
      if (t.status !== 'open') throw new HttpError(409, 'Las inscripciones de este torneo están cerradas.');
      if (!(await this.canSee(t, user.id, false))) throw new HttpError(403, 'Este torneo es solo para los amigos de su creador.');
      await this.db.tx(async q => {
        const n = (await q.one('SELECT count(*)::int AS n FROM tournament_players WHERE tournament_id = $1', [id])).n;
        if (n >= t.size) throw new HttpError(409, 'El torneo está lleno.');
        if (await q.one('SELECT 1 FROM tournament_players WHERE tournament_id = $1 AND user_id = $2', [id, user.id])) throw new HttpError(409, 'Ya estás apuntado.');
        if (t.entry_fee > 0) {
          const u = await q.one('UPDATE users SET coins = coins - $1 WHERE id = $2 AND coins >= $1 RETURNING coins', [t.entry_fee, user.id]);
          if (!u) throw new HttpError(400, `La inscripción cuesta ${t.entry_fee} doblones y no te llega.`);
          await q.query(`INSERT INTO ledger (user_id, amount, reason, detail) VALUES ($1, $2, 'torneo_inscripcion', $3)`, [user.id, -t.entry_fee, JSON.stringify({ tournament: id })]);
        }
        await q.query('INSERT INTO tournament_players (tournament_id, user_id, paid) VALUES ($1, $2, $3)', [id, user.id, t.entry_fee]);
      });
      this.changed(t);
      const n = (await this.db.one('SELECT count(*)::int AS n FROM tournament_players WHERE tournament_id = $1', [id])).n;
      if (n >= t.size) await this.startNow(t.id);
      return { ok: true };
    });
  }

  async leave(user, id) {
    return this.serial(async () => {
      const t = await this.get(id);
      if (t.status !== 'open') throw new HttpError(409, 'El torneo ya ha empezado: no puedes salirte.');
      await this.db.tx(async q => {
        const p = await q.one('DELETE FROM tournament_players WHERE tournament_id = $1 AND user_id = $2 RETURNING paid', [id, user.id]);
        if (!p) throw new HttpError(409, 'No estás apuntado.');
        if (p.paid > 0) await this.refund(q, user.id, p.paid, id, 'torneo_baja');
      });
      this.changed(t);
      return { ok: true };
    });
  }

  async refund(q, userId, amount, id, reason) {
    await q.query('UPDATE users SET coins = coins + $1 WHERE id = $2', [amount, userId]);
    await q.query(`INSERT INTO ledger (user_id, amount, reason, detail) VALUES ($1, $2, $3, $4)`, [userId, amount, reason, JSON.stringify({ tournament: id })]);
  }

  async cancel(user, isAdmin, id, why = 'cancelado por su creador') {
    return this.serial(() => this.cancelNow(id, user ? (isAdmin || null) : true, user, why));
  }
  async cancelNow(id, adminOrSystem, user, why) {
    const t = await this.get(id);
    if (user && !adminOrSystem && t.creator_id !== user.id) throw new HttpError(403, 'Solo su creador o el administrador pueden cancelarlo.');
    if (t.status === 'finished' || t.status === 'cancelled') throw new HttpError(409, 'Ese torneo ya ha terminado.');
    const players = await this.players(id);
    await this.db.tx(async q => {
      const lock = await q.one(`UPDATE tournaments SET status = 'cancelled', finished_at = now() WHERE id = $1 AND status IN ('open','running') RETURNING id`, [id]);
      if (!lock) return;
      for (const p of await q.many('SELECT user_id, paid FROM tournament_players WHERE tournament_id = $1 AND paid > 0', [id])) await this.refund(q, p.user_id, p.paid, id, 'torneo_reembolso');
      if (!t.official && t.prize > 0 && t.creator_id) await this.refund(q, t.creator_id, t.prize, id, 'torneo_reembolso');
    });
    for (const p of players) this.notify(p.user_id, `🏆 El torneo «${t.name}» se ha cancelado (${why}). Te hemos devuelto lo que pagaste.`);
    if (t.creator_id && !players.some(p => p.user_id === t.creator_id)) this.notify(t.creator_id, `🏆 Tu torneo «${t.name}» se ha cancelado (${why}).`);
    this.changed(t);
    return { ok: true };
  }

  async start(user, isAdmin, id) {
    return this.serial(async () => {
      const t = await this.get(id);
      if (!isAdmin && t.creator_id !== user.id) throw new HttpError(403, 'Solo su creador puede empezarlo antes de tiempo.');
      if (t.status !== 'open') throw new HttpError(409, 'Ese torneo ya ha empezado.');
      const n = (await this.db.one('SELECT count(*)::int AS n FROM tournament_players WHERE tournament_id = $1', [id])).n;
      if (n < 2) throw new HttpError(400, 'Hacen falta al menos 2 piratas.');
      await this.startNow(id);
      return { ok: true };
    });
  }

  // Sortea el cuadro. Con menos jugadores que plazas, algunos pasan directos (descanso).
  async startNow(id) {
    const t = await this.get(id);
    if (t.status !== 'open') return;
    const players = (await this.players(id)).map(p => p.user_id);
    for (let i = players.length - 1; i > 0; i--) { const j = randomInt(0, i + 1); [players[i], players[j]] = [players[j], players[i]]; }
    const slots = nextPow2(players.length);
    const pairs = [];
    // Los descansos se reparten: primero un jugador por pareja, luego el resto.
    const half = slots / 2, a = players.slice(0, half), b = players.slice(half);
    for (let i = 0; i < half; i++) pairs.push([a[i] ?? null, b[i] ?? null]);
    await this.db.tx(async q => {
      await q.query(`UPDATE tournaments SET status = 'running', round = 1 WHERE id = $1`, [id]);
      for (let i = 0; i < pairs.length; i++) {
        const [p0, p1] = pairs[i];
        await q.query(`INSERT INTO tournament_matches (tournament_id, round, slot, p0, p1, deadline) VALUES ($1, 1, $2, $3, $4, now() + ($5 || ' minutes')::interval)`,
          [id, i, p0, p1, String(TC().roundMinutes)]);
      }
    });
    for (const p of players) this.notify(p, `🏆 ¡Empieza el torneo «${t.name}»! Entra en Torneos y pulsa «Jugar mi partida». Tienes ${TC().roundMinutes} minutos.`);
    await this.resolveByes(id, 1);
    this.changed(t);
  }

  async resolveByes(id, round) {
    const ms = await this.db.many(`SELECT * FROM tournament_matches WHERE tournament_id = $1 AND round = $2 AND status <> 'done'`, [id, round]);
    for (const m of ms) {
      if (m.p0 && !m.p1) await this.decide(m, m.p0, 'pasa directo');
      else if (!m.p0 && m.p1) await this.decide(m, m.p1, 'pasa directo');
      else if (!m.p0 && !m.p1) await this.decide(m, null, 'vacía');
    }
    await this.advance(id);
  }

  // ---------- jugar ----------
  async ready(user, id) {
    return this.serial(async () => {
      const t = await this.get(id);
      if (t.status !== 'running') throw new HttpError(409, 'El torneo no está en juego.');
      const m = await this.db.one(`SELECT * FROM tournament_matches WHERE tournament_id = $1 AND round = $2 AND status = 'pending' AND (p0 = $3 OR p1 = $3)`, [id, t.round, user.id]);
      if (!m) throw new HttpError(409, 'Ahora no tienes ninguna partida pendiente en este torneo.');
      const side = m.p0 === user.id ? 0 : 1;
      await this.db.query(`UPDATE tournament_matches SET ready${side} = true WHERE id = $1`, [m.id]);
      const fresh = await this.db.one('SELECT * FROM tournament_matches WHERE id = $1', [m.id]);
      const other = side === 0 ? fresh.p1 : fresh.p0;
      if (fresh.ready0 && fresh.ready1) await this.launch(t, fresh);
      else this.notify(other, `🏆 ${user.username} te espera en el torneo «${t.name}». Entra en Torneos y pulsa «Jugar mi partida».`);
      this.changed(t);
      return { ok: true, waiting: !(fresh.ready0 && fresh.ready1) };
    });
  }

  async launch(t, m) {
    const r = await this.lobby.createMatch([m.p0, m.p1], 'tournament', {
      meta: { tournamentId: t.id, tournamentName: t.name },
      onEnd: async (match) => {
        await this.db.query(`UPDATE matches SET winner = $2, reason = $3, rounds = $4, final_hp = $5, ended_at = now() WHERE id = $1`,
          [match.id, match.winner, match.reason, match.rounds, JSON.stringify(match.finalHp)]);
        match.userIds.forEach((u, i) => missions.track(this.db, this.lobby, u, { mode: 'tournament', won: match.winner === i, stats: match.stats?.[i], rounds: match.rounds }).catch(() => {}));
        await this.serial(() => this.report(m.id, match));
        return {};
      },
    });
    if (!r.ok) {
      // No se pudo empezar (mazo no válido, ya en otra partida…): se quita el "listo" de quien falla.
      const side = r.badUser === m.p0 ? 0 : 1;
      await this.db.query(`UPDATE tournament_matches SET ready${side} = false WHERE id = $1`, [m.id]);
      this.notify(r.badUser, `🏆 No se pudo empezar tu partida de torneo: ${r.error}`);
      return;
    }
    await this.db.query(`UPDATE tournament_matches SET status = 'playing', match_id = $2 WHERE id = $1`, [m.id, r.matchId]);
  }

  async report(tmId, match) {
    const m = await this.db.one('SELECT * FROM tournament_matches WHERE id = $1', [tmId]);
    if (!m || m.status === 'done') return;
    let winner, note;
    if (match.winner === 0 || match.winner === 1) { winner = match.userIds[match.winner]; note = match.reason === 'surrender' ? 'rendición' : match.reason === 'abandon' ? 'abandono' : null; }
    else {
      // Empate: gana quien tenga más vida; si siguen iguales, a cara o cruz.
      const hp = match.finalHp || [0, 0];
      if (hp[0] !== hp[1]) { winner = match.userIds[hp[0] > hp[1] ? 0 : 1]; note = 'empate: gana quien tenía más vida'; }
      else { winner = match.userIds[randomInt(0, 2)]; note = 'empate total: decidido a cara o cruz'; }
    }
    await this.decide(m, winner, note);
    await this.advance(m.tournament_id);
  }

  async decide(m, winner, note) {
    await this.db.query(`UPDATE tournament_matches SET status = 'done', winner = $2, note = $3 WHERE id = $1 AND status <> 'done'`, [m.id, winner, note]);
    const loser = winner === m.p0 ? m.p1 : m.p0;
    const t = await this.get(m.tournament_id);
    if (winner && note !== 'pasa directo') this.notify(winner, `🏆 ¡Ganas tu partida del torneo «${t.name}»!${note ? ` (${note})` : ''}`);
    if (loser && winner) this.notify(loser, `🏆 Quedas eliminado del torneo «${t.name}».${note ? ` (${note})` : ''}`);
  }

  // Si todas las partidas de la ronda han acabado, crea la siguiente o termina el torneo.
  async advance(id) {
    const t = await this.get(id);
    if (t.status !== 'running') return;
    const ms = await this.db.many('SELECT * FROM tournament_matches WHERE tournament_id = $1 AND round = $2 ORDER BY slot', [id, t.round]);
    if (!ms.length || ms.some(m => m.status !== 'done')) return;
    const winners = ms.map(m => m.winner);
    if (ms.length === 1) return this.finish(t, ms[0]);
    const next = t.round + 1;
    await this.db.tx(async q => {
      await q.query('UPDATE tournaments SET round = $2 WHERE id = $1', [id, next]);
      for (let i = 0; i < winners.length / 2; i++) {
        await q.query(`INSERT INTO tournament_matches (tournament_id, round, slot, p0, p1, deadline) VALUES ($1, $2, $3, $4, $5, now() + ($6 || ' minutes')::interval)
          ON CONFLICT DO NOTHING`, [id, next, i, winners[2 * i], winners[2 * i + 1], String(TC().roundMinutes)]);
      }
    });
    for (const w of winners) if (w) this.notify(w, `🏆 Siguiente ronda del torneo «${t.name}». Entra en Torneos y pulsa «Jugar mi partida».`);
    await this.resolveByes(id, next);
    this.changed(t);
  }

  async finish(t, final) {
    const champ = final.winner, runner = final.winner === final.p0 ? final.p1 : final.p0;
    const n = (await this.db.one('SELECT count(*)::int AS n FROM tournament_players WHERE tournament_id = $1', [t.id])).n;
    const pool = this.pool(t, n);
    const [s1, s2] = TC().split;
    let p1 = Math.floor(pool * s1), p2 = runner ? pool - p1 : 0;
    if (!runner) p1 = pool;
    const payout = { pool, champion: { id: champ, coins: p1 }, runnerUp: runner ? { id: runner, coins: p2 } : null };
    await this.db.tx(async q => {
      const lock = await q.one(`UPDATE tournaments SET status = 'finished', finished_at = now(), winner_id = $2, runner_id = $3, payout = $4
        WHERE id = $1 AND status = 'running' RETURNING id`, [t.id, champ, runner, JSON.stringify(payout)]);
      if (!lock) return;
      for (const [uid, coins] of [[champ, p1], [runner, p2]]) {
        if (!uid || coins <= 0) continue;
        await q.query('UPDATE users SET coins = coins + $1 WHERE id = $2', [coins, uid]);
        await q.query(`INSERT INTO ledger (user_id, amount, reason, detail) VALUES ($1, $2, 'torneo_premio_ganado', $3)`, [uid, coins, JSON.stringify({ tournament: t.id })]);
      }
    });
    // Copas según hasta dónde llegó cada uno.
    const T = TROPHIES.tournament;
    const wins = Object.fromEntries((await this.db.many(`SELECT winner, count(*)::int AS n FROM tournament_matches WHERE tournament_id = $1 AND winner IS NOT NULL AND p0 IS NOT NULL AND p1 IS NOT NULL GROUP BY winner`, [t.id])).map(r => [r.winner, r.n]));
    for (const p of await this.players(t.id)) {
      const n = p.user_id === champ ? T.champion : p.user_id === runner ? T.runnerUp : T.base + T.perWin * (wins[p.user_id] || 0);
      await arenas.addTrophies(this.db, this.lobby, p.user_id, n, 'tournament').catch(() => {});
    }
    const names = Object.fromEntries((await this.players(t.id)).map(p => [p.user_id, p.username]));
    this.notify(champ, `🏆🥇 ¡Eres el campeón del torneo «${t.name}»!${p1 ? ` Ganas ${p1} doblones.` : ''}`);
    if (runner) this.notify(runner, `🏆🥈 Subcampeón del torneo «${t.name}».${p2 ? ` Ganas ${p2} doblones.` : ''}`);
    if (t.official) this.lobby.io?.emit('notice', { text: `🏆 ${names[champ] || 'Alguien'} gana el torneo oficial «${t.name}».` });
    this.changed(t);
  }

  // ---------- reloj: inicio programado, plazos y partidas perdidas ----------
  async tick() {
    return this.serial(async () => {
      // Inicio programado
      for (const t of await this.db.many(`SELECT id FROM tournaments WHERE status = 'open' AND starts_at IS NOT NULL AND starts_at <= now()`)) {
        const n = (await this.db.one('SELECT count(*)::int AS n FROM tournament_players WHERE tournament_id = $1', [t.id])).n;
        if (n >= 2) await this.startNow(t.id);
        else await this.cancelNow(t.id, true, null, 'no se apuntaron suficientes piratas');
      }
      // Partidas que se cortaron (reinicio del servidor): vuelven a pendientes
      for (const m of await this.db.many(`SELECT * FROM tournament_matches WHERE status = 'playing'`)) {
        if (!m.match_id || !this.lobby.matches.has(m.match_id)) {
          const row = m.match_id ? await this.db.one('SELECT winner, reason, rounds, final_hp, ended_at FROM matches WHERE id = $1', [m.match_id]) : null;
          if (row?.ended_at) { // terminó pero no se registró en el cuadro
            await this.report(m.id, { winner: row.winner, reason: row.reason, finalHp: row.final_hp, userIds: [m.p0, m.p1] });
            continue;
          }
          await this.db.query(`UPDATE tournament_matches SET status = 'pending', ready0 = false, ready1 = false, match_id = NULL,
            deadline = now() + ($2 || ' minutes')::interval WHERE id = $1`, [m.id, String(TC().roundMinutes)]);
        }
      }
      // Plazos vencidos: gana quien estaba listo; si ninguno, cara o cruz
      for (const m of await this.db.many(`SELECT * FROM tournament_matches WHERE status = 'pending' AND deadline < now()`)) {
        let w, note;
        if (m.ready0 && !m.ready1) { w = m.p0; note = 'el rival no se presentó'; }
        else if (m.ready1 && !m.ready0) { w = m.p1; note = 'el rival no se presentó'; }
        else if (m.ready0 && m.ready1) { await this.db.query(`UPDATE tournament_matches SET deadline = now() + interval '5 minutes' WHERE id = $1`, [m.id]); continue; }
        else { w = [m.p0, m.p1][randomInt(0, 2)]; note = 'ninguno se presentó: decidido a cara o cruz'; }
        await this.decide(m, w, note);
        await this.advance(m.tournament_id);
      }
    });
  }
}
