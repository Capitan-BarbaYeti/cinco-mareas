// ============================================================
// VALIDACIÓN DE MAZOS (navegador y servidor)
// ============================================================
import { GAME_CONFIG } from './config.js';
import { CARD_BY_ID } from './cards.js';

// cards: array de ids de carta. collection: { cardId: copiasPoseidas }
export function validateDeck(cards, collection, cfg = GAME_CONFIG) {
  const errors = [];
  if (!Array.isArray(cards)) return { ok: false, errors: ['Mazo mal formado.'] };
  if (cards.length !== cfg.deck.size) errors.push(`El mazo debe tener exactamente ${cfg.deck.size} cartas (tiene ${cards.length}).`);
  const counts = {};
  for (const id of cards) {
    const card = CARD_BY_ID[id];
    if (!card) { errors.push(`Carta desconocida: ${String(id).slice(0, 40)}`); continue; }
    counts[id] = (counts[id] || 0) + 1;
  }
  for (const [id, n] of Object.entries(counts)) {
    const card = CARD_BY_ID[id];
    const max = card.rarity === 'legendaria' ? cfg.deck.maxCopiesLegendary : cfg.deck.maxCopies;
    if (n > max) errors.push(`${card.name}: máximo ${max} copia(s) por mazo.`);
    const owned = collection ? (collection[id] || 0) : Infinity;
    if (n > owned) errors.push(`${card.name}: solo posees ${owned} copia(s).`);
  }
  const draws = cards.filter(id => CARD_BY_ID[id]?.set === 'botines').length;
  const need = cfg.deck.drawCards || 0;
  if (draws > need) errors.push(`Máximo ${need} cartas de robo (Mapas y Botines); llevas ${draws}.`);
  else if (draws < need) errors.push(`Te faltan cartas de robo: el mazo debe llevar exactamente ${need} (llevas ${draws}).`);
  return { ok: errors.length === 0, errors, counts, draws };
}
