// Efectos de sonido sintetizados en el navegador (sin archivos): golpes,
// cañonazos, muertes, cartas, victoria y derrota. Volumen propio en el perfil.
import { music } from './music.js';

let ctx = null, master = null;
const load = (k, d) => { try { const x = localStorage.getItem(k); return x === null ? d : Number(x); } catch { return d; } };
export const sfx = {
  get voices() { return load('cm_voices', 1) !== 0; },
  set voices(v) { try { localStorage.setItem('cm_voices', v ? '1' : '0'); } catch {} },
  get volume() { return load('cm_sfx', 0.6); },
  set volume(v) { try { localStorage.setItem('cm_sfx', String(v)); } catch {} if (master) master.gain.value = v * 0.5; },
};

function ac() {
  if (music.muted || sfx.volume <= 0) return null;
  try {
    if (!ctx) { ctx = new (window.AudioContext || window.webkitAudioContext)(); master = ctx.createGain(); master.gain.value = sfx.volume * 0.5; master.connect(ctx.destination); }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  } catch { return null; }
}
let noiseBuf = null;
function noise(c) {
  if (!noiseBuf) { noiseBuf = c.createBuffer(1, c.sampleRate, c.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  const s = c.createBufferSource(); s.buffer = noiseBuf; return s;
}
function env(c, g, t, a, d, peak) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); }
function tone(c, { type = 'sine', f0, f1, t = 0, a = 0.005, d = 0.2, peak = 0.5 }) {
  const o = c.createOscillator(), g = c.createGain(), now = c.currentTime + t;
  o.type = type; o.frequency.setValueAtTime(f0, now); if (f1) o.frequency.exponentialRampToValueAtTime(f1, now + a + d);
  env(c, g, now, a, d, peak); o.connect(g).connect(master); o.start(now); o.stop(now + a + d + 0.05);
}
function burst(c, { t = 0, d = 0.15, peak = 0.5, lp = 2000, hp = 0 }) {
  const s = noise(c), g = c.createGain(), f = c.createBiquadFilter(), now = c.currentTime + t;
  f.type = 'lowpass'; f.frequency.value = lp;
  let node = s.connect(f);
  if (hp) { const h2 = c.createBiquadFilter(); h2.type = 'highpass'; h2.frequency.value = hp; node = node.connect(h2); }
  env(c, g, now, 0.003, d, peak); node.connect(g).connect(master); s.start(now); s.stop(now + d + 0.05);
}

let last = 0;
const play = fn => { const c = ac(); if (!c) return; const n = performance.now(); if (n - last < 25) return; last = n; fn(c); };

export const SFX = {
  card: () => play(c => { burst(c, { d: 0.06, peak: 0.25, lp: 5000, hp: 1500 }); tone(c, { type: 'triangle', f0: 520, f1: 760, d: 0.08, peak: 0.12 }); }),
  confirm: () => play(c => { tone(c, { type: 'triangle', f0: 440, d: 0.1, peak: 0.2 }); tone(c, { type: 'triangle', f0: 660, t: 0.09, d: 0.14, peak: 0.2 }); }),
  reveal: () => play(c => { burst(c, { d: 0.35, peak: 0.25, lp: 1500 }); tone(c, { type: 'sawtooth', f0: 220, f1: 330, d: 0.3, peak: 0.08 }); }),
  slash: dmg => play(c => { burst(c, { d: 0.09 + Math.min(dmg, 6) * 0.01, peak: 0.45, lp: 6000, hp: 900 }); tone(c, { type: 'square', f0: 300, f1: 120, d: 0.08, peak: 0.08 }); }),
  cannon: () => play(c => { burst(c, { d: 0.5, peak: 0.9, lp: 500 }); tone(c, { f0: 90, f1: 35, d: 0.45, peak: 0.7 }); }),
  heroHit: () => play(c => { tone(c, { f0: 140, f1: 60, d: 0.3, peak: 0.6 }); burst(c, { d: 0.2, peak: 0.4, lp: 900 }); }),
  death: () => play(c => { tone(c, { type: 'sawtooth', f0: 330, f1: 70, d: 0.45, peak: 0.15 }); burst(c, { t: 0.05, d: 0.25, peak: 0.25, lp: 1200 }); }),
  heal: () => play(c => { tone(c, { f0: 660, f1: 990, d: 0.25, peak: 0.15 }); tone(c, { f0: 880, f1: 1320, t: 0.08, d: 0.25, peak: 0.1 }); }),
  buff: () => play(c => { tone(c, { type: 'triangle', f0: 392, f1: 523, d: 0.18, peak: 0.15 }); }),
  win: () => play(c => { [523, 659, 784, 1047].forEach((f, i) => tone(c, { type: 'triangle', f0: f, t: i * 0.13, d: 0.35, peak: 0.25 })); }),
  lose: () => play(c => { [392, 330, 262, 196].forEach((f, i) => tone(c, { type: 'triangle', f0: f, t: i * 0.18, d: 0.4, peak: 0.2 })); }),
  move: kind => play(c => { if (kind === 'pull') { tone(c, { type: 'sawtooth', f0: 180, f1: 520, d: 0.35, peak: 0.12 }); burst(c, { d: 0.25, peak: 0.3, lp: 3000, hp: 800 }); } else { burst(c, { d: 0.4, peak: 0.45, lp: 900 }); tone(c, { f0: 120, f1: 60, d: 0.3, peak: 0.4 }); } }),
  coins: () => play(c => { [1320, 1760, 1568, 2093].forEach((f, i) => tone(c, { type: 'square', f0: f, t: i * 0.06, d: 0.1, peak: 0.06 })); }),
};

// ---------- Voces de las cartas: cada carta suena a lo que es ----------
// Se agrupan por su dibujo. place = al colocarla; attack = al golpear.
const V = {
  parrot: ['parrot'], gull: ['gull'], monkey: ['monkey'], rat: ['rat'], crab: ['crab', 'shieldboy'],
  beast: ['shark', 'kraken', 'octopus', 'leviathan', 'abyssal', 'tamer'],
  ghost: ['barbayeti_ghost', 'ghostship', 'dutchman', 'drowned', 'wanderer', 'fog', 'hangman', 'gravedigger', 'leech', 'figurehead'],
  bones: ['skeleton', 'skullqueen'],
  magic: ['witch', 'tidewitch', 'whirlwitch', 'siren', 'calypso', 'countess', 'soulfisher'],
  cannon: ['cannon', 'carronade', 'mortar', 'grapeshot', 'twincannon', 'gunner', 'storm'],
  gun: ['pistol', 'marksman', 'duelist', 'bounty', 'lookout'],
  boom: ['barrel', 'mysterybarrel', 'firecracker', 'sapper'],
  hook: ['grappler', 'eyepatch', 'harpoon', 'anchorman', 'ironbosun', 'whalecaptain', 'netter', 'fisher'],
  whip: ['whistle'],
  cook: ['ladle', 'hellcook', 'galleycook', 'barkeep', 'butcher', 'bandage'],
  coins: ['moneylender', 'looter', 'trickster', 'slippery'],
  heavy: ['axeman', 'thug', 'brawler', 'ram', 'bull', 'boarder', 'snarler', 'oldman'],
};
const VOICE_OF = {};
for (const [v, arts] of Object.entries(V)) for (const a of arts) VOICE_OF[a] = v;
const VOICES = {
  parrot: c => { tone(c, { type: 'square', f0: 1800, f1: 2600, d: 0.07, peak: 0.08 }); tone(c, { type: 'square', f0: 2400, f1: 1500, t: 0.08, d: 0.1, peak: 0.08 }); },
  gull: c => { tone(c, { type: 'sawtooth', f0: 1400, f1: 900, d: 0.25, peak: 0.07 }); tone(c, { type: 'sawtooth', f0: 1500, f1: 1000, t: 0.28, d: 0.18, peak: 0.06 }); },
  monkey: c => { for (let i = 0; i < 4; i++) tone(c, { type: 'square', f0: 900 + i * 120, f1: 1300, t: i * 0.06, d: 0.04, peak: 0.07 }); },
  rat: c => { tone(c, { f0: 3200, f1: 4200, d: 0.05, peak: 0.08 }); tone(c, { f0: 3600, f1: 4400, t: 0.07, d: 0.05, peak: 0.07 }); },
  crab: c => { for (let i = 0; i < 3; i++) burst(c, { t: i * 0.07, d: 0.025, peak: 0.35, lp: 7000, hp: 2500 }); },
  beast: c => { tone(c, { type: 'sawtooth', f0: 70, f1: 50, d: 0.5, peak: 0.25 }); burst(c, { d: 0.4, peak: 0.25, lp: 400 }); },
  ghost: c => { tone(c, { f0: 500, f1: 320, d: 0.6, peak: 0.12 }); tone(c, { f0: 760, f1: 480, t: 0.05, d: 0.55, peak: 0.07 }); },
  bones: c => { for (let i = 0; i < 5; i++) burst(c, { t: i * 0.045, d: 0.02, peak: 0.3, lp: 5000, hp: 1800 }); },
  magic: c => { [880, 1175, 1568, 2093].forEach((f, i) => tone(c, { f0: f, t: i * 0.05, d: 0.3, peak: 0.07 })); },
  cannon: c => { burst(c, { d: 0.5, peak: 0.9, lp: 500 }); tone(c, { f0: 90, f1: 35, d: 0.45, peak: 0.7 }); },
  gun: c => { burst(c, { d: 0.12, peak: 0.8, lp: 3500, hp: 400 }); tone(c, { f0: 220, f1: 80, d: 0.1, peak: 0.3 }); },
  boom: c => { burst(c, { d: 0.35, peak: 0.7, lp: 900 }); tone(c, { f0: 140, f1: 45, d: 0.3, peak: 0.5 }); },
  hook: c => { tone(c, { type: 'triangle', f0: 1200, f1: 900, d: 0.15, peak: 0.15 }); tone(c, { type: 'triangle', f0: 1650, t: 0.02, d: 0.25, peak: 0.08 }); burst(c, { d: 0.06, peak: 0.25, lp: 8000, hp: 3000 }); },
  whip: c => { burst(c, { d: 0.05, peak: 0.8, lp: 9000, hp: 2000 }); tone(c, { f0: 2000, f1: 400, d: 0.05, peak: 0.1 }); },
  cook: c => { tone(c, { type: 'triangle', f0: 620, d: 0.35, peak: 0.18 }); tone(c, { type: 'triangle', f0: 1480, d: 0.3, peak: 0.08 }); },
  coins: c => { [1320, 1760, 1568, 2093].forEach((f, i) => tone(c, { type: 'square', f0: f, t: i * 0.05, d: 0.08, peak: 0.05 })); },
  heavy: c => { tone(c, { f0: 110, f1: 50, d: 0.25, peak: 0.6 }); burst(c, { d: 0.18, peak: 0.45, lp: 1200 }); },
  blade: c => { burst(c, { d: 0.11, peak: 0.45, lp: 6000, hp: 900 }); tone(c, { type: 'square', f0: 300, f1: 120, d: 0.08, peak: 0.08 }); },
};
let cardsRef = null;
import('/shared/cards.js').then(m => { cardsRef = m.CARD_BY_ID; }).catch(() => {});
export function voiceOf(cardId) { return VOICE_OF[cardsRef?.[cardId]?.art] || 'blade'; }
export function cardVoice(cardId, kind = 'attack', dmg = 1) {
  if (!sfx.voices) return kind === 'place' ? SFX.card() : SFX.slash(dmg);
  const v = voiceOf(cardId);
  play(c => {
    if (kind === 'place') { burst(c, { d: 0.05, peak: 0.2, lp: 5000, hp: 1500 }); VOICES[v](c); }
    else VOICES[v](c);
  });
}
export const VOICE_NAMES = Object.keys(VOICES);
