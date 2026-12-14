// Repetidas: retratos de carta (logro), desguace por doblones e intercambios entre jugadores.
import { tradeFee } from '../../shared/arenas.js';
import { GAME_CONFIG } from '../../shared/config.js';
import { CARDS, CARD_BY_ID } from '../../shared/cards.js';
import { specialStatus, isSpecial, specialReason } from './special.js';
import { HttpError } from '../errors.js';

const eco = () => GAME_CONFIG.economy;

// Copias que el jugador necesita conservar: las que usa su mazo activo (mínimo 1).
async function keepCounts(q, userId) {
  const u = await q.one('SELECT active_deck_id FROM users WHERE id = $1', [userId]);
  const keep = {};
  if (u?.active_deck_id) {
    const d = await q.one('SELECT cards FROM decks WHERE id = $1 AND user_id = $2', [u.active_deck_id, userId]);
    for (const id of d?.cards || []) keep[id] = (keep[id] || 0) + 1;
  }
  return keep;
}
export async function spares(q, userId, lock = false) {
  const rows = await q.many(`SELECT card_id, qty FROM collection WHERE user_id = $1 AND qty > 0${lock ? ' FOR UPDATE' : ''}`, [userId]);
  const keep = await keepCounts(q, userId);
  const out = {};
  for (const r of rows) {
    if (!CARD_BY_ID[r.card_id]) continue;
    const n = r.qty - Math.max(1, keep[r.card_id] || 0);
    if (n > 0) out[r.card_id] = n;
  }
  return out;
}

// ---------- Retratos ----------
export async function unlockPortraits(q, userId) {
  const need = eco().portraitCopies;
  const rows = await q.many(`INSERT INTO portraits (user_id, card_id)
    SELECT user_id, card_id FROM collection WHERE user_id = $1 AND qty >= $2
    ON CONFLICT DO NOTHING RETURNING card_id`, [userId, need]);
  return rows.map(r => r.card_id).filter(id => CARD_BY_ID[id]);
}
export async function listPortraits(q, userId) {
  return (await q.many('SELECT card_id FROM portraits WHERE user_id = $1 ORDER BY unlocked_at', [userId])).map(r => r.card_id);
}
export const portraitText = ids => ids.map(id => `🏅 ¡Logro! Tienes ${eco().portraitCopies} copias de ${CARD_BY_ID[id].name}: ya puedes usarla como retrato.`);

// ---------- Desguace ----------
export async function scrap(db, userId, cardId, n) {
  const card = CARD_BY_ID[cardId];
  n = Math.trunc(Number(n));
  if (!card || card.token) throw new HttpError(400, 'Carta inexistente.');
  if (!(n >= 1 && n <= 99)) throw new HttpError(400, 'Cantidad no válida.');
  return db.tx(async t => {
    const sp = await spares(t, userId, true);
    if ((sp[cardId] || 0) < n) throw new HttpError(400, `Solo tienes ${sp[cardId] || 0} copias repetidas de ${card.name} (las de tu mazo activo no se pueden desguazar).`);
    const coins = eco().scrapValue[card.rarity] * n;
    await t.query('UPDATE collection SET qty = qty - $3 WHERE user_id = $1 AND card_id = $2', [userId, cardId, n]);
    const u = await t.one('UPDATE users SET coins = coins + $1 WHERE id = $2 RETURNING coins', [coins, userId]);
    await t.query(`INSERT INTO ledger (user_id, amount, reason, detail) VALUES ($1, $2, 'desguace', $3)`, [userId, coins, JSON.stringify({ card: cardId, n })]);
    return { coins, totalCoins: u.coins };
  });
}

// ---------- Intercambios ----------
function cleanSide(obj) {
  const out = {};
  for (const [id, n] of Object.entries(obj || {})) {
    const k = Math.trunc(Number(n));
    if (!CARD_BY_ID[id] || CARD_BY_ID[id].token) throw new HttpError(400, 'Carta inexistente.');
    if (!(k >= 1 && k <= 10)) throw new HttpError(400, 'Entre 1 y 10 copias por carta.');
    out[id] = k;
  }
  if (!Object.keys(out).length) throw new HttpError(400, 'Elige al menos una carta en cada lado.');
  if (Object.keys(out).length > 3) throw new HttpError(400, 'Como mucho 3 cartas distintas por lado.');
  return out;
}
const enough = (have, need) => Object.entries(need).every(([id, n]) => (have[id] || 0) >= n);

export async function expireTrades(db) {
  await db.query(`UPDATE trades SET status = 'expired', resolved_at = now() WHERE status = 'open' AND created_at < now() - ($1 || ' hours')::interval`, [String(eco().tradeHours)]);
}

export async function propose(db, fromId, toName, give, want) {
  give = cleanSide(give); want = cleanSide(want);
  const to = await db.one('SELECT id, username FROM users WHERE username_lc = $1', [String(toName || '').trim().toLowerCase()]);
  if (!to) throw new HttpError(404, 'No hay ningún pirata con ese nombre.');
  if (to.id === fromId) throw new HttpError(400, 'No puedes intercambiar contigo mismo.');
  if (await db.one('SELECT 1 FROM blocks WHERE user_id = $1 AND blocked_id = $2', [to.id, fromId])) throw new HttpError(403, `${to.username} no acepta tus ofertas.`);
  await expireTrades(db);
  const open = (await db.one(`SELECT count(*)::int AS n FROM trades WHERE from_id = $1 AND status = 'open'`, [fromId])).n;
  if (open >= eco().maxOpenTrades) throw new HttpError(400, `Ya tienes ${open} ofertas abiertas. Cancela alguna antes.`);
  if (Object.keys(give).some(isSpecial) && !(await specialStatus(db, to.id)).ok) throw new HttpError(403, specialReason(`${to.username} necesita`));
  if (Object.keys(want).some(isSpecial) && !(await specialStatus(db, fromId)).ok) throw new HttpError(403, specialReason());
  if (!enough(await spares(db, fromId), give)) throw new HttpError(400, 'No tienes esas cartas repetidas para ofrecer.');
  if (!enough(await spares(db, to.id), want)) throw new HttpError(400, `${to.username} no tiene esas cartas repetidas.`);
  const tr = (await db.many('SELECT id, trophies, coins FROM users WHERE id = ANY($1)', [[fromId, to.id]]));
  const fee = tradeFee(tr[0].trophies, tr[1].trophies);
  if (fee && tr.find(x => x.id === fromId).coins < fee) throw new HttpError(400, `Por la diferencia de copas, este intercambio cuesta ${fee} doblones a cada uno y no te llega.`);
  const t = await db.one('INSERT INTO trades (from_id, to_id, give, want, fee) VALUES ($1, $2, $3, $4, $5) RETURNING id', [fromId, to.id, JSON.stringify(give), JSON.stringify(want), fee]);
  return { id: t.id, toId: to.id, toName: to.username, fee };
}

export async function listTrades(db, userId) {
  await expireTrades(db);
  const rows = await db.many(`SELECT t.*, a.username AS from_name, b.username AS to_name FROM trades t
    JOIN users a ON a.id = t.from_id JOIN users b ON b.id = t.to_id
    WHERE (t.from_id = $1 OR t.to_id = $1) AND (t.status = 'open' OR t.resolved_at > now() - interval '7 days')
    ORDER BY (t.status = 'open') DESC, t.id DESC LIMIT 40`, [userId]);
  return rows.map(r => ({ id: r.id, fromId: r.from_id, toId: r.to_id, fromName: r.from_name, toName: r.to_name, give: r.give, want: r.want,
    status: r.status, fee: r.fee || 0, mine: r.from_id === userId, createdAt: r.created_at, resolvedAt: r.resolved_at }));
}

export async function respond(db, userId, tradeId, action) {
  return db.tx(async t => {
    const tr = await t.one('SELECT * FROM trades WHERE id = $1 FOR UPDATE', [tradeId]);
    if (!tr || (tr.from_id !== userId && tr.to_id !== userId)) throw new HttpError(404, 'Oferta no encontrada.');
    if (tr.status !== 'open') throw new HttpError(409, 'Esa oferta ya no está abierta.');
    if (new Date(tr.created_at) < new Date(Date.now() - eco().tradeHours * 3600_000)) {
      await t.query(`UPDATE trades SET status = 'expired', resolved_at = now() WHERE id = $1`, [tradeId]);
      throw new HttpError(409, 'Esa oferta ha caducado.');
    }
    if (action === 'cancel') {
      if (tr.from_id !== userId) throw new HttpError(403, 'Solo quien la hizo puede cancelarla.');
      await t.query(`UPDATE trades SET status = 'cancelled', resolved_at = now() WHERE id = $1`, [tradeId]);
      return { trade: tr, status: 'cancelled' };
    }
    if (tr.to_id !== userId) throw new HttpError(403, 'Esta oferta no es para ti.');
    if (action === 'decline') {
      await t.query(`UPDATE trades SET status = 'declined', resolved_at = now() WHERE id = $1`, [tradeId]);
      return { trade: tr, status: 'declined' };
    }
    if (action !== 'accept') throw new HttpError(400, 'Acción no válida.');
    // Bloqueamos las colecciones de los dos en orden fijo para evitar bloqueos cruzados.
    const [a, b] = [tr.from_id, tr.to_id].sort((x, y) => x - y);
    const sa = await spares(t, a, true), sb = await spares(t, b, true);
    const fromSp = tr.from_id === a ? sa : sb, toSp = tr.to_id === a ? sa : sb;
    if (!enough(fromSp, tr.give)) throw new HttpError(409, 'Quien hizo la oferta ya no tiene esas cartas repetidas.');
    if (!enough(toSp, tr.want)) throw new HttpError(409, 'Ya no tienes esas cartas repetidas.');
    if (Object.keys(tr.give).some(isSpecial) && !(await specialStatus(t, tr.to_id)).ok) throw new HttpError(403, specialReason());
    if (Object.keys(tr.want).some(isSpecial) && !(await specialStatus(t, tr.from_id)).ok) throw new HttpError(403, specialReason('Quien hizo la oferta necesita'));
    // Peaje por diferencia de copas: lo pagan los dos al aceptar (se recalcula por si cambiaron las copas).
    const us = await t.many('SELECT id, trophies, coins FROM users WHERE id = ANY($1) FOR UPDATE', [[tr.from_id, tr.to_id]]);
    const fee = tradeFee(us[0].trophies, us[1].trophies);
    if (fee) {
      for (const u of us) if (u.coins < fee) throw new HttpError(400, u.id === userId ? `Este intercambio cuesta ${fee} doblones a cada uno por la diferencia de copas y no te llega.` : `Quien hizo la oferta no tiene los ${fee} doblones del peaje por diferencia de copas.`);
      for (const u of us) {
        await t.query('UPDATE users SET coins = coins - $1 WHERE id = $2', [fee, u.id]);
        await t.query(`INSERT INTO ledger (user_id, amount, reason, detail) VALUES ($1, $2, 'peaje_intercambio', $3)`, [u.id, -fee, JSON.stringify({ trade: tradeId })]);
      }
      await t.query('UPDATE trades SET fee = $2 WHERE id = $1', [tradeId, fee]);
    }
    const move = async (from, to, cards) => {
      for (const [id, n] of Object.entries(cards)) {
        await t.query('UPDATE collection SET qty = qty - $3 WHERE user_id = $1 AND card_id = $2', [from, id, n]);
        await t.query(`INSERT INTO collection (user_id, card_id, qty) VALUES ($1, $2, $3)
          ON CONFLICT (user_id, card_id) DO UPDATE SET qty = collection.qty + EXCLUDED.qty`, [to, id, n]);
      }
    };
    await move(tr.from_id, tr.to_id, tr.give);
    await move(tr.to_id, tr.from_id, tr.want);
    await t.query(`UPDATE trades SET status = 'accepted', resolved_at = now() WHERE id = $1`, [tradeId]);
    const unlocked = { [tr.from_id]: await unlockPortraits(t, tr.from_id), [tr.to_id]: await unlockPortraits(t, tr.to_id) };
    return { trade: tr, status: 'accepted', unlocked };
  });
}
