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

test('catálogo: 95 cartas, ids únicos y todas las habilidades existen', () => {
  assert.equal(CARDS.length, 95);
  assert.equal(new Set(CARDS.map(c => c.id)).size, 95);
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
  const deck = ['c_reina', 'c_reina', 'c_rata', 'c_rata', 'c_pescador', 'c_pescador', 'c_vigia', 'c_vigia', 'c_maton', 'c_maton', 'c_escudero', 'c_escudero', 'c_viuda', 'c_viuda', 'c_hachero', 'c_recadero', 'c_recadero', 'c_cotorra', 'c_cotorra', 'c_tahur'];
  const r = validateDeck(deck, null);
  assert.equal(r.ok, false);
  assert.deepEqual(r.errors, ['La Reina Calavera: máximo 1 copia(s) por mazo.']);
});

test('Mareas Malditas: Barril Sorpresa se transforma en una carta de coste 2 a 5 si sobrevive la ronda', () => {
  const b = U('c_barril_sorpresa', { isNew: true });
  let res = run({ 2: [b] }, {}, 20, 20);
  const tr = res.events.find(e => e.t === 'transform');
  assert.ok(tr, 'se transforma');
  const c = CARD_BY_ID[tr.unit.cardId];
  assert.ok(c.cost >= 2 && c.cost <= 5 && !c.token && c.id !== 'c_barril_sorpresa');
  assert.equal(res.sides[0].lanes[2][0].cardId, c.id);
  // Si muere en el combate, no se transforma
  res = run({ 0: [U('c_barril_sorpresa')] }, { 0: [U('c_grumete')] });
  assert.ok(!res.events.some(e => e.t === 'transform'));
  // Con un compañero sin BFF, sale siempre una carta con BFF (el carril sigue siendo válido)
  for (let i = 0; i < 60; i++) {
    const r = run({ 1: [U('c_cangrejo'), U('c_barril_sorpresa')] }, {});
    const t = r.events.find(e => e.t === 'transform');
    assert.equal(CARD_BY_ID[t.unit.cardId].bff, true);
  }
});

test('Mareas Malditas: Red, Esquiva, Doble golpe, Metralla, Cambiazo e Intimidar', () => {
  // Red: el atrapado pierde su próximo ataque
  const victim = U('c_cangrejo', { abilities: [] });
  let res = run({ 0: [U('c_pescadora')] }, { 0: [victim] });
  assert.ok(res.events.some(e => e.t === 'netted' && e.uid === victim.uid));
  // Esquiva: el primer golpe no hace daño
  const dod = U('c_escurridizo');
  res = run({ 0: [U('c_marinero')] }, { 0: [dod] });
  assert.equal(res.events.find(e => e.t === 'hit' && e.target === dod.uid).dmg, 0);
  assert.equal(res.sides[1].lanes[0][0].hp, 1);
  // Doble golpe
  const dh = U('c_doshojas');
  res = run({ 0: [dh] }, { 0: [U('c_cangrejo', { abilities: [] })] });
  assert.equal(res.events.filter(e => e.t === 'hit' && e.src === dh.uid).length, 2);
  // Metralla: también al de detrás
  const behind = U('c_marinero');
  res = run({ 0: [U('c_metralla')] }, { 0: [U('c_grumete'), behind] });
  assert.ok(res.events.some(e => e.t === 'hit' && e.target === behind.uid && e.grapeshot));
  // Cambiazo
  const f = U('c_grumete'), bk = U('c_marinero');
  res = run({ 0: [U('c_trilero')] }, { 0: [f, bk] });
  assert.ok(res.events.some(e => e.t === 'swap' && e.front === bk.uid));
  // Intimidar: el de delante pega 2 menos
  const att = U('c_tuerto');
  res = run({ 0: [U('c_domador')] }, { 0: [att] });
  assert.equal(res.events.find(e => e.t === 'hit' && e.src === att.uid).dmg, 2);
});

test('Mareas Malditas: Frenesí, Testamento, Ultratumba, Vampiro, Desembarco y Taberna', () => {
  const fz = U('c_cazarrecompensas');
  let res = run({ 0: [fz] }, { 0: [U('c_grumete', { atk: 0 })] });
  assert.equal(res.sides[0].lanes[0][0].atk, 5);
  // Testamento
  const old = U('c_testarudo'), pal = U('c_marinero', { bff: false });
  res = run({ 0: [old, pal] }, { 0: [U('c_tuerto')] });
  assert.ok(res.events.some(e => e.t === 'legacy' && e.uid === pal.uid && e.amount === 2));
  // Ultratumba: sale un Esqueleto en su lugar
  res = run({ 0: [U('c_enterrador', { hp: 1 })] }, { 0: [U('c_tuerto')] });
  assert.equal(res.sides[0].lanes[0][0].cardId, 't_esqueleto');
  assert.equal(res.sides[0].lanes[0][0].hp, 1);
  // Vampiro
  res = run({ 0: [U('c_condesa')] }, {}, 10, 20);
  assert.ok(res.events.some(e => e.t === 'leech' && e.amount === 3));
  assert.equal(res.sides[0].heroHp, 13);
  // Desembarco solo la ronda en que entra
  res = run({ 4: [U('c_infante', { isNew: true })] }, { 4: [U('c_cangrejo', { abilities: [] })] });
  assert.ok(res.events.some(e => e.t === 'landing' && e.dmg === 1));
  res = run({ 4: [U('c_infante')] }, { 4: [U('c_cangrejo', { abilities: [] })] });
  assert.ok(!res.events.some(e => e.t === 'landing'));
  // Taberna
  const hurt = U('c_marinero', { hp: 1 });
  res = run({ 1: [U('c_tabernero')], 2: [hurt] }, {});
  assert.ok(res.events.some(e => e.t === 'tavern' && e.uid === hurt.uid));
});
