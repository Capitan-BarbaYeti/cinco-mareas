// Panel de administrador y herramientas de desarrollador (solo cuentas administradoras).
import { store, h, clear, api, toast, busy, confirmBox, timeLeft, avatarEl, modal } from '../core.js';
import { PIRATE_CATS } from '/shared/pirate.js';
import { GAME_CONFIG } from '/shared/config.js';
const chestSel = () => h('select', GAME_CONFIG.economy.chests.map(c => h('option', { value: c.id }, `${c.name} (${c.price} ●)`)));
import { CARDS, CARD_BY_ID, HEROES, COSMETICS, RARITY_LABEL, abilityText } from '/shared/cards.js';
import { resolveCombat } from '/shared/combat.js';
import { validateFormation } from '/shared/formation.js';
import { CREWS } from '/shared/bots.js';
import { startBotMatch } from '../offline.js';

const fmt = d => d ? new Date(d).toLocaleString('es-ES') : '—';
const dur = s => { const d = Math.floor(s / 86400), hh = Math.floor(s % 86400 / 3600), m = Math.floor(s % 3600 / 60); return (d ? d + ' d ' : '') + (hh ? hh + ' h ' : '') + m + ' min'; };
const num = (v, w = '6rem', extra = {}) => h('input', { type: 'number', value: v, style: { width: w }, ...extra });

const TABS = [
  ['resumen', 'Resumen'], ['torneos', 'Torneos'], ['jugadores', 'Jugadores'], ['directo', 'En directo'], ['denuncias', 'Denuncias'],
  ['stats', 'Estadísticas'], ['lab', 'Laboratorio'], ['pruebas', 'Pruebas'], ['registro', 'Registro y copias'],
];

export async function renderAdmin(root) {
  if (!store.me?.profile?.isAdmin) {
    clear(root).append(h('div.panel', h('h2', 'Solo para administradores'), h('p.muted', 'Tu cuenta no tiene permisos de administración.')));
    return;
  }
  let tab = sessionStorage.getItem('cm_admin_tab') || 'resumen';
  let timer = null;
  const body = h('div.admin');
  const tabs = h('div.tabs.admin-tabs', TABS.map(([k, label]) => h('button.tab' + (k === tab ? '.on' : ''), { onclick: () => show(k), 'data-tab': k }, label)));
  clear(root).append(h('h1.title.sm', '🛠 Panel de desarrollador'), tabs, body);

  async function show(k) {
    tab = k; try { sessionStorage.setItem('cm_admin_tab', k); } catch {}
    clearInterval(timer); timer = null;
    tabs.querySelectorAll('.tab').forEach(b => b.classList.toggle('on', b.dataset.tab === k));
    clear(body).append(h('div.spinner'));
    try { await VIEWS[k](body); }
    catch (e) { clear(body).append(h('div.panel.error-box', h('h2', 'Error'), h('p', e.message), h('button.btn', { onclick: () => show(k) }, 'Reintentar'))); }
  }

  // ============ RESUMEN ============
  async function viewTorneos(box) {
    const r = await api('/tournaments');
    const name = h('input', { placeholder: 'Nombre del torneo oficial', maxlength: 40 });
    const size = h('select', r.config.sizes.map(n => h('option', { value: n, selected: n === 16 }, `${n} piratas`)));
    const prize = num(500, '7rem', { min: 0, max: 100000 });
    const when = h('input', { type: 'datetime-local' });
    const STATUS = { open: 'Inscripciones', running: 'En juego', finished: 'Terminado', cancelled: 'Cancelado' };
    clear(box).append(
      h('section.panel',
        h('h2', '🏆 Crear torneo oficial'),
        h('p.small.muted', `Sale en la pantalla principal de todos. Entrada gratis. El premio lo pone el juego: ${Math.round(r.config.split[0] * 100)}% al campeón y el resto al subcampeón. Si llega la hora de inicio con menos de 2 apuntados, se cancela solo.`),
        h('div.row.wrap', name, size, h('label', 'Premio ', prize), h('label', 'Empieza ', when),
          h('button.btn.gold', { onclick: e => busy(e.target, async () => {
            const out = await api('/tournaments', { method: 'POST', body: { name: name.value, size: Number(size.value), prize: Number(prize.value) || 0, official: true, startsAt: when.value ? new Date(when.value).toISOString() : null } });
            toast('Torneo oficial creado.'); location.hash = '#/torneos/' + out.id;
          }) }, 'Crear oficial'))),
      h('section.panel',
        h('h2', `Todos los torneos (${r.tournaments.length})`),
        r.tournaments.length ? h('table.admin-table',
          h('thead', h('tr', ['Nombre', 'Tipo', 'Creador', 'Jugadores', 'Inscripción', 'Bote', 'Estado', ''].map(x => h('th', x)))),
          h('tbody', r.tournaments.map(t => h('tr',
            h('td', t.name), h('td', t.official ? 'OFICIAL' : t.visibility === 'friends' ? 'Amigos' : 'Público'), h('td', t.creator || '—'),
            h('td', `${t.players}/${t.size}`), h('td', String(t.entryFee)), h('td', String(t.pool)), h('td', STATUS[t.status]),
            h('td', h('a.btn.small', { href: '#/torneos/' + t.id }, 'Abrir')))))) : h('p.muted', 'No hay torneos.')));
  }

  async function viewResumen(box) {
    const o = await api('/admin/overview');
    const c = o.counts, sy = o.system;
    const annText = h('input', { placeholder: 'Texto del anuncio para todos los jugadores', maxlength: 300, value: o.announcement?.text || '' });
    const annHours = num(24, '5rem', { min: 1 });
    const mtMsg = h('input', { placeholder: 'Mensaje de mantenimiento', maxlength: 200, value: o.maintenance?.message || 'Estamos mejorando el barco. Volvemos enseguida.' });
    const giftN = num(100, '6rem', { min: 1, max: 10000 }), giftNote = h('input', { placeholder: 'Motivo (opcional)', maxlength: 100 });
    const evName = h('input', { placeholder: 'Nombre del evento', maxlength: 60 });
    const evDesc = h('input', { placeholder: 'Descripción (opcional)', maxlength: 200 });
    const evMult = num(2, '5rem', { min: 0.1, max: 10, step: 0.1 }), evDays = num(3, '5rem', { min: 1, max: 365 });
    const again = () => show('resumen');
    clear(box).append(
      h('section.panel',
        h('h2', '🌊 Marea de la semana'),
        h('p.small', o.tide ? `Ahora: ${o.tide.icon} ${o.tide.name} — ${o.tide.desc}` : 'Ahora: sin marea especial.'),
        h('p.small.muted', 'Por defecto cambia sola cada lunes al azar (sin repetir la anterior). Puedes fijar una o desactivarlas.'),
        (() => {
          const sel = h('select', h('option', { value: 'random', selected: o.tideMode === 'random' }, '🎲 Aleatoria cada semana'), h('option', { value: 'none', selected: o.tideMode === 'none' }, '— Sin marea'),
            ...o.tides.map(t => h('option', { value: t.id, selected: o.tideMode === t.id }, `${t.icon} Fijar: ${t.name}`)));
          return h('div.row.wrap', sel, h('button.btn.small.gold', { onclick: e => busy(e.target, async () => { const r = await api('/admin/tide', { method: 'POST', body: { mode: sel.value } }); toast(r.tide ? `Marea: ${r.tide.name}` : 'Sin marea.'); again(); }) }, 'Aplicar'));
        })()),
      h('section.panel.rank-repair',
        h('h2', '🛠 Reparar puntos de rango'),
        h('p.small.muted', 'Por un fallo, las partidas públicas no estaban dando puntos de rango. Esto recalcula la temporada actual a partir de todas las partidas públicas jugadas. Primero te enseña los cambios; no se aplica nada hasta que confirmes.'),
        h('button.btn.gold', { onclick: e => busy(e.target, async () => {
          const pv = await api('/admin/rank-repair');
          if (!pv.changes.length) return toast(`Todo cuadra (${pv.matches} partidas públicas revisadas).`);
          const ok = await modal(`Cambios en ${pv.season}`, h('div',
            h('p', `${pv.matches} partidas públicas revisadas. Estos ${pv.changes.length} jugador(es) cambiarían:`),
            h('table.admin-table', h('thead', h('tr', ['Jugador', 'Puntos ahora', 'Puntos corregidos', 'V/D/E corregidas'].map(x => h('th', x)))),
              h('tbody', pv.changes.map(c => h('tr', h('td', c.username), h('td', String(c.now.points)), h('td', h('b', String(c.fixed.points))), h('td', `${c.fixed.wins}/${c.fixed.losses}/${c.fixed.draws}`)))))),
            [{ label: 'Cancelar', value: null }, { label: 'Aplicar cambios', value: 'go', primary: true }]);
          if (ok !== 'go') return;
          const r = await api('/admin/rank-repair', { method: 'POST' });
          toast(`Puntos corregidos para ${r.changed} jugador(es).`);
        }) }, 'Ver cambios')),
      h('section.panel',
        h('h2', 'Resumen'),
        h('div.admin-stats',
          [['Jugadores', c.users], ['Nuevos (24 h)', c.users_today], ['Activos (24 h)', c.active_today], ['Activos (7 días)', c.active_week],
           ['Conectados ahora', c.online], ['Partidas en curso', c.liveMatches], ['Buscando partida', c.queue], ['Salas abiertas', sy.rooms],
           ['Partidas jugadas', c.matches], ['Partidas (24 h)', c.matches_today], ['Mensajes (24 h)', c.messages_today], ['Denuncias abiertas', c.reports_open],
           ['Doblones en circulación', c.coins_total], ['Suspendidos', c.suspended]]
            .map(([k, v]) => h('div.stat-box.panel', h('div.muted.small', k), h('b.big', String(v)))))),
      h('section.panel',
        h('h2', 'Servidor'),
        h('div.admin-stats.small-stats',
          [['Encendido desde hace', dur(sy.uptimeS)], ['Memoria', `${sy.memMB} MB (${sy.heapMB} MB JS)`], ['Base de datos', `${sy.dbMB} MB · ${sy.dbMs} ms`],
           ['Versión', sy.commit], ['Node', sy.node], ['Errores recientes', sy.errors]]
            .map(([k, v]) => h('div.stat-box.panel', h('div.muted.small', k), h('b', String(v))))),
        h('p.small.muted', 'Render apaga el servidor gratuito tras un rato sin visitas; al volver tarda unos 50 s en arrancar. Las partidas en curso se pierden si se reinicia, pero las cuentas no.')),
      h('section.panel',
        h('h2', '📢 Anuncio para todos'),
        o.announcement ? h('p.ok', `Activo: «${o.announcement.text}» · hasta ${fmt(o.announcement.until)}`) : h('p.muted.small', 'No hay ningún anuncio.'),
        h('div.row.wrap', annText, h('label.inline', 'horas', annHours),
          h('button.btn.gold.small', { onclick: e => busy(e.target, async () => { await api('/admin/announce', { method: 'POST', body: { text: annText.value, hours: Number(annHours.value) } }); toast('Anuncio publicado.'); again(); }) }, 'Publicar'),
          o.announcement ? h('button.btn.small.danger', { onclick: e => busy(e.target, async () => { await api('/admin/announce', { method: 'DELETE' }); toast('Anuncio quitado.'); again(); }) }, 'Quitar') : null),
        h('p.small.muted', 'Sale como franja arriba de la web y como aviso a quien esté conectado.')),
      h('section.panel',
        h('h2', '🔧 Modo mantenimiento'),
        h('p.small', o.maintenance ? h('b.warn', 'ACTIVADO: nadie puede empezar partidas nuevas (tú sí).') : 'Desactivado. Úsalo antes de actualizar el juego para que nadie empiece una partida que se vaya a cortar.'),
        h('div.row.wrap', mtMsg,
          o.maintenance
            ? h('button.btn.small.gold', { onclick: e => busy(e.target, async () => { await api('/admin/maintenance', { method: 'POST', body: { on: false } }); toast('Mantenimiento desactivado.'); again(); }) }, 'Desactivar')
            : h('button.btn.small.danger', { onclick: e => busy(e.target, async () => { await api('/admin/maintenance', { method: 'POST', body: { on: true, message: mtMsg.value } }); toast('Mantenimiento activado.'); again(); }) }, 'Activar'))),
      h('section.panel',
        h('h2', '🎁 Regalo de doblones a todos'),
        h('div.row.wrap', h('label.inline', 'Doblones', giftN), giftNote,
          h('button.btn.small.gold', { onclick: async e => {
            if (!(await confirmBox('Regalo a todos', `Todos los jugadores (no suspendidos) recibirán ${giftN.value} doblones. ¿Continuar?`, 'Regalar'))) return;
            busy(e.target, async () => { const r = await api('/admin/bulk/coins', { method: 'POST', body: { amount: Number(giftN.value), note: giftNote.value } }); toast(`Regalo enviado a ${r.players} jugadores.`); again(); });
          } }, 'Regalar'))),
      (() => {
        const sel = chestSel(), n = num(1, '4.5rem', { min: 1, max: 20 }), note = h('input', { placeholder: 'Mensaje (opcional)', maxlength: 100 });
        return h('section.panel',
          h('h2', '🎁 Regalo de cofres a todos'),
          h('p.small.muted', 'A cada jugador le aparece en Inicio para abrirlo cuando quiera.'),
          h('div.row.wrap', sel, h('label.inline', 'Cantidad', n), note,
            h('button.btn.small.gold', { onclick: async e => {
              if (!(await confirmBox('Cofres para todos', `Todos los jugadores (no suspendidos) recibirán ${n.value} × ${sel.selectedOptions[0].textContent}. ¿Continuar?`, 'Regalar'))) return;
              busy(e.target, async () => { const r = await api('/admin/bulk/chests', { method: 'POST', body: { chestId: sel.value, count: Number(n.value), note: note.value } }); toast(`Cofres enviados a ${r.players} jugadores.`); });
            } }, 'Regalar cofres')));
      })(),
      h('section.panel',
        h('h2', `Temporada: ${o.season.name}`), h('p.small.muted', `Termina en ${timeLeft(o.season.endsAt)}`),
        h('button.btn.danger.small', { onclick: async e => {
          if (!(await confirmBox('Cerrar temporada', 'Se termina la temporada actual y empieza la siguiente ahora mismo. La clasificación vuelve a cero; las cartas y doblones NO se borran. ¿Continuar?', 'Cerrar temporada'))) return;
          busy(e.target, async () => { const r = await api('/admin/season/close', { method: 'POST' }); toast(`${r.closed} cerrada. Empieza ${r.next}.`); again(); });
        } }, 'Cerrar temporada y empezar la siguiente'),
        h('h3', 'Eventos y multiplicadores'),
        h('form.row.wrap', { onsubmit: e => { e.preventDefault(); busy(e.target.querySelector('button'), async () => {
          await api('/admin/events', { method: 'POST', body: { name: evName.value, description: evDesc.value, multiplier: Number(evMult.value), days: Number(evDays.value) } });
          toast('Evento creado. Ya está activo.'); again();
        }); } },
          evName, evDesc, h('label.inline', 'x', evMult), h('label.inline', 'días', evDays), h('button.btn.gold', { type: 'submit' }, 'Crear evento')),
        o.events.length ? h('ul.events', o.events.map(ev => h('li.event',
          h('b', ev.name), h('span.mult', `x${ev.multiplier}`),
          h('span.muted.small', ev.active ? ` · activo, termina en ${timeLeft(ev.ends_at)}` : ` · terminado el ${fmt(ev.ends_at)}`),
          ev.active ? h('button.btn.small.danger', { style: { marginLeft: '.5rem' }, onclick: e => busy(e.target, async () => {
            await api(`/admin/events/${ev.id}`, { method: 'DELETE' }); toast('Evento terminado.'); again();
          }) }, 'Terminar ya') : null))) : h('p.muted', 'No hay eventos.')));
  }

  // ============ JUGADORES ============
  async function viewJugadores(box) {
    const search = h('input.search', { type: 'search', placeholder: 'Buscar pirata por nombre…' });
    const list = h('ul.friendlist.admin-users');
    const detailBox = h('section.panel.admin-detail', h('p.muted', 'Elige un jugador de la lista para ver y cambiar su cuenta.'));
    clear(box).append(h('div.grid2', h('section.panel', h('h2', 'Jugadores'), search, list), detailBox));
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

    async function drawDetail(id) {
      const [d, mh, dk] = await Promise.all([api(`/admin/users/${id}`), api(`/admin/users/${id}/matches`), api(`/admin/users/${id}/decks`)]);
      const u = d.user, isMe = u.id === store.me.profile.id;
      const suspended = u.suspended_until && new Date(u.suspended_until) > new Date();
      const muted = u.chat_muted_until && new Date(u.chat_muted_until) > new Date();
      const coinsIn = num(100, '7rem');
      const cardSel = h('select', CARDS.map(c => h('option', { value: c.id }, `${c.name} (${RARITY_LABEL[c.rarity]})`)));
      const cardN = num(1, '4.5rem', { min: 1, max: 99 });
      const items = [...PIRATE_CATS.flatMap(c => c.items.filter(i => i.price > 0 || i.unlockRank != null || i.pass).map(i => ({ id: `px:${c.id}:${i.id}`, name: `Pirata · ${c.label}: ${i.name}` }))), ...COSMETICS.filter(x => !x.free).map(x => ({ id: x.id, name: 'Cosmético: ' + x.name }))];
      const susDays = num(1, '5rem', { min: 0.04, step: 0.5 });
      const susReason = h('input', { placeholder: 'Motivo (lo verá el jugador)', maxlength: 200 });
      const newName = h('input', { value: u.username, maxlength: 16, style: { width: '10rem' } });
      const muteH = num(24, '5rem', { min: 1 });
      const noticeIn = h('input', { placeholder: 'Aviso privado (le sale en pantalla)', maxlength: 200 });
      const refresh = () => drawDetail(id);
      const post = (path, body, msg) => async e => busy(e.target, async () => { const r = await api(`/admin/users/${id}/${path}`, { method: 'POST', body }); if (msg) toast(typeof msg === 'function' ? msg(r) : msg); refresh(); });
      clear(detailBox).append(h('div',
        h('div.row.spread', h('div.row', avatarEl(u.avatar, 36), h('h2', u.username)), h('span.muted.small', u.online ? '● Conectado' : `Visto: ${fmt(u.last_seen_at)}`)),
        h('p.small.muted', `Id ${u.id} · Cuenta creada: ${fmt(u.created_at)} · ${u.google ? 'Entra con Google' : 'Entra con contraseña'} · Victorias ${d.stats.wins} · Derrotas ${d.stats.losses} · Empates ${d.stats.draws}`),
        suspended ? h('p.warn', `Suspendido hasta ${fmt(u.suspended_until)}${u.suspend_reason ? ' · ' + u.suspend_reason : ''}`) : null,
        muted ? h('p.warn', `Chat silenciado hasta ${fmt(u.chat_muted_until)}`) : null,
        h('div.row.wrap',
          isMe ? null : h('a.btn.small', { href: '#/mensajes/' + u.id }, '✉ Escribirle'),
          h('button.btn.small.gold', { onclick: post('all-cards', { qty: 2 }, 'Ahora tiene todas las cartas (x2).') }, 'Dar TODAS las cartas x2'),
          h('button.btn.small.gold', { onclick: post('all-items', {}, 'Ahora tiene todos los héroes y dorsos.') }, 'Dar todos los héroes y dorsos')),

        h('h3', `Doblones: ${u.coins} ●`),
        h('div.row.wrap', coinsIn,
          h('button.btn.small.gold', { onclick: e => busy(e.target, async () => { await api(`/admin/users/${id}/coins`, { method: 'POST', body: { amount: Number(coinsIn.value) } }); toast('Doblones añadidos.'); refresh(); }) }, 'Dar'),
          h('button.btn.small.danger', { onclick: e => busy(e.target, async () => { await api(`/admin/users/${id}/coins`, { method: 'POST', body: { amount: -Number(coinsIn.value) } }); toast('Doblones quitados.'); refresh(); }) }, 'Quitar')),

        (() => {
          const tv = num(u.trophies || 0, '6rem', { min: 0, max: 100000 });
          return h('div', h('h3', `🏆 Copas (arena ${u.arena || 1})`),
            h('div.row.wrap', tv,
              h('button.btn.small', { onclick: e => busy(e.target, async () => { const r = await api(`/admin/users/${id}/trophies`, { method: 'POST', body: { value: Number(tv.value) } }); toast(`Copas: ${r.trophies} · arena ${r.arena}`); }) }, 'Poner copas'),
              h('button.btn.small.danger', { onclick: async e => { if (!(await confirmBox('Reiniciar arenas', `¿Volver a ${u.username} a la arena 1 con ${tv.value} copas? Si vuelve a subir, recibirá otra vez los premios de cada arena.`, 'Reiniciar'))) return; busy(e.target, async () => { const r = await api(`/admin/users/${id}/trophies`, { method: 'POST', body: { value: Number(tv.value), resetArena: true } }); toast(`Copas: ${r.trophies} · arena ${r.arena}`); }); } }, 'Reiniciar arena')),
            h('p.small.muted', 'Subir copas da los premios de las arenas nuevas. No se puede bajar de la arena alcanzada salvo con «Reiniciar arena».'));
        })(),
        (() => {
          const sel = chestSel(), n = num(1, '4.5rem', { min: 1, max: 20 }), note = h('input', { placeholder: 'Mensaje (opcional)', maxlength: 100 });
          return h('div', h('h3', '🎁 Regalar cofres'),
            h('div.row.wrap', sel, n, note,
              h('button.btn.small.gold', { onclick: e => busy(e.target, async () => { const r = await api(`/admin/users/${id}/chests`, { method: 'POST', body: { chestId: sel.value, count: Number(n.value), note: note.value } }); toast(`${r.n} cofre(s) enviados a ${u.username}. Le llega un aviso.`); }) }, 'Enviar')));
        })(),
        h('h3', 'Cartas'),
        h('div.row.wrap', cardSel, cardN,
          h('button.btn.small.gold', { onclick: e => busy(e.target, async () => { await api(`/admin/users/${id}/cards`, { method: 'POST', body: { cardId: cardSel.value, amount: Number(cardN.value) } }); toast('Cartas añadidas.'); refresh(); }) }, 'Dar'),
          h('button.btn.small.danger', { onclick: e => busy(e.target, async () => { await api(`/admin/users/${id}/cards`, { method: 'POST', body: { cardId: cardSel.value, amount: -Number(cardN.value) } }); toast('Cartas quitadas.'); refresh(); }) }, 'Quitar')),
        h('p.small', Object.keys(d.collection).length ? Object.entries(d.collection).map(([cid, n]) => `${CARD_BY_ID[cid]?.name || cid} x${n}`).join(' · ') : 'Sin cartas.'),

        h('h3', 'Mazos'),
        dk.decks.length ? h('ul.history', dk.decks.map(x => h('li', h('b', x.name + (x.active ? ' (activo)' : '')), h('span.small.muted', ' · ' + x.cards.map(cid => CARD_BY_ID[cid]?.name || cid).join(', '))))) : h('p.muted.small', 'Sin mazos propios (usa el inicial).'),

        h('h3', 'Héroes y cosméticos'),
        h('ul.friendlist', items.map(it => {
          const has = d.owned.includes(it.id);
          return h('li', h('span.fname', it.name), h('span.small' + (has ? '.ok' : '.muted'), has ? 'Lo tiene' : 'No lo tiene'),
            h('button.btn.small' + (has ? '.danger' : '.gold'), { onclick: e => busy(e.target, async () => {
              await api(`/admin/users/${id}/items`, { method: 'POST', body: { itemId: it.id, give: !has } }); refresh();
            }) }, has ? 'Quitar' : 'Dar'));
        })),

        h('h3', 'Cuenta'),
        h('div.row.wrap', newName, h('button.btn.small', { onclick: e => busy(e.target, async () => { await api(`/admin/users/${id}/rename`, { method: 'POST', body: { username: newName.value } }); toast('Nombre cambiado.'); refresh(); drawUsers(); }) }, 'Cambiar nombre')),
        h('div.row.wrap', u.google ? h('span.small.muted', 'Entra con Google: no necesita contraseña.') :
          h('button.btn.small', { onclick: async e => {
            if (!(await confirmBox('Contraseña temporal', `Se creará una contraseña nueva para ${u.username} y se cerrarán sus sesiones. Tendrás que pasársela tú. ¿Continuar?`, 'Crear'))) return;
            busy(e.target, async () => { const r = await api(`/admin/users/${id}/password`, { method: 'POST', body: {} }); modal('Contraseña temporal', h('div', h('p', `Nombre: `, h('b', r.username)), h('p', 'Contraseña: ', h('code.big', r.password)), h('p.small.muted', 'Apúntala ahora: no se vuelve a mostrar. Dile que la cambie… (de momento no hay pantalla para cambiarla; puede usar esta).'))); });
          } }, 'Crear contraseña temporal')),
        h('div.row.wrap', noticeIn, h('button.btn.small', { onclick: e => busy(e.target, async () => { const r = await api(`/admin/users/${id}/notify`, { method: 'POST', body: { text: noticeIn.value } }); toast(r.online ? 'Aviso enviado.' : 'No está conectado: no le llegará.'); }) }, 'Enviar aviso')),

        h('h3', 'Moderación'),
        isMe ? h('p.muted.small', 'Es tu propia cuenta: no se puede suspender, silenciar ni echar.') : h('div',
          h('div.row.wrap', h('label.inline', 'Horas', muteH),
            h('button.btn.small.danger', { onclick: e => busy(e.target, async () => { await api(`/admin/users/${id}/mute`, { method: 'POST', body: { hours: Number(muteH.value) } }); toast('Chat silenciado.'); refresh(); }) }, 'Silenciar chat'),
            muted ? h('button.btn.small', { onclick: post('mute', { hours: 0 }, 'Chat reactivado.') }, 'Quitar silencio') : null,
            u.online ? h('button.btn.small.danger', { onclick: post('kick', {}, 'Desconectado.') }, 'Echar ahora') : null),
          h('div.row.wrap', h('label.inline', 'Días', susDays), susReason,
            h('button.btn.small.danger', { onclick: async e => {
              if (!(await confirmBox('Suspender cuenta', `${u.username} no podrá entrar durante ${susDays.value} día(s). Si está jugando, perderá la partida. ¿Continuar?`, 'Suspender'))) return;
              busy(e.target, async () => { await api(`/admin/users/${id}/suspend`, { method: 'POST', body: { days: Number(susDays.value), reason: susReason.value } }); toast('Cuenta suspendida.'); refresh(); drawUsers(); });
            } }, 'Suspender')),
          suspended ? h('button.btn.small', { onclick: e => busy(e.target, async () => { await api(`/admin/users/${id}/suspend`, { method: 'POST', body: { days: 0 } }); toast('Suspensión levantada.'); refresh(); drawUsers(); }) }, 'Levantar suspensión') : null),

        h('h3', 'Últimas partidas'),
        mh.matches.length ? h('ul.history', mh.matches.map(m => {
          const res = m.winner === null ? 'Empate' : m.winner === m.side ? 'Victoria' : 'Derrota';
          return h('li', h('b', res), h('span', ` vs ${m.opponent}`), h('span.muted.small', ` · ${m.rounds} rondas · ${m.reason || 'en curso'} · ${fmt(m.started_at)}`));
        })) : h('p.muted.small', 'Sin partidas.'),

        h('h3', 'Últimos movimientos'),
        h('ul.history', d.ledger.map(l => h('li', h('span', `${l.amount > 0 ? '+' : ''}${l.amount} ● · ${l.reason}`), h('span.muted.small', ' · ' + (l.detail?.action || l.detail?.item || '') + ' · ' + fmt(l.created_at)))))));
    }
    await drawUsers();
  }

  // ============ EN DIRECTO ============
  async function viewDirecto(box) {
    const draw = async () => {
      const r = await api('/admin/live');
      clear(box).append(
        h('section.panel', h('div.row.spread', h('h2', `Partidas en curso (${r.matches.length})`), h('span.small.muted', 'Se actualiza cada 5 s')),
          r.matches.length ? h('div.live-list', r.matches.map(m => h('div.live-match.panel',
            h('div.row.spread', h('b', `${m.players[0].username} vs ${m.players[1].username}`), h('span.small.muted', `${m.mode} · ronda ${m.round} · ${m.phase}`)),
            m.players.map(p => h('div.small', h('b', p.username), ` ❤ ${p.hp} · mano ${p.hand} · ${p.connected ? 'conectado' : '⚠ desconectado'}${p.confirmed ? ' · ✔ confirmado' : ''}`,
              h('div.live-board', p.board.map((l, i) => h('span.lb-lane', `${i + 1}: `, l.length ? l.map(u => `${CARD_BY_ID[u.cardId]?.name || u.cardId} (${u.atk}/${u.hp})`).join(' + ') : '—'))))),
            h('button.btn.small.danger', { onclick: async e => {
              if (!(await confirmBox('Terminar partida', 'La partida acabará en empate ahora mismo (cada uno recibe la recompensa de empate). ¿Continuar?', 'Terminar'))) return;
              busy(e.target, async () => { await api(`/admin/live/${m.id}/end`, { method: 'POST', body: {} }); toast('Partida terminada.'); draw(); });
            } }, 'Terminar en empate')))) : h('p.muted', 'No hay ninguna partida online ahora mismo. (Las de bots se juegan en el navegador y no salen aquí.)')),
        h('section.panel', h('h2', `Buscando partida (${r.queue.length})`),
          r.queue.length ? h('ul.history', r.queue.map(q => h('li', h('b', q.username || q.userId), h('span.muted.small', ` · desde hace ${Math.round((Date.now() - q.since) / 1000)} s`)))) : h('p.muted.small', 'Nadie en cola.')),
        h('section.panel', h('h2', `Salas privadas (${r.rooms.length})`),
          r.rooms.length ? h('ul.history', r.rooms.map(x => h('li', h('code', x.code), ' · ', x.members.join(', ')))) : h('p.muted.small', 'No hay salas.')));
    };
    await draw();
    timer = setInterval(() => { if (tab === 'directo') draw().catch(() => {}); }, 5000);
  }

  // ============ DENUNCIAS ============
  async function viewDenuncias(box) {
    const r = await api('/admin/reports');
    const again = () => show('denuncias');
    clear(box).append(h('section.panel', h('h2', 'Mensajes denunciados'),
      h('p.small.muted', 'Solo ves los mensajes que algún jugador ha denunciado. Los demás mensajes privados no se pueden leer desde aquí.'),
      r.reports.length ? h('ul.reports', r.reports.map(x => h('li.panel' + (x.resolved_at ? '.done' : ''),
        h('div.row.spread', h('b', `${x.from_name} → denunciado por ${x.reporter}`), h('span.small.muted', fmt(x.created_at))),
        h('blockquote', x.deleted ? h('i', '(borrado)') : x.body),
        x.reason ? h('p.small', 'Motivo: ', x.reason) : null,
        x.resolved_at ? h('p.small.ok', `Resuelta ${fmt(x.resolved_at)}`) : h('div.row.wrap',
          h('button.btn.small', { onclick: e => busy(e.target, async () => { await api(`/admin/reports/${x.id}/resolve`, { method: 'POST', body: {} }); toast('Marcada como revisada.'); again(); }) }, 'No pasa nada'),
          h('button.btn.small.danger', { onclick: e => busy(e.target, async () => { await api(`/admin/reports/${x.id}/resolve`, { method: 'POST', body: { deleteMessage: true } }); toast('Mensaje borrado.'); again(); }) }, 'Borrar mensaje'),
          h('button.btn.small.danger', { onclick: e => busy(e.target, async () => { await api(`/admin/reports/${x.id}/resolve`, { method: 'POST', body: { deleteMessage: true, muteHours: 24 } }); toast('Mensaje borrado y chat silenciado 24 h.'); again(); }) }, 'Borrar + silenciar 24 h'))))) : h('p.muted', 'No hay denuncias. 🎉')));
  }

  // ============ ESTADÍSTICAS ============
  async function viewStats(box) {
    const s = await api('/admin/stats');
    const bars = (rows, label) => {
      const max = Math.max(1, ...rows.map(r => r.n));
      return rows.length ? h('div.bars', rows.map(r => h('div.bar', { title: `${r.day || r.reason}: ${r.n}` },
        h('div.bar-fill', { style: { height: (r.n / max * 100) + '%' } }), h('span.bar-n', String(r.n)), h('span.bar-l', (r.day || r.reason || '').slice(5) || r.reason)))) : h('p.muted.small', `Sin datos de ${label}.`);
    };
    const sortSel = h('select', h('option', { value: 'copies' }, 'Ordenar por copias'), h('option', { value: 'inActiveDecks' }, 'Ordenar por uso en mazos'), h('option', { value: 'players' }, 'Ordenar por jugadores'));
    const tbody = h('tbody');
    const fill = () => {
      clear(tbody);
      [...s.cards].sort((a, b) => b[sortSel.value] - a[sortSel.value]).forEach(x => {
        const c = CARD_BY_ID[x.id];
        tbody.append(h('tr', h('td', c?.name || x.id), h('td', RARITY_LABEL[c?.rarity] || ''), h('td', String(c?.cost)), h('td', `${c?.atk}/${c?.hp}`), h('td', String(x.copies)), h('td', String(x.players)), h('td', String(x.inActiveDecks))));
      });
    };
    sortSel.onchange = fill;
    clear(box).append(
      h('div.grid2',
        h('section.panel', h('h2', 'Partidas por día (14 días)'), bars(s.byDay, 'partidas')),
        h('section.panel', h('h2', 'Registros por día (14 días)'), bars(s.signups, 'registros'))),
      h('div.grid2',
        h('section.panel', h('h2', 'Cómo acaban las partidas'), h('ul.history', s.reasons.map(r => h('li', h('b', r.reason || '—'), ` · ${r.n}`)))),
        h('section.panel', h('h2', 'Economía'),
          h('p', `Doblones en total: ${s.economy.total} · media por jugador: ${s.economy.avg} · el más rico: ${s.economy.max}`),
          h('h3', 'Movimientos (30 días)'), h('ul.history', s.spend.map(x => h('li', h('b', x.reason), ` · ${x.total > 0 ? '+' : ''}${x.total} ● en ${x.n} movimientos`))))),
      h('section.panel', h('div.row.spread', h('h2', 'Cartas'), sortSel),
        h('div.table-wrap', h('table.lb', h('thead', h('tr', ['Carta', 'Rareza', 'Coste', 'Atq/Vida', 'Copias', 'Jugadores', 'En mazos activos'].map(t => h('th', t)))), tbody))));
    fill();
  }

  // ============ LABORATORIO DE COMBATE ============
  async function viewLab(box) {
    const opts = () => [h('option', { value: '' }, '—'), ...[...CARDS].sort((a, b) => a.cost - b.cost || a.name.localeCompare(b.name)).map(c => h('option', { value: c.id }, `${c.cost}· ${c.name} ${c.atk}/${c.hp}${c.bff ? ' BFF' : ''}`))];
    const mk = () => Array.from({ length: 5 }, () => [h('select.lab-sel', opts()), h('select.lab-sel', opts())]);
    const sel = [mk(), mk()];
    const hp = [num(20, '4.5rem'), num(20, '4.5rem')];
    const out = h('div.lab-out');
    let state = null; // estado tras el último combate (para "Siguiente ronda")
    let n = 0;
    const unitOf = id => { const c = CARD_BY_ID[id]; return { uid: 'L' + (++n), cardId: id, name: c.name, atk: c.atk, hp: c.hp, maxHp: c.hp, bff: c.bff, abilities: c.abilities }; };
    const readSides = () => [0, 1].map(s => ({ heroHp: Number(hp[s].value), maxHp: Number(hp[s].value), lanes: sel[s].map(([f, b]) => [f.value, b.value].filter(Boolean).map(id => ({ ...unitOf(id), isNew: true }))) }));
    const names = {};
    const describe = e => {
      const nm = uid => names[uid] ? `${names[uid].name} (${names[uid].side ? 'B' : 'A'})` : uid;
      switch (e.t) {
        case 'lane': return `— Carril ${e.lane + 1} —`;
        case 'hit': return `${nm(e.src)} golpea a ${e.target === 'hero' ? 'héroe ' + (e.targetSide ? 'B' : 'A') : nm(e.target)}: −${e.dmg}${['mortar', 'broadside', 'cleave', 'pierce', 'execute', 'raid', 'grapeshot', 'dodged'].filter(k => e[k]).map(k => ' [' + k + ']').join('')}${e.step === 'ambush' ? ' [emboscada]' : ''}${e.step === 'double' ? ' [2º golpe]' : ''}`;
        case 'death': return `☠ ${nm(e.uid)} muere`;
        case 'buff': return `${nm(e.src)} da +${e.amount} ataque a ${nm(e.target)}`;
        case 'heal': return `${nm(e.src)} cura ${e.amount} a ${nm(e.target)}`;
        case 'deathblast': return `💥 Pólvora de ${nm(e.uid)}: −${e.dmg} al héroe`;
        case 'shift': return `${nm(e.uid)} pasa delante`;
        case 'grow': return `${nm(e.uid)} crece a ${e.atk} de ataque`;
        case 'regen': return `${nm(e.uid)} recupera ${e.amount}`;
        case 'ambush': return '¡Emboscada!';
        case 'lifesteal': return `${nm(e.uid)} se cura ${e.amount} (sed de sangre)`;
        case 'poisoned': return `${nm(e.uid)} queda envenenado (${e.amount})`;
        case 'poison': return `☣ veneno: ${nm(e.uid)} −${e.dmg}`;
        case 'thorns': return `${nm(e.src)} pincha a ${nm(e.target)}: −${e.dmg}`;
        case 'revive': return `💀 ${nm(e.uid)} resucita con 1 de vida`;
        case 'avenge': return `${nm(e.uid)} se venga: ${e.atk} de ataque`;
        case 'plunder': return `💰 botín: héroe ${e.side ? 'B' : 'A'} +${e.amount}`;
        case 'swap': return `🔀 ${nm(e.src)} da el cambiazo: ${nm(e.front)} pasa delante`;
        case 'intimidate': return `😠 ${nm(e.src)} intimida a ${nm(e.target)} (−${e.amount})`;
        case 'netted': return `🕸 ${nm(e.uid)} atrapado en la red`;
        case 'stunned': return `🕸 ${nm(e.uid)} no ataca (red)`;
        case 'frenzy': return `🔥 ${nm(e.uid)} frenesí: ${e.atk} de ataque`;
        case 'legacy': return `📜 ${nm(e.uid)} hereda +${e.amount}`;
        case 'summon': names[e.unit.uid] = { name: 'Esqueleto', side: e.side }; return `💀 se levanta un Esqueleto ${e.unit.atk}/${e.unit.hp}`;
        case 'transform': names[e.unit.uid] = { name: CARD_BY_ID[e.unit.cardId].name, side: e.side }; return `🎁 el barril se convierte en ${CARD_BY_ID[e.unit.cardId].name}`;
        case 'leech': return `🩸 héroe ${e.side ? 'B' : 'A'} +${e.amount} (vampiro)`;
        case 'landing': return `⚓ desembarco de ${nm(e.uid)}: −${e.dmg} al héroe`;
        case 'tavern': return `🍺 ${nm(e.src)} cura ${e.amount} a ${nm(e.uid)}`;
        case 'end': return `Fin: héroe A ${e.heroHp[0]} · héroe B ${e.heroHp[1]}`;
        default: return JSON.stringify(e);
      }
    };
    const run = (sides) => {
      for (let s = 0; s < 2; s++) {
        const v = validateFormation(sides[s].lanes);
        if (!v.ok) { toast(`Bando ${s ? 'B' : 'A'}: ${v.reason}`, 'error'); return; }
        for (const l of sides[s].lanes) for (const u of l) names[u.uid] = { name: CARD_BY_ID[u.cardId].name, side: s };
      }
      const r = resolveCombat(sides);
      state = r.sides.map((x, i) => ({ heroHp: x.heroHp, maxHp: sides[i].maxHp, lanes: x.lanes }));
      clear(out).append(
        h('div.grid2',
          h('div', h('h3', 'Desarrollo'), h('ol.lab-log', r.events.map(e => h('li' + (e.t === 'lane' ? '.lg-lane' : e.t === 'death' ? '.death' : ''), describe(e))))),
          h('div', h('h3', 'Cómo queda'),
            [0, 1].map(s => h('div.panel.lab-side', h('b', `Bando ${s ? 'B' : 'A'}: héroe ${state[s].heroHp}`),
              h('ul.history', state[s].lanes.map((l, i) => h('li', `Carril ${i + 1}: `, l.length ? l.map(u => `${CARD_BY_ID[u.cardId].name} ${u.atk}/${u.hp}${u.poison ? ' ☣' + u.poison : ''}${u.revived ? ' 💀' : ''}`).join(' + ') : '—'))))),
            h('button.btn.small.gold', { onclick: () => run(state.map(x => ({ ...x, lanes: x.lanes.map(l => l.map(u => ({ ...u }))) }))) }, 'Siguiente ronda (sin cartas nuevas)'))));
    };
    const randomize = () => {
      for (let s = 0; s < 2; s++) for (let L = 0; L < 5; L++) {
        const a = CARDS[Math.floor(Math.random() * CARDS.length)], b = CARDS[Math.floor(Math.random() * CARDS.length)];
        sel[s][L][0].value = Math.random() < .8 ? a.id : '';
        sel[s][L][1].value = sel[s][L][0].value && (a.bff || b.bff) && Math.random() < .5 ? b.id : '';
      }
    };
    const grid = s => h('div.lab-board', h('div.row', h('b', `Bando ${s ? 'B (arriba / rival)' : 'A (tú)'}`), h('label.inline', 'Vida héroe', hp[s])),
      h('div.lab-lanes', sel[s].map((pair, L) => h('div.lab-lane', h('span.small.muted', `Carril ${L + 1}`), h('span.small', 'Delante'), pair[0], h('span.small', 'Detrás'), pair[1]))));
    const catalog = h('details', h('summary', 'Catálogo técnico de cartas (ids, estadísticas y habilidades)'),
      h('div.table-wrap', h('table.lb', h('thead', h('tr', ['id', 'Nombre', 'Rareza', 'Coste', 'Atq', 'Vida', 'BFF', 'Habilidades'].map(t => h('th', t)))),
        h('tbody', CARDS.map(c => h('tr', h('td', h('code', c.id)), h('td', c.name), h('td', RARITY_LABEL[c.rarity]), h('td', String(c.cost)), h('td', String(c.atk)), h('td', String(c.hp)), h('td', c.bff ? 'Sí' : ''), h('td.small', c.abilities.map(abilityText).join(' · ') || '—')))))),
      h('button.btn.small', { onclick: () => { const blob = new Blob([JSON.stringify(CARDS, null, 2)], { type: 'application/json' }); const a = h('a', { href: URL.createObjectURL(blob), download: 'cartas.json' }); a.click(); } }, 'Descargar cartas.json'));
    clear(box).append(h('section.panel',
      h('h2', '🧪 Laboratorio de combate'),
      h('p.small.muted', 'Pon cartas en cada carril y mira exactamente qué pasaría en el combate, con el mismo motor que usa el servidor. No afecta a nada ni a nadie.'),
      grid(1), grid(0),
      h('div.row.wrap',
        h('button.btn.gold', { onclick: () => run(readSides()) }, '⚔ Combatir'),
        h('button.btn', { onclick: randomize }, '🎲 Al azar'),
        h('button.btn', { onclick: () => { sel.flat(2).forEach(x => { x.value = ''; }); clear(out); } }, 'Vaciar')),
      out), h('section.panel', catalog));
  }

  // ============ PRUEBAS ============
  async function viewPruebas(box) {
    const crew = h('select', CREWS.map(c => h('option', { value: c.id }, `${'★'.repeat(c.stars)} ${c.name}`)));
    const myHp = num(20, '5rem', { min: 1 }), botHp = num(0, '5rem', { min: 0 });
    const energy = num(0, '4.5rem', { min: 0, max: 30 }), handSize = num(0, '4.5rem', { min: 0, max: 8 });
    const all = h('input', { type: 'checkbox', checked: true }), passive = h('input', { type: 'checkbox' }), reveal = h('input', { type: 'checkbox', checked: true });
    const me = store.me.profile;
    const puppet = h('input', { type: 'checkbox' });
    // Selector de cartas concretas que se roban primero (puede repetir cartas).
    const pickList = title => {
      const list = [], chips = h('div.chips');
      const sel = h('select', h('option', { value: '' }, '— elegir carta —'),
        [...CARDS].sort((a, b) => a.cost - b.cost || a.name.localeCompare(b.name)).map(c => h('option', { value: c.id }, `${c.cost}⚡ ${c.name} (${c.atk}/${c.hp})`)));
      const draw = () => clear(chips).append(...(list.length ? list.map((id, i) => h('span.chip', { title: 'Quitar', onclick: () => { list.splice(i, 1); draw(); } }, `${CARD_BY_ID[id].name} ✕`)) : [h('span.muted.small', 'Ninguna: mano al azar')]));
      sel.onchange = () => { if (sel.value && list.length < 10) list.push(sel.value); else if (list.length >= 10) toast('Máximo 10 cartas.', 'error'); sel.value = ''; draw(); };
      draw();
      return { list, el: h('div.picklist', h('b', title), sel, chips) };
    };
    const myPick = pickList('Tu mano inicial'), botPick = pickList('Mano inicial del rival');
    const puppetBox = h('div.grid2', { hidden: true }, myPick.el, botPick.el);
    puppet.onchange = () => { puppetBox.hidden = !puppet.checked; if (puppet.checked) { passive.checked = false; reveal.checked = false; } };
    clear(box).append(
      h('section.panel',
        h('h2', '🧭 Partida de prueba contra un bot'),
        h('p.small.muted', 'Igual que el modo sin conexión, pero con trucos para probar cartas. No da recompensas.'),
        h('div.grid2',
          h('div', h('label', 'Tripulación', crew),
            h('label', 'Tu vida', myHp), h('label', 'Vida del bot (0 = la normal)', botHp)),
          h('div', h('label', 'Energía fija cada ronda (0 = normal)', energy), h('label', 'Cartas en la mano al empezar (0 = normal)', handSize),
            h('label.check', all, ' Mazo con TODAS las cartas (una de cada)'),
            h('label.check', reveal, ' Ver la mano del bot'),
            h('label.check', passive, ' Bot pasivo (no coloca cartas)'))),
        h('label.check', puppet, ' 🎭 Yo coloco las cartas de los dos (tú y el rival)'),
        h('p.small.muted', 'Primero colocas tus cartas y confirmas; luego la pantalla pasa al lado del rival (con borde rojo) y colocas las suyas. Las cartas elegidas se roban primero; si eliges más de las que caben, la mano inicial se agranda (hasta 10). Con «TODAS las cartas», el rival también tiene una de cada.'),
        puppetBox,
        h('button.btn.gold.big', { onclick: () => startBotMatch(crew.value, {
          myHp: Number(myHp.value) || null, botHp: Number(botHp.value) || null, energy: Number(energy.value) || null, handSize: Number(handSize.value) || null,
          allCards: all.checked, passiveBot: passive.checked && !puppet.checked, revealBot: reveal.checked,
          puppet: puppet.checked, myTop: puppet.checked && myPick.list.length ? [...myPick.list] : null, botTop: puppet.checked && botPick.list.length ? [...botPick.list] : null,
        }) }, 'Zarpar')),
      h('section.panel',
        h('h2', '⚡ Atajos para tu cuenta'),
        h('div.row.wrap',
          h('button.btn.small.gold', { onclick: e => busy(e.target, async () => { await api(`/admin/users/${me.id}/coins`, { method: 'POST', body: { amount: 10000 } }); toast('+10.000 doblones.'); }) }, '+10.000 doblones'),
          h('button.btn.small.gold', { onclick: e => busy(e.target, async () => { await api(`/admin/users/${me.id}/all-cards`, { method: 'POST', body: { qty: 2 } }); toast('Tienes todas las cartas x2.'); }) }, 'Todas las cartas x2'),
          h('button.btn.small.gold', { onclick: e => busy(e.target, async () => { await api(`/admin/users/${me.id}/all-items`, { method: 'POST', body: {} }); toast('Tienes todos los héroes y dorsos.'); }) }, 'Todos los héroes y dorsos'),
          h('a.btn.small', { href: '/reglas.html', target: '_blank' }, 'Ver reglas'))),
      h('section.panel',
        h('h2', 'Comprobaciones rápidas'),
        h('div.row.wrap',
          h('button.btn.small', { onclick: async () => { const t0 = performance.now(); await api('/health'); toast(`Ping al servidor: ${Math.round(performance.now() - t0)} ms`); } }, 'Medir ping'),
          h('button.btn.small', { onclick: () => toast(`Pantalla ${innerWidth}×${innerHeight} · ${devicePixelRatio}x · ${navigator.userAgent.includes('Mobile') ? 'móvil' : 'ordenador'}`) }, 'Mi pantalla'),
          h('button.btn.small', { onclick: () => { try { localStorage.removeItem('cm_anim'); localStorage.removeItem('cm_mute'); localStorage.removeItem('cm_vol'); sessionStorage.clear(); } catch {} toast('Preferencias locales borradas.'); } }, 'Borrar preferencias locales'))),
      h('section.panel', h('h2', 'Configuración del juego (solo lectura)'), h('pre.config', JSON.stringify(GAME_CONFIG, null, 2))));
  }

  // ============ REGISTRO Y COPIAS ============
  async function viewRegistro(box) {
    const r = await api('/admin/logs');
    clear(box).append(
      h('section.panel',
        h('h2', '💾 Copia de seguridad'),
        h('p.small', 'Descarga un archivo con el progreso de todos los jugadores (nombres, doblones, cartas, objetos, mazos y temporadas). No incluye contraseñas ni correos.'),
        h('button.btn.gold', { onclick: e => busy(e.target, async () => {
          const res = await fetch('/api/admin/export', { headers: { Authorization: 'Bearer ' + store.token } });
          if (!res.ok) throw new Error('No se pudo descargar la copia.');
          const blob = await res.blob();
          const a = h('a', { href: URL.createObjectURL(blob), download: `cinco-mareas-copia-${new Date().toISOString().slice(0, 10)}.json` });
          document.body.append(a); a.click(); a.remove();
          toast('Copia descargada.');
        }) }, 'Descargar copia')),
      h('section.panel',
        h('div.row.spread', h('h2', `Errores y avisos del servidor (${r.server.length})`),
          h('button.btn.small', { onclick: e => busy(e.target, async () => { await api('/admin/logs', { method: 'DELETE' }); toast('Registro vaciado.'); show('registro'); }) }, 'Vaciar')),
        h('p.small.muted', 'Se guardan los últimos 200 desde el último arranque del servidor.'),
        r.server.length ? h('ul.devlog', r.server.map(x => h('li.' + x.level, h('span.muted.small', fmt(x.t) + ' '), h('pre', x.text)))) : h('p.ok', 'Sin errores. 👌')),
      h('section.panel',
        h('h2', 'Lo que ha hecho el administrador'),
        r.admin.length ? h('ul.history', r.admin.map(x => h('li', h('b', x.action), h('span.muted.small', ` · ${x.admin_name} · ${fmt(x.created_at)}`),
          x.detail?.body ? h('span.small', ' · ' + JSON.stringify(x.detail.body).slice(0, 140)) : null))) : h('p.muted.small', 'Nada todavía.')));
  }

  const VIEWS = { resumen: viewResumen, torneos: viewTorneos, jugadores: viewJugadores, directo: viewDirecto, denuncias: viewDenuncias, stats: viewStats, lab: viewLab, pruebas: viewPruebas, registro: viewRegistro };
  await show(tab);
  return () => clearInterval(timer);
}
