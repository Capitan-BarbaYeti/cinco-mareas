// ============================================================
// FÓRMULA DE RECOMPENSAS (única, centralizada)
// monedas = round(base × factorResultado × producto(multiplicadores))
// ============================================================
import { GAME_CONFIG } from './config.js';

// result: 'win' | 'draw' | 'loss'
// multipliers: [{ name, value }] (eventos y temporada activos)
export function computeReward(result, multipliers = [], cfg = GAME_CONFIG) {
  const r = cfg.rewards;
  const factor = result === 'win' ? 1 : result === 'draw' ? r.drawFactor : r.lossFactor;
  const valid = multipliers.filter(m => typeof m.value === 'number' && m.value > 0);
  const total = valid.reduce((acc, m) => acc * m.value, 1);
  const coins = Math.round(r.baseWinCoins * factor * total);
  const parts = [`${r.baseWinCoins} base`, `× ${factor} (${result === 'win' ? 'victoria' : result === 'draw' ? 'empate' : 'derrota'})`];
  if (factor > 0) for (const m of valid) parts.push(`× ${m.value} (${m.name})`);
  return {
    coins,
    base: r.baseWinCoins,
    factor,
    multipliers: factor > 0 ? valid : [],
    totalMultiplier: factor > 0 ? total : 1,
    rankPoints: r.rankPoints[result] ?? 0,
    formula: `${parts.join(' ')} = ${coins}`,
  };
}
