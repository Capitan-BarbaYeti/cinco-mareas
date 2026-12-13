import { store, h, clear, on, refreshMe, request, toast, timeLeft, avatarEl, heroArt, respondInvite, api } from '../core.js';
import { HERO_BY_ID } from '/shared/cards.js';

export async function renderHome(root) {
  await refreshMe();
  const me = store.me;
  const p = me.profile;
  const offs = [];

  const quick = h('button.btn.gold.huge', { onclick: async () => {
    if (store.queue.searching) { location.hash = '#/jugar'; return; }
    const r = await request('queue:join');
    if (!r.ok) return toast(r.error, 'error');
    location.hash = '#/jugar';
  } }, store.queue.searching ? 'Buscando rival…' : '⚔ Jugar ahora');

  const notif = h('ul.notifs');
  const fillNotifs = () => {
    clear(notif);
    const list = [...me.notifications];
    for (const inv of store.invites) list.unshift({ kind: 'invite', inv, text: `${inv.from} te invita a una partida (caduca en ${timeLeft(inv.expiresAt)}).` });
    if (!list.length) notif.append(h('li.muted', 'Nada nuevo en cubierta.'));
    for (const n of list) {
      notif.append(h('li.notif.' + n.kind, h('span', n.text),
        n.inv ? h('span.row', h('button.btn.small.gold', { onclick: () => respondInvite(n.inv, true) }, 'Aceptar'),
          h('button.btn.small', { onclick: async () => { await respondInvite(n.inv, false); fillNotifs(); } }, 'Rechazar'))
          : n.go ? h('a.btn.small', { href: '#/' + n.go }, 'Ver') : null));
    }
  };
  fillNotifs();
  offs.push(on('invites', fillNotifs));

  const friendsBox = h('ul.friendlist');
  const fillFriends = async () => {
    let fr;
    try { fr = await api('/friends'); } catch { return; }
    clear(friendsBox);
    if (!fr.friends.length) friendsBox.append(h('li.muted', 'Aún no tienes amigos. ', h('a', { href: '#/amigos' }, 'Añade alguno')));
    for (const f of fr.friends.slice(0, 8)) {
      friendsBox.append(h('li', h('span.dot' + (f.online ? '.on' : '')), avatarEl(f.avatar, 26), h('span.fname', f.username),
        h('span.muted.small', f.online ? 'Conectado' : 'Desconectado'),
        f.online ? h('button.btn.small', { onclick: async () => {
          const r = await request('invite:send', { userId: f.id });
          if (r.ok) { toast(`Invitación enviada a ${f.username}. Sala ${r.code}.`); location.hash = '#/jugar'; } else toast(r.error, 'error');
        } }, 'Invitar') : null));
    }
  };
  fillFriends();
  offs.push(on('friends', fillFriends));

  const events = me.events.length
    ? me.events.map(e => h('li.event', h('b', e.name), e.multiplier !== 1 ? h('span.mult', `x${e.multiplier} recompensas`) : null,
        h('span.muted.small', ` · termina en ${timeLeft(e.ends_at)}`), e.description ? h('div.small', e.description) : null))
    : [h('li.muted', 'No hay eventos activos ahora mismo.')];
  const mult = me.events.filter(e => e.multiplier !== 1).reduce((a, e) => a * e.multiplier, 1);

  const seasonTimer = h('b', timeLeft(me.season.endsAt));
  const iv = setInterval(() => { seasonTimer.textContent = timeLeft(me.season.endsAt); }, 30000);
  offs.push(() => clearInterval(iv));
  offs.push(on('queue', q => { quick.textContent = q.searching ? 'Buscando rival…' : '⚔ Jugar ahora'; }));

  const hero = HERO_BY_ID[p.heroId];
  const onlineEl = h('p.muted.small');
  const updOnline = () => { onlineEl.textContent = store.online != null ? `${store.online} pirata(s) conectado(s) ahora mismo.` : ''; };
  updOnline(); offs.push(on('online', updOnline));
  clear(root).append(h('div.home',
    h('section.panel.hero-panel',
      h('div.hero-left', heroArt(p.heroId)),
      h('div.hero-right',
        h('div.row', avatarEl(p.avatar, 48), h('div', h('h1.title.sm', p.username), h('div.muted', `Capitanea a ${hero.name}`))),
        h('div.resources', h('div.res', h('span.coin-ico', '●'), h('b', String(p.coins)), ' doblones'),
          h('div.res', h('b', String(me.seasonMe.points)), ' puntos de temporada'),
          h('div.res', h('b', me.seasonMe.position ? `#${me.seasonMe.position}` : '—'), ' en la clasificación')),
        quick,
        h('div.row.wrap',
          h('a.btn', { href: '#/jugar' }, 'Crear sala privada'),
          h('a.btn', { href: '#/jugar' }, 'Unirse con código'),
          h('a.btn', { href: '#/coleccion' }, 'Mi mazo')),
        onlineEl)),
    h('section.panel', h('h2', 'Avisos'), notif),
    h('section.panel', h('h2', me.season.name), h('p', 'Termina en ', seasonTimer),
      mult !== 1 ? h('p.mult-banner', `Multiplicador de recompensas activo: x${Math.round(mult * 100) / 100}`) : h('p.muted', 'Sin multiplicadores activos.'),
      me.pendingRewards.length ? h('a.btn.gold', { href: '#/temporada' }, `Recoger ${me.pendingRewards.length} recompensa(s)`) : null,
      h('h3', 'Eventos'), h('ul.events', events)),
    h('section.panel', h('h2', 'Amigos'), friendsBox, h('a.btn.small', { href: '#/amigos' }, 'Gestionar amigos'))));
  return () => offs.forEach(f => f());
}
