// Cartas que hacen robar (set «Mapas y Botines») y Rescate (recuperar cartas ya jugadas).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { resolveCombat } from '../shared/combat.js';
import { CARDS, CARD_BY_ID, abilityText } from '../shared/cards.js';
import { GAME_CONFIG } from '../shared/config.js';
import { CARD_ARENA } from '../shared/arenas.js';
import { Match, canRecover } from '../shared/match-core.js';

let n = 0;
const U = (cardId, over = {}) => { const c = CARD_BY_ID[cardId]; return { uid: 'd' + (++n), cardId, atk: c.atk, hp: c.hp, maxHp: c.hp, bff: c.bff, abilities: c.abilities, ...over }; };
const board = l => Array.from({ length: 5 }, (_, i) => l[i] || []);
const run = (a, b) => resolveCombat([{ heroHp: 30, maxHp: 30, lanes: board(a) }, { heroHp: 30, maxHp: 30, lanes: board(b) }], GAME_CONFIG, () => 0.1);
const SET = CARDS.filter(c => c.set === 'botines');

test('15 cartas nuevas, 5 de Rescate, todas con arena y texto', () => {
  assert.equal(SET.length, 15);
  const rescue = SET.filter(c => c.abilities.some(a => a.key === 'salvage' || a.key === 'wake'));
  assert.equal(rescue.length, 5);
  for (const c of SET) { assert.ok(CARD_ARENA[c.id], c.id); for (const a of c.abilities) assert.ok(!abilityText(a).includes('?'), c.id); }
});

test('disparadores: al desplegarse, al matar, al morir y al sobrevivir', () => {
  const scout = U('c_cartografa', { isNew: true }), sv = U('c_escribano', { hp: 20, maxHp: 20 });
  const killer = U('c_tahur', { atk: 5 }), victim = U('c_botellero', { atk: 0, hp: 1, maxHp: 1 });
  const res = run({ 0: [scout], 2: [killer], 4: [sv] }, { 2: [victim] });
  const d = res.events.filter(e => e.t === 'draw');
  assert.deepEqual(d.find(e => e.uid === scout.uid) && d.find(e => e.uid === scout.uid).n, 2, 'Avistamiento 2');
  assert.ok(d.some(e => e.uid === killer.uid && e.side === 0 && e.why === 'loot'), 'Rapiña al matar');
  assert.ok(d.some(e => e.uid === victim.uid && e.side === 1 && e.why === 'lastwill'), 'Último aliento al morir');
  assert.ok(d.some(e => e.uid === sv.uid && e.why === 'survivor'), 'Bitácora si sobrevive');
  // Avistamiento solo al desplegarse, no en rondas siguientes.
  const res2 = run({ 0: [U('c_cartografa')] }, {});
  assert.ok(!res2.events.some(e => e.t === 'draw'));
  const res3 = run({ 0: [U('c_buzo', { isNew: true })] }, {});
  assert.deepEqual(res3.events.filter(e => e.t === 'recover').map(e => [e.n, e.max]), [[1, 2]]);
});

test('Rescate no recupera legendarias, fichas ni otras cartas de Rescate, y respeta el coste', () => {
  assert.ok(canRecover('c_tahur', 2));
  assert.ok(!canRecover('c_saqueador', 2), 'coste 4 > 2');
  assert.ok(!canRecover('c_barbayeti', 99), 'legendaria');
  assert.ok(!canRecover('t_esqueleto', 99), 'ficha');
  assert.ok(!canRecover('c_buzo', 99) && !canRecover('c_sepulturera', 99), 'otras de Rescate');
});

test('en partida: lo robado y lo rescatado llega al empezar la siguiente ronda', async () => {
  const states = {};
  const cfg = { ...GAME_CONFIG, timers: { ...GAME_CONFIG.timers, prepSeconds: 60, revealSeconds: 0 }, energy: { ...GAME_CONFIG.energy, start: 10, perRound: 0, max: 10 } };
  const deck = ['c_tahur', 'c_cartografa', 'c_buzo', ...Array(12).fill('c_marinero')];
  const m = new Match({ mode: 'private', cfg, players: [
    { userId: 1, username: 'a', deck, top: ['c_tahur', 'c_cartografa', 'c_buzo'] }, { userId: 2, username: 'b', deck }],
    hooks: { send: (u, ev, p) => { if (ev === 'match:state') states[u] = p; }, onEnd: async () => ({}), onClosed: () => {} } });
  m.start();
  const wait = async r => { for (let k = 0; k < 400 && states[1].round === r; k++) await new Promise(x => setTimeout(x, 50)); };
  let h = states[1].me.hand, id = c => h.find(x => x.cardId === c).uid;
  // Ronda 1: Tahúr y Cartógrafa (Avistamiento 2).
  m.confirm(1, [{ uid: id('c_tahur'), lane: 0, pos: 'front' }, { uid: id('c_cartografa'), lane: 4, pos: 'front' }]); m.confirm(2, []);
  const before = h.length - 2;
  await wait(1);
  h = states[1].me.hand;
  assert.equal(h.length, Math.min(cfg.hand.maxSize, before + cfg.hand.drawPerRound + 2), 'roba la normal + 2');
  // Ronda 2: Buzo → recupera el Tahúr (coste 2) que ya jugó.
  m.confirm(1, [{ uid: id('c_buzo'), lane: 2, pos: 'front' }]); m.confirm(2, []);
  await wait(2);
  const rec = states[1].me.hand.filter(x => x.cardId === 'c_tahur');
  assert.equal(rec.length, 1, 'el Tahúr vuelve a la mano');
  m.clearTimers();
});

test('mazos de 20 con exactamente 5 cartas de robo', async () => {
  const { validateDeck } = await import('../shared/deck.js');
  const { STARTER_DECK, STARTER_COLLECTION, DRAW_GIFT } = await import('../shared/cards.js');
  assert.equal(STARTER_DECK.length, 20);
  assert.ok(validateDeck(STARTER_DECK, STARTER_COLLECTION).ok);
  const base = STARTER_DECK.filter(id => !DRAW_GIFT.includes(id));
  const four = validateDeck([...base, ...DRAW_GIFT.slice(0, 4), 'c_grumete'], null);
  assert.ok(four.errors.some(e => e.startsWith('Te faltan cartas de robo')));
  const six = validateDeck([...base.slice(1), ...DRAW_GIFT, 'c_recadero'], null);
  assert.ok(six.errors.some(e => e.startsWith('Máximo 5 cartas de robo')));
  const { CREWS } = await import('../shared/bots.js');
  for (const c of CREWS) assert.ok(validateDeck(c.deck, null).ok, c.id);
});
