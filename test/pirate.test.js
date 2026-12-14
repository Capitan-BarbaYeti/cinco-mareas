// Mi pirata: piezas gratis, compra de piezas, y piel fantasma por rango.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { boot, testConfig } from './helpers.js';

let env;
before(async () => { env = await boot(testConfig()); });
after(async () => { await env.srv.close(); });

test('pieles gratis; piezas de pago hay que comprarlas; la fantasma va por rango', async () => {
  const p = await env.player();
  await env.srv.db.query('UPDATE users SET coins = 1000 WHERE id = $1', [p.userId]);
  assert.equal((await p.api('/me', { method: 'PUT', body: { look: { piel: 'p7', cara: 'wide' } } })).ok, true);
  assert.equal((await p.api('/me')).profile.look.piel, 'p7');
  assert.equal((await p.api('/me', { method: 'PUT', body: { look: { mano: 'garfio' } } })).status, 403);
  const b = await p.api('/shop/buy', { method: 'POST', body: { kind: 'pirate', itemId: 'mano:garfio' } });
  assert.equal(b.ok, true, b.error); assert.equal(b.coins, 800);
  assert.equal((await p.api('/shop/buy', { method: 'POST', body: { kind: 'pirate', itemId: 'mano:garfio' } })).ok, false, 'no dos veces');
  assert.equal((await p.api('/shop/buy', { method: 'POST', body: { kind: 'pirate', itemId: 'piel:p3' } })).ok, false, 'las pieles no se venden');
  assert.equal((await p.api('/shop/buy', { method: 'POST', body: { kind: 'pirate', itemId: 'piel:fantasma' } })).ok, false, 'la fantasma no se vende');
  assert.equal((await p.api('/me', { method: 'PUT', body: { look: { piel: 'p7', mano: 'garfio' } } })).ok, true);
  assert.equal((await p.api('/me', { method: 'PUT', body: { look: { piel: 'fantasma' } } })).status, 403);
  // Llega a Capitán Pirata (210 puntos)
  const me = await p.api('/me');
  await env.srv.db.query(`INSERT INTO season_stats (user_id, season_id, points) VALUES ($1, $2, 220)
    ON CONFLICT (user_id, season_id) DO UPDATE SET points = 220`, [p.userId, me.season.id]);
  assert.ok((await p.api('/me')).profile.owned.includes('px:piel:fantasma'));
  assert.equal((await p.api('/me', { method: 'PUT', body: { look: { piel: 'fantasma', mano: 'garfio' } } })).ok, true);
  await env.srv.db.query('UPDATE season_stats SET points = 0 WHERE user_id = $1', [p.userId]);
  assert.ok((await p.api('/me')).profile.owned.includes('px:piel:fantasma'), 'se queda para siempre');
  p.close();
});
