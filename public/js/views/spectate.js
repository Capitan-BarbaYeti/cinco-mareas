// Ver en directo la partida de un amigo: solo lo público (formaciones reveladas,
// vida y registro del combate). Las cartas en la mano nunca se ven.
import { h, clear, on, request, cardEl, avatarEl, pirateArt, toast } from '../core.js';
import { CARD_BY_ID } from '/shared/cards.js';
import { SFX, cardVoice } from '../sfx.js';

const PHASE = { prep: 'Preparando formaciones…', reveal: 'Revelando…', combat: 'Combate', over: 'Partida terminada' };
const sleep = ms => new Promise(r => setTimeout(r, ms));

export async function renderSpectate(root) {
  const friendId = Number(location.hash.split('/')[2]);
  const r = await request('match:watch', { userId: friendId });
  if (!r.ok) {
    clear(root).append(h('div.panel', h('h2', '👁 Ver partida'), h('p', r.error), h('a.btn', { href: '#/amigos' }, 'Volver a Amigos')));
    return;
  }
  let view = r.view, alive = true, busyAnim = false;
  const fs = r.friendSide; // el amigo se muestra abajo
  const order = [1 - fs, fs];
  const bars = order.map(() => h('div.spec-bar'));
  const board = h('div.spec-board');
  const status = h('div.spec-status');
  const log = h('div.spec-log');
  const addLog = (t, cls = '') => { log.prepend(h('div.small' + (cls ? '.' + cls : ''), t)); while (log.children.length > 60) log.lastChild.remove(); };
  const cardOf = (side, uid, lanes) => { for (const l of lanes[side]) { const u = l.find(x => x.uid === uid); if (u) return u.cardId; } return null; };
  const name = (side, uid, lanes) => { for (const l of lanes[side]) { const u = l.find(x => x.uid === uid); if (u) return CARD_BY_ID[u.cardId]?.name || 'alguien'; } return 'alguien'; };

  function drawBars(hp = view.sides.map(s => s.hp)) {
    order.forEach((side, k) => {
      const s = view.sides[side];
      clear(bars[k]).append(pirateArt(s.look), h('div',
        h('div.row', avatarEl(s.avatar, 22, s.look), h('b', s.username), side === fs ? h('span.tag.gold', 'tu amigo') : null),
        h('div.hpbar', h('div', { style: { width: Math.max(0, 100 * hp[side] / (s.maxHp || 20)) + '%' } }), h('span', `♥ ${Math.max(0, hp[side])} / ${s.maxHp}`)),
        h('div.small.muted', view.phase === 'prep' ? (s.confirmed ? '✔ Formación lista' : 'Pensando…') : `${s.handCount} carta(s) en la mano`)));
    });
  }
  function drawBoard(lanes = view.sides.map(s => s.board)) {
    clear(board).append(...[0, 1, 2, 3, 4].map(L => h('div.spec-lane',
      h('div.spec-col', [...(lanes[order[0]][L] || [])].reverse().map(u => cardEl(u.cardId, { compact: true, stats: u }))),
      h('span.lane-num', String(L + 1)),
      h('div.spec-col', (lanes[order[1]][L] || []).map(u => cardEl(u.cardId, { compact: true, stats: u }))))));
  }
  const drawStatus = () => { status.textContent = `Ronda ${view.round} · ${PHASE[view.phase] || ''}`; };
  const drawAll = () => { drawBars(); drawBoard(); drawStatus(); };

  async function combat(c) {
    busyAnim = true;
    const lanes = c.revealed.map(side => side.map(l => l.map(u => ({ ...u }))));
    const hp = view.sides.map(s => s.hp);
    view.phase = 'combat'; drawStatus(); drawBoard(lanes); SFX.reveal();
    addLog(`— Ronda ${c.round}: se revelan las formaciones —`, 'lg-lane');
    await sleep(900);
    for (const e of c.events) {
      if (!alive) return;
      if (e.t === 'hit') {
        if (e.target === 'hero') { hp[e.targetSide] = e.heroHp; addLog(`${name(e.side, e.src, lanes)} golpea al capitán de ${view.sides[e.targetSide].username}: −${e.dmg}`); cardVoice(cardOf(e.side, e.src, lanes), 'attack', e.dmg); SFX.heroHit(); drawBars(hp); }
        else { for (const l of lanes[e.targetSide]) { const u = l.find(x => x.uid === e.target); if (u) u.hp = e.hpAfter; } addLog(`${name(e.side, e.src, lanes)} golpea a ${name(e.targetSide, e.target, lanes)}: −${e.dmg}`); cardVoice(cardOf(e.side, e.src, lanes), 'attack', e.dmg); drawBoard(lanes); }
        await sleep(450);
      } else if (e.t === 'death') {
        addLog(`☠ ${name(e.side, e.uid, lanes)} cae.`, 'death'); SFX.death();
        lanes[e.side] = lanes[e.side].map(l => l.filter(u => u.uid !== e.uid)); drawBoard(lanes); await sleep(350);
      } else if (e.t === 'pull' || e.t === 'push') {
        const from = e.t === 'pull' ? e.from : e.lane, to = e.t === 'pull' ? e.lane : e.to, L2 = lanes[e.targetSide];
        let mv = null; L2[from] = L2[from].filter(u => { if (u.uid === e.target) { mv = u; return false; } return true; });
        if (mv) { mv.hp = e.hpAfter; L2[to] = e.t === 'push' && e.back ? [...L2[to], mv] : [mv, ...L2[to]]; }
        addLog(`${e.t === 'pull' ? '🪝' : '💨'} ${name(e.side, e.uid, lanes)} ${e.t === 'pull' ? 'arrastra' : 'empuja'} a ${mv ? CARD_BY_ID[mv.cardId]?.name : 'alguien'} al carril ${to + 1}`);
        SFX.move(e.t); drawBoard(lanes); await sleep(600);
      } else if (e.t === 'transform') {
        lanes[e.side] = lanes[e.side].map(l => l.map(u => u.uid === e.uid ? { ...u, ...e.unit } : u));
        addLog(e.ghost ? `👻 El Capitán BarbaYeti vuelve en su forma espectral.` : `🎁 Sale ${CARD_BY_ID[e.unit.cardId]?.name}.`, 'death'); SFX.reveal(); drawBoard(lanes); await sleep(600);
      } else if (e.t === 'draw' || e.t === 'recover') {
        addLog(`${e.t === 'draw' ? '📜' : '♻️'} ${view.sides[e.side].username} ${e.t === 'draw' ? 'robará' : 'recuperará'} ${e.n === 1 ? '1 carta' : e.n + ' cartas'}.`, 'round');
      } else if (e.t === 'wipe') { addLog('🌊 La marea se lleva a todos.', 'death'); for (const sd of [0, 1]) lanes[sd] = lanes[sd].map(() => []); drawBoard(lanes); await sleep(500);
      } else if (e.t === 'deathblast') { hp[e.targetSide] = e.heroHp; SFX.cannon(); drawBars(hp); await sleep(400); }
      else if (e.t === 'end') { addLog(`Fin de la ronda: ${view.sides[0].username} ${e.heroHp[0]} · ${view.sides[1].username} ${e.heroHp[1]}`, 'round'); }
    }
    busyAnim = false;
    if (pendingState) { view = pendingState; pendingState = null; drawAll(); }
  }
  let pendingState = null;
  const offs = [
    on('spect:state', s => { if (s.matchId !== view.matchId) return; if (busyAnim) pendingState = s; else { view = s; drawAll(); } }),
    on('spect:combat', c => { if (c.matchId === view.matchId) combat(c); }),
    on('spect:over', o => {
      if (o.matchId !== view.matchId) return;
      const txt = o.winner == null ? 'Empate.' : `🏆 Gana ${o.names[o.winner]}.`;
      setTimeout(() => { addLog(txt, 'round'); status.textContent = 'Partida terminada · ' + txt; if (o.winner === fs) SFX.win(); }, busyAnim ? 2500 : 0);
    }),
  ];
  clear(root).append(h('div.spectate',
    h('div.row.spread', h('h1.title.sm', '👁 En directo'), h('a.btn.small', { href: '#/amigos', onclick: () => request('match:unwatch') }, 'Dejar de mirar')),
    h('p.small.muted', 'Solo ves lo que ya se ha revelado: las cartas de la mano y las formaciones secretas no se muestran.'),
    h('div.spec-layout', h('div', bars[0], status, board, bars[1]), h('aside.panel.spec-side', h('h3', 'Registro'), log))));
  drawAll();
  return () => { alive = false; offs.forEach(f => f()); request('match:unwatch'); };
}
