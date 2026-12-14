// Mareas de la semana.
import test from 'node:test';
import assert from 'node:assert/strict';
import { TIDES, TIDE_BY_ID, randomTideFor, tideConfig, tideCard, weekIndex } from '../shared/tides.js';
import { Match } from '../shared/match-core.js';
import { GAME_CONFIG } from '../shared/config.js';
import { STARTER_DECK, CARD_BY_ID } from '../shared/cards.js';
import { validateLane } from '../shared/formation.js';

test('rotación: cambia cada semana, nunca repite la anterior y salen todas', () => {
  const seen = new Set();
  let prev = null;
  for (let w = 2800; w < 2900; w++) { const t = randomTideFor(w); assert.notEqual(t.id, prev); prev = t.id; seen.add(t.id); }
  assert.equal(seen.size, TIDES.length);
  assert.equal(weekIndex(Date.UTC(2026, 11, 14, 12)), weekIndex(Date.UTC(2026, 11, 20, 12)), 'lunes y domingo, misma semana');
  assert.notEqual(weekIndex(Date.UTC(2026, 11, 20, 12)), weekIndex(Date.UTC(2026, 11, 21, 12)), 'el lunes cambia');
});

test('cartas y configuración con la marea', () => {
  const m = tideCard(CARD_BY_ID.c_marinero, TIDE_BY_ID.niebla);
  assert.ok(m.abilities.some(a => a.key === 'dodge'));
  const b = tideCard(CARD_BY_ID.c_marinero, TIDE_BY_ID.hermandad);
  assert.equal(b.bff, true);
  assert.equal(validateLane([{ bff: b.bff }, { bff: b.bff }]).ok, true, 'dos sin BFF pueden juntarse');
  const cfg = tideConfig(GAME_CONFIG, TIDE_BY_ID.oro);
  assert.equal(cfg.energy.start, GAME_CONFIG.energy.start + 2); assert.equal(cfg.hand.drawPerRound, GAME_CONFIG.hand.drawPerRound + 1);
});

test('Marea Maldita: el tablero se vacía tras cada ronda y la mano se rellena (el mazo no se acaba)', async () => {
  const states = {};
  const cfg = tideConfig({ ...GAME_CONFIG, timers: { ...GAME_CONFIG.timers, prepSeconds: 60, revealSeconds: 0 } }, TIDE_BY_ID.maldita);
  const m = new Match({ mode: 'private', cfg, players: [
    { userId: 1, username: 'a', deck: STARTER_DECK }, { userId: 2, username: 'b', deck: STARTER_DECK }],
    hooks: { send: (u, ev, p) => { if (ev === 'match:state') states[u] = p; if (ev === 'match:combat') states['c' + u] = p; }, onEnd: async () => ({}), onClosed: () => {} } });
  m.start();
  for (let round = 1; round <= 4; round++) {
    const s1 = states[1];
    assert.equal(s1.round, round);
    assert.equal(s1.me.hand.length, cfg.hand.maxSize, `mano llena en la ronda ${round}`);
    assert.ok(s1.me.board.every(l => l.length === 0), 'tablero vacío');
    const c = s1.me.hand.find(x => CARD_BY_ID[x.cardId].cost <= s1.me.energy);
    m.confirm(1, c ? [{ uid: c.uid, lane: 2, pos: 'front' }] : []);
    m.confirm(2, []);
    for (let k = 0; k < 400 && m.phase !== 'over' && states[1].round === round; k++) await new Promise(r => setTimeout(r, 50));
    if (c) assert.ok(states.c1.events.some(e => e.t === 'wipe'));
    if (m.phase === 'over') break;
  }
  m.clearTimers();
});
