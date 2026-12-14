import { store, h, clear, on, api, toast, busy, request, avatarEl, confirmBox, respondInvite, timeLeft } from '../core.js';

export async function renderFriends(root) {
  const offs = [];
  const body = h('div');
  const draw = async () => {
    let fr;
    try { fr = await api('/friends'); } catch (e) { toast(e.message, 'error'); return; }
    const input = h('input', { placeholder: 'Nombre exacto del pirata', maxlength: 16, 'aria-label': 'Nombre del pirata' });
    clear(body).append(
      h('section.panel', h('h2', 'Añadir amigo'),
        h('form.row', { onsubmit: e => { e.preventDefault(); busy(e.target.querySelector('button'), async () => {
          const r = await api('/friends/request', { method: 'POST', body: { username: input.value } });
          toast(r.accepted ? '¡Ahora sois amigos!' : 'Solicitud enviada.'); draw();
        }); } }, input, h('button.btn.gold', { type: 'submit' }, 'Enviar solicitud')),
        h('p.muted.small', `Tu identificador es tu nombre de pirata: ${store.me.profile.username}. Solo se muestra tu nombre, avatar y si estás conectado.`)),
      h('section.panel', h('h2', 'Invitaciones a partida'),
        store.invites.length ? h('ul.friendlist', store.invites.map(inv => h('li', h('b', inv.from), h('span.muted.small', ` sala ${inv.code} · caduca en ${timeLeft(inv.expiresAt)}`),
          h('button.btn.small.gold', { onclick: () => respondInvite(inv, true) }, 'Aceptar'),
          h('button.btn.small', { onclick: async () => { await respondInvite(inv, false); draw(); } }, 'Rechazar'))))
          : h('p.muted', 'No tienes invitaciones pendientes.')),
      fr.incoming.length ? h('section.panel', h('h2', 'Solicitudes recibidas'), h('ul.friendlist', fr.incoming.map(p => h('li', avatarEl(p.avatar, 26), h('b.fname', p.username),
        h('button.btn.small.gold', { onclick: e => busy(e.target, async () => { await api('/friends/respond', { method: 'POST', body: { userId: p.id, accept: true } }); toast(`${p.username} es tu amigo.`); draw(); }) }, 'Aceptar'),
        h('button.btn.small', { onclick: e => busy(e.target, async () => { await api('/friends/respond', { method: 'POST', body: { userId: p.id, accept: false } }); draw(); }) }, 'Rechazar'))))) : null,
      fr.outgoing.length ? h('section.panel', h('h2', 'Solicitudes enviadas'), h('ul.friendlist', fr.outgoing.map(p => h('li', avatarEl(p.avatar, 26), h('span.fname', p.username), h('span.muted.small', 'Pendiente'))))) : null,
      h('section.panel', h('h2', `Amigos (${fr.friends.length})`),
        fr.friends.length ? h('ul.friendlist', fr.friends.map(f => h('li',
          h('span.dot' + (f.online ? '.on' : '')), avatarEl(f.avatar, 26), h('b.fname', f.username), h('span.muted.small', f.playing ? '⚔ Jugando' : f.online ? 'Conectado' : 'Desconectado'),
          f.playing ? h('a.btn.small.gold', { href: '#/ver/' + f.id, title: `Ver la partida de ${f.username}` }, '👁 Ver partida') : null,
          h('a.btn.small', { href: '#/mensajes/' + f.id, title: `Escribir a ${f.username}` }, '✉ Mensaje'),
          f.online ? h('button.btn.small.gold', { onclick: e => busy(e.target, async () => {
            const r = await request('invite:send', { userId: f.id });
            if (r.ok) { toast(`Invitación enviada. Sala ${r.code}.`); location.hash = '#/jugar'; } else toast(r.error, 'error');
          }) }, 'Invitar a partida') : null,
          h('button.btn.small.danger', { onclick: async e => {
            if (!(await confirmBox('Eliminar amigo', `¿Quitar a ${f.username} de tus amigos?`, 'Eliminar'))) return;
            busy(e.target, async () => { await api(`/friends/${f.id}`, { method: 'DELETE' }); draw(); });
          } }, 'Eliminar'))))
          : h('p.muted', 'Todavía no tienes amigos. Envía una solicitud con su nombre de pirata.')));
  };
  offs.push(on('friends', draw), on('invites', draw));
  clear(root).append(h('div.friends', h('h1.title.sm', 'Amigos'), body));
  await draw();
  return () => offs.forEach(f => f());
}
