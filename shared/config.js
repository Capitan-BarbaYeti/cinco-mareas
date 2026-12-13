// ============================================================
// CONFIGURACIÓN CENTRAL DEL JUEGO
// Todo valor que pueda cambiar vive aquí. Lo usan el servidor
// (autoridad) y el navegador (solo para mostrar y pre-validar).
// ============================================================

export const GAME_CONFIG = {
  heroStartHp: 20,            // Vida inicial del héroe (requisito: 20, configurable)
  lanes: 5,                   // Regla fundamental: exactamente 5 carriles
  maxUnitsPerLane: 2,         // Máximo absoluto por carril (regla BFF)

  deck: {
    size: 15,                 // Tamaño exacto del mazo
    maxCopies: 2,             // Copias máximas de una misma carta
    maxCopiesLegendary: 1,
  },

  hand: {
    initialDraw: 4,           // Cartas en la mano al empezar
    drawPerRound: 2,          // Cartas robadas al inicio de cada ronda (desde la 2ª)
    maxSize: 8,               // Si la mano está llena, la carta robada se descarta
  },

  energy: {
    start: 2,                 // Energía en la ronda 1
    perRound: 1,              // +1 por ronda
    max: 6,                   // Tope
    carryOver: false,         // La energía no usada se pierde
  },

  timers: {
    prepSeconds: 75,          // Tiempo para preparar la formación
    revealSeconds: 2,         // Pausa antes de mostrar el combate
    disconnectGraceSeconds: 45, // Tiempo para reconectar antes de perder por abandono
    inviteSeconds: 300,       // Caducidad de invitaciones a sala
  },

  maxRounds: 20,              // Límite de rondas (regla provisional, ver docs/REGLAS.md)

  // Reglas provisionales del combate (ver docs/REGLAS.md).
  combat: {
    backRowAttacks: true,     // El personaje de detrás también ataca
    unblockedHitsHero: true,  // Sin enemigos en el carril, el ataque va al héroe
    simultaneousStrikes: true // Los golpes de un mismo paso se aplican a la vez
  },

  rewards: {
    baseWinCoins: 100,        // Recompensa base por victoria
    drawFactor: 0.5,          // Empate: 50 %
    lossFactor: 0,            // Derrota: 0 recursos de victoria
    rankPoints: { win: 3, draw: 1, loss: 0 },
  },

  economy: {
    startingCoins: 300,
    cardPrice: { comun: 60, rara: 150, epica: 350, legendaria: 800 },
    packPrice: 200,           // Cofre de 3 cartas
    packSize: 3,
    packOdds: { comun: 0.62, rara: 0.27, epica: 0.09, legendaria: 0.02 },
  },

  // Recompensas de progreso de temporada (por puntos de clasificación).
  seasonTiers: [
    { points: 3,  coins: 50 },
    { points: 9,  coins: 100 },
    { points: 18, coins: 150 },
    { points: 30, coins: 250 },
    { points: 45, coins: 400 },
  ],
  seasonLengthDays: 28,
};

export function energyForRound(round, cfg = GAME_CONFIG) {
  return Math.min(cfg.energy.start + (round - 1) * cfg.energy.perRound, cfg.energy.max);
}
