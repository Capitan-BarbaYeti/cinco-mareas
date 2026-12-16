// ============================================================
// PARTIDA AUTORITATIVA
// Todo el estado vive aquí, en el servidor. Cada jugador recibe una
// "vista" que NUNCA contiene la mano del rival ni sus colocaciones
// pendientes antes de la revelación.
// ============================================================
// Este módulo se usa en el servidor (partidas online) y en el navegador
// (partidas sin conexión contra bots). El azar se puede inyectar: el
// servidor usa el generador criptográfico de Node.
import { GAME_CONFIG, energyForRound } from './config.js';
import { CARD_BY_ID } from './cards.js';
import { applyPlacements } from './formation.js';
import { tideCard } from './tides.js';
import { resolveCombat, checkOutcome } from './combat.js';

// Rescate: solo vuelven cartas normales que cumplan el coste; nunca legendarias,
// fichas, ni otras cartas de Rescate (así no hay bucles infinitos).
export function canRecover(cardId, max = 99) {
  const c = CARD_BY_ID[cardId];
  return !!c && !c.token && c.rarity !== 'legendaria' && c.cost <= max
    && !(c.abilities || []).some(a => a.key === 'salvage' || a.key === 'wake');
}

let randomInt = (a, b) => a + Math.floor(Math.random() * (b - a));
let randomUUID = () => (globalThis.crypto?.randomUUID?.() || 'loc-' + Date.now().toString(36) + Math.random().toString(36).slice(2));
export function setRandomSource(intFn, uuidFn) { randomInt = intFn; randomUUID = uuidFn; }

function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) { const j = randomInt(0, i + 1); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

// Datos públicos de una unidad (lo que se ve en el tablero).
function publicUnit(u) {
  return { uid: u.uid, cardId: u.cardId, atk: u.atk, hp: u.hp, maxHp: u.maxHp, bff: u.bff, poison: u.poison || 0, revived: !!u.revived, stunned: !!u.stunned };
}

export const EMOTES = ['happy', 'sad', 'angry'];

export class Match {
  // players: [{ userId, username, avatar, heroId, cardBack, deck: [cardId] }] x2
  // hooks: { send(userId, event, payload), onEnd(match) -> Promise<rewardsByUser>, onClosed(match) }
  constructor({ players, mode, hooks, cfg = GAME_CONFIG, id = randomUUID(), meta = null }) {
    this.id = id;
    this.mode = mode;
    this.meta = meta;
    this.cfg = cfg;
    this.hooks = hooks;
    this.round = 0;
    this.phase = 'starting';
    this.deadline = null;
    this.timers = new Set();
    this.log = [];
    this.seq = 0;
    this.result = null;
    this.players = players.map((p, i) => ({
      idx: i,
      userId: p.userId, username: p.username, avatar: p.avatar, heroId: p.heroId, look: p.look || null, cardBack: p.cardBack,
      hp: p.hp ?? cfg.heroStartHp, maxHp: p.hp ?? cfg.heroStartHp,
      deckList: p.deck,
      // top: cartas fijas que se roban primero (solo partidas de prueba del administrador)
      pile: [...(p.top || []), ...shuffle(p.deck)].map(cardId => ({ uid: `${i}-${++this.seq}-${randomInt(1e6, 1e7)}`, cardId })),
      hand: [],
      used: [],          // cartas ya jugadas (para Rescate)
      bonus: { draw: 0, recover: [] }, // robos extra para la próxima ronda
      board: Array.from({ length: cfg.lanes }, () => []),
      confirmed: false,
      pending: null,      // formación confirmada, oculta hasta la revelación
      energy: 0,
      connected: true,
      dcTimer: null,
    }));
  }

  get userIds() { return this.players.map(p => p.userId); }
  indexOf(userId) { return this.players.findIndex(p => p.userId === userId); }

  later(ms, fn) {
    const t = setTimeout(() => { this.timers.delete(t); fn(); }, ms);
    this.timers.add(t);
    return t;
  }
  clearTimers() { for (const t of this.timers) clearTimeout(t); this.timers.clear(); }

  draw(p, n) {
    for (let i = 0; i < n; i++) {
      // Marea Maldita: el mazo nunca se acaba (se vuelve a barajar entero).
      if (!p.pile.length && this.cfg.tide?.mods?.refill) p.pile = shuffle(p.deckList).map(cardId => ({ uid: `${p.idx}-${++this.seq}-${randomInt(1e6, 1e7)}`, cardId }));
      if (!p.pile.length) break;
      const c = p.pile.shift();
      if (p.hand.length < this.cfg.hand.maxSize) p.hand.push(c);
    }
  }

  // Robos extra ganados con cartas en la ronda anterior. Con la mano llena no se roba
  // (la carta se queda en el mazo, no se pierde).
  applyBonus(p) {
    const b = p.bonus; p.bonus = { draw: 0, recover: [] };
    for (let i = 0; i < b.draw && p.pile.length && p.hand.length < this.cfg.hand.maxSize; i++) p.hand.push(p.pile.shift());
    for (const r of b.recover) for (let i = 0; i < r.n && p.hand.length < this.cfg.hand.maxSize; i++) {
      const ok = p.used.map((id, k) => [id, k]).filter(([id]) => canRecover(id, r.max));
      if (!ok.length) break;
      const [cardId, k] = ok[randomInt(0, ok.length)];
      p.used.splice(k, 1);
      p.hand.push({ uid: `${p.idx}-${++this.seq}-${randomInt(1e6, 1e7)}`, cardId, recovered: true });
    }
  }

  start() {
    for (const p of this.players) this.draw(p, this.cfg.hand.initialDraw);
    this.startPrep();
  }

  startPrep() {
    if (this.phase === 'over') return;
    this.round += 1;
    this.phase = 'prep';
    for (const p of this.players) {
      if (this.round > 1) this.draw(p, this.cfg.hand.drawPerRound);
      this.applyBonus(p);
      if (this.cfg.tide?.mods?.refill) this.draw(p, this.cfg.hand.maxSize - p.hand.length);
      p.confirmed = false;
      p.pending = null;
      p.energy = energyForRound(this.round, this.cfg);
    }
    this.deadline = Date.now() + this.cfg.timers.prepSeconds * 1000;
    const roundAtStart = this.round;
    this.later(this.cfg.timers.prepSeconds * 1000, () => this.onPrepTimeout(roundAtStart));
    this.broadcastState();
  }

  // Tiempo agotado: quien no confirmó, confirma lo que no tiene (no coloca nada).
  onPrepTimeout(round) {
    if (this.phase !== 'prep' || this.round !== round) return;
    for (const p of this.players) if (!p.confirmed) this.lockIn(p, [], true);
    this.tryResolve();
  }

  // Petición del cliente: confirmar formación con las colocaciones nuevas.
  confirm(userId, placements) {
    const i = this.indexOf(userId);
    if (i < 0) return { ok: false, error: 'No juegas esta partida.' };
    if (this.phase !== 'prep') return { ok: false, error: 'Ahora no se pueden colocar cartas.' };
    const p = this.players[i];
    if (p.confirmed) return { ok: false, error: 'Tu formación ya está bloqueada.' };
    if (!Array.isArray(placements) || placements.length > this.cfg.hand.maxSize) return { ok: false, error: 'Formación mal formada.' };
    const res = this.lockIn(p, placements, false);
    if (!res.ok) return res;
    this.tryResolve();
    return { ok: true };
  }

  lockIn(p, placements, auto) {
    const handLookup = uid => {
      const h = p.hand.find(c => c.uid === uid);
      if (!h) return null;
      const card = CARD_BY_ID[h.cardId];
      // Las estadísticas salen SIEMPRE del catálogo del servidor.
      return tideCard({ cardId: card.id, name: card.name, atk: card.atk, hp: card.hp, maxHp: card.hp, bff: card.bff,
        cost: card.cost, abilities: card.abilities }, this.cfg.tide);
    };
    const res = applyPlacements(p.board, placements, handLookup, this.cfg);
    if (!res.ok) return { ok: false, error: res.reason };
    if (res.cost > p.energy) return { ok: false, error: `Energía insuficiente: necesitas ${res.cost} y tienes ${p.energy}.` };
    p.pending = { lanes: res.lanes, placedUids: placements.map(x => x.uid), cost: res.cost, auto };
    p.confirmed = true;
    this.broadcastState();
    return { ok: true };
  }

  tryResolve() {
    if (this.phase !== 'prep') return;
    if (!this.players.every(p => p.confirmed)) return;
    this.resolveRound();
  }

  resolveRound() {
    this.phase = 'combat'; // bloquea cualquier cambio y una segunda resolución
    this.clearTimers();
    const round = this.round;
    const deployed = this.players.map(p => (p.pending.placedUids || []).length);
    for (const p of this.players) {
      const placed = new Set(p.pending.placedUids);
      for (const c of p.hand) if (placed.has(c.uid)) p.used.push(c.cardId);
      p.hand = p.hand.filter(c => !placed.has(c.uid));
    }
    const revealed = this.players.map(p => p.pending.lanes.map(l => l.map(u => ({ ...publicUnit(u), isNew: !!u.isNew }))));
    const { sides, events } = resolveCombat(this.players.map(p => ({ heroHp: p.hp, maxHp: p.maxHp, lanes: p.pending.lanes })), this.cfg, () => randomInt(0, 1_000_000_000) / 1_000_000_000);
    this.players.forEach((p, i) => { p.hp = sides[i].heroHp; p.board = sides[i].lanes; p.pending = null; });
    for (const e of events) {
      if (e.t === 'draw') this.players[e.side].bonus.draw += e.n;
      if (e.t === 'recover') this.players[e.side].bonus.recover.push({ n: e.n, max: e.max });
    }
    // Marea Maldita: al final de la ronda se lleva a todos los personajes.
    if (this.cfg.tide?.mods?.wipe && this.players.some(p => p.board.some(l => l.length))) {
      events.push({ t: 'wipe' });
      for (const p of this.players) p.board = Array.from({ length: this.cfg.lanes }, () => []);
    }
    const outcome = checkOutcome(this.players.map(p => p.hp), round, this.cfg);
    const summary = {
      round,
      damageToHero: [0, 0], kills: [0, 0], deployed,
    };
    for (const e of events) {
      if (e.t === 'hit' && e.target === 'hero') summary.damageToHero[e.targetSide] += e.dmg;
      if (e.t === 'deathblast') summary.damageToHero[e.targetSide] += e.dmg;
      if (e.t === 'death') summary.kills[1 - e.side] += 1;
    }
    this.log.push(summary);
    // Mismo resultado de revelación y combate para los dos jugadores.
    for (const p of this.players) {
      this.hooks.send(p.userId, 'match:combat', {
        matchId: this.id, round, you: p.idx, revealed, events, heroHp: this.players.map(x => x.hp),
      });
    }
    if (outcome.over) {
      this.finish(outcome.winner, outcome.reason);
    } else {
      const animMs = Math.min(18000, this.cfg.timers.revealSeconds * 1000 + events.length * 380);
      this.later(animMs, () => this.startPrep());
    }
  }

  // Emotes: solo tres caras permitidas y como mucho uno cada 2 segundos por jugador.
  emote(userId, key, now = Date.now()) {
    const i = this.indexOf(userId);
    if (i < 0 || this.phase === 'over') return { ok: false, error: 'No estás en esta partida.' };
    if (!EMOTES.includes(key)) return { ok: false, error: 'Emote desconocido.' };
    const p = this.players[i];
    if (p.lastEmote && now - p.lastEmote < 2000) return { ok: false, error: 'Espera un momento antes de otro emote.' };
    p.lastEmote = now;
    for (const q of this.players) this.hooks.send(q.userId, 'match:emote', { matchId: this.id, side: i, emote: key });
    return { ok: true };
  }

  // Chat de partida: frases cortas, como mucho una por segundo.
  chat(userId, text, now = Date.now()) {
    const i = this.indexOf(userId);
    if (i < 0) return { ok: false, error: 'No estás en esta partida.' };
    const clean = String(text).replace(/[\u0000-\u001F\u007F]/g, ' ').replace(/\s+/g, ' ').trim();
    if (!clean) return { ok: false, error: 'El mensaje está vacío.' };
    if (clean.length > 140) return { ok: false, error: 'Máximo 140 caracteres.' };
    const p = this.players[i];
    if (p.lastChat && now - p.lastChat < 1000) return { ok: false, error: 'Vas muy rápido.' };
    p.lastChat = now;
    for (const q of this.players) this.hooks.send(q.userId, 'match:chat', { matchId: this.id, side: i, name: p.username, text: clean });
    return { ok: true };
  }

  surrender(userId) {
    const i = this.indexOf(userId);
    if (i < 0 || this.phase === 'over') return;
    this.finish(1 - i, 'surrender');
  }

  disconnected(userId) {
    const i = this.indexOf(userId);
    if (i < 0 || this.phase === 'over') return;
    const p = this.players[i];
    p.connected = false;
    clearTimeout(p.dcTimer);
    p.dcTimer = this.later(this.cfg.timers.disconnectGraceSeconds * 1000, () => {
      if (!p.connected && this.phase !== 'over') this.finish(1 - i, 'abandon');
    });
    this.broadcastState();
  }

  reconnected(userId) {
    const i = this.indexOf(userId);
    if (i < 0) return;
    const p = this.players[i];
    p.connected = true;
    if (p.dcTimer) { clearTimeout(p.dcTimer); this.timers.delete(p.dcTimer); p.dcTimer = null; }
    this.broadcastState();
  }

  async finish(winner, reason) {
    if (this.phase === 'over') return; // nunca dos veces
    this.phase = 'over';
    this.clearTimers();
    for (const p of this.players) { clearTimeout(p.dcTimer); }
    this.result = { winner, reason, rounds: this.round, finalHp: this.players.map(p => p.hp) };
    let rewards = {};
    try {
      rewards = await this.hooks.onEnd({ id: this.id, mode: this.mode, userIds: this.userIds, winner, reason, rounds: this.round,
        finalHp: this.players.map(p => p.hp), stats: this.stats() }) || {};
    } catch (e) {
      console.error('[match] error guardando el resultado', e);
    }
    for (const p of this.players) {
      const r = rewards[p.userId];
      this.hooks.send(p.userId, 'match:over', {
        matchId: this.id, mode: this.mode, meta: this.meta, you: p.idx, winner, reason, rounds: this.round,
        result: winner === null ? 'draw' : winner === p.idx ? 'win' : 'loss',
        heroes: this.players.map(x => ({ name: x.username, heroId: x.heroId, look: x.look, hp: x.hp })),
        log: this.log,
        reward: r ? { coins: r.reward.coins, formula: r.reward.formula, multipliers: r.reward.multipliers,
          rankPoints: r.reward.rankPoints, granted: r.granted, before: r.before, after: r.after, totalCoins: r.coins,
          limitReached: r.reward.limitReached, remainingToday: r.reward.remainingToday } : null,
      });
    }
    this.hooks.onClosed?.(this);
  }

  // Vista personalizada: solo lo que este jugador tiene derecho a ver.
  // Estadísticas de cada jugador (para las misiones diarias)
  stats() {
    return this.players.map((p, i) => this.log.reduce((acc, r) => {
      acc.deployed += r.deployed?.[i] || 0; acc.heroDmg += r.damageToHero?.[1 - i] || 0; acc.kills += r.kills?.[i] || 0; return acc;
    }, { deployed: 0, heroDmg: 0, kills: 0 }));
  }

  viewFor(userId) {
    const i = this.indexOf(userId);
    const me = this.players[i], op = this.players[1 - i];
    return {
      matchId: this.id, mode: this.mode, you: i, round: this.round, phase: this.phase, tide: this.cfg.tide || null,
      deadline: this.deadline, serverNow: Date.now(),
      me: {
        username: me.username, avatar: me.avatar, heroId: me.heroId, look: me.look, hp: me.hp, maxHp: me.maxHp, energy: me.energy,
        hand: me.hand.map(c => ({ uid: c.uid, cardId: c.cardId })),
        usedCount: me.used.length,
        board: me.board.map(l => l.map(publicUnit)),
        confirmed: me.confirmed,
        // Tu propia formación bloqueada (para poder recargar la página).
        locked: me.pending ? me.pending.lanes.map(l => l.map(u => ({ ...publicUnit(u), isNew: !!u.isNew }))) : null,
        pileCount: me.pile.length,
      },
      opp: {
        username: op.username, avatar: op.avatar, heroId: op.heroId, look: op.look, cardBack: op.cardBack, hp: op.hp, maxHp: op.maxHp,
        board: op.board.map(l => l.map(publicUnit)), // solo personajes ya revelados en rondas anteriores
        handCount: op.hand.length, pileCount: op.pile.length,
        confirmed: op.confirmed, connected: op.connected,
      },
      result: this.result,
    };
  }

  // Lo que ve un espectador: solo lo público (nunca manos ni formaciones sin revelar).
  spectatorView() {
    return {
      matchId: this.id, mode: this.mode, round: this.round, phase: this.phase, tide: this.cfg.tide || null, deadline: this.deadline, serverNow: Date.now(),
      sides: this.players.map(p => ({ username: p.username, avatar: p.avatar, look: p.look, hp: p.hp, maxHp: p.maxHp,
        board: p.board.map(l => l.map(publicUnit)), handCount: p.hand.length, confirmed: p.confirmed })),
      result: this.result,
    };
  }

  broadcastState() {
    for (const p of this.players) this.hooks.send(p.userId, 'match:state', this.viewFor(p.userId));
  }
}
