// Partidas SIN CONEXIÓN contra bots: el mismo motor de partida que usa el
// servidor, pero ejecutado en el navegador. Son de práctica: no dan doblones
// ni puntos (así nadie puede hacer trampas desde su navegador).
import { Match } from '/shared/match-core.js';
import { CREW_BY_ID, botPlan } from '/shared/bots.js';
import { GAME_CONFIG } from '/shared/config.js';
import { STARTER_DECK, CARDS } from '/shared/cards.js';
import { store, emitLocal, api } from './core.js';

let current = null; // { match, crewId }

// dev (solo panel de administrador): { myHp, botHp, energy, allCards, passiveBot, revealBot, handSize,
//   puppet (tú colocas también las cartas del rival), myTop / botTop (cartas que se roban primero) }
export async function startBotMatch(crewId, dev = null) {
  const crew = typeof crewId === 'object' ? crewId : CREW_BY_ID[crewId];
  if (!crew) throw new Error('Tripulación desconocida.');
  crewId = crew.id;
  if (current && current.match.phase !== 'over') current.match.finish(1, 'surrender');
  let deck = STARTER_DECK;
  if (!dev?.starterDeck) try {
    const d = await api('/decks');
    const active = d.decks.find(x => x.active && x.valid);
    if (active) deck = active.cards;
  } catch { /* sin conexión: mazo inicial */ }
  const p = store.me?.profile || { username: 'Tú', avatar: 'skull', heroId: 'h_barbaferro', cardBack: 'back_classic' };
  let cfg = { ...GAME_CONFIG, timers: { ...GAME_CONFIG.timers, prepSeconds: 600, disconnectGraceSeconds: 99999 } };
  if (dev) {
    if (dev.energy) cfg = { ...cfg, energy: { start: dev.energy, perRound: 0, max: dev.energy } };
    const tops = Math.max(dev.myTop?.length || 0, dev.botTop?.length || 0);
    if (tops > (dev.handSize || cfg.hand.initialDraw)) dev = { ...dev, handSize: Math.min(10, tops) };
    if (dev.handSize) cfg = { ...cfg, hand: { ...cfg.hand, initialDraw: dev.handSize, maxSize: Math.max(cfg.hand.maxSize, dev.handSize) } };
    if (dev.allCards) {
      // Mazo con todas las cartas (una de cada, barajadas por el motor) para probarlas.
      deck = CARDS.map(c => c.id);
      cfg = { ...cfg, deck: { ...cfg.deck, size: deck.length } };
    }
  }
  let match;
  const puppet = !!dev?.puppet;
  const hooks = {
    send: (userId, ev, payload) => {
      if (puppet) {
        // Modo marioneta: la pantalla muestra el estado de quien estés controlando ahora;
        // el resto de avisos (combate, chat…) se ven desde tu lado.
        if (ev === 'match:state') { if (userId === current?.control) setTimeout(() => emitLocal(ev, match.viewFor(current.control)), 0); return; }
        if (userId === 'me') setTimeout(() => emitLocal(ev, payload), 0);
        return;
      }
      if (userId === 'me') { setTimeout(() => emitLocal(ev, payload), 0); return; }
      // El bot a veces contesta a los emotes, y a veces provoca él.
      if (ev === 'match:emote' && payload.side === 0 && Math.random() < .6) {
        const pick = ['happy', 'sad', 'angry'][Math.floor(Math.random() * 3)];
        setTimeout(() => match.phase !== 'over' && match.emote('bot', pick), 900 + Math.random() * 900);
      }
      if (ev === 'match:chat' && payload.side === 0 && Math.random() < .75) {
        const lines = ['¡Ja! Habla todo lo que quieras, grumete.', 'Te voy a usar de ancla.', 'Mi loro pelea mejor que tú.', '¿Eso es todo? Mi abuela abordaba más fuerte.',
          'Calla y pelea.', 'Ron para mí, tablón para ti.', 'Bonitas palabras para alguien que va a acabar en el fondo del mar.', 'Arrr…'];
        setTimeout(() => match.phase !== 'over' && match.chat('bot', lines[Math.floor(Math.random() * lines.length)]), 1200 + Math.random() * 1500);
      }
      if (ev === 'match:combat' && Math.random() < .3) {
        const hp = payload.heroHp, me = 1; // índice del bot
        const pick = hp[me] < hp[1 - me] ? 'angry' : 'happy';
        setTimeout(() => match.phase !== 'over' && match.emote('bot', pick), 2500 + Math.random() * 2000);
      }
      // El bot "piensa" un momento y confirma su formación.
      if (ev === 'match:state' && payload.phase === 'prep' && !payload.me.confirmed && dev?.passiveBot) {
        setTimeout(() => { if (match.phase === 'prep' && match.round === payload.round) match.confirm('bot', []); }, 300);
        return;
      }
      if (ev === 'match:state' && payload.phase === 'prep' && !payload.me.confirmed) {
        const round = payload.round;
        setTimeout(() => {
          if (match.phase !== 'prep' || match.round !== round) return;
          let plan = [];
          try { plan = botPlan(payload, crew.ai); } catch (e) { console.error(e); }
          const r = match.confirm('bot', plan);
          if (!r.ok) match.confirm('bot', []);
        }, 700 + Math.random() * 1400);
      }
    },
    onEnd: async () => ({}),
    onClosed: () => {},
  };
  match = new Match({
    mode: 'bot', cfg, hooks,
    players: [
      { userId: 'me', username: p.username, avatar: p.avatar, heroId: p.heroId, look: p.look, cardBack: p.cardBack, deck, hp: dev?.myHp || undefined, top: dev?.myTop },
      { userId: 'bot', username: crew.captain, avatar: 'skull', heroId: crew.heroId, look: crew.look, cardBack: 'back_abyss', deck: dev?.allCards ? CARDS.map(c => c.id) : crew.deck, hp: dev?.botHp || crew.hp, top: dev?.botTop },
    ],
  });
  current = { match, crewId, dev, control: 'me' };
  store.offline = current;
  store.matchId = match.id;
  location.hash = '#/partida';
  match.start();
  return match;
}

// Mismas peticiones que la partida online, resueltas en local.
export function offlineRequest(ev, data) {
  const m = current?.match;
  if (!m) return { ok: false, error: 'No hay ninguna partida sin conexión.' };
  if (ev === 'match:state') return { ok: true, state: m.viewFor(current.control || 'me') };
  if (ev === 'match:confirm' && current.dev?.puppet) {
    if (current.control === 'me') {
      // Primero colocas tú; luego la pantalla pasa al lado del rival.
      const r = m.confirm('me', data.placements);
      if (r.ok && m.phase === 'prep') { current.control = 'bot'; setTimeout(() => emitLocal('match:state', m.viewFor('bot')), 0); }
      return r;
    }
    const was = current.control; current.control = 'me';
    emitLocal('match:state', m.viewFor('me')); // el combate se ve desde tu lado
    const r = m.confirm('bot', data.placements);
    if (!r.ok) { current.control = was; setTimeout(() => emitLocal('match:state', m.viewFor('bot')), 0); }
    return r;
  }
  if (ev === 'match:confirm') return m.confirm('me', data.placements);
  if (ev === 'match:surrender') { m.surrender('me'); return { ok: true }; }
  if (ev === 'match:emote') return m.emote('me', data.emote);
  if (ev === 'match:chat') return m.chat('me', data.text);
  return { ok: false, error: 'Acción no disponible sin conexión.' };
}
export const currentCrewId = () => current?.crewId;
export function leaveOffline() { if (current?.match.phase === 'over') { current = null; store.offline = null; } }

// Para el modo desarrollador: ver la mano del bot.
export function devBotPeek() {
  if (!current?.dev?.revealBot) return null;
  const bot = current.match.players[1];
  return { hand: bot.hand.map(c => c.cardId), deckLeft: bot.pile?.length ?? null };
}
export const currentDev = () => current?.dev || null;
export const puppetSide = () => (current?.dev?.puppet && current.match.phase === 'prep' && current.control === 'bot') ? 1 : 0;
