// ============================================================
// MAREAS DE LA SEMANA: cada lunes cambia una regla especial para todas las
// partidas online, contra bots y de torneo (las dos partes juegan con la misma).
// El tutorial y las pruebas del panel no la usan.
// ============================================================
import { GAME_CONFIG } from './config.js';

export const TIDES = [
  { id: 'niebla', icon: '🌫', name: 'Niebla Espesa', desc: 'Todas las cartas tienen Esquiva: el primer golpe que reciben en cada ronda no les hace daño.',
    mods: { extra: [{ key: 'dodge', value: 1 }] } },
  { id: 'hermandad', icon: '🤝', name: 'Hermandad Pirata', desc: 'Todas las cartas tienen BFF: cualquier pareja puede compartir carril.',
    mods: { allBff: true } },
  { id: 'maldita', icon: '🌊', name: 'Marea Maldita', desc: 'Al final de cada ronda la marea se lleva a todos los personajes del tablero… pero cada ronda tu mano se rellena hasta el máximo.',
    mods: { wipe: true, refill: true } },
  { id: 'barriles', icon: '💥', name: 'Barriles Sueltos', desc: 'Todas las cartas tienen Pólvora 1: al morir, hacen 1 de daño al capitán enemigo.',
    mods: { extra: [{ key: 'deathblast', value: 1 }] } },
  { id: 'oro', icon: '💰', name: 'Fiebre del Oro', desc: '+2 de energía en cada ronda (tope 8) y robas una carta más por ronda.',
    mods: { energy: 2, draw: 1 } },
  { id: 'viento', icon: '⛵', name: 'Viento a Favor', desc: 'Todas las cartas tienen Crecimiento 1: ganan +1 de ataque al final de cada ronda que sobreviven.',
    mods: { extra: [{ key: 'growth', value: 1 }] } },
];
export const TIDE_BY_ID = Object.fromEntries(TIDES.map(t => [t.id, t]));

// Configuración de partida con la marea aplicada.
export function tideConfig(cfg = GAME_CONFIG, tide) {
  if (!tide) return cfg;
  const m = tide.mods || {};
  const out = { ...cfg, tide: { id: tide.id, name: tide.name, icon: tide.icon, desc: tide.desc, mods: m } };
  if (m.energy) out.energy = { ...cfg.energy, start: cfg.energy.start + m.energy, max: cfg.energy.max + m.energy };
  if (m.draw) out.hand = { ...cfg.hand, drawPerRound: cfg.hand.drawPerRound + m.draw };
  return out;
}

// Carta tal y como se juega con la marea (habilidades extra, BFF para todos).
export function tideCard(card, tide) {
  const m = tide?.mods;
  if (!m) return card;
  let abilities = card.abilities || [];
  for (const a of m.extra || []) if (!abilities.some(x => x.key === a.key)) abilities = [...abilities, a];
  return { ...card, abilities, bff: m.allBff ? true : card.bff };
}

// Semana actual (lunes 00:00, hora de España) y la marea al azar de esa semana,
// sin repetir la de la semana anterior.
const DAY = 86400000;
export function weekIndex(now = Date.now()) {
  const madrid = new Date(new Date(now).toLocaleString('en-US', { timeZone: 'Europe/Madrid' }));
  const offset = madrid.getTime() - new Date(now).getTime();
  const local = now + offset;
  return Math.floor((local - 4 * DAY) / (7 * DAY)); // el 5-1-1970 fue lunes
}
export function weekEnd(now = Date.now()) {
  const madrid = new Date(new Date(now).toLocaleString('en-US', { timeZone: 'Europe/Madrid' }));
  const offset = madrid.getTime() - new Date(now).getTime();
  return (weekIndex(now) + 1) * 7 * DAY + 4 * DAY - offset;
}
const hash = n => { let x = (n * 2654435761) >>> 0; x ^= x >>> 15; x = Math.imul(x, 2246822519) >>> 0; x ^= x >>> 13; return x >>> 0; };
export function randomTideFor(week) {
  const pick = w => hash(w * 7919 + 13) % TIDES.length;
  let prev = pick(week - 30);
  for (let w = week - 29; w <= week; w++) { let i = pick(w); if (i === prev) i = (i + 1) % TIDES.length; prev = i; }
  return TIDES[prev];
}
