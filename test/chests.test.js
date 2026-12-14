// Cofres nuevos: Fantasmal, de Oro, de BarbaYeti, y abrir varios a la vez.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { boot, testConfig } from './helpers.js';
import { rollChest } from '../server/services/shop.js';
import { GAME_CONFIG } from '../shared/config.js';

const chest = id => GAME_CONFIG.economy.chests.find(c => c.id === id);

test('Fantasmal: solo cartas de su lista; BarbaYeti: 2 cartas, solo raras o legendarias (~50/50)', () => {
  const g = chest('chest_fantasma');
  for (let i = 0; i < 400; i++) for (const c of rollChest(g)) assert.ok(g.pool.includes(c.id), c.id);
  const b = chest('chest_barbayeti');
  let leg = 0, total = 0;
  for (let i = 0; i < 1000; i++) { const cs = rollChest(b); assert.equal(cs.length, 2); for (const c of cs) { assert.ok(['rara', 'legendaria'].includes(c.rarity)); total++; if (c.rarity === 'legendaria') leg++; } }
  assert.ok(leg / total > 0.44 && leg / total < 0.56, `legendarias ${leg}/${total}`);
});

let env;
before(async () => { env = await boot(testConfig()); });
after(async () => { await env.srv.close(); });

test('abrir varios cofres: cobra el total y da todas las cartas; sin dinero no deja', async () => {
  const p = await env.player();
  await env.srv.db.query('UPDATE users SET coins = 1000 WHERE id = $1', [p.userId]);
  const r = await p.api('/shop/buy', { method: 'POST', body: { kind: 'chest', itemId: 'chest_normal', count: 5 } });
  assert.equal(r.ok, true, r.error);
  assert.equal(r.opened.length, 5); assert.equal(r.granted.length, 15);
  assert.equal(r.coins, 1000 - 750);
  assert.equal((await p.api('/shop/buy', { method: 'POST', body: { kind: 'chest', itemId: 'chest_normal', count: 2 } })).ok, false, 'solo quedan 250');
  p.close();
});

test('Cofre de Oro: a veces devuelve exactamente su precio', async () => {
  const p = await env.player();
  await env.srv.db.query('UPDATE users SET coins = 200000 WHERE id = $1', [p.userId]);
  let refunds = 0, coins = 200000;
  for (let i = 0; i < 20; i++) {
    const r = await p.api('/shop/buy', { method: 'POST', body: { kind: 'chest', itemId: 'chest_oro', count: 10 } });
    for (const o of r.opened) if (o.refund) { assert.equal(o.refund, 170); refunds++; }
    assert.equal(r.coins, coins - 1700 + r.refund); coins = r.coins;
  }
  assert.ok(refunds > 2 && refunds < 30, `devoluciones ${refunds} de 200`);
  p.close();
});

test('cofres regalados: el admin los envía, salen en /me y se abren cuando quiere (una sola vez)', async () => {
  const adm = await env.player('almirantecofres');
  process.env.ADMIN_USERNAMES = adm.name;
  const p = await env.player();
  const notice = p.wait('notice', n => /regalado/.test(n.text));
  const s = await adm.api(`/admin/users/${p.userId}/chests`, { method: 'POST', body: { chestId: 'chest_barbayeti', count: 3, note: '¡Feliz Navidad!' } });
  assert.equal(s.ok, true, s.error);
  await notice;
  const no = await p.api(`/admin/users/${p.userId}/chests`, { method: 'POST', body: { chestId: 'chest_normal' } });
  assert.equal(no.status, 403, 'un jugador normal no puede regalar');
  let me = await p.api('/me');
  assert.equal(me.gifts.length, 3); assert.equal(me.gifts[0].note, '¡Feliz Navidad!');
  assert.ok(me.notifications.some(n => n.kind === 'gift'));
  const c0 = me.profile.coins;
  const r1 = await p.api('/gifts/open', { method: 'POST', body: { ids: [me.gifts[0].id] } });
  assert.equal(r1.opened.length, 1); assert.equal(r1.opened[0].granted.length, 2);
  assert.equal((await p.api('/gifts/open', { method: 'POST', body: { ids: [me.gifts[0].id] } })).status, 404, 'no se abre dos veces');
  const r2 = await p.api('/gifts/open', { method: 'POST', body: { chestId: 'chest_barbayeti' } });
  assert.equal(r2.opened.length, 2);
  me = await p.api('/me');
  assert.equal(me.gifts.length, 0); assert.equal(me.profile.coins, c0, 'gratis');
  adm.close(); p.close();
});
