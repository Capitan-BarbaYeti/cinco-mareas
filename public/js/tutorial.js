// ============================================================
// TUTORIAL INICIAL: una partida guiada contra un bot muy flojo.
// Un recuadro de ayuda explica cada paso y resalta dónde tocar.
// Al terminar (se gane o se pierda) se regala un Cofre del Náufrago, una vez.
// ============================================================
import { store, h, on, api, modal, refreshMe, toast } from './core.js';
import { startBotMatch } from './offline.js';

const rep = (id, n) => Array(n).fill(id);
export const TUTORIAL_CREW = {
  id: 'tutorial', stars: 0, name: 'Los Novatos del Muelle', captain: 'Grumete Patapalo',
  look: { piel: 'p2', cara: 'wide', gesto: 'grim', pelo: 'corto', barba: 'ninguna', colorBarba: 'rubio', sombrero: 'gorra', ropa: 'rayas', extras: [] },
  heroId: 'h_anclas', hp: 12,
  deck: [...rep('c_loro', 3), ...rep('c_mono', 3), ...rep('c_grumete', 3), ...rep('c_cocinero', 3), ...rep('c_marinero', 3)],
  ai: { samples: 1, noise: 30, skip: .45 },
};

let active = null;

export async function offerTutorial() {
  const r = await modal('¡Bienvenido a Cinco Mareas!', h('div',
    h('p', 'Te enseño a jugar en una partida de práctica de unos 3 minutos contra un grumete novato.'),
    h('p', h('b', '🎁 Al terminarla te regalamos un Cofre del Náufrago'), ' (4 cartas, al menos una rara).'),
    h('p.small.muted', 'Puedes hacerlo luego desde «Jugar».')),
    [{ label: 'Más tarde', value: 'later' }, { label: '¡Vamos!', value: 'go', primary: true }]);
  try { localStorage.setItem('cm_tut_offered', '1'); } catch {}
  if (r === 'go') startTutorial();
}

export async function startTutorial() {
  stop();
  const ok = await modal('Cómo se gana', h('div.tut-intro',
    h('p', '⚓ Cada jugador tiene un ', h('b', 'capitán con vida'), '. Gana quien deje al capitán rival a 0.'),
    h('p', '🃏 En cada ronda, los dos colocáis cartas ', h('b', 'en secreto'), ' en ', h('b', '5 carriles'), '. Cuando ambos confirmáis, se revela todo y se combate.'),
    h('p', '⚡ Colocar cartas cuesta ', h('b', 'energía'), ': 2 en la primera ronda y 1 más cada ronda (hasta 6).'),
    h('p', '🗡 En combate, cada personaje golpea al que tiene enfrente. ', h('b', 'Si enfrente no hay nadie, golpea directamente al capitán enemigo.'))),
    [{ label: 'Cancelar', value: null }, { label: 'Empezar la partida', value: 'go', primary: true }]);
  if (ok !== 'go') return;
  active = { step: 0, round: 0, phase: null, offs: [], box: null, timer: null, done: false };
  active.box = h('div.tut-coach', { role: 'status' });
  document.body.append(active.box);
  active.offs.push(on('match:state', s => { const st = s.state || s; if (st?.round) { active.round = st.round; active.phase = st.phase; } tick(); }));
  active.offs.push(on('match:combat', () => { active.phase = 'combat'; tick(); }));
  active.offs.push(on('match:over', over));
  active.timer = setInterval(tick, 300);
  await startBotMatch(TUTORIAL_CREW, { starterDeck: true, myHp: 25 });
}

function stop() {
  if (!active) return;
  clearInterval(active.timer); active.offs.forEach(f => f()); active.box?.remove();
  document.querySelectorAll('.tut-glow').forEach(e => e.classList.remove('tut-glow'));
  active = null;
}

const $ = sel => document.querySelector(sel);
const confirmBtn = () => $('.btnrow .btn.gold.big');
const inPrep = () => active.phase === 'prep';

// Pasos: round = ronda en la que aparece; until = condición para avanzar (si no, botón «Entendido»)
const STEPS = [
  { round: 1, prep: true, glow: '.pbar', text: 'Arriba está el capitán rival y abajo el tuyo, con su vida (♥). ¡Vamos a por él!' },
  { round: 1, prep: true, glow: '.hand', text: 'Estas son tus cartas. El número azul de la esquina es lo que cuesta en energía, ⚔ es su ataque y ♥ su vida. Ahora tienes 2 de energía.' },
  { round: 1, prep: true, glow: '.hand', text: 'Toca una carta que puedas pagar para elegirla.', until: () => !!$('.hand .card.selected') },
  { round: 1, prep: true, glow: '.target', text: 'Ahora pulsa «Colocar» en uno de los 5 carriles.', until: () => /Confirmar \(/.test(confirmBtn()?.textContent || '') },
  { round: 1, prep: true, glow: '.btnrow .btn.gold.big', text: '¡Bien! El rival no verá tu carta hasta que los dos confirméis. Si te sobra energía puedes colocar otra. Cuando quieras, pulsa «Confirmar».', until: () => !inPrep() },
  { round: 1, prep: false, text: '¡Al combate! Los carriles se resuelven de izquierda a derecha. Fíjate: si un personaje no tiene a nadie enfrente, golpea directamente al capitán enemigo.' },
  { round: 2, prep: true, text: 'Ronda 2: ahora tienes 3 de energía y has robado 2 cartas nuevas. Los personajes que siguen vivos se quedan en el tablero.' },
  { round: 2, prep: true, glow: '.hand', text: 'Regla BFF: en un carril caben 2 personajes (delante y detrás) solo si al menos uno lleva la etiqueta BFF. El de delante recibe los golpes y el de detrás queda protegido.' },
  { round: 2, prep: true, glow: '.board', text: 'Coloca tus cartas donde más daño hagan (los carriles vacíos del rival son una invitación) y confirma.', until: () => !inPrep() },
  { round: 3, prep: true, text: 'Truco: cuando no estés colocando, toca cualquier carta para leer su habilidad. Coraza, Emboscada, Veneno… cambian mucho los combates.' },
  { round: 3, prep: true, text: '¡Ya sabes lo básico! Termina tú solo la partida. ¡A por ese grumete!' },
];

function tick() {
  if (!active || active.done) return;
  document.querySelectorAll('.tut-glow').forEach(e => e.classList.remove('tut-glow'));
  if (!document.body.classList.contains('in-match')) { active.box.hidden = true; return; }
  let s = STEPS[active.step];
  // Si la partida ya ha avanzado (p. ej. confirmó antes de leer), saltamos pasos viejos.
  while (s && (active.round > s.round || (active.round === s.round && s.prep && !inPrep() && !s.until))) { active.step++; s = STEPS[active.step]; }
  if (!s) { active.box.hidden = true; return; }
  const ready = active.round === s.round && (s.prep ? inPrep() || !!s.until : !inPrep());
  if (!ready) { active.box.hidden = true; return; }
  if (s.until && s.until()) { active.step++; return tick(); }
  if (s.glow) document.querySelectorAll(s.glow).forEach(e => e.classList.add('tut-glow'));
  if (active.box.dataset.step !== String(active.step)) {
    active.box.dataset.step = String(active.step);
    active.box.replaceChildren(
      h('div.tut-head', '🦜 Tutorial ', h('span.small.muted', `${Math.min(active.step + 1, STEPS.length)}/${STEPS.length}`)),
      h('p', s.text),
      h('div.row', s.until ? null : h('button.btn.gold.small', { onclick: () => { active.step++; tick(); } }, 'Entendido'),
        h('button.btn.small', { onclick: () => { active.done = true; active.box.hidden = true; } }, 'Ocultar ayuda')));
  }
  active.box.hidden = false;
}

async function over(o) {
  if (!active) return;
  const won = o?.winner === o?.you;
  stop();
  let r;
  try { r = await api('/tutorial/complete', { method: 'POST', body: {} }); } catch (e) { toast(e.message, 'error'); }
  await new Promise(res => setTimeout(res, 1500));
  if (r?.granted) {
    await modal(won ? '¡Victoria! Tutorial completado' : 'Tutorial completado', h('div',
      h('p', won ? '¡Has hundido al grumete! ' : 'Esta vez ganó el grumete, pero ya sabes jugar. '),
      h('p', h('b', '🎁 Tu premio: un Cofre del Náufrago.'))), [{ label: '¡Abrirlo!', primary: true }]);
    const { openChest } = await import('./views/shop.js');
    await openChest(r.chest, r.granted, store.me?.collection || {});
    await refreshMe().catch(() => {});
  }
  await modal('¿Y ahora qué?', h('div.tut-next',
    h('p', '⚔ ', h('b', 'Jugar'), ': contra bots (dan doblones), partidas online con rango, o salas privadas con amigos.'),
    h('p', '🃏 ', h('b', 'Colección'), ': mira tus cartas y arma tu mazo de 15.'),
    h('p', '🏴‍☠️ ', h('b', 'Mi pirata'), ': personaliza tu personaje.'),
    h('p', '🏆 ', h('b', 'Torneos'), ' y ', h('b', 'Temporada'), ': compite, sube de rango y gana premios.'),
    h('p.small.muted', 'En cada sección tienes un botón «?» con una explicación rápida.')),
    [{ label: '¡A navegar!', primary: true }]);
  location.hash = '#/inicio';
}
