import { io as ioc } from 'socket.io-client';
import { startServer } from '../server/index.js';
import { GAME_CONFIG } from '../shared/config.js';

process.env.AUTH_RATE_LIMIT = '1000';
export const TEST_DB = process.env.TEST_DATABASE_URL || 'postgres://mareas:mareas@localhost:5432/mareas_test';

process.env.CM_TIDE_MODE ??= 'none'; // las pruebas no dependen de la marea de la semana

export function testConfig(over = {}) {
  return {
    ...GAME_CONFIG,
    ...over,
    timers: { ...GAME_CONFIG.timers, prepSeconds: 4, revealSeconds: 0, disconnectGraceSeconds: 1.5, ...(over.timers || {}) },
  };
}

export async function boot(cfg = testConfig()) {
  const srv = await startServer({ port: 0, databaseUrl: TEST_DB, cfg, quiet: true });
  await srv.db.query(`TRUNCATE users, sessions, collection, owned_items, decks, seasons, game_events, season_stats,
    season_claims, matches, match_rewards, friendships, invites, ledger, messages, blocks, reports, settings, admin_log RESTART IDENTITY CASCADE`);
  const base = `http://localhost:${srv.port}`;
  const api = async (path, { method = 'GET', body, token } = {}) => {
    const r = await fetch(base + '/api' + path, {
      method, headers: { 'content-type': 'application/json', ...(token ? { authorization: 'Bearer ' + token } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
    return { status: r.status, ...(await r.json()) };
  };
  let n = 0;
  const player = async (name = `pirata${++n}${Date.now() % 10000}`) => {
    const reg = await api('/register', { method: 'POST', body: { username: name, password: 'secreto123' } });
    if (!reg.ok) throw new Error(reg.error);
    return connect(reg.token, name, reg.userId);
  };
  const connect = async (token, name, userId) => {
    const socket = ioc(base, { auth: { token }, transports: ['websocket'], forceNew: true });
    const inbox = [];
    const waiters = [];
    socket.onAny((ev, data) => {
      inbox.push({ ev, data });
      for (const w of [...waiters]) if (w.ev === ev && w.pred(data)) { waiters.splice(waiters.indexOf(w), 1); w.resolve(data); }
    });
    await new Promise((res, rej) => { socket.on('connect', res); socket.on('connect_error', rej); });
    const p = {
      name, token, userId, socket, inbox,
      emit: (ev, data) => new Promise(res => socket.emit(ev, data, res)),
      wait: (ev, pred = () => true, ms = 8000) => {
        const found = inbox.find(m => m.ev === ev && pred(m.data) && !m.used);
        if (found) { found.used = true; return Promise.resolve(found.data); }
        return new Promise((resolve, reject) => {
          const w = { ev, pred, resolve: d => { const m = inbox.find(x => x.data === d); if (m) m.used = true; clearTimeout(w.t); resolve(d); } };
          w.t = setTimeout(() => { waiters.splice(waiters.indexOf(w), 1); reject(new Error(`timeout esperando ${ev} (${name})`)); }, ms);
          waiters.push(w);
        });
      },
      api: (path, opts = {}) => api(path, { ...opts, token }),
      close: () => socket.close(),
    };
    return p;
  };
  return { srv, api, player, connect, base };
}

export const sleep = ms => new Promise(r => setTimeout(r, ms));
