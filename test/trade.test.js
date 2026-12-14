// Repetidas: retratos (logro), desguace e intercambios.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { boot, testConfig, sleep } from './helpers.js';

let env;
before(async () => { env = await boot(testConfig()); });
after(async () => { await env.srv.close(); });
const give = (uid, card, qty) => env.srv.db.query(`INSERT INTO collection (user_id, card_id, qty) VALUES ($1,$2,$3)
  ON CONFLICT (user_id, card_id) DO UPDATE SET qty = EXCLUDED.qty`, [uid, card, qty]);

test('retrato: 10 copias a la vez lo desbloquean para siempre; sin él no se puede usar', async () => {
  const p = await env.player();
  assert.equal((await p.api('/me', { method: 'PUT', body: { avatar: 'card:c_mono' } })).status, 403);
  await give(p.userId, 'c_mono', 10);
  const me = await p.api('/me');
  assert.ok(me.portraits.includes('c_mono'));
  assert.equal((await p.api('/me', { method: 'PUT', body: { avatar: 'card:c_mono' } })).ok, true);
  await give(p.userId, 'c_mono', 2);
  assert.ok((await p.api('/me')).portraits.includes('c_mono'), 'se queda aunque bajen las copias');
  assert.equal((await p.api('/me')).profile.avatar, 'card:c_mono');
  p.close();
});

test('desguace: solo repetidas (no las del mazo activo) y paga según rareza', async () => {
  const p = await env.player();
  // El mazo inicial usa 2 copias de c_grumete; tiene 2. Le damos 5.
  await give(p.userId, 'c_grumete', 5);
  const sp = (await p.api('/spares')).spares;
  const deckCopies = (await p.api('/decks')).decks.find(d => d.active)?.cards.filter(c => c === 'c_grumete').length || 1;
  assert.equal(sp.c_grumete, 5 - Math.max(1, deckCopies));
  const coins0 = (await p.api('/me')).profile.coins;
  const r = await p.api('/scrap', { method: 'POST', body: { cardId: 'c_grumete', n: sp.c_grumete } });
  assert.equal(r.ok, true, r.error);
  assert.equal(r.coins, 10 * sp.c_grumete);
  assert.equal((await p.api('/me')).profile.coins, coins0 + r.coins);
  assert.equal((await p.api('/scrap', { method: 'POST', body: { cardId: 'c_grumete', n: 1 } })).ok, false, 'ya no quedan repetidas');
  assert.equal((await p.api('/scrap', { method: 'POST', body: { cardId: 't_esqueleto', n: 1 } })).ok, false);
  p.close();
});

test('intercambio: oferta, aviso, aceptar mueve cartas y desbloquea retratos; no se puede aceptar dos veces', async () => {
  const a = await env.player(), b = await env.player();
  await give(a.userId, 'c_rata', 4);
  await give(b.userId, 'c_tuerto', 12);
  await give(a.userId, 'c_tuerto', 8);
  // pedir más de lo que tiene el otro falla
  assert.equal((await a.api('/trades', { method: 'POST', body: { to: b.name, give: { c_rata: 3 }, want: { c_tuerto: 50 } } })).ok, false);
  const notice = b.wait('trade:update');
  const o = await a.api('/trades', { method: 'POST', body: { to: b.name, give: { c_rata: 3 }, want: { c_tuerto: 2 } } });
  assert.equal(o.ok, true, o.error);
  await notice;
  const list = (await b.api('/trades')).trades;
  assert.equal(list[0].fromName, a.name);
  assert.equal((await a.api(`/trades/${o.id}/accept`, { method: 'POST' })).ok, false, 'quien ofrece no puede aceptar');
  const [r1, r2] = await Promise.all([b.api(`/trades/${o.id}/accept`, { method: 'POST' }), b.api(`/trades/${o.id}/accept`, { method: 'POST' })]);
  assert.equal([r1, r2].filter(x => x.ok).length, 1, 'solo una aceptación');
  const ca = (await a.api('/collection')).collection, cb = (await b.api('/collection')).collection;
  assert.equal(ca.c_rata, 1); assert.equal(ca.c_tuerto, 10);
  assert.equal(cb.c_rata, 3); assert.equal(cb.c_tuerto, 10);
  assert.ok((await a.api('/me')).portraits.includes('c_tuerto'), 'a llega a 10 y desbloquea el retrato');
  // cancelar y rechazar
  const o2 = await a.api('/trades', { method: 'POST', body: { to: b.name, give: { c_tuerto: 1 }, want: { c_rata: 1 } } });
  assert.equal((await b.api(`/trades/${o2.id}/cancel`, { method: 'POST' })).ok, false);
  assert.equal((await a.api(`/trades/${o2.id}/cancel`, { method: 'POST' })).ok, true);
  const o3 = await a.api('/trades', { method: 'POST', body: { to: b.name, give: { c_tuerto: 1 }, want: { c_rata: 1 } } });
  assert.equal((await b.api(`/trades/${o3.id}/decline`, { method: 'POST' })).ok, true);
  assert.equal((await b.api(`/trades/${o3.id}/accept`, { method: 'POST' })).ok, false);
  assert.equal((await a.api('/trades', { method: 'POST', body: { to: a.name, give: { c_tuerto: 1 }, want: { c_tuerto: 1 } } })).ok, false);
  a.close(); b.close();
});
