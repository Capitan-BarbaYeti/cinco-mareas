import { store, h, clear, on, request, toast, api, avatarEl, busy, pirateArt, refreshMe } from '../core.js';
import { CREWS } from '/shared/bots.js';

export async function renderPlay(root) {
  await refreshMe({ maxAge: 5000 }).catch(() => {});
  const offs = [];
  const deckInfo = h('p.muted.small');
  api('/decks').then(d => {
    const a = d.decks.find(x => x.active);
    deckInfo.textContent = a ? `Mazo activo: ${a.name}${a.valid ? '' : ' (NO válido)'}` : 'No tienes mazo activo.';
    if (a && !a.valid) deckInfo.classList.add('warn');
  }).catch(() => {});

  // ---------- Pública ----------
  const pub = h('section.panel.play-card');
  let tick = null;
  const drawPublic = () => {
    clearInterval(tick);
    const q = store.queue;
    clear(pub).append(h('h2', 'Partida pública'));
    if (q.searching) {
      const el = h('b', '0 s');
      const offer = h('div.queue-offer', { hidden: true },
        h('p', '🌊 Ahora mismo no hay más piratas buscando. ¿Te echas una partida contra un bot mientras tanto? (Dejarás de buscar; puedes volver luego.)'),
        h('div.row.wrap', ...[['bot_borrachos', '⭐ Fácil'], ['bot_niebla', '⭐⭐⭐ Media'], ['bot_tormenta', '⭐⭐⭐⭐ Difícil']].map(([id, label]) =>
          h('button.btn.small.gold', { onclick: e => busy(e.target, async () => {
            await request('queue:leave');
            const r = await request('bot:start', { crewId: id }); if (!r.ok) toast(r.error, 'error');
          }) }, label))));
      const upd = () => {
        const secs = Math.floor((Date.now() - (q.since || Date.now())) / 1000);
        el.textContent = `${secs} s`;
        offer.hidden = secs < 30;
      };
      upd(); tick = setInterval(upd, 1000);
      pub.append(h('div.searching', h('div.spinner', { 'aria-hidden': 'true' }), h('p', 'Buscando un rival… ', el)),
        h('p.muted.small', 'Te emparejaremos con el siguiente pirata disponible. Puedes navegar por los menús mientras tanto.'),
        offer,
        h('button.btn', { onclick: e => busy(e.target, async () => { const r = await request('queue:leave'); if (!r.ok) toast(r.error, 'error'); }) }, 'Cancelar búsqueda'));
    } else {
      pub.append(h('p', 'Enfréntate a otro jugador real elegido automáticamente.'),
        h('button.btn.gold.big', { onclick: e => busy(e.target, async () => {
          const r = await request('queue:join');
          if (!r.ok) toast(r.error, 'error');
        }) }, 'Buscar rival'), deckInfo);
    }
  };
  drawPublic();
  offs.push(on('queue', drawPublic), () => clearInterval(tick));

  // ---------- Privada ----------
  const priv = h('section.panel.play-card');
  const drawPrivate = async () => {
    const room = store.room;
    clear(priv).append(h('h2', 'Partida privada'));
    if (!room) {
      const code = h('input.code-input', { maxlength: 6, placeholder: 'CÓDIGO', autocapitalize: 'characters', 'aria-label': 'Código de sala' });
      const join = async (btn) => busy(btn, async () => {
        const r = await request('room:join', { code: code.value });
        if (!r.ok) toast(r.error, 'error');
      });
      priv.append(h('p', 'Crea una sala y comparte el código, o entra en la de un amigo.'),
        h('button.btn.gold.big', { onclick: e => busy(e.target, async () => { const r = await request('room:create'); if (!r.ok) toast(r.error, 'error'); }) }, 'Crear sala'),
        h('form.row.join-row', { onsubmit: e => { e.preventDefault(); join(e.target.querySelector('button')); } }, code, h('button.btn', { type: 'submit' }, 'Unirse')));
      return;
    }
    const meId = store.me.profile.id;
    const mine = room.members.find(m => m.userId === meId);
    const isHost = room.hostId === meId;
    const canStart = isHost && room.members.length === 2 && room.members.every(m => m.ready);
    const copyBtn = h('button.btn.small', { onclick: async () => {
      try { await navigator.clipboard.writeText(room.code); toast('Código copiado.'); } catch { toast('Copia el código a mano: ' + room.code); }
    } }, 'Copiar');
    priv.append(
      h('div.room-code', h('span.muted', 'Código de sala'), h('b.code', room.code), copyBtn),
      h('ul.members', room.members.map(m => h('li',
        h('span.dot' + (m.online ? '.on' : '')), h('b', m.username), m.userId === room.hostId ? h('span.tag', 'Anfitrión') : null,
        h('span.ready' + (m.ready ? '.yes' : ''), m.ready ? '✔ Listo' : '… No listo'))),
        room.members.length < 2 ? h('li.muted', 'Esperando a que se una otro jugador…') : null),
      h('div.row.wrap',
        h('button.btn' + (mine?.ready ? '' : '.gold'), { onclick: e => busy(e.target, async () => {
          const r = await request('room:ready', { ready: !mine?.ready }); if (!r.ok) toast(r.error, 'error');
        }) }, mine?.ready ? 'Ya no estoy listo' : 'Estoy listo'),
        isHost ? h('button.btn.gold', { disabled: !canStart, title: canStart ? '' : 'Hacen falta dos jugadores listos', onclick: e => busy(e.target, async () => {
          const r = await request('room:start'); if (!r.ok) toast(r.error, 'error');
        }) }, 'Empezar partida') : h('span.muted.small', 'El anfitrión empezará la partida.'),
        h('button.btn.danger', { onclick: e => busy(e.target, async () => { await request('room:leave'); }) }, 'Salir de la sala')),
      deckInfo);
    if (room.members.length < 2) {
      const list = h('ul.friendlist');
      priv.append(h('h3', 'Invitar a un amigo conectado'), list);
      try {
        const fr = await api('/friends');
        const online = fr.friends.filter(f => f.online);
        if (!online.length) list.append(h('li.muted', 'Ningún amigo conectado ahora mismo.'));
        for (const f of online) list.append(h('li', avatarEl(f.avatar, 24), h('span.fname', f.username),
          h('button.btn.small', { onclick: e => busy(e.target, async () => {
            const r = await request('invite:send', { userId: f.id });
            toast(r.ok ? `Invitación enviada a ${f.username}.` : r.error, r.ok ? 'info' : 'error');
          }) }, 'Invitar')));
      } catch {}
    }
  };
  drawPrivate();
  offs.push(on('room', drawPrivate));
  offs.push(on('friends', () => { if (store.room) drawPrivate(); }));

  const bi = store.me?.bots || { rewards: {}, dailyLimit: 15, rewardedToday: 0 };
  const left = Math.max(0, bi.dailyLimit - bi.rewardedToday);
  const bots = h('section.panel.bots',
    h('h2', 'Batallas contra bots'),
    h('p.muted.small', 'Lucha contra tripulaciones controladas por el juego, de más fácil a más difícil, con tu mazo activo. Ganar da doblones (empatar, la mitad). No cuentan para el rango competitivo.'),
    h('p.small', left ? `Hoy te quedan ${left} victorias con premio (de ${bi.dailyLimit}).` : `Hoy ya has cobrado tus ${bi.dailyLimit} victorias con premio: ahora son de práctica. Mañana vuelven los premios.`),
    h('div.crew-list', CREWS.map(c => h('div.crew',
      pirateArt(c.look),
      h('div.crew-info', h('div.crew-stars', '★'.repeat(c.stars) + '☆'.repeat(5 - c.stars)), h('b', c.name), h('div.small.muted', c.captain), h('p.small', c.desc)),
      h('div.crew-act', h('div.crew-prize', `+${bi.rewards[c.id] ?? 0} ●`),
        h('button.btn.gold', { onclick: e => busy(e.target, async () => { const r = await request('bot:start', { crewId: c.id }); if (!r.ok) toast(r.error, 'error'); }) }, 'Zarpar'))))));

  clear(root).append(h('div.play', h('div.row.spread', h('h1.title.sm', '¡A las armas!'), h('button.btn.small', { onclick: () => import('../tutorial.js').then(m => m.startTutorial()) }, store.me?.profile?.tutorialDone ? '🦜 Repetir tutorial' : '🦜 Tutorial (🎁 cofre gratis)')), h('div.grid2', pub, priv),
    h('section.panel.row.spread', h('div', h('h2', '🏆 Torneos'), h('p.muted.small', 'Oficiales con entrada gratis, o crea el tuyo para tus amigos con premio, inscripción… o solo por la gloria.')), h('a.btn.gold', { href: '#/torneos' }, 'Ver torneos')),
    bots,
    h('section.panel.rules-mini', h('h2', 'Cómo se juega'),
      h('ol',
        h('li', 'Cada ronda recibes energía y cartas. Colócalas en los 5 carriles; tu rival no ve las nuevas.'),
        h('li', 'Solo un personaje por carril… salvo que uno tenga BFF: entonces caben dos (máximo absoluto).'),
        h('li', 'Cuando ambos confirmáis, se revelan las formaciones y el combate se resuelve del carril 1 al 5.'),
        h('li', 'Si un carril enemigo está vacío, tu personaje golpea al héroe rival. Gana quien deje al otro a 0.')),
      h('a', { href: '/reglas.html', target: '_blank', rel: 'noopener' }, 'Reglas completas y decisiones provisionales'))));
  return () => offs.forEach(f => f());
}
