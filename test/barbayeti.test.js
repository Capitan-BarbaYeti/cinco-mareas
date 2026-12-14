// Capitán BarbaYeti: forma espectral, sus habilidades y el requisito para conseguirlo.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { resolveCombat } from '../shared/combat.js';
import { CARDS, CARD_BY_ID } from '../shared/cards.js';
import { GAME_CONFIG } from '../shared/config.js';
import { ARENAS, CARD_ARENA } from '../shared/arenas.js';
import { rollChest } from '../server/services/shop.js';
import { boot, testConfig } from './helpers.js';

let n = 0;
const U = (cardId, over = {}) => { const c = CARD_BY_ID[cardId]; return { uid: 'b' + (++n), cardId, atk: c.atk, hp: c.hp, maxHp: c.hp, bff: c.bff, abilities: c.abilities, ...over }; };
const board = l => Array.from({ length: 5 }, (_, i) => l[i] || []);
const run = (a, b, rng = () => 0.1) => resolveCombat([{ heroHp: 30, maxHp: 30, lanes: board(a) }, { heroHp: 30, maxHp: 30, lanes: board(b) }], GAME_CONFIG, rng);
const find = (res, side, uid) => res.sides[side].lanes.flat().find(u => u.uid === uid);

test('la carta: coste 6, legendaria, en la arena 10; la espectral no es coleccionable', () => {
  const c = CARD_BY_ID.c_barbayeti;
  assert.equal(c.cost, 6); assert.equal(c.rarity, 'legendaria');
  assert.equal(CARD_ARENA.c_barbayeti, 10); assert.ok(ARENAS[9].cards.includes('c_barbayeti'));
  assert.ok(CARD_BY_ID.t_barbayeti_espectral.token);
  assert.ok(!CARDS.some(x => x.id === 't_barbayeti_espectral'));
});

test('al morir vuelve en forma espectral con el mismo ataque y toda su vida', () => {
  const by = U('c_barbayeti', { atk: 7, hp: 6, maxHp: 8 }); // con mejoras
  const res = run({ 2: [by] }, { 2: [U('c_leviatan', { atk: 20 })] });
  const ev = res.events.find(e => e.t === 'transform' && e.ghost);
  assert.ok(ev, 'se transforma');
  assert.ok(!res.events.some(e => e.t === 'death' && e.uid === by.uid), 'no muere');
  const g = find(res, 0, by.uid);
  assert.equal(g.cardId, 't_barbayeti_espectral');
  assert.equal(g.atk, 7); assert.equal(g.maxHp, 8);
  // La forma espectral ya no vuelve: si muere otra vez, muere.
  const res2 = run({ 2: [{ ...g }] }, { 2: [U('c_leviatan', { atk: 30 })] });
  assert.ok(res2.events.some(e => e.t === 'death' && e.uid === g.uid));
});

test('espectral: golpea dos veces adelante, una vez a cada lado y el sobrante pasa al de detrás', () => {
  const g = U('t_barbayeti_espectral', { atk: 4, hp: 30, maxHp: 30 });
  const front = U('c_marinero', { atk: 0, hp: 1, maxHp: 1, abilities: [] }), behind = U('c_marinero', { atk: 0, hp: 20, maxHp: 20, abilities: [] });
  const left = U('c_marinero', { atk: 0, hp: 20, maxHp: 20, abilities: [] }), right = U('c_marinero', { atk: 0, hp: 20, maxHp: 20, abilities: [] });
  const res = run({ 2: [g] }, { 1: [left], 2: [front, behind], 3: [right] });
  const hits = res.events.filter(e => e.t === 'hit' && e.src === g.uid);
  assert.equal(hits.filter(e => e.target === left.uid).length, 1, 'izquierda una vez');
  assert.equal(hits.filter(e => e.target === right.uid).length, 1, 'derecha una vez');
  assert.equal(find(res, 1, left.uid).hp, 16);
  // 1º golpe: mata al de delante (1) y 3 de sobra al de detrás; 2º golpe: 4 al de detrás.
  assert.equal(find(res, 1, behind.uid).hp, 20 - 3 - 4);
});

test('espectral: inmune a Red y Veneno, y nadie lo puede mover', () => {
  const g = U('t_barbayeti_espectral', { atk: 1, hp: 30, maxHp: 30 });
  const res = run({ 2: [g] }, { 2: [U('c_pescadora', { atk: 1 }), U('c_rata')] });
  const me = find(res, 0, g.uid);
  assert.ok(!me.stunned, 'sin red'); assert.ok(!me.poison, 'sin veneno');
  assert.ok(!res.events.some(e => e.t === 'stunned'));
  const g2 = U('t_barbayeti_espectral', { atk: 0, hp: 30, maxHp: 30 });
  const res2 = run({ 3: [g2] }, { 2: [U('c_garfista', { isNew: true })] });
  assert.ok(!res2.events.some(e => e.t === 'pull' && e.target === g2.uid));
  assert.equal(res2.sides[0].lanes.findIndex(l => l.some(u => u.uid === g2.uid)), 3);
});

test('sin requisito no sale en cofres; con requisito sí puede salir', () => {
  const b = GAME_CONFIG.economy.chests.find(c => c.id === 'chest_barbayeti');
  for (let i = 0; i < 3000; i++) for (const c of rollChest(b, 10, false)) assert.notEqual(c.id, 'c_barbayeti');
  let got = 0;
  for (let i = 0; i < 3000; i++) for (const c of rollChest(b, 10, true)) if (c.id === 'c_barbayeti') got++;
  assert.ok(got > 0);
  for (let i = 0; i < 1000; i++) for (const c of rollChest(b, 9, true)) assert.notEqual(c.id, 'c_barbayeti', 'arena 9 no');
});

let env;
before(async () => { env = await boot(testConfig()); });
after(async () => { await env.srv.close(); });

test('intercambio: solo lo recibe quien está en la arena 10 y es Capitán', async () => {
  const a = await env.player(), b = await env.player();
  await env.srv.db.query(`INSERT INTO collection (user_id, card_id, qty) VALUES ($1, 'c_barbayeti', 3)`, [a.userId]);
  await env.srv.db.query(`INSERT INTO collection (user_id, card_id, qty) VALUES ($1, 'c_rata', 3) ON CONFLICT (user_id, card_id) DO UPDATE SET qty = 3`, [b.userId]);
  await env.srv.db.query('UPDATE users SET coins = 100000 WHERE id = ANY($1)', [[a.userId, b.userId]]);
  const no = await a.api('/trades', { method: 'POST', body: { to: b.name, give: { c_barbayeti: 1 }, want: { c_rata: 1 } } });
  assert.equal(no.status, 403, no.error);
  const me = await b.api('/me');
  await env.srv.db.query('UPDATE users SET arena = 10, trophies = 3200 WHERE id = ANY($1)', [[a.userId, b.userId]]);
  await env.srv.db.query(`INSERT INTO season_stats (user_id, season_id, points) VALUES ($1, $2, 140)`, [b.userId, me.season.id]);
  const ok = await a.api('/trades', { method: 'POST', body: { to: b.name, give: { c_barbayeti: 1 }, want: { c_rata: 1 } } });
  assert.equal(ok.ok, true, ok.error);
  a.close(); b.close();
});
