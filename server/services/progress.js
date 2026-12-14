// Recompensas de las batallas contra bots y de las invitaciones a amigos.
import { randomBytes } from 'node:crypto';
import { GAME_CONFIG } from '../../shared/config.js';
import { CREW_BY_ID } from '../../shared/bots.js';
import { HttpError } from '../errors.js';
import { activeMultipliers } from './seasons.js';

// ---------- Bots ----------
export async function botRewardsToday(db, userId) {
  const r = await db.one(`SELECT count(*)::int AS n FROM bot_matches WHERE user_id = $1 AND coins > 0
    AND ended_at > date_trunc('day', now() AT TIME ZONE 'Europe/Madrid') AT TIME ZONE 'Europe/Madrid'`, [userId]);
  return r.n;
}

export async function startBotRecord(db, matchId, userId, crewId) {
  await db.query('INSERT INTO bot_matches (id, user_id, crew_id) VALUES ($1, $2, $3)', [matchId, userId, crewId]);
}

// result: 'win' | 'draw' | 'loss'. Concede doblones una sola vez por partida.
export async function recordBotMatch(db, { id, userId, crewId, result, reason, rounds }) {
  const cfg = GAME_CONFIG.bots;
  const base = cfg.rewards[crewId] || 0;
  // Los eventos (x2, etc.) multiplican los doblones de los bots igual que en las partidas online.
  const mults = (await activeMultipliers(db)).filter(m => typeof m.value === 'number' && m.value > 0);
  const total = mults.reduce((a, m) => a * m.value, 1);
  return db.tx(async t => {
    const row = await t.one('UPDATE bot_matches SET result = $2, reason = $3, rounds = $4, ended_at = now() WHERE id = $1 AND ended_at IS NULL RETURNING id',
      [id, result, reason, rounds]);
    if (!row) return { coins: 0, formula: 'Ya registrada.', limitReached: false };
    const today = (await t.one(`SELECT count(*)::int AS n FROM bot_matches WHERE user_id = $1 AND coins > 0
      AND ended_at > date_trunc('day', now() AT TIME ZONE 'Europe/Madrid') AT TIME ZONE 'Europe/Madrid'`, [userId])).n;
    const factor = result === 'win' ? 1 : result === 'draw' ? GAME_CONFIG.rewards.drawFactor : 0;
    let coins = Math.round(base * factor * total);
    const limitReached = coins > 0 && today >= cfg.dailyRewardedWins;
    if (limitReached) coins = 0;
    let formula = `${base} (${CREW_BY_ID[crewId]?.name || crewId}) × ${factor} (${result === 'win' ? 'victoria' : result === 'draw' ? 'empate' : 'derrota'})` +
      (factor > 0 ? mults.map(m => ` × ${m.value} (${m.name})`).join('') : '') + ` = ${Math.round(base * factor * total)}`;
    if (limitReached) formula = `Ya has cobrado ${cfg.dailyRewardedWins} batallas contra bots hoy: esta es de práctica. Mañana vuelven los premios.`;
    if (coins > 0) {
      await t.query('UPDATE bot_matches SET coins = $2 WHERE id = $1', [id, coins]);
      await t.query('UPDATE users SET coins = coins + $1 WHERE id = $2', [coins, userId]);
      await t.query(`INSERT INTO ledger (user_id, amount, reason, detail) VALUES ($1, $2, 'bot', $3)`, [userId, coins, JSON.stringify({ match: id, crew: crewId, result })]);
    }
    const total2 = (await t.one('SELECT coins FROM users WHERE id = $1', [userId])).coins;
    return { coins, formula, limitReached, totalCoins: total2, multipliers: factor > 0 ? mults : [], remainingToday: Math.max(0, cfg.dailyRewardedWins - today - (coins > 0 ? 1 : 0)) };
  });
}

// ---------- Invitaciones ----------
export async function ensureRefCode(db, userId) {
  const u = await db.one('SELECT ref_code FROM users WHERE id = $1', [userId]);
  if (u?.ref_code) return u.ref_code;
  for (let i = 0; i < 5; i++) {
    const code = randomBytes(5).toString('base64url').replace(/[-_]/g, 'x').slice(0, 7).toUpperCase();
    try {
      const r = await db.one('UPDATE users SET ref_code = $2 WHERE id = $1 AND ref_code IS NULL RETURNING ref_code', [userId, code]);
      if (r) return r.ref_code;
      return (await db.one('SELECT ref_code FROM users WHERE id = $1', [userId])).ref_code;
    } catch { /* código repetido: probar otro */ }
  }
  throw new HttpError(500, 'No se pudo crear tu enlace. Inténtalo más tarde.');
}

// Se llama al crear la cuenta (dentro de su transacción).
export async function attachReferrer(t, newUserId, refCode) {
  const code = String(refCode || '').trim().toUpperCase();
  if (!/^[A-Z0-9]{4,12}$/.test(code)) return;
  const ref = await t.one('SELECT id FROM users WHERE ref_code = $1', [code]);
  if (ref && ref.id !== newUserId) await t.query('UPDATE users SET referred_by = $1 WHERE id = $2', [ref.id, newUserId]);
}

export async function referralStats(db, userId) {
  const r = await db.one(`SELECT count(*)::int AS invited, count(referral_paid_at)::int AS rewarded FROM users WHERE referred_by = $1`, [userId]);
  return { ...r, reward: GAME_CONFIG.referral.reward, earned: r.rewarded * GAME_CONFIG.referral.reward };
}

// Comprueba si el jugador ya cumple el requisito y, si es así, paga UNA vez a quien le invitó.
export async function checkReferral(db, userId) {
  const cfg = GAME_CONFIG.referral;
  const u = await db.one('SELECT referred_by, referral_paid_at, username FROM users WHERE id = $1', [userId]);
  if (!u?.referred_by || u.referral_paid_at) return null;
  const comp = (await db.one(`SELECT count(*)::int AS n FROM matches WHERE mode = 'public' AND ended_at IS NOT NULL
    AND rounds >= $2 AND reason <> 'server_restart' AND (p0 = $1 OR p1 = $1)`, [userId, cfg.minRounds])).n;
  const bots = (await db.one('SELECT count(*)::int AS n FROM bot_matches WHERE user_id = $1 AND ended_at IS NOT NULL AND rounds >= $2', [userId, cfg.minRounds])).n;
  if (comp < cfg.competitiveMatches && bots < cfg.botMatches) return null;
  return db.tx(async t => {
    const mark = await t.one('UPDATE users SET referral_paid_at = now() WHERE id = $1 AND referral_paid_at IS NULL RETURNING referred_by', [userId]);
    if (!mark) return null;
    const already = (await t.one('SELECT count(*)::int AS n FROM users WHERE referred_by = $1 AND referral_paid_at IS NOT NULL AND id <> $2', [mark.referred_by, userId])).n;
    if (already >= cfg.maxRewarded) return { referrerId: mark.referred_by, coins: 0, name: u.username };
    await t.query('UPDATE users SET coins = coins + $1 WHERE id = $2', [cfg.reward, mark.referred_by]);
    await t.query(`INSERT INTO ledger (user_id, amount, reason, detail) VALUES ($1, $2, 'invitacion', $3)`,
      [mark.referred_by, cfg.reward, JSON.stringify({ invited: userId })]);
    return { referrerId: mark.referred_by, coins: cfg.reward, name: u.username };
  });
}
