import { randomInt } from 'node:crypto';
import { GAME_CONFIG } from '../../shared/config.js';
import { CARDS, CARD_BY_ID, HEROES, COSMETICS, RARITIES } from '../../shared/cards.js';
import { HttpError } from '../errors.js';
import { PIRATE_CATS, pirateItem, pirateItemKey } from '../../shared/pirate.js';
import { CARD_ARENA, CHEST_ARENA, ARENAS } from '../../shared/arenas.js';
import { specialStatus } from './special.js';

// Catálogo de la tienda generado a partir de la configuración.
export function shopCatalog(owned = []) {
  const ownedSet = new Set(owned);
  const eco = GAME_CONFIG.economy;
  return {
    chests: eco.chests.map(c => ({ id: c.id, name: c.name, price: c.price, size: c.size, odds: c.odds, guarantee: c.guarantee || null, pool: c.pool || null, refundChance: c.refundChance || 0 })),
    maxChestsAtOnce: eco.maxChestsAtOnce || 10, chestArena: CHEST_ARENA,
    cards: eco.shopCards.map(id => CARD_BY_ID[id]).filter(Boolean).map(c => ({ id: c.id, price: eco.cardPrice[c.rarity] })),
    cosmetics: COSMETICS.filter(c => !c.free && !c.pass).map(c => ({ id: c.id, price: c.price, owned: ownedSet.has(c.id) })),
  };
}

function rollRarity(odds) {
  const r = randomInt(0, 1_000_000) / 1_000_000;
  let acc = 0;
  for (const rar of RARITIES) { acc += odds[rar] || 0; if (r < acc) return rar; }
  return 'comun';
}
function cardOf(rar, only) {
  let pool = CARDS.filter(c => c.rarity === rar && (!only || only.includes(c.id)));
  if (!only?.length) only = null;
  if (!pool.length && only) { // sin cartas de esa rareza en el cofre: la más cercana que haya
    const want = RARITIES.indexOf(rar);
    const avail = [...new Set(CARDS.filter(c => only.includes(c.id)).map(c => c.rarity))].sort((a, b) => Math.abs(RARITIES.indexOf(a) - want) - Math.abs(RARITIES.indexOf(b) - want));
    pool = CARDS.filter(c => c.rarity === avail[0] && only.includes(c.id));
  }
  return pool[randomInt(0, pool.length)];
}
// Tira las cartas de un cofre. Si tiene garantía y no ha salido nada de esa
// rareza o mejor, la carta más baja se cambia por una de la rareza garantizada.
export function rollChest(chest, arena = null, special = false) {
  const rars = Array.from({ length: chest.size }, () => rollRarity(chest.odds));
  if (chest.guarantee) {
    const g = RARITIES.indexOf(chest.guarantee);
    if (!rars.some(r => RARITIES.indexOf(r) >= g)) {
      let low = 0;
      rars.forEach((r, i) => { if (RARITIES.indexOf(r) < RARITIES.indexOf(rars[low])) low = i; });
      rars[low] = chest.guarantee;
    }
  }
  // Solo cartas de la arena del jugador o anteriores (si se indica arena).
  let only = chest.pool || null;
  if (arena) { const base = only || CARDS.map(c => c.id); only = base.filter(id => (CARD_ARENA[id] || 1) <= arena); if (!only.length) only = base; }
  // Las cartas especiales solo entran si el jugador cumple su requisito.
  const base = only || CARDS.map(c => c.id);
  only = base.filter(id => special || !CARD_BY_ID[id]?.special);
  return rars.map(r => cardOf(r, only));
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
export async function buy(db, userId, kind, itemId, count = 1) {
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
      const arena = (await t.one('SELECT arena FROM users WHERE id = $1', [userId])).arena;
      if ((CHEST_ARENA[chest.id] || 1) > arena) throw new HttpError(403, `Este cofre se desbloquea en la arena ${CHEST_ARENA[chest.id]} (${ARENAS[CHEST_ARENA[chest.id] - 1].name}).`);
      const n = Math.max(1, Math.min(eco.maxChestsAtOnce || 10, Math.trunc(Number(count) || 1)));
      const sp = (await specialStatus(t, userId)).ok;
      const opened = Array.from({ length: n }, () => ({ chest: chest.id, granted: rollChest(chest, arena, sp).map(c => c.id),
        refund: chest.refundChance && randomInt(0, 1_000_000) < chest.refundChance * 1_000_000 ? chest.price : 0 }));
      const granted = opened.flatMap(o => o.granted);
      let coins = await spend(t, userId, chest.price * n, 'compra_cofre', { chest: chest.id, n, granted });
      for (const id of granted) await addCard(t, userId, id);
      const refund = opened.reduce((a, o) => a + o.refund, 0);
      if (refund) {
        coins = (await t.one('UPDATE users SET coins = coins + $1 WHERE id = $2 RETURNING coins', [refund, userId])).coins;
        await t.query(`INSERT INTO ledger (user_id, amount, reason, detail) VALUES ($1, $2, 'cofre_oro_devuelto', $3)`, [userId, refund, JSON.stringify({ chest: chest.id })]);
      }
      // El orden de revelación lo decide el navegador.
      return { coins, granted, chest: chest.id, opened, refund };
    }
    if (kind === 'pirate') {
      const [cat, id] = String(itemId || '').split(':');
      const it = pirateItem(cat, id);
      if (!it || !(it.price > 0) || it.unlockRank != null || it.pass) throw new HttpError(400, 'Esa pieza no se vende.');
      const key = pirateItemKey(cat, id);
      if (await t.one('SELECT 1 FROM owned_items WHERE user_id = $1 AND item_id = $2', [userId, key])) throw new HttpError(400, 'Ya lo tienes.');
      const coins = await spend(t, userId, it.price, 'compra_pirata', { itemId: key });
      await t.query('INSERT INTO owned_items (user_id, item_id) VALUES ($1, $2)', [userId, key]);
      return { coins, granted: [key] };
    }
    if (kind === 'cosmetic') {
      const list = COSMETICS;
      const item = list.find(x => x.id === itemId && !x.free && !x.pass);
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
    const arena = (await t.one('SELECT arena FROM users WHERE id = $1', [userId])).arena;
    const granted = rollChest(chest, arena, (await specialStatus(t, userId)).ok).map(c => c.id);
    for (const id of granted) await addCard(t, userId, id);
    await t.query(`INSERT INTO ledger (user_id, amount, reason, detail) VALUES ($1, 0, 'tutorial_cofre', $2)`, [userId, JSON.stringify({ chest: chest.id, granted })]);
    return { granted, chest: chest.id };
  });
}

// ---------- Cofres regalados ----------
export async function giftChests(db, userIds, chestId, count, note, fromName) {
  const chest = GAME_CONFIG.economy.chests.find(c => c.id === chestId);
  if (!chest) throw new HttpError(400, 'Cofre inexistente.');
  const n = Math.max(1, Math.min(20, Math.trunc(Number(count) || 1)));
  await db.tx(async t => {
    for (const uid of userIds) for (let i = 0; i < n; i++)
      await t.query('INSERT INTO gift_chests (user_id, chest_id, note, from_name) VALUES ($1, $2, $3, $4)', [uid, chest.id, note || null, fromName || null]);
  });
  return { chest, n };
}
export async function listGiftChests(db, userId) {
  const rows = await db.many('SELECT id, chest_id, note, from_name, created_at FROM gift_chests WHERE user_id = $1 AND opened_at IS NULL ORDER BY id', [userId]);
  return rows.map(r => ({ id: r.id, chestId: r.chest_id, name: GAME_CONFIG.economy.chests.find(c => c.id === r.chest_id)?.name || 'Cofre', note: r.note, from: r.from_name, at: r.created_at }));
}
// Abre los regalos indicados (o todos los de un tipo si chestId) y da las cartas.
export async function openGiftChests(db, userId, { ids, chestId } = {}) {
  return db.tx(async t => {
    const rows = await t.many(`SELECT id, chest_id FROM gift_chests WHERE user_id = $1 AND opened_at IS NULL
      AND ($2::int[] IS NULL OR id = ANY($2)) AND ($3::text IS NULL OR chest_id = $3) ORDER BY id LIMIT 30 FOR UPDATE`,
      [userId, Array.isArray(ids) ? ids.map(Number).filter(Number.isInteger) : null, chestId || null]);
    if (!rows.length) throw new HttpError(404, 'No tienes ese cofre por abrir.');
    const opened = [];
    const arena = (await t.one('SELECT arena FROM users WHERE id = $1', [userId])).arena;
    for (const r of rows) {
      const chest = GAME_CONFIG.economy.chests.find(c => c.id === r.chest_id);
      if (!chest) continue;
      const granted = rollChest(chest, arena, (await specialStatus(t, userId)).ok).map(c => c.id);
      for (const id of granted) await addCard(t, userId, id);
      await t.query('UPDATE gift_chests SET opened_at = now() WHERE id = $1', [r.id]);
      await t.query(`INSERT INTO ledger (user_id, amount, reason, detail) VALUES ($1, 0, 'cofre_regalo', $2)`, [userId, JSON.stringify({ chest: chest.id, granted })]);
      opened.push({ chest: chest.id, granted, refund: 0 });
    }
    return { opened };
  });
}
