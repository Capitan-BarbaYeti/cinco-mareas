// Partidas SIN CONEXIÓN contra bots: el mismo motor de partida que usa el
// servidor, pero ejecutado en el navegador. Son de práctica: no dan doblones
// ni puntos (así nadie puede hacer trampas desde su navegador).
import { Match } from '/shared/match-core.js';
import { CREW_BY_ID, botPlan } from '/shared/bots.js';
import { GAME_CONFIG } from '/shared/config.js';
import { STARTER_DECK } from '/shared/cards.js';
import { store, emitLocal, api } from './core.js';

let current = null; // { match, crewId }

export async function startBotMatch(crewId) {
  const crew = CREW_BY_ID[crewId];
  if (!crew) throw new Error('Tripulación desconocida.');
  if (current && current.match.phase !== 'over') current.match.finish(1, 'surrender');
  let deck = STARTER_DECK;
  try {
    const d = await api('/decks');
    const active = d.decks.find(x => x.active && x.valid);
    if (active) deck = active.cards;
  } catch { /* sin conexión: mazo inicial */ }
  const p = store.me?.profile || { username: 'Tú', avatar: 'skull', heroId: 'h_barbaferro', cardBack: 'back_classic' };
  const cfg = { ...GAME_CONFIG, timers: { ...GAME_CONFIG.timers, prepSeconds: 600, disconnectGraceSeconds: 99999 } };
  let match;
  const hooks = {
    send: (userId, ev, payload) => {
      if (userId === 'me') { setTimeout(() => emitLocal(ev, payload), 0); return; }
      // El bot a veces contesta a los emotes, y a veces provoca él.
      if (ev === 'match:emote' && payload.side === 0 && Math.random() < .6) {
        const pick = ['happy', 'sad', 'angry'][Math.floor(Math.random() * 3)];
        setTimeout(() => match.phase !== 'over' && match.emote('bot', pick), 900 + Math.random() * 900);
      }
      if (ev === 'match:combat' && Math.random() < .3) {
        const hp = payload.heroHp, me = 1; // índice del bot
        const pick = hp[me] < hp[1 - me] ? 'angry' : 'happy';
        setTimeout(() => match.phase !== 'over' && match.emote('bot', pick), 2500 + Math.random() * 2000);
      }
      // El bot "piensa" un momento y confirma su formación.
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
      { userId: 'me', username: p.username, avatar: p.avatar, heroId: p.heroId, cardBack: p.cardBack, deck },
      { userId: 'bot', username: crew.captain, avatar: 'skull', heroId: crew.heroId, cardBack: 'back_abyss', deck: crew.deck, hp: crew.hp },
    ],
  });
  current = { match, crewId };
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
  if (ev === 'match:state') return { ok: true, state: m.viewFor('me') };
  if (ev === 'match:confirm') return m.confirm('me', data.placements);
  if (ev === 'match:surrender') { m.surrender('me'); return { ok: true }; }
  if (ev === 'match:emote') return m.emote('me', data.emote);
  return { ok: false, error: 'Acción no disponible sin conexión.' };
}
export const currentCrewId = () => current?.crewId;
export function leaveOffline() { if (current?.match.phase === 'over') { current = null; store.offline = null; } }
