import { GAME_CONFIG } from '../../shared/config.js';
import { computeReward } from '../../shared/rewards.js';
import { HttpError } from '../errors.js';
import { rankDelta, rankInfo, RANKS, SEASON_BOOST, boostFor } from '../../shared/ranks.js';

// Temporada activa. Si no hay ninguna, crea la siguiente automáticamente
// (las temporadas nunca borran colección, monedas ni cuentas).
let settling = null; // reparto de premios en curso (para que nadie lea saldos a medias)
export async function currentSeason(db) {
  if (settling) await settling.catch(() => {});
  let s = await db.one('SELECT * FROM seasons WHERE starts_at <= now() AND ends_at > now() ORDER BY id DESC LIMIT 1');
  if (s) return s;
  const created = await db.tx(async t => {
    await t.query('LOCK TABLE seasons IN EXCLUSIVE MODE');
    s = await t.one('SELECT * FROM seasons WHERE starts_at <= now() AND ends_at > now() ORDER BY id DESC LIMIT 1');
    if (s) return s;
    const n = await t.one('SELECT count(*)::int AS n FROM seasons');
    return t.one(`INSERT INTO seasons (name, starts_at, ends_at) VALUES ($1, now(), now() + ($2 || ' days')::interval) RETURNING *`,
      [`Temporada ${n.n + 1}`, String(GAME_CONFIG.seasonLengthDays)]);
  });
  const run = settleEndedSeasons(db).catch(e => console.error('[temporada] error al repartir premios', e));
  settling = run;
  try { await run; } finally { if (settling === run) settling = null; }
  return created;
}

// Reparte una sola vez los doblones de fin de temporada según el rango de cada jugador.
export async function settleEndedSeasons(db, notify = () => {}) {
  const ended = await db.many('SELECT id, name FROM seasons WHERE ends_at <= now() AND settled_at IS NULL ORDER BY id');
  const paid = [];
  for (const season of ended) {
    await db.tx(async t => {
      const lock = await t.one('UPDATE seasons SET settled_at = now() WHERE id = $1 AND settled_at IS NULL RETURNING id', [season.id]);
      if (!lock) return;
      const rows = await t.many('SELECT user_id, points FROM season_stats WHERE season_id = $1', [season.id]);
      for (const r of rows) {
        const info = rankInfo(r.points);
        const ins = await t.one(`INSERT INTO season_payouts (season_id, user_id, rank, points, coins) VALUES ($1, $2, $3, $4, $5)
          ON CONFLICT DO NOTHING RETURNING coins`, [season.id, r.user_id, info.level, r.points, info.seasonCoins]);
        if (ins && ins.coins > 0) {
          await t.query('UPDATE users SET coins = coins + $1 WHERE id = $2', [ins.coins, r.user_id]);
          await t.query(`INSERT INTO ledger (user_id, amount, reason, detail) VALUES ($1, $2, 'fin_temporada', $3)`,
            [r.user_id, ins.coins, JSON.stringify({ season: season.id, rank: info.name })]);
          paid.push({ userId: r.user_id, coins: ins.coins, rank: info.name, season: season.name });
        }
      }
    });
  }
  for (const p of paid) notify(p);
  return paid;
}

// Multiplicador de inicio de temporada del jugador (o null si no tiene o ya pasó la semana).
export async function seasonBoost(q, userId, season) {
  const until = new Date(new Date(season.starts_at).getTime() + SEASON_BOOST.days * 864e5);
  if (until <= new Date()) return null;
  const prev = await q.one(`SELECT p.rank, s.name FROM season_payouts p JOIN seasons s ON s.id = p.season_id
    WHERE p.user_id = $1 AND p.season_id = (SELECT max(id) FROM seasons WHERE id < $2)`, [userId, season.id]);
  if (!prev) return null;
  const mult = boostFor(prev.rank);
  if (mult <= 1) return null;
  return { mult, level: prev.rank, rank: RANKS[prev.rank - 1].name, season: prev.name, until: until.toISOString() };
}

export async function unseenPayouts(db, userId) {
  return db.many(`SELECT p.season_id, s.name AS season, p.rank, p.points, p.coins FROM season_payouts p JOIN seasons s ON s.id = p.season_id
    WHERE p.user_id = $1 AND NOT p.seen ORDER BY p.season_id`, [userId]);
}
export async function markPayoutsSeen(db, userId) {
  await db.query('UPDATE season_payouts SET seen = true WHERE user_id = $1 AND NOT seen', [userId]);
}

export async function activeEvents(db) {
  return db.many(`SELECT id, name, description, multiplier::float AS multiplier, starts_at, ends_at
                    FROM game_events WHERE starts_at <= now() AND ends_at > now() ORDER BY ends_at`);
}

export async function activeMultipliers(db) {
  const ev = await activeEvents(db);
  return ev.filter(e => e.multiplier !== 1).map(e => ({ name: e.name, value: e.multiplier }));
}

export async function seasonOverview(db, userId) {
  const season = await currentSeason(db);
  const events = await activeEvents(db);
  const mine = await db.one('SELECT points, wins, losses, draws FROM season_stats WHERE season_id = $1 AND user_id = $2',
    [season.id, userId]) || { points: 0, wins: 0, losses: 0, draws: 0 };
  const board = await db.many(
    `SELECT u.username, CASE WHEN u.avatar = 'pirate' THEN 'pirate:' || COALESCE(u.look::text, '') ELSE u.avatar END AS avatar, s.points, s.wins, s.losses, s.draws,
            rank() OVER (ORDER BY s.points DESC, s.wins DESC) AS pos, s.user_id = $2 AS me
       FROM season_stats s JOIN users u ON u.id = s.user_id
      WHERE s.season_id = $1 ORDER BY pos, u.username LIMIT 50`, [season.id, userId]);
  const myPos = await db.one(
    `SELECT pos::int FROM (SELECT user_id, rank() OVER (ORDER BY points DESC, wins DESC) AS pos
       FROM season_stats WHERE season_id = $1) x WHERE user_id = $2`, [season.id, userId]);
  const boost = await seasonBoost(db, userId, season);
  const claims = await db.many('SELECT tier FROM season_claims WHERE season_id = $1 AND user_id = $2', [season.id, userId]);
  const claimed = new Set(claims.map(c => c.tier));
  const tiers = GAME_CONFIG.seasonTiers.map((t, i) => ({
    tier: i, points: t.points, coins: t.coins, claimed: claimed.has(i), available: !claimed.has(i) && mine.points >= t.points,
  }));
  return {
    season: { id: season.id, name: season.name, startsAt: season.starts_at, endsAt: season.ends_at },
    events, boost, boostTable: { days: SEASON_BOOST.days, ranks: RANKS.map((r, i) => ({ name: r.name, mult: boostFor(i + 1) })) },
    me: { ...mine, position: myPos?.pos ?? null, rank: rankInfo(mine.points) },
    leaderboard: board.map(r => ({ ...r, pos: Number(r.pos), rank: rankInfo(r.points).level })), tiers,
    ranks: RANKS.map((r, i) => ({ level: i + 1, name: r.name, min: r.min, lose: r.lose, seasonCoins: r.seasonCoins, color: r.color })),
  };
}

export async function claimTier(db, userId, tier) {
  const t = GAME_CONFIG.seasonTiers[tier];
  if (!Number.isInteger(tier) || !t) throw new HttpError(400, 'Recompensa inexistente.');
  const season = await currentSeason(db);
  return db.tx(async c => {
    const st = await c.one('SELECT points FROM season_stats WHERE season_id = $1 AND user_id = $2', [season.id, userId]);
    if (!st || st.points < t.points) throw new HttpError(400, 'Todavía no tienes puntos suficientes.');
    const ins = await c.one(`INSERT INTO season_claims (season_id, user_id, tier, coins) VALUES ($1, $2, $3, $4)
                             ON CONFLICT DO NOTHING RETURNING tier`, [season.id, userId, tier, t.coins]);
    if (!ins) throw new HttpError(400, 'Ya recogiste esta recompensa.');
    const u = await c.one('UPDATE users SET coins = coins + $1 WHERE id = $2 RETURNING coins', [t.coins, userId]);
    await c.query(`INSERT INTO ledger (user_id, amount, reason, detail) VALUES ($1, $2, 'temporada', $3)`,
      [userId, t.coins, JSON.stringify({ season: season.id, tier })]);
    return { coins: u.coins, granted: t.coins };
  });
}

// Registra el final de una partida y concede recompensas UNA sola vez.
// winner: 0, 1 o null (empate).
export async function recordMatchEnd(db, match) {
  const season = await currentSeason(db);
  const multipliers = await activeMultipliers(db);
  return db.tx(async t => {
    const upd = await t.one(
      `UPDATE matches SET winner = $2, reason = $3, rounds = $4, final_hp = $5, ended_at = now()
        WHERE id = $1 AND ended_at IS NULL RETURNING id`,
      [match.id, match.winner, match.reason, match.rounds, JSON.stringify(match.finalHp)]);
    const out = {};
    for (let i = 0; i < 2; i++) {
      const userId = match.userIds[i];
      const result = match.winner === null ? 'draw' : match.winner === i ? 'win' : 'loss';
      const before = await t.one(
        `SELECT pos::int, points FROM (SELECT user_id, points, rank() OVER (ORDER BY points DESC, wins DESC) AS pos
           FROM season_stats WHERE season_id = $1) x WHERE user_id = $2`, [season.id, userId]);
      const rw = computeReward(result, multipliers);
      const ranked = match.mode === 'public';
      const boost = ranked ? await seasonBoost(t, userId, season) : null;
      rw.rankPoints = ranked ? rankDelta(result, before?.points || 0, boost?.mult || 1) : 0;
      if (boost && result !== 'loss') rw.rankBoost = boost.mult;
      let granted = false;
      if (upd) {
        const ins = await t.one(
          `INSERT INTO match_rewards (match_id, user_id, result, coins, rank_points, formula, multipliers)
           VALUES ($1, $2, $3, $4, $5, $6, $7) ON CONFLICT DO NOTHING RETURNING user_id`,
          [match.id, userId, result, rw.coins, rw.rankPoints, rw.formula, JSON.stringify(rw.multipliers)]);
        if (ins) {
          granted = true;
          if (rw.coins > 0) {
            await t.query('UPDATE users SET coins = coins + $1 WHERE id = $2', [rw.coins, userId]);
            await t.query(`INSERT INTO ledger (user_id, amount, reason, detail) VALUES ($1, $2, 'partida', $3)`,
              [userId, rw.coins, JSON.stringify({ match: match.id })]);
          }
          if (ranked) await t.query(
            `INSERT INTO season_stats (season_id, user_id, points, wins, losses, draws) VALUES ($1, $2, $3, $4, $5, $6)
             ON CONFLICT (season_id, user_id) DO UPDATE SET points = GREATEST(0, season_stats.points + EXCLUDED.points),
               wins = season_stats.wins + EXCLUDED.wins, losses = season_stats.losses + EXCLUDED.losses,
               draws = season_stats.draws + EXCLUDED.draws, updated_at = now()`,
            [season.id, userId, rw.rankPoints, result === 'win' ? 1 : 0, result === 'loss' ? 1 : 0, result === 'draw' ? 1 : 0]);
        }
      }
      out[userId] = { result, reward: rw, granted, before: before || { pos: null, points: 0 } };
    }
    // Posición después (fuera del bucle para que refleje a los dos jugadores).
    for (const userId of match.userIds) {
      const after = await t.one(
        `SELECT pos::int, points FROM (SELECT user_id, points, rank() OVER (ORDER BY points DESC, wins DESC) AS pos
           FROM season_stats WHERE season_id = $1) x WHERE user_id = $2`, [season.id, userId]);
      out[userId].after = after || { pos: null, points: 0 };
      const u = await t.one('SELECT coins FROM users WHERE id = $1', [userId]);
      out[userId].coins = u.coins;
    }
    return out;
  });
}

export async function matchHistory(db, userId, limit = 20) {
  const rows = await db.many(
    `SELECT m.id, m.mode, m.p0, m.p1, m.hero0, m.hero1, m.winner, m.reason, m.rounds, m.final_hp, m.started_at, m.ended_at,
            u0.username AS name0, u1.username AS name1, r.coins, r.result
       FROM matches m JOIN users u0 ON u0.id = m.p0 JOIN users u1 ON u1.id = m.p1
       LEFT JOIN match_rewards r ON r.match_id = m.id AND r.user_id = $1
      WHERE (m.p0 = $1 OR m.p1 = $1) AND m.ended_at IS NOT NULL
      ORDER BY m.ended_at DESC LIMIT $2`, [userId, limit]);
  return rows.map(r => {
    const me = r.p0 === userId ? 0 : 1;
    return {
      id: r.id, mode: r.mode, opponent: me === 0 ? r.name1 : r.name0, myHero: me === 0 ? r.hero0 : r.hero1,
      oppHero: me === 0 ? r.hero1 : r.hero0, result: r.result || (r.winner === null ? 'draw' : r.winner === me ? 'win' : 'loss'),
      reason: r.reason, rounds: r.rounds, coins: r.coins ?? 0, endedAt: r.ended_at,
      finalHp: r.final_hp ? (me === 0 ? r.final_hp : [r.final_hp[1], r.final_hp[0]]) : null,
    };
  });
}
