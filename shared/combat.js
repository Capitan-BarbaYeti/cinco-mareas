// ============================================================
// MOTOR DE COMBATE (determinista, sin azar)
// Se ejecuta en el servidor (autoridad). El navegador solo reproduce
// la lista de eventos que el servidor le envía.
//
// REGLAS PROVISIONALES (documentadas en docs/REGLAS.md, configurables
// en shared/config.js -> combat):
//  1. Los carriles se resuelven de izquierda a derecha (1 -> 5).
//  2. En cada carril:
//     a) Apoyo: Arenga y Curandero afectan al compañero de carril.
//     b) Paso DELANTE: los personajes de delante de ambos bandos golpean
//        a la vez. Objetivo: el personaje de delante enemigo; si el
//        carril enemigo está vacío, el héroe enemigo.
//     c) Se retiran los eliminados (Pólvora se activa al morir).
//     d) Paso DETRÁS: los personajes de detrás que sigan vivos golpean
//        a la vez al primer enemigo vivo del carril; si no queda
//        ninguno, al héroe enemigo.
//     e) Se retiran los eliminados; quien estaba detrás pasa delante.
//  3. Final de ronda: Crecimiento y Ron de los supervivientes.
// ============================================================
import { GAME_CONFIG } from './config.js';
import { abilityValue } from './cards.js';

function ab(u, key) { return abilityValue(u, key); }

// sides: [{ heroHp, lanes: [[unit, unit?] x5] }, {...}]
// unit: { uid, cardId, name, atk, hp, maxHp, bff, abilities }
// Devuelve un estado NUEVO (no muta la entrada) y la lista de eventos.
export function resolveCombat(inputSides, cfg = GAME_CONFIG) {
  const sides = inputSides.map(s => ({
    heroHp: s.heroHp,
    lanes: s.lanes.map(l => l.map(u => ({ ...u }))),
  }));
  const events = [];
  const resolved = new Set(); // evita aplicar dos veces el mismo golpe

  const damageUnit = (u, raw) => {
    const dmg = Math.max(0, raw - ab(u, 'shield'));
    u.hp -= dmg;
    return dmg;
  };

  const removeDead = (L) => {
    for (let s = 0; s < 2; s++) {
      const lane = sides[s].lanes[L];
      for (const u of lane) {
        if (u.hp <= 0 && !u.dead) {
          u.dead = true;
          events.push({ t: 'death', lane: L, side: s, uid: u.uid });
          const blast = ab(u, 'deathblast');
          if (blast > 0) {
            const e = 1 - s;
            sides[e].heroHp -= blast;
            events.push({ t: 'deathblast', lane: L, side: s, uid: u.uid, targetSide: e, dmg: blast, heroHp: sides[e].heroHp });
          }
        }
      }
    }
  };

  const strikeStep = (L, step, temp) => {
    // 1) Calcular todos los golpes sobre el estado ANTERIOR al paso.
    const hits = [];
    for (let s = 0; s < 2; s++) {
      const e = 1 - s;
      const lane = sides[s].lanes[L];
      const attacker = step === 'front' ? lane[0] : lane[1];
      if (!attacker || attacker.dead || attacker.hp <= 0) continue;
      if (step === 'back' && !cfg.combat.backRowAttacks) continue;
      const key = `${attacker.uid}:${L}:${step}`;
      if (resolved.has(key)) continue; // nunca dos veces
      resolved.add(key);
      const atk = attacker.atk + (temp[attacker.uid] || 0);
      const enemyAlive = sides[e].lanes[L].filter(u => !u.dead && u.hp > 0);
      const target = enemyAlive[0] || null;
      hits.push({ s, e, attacker, atk, target, behind: enemyAlive[1] || null });
    }
    // 2) Aplicar todos a la vez.
    for (const h of hits) {
      if (h.target) {
        const before = h.target.hp;
        const dmg = damageUnit(h.target, h.atk);
        events.push({ t: 'hit', lane: L, step, side: h.s, src: h.attacker.uid, targetSide: h.e,
          target: h.target.uid, dmg, hpAfter: h.target.hp });
        if (ab(h.attacker, 'pierce') && h.target.hp <= 0 && h.behind) {
          const excess = Math.max(0, dmg - before); // daño sobrante
          if (excess > 0) {
            const d2 = damageUnit(h.behind, excess);
            events.push({ t: 'hit', lane: L, step, side: h.s, src: h.attacker.uid, targetSide: h.e,
              target: h.behind.uid, dmg: d2, hpAfter: h.behind.hp, pierce: true });
          }
        }
      } else if (cfg.combat.unblockedHitsHero) {
        const dmg = Math.max(0, h.atk) + (h.atk > 0 ? ab(h.attacker, 'raid') : 0);
        sides[h.e].heroHp -= dmg;
        events.push({ t: 'hit', lane: L, step, side: h.s, src: h.attacker.uid, targetSide: h.e,
          target: 'hero', dmg, heroHp: sides[h.e].heroHp, raid: ab(h.attacker, 'raid') > 0 });
      }
    }
    removeDead(L);
  };

  for (let L = 0; L < cfg.lanes; L++) {
    const occupied = sides[0].lanes[L].length + sides[1].lanes[L].length;
    if (occupied === 0) continue;
    events.push({ t: 'lane', lane: L });
    const temp = {};
    // a) Apoyo
    for (let s = 0; s < 2; s++) {
      const lane = sides[s].lanes[L];
      if (lane.length < 2) continue;
      for (let i = 0; i < 2; i++) {
        const src = lane[i], partner = lane[1 - i];
        const atkBonus = ab(src, 'support_atk');
        if (atkBonus) {
          temp[partner.uid] = (temp[partner.uid] || 0) + atkBonus;
          events.push({ t: 'buff', lane: L, side: s, src: src.uid, target: partner.uid, amount: atkBonus });
        }
        const heal = ab(src, 'support_heal');
        if (heal && partner.hp < partner.maxHp) {
          const amount = Math.min(heal, partner.maxHp - partner.hp);
          partner.hp += amount;
          events.push({ t: 'heal', lane: L, side: s, src: src.uid, target: partner.uid, amount, hpAfter: partner.hp });
        }
      }
    }
    // b-c) Delante   d-e) Detrás
    strikeStep(L, 'front', temp);
    strikeStep(L, 'back', temp);
    // Compactar: el de detrás avanza si el de delante cae.
    for (let s = 0; s < 2; s++) {
      const before = sides[s].lanes[L];
      const alive = before.filter(u => !u.dead && u.hp > 0);
      if (alive.length && before[0] !== alive[0]) events.push({ t: 'shift', lane: L, side: s, uid: alive[0].uid });
      sides[s].lanes[L] = alive;
    }
  }

  // 3) Final de ronda
  for (let s = 0; s < 2; s++) {
    for (let L = 0; L < cfg.lanes; L++) {
      for (const u of sides[s].lanes[L]) {
        const g = ab(u, 'growth');
        if (g) { u.atk += g; events.push({ t: 'grow', lane: L, side: s, uid: u.uid, amount: g, atk: u.atk }); }
        const r = ab(u, 'regen');
        if (r && u.hp < u.maxHp) {
          const amount = Math.min(r, u.maxHp - u.hp);
          u.hp += amount;
          events.push({ t: 'regen', lane: L, side: s, uid: u.uid, amount, hpAfter: u.hp });
        }
        delete u.isNew;
      }
    }
  }
  events.push({ t: 'end', heroHp: [sides[0].heroHp, sides[1].heroHp] });
  return { sides, events };
}

// Resultado de la partida tras una ronda. Regla provisional de empate:
// si ambos héroes llegan a 0 o menos en la misma resolución -> empate.
// Si se alcanza el límite de rondas, gana quien tenga más vida; igual -> empate.
export function checkOutcome(heroHp, round, cfg = GAME_CONFIG) {
  const dead0 = heroHp[0] <= 0, dead1 = heroHp[1] <= 0;
  if (dead0 && dead1) return { over: true, winner: null, reason: 'double_ko' };
  if (dead0) return { over: true, winner: 1, reason: 'ko' };
  if (dead1) return { over: true, winner: 0, reason: 'ko' };
  if (round >= cfg.maxRounds) {
    if (heroHp[0] === heroHp[1]) return { over: true, winner: null, reason: 'max_rounds' };
    return { over: true, winner: heroHp[0] > heroHp[1] ? 0 : 1, reason: 'max_rounds' };
  }
  return { over: false };
}
