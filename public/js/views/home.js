import { artImg } from '../art.js';
import { CARD_BY_ID } from '/shared/cards.js';
import { store, h, clear, on, refreshMe, request, toast, timeLeft, avatarEl, pirateArt, respondInvite, api, rankEmblem, busy } from '../core.js';
import { officialTournamentsPanel } from './tournaments.js';
import { offerTutorial, startTutorial } from '../tutorial.js';
import { SFX } from '../sfx.js';

export async function renderHome(root) {
  await refreshMe({ maxAge: 3000 });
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
        h('span.muted.small', f.playing ? '⚔ Jugando' : f.online ? 'Conectado' : 'Desconectado'),
        f.playing ? h('a.btn.small.gold', { href: '#/ver/' + f.id }, '👁 Ver') : null,
        f.online && !f.playing ? h('button.btn.small', { onclick: async () => {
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

  const onlineEl = h('p.muted.small');
  const updOnline = () => { onlineEl.textContent = store.online != null ? `${store.online} pirata(s) conectado(s) ahora mismo.` : ''; };
  updOnline(); offs.push(on('online', updOnline));
  const giftSlot = h('div.gift-slot');
  const drawGifts = () => { const el = giftPanel(store.me, () => refreshMe().then(drawGifts).then(drawDaily)); clear(giftSlot); if (el) giftSlot.append(el); };
  drawGifts();
  offs.push(on('gift:update', () => refreshMe().then(drawGifts).catch(() => {})));
  const dailySlot = h('div.daily-slot');
  const drawDaily = () => { const el = dailyPanel(store.me, () => refreshMe().then(drawDaily)); clear(dailySlot); if (el) dailySlot.append(el); };
  drawDaily();
  offs.push(on('missions:update', () => refreshMe().then(drawDaily).catch(() => {})), on('pass:update', () => refreshMe().then(drawDaily).catch(() => {})));
  const tourSlot = h('div.tour-slot');
  officialTournamentsPanel().then(el => { if (el) tourSlot.append(el); });
  offs.push(on('tournament:update', () => officialTournamentsPanel().then(el => { clear(tourSlot); if (el) tourSlot.append(el); })));
  const tide = me.tide;
  clear(root).append(h('div.home',
    giftSlot,
    me.arena ? h('a.panel.arena-home', { href: '#/arenas' },
      h('div.arena-art', { html: artImg('arena_' + me.arena.arena) }),
      h('div', h('div.small.muted', `Arena ${me.arena.arena} de 10`), h('h2', `${me.arena.icon} ${me.arena.name}`),
        h('div.trophies-big', `🏆 ${me.arena.trophies}`),
        me.arena.next ? h('div.rank-bar', h('span', { style: { width: Math.round(100 * (me.arena.trophies - me.arena.floor) / (me.arena.next.min - me.arena.floor)) + '%', background: 'var(--gold)' } })) : null,
        h('div.small.muted', me.arena.next ? `Siguiente: ${me.arena.next.name} (${me.arena.next.min} copas) · Ver camino de arenas` : '¡Última arena! · Ver arenas'))) : null,
    tide ? h('section.panel.tide-panel', h('div.tide-icon', tide.icon), h('div',
      h('div.small.muted', 'Marea de la semana'), h('h2', tide.name), h('p', tide.desc),
      tide.endsAt ? h('p.small.muted', `Cambia en ${timeLeft(tide.endsAt)}. Se aplica a las partidas online, contra bots y de torneo.`) : h('p.small.muted', 'Se aplica a las partidas online, contra bots y de torneo.'))) : null,
    tourSlot,
    h('section.panel.hero-panel',
      h('div.hero-left', String(p.avatar || '').startsWith('card:') && CARD_BY_ID[p.avatar.slice(5)]
        ? h('div.home-portrait.r-' + CARD_BY_ID[p.avatar.slice(5)].rarity, { html: artImg(CARD_BY_ID[p.avatar.slice(5)].art), title: `Retrato: ${CARD_BY_ID[p.avatar.slice(5)].name}` },
            h('span.home-portrait-tag', '🏅 ' + CARD_BY_ID[p.avatar.slice(5)].name))
        : h('a.home-pirate', { href: '#/pirata', title: 'Personalizar mi pirata' }, pirateArt(p.look), h('span.small', '✎ Personalizar'))),
      h('div.hero-right',
        h('div.row', avatarEl(p.avatar, 48, p.look), h('div', h('h1.title.sm', p.username), h('a.small', { href: '#/pirata' }, '✎ Personalizar mi pirata'))),
        h('div.resources', h('div.res', h('span.coin-ico', '●'), h('b', String(p.coins)), ' doblones'),
          h('a.res.rank-res', { href: '#/temporada' }, rankEmblem(me.rank.level, me.rank.color, 22), h('b', me.rank.name), ` · ${me.rank.points} pts`),
          h('div.res', h('b', me.seasonMe.position ? `#${me.seasonMe.position}` : '—'), ' en la clasificación')),
        quick,
        h('div.row.wrap',
          h('a.btn', { href: '#/jugar' }, 'Crear sala privada'),
          h('a.btn', { href: '#/jugar' }, 'Unirse con código'),
          h('a.btn', { href: '#/coleccion' }, 'Mi mazo')),
        onlineEl)),
    dailySlot,
    h('section.panel', h('h2', 'Avisos'), notif),
    h('section.panel', h('h2', me.season.name), h('p', 'Termina en ', seasonTimer),
      mult !== 1 ? h('p.mult-banner', `Multiplicador de recompensas activo: x${Math.round(mult * 100) / 100}`) : h('p.muted', 'Sin multiplicadores activos.'),
      me.pendingRewards.length ? h('a.btn.gold', { href: '#/temporada' }, `Recoger ${me.pendingRewards.length} recompensa(s)`) : null,
      h('h3', 'Eventos'), h('ul.events', events)),
    h('section.panel', h('h2', 'Amigos'), friendsBox, h('a.btn.small', { href: '#/amigos' }, 'Gestionar amigos')),
    referralPanel(me)));
  let offered = false; try { offered = localStorage.getItem('cm_tut_offered') === '1'; } catch {}
  if (!p.tutorialDone && !offered && !store.offline) setTimeout(() => { if (location.hash === '' || location.hash === '#/inicio') offerTutorial(); }, 600);
  return () => offs.forEach(f => f());
}

// Enlace de invitación propio del jugador.
function referralPanel(me) {
  const r = me.referral;
  if (!r) return null;
  const link = `${location.origin}/?ref=${r.code}`;
  const input = h('input.ref-link', { value: link, readonly: true, 'aria-label': 'Tu enlace de invitación', onfocus: e => e.target.select() });
  const copy = async () => {
    try { await navigator.clipboard.writeText(link); toast('Enlace copiado. ¡Pásaselo a tus amigos!'); }
    catch { input.focus(); input.select(); toast('Selecciona el enlace y cópialo.'); }
  };
  return h('section.panel.referral',
    h('h2', '🤝 Invita a tu tripulación'),
    h('p', `Pasa tu enlace. Cuando alguien cree su cuenta con él y juegue 1 partida competitiva o 3 batallas contra bots, recibes `, h('b', `${r.reward} doblones`), ' por cada pirata.'),
    h('div.row.newmsg', input, h('button.btn.gold.small', { onclick: copy }, 'Copiar'),
      navigator.share ? h('button.btn.small', { onclick: () => navigator.share({ title: 'Cinco Mareas', text: '¡Únete a mi tripulación en Cinco Mareas!', url: link }).catch(() => {}) }, 'Compartir') : null),
    h('p.small.muted', `Han entrado con tu enlace: ${r.invited} · ya han cumplido: ${r.rewarded} · has ganado: ${r.earned} ●`));
}

// Misiones de hoy y premio por entrar cada día.
function dailyPanel(me, reload) {
  const d = me.daily;
  if (!d) return null;
  const st = d.streak;
  const days = h('div.streak-days', st.table.map((c, i) => {
    const n = i + 1, cur = ((st.nextDay - 1) % st.table.length) + 1;
    const got = st.claimedToday ? n <= cur : n < cur;
    return h('div.sd' + (got ? '.got' : '') + (!st.claimedToday && n === cur ? '.now' : ''), h('span.small', `Día ${n}`), h('b', `${c} ●`));
  }));
  return h('section.panel.daily',
    h('div.row.spread', h('h2', '📅 Hoy'), h('span.small.muted', 'Se renueva a medianoche')),
    h('div.streak', h('div.row.spread', h('b', st.claimedToday ? `🔥 Racha: ${st.streak} día(s) seguidos` : '🎁 Premio por entrar hoy'),
      st.claimedToday ? h('span.tag.gold', '✔ Recogido') : h('button.btn.gold.small', { onclick: e => busy(e.target, async () => {
        const r = await api('/streak/claim', { method: 'POST' }); toast(`+${r.reward} doblones (día ${r.day} seguido)`); SFX.coins(); reload();
      }) }, `Recoger ${st.reward} ●`)), days,
      h('p.small.muted', 'Entra cada día seguido para que el premio suba. Si fallas un día, vuelve al día 1.')),
    me.pass ? h('a.pass-mini', { href: '#/temporada' }, h('span', `⭐ Pase: nivel ${me.pass.level}/${me.pass.levels}`),
      h('div.rank-bar', h('span', { style: { width: Math.round(100 * me.pass.xpInLevel / me.pass.xpPerLevel) + '%', background: 'var(--gold)' } })),
      me.pass.claimable ? h('span.tag.gold', `${me.pass.claimable} por recoger`) : h('span.small.muted', 'Ver premios')) : null,
    h('h3', 'Misiones'),
    h('ul.missions', d.missions.map((m, i) => h('li' + (m.claimed ? '.claimed' : m.done ? '.done' : ''),
      h('div.m-text', h('span', m.text), h('span.small.muted', `${Math.min(m.progress, m.n)}/${m.n}`)),
      h('div.m-bar', h('div', { style: { width: Math.round(100 * Math.min(1, m.progress / m.n)) + '%' } })),
      m.claimed ? h('span.tag', '✔') : m.done ? h('button.btn.gold.small', { onclick: e => busy(e.target, async () => {
        const r = await api(`/missions/${i}/claim`, { method: 'POST' }); toast(`+${r.reward} doblones`); SFX.coins(); reload();
      }) }, `Recoger ${m.reward} ●`) : h('span.small.reward', `${m.reward} ●`)))),
    h('p.small.muted', 'Cuentan las partidas online, contra bots y de torneo de 2 rondas o más.'));
}

// Cofres regalados: se abren cuando quieras (uno o todos los de un tipo).
function giftPanel(me, reload) {
  const gifts = me.gifts || [];
  if (!gifts.length) return null;
  const groups = {};
  for (const g of gifts) (groups[g.chestId] ||= []).push(g);
  const open = async (btn, body) => busy(btn, async () => {
    const r = await api('/gifts/open', { method: 'POST', body });
    const { openChests } = await import('./shop.js');
    await openChests(r.opened, me.collection || {});
    await reload();
  });
  return h('section.panel.gifts',
    h('h2', `🎁 Tienes ${gifts.length} cofre(s) de regalo`),
    h('div.gift-row', Object.entries(groups).map(([cid, list]) => h('div.gift-item',
      h('div.gift-art', { html: artImg(cid, { bg: false }) }),
      h('div', h('b', `${list[0].name}${list.length > 1 ? ` ×${list.length}` : ''}`),
        list.find(g => g.note) ? h('p.small', `«${list.find(g => g.note).note}»`) : null,
        list[0].from ? h('p.small.muted', `De: ${list[0].from}`) : null,
        h('div.row', h('button.btn.gold.small', { onclick: e => open(e.target, { ids: [list[0].id] }) }, 'Abrir'),
          list.length > 1 ? h('button.btn.small', { onclick: e => open(e.target, { chestId: cid }) }, `Abrir todos (${Math.min(list.length, 30)})`) : null))))));
}
