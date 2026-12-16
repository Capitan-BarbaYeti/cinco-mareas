// API REST (JSON) para cuentas y metajuego. Todas las rutas, salvo
// registro e inicio de sesión, exigen el token de sesión.
import express from 'express';
import { userFromToken, destroySession, rateLimit, isAdmin, suspensionMessage } from './auth.js';
import { createAdminApi } from './admin.js';
import { HttpError } from './errors.js';
import * as accounts from './services/accounts.js';
import * as coll from './services/collection.js';
import * as shop from './services/shop.js';
import * as seasons from './services/seasons.js';
import * as friends from './services/friends.js';
import * as chat from './services/chat.js';
import * as progress from './services/progress.js';
import * as trade from './services/trade.js';
import * as missions from './services/missions.js';
import * as pass from './services/pass.js';
import * as arenaSvc from './services/arenas.js';
import { tradeFee } from '../shared/arenas.js';
import { rankInfo } from '../shared/ranks.js';
import { GHOST_RANK } from '../shared/pirate.js';
import { GAME_CONFIG, NEWS, LATEST_NEWS } from '../shared/config.js';
import { announcement, maintenance, currentTide } from './settings.js';

export function createApi(db, lobby) {
  const r = express.Router();
  r.use(express.json({ limit: '50kb' }));

  const wrap = fn => async (req, res) => {
    try { res.json(await fn(req, res) ?? { ok: true }); }
    catch (e) {
      if (e instanceof HttpError) return res.status(e.status).json({ ok: false, error: e.message });
      console.error('[api]', req.method, req.path, e);
      res.status(500).json({ ok: false, error: 'Error del servidor. Inténtalo de nuevo.' });
    }
  };
  const auth = async (req, res, next) => {
    try {
      const token = (req.headers.authorization || '').replace(/^Bearer\s+/i, '');
      const user = await userFromToken(db, token);
      if (!user) return res.status(401).json({ ok: false, error: 'Tu sesión ha caducado. Vuelve a entrar.' });
      const sus = suspensionMessage(user);
      if (sus) return res.status(401).json({ ok: false, error: sus });
      req.user = user; req.token = token;
      next();
    } catch (e) { next(e); }
  };
  const limit = (req) => {
    if (!rateLimit(`${req.ip}:${req.path}`, Number(process.env.AUTH_RATE_LIMIT || 12))) throw new HttpError(429, 'Demasiados intentos. Espera un minuto.');
  };

  r.get('/health', wrap(async () => { await db.query('SELECT 1'); return { ok: true, online: lobby.onlineCount() }; }));

  r.post('/register', wrap(async req => { limit(req); return { ok: true, ...(await accounts.register(db, req.body.username, req.body.password, req.body.ref)) }; }));
  r.post('/login', wrap(async req => { limit(req); return { ok: true, ...(await accounts.login(db, req.body.username, req.body.password)) }; }));
  r.get('/config', (req, res) => res.json({ ok: true, googleClientId: process.env.GOOGLE_CLIENT_ID || null }));
  r.post('/google', wrap(async req => { limit(req); return { ok: true, ...(await accounts.loginWithGoogle(db, req.body?.credential, req.body?.ref)) }; }));
  r.post('/logout', auth, wrap(async req => { await destroySession(db, req.token); }));

  // Resumen para el menú de inicio: perfil, temporada, eventos, notificaciones.
  r.get('/me', auth, wrap(async req => {
    const uid = req.user.id;
    // Todo lo que no depende de otra cosa se pide a la vez (antes iba en fila y tardaba).
    await trade.unlockPortraits(db, uid);
    await seasons.currentSeason(db); // primero: si la temporada acaba de terminar, se cierra y se paga antes de leer nada
    const [profile, ov, fr, inv, decks, seasonPayouts, portraits, collection, refCode, refStats, botsToday, dailyMissions, streak, gifts, passInfo, arena] = await Promise.all([
      accounts.getProfile(db, uid), seasons.seasonOverview(db, uid), friends.listFriends(db, uid, lobby.isOnline, id => lobby.userMatch.has(id)), lobby.listInvites(uid),
      coll.listDecks(db, uid), seasons.unseenPayouts(db, uid), trade.listPortraits(db, uid), coll.getCollection(db, uid),
      progress.ensureRefCode(db, uid), progress.referralStats(db, uid), progress.botRewardsToday(db, uid),
      missions.today(db, uid), missions.streakInfo(db, uid), shop.listGiftChests(db, uid), pass.info(db, uid), arenaSvc.info(db, uid),
    ]);
    // Piel «Capitán Fantasma»: se gana al llegar al rango y se queda para siempre.
    if (rankInfo(ov.me.points).index >= GHOST_RANK && !profile.owned.includes('px:piel:fantasma')) {
      await db.query(`INSERT INTO owned_items (user_id, item_id) VALUES ($1, 'px:piel:fantasma') ON CONFLICT DO NOTHING`, [uid]);
      profile.owned.push('px:piel:fantasma');
      lobby.send(uid, 'notice', { text: '👻 ¡Has desbloqueado la piel Capitán Fantasma! Póntela en tu pirata.' });
    }
    const notifications = [];
    if (fr.incoming.length) notifications.push({ kind: 'friend', text: `Tienes ${fr.incoming.length} solicitud(es) de amistad.`, go: 'amigos' });
    if (inv.invites.length) notifications.push({ kind: 'invite', text: `Tienes ${inv.invites.length} invitación(es) a partida.`, go: 'amigos' });
    const pendingTiers = ov.tiers.filter(t => t.available);
    if (passInfo.claimable) notifications.push({ kind: 'pass', text: `⭐ Tienes ${passInfo.claimable} premio(s) del pase de temporada por recoger.`, go: 'temporada' });
    if (gifts.length) notifications.push({ kind: 'gift', text: `🎁 Tienes ${gifts.length} cofre(s) de regalo por abrir.`, go: 'inicio' });
    if (pendingTiers.length) notifications.push({ kind: 'reward', text: `Tienes ${pendingTiers.length} recompensa(s) de temporada por recoger.`, go: 'temporada' });
    const active = decks.find(d => d.active);
    if (!active || !active.valid) notifications.push({ kind: 'deck', text: 'Tu mazo activo no es válido: revísalo en la colección.', go: 'coleccion' });
    return {
      ok: true, profile, season: ov.season, events: ov.events, seasonMe: ov.me,
      pendingRewards: pendingTiers, friends: fr.friends, notifications, online: lobby.onlineCount(), avatars: accounts.AVATARS,
      rank: rankInfo(ov.me.points), seasonPayouts, seasonBoost: ov.boost,
      news: NEWS.filter(n => n.id > (profile.newsSeen || 0)),
      portraits, portraitCopies: GAME_CONFIG.economy.portraitCopies, collection,
      referral: { code: refCode, ...refStats },
      bots: { rewards: GAME_CONFIG.bots.rewards, dailyLimit: GAME_CONFIG.bots.dailyRewardedWins, rewardedToday: botsToday },
      inMatch: lobby.userMatch.get(uid) || null,
      daily: { missions: dailyMissions, streak },
      tide: currentTide(),
      arena,
      pass: { level: passInfo.level, levels: passInfo.levels, xpInLevel: passInfo.xpInLevel, xpPerLevel: passInfo.xpPerLevel, claimable: passInfo.claimable },
      gifts,
    };
  }));
  r.post('/missions/:idx/claim', auth, wrap(async req => ({ ok: true, ...(await missions.claim(db, req.user.id, Number(req.params.idx), lobby)) })));
  r.post('/streak/claim', auth, wrap(async req => ({ ok: true, ...(await missions.claimStreak(db, req.user.id)) })));
  r.get('/pass', auth, wrap(async req => ({ ok: true, pass: await pass.info(db, req.user.id) })));
  r.post('/pass/claim', auth, wrap(async req => ({ ok: true, ...(await pass.claim(db, req.user.id, req.body?.level)) })));
  r.post('/gifts/open', auth, wrap(async req => ({ ok: true, ...(await shop.openGiftChests(db, req.user.id, req.body || {})) })));
  r.post('/news/seen', auth, wrap(async req => { await db.query('UPDATE users SET news_seen = GREATEST(news_seen, $1) WHERE id = $2', [LATEST_NEWS, req.user.id]); return { ok: true }; }));
  r.post('/tutorial/complete', auth, wrap(async req => ({ ok: true, ...(await shop.completeTutorial(db, req.user.id)) })));
  r.put('/me', auth, wrap(async req => ({ ok: true, profile: await accounts.updateProfile(db, req.user.id, req.body || {}) })));

  // Colección y mazos
  r.get('/collection', auth, wrap(async req => ({ ok: true, collection: await coll.getCollection(db, req.user.id) })));
  r.get('/decks', auth, wrap(async req => ({ ok: true, decks: await coll.listDecks(db, req.user.id) })));
  r.post('/decks', auth, wrap(async req => ({ ok: true, id: await coll.createDeck(db, req.user.id, req.body || {}) })));
  r.put('/decks/:id', auth, wrap(async req => { await coll.updateDeck(db, req.user.id, Number(req.params.id), req.body || {}); }));
  r.delete('/decks/:id', auth, wrap(async req => { await coll.deleteDeck(db, req.user.id, Number(req.params.id)); }));
  r.post('/decks/:id/activate', auth, wrap(async req => { await coll.activateDeck(db, req.user.id, Number(req.params.id)); }));

  // Tienda
  r.get('/shop', auth, wrap(async req => ({ ok: true, shop: shop.shopCatalog(await accounts.getOwnedItems(db, req.user.id)) })));
  const portraitNotice = async (uid) => {
    const ids = await trade.unlockPortraits(db, uid);
    for (const text of trade.portraitText(ids)) lobby.send(uid, 'notice', { text });
    return ids;
  };
  r.post('/shop/buy', auth, wrap(async req => {
    const r2 = await shop.buy(db, req.user.id, req.body?.kind, req.body?.itemId, req.body?.count);
    return { ok: true, ...r2, portraits: await portraitNotice(req.user.id) };
  }));

  // Repetidas: desguace e intercambios
  r.get('/spares', auth, wrap(async req => ({ ok: true, spares: await trade.spares(db, req.user.id), scrapValue: GAME_CONFIG.economy.scrapValue })));
  r.get('/spares/:username', auth, wrap(async req => {
    const u = await db.one('SELECT id, username FROM users WHERE username_lc = $1', [String(req.params.username).toLowerCase()]);
    if (!u) throw new HttpError(404, 'No hay ningún pirata con ese nombre.');
    return { ok: true, user: u.username, spares: await trade.spares(db, u.id) };
  }));
  r.post('/scrap', auth, wrap(async req => ({ ok: true, ...(await trade.scrap(db, req.user.id, req.body?.cardId, req.body?.n)) })));
  r.get('/trades', auth, wrap(async req => ({ ok: true, trades: await trade.listTrades(db, req.user.id) })));
  r.get('/trades/fee', auth, wrap(async req => {
    const o = await db.one('SELECT trophies FROM users WHERE username_lc = $1', [String(req.query.to || '').trim().toLowerCase()]);
    if (!o) return { ok: true, fee: null };
    const me = await db.one('SELECT trophies FROM users WHERE id = $1', [req.user.id]);
    return { ok: true, fee: tradeFee(me.trophies, o.trophies), gap: Math.abs(me.trophies - o.trophies) };
  }));
  r.post('/trades', auth, wrap(async req => {
    const t = await trade.propose(db, req.user.id, req.body?.to, req.body?.give, req.body?.want);
    lobby.send(t.toId, 'notice', { text: `🔄 ${req.user.username} te propone un intercambio de cartas${t.fee ? ` (peaje de ${t.fee} doblones cada uno por la diferencia de copas)` : ''}. Míralo en Colección → Intercambios.` });
    lobby.send(t.toId, 'trade:update', {});
    return { ok: true, id: t.id, fee: t.fee };
  }));
  r.post('/trades/:id/:action', auth, wrap(async req => {
    const r2 = await trade.respond(db, req.user.id, Number(req.params.id), req.params.action);
    const other = r2.trade.from_id === req.user.id ? r2.trade.to_id : r2.trade.from_id;
    const verb = { accepted: 'ha aceptado', declined: 'ha rechazado', cancelled: 'ha cancelado' }[r2.status];
    lobby.send(other, 'notice', { text: `🔄 ${req.user.username} ${verb} el intercambio.` });
    lobby.send(other, 'trade:update', {});
    if (r2.unlocked) for (const [uid, ids] of Object.entries(r2.unlocked)) for (const text of trade.portraitText(ids)) lobby.send(Number(uid), 'notice', { text });
    return { ok: true, status: r2.status };
  }));

  // Temporada y clasificación
  r.get('/season', auth, wrap(async req => ({ ok: true, ...(await seasons.seasonOverview(db, req.user.id)) })));
  r.post('/season/payouts/seen', auth, wrap(async req => { await seasons.markPayoutsSeen(db, req.user.id); }));
  r.post('/season/claim', auth, wrap(async req => ({ ok: true, ...(await seasons.claimTier(db, req.user.id, req.body?.tier)) })));
  r.get('/matches', auth, wrap(async req => ({ ok: true, matches: await seasons.matchHistory(db, req.user.id) })));

  // Amigos
  r.get('/friends', auth, wrap(async req => ({ ok: true, ...(await friends.listFriends(db, req.user.id, lobby.isOnline, id => lobby.userMatch.has(id))) })));
  r.post('/friends/request', auth, wrap(async req => {
    const out = await friends.sendRequest(db, req.user.id, req.body?.username);
    lobby.send(out.targetId, 'friends:changed', {});
    return { ok: true, accepted: out.accepted };
  }));
  r.post('/friends/respond', auth, wrap(async req => {
    const from = Number(req.body?.userId);
    await friends.respond(db, req.user.id, from, !!req.body?.accept);
    lobby.send(from, 'friends:changed', {});
  }));
  r.delete('/friends/:id', auth, wrap(async req => {
    await friends.removeFriend(db, req.user.id, Number(req.params.id));
    lobby.send(Number(req.params.id), 'friends:changed', {});
  }));

  // Mensajes privados
  const uidParam = req => { const id = Number(req.params.id); if (!Number.isInteger(id)) throw new HttpError(400, 'Jugador no válido.'); return id; };
  r.get('/messages', auth, wrap(async req => ({ ok: true, conversations: await chat.conversations(db, req.user.id), unread: await chat.unreadCount(db, req.user.id) })));
  r.get('/messages/unread', auth, wrap(async req => ({ ok: true, unread: await chat.unreadCount(db, req.user.id) })));
  r.get('/messages/:id', auth, wrap(async req => ({ ok: true, ...(await chat.thread(db, req.user.id, uidParam(req), { before: Number(req.query.before) || null })) })));
  r.post('/messages', auth, wrap(async req => {
    const to = req.body?.toId != null ? Number(req.body.toId) : String(req.body?.to || '');
    return { ok: true, message: await chat.send(db, lobby, req.user, to, req.body?.body) };
  }));
  r.post('/messages/:id/block', auth, wrap(async req => { await chat.setBlock(db, req.user.id, uidParam(req), !!req.body?.block); }));
  r.post('/messages/report/:msgId', auth, wrap(async req => { await chat.report(db, req.user.id, Number(req.params.msgId), req.body?.reason); }));

  // Torneos
  const T = () => lobby.tournaments;
  const tid = req => { const id = Number(req.params.id); if (!Number.isInteger(id)) throw new HttpError(400, 'Torneo no válido.'); return id; };
  r.get('/tournaments', auth, wrap(async req => ({ ok: true, tournaments: await T().list(req.user.id, isAdmin(req.user)),
    config: { sizes: GAME_CONFIG.tournaments.sizes, maxEntryFee: GAME_CONFIG.tournaments.maxEntryFee, maxCreatorPrize: GAME_CONFIG.tournaments.maxCreatorPrize, roundMinutes: GAME_CONFIG.tournaments.roundMinutes, split: GAME_CONFIG.tournaments.split } })));
  r.get('/tournaments/code/:code', auth, wrap(async req => {
    const t = await db.one('SELECT id FROM tournaments WHERE code = $1', [String(req.params.code).toUpperCase()]);
    if (!t) throw new HttpError(404, 'No hay ningún torneo con ese código.');
    return { ok: true, id: t.id };
  }));
  r.get('/tournaments/:id', auth, wrap(async req => ({ ok: true, tournament: await T().detail(tid(req), req.user.id, isAdmin(req.user)) })));
  r.post('/tournaments', auth, wrap(async req => ({ ok: true, ...(await T().create(req.user, isAdmin(req.user), req.body)) })));
  r.post('/tournaments/:id/join', auth, wrap(async req => T().join(req.user, tid(req))));
  r.post('/tournaments/:id/leave', auth, wrap(async req => T().leave(req.user, tid(req))));
  r.post('/tournaments/:id/start', auth, wrap(async req => T().start(req.user, isAdmin(req.user), tid(req))));
  r.post('/tournaments/:id/cancel', auth, wrap(async req => T().cancel(req.user, isAdmin(req.user), tid(req), isAdmin(req.user) && req.user.id !== (await db.one('SELECT creator_id FROM tournaments WHERE id = $1', [tid(req)]))?.creator_id ? 'cancelado por el administrador' : 'cancelado por su creador')));
  r.post('/tournaments/:id/ready', auth, wrap(async req => T().ready(req.user, tid(req))));
  r.post('/tournaments/:id/invite', auth, wrap(async req => {
    const t = await T().detail(tid(req), req.user.id, isAdmin(req.user));
    const fr = await friends.friendIds(db, req.user.id);
    for (const f of fr) lobby.send(f, 'notice', { text: `🏆 ${req.user.username} te invita a su torneo «${t.name}» (código ${t.code}). Míralo en Torneos.` });
    return { ok: true, sent: fr.length };
  }));

  // Anuncio y mantenimiento (público para jugadores conectados)
  r.get('/status', auth, wrap(async () => ({ ok: true, announcement: announcement(), maintenance: maintenance() })));

  // Panel de administración (solo cuentas de ADMIN_USERNAMES)
  r.use('/admin', auth, (req, res, next) => isAdmin(req.user) ? next() : res.status(403).json({ ok: false, error: 'Solo para administradores.' }),
    createAdminApi(db, lobby, wrap));

  r.use((req, res) => res.status(404).json({ ok: false, error: 'Ruta no encontrada.' }));
  return r;
}
