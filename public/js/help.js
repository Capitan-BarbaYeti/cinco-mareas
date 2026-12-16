// Explicaciones rápidas de cada sección. Salen solas la primera vez que entras
// y luego con el botón «?» de arriba a la derecha.
import { h, modal } from './core.js';
import { GAME_CONFIG as C } from '/shared/config.js';

const p = (...k) => h('p', ...k);
const b = t => h('b', t);

export const HELP = {
  jugar: ['⚔ Jugar', () => [
    p(b('Partida pública:'), ` te empareja con otro jugador. Ganar da ${C.rewards.baseWinCoins} doblones y ${C.rewards.rankPoints.win} puntos de rango (empate: la mitad de doblones y ${C.rewards.rankPoints.draw} punto).`),
    p(b('Sala privada:'), ' crea una sala y pasa el código a un amigo. No da puntos de rango.'),
    p(b('Contra bots:'), ` cinco tripulaciones de 1 a 5 estrellas. Ganar da de ${Math.min(...Object.values(C.bots.rewards))} a ${Math.max(...Object.values(C.bots.rewards))} doblones (máximo ${C.bots.dailyRewardedWins} victorias pagadas al día).`),
    p(b('Tutorial:'), ' una partida guiada para aprender lo básico.'),
  ]],
  coleccion: ['🃏 Colección', () => [
    p('Aquí ves todas tus cartas y armas tus ', b('mazos'), `: exactamente ${C.deck.size} cartas (${C.deck.drawCards} de ellas de robo, del set «Mapas y Botines»), máximo ${C.deck.maxCopies} copias de cada una (${C.deck.maxCopiesLegendary} si es legendaria).`),
    p('El mazo marcado como ', b('activo'), ' es el que usas en las partidas.'),
    p(b('Repetidas e intercambios:'), ' las copias que no usas en tu mazo se pueden cambiar con otros jugadores o desguazar por doblones.'),
    p(b('Retratos:'), ` reúne ${C.economy.portraitCopies} copias de una carta y podrás usar su dibujo como imagen de perfil.`),
  ]],
  tienda: ['⚓ Tienda', () => [
    p(b('Cofres:'), ' cartas al azar. Cuanto más caro, mejores probabilidades. El del Náufrago asegura una rara; el del Capitán, una épica.'),
    p(b('Cartas sueltas:'), ' siempre las mismas cuatro. Las demás solo salen en cofres o por intercambio.'),
    p('Todo se paga con doblones ganados jugando. ', b('No hay pagos con dinero real.')),
  ]],
  torneos: ['🏆 Torneos', () => [
    p(b('Oficiales:'), ' los organiza el juego. Entrada gratis y premio en doblones.'),
    p(b('De jugadores:'), ' crea el tuyo, públicos o solo para amigos. Puedes poner premio de tu bolsillo y/o inscripción: todo va a un bote que se reparte 70 % campeón, 30 % subcampeón.'),
    p('Es eliminatoria directa. Cuando te toque, pulsa ', b('«Jugar mi partida»'), `. Cada ronda tiene ${C.tournaments.roundMinutes} minutos: si tu rival no aparece, ganas tú.`),
  ]],
  temporada: ['🧭 Temporada', () => [
    p('Las partidas públicas dan puntos de rango. Hay 10 rangos, de Grumete a Leyenda de las Cinco Mareas. Los primeros se suben rápido; los últimos cuestan mucho, y a partir de Contramaestre perder resta puntos.'),
    p('Al acabar la temporada cobras doblones según tu rango, y los puntos vuelven a empezar. Pero durante la primera semana de la nueva tienes un impulso: los puntos que ganas se multiplican, más cuanto más alto terminaste.'),
    p('Llegar a ', b('Capitán Pirata'), ' desbloquea para siempre la piel ', b('Capitán Fantasma'), ' para tu pirata.'),
  ]],
  pirata: ['🏴‍☠️ Mi pirata', () => [
    p('Así te ven los demás en las partidas y en tu perfil.'),
    p('Toca cualquier pieza para ', b('probártela gratis'), '. Las de pago llevan su precio: cómpralas aquí mismo y luego pulsa ', b('«Guardar mi pirata»'), '.'),
    p('Todos los tonos de piel son gratis. La piel Capitán Fantasma se gana llegando a Capitán Pirata.'),
  ]],
  amigos: ['🤝 Amigos', () => [
    p('Añade amigos por su nombre de pirata. Verás quién está conectado, podrás invitarles a una partida privada y mirar sus partidas en directo.'),
    p(b('Invita a gente nueva:'), ` con tu enlace de invitación (en Inicio) ganas ${C.referral.reward} doblones por cada pirata que se una y juegue.`),
  ]],
  mensajes: ['🦜 Mensajes', () => [
    p('Mensajes privados con otros piratas. Puedes bloquear o denunciar a quien moleste.'),
  ]],
};

export function showHelp(name) {
  const e = HELP[name];
  if (!e) return;
  return modal(e[0], h('div.help-body', e[1]()), [{ label: '¡Entendido!', primary: true }]);
}

// Botón «?» para la página; la primera vez que se entra se abre sola.
export function helpButton(name) {
  if (!HELP[name]) return null;
  return h('button.btn.small.help-btn', { onclick: () => showHelp(name), title: 'Cómo funciona', 'aria-label': 'Cómo funciona esta sección' }, '?');
}
export function maybeAutoHelp(name) {
  if (!HELP[name]) return;
  const k = 'cm_help_' + name;
  try { if (localStorage.getItem(k)) return; localStorage.setItem(k, '1'); } catch { return; }
  if (document.querySelector('.modal-wrap')) return;
  setTimeout(() => { if ((location.hash.split('/')[1] || '') === name && !document.querySelector('.modal-wrap')) showHelp(name); }, 500);
}
