// ============================================================
// CATÁLOGO: héroes, cartas y habilidades.
// Para añadir una expansión o ambientación nueva basta con añadir
// entradas con otro "set" / "faction"; el motor no depende de ellas.
// ============================================================

export const RARITIES = ['comun', 'rara', 'epica', 'legendaria'];
export const RARITY_LABEL = { comun: 'Común', rara: 'Rara', epica: 'Épica', legendaria: 'Legendaria' };

// Definición de habilidades. "kind" indica en qué momento actúan.
// El motor de combate (combat.js) implementa cada clave.
export const ABILITIES = {
  shield:       { name: 'Coraza',      text: n => `Recibe ${n} de daño menos por cada golpe.` },
  pierce:       { name: 'Arpón',       text: () => 'Si mata al personaje de delante, el daño sobrante pasa al de detrás.' },
  support_heal: { name: 'Curandero',   text: n => `Antes del choque, cura ${n} a su compañero de carril.` },
  support_atk:  { name: 'Arenga',      text: n => `Su compañero de carril gana +${n} de ataque en este combate.` },
  deathblast:   { name: 'Pólvora',     text: n => `Al ser eliminado, inflige ${n} de daño al héroe enemigo.` },
  growth:       { name: 'Crecimiento', text: n => `Al final de cada ronda que sobrevive, gana +${n} de ataque.` },
  raid:         { name: 'Saqueo',      text: n => `Cuando golpea al héroe enemigo, inflige ${n} de daño extra.` },
  regen:        { name: 'Ron',         text: n => `Al final de cada ronda recupera ${n} de vida (sin superar su máximo).` },
};

export function abilityText(ab) {
  const def = ABILITIES[ab.key];
  return def ? `${def.name}: ${def.text(ab.value)}` : ab.key;
}

export const HEROES = [
  { id: 'h_barbaferro', name: 'Capitán Barbaferro', art: 'hero_iron', color: '#7a8a99', free: true,
    desc: 'Viejo lobo de mar con barba de hierro forjado. Nunca ha perdido un barco… dos veces.' },
  { id: 'h_marearoja', name: 'Capitana Marea Roja', art: 'hero_red', color: '#b8322a', free: true,
    desc: 'Su bandera roja aparece con la marea alta. Cuando se va, se lleva el oro.' },
  { id: 'h_anclas', name: 'El Viejo Anclas', art: 'hero_anchor', color: '#2f6f73', free: false, price: 400,
    desc: 'Lleva un ancla al hombro desde hace cuarenta años. Nadie sabe por qué.' },
  { id: 'h_brujula', name: 'Lady Brújula', art: 'hero_compass', color: '#c9a227', free: false, price: 400,
    desc: 'Navegante que jamás se pierde. Dicen que su brújula señala al tesoro, no al norte.' },
];

// stats: atk = ataque, hp = vida, cost = energía de despliegue
export const CARDS = [
  { id: 'c_grumete',   name: 'Grumete Ágil',          rarity: 'comun', cost: 1, atk: 2, hp: 1, bff: true,  role: 'ataque',
    art: 'cutlass', abilities: [], desc: 'Rápido con la espada, lento con la fregona.' },
  { id: 'c_loro',      name: 'Loro Chillón',          rarity: 'comun', cost: 1, atk: 1, hp: 2, bff: true,  role: 'apoyo',
    art: 'parrot', abilities: [{ key: 'support_atk', value: 1 }], desc: '¡Al abordaje! ¡Al abordaje! (no sabe decir otra cosa).' },
  { id: 'c_mono',      name: 'Mono Ladronzuelo',      rarity: 'comun', cost: 1, atk: 1, hp: 1, bff: true,  role: 'ataque',
    art: 'monkey', abilities: [{ key: 'raid', value: 1 }], desc: 'Siempre vuelve con algo brillante en la mano.' },
  { id: 'c_marinero',  name: 'Marinero de Cubierta',  rarity: 'comun', cost: 2, atk: 2, hp: 3, bff: false, role: 'equilibrado',
    art: 'sailor', abilities: [], desc: 'Fiable como el viento del norte.' },
  { id: 'c_artillera', name: 'Artillera de Babor',    rarity: 'comun', cost: 2, atk: 3, hp: 2, bff: false, role: 'ataque',
    art: 'cannon', abilities: [], desc: 'Oye mal desde el tercer cañonazo, apunta bien desde el primero.' },
  { id: 'c_tuerto',    name: 'Bucanero Tuerto',       rarity: 'comun', cost: 2, atk: 4, hp: 1, bff: false, role: 'ataque',
    art: 'eyepatch', abilities: [], desc: 'Con un ojo le basta para encontrar tu cuello.' },
  { id: 'c_cocinero',  name: 'Cocinero del Cucharón', rarity: 'comun', cost: 2, atk: 1, hp: 4, bff: false, role: 'resistente',
    art: 'ladle', abilities: [{ key: 'regen', value: 1 }], desc: 'Su sopa resucita muertos. O los mata otra vez.' },
  { id: 'c_cangrejo',  name: 'Cangrejo Acorazado',    rarity: 'comun', cost: 3, atk: 1, hp: 6, bff: false, role: 'resistente',
    art: 'crab', abilities: [{ key: 'shield', value: 1 }], desc: 'Camina de lado, pero nunca da un paso atrás.' },
  { id: 'c_cirujana',  name: 'Cirujana de a Bordo',   rarity: 'rara', cost: 2, atk: 1, hp: 3, bff: true,  role: 'apoyo',
    art: 'bandage', abilities: [{ key: 'support_heal', value: 2 }], desc: 'Sierra, ron y aguja. En ese orden.' },
  { id: 'c_contramaestre', name: 'Contramaestre Gruñón', rarity: 'rara', cost: 3, atk: 3, hp: 4, bff: false, role: 'equilibrado',
    art: 'whistle', abilities: [{ key: 'shield', value: 1 }], desc: 'Gruñe al amanecer, al mediodía y en sueños.' },
  { id: 'c_arponero',  name: 'Arponero del Norte',    rarity: 'rara', cost: 3, atk: 3, hp: 3, bff: false, role: 'ataque',
    art: 'harpoon', abilities: [{ key: 'pierce', value: 1 }], desc: 'Cazó una ballena. La ballena dice otra cosa.' },
  { id: 'c_barril',    name: 'Barril de Pólvora',     rarity: 'rara', cost: 2, atk: 1, hp: 2, bff: true,  role: 'apoyo',
    art: 'barrel', abilities: [{ key: 'deathblast', value: 3 }], desc: 'Prohibido fumar cerca. Prohibido todo cerca.' },
  { id: 'c_corsaria',  name: 'Corsaria de la Niebla', rarity: 'rara', cost: 3, atk: 4, hp: 2, bff: false, role: 'ataque',
    art: 'fog', abilities: [{ key: 'raid', value: 2 }], desc: 'Aparece con la niebla y se va con tu cofre.' },
  { id: 'c_sirena',    name: 'Sirena del Arrecife',   rarity: 'epica', cost: 3, atk: 2, hp: 3, bff: true,  role: 'apoyo',
    art: 'siren', abilities: [{ key: 'support_heal', value: 1 }, { key: 'support_atk', value: 1 }], desc: 'Su canto cura a los suyos y enloquece a los demás.' },
  { id: 'c_kraken',    name: 'Kraken Bebé',           rarity: 'epica', cost: 3, atk: 2, hp: 4, bff: false, role: 'equilibrado',
    art: 'kraken', abilities: [{ key: 'growth', value: 1 }], desc: 'Hoy cabe en un barril. Mañana, no.' },
  { id: 'c_tormenta',  name: 'Capitana Tormenta',     rarity: 'epica', cost: 5, atk: 5, hp: 6, bff: false, role: 'equilibrado',
    art: 'storm', abilities: [], desc: 'Donde ella navega, llueve sobre los demás.' },
  { id: 'c_galeon',    name: 'Galeón Fantasma',       rarity: 'legendaria', cost: 5, atk: 4, hp: 7, bff: false, role: 'resistente',
    art: 'ghostship', abilities: [{ key: 'shield', value: 1 }, { key: 'raid', value: 1 }], desc: 'Su tripulación lleva cien años sin cobrar.' },
  { id: 'c_leviatan',  name: 'Leviatán Dormido',      rarity: 'legendaria', cost: 4, atk: 2, hp: 8, bff: false, role: 'resistente',
    art: 'leviathan', abilities: [{ key: 'growth', value: 2 }], desc: 'No lo despiertes. En serio. No lo despiertes.' },
];

export const CARD_BY_ID = Object.fromEntries(CARDS.map(c => [c.id, c]));
export const HERO_BY_ID = Object.fromEntries(HEROES.map(h => [h.id, h]));

export function abilityValue(card, key) {
  const a = (card.abilities || []).find(x => x.key === key);
  return a ? a.value : 0;
}

// Colección y mazo inicial de una cuenta nueva (15 cartas válidas).
export const STARTER_COLLECTION = {
  c_grumete: 2, c_loro: 2, c_mono: 2, c_marinero: 2, c_artillera: 2,
  c_tuerto: 1, c_cocinero: 2, c_cangrejo: 1, c_cirujana: 1, c_barril: 1,
  c_contramaestre: 1,
};
export const STARTER_DECK = [
  'c_grumete', 'c_grumete', 'c_loro', 'c_loro', 'c_mono', 'c_marinero', 'c_marinero',
  'c_artillera', 'c_artillera', 'c_tuerto', 'c_cocinero', 'c_cangrejo', 'c_cirujana',
  'c_barril', 'c_contramaestre',
];

// Cosméticos de la tienda (dorsos de carta). Se pueden añadir más.
export const COSMETICS = [
  { id: 'back_classic', name: 'Dorso Clásico', price: 0, free: true, style: 'classic' },
  { id: 'back_gold', name: 'Dorso Doblón de Oro', price: 250, style: 'gold' },
  { id: 'back_abyss', name: 'Dorso del Abismo', price: 250, style: 'abyss' },
];
export const COSMETIC_BY_ID = Object.fromEntries(COSMETICS.map(c => [c.id, c]));
