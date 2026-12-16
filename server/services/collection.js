import { validateDeck } from '../../shared/deck.js';
import { HttpError } from '../errors.js';

const MAX_DECKS = 10;

export async function getCollection(db, userId) {
  const rows = await db.many('SELECT card_id, qty FROM collection WHERE user_id = $1 AND qty > 0', [userId]);
  return Object.fromEntries(rows.map(r => [r.card_id, r.qty]));
}

export async function listDecks(db, userId) {
  const collection = await getCollection(db, userId);
  const rows = await db.many('SELECT id, name, cards, updated_at FROM decks WHERE user_id = $1 ORDER BY id', [userId]);
  const u = await db.one('SELECT active_deck_id FROM users WHERE id = $1', [userId]);
  return rows.map(d => {
    const v = validateDeck(d.cards, collection);
    return { id: d.id, name: d.name, cards: d.cards, updatedAt: d.updated_at, active: d.id === u.active_deck_id, valid: v.ok, errors: v.errors };
  });
}

function cleanName(name) {
  if (typeof name !== 'string') return 'Mazo';
  const n = name.trim().slice(0, 30);
  return n || 'Mazo';
}

// Se permite GUARDAR un mazo incompleto (borrador), pero solo con cartas que
// existen y que el jugador posee; para JUGAR debe ser totalmente válido.
async function checkDraft(db, userId, cards) {
  if (!Array.isArray(cards) || cards.length > 60) throw new HttpError(400, 'Mazo mal formado.');
  const collection = await getCollection(db, userId);
  const v = validateDeck(cards, collection);
  const hard = v.errors.filter(e => !e.startsWith('El mazo debe tener exactamente') && !e.startsWith('Te faltan cartas de robo'));
  if (hard.length) throw new HttpError(400, hard.join(' '));
  return v;
}

export async function createDeck(db, userId, { name, cards = [] }) {
  const n = await db.one('SELECT count(*)::int AS n FROM decks WHERE user_id = $1', [userId]);
  if (n.n >= MAX_DECKS) throw new HttpError(400, `Máximo ${MAX_DECKS} mazos.`);
  await checkDraft(db, userId, cards);
  const d = await db.one('INSERT INTO decks (user_id, name, cards) VALUES ($1, $2, $3) RETURNING id',
    [userId, cleanName(name), JSON.stringify(cards)]);
  return d.id;
}

export async function updateDeck(db, userId, deckId, { name, cards }) {
  const d = await db.one('SELECT id, name, cards FROM decks WHERE id = $1 AND user_id = $2', [deckId, userId]);
  if (!d) throw new HttpError(404, 'Mazo no encontrado.');
  const newCards = cards === undefined ? d.cards : cards;
  await checkDraft(db, userId, newCards);
  await db.query('UPDATE decks SET name = $1, cards = $2, updated_at = now() WHERE id = $3',
    [name === undefined ? d.name : cleanName(name), JSON.stringify(newCards), deckId]);
}

export async function deleteDeck(db, userId, deckId) {
  const u = await db.one('SELECT active_deck_id FROM users WHERE id = $1', [userId]);
  if (u.active_deck_id === deckId) throw new HttpError(400, 'No puedes borrar el mazo activo. Activa otro primero.');
  const r = await db.query('DELETE FROM decks WHERE id = $1 AND user_id = $2', [deckId, userId]);
  if (!r.rowCount) throw new HttpError(404, 'Mazo no encontrado.');
}

export async function activateDeck(db, userId, deckId) {
  const d = await db.one('SELECT cards FROM decks WHERE id = $1 AND user_id = $2', [deckId, userId]);
  if (!d) throw new HttpError(404, 'Mazo no encontrado.');
  const v = validateDeck(d.cards, await getCollection(db, userId));
  if (!v.ok) throw new HttpError(400, 'Ese mazo no es válido: ' + v.errors.join(' '));
  await db.query('UPDATE users SET active_deck_id = $1 WHERE id = $2', [deckId, userId]);
}

// Lo usa el servidor de partidas: mazo activo totalmente validado contra la colección.
export async function getPlayableDeck(db, userId) {
  const u = await db.one('SELECT active_deck_id, hero_id, username, avatar, card_back, look FROM users WHERE id = $1', [userId]);
  if (!u?.active_deck_id) return { ok: false, error: 'No tienes un mazo activo.' };
  const d = await db.one('SELECT cards FROM decks WHERE id = $1 AND user_id = $2', [u.active_deck_id, userId]);
  if (!d) return { ok: false, error: 'No tienes un mazo activo.' };
  const v = validateDeck(d.cards, await getCollection(db, userId));
  if (!v.ok) return { ok: false, error: 'Tu mazo activo no es válido: ' + v.errors.join(' ') };
  return { ok: true, cards: d.cards, heroId: u.hero_id, look: u.look, username: u.username, avatar: u.avatar, cardBack: u.card_back };
}
