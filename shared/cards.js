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
  // ---- Expansión "Sangre y Sal" ----
  ambush:       { name: 'Emboscada',   text: () => 'Golpea antes que nadie en su carril (solo una vez por combate).' },
  cleave:       { name: 'Barrido',     text: n => `Al golpear, inflige también ${n} al personaje de delante de los carriles de los lados.` },
  broadside:    { name: 'Andanada',    text: n => `Al empezar el combate de su carril, dispara ${n} al personaje de delante de los carriles de los lados.` },
  mortar:       { name: 'Mortero',     text: n => `Al empezar el combate de su carril, lanza ${n} de daño al carril central (3): al de delante, o al héroe si está vacío.` },
  bond:         { name: 'Compinches',  text: n => `Si comparte carril con otro personaje, gana +${n} de ataque en este combate.` },
  guard:        { name: 'Escolta',     text: n => `Su compañero de carril recibe ${n} de daño menos por cada golpe.` },
  avenge:       { name: 'Venganza',    text: n => `Si su compañero de carril muere, gana +${n} de ataque para siempre.` },
  thorns:       { name: 'Pinchos',     text: n => `Quien le golpea recibe ${n} de daño.` },
  lifesteal:    { name: 'Sed de sangre', text: () => 'Se cura tanto como daño hace a los personajes enemigos.' },
  execute:      { name: 'Verdugo',     text: n => `Hace +${n} de daño a enemigos que ya estén heridos.` },
  revive:       { name: 'Inmortal',    text: () => 'La primera vez que muere, se levanta con 1 de vida.' },
  poison:       { name: 'Veneno',      text: n => `Los personajes que golpea pierden ${n} de vida al final de cada ronda.` },
  plunder:      { name: 'Botín',       text: n => `Cada vez que mata a un enemigo, tu héroe recupera ${n} de vida.` },
  // ---- Expansión "Mareas Malditas" ----
  surprise:     { name: 'Sorpresa',    text: () => 'Si sobrevive a la ronda en la que está en el tablero, al final se rompe y se convierte en una carta al azar de coste 2 a 5.' },
  swap:         { name: 'Cambiazo',    text: () => 'Al empezar el combate de su carril, cambia de sitio a los dos enemigos de ese carril (el de detrás pasa delante).' },
  frenzy:       { name: 'Frenesí',     text: n => `Cada vez que mata a un enemigo, gana +${n} de ataque para siempre.` },
  dodge:        { name: 'Esquiva',     text: () => 'El primer golpe que recibe en cada ronda no le hace daño.' },
  intimidate:   { name: 'Intimidar',   text: n => `El enemigo de delante de su carril pega ${n} menos en este combate.` },
  legacy:       { name: 'Testamento',  text: () => 'Al morir, su compañero de carril gana su ataque para siempre.' },
  tavern:       { name: 'Taberna',     text: n => `Al final de cada ronda cura ${n} a su compañero y a tus personajes de los carriles de los lados.` },
  grapeshot:    { name: 'Metralla',    text: n => `Cuando golpea al de delante, también hace ${n} al de detrás.` },
  landing:      { name: 'Desembarco',  text: n => `La ronda en que entra en el tablero, inflige ${n} al héroe enemigo.` },
  summon:       { name: 'Ultratumba',  text: n => `Al morir, en su lugar se levanta un Esqueleto ${n}/${n}.` },
  heroleech:    { name: 'Vampiro',     text: () => 'Cuando golpea al héroe enemigo, tu héroe se cura lo mismo.' },
  double:       { name: 'Doble golpe', text: () => 'Golpea dos veces en cada combate.' },
  net:          { name: 'Red',         text: () => 'Los personajes a los que hace daño pierden su próximo ataque.' },
  // ---- Expansión "Garfios y Galernas" ----
  pull:         { name: 'Arrastrar',   text: n => `Al entrar, si no tiene a nadie delante, arrastra frente a él al personaje de delante de uno de los carriles enemigos de los lados (al azar)${n ? ` y le hace ${n} de daño` : ''}.` },
  push:         { name: 'Empujar',     text: n => `Al entrar, empuja al personaje de delante de su carril a un carril de al lado (al azar)${n ? ` y le hace ${n} de daño` : ''}. Solo mueve al de delante.` },
  anchor:       { name: 'Ancla',       text: () => 'No puede ser arrastrado ni empujado.' },
  scout:        { name: 'Avistamiento', text: n => `Al desplegarse, robas ${n === 1 ? '1 carta' : n + ' cartas'} del mazo al empezar la siguiente ronda.` },
  loot:         { name: 'Rapiña',      text: n => `Cada vez que mata a un enemigo, robas ${n === 1 ? '1 carta' : n + ' cartas'} al empezar la siguiente ronda.` },
  lastwill:     { name: 'Último aliento', text: n => `Al morir, robas ${n === 1 ? '1 carta' : n + ' cartas'} al empezar la siguiente ronda.` },
  survivor:     { name: 'Bitácora',    text: n => `Si sigue vivo al final de la ronda, robas ${n === 1 ? '1 carta' : n + ' cartas'}.` },
  salvage:      { name: 'Rescate',     text: (n, a) => `Al desplegarse, recupera ${n === 1 ? '1 carta' : n + ' cartas'} al azar de las que ya jugaste esta partida (coste ${a?.max ?? '?'} o menos; ni legendarias ni otras de Rescate).` },
  wake:         { name: 'Último encargo', text: (n, a) => `Al morir, recupera ${n === 1 ? '1 carta' : n + ' cartas'} al azar de las que ya jugaste esta partida (coste ${a?.max ?? '?'} o menos; ni legendarias ni otras de Rescate).` },
  ghostform:    { name: 'Forma espectral', text: () => 'Al morir no muere: vuelve como Capitán BarbaYeti Espectral, con el mismo ataque y toda su vida.' },
  sides:        { name: 'Furia lateral', text: () => 'En su primer golpe de cada ronda, golpea también con todo su ataque al de delante de los dos carriles de los lados.' },
  immune:       { name: 'Inmune',      text: () => 'No le afectan la Red ni el Veneno.' },
  sapper:       { name: 'Petardo',     text: n => `La ronda en que entra, inflige ${n} al personaje de delante enemigo de su carril.` },
};

export function abilityText(ab) {
  const def = ABILITIES[ab.key];
  return def ? `${def.name}: ${def.text(ab.value, ab)}` : ab.key;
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
  // ---------- Expansión "Sangre y Sal" (20 cartas) ----------
  { id: 'c_rata',      name: 'Rata de Bodega',        rarity: 'comun', cost: 1, atk: 1, hp: 1, bff: true,  role: 'ataque', set: 'sangre',
    art: 'rat', abilities: [{ key: 'poison', value: 1 }], desc: 'Muerde, contagia y desaparece entre los barriles.' },
  { id: 'c_pescador',  name: 'Pescador Borracho',     rarity: 'comun', cost: 1, atk: 1, hp: 2, bff: true,  role: 'ataque', set: 'sangre',
    art: 'fisher', abilities: [{ key: 'bond', value: 1 }], desc: 'Solo pelea si alguien le sujeta la botella.' },
  { id: 'c_vigia',     name: 'Vigía del Palo Mayor',  rarity: 'comun', cost: 1, atk: 1, hp: 1, bff: true,  role: 'apoyo', set: 'sangre',
    art: 'lookout', abilities: [{ key: 'mortar', value: 1 }], desc: 'Desde arriba lo ve todo. Y lo escupe todo.' },
  { id: 'c_maton',     name: 'Matón de Taberna',      rarity: 'comun', cost: 2, atk: 2, hp: 3, bff: false, role: 'resistente', set: 'sangre',
    art: 'thug', abilities: [{ key: 'thorns', value: 1 }], desc: 'Lleva clavos en los nudillos. Y en la chaqueta. Y en la cara.' },
  { id: 'c_carronada', name: 'Carronada Oxidada',     rarity: 'comun', cost: 2, atk: 1, hp: 3, bff: false, role: 'apoyo', set: 'sangre',
    art: 'carronade', abilities: [{ key: 'broadside', value: 1 }], desc: 'Dispara a los lados porque el frente está atascado.' },
  { id: 'c_carronero', name: 'Ladrón de Cadáveres',   rarity: 'comun', cost: 2, atk: 2, hp: 2, bff: true,  role: 'ataque', set: 'sangre',
    art: 'looter', abilities: [{ key: 'plunder', value: 2 }], desc: 'Los muertos no necesitan botas. Ni dientes de oro.' },
  { id: 'c_cuchillos', name: 'Lanzacuchillos',        rarity: 'comun', cost: 2, atk: 3, hp: 1, bff: true,  role: 'ataque', set: 'sangre',
    art: 'knives', abilities: [{ key: 'ambush', value: 1 }], desc: 'El primer cuchillo avisa. El segundo ya no hace falta.' },
  { id: 'c_escudero',  name: 'Grumete Escudo',        rarity: 'comun', cost: 2, atk: 1, hp: 4, bff: true,  role: 'apoyo', set: 'sangre',
    art: 'shieldboy', abilities: [{ key: 'guard', value: 1 }], desc: 'Su escudo es una tapa de barril. Funciona sorprendentemente bien.' },
  { id: 'c_hachero',   name: 'Hachero Loco',          rarity: 'rara', cost: 3, atk: 3, hp: 3, bff: false, role: 'ataque', set: 'sangre',
    art: 'axeman', abilities: [{ key: 'cleave', value: 1 }], desc: 'No distingue amigos de enemigos. Por suerte, sí distingue carriles.' },
  { id: 'c_sanguijuela', name: 'Doctor Sanguijuela',  rarity: 'rara', cost: 3, atk: 2, hp: 4, bff: false, role: 'resistente', set: 'sangre',
    art: 'leech', abilities: [{ key: 'lifesteal', value: 1 }], desc: 'Receta lo mismo para todo: sangrías. La sangre se la queda él.' },
  { id: 'c_verdugo',   name: 'Verdugo de la Horca',   rarity: 'rara', cost: 3, atk: 3, hp: 3, bff: false, role: 'ataque', set: 'sangre',
    art: 'hangman', abilities: [{ key: 'execute', value: 2 }], desc: 'Remata lo que otros dejan a medias.' },
  { id: 'c_viuda',     name: 'Viuda Vengativa',       rarity: 'rara', cost: 2, atk: 2, hp: 2, bff: true,  role: 'ataque', set: 'sangre',
    art: 'widow', abilities: [{ key: 'avenge', value: 2 }], desc: 'Enterró a tres maridos. Los tres murieron en el mar. Eso dice ella.' },
  { id: 'c_mortero',   name: 'Mortero del Fuerte',    rarity: 'rara', cost: 3, atk: 1, hp: 4, bff: false, role: 'apoyo', set: 'sangre',
    art: 'mortar', abilities: [{ key: 'mortar', value: 2 }], desc: 'Apunta al centro. Siempre al centro. Nadie sabe apuntar a otro sitio.' },
  { id: 'c_cuchillas', name: 'Hermanas Cuchilla',     rarity: 'rara', cost: 2, atk: 2, hp: 2, bff: true,  role: 'ataque', set: 'sangre',
    art: 'sisters', abilities: [{ key: 'bond', value: 2 }], desc: 'Solas son peligrosas. Juntas, una carnicería.' },
  { id: 'c_ahogado',   name: 'El Ahogado Errante',    rarity: 'epica', cost: 3, atk: 2, hp: 3, bff: false, role: 'resistente', set: 'sangre',
    art: 'drowned', abilities: [{ key: 'revive', value: 1 }], desc: 'Se ahogó hace diez años. No se ha dado cuenta.' },
  { id: 'c_bruja',     name: 'Bruja del Manglar',     rarity: 'epica', cost: 3, atk: 2, hp: 3, bff: true,  role: 'apoyo', set: 'sangre',
    art: 'witch', abilities: [{ key: 'poison', value: 2 }], desc: 'Cocina con agua de pantano, ojos de pez y tu mala suerte.' },
  { id: 'c_canonero',  name: 'Maestro Cañonero',      rarity: 'epica', cost: 4, atk: 2, hp: 5, bff: false, role: 'apoyo', set: 'sangre',
    art: 'gunner', abilities: [{ key: 'broadside', value: 2 }, { key: 'mortar', value: 1 }], desc: 'Perdió las cejas, dos dedos y el oído. Nunca la puntería.' },
  { id: 'c_tiburon',   name: 'Tiburón Tigre',         rarity: 'epica', cost: 4, atk: 4, hp: 4, bff: false, role: 'ataque', set: 'sangre',
    art: 'shark', abilities: [{ key: 'execute', value: 1 }, { key: 'lifesteal', value: 1 }], desc: 'Huele la sangre a tres millas. Y la tuya ya la huele.' },
  { id: 'c_carnicero', name: 'El Carnicero de Tortuga', rarity: 'legendaria', cost: 5, atk: 5, hp: 5, bff: false, role: 'ataque', set: 'sangre',
    art: 'butcher', abilities: [{ key: 'cleave', value: 2 }, { key: 'plunder', value: 2 }], desc: 'Su delantal nunca ha estado limpio. Su cuchillo, siempre.' },
  { id: 'c_reina',     name: 'La Reina Calavera',     rarity: 'legendaria', cost: 4, atk: 3, hp: 4, bff: true,  role: 'equilibrado', set: 'sangre',
    art: 'skullqueen', abilities: [{ key: 'revive', value: 1 }, { key: 'bond', value: 2 }], desc: 'Reina de los que no descansan. Su corona es de dientes.' },
  // ---------- Expansión "Mareas Malditas" (20 cartas) ----------
  { id: 'c_pescadora', name: 'Pescadora con Red',     rarity: 'comun', cost: 2, atk: 1, hp: 3, bff: false, role: 'apoyo', set: 'mareas',
    art: 'netter', abilities: [{ key: 'net', value: 1 }], desc: 'Pesca atunes, tiburones y piratas despistados.' },
  { id: 'c_escurridizo', name: 'Grumete Escurridizo', rarity: 'comun', cost: 1, atk: 1, hp: 1, bff: true, role: 'ataque', set: 'mareas',
    art: 'slippery', abilities: [{ key: 'dodge', value: 1 }], desc: 'Nadie le ha dado nunca. Ni su madre.' },
  { id: 'c_tabernero', name: 'Tabernero Tuerto',      rarity: 'comun', cost: 2, atk: 1, hp: 3, bff: true, role: 'apoyo', set: 'mareas',
    art: 'barkeep', abilities: [{ key: 'tavern', value: 1 }], desc: 'La primera ronda la paga la casa. Las heridas, también.' },
  { id: 'c_matasiete', name: 'Matasiete',             rarity: 'comun', cost: 2, atk: 2, hp: 2, bff: true, role: 'ataque', set: 'mareas',
    art: 'brawler', abilities: [{ key: 'frenzy', value: 1 }], desc: 'Lleva la cuenta en muescas del cinturón. Ya va por el segundo cinturón.' },
  { id: 'c_metralla',  name: 'Cañón de Metralla',     rarity: 'comun', cost: 3, atk: 2, hp: 3, bff: false, role: 'ataque', set: 'mareas',
    art: 'grapeshot', abilities: [{ key: 'grapeshot', value: 1 }], desc: 'Clavos, cristales y algún diente. Lo que haya a mano.' },
  { id: 'c_trilero',   name: 'Trilero del Puerto',    rarity: 'comun', cost: 1, atk: 1, hp: 2, bff: true, role: 'apoyo', set: 'mareas',
    art: 'trickster', abilities: [{ key: 'swap', value: 1 }], desc: '¿Dónde está la bolita? ¿Y tu primera línea?' },
  { id: 'c_gaviero',   name: 'Gaviero Feroz',         rarity: 'comun', cost: 2, atk: 2, hp: 2, bff: false, role: 'equilibrado', set: 'mareas',
    art: 'snarler', abilities: [{ key: 'intimidate', value: 1 }], desc: 'Gruñe tan fuerte que los cañones apuntan hacia otro lado.' },
  { id: 'c_infante',   name: 'Infante de Abordaje',   rarity: 'comun', cost: 2, atk: 2, hp: 1, bff: true, role: 'ataque', set: 'mareas',
    art: 'boarder', abilities: [{ key: 'landing', value: 1 }], desc: 'Salta antes de que el barco toque madera.' },
  { id: 'c_barril_sorpresa', name: 'Barril Sorpresa', rarity: 'rara', cost: 3, atk: 0, hp: 1, bff: true, role: 'apoyo', set: 'mareas',
    art: 'mysterybarrel', abilities: [{ key: 'surprise', value: 1 }], desc: 'Nadie sabe qué hay dentro. Ni siquiera lo que hay dentro.' },
  { id: 'c_enterrador', name: 'El Enterrador',        rarity: 'rara', cost: 3, atk: 2, hp: 3, bff: false, role: 'resistente', set: 'mareas',
    art: 'gravedigger', abilities: [{ key: 'summon', value: 1 }], desc: 'Cava tumbas de día. De noche, alguien sale de ellas.' },
  { id: 'c_testarudo', name: 'Abuelo Testarudo',      rarity: 'rara', cost: 2, atk: 2, hp: 2, bff: true, role: 'apoyo', set: 'mareas',
    art: 'oldman', abilities: [{ key: 'legacy', value: 1 }], desc: 'Te deja en herencia su espada, su odio y sus deudas.' },
  { id: 'c_doshojas',  name: 'Espadachín de Dos Hojas', rarity: 'rara', cost: 3, atk: 2, hp: 3, bff: false, role: 'ataque', set: 'mareas',
    art: 'duelist', abilities: [{ key: 'double', value: 1 }], desc: 'Una hoja para ti, otra para tu sombra.' },
  { id: 'c_domador',   name: 'Domador de Tiburones',  rarity: 'rara', cost: 3, atk: 3, hp: 3, bff: false, role: 'equilibrado', set: 'mareas',
    art: 'tamer', abilities: [{ key: 'intimidate', value: 2 }], desc: 'Le faltan tres dedos. Al tiburón, todos los dientes.' },
  { id: 'c_cazarrecompensas', name: 'Cazarrecompensas', rarity: 'rara', cost: 3, atk: 3, hp: 2, bff: false, role: 'ataque', set: 'mareas',
    art: 'bounty', abilities: [{ key: 'frenzy', value: 2 }], desc: 'Tu cabeza vale diez doblones. La suya, cien.' },
  { id: 'c_condesa',   name: 'Condesa Sanguina',      rarity: 'epica', cost: 4, atk: 3, hp: 4, bff: false, role: 'ataque', set: 'mareas',
    art: 'countess', abilities: [{ key: 'heroleech', value: 1 }, { key: 'dodge', value: 1 }], desc: 'Bebe vino tinto. Dice que es vino.' },
  { id: 'c_bruja_mareas', name: 'Bruja de las Mareas', rarity: 'epica', cost: 4, atk: 2, hp: 4, bff: true, role: 'apoyo', set: 'mareas',
    art: 'tidewitch', abilities: [{ key: 'landing', value: 2 }, { key: 'swap', value: 1 }], desc: 'Llega con la pleamar y se lleva a los ahogados con la bajamar.' },
  { id: 'c_pulpo',     name: 'Pulpo Estrangulador',   rarity: 'epica', cost: 4, atk: 2, hp: 5, bff: false, role: 'resistente', set: 'mareas',
    art: 'octopus', abilities: [{ key: 'double', value: 1 }, { key: 'net', value: 1 }], desc: 'Ocho brazos. Ninguno para dar abrazos.' },
  { id: 'c_cocinera',  name: 'Cocinera del Infierno', rarity: 'epica', cost: 4, atk: 2, hp: 5, bff: true, role: 'apoyo', set: 'mareas',
    art: 'hellcook', abilities: [{ key: 'tavern', value: 2 }, { key: 'intimidate', value: 1 }], desc: 'Su guiso cura cualquier herida. Y causa otras nuevas.' },
  { id: 'c_holandes',  name: 'El Holandés Errante',   rarity: 'legendaria', cost: 5, atk: 4, hp: 5, bff: false, role: 'resistente', set: 'mareas',
    art: 'dutchman', abilities: [{ key: 'revive', value: 1 }, { key: 'summon', value: 2 }], desc: 'Condenado a navegar para siempre. Y a llevarse a quien se cruce.' },
  { id: 'c_calypso',   name: 'Calypso, Señora del Mar', rarity: 'legendaria', cost: 5, atk: 3, hp: 6, bff: true, role: 'equilibrado', set: 'mareas',
    art: 'calypso', abilities: [{ key: 'landing', value: 2 }, { key: 'tavern', value: 1 }, { key: 'net', value: 1 }], desc: 'El mar le obedece. Los piratas, también, si saben lo que les conviene.' },
  // ---- Set «Mapas y Botines»: cartas que hacen robar (las de Rescate recuperan cartas ya jugadas) ----
  { id: 'c_recadero',   name: 'Grumete de los Recados', rarity: 'comun', cost: 1, atk: 1, hp: 1, bff: true, role: 'apoyo', set: 'botines',
    art: 'errandboy', abilities: [{ key: 'scout', value: 1 }], desc: 'Va, viene, trae cartas y se olvida de traer el ron.' },
  { id: 'c_cotorra',    name: 'Cotorra Chismosa',     rarity: 'comun', cost: 1, atk: 1, hp: 1, bff: true, role: 'apoyo', set: 'botines',
    art: 'gossipbird', abilities: [{ key: 'lastwill', value: 1 }], desc: 'Hasta con su último graznido te chiva algo útil.' },
  { id: 'c_botellero',  name: 'Mensajero de la Botella', rarity: 'comun', cost: 2, atk: 2, hp: 1, bff: true, role: 'ataque', set: 'botines',
    art: 'bottleman', abilities: [{ key: 'lastwill', value: 1 }], desc: 'Siempre lleva un mensaje encima. Casi siempre es para ti.' },
  { id: 'c_tahur',      name: 'Tahúr de Cubierta',    rarity: 'comun', cost: 2, atk: 2, hp: 2, bff: true, role: 'ataque', set: 'botines',
    art: 'cardsharp', abilities: [{ key: 'loot', value: 1 }], desc: 'Gana a las cartas, a los dados y a los cuchillos.' },
  { id: 'c_cofa',       name: 'Vigía de la Cofa',     rarity: 'comun', cost: 2, atk: 1, hp: 3, bff: false, role: 'apoyo', set: 'botines',
    art: 'lookout', abilities: [{ key: 'scout', value: 1 }], desc: '¡Tierra a la vista! Bueno, más cartas a la vista.' },
  { id: 'c_cartografa', name: 'Cartógrafa Errante',   rarity: 'rara', cost: 3, atk: 2, hp: 3, bff: false, role: 'apoyo', set: 'botines',
    art: 'cartographer', abilities: [{ key: 'scout', value: 2 }], desc: 'Dibuja el mapa antes de que exista la isla.' },
  { id: 'c_escribano',  name: 'Escribano de Bitácora', rarity: 'rara', cost: 3, atk: 1, hp: 4, bff: false, role: 'resistente', set: 'botines',
    art: 'scribe', abilities: [{ key: 'survivor', value: 1 }], desc: 'Apunta todo. Sobre todo, quién le debe dinero.' },
  { id: 'c_saqueador',  name: 'Saqueador de Pecios',  rarity: 'rara', cost: 4, atk: 3, hp: 4, bff: false, role: 'ataque', set: 'botines',
    art: 'wrecker', abilities: [{ key: 'loot', value: 1 }, { key: 'frenzy', value: 1 }], desc: 'Cada barco hundido es una tienda gratis.' },
  { id: 'c_adivina',    name: 'Adivina de las Cartas', rarity: 'epica', cost: 4, atk: 2, hp: 4, bff: false, role: 'apoyo', set: 'botines',
    art: 'fortune', abilities: [{ key: 'scout', value: 1 }, { key: 'lastwill', value: 2 }], desc: 'Ya sabía que ibas a leer esto.' },
  { id: 'c_intendente', name: 'Intendente del Puerto', rarity: 'epica', cost: 5, atk: 3, hp: 6, bff: false, role: 'resistente', set: 'botines',
    art: 'quartermaster', abilities: [{ key: 'scout', value: 1 }, { key: 'survivor', value: 1 }], desc: 'Nada entra ni sale del puerto sin pasar por su libreta.' },
  // Rescate: recuperan cartas que ya jugaste. Cuerpos flojos para compensar.
  { id: 'c_buzo',       name: 'Buzo de Pecios',       rarity: 'rara', cost: 3, atk: 1, hp: 3, bff: false, role: 'apoyo', set: 'botines',
    art: 'diver', abilities: [{ key: 'salvage', value: 1, max: 2 }], desc: 'Baja al fondo y sube lo que se te cayó en la ronda anterior.' },
  { id: 'c_sepulturera', name: 'Sepulturera de la Cala', rarity: 'rara', cost: 3, atk: 2, hp: 2, bff: true, role: 'apoyo', set: 'botines',
    art: 'gravedigger', abilities: [{ key: 'wake', value: 1, max: 3 }], desc: 'Entierra a los suyos… y a veces los desentierra.' },
  { id: 'c_bruja_ahogados', name: 'Bruja de los Ahogados', rarity: 'epica', cost: 5, atk: 2, hp: 4, bff: false, role: 'apoyo', set: 'botines',
    art: 'drownwitch', abilities: [{ key: 'salvage', value: 1, max: 4 }], desc: 'El mar le devuelve lo que se tragó, si ella lo pide con educación.' },
  { id: 'c_arqueologa', name: 'Arqueóloga de Naufragios', rarity: 'epica', cost: 5, atk: 2, hp: 3, bff: false, role: 'apoyo', set: 'botines',
    art: 'archaeologist', abilities: [{ key: 'salvage', value: 2, max: 2 }], desc: 'Ha catalogado cada tabla de cada barco hundido. Dos veces.' },
  { id: 'c_almirante_hundido', name: 'Almirante de la Flota Hundida', rarity: 'legendaria', cost: 7, atk: 4, hp: 6, bff: false, role: 'resistente', set: 'botines',
    art: 'sunkenadmiral', abilities: [{ key: 'salvage', value: 1, max: 5 }, { key: 'wake', value: 1, max: 3 }], desc: 'Su flota se hundió entera. Él no se dio por enterado.' },
  // Carta especial: solo sale en cofres en la arena 10 y con rango Capitán o superior.
  { id: 'c_barbayeti', name: 'Capitán BarbaYeti',   rarity: 'legendaria', cost: 6, atk: 5, hp: 6, bff: false, role: 'resistente', set: 'garfios',
    art: 'barbayeti', abilities: [{ key: 'ghostform', value: 1 }], special: 'barbayeti',
    desc: 'El auténtico. Dicen que ni la muerte se atreve a quitarle la barba.' },
  { id: 'c_esqueleto',  name: 'Esqueleto Pirata',     rarity: 'comun', cost: 1, atk: 1, hp: 1, bff: true, role: 'ataque', set: 'garfios',
    art: 'skeleton', abilities: [{ key: 'revive', value: 1 }], desc: 'Se murió hace cien años, pero nadie se lo ha dicho.' },
  // ---- Expansión "Garfios y Galernas" ----
  // Arrastrar (misma mecánica, distinto impacto)
  { id: 'c_garfista',  name: 'Garfista del Muelle',   rarity: 'comun', cost: 2, atk: 2, hp: 2, bff: true, role: 'equilibrado', set: 'garfios',
    art: 'grappler', abilities: [{ key: 'pull', value: 0 }], desc: 'Lanza el garfio a lo que se mueva. A veces es un barco; a veces, tu tío.' },
  { id: 'c_pescalmas', name: 'Pescador de Almas',     rarity: 'rara', cost: 3, atk: 2, hp: 4, bff: false, role: 'apoyo', set: 'garfios',
    art: 'soulfisher', abilities: [{ key: 'pull', value: 1 }, { key: 'net', value: 1 }], desc: 'Su anzuelo no pesca peces. Pesca piratas despistados.' },
  { id: 'c_remolino',  name: 'Bruja del Remolino',    rarity: 'epica', cost: 4, atk: 3, hp: 4, bff: false, role: 'ataque', set: 'garfios',
    art: 'whirlwitch', abilities: [{ key: 'pull', value: 2 }, { key: 'dodge', value: 1 }], desc: 'Gira el dedo y el mar gira con él. Y tú con el mar.' },
  { id: 'c_abismo',    name: 'Señor del Abismo',      rarity: 'legendaria', cost: 5, atk: 4, hp: 7, bff: false, role: 'resistente', set: 'garfios',
    art: 'abyssal', abilities: [{ key: 'pull', value: 3 }, { key: 'shield', value: 1 }], desc: 'Nadie que haya visto sus tentáculos ha vuelto para contarlo. Bueno, uno sí, pero sin piernas.' },
  // Empujar
  { id: 'c_ariete',    name: 'Ariete Humano',         rarity: 'comun', cost: 2, atk: 3, hp: 2, bff: false, role: 'ataque', set: 'garfios',
    art: 'ram', abilities: [{ key: 'push', value: 0 }], desc: 'Primero empuja, luego pregunta. Nunca pregunta.' },
  { id: 'c_toro',      name: 'Toro del Muelle',       rarity: 'rara', cost: 3, atk: 3, hp: 4, bff: false, role: 'resistente', set: 'garfios',
    art: 'bull', abilities: [{ key: 'push', value: 1 }], desc: 'Carga sacos de cien kilos. Y piratas de ochenta.' },
  { id: 'c_galerna',   name: 'Capitana Galerna',      rarity: 'epica', cost: 4, atk: 4, hp: 4, bff: false, role: 'ataque', set: 'garfios',
    art: 'galeforce', abilities: [{ key: 'push', value: 2 }, { key: 'ambush', value: 1 }], desc: 'Llega como el viento del norte: de golpe y sin pedir permiso.' },
  // Ancla
  { id: 'c_anclado',   name: 'Marinero Anclado',      rarity: 'comun', cost: 2, atk: 1, hp: 5, bff: true, role: 'resistente', set: 'garfios',
    art: 'anchorman', abilities: [{ key: 'anchor', value: 1 }, { key: 'guard', value: 1 }], desc: 'Lleva un ancla atada a la pierna. Dice que es por estilo.' },
  { id: 'c_bosunhierro', name: 'Contramaestre de Hierro', rarity: 'rara', cost: 3, atk: 3, hp: 5, bff: false, role: 'resistente', set: 'garfios',
    art: 'ironbosun', abilities: [{ key: 'anchor', value: 1 }, { key: 'shield', value: 1 }], desc: 'De su puesto no lo mueve ni una galerna. Lo han comprobado.' },
  // Petardo
  { id: 'c_petardero', name: 'Petardero',             rarity: 'comun', cost: 1, atk: 1, hp: 1, bff: true, role: 'ataque', set: 'garfios',
    art: 'firecracker', abilities: [{ key: 'sapper', value: 1 }], desc: 'Le faltan dos dedos y le sobran ganas.' },
  { id: 'c_zapadora',  name: 'Zapadora Loca',         rarity: 'rara', cost: 3, atk: 2, hp: 3, bff: false, role: 'ataque', set: 'garfios',
    art: 'sapper', abilities: [{ key: 'sapper', value: 3 }], desc: 'Siempre lleva la mecha encendida. Por si acaso.' },
  // Mecánicas conocidas
  { id: 'c_gaviota',   name: 'Gaviota Ladrona',       rarity: 'comun', cost: 1, atk: 1, hp: 1, bff: true, role: 'ataque', set: 'garfios',
    art: 'gull', abilities: [{ key: 'raid', value: 1 }, { key: 'dodge', value: 1 }], desc: 'Te roba el bocadillo, el sombrero y la dignidad.' },
  { id: 'c_cocinera_galera', name: 'Cocinera de Galera', rarity: 'comun', cost: 2, atk: 1, hp: 4, bff: true, role: 'apoyo', set: 'garfios',
    art: 'galleycook', abilities: [{ key: 'support_heal', value: 1 }, { key: 'regen', value: 1 }], desc: 'Su guiso cura heridas. Nadie quiere saber de qué es.' },
  { id: 'c_hermano',   name: 'Hermano de Sangre',     rarity: 'comun', cost: 2, atk: 2, hp: 3, bff: true, role: 'ataque', set: 'garfios',
    art: 'bloodbrother', abilities: [{ key: 'bond', value: 2 }], desc: 'Juró lealtad con un corte en la mano. Luego se le infectó.' },
  { id: 'c_tirador',   name: 'Tirador de Cofa',       rarity: 'rara', cost: 3, atk: 3, hp: 2, bff: false, role: 'ataque', set: 'garfios',
    art: 'marksman', abilities: [{ key: 'ambush', value: 1 }, { key: 'execute', value: 1 }], desc: 'Desde lo alto del mástil no falla. Desde abajo, tampoco.' },
  { id: 'c_mascaron',  name: 'Mascarón Maldito',      rarity: 'rara', cost: 3, atk: 0, hp: 6, bff: true, role: 'resistente', set: 'garfios',
    art: 'figurehead', abilities: [{ key: 'thorns', value: 2 }, { key: 'guard', value: 1 }], desc: 'Talla de madera con mirada viva. Muerde a quien la toca.' },
  { id: 'c_usurera',   name: 'Usurera del Puerto',    rarity: 'rara', cost: 2, atk: 2, hp: 2, bff: true, role: 'apoyo', set: 'garfios',
    art: 'moneylender', abilities: [{ key: 'plunder', value: 2 }, { key: 'heroleech', value: 1 }], desc: 'Presta al cien por cien. Cobra al doscientos.' },
  { id: 'c_doblecanon', name: 'Cañonera Doble',       rarity: 'epica', cost: 4, atk: 3, hp: 3, bff: false, role: 'ataque', set: 'garfios',
    art: 'twincannon', abilities: [{ key: 'double', value: 1 }, { key: 'grapeshot', value: 1 }], desc: 'Dos bocas, dos disparos, el doble de agujeros.' },
  { id: 'c_errante',   name: 'Ahogado Errante',       rarity: 'epica', cost: 4, atk: 3, hp: 5, bff: false, role: 'resistente', set: 'garfios',
    art: 'wanderer', abilities: [{ key: 'revive', value: 1 }, { key: 'poison', value: 1 }], desc: 'Se ahogó tres veces. Ninguna le sentó bien.' },
  { id: 'c_ballena',   name: 'Capitán Ballena',       rarity: 'legendaria', cost: 6, atk: 6, hp: 8, bff: false, role: 'resistente', set: 'garfios',
    art: 'whalecaptain', abilities: [{ key: 'cleave', value: 2 }, { key: 'anchor', value: 1 }], desc: 'Cazó a la ballena más grande del mar y ahora lleva su piel. Y su mal humor.' },
];

// Fichas: aparecen durante la partida, no se coleccionan ni se compran.
export const TOKENS = [
  { id: 't_esqueleto', name: 'Esqueleto', rarity: 'comun', cost: 0, atk: 1, hp: 1, bff: true, role: 'ataque', token: true,
    art: 'skeleton', abilities: [], desc: 'Vuelve del fondo del mar con ganas de pelea.' },
  { id: 't_barbayeti_espectral', name: 'Capitán BarbaYeti Espectral', rarity: 'legendaria', cost: 6, atk: 5, hp: 6, bff: false, role: 'resistente', token: true,
    art: 'barbayeti_ghost', abilities: [{ key: 'anchor', value: 1 }, { key: 'sides', value: 1 }, { key: 'double', value: 1 }, { key: 'pierce', value: 1 }, { key: 'immune', value: 1 }],
    desc: 'Volvió del fondo del mar más enfadado que nunca. No se puede invocar: es la evolución del Capitán BarbaYeti.' },
];

export const CARD_BY_ID = Object.fromEntries([...CARDS, ...TOKENS].map(c => [c.id, c]));
export const HERO_BY_ID = Object.fromEntries(HEROES.map(h => [h.id, h]));

export function abilityValue(card, key) {
  const a = (card.abilities || []).find(x => x.key === key);
  return a ? a.value : 0;
}

// Cartas de robo: las del set «Mapas y Botines». Un mazo lleva exactamente 5.
// (Una carta de otro set con un robo secundario no cuenta.)
export const isDrawCard = id => CARD_BY_ID[id]?.set === 'botines';
// Las 5 comunes de robo que se regalan a todo el mundo.
export const DRAW_GIFT = ['c_recadero', 'c_cotorra', 'c_botellero', 'c_tahur', 'c_cofa'];

// Colección y mazo inicial de una cuenta nueva (20 cartas válidas: 15 + 5 de robo).
export const STARTER_COLLECTION = {
  c_grumete: 2, c_loro: 2, c_mono: 2, c_marinero: 2, c_artillera: 2,
  c_tuerto: 1, c_cocinero: 2, c_cangrejo: 1, c_cirujana: 1, c_barril: 1,
  c_contramaestre: 1, c_recadero: 1, c_cotorra: 1, c_botellero: 1, c_tahur: 1, c_cofa: 1,
};
export const STARTER_DECK = [
  'c_grumete', 'c_grumete', 'c_loro', 'c_loro', 'c_mono', 'c_marinero', 'c_marinero',
  'c_artillera', 'c_artillera', 'c_tuerto', 'c_cocinero', 'c_cangrejo', 'c_cirujana',
  'c_barril', 'c_contramaestre', 'c_recadero', 'c_cotorra', 'c_botellero', 'c_tahur', 'c_cofa',
];

// Cosméticos de la tienda (dorsos de carta). Se pueden añadir más.
export const COSMETICS = [
  { id: 'back_classic', name: 'Dorso Clásico', price: 0, free: true, style: 'classic' },
  { id: 'back_gold', name: 'Dorso Doblón de Oro', price: 250, style: 'gold' },
  { id: 'back_abyss', name: 'Dorso del Abismo', price: 250, style: 'abyss' },
  { id: 'back_marea', name: 'Dorso de las Cinco Mareas', price: 0, pass: 10, style: 'marea' },
];
export const COSMETIC_BY_ID = Object.fromEntries(COSMETICS.map(c => [c.id, c]));
