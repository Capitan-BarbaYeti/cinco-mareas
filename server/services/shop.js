import { randomInt } from 'node:crypto';
import { GAME_CONFIG } from '../../shared/config.js';
import { CARDS, CARD_BY_ID, HEROES, COSMETICS, RARITIES } from '../../shared/cards.js';
import { HttpError } from '../errors.js';
import { PIRATE_CATS, pirateItem, pirateItemKey } from '../../shared/pirate.js';

// Catálogo de la tienda generado a partir de la configuración.
export function shopCatalog(owned = []) {
  const ownedSet = new Set(owned);
  const eco = GAME_CONFIG.economy;
  return {
    chests: eco.chests.map(c => ({ id: c.id, name: c.name, price: c.price, size: c.size, odds: c.odds, guarantee: c.guarantee || null })),
    cards: eco.shopCards.map(id => CARD_BY_ID[id]).filter(Boolean).map(c => ({ id: c.id, price: eco.cardPrice[c.rarity] })),
    cosmetics: COSMETICS.filter(c => !c.free).map(c => ({ id: c.id, price: c.price, owned: ownedSet.has(c.id) })),
  };
}

function rollRarity(odds) {
  const r = randomInt(0, 1_000_000) / 1_000_000;
  let acc = 0;
  for (const rar of RARITIES) { acc += odds[rar] || 0; if (r < acc) return rar; }
  return 'comun';
}
function cardOf(rar) {
  const pool = CARDS.filter(c => c.rarity === rar);
  return pool[randomInt(0, pool.length)];
}
// Tira las cartas de un cofre. Si tiene garantía y no ha salido nada de esa
// rareza o mejor, la carta más baja se cambia por una de la rareza garantizada.
export function rollChest(chest) {
  const rars = Array.from({ length: chest.size }, () => rollRarity(chest.odds));
  if (chest.guarantee) {
    const g = RARITIES.indexOf(chest.guarantee);
    if (!rars.some(r => RARITIES.indexOf(r) >= g)) {
      let low = 0;
      rars.forEach((r, i) => { if (RARITIES.indexOf(r) < RARITIES.indexOf(rars[low])) low = i; });
      rars[low] = chest.guarantee;
    }
  }
  return rars.map(cardOf);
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
      if (!eco.shopCards.includes(card.id)) throw new HttpError(400, 'Esa carta no se vende suelta: sale en los cofres.');
      const price = eco.cardPrice[card.rarity];
      const coins = await spend(t, userId, price, 'compra_carta', { cardId: card.id });
      await addCard(t, userId, card.id);
      return { coins, granted: [card.id] };
    }
    if (kind === 'pack' || kind === 'chest') {
      const chest = eco.chests.find(c => c.id === itemId);
      if (!chest) throw new HttpError(400, 'Cofre inexistente.');
      const cards = rollChest(chest);
      const granted = cards.map(c => c.id);
      const coins = await spend(t, userId, chest.price, 'compra_cofre', { chest: chest.id, granted });
      for (const id of granted) await addCard(t, userId, id);
      // El orden de revelación lo decide el navegador (lo especial, al final).
      return { coins, granted, chest: chest.id };
    }
    if (kind === 'pirate') {
      const [cat, id] = String(itemId || '').split(':');
      const it = pirateItem(cat, id);
      if (!it || !(it.price > 0) || it.unlockRank != null) throw new HttpError(400, 'Esa pieza no se vende.');
      const key = pirateItemKey(cat, id);
      if (await t.one('SELECT 1 FROM owned_items WHERE user_id = $1 AND item_id = $2', [userId, key])) throw new HttpError(400, 'Ya lo tienes.');
      const coins = await spend(t, userId, it.price, 'compra_pirata', { itemId: key });
      await t.query('INSERT INTO owned_items (user_id, item_id) VALUES ($1, $2)', [userId, key]);
      return { coins, granted: [key] };
    }
    if (kind === 'cosmetic') {
      const list = COSMETICS;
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

// Premio del tutorial inicial: un Cofre del Náufrago gratis, una sola vez por cuenta.
export async function completeTutorial(db, userId) {
  return db.tx(async t => {
    const u = await t.one('UPDATE users SET tutorial_done_at = now() WHERE id = $1 AND tutorial_done_at IS NULL RETURNING id', [userId]);
    if (!u) return { granted: null, already: true };
    const chest = GAME_CONFIG.economy.chests.find(c => c.id === 'chest_naufrago');
    const granted = rollChest(chest).map(c => c.id);
    for (const id of granted) await addCard(t, userId, id);
    await t.query(`INSERT INTO ledger (user_id, amount, reason, detail) VALUES ($1, 0, 'tutorial_cofre', $2)`, [userId, JSON.stringify({ chest: chest.id, granted })]);
    return { granted, chest: chest.id };
  });
}
