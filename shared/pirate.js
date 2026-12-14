// ============================================================
// TU PIRATA: personaje personalizable (sustituye a los héroes, que no tenían función).
// Cada categoría tiene piezas; las de precio 0 son gratis para todos.
// Todos los tonos de piel son gratis. La piel "Capitán Fantasma" se gana
// al llegar al rango indicado en `unlockRank` (y se queda para siempre).
// Las piezas compradas se guardan en owned_items como "px:<categoría>:<pieza>".
// ============================================================

export const GHOST_RANK = 7; // índice en RANKS: «Capitán Pirata»

export const PIRATE_CATS = [
  { id: 'piel', label: 'Tono de piel', items: [
    { id: 'p1', name: 'Marfil', color: '#f0d2b8', price: 0 },
    { id: 'p2', name: 'Arena', color: '#e2b690', price: 0 },
    { id: 'p3', name: 'Tostado', color: '#c8956a', price: 0 },
    { id: 'p4', name: 'Canela', color: '#a87450', price: 0 },
    { id: 'p5', name: 'Caoba', color: '#8a5a3a', price: 0 },
    { id: 'p6', name: 'Cacao', color: '#6a422a', price: 0 },
    { id: 'p7', name: 'Ébano', color: '#4a2e1e', price: 0 },
    { id: 'p8', name: 'Rosado', color: '#e8b4a0', price: 0 },
    { id: 'fantasma', name: 'Capitán Fantasma', color: '#9fd0b8', price: 0, unlockRank: GHOST_RANK,
      desc: 'Piel verde pálida y brillo espectral. Solo para quien llega a Capitán Pirata en el competitivo.' },
  ] },
  { id: 'cara', label: 'Forma de cara', items: [
    { id: 'brute', name: 'Robusta', price: 0 }, { id: 'gaunt', name: 'Afilada', price: 0 }, { id: 'wide', name: 'Ancha', price: 0 },
  ] },
  { id: 'gesto', label: 'Gesto', items: [
    { id: 'sneer', name: 'Mueca', price: 0 }, { id: 'grim', name: 'Serio', price: 0 }, { id: 'smirk', name: 'Pícaro', price: 0 },
    { id: 'roar', name: 'Rugido', price: 150 },
  ] },
  { id: 'ojos', label: 'Color de ojos', items: [
    { id: 'marron', name: 'Marrones', color: '#2a1c10', price: 0 }, { id: 'azul', name: 'Azules', color: '#3a5a7a', price: 0 },
    { id: 'verde', name: 'Verdes', color: '#3a5a3a', price: 0 }, { id: 'ambar', name: 'Ámbar', color: '#a8781a', price: 120 },
    { id: 'rojo', name: 'Rojos malditos', color: '#a01a1a', price: 400 },
  ] },
  { id: 'pelo', label: 'Peinado', items: [
    { id: 'calvo', name: 'Calvo', price: 0 }, { id: 'corto', name: 'Corto', price: 0 }, { id: 'melena', name: 'Melena', price: 120 },
  ] },
  { id: 'barba', label: 'Estilo de barba', items: [
    { id: 'ninguna', name: 'Afeitado', price: 0 }, { id: 'stubble', name: 'Barba de tres días', price: 0 },
    { id: 'goatee', name: 'Perilla', price: 60 }, { id: 'full', name: 'Barba poblada', price: 150 },
    { id: 'braids', name: 'Barba trenzada', price: 300 }, { id: 'long', name: 'Barba larga de lobo de mar', price: 350 },
  ] },
  { id: 'tamBarba', label: 'Tamaño de barba', items: [
    { id: 'pequena', name: 'Pequeña', price: 0 }, { id: 'mediana', name: 'Mediana', price: 50 }, { id: 'grande', name: 'Enorme', price: 180 },
  ] },
  { id: 'colorBarba', label: 'Color de pelo y barba', items: [
    { id: 'negro', name: 'Negro', color: '#1c140e', price: 0 }, { id: 'castano', name: 'Castaño', color: '#4a2c18', price: 0 },
    { id: 'pelirrojo', name: 'Pelirrojo', color: '#a04a1a', price: 80 }, { id: 'rubio', name: 'Rubio', color: '#c8a050', price: 80 },
    { id: 'gris', name: 'Canoso', color: '#7a7468', price: 120 }, { id: 'blanco', name: 'Blanco', color: '#e8e4d8', price: 150 },
    { id: 'alga', name: 'Verde alga', color: '#3a6a4a', price: 300 },
    { id: 'espuma', name: 'Espuma de mar', color: '#7ad8d0', price: 0, pass: 14 }, { id: 'azul', name: 'Barbazul', color: '#2a3a8a', price: 400 },
  ] },
  { id: 'sombrero', label: 'Sombrero', items: [
    { id: 'ninguno', name: 'Sin sombrero', price: 0 }, { id: 'bandana', name: 'Pañuelo rojo', price: 0, hat: 'bandana', hatC: '#7a1a12' },
    { id: 'gorra', name: 'Gorra marinera', price: 80, hat: 'cap', hatC: '#22283a' },
    { id: 'panuelo_negro', name: 'Pañuelo negro', price: 100, hat: 'bandana', hatC: '#16161a' },
    { id: 'gorro', name: 'Gorro de lana', price: 120, hat: 'skullcap', hatC: '#8a2a1a' },
    { id: 'capucha', name: 'Capucha de contrabandista', price: 200, hat: 'hood', hatC: '#2a2a30' },
    { id: 'tricornio', name: 'Tricornio', price: 300, hat: 'tricorn', hatC: '#1d1614', emblem: false },
    { id: 'tricornio_calavera', name: 'Tricornio de calavera', price: 450, hat: 'tricorn', hatC: '#1d1614' },
    { id: 'bicornio', name: 'Bicornio de almirante', price: 600, hat: 'bicorne', hatC: '#141822' },
    { id: 'panuelo_marea', name: 'Pañuelo de la Marea', price: 0, pass: 4, hat: 'bandana', hatC: '#1e8a9a' },
    { id: 'tricornio_marea', name: 'Tricornio de la Marea', price: 0, pass: 25, hat: 'tricorn', hatC: '#16505e' },
  ] },
  { id: 'ropa', label: 'Ropa', items: [
    { id: 'grumete', name: 'Camisa de grumete', price: 0, coat: '#6a5038', shirt: '#d8c9a2' },
    { id: 'chaleco', name: 'Chaleco de cuero', price: 100, coat: '#5a3420', shirt: '#e0d0a8', strap: true },
    { id: 'rayas', name: 'Marinero a rayas', price: 120, coat: '#a89a7c', shirt: '#2a3448', stripes: true },
    { id: 'harapos', name: 'Harapos de náufrago', price: 150, coat: '#7a6a4a', shirt: false, blood: true },
    { id: 'casaca_roja', name: 'Casaca roja', price: 300, coat: '#7a1a14', shirt: '#e0d0a8', strap: true },
    { id: 'levita', name: 'Levita negra', price: 450, coat: '#1a1a20', shirt: '#c8b8a0', chain: true },
    { id: 'almirante', name: 'Casaca de almirante', price: 600, coat: '#1c2a48', shirt: '#e0d0a8', epaulettes: true, chain: true },
    { id: 'casaca_mareas', name: 'Casaca de las Cinco Mareas', price: 0, pass: 20, coat: '#1a4a5a', shirt: '#e8dcc0', epaulettes: true, chain: true, gold: true },
    { id: 'rey', name: 'Casaca del Rey Pirata', price: 1200, coat: '#5a1a4a', shirt: '#e8d8a8', epaulettes: true, chain: true, gold: true },
  ] },
  { id: 'ojo', label: 'Parche y ojo', items: [
    { id: 'ninguno', name: 'Dos ojos sanos', price: 0 }, { id: 'parche', name: 'Parche', price: 120 },
    { id: 'muerto', name: 'Ojo muerto', price: 180 }, { id: 'monoculo', name: 'Monóculo', price: 250 },
  ] },
  { id: 'mano', label: 'Garfio', items: [
    { id: 'ninguna', name: 'Sin garfio', price: 0 }, { id: 'garfio', name: 'Garfio', price: 200 }, { id: 'garfio_oro', name: 'Garfio de oro', price: 700 },
  ] },
  { id: 'extras', label: 'Complementos', multi: true, items: [
    { id: 'pendiente', name: 'Pendiente de oro', price: 80 }, { id: 'cicatriz', name: 'Cicatriz', price: 60 },
    { id: 'tatuaje', name: 'Tatuaje', price: 90 }, { id: 'diente_oro', name: 'Diente de oro', price: 100 },
    { id: 'pipa', name: 'Pipa', price: 200 }, { id: 'loro', name: 'Loro al hombro', price: 800 },
  ] },
];

export const PIRATE_CAT_BY_ID = Object.fromEntries(PIRATE_CATS.map(c => [c.id, c]));
export const pirateItem = (cat, id) => PIRATE_CAT_BY_ID[cat]?.items.find(i => i.id === id) || null;
export const pirateItemKey = (cat, id) => `px:${cat}:${id}`;

export const DEFAULT_LOOK = {
  piel: 'p3', cara: 'brute', gesto: 'sneer', ojos: 'marron', pelo: 'corto', barba: 'stubble', tamBarba: 'pequena',
  colorBarba: 'castano', sombrero: 'bandana', ropa: 'grumete', ojo: 'ninguno', mano: 'ninguna', extras: [],
};

// Normaliza un look cualquiera (piezas desconocidas → por defecto).
export function normalizeLook(look) {
  const out = { ...DEFAULT_LOOK, extras: [] };
  if (!look || typeof look !== 'object') return out;
  for (const c of PIRATE_CATS) {
    if (c.multi) out[c.id] = Array.isArray(look[c.id]) ? [...new Set(look[c.id].filter(x => pirateItem(c.id, x)))].slice(0, 10) : [];
    else if (pirateItem(c.id, look[c.id])) out[c.id] = look[c.id];
  }
  return out;
}

// ¿Puede usar esta pieza? owned = Set de claves px:..., rankLevel = índice de rango alcanzado
export function canUse(cat, id, owned) {
  const it = pirateItem(cat, id);
  if (!it) return false;
  if (it.unlockRank != null || it.pass) return owned.has(pirateItemKey(cat, id));
  return it.price === 0 || owned.has(pirateItemKey(cat, id));
}

// Look → opciones del dibujante vectorial (brute de art-vec)
export function lookToDraw(look) {
  const L = normalizeLook(look);
  const skin = pirateItem('piel', L.piel), ropa = pirateItem('ropa', L.ropa), hat = pirateItem('sombrero', L.sombrero);
  const hairC = pirateItem('colorBarba', L.colorBarba).color;
  const ghost = L.piel === 'fantasma';
  const ex = new Set(L.extras);
  const o = {
    skin: skin.color, face: L.cara, mouth: L.gesto, eye: ghost ? '#a8f0d0' : pirateItem('ojos', L.ojos).color,
    hairC, beardC: hairC, browC: hairC,
    bald: L.pelo === 'calvo', hair: L.pelo === 'corto', longHair: L.pelo === 'melena',
    beard: L.barba === 'ninguna' ? false : L.barba, stubble: L.barba === 'stubble',
    beardSize: L.tamBarba,
    coat: ropa.coat, shirt: ropa.shirt, strap: !!ropa.strap, chain: !!ropa.chain, epaulettes: !!ropa.epaulettes, blood: !!ropa.blood,
    stripes: !!ropa.stripes, royal: !!ropa.gold,
    hat: hat.hat || false, hatC: hat.hatC, emblem: hat.emblem,
    patch: L.ojo === 'parche', deadEye: L.ojo === 'muerto', monocle: L.ojo === 'monoculo',
    hook: L.mano === 'ninguna' ? null : L.mano,
    earring: ex.has('pendiente'), scars: ex.has('cicatriz') ? ['cheek'] : [], tattoo: ex.has('tatuaje'), goldTooth: ex.has('diente_oro'),
    pipe: ex.has('pipa'), parrot: ex.has('loro'),
    ghost, brow: 'scowl', nose: 'crooked',
  };
  if (ghost) { o.sick = false; o.rim = '#a8f0d0'; }
  return o;
}
