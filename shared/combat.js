// ============================================================
// MOTOR DE COMBATE (determinista, sin azar)
// Se ejecuta en el servidor (autoridad). El navegador solo reproduce
// la lista de eventos que el servidor le envía.
//
// REGLAS PROVISIONALES (documentadas en docs/REGLAS.md, configurables
// en shared/config.js -> combat):
//  0. Escolta: antes de empezar, cada Escolta protege a su compañero de carril.
//  1. Los carriles se resuelven de izquierda a derecha (1 -> 5).
//  2. En cada carril:
//     a) Apoyo: Arenga, Curandero y Compinches. Después Andanada y Mortero
//        disparan a otros carriles.
//     b) Emboscada: quien la tenga golpea antes que nadie (y ya no vuelve
//        a golpear en este combate).
//     c) Paso DELANTE: los personajes de delante de ambos bandos golpean
//        a la vez. Objetivo: el personaje de delante enemigo; si el
//        carril enemigo está vacío, el héroe enemigo.
//     d) Se retiran los eliminados (Pólvora, Venganza e Inmortal actúan aquí).
//     e) Paso DETRÁS: igual con los personajes de detrás.
//     f) Se retiran los eliminados; quien estaba detrás pasa delante.
//  3. Final de ronda: Veneno, Crecimiento y Ron.
// ============================================================
import { GAME_CONFIG } from './config.js';
import { canJoinLane } from './formation.js';
import { abilityValue, CARDS, CARD_BY_ID } from './cards.js';

function ab(u, key) { return abilityValue(u, key); }
// Coste máximo de la carta que se puede recuperar con Rescate / Último encargo.
function abMax(u, key) { return (u.abilities || []).find(a => a.key === key)?.max ?? 99; }

// sides: [{ heroHp, maxHp?, lanes: [[unit, unit?] x5] }, {...}]
// unit: { uid, cardId, name, atk, hp, maxHp, bff, abilities, poison?, revived? }
// Devuelve un estado NUEVO (no muta la entrada) y la lista de eventos.
export function resolveCombat(inputSides, cfg = GAME_CONFIG, rng = Math.random) {
  const sides = inputSides.map(s => ({
    heroHp: s.heroHp, maxHp: s.maxHp,
    lanes: s.lanes.map(l => l.map(u => ({ ...u }))),
  }));
  const events = [];
  const resolved = new Set(); // evita aplicar dos veces el mismo golpe
  const NL = cfg.lanes;
  const CENTER = Math.floor(NL / 2);
  const isAlive = u => u && !u.dead && u.hp > 0;
  const frontOf = (s, L) => (L >= 0 && L < NL) ? sides[s].lanes[L].find(isAlive) || null : null;
  const partnerOf = (s, L, u) => sides[s].lanes[L].find(x => x !== u) || null;
  const where = new Map(); // uid -> { s, L }
  for (let s = 0; s < 2; s++) for (let L = 0; L < NL; L++) for (const u of sides[s].lanes[L]) where.set(u.uid, { s, L });

  // 0) Escolta
  const guardOf = {};
  const computeGuards = () => {
  for (const k of Object.keys(guardOf)) delete guardOf[k];
  for (let s = 0; s < 2; s++) for (let L = 0; L < NL; L++) {
    const lane = sides[s].lanes[L];
    if (lane.length < 2) continue;
    for (let i = 0; i < 2; i++) {
      const g = ab(lane[i], 'guard');
      if (g) guardOf[lane[1 - i].uid] = (guardOf[lane[1 - i].uid] || 0) + g;
    }
  }
  };
  computeGuards();

  const healHero = (s, n) => {
    const max = sides[s].maxHp ?? Infinity;
    const amount = Math.max(0, Math.min(n, max - sides[s].heroHp));
    if (amount > 0) sides[s].heroHp += amount;
    return amount;
  };

  // Daño a una unidad con todos los modificadores defensivos.
  const damageUnit = (u, raw) => {
    if (raw > 0 && ab(u, 'dodge') && !u.dodged) { u.dodged = true; u._dodgedNow = true; return 0; }
    const dmg = Math.max(0, raw - ab(u, 'shield') - (guardOf[u.uid] || 0));
    u.hp -= dmg;
    return dmg;
  };

  // Golpe de una unidad (atacante) a una unidad (objetivo). Aplica Verdugo,
  // Sed de sangre, Veneno, Pinchos y Botín. Devuelve el daño hecho.
  const unitStrike = (attacker, aSide, target, tSide, raw, extra = {}) => {
    const wounded = target.hp < target.maxHp;
    const before = target.hp;
    const total = raw + (wounded ? ab(attacker, 'execute') : 0);
    const dmg = damageUnit(target, total);
    const dodged = !!target._dodgedNow; delete target._dodgedNow;
    const loc = where.get(target.uid);
    events.push({ t: 'hit', lane: loc ? loc.L : extra.lane, srcLane: where.get(attacker.uid)?.L, step: extra.step, side: aSide, src: attacker.uid,
      targetSide: tSide, target: target.uid, dmg, hpAfter: target.hp, execute: wounded && ab(attacker, 'execute') > 0 || undefined, dodged: dodged || undefined, ...extra.flags });
    if (ab(attacker, 'net') && dmg > 0 && target.hp > 0 && !target.stunned && !ab(target, 'immune')) {
      target.stunned = true;
      events.push({ t: 'netted', side: tSide, uid: target.uid });
    }
    const ls = ab(attacker, 'lifesteal');
    if (ls && dmg > 0 && attacker.hp > 0 && attacker.hp < attacker.maxHp) {
      const amount = Math.min(Math.min(dmg, before > 0 ? before : dmg), attacker.maxHp - attacker.hp);
      if (amount > 0) { attacker.hp += amount; events.push({ t: 'lifesteal', side: aSide, uid: attacker.uid, amount, hpAfter: attacker.hp }); }
    }
    const pz = ab(attacker, 'poison');
    if (pz && dmg > 0 && target.hp > 0 && (target.poison || 0) < pz && !ab(target, 'immune')) {
      target.poison = pz;
      events.push({ t: 'poisoned', side: tSide, uid: target.uid, amount: pz });
    }
    const th = ab(target, 'thorns');
    if (th && attacker.hp > 0) {
      attacker.hp -= th;
      events.push({ t: 'thorns', side: tSide, src: target.uid, targetSide: aSide, target: attacker.uid, dmg: th, hpAfter: attacker.hp });
    }
    if (before > 0 && target.hp <= 0) target.killedBy = { uid: attacker.uid, side: aSide };
    return { dmg, before };
  };

  const removeDead = (lanesToCheck) => {
    for (const L of lanesToCheck) {
      if (L < 0 || L >= NL) continue;
      for (let s = 0; s < 2; s++) {
        const lane = sides[s].lanes[L];
        for (const u of [...lane]) {
          if (u.hp > 0 || u.dead) continue;
          // Forma espectral: vuelve como su versión espectral, mismo ataque y vida llena.
          if (ab(u, 'ghostform') && !u.ghosted) {
            const g = CARD_BY_ID.t_barbayeti_espectral;
            Object.assign(u, { cardId: g.id, name: g.name, abilities: g.abilities, bff: false, hp: u.maxHp, poison: 0, ghosted: true });
            delete u.stunned; delete u.killedBy;
            events.push({ t: 'transform', ghost: true, lane: L, side: s, uid: u.uid, unit: { uid: u.uid, cardId: u.cardId, atk: u.atk, hp: u.hp, maxHp: u.maxHp, bff: false } });
            continue;
          }
          if (ab(u, 'revive') && !u.revived) {
            u.revived = true; u.hp = 1; u.poison = 0;
            events.push({ t: 'revive', lane: L, side: s, uid: u.uid, hpAfter: 1 });
            continue;
          }
          u.dead = true;
          events.push({ t: 'death', lane: L, side: s, uid: u.uid });
          const lw = ab(u, 'lastwill');
          if (lw) events.push({ t: 'draw', lane: L, side: s, uid: u.uid, n: lw, why: 'lastwill' });
          const wk = ab(u, 'wake');
          if (wk) events.push({ t: 'recover', lane: L, side: s, uid: u.uid, n: wk, max: abMax(u, 'wake'), why: 'wake' });
          const k = u.killedBy;
          if (k) {
            const kl = where.get(k.uid);
            const kU = kl ? sides[kl.s].lanes[kl.L].find(x => x.uid === k.uid) : null;
            const fz = kU && isAlive(kU) ? ab(kU, 'frenzy') : 0;
            if (fz) { kU.atk += fz; events.push({ t: 'frenzy', lane: kl.L, side: kl.s, uid: kU.uid, amount: fz, atk: kU.atk }); }
          }
          if (k) {
            const killer = [...where.entries()].find(([uid]) => uid === k.uid);
            const kUnit = killer ? sides[killer[1].s].lanes[killer[1].L].find(x => x.uid === k.uid) : null;
            const lt = kUnit ? ab(kUnit, 'loot') : 0;
            if (lt) events.push({ t: 'draw', side: k.side, uid: k.uid, n: lt, why: 'loot' });
            const pl = kUnit ? ab(kUnit, 'plunder') : 0;
            if (pl) {
              const amount = healHero(k.side, pl);
              if (amount > 0) events.push({ t: 'plunder', side: k.side, uid: k.uid, amount, heroHp: sides[k.side].heroHp });
            }
          }
          const blast = ab(u, 'deathblast');
          if (blast > 0) {
            const e = 1 - s;
            sides[e].heroHp -= blast;
            events.push({ t: 'deathblast', lane: L, side: s, uid: u.uid, targetSide: e, dmg: blast, heroHp: sides[e].heroHp });
          }
          const partner = partnerOf(s, L, u);
          const av = partner && isAlive(partner) ? ab(partner, 'avenge') : 0;
          if (av) {
            partner.atk += av;
            events.push({ t: 'avenge', lane: L, side: s, uid: partner.uid, amount: av, atk: partner.atk });
          }
          if (ab(u, 'legacy') && partner && isAlive(partner) && u.atk > 0) {
            partner.atk += u.atk;
            events.push({ t: 'legacy', lane: L, side: s, src: u.uid, uid: partner.uid, amount: u.atk, atk: partner.atk });
          }
          const sm = ab(u, 'summon');
          if (sm) {
            const tk = CARD_BY_ID.t_esqueleto;
            const token = { uid: `${u.uid}~sk`, cardId: tk.id, name: tk.name, atk: sm, hp: sm, maxHp: sm, bff: true, abilities: [] };
            lane.splice(lane.indexOf(u) + 1, 0, token);
            where.set(token.uid, { s, L });
            events.push({ t: 'summon', lane: L, side: s, src: u.uid, unit: { uid: token.uid, cardId: token.cardId, atk: sm, hp: sm, maxHp: sm, bff: true }, after: u.uid });
          }
        }
      }
    }
  };

  const compact = (L) => {
    for (let s = 0; s < 2; s++) {
      const before = sides[s].lanes[L];
      const alive = before.filter(u => !u.dead && u.hp > 0);
      if (alive.length && before[0] !== alive[0]) events.push({ t: 'shift', lane: L, side: s, uid: alive[0].uid });
      sides[s].lanes[L] = alive;
    }
  };

  // Barrido: daño a los de delante de los carriles vecinos (nunca al héroe).
  const splash = (attacker, s, L, n, kind) => {
    const e = 1 - s, touched = [];
    for (const L2 of [L - 1, L + 1]) {
      const t = frontOf(e, L2);
      if (!t) continue;
      unitStrike(attacker, s, t, e, n, { lane: L2, flags: { [kind]: true, ranged: true } });
      touched.push(L2);
    }
    return touched;
  };

  const strike = (attacker, s, L, step, temp) => {
    const e = 1 - s;
    const atk = Math.max(0, attacker.atk + (temp[attacker.uid] || 0));
    const enemyAlive = sides[e].lanes[L].filter(isAlive);
    const target = enemyAlive[0] || null;
    return { s, e, attacker, atk, target, behind: enemyAlive[1] || null, step };
  };

  const applyHits = (L, hits) => {
    let extraLanes = [];
    for (const h of hits) {
      if (h.target) {
        const { dmg, before } = unitStrike(h.attacker, h.s, h.target, h.e, h.atk, { lane: L, step: h.step });
        const gs = ab(h.attacker, 'grapeshot');
        if (gs && h.behind && isAlive(h.behind)) unitStrike(h.attacker, h.s, h.behind, h.e, gs, { lane: L, step: h.step, flags: { grapeshot: true } });
        if (ab(h.attacker, 'pierce') && h.target.hp <= 0 && h.behind) {
          const excess = Math.max(0, dmg - before); // daño sobrante
          if (excess > 0) unitStrike(h.attacker, h.s, h.behind, h.e, excess, { lane: L, step: h.step, flags: { pierce: true } });
        }
      } else if (cfg.combat.unblockedHitsHero) {
        const dmg = Math.max(0, h.atk) + (h.atk > 0 ? ab(h.attacker, 'raid') : 0);
        sides[h.e].heroHp -= dmg;
        events.push({ t: 'hit', lane: L, srcLane: L, step: h.step, side: h.s, src: h.attacker.uid, targetSide: h.e,
          target: 'hero', dmg, heroHp: sides[h.e].heroHp, raid: ab(h.attacker, 'raid') > 0 });
        if (dmg > 0 && ab(h.attacker, 'heroleech')) {
          const amount = healHero(h.s, dmg);
          if (amount > 0) events.push({ t: 'leech', side: h.s, uid: h.attacker.uid, amount, heroHp: sides[h.s].heroHp });
        }
      }
      const cl = ab(h.attacker, 'cleave') || (ab(h.attacker, 'sides') && h.step !== 'double' ? h.atk : 0); // a los lados golpea una vez
      if (cl && h.atk > 0) extraLanes = extraLanes.concat(splash(h.attacker, h.s, L, cl, 'cleave'));
    }
    removeDead([L, ...extraLanes]);
    for (const L2 of extraLanes) if (L2 < L) compact(L2); // carriles ya resueltos
  };

  // Red: el personaje atrapado pierde este ataque y queda libre.
  const stunCheck = (u, s, L) => {
    if (!u.stunned) return false;
    delete u.stunned;
    events.push({ t: 'stunned', lane: L, side: s, uid: u.uid });
    return true;
  };
  const strikeStep = (L, step, temp) => {
    // 1) Calcular todos los golpes sobre el estado ANTERIOR al paso.
    const hits = [];
    for (let s = 0; s < 2; s++) {
      const lane = sides[s].lanes[L];
      const attacker = step === 'front' ? lane[0] : lane[1];
      if (!isAlive(attacker)) continue;
      if (step === 'back' && !cfg.combat.backRowAttacks) continue;
      const key = `${attacker.uid}:${L}`;
      if (resolved.has(key)) continue; // nunca dos veces (Emboscada ya golpeó)
      resolved.add(key);
      if (stunCheck(attacker, s, L)) continue;
      hits.push(strike(attacker, s, L, step, temp));
    }
    // 2) Aplicar todos a la vez.
    applyHits(L, hits);
  };

  // ---- Al entrar: Arrastrar, Empujar y Petardo (antes de todo lo demás) ----
  // Se resuelven por carriles de izquierda a derecha; en cada carril, el bando
  // que empieza se sortea. Ancla: no se puede mover.
  {
    const movers = [];
    for (let L = 0; L < NL; L++) {
      const order = rng() < 0.5 ? [0, 1] : [1, 0];
      for (const s of order) for (const u of sides[s].lanes[L]) {
        if (!u.isNew) continue;
        for (const key of ['pull', 'push', 'sapper']) if (u.abilities?.some(a => a.key === key)) movers.push({ u, s, key });
      }
    }
    const hurt = (victim, e, by, s, n, L) => {
      if (!n) return;
      victim.hp -= n;
      if (victim.hp <= 0) victim.killedBy = { uid: by.uid, side: s };
      return n;
    };
    const touched = new Set();
    for (const { u, s, key } of movers) {
      const loc = where.get(u.uid);
      if (!loc || !isAlive(u)) continue;
      const L = loc.L, e = 1 - s, n = ab(u, key);
      if (key === 'sapper') {
        const t = frontOf(e, L);
        if (!t) continue;
        unitStrike(u, s, t, e, n, { lane: L, step: 'sapper', flags: { sapper: true } });
        touched.add(L);
        continue;
      }
      if (key === 'pull') {
        if (sides[e].lanes[L].some(isAlive)) continue; // tiene a alguien delante
        const cand = [L - 1, L + 1].filter(X => X >= 0 && X < NL).map(X => ({ X, t: frontOf(e, X) })).filter(c => c.t && !ab(c.t, 'anchor'));
        if (!cand.length) continue;
        const { X, t } = cand[Math.floor(rng() * cand.length)];
        sides[e].lanes[X] = sides[e].lanes[X].filter(x => x !== t);
        sides[e].lanes[L] = [t, ...sides[e].lanes[L].filter(isAlive)];
        where.set(t.uid, { s: e, L });
        const dmg = hurt(t, e, u, s, n, L) || 0;
        events.push({ t: 'pull', side: s, uid: u.uid, lane: L, targetSide: e, target: t.uid, from: X, dmg, hpAfter: t.hp });
        touched.add(L); touched.add(X);
      } else if (key === 'push') {
        const t = frontOf(e, L);
        if (!t || ab(t, 'anchor')) continue;
        const dirs = [L - 1, L + 1].filter(X => X >= 0 && X < NL && canJoinLane(sides[e].lanes[X].filter(isAlive), t, cfg));
        if (!dirs.length) continue;
        const X = dirs[Math.floor(rng() * dirs.length)];
        sides[e].lanes[L] = sides[e].lanes[L].filter(x => x !== t);
        const dest = sides[e].lanes[X].filter(isAlive);
        sides[e].lanes[X] = dest.length ? [...dest, t] : [t];
        where.set(t.uid, { s: e, L: X });
        const dmg = hurt(t, e, u, s, n, X) || 0;
        events.push({ t: 'push', side: s, uid: u.uid, lane: L, targetSide: e, target: t.uid, to: X, back: dest.length > 0, dmg, hpAfter: t.hp });
        touched.add(L); touched.add(X);
      }
    }
    if (touched.size) {
      removeDead([...touched]);
      for (const L of touched) compact(L);
      computeGuards();
    }
  }

  // Desembarco: los recién llegados golpean al héroe enemigo antes del combate
  for (let s = 0; s < 2; s++) for (let L = 0; L < NL; L++) for (const u of sides[s].lanes[L]) {
    // Avistamiento y Rescate: se activan al desplegarse (las cartas llegan al empezar la siguiente ronda)
    if (u.isNew && ab(u, 'scout')) events.push({ t: 'draw', lane: L, side: s, uid: u.uid, n: ab(u, 'scout'), why: 'scout' });
    if (u.isNew && ab(u, 'salvage')) events.push({ t: 'recover', lane: L, side: s, uid: u.uid, n: ab(u, 'salvage'), max: abMax(u, 'salvage'), why: 'salvage' });
    const ld = u.isNew ? ab(u, 'landing') : 0;
    if (ld) {
      sides[1 - s].heroHp -= ld;
      events.push({ t: 'landing', lane: L, side: s, uid: u.uid, targetSide: 1 - s, dmg: ld, heroHp: sides[1 - s].heroHp });
    }
  }

  for (let L = 0; L < NL; L++) {
    const occupied = sides[0].lanes[L].filter(isAlive).length + sides[1].lanes[L].filter(isAlive).length;
    if (occupied === 0) { compact(L); continue; }
    events.push({ t: 'lane', lane: L });
    const temp = {};
    // a) Apoyo
    for (let s = 0; s < 2; s++) {
      const lane = sides[s].lanes[L].filter(isAlive);
      if (lane.length >= 2) {
        for (let i = 0; i < 2; i++) {
          const src = lane[i], partner = lane[1 - i];
          const atkBonus = ab(src, 'support_atk');
          if (atkBonus) {
            temp[partner.uid] = (temp[partner.uid] || 0) + atkBonus;
            events.push({ t: 'buff', lane: L, side: s, src: src.uid, target: partner.uid, amount: atkBonus });
          }
          const bond = ab(src, 'bond');
          if (bond) {
            temp[src.uid] = (temp[src.uid] || 0) + bond;
            events.push({ t: 'buff', lane: L, side: s, src: src.uid, target: src.uid, amount: bond, bond: true });
          }
          const heal = ab(src, 'support_heal');
          if (heal && partner.hp < partner.maxHp) {
            const amount = Math.min(heal, partner.maxHp - partner.hp);
            partner.hp += amount;
            events.push({ t: 'heal', lane: L, side: s, src: src.uid, target: partner.uid, amount, hpAfter: partner.hp });
          }
        }
      }
    }
    // a1) Cambiazo e Intimidar
    for (let s = 0; s < 2; s++) {
      const e = 1 - s;
      for (const u of sides[s].lanes[L].filter(isAlive)) {
        if (ab(u, 'swap')) {
          const en = sides[e].lanes[L].filter(isAlive);
          if (en.length === 2) {
            sides[e].lanes[L] = [en[1], en[0], ...sides[e].lanes[L].filter(x => !isAlive(x))];
            events.push({ t: 'swap', lane: L, side: s, src: u.uid, targetSide: e, front: en[1].uid, back: en[0].uid });
          }
        }
      }
      for (const u of sides[s].lanes[L].filter(isAlive)) {
        const im = ab(u, 'intimidate');
        const f = sides[e].lanes[L].find(isAlive);
        if (im && f) {
          temp[f.uid] = (temp[f.uid] || 0) - im;
          events.push({ t: 'intimidate', lane: L, side: s, src: u.uid, targetSide: e, target: f.uid, amount: im });
        }
      }
    }
    // a2) Artillería: Andanada (lados) y Mortero (centro)
    let touched = [];
    for (let s = 0; s < 2; s++) {
      const e = 1 - s;
      for (const u of sides[s].lanes[L].filter(isAlive)) {
        const bs = ab(u, 'broadside');
        if (bs) touched = touched.concat(splash(u, s, L, bs, 'broadside'));
        const mo = ab(u, 'mortar');
        if (mo) {
          const t = frontOf(e, CENTER);
          if (t) { unitStrike(u, s, t, e, mo, { lane: CENTER, flags: { mortar: true, ranged: true } }); touched.push(CENTER); }
          else {
            sides[e].heroHp -= mo;
            events.push({ t: 'hit', lane: CENTER, srcLane: L, side: s, src: u.uid, targetSide: e, target: 'hero', dmg: mo, heroHp: sides[e].heroHp, mortar: true, ranged: true });
          }
        }
      }
    }
    if (touched.length) {
      removeDead([L, ...touched]);
      for (const L2 of touched) if (L2 < L) compact(L2);
    }
    // b) Emboscada: golpean antes que nadie (simultáneas entre sí)
    const amb = [];
    for (let s = 0; s < 2; s++) for (const u of sides[s].lanes[L]) {
      if (isAlive(u) && ab(u, 'ambush')) { resolved.add(`${u.uid}:${L}`); if (!stunCheck(u, s, L)) amb.push(strike(u, s, L, 'ambush', temp)); }
    }
    if (amb.length) { events.push({ t: 'ambush', lane: L }); applyHits(L, amb); }
    // c-d) Delante   e-f) Detrás
    strikeStep(L, 'front', temp);
    strikeStep(L, 'back', temp);
    // Doble golpe: los que lo tienen y siguen vivos golpean otra vez
    const dbl = [];
    for (let s = 0; s < 2; s++) for (const u of sides[s].lanes[L]) {
      if (isAlive(u) && ab(u, 'double') && !stunCheck(u, s, L)) dbl.push(strike(u, s, L, 'double', temp));
    }
    if (dbl.length) applyHits(L, dbl);
    compact(L);
  }
  for (let L = 0; L < NL; L++) compact(L);

  // 3) Final de ronda
  for (let s = 0; s < 2; s++) {
    for (let L = 0; L < NL; L++) {
      for (const u of sides[s].lanes[L]) {
        if (u.poison && u.hp > 0) {
          u.hp -= u.poison;
          events.push({ t: 'poison', lane: L, side: s, uid: u.uid, dmg: u.poison, hpAfter: u.hp });
        }
      }
    }
  }
  removeDead([...Array(NL).keys()]);
  for (let L = 0; L < NL; L++) compact(L);
  for (let s = 0; s < 2; s++) {
    for (let L = 0; L < NL; L++) {
      for (const u of sides[s].lanes[L]) {
        const sv = ab(u, 'survivor');
        if (sv && isAlive(u)) events.push({ t: 'draw', lane: L, side: s, uid: u.uid, n: sv, why: 'survivor' });
        const g = ab(u, 'growth');
        if (g) { u.atk += g; events.push({ t: 'grow', lane: L, side: s, uid: u.uid, amount: g, atk: u.atk }); }
        const r = ab(u, 'regen');
        if (r && u.hp < u.maxHp) {
          const amount = Math.min(r, u.maxHp - u.hp);
          u.hp += amount;
          events.push({ t: 'regen', lane: L, side: s, uid: u.uid, amount, hpAfter: u.hp });
        }
      }
    }
  }
  // Taberna: cura al compañero y a los de los carriles de los lados
  for (let s = 0; s < 2; s++) for (let L = 0; L < NL; L++) for (const u of sides[s].lanes[L]) {
    const tv = ab(u, 'tavern');
    if (!tv || u.hp <= 0) continue;
    const targets = [...sides[s].lanes[L].filter(x => x !== u), ...(sides[s].lanes[L - 1] || []), ...(sides[s].lanes[L + 1] || [])];
    for (const t of targets) {
      if (t.hp <= 0 || t.hp >= t.maxHp) continue;
      const amount = Math.min(tv, t.maxHp - t.hp);
      t.hp += amount;
      events.push({ t: 'tavern', side: s, src: u.uid, uid: t.uid, amount, hpAfter: t.hp });
    }
  }
  // Sorpresa: el barril que sobrevive se rompe y sale otra carta (coste 2 a 5)
  for (let s = 0; s < 2; s++) for (let L = 0; L < NL; L++) {
    const lane = sides[s].lanes[L];
    for (let i = 0; i < lane.length; i++) {
      const u = lane[i];
      if (u.hp <= 0 || !ab(u, 'surprise')) continue;
      const partner = lane.find(x => x !== u);
      let pool = CARDS.filter(c => c.cost >= 2 && c.cost <= 5 && !c.token && !c.abilities.some(a => a.key === 'surprise'));
      if (partner && !partner.bff) pool = pool.filter(c => c.bff);
      const c = pool[Math.min(pool.length - 1, Math.floor(rng() * pool.length))];
      const nu = { uid: `${u.uid}~${c.id}`, cardId: c.id, name: c.name, atk: c.atk, hp: c.hp, maxHp: c.hp, bff: c.bff, abilities: c.abilities };
      lane[i] = nu;
      where.set(nu.uid, { s, L });
      events.push({ t: 'transform', lane: L, side: s, uid: u.uid, unit: { uid: nu.uid, cardId: nu.cardId, atk: nu.atk, hp: nu.hp, maxHp: nu.maxHp, bff: nu.bff } });
    }
  }
  for (let s = 0; s < 2; s++) for (let L = 0; L < NL; L++) for (const u of sides[s].lanes[L]) {
    delete u.isNew; delete u.killedBy; delete u.dead; delete u.dodged;
  }
  events.push({ t: 'end', heroHp: [sides[0].heroHp, sides[1].heroHp] });
  return { sides: sides.map(s => ({ heroHp: s.heroHp, lanes: s.lanes })), events };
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
