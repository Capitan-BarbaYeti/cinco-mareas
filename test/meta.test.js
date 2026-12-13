import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { boot, testConfig } from './helpers.js';
import { startServer } from '../server/index.js';
import { TEST_DB } from './helpers.js';

let env;
before(async () => { env = await boot(testConfig()); });
after(async () => { await env.srv.close(); });

test('registro, inicio de sesión y errores comprensibles', async () => {
  const bad = await env.api('/register', { method: 'POST', body: { username: 'a', password: '123' } });
  assert.equal(bad.ok, false); assert.equal(bad.status, 400);
  const p = await env.player('Barbanegra_1');
  const dup = await env.api('/register', { method: 'POST', body: { username: 'barbanegra_1', password: 'otra123456' } });
  assert.equal(dup.status, 409);
  const wrong = await env.api('/login', { method: 'POST', body: { username: 'Barbanegra_1', password: 'mala' } });
  assert.equal(wrong.status, 401);
  const ok = await env.api('/login', { method: 'POST', body: { username: 'BARBANEGRA_1', password: 'secreto123' } });
  assert.equal(ok.ok, true);
  assert.equal((await env.api('/me')).status, 401, 'sin token');
  const me = await p.api('/me');
  assert.equal(me.profile.coins, 300);
  assert.equal(me.season.name, 'Temporada 1');
  p.close();
});

test('mazos: no se pueden guardar cartas no poseídas ni activar mazos inválidos', async () => {
  const p = await env.player();
  const decks = await p.api('/decks');
  assert.equal(decks.decks.length, 1); assert.equal(decks.decks[0].valid, true);
  const bad = await p.api('/decks', { method: 'POST', body: { name: 'Trampa', cards: ['c_galeon'] } });
  assert.equal(bad.ok, false);
  const fake = await p.api('/decks', { method: 'POST', body: { name: 'Trampa', cards: ['c_inventada'] } });
  assert.equal(fake.ok, false);
  const draft = await p.api('/decks', { method: 'POST', body: { name: 'Borrador', cards: ['c_grumete'] } });
  assert.equal(draft.ok, true);
  assert.equal((await p.api(`/decks/${draft.id}/activate`, { method: 'POST' })).ok, false);
  assert.equal((await p.api(`/decks/${decks.decks[0].id}`, { method: 'DELETE' })).ok, false, 'no se borra el activo');
  assert.equal((await p.api(`/decks/${draft.id}`, { method: 'DELETE' })).ok, true);
  p.close();
});

test('tienda: cofres, cartas fijas, saldo y sin gastar dos veces', async () => {
  const p = await env.player();
  const notSold = await p.api('/shop/buy', { method: 'POST', body: { kind: 'card', itemId: 'c_galeon' } });
  assert.equal(notSold.ok, false); assert.match(notSold.error, /cofres/);
  const poor = await p.api('/shop/buy', { method: 'POST', body: { kind: 'chest', itemId: 'chest_naufrago' } });
  assert.equal(poor.ok, false); assert.match(poor.error, /suficientes/);
  const shop = (await p.api('/shop')).shop;
  assert.deepEqual(shop.cards.map(c => c.id), ['c_tuerto', 'c_cangrejo', 'c_contramaestre', 'c_arponero']);
  assert.equal(shop.chests.length, 3);
  // Tres compras simultáneas de 150 con 300 doblones: solo dos pueden salir bien.
  const rs = await Promise.all([
    p.api('/shop/buy', { method: 'POST', body: { kind: 'chest', itemId: 'chest_normal' } }),
    p.api('/shop/buy', { method: 'POST', body: { kind: 'chest', itemId: 'chest_normal' } }),
    p.api('/shop/buy', { method: 'POST', body: { kind: 'card', itemId: 'c_contramaestre' } }),
  ]);
  assert.equal(rs.filter(r => r.ok).length, 2);
  const me = await p.api('/me');
  assert.equal(me.profile.coins, 0);
  const col = await p.api('/collection');
  const total = Object.values(col.collection).reduce((a, b) => a + b, 0);
  const gained = rs.filter(r => r.ok).reduce((a, r) => a + r.granted.length, 0);
  assert.equal(total, 17 + gained);
  assert.equal((await p.api('/shop/buy', { method: 'POST', body: { kind: 'hero', itemId: 'h_barbaferro' } })).ok, false, 'héroe gratuito no se compra');
  assert.equal((await p.api('/shop/buy', { method: 'POST', body: { kind: 'coins', itemId: 'x' } })).ok, false);
  assert.equal((await p.api('/me', { method: 'PUT', body: { heroId: 'h_brujula' } })).ok, false, 'héroe no poseído');
  p.close();
});

test('cofres: la garantía de rareza siempre se cumple', async () => {
  const { rollChest } = await import('../server/services/shop.js');
  const { GAME_CONFIG } = await import('../shared/config.js');
  const order = ['comun', 'rara', 'epica', 'legendaria'];
  for (const chest of GAME_CONFIG.economy.chests) {
    for (let i = 0; i < 400; i++) {
      const cards = rollChest(chest);
      assert.equal(cards.length, chest.size);
      if (chest.guarantee) assert.ok(cards.some(c => order.indexOf(c.rarity) >= order.indexOf(chest.guarantee)), chest.id);
    }
  }
});

test('temporada: recompensas por puntos sin cobrar dos veces; multiplicadores de eventos', async () => {
  const p = await env.player();
  assert.equal((await p.api('/season/claim', { method: 'POST', body: { tier: 0 } })).ok, false, 'sin puntos');
  const s = await p.api('/season');
  await env.srv.db.query('INSERT INTO season_stats (season_id, user_id, points, wins) VALUES ($1, $2, 3, 1)', [s.season.id, p.userId]);
  const c1 = await p.api('/season/claim', { method: 'POST', body: { tier: 0 } });
  assert.equal(c1.ok, true); assert.equal(c1.coins, 350);
  assert.equal((await p.api('/season/claim', { method: 'POST', body: { tier: 0 } })).ok, false);
  await env.srv.db.query(`INSERT INTO game_events (name, multiplier, starts_at, ends_at) VALUES ('Prueba x2', 2, now() - interval '1 h', now() + interval '1 h')`);
  const { activeMultipliers } = await import('../server/services/seasons.js');
  assert.deepEqual(await activeMultipliers(env.srv.db), [{ name: 'Prueba x2', value: 2 }]);
  await env.srv.db.query('DELETE FROM game_events');
  p.close();
});

test('persistencia: los datos sobreviven a reiniciar el servidor', async () => {
  const p = await env.player('Persistente');
  await p.api('/shop/buy', { method: 'POST', body: { kind: 'card', itemId: 'c_tuerto' } });
  p.close();
  const srv2 = await startServer({ port: 0, databaseUrl: TEST_DB, quiet: true });
  const r = await fetch(`http://localhost:${srv2.port}/api/login`, { method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ username: 'Persistente', password: 'secreto123' }) }).then(r => r.json());
  const me = await fetch(`http://localhost:${srv2.port}/api/me`, { headers: { authorization: 'Bearer ' + r.token } }).then(r => r.json());
  assert.equal(me.profile.coins, 240);
  await srv2.close();
});
