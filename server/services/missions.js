// Misiones diarias y premio por entrar cada día.
import { randomInt } from 'node:crypto';
import { GAME_CONFIG } from '../../shared/config.js';
import { CREW_BY_ID } from '../../shared/bots.js';
import { HttpError } from '../errors.js';
import * as pass from './pass.js';

const MC = () => GAME_CONFIG.missions;
const TODAY = `(now() AT TIME ZONE 'Europe/Madrid')::date`;
const label = m => m.text.replace('{n}', m.n);

export async function today(db, userId) {
  let row = await db.one(`SELECT missions FROM daily_missions WHERE user_id = $1 AND day = ${TODAY}`, [userId]);
  if (!row) {
    const pool = [...MC().pool];
    const picked = [];
    while (picked.length < MC().perDay && pool.length) picked.push(pool.splice(randomInt(0, pool.length), 1)[0]);
    const missions = picked.map(m => ({ id: m.id, n: m.n, reward: m.reward, progress: 0, claimed: false }));
    await db.query(`INSERT INTO daily_missions (user_id, day, missions) VALUES ($1, ${TODAY}, $2) ON CONFLICT DO NOTHING`, [userId, JSON.stringify(missions)]);
    row = await db.one(`SELECT missions FROM daily_missions WHERE user_id = $1 AND day = ${TODAY}`, [userId]);
  }
  return row.missions.map(m => { const def = MC().pool.find(p => p.id === m.id); return { ...m, text: def ? label({ ...def, n: m.n }) : m.id, done: m.progress >= m.n }; });
}

// ev: { mode, won, crewId?, stats: { deployed, heroDmg, kills }, rounds }
export async function track(db, lobby, userId, ev) {
  if (!userId || typeof userId !== 'number') return;
  if ((ev.rounds || 0) < MC().minRounds) return;
  await pass.addXp(db, lobby, userId, ev.won ? GAME_CONFIG.pass.xp.win : GAME_CONFIG.pass.xp.play);
  const list = await today(db, userId);
  const add = {
    play: 1, win: ev.won ? 1 : 0, win_online: ev.won && ev.mode === 'public' ? 1 : 0,
    bot3: ev.won && ev.mode === 'bot' && (CREW_BY_ID[ev.crewId]?.stars || 0) >= 3 ? 1 : 0,
    deploy: ev.stats?.deployed || 0, hero_dmg: ev.stats?.heroDmg || 0, kills: ev.stats?.kills || 0,
  };
  let changed = false;
  const fresh = [];
  const next = list.map(m => {
    const inc = add[m.id] || 0;
    if (!inc || m.progress >= m.n) return m;
    changed = true;
    const progress = Math.min(m.n, m.progress + inc);
    if (progress >= m.n) fresh.push(m);
    return { ...m, progress };
  });
  if (!changed) return;
  await db.query(`UPDATE daily_missions SET missions = $2 WHERE user_id = $1 AND day = ${TODAY}`,
    [userId, JSON.stringify(next.map(({ id, n, reward, progress, claimed }) => ({ id, n, reward, progress, claimed })))]);
  for (const m of fresh) lobby?.send(userId, 'notice', { text: `✅ Misión completada: «${m.text}». ¡Recoge tus ${m.reward} doblones en Inicio!` });
  lobby?.send(userId, 'missions:update', {});
}

export async function claim(db, userId, idx, lobby) {
  await today(db, userId);
  return db.tx(async t => {
    const row = await t.one(`SELECT missions FROM daily_missions WHERE user_id = $1 AND day = ${TODAY} FOR UPDATE`, [userId]);
    const m = row?.missions?.[idx];
    if (!m) throw new HttpError(404, 'Esa misión no existe.');
    if (m.claimed) throw new HttpError(409, 'Ya la has recogido.');
    if (m.progress < m.n) throw new HttpError(400, 'Todavía no la has completado.');
    m.claimed = true;
    await t.query(`UPDATE daily_missions SET missions = $2 WHERE user_id = $1 AND day = ${TODAY}`, [userId, JSON.stringify(row.missions)]);
    const u = await t.one('UPDATE users SET coins = coins + $1 WHERE id = $2 RETURNING coins', [m.reward, userId]);
    await t.query(`INSERT INTO ledger (user_id, amount, reason, detail) VALUES ($1, $2, 'mision', $3)`, [userId, m.reward, JSON.stringify({ mission: m.id })]);
    return { coins: u.coins, reward: m.reward };
  }).then(async r => { await pass.addXp(db, lobby, userId, GAME_CONFIG.pass.xp.mission); return r; });
}

// Premio por entrar: racha de días seguidos.
export async function streakInfo(db, userId) {
  const r = await db.one(`SELECT streak, last_claim_day, last_claim_day = ${TODAY} AS today, last_claim_day = ${TODAY} - 1 AS yesterday FROM users WHERE id = $1`, [userId]);
  const S = MC().streak;
  const cont = r?.today || r?.yesterday;
  const current = cont ? r.streak : 0;              // días seguidos ya cobrados
  const nextDay = r?.today ? current : current + 1; // el día que tocaría cobrar
  return { claimedToday: !!r?.today, streak: current, nextDay, reward: S[(nextDay - 1) % S.length], table: S };
}
export async function claimStreak(db, userId) {
  return db.tx(async t => {
    const r = await t.one(`SELECT streak, last_claim_day = ${TODAY} AS today, last_claim_day = ${TODAY} - 1 AS yesterday FROM users WHERE id = $1 FOR UPDATE`, [userId]);
    if (r.today) throw new HttpError(409, 'Ya has recogido el premio de hoy. ¡Vuelve mañana!');
    const day = r.yesterday ? r.streak + 1 : 1;
    const S = MC().streak, reward = S[(day - 1) % S.length];
    const u = await t.one(`UPDATE users SET streak = $2, last_claim_day = ${TODAY}, coins = coins + $3 WHERE id = $1 RETURNING coins`, [userId, day, reward]);
    await t.query(`INSERT INTO ledger (user_id, amount, reason, detail) VALUES ($1, $2, 'racha_diaria', $3)`, [userId, reward, JSON.stringify({ day })]);
    return { coins: u.coins, reward, day };
  });
}
