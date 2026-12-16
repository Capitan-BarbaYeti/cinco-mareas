// Pantalla de partida: preparación simultánea, revelación y reproducción del combate.
// El navegador NO decide nada: valida para avisar, pero el resultado lo calcula el servidor.
import { store, h, clear, on, request, toast, cardEl, cardDetail, confirmBox, pirateArt, avatarEl, prefs, refreshMe } from '../core.js';
import { SFX, cardVoice } from '../sfx.js';
import { tideCard } from '/shared/tides.js';
import { CARD_BY_ID, HERO_BY_ID, COSMETIC_BY_ID, abilityText } from '/shared/cards.js';
import { GAME_CONFIG } from '/shared/config.js';
import { offlineRequest, startBotMatch, currentCrewId, leaveOffline, devBotPeek, currentDev, puppetSide } from '../offline.js';
import { CREW_BY_ID } from '/shared/bots.js';
import { applyPlacements, canJoinLane } from '/shared/formation.js';
import { artImg } from '../art.js';
import { rankInfo } from '/shared/ranks.js';

const REASON = { admin: 'Partida terminada por el administrador (empate)', ko: 'Héroe derrotado', double_ko: 'Los dos héroes cayeron a la vez', max_rounds: 'Límite de rondas alcanzado', abandon: 'Abandono por desconexión', surrender: 'Rendición' };
const sleep = ms => new Promise(r => setTimeout(r, ms));

export function renderMatch(root) {
  const send = (ev, data) => store.offline ? Promise.resolve(offlineRequest(ev, data)) : request(ev, data);
  let view = null;          // última vista del servidor
  let pending = [];         // [{ uid, lane, pos }] borrador local antes de confirmar
  let selected = null;      // uid de la carta seleccionada en la mano
  let animating = false;
  let skip = false;
  let queuedState = null;
  let queuedOver = null;
  let disp = null;          // tablero mostrado durante el combate
  let alive = true;
  let clockT = null;
  let clockOffset = 0;
  const offs = [];

  const el = {
    oppBar: h('div.pbar.opp'), board: h('div.board', { role: 'grid', 'aria-label': 'Tablero de cinco carriles' }),
    meBar: h('div.pbar.me'), hand: h('div.hand', { 'aria-label': 'Tu mano' }), info: h('div.hand-info'),
    log: h('ol.combat-log', { 'aria-live': 'polite' }), banner: h('div.banner', { 'aria-live': 'assertive' }),
    overlay: h('div.overlay-slot'),
  };
  const devBox = h('div.dev-peek', { hidden: true });
  function chatForm() {
    const input = h('input', { maxlength: 140, placeholder: 'Escribe al rival… (Intro)', 'aria-label': 'Mensaje para el rival' });
    return h('form.match-chat', { onsubmit: async e => {
      e.preventDefault();
      const text = input.value.trim(); if (!text || !view) return;
      const r = await send('match:chat', { matchId: view.matchId, text });
      if (!r.ok) toast(r.error, 'error'); else input.value = '';
    } }, input, h('button.btn.small.gold', { type: 'submit', 'aria-label': 'Enviar' }, '➤'));
  }
  const logToggle = h('button.btn.small.log-toggle', { onclick: () => root.querySelector('.match').classList.toggle('show-log'), 'aria-label': 'Mostrar registro de combate' }, '📜');
  const wrap = h('div.match',
    el.banner,
    h('div.match-main', el.oppBar, el.board, el.meBar, el.info, el.hand),
    h('aside.log-panel.panel', devBox, h('div.row.spread', h('h3', 'Registro y chat'), h('button.btn.small.hide-desktop', { onclick: () => wrap.classList.remove('show-log') }, '✕')), el.log, chatForm()),
    el.overlay);
  clear(root).append(wrap);

  // ---------- helpers de nombre ----------
  const nameOf = {}; // uid -> cardId
  const unitName = uid => CARD_BY_ID[nameOf[uid]]?.name || 'Personaje';
  const playerName = side => side === view?.you ? 'Tú' : view?.opp.username || 'Rival';
  const label = (uid, side) => side === view?.you ? `tu ${unitName(uid)}` : `${unitName(uid)} de ${view?.opp.username || 'tu rival'}`;
  const cap = t => t.charAt(0).toUpperCase() + t.slice(1);
  const addLog = (text, cls = '') => {
    const li = h('li' + (cls ? '.' + cls : ''), text);
    el.log.append(li);
    el.log.scrollTop = el.log.scrollHeight;
  };
  const banner = (text, ms = 1600) => {
    el.banner.textContent = text; el.banner.classList.add('show');
    clearTimeout(banner.t); banner.t = setTimeout(() => el.banner.classList.remove('show'), ms);
  };

  // ---------- composición del tablero propio durante la preparación ----------
  const handCard = uid => {
    const c = view.me.hand.find(x => x.uid === uid);
    if (!c) return null;
    const k = CARD_BY_ID[c.cardId];
    return tideCard({ cardId: k.id, atk: k.atk, hp: k.hp, maxHp: k.hp, bff: k.bff, cost: k.cost, abilities: k.abilities }, view.tide);
  };
  const composed = () => {
    const r = applyPlacements(view.me.board, pending, handCard);
    return r; // r.lanes existe aunque sea inválida (si falla en validateFormation)
  };
  const usedEnergy = () => pending.reduce((a, p) => a + (handCard(p.uid)?.cost || 0), 0);

  // Opciones válidas para la carta seleccionada en un carril.
  function laneOptions(L) {
    if (!selected) return [];
    const unit = handCard(selected);
    if (!unit) return [];
    if (unit.cost + usedEnergy() > view.me.energy) return [];
    const lanes = composed().lanes || view.me.board;
    const lane = lanes[L];
    if (!canJoinLane(lane, unit)) return [];
    if (lane.length === 0) return ['front'];
    return ['front', 'back'];
  }
  function laneBlockReason(L) {
    if (!selected) return '';
    const unit = handCard(selected);
    if (!unit) return '';
    if (unit.cost + usedEnergy() > view.me.energy) return 'Sin energía';
    const lane = (composed().lanes || view.me.board)[L];
    if (lane.length >= GAME_CONFIG.maxUnitsPerLane) return 'Lleno';
    if (!canJoinLane(lane, unit)) return 'Sin BFF';
    return '';
  }

  // ---------- render ----------
  function unitEl(u, { mine, isPending, side }) {
    nameOf[u.uid] = u.cardId;
    const c = CARD_BY_ID[u.cardId];
    const e = cardEl(u.cardId, { compact: true, stats: u, extraClass: (isPending ? 'pending' : '') + (u.isNew && !mine ? ' revealed' : ''),
      onClick: () => {
        if (isPending && view.phase === 'prep' && !view.me.confirmed) { pending = pending.filter(p => p.uid !== u.uid); render(); }
        else cardDetail(u.cardId);
      } });
    e.dataset.uid = u.uid;
    e.dataset.side = side;
    if (u.poison) e.append(h('span.ubadge', { title: `Envenenado: −${u.poison} al final de cada ronda` }, `☣${u.poison}`));
    if (u.revived) e.append(h('span.ubadge.ghost', { title: 'Ya ha vuelto de la muerte una vez' }, '💀'));
    if (u.stunned) e.append(h('span.ubadge.net', { title: 'Atrapado en una red: pierde su próximo ataque' }, '🕸'));
    if (isPending) e.title = `${c.name}: pulsa para devolverla a la mano`;
    return e;
  }

  function heroBar(side, isMe) {
    const p = isMe ? view.me : view.opp;
    const hp = disp ? disp.hp[side] : p.hp;
    const max = p.maxHp || GAME_CONFIG.heroStartHp;
    const status = isMe
      ? (view.phase === 'prep' ? (view.me.confirmed ? '🔒 Formación bloqueada — esperando al rival' : 'Prepara tu formación') : view.phase === 'combat' ? '⚔ Combate' : '')
      : (!view.opp.connected ? '⚠ Desconectado — esperando que vuelva' : view.phase === 'prep' ? (view.opp.confirmed ? '✔ ¡Formación lista!' : '… Preparando su formación') : '');
    return h('div.pbar-inner', { 'data-hero': side },
      pirateArt(p.look),
      isMe ? emoteButton() : null,
      h('div.pinfo',
        h('div.row', avatarEl(p.avatar, 24, p.look), h('b', p.username), null),
        h('div.hpbar', { role: 'meter', 'aria-valuemin': 0, 'aria-valuemax': max, 'aria-valuenow': hp, 'aria-label': `Vida de ${p.username}` },
          h('div.hpfill', { style: { width: Math.max(0, Math.min(100, hp / max * 100)) + '%' } }), h('span.hptext', `❤ ${Math.max(0, hp)} / ${max}`)),
        h('div.small.status' + (isMe ? '' : view.opp.confirmed ? '.ok' : ''), status)),
      isMe ? null : h('div.opp-hand', { title: 'Cartas en la mano del rival' }, h('div.cardback.back-' + (COSMETIC_BY_ID[view.opp.cardBack]?.style || 'classic')), `x${view.opp.handCount}`));
  }

  // ---------- emotes ----------
  const EMOTE_LABEL = { happy: 'Cara feliz', sad: 'Cara triste', angry: 'Cara enfadada' };
  let emoteOpen = false;
  function emoteButton() {
    const menu = h('div.emote-menu' + (emoteOpen ? '.open' : ''), { role: 'menu' },
      Object.keys(EMOTE_LABEL).map(k => h('button.emote-pick', { type: 'button', role: 'menuitem', title: EMOTE_LABEL[k], 'aria-label': EMOTE_LABEL[k],
        onclick: async ev => { ev.stopPropagation(); emoteOpen = false; menu.classList.remove('open');
          const r = await send('match:emote', { matchId: view.matchId, emote: k }); if (!r.ok) toast(r.error, 'error'); }, html: artImg('emote_' + k, { bg: false }) })));
    return h('div.emote-wrap',
      h('button.emote-btn', { type: 'button', title: 'Emotes', 'aria-label': 'Enviar un emote', disabled: view.phase === 'over',
        onclick: ev => { ev.stopPropagation(); emoteOpen = !emoteOpen; menu.classList.toggle('open', emoteOpen); } }, '😀'),
      menu);
  }
  const closeEmotes = () => { if (emoteOpen) { emoteOpen = false; root.querySelectorAll('.emote-menu.open').forEach(m => m.classList.remove('open')); } };
  document.addEventListener('click', closeEmotes);
  function showEmote(side, key) {
    const bar = side === view?.you ? el.meBar : el.oppBar;
    const b = h('div.emote-bubble', { html: artImg('emote_' + key, { bg: false }), 'aria-label': `${side === view?.you ? 'Tú' : view?.opp.username}: ${EMOTE_LABEL[key]}` });
    b.style.top = (bar.offsetTop + bar.offsetHeight / 2) + 'px';
    b.style.left = (bar.offsetLeft + 62) + 'px';
    root.querySelectorAll(`.emote-bubble[data-side="${side}"]`).forEach(x => x.remove());
    b.dataset.side = side;
    wrap.querySelector('.match-main').append(b);
    setTimeout(() => b.remove(), 2600);
  }

  function renderBoard() {
    clear(el.board);
    const me = view.you, op = 1 - view.you;
    let myLanes, oppLanes, pendingSet = new Set(pending.map(p => p.uid));
    if (disp) { myLanes = disp.lanes[me]; oppLanes = disp.lanes[op]; pendingSet = new Set(); }
    else if (view.me.locked) { myLanes = view.me.locked; oppLanes = view.opp.board; pendingSet = new Set(view.me.locked.flat().filter(u => u.isNew).map(u => u.uid)); }
    else { const c = composed(); myLanes = c.lanes || view.me.board; oppLanes = view.opp.board; }
    const prep = view.phase === 'prep' && !view.me.confirmed && !disp;
    for (let L = 0; L < GAME_CONFIG.lanes; L++) {
      const opts = prep ? laneOptions(L) : [];
      const block = prep ? laneBlockReason(L) : '';
      const oppL = oppLanes[L] || [], myL = myLanes[L] || [];
      // Rival: detrás arriba, delante abajo (mirando al centro).
      const oppCol = h('div.side.opp-side', [...oppL].reverse().map((u, i) => h('div.slot' + (oppL.length === 2 && i === 0 ? '.back' : '.front'), unitEl(u, { mine: false, side: op }))));
      if (!oppL.length) oppCol.append(h('div.slot.empty', view.phase === 'prep' && !disp ? '?' : ''));
      const myCol = h('div.side.my-side');
      myL.forEach((u, i) => myCol.append(h('div.slot' + (i === 0 ? '.front' : '.back'), unitEl(u, { mine: true, isPending: pendingSet.has(u.uid) && prep, side: me }))));
      if (!myL.length) myCol.append(h('div.slot.empty'));
      // Botones de destino para la carta seleccionada
      const targets = h('div.targets');
      if (opts.length === 1) targets.append(h('button.target', { onclick: () => place(L, 'front'), 'aria-label': `Colocar en el carril ${L + 1}` }, h('span.tfull', 'Colocar'), h('span.tshort', '＋')));
      else if (opts.length === 2) targets.append(
        h('button.target', { onclick: () => place(L, 'front'), title: 'Delante: recibe los golpes primero', 'aria-label': `Colocar delante en el carril ${L + 1}` }, '▲', h('span.tfull', ' Delante')),
        h('button.target', { onclick: () => place(L, 'back'), title: 'Detrás: protegido mientras viva el de delante', 'aria-label': `Colocar detrás en el carril ${L + 1}` }, '▼', h('span.tfull', ' Detrás')));
      else if (block) targets.append(h('span.blocked', block));
      // Intercambiar delante/detrás si hay alguna carta nueva en un carril doble
      const swappable = prep && myL.length === 2 && myL.some(u => pendingSet.has(u.uid));
      const lane = h('div.lane' + (opts.length ? '.can' : '') + (block ? '.no' : ''), { 'data-lane': L, role: 'gridcell', 'aria-label': `Carril ${L + 1}` },
        oppCol,
        h('div.lane-mid', h('span.lane-num', String(L + 1)), swappable ? h('button.swap', { title: 'Intercambiar delante y detrás', 'aria-label': `Intercambiar posiciones en carril ${L + 1}`, onclick: () => swapLane(L, myL) }, '⇅') : null),
        myCol, targets);
      el.board.append(lane);
    }
  }

  function renderHand() {
    clear(el.hand); clear(el.info);
    const prep = view.phase === 'prep' && !view.me.confirmed && !disp;
    const placed = new Set(pending.map(p => p.uid));
    const energyLeft = view.me.energy - usedEnergy();
    const cards = view.me.hand.filter(c => !placed.has(c.uid));
    if (!cards.length) el.hand.append(h('p.muted.small', view.me.hand.length ? 'Todas tus cartas están en el tablero.' : 'No te quedan cartas en la mano.'));
    for (const c of cards) {
      const k = CARD_BY_ID[c.cardId];
      const e = cardEl(c.cardId, { compact: true, selected: selected === c.uid, extraClass: k.cost > energyLeft ? 'unaffordable' : '',
        onClick: prep ? () => { selected = selected === c.uid ? null : c.uid; render(); } : () => cardDetail(c.cardId) });
      el.hand.append(e);
    }
    // Información de la carta seleccionada (sustituye al "pasar el ratón", útil en móvil)
    if (selected && prep) {
      const k = CARD_BY_ID[view.me.hand.find(c => c.uid === selected)?.cardId];
      if (k) el.info.append(h('div.sel-info', h('b', k.name), ` · ⚔${k.atk} ❤${k.hp} · coste ${k.cost}${k.bff ? ' · BFF' : ''} — `,
        k.abilities.length ? k.abilities.map(abilityText).join(' ') : 'Sin habilidad.', ' ', h('span.muted', 'Elige un carril resaltado.')));
    }
  }

  function renderBars() {
    clear(el.oppBar).append(heroBar(1 - view.you, false));
    const pips = h('div.energy', { 'aria-label': `Energía ${view.me.energy - usedEnergy()} de ${view.me.energy}` },
      Array.from({ length: view.me.energy }, (_, i) => h('span.pip' + (i < view.me.energy - usedEnergy() ? '.full' : ''))),
      h('span.small', ` ${view.me.energy - usedEnergy()}/${view.me.energy}`));
    const prep = view.phase === 'prep' && !view.me.confirmed && !disp;
    const clock = h('span.clock', { id: 'clock' });
    const v = prep ? applyPlacements(view.me.board, pending, handCard) : { ok: true };
    const confirmBtn = h('button.btn.gold.big', { disabled: !prep || !v.ok, onclick: confirmFormation, title: v.ok ? '' : v.reason }, prep ? (pending.length ? `Confirmar (${pending.length})` : 'Confirmar sin colocar') : view.me.confirmed ? 'Esperando…' : 'Confirmar');
    const actions = h('div.actions', h('div.row', h('span.round', `Ronda ${view.round}`), view.tide ? h('span.tide-pill', { title: view.tide.desc, onclick: () => toast(`${view.tide.icon} ${view.tide.name}: ${view.tide.desc}`, 'info', 7000) }, view.tide.icon) : null, clock), pips,
      !v.ok ? h('div.warn.small', v.reason) : null,
      h('div.row.btnrow', logToggle, prep && pending.length ? h('button.btn.small', { onclick: () => { pending = []; selected = null; render(); } }, 'Deshacer') : null, confirmBtn,
        h('button.btn.small.danger', { onclick: surrender, disabled: view.phase === 'over', 'aria-label': 'Rendirse' }, h('span.tfull', 'Rendirse'), h('span.tshort', '🏳'))),
      animating ? h('button.btn.small.skip-btn', { onclick: () => { skip = true; }, 'aria-label': 'Saltar animación' }, h('span.tfull', 'Saltar animación '), '⏭') : null);
    clear(el.meBar).append(heroBar(view.you, true), actions);
    tickClock();
  }

  function tickClock() {
    const c = document.getElementById('clock');
    if (!c || !view) return;
    if (view.phase !== 'prep' || !view.deadline) { c.textContent = ''; return; }
    const s = Math.max(0, Math.ceil((view.deadline - (Date.now() + clockOffset)) / 1000));
    c.textContent = `⏱ ${s} s`;
    c.classList.toggle('urgent', s <= 10);
  }

  function renderDev() {
    const peek = store.offline ? devBotPeek() : null;
    devBox.hidden = !peek;
    if (!peek) return;
    clear(devBox).append(h('b', '🛠 Mano del bot: '), peek.hand.length ? peek.hand.map(id => CARD_BY_ID[id]?.name || id).join(', ') : '(vacía)',
      h('span.muted', ` · le quedan ${peek.deckLeft ?? '?'} en el mazo`));
  }
  function render() {
    if (!view || !alive) return;
    renderBars(); renderBoard(); renderHand(); renderDev();
  }

  // ---------- acciones ----------
  function place(L, pos) {
    if (!selected) return;
    // Si se coloca delante en un carril con una carta pendiente delante, esta pasa detrás.
    cardVoice(handCard(selected)?.cardId, 'place'); pending.push({ uid: selected, lane: L, pos });
    const r = applyPlacements(view.me.board, pending, handCard);
    if (!r.ok) { pending.pop(); toast(r.reason, 'error'); }
    selected = null;
    render();
  }
  function swapLane(L, myL) {
    const inLane = pending.filter(p => p.lane === L);
    if (inLane.length === 2) { const t = inLane[0].pos; inLane[0].pos = inLane[1].pos; inLane[1].pos = t; if (inLane[0].pos === inLane[1].pos) inLane[1].pos = inLane[0].pos === 'front' ? 'back' : 'front'; }
    else if (inLane.length === 1) { inLane[0].pos = inLane[0].pos === 'front' ? 'back' : 'front'; }
    // reconstruir orden: el que estaba delante pasa detrás
    if (inLane.length === 2) {
      const frontUid = myL[0].uid;
      for (const p of inLane) p.pos = p.uid === frontUid ? 'back' : 'front';
    }
    render();
  }
  async function confirmFormation(e) {
    const btn = e.currentTarget;
    const v = applyPlacements(view.me.board, pending, handCard);
    if (!v.ok) return toast(v.reason, 'error');
    SFX.confirm();
    if (!pending.length && view.me.hand.length && !(await confirmBox('Confirmar sin cartas', 'No has colocado ninguna carta nueva. ¿Confirmar igualmente?', 'Confirmar'))) return;
    btn.disabled = true;
    const r = await send('match:confirm', { matchId: view.matchId, placements: pending.map(({ uid, lane, pos }) => ({ uid, lane, pos })) });
    if (!r.ok) { btn.disabled = false; toast(r.error, 'error'); return; }
    selected = null;
  }
  async function surrender() {
    if (!(await confirmBox('Rendirse', 'Si te rindes perderás la partida. ¿Seguro?', 'Rendirme'))) return;
    const r = await send('match:surrender', { matchId: view?.matchId });
    if (!r.ok) toast(r.error, 'error');
  }

  // ---------- eventos del servidor ----------
  function applyState(s) {
    clockOffset = s.serverNow - Date.now();
    const newRound = !view || s.round !== view.round || (view.phase !== 'prep' && s.phase === 'prep');
    const flipped = store.offline && view && s.you !== view.you;
    view = s;
    wrap.classList.toggle('puppet-enemy', !!(store.offline && puppetSide() === 1 && s.you === 1));
    if (flipped && s.phase === 'prep') {
      pending = []; selected = null;
      if (s.you === 1) { banner(`🎭 Ahora colocas las cartas de ${s.me.username}`, 2000); addLog(`🎭 Colocas las cartas del rival (${s.me.username}).`, 'round'); }
    }
    if (newRound) {
      pending = []; selected = null;
      if (s.phase === 'prep') { banner(`Ronda ${s.round} · ${s.me.energy} de energía`); addLog(`— Ronda ${s.round} —`, 'round'); }
    }
    if (s.me.confirmed) pending = [];
    // limpiar colocaciones de cartas que ya no están en la mano
    const hand = new Set(s.me.hand.map(c => c.uid));
    pending = pending.filter(p => hand.has(p.uid));
    render();
  }

  offs.push(on('match:state', s => {
    if (s.matchId !== store.matchId) store.matchId = s.matchId;
    if (animating) { queuedState = s; return; }
    applyState(s);
  }));
  offs.push(on('match:combat', c => playCombat(c)));
  offs.push(on('match:chat', c => {
    if (c.matchId !== view?.matchId) return;
    const mine = c.side === view.you;
    addLog(`${mine ? 'Tú' : c.name}: ${c.text}`, 'chat' + (mine ? '.mine' : ''));
    const bar = mine ? el.meBar : el.oppBar;
    const b = h('div.chat-bubble', c.text);
    b.style.top = (bar.offsetTop + bar.offsetHeight / 2) + 'px';
    b.style.left = (bar.offsetLeft + Math.min(bar.offsetWidth * .45, bar.offsetWidth - 280)) + 'px';
    root.querySelectorAll(`.chat-bubble[data-side="${c.side}"]`).forEach(x => x.remove());
    b.dataset.side = c.side;
    wrap.querySelector('.match-main').append(b);
    setTimeout(() => b.remove(), 4500);
  }));
  offs.push(on('match:emote', e => { if (e.matchId === view?.matchId) showEmote(e.side, e.emote); }));
  offs.push(on('match:over', o => { if (animating) queuedOver = o; else showOver(o); }));

  function flash(uid, cls, text) {
    const t = el.board.querySelector(`[data-uid="${CSS.escape(uid)}"]`);
    if (!t) return;
    t.classList.remove(cls); void t.offsetWidth; t.classList.add(cls);
    if (text) { const f = h('span.float', text); t.append(f); setTimeout(() => f.remove(), 900); }
  }
  function flashHero(side, text) {
    const t = root.querySelector(`[data-hero="${side}"]`);
    if (!t) return;
    t.classList.remove('hit'); void t.offsetWidth; t.classList.add('hit');
    const f = h('span.float.big', text); t.append(f); setTimeout(() => f.remove(), 1000);
  }
  // Foco: quién ataca (dorado) y a quién (rojo). Se mantiene mientras dura el golpe.
  const slotOf = uid => el.board.querySelector(`[data-uid="${CSS.escape(uid)}"]`)?.closest('.slot') || null;
  function clearSpot() {
    root.querySelectorAll('.striker, .struck, .healer').forEach(x => x.classList.remove('striker', 'struck', 'healer'));
    el.board.querySelectorAll('.lane.target-lane').forEach(x => x.classList.remove('target-lane'));
  }
  function spot(src, target, targetSide, { cls = 'struck', lane } = {}) {
    clearSpot();
    slotOf(src)?.classList.add('striker');
    if (target === 'hero') root.querySelector(`[data-hero="${targetSide}"]`)?.classList.add('struck');
    else if (target) slotOf(target)?.classList.add(cls);
    if (lane != null) el.board.querySelector(`.lane[data-lane="${lane}"]`)?.classList.add('target-lane');
  }
  const findUnit = (side, uid) => { for (const l of disp.lanes[side]) { const u = l.find(x => x.uid === uid); if (u) return u; } return null; };

  const removedAt = {};
  async function playCombat(c) {
    animating = true; skip = !prefs.anim;
    view.phase = 'combat';
    disp = { hp: view.you === 0 ? [view.me.hp, view.opp.hp] : [view.opp.hp, view.me.hp], lanes: c.revealed.map(side => side.map(l => l.map(u => ({ ...u })))) };
    for (const side of c.revealed) for (const l of side) for (const u of l) nameOf[u.uid] = u.cardId;
    banner('¡Formaciones reveladas!', 1400); if (!skip) SFX.reveal();
    addLog('Se revelan las formaciones.', 'reveal');
    const newOpp = c.revealed[1 - c.you].flat().filter(u => u.isNew).length;
    addLog(`${view.opp.username} despliega ${newOpp} carta(s) nueva(s).`);
    render();
    const wait = async ms => { if (!skip && alive) await sleep(ms); };
    await wait(1100);
    for (const e of c.events) {
      if (!alive) return;
      switch (e.t) {
        case 'lane':
          clearSpot();
          el.board.querySelectorAll('.lane').forEach(x => x.classList.toggle('active', Number(x.dataset.lane) === e.lane));
          addLog(`Carril ${e.lane + 1}`, 'lg-lane');
          await wait(350); break;
        case 'buff':
          addLog(e.bond ? `${cap(label(e.src, e.side))} se crece con su compinche: +${e.amount} de ataque.` : `${cap(label(e.src, e.side))} arenga a su compañero ${unitName(e.target)}: +${e.amount} de ataque.`);
          if (!skip) { flash(e.target, 'buffed', `+${e.amount}⚔`); SFX.buff(); } await wait(350); break;
        case 'heal': {
          const u = findUnit(e.side, e.target); if (u) u.hp = e.hpAfter;
          addLog(`${cap(label(e.src, e.side))} cura ${e.amount} a ${unitName(e.target)}.`);
          if (!skip) { renderBoard(); flash(e.target, 'healed', `+${e.amount}❤`); SFX.heal(); } await wait(350); break;
        }
        case 'hit': {
          const who = cap(label(e.src, e.side));
          const tag = e.dodged ? ' (¡lo esquiva!)' : e.mortar ? ' (Mortero)' : e.broadside ? ' (Andanada)' : e.cleave ? ' (Barrido)' : e.grapeshot ? ' (Metralla)' : e.pierce ? ' (Arpón)' : e.execute ? ' (Verdugo)' : e.step === 'ambush' ? ' (Emboscada)' : e.sapper ? ' (Petardo)' : e.step === 'double' ? ' (segundo golpe)' : '';
          const ranged = e.srcLane != null && e.srcLane !== e.lane;
          if (e.target === 'hero') {
            disp.hp[e.targetSide] = e.heroHp;
            addLog(`${who} golpea ${e.targetSide === view.you ? 'a tu héroe' : 'al héroe de ' + view.opp.username}: −${e.dmg}${e.raid ? ' (Saqueo)' : ''}${tag}.`, e.targetSide === view.you ? 'bad' : 'good');
            if (!skip) { renderBars(); spot(e.src, 'hero', e.targetSide, { lane: ranged ? e.lane : null }); flash(e.src, 'attacking'); flashHero(e.targetSide, `−${e.dmg}`); cardVoice(nameOf[e.src] || findUnit(e.side, e.src)?.cardId, 'attack', e.dmg); SFX.heroHit(); }
          } else {
            const u = findUnit(e.targetSide, e.target); if (u) u.hp = e.hpAfter;
            addLog(`${who} golpea a ${label(e.target, e.targetSide)}: −${e.dmg}${tag}.`);
            if (!skip) { renderBoard(); spot(e.src, e.target, e.targetSide, { lane: ranged ? e.lane : null }); flash(e.src, ranged ? 'shooting' : 'attacking'); flash(e.target, 'damaged', `−${e.dmg}`); cardVoice(nameOf[e.src] || findUnit(e.side, e.src)?.cardId, 'attack', e.dmg); }
          }
          await wait(ranged ? 620 : 560); break;
        }
        case 'ambush':
          addLog('¡Emboscada! Alguien golpea antes de tiempo.');
          if (!skip) banner('¡Emboscada!', 900); await wait(300); break;
        case 'lifesteal': {
          const u = findUnit(e.side, e.uid); if (u) u.hp = e.hpAfter;
          addLog(`${cap(label(e.uid, e.side))} bebe sangre y recupera ${e.amount}.`);
          if (!skip) { renderBoard(); flash(e.uid, 'healed', `+${e.amount}❤`); } await wait(300); break;
        }
        case 'poisoned': {
          const u = findUnit(e.side, e.uid); if (u) u.poison = e.amount;
          addLog(`☣ ${cap(label(e.uid, e.side))} queda envenenado (−${e.amount} al final de cada ronda).`);
          if (!skip) { renderBoard(); flash(e.uid, 'poisoned', '☣'); } await wait(250); break;
        }
        case 'poison': {
          const u = findUnit(e.side, e.uid); if (u) u.hp = e.hpAfter;
          addLog(`☣ El veneno consume a ${label(e.uid, e.side)}: −${e.dmg}.`);
          if (!skip) { clearSpot(); renderBoard(); flash(e.uid, 'damaged', `−${e.dmg}☣`); } await wait(400); break;
        }
        case 'thorns': {
          const u = findUnit(e.targetSide, e.target); if (u) u.hp = e.hpAfter;
          addLog(`${cap(label(e.src, e.side))} pincha a ${label(e.target, e.targetSide)}: −${e.dmg} (Pinchos).`);
          if (!skip) { renderBoard(); spot(e.src, e.target, e.targetSide); flash(e.target, 'damaged', `−${e.dmg}`); } await wait(420); break;
        }
        case 'revive': {
          const u = findUnit(e.side, e.uid); if (u) { u.hp = e.hpAfter; u.revived = true; }
          addLog(`💀 ${cap(label(e.uid, e.side))} se levanta de entre los muertos.`, 'reveal');
          if (!skip) { renderBoard(); flash(e.uid, 'healed', '💀 1❤'); } await wait(600); break;
        }
        case 'avenge': {
          const u = findUnit(e.side, e.uid); if (u) u.atk = e.atk;
          addLog(`${cap(label(e.uid, e.side))} jura venganza: ataque ${e.atk}.`);
          if (!skip) { renderBoard(); flash(e.uid, 'buffed', `+${e.amount}⚔`); } await wait(400); break;
        }
        case 'swap': {
          const L = disp.lanes[e.targetSide][e.lane];
          disp.lanes[e.targetSide][e.lane] = [L.find(u => u.uid === e.front), L.find(u => u.uid === e.back), ...L.filter(u => u.uid !== e.front && u.uid !== e.back)].filter(Boolean);
          addLog(`🔀 ${cap(label(e.src, e.side))} da el cambiazo: ${label(e.front, e.targetSide)} pasa delante.`);
          if (!skip) { renderBoard(); spot(e.src, e.front, e.targetSide, { cls: 'struck' }); } await wait(600); break;
        }
        case 'intimidate':
          addLog(`😠 ${cap(label(e.src, e.side))} intimida a ${label(e.target, e.targetSide)}: −${e.amount} de ataque en este combate.`);
          if (!skip) flash(e.target, 'damaged', `−${e.amount}⚔`); await wait(350); break;
        case 'netted': {
          const u = findUnit(e.side, e.uid); if (u) u.stunned = true;
          addLog(`🕸 ${cap(label(e.uid, e.side))} queda atrapado en la red: pierde su próximo ataque.`);
          if (!skip) { renderBoard(); flash(e.uid, 'poisoned', '🕸'); } await wait(300); break;
        }
        case 'stunned': {
          const u = findUnit(e.side, e.uid); if (u) u.stunned = false;
          addLog(`🕸 ${cap(label(e.uid, e.side))} sigue enredado y no ataca.`);
          if (!skip) { renderBoard(); flash(e.uid, 'poisoned', '🕸'); } await wait(350); break;
        }
        case 'frenzy': {
          const u = findUnit(e.side, e.uid); if (u) u.atk = e.atk;
          addLog(`🔥 ${cap(label(e.uid, e.side))} entra en frenesí: ataque ${e.atk}.`);
          if (!skip) { renderBoard(); flash(e.uid, 'buffed', `+${e.amount}⚔`); } await wait(350); break;
        }
        case 'legacy': {
          const u = findUnit(e.side, e.uid); if (u) u.atk = e.atk;
          addLog(`📜 Testamento: ${label(e.uid, e.side)} hereda +${e.amount} de ataque.`);
          if (!skip) { renderBoard(); flash(e.uid, 'buffed', `+${e.amount}⚔`); } await wait(450); break;
        }
        case 'summon': {
          nameOf[e.unit.uid] = e.unit.cardId;
          const at = removedAt[e.src] || { lane: e.lane, pos: 0 };
          disp.lanes[e.side][at.lane].splice(at.pos, 0, { ...e.unit });
          addLog(`💀 De la tumba de ${label(e.src, e.side)} se levanta un Esqueleto ${e.unit.atk}/${e.unit.hp}.`, 'reveal');
          if (!skip) { renderBoard(); flash(e.unit.uid, 'healed', '💀'); } await wait(600); break;
        }
        case 'transform': {
          nameOf[e.unit.uid] = e.unit.cardId;
          disp.lanes[e.side] = disp.lanes[e.side].map(l => l.map(u => u.uid === e.uid ? { ...e.unit } : u));
          if (e.ghost) {
            addLog(`👻 ¡El Capitán BarbaYeti cae… y vuelve en su forma espectral con ${e.unit.atk}⚔ ${e.unit.hp}❤!`, 'reveal');
            if (!skip) { SFX.reveal(); flash(e.uid, 'dying'); await wait(450); renderBoard(); flash(e.unit.uid, 'buffed', '¡Espectral!'); } await wait(900); break;
          }
          addLog(`🎁 ¡El Barril Sorpresa se rompe! Sale ${label(e.unit.uid, e.side)}.`, 'reveal');
          if (!skip) { flash(e.uid, 'dying'); await wait(450); renderBoard(); flash(e.unit.uid, 'buffed', '¡Sorpresa!'); } await wait(800); break;
        }
        case 'leech':
          disp.hp[e.side] = e.heroHp;
          addLog(`🩸 ${cap(label(e.uid, e.side))} chupa vida: ${e.side === view.you ? 'tu héroe' : 'el héroe rival'} recupera ${e.amount}.`, e.side === view.you ? 'good' : 'bad');
          if (!skip) { renderBars(); flashHero(e.side, `+${e.amount}❤`); } await wait(400); break;
        case 'landing':
          disp.hp[e.targetSide] = e.heroHp;
          addLog(`⚓ ¡Desembarco! ${cap(label(e.uid, e.side))} golpea ${e.targetSide === view.you ? 'a tu héroe' : 'al héroe rival'}: −${e.dmg}.`, e.targetSide === view.you ? 'bad' : 'good');
          if (!skip) { renderBars(); spot(e.uid, 'hero', e.targetSide); flashHero(e.targetSide, `−${e.dmg}`); } await wait(550); break;
        case 'tavern': {
          const u = findUnit(e.side, e.uid); if (u) u.hp = e.hpAfter;
          addLog(`🍺 ${cap(label(e.src, e.side))} invita a una ronda: ${unitName(e.uid)} recupera ${e.amount}.`);
          if (!skip) { renderBoard(); flash(e.uid, 'healed', `+${e.amount}❤`); } await wait(300); break;
        }
        case 'draw': {
          const mine = e.side === view.you, n = e.n === 1 ? '1 carta' : `${e.n} cartas`;
          addLog(`📜 ${label(e.uid, e.side)}: ${mine ? `robarás ${n}` : `el rival robará ${n}`} al empezar la siguiente ronda.`, mine ? 'good' : 'bad');
          if (!skip) flash(e.uid, 'buffed', `+${e.n}🂠`); await wait(380); break;
        }
        case 'recover': {
          const mine = e.side === view.you, n = e.n === 1 ? '1 carta' : `${e.n} cartas`;
          addLog(`♻️ ${label(e.uid, e.side)}: ${mine ? `recuperarás ${n} que ya jugaste` : `el rival recuperará ${n} que ya jugó`} (coste ${e.max} o menos).`, mine ? 'good' : 'bad');
          if (!skip) flash(e.uid, 'buffed', '♻️'); await wait(380); break;
        }
        case 'plunder':
          disp.hp[e.side] = e.heroHp;
          addLog(`💰 Botín de ${label(e.uid, e.side)}: ${e.side === view.you ? 'tu héroe' : 'el héroe rival'} recupera ${e.amount}.`, e.side === view.you ? 'good' : 'bad');
          if (!skip) { renderBars(); flashHero(e.side, `+${e.amount}❤`); } await wait(420); break;
        case 'death':
          addLog(`☠ ${cap(label(e.uid, e.side))}: eliminado.`, 'death');
          if (!skip) { flash(e.uid, 'dying'); SFX.death(); }
          await wait(450);
          disp.lanes[e.side].forEach((l, i) => { const k = l.findIndex(u => u.uid === e.uid); if (k >= 0) removedAt[e.uid] = { lane: i, pos: k }; });
          disp.lanes[e.side] = disp.lanes[e.side].map(l => l.filter(u => u.uid !== e.uid));
          if (!skip) renderBoard(); break;
        case 'deathblast':
          disp.hp[e.targetSide] = e.heroHp;
          addLog(`💥 La Pólvora de ${label(e.uid, e.side)} inflige ${e.dmg} ${e.targetSide === view.you ? 'a tu héroe' : 'al héroe de ' + view.opp.username}.`, e.targetSide === view.you ? 'bad' : 'good');
          if (!skip) { renderBars(); flashHero(e.targetSide, `−${e.dmg}`); SFX.cannon(); } await wait(500); break;
        case 'pull': case 'push': {
          const from = e.t === 'pull' ? e.from : e.lane, to = e.t === 'pull' ? e.lane : e.to;
          const lanes = disp.lanes[e.targetSide];
          let moved = null;
          lanes[from] = lanes[from].filter(u => { if (u.uid === e.target) { moved = u; return false; } return true; });
          if (moved) { moved.hp = e.hpAfter; lanes[to] = e.t === 'push' && e.back ? [...lanes[to], moved] : [moved, ...lanes[to]]; }
          const who = cap(label(e.uid, e.side)), vict = label(e.target, e.targetSide);
          addLog(e.t === 'pull'
            ? `🪝 ${who} arrastra a ${vict} del carril ${from + 1} al ${to + 1}${e.dmg ? ` (−${e.dmg})` : ''}.`
            : `💨 ${who} empuja a ${vict} al carril ${to + 1}${e.dmg ? ` (−${e.dmg})` : ''}.`);
          if (!skip) { renderBoard(); flash(e.target, 'damaged', e.dmg ? `−${e.dmg}` : (e.t === 'pull' ? '🪝' : '💨')); SFX.move(e.t); if (e.t === 'pull') banner('¡Arrastrado!', 800); else banner('¡Empujón!', 800); }
          await wait(800); break;
        }
        case 'wipe':
          addLog('🌊 La Marea Maldita se lleva a todos los personajes del tablero.', 'death');
          if (!skip) { banner('🌊 ¡La marea se los lleva!', 1200); SFX.move('push'); }
          await wait(700);
          disp.lanes = disp.lanes.map(side => side.map(() => []));
          if (!skip) renderBoard(); await wait(400); break;
        case 'shift':
          addLog(`${cap(label(e.uid, e.side))} avanza a primera línea.`);
          if (!skip) renderBoard(); await wait(250); break;
        case 'grow': {
          const u = findUnit(e.side, e.uid); if (u) u.atk = e.atk;
          addLog(`${cap(label(e.uid, e.side))} crece: ataque ${e.atk}.`);
          if (!skip) { renderBoard(); flash(e.uid, 'buffed', `+${e.amount}⚔`); } await wait(300); break;
        }
        case 'regen': {
          const u = findUnit(e.side, e.uid); if (u) u.hp = e.hpAfter;
          addLog(`${cap(label(e.uid, e.side))} bebe ron y recupera ${e.amount}.`);
          if (!skip) { renderBoard(); flash(e.uid, 'healed', `+${e.amount}❤`); } await wait(300); break;
        }
        case 'end':
          disp.hp = e.heroHp;
          addLog(`Fin de la ronda ${c.round}. Vida: tú ${e.heroHp[view.you]}, ${view.opp.username} ${e.heroHp[1 - view.you]}.`, 'round');
          break;
      }
    }
    el.board.querySelectorAll('.lane').forEach(x => x.classList.remove('active'));
    clearSpot();
    render();
    await wait(700);
    animating = false; skip = false; disp = null;
    if (queuedOver) { const o = queuedOver; queuedOver = null; if (queuedState) applyState(queuedState); queuedState = null; showOver(o); return; }
    if (queuedState) { const s = queuedState; queuedState = null; applyState(s); }
    else render();
  }

  async function showOver(o) {
    store.matchId = null;
    const wasOffline = o.mode === 'bot' && !!store.offline;
    const rematchCrew = o.mode === 'bot' ? (wasOffline ? currentCrewId() : o.meta?.crewId) : null;
    const rematchDev = wasOffline ? currentDev() : null;
    if (wasOffline) setTimeout(leaveOffline, 0);
    const title = o.result === 'win' ? '¡VICTORIA!' : o.result === 'loss' ? 'Derrota' : 'Empate';
    if (o.result === 'win') SFX.win(); else if (o.result === 'loss') SFX.lose();
    const rw = o.reward;
    let rank = '';
    if (o.mode === 'public' && rw && rw.before && rw.after) {
      const b = rankInfo(rw.before.points), a = rankInfo(rw.after.points);
      rank = `Rango: ${a.name} · puntos ${rw.before.points} → ${rw.after.points} (${rw.rankPoints >= 0 ? '+' : ''}${rw.rankPoints}${rw.rankBoost ? `, impulso x${rw.rankBoost}` : ''})` +
        (a.level > b.level ? ` · ¡HAS SUBIDO A ${a.name.toUpperCase()}!` : a.level < b.level ? ` · has bajado a ${a.name}` : '') +
        (a.next ? ` · te faltan ${a.next.missing} para ${a.next.name}` : '');
    } else if (o.mode === 'private') rank = 'Partida privada: no cuenta para el rango competitivo.';
    const trophyLine = rw && rw.trophies ? h('div.trophy-delta', `🏆 ${rw.trophies > 0 ? '+' : ''}${rw.trophies} copas` + (rw.trophiesTotal != null ? ` (${rw.trophiesTotal})` : '')) : null;
    const totalDmg = [0, 0], kills = [0, 0];
    for (const r of o.log) { totalDmg[0] += r.damageToHero[0]; totalDmg[1] += r.damageToHero[1]; kills[0] += r.kills[0]; kills[1] += r.kills[1]; }
    const me = o.you, op = 1 - o.you;
    clear(el.overlay).append(h('div.result-wrap',
      h('div.panel.result.' + o.result, { role: 'dialog', 'aria-label': 'Resultado de la partida' },
        h('h1.title', title), h('p.muted', REASON[o.reason] || o.reason, ` · ${o.rounds} ronda(s)`),
        h('div.result-heroes', o.heroes.map((x, i) => h('div.rhero' + (i === me ? '.me' : ''), pirateArt(x.look), h('b', x.name), h('div', `❤ ${Math.max(0, x.hp)}`)))),
        h('div.result-summary',
          h('div', `Daño a héroes: tú infligiste ${totalDmg[op]}, recibiste ${totalDmg[me]}.`),
          h('div', `Personajes eliminados: tú ${kills[me]}, rival ${kills[op]}.`)),
        o.mode === 'tournament' ? h('div.reward', h('div.big', '🏆 Partida de torneo'), h('div.small.muted', `«${o.meta?.tournamentName || 'Torneo'}»: el resultado ya cuenta en el cuadro. Las partidas de torneo no dan doblones ni puntos de rango; el premio se reparte al final.`)) :
        o.mode === 'bot' && store.offline ? h('div.reward', h('div.big', 'Partida de prueba'), h('div.small.muted', 'Las partidas de prueba del panel no dan doblones.')) :
        o.mode === 'bot' && rw ? h('div.reward', h('div.big', rw.coins > 0 ? `+${rw.coins} ● doblones` : 'Sin doblones'), h('div.small.muted', rw.formula),
          rw.remainingToday != null && !rw.limitReached ? h('div.small', `Victorias con premio que te quedan hoy: ${rw.remainingToday}`) : null, trophyLine) :
        rw ? h('div.reward',
          h('div.big', `+${rw.coins} ● doblones`),
          h('div.small.muted', 'Cálculo: ', rw.formula),
          rw.multipliers.length ? h('div.small', 'Multiplicadores aplicados: ', rw.multipliers.map(m => `${m.name} x${m.value}`).join(', ')) : h('div.small.muted', 'Sin multiplicadores activos.'),
          rank ? h('div.small', rank) : null, trophyLine) : h('div.warn', 'No se pudo registrar la recompensa. Si el problema sigue, avísanos.'),
        h('div.row.wrap.center',
          h('a.btn', { href: '#/inicio' }, 'Volver al menú'),
          o.mode === 'tournament'
            ? h('a.btn.gold', { href: '#/torneos/' + (o.meta?.tournamentId || '') }, 'Ver el cuadro del torneo')
            : o.mode === 'bot'
            ? h('a.btn.gold', { href: '#/jugar' }, 'Elegir otra batalla')
            : h('button.btn.gold', { onclick: async () => {
              const r = await request('queue:join');
              if (!r.ok) toast(r.error, 'error');
              location.hash = '#/jugar';
            } }, 'Volver a jugar')))));
    refreshMe().catch(() => {});
  }

  // ---------- arranque ----------
  (async () => {
    const r = await send('match:state', { matchId: store.matchId });
    if (!alive) return;
    if (!r.ok) {
      clear(root).append(h('div.center-screen', h('div.panel', h('h2', 'No estás en ninguna partida'), h('p.muted', r.error),
        h('a.btn.gold', { href: '#/jugar' }, 'Ir a jugar'))));
      return;
    }
    store.matchId = r.state.matchId;
    addLog(`Partida contra ${r.state.opp.username}.`);
    if (r.state.tide) { addLog(`${r.state.tide.icon} Marea de la semana: ${r.state.tide.name}. ${r.state.tide.desc}`, 'reveal'); if (r.state.round <= 1) setTimeout(() => banner(`${r.state.tide.icon} ${r.state.tide.name}`, 2200), 300); }
    applyState(r.state);
  })();
  clockT = setInterval(tickClock, 500);

  return () => { alive = false; clearInterval(clockT); offs.forEach(f => f()); document.removeEventListener('click', closeEmotes); };
}
