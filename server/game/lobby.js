// ============================================================
// TIEMPO REAL: presencia, emparejamiento público, salas privadas,
// invitaciones y partidas. Todo validado aquí, en el servidor.
// ============================================================
import * as missions from '../services/missions.js';
import * as arenas from '../services/arenas.js';
import { TROPHIES } from '../../shared/arenas.js';
import { randomInt } from 'node:crypto';
import { GAME_CONFIG } from '../../shared/config.js';
import { Match } from './match.js';
import { userFromToken, suspensionMessage, isAdmin } from '../auth.js';
import { maintenance, currentTide } from '../settings.js';
import { tideConfig } from '../../shared/tides.js';
import { chatMuteMessage } from '../services/chat.js';
import { startBotRecord, recordBotMatch, checkReferral } from '../services/progress.js';
import { CREW_BY_ID, botPlan } from '../../shared/bots.js';
import { STARTER_DECK } from '../../shared/cards.js';
import { getPlayableDeck } from '../services/collection.js';
import { currentSeason, recordMatchEnd } from '../services/seasons.js';
import { friendIds, areFriends } from '../services/friends.js';

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // sin 0/O ni 1/I
const ROOM_GRACE_MS = 15_000;

export class Lobby {
  constructor(io, db, cfg = GAME_CONFIG) {
    this.io = io; this.db = db; this.cfg = cfg;
    this.sockets = new Map();   // userId -> Set(socket)
    this.names = new Map();     // userId -> username
    this.matches = new Map();   // matchId -> Match
    this.userMatch = new Map(); // userId -> matchId
    this.queue = [];            // [{ userId, since }]
    this.rooms = new Map();     // code -> room
    this.userRoom = new Map();  // userId -> code
    this.roomLeaveTimers = new Map();
    io.use(async (socket, next) => {
      try {
        const user = await userFromToken(db, socket.handshake.auth?.token);
        if (!user || suspensionMessage(user)) return next(new Error('unauthorized'));
        socket.data.user = user;
        next();
      } catch (e) { next(new Error('server_error')); }
    });
    io.on('connection', s => this.onConnection(s));
  }

  // Expulsa a un jugador (suspensión): cierra sus conexiones y lo saca de colas y salas.
  kick(userId) {
    this.leaveQueue(userId);
    if (this.userRoom.has(userId)) this.leaveRoom(userId);
    const m = this.matches.get(this.userMatch.get(userId));
    if (m) m.surrender(userId);
    for (const s of [...(this.sockets.get(userId) || [])]) s.disconnect(true);
  }

  shutdown() {
    for (const m of this.matches.values()) { m.clearTimers(); for (const p of m.players) clearTimeout(p.dcTimer); }
    for (const t of this.roomLeaveTimers.values()) clearTimeout(t);
    clearTimeout(this._countT);
  }

  // ---------- utilidades ----------
  send(userId, event, payload) { this.io.to(`u:${userId}`).emit(event, payload); }
  isOnline = (userId) => (this.sockets.get(userId)?.size || 0) > 0;
  onlineCount() { let n = 0; for (const s of this.sockets.values()) if (s.size) n++; return n; }
  broadcastCount() {
    clearTimeout(this._countT);
    this._countT = setTimeout(() => this.io.emit('presence:count', { online: this.onlineCount() }), 300);
  }
  async notifyFriends(userId) {
    try { for (const f of await friendIds(this.db, userId)) this.send(f, 'friends:changed', {}); } catch {}
  }

  // ---------- conexión ----------
  onConnection(socket) {
    const { id: userId, username } = socket.data.user;
    socket.join(`u:${userId}`);
    this.names.set(userId, username);
    if (!this.sockets.has(userId)) this.sockets.set(userId, new Set());
    const set = this.sockets.get(userId);
    const first = set.size === 0;
    set.add(socket);
    if (first) { this.notifyFriends(userId); this.broadcastCount(); }
    socket.emit('presence:count', { online: this.onlineCount() });
    this.db.query('UPDATE users SET last_seen_at = now() WHERE id = $1', [userId]).catch(() => {});

    // Reanudar lo que estuviera en curso.
    const t = this.roomLeaveTimers.get(userId);
    if (t) { clearTimeout(t); this.roomLeaveTimers.delete(userId); }
    const code = this.userRoom.get(userId);
    if (code) this.emitRoom(code);
    const mid = this.userMatch.get(userId);
    if (mid && this.matches.get(mid)) {
      const m = this.matches.get(mid);
      m.reconnected(userId);
      socket.emit('match:found', { matchId: mid });
      socket.emit('match:state', m.viewFor(userId));
    }
    const q = this.queue.find(x => x.userId === userId);
    socket.emit('queue:status', q ? { searching: true, since: q.since } : { searching: false });

    const on = (ev, fn) => socket.on(ev, async (data, ack) => {
      const reply = typeof ack === 'function' ? ack : () => {};
      try { reply(await fn(data || {})); }
      catch (e) { console.error(`[lobby] ${ev}`, e); reply({ ok: false, error: 'Error del servidor. Inténtalo de nuevo.' }); }
    });

    // Mantenimiento: nadie (salvo el administrador) empieza partidas nuevas.
    const gated = fn => d => {
      const m = maintenance();
      if (m && !isAdmin(socket.data.user)) return { ok: false, error: m.message || 'El juego está en mantenimiento. Vuelve en un rato.' };
      return fn(d);
    };
    on('queue:join', gated(() => this.joinQueue(userId)));
    on('queue:leave', () => this.leaveQueue(userId));
    on('bot:start', gated(d => this.startBotMatch(userId, String(d.crewId || ''))));
    on('room:create', gated(() => this.createRoom(userId)));
    on('room:join', d => this.joinRoom(userId, d.code));
    on('room:leave', () => this.leaveRoom(userId));
    on('room:ready', d => this.setReady(userId, !!d.ready));
    on('room:start', gated(() => this.startRoom(userId)));
    on('invite:send', gated(d => this.sendInvite(userId, Number(d.userId))));
    on('invite:respond', d => this.respondInvite(userId, Number(d.id), !!d.accept));
    on('invite:list', () => this.listInvites(userId));
    on('match:confirm', d => {
      const m = this.matchOf(userId, d.matchId);
      if (!m) return { ok: false, error: 'Partida no encontrada.' };
      return m.confirm(userId, d.placements);
    });
    on('match:surrender', d => {
      const m = this.matchOf(userId, d.matchId);
      if (!m) return { ok: false, error: 'Partida no encontrada.' };
      m.surrender(userId);
      return { ok: true };
    });
    on('match:chat', async d => {
      const m = this.matchOf(userId, d.matchId);
      if (!m) return { ok: false, error: 'Partida no encontrada.' };
      const u = await this.db.one('SELECT chat_muted_until FROM users WHERE id = $1', [userId]);
      const muted = chatMuteMessage(u);
      if (muted) return { ok: false, error: muted };
      return m.chat(userId, String(d.text ?? ''));
    });
    on('match:emote', d => {
      const m = this.matchOf(userId, d.matchId);
      if (!m) return { ok: false, error: 'Partida no encontrada.' };
      return m.emote(userId, String(d.emote || ''));
    });
    on('match:watch', async d => this.watch(userId, Number(d.userId)));
    on('match:unwatch', () => { this.unwatch(userId); return { ok: true }; });
    on('match:state', d => {
      const m = this.matchOf(userId, d.matchId);
      if (!m) return { ok: false, error: 'No estás en ninguna partida activa.' };
      return { ok: true, state: m.viewFor(userId) };
    });

    socket.on('disconnect', () => {
      set.delete(socket);
      if (set.size > 0) return;
      this.unwatch(userId);
      this.notifyFriends(userId);
      this.broadcastCount();
      this.leaveQueue(userId);
      const m = this.matches.get(this.userMatch.get(userId));
      if (m) m.disconnected(userId);
      if (this.userRoom.has(userId)) {
        this.roomLeaveTimers.set(userId, setTimeout(() => {
          this.roomLeaveTimers.delete(userId);
          if (!this.isOnline(userId)) this.leaveRoom(userId);
        }, ROOM_GRACE_MS));
      }
    });
  }

  matchOf(userId, matchId) {
    const mid = this.userMatch.get(userId);
    if (!mid || (matchId && matchId !== mid)) return null;
    return this.matches.get(mid) || null;
  }

  busyReason(userId) {
    if (this.userMatch.has(userId)) return 'Ya estás en una partida.';
    return null;
  }

  // ---------- emparejamiento público ----------
  async joinQueue(userId) {
    const busy = this.busyReason(userId);
    if (busy) return { ok: false, error: busy };
    if (this.userRoom.has(userId)) return { ok: false, error: 'Sal de la sala privada para buscar partida pública.' };
    const deck = await getPlayableDeck(this.db, userId);
    if (!deck.ok) return { ok: false, error: deck.error };
    if (!this.queue.some(q => q.userId === userId)) this.queue.push({ userId, since: Date.now() });
    this.send(userId, 'queue:status', { searching: true, since: this.queue.find(q => q.userId === userId).since });
    this.tryMatchmake();
    return { ok: true };
  }
  leaveQueue(userId) {
    const before = this.queue.length;
    this.queue = this.queue.filter(q => q.userId !== userId);
    if (before !== this.queue.length) this.send(userId, 'queue:status', { searching: false });
    return { ok: true };
  }
  async tryMatchmake() {
    if (this._mmBusy) return;
    this._mmBusy = true;
    try {
      while (this.queue.length >= 2) {
        const [a, b] = this.queue.splice(0, 2);
        const r = await this.createMatch([a.userId, b.userId], 'public');
        if (!r.ok) {
          // Devuelve a la cola a quien no tuvo el problema.
          for (const q of [a, b]) {
            if (r.badUser === q.userId) this.send(q.userId, 'queue:status', { searching: false, error: r.error });
            else if (this.isOnline(q.userId)) this.queue.unshift(q);
          }
        }
      }
    } finally { this._mmBusy = false; }
  }

  // ---------- salas privadas ----------
  newCode() {
    for (;;) {
      let c = '';
      for (let i = 0; i < 6; i++) c += CODE_ALPHABET[randomInt(0, CODE_ALPHABET.length)];
      if (!this.rooms.has(c)) return c;
    }
  }
  roomView(room) {
    return {
      code: room.code, hostId: room.hostId,
      members: room.members.map(m => ({ userId: m.userId, username: this.names.get(m.userId), ready: m.ready, online: this.isOnline(m.userId) })),
    };
  }
  emitRoom(code) {
    const room = this.rooms.get(code);
    if (!room) return;
    const v = this.roomView(room);
    for (const m of room.members) this.send(m.userId, 'room:state', v);
  }
  createRoom(userId) {
    const busy = this.busyReason(userId);
    if (busy) return { ok: false, error: busy };
    this.leaveQueue(userId);
    if (this.userRoom.has(userId)) this.leaveRoom(userId);
    const code = this.newCode();
    this.rooms.set(code, { code, hostId: userId, members: [{ userId, ready: false }], createdAt: Date.now() });
    this.userRoom.set(userId, code);
    this.emitRoom(code);
    return { ok: true, code };
  }
  joinRoom(userId, rawCode) {
    const busy = this.busyReason(userId);
    if (busy) return { ok: false, error: busy };
    const code = String(rawCode || '').trim().toUpperCase();
    if (!/^[A-Z0-9]{6}$/.test(code)) return { ok: false, error: 'El código debe tener 6 caracteres.' };
    const room = this.rooms.get(code);
    if (!room) return { ok: false, error: 'No existe ninguna sala con ese código.' };
    if (room.members.some(m => m.userId === userId)) { this.emitRoom(code); return { ok: true, code }; }
    if (room.members.length >= 2) return { ok: false, error: 'La sala está llena.' };
    this.leaveQueue(userId);
    if (this.userRoom.has(userId)) this.leaveRoom(userId);
    room.members.push({ userId, ready: false });
    room.members.forEach(m => { m.ready = false; });
    this.userRoom.set(userId, code);
    this.emitRoom(code);
    return { ok: true, code };
  }
  leaveRoom(userId) {
    const code = this.userRoom.get(userId);
    this.userRoom.delete(userId);
    const room = code && this.rooms.get(code);
    if (!room) return { ok: true };
    room.members = room.members.filter(m => m.userId !== userId);
    this.send(userId, 'room:state', null);
    if (room.members.length === 0) { this.rooms.delete(code); return { ok: true }; }
    if (room.hostId === userId) room.hostId = room.members[0].userId; // el otro pasa a anfitrión
    room.members.forEach(m => { m.ready = false; });
    this.emitRoom(code);
    return { ok: true };
  }
  async setReady(userId, ready) {
    const room = this.rooms.get(this.userRoom.get(userId));
    if (!room) return { ok: false, error: 'No estás en ninguna sala.' };
    if (ready) {
      const deck = await getPlayableDeck(this.db, userId);
      if (!deck.ok) return { ok: false, error: deck.error };
    }
    const m = room.members.find(x => x.userId === userId);
    m.ready = ready;
    this.emitRoom(room.code);
    return { ok: true };
  }
  async startRoom(userId) {
    const room = this.rooms.get(this.userRoom.get(userId));
    if (!room) return { ok: false, error: 'No estás en ninguna sala.' };
    if (room.hostId !== userId) return { ok: false, error: 'Solo el anfitrión puede empezar.' };
    if (room.members.length !== 2) return { ok: false, error: 'Hacen falta dos jugadores.' };
    if (!room.members.every(m => m.ready)) return { ok: false, error: 'Los dos jugadores deben estar listos.' };
    if (!room.members.every(m => this.isOnline(m.userId))) return { ok: false, error: 'Tu rival está desconectado.' };
    if (room.starting) return { ok: false, error: 'La partida ya está empezando.' };
    room.starting = true;
    const r = await this.createMatch(room.members.map(m => m.userId), 'private');
    room.starting = false;
    if (!r.ok) return r;
    for (const m of room.members) { this.userRoom.delete(m.userId); this.send(m.userId, 'room:state', null); }
    this.rooms.delete(room.code);
    return { ok: true };
  }

  // ---------- invitaciones ----------
  async sendInvite(userId, toId) {
    if (!Number.isInteger(toId)) return { ok: false, error: 'Jugador no válido.' };
    if (!(await areFriends(this.db, userId, toId))) return { ok: false, error: 'Solo puedes invitar a tus amigos.' };
    if (!this.isOnline(toId)) return { ok: false, error: 'Tu amigo no está conectado.' };
    let code = this.userRoom.get(userId);
    if (!code) { const r = this.createRoom(userId); if (!r.ok) return r; code = r.code; }
    const room = this.rooms.get(code);
    if (room.members.length >= 2) return { ok: false, error: 'Tu sala ya está llena.' };
    const inv = await this.db.one(
      `INSERT INTO invites (from_user, to_user, room_code, expires_at)
       VALUES ($1, $2, $3, now() + ($4 || ' seconds')::interval) RETURNING id, expires_at`,
      [userId, toId, code, String(this.cfg.timers.inviteSeconds)]);
    this.send(toId, 'invite:new', { id: inv.id, from: this.names.get(userId), fromId: userId, code, expiresAt: inv.expires_at });
    return { ok: true, code };
  }
  async listInvites(userId) {
    await this.db.query(`UPDATE invites SET status = 'expired' WHERE status = 'pending' AND expires_at <= now()`);
    const rows = await this.db.many(
      `SELECT i.id, i.room_code AS code, i.expires_at, u.username AS "from", u.id AS "fromId"
         FROM invites i JOIN users u ON u.id = i.from_user
        WHERE i.to_user = $1 AND i.status = 'pending' AND i.expires_at > now() ORDER BY i.id DESC`, [userId]);
    return { ok: true, invites: rows.map(r => ({ ...r, expiresAt: r.expires_at })) };
  }
  async respondInvite(userId, id, accept) {
    const inv = await this.db.one('SELECT * FROM invites WHERE id = $1 AND to_user = $2', [id, userId]);
    if (!inv) return { ok: false, error: 'Invitación no encontrada.' };
    if (inv.status !== 'pending') return { ok: false, error: 'Esa invitación ya no está disponible.' };
    if (new Date(inv.expires_at) <= new Date()) {
      await this.db.query(`UPDATE invites SET status = 'expired' WHERE id = $1`, [id]);
      return { ok: false, error: 'La invitación ha caducado.' };
    }
    if (!accept) {
      await this.db.query(`UPDATE invites SET status = 'declined' WHERE id = $1`, [id]);
      this.send(inv.from_user, 'notice', { text: `${this.names.get(userId) || 'Tu amigo'} ha rechazado tu invitación.` });
      return { ok: true };
    }
    const room = this.rooms.get(inv.room_code);
    if (!room || !room.members.some(m => m.userId === inv.from_user)) {
      await this.db.query(`UPDATE invites SET status = 'expired' WHERE id = $1`, [id]);
      return { ok: false, error: 'La sala ya no existe.' };
    }
    const r = this.joinRoom(userId, inv.room_code);
    if (r.ok) await this.db.query(`UPDATE invites SET status = 'accepted' WHERE id = $1`, [id]);
    return r;
  }

  // ---------- partidas ----------
  // Paga al que invitó (si toca) y le avisa.
  async payReferral(userId) {
    try {
      const r = await checkReferral(this.db, userId);
      if (r && r.coins > 0) this.send(r.referrerId, 'notice', { text: `🤝 ${r.name} ya juega gracias a tu enlace: +${r.coins} doblones.` });
    } catch (e) { console.error('[invitación]', e); }
  }

  // ---------- batallas contra bots (en el servidor, con doblones) ----------
  async startBotMatch(userId, crewId) {
    const crew = CREW_BY_ID[crewId];
    if (!crew) return { ok: false, error: 'Tripulación desconocida.' };
    const busy = this.busyReason(userId);
    if (busy) return { ok: false, error: busy };
    if (this.userRoom.has(userId)) return { ok: false, error: 'Sal de la sala privada para luchar contra bots.' };
    const d = await getPlayableDeck(this.db, userId);
    const deck = d.ok ? d.cards : STARTER_DECK;
    const u = d.ok ? d : await this.db.one('SELECT username, avatar, hero_id AS "heroId", look, card_back AS "cardBack" FROM users WHERE id = $1', [userId]);
    const BOT = 'bot';
    const lines = ['¡Ja! Habla todo lo que quieras, grumete.', 'Te voy a usar de ancla.', 'Mi loro pelea mejor que tú.', '¿Eso es todo? Mi abuela abordaba más fuerte.',
      'Calla y pelea.', 'Ron para mí, tablón para ti.', 'Bonitas palabras para alguien que va a acabar en el fondo del mar.', 'Arrr…'];
    let match;
    const later = (ms, fn) => { const t = setTimeout(() => { if (match.phase !== 'over') fn(); }, ms); t.unref?.(); };
    match = new Match({
      mode: 'bot', cfg: tideConfig(this.cfg, currentTide()), meta: { crewId },
      players: [
        { userId, username: u.username, avatar: u.avatar, heroId: u.heroId, look: u.look, cardBack: u.cardBack, deck },
        { userId: BOT, username: crew.captain, avatar: 'skull', heroId: crew.heroId, look: crew.look, cardBack: 'back_abyss', deck: crew.deck, hp: crew.hp },
      ],
      hooks: {
        send: (to, ev, payload) => {
          if (to !== BOT) { this.relay(match, to, ev, payload); return this.send(to, ev, payload); }
          if (ev === 'match:state' && payload.phase === 'prep' && !payload.me.confirmed) {
            const round = payload.round;
            later(700 + Math.random() * 1400, () => {
              if (match.phase !== 'prep' || match.round !== round) return;
              let plan = [];
              try { plan = botPlan(payload, crew.ai); } catch (e) { console.error('[bot]', e); }
              const r = match.confirm(BOT, plan);
              if (!r.ok) match.confirm(BOT, []);
            });
          }
          if (ev === 'match:emote' && payload.side === 0 && Math.random() < 0.6)
            later(900 + Math.random() * 900, () => match.emote(BOT, ['happy', 'sad', 'angry'][Math.floor(Math.random() * 3)]));
          if (ev === 'match:chat' && payload.side === 0 && Math.random() < 0.75)
            later(1200 + Math.random() * 1500, () => match.chat(BOT, lines[Math.floor(Math.random() * lines.length)]));
          if (ev === 'match:combat' && Math.random() < 0.3)
            later(2500 + Math.random() * 2000, () => match.emote(BOT, payload.heroHp[1] < payload.heroHp[0] ? 'angry' : 'happy'));
        },
        onEnd: async (m) => {
          const result = m.winner === null ? 'draw' : m.winner === 0 ? 'win' : 'loss';
          const rw = await recordBotMatch(this.db, { id: m.id, userId, crewId, result, reason: m.reason, rounds: m.rounds });
          missions.track(this.db, this, userId, { mode: 'bot', won: result === 'win', crewId, stats: m.stats?.[0], rounds: m.rounds }).catch(e => console.error('[misiones]', e));
          this.payReferral(userId);
          // Copas: contra bots solo suma un poco y solo al ganar (y con 2 rondas o más).
          const tr = result === 'win' && m.rounds >= 2 ? await arenas.addTrophies(this.db, this, userId, TROPHIES.bot(CREW_BY_ID[crewId]?.stars), 'bot').catch(() => null) : null;
          return { [userId]: { result, granted: rw.coins > 0, coins: rw.totalCoins,
            reward: { coins: rw.coins, formula: rw.formula, multipliers: rw.multipliers || [], rankPoints: 0, limitReached: rw.limitReached, remainingToday: rw.remainingToday,
              trophies: tr?.delta || 0, trophiesTotal: tr?.trophies ?? null, newArenas: tr?.rewards || [] } } };
        },
        onClosed: (m) => {
          if (this.userMatch.get(userId) === m.id) this.userMatch.delete(userId);
          setTimeout(() => this.matches.delete(m.id), 60_000).unref();
        },
      },
    });
    await startBotRecord(this.db, match.id, userId, crewId);
    this.matches.set(match.id, match);
    this.userMatch.set(userId, match.id);
    this.leaveQueue(userId);
    this.send(userId, 'match:found', { matchId: match.id });
    match.start();
    return { ok: true, matchId: match.id };
  }

  async createMatch(userIds, mode, opts = {}) {
    for (const u of userIds) if (this.userMatch.has(u)) return { ok: false, badUser: u, error: 'Ya estás en una partida.' };
    const decks = [];
    for (const u of userIds) {
      const d = await getPlayableDeck(this.db, u);
      if (!d.ok) { this.send(u, 'notice', { text: d.error }); return { ok: false, badUser: u, error: d.error }; }
      decks.push(d);
    }
    const season = await currentSeason(this.db);
    const match = new Match({
      mode, cfg: tideConfig(this.cfg, currentTide()), meta: opts.meta || null,
      players: userIds.map((u, i) => ({ userId: u, username: decks[i].username, avatar: decks[i].avatar,
        heroId: decks[i].heroId, look: decks[i].look, cardBack: decks[i].cardBack, deck: decks[i].cards })),
      hooks: {
        send: (u, ev, p) => { this.send(u, ev, p); this.relay(match, u, ev, p); },
        onEnd: opts.onEnd || (async (m) => {
          const r = await recordMatchEnd(this.db, m);
          if (mode === 'public') for (const u of m.userIds) this.payReferral(u);
          m.userIds.forEach((u, i) => missions.track(this.db, this, u, { mode, won: m.winner === i, stats: m.stats?.[i], rounds: m.rounds }).catch(e => console.error('[misiones]', e)));
          // Copas: las públicas son las que más suman (y restan al perder).
          if (mode === 'public') for (const [i, u] of m.userIds.entries()) {
            const key = m.winner == null ? 'draw' : m.winner === i ? 'win' : 'loss';
            const tr = await arenas.addTrophies(this.db, this, u, TROPHIES.public[key], 'public').catch(() => null);
            if (r?.[u]?.reward) Object.assign(r[u].reward, { trophies: tr?.delta || 0, trophiesTotal: tr?.trophies ?? null, newArenas: tr?.rewards || [] });
          }
          return r;
        }),
        onClosed: (m) => {
          for (const u of m.userIds) if (this.userMatch.get(u) === m.id) this.userMatch.delete(u);
          setTimeout(() => this.matches.delete(m.id), 60_000).unref();
        },
      },
    });
    await this.db.query(
      `INSERT INTO matches (id, season_id, mode, p0, p1, hero0, hero1) VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [match.id, season.id, mode, userIds[0], userIds[1], decks[0].heroId, decks[1].heroId]);
    this.matches.set(match.id, match);
    for (const u of userIds) {
      this.userMatch.set(u, match.id);
      this.queue = this.queue.filter(q => q.userId !== u);
      this.send(u, 'queue:status', { searching: false });
      this.send(u, 'match:found', { matchId: match.id });
    }
    match.start();
    for (const u of userIds) if (!this.isOnline(u)) match.disconnected(u);
    return { ok: true, matchId: match.id };
  }

  // ---------- Espectadores: ver en directo la partida de un amigo ----------
  async watch(userId, friendId) {
    if (!Number.isInteger(friendId)) return { ok: false, error: 'Pirata no válido.' };
    if (!(await areFriends(this.db, userId, friendId))) return { ok: false, error: 'Solo puedes ver partidas de tus amigos.' };
    const match = this.matches.get(this.userMatch.get(friendId));
    if (!match || match.phase === 'over') return { ok: false, error: 'Tu amigo no está jugando ahora mismo.' };
    if (match.userIds.includes(userId)) return { ok: false, error: '¡Estás jugando tú en esa partida!' };
    this.unwatch(userId);
    if (!this.spectators) this.spectators = new Map();
    if (!this.spectators.has(match.id)) this.spectators.set(match.id, new Set());
    this.spectators.get(match.id).add(userId);
    return { ok: true, view: match.spectatorView(), friendSide: match.userIds.indexOf(friendId) };
  }
  unwatch(userId) {
    for (const [id, set] of this.spectators || []) { set.delete(userId); if (!set.size) this.spectators.delete(id); }
  }
  // Reenvía a los espectadores lo público de la partida (una vez por evento, usando al jugador 0).
  relay(match, to, ev, payload) {
    const set = this.spectators?.get(match?.id);
    if (!set?.size || to !== match.userIds[0]) return;
    const out = ev === 'match:state' ? ['spect:state', match.spectatorView()]
      : ev === 'match:combat' ? ['spect:combat', { matchId: match.id, round: payload.round, revealed: payload.revealed, events: payload.events, heroHp: payload.heroHp }]
      : ev === 'match:over' ? ['spect:over', { matchId: match.id, winner: match.result?.winner ?? null, reason: match.result?.reason, names: match.players.map(p => p.username) }]
      : null;
    if (!out) return;
    for (const u of set) this.send(u, out[0], out[1]);
    if (ev === 'match:over') this.spectators.delete(match.id);
  }
}
