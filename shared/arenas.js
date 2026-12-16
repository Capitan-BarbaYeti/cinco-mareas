// ============================================================
// ARENAS: 10 escalones permanentes que se suben con COPAS.
// - Las copas no se reinician con la temporada.
// - Puedes perder copas, pero nunca bajar de la arena más alta que alcanzaste.
// - En los cofres solo salen cartas de tu arena o anteriores.
// - Al llegar a una arena nueva por primera vez: doblones + cofres de regalo.
// ============================================================

export const ARENAS = [
  { n: 1,  min: 0,    name: 'Muelle de Grumetes',          scene: 'dusk',  icon: '⚓',
    cards: ['c_grumete', 'c_loro', 'c_mono', 'c_marinero', 'c_artillera', 'c_tuerto', 'c_cocinero', 'c_cangrejo', 'c_cirujana', 'c_contramaestre', 'c_arponero', 'c_barril', 'c_recadero'] },
  { n: 2,  min: 100,  name: 'Taberna del Loro Tuerto',     scene: 'ember', icon: '🍺', reward: { coins: 100, chests: ['chest_normal'] },
    cards: ['c_rata', 'c_pescador', 'c_vigia', 'c_maton', 'c_tabernero', 'c_trilero', 'c_corsaria', 'c_sirena', 'c_cotorra', 'c_botellero'] },
  { n: 3,  min: 250,  name: 'Playa de los Náufragos',      scene: 'dusk',  icon: '🏝', reward: { coins: 150, chests: ['chest_naufrago'] },
    cards: ['c_pescadora', 'c_escurridizo', 'c_gaviota', 'c_cocinera_galera', 'c_hermano', 'c_sanguijuela', 'c_doshojas', 'c_kraken', 'c_galeon', 'c_tahur'] },
  { n: 4,  min: 450,  name: 'Cala de los Contrabandistas', scene: 'night', icon: '💰', reward: { coins: 200, chests: ['chest_oro'] },
    cards: ['c_cuchillos', 'c_escudero', 'c_matasiete', 'c_gaviero', 'c_cuchillas', 'c_cazarrecompensas', 'c_usurera', 'c_pulpo', 'c_carnicero', 'c_cofa', 'c_cartografa'] },
  { n: 5,  min: 700,  name: 'Fuerte de los Cañones',       scene: 'blood', icon: '💣', reward: { coins: 250, chests: ['chest_naufrago'] },
    cards: ['c_carronada', 'c_carronero', 'c_metralla', 'c_infante', 'c_petardero', 'c_mortero', 'c_zapadora', 'c_canonero', 'c_doblecanon', 'c_escribano'] },
  { n: 6,  min: 1000, name: 'Arrecife de las Sirenas',     scene: 'deep',  icon: '🐚', reward: { coins: 300, chests: ['chest_capitan'] },
    cards: ['c_garfista', 'c_anclado', 'c_testarudo', 'c_barril_sorpresa', 'c_domador', 'c_tiburon', 'c_bruja_mareas', 'c_saqueador', 'c_buzo'] },
  { n: 7,  min: 1400, name: 'Niebla Fantasma',             scene: 'fog',   icon: '👻', reward: { coins: 350, chests: ['chest_fantasma', 'chest_fantasma'] },
    cards: ['c_esqueleto', 'c_enterrador', 'c_verdugo', 'c_mascaron', 'c_pescalmas', 'c_ahogado', 'c_errante', 'c_condesa', 'c_holandes', 'c_reina', 'c_sepulturera', 'c_bruja_ahogados'] },
  { n: 8,  min: 1900, name: 'Puerto de la Tormenta',       scene: 'storm', icon: '⛈', reward: { coins: 400, chests: ['chest_capitan'] },
    cards: ['c_ariete', 'c_hachero', 'c_viuda', 'c_toro', 'c_tirador', 'c_tormenta', 'c_galerna', 'c_bruja', 'c_adivina', 'c_arqueologa'] },
  { n: 9,  min: 2500, name: 'Abismo del Kraken',           scene: 'deep',  icon: '🦑', reward: { coins: 500, chests: ['chest_capitan', 'chest_capitan'] },
    cards: ['c_bosunhierro', 'c_remolino', 'c_cocinera', 'c_abismo', 'c_intendente'] },
  { n: 10, min: 3200, name: 'Trono de BarbaYeti',          scene: 'night', icon: '👑', reward: { coins: 1000, chests: ['chest_barbayeti'] },
    cards: ['c_calypso', 'c_leviatan', 'c_ballena', 'c_barbayeti', 'c_almirante_hundido'] },
];

// Cofres que necesitan una arena mínima
// Requisito extra de las cartas especiales: arena mínima y rango (índice en RANKS: 6 = Capitán).
export const SPECIAL_RULES = { barbayeti: { arena: 10, rank: 6 } };

export const CHEST_ARENA = { chest_capitan: 2, chest_barbayeti: 5, chest_fantasma: 7 };

export const CARD_ARENA = {};
for (const a of ARENAS) for (const id of a.cards) CARD_ARENA[id] = a.n;

export function arenaByTrophies(t) {
  let a = ARENAS[0];
  for (const x of ARENAS) if (t >= x.min) a = x;
  return a;
}

// Copas por partida
export const TROPHIES = {
  public: { win: 30, draw: 5, loss: -15 },
  bot: stars => 1 + (stars || 1),                // solo al ganar: 2..6
  tournament: { champion: 80, runnerUp: 50, base: 5, perWin: 10 },
};

// Precio de intercambio para cada uno según la diferencia de copas.
export const TRADE_FREE_GAP = 200;
export function tradeFee(trophiesA, trophiesB) {
  const gap = Math.abs((trophiesA || 0) - (trophiesB || 0));
  if (gap <= TRADE_FREE_GAP) return 0;
  return Math.min(1000, 25 * Math.ceil((gap - TRADE_FREE_GAP) / 100));
}

export function arenaInfo(trophies, best) {
  const cur = ARENAS[Math.max(0, (best || arenaByTrophies(trophies).n) - 1)];
  const next = ARENAS[cur.n] || null;
  return { trophies, arena: cur.n, name: cur.name, icon: cur.icon, floor: cur.min, next: next ? { n: next.n, name: next.name, min: next.min } : null };
}
