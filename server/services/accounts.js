import { GAME_CONFIG, LATEST_NEWS } from '../../shared/config.js';
import { normalizeLook, canUse, PIRATE_CATS, pirateItem } from '../../shared/pirate.js';
import { STARTER_COLLECTION, STARTER_DECK, HEROES, COSMETICS, HERO_BY_ID, COSMETIC_BY_ID } from '../../shared/cards.js';
import { randomBytes } from 'node:crypto';
import { USERNAME_RE, hashPassword, verifyPassword, createSession, suspensionMessage, isAdmin, verifyGoogleCredential } from '../auth.js';
import { HttpError } from '../errors.js';
import { attachReferrer } from './progress.js';

export const AVATARS = ['skull', 'anchor', 'parrot', 'compass', 'kraken', 'ship', 'chest', 'hook'];

export async function register(db, username, password, ref = null) {
  if (typeof username !== 'string' || !USERNAME_RE.test(username)) {
    throw new HttpError(400, 'El nombre debe tener entre 3 y 16 caracteres: letras, números o _.');
  }
  if (typeof password !== 'string' || password.length < 6 || password.length > 100) {
    throw new HttpError(400, 'La contraseña debe tener al menos 6 caracteres.');
  }
  const { hash, salt } = await hashPassword(password);
  const userId = await db.tx(async t => {
    const exists = await t.one('SELECT 1 FROM users WHERE username_lc = $1', [username.toLowerCase()]);
    if (exists) throw new HttpError(409, 'Ese nombre de pirata ya está cogido.');
    return createUserTx(t, { username, hash, salt, ref });
  });
  const token = await createSession(db, userId);
  return { token, userId };
}

// Crea la cuenta con todo lo inicial (monedas, cartas, héroes, mazo). Dentro de una transacción.
async function createUserTx(t, { username, hash, salt, googleSub = null, email = null, ref = null }) {
  {
    const u = await t.one(
      `INSERT INTO users (username, username_lc, pass_hash, pass_salt, coins, google_sub, email, news_seen)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING id`,
      [username, username.toLowerCase(), hash, salt, GAME_CONFIG.economy.startingCoins, googleSub, email, LATEST_NEWS]);
    for (const [cardId, qty] of Object.entries(STARTER_COLLECTION)) {
      await t.query('INSERT INTO collection (user_id, card_id, qty) VALUES ($1, $2, $3)', [u.id, cardId, qty]);
    }
    for (const h of HEROES.filter(h => h.free)) await t.query('INSERT INTO owned_items VALUES ($1, $2)', [u.id, h.id]);
    for (const c of COSMETICS.filter(c => c.free)) await t.query('INSERT INTO owned_items VALUES ($1, $2)', [u.id, c.id]);
    const d = await t.one(`INSERT INTO decks (user_id, name, cards) VALUES ($1, 'Mazo inicial', $2) RETURNING id`,
      [u.id, JSON.stringify(STARTER_DECK)]);
    await t.query('UPDATE users SET active_deck_id = $1 WHERE id = $2', [d.id, u.id]);
    await t.query(`INSERT INTO ledger (user_id, amount, reason) VALUES ($1, $2, 'cuenta_nueva')`,
      [u.id, GAME_CONFIG.economy.startingCoins]);
    if (ref) await attachReferrer(t, u.id, ref);
    return u.id;
  }
}

// Entrar con Google: si es la primera vez, crea la cuenta con un nombre de pirata a partir del correo.
export async function loginWithGoogle(db, credential, ref = null) {
  const g = await verifyGoogleCredential(credential);
  if (!g) throw new HttpError(401, 'No se pudo comprobar tu cuenta de Google. Inténtalo de nuevo.');
  let u = await db.one('SELECT id, suspended_until, suspend_reason FROM users WHERE google_sub = $1', [g.sub]);
  if (!u) {
    const base = (g.email.split('@')[0] || g.name).replace(/[^A-Za-z0-9_]/g, '').slice(0, 16) || 'Pirata';
    const id = await db.tx(async t => {
      let name = base.length >= 3 ? base : (base + 'Pirata').slice(0, 16);
      for (let i = 0; await t.one('SELECT 1 FROM users WHERE username_lc = $1', [name.toLowerCase()]); i++) {
        name = base.slice(0, 12) + String(Math.floor(Math.random() * 9000) + 1000).slice(0, 4);
        if (i > 20) throw new HttpError(500, 'No se pudo crear el nombre de pirata.');
      }
      const { hash, salt } = await hashPassword(randomBytes(32).toString('hex')); // contraseña imposible de adivinar
      return createUserTx(t, { username: name, hash, salt, googleSub: g.sub, email: g.email, ref });
    });
    u = { id };
  } else {
    await db.query('UPDATE users SET email = $2 WHERE id = $1', [u.id, g.email]);
    const sus = suspensionMessage(u);
    if (sus) throw new HttpError(403, sus);
  }
  const token = await createSession(db, u.id);
  return { token, userId: u.id };
}

export async function login(db, username, password) {
  if (typeof username !== 'string' || typeof password !== 'string') throw new HttpError(400, 'Datos incompletos.');
  const u = await db.one('SELECT id, pass_hash, pass_salt, suspended_until, suspend_reason FROM users WHERE username_lc = $1', [username.toLowerCase()]);
  if (!u || !(await verifyPassword(password, u.pass_hash, u.pass_salt))) {
    throw new HttpError(401, 'Nombre o contraseña incorrectos.');
  }
  const sus = suspensionMessage(u);
  if (sus) throw new HttpError(403, sus);
  const token = await createSession(db, u.id);
  return { token, userId: u.id };
}

export async function getOwnedItems(db, userId) {
  const rows = await db.many('SELECT item_id FROM owned_items WHERE user_id = $1', [userId]);
  return rows.map(r => r.item_id);
}

export async function getProfile(db, userId) {
  const u = await db.one(
    `SELECT id, username, email, google_sub IS NOT NULL AS google, avatar, hero_id, card_back, look, coins, active_deck_id, created_at, tutorial_done_at, news_seen FROM users WHERE id = $1`, [userId]);
  if (!u) throw new HttpError(404, 'Cuenta no encontrada.');
  const owned = await getOwnedItems(db, userId);
  return {
    id: u.id, username: u.username, avatar: u.avatar, heroId: u.hero_id, cardBack: u.card_back, look: normalizeLook(u.look), tutorialDone: !!u.tutorial_done_at, newsSeen: u.news_seen,
    coins: u.coins, activeDeckId: u.active_deck_id, createdAt: u.created_at, owned, isAdmin: isAdmin(u), google: u.google, email: u.email,
  };
}

export async function updateProfile(db, userId, { avatar, heroId, cardBack, username, look }) {
  const owned = new Set(await getOwnedItems(db, userId));
  if (username !== undefined) {
    if (typeof username !== 'string' || !USERNAME_RE.test(username)) throw new HttpError(400, 'El nombre debe tener entre 3 y 16 caracteres: letras, números o _.');
    const taken = await db.one('SELECT 1 FROM users WHERE username_lc = $1 AND id <> $2', [username.toLowerCase(), userId]);
    if (taken) throw new HttpError(409, 'Ese nombre de pirata ya está cogido.');
    await db.query('UPDATE users SET username = $1, username_lc = $2 WHERE id = $3', [username, username.toLowerCase(), userId]);
  }
  if (avatar !== undefined) {
    if (typeof avatar === 'string' && avatar.startsWith('card:')) {
      const ok = await db.one('SELECT 1 FROM portraits WHERE user_id = $1 AND card_id = $2', [userId, avatar.slice(5)]);
      if (!ok) throw new HttpError(403, 'Ese retrato aún no lo has desbloqueado.');
    } else if (avatar !== 'pirate' && !AVATARS.includes(avatar)) throw new HttpError(400, 'Avatar no válido.');
    await db.query('UPDATE users SET avatar = $1 WHERE id = $2', [avatar, userId]);
  }
  if (heroId !== undefined) {
    if (!HERO_BY_ID[heroId] || !owned.has(heroId)) throw new HttpError(400, 'No tienes ese héroe.');
    await db.query('UPDATE users SET hero_id = $1 WHERE id = $2', [heroId, userId]);
  }
  if (look !== undefined) {
    if (!look || typeof look !== 'object') throw new HttpError(400, 'Pirata no válido.');
    const L = normalizeLook(look);
    for (const c of PIRATE_CATS) {
      for (const id of c.multi ? L[c.id] : [L[c.id]]) {
        if (!canUse(c.id, id, owned)) throw new HttpError(403, pirateItem(c.id, id)?.unlockRank != null ? `«${pirateItem(c.id, id).name}» se gana subiendo de rango en el competitivo.` : pirateItem(c.id, id)?.pass ? `«${pirateItem(c.id, id).name}» se gana en el pase de temporada.` : `Aún no tienes «${pirateItem(c.id, id)?.name || id}». Cómpralo en Mi pirata.`);
      }
    }
    await db.query('UPDATE users SET look = $1 WHERE id = $2', [JSON.stringify(L), userId]);
  }
  if (cardBack !== undefined) {
    if (!COSMETIC_BY_ID[cardBack] || !owned.has(cardBack)) throw new HttpError(400, 'No tienes ese dorso.');
    await db.query('UPDATE users SET card_back = $1 WHERE id = $2', [cardBack, userId]);
  }
  return getProfile(db, userId);
}
