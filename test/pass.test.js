// Pase de temporada.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { boot, testConfig } from './helpers.js';
import * as pass from '../server/services/pass.js';
import * as missions from '../server/services/missions.js';
import { GAME_CONFIG } from '../shared/config.js';

let env;
before(async () => { env = await boot(testConfig()); });
after(async () => { await env.srv.close(); });

test('experiencia por partidas y misiones; premios por nivel una sola vez; piezas exclusivas', async () => {
  const p = await env.player();
  let info = (await p.api('/pass')).pass;
  assert.equal(info.level, 0); assert.equal(info.rewards.length, 30);
  assert.equal((await p.api('/pass/claim', { method: 'POST', body: { level: 1 } })).status, 400, 'nivel no alcanzado');
  await missions.track(env.srv.db, env.srv.lobby, p.userId, { mode: 'bot', won: true, rounds: 3, stats: {} });
  await missions.track(env.srv.db, env.srv.lobby, p.userId, { mode: 'bot', won: false, rounds: 1, stats: {} });
  info = (await p.api('/pass')).pass;
  assert.equal(info.xp, GAME_CONFIG.pass.xp.win, 'las de 1 ronda no cuentan');
  // Llegar al nivel 10
  await pass.addXp(env.srv.db, null, p.userId, 1000 - info.xp);
  info = (await p.api('/pass')).pass;
  assert.equal(info.level, 10); assert.equal(info.claimable, 10);
  assert.ok((await p.api('/me')).notifications.some(n => n.kind === 'pass'));
  const c0 = (await p.api('/me')).profile.coins;
  const r1 = await p.api('/pass/claim', { method: 'POST', body: { level: 1 } });
  assert.equal(r1.coins, c0 + 50);
  assert.equal((await p.api('/pass/claim', { method: 'POST', body: { level: 1 } })).status, 409);
  const r2 = await p.api('/pass/claim', { method: 'POST', body: { level: 2 } });
  assert.equal(r2.gifts.length, 1, 'el cofre llega como regalo');
  assert.equal((await p.api('/me')).gifts.length, 1);
  // pieza exclusiva: antes no se puede poner
  assert.equal((await p.api('/me', { method: 'PUT', body: { look: { sombrero: 'panuelo_marea' } } })).status, 403);
  assert.equal((await p.api('/shop/buy', { method: 'POST', body: { kind: 'pirate', itemId: 'sombrero:panuelo_marea' } })).ok, false, 'no se vende');
  await p.api('/pass/claim', { method: 'POST', body: { level: 4 } });
  assert.equal((await p.api('/me', { method: 'PUT', body: { look: { sombrero: 'panuelo_marea' } } })).ok, true);
  await p.api('/pass/claim', { method: 'POST', body: { level: 10 } });
  assert.equal((await p.api('/me', { method: 'PUT', body: { cardBack: 'back_marea' } })).ok, true, 'dorso exclusivo');
  assert.ok(!(await p.api('/shop')).shop.cosmetics.some(c => c.id === 'back_marea'), 'el dorso del pase no está en la tienda');
  p.close();
});
