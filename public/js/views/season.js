import { h, clear, api, toast, busy, timeLeft, avatarEl, refreshMe, rankEmblem } from '../core.js';
import { RANKS } from '/shared/ranks.js';
import { HERO_BY_ID } from '/shared/cards.js';

const RESULT = { win: 'Victoria', loss: 'Derrota', draw: 'Empate' };
const REASON = { ko: 'KO', double_ko: 'Doble KO', max_rounds: 'Límite de rondas', abandon: 'Abandono', surrender: 'Rendición' };

export async function renderSeason(root) {
  const data = await api('/season');
  const hist = (await api('/matches')).matches;
  const { season, me, tiers, leaderboard, events } = data;
  const maxPts = tiers[tiers.length - 1].points;
  const pct = Math.min(100, (me.points / maxPts) * 100);

  const track = h('div.tier-track',
    h('div.tier-bar', h('div.tier-fill', { style: { width: pct + '%' } })),
    h('div.tiers', tiers.map(t => h('div.tier' + (t.claimed ? '.claimed' : t.available ? '.available' : ''), { style: { left: (t.points / maxPts * 100) + '%' } },
      h('div.tier-pts', `${t.points} pts`), h('div.tier-coins', `${t.coins} ●`),
      t.available ? h('button.btn.small.gold', { onclick: e => busy(e.target, async () => {
        const r = await api('/season/claim', { method: 'POST', body: { tier: t.tier } });
        toast(`+${r.granted} doblones recogidos.`); await refreshMe(); renderSeason(root);
      }) }, 'Recoger') : h('div.small.muted', t.claimed ? '✔ Recogida' : 'Bloqueada')))));

  const rk = me.rank;
  const rankPanel = h('section.panel.rank-panel',
    h('div.rank-head', rankEmblem(rk.level, rk.color, 64),
      h('div', h('div.muted.small', 'Tu rango competitivo'), h('h2', rk.name), h('div.small', `${rk.points} puntos`),
        rk.next ? h('div.rank-prog', h('div.rank-bar.big', h('span', { style: { width: Math.round(rk.progress * 100) + '%', background: rk.color } })),
          h('div.small.muted', `Te faltan ${rk.next.missing} puntos para ${rk.next.name}`)) : h('div.small', '¡Has llegado a lo más alto!'))),
    h('p.small.muted', 'Solo cuentan las partidas competitivas (buscar partida pública). Ganar suma 3 puntos y empatar 1. A partir de Contramaestre, perder resta puntos, y cuanto más alto estás, más resta. El rango vuelve a cero cada temporada y, al terminar, cobras doblones según el rango al que hayas llegado.'),
    h('div.table-wrap', h('table.lb.rank-table',
      h('thead', h('tr', h('th', ''), h('th', 'Rango'), h('th', 'Desde'), h('th', 'Perder resta'), h('th', 'Premio de temporada'))),
      h('tbody', data.ranks.map(r => h('tr' + (r.level === rk.level ? '.me' : ''),
        h('td', rankEmblem(r.level, r.color, 22)), h('td', r.name), h('td', `${r.min} pts`), h('td', r.lose ? `−${r.lose}` : '—'), h('td', r.seasonCoins ? `${r.seasonCoins} ●` : '—')))))));

  const table = h('table.lb',
    h('thead', h('tr', h('th', '#'), h('th', 'Pirata'), h('th', 'Rango'), h('th', 'Pts'), h('th', 'V'), h('th', 'D'), h('th', 'E'))),
    h('tbody', leaderboard.length ? leaderboard.map(r => h('tr' + (r.me ? '.me' : ''),
      h('td', String(r.pos)), h('td', h('span.row', avatarEl(r.avatar, 22), r.username)), h('td', rankEmblem(r.rank, RANKS[r.rank - 1].color, 20)), h('td', String(r.points)),
      h('td', String(r.wins)), h('td', String(r.losses)), h('td', String(r.draws))))
      : h('tr', h('td', { colspan: 7 }, 'Nadie ha jugado todavía esta temporada. ¡Sé el primero!'))));

  clear(root).append(h('div.season',
    h('h1.title.sm', season.name),
    h('div.grid3',
      h('div.panel.stat-box', h('div.muted', 'Termina en'), h('b.big', timeLeft(season.endsAt)), h('div.small.muted', new Date(season.endsAt).toLocaleString('es-ES'))),
      h('div.panel.stat-box', h('div.muted', 'Tu posición'), h('b.big', me.position ? `#${me.position}` : '—'), h('div.small.muted', `${me.points} puntos`)),
      h('div.panel.stat-box', h('div.muted', 'Victorias · Derrotas · Empates'), h('b.big', `${me.wins} · ${me.losses} · ${me.draws}`), h('div.small.muted', 'Solo partidas competitivas'))),
    rankPanel,
    h('section.panel', h('h2', 'Recompensas por puntos'), track),
    h('section.panel', h('h2', 'Eventos y multiplicadores'),
      events.length ? h('ul.events', events.map(e => h('li.event', h('b', e.name), e.multiplier !== 1 ? h('span.mult', `x${e.multiplier}`) : null,
        h('span.muted.small', ` · termina en ${timeLeft(e.ends_at)}`), e.description ? h('div.small', e.description) : null)))
        : h('p.muted', 'No hay eventos activos.')),
    h('div.grid2',
      h('section.panel', h('h2', 'Clasificación'), h('div.table-wrap', table)),
      h('section.panel', h('h2', 'Últimas partidas'),
        hist.length ? h('ul.history', hist.map(m => h('li.' + m.result,
          h('b', RESULT[m.result]), h('span', ` contra ${m.opponent}`),
          h('span.muted.small', ` · ${REASON[m.reason] || m.reason} · ${m.rounds} rondas · ${HERO_BY_ID[m.myHero]?.name || ''}`),
          h('span.coins-won', m.coins ? `+${m.coins} ●` : '')))) : h('p.muted', 'Todavía no has jugado ninguna partida.')))));
}
