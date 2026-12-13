import { store, h, clear, api, toast, busy, confirmBox, timeLeft, avatarEl } from '../core.js';
import { CARDS, CARD_BY_ID, HEROES, COSMETICS, RARITY_LABEL } from '/shared/cards.js';

const fmt = d => d ? new Date(d).toLocaleString('es-ES') : '—';

export async function renderAdmin(root) {
  if (!store.me?.profile?.isAdmin) {
    clear(root).append(h('div.panel', h('h2', 'Solo para administradores'), h('p.muted', 'Tu cuenta no tiene permisos de administración.')));
    return;
  }
  const body = h('div.admin');
  clear(root).append(h('h1.title.sm', 'Panel de administrador'), body);

  const overviewBox = h('section.panel');
  const usersBox = h('section.panel');
  const detailBox = h('section.panel.admin-detail', h('p.muted', 'Elige un jugador de la lista para ver y cambiar su cuenta.'));
  body.append(overviewBox, h('div.grid2', usersBox, detailBox));

  // ---------- Resumen, eventos y temporada ----------
  async function drawOverview() {
    const o = await api('/admin/overview');
    const c = o.counts;
    const evName = h('input', { placeholder: 'Nombre del evento', maxlength: 60 });
    const evDesc = h('input', { placeholder: 'Descripción (opcional)', maxlength: 200 });
    const evMult = h('input', { type: 'number', value: 2, min: 0.1, max: 10, step: 0.1, style: { width: '6rem' } });
    const evDays = h('input', { type: 'number', value: 3, min: 1, max: 365, style: { width: '6rem' } });
    clear(overviewBox).append(
      h('h2', 'Resumen'),
      h('div.admin-stats',
        [['Jugadores', c.users], ['Nuevos (24 h)', c.users_today], ['Conectados ahora', c.online], ['Partidas en curso', c.liveMatches],
         ['Buscando partida', c.queue], ['Partidas jugadas', c.matches], ['Partidas (24 h)', c.matches_today],
         ['Doblones en circulación', c.coins_total], ['Suspendidos', c.suspended]]
          .map(([k, v]) => h('div.stat-box.panel', h('div.muted.small', k), h('b.big', String(v))))),
      h('h3', `${o.season.name} · termina en ${timeLeft(o.season.endsAt)}`),
      h('button.btn.danger.small', { onclick: async e => {
        if (!(await confirmBox('Cerrar temporada', 'Se termina la temporada actual y empieza la siguiente ahora mismo. La clasificación vuelve a cero; las cartas y doblones NO se borran. ¿Continuar?', 'Cerrar temporada'))) return;
        busy(e.target, async () => { const r = await api('/admin/season/close', { method: 'POST' }); toast(`${r.closed} cerrada. Empieza ${r.next}.`); drawOverview(); });
      } }, 'Cerrar temporada y empezar la siguiente'),
      h('h3', 'Eventos y multiplicadores'),
      h('form.row.wrap', { onsubmit: e => { e.preventDefault(); busy(e.target.querySelector('button'), async () => {
        await api('/admin/events', { method: 'POST', body: { name: evName.value, description: evDesc.value, multiplier: Number(evMult.value), days: Number(evDays.value) } });
        toast('Evento creado. Ya está activo.'); drawOverview();
      }); } },
        evName, evDesc, h('label.inline', 'x', evMult), h('label.inline', 'días', evDays), h('button.btn.gold', { type: 'submit' }, 'Crear evento')),
      o.events.length ? h('ul.events', o.events.map(ev => h('li.event',
        h('b', ev.name), h('span.mult', `x${ev.multiplier}`),
        h('span.muted.small', ev.active ? ` · activo, termina en ${timeLeft(ev.ends_at)}` : ` · terminado el ${fmt(ev.ends_at)}`),
        ev.active ? h('button.btn.small.danger', { style: { marginLeft: '.5rem' }, onclick: e => busy(e.target, async () => {
          await api(`/admin/events/${ev.id}`, { method: 'DELETE' }); toast('Evento terminado.'); drawOverview();
        }) }, 'Terminar ya') : null))) : h('p.muted', 'No hay eventos.'));
  }

  // ---------- Lista de jugadores ----------
  const search = h('input.search', { type: 'search', placeholder: 'Buscar pirata por nombre…' });
  const list = h('ul.friendlist.admin-users');
  async function drawUsers() {
    const r = await api('/admin/users?q=' + encodeURIComponent(search.value));
    clear(list);
    if (!r.users.length) list.append(h('li.muted', 'Ningún jugador coincide.'));
    for (const u of r.users) {
      const suspended = u.suspended_until && new Date(u.suspended_until) > new Date();
      list.append(h('li', h('span.dot' + (u.online ? '.on' : '')), h('b.fname', u.username),
        suspended ? h('span.tag', { style: { background: '#8a2a20' } }, 'Suspendido') : null,
        h('span.muted.small', `${u.coins} ●`),
        h('button.btn.small', { onclick: () => drawDetail(u.id) }, 'Gestionar')));
    }
  }
  let t = null;
  search.addEventListener('input', () => { clearTimeout(t); t = setTimeout(drawUsers, 300); });
  usersBox.append(h('h2', 'Jugadores'), search, list);

  // ---------- Ficha de un jugador ----------
  async function drawDetail(id) {
    const d = await api(`/admin/users/${id}`);
    const u = d.user;
    const suspended = u.suspended_until && new Date(u.suspended_until) > new Date();
    const coinsIn = h('input', { type: 'number', value: 100, style: { width: '7rem' } });
    const cardSel = h('select', CARDS.map(c => h('option', { value: c.id }, `${c.name} (${RARITY_LABEL[c.rarity]})`)));
    const cardN = h('input', { type: 'number', value: 1, min: 1, max: 99, style: { width: '4.5rem' } });
    const items = [...HEROES.filter(x => !x.free).map(x => ({ id: x.id, name: 'Héroe: ' + x.name })), ...COSMETICS.filter(x => !x.free).map(x => ({ id: x.id, name: 'Cosmético: ' + x.name }))];
    const susDays = h('input', { type: 'number', value: 1, min: 0.04, step: 0.5, style: { width: '5rem' } });
    const susReason = h('input', { placeholder: 'Motivo (lo verá el jugador)', maxlength: 200 });
    const refresh = () => drawDetail(id);
    clear(detailBox).append(
      h('div.row.spread', h('h2', u.username), h('span.muted.small', u.online ? '● Conectado' : `Visto: ${fmt(u.last_seen_at)}`)),
      h('p.small.muted', `Cuenta creada: ${fmt(u.created_at)} · Victorias ${d.stats.wins} · Derrotas ${d.stats.losses} · Empates ${d.stats.draws}`),
      suspended ? h('p.warn', `Suspendido hasta ${fmt(u.suspended_until)}${u.suspend_reason ? ' · ' + u.suspend_reason : ''}`) : null,

      h('h3', `Doblones: ${u.coins} ●`),
      h('div.row.wrap', coinsIn,
        h('button.btn.small.gold', { onclick: e => busy(e.target, async () => { await api(`/admin/users/${id}/coins`, { method: 'POST', body: { amount: Number(coinsIn.value) } }); toast('Doblones añadidos.'); refresh(); }) }, 'Dar'),
        h('button.btn.small.danger', { onclick: e => busy(e.target, async () => { await api(`/admin/users/${id}/coins`, { method: 'POST', body: { amount: -Number(coinsIn.value) } }); toast('Doblones quitados.'); refresh(); }) }, 'Quitar')),

      h('h3', 'Cartas'),
      h('div.row.wrap', cardSel, cardN,
        h('button.btn.small.gold', { onclick: e => busy(e.target, async () => { await api(`/admin/users/${id}/cards`, { method: 'POST', body: { cardId: cardSel.value, amount: Number(cardN.value) } }); toast('Cartas añadidas.'); refresh(); }) }, 'Dar'),
        h('button.btn.small.danger', { onclick: e => busy(e.target, async () => { await api(`/admin/users/${id}/cards`, { method: 'POST', body: { cardId: cardSel.value, amount: -Number(cardN.value) } }); toast('Cartas quitadas.'); refresh(); }) }, 'Quitar')),
      h('p.small', Object.keys(d.collection).length ? Object.entries(d.collection).map(([cid, n]) => `${CARD_BY_ID[cid]?.name || cid} x${n}`).join(' · ') : 'Sin cartas.'),

      h('h3', 'Héroes y cosméticos'),
      h('ul.friendlist', items.map(it => {
        const has = d.owned.includes(it.id);
        return h('li', h('span.fname', it.name), h('span.small' + (has ? '.ok' : '.muted'), has ? 'Lo tiene' : 'No lo tiene'),
          h('button.btn.small' + (has ? '.danger' : '.gold'), { onclick: e => busy(e.target, async () => {
            await api(`/admin/users/${id}/items`, { method: 'POST', body: { itemId: it.id, give: !has } }); refresh();
          }) }, has ? 'Quitar' : 'Dar'));
      })),

      h('h3', 'Suspensión'),
      u.id === store.me.profile.id ? h('p.muted.small', 'Es tu propia cuenta: no se puede suspender.') : h('div',
        h('div.row.wrap', h('label.inline', 'Días', susDays), susReason,
          h('button.btn.small.danger', { onclick: async e => {
            if (!(await confirmBox('Suspender cuenta', `${u.username} no podrá entrar durante ${susDays.value} día(s). Si está jugando, perderá la partida. ¿Continuar?`, 'Suspender'))) return;
            busy(e.target, async () => { await api(`/admin/users/${id}/suspend`, { method: 'POST', body: { days: Number(susDays.value), reason: susReason.value } }); toast('Cuenta suspendida.'); refresh(); drawUsers(); });
          } }, 'Suspender')),
        suspended ? h('button.btn.small', { onclick: e => busy(e.target, async () => { await api(`/admin/users/${id}/suspend`, { method: 'POST', body: { days: 0 } }); toast('Suspensión levantada.'); refresh(); drawUsers(); }) }, 'Levantar suspensión') : null),

      h('h3', 'Últimos movimientos'),
      h('ul.history', d.ledger.map(l => h('li', h('span', `${l.amount > 0 ? '+' : ''}${l.amount} ● · ${l.reason}`), h('span.muted.small', ' · ' + fmt(l.created_at))))));
  }

  await Promise.all([drawOverview(), drawUsers()]);
}
