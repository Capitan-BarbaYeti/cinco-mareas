// Camino de arenas: las 10 arenas, tus copas, sus cartas y sus premios.
import { store, h, clear, refreshMe, cardEl, cardDetail, modal } from '../core.js';
import { artImg } from '../art.js';
import { ARENAS, TROPHIES, CHEST_ARENA, TRADE_FREE_GAP } from '/shared/arenas.js';
import { GAME_CONFIG } from '/shared/config.js';

const chestName = id => GAME_CONFIG.economy.chests.find(c => c.id === id)?.name || 'Cofre';

export async function renderArenas(root) {
  await refreshMe({ maxAge: 3000 });
  const a = store.me.arena;
  const owned = store.me.collection || {};
  const pct = a.next ? Math.round(100 * (a.trophies - ARENAS[a.arena - 1].min) / (a.next.min - ARENAS[a.arena - 1].min)) : 100;
  const unlockedChests = n => Object.entries(CHEST_ARENA).filter(([, x]) => x === n).map(([id]) => chestName(id));

  const road = h('div.arena-road', [...ARENAS].reverse().map(ar => {
    const state = ar.n < a.arena ? 'done' : ar.n === a.arena ? 'current' : 'locked';
    const have = ar.cards.filter(id => owned[id]).length;
    return h('section.panel.arena-step.' + state, { id: 'arena-' + ar.n },
      h('div.arena-art', { html: artImg('arena_' + ar.n) }, h('span.arena-num', String(ar.n))),
      h('div.arena-info',
        h('div.row.spread', h('h2', `${ar.icon} ${ar.name}`), h('span.tag' + (state === 'locked' ? '' : '.gold'), state === 'done' ? '✔ Superada' : state === 'current' ? '⬅ Estás aquí' : `🏆 ${ar.min}`)),
        ar.reward ? h('p.small', '🎁 Al llegar: ', h('b', `${ar.reward.coins} ●`), ' y ', h('b', ar.reward.chests.map(chestName).join(' + ')),
          unlockedChests(ar.n).length ? h('span', ' · desbloquea en la Tienda el ', h('b', unlockedChests(ar.n).join(', '))) : null) : h('p.small.muted', 'La arena donde empieza todo pirata.'),
        h('p.small.muted', `Cartas de esta arena (${have}/${ar.cards.length} en tu colección):`),
        h('div.arena-cards', ar.cards.map(id => h('div.arena-card' + (owned[id] ? '.have' : ''), { title: 'Ver carta' }, cardEl(id, { compact: true, onClick: () => cardDetail(id) }))))));
  }));

  clear(root).append(h('div.arenas',
    h('h1.title.sm', '🏆 Arenas'),
    h('section.panel.arena-now',
      h('div.arena-art.big', { html: artImg('arena_' + a.arena) }),
      h('div',
        h('div.small.muted', `Arena ${a.arena} de ${ARENAS.length}`),
        h('h2', `${ARENAS[a.arena - 1].icon} ${a.name}`),
        h('div.trophies-big', `🏆 ${a.trophies} copas`),
        h('div.rank-bar.big', h('span', { style: { width: pct + '%', background: 'var(--gold)' } })),
        h('p.small.muted', a.next ? `Te faltan ${a.next.min - a.trophies} copas para ${a.next.name}.` : '¡Has llegado a la última arena!'),
        h('details.arena-rules', h('summary', '¿Cómo funcionan las copas?'),
          h('ul.small',
            h('li', `Partidas públicas: victoria +${TROPHIES.public.win}, empate +${TROPHIES.public.draw}, derrota ${TROPHIES.public.loss}.`),
            h('li', `Contra bots: solo al ganar, de +${TROPHIES.bot(1)} (1 estrella) a +${TROPHIES.bot(5)} (5 estrellas).`),
            h('li', `Torneos, según hasta dónde llegues: campeón +${TROPHIES.tournament.champion}, subcampeón +${TROPHIES.tournament.runnerUp}, el resto +${TROPHIES.tournament.base} y +${TROPHIES.tournament.perWin} por cada partida ganada.`),
            h('li', 'Las salas privadas no dan copas. Las partidas de menos de 2 rondas contra bots, tampoco.'),
            h('li', 'Las copas no se reinician con la temporada. Puedes perder copas, pero nunca bajas de la arena más alta a la que llegaste.'),
            h('li', 'En los cofres solo salen cartas de tu arena y de las anteriores. Las de arenas más altas se pueden conseguir por intercambio.'),
            h('li', `Intercambiar con alguien con más de ${TRADE_FREE_GAP} copas de diferencia cuesta doblones a los dos; cuanta más diferencia, más caro.`))))),
    road));
  setTimeout(() => document.getElementById('arena-' + a.arena)?.scrollIntoView({ block: 'center' }), 100);
}

// Celebración al subir de arena (si subes varias a la vez, salen una detrás de otra)
let queue = Promise.resolve();
export function arenaUpModal(d) {
  queue = queue.then(() => showArenaUp(d)).catch(() => {});
  return queue;
}
function showArenaUp(d) {
  const ar = ARENAS[d.arena - 1];
  if (!ar) return;
  return modal(`${ar.icon} ¡Nueva arena!`, h('div.arena-up',
    h('div.arena-art.big', { html: artImg('arena_' + ar.n) }),
    h('h2', ar.name),
    h('p', 'Ganas ', h('b', `${d.coins} doblones`), ' y ', h('b', d.chests.map(chestName).join(' + ')), ' (están en tus regalos de Inicio).'),
    h('p.small', `A partir de ahora te pueden salir en los cofres estas ${ar.cards.length} cartas:`),
    h('div.arena-cards', ar.cards.map(id => cardEl(id, { compact: true })))),
    [{ label: 'Ver arenas', value: 'go' }, { label: '¡Genial!', primary: true }]).then(v => { if (v === 'go') location.hash = '#/arenas'; });
}
