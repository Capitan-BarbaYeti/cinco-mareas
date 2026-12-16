// ============================================================
// CONFIGURACIÓN CENTRAL DEL JUEGO
// Todo valor que pueda cambiar vive aquí. Lo usan el servidor
// (autoridad) y el navegador (solo para mostrar y pre-validar).
// ============================================================

// Avisos que cada jugador ve una sola vez al entrar (id creciente).
export const NEWS = [
  { id: 1, title: '📜 ¡Cambian los mazos!', text: [
    'Desde hoy los mazos tienen 20 cartas en vez de 15.',
    'De esas 20, exactamente 5 tienen que ser cartas de robo del set «Mapas y Botines» (las que te hacen robar o recuperar cartas).',
    'Para empezar, te regalamos 5 cartas de robo: Grumete de los Recados, Cotorra Chismosa, Mensajero de la Botella, Tahúr de Cubierta y Vigía de la Cofa.',
    'Ve a Colección y completa tu mazo: añade esas 5 (u otras de robo que consigas) a tu mazo de siempre. Hasta entonces no podrás jugar partidas online con él.',
  ] },
];
export const LATEST_NEWS = NEWS.length ? NEWS[NEWS.length - 1].id : 0;

export const GAME_CONFIG = {
  heroStartHp: 20,            // Vida inicial del héroe (requisito: 20, configurable)
  lanes: 5,                   // Regla fundamental: exactamente 5 carriles
  maxUnitsPerLane: 2,         // Máximo absoluto por carril (regla BFF)

  deck: {
    size: 20,                 // Tamaño exacto del mazo
    drawCards: 5,             // Exactamente 5 cartas de robo (set «Mapas y Botines»)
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
    // Cofres: cada carta sale con estas probabilidades. "guarantee": al menos una carta de esa rareza o mejor.
    maxChestsAtOnce: 10,
    chests: [
      { id: 'chest_normal',   name: 'Cofre normal',          price: 150, size: 3, art: 'chest',
        odds: { comun: 0.70, rara: 0.24, epica: 0.05, legendaria: 0.01 } },
      { id: 'chest_naufrago', name: 'Cofre del Náufrago',    price: 350, size: 4, art: 'chest', guarantee: 'rara',
        odds: { comun: 0.50, rara: 0.33, epica: 0.13, legendaria: 0.04 } },
      { id: 'chest_capitan',  name: 'Cofre del Capitán',     price: 800, size: 5, art: 'chest', guarantee: 'epica',
        odds: { comun: 0.30, rara: 0.40, epica: 0.22, legendaria: 0.08 } },
      // Mismas probabilidades que el normal, pero solo cartas fantasmales (y el Esqueleto Pirata).
      { id: 'chest_fantasma', name: 'Cofre Fantasmal',       price: 150, size: 3, art: 'chest',
        odds: { comun: 0.70, rara: 0.24, epica: 0.05, legendaria: 0.01 },
        pool: ['c_esqueleto', 'c_corsaria', 'c_enterrador', 'c_mascaron', 'c_pescalmas', 'c_verdugo',
               'c_ahogado', 'c_errante', 'c_condesa', 'c_galeon', 'c_holandes', 'c_reina'] },
      // Un cofre normal con una pequeña probabilidad de devolverte lo que te ha costado.
      { id: 'chest_oro',      name: 'Cofre de Oro',          price: 170, size: 3, art: 'chest', refundChance: 0.06,
        odds: { comun: 0.70, rara: 0.24, epica: 0.05, legendaria: 0.01 } },
      // Carísimo: solo 2 cartas, cada una 50 % legendaria y 50 % rara.
      { id: 'chest_barbayeti', name: 'Cofre de BarbaYeti',   price: 1500, size: 2, art: 'chest',
        odds: { comun: 0, rara: 0.50, epica: 0, legendaria: 0.50 } },
    ],
    // Cartas sueltas que siempre se pueden comprar (las demás, solo en cofres).
    shopCards: ['c_tuerto', 'c_cangrejo', 'c_contramaestre', 'c_arponero'],
    // Desguazar una copia repetida da estos doblones
    scrapValue: { comun: 10, rara: 30, epica: 80, legendaria: 250 },
    portraitCopies: 10,        // copias a la vez para desbloquear el retrato de una carta
    maxOpenTrades: 5,          // ofertas de intercambio abiertas por jugador
    tradeHours: 48,            // las ofertas caducan
  },

  // Batallas contra bots (se juegan en el servidor). Doblones por victoria; empate = mitad.
  bots: {
    rewards: { bot_borrachos: 50, bot_cangrejo: 80, bot_niebla: 110, bot_tormenta: 150, bot_galeon: 200 },
    dailyRewardedWins: 15,    // Victorias con premio al día; después siguen siendo de práctica
  },

  // Torneos
  tournaments: {
    sizes: [4, 8, 16],
    maxEntryFee: 1000, maxCreatorPrize: 5000, maxOfficialPrize: 100000,
    maxOpenPerCreator: 2,
    roundMinutes: 15,          // tiempo para jugar cada partida de una ronda (si no, gana quien esté listo)
    split: [0.7, 0.3],         // reparto del bote: campeón y subcampeón
  },

  // Invitaciones: quien trae a un amigo cobra cuando este juega 1 partida competitiva o 3 contra bots.
  // Pase de temporada: se sube jugando (partidas de 2 rondas o más) y completando misiones.
  // Vuelve a empezar cada temporada. (Preparado para una segunda fila de premios en el futuro.)
  pass: {
    levels: 30, xpPerLevel: 100,
    xp: { win: 40, play: 20, mission: 30 },
    rewards: [
      { coins: 50 }, { chest: 'chest_normal' }, { coins: 75 }, { item: 'px:sombrero:panuelo_marea' }, { chest: 'chest_fantasma' },
      { coins: 100 }, { chest: 'chest_oro' }, { coins: 100 }, { chest: 'chest_normal' }, { cosmetic: 'back_marea' },
      { coins: 125 }, { chest: 'chest_naufrago' }, { coins: 125 }, { item: 'px:colorBarba:espuma' }, { chest: 'chest_fantasma' },
      { coins: 150 }, { chest: 'chest_oro' }, { coins: 150 }, { chest: 'chest_naufrago' }, { item: 'px:ropa:casaca_mareas' },
      { coins: 175 }, { chest: 'chest_capitan' }, { coins: 175 }, { chest: 'chest_oro', n: 2 }, { item: 'px:sombrero:tricornio_marea' },
      { coins: 200 }, { chest: 'chest_capitan' }, { coins: 250 }, { chest: 'chest_naufrago', n: 2 }, { chest: 'chest_barbayeti' },
    ],
  },
  // Misiones diarias (3 al día, se renuevan a medianoche de España) y premio por entrar cada día.
  missions: {
    perDay: 3,
    minRounds: 2,   // las partidas de menos rondas (rendiciones rápidas) no cuentan
    pool: [
      { id: 'play',      text: 'Juega {n} partidas',                        n: 3,  reward: 40 },
      { id: 'win',       text: 'Gana {n} partidas',                         n: 2,  reward: 60 },
      { id: 'win_online',text: 'Gana {n} partida pública',                  n: 1,  reward: 80 },
      { id: 'bot3',      text: 'Gana a un bot de 3 estrellas o más',        n: 1,  reward: 70 },
      { id: 'deploy',    text: 'Coloca {n} cartas en el tablero',           n: 12, reward: 40 },
      { id: 'hero_dmg',  text: 'Haz {n} de daño al capitán enemigo',        n: 25, reward: 50 },
      { id: 'kills',     text: 'Elimina {n} personajes enemigos',           n: 8,  reward: 50 },
    ],
    streak: [20, 30, 40, 50, 70, 90, 150],  // día 1..7 seguidos (luego vuelve a empezar)
  },
  referral: { reward: 100, competitiveMatches: 1, botMatches: 3, minRounds: 2, maxRewarded: 50 },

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
