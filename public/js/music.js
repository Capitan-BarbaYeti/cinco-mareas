// Música de fondo: una pista por situación, con fundido suave entre ellas.
//  - menu:    portada, inicio y jugar          (Pirate Adventure Acoustic — ebunny)
//  - puerto:  colección, tienda, temporada…    (Pirate Guitar — ebunny)
//  - batalla: durante las partidas             (Pirates — nastelbom)
// Los navegadores no dejan sonar nada hasta que el jugador toca la página:
// la música arranca con el primer clic o toque.
const TRACKS = { menu: '/audio/menu.mp3', puerto: '/audio/puerto.mp3', batalla: '/audio/batalla.mp3' };
const PUERTO = new Set(['coleccion', 'tienda', 'temporada', 'amigos', 'admin']);
const players = {};
let wanted = 'menu';
let unlocked = false;
const fades = {};

function load(k, v, ...d) { try { const x = localStorage.getItem(k); return x === null ? d[0] : v(x); } catch { return d[0]; } }
export const music = {
  get muted() { return load('cm_mute', x => x === '1', false); },
  set muted(v) { try { localStorage.setItem('cm_mute', v ? '1' : '0'); } catch {} apply(); },
  get volume() { return load('cm_vol', Number, 0.5); },
  set volume(v) { try { localStorage.setItem('cm_vol', String(v)); } catch {} apply(); },
};

function player(name) {
  if (!players[name]) {
    const a = new Audio(TRACKS[name]);
    a.loop = true; a.preload = 'none'; a.volume = 0;
    players[name] = a;
  }
  return players[name];
}

function fadeTo(a, target, ms = 1200) {
  const key = a.src;
  clearInterval(fades[key]);
  const start = a.volume, t0 = performance.now();
  if (target > 0 && a.paused) a.play().catch(() => {});
  fades[key] = setInterval(() => {
    const k = Math.min(1, (performance.now() - t0) / ms);
    a.volume = Math.max(0, Math.min(1, start + (target - start) * k));
    if (k >= 1) { clearInterval(fades[key]); if (target === 0) a.pause(); }
  }, 50);
}

function apply() {
  if (!unlocked) return;
  const vol = music.muted ? 0 : music.volume;
  for (const name of Object.keys(TRACKS)) {
    const a = players[name];
    if (name === wanted) fadeTo(player(name), vol);
    else if (a && !a.paused) fadeTo(a, 0);
  }
}

export function setScene(routeName) {
  wanted = routeName === 'partida' ? 'batalla' : PUERTO.has(routeName) ? 'puerto' : 'menu';
  apply();
}

// Primer toque o tecla: ya se puede reproducir sonido.
const unlock = () => {
  if (unlocked) return;
  unlocked = true;
  apply();
  for (const ev of ['pointerdown', 'keydown']) window.removeEventListener(ev, unlock, true);
};
for (const ev of ['pointerdown', 'keydown']) window.addEventListener(ev, unlock, true);

// Botón para la barra superior: silenciar / activar.
export function musicButton(h) {
  const b = h('button.music-btn', { type: 'button' });
  const upd = () => { b.textContent = music.muted ? '🔇' : '🔊'; b.title = music.muted ? 'Activar música' : 'Silenciar música'; b.setAttribute('aria-label', b.title); };
  b.onclick = () => { music.muted = !music.muted; upd(); };
  upd();
  return b;
}
