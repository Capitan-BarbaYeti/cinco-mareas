import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateLane, validateFormation, applyPlacements } from '../shared/formation.js';
import { resolveCombat, checkOutcome } from '../shared/combat.js';
import { computeReward } from '../shared/rewards.js';
import { validateDeck } from '../shared/deck.js';
import { CARD_BY_ID, STARTER_DECK, STARTER_COLLECTION } from '../shared/cards.js';

const N = { bff: false }, B = { bff: true };
let seq = 0;
const unit = (cardId, extra = {}) => {
  const c = CARD_BY_ID[cardId];
  return { uid: `u${++seq}`, cardId, name: c.name, atk: c.atk, hp: c.hp, maxHp: c.hp, bff: c.bff, abilities: c.abilities, ...extra };
};
const empty = () => [[], [], [], [], []];

// ---------- Colocación ----------
test('1. un personaje normal en un carril es válido', () => assert.equal(validateLane([N]).ok, true));
test('2. dos normales en el mismo carril se rechazan', () => assert.equal(validateLane([N, N]).ok, false));
test('3. BFF + normal se acepta (en ambos órdenes)', () => {
  assert.equal(validateLane([B, N]).ok, true);
  assert.equal(validateLane([N, B]).ok, true);
});
test('4. dos BFF se aceptan', () => assert.equal(validateLane([B, B]).ok, true));
test('5. tres personajes se rechazan (aunque sean BFF)', () => assert.equal(validateLane([B, B, B]).ok, false));
test('6. formación de cinco carriles del ejemplo del documento', () => {
  assert.equal(validateFormation([[N], [B, N], [B, B], [N], []]).ok, true);
  assert.equal(validateFormation([[N], [N, N], [], [], []]).ok, false);
  assert.equal(validateFormation([[N], [], [], []]).ok, false, 'deben ser exactamente 5');
  assert.equal(validateFormation([[N], [], [], [], [], []]).ok, false, 'deben ser exactamente 5');
});
test('applyPlacements: respeta delante/detrás, coste y cartas de la mano', () => {
  const hand = { a: { ...CARD_BY_ID.c_marinero }, b: { ...CARD_BY_ID.c_loro }, c: { ...CARD_BY_ID.c_artillera } };
  const look = uid => hand[uid] || null;
  let r = applyPlacements(empty(), [{ uid: 'a', lane: 1, pos: 'back' }, { uid: 'b', lane: 1, pos: 'front' }], look);
  assert.equal(r.ok, true);
  assert.equal(r.lanes[1][0].uid, 'b');
  assert.equal(r.cost, 3);
  r = applyPlacements(empty(), [{ uid: 'a', lane: 0, pos: 'front' }, { uid: 'c', lane: 0, pos: 'back' }], look);
  assert.equal(r.ok, false, 'dos normales');
  r = applyPlacements(empty(), [{ uid: 'zzz', lane: 0, pos: 'front' }], look);
  assert.equal(r.ok, false, 'carta que no está en la mano');
  r = applyPlacements(empty(), [{ uid: 'a', lane: 0, pos: 'front' }, { uid: 'a', lane: 2, pos: 'front' }], look);
  assert.equal(r.ok, false, 'misma carta dos veces');
  r = applyPlacements(empty(), [{ uid: 'a', lane: 7, pos: 'front' }], look);
  assert.equal(r.ok, false, 'carril inexistente');
  // Con un personaje normal ya en el tablero, solo cabe un BFF
  const board = empty(); board[2] = [{ uid: 'old', bff: false }];
  assert.equal(applyPlacements(board, [{ uid: 'a', lane: 2, pos: 'back' }], look).ok, false);
  assert.equal(applyPlacements(board, [{ uid: 'b', lane: 2, pos: 'front' }], look).ok, true);
});

// ---------- Combate ----------
test('combate: carriles de izquierda a derecha', () => {
  const s0 = { heroHp: 20, lanes: empty() }, s1 = { heroHp: 20, lanes: empty() };
  s0.lanes[4] = [unit('c_marinero')];
  s0.lanes[0] = [unit('c_marinero')];
  s1.lanes[2] = [unit('c_marinero')];
  const { events } = resolveCombat([s0, s1]);
  const order = events.filter(e => e.t === 'lane').map(e => e.lane);
  assert.deepEqual(order, [0, 2, 4]);
});
test('combate: daño simultáneo y eliminados retirados', () => {
  const a = unit('c_tuerto'); // 4/1
  const b = unit('c_marinero'); // 2/3
  const s0 = { heroHp: 20, lanes: empty() }, s1 = { heroHp: 20, lanes: empty() };
  s0.lanes[0] = [a]; s1.lanes[0] = [b];
  const { sides, events } = resolveCombat([s0, s1]);
  assert.equal(sides[0].lanes[0].length, 0, 'el tuerto muere');
  assert.equal(sides[1].lanes[0].length, 0, 'el marinero muere (simultáneo)');
  assert.equal(events.filter(e => e.t === 'death').length, 2);
  assert.equal(sides[0].heroHp, 20); assert.equal(sides[1].heroHp, 20);
});
test('combate: carril sin enemigos -> daño al héroe (con Saqueo)', () => {
  const s0 = { heroHp: 20, lanes: empty() }, s1 = { heroHp: 20, lanes: empty() };
  s0.lanes[3] = [unit('c_corsaria')]; // 4 + saqueo 2
  const { sides } = resolveCombat([s0, s1]);
  assert.equal(sides[1].heroHp, 14);
});
test('combate: un eliminado no actúa después (el de detrás que muere por Arpón)', () => {
  const s0 = { heroHp: 20, lanes: empty() }, s1 = { heroHp: 20, lanes: empty() };
  s0.lanes[0] = [unit('c_arponero', { atk: 5 })];
  const grum = unit('c_grumete'); // 2/1 BFF
  const back = unit('c_mono'); // 1/1 BFF, iría detrás
  s1.lanes[0] = [grum, back];
  const { events, sides } = resolveCombat([s0, s1]);
  const monoHits = events.filter(e => e.t === 'hit' && e.src === back.uid);
  assert.equal(monoHits.length, 0, 'el mono murió por arpón y no ataca');
  assert.equal(sides[1].lanes[0].length, 0);
  assert.equal(sides[1].heroHp, 20);
});
test('combate: el de detrás golpea y avanza si cae el de delante', () => {
  const s0 = { heroHp: 20, lanes: empty() }, s1 = { heroHp: 20, lanes: empty() };
  const front = unit('c_grumete'); const back = unit('c_marinero');
  s0.lanes[1] = [front, back];
  s1.lanes[1] = [unit('c_cangrejo')]; // 1/6 coraza 1
  const { sides, events } = resolveCombat([s0, s1]);
  // grumete 2 -> 1 (coraza), marinero 2 -> 1 => cangrejo 6-2 = 4 ; cangrejo pega 1 al grumete (1hp) => muere
  assert.equal(sides[1].lanes[1][0].hp, 4);
  assert.equal(sides[0].lanes[1].length, 1);
  assert.equal(sides[0].lanes[1][0].uid, back.uid, 'el de detrás pasa delante');
  assert.ok(events.some(e => e.t === 'shift'));
});
test('combate: apoyo (Arenga y Curandero) y Pólvora', () => {
  const s0 = { heroHp: 20, lanes: empty() }, s1 = { heroHp: 20, lanes: empty() };
  const m = unit('c_marinero', { hp: 1 });
  s0.lanes[0] = [m, unit('c_cirujana')]; // cura 2 -> 3
  s0.lanes[1] = [unit('c_artillera'), unit('c_loro')]; // artillera 3+1
  s1.lanes[1] = [unit('c_barril')]; // 1/2, al morir 3 al héroe 0
  const { sides, events } = resolveCombat([s0, s1]);
  assert.ok(events.some(e => e.t === 'heal' && e.target === m.uid && e.amount === 2));
  const artHit = events.find(e => e.t === 'hit' && e.lane === 1 && e.side === 0 && e.step === 'front');
  assert.equal(artHit.dmg, 4);
  assert.equal(sides[0].heroHp, 17, 'pólvora: 3 de daño al héroe');
});
test('combate: Crecimiento y Ron al final de ronda; no muta la entrada', () => {
  const k = unit('c_kraken'); const c = unit('c_cocinero', { hp: 2 });
  const s0 = { heroHp: 20, lanes: empty() }, s1 = { heroHp: 20, lanes: empty() };
  s0.lanes[0] = [k]; s0.lanes[1] = [c];
  const { sides } = resolveCombat([s0, s1]);
  assert.equal(sides[0].lanes[0][0].atk, 3);
  assert.equal(sides[0].lanes[1][0].hp, 3);
  assert.equal(k.atk, 2, 'entrada intacta');
});
test('combate: cada golpe se aplica una sola vez', () => {
  const s0 = { heroHp: 20, lanes: empty() }, s1 = { heroHp: 20, lanes: empty() };
  for (let i = 0; i < 5; i++) s0.lanes[i] = [unit('c_grumete'), unit('c_loro')];
  const { events } = resolveCombat([s0, s1]);
  const keys = events.filter(e => e.t === 'hit').map(e => `${e.src}:${e.step}`);
  assert.equal(new Set(keys).size, keys.length);
  assert.equal(keys.length, 10);
});
test('fin de partida: victoria, derrota, empate y límite de rondas', () => {
  assert.deepEqual(checkOutcome([5, 0], 3), { over: true, winner: 0, reason: 'ko' });
  assert.deepEqual(checkOutcome([-2, 4], 3), { over: true, winner: 1, reason: 'ko' });
  assert.deepEqual(checkOutcome([0, -1], 3), { over: true, winner: null, reason: 'double_ko' });
  assert.equal(checkOutcome([3, 4], 3).over, false);
  assert.equal(checkOutcome([3, 4], 20).winner, 1);
});

// ---------- Recompensas ----------
test('recompensas: victoria 100 %, empate 50 %, derrota 0, multiplicadores', () => {
  assert.equal(computeReward('win').coins, 100);
  assert.equal(computeReward('draw').coins, 50);
  assert.equal(computeReward('loss').coins, 0);
  assert.equal(computeReward('win', [{ name: 'Evento', value: 2 }]).coins, 200);
  assert.equal(computeReward('draw', [{ name: 'Evento', value: 2 }]).coins, 100);
  assert.equal(computeReward('loss', [{ name: 'Evento', value: 2 }]).coins, 0);
  assert.match(computeReward('win', [{ name: 'Evento', value: 2 }]).formula, /= 200$/);
});

// ---------- Mazos ----------
test('mazos: inicial válido; sin poseer o con demasiadas copias, inválido', () => {
  assert.equal(validateDeck(STARTER_DECK, STARTER_COLLECTION).ok, true);
  assert.equal(validateDeck([...STARTER_DECK.slice(0, 14), 'c_galeon'], STARTER_COLLECTION).ok, false);
  assert.equal(validateDeck([...STARTER_DECK.slice(0, 14), 'carta_inventada'], STARTER_COLLECTION).ok, false);
  assert.equal(validateDeck(STARTER_DECK.slice(0, 10), STARTER_COLLECTION).ok, false);
  const tooMany = [...STARTER_DECK.slice(0, 12), 'c_grumete', 'c_grumete', 'c_grumete'];
  assert.equal(validateDeck(tooMany, { c_grumete: 9, ...STARTER_COLLECTION, c_grumete: 9 }).ok, false);
});
