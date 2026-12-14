// Núcleo del cliente: API REST, socket en tiempo real, estado global y utilidades de interfaz.
import { CARD_BY_ID, HERO_BY_ID, RARITY_LABEL, abilityText } from '/shared/cards.js';
import { pirateSvg } from './art-vec.js';
import { lookToDraw } from '/shared/pirate.js';
import { artImg } from './art.js';

// ---------- Estado global ----------
export const store = {
  token: null,
  me: null,          // respuesta de /api/me
  online: null,      // jugadores conectados (dato real del servidor)
  queue: { searching: false },
  room: null,
  matchId: null,
  invites: [],
  listeners: new Map(),
};
export function on(ev, fn) {
  if (!store.listeners.has(ev)) store.listeners.set(ev, new Set());
  store.listeners.get(ev).add(fn);
  return () => store.listeners.get(ev).delete(fn);
}
export function emitLocal(ev, data) { for (const fn of store.listeners.get(ev) || []) fn(data); }

// El token es lo ÚNICO que se guarda en el navegador; todos los datos viven en el servidor.
try { store.token = localStorage.getItem('cm_token'); } catch { store.token = null; }
export function setToken(t) {
  store.token = t;
  try { t ? localStorage.setItem('cm_token', t) : localStorage.removeItem('cm_token'); } catch {}
}

// ---------- API REST ----------
export async function api(path, { method = 'GET', body } = {}) {
  let res;
  try {
    res = await fetch('/api' + path, {
      method,
      headers: { 'content-type': 'application/json', ...(store.token ? { authorization: 'Bearer ' + store.token } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new Error('No hay conexión con el servidor. Revisa tu internet.');
  }
  let data;
  try { data = await res.json(); } catch { data = { ok: false, error: 'Respuesta inesperada del servidor.' }; }
  if (res.status === 401 && store.token && path !== '/login') { setToken(null); location.hash = '#/entrar'; location.reload(); }
  if (!res.ok || data.ok === false) throw new Error(data.error || 'Algo ha fallado.');
  return data;
}

// maxAge: al abrir una pestaña, si los datos tienen menos de esos ms (o ya se
// están pidiendo), se reutilizan. Tras comprar o cambiar algo se llama sin maxAge.
let meInFlight = null, meAt = 0;
export async function refreshMe({ maxAge = 0 } = {}) {
  if (maxAge && store.me && Date.now() - meAt < maxAge) return store.me;
  if (maxAge && meInFlight) return meInFlight;
  const run = (async () => {
    const me = await api('/me');
    store.me = me; meAt = Date.now();
    store.online = me.online;
    emitLocal('me', me);
    return me;
  })();
  meInFlight = run;
  try { return await run; } finally { if (meInFlight === run) meInFlight = null; }
}

// ---------- Socket ----------
export let socket = null;
export function connectSocket() {
  if (socket) return socket;
  // eslint-disable-next-line no-undef
  socket = io({ auth: { token: store.token }, transports: ['websocket', 'polling'] });
  socket.on('connect', () => { emitLocal('conn', true); socket.emit('invite:list', null, r => { if (r?.ok) { store.invites = r.invites; emitLocal('invites', store.invites); } }); });
  socket.on('disconnect', () => emitLocal('conn', false));
  socket.on('connect_error', (e) => {
    emitLocal('conn', false);
    if (e.message === 'unauthorized') { setToken(null); location.hash = '#/entrar'; location.reload(); }
  });
  socket.on('presence:count', d => { store.online = d.online; emitLocal('online', d.online); });
  socket.on('queue:status', d => { store.queue = d; emitLocal('queue', d); if (d.error) toast(d.error, 'error'); });
  socket.on('room:state', d => { store.room = d; emitLocal('room', d); });
  socket.on('match:found', d => { store.matchId = d.matchId; if (!location.hash.startsWith('#/partida')) location.hash = '#/partida'; });
  socket.on('match:state', d => emitLocal('match:state', d));
  socket.on('match:combat', d => emitLocal('match:combat', d));
  socket.on('match:over', d => emitLocal('match:over', d));
  socket.on('match:emote', d => emitLocal('match:emote', d));
  for (const ev of ['spect:state', 'spect:combat', 'spect:over']) socket.on(ev, d => emitLocal(ev, d));
  socket.on('match:chat', d => emitLocal('match:chat', d));
  socket.on('chat:message', m => {
    const mine = m.from === store.me?.profile?.id;
    if (!mine && !(location.hash.startsWith('#/mensajes/' + m.from))) {
      store.unread = (store.unread || 0) + 1; emitLocal('unread', store.unread);
      if (!location.hash.startsWith('#/partida')) toast(`✉ ${m.fromName}: ${m.body.length > 60 ? m.body.slice(0, 60) + '…' : m.body}`);
    }
    emitLocal('chat:message', m);
  });
  socket.on('trade:update', d => emitLocal('trade:update', d));
  socket.on('tournament:update', d => emitLocal('tournament:update', d));
  socket.on('missions:update', d => emitLocal('missions:update', d));
  socket.on('gift:update', d => emitLocal('gift:update', d));
  socket.on('pass:update', d => emitLocal('pass:update', d));
  socket.on('arena:up', d => emitLocal('arena:up', d));
  socket.on('announce', a => { store.announcement = a; emitLocal('announce', a); if (a?.text) toast(`📢 ${a.text}`); });
  socket.on('maintenance', m => { store.maintenance = m; emitLocal('maintenance', m); if (m?.on) toast(`🔧 ${m.message}`, 'error'); else toast('🔧 Mantenimiento terminado. ¡A jugar!'); });
  socket.on('friends:changed', () => emitLocal('friends', null));
  socket.on('notice', d => toast(d.text));
  socket.on('invite:new', inv => {
    store.invites = [inv, ...store.invites.filter(i => i.id !== inv.id)];
    emitLocal('invites', store.invites);
    inviteToast(inv);
  });
  return socket;
}
export function request(ev, data) {
  return new Promise((resolve) => {
    if (!socket || !socket.connected) return resolve({ ok: false, error: 'Sin conexión en tiempo real. Reintentando…' });
    const t = setTimeout(() => resolve({ ok: false, error: 'El servidor no responde. Inténtalo de nuevo.' }), 10000);
    socket.emit(ev, data, r => { clearTimeout(t); resolve(r || { ok: false, error: 'Sin respuesta.' }); });
  });
}

export async function respondInvite(inv, accept) {
  const r = await request('invite:respond', { id: inv.id, accept });
  store.invites = store.invites.filter(i => i.id !== inv.id);
  emitLocal('invites', store.invites);
  if (!r.ok) toast(r.error, 'error');
  else if (accept) location.hash = '#/jugar';
  return r;
}

// ---------- DOM ----------
// h('div.clase#id', { atributos }, ...hijos). El texto se inserta SIEMPRE como texto (seguro).
export function h(sel, attrs = {}, ...kids) {
  const [tag, ...rest] = sel.split(/(?=[.#])/);
  const el = document.createElement(tag || 'div');
  for (const r of rest) { if (r[0] === '.') el.classList.add(r.slice(1)); else el.id = r.slice(1); }
  if (attrs && (typeof attrs !== 'object' || attrs instanceof Node || Array.isArray(attrs))) { kids.unshift(attrs); attrs = {}; }
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === undefined || v === null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2).toLowerCase(), v);
    else if (k === 'html') el.innerHTML = v; // solo para SVG propios
    else if (k === 'class') el.className = v;
    else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
    else if (k in el && typeof v !== 'string') el[k] = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const kid of kids.flat(Infinity)) {
    if (kid === null || kid === undefined || kid === false) continue;
    el.append(kid instanceof Node ? kid : document.createTextNode(String(kid)));
  }
  return el;
}
export const clear = el => { while (el.firstChild) el.firstChild.remove(); return el; };

export function toast(text, kind = 'info', ms = 4000) {
  const box = document.getElementById('toasts');
  const t = h('div.toast.' + kind, { role: 'status' }, text);
  box.append(t);
  setTimeout(() => t.classList.add('out'), ms);
  setTimeout(() => t.remove(), ms + 400);
  return t;
}
function inviteToast(inv) {
  const box = document.getElementById('toasts');
  const t = h('div.toast.invite', { role: 'alert' },
    h('div', `⚓ ${inv.from} te invita a una partida privada.`),
    h('div.row',
      h('button.btn.small.gold', { onclick: () => { t.remove(); respondInvite(inv, true); } }, 'Aceptar'),
      h('button.btn.small', { onclick: () => { t.remove(); respondInvite(inv, false); } }, 'Rechazar')));
  box.append(t);
  setTimeout(() => t.remove(), 30000);
}

export function modal(title, body, actions = [{ label: 'Cerrar' }]) {
  return new Promise(resolve => {
    const close = v => { wrap.remove(); document.removeEventListener('keydown', key); resolve(v); };
    const key = e => { if (e.key === 'Escape') close(null); };
    const wrap = h('div.modal-wrap', { onclick: e => { if (e.target === wrap) close(null); } },
      h('div.modal.panel', { role: 'dialog', 'aria-modal': 'true', 'aria-label': title },
        h('h2', title), h('div.modal-body', body),
        h('div.modal-actions', actions.map(a => h('button.btn' + (a.primary ? '.gold' : '') + (a.danger ? '.danger' : ''),
          { onclick: () => close(a.value ?? a.label) }, a.label)))));
    document.body.append(wrap);
    document.addEventListener('keydown', key);
    wrap.querySelector('.modal-actions button:last-child')?.focus();
  });
}
export async function confirmBox(title, text, okLabel = 'Confirmar') {
  const r = await modal(title, h('p', text), [{ label: 'Cancelar', value: false }, { label: okLabel, value: true, primary: true }]);
  return r === true;
}

export async function busy(btn, fn) {
  if (btn.disabled) return;
  const txt = btn.textContent;
  btn.disabled = true; btn.classList.add('loading');
  try { return await fn(); }
  catch (e) { toast(e.message, 'error'); }
  finally { btn.disabled = false; btn.classList.remove('loading'); btn.textContent = txt; }
}

// ---------- Tiempo ----------
export function timeLeft(iso) {
  const ms = new Date(iso).getTime() - Date.now();
  if (ms <= 0) return 'finalizada';
  const d = Math.floor(ms / 86400000), hh = Math.floor(ms / 3600000) % 24, mm = Math.floor(ms / 60000) % 60;
  return d > 0 ? `${d} d ${hh} h` : hh > 0 ? `${hh} h ${mm} min` : `${mm} min`;
}

// ---------- Cartas ----------
export const ROLE_LABEL = { ataque: 'Ataque', resistente: 'Resistente', equilibrado: 'Equilibrado', apoyo: 'Apoyo' };

export function cardEl(cardId, { qty, locked, stats, onClick, compact, selected, tag, extraClass } = {}) {
  const c = CARD_BY_ID[cardId];
  const atk = stats?.atk ?? c.atk, hp = stats?.hp ?? c.hp, maxHp = stats?.maxHp ?? c.hp;
  const el = h(`${onClick ? 'button' : 'div'}.card.r-${c.rarity}` + (compact ? '.compact' : '') + (locked ? '.locked' : '') + (selected ? '.selected' : '') + (extraClass && extraClass.trim() ? '.' + extraClass.trim().split(/\s+/).join('.') : ''),
    { onclick: onClick, type: onClick ? 'button' : undefined, 'aria-label': `${c.name}, ataque ${atk}, vida ${hp}${c.bff ? ', BFF' : ''}` },
    h('div.card-cost', { title: 'Coste de energía' }, String(c.cost)),
    c.bff ? h('div.card-bff', { title: 'BFF: puede compartir carril' }, 'BFF') : null,
    h('div.card-art', { html: artImg(c.art) }),
    h('div.card-name', c.name),
    compact ? null : h('div.card-text', c.abilities.length ? c.abilities.map(a => abilityText(a)).join(' ') : c.desc),
    h('div.card-stats',
      h('span.stat.atk', { title: 'Ataque' }, '⚔ ', String(atk)),
      h('span.stat.hp' + (hp < maxHp ? '.hurt' : ''), { title: 'Vida' }, '❤ ', String(hp))),
    compact ? null : h('div.card-rarity', RARITY_LABEL[c.rarity], qty !== undefined ? h('span.card-qty', locked ? ' · No la tienes' : ` · tienes x${qty}`) : null),
    tag ? h('div.card-tag', tag) : null,
  );
  return el;
}

export function cardDetail(cardId, extra) {
  const c = CARD_BY_ID[cardId];
  return modal(c.name, h('div.detail',
    cardEl(cardId),
    h('div.detail-info',
      h('p', h('b', 'Rareza: '), RARITY_LABEL[c.rarity], ' · ', h('b', 'Rol: '), ROLE_LABEL[c.role]),
      h('p', h('b', 'Coste: '), `${c.cost} de energía · `, h('b', 'Ataque: '), String(c.atk), ' · ', h('b', 'Vida: '), String(c.hp)),
      h('p', h('b', 'BFF: '), c.bff ? 'Sí — puede compartir carril con otro personaje.' : 'No — necesita un compañero con BFF para compartir carril.'),
      c.abilities.length ? h('ul', c.abilities.map(a => h('li', abilityText(a)))) : h('p', 'Sin habilidades especiales.'),
      h('p.muted', h('i', c.desc)),
      arenaLine(cardId),
      h('button.btn.small', { onclick: () => import('./sfx.js').then(m => { m.cardVoice(cardId, 'place'); setTimeout(() => m.cardVoice(cardId, 'attack'), 450); }) }, '▶ Oír su sonido'),
      extra || null)));
}

// En qué arena se desbloquea una carta (para los cofres)
import { CARD_ARENA, ARENAS } from '/shared/arenas.js';
export function arenaLine(cardId) {
  const n = CARD_ARENA[cardId];
  if (!n) return null;
  const mine = store.me?.arena?.arena || 1;
  if (CARD_BY_ID[cardId]?.special) return h('p.small.locked-note', `${ARENAS[n - 1].icon} Arena ${n}: ${ARENAS[n - 1].name}. Solo sale en cofres si estás en esa arena y tienes rango Capitán o superior en la temporada.`);
  return h('p.small' + (n > mine ? '.locked-note' : '.muted'), `${ARENAS[n - 1].icon} Arena ${n}: ${ARENAS[n - 1].name}` + (n > mine ? ' — aún no te sale en los cofres (se consigue por intercambio)' : ''));
}

// Dibujo de tu pirata (se cachea por aspecto para no redibujar al cambiar de pestaña)
const pirateCache = new Map();
export function pirateHtml(look, { bg = true, crop = false } = {}) {
  const key = JSON.stringify(look || null) + bg + crop;
  let svg = pirateCache.get(key);
  if (!svg) { svg = pirateSvg(lookToDraw(look), { bg, crop }); if (pirateCache.size > 300) pirateCache.clear(); pirateCache.set(key, svg); }
  return svg;
}
export function pirateArt(look, opts) { return h('div.hero-art.pirate-art', { html: pirateHtml(look, opts) }); }
export function heroArt(heroId) {
  const hero = HERO_BY_ID[heroId] || HERO_BY_ID.h_barbaferro;
  return h('div.hero-art', { style: { '--hero': hero.color }, html: artImg(hero.art) });
}
export function avatarEl(key, size = 40, look) {
  // Tu pirata como imagen de perfil: 'pirate' (con el aspecto aparte) o 'pirate:{...}' (aspecto incluido)
  if (typeof key === 'string' && key.startsWith('pirate')) {
    if (key.length > 7) { try { look = JSON.parse(key.slice(7)); } catch {} }
    return h('div.avatar.portrait.pirate-av', { style: { width: size + 'px', height: size + 'px' }, html: pirateHtml(look || null, { crop: true }) });
  }
  // Retrato de carta desbloqueado: 'card:<id>'
  if (typeof key === 'string' && key.startsWith('card:')) {
    const c = CARD_BY_ID[key.slice(5)];
    return h('div.avatar.portrait.r-' + (c?.rarity || 'comun'), { style: { width: size + 'px', height: size + 'px' }, html: artImg(c?.art || 'skull', { bg: true }) });
  }
  return h('div.avatar', { style: { width: size + 'px', height: size + 'px' }, html: artImg(key, { bg: false }) });
}

export const prefs = {
  get anim() {
    try { const v = localStorage.getItem('cm_anim'); if (v !== null) return v === '1'; } catch {}
    return !matchMedia('(prefers-reduced-motion: reduce)').matches;
  },
  set anim(v) { try { localStorage.setItem('cm_anim', v ? '1' : '0'); } catch {} },
};

// Insignia del rango: escudo con el número en el color del rango.
export function rankEmblem(level, color, size = 30) {
  const svg = `<svg viewBox="0 0 40 44" width="${size}" height="${size * 1.1}" aria-hidden="true"><path d="M20 2 L37 8 L35 26 Q32 36 20 42 Q8 36 5 26 L3 8 Z" fill="${color}" stroke="#0b0705" stroke-width="2.5"/><path d="M20 6 L33 11 L31 25 Q29 33 20 38" fill="rgba(0,0,0,.22)"/><text x="20" y="28" text-anchor="middle" font-family="Pirata One, Georgia, serif" font-size="18" fill="#fff" stroke="#0b0705" stroke-width="3" paint-order="stroke">${level}</text></svg>`;
  return h('span.rank-emblem', { html: svg });
}

