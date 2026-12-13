// ============================================================
// VALIDACIÓN DE FORMACIONES Y REGLA BFF
// Este archivo se ejecuta igual en el navegador y en el servidor.
// El servidor SIEMPRE vuelve a validar: el navegador solo avisa.
// ============================================================
import { GAME_CONFIG } from './config.js';

// Un carril es un array ordenado: [delante, detrás]. Cada elemento solo
// necesita la propiedad booleana "bff".
// Reglas (no modificar):
//  - 0 o 1 personaje: siempre válido.
//  - 2 personajes: válido solo si al menos uno tiene BFF.
//  - Más de 2: nunca válido.
export function validateLane(units, cfg = GAME_CONFIG) {
  if (!Array.isArray(units)) return { ok: false, reason: 'Carril mal formado.' };
  if (units.length > cfg.maxUnitsPerLane) {
    return { ok: false, reason: `Un carril admite como máximo ${cfg.maxUnitsPerLane} personajes.` };
  }
  if (units.length === 2 && !units[0].bff && !units[1].bff) {
    return { ok: false, reason: 'Dos personajes sin BFF no pueden compartir carril.' };
  }
  return { ok: true };
}

export function validateFormation(lanes, cfg = GAME_CONFIG) {
  if (!Array.isArray(lanes) || lanes.length !== cfg.lanes) {
    return { ok: false, reason: `La formación debe tener exactamente ${cfg.lanes} carriles.` };
  }
  for (let i = 0; i < lanes.length; i++) {
    const r = validateLane(lanes[i], cfg);
    if (!r.ok) return { ok: false, lane: i, reason: `Carril ${i + 1}: ${r.reason}` };
  }
  return { ok: true };
}

// ¿Puede colocarse "unit" en un carril que ya contiene "existing"?
export function canJoinLane(existing, unit, cfg = GAME_CONFIG) {
  return validateLane([...existing, unit], cfg).ok;
}

// Construye la formación resultante a partir del tablero actual (personajes
// que sobrevivieron, que no se pueden mover) y de las colocaciones nuevas.
//   board: array[5] de arrays de unidades existentes (con .uid y .bff)
//   placements: [{ uid, lane (0-4), pos: 'front'|'back' }]
//   handLookup(uid) -> { bff, cost, ... } o null si no está en la mano
// Devuelve { ok, lanes, cost, reason }
export function applyPlacements(board, placements, handLookup, cfg = GAME_CONFIG) {
  if (!Array.isArray(placements)) return { ok: false, reason: 'Colocaciones mal formadas.' };
  const lanes = board.map(l => [...l]);
  const used = new Set();
  let cost = 0;
  // Primero los que van delante, luego los de detrás, para que el orden sea estable.
  const sorted = [...placements].sort((a, b) => (a.pos === 'front' ? 0 : 1) - (b.pos === 'front' ? 0 : 1));
  for (const p of sorted) {
    if (!p || typeof p !== 'object') return { ok: false, reason: 'Colocación inválida.' };
    const lane = p.lane;
    if (!Number.isInteger(lane) || lane < 0 || lane >= cfg.lanes) return { ok: false, reason: 'Carril inexistente.' };
    if (p.pos !== 'front' && p.pos !== 'back') return { ok: false, reason: 'Posición inválida.' };
    if (used.has(p.uid)) return { ok: false, reason: 'La misma carta no puede colocarse dos veces.' };
    const card = handLookup(p.uid);
    if (!card) return { ok: false, reason: 'Esa carta no está en tu mano.' };
    used.add(p.uid);
    cost += card.cost;
    const unit = { ...card, uid: p.uid, isNew: true };
    if (lanes[lane].length >= cfg.maxUnitsPerLane) {
      return { ok: false, lane, reason: `Carril ${lane + 1}: ya está completo.` };
    }
    if (p.pos === 'front') lanes[lane].unshift(unit); else lanes[lane].push(unit);
  }
  const v = validateFormation(lanes, cfg);
  if (!v.ok) return { ...v, lanes };
  return { ok: true, lanes, cost };
}
