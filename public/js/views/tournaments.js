// Torneos: lista, crear, apuntarse y cuadro de eliminatoria.
import { store, h, clear, on, api, toast, busy, confirmBox, timeLeft, avatarEl } from '../core.js';

const put = (el, ...kids) => clear(el).append(...kids.filter(Boolean));
const STATUS = { open: 'Inscripciones abiertas', running: 'En juego', finished: 'Terminado', cancelled: 'Cancelado' };
const coins = n => `${n} ●`;

export async function renderTournaments(root) {
  const id = Number(location.hash.split('/')[2]) || null;
  const offs = [];
  const box = h('div.tournaments');
  clear(root).append(h('h1.title.sm', '🏆 Torneos'), box);
  const reload = () => (id ? drawDetail(id) : drawList()).catch(e => { put(box, h('div.panel', h('p.warn', e.message), h('a.btn', { href: '#/torneos' }, 'Volver'))); });
  offs.push(on('tournament:update', d => { if (!id || !d?.id || d.id === id) reload(); }));
  await reload();
  const t = setInterval(() => { if (id) reload(); }, 20000);
  return () => { offs.forEach(f => f()); clearInterval(t); };

  // ---------------- LISTA ----------------
  async function drawList() {
    const r = await api('/tournaments');
    const cfg = r.config;
    const official = r.tournaments.filter(t => t.official && ['open', 'running'].includes(t.status));
    const mine = r.tournaments.filter(t => !t.official && (t.joined || t.creatorId === store.me.profile.id) && ['open', 'running'].includes(t.status));
    const open = r.tournaments.filter(t => !t.official && !t.joined && t.creatorId !== store.me.profile.id && t.status === 'open');
    const past = r.tournaments.filter(t => ['finished', 'cancelled'].includes(t.status));
    const card = t => h('a.tcard' + (t.official ? '.official' : '') + '.st-' + t.status, { href: '#/torneos/' + t.id },
      h('div.tc-top', h('b.tc-name', t.official ? '🏆 ' + t.name : t.name), h('span.tc-badge', t.official ? 'OFICIAL' : t.visibility === 'friends' ? 'Amigos' : 'Público')),
      h('div.tc-meta',
        h('span', `👥 ${t.players}/${t.size}`),
        h('span', t.entryFee ? `🎟 ${coins(t.entryFee)}` : '🎟 Gratis'),
        h('span.tc-pool', t.pool ? `💰 Bote ${coins(t.pool)}` : '💰 Sin premio')),
      h('div.small.muted', STATUS[t.status] + (t.status === 'open' && t.startsAt ? ` · empieza en ${timeLeft(t.startsAt)}` : '') + (t.creator && !t.official ? ` · de ${t.creator}` : '') + (t.joined ? ' · ✔ apuntado' : '')));
    const section = (title, list, empty) => h('section.panel', h('h2', title), list.length ? h('div.tgrid', list.map(card)) : h('p.muted', empty));

    // formulario de creación
    const name = h('input', { placeholder: 'Nombre del torneo', maxlength: 40 });
    const size = h('select', cfg.sizes.map(n => h('option', { value: n, selected: n === 8 }, `${n} piratas`)));
    const vis = h('select', h('option', { value: 'public' }, 'Público (cualquiera puede apuntarse)'), h('option', { value: 'friends' }, 'Solo mis amigos'));
    const fee = h('input', { type: 'number', min: 0, max: cfg.maxEntryFee, value: 0, style: { width: '7rem' } });
    const prize = h('input', { type: 'number', min: 0, max: cfg.maxCreatorPrize, value: 0, style: { width: '7rem' } });
    const when = h('input', { type: 'datetime-local' });
    const isAdmin = !!store.me.profile.isAdmin;
    const off = h('input', { type: 'checkbox' });
    const prev = h('p.small');
    const upd = () => {
      const n = Number(size.value), f = Number(fee.value) || 0, pz = Number(prize.value) || 0;
      prev.textContent = off.checked
        ? `Oficial: entrada gratis. El juego pone ${pz} doblones de premio (${Math.floor(pz * cfg.split[0])} al campeón, ${pz - Math.floor(pz * cfg.split[0])} al subcampeón).`
        : `Si se llena, el bote será ${pz + f * n} doblones: ${Math.floor((pz + f * n) * cfg.split[0])} para el campeón y el resto para el subcampeón.${pz ? ` Los ${pz} del premio salen de tu bolsillo ahora (te los devolvemos si se cancela).` : ''}`;
      fee.disabled = off.checked; vis.disabled = off.checked;
      prize.max = off.checked ? 100000 : cfg.maxCreatorPrize;
    };
    [size, fee, prize, off].forEach(x => x.addEventListener('input', upd)); upd();
    const createForm = h('section.panel.tcreate',
      h('h2', '⚓ Crear torneo'),
      h('div.tform', ...[
        h('label', 'Nombre', name), h('label', 'Tamaño', size),
        h('label', 'Quién puede entrar', vis),
        h('label', 'Inscripción (doblones por jugador)', fee),
        h('label', 'Premio de tu bolsillo (doblones)', prize),
        h('label', 'Empieza automáticamente (opcional)', when),
        isAdmin ? h('label.check', off, ' 🏆 Torneo OFICIAL (sale en la pantalla principal, entrada gratis, premio del juego)') : null].filter(Boolean)),
      prev,
      h('p.small.muted', `Eliminatoria directa. Empieza cuando se llena, cuando lo decidas tú, o a la hora elegida (si hay al menos 2). Cada ronda hay ${cfg.roundMinutes} minutos para jugar; si tu rival no aparece, ganas tú. Las partidas de torneo no dan doblones ni puntos de rango: solo cuenta el bote final.`),
      h('button.btn.gold', { onclick: e => busy(e.target, async () => {
        const body = { name: name.value, size: Number(size.value), visibility: vis.value, entryFee: Number(fee.value) || 0, prize: Number(prize.value) || 0,
          startsAt: when.value ? new Date(when.value).toISOString() : null, official: off.checked };
        if (body.prize && !body.official && !(await confirmBox('Poner premio', `Se te descontarán ${body.prize} doblones ahora para el premio. ¿Continuar?`, 'Crear torneo'))) return;
        const r2 = await api('/tournaments', { method: 'POST', body });
        toast('¡Torneo creado!'); location.hash = '#/torneos/' + r2.id;
      }) }, 'Crear torneo'));

    const codeIn = h('input', { placeholder: 'Código', maxlength: 6, style: { width: '7rem', textTransform: 'uppercase' } });
    put(box, 
      section('🏆 Torneos oficiales', official, 'Ahora mismo no hay torneos oficiales. ¡Atento a la pantalla principal!'),
      mine.length ? section('Mis torneos', mine, '') : null,
      h('section.panel', h('div.row.spread', h('h2', 'Torneos abiertos'),
        h('form.row', { onsubmit: async e => { e.preventDefault(); try { const r2 = await api('/tournaments/code/' + encodeURIComponent(codeIn.value.trim())); location.hash = '#/torneos/' + r2.id; } catch (er) { toast(er.message, 'error'); } } },
          codeIn, h('button.btn.small', { type: 'submit' }, 'Buscar por código'))),
        open.length ? h('div.tgrid', open.map(card)) : h('p.muted', 'No hay torneos abiertos. ¡Crea el tuyo!')),
      createForm,
      past.length ? h('section.panel', h('details', h('summary', `Terminados recientemente (${past.length})`), h('div.tgrid', past.map(card)))) : null);
  }

  // ---------------- DETALLE ----------------
  async function drawDetail(tid) {
    const { tournament: t } = await api('/tournaments/' + tid);
    const meId = store.me.profile.id;
    const myMatch = t.status === 'running' ? (t.rounds[t.round - 1]?.matches || []).find(m => (m.p0 === meId || m.p1 === meId) && m.status !== 'done') : null;
    const act = (path, msg, conf) => e => busy(e.target, async () => {
      if (conf && !(await confirmBox(conf[0], conf[1], conf[2]))) return;
      await api(`/tournaments/${t.id}/${path}`, { method: 'POST', body: {} }); if (msg) toast(msg); await drawDetail(tid);
    });
    const actions = h('div.row.wrap');
    if (t.status === 'open') {
      if (!t.joined) actions.append(h('button.btn.gold.big', { onclick: act('join', '¡Apuntado!', t.entryFee ? ['Apuntarse', `La inscripción cuesta ${t.entryFee} doblones. Te los devolvemos si te sales antes de empezar o si se cancela.`, 'Pagar y apuntarme'] : null) }, t.entryFee ? `Apuntarme (${coins(t.entryFee)})` : 'Apuntarme gratis'));
      else actions.append(h('button.btn', { onclick: act('leave', 'Te has salido.') }, 'Salirme' + (t.entryFee ? ' (te devolvemos la inscripción)' : '')));
      if (t.canManage) actions.append(h('button.btn.gold', { disabled: t.players.length < 2, onclick: act('start', '¡Empieza el torneo!', ['Empezar ya', `Empezará con ${t.players.length} piratas; los huecos pasan ronda directamente.`, 'Empezar']) }, 'Empezar ya'));
      if (t.canManage && !t.official) actions.append(h('button.btn.small', { onclick: e => busy(e.target, async () => { const r = await api(`/tournaments/${t.id}/invite`, { method: 'POST' }); toast(`Invitación enviada a ${r.sent} amigo(s).`); }) }, '📣 Invitar a mis amigos'));
    }
    if (t.canManage && ['open', 'running'].includes(t.status)) actions.append(h('button.btn.small.danger', { onclick: act('cancel', 'Torneo cancelado.', ['Cancelar torneo', 'Se devolverán las inscripciones y el premio. ¿Seguro?', 'Cancelar torneo']) }, 'Cancelar torneo'));

    let myBox = null;
    if (myMatch) {
      const side = myMatch.p0 === meId ? 0 : 1, rival = side ? myMatch.n0 : myMatch.n1;
      const imReady = side ? myMatch.ready1 : myMatch.ready0, rivalReady = side ? myMatch.ready0 : myMatch.ready1;
      myBox = h('section.panel.my-tmatch',
        h('h2', `⚔ Tu partida: contra ${rival || '—'}`),
        myMatch.status === 'playing'
          ? h('div', h('p', '¡La partida está en marcha!'), h('a.btn.gold.big', { href: '#/partida' }, 'Ir a la partida'))
          : h('div',
            h('p', imReady ? (rivalReady ? 'Empezando…' : `Estás listo. Esperando a ${rival}…`) : (rivalReady ? `¡${rival} ya está esperando!` : 'Cuando estés listo, pulsa el botón. Empieza en cuanto los dos lo estéis.')),
            myMatch.deadline ? h('p.small.muted', `Tiempo para jugar esta ronda: ${timeLeft(myMatch.deadline)}. Si se acaba, gana quien estuviera listo.`) : null,
            imReady ? null : h('button.btn.gold.huge', { onclick: e => busy(e.target, async () => { const r = await api(`/tournaments/${t.id}/ready`, { method: 'POST' }); toast(r.waiting ? 'Listo. Esperando a tu rival…' : '¡A luchar!'); await drawDetail(tid); }) }, '⚔ Jugar mi partida')));
    }

    const pool = t.status === 'finished' && t.payout ? t.payout.pool : (t.prize + t.entryFee * t.players.length);
    const bracket = t.rounds.length ? h('div.bracket', t.rounds.map(r => h('div.bcol', h('h3', r.name), r.matches.map(m => {
      const pl = (pid, name, ready) => h('div.bp' + (m.winner && m.winner === pid ? '.win' : m.winner && pid ? '.lose' : '') + (pid === meId ? '.me' : ''),
        h('span', name || (pid ? '?' : '— descanso —')), m.status === 'pending' && ready ? h('span.small', ' ✔') : null);
      return h('div.bmatch.st-' + m.status, pl(m.p0, m.n0, m.ready0), pl(m.p1, m.n1, m.ready1),
        m.status === 'playing' ? h('div.small.live', '● jugando') : m.note ? h('div.small.muted', m.note) : null);
    })))) : null;

    put(box, 
      h('a.btn.small', { href: '#/torneos' }, '← Todos los torneos'),
      h('section.panel.tdetail' + (t.official ? '.official' : ''),
        h('div.row.spread', h('h2', (t.official ? '🏆 ' : '') + t.name), h('span.tc-badge', t.official ? 'OFICIAL' : t.visibility === 'friends' ? 'Solo amigos' : 'Público')),
        h('div.tc-meta.big',
          h('span', `👥 ${t.players.length}/${t.size}`),
          h('span', t.entryFee ? `🎟 Inscripción ${coins(t.entryFee)}` : '🎟 Entrada gratis'),
          h('span.tc-pool', pool ? `💰 Bote ${coins(pool)} (🥇 ${Math.floor(pool * t.split[0])} · 🥈 ${pool - Math.floor(pool * t.split[0])})` : '💰 Sin premio, por la gloria'),
          h('span', `Código: `, h('b', t.code))),
        h('p.small.muted', STATUS[t.status] + (t.creator && !t.official ? ` · creado por ${t.creator}` : '') + (t.status === 'open' && t.startsAt ? ` · empieza en ${timeLeft(t.startsAt)} (si hay al menos 2)` : t.status === 'open' ? ' · empieza al llenarse o cuando lo decida su creador' : '')),
        t.status === 'finished' && t.payout ? h('p.champ', `🥇 Campeón: ${t.players.find(p => p.id === t.winnerId)?.username || '—'}` + (t.payout.champion?.coins ? ` (+${t.payout.champion.coins} ●)` : '') +
          (t.runnerId ? ` · 🥈 ${t.players.find(p => p.id === t.runnerId)?.username || '—'}` + (t.payout.runnerUp?.coins ? ` (+${t.payout.runnerUp.coins} ●)` : '') : '')) : null,
        actions),
      myBox,
      bracket ? h('section.panel', h('h2', 'Cuadro'), bracket) : null,
      h('section.panel', h('h2', `Participantes (${t.players.length})`),
        t.players.length ? h('ul.friendlist', t.players.map(p => h('li', avatarEl(p.avatar, 26), h('span.fname', p.username)))) : h('p.muted', 'Todavía nadie. ¡Sé el primero!')));
  }
}

// Tarjetas de torneos oficiales para la pantalla principal.
export async function officialTournamentsPanel() {
  let r;
  try { r = await api('/tournaments'); } catch { return null; }
  const list = r.tournaments.filter(t => t.official && ['open', 'running'].includes(t.status)).slice(0, 3);
  if (!list.length) return null;
  return h('section.panel.home-tournaments',
    h('h2', '🏆 Torneos oficiales'),
    h('div.tgrid', list.map(t => h('a.tcard.official', { href: '#/torneos/' + t.id },
      h('div.tc-top', h('b.tc-name', t.name), h('span.tc-badge', t.status === 'open' ? '¡Apúntate gratis!' : 'En juego')),
      h('div.tc-meta', h('span', `👥 ${t.players}/${t.size}`), h('span.tc-pool', t.pool ? `💰 ${t.pool} ●` : '💰 Gloria'),
        t.status === 'open' && t.startsAt ? h('span', `⏳ ${timeLeft(t.startsAt)}`) : null)))));
}
