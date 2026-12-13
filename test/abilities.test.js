// Pruebas de las habilidades de la expansión "Sangre y Sal".
import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveCombat } from '../shared/combat.js';
import { CARD_BY_ID, CARDS, ABILITIES } from '../shared/cards.js';
import { validateDeck } from '../shared/deck.js';

let n = 0;
const U = (cardId, over = {}) => { const c = CARD_BY_ID[cardId]; return { uid: 'u' + (++n), cardId, atk: c.atk, hp: c.hp, maxHp: c.hp, bff: c.bff, abilities: c.abilities, ...over }; };
const board = (lanes) => Array.from({ length: 5 }, (_, i) => lanes[i] || []);
const run = (a, b, hpA = 20, hpB = 20) => resolveCombat([{ heroHp: hpA, maxHp: 20, lanes: board(a) }, { heroHp: hpB, maxHp: 20, lanes: board(b) }]);

test('catálogo: 38 cartas, ids únicos y todas las habilidades existen', () => {
  assert.equal(CARDS.length, 38);
  assert.equal(new Set(CARDS.map(c => c.id)).size, 38);
  for (const c of CARDS) for (const a of c.abilities) assert.ok(ABILITIES[a.key], `${c.id}: ${a.key}`);
});

test('Barrido golpea a los de delante de los carriles vecinos, nunca al héroe', () => {
  const ax = U('c_hachero'), l = U('c_cangrejo', { abilities: [] }), m = U('c_marinero'), r = U('c_marinero');
  const res = run({ 1: [ax] }, { 0: [l], 1: [m], 2: [r] });
  const splash = res.events.filter(e => e.t === 'hit' && e.cleave);
  assert.deepEqual(splash.map(e => e.target).sort(), [l.uid, r.uid].sort());
  assert.ok(splash.every(e => e.dmg === 1));
});

test('Mortero da al carril central o al héroe si está vacío', () => {
  const v = U('c_vigia');
  let res = run({ 0: [v] }, { 0: [U('c_marinero')] });
  assert.ok(res.events.some(e => e.t === 'hit' && e.mortar && e.target === 'hero' && e.dmg === 1));
  const c = U('c_marinero');
  res = run({ 0: [U('c_vigia')] }, { 0: [U('c_marinero')], 2: [c] });
  assert.ok(res.events.some(e => e.t === 'hit' && e.mortar && e.target === c.uid));
});

test('Emboscada golpea primero y solo una vez', () => {
  const k = U('c_cuchillos'), g = U('c_grumete');
  const res = run({ 0: [k] }, { 0: [g] });
  const hits = res.events.filter(e => e.t === 'hit');
  assert.equal(hits[0].src, k.uid);
  assert.equal(hits.filter(e => e.src === k.uid).length, 1);
  assert.equal(res.sides[0].lanes[0].length, 1, 'el lanzacuchillos sobrevive: el grumete murió antes de golpear');
});

test('Inmortal se levanta una vez con 1 de vida', () => {
  const d = U('c_ahogado');
  let res = run({ 0: [d] }, { 0: [U('c_tuerto')] });
  const after = res.sides[0].lanes[0][0];
  assert.equal(after.hp, 1); assert.equal(after.revived, true);
  res = run({ 0: [after] }, { 0: [U('c_tuerto')] });
  assert.equal(res.sides[0].lanes[0].length, 0);
});

test('Veneno, Pinchos, Escolta, Compinches, Venganza, Verdugo, Sed de sangre y Botín', () => {
  // Veneno: marca y quita vida al final de la ronda
  const t = U('c_cangrejo', { abilities: [] });
  let res = run({ 0: [U('c_bruja')] }, { 0: [t] });
  assert.ok(res.events.some(e => e.t === 'poison' && e.uid === t.uid && e.dmg === 2));
  // Pinchos: el atacante se hace daño
  const g = U('c_marinero');
  res = run({ 0: [g] }, { 0: [U('c_maton')] });
  assert.ok(res.events.some(e => e.t === 'thorns' && e.target === g.uid));
  // Escolta: el compañero recibe 1 menos
  const front = U('c_marinero', { bff: true });
  res = run({ 0: [U('c_tuerto')] }, { 0: [front, U('c_escudero')] });
  assert.equal(res.events.find(e => e.t === 'hit' && e.target === front.uid).dmg, 3);
  // Compinches: +2 con compañero
  const s1 = U('c_cuchillas');
  res = run({ 0: [s1, U('c_grumete')] }, {});
  assert.equal(res.events.find(e => e.t === 'hit' && e.src === s1.uid).dmg, 4);
  // Venganza
  const w = U('c_viuda'), dying = U('c_grumete');
  res = run({ 0: [dying, w] }, { 0: [U('c_tuerto')] });
  assert.ok(res.events.some(e => e.t === 'avenge' && e.uid === w.uid));
  // Verdugo sobre herido
  const hurt = U('c_cangrejo', { abilities: [], hp: 5 });
  res = run({ 0: [U('c_verdugo')] }, { 0: [hurt] });
  assert.equal(res.events.find(e => e.t === 'hit' && e.target === hurt.uid).dmg, 5);
  // Sed de sangre
  const sh = U('c_tiburon', { hp: 1 });
  res = run({ 0: [sh] }, { 0: [U('c_cangrejo', { abilities: [] })] });
  assert.ok(res.events.some(e => e.t === 'lifesteal' && e.uid === sh.uid));
  // Botín: cura al héroe al matar, sin pasar del máximo
  const lo = U('c_carronero');
  res = run({ 0: [lo] }, { 0: [U('c_mono')] }, 15);
  assert.ok(res.events.some(e => e.t === 'plunder' && e.amount === 2));
  assert.equal(res.sides[0].heroHp, 17);
});

test('los mazos con cartas nuevas siguen las reglas (máximo 1 legendaria)', () => {
  const deck = ['c_reina', 'c_reina', 'c_rata', 'c_rata', 'c_pescador', 'c_pescador', 'c_vigia', 'c_vigia', 'c_maton', 'c_maton', 'c_escudero', 'c_escudero', 'c_viuda', 'c_viuda', 'c_hachero'];
  const r = validateDeck(deck, null);
  assert.equal(r.ok, false);
  assert.deepEqual(r.errors, ['La Reina Calavera: máximo 1 copia(s) por mazo.']);
});
