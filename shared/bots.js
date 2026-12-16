// ============================================================
// TRIPULACIONES BOT (modo sin conexión) Y SU INTELIGENCIA
// La IA solo usa lo que vería un jugador: su mano, su tablero y el
// tablero ya revelado del rival. No hace trampas.
// ============================================================
import { CARD_BY_ID } from './cards.js';
import { applyPlacements } from './formation.js';
import { resolveCombat } from './combat.js';

const rep = (id, n) => Array(n).fill(id);

export const CREWS = [
  {
    id: 'bot_borrachos', look: { piel: 'p2', cara: 'wide', gesto: 'sneer', pelo: 'corto', barba: 'stubble', colorBarba: 'castano', sombrero: 'gorro', ropa: 'harapos', ojo: 'parche', extras: ['diente_oro'] }, stars: 1, name: 'Los Grumetes Borrachos', captain: 'Capitán Rata Tuerta', heroId: 'h_anclas',
    desc: 'Medio ahogados en ron desde el desayuno. Colocan cartas a ciegas y a veces se olvidan de jugar.',
    deck: [...rep('c_grumete', 2), ...rep('c_mono', 2), ...rep('c_loro', 2), ...rep('c_marinero', 2), ...rep('c_cocinero', 2), ...rep('c_artillera', 2), ...rep('c_tuerto', 2), 'c_cangrejo'],
    ai: { samples: 1, noise: 30, skip: .35 },
  },
  {
    id: 'bot_cangrejo', look: { piel: 'p5', cara: 'gaunt', gesto: 'smirk', pelo: 'melena', barba: 'ninguna', colorBarba: 'negro', sombrero: 'bandana', ropa: 'chaleco', extras: ['pendiente', 'tatuaje'] }, stars: 2, name: 'La Cofradía del Cangrejo', captain: 'Capitana Uñas Negras', heroId: 'h_marearoja',
    desc: 'Tozudos y acorazados. No atacan mucho, pero cuesta horrores tumbarlos.',
    deck: [...rep('c_cangrejo', 2), ...rep('c_cocinero', 2), ...rep('c_marinero', 2), ...rep('c_contramaestre', 2), ...rep('c_loro', 2), ...rep('c_cirujana', 2), ...rep('c_artillera', 2), 'c_maton'],
    ai: { samples: 8, noise: 10, skip: .1 },
  },
  {
    id: 'bot_niebla', look: { piel: 'p1', cara: 'gaunt', gesto: 'grim', pelo: 'calvo', barba: 'goatee', colorBarba: 'gris', sombrero: 'capucha', ropa: 'levita', ojo: 'muerto', extras: ['cicatriz'] }, stars: 3, name: 'Los Degolladores de la Niebla', captain: 'Silas el Mudo', heroId: 'h_barbaferro',
    desc: 'Aparecen entre la bruma y van directos a tu garganta. Mucho daño, poca vida.',
    deck: ['c_corsaria', ...rep('c_mono', 2), ...rep('c_tuerto', 2), ...rep('c_barril', 2), ...rep('c_artillera', 2), ...rep('c_grumete', 2), ...rep('c_marinero', 2), ...rep('c_rata', 2)],
    ai: { samples: 40, noise: 4, skip: 0 },
  },
  {
    id: 'bot_tormenta', look: { piel: 'p6', cara: 'brute', gesto: 'roar', pelo: 'melena', barba: 'braids', tamBarba: 'mediana', colorBarba: 'pelirrojo', sombrero: 'tricornio', ropa: 'casaca_roja', mano: 'garfio', extras: ['pendiente'] }, stars: 4, name: 'Los Hijos de la Tormenta', captain: 'Capitana Sangre Salada', heroId: 'h_brujula',
    desc: 'Veteranos que calculan cada abordaje y aguantan castigo: su capitana empieza con 24 de vida.',
    deck: [...rep('c_corsaria', 2), ...rep('c_mono', 2), ...rep('c_tuerto', 2), ...rep('c_barril', 2), ...rep('c_artillera', 2), ...rep('c_grumete', 2), ...rep('c_arponero', 2), 'c_cuchillos'],
    ai: { samples: 150, noise: 1, skip: 0, foresight: true }, hp: 24,
  },
  {
    id: 'bot_galeon', look: { piel: 'fantasma', cara: 'brute', gesto: 'roar', pelo: 'corto', barba: 'long', tamBarba: 'grande', colorBarba: 'alga', sombrero: 'tricornio_calavera', ropa: 'almirante', ojo: 'muerto', mano: 'garfio', extras: ['cicatriz'] }, stars: 5, name: 'El Galeón Maldito', captain: 'El Ahogado', heroId: 'h_barbaferro',
    desc: 'Muertos que no olvidan. Piensan por delante, llevan una legendaria y su capitán empieza con 30 de vida.',
    deck: ['c_galeon', 'c_sirena', ...rep('c_corsaria', 2), ...rep('c_mono', 2), ...rep('c_tuerto', 2), ...rep('c_barril', 2), ...rep('c_grumete', 2), ...rep('c_arponero', 2), 'c_tiburon'],
    ai: { samples: 380, noise: 0, skip: 0, foresight: true }, hp: 30,
  },
];

// Mazos de 20: cada tripulación lleva también sus 5 cartas de robo.
const DRAW_BY_STARS = {
  1: ['c_recadero', 'c_recadero', 'c_cotorra', 'c_cotorra', 'c_cofa'],
  2: ['c_recadero', 'c_cotorra', 'c_botellero', 'c_tahur', 'c_cofa'],
  3: ['c_tahur', 'c_tahur', 'c_botellero', 'c_cartografa', 'c_escribano'],
  4: ['c_tahur', 'c_cartografa', 'c_saqueador', 'c_buzo', 'c_escribano'],
  5: ['c_saqueador', 'c_cartografa', 'c_adivina', 'c_intendente', 'c_bruja_ahogados'],
};
for (const c of CREWS) if (c.deck.length < 20) c.deck = [...c.deck, ...(DRAW_BY_STARS[c.stars] || DRAW_BY_STARS[1])];
export const CREW_BY_ID = Object.fromEntries(CREWS.map(c => [c.id, c]));

const unitOf = (cardId, uid) => {
  const c = CARD_BY_ID[cardId];
  return { uid, cardId, name: c.name, atk: c.atk, hp: c.hp, maxHp: c.hp, bff: c.bff, cost: c.cost, abilities: c.abilities };
};
const value = u => u.atk * 1.2 + u.hp + (u.abilities?.length || 0) * 1.5;

// Genera una colocación aleatoria válida dentro de la energía disponible.
function randomPlan(view, rnd) {
  const hand = view.me.hand.map(h => ({ ...h, card: CARD_BY_ID[h.cardId] }));
  for (let i = hand.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [hand[i], hand[j]] = [hand[j], hand[i]]; }
  const lookup = uid => { const h = view.me.hand.find(x => x.uid === uid); return h ? unitOf(h.cardId, uid) : null; };
  const plan = [];
  let energy = view.me.energy;
  for (const h of hand) {
    if (h.card.cost > energy || rnd() < .15) continue;
    const opts = [];
    for (let L = 0; L < 5; L++) for (const pos of ['front', 'back']) {
      const r = applyPlacements(view.me.board, [...plan, { uid: h.uid, lane: L, pos }], lookup);
      if (r.ok) opts.push({ uid: h.uid, lane: L, pos });
    }
    if (!opts.length) continue;
    plan.push(opts[Math.floor(rnd() * opts.length)]);
    energy -= h.card.cost;
  }
  return plan;
}

// Puntúa una colocación simulando el combate contra lo que se ve del rival.
function score(view, plan, foresight) {
  const lookup = uid => { const h = view.me.hand.find(x => x.uid === uid); return h ? unitOf(h.cardId, uid) : null; };
  const enrich = l => l.map(u => ({ ...unitOf(u.cardId, u.uid), atk: u.atk, hp: u.hp, maxHp: u.maxHp, poison: u.poison, revived: u.revived, stunned: u.stunned }));
  const mine = applyPlacements(view.me.board.map(enrich), plan, lookup);
  if (!mine.ok) return -Infinity;
  const oppLanes = view.opp.board.map(enrich);
  const scenarios = [oppLanes];
  if (foresight) {
    // El rival suele reforzar: prueba también un escenario con un marinero nuevo en cada carril vacío suyo.
    scenarios.push(oppLanes.map((l, i) => l.length ? l : [unitOf('c_marinero', 'hyp' + i)]));
  }
  let total = 0;
  for (const opp of scenarios) {
    const me = 0, op = 1;
    const sides = [{ heroHp: view.me.hp, lanes: mine.lanes }, { heroHp: view.opp.hp, lanes: opp }];
    const r = resolveCombat(sides);
    const dmgDealt = view.opp.hp - r.sides[op].heroHp;
    const dmgTaken = view.me.hp - r.sides[me].heroHp;
    const myVal = r.sides[me].lanes.flat().reduce((a, u) => a + value(u), 0);
    const opVal = r.sides[op].lanes.flat().reduce((a, u) => a + value(u), 0);
    let s = dmgDealt * 3 - dmgTaken * 3.2 + myVal - opVal;
    if (r.sides[op].heroHp <= 0) s += 1000;
    if (r.sides[me].heroHp <= 0) s -= 1000;
    total += s;
  }
  return total / scenarios.length + (mine.cost || 0) * .4;
}

// Decide las colocaciones de un bot para esta ronda.
export function botPlan(view, aiCfg, rnd = Math.random) {
  if (rnd() < (aiCfg.skip || 0)) return [];
  let best = [], bestScore = -Infinity;
  const n = Math.max(1, aiCfg.samples);
  for (let i = 0; i < n; i++) {
    const plan = randomPlan(view, rnd);
    const s = (aiCfg.samples <= 1 ? 0 : score(view, plan, aiCfg.foresight)) + (rnd() - .5) * 2 * (aiCfg.noise || 0);
    if (s > bestScore) { bestScore = s; best = plan; }
  }
  return best;
}
