// Arranque de la aplicación de una sola página (los menús cambian sin recargar).
import { music, musicButton, setScene } from './music.js';
import { renderMessages } from './views/messages.js';
import { store, h, clear, on, api, setToken, refreshMe, connectSocket, toast, avatarEl, modal, busy, prefs, rankEmblem, pirateHtml, timeLeft } from './core.js';
import { HEROES, HERO_BY_ID, COSMETICS, CARD_BY_ID } from '/shared/cards.js';
import { artImg } from './art.js';
import { RANKS } from '/shared/ranks.js';

const rankName = lvl => RANKS[lvl - 1]?.name || '';
import { renderAuth } from './views/auth.js';
import { renderHome } from './views/home.js';
import { renderPlay } from './views/play.js';
import { renderCollection } from './views/collection.js';
import { renderShop } from './views/shop.js';
import { renderSeason } from './views/season.js';
import { renderTournaments } from './views/tournaments.js';
import { renderPirate } from './views/pirate.js';
import { renderSpectate } from './views/spectate.js';
import { renderArenas, arenaUpModal } from './views/arenas.js';
import { helpButton, maybeAutoHelp } from './help.js';
import { sfx, SFX } from './sfx.js';
import { renderFriends } from './views/friends.js';
import { renderMatch } from './views/match.js';
import { renderAdmin } from './views/admin.js';

const app = document.getElementById('app');
// Enlace de invitación: ?ref=CODIGO se guarda para usarlo al crear la cuenta.
try { const ref = new URLSearchParams(location.search).get('ref'); if (ref && /^[A-Za-z0-9]{4,12}$/.test(ref)) localStorage.setItem('cm_ref', ref.toUpperCase()); } catch {}

const ROUTES = {
  inicio: { label: 'Inicio', icon: 'ship', render: renderHome },
  jugar: { label: 'Jugar', icon: 'skull', render: renderPlay },
  coleccion: { label: 'Colección', icon: 'chest', render: renderCollection },
  tienda: { label: 'Tienda', icon: 'anchor', render: renderShop },
  torneos: { label: 'Torneos', icon: 'chest', render: renderTournaments },
  temporada: { label: 'Temporada', icon: 'compass', render: renderSeason },
  amigos: { label: 'Amigos', icon: 'hook', render: renderFriends },
  mensajes: { label: 'Mensajes', icon: 'parrot', render: renderMessages },
  pirata: { label: 'Mi pirata', icon: 'skull', render: renderPirate, hidden: true },
  ver: { label: 'En directo', icon: 'skull', render: renderSpectate, hidden: true },
  arenas: { label: 'Arenas', icon: 'anchor', render: renderArenas, hidden: true },
  admin: { label: 'Admin', icon: 'compass', render: renderAdmin, adminOnly: true },
};

let cleanup = null;
let shell = null;

function buildShell() {
  const coins = h('span.coins', '—');
  const online = h('span.online', '');
  const conn = h('span.conn.off', { title: 'Conexión en tiempo real' });
  const avatarBox = h('span');
  const rankBox = h('a.rank-badge', { href: '#/temporada', title: 'Tu rango competitivo' });
  const trophyBox = h('a.trophy-pill', { href: '#/arenas', title: 'Copas y arena' });
  on('arena:up', d => arenaUpModal(d));
  const nameBox = h('span.pname');
  const nav = h('nav.mainnav', { 'aria-label': 'Menú principal' },
    Object.entries(ROUTES).filter(([, r]) => !r.hidden).map(([k, r]) => h('a.navlink' + (r.adminOnly ? '.admin-only' : ''), { href: '#/' + k, 'data-route': k, hidden: r.adminOnly && !store.me?.profile?.isAdmin },
      h('span.navicon', { html: artImg(r.icon, { bg: false }) }), h('span', r.label), k === 'mensajes' ? h('span.badge.nav-badge', { hidden: true }) : null)));
  const top = h('header.topbar',
    h('a.brand', { href: '#/inicio', 'aria-label': 'Cinco Mareas: inicio' }, h('img.brand-logo', { src: '/img/logo-520.webp', alt: 'Cinco Mareas' })),
    nav,
    h('div.topinfo', conn, online, rankBox, trophyBox, musicButton(h),
      h('span.coinbox', { title: 'Doblones' }, h('span.coin-ico', '●'), coins),
      h('button.profile-btn', { onclick: openProfile, 'aria-label': 'Perfil' }, avatarBox, nameBox)));
  const main = h('main.view', { id: 'view', tabindex: '-1' });
  // Aviso global: anuncio del capitán y mantenimiento
  const notice = h('div.global-notice', { hidden: true, role: 'status' });
  const drawNotice = () => {
    clear(notice);
    const a = store.announcement, m = store.maintenance;
    if (m?.on) notice.append(h('div.gn.maint', '🔧 ', m.message));
    if (a?.text && (!a.until || new Date(a.until) > new Date())) notice.append(h('div.gn', '📢 ', a.text,
      h('button.gn-x', { 'aria-label': 'Cerrar aviso', onclick: () => { try { sessionStorage.setItem('cm_ann_closed', a.text); } catch {} drawNotice(); } }, '✕')));
    let closed = null; try { closed = sessionStorage.getItem('cm_ann_closed'); } catch {}
    if (closed && a?.text === closed) notice.querySelector('.gn:not(.maint)')?.remove();
    notice.hidden = !notice.childElementCount;
  };
  on('announce', drawNotice); on('maintenance', drawNotice);
  api('/status').then(r => { store.announcement = r.announcement; store.maintenance = r.maintenance; drawNotice(); }).catch(() => {});
  clear(app).append(top, notice, main);
  const upd = () => {
    if (!store.me) return;
    coins.textContent = store.me.profile.coins;
    clear(avatarBox).append(avatarEl(store.me.profile.avatar, 32, store.me.profile.look));
    nameBox.textContent = store.me.profile.username;
    if (store.me.arena) { clear(trophyBox).append(h('span', '🏆'), h('b', String(store.me.arena.trophies))); trophyBox.title = `Arena ${store.me.arena.arena}: ${store.me.arena.name} · ${store.me.arena.trophies} copas`; }
    const rk = store.me.rank;
    if (rk) {
      clear(rankBox).append(rankEmblem(rk.level, rk.color), h('span.rank-txt', h('b', rk.name), h('span.rank-bar', h('span', { style: { width: Math.round(rk.progress * 100) + '%', background: rk.color } }))));
      const bo = store.me.seasonBoost;
      if (bo) rankBox.append(h('span.boost-tag', `🚀x${bo.mult}`));
      rankBox.title = `Rango competitivo: ${rk.name} (${rk.points} puntos)${rk.next ? ` · te faltan ${rk.next.missing} para ${rk.next.name}` : ' · ¡rango máximo!'}` + (bo ? ` · impulso x${bo.mult} en los puntos que ganas (termina en ${timeLeft(bo.until)})` : '');
    }
    if (store.me.news?.length && !upd.shownNews) {
      upd.shownNews = true;
      const list = store.me.news;
      modal(list.length === 1 ? list[0].title : '📢 Novedades', h('div', list.map(n => h('div', list.length > 1 ? h('h3', n.title) : null, n.text.map(t => h('p', t))))),
        [{ label: 'Ir a Colección', primary: true, value: 'col' }, { label: 'Más tarde' }])
        .then(v => { api('/news/seen', { method: 'POST' }).catch(() => {}); if (v === 'col') location.hash = '#/coleccion'; });
    }
    if (store.me.seasonPayouts?.length && !upd.shownPayout) {
      upd.shownPayout = true;
      const list = store.me.seasonPayouts;
      modal('🏆 ¡Fin de temporada!', h('div', list.map(p => h('p', `${p.season}: terminaste como `, h('b', p.rank_name || rankName(p.rank)), ` (${p.points} puntos)`,
        p.coins > 0 ? h('span', ' y recibes ', h('b', `${p.coins} doblones`), '.') : '. Juega partidas competitivas para ganar doblones la próxima vez.')),
        h('p.small.muted', 'El rango se ha reiniciado: ¡a escalar de nuevo!'),
        store.me.seasonBoost ? h('p', '🚀 Por tu rango tienes un ', h('b', `impulso x${store.me.seasonBoost.mult}`), ` durante ${timeLeft(store.me.seasonBoost.until)}: los puntos que ganes en partidas competitivas se multiplican.`) : null), [{ label: '¡Arrr!', primary: true }])
        .then(() => api('/season/payouts/seen', { method: 'POST' }).catch(() => {}));
    }
    nav.querySelectorAll('.admin-only').forEach(a => { a.hidden = !store.me.profile.isAdmin; });
  };
  const updOnline = () => { online.textContent = store.online != null ? `${store.online} en línea` : ''; };
  const updUnread = n => { const b = nav.querySelector('.nav-badge'); if (b) { b.hidden = !n; b.textContent = n > 99 ? '99+' : String(n); } };
  on('unread', updUnread);
  api('/messages/unread').then(r => { store.unread = r.unread; updUnread(r.unread); }).catch(() => {});
  on('me', upd); on('online', updOnline);
  on('conn', ok => { conn.classList.toggle('off', !ok); conn.title = ok ? 'Conectado en tiempo real' : 'Sin conexión en tiempo real (reintentando…)'; });
  upd(); updOnline();
  return { main, nav };
}

// Las 3 cartas más cerca de desbloquear su retrato.
function portraitProgress() {
  const need = store.me.portraitCopies || 10, got = new Set(store.me.portraits || []);
  const col = store.me.collection || {};
  const next = Object.entries(col).filter(([id, n]) => !got.has(id) && CARD_BY_ID[id]).sort((a, b) => b[1] - a[1]).slice(0, 3);
  if (!next.length) return null;
  return h('div.portrait-next', h('span.small.muted', 'Más cerca: '), next.map(([id, n]) => h('span.tag', `${CARD_BY_ID[id].name} ${n}/${need}`)));
}

async function openProfile() {
  const p = store.me.profile;
  const owned = new Set(p.owned);
  let sel = { avatar: p.avatar, cardBack: p.cardBack };
  const pick = (list, key, render) => h('div.pick-row', list.map(item => {
    const b = h('button.pick' + (sel[key] === item.value ? '.on' : '') + (item.locked ? '.locked' : ''),
      { disabled: item.locked, title: item.title, onclick: () => { sel[key] = item.value; b.parentElement.querySelectorAll('.pick').forEach(x => x.classList.remove('on')); b.classList.add('on'); } },
      render(item));
    return b;
  }));
  const animToggle = h('input', { type: 'checkbox', checked: prefs.anim, onchange: e => { prefs.anim = e.target.checked; } });
  const nameIn = h('input', { value: p.username, maxlength: 16, 'aria-label': 'Nombre de pirata' });
  const body = h('div.profile',
    h('h3', 'Nombre de pirata'), nameIn, p.google ? h('p.small.muted', `Entras con Google (${p.email}). Tu correo no lo ve nadie.`) : null,
    h('h3', 'Imagen de perfil'), pick([{ value: 'pirate', title: 'Mi pirata' }, ...store.me.avatars.map(a => ({ value: a }))], 'avatar', a => avatarEl(a.value, 44, p.look)),
    h('h3', '🏅 Retratos de carta'),
    h('p.small.muted', `Logro: reúne ${store.me.portraitCopies || 10} copias de la misma carta a la vez y podrás usar su dibujo como retrato. Se queda desbloqueado para siempre, aunque luego las cambies o desguaces.`),
    (store.me.portraits || []).length
      ? pick(store.me.portraits.map(id => ({ value: 'card:' + id, title: CARD_BY_ID[id]?.name })), 'avatar', a => avatarEl(a.value, 56))
      : h('p.small', 'Todavía no tienes ninguno.'),
    portraitProgress(),
    h('h3', 'Mi pirata'), h('div.row', h('div.pick-hero', { html: pirateHtml(p.look) }),
      h('a.btn.gold', { href: '#/pirata', onclick: () => document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })) }, '✎ Personalizar mi pirata')),
    h('h3', 'Dorso de carta'), pick(COSMETICS.map(x => ({ value: x.id, locked: !owned.has(x.id), title: x.name })), 'cardBack',
      x => h('div.cardback.back-' + COSMETICS.find(c => c.id === x.value).style)),
    isInstalled() ? null : h('button.btn.gold', { onclick: installApp }, '📲 Instalar como aplicación'),
    h('label.check', animToggle, ' Animaciones de combate'),
    h('label.check', h('input', { type: 'checkbox', checked: sfx.voices, onchange: e => { sfx.voices = e.target.checked; } }), ' Sonidos propios de cada carta (loros, cañones, fantasmas…)'),
    h('label', 'Efectos de sonido', h('input', { type: 'range', min: 0, max: 1, step: 0.05, value: sfx.volume, oninput: e => { sfx.volume = Number(e.target.value); SFX.slash(2); } })),
    h('label', 'Volumen de la música', h('input', { type: 'range', min: 0, max: 1, step: 0.05, value: music.volume, oninput: e => { music.volume = Number(e.target.value); } })),
    h('p.muted', `Pirata desde ${new Date(p.createdAt).toLocaleDateString('es-ES')}`));
  const r = await modal(`Perfil de ${p.username}`, body, [{ label: 'Cerrar sesión', value: 'logout', danger: true }, { label: 'Cancelar', value: null }, { label: 'Guardar', value: 'save', primary: true }]);
  if (r === 'save') {
    try {
      const body2 = { ...sel, ...(nameIn.value.trim() !== p.username ? { username: nameIn.value.trim() } : {}) };
      await api('/me', { method: 'PUT', body: body2 }); await refreshMe(); toast('Perfil guardado.');
    } catch (e) { toast(e.message, 'error'); }
  } else if (r === 'logout') {
    try { await api('/logout', { method: 'POST' }); } catch {}
    setToken(null); location.hash = '#/entrar'; location.reload();
  }
}

// Cada pestaña recuerda su última versión: al volver se enseña al instante
// (sin poder tocarla) mientras llegan los datos frescos, y luego se cambia.
const viewCache = new Map();
let navSeq = 0;
async function route() {
  const name = (location.hash.replace(/^#\/?/, '').split('/')[0]) || 'inicio';
  if (!store.token) { if (cleanup) cleanup(); cleanup = null; shell = null; viewCache.clear(); return renderAuth(app, onLoggedIn); }
  if (!shell) { shell = buildShell(); viewCache.clear(); }
  if (cleanup) { try { cleanup(); } catch {} cleanup = null; }
  const seq = ++navSeq;
  const main = shell.main;
  for (const old of [...main.children]) {
    old.remove();
    if (old.dataset.key && !old.classList.contains('stale') && !old.hidden) viewCache.set(old.dataset.key, old);
  }
  document.body.classList.toggle('in-match', name === 'partida');
  setScene(name);
  shell.nav.querySelectorAll('.navlink').forEach(a => a.classList.toggle('active', a.dataset.route === name));
  if (name === 'partida') { cleanup = renderMatch(main); return; }
  const r = ROUTES[name] || ROUTES.inicio;
  document.title = `${r.label} · Cinco Mareas`;
  const key = location.hash || '#/inicio';
  const page = h('div.view-page', { 'data-key': key });
  const stale = viewCache.get(key);
  if (stale) { viewCache.delete(key); stale.inert = true; stale.classList.add('stale'); main.append(stale); page.hidden = true; }
  else main.append(h('div.view-loading', h('span.spinner'), ' Cargando…'));
  main.append(page);
  let c = null;
  try { c = await r.render(page) || null; }
  catch (e) { clear(page).append(h('div.panel.error-box', h('h2', 'No se pudo cargar esta sección'), h('p', e.message), h('button.btn', { onclick: route }, 'Reintentar'))); }
  if (seq !== navSeq) { try { c?.(); } catch {} page.remove(); return; } // ya se fue a otra pestaña
  cleanup = c;
  for (const el of [...main.children]) if (el !== page) el.remove();
  const hb = helpButton(name); if (hb) page.prepend(hb);
  page.hidden = false;
  maybeAutoHelp(name);
  if (viewCache.size > 12) viewCache.delete(viewCache.keys().next().value);
  main.focus({ preventScroll: true });
  if (!prewarmed) { prewarmed = true; setTimeout(prewarm, 1500); }
}

// Tras abrir la web, prepara en segundo plano las pestañas principales para
// que la primera visita a cada una también sea instantánea.
let prewarmed = false;
async function prewarm() {
  const myShell = shell;
  for (const k of ['jugar', 'coleccion', 'tienda', 'torneos', 'temporada']) {
    const key = '#/' + k;
    if (shell !== myShell || !store.token || viewCache.has(key) || location.hash === key || document.body.classList.contains('in-match')) continue;
    const page = h('div.view-page', { 'data-key': key });
    try { const c = await ROUTES[k].render(page); try { c?.(); } catch {} } catch { continue; }
    if (shell === myShell && location.hash !== key) viewCache.set(key, page);
    await new Promise(r => setTimeout(r, 150));
  }
}

async function onLoggedIn() {
  shell = null;
  await start();
}

async function start() {
  if (store.token) {
    try {
      await refreshMe();
      connectSocket();
      if (store.me.inMatch) { store.matchId = store.me.inMatch; location.hash = '#/partida'; }
    } catch (e) {
      if (!store.token) return route();
      clear(app).append(h('div.center-screen', h('div.panel', h('h2', 'Sin conexión'), h('p', e.message),
        h('button.btn.gold', { onclick: e2 => busy(e2.target, start) }, 'Reintentar'))));
      return;
    }
  }
  route();
}

// Instalar como aplicación (móvil y ordenador)
let installEvt = null;
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvt = e; });
if ('serviceWorker' in navigator) window.addEventListener('load', () => navigator.serviceWorker.register('/sw.js').catch(() => {}));
const isInstalled = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone;
async function installApp() {
  if (installEvt) { installEvt.prompt(); const r = await installEvt.userChoice.catch(() => null); if (r?.outcome === 'accepted') toast('¡Instalada! Búscala en tu pantalla de inicio.'); installEvt = null; return; }
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
  modal('Instalar Cinco Mareas', h('div',
    ios ? h('p', 'En iPhone/iPad, con Safari: pulsa el botón ', h('b', 'Compartir'), ' (el cuadrado con la flecha) y luego ', h('b', '«Añadir a pantalla de inicio»'), '.')
        : h('p', 'En el menú del navegador (⋮), elige ', h('b', '«Instalar aplicación»'), ' o ', h('b', '«Añadir a pantalla de inicio»'), '.'),
    h('p.small.muted', 'Tendrás el icono de Cinco Mareas como una aplicación más, a pantalla completa.')));
}

window.addEventListener('hashchange', route);
start();
