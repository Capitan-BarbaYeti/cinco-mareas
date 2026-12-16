// ============================================================
// RANGOS COMPETITIVOS (se reinician cada temporada)
// Solo cuentan las partidas competitivas (emparejamiento público).
// Subir es fácil al principio y muy difícil al final: los umbrales
// crecen rápido y, a partir del rango 4, perder resta puntos.
// ============================================================
export const RANKS = [
  { name: 'Grumete',                     min: 0,   lose: 0, seasonCoins: 0,    color: '#8a7a6a' },
  { name: 'Marinero',                    min: 6,   lose: 0, seasonCoins: 50,   color: '#a08060' },
  { name: 'Artillero',                   min: 15,  lose: 0, seasonCoins: 100,  color: '#b0703a' },
  { name: 'Contramaestre',               min: 30,  lose: 1, seasonCoins: 150,  color: '#9aa3a3' },
  { name: 'Corsario',                    min: 55,  lose: 1, seasonCoins: 250,  color: '#5a9ab0' },
  { name: 'Bucanero',                    min: 90,  lose: 2, seasonCoins: 350,  color: '#4a8a5a' },
  { name: 'Capitán',                     min: 140, lose: 2, seasonCoins: 500,  color: '#c99a3a' },
  { name: 'Capitán Pirata',              min: 210, lose: 3, seasonCoins: 700,  color: '#b04030' },
  { name: 'Señor de los Mares',          min: 310, lose: 3, seasonCoins: 1000, color: '#8a5ac8' },
  { name: 'Leyenda de las Cinco Mareas', min: 450, lose: 4, seasonCoins: 1500, color: '#f0c040' },
];
export const RANK_GAIN = { win: 3, draw: 1 };

// Impulso de inicio de temporada: el rango vuelve a 0, pero durante los primeros días
// los puntos que GANAS (victorias y empates) se multiplican según el rango con el que
// terminaste la temporada anterior. Las derrotas no se multiplican.
export const SEASON_BOOST = { days: 7, mult: [1, 1.3, 1.3, 1.6, 1.6, 2, 2, 2.3, 2.6, 3] }; // por rango (Grumete … Leyenda)
export const boostFor = level => SEASON_BOOST.mult[Math.max(0, Math.min(SEASON_BOOST.mult.length - 1, (level || 1) - 1))];

export function rankIndex(points = 0) {
  let i = 0;
  for (let k = 0; k < RANKS.length; k++) if (points >= RANKS[k].min) i = k;
  return i;
}
export function rankInfo(points = 0) {
  const i = rankIndex(points);
  const r = RANKS[i], next = RANKS[i + 1] || null;
  return { index: i, level: i + 1, name: r.name, color: r.color, points, min: r.min,
    next: next ? { name: next.name, min: next.min, missing: next.min - points } : null,
    progress: next ? (points - r.min) / (next.min - r.min) : 1, losePenalty: r.lose, seasonCoins: r.seasonCoins };
}
// Cambio de puntos tras una partida competitiva. Nunca baja de 0.
export function rankDelta(result, points = 0, mult = 1) {
  if (result === 'win') return Math.round(RANK_GAIN.win * mult);
  if (result === 'draw') return Math.round(RANK_GAIN.draw * mult);
  const lose = Math.min(points, RANKS[rankIndex(points)].lose);
  return lose > 0 ? -lose : 0;
}
