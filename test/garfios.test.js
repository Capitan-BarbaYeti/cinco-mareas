// Expansión "Garfios y Galernas": Arrastrar, Empujar, Ancla y Petardo.
import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveCombat } from '../shared/combat.js';
import { CARD_BY_ID } from '../shared/cards.js';
import { GAME_CONFIG } from '../shared/config.js';

let n = 0;
const U = (cardId, over = {}) => { const c = CARD_BY_ID[cardId]; return { uid: 'g' + (++n), cardId, atk: c.atk, hp: c.hp, maxHp: c.hp, bff: c.bff, abilities: c.abilities, ...over }; };
const board = l => Array.from({ length: 5 }, (_, i) => l[i] || []);
const run = (a, b, rng = () => 0.1) => resolveCombat([{ heroHp: 20, maxHp: 20, lanes: board(a) }, { heroHp: 20, maxHp: 20, lanes: board(b) }], GAME_CONFIG, rng);
const laneOf = (res, side, uid) => res.sides[side].lanes.findIndex(l => l.some(u => u.uid === uid));

test('Arrastrar: si no hay nadie delante, trae al de delante de un carril vecino; con alguien delante, no hace nada', () => {
  const g = U('c_garfista', { isNew: true }), v = U('c_marinero');
  const res = run({ 2: [g] }, { 3: [v] });
  const ev = res.events.find(e => e.t === 'pull');
  assert.ok(ev); assert.equal(ev.target, v.uid); assert.equal(ev.from, 3); assert.equal(ev.lane, 2);
  assert.ok(res.events.findIndex(e => e.t === 'pull') < res.events.findIndex(e => e.t === 'hit'), 'antes del combate');
  // ya hay alguien delante
  const res2 = run({ 2: [U('c_garfista', { isNew: true })] }, { 2: [U('c_marinero')], 3: [U('c_marinero')] });
  assert.ok(!res2.events.some(e => e.t === 'pull'));
  // solo la ronda en que entra
  const res3 = run({ 2: [U('c_garfista')] }, { 3: [U('c_marinero')] });
  assert.ok(!res3.events.some(e => e.t === 'pull'));
});

test('Arrastrar: las cuatro cartas hacen distinto daño al llegar y el de detrás pasa delante', () => {
  const dmgs = ['c_garfista', 'c_pescalmas', 'c_remolino', 'c_abismo'].map(id => {
    const res = run({ 2: [U(id, { isNew: true })] }, { 1: [U('c_cangrejo', { abilities: [] }), U('c_grumete')] });
    return res.events.find(e => e.t === 'pull').dmg;
  });
  assert.deepEqual(dmgs, [0, 1, 2, 3]);
  const back = U('c_grumete');
  const res = run({ 2: [U('c_garfista', { isNew: true })] }, { 1: [U('c_cangrejo', { abilities: [] }), back] });
  assert.equal(laneOf(res, 1, back.uid), 1);
});

test('Arrastrar puede matar y el Ancla no se deja arrastrar', () => {
  const weak = U('c_mono');
  const res = run({ 2: [U('c_abismo', { isNew: true })] }, { 1: [weak] });
  assert.ok(res.events.some(e => e.t === 'death' && e.uid === weak.uid));
  const a = U('c_anclado');
  const res2 = run({ 2: [U('c_garfista', { isNew: true })] }, { 1: [a] });
  assert.ok(!res2.events.some(e => e.t === 'pull'));
});

test('Empujar: mueve solo al de delante a un carril vecino; si está ocupado va detrás (regla BFF)', () => {
  const front = U('c_marinero'), back = U('c_grumete', { hp: 30, maxHp: 30 });
  const res = run({ 2: [U('c_ariete', { isNew: true })] }, { 2: [front, back] });
  const ev = res.events.find(e => e.t === 'push');
  assert.equal(ev.target, front.uid); assert.ok([1, 3].includes(ev.to));
  assert.equal(laneOf(res, 1, back.uid), 2, 'el de detrás se queda');
  // vecino ocupado por alguien sin BFF y el empujado sin BFF: solo puede ir al otro lado
  const f2 = U('c_marinero');
  const res2 = run({ 2: [U('c_toro', { isNew: true })] }, { 1: [U('c_cangrejo')], 2: [f2] });
  assert.equal(res2.events.find(e => e.t === 'push').to, 3);
  assert.equal(res2.events.find(e => e.t === 'push').dmg, 1);
  // ninguno libre: no se mueve
  const res3 = run({ 0: [U('c_ariete', { isNew: true })] }, { 0: [U('c_marinero')], 1: [U('c_cangrejo')] });
  assert.ok(!res3.events.some(e => e.t === 'push'));
  // entra detrás de un BFF
  const res4 = run({ 0: [U('c_galerna', { isNew: true })] }, { 0: [U('c_marinero')], 1: [U('c_grumete')] });
  const p4 = res4.events.find(e => e.t === 'push');
  assert.equal(p4.to, 1); assert.equal(p4.back, true); assert.equal(p4.dmg, 2);
});

test('Petardo daña al de delante al entrar', () => {
  const t = U('c_marinero');
  const res = run({ 1: [U('c_zapadora', { isNew: true })] }, { 1: [t] });
  const ev = res.events.find(e => e.t === 'hit' && e.sapper);
  assert.ok(ev); assert.equal(ev.target, t.uid); assert.equal(ev.dmg, 3);
});
