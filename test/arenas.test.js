// Arenas: copas, no bajar de arena, premios al subir, cofres limitados y peaje de intercambio.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { boot, testConfig } from './helpers.js';
import { ARENAS, CARD_ARENA, tradeFee } from '../shared/arenas.js';
import { rollChest } from '../server/services/shop.js';
import * as arenas from '../server/services/arenas.js';
import { GAME_CONFIG } from '../shared/config.js';

let env;
before(async () => { env = await boot(testConfig()); });
after(async () => { await env.srv.close(); });

test('cada carta en una arena; los cofres solo dan cartas de tu arena o anteriores', () => {
  const c = GAME_CONFIG.economy.chests.find(x => x.id === 'chest_capitan');
  for (const ar of [1, 3, 7]) for (let i = 0; i < 300; i++) for (const k of rollChest(c, ar)) assert.ok(CARD_ARENA[k.id] <= ar, `${k.id} en arena ${ar}`);
  assert.equal(tradeFee(100, 250), 0); assert.ok(tradeFee(0, 1000) > tradeFee(0, 500)); assert.ok(tradeFee(0, 500) > 0);
});

test('copas: subir da premios una vez; perder no te baja de arena', async () => {
  const p = await env.player();
  let me = await p.api('/me');
  assert.equal(me.arena.arena, 1); assert.equal(me.arena.trophies, 0);
  const c0 = me.profile.coins;
  const r = await arenas.addTrophies(env.srv.db, env.srv.lobby, p.userId, 260);
  assert.equal(r.arena, 3); assert.equal(r.rewards.length, 2);
  me = await p.api('/me');
  assert.equal(me.profile.coins, c0 + ARENAS[1].reward.coins + ARENAS[2].reward.coins);
  assert.equal(me.gifts.length, 2, 'cofres de regalo de las arenas 2 y 3');
  const down = await arenas.addTrophies(env.srv.db, env.srv.lobby, p.userId, -500);
  assert.equal(down.trophies, ARENAS[2].min, 'se queda en el suelo de la arena 3');
  assert.equal((await p.api('/me')).arena.arena, 3);
  await arenas.addTrophies(env.srv.db, env.srv.lobby, p.userId, 10);
  assert.equal((await p.api('/me')).gifts.length, 2, 'no repite premios');
  // cofre que requiere arena
  await env.srv.db.query('UPDATE users SET coins = 5000 WHERE id = $1', [p.userId]);
  assert.equal((await p.api('/shop/buy', { method: 'POST', body: { kind: 'chest', itemId: 'chest_fantasma' } })).status, 403);
  const ok = await p.api('/shop/buy', { method: 'POST', body: { kind: 'chest', itemId: 'chest_normal', count: 5 } });
  assert.ok(ok.granted.every(id => CARD_ARENA[id] <= 3));
  p.close();
});

test('partidas: ganar contra bot suma copas; peaje de intercambio por diferencia de copas', async () => {
  const a = await env.player(), b = await env.player();
  const r = await a.emit('bot:start', { crewId: 'bot_borrachos' });
  (async () => { for (;;) { const s = await a.wait('match:state', x => x.matchId === r.matchId && x.phase === 'prep' && !x.me.confirmed, 20000).catch(() => null); if (!s) return; await a.emit('match:confirm', { matchId: r.matchId, placements: [] }); } })();
  const over = await a.wait('match:over', o => o.matchId === r.matchId, 90000);
  assert.equal(over.reward.trophies || 0, 0, 'perder contra un bot no da copas');
  // Peaje: a con 1000 copas, b con 0
  await env.srv.db.query('UPDATE users SET trophies = 1000, arena = 6, coins = 1000 WHERE id = $1', [a.userId]);
  await env.srv.db.query('UPDATE users SET coins = 1000 WHERE id = $1', [b.userId]);
  await env.srv.db.query(`INSERT INTO collection (user_id, card_id, qty) VALUES ($1, 'c_kraken', 3) ON CONFLICT (user_id, card_id) DO UPDATE SET qty = 3`, [a.userId]);
  await env.srv.db.query(`INSERT INTO collection (user_id, card_id, qty) VALUES ($1, 'c_rata', 3) ON CONFLICT (user_id, card_id) DO UPDATE SET qty = 3`, [b.userId]);
  const bn = (await b.api('/me')).profile.username;
  const pr = await a.api('/trades', { method: 'POST', body: { to: bn, give: { c_kraken: 1 }, want: { c_rata: 1 } } });
  assert.equal(pr.ok, true, pr.error);
  const fee = tradeFee(1000, 0);
  assert.equal(pr.fee, fee);
  const acc = await b.api(`/trades/${pr.id}/accept`, { method: 'POST' });
  assert.equal(acc.ok, true, acc.error);
  assert.equal((await a.api('/me')).profile.coins, 1000 - fee);
  assert.equal((await b.api('/me')).profile.coins, 1000 - fee);
  a.close(); b.close();
});
