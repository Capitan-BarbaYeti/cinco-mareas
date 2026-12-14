// Misiones diarias y racha de días seguidos.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { boot, testConfig, sleep } from './helpers.js';
import * as missions from '../server/services/missions.js';

let env;
before(async () => { env = await boot(testConfig()); });
after(async () => { await env.srv.close(); });

test('misiones: 3 al día, cuentan las partidas, se recogen una sola vez', async () => {
  const p = await env.player();
  const me = await p.api('/me');
  assert.equal(me.daily.missions.length, 3);
  // Forzamos misiones conocidas
  await env.srv.db.query(`UPDATE daily_missions SET missions = $2 WHERE user_id = $1`, [p.userId,
    JSON.stringify([{ id: 'play', n: 2, reward: 40, progress: 0, claimed: false }, { id: 'deploy', n: 3, reward: 40, progress: 0, claimed: false }, { id: 'win', n: 1, reward: 60, progress: 0, claimed: false }])]);
  await missions.track(env.srv.db, env.srv.lobby, p.userId, { mode: 'bot', won: false, rounds: 1, stats: { deployed: 5 } });
  assert.equal((await p.api('/me')).daily.missions[0].progress, 0, 'menos de 2 rondas no cuenta');
  // Partida real contra un bot: no coloco nada y el bot gana en varias rondas
  const r = await p.emit('bot:start', { crewId: 'bot_galeon' });
  const matchId = r.matchId;
  (async () => { for (;;) { const s = await p.wait('match:state', x => x.matchId === matchId && x.phase === 'prep' && !x.me.confirmed, 20000).catch(() => null); if (!s) return; await p.emit('match:confirm', { matchId, placements: [] }); } })();
  const over = await p.wait('match:over', o => o.matchId === matchId, 90000);
  assert.ok(over.rounds >= 2);
  await sleep(300);
  let d = (await p.api('/me')).daily.missions;
  assert.equal(d[0].progress, 1, 'cuenta la partida');
  assert.equal(d[2].progress, 0, 'perder no cuenta como victoria');
  assert.equal((await p.api('/missions/0/claim', { method: 'POST' })).status, 400, 'aún no completada');
  await missions.track(env.srv.db, env.srv.lobby, p.userId, { mode: 'public', won: true, rounds: 3, stats: { deployed: 4 } });
  d = (await p.api('/me')).daily.missions;
  assert.equal(d[0].done, true); assert.equal(d[1].progress, 3); assert.equal(d[2].done, true);
  const c0 = (await p.api('/me')).profile.coins;
  assert.equal((await p.api('/missions/0/claim', { method: 'POST' })).reward, 40);
  assert.equal((await p.api('/missions/0/claim', { method: 'POST' })).status, 409);
  assert.equal((await p.api('/me')).profile.coins, c0 + 40);
  p.close();
});

test('racha: una vez al día, sube si vienes seguido y vuelve a 1 si fallas', async () => {
  const p = await env.player();
  const s = (await p.api('/me')).daily.streak;
  assert.equal(s.claimedToday, false); assert.equal(s.reward, 20);
  assert.equal((await p.api('/streak/claim', { method: 'POST' })).day, 1);
  assert.equal((await p.api('/streak/claim', { method: 'POST' })).status, 409);
  // simular que ayer fue el día 3
  await env.srv.db.query(`UPDATE users SET streak = 3, last_claim_day = (now() AT TIME ZONE 'Europe/Madrid')::date - 1 WHERE id = $1`, [p.userId]);
  assert.equal((await p.api('/me')).daily.streak.reward, 50);
  assert.equal((await p.api('/streak/claim', { method: 'POST' })).day, 4);
  await env.srv.db.query(`UPDATE users SET streak = 5, last_claim_day = (now() AT TIME ZONE 'Europe/Madrid')::date - 3 WHERE id = $1`, [p.userId]);
  const r = await p.api('/streak/claim', { method: 'POST' });
  assert.equal(r.day, 1); assert.equal(r.reward, 20);
  p.close();
});
