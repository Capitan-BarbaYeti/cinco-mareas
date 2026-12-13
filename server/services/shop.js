import { randomInt } from 'node:crypto';
import { GAME_CONFIG } from '../../shared/config.js';
import { CARDS, CARD_BY_ID, HEROES, COSMETICS, RARITIES } from '../../shared/cards.js';
import { HttpError } from '../errors.js';

// Catálogo de la tienda generado a partir de la configuración.
export function shopCatalog(owned = []) {
  const ownedSet = new Set(owned);
  const eco = GAME_CONFIG.economy;
  return {
    pack: { id: 'pack_basic', name: 'Cofre del Contrabandista', price: eco.packPrice, size: eco.packSize, odds: eco.packOdds },
    cards: CARDS.map(c => ({ id: c.id, price: eco.cardPrice[c.rarity] })),
    heroes: HEROES.filter(h => !h.free).map(h => ({ id: h.id, price: h.price, owned: ownedSet.has(h.id) })),
    cosmetics: COSMETICS.filter(c => !c.free).map(c => ({ id: c.id, price: c.price, owned: ownedSet.has(c.id) })),
  };
}

function rollRarity() {
  const odds = GAME_CONFIG.economy.packOdds;
  const r = randomInt(0, 1_000_000) / 1_000_000;
  let acc = 0;
  for (const rar of RARITIES) { acc += odds[rar] || 0; if (r < acc) return rar; }
  return 'comun';
}
function rollCard() {
  const rar = rollRarity();
  const pool = CARDS.filter(c => c.rarity === rar);
  return pool[randomInt(0, pool.length)];
}

async function spend(t, userId, price, reason, detail) {
  // Bloqueo de fila: dos compras simultáneas no pueden gastar el mismo dinero.
  const u = await t.one('SELECT coins FROM users WHERE id = $1 FOR UPDATE', [userId]);
  if (!u) throw new HttpError(404, 'Cuenta no encontrada.');
  if (u.coins < price) throw new HttpError(400, `No tienes suficientes doblones (necesitas ${price}, tienes ${u.coins}).`);
  await t.query('UPDATE users SET coins = coins - $1 WHERE id = $2', [price, userId]);
  await t.query('INSERT INTO ledger (user_id, amount, reason, detail) VALUES ($1, $2, $3, $4)',
    [userId, -price, reason, JSON.stringify(detail)]);
  return u.coins - price;
}
async function addCard(t, userId, cardId, n = 1) {
  await t.query(`INSERT INTO collection (user_id, card_id, qty) VALUES ($1, $2, $3)
                 ON CONFLICT (user_id, card_id) DO UPDATE SET qty = collection.qty + EXCLUDED.qty`, [userId, cardId, n]);
}

// kind: 'card' | 'pack' | 'hero' | 'cosmetic'
export async function buy(db, userId, kind, itemId) {
  const eco = GAME_CONFIG.economy;
  return db.tx(async t => {
    if (kind === 'card') {
      const card = CARD_BY_ID[itemId];
      if (!card) throw new HttpError(400, 'Carta inexistente.');
      const price = eco.cardPrice[card.rarity];
      const coins = await spend(t, userId, price, 'compra_carta', { cardId: card.id });
      await addCard(t, userId, card.id);
      return { coins, granted: [card.id] };
    }
    if (kind === 'pack') {
      if (itemId !== 'pack_basic') throw new HttpError(400, 'Cofre inexistente.');
      const coins = await spend(t, userId, eco.packPrice, 'compra_cofre', {});
      const granted = [];
      for (let i = 0; i < eco.packSize; i++) { const c = rollCard(); granted.push(c.id); await addCard(t, userId, c.id); }
      await t.query(`UPDATE ledger SET detail = $1 WHERE id = (SELECT max(id) FROM ledger WHERE user_id = $2)`,
        [JSON.stringify({ granted }), userId]);
      return { coins, granted };
    }
    if (kind === 'hero' || kind === 'cosmetic') {
      const list = kind === 'hero' ? HEROES : COSMETICS;
      const item = list.find(x => x.id === itemId && !x.free);
      if (!item) throw new HttpError(400, 'Objeto inexistente.');
      const have = await t.one('SELECT 1 FROM owned_items WHERE user_id = $1 AND item_id = $2', [userId, item.id]);
      if (have) throw new HttpError(400, 'Ya lo tienes.');
      const coins = await spend(t, userId, item.price, `compra_${kind}`, { itemId: item.id });
      await t.query('INSERT INTO owned_items (user_id, item_id) VALUES ($1, $2)', [userId, item.id]);
      return { coins, granted: [item.id] };
    }
    throw new HttpError(400, 'Tipo de compra desconocido.');
  });
}
