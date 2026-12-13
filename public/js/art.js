// ============================================================
// ILUSTRACIONES ORIGINALES (SVG por capas, estilo "cuento ilustrado")
// Fondo de escena + personaje con sombreado, contorno y brillos.
// Todo está dibujado por código: ligero, nítido en cualquier tamaño
// y sin derechos de terceros.
// ============================================================
const OL = '#1b1009';                       // color del contorno
const S = (w = 2.4) => `stroke="${OL}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"`;
let uid = 0;

// ---------- utilidades de gradiente ----------
function makeDefs(p) {
  const d = [];
  const lin = (id, stops, x2 = 0, y2 = 1) => d.push(`<linearGradient id="${p}${id}" x1="0" y1="0" x2="${x2}" y2="${y2}">${stops.map(([o, c, a = 1]) => `<stop offset="${o}" stop-color="${c}" stop-opacity="${a}"/>`).join('')}</linearGradient>`);
  const rad = (id, stops, cx = .5, cy = .4, r = .7) => d.push(`<radialGradient id="${p}${id}" cx="${cx}" cy="${cy}" r="${r}">${stops.map(([o, c, a = 1]) => `<stop offset="${o}" stop-color="${c}" stop-opacity="${a}"/>`).join('')}</radialGradient>`);
  return { d, lin, rad, url: id => `url(#${p}${id})` };
}
const shade = (hex, f) => { // aclara (f>0) u oscurece (f<0) un color
  const n = parseInt(hex.slice(1), 16);
  let r = n >> 16, g = (n >> 8) & 255, b = n & 255;
  const t = f < 0 ? 0 : 255, k = Math.abs(f);
  r = Math.round(r + (t - r) * k); g = Math.round(g + (t - g) * k); b = Math.round(b + (t - b) * k);
  return '#' + ((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1);
};

// ---------- fondos de escena ----------
const SCENES = {
  day:   { sky: ['#7ec8f0', '#d9f1ff'], sea: ['#1f7fb6', '#0d4a73'], orb: '#fff6c9', orbY: 26 },
  dusk:  { sky: ['#f08a5d', '#ffd29c'], sea: ['#2c5e8a', '#152f4d'], orb: '#ffdf8a', orbY: 58 },
  night: { sky: ['#0e1a3a', '#2c3d6e'], sea: ['#13294a', '#081426'], orb: '#f4f1d6', orbY: 24, stars: true },
  storm: { sky: ['#3b4552', '#76808c'], sea: ['#2b3d4a', '#121c24'], orb: null, bolt: true },
  deep:  { sky: ['#0b4a5e', '#1a8a9c'], sea: ['#08303e', '#041820'], orb: null, bubbles: true },
  fog:   { sky: ['#93a6b3', '#d4dde2'], sea: ['#5d7684', '#334652'], orb: '#ffffff', orbY: 30 },
  gold:  { sky: ['#3a1f0a', '#8c5a1c'], sea: ['#5a3510', '#2a1606'], orb: '#ffd75e', orbY: 30, sparkle: true },
};
function scene(name, g) {
  const s = SCENES[name] || SCENES.day;
  g.lin('sky', [[0, s.sky[0]], [1, s.sky[1]]]);
  g.lin('sea', [[0, s.sea[0]], [1, s.sea[1]]]);
  let out = `<rect width="120" height="120" fill="${g.url('sky')}"/>`;
  if (s.stars) for (let i = 0; i < 14; i++) out += `<circle cx="${(i * 37) % 118 + 1}" cy="${(i * 23) % 55 + 3}" r="${i % 3 ? .6 : 1}" fill="#fff" opacity=".8"/>`;
  if (s.orb) {
    g.rad('orb', [[0, s.orb, .9], [1, s.orb, 0]], .5, .5, .5);
    out += `<circle cx="92" cy="${s.orbY}" r="26" fill="${g.url('orb')}"/><circle cx="92" cy="${s.orbY}" r="10" fill="${s.orb}"/>`;
  }
  if (name === 'day' || name === 'dusk' || name === 'fog')
    out += `<path d="M8 34 q6-8 14-4 q4-7 12-3 q8 0 8 7 h-34z" fill="#fff" opacity=".75"/><path d="M60 18 q5-6 11-3 q4-5 10-1 q6 1 5 6 h-26z" fill="#fff" opacity=".6"/>`;
  if (s.bolt) out += `<path d="M8 22 q10-10 24-4 q10-8 22 0 q10-2 12 6 h-58z M70 14 q8-8 18-3 q8-6 18 0 q8 0 8 6 h-44z" fill="#2a323b" opacity=".85"/><path d="M104 18 L96 34 L102 34 L92 54" fill="none" stroke="#fff6a8" stroke-width="2.2" stroke-linejoin="bevel"/><path d="M104 18 L96 34 L102 34 L92 54" fill="none" stroke="#ffe76a" stroke-width="6" opacity=".25"/>`;
  if (s.sparkle) for (let i = 0; i < 9; i++) out += `<path d="M${(i * 29) % 110 + 5} ${(i * 17) % 60 + 6} l1.5 3 3 1.5 -3 1.5 -1.5 3 -1.5-3 -3-1.5 3-1.5z" fill="#ffe9a0" opacity=".85"/>`;
  out += `<path d="M0 78 Q15 72 30 77 T60 76 T90 77 T120 75 V120 H0Z" fill="${g.url('sea')}"/>`;
  out += `<path d="M4 86 q6-3 12 0 M40 92 q7-3 14 0 M78 85 q6-3 12 0 M96 98 q7-3 14 0 M18 104 q6-3 12 0" stroke="#fff" stroke-opacity=".35" stroke-width="1.5" fill="none" stroke-linecap="round"/>`;
  if (s.bubbles) for (let i = 0; i < 7; i++) out += `<circle cx="${(i * 31) % 110 + 6}" cy="${(i * 19) % 60 + 10}" r="${1 + (i % 3)}" fill="none" stroke="#bff3ff" stroke-opacity=".6"/>`;
  return out;
}

// ---------- pirata configurable ----------
// o: { skin, coat, coat2, hat, hatColor, trim, beard, beardColor, hair, hairColor, eyes, brow, mouth, patch, earring, scar, cheeks, lapel }
function pirate(o, g) {
  const skin = o.skin || '#e8b48a', coat = o.coat || '#7a2b20', hatC = o.hatColor || '#24170f';
  g.lin('skin', [[0, shade(skin, .12)], [1, shade(skin, -.12)]]);
  g.lin('coat', [[0, shade(coat, .15)], [1, shade(coat, -.35)]]);
  g.lin('hat', [[0, shade(hatC, .2)], [1, shade(hatC, -.3)]]);
  let s = '';
  // cuerpo / casaca
  s += `<path d="M22 120 Q24 90 44 84 L60 92 L76 84 Q96 90 98 120Z" fill="${g.url('coat')}" ${S()}/>`;
  if (o.shirt !== false) s += `<path d="M48 86 L60 104 L72 86 L66 84 L60 92 L54 84Z" fill="${o.shirt || '#f3ead2'}" ${S(1.8)}/>`;
  if (o.lapel !== false) s += `<path d="M44 84 L52 112 L58 98 Z M76 84 L68 112 L62 98Z" fill="${shade(coat, -.2)}" ${S(1.6)}/>`;
  if (o.buttons !== false) s += `<circle cx="51" cy="106" r="2" fill="#e2b34a" ${S(1)}/><circle cx="69" cy="106" r="2" fill="#e2b34a" ${S(1)}/>`;
  if (o.sash) s += `<path d="M30 112 Q60 100 92 112 L90 118 Q60 108 32 119Z" fill="${o.sash}" ${S(1.6)}/>`;
  // cuello
  s += `<path d="M52 76 L52 88 Q60 93 68 88 L68 76Z" fill="${shade(skin, -.18)}" ${S(1.8)}/>`;
  // pelo trasero
  if (o.hair) s += `<path d="M36 52 Q34 80 42 86 L46 60 Z M84 52 Q86 80 78 86 L74 60Z" fill="${o.hairColor || '#3a2414'}" ${S(1.8)}/>`;
  // orejas
  s += `<ellipse cx="38" cy="58" rx="5" ry="7" fill="${skin}" ${S(1.8)}/><ellipse cx="82" cy="58" rx="5" ry="7" fill="${skin}" ${S(1.8)}/>`;
  if (o.earring) s += `<circle cx="81" cy="66" r="2.6" fill="none" stroke="#f2c94c" stroke-width="1.8"/>`;
  // cabeza
  s += `<path d="M38 50 Q38 30 60 30 Q82 30 82 50 L82 62 Q80 80 60 82 Q40 80 38 62Z" fill="${g.url('skin')}" ${S()}/>`;
  if (o.cheeks !== false) s += `<ellipse cx="46" cy="66" rx="4" ry="2.5" fill="#e0675a" opacity=".35"/><ellipse cx="74" cy="66" rx="4" ry="2.5" fill="#e0675a" opacity=".35"/>`;
  if (o.scar) s += `<path d="M70 46 L76 62 M71 52 l4-1 M72 57 l4-1" stroke="#9c4a3a" stroke-width="1.6" fill="none"/>`;
  // barba
  if (o.beard) {
    const bc = o.beardColor || '#3a2414';
    const shapes = {
      full: 'M40 60 Q42 92 60 98 Q78 92 80 60 Q74 74 60 74 Q46 74 40 60Z',
      long: 'M40 60 Q40 102 60 110 Q80 102 80 60 Q74 76 60 76 Q46 76 40 60Z',
      goatee: 'M54 74 Q60 90 66 74 Q60 78 54 74Z',
      stubble: 'M42 64 Q46 80 60 82 Q74 80 78 64 Q72 76 60 76 Q48 76 42 64Z',
      braids: 'M42 62 Q44 86 52 92 L50 104 L56 104 L58 92 Q60 94 62 92 L64 104 L70 104 L68 92 Q76 86 78 62 Q72 76 60 76 Q48 76 42 62Z',
    };
    s += `<path d="${shapes[o.beard] || shapes.full}" fill="${bc}" ${S(1.8)}/>`;
    if (o.beard !== 'goatee' && o.beard !== 'stubble') s += `<path d="M50 84 q4 6 2 12 M60 86 v12 M70 84 q-4 6 -2 12" stroke="${shade(bc, .25)}" stroke-width="1.2" fill="none"/>`;
  }
  // bigote
  if (o.mustache !== false && o.beard) s += `<path d="M48 70 Q54 64 60 69 Q66 64 72 70 Q66 72 60 71 Q54 72 48 70Z" fill="${shade(o.beardColor || '#3a2414', -.1)}" ${S(1.4)}/>`;
  // nariz
  s += `<path d="M58 56 Q56 64 60 66 Q63 66 63 63" fill="none" ${S(1.8)}/>`;
  // boca
  const mouths = { smile: 'M52 72 Q60 78 68 72', grin: 'M50 71 Q60 80 70 71 Q60 75 50 71Z', grim: 'M52 74 Q60 71 68 74', open: 'M54 72 Q60 80 66 72Z', smirk: 'M53 73 Q62 76 68 70' };
  const m = mouths[o.mouth || 'smile'];
  if (!o.beard || o.beard === 'goatee' || o.beard === 'stubble') s += `<path d="${m}" fill="${m.endsWith('Z') ? '#6a1d16' : 'none'}" ${S(1.8)}/>`;
  if (o.mouth === 'grin' && (!o.beard || o.beard === 'goatee')) s += `<path d="M53 72.5 h14" stroke="#fff" stroke-width="1.6"/>`;
  // ojos
  const eye = (x, closed) => closed ? `<path d="M${x - 4} 54 q4 3 8 0" fill="none" ${S(1.8)}/>`
    : `<ellipse cx="${x}" cy="54" rx="4" ry="4.4" fill="#fff" ${S(1.4)}/><circle cx="${x + .6}" cy="54.6" r="2.3" fill="${o.eyes || '#3b2a1a'}"/><circle cx="${x + 1.3}" cy="53.4" r=".9" fill="#fff"/>`;
  s += o.patch ? `<path d="M36 44 L84 58" ${S(1.6)} fill="none"/><path d="M45 49 q6-3 10 2 q-1 7 -6 7 q-5 -1 -4 -9Z" fill="${OL}"/>` + eye(70) : eye(50) + eye(70);
  // cejas
  const brow = o.brow || 'normal';
  const bc = o.browColor || o.beardColor || o.hairColor || '#2a1a0e';
  const bl = { normal: ['M44 46 q6-3 12 0', 'M64 46 q6-3 12 0'], angry: ['M44 44 l12 4', 'M76 44 l-12 4'], raised: ['M44 45 q6-6 12-1', 'M64 44 q6-5 12 1'] }[brow];
  s += `<path d="${o.patch ? '' : bl[0]} ${bl[1]}" stroke="${bc}" stroke-width="2.6" fill="none" stroke-linecap="round"/>`;
  // flequillo / pelo
  if (o.hair && !o.hat) s += `<path d="M38 50 Q40 28 60 28 Q80 28 82 50 Q74 38 60 40 Q48 38 38 50Z" fill="${o.hairColor || '#3a2414'}" ${S(1.8)}/>`;
  // sombreros
  const trim = o.trim || '#e2b34a';
  if (o.hat === 'tricorn') {
    s += `<path d="M24 44 Q30 20 60 14 Q90 20 96 44 Q84 34 60 36 Q36 34 24 44Z" fill="${g.url('hat')}" ${S()}/>`;
    s += `<path d="M24 44 Q36 34 60 36 Q84 34 96 44" fill="none" stroke="${trim}" stroke-width="2.4"/>`;
    s += o.emblem === false ? '' : `<g transform="translate(60 26)"><circle r="5" fill="#f1ecdf" ${S(1.2)}/><circle cx="-1.8" cy="-.5" r="1.3" fill="${OL}"/><circle cx="1.8" cy="-.5" r="1.3" fill="${OL}"/><path d="M-4 6 l8-4 M4 6 l-8-4" stroke="#f1ecdf" stroke-width="1.6"/></g>`;
  } else if (o.hat === 'bicorne') {
    s += `<path d="M18 40 Q40 10 60 12 Q80 10 102 40 Q80 30 60 32 Q40 30 18 40Z" fill="${g.url('hat')}" ${S()}/><path d="M22 38 Q40 28 60 30 Q80 28 98 38" fill="none" stroke="${trim}" stroke-width="2.4"/>`;
    s += `<path d="M84 18 q10-14 16-6 q-6 2 -10 10" fill="#d9342b" ${S(1.4)}/>`;
  } else if (o.hat === 'bandana') {
    s += `<path d="M36 46 Q36 24 60 24 Q84 24 84 46 Q72 40 60 40 Q48 40 36 46Z" fill="${hatC}" ${S()}/>`;
    s += `<path d="M82 40 l12 6 l-4 8 l-10 -6" fill="${hatC}" ${S(1.6)}/>`;
    for (let i = 0; i < 5; i++) s += `<circle cx="${44 + i * 8}" cy="${33 + (i % 2) * 3}" r="1.6" fill="#fff" opacity=".85"/>`;
  } else if (o.hat === 'cap') {
    s += `<path d="M38 44 Q38 28 60 28 Q82 28 82 44Z" fill="${hatC}" ${S()}/><path d="M36 44 h48 v5 h-48z" fill="${shade(hatC, -.3)}" ${S(1.6)}/><circle cx="60" cy="27" r="3" fill="#d9342b" ${S(1.2)}/>`;
  } else if (o.hat === 'chef') {
    s += `<path d="M40 44 Q30 30 42 24 Q44 12 58 16 Q68 8 76 18 Q90 18 82 32 L80 44Z" fill="#fbf8f0" ${S()}/><path d="M40 44 h40 v6 h-40z" fill="#e8e1d0" ${S(1.6)}/>`;
  } else if (o.hat === 'hood') {
    s += `<path d="M30 70 Q24 20 60 16 Q96 20 90 70 Q86 46 60 42 Q34 46 30 70Z" fill="${g.url('hat')}" ${S()}/>`;
  } else if (o.hat === 'nurse') {
    s += `<path d="M38 46 Q38 26 60 26 Q82 26 82 46 Q70 40 60 40 Q50 40 38 46Z" fill="#f7f4ec" ${S()}/><path d="M57 29 h6 v4 h4 v6 h-4 v4 h-6 v-4 h-4 v-6 h4z" fill="#c92a2a"/>`;
  }
  return s;
}

// ---------- objetos ----------
const props = {
  cutlass: g => { g.lin('blade', [[0, '#ffffff'], [1, '#9aa7b2']], 1, 0); return `<path d="M88 104 Q112 70 100 30 Q96 64 82 98Z" fill="${g.url('blade')}" ${S(1.8)}/><path d="M76 98 h16 l2 6 h-20z" fill="#e2b34a" ${S(1.6)}/><path d="M80 104 v12" stroke="#5a3720" stroke-width="5" stroke-linecap="round"/>`; },
  harpoon: () => `<path d="M100 120 L108 8" stroke="#6b4423" stroke-width="5" stroke-linecap="round"/><path d="M108 4 l-8 10 l6 1 l-2 9 l10 -14 z" fill="#cfd6dc" ${S(1.6)}/><path d="M101 104 q-10 -4 -14 6" fill="none" stroke="#c9a46a" stroke-width="2"/>`,
  ladle: () => `<path d="M98 120 L104 44" stroke="#8a5a33" stroke-width="5" stroke-linecap="round"/><ellipse cx="104" cy="38" rx="11" ry="8" fill="#b8bec4" ${S(1.8)}/><ellipse cx="104" cy="36" rx="7" ry="4" fill="#e0b25a" opacity=".9"/>`,
  whistle: () => `<path d="M64 96 q14 -4 22 6" fill="none" stroke="#e2b34a" stroke-width="1.6"/><rect x="84" y="98" width="16" height="7" rx="3.5" fill="#e2b34a" ${S(1.4)}/>`,
  saw: () => `<path d="M88 118 L110 74 L116 78 L96 120Z" fill="#cfd6dc" ${S(1.6)}/><path d="M92 112 l3 2 M96 104 l3 2 M100 96 l3 2 M104 88 l3 2" stroke="${OL}" stroke-width="1.2"/><rect x="104" y="64" width="10" height="14" rx="3" transform="rotate(28 109 71)" fill="#8a5a33" ${S(1.4)}/>`,
  spyglass: () => `<path d="M84 104 L112 80" stroke="#8a5a33" stroke-width="8" stroke-linecap="round"/><path d="M84 104 L112 80" stroke="#e2b34a" stroke-width="2" stroke-dasharray="3 6"/>`,
  hook: () => `<path d="M96 120 v-14" stroke="#7a2b20" stroke-width="10"/><path d="M96 106 V92 Q96 78 86 80 Q80 82 82 88" fill="none" stroke="#cfd6dc" stroke-width="5" stroke-linecap="round"/>`,
};

// ---------- criaturas y objetos protagonistas ----------
const subjects = {
  parrot: g => {
    g.lin('feat', [[0, '#5ad16f'], [1, '#1e7a33']]);
    return `<path d="M30 108 h60" stroke="#6b4423" stroke-width="6" stroke-linecap="round"/>
    <path d="M46 106 Q34 70 48 46 Q58 26 74 32 Q90 40 84 62 Q78 84 74 106Z" fill="${g.url('feat')}" ${S()}/>
    <path d="M50 80 Q40 92 44 112 L56 108 Q52 94 58 84Z" fill="#2f6bd1" ${S(1.8)}/><path d="M48 96 Q42 104 46 116 L52 112Z" fill="#d9342b" ${S(1.6)}/>
    <path d="M58 56 Q50 74 62 92 Q70 76 66 58Z" fill="#ffd23c" opacity=".9" ${S(1.6)}/>
    <path d="M74 36 Q96 34 96 52 Q90 46 82 50Z" fill="#f2b632" ${S(1.8)}/><path d="M82 50 Q90 54 92 50" fill="none" ${S(1.4)}/>
    <circle cx="70" cy="44" r="6.5" fill="#fff" ${S(1.6)}/><circle cx="71.5" cy="44.5" r="3.4" fill="${OL}"/><circle cx="72.5" cy="43" r="1.2" fill="#fff"/>
    <path d="M56 104 l-4 6 M64 104 l0 7" ${S(2.2)}/>`;
  },
  monkey: g => {
    g.rad('fur', [[0, '#b07a4a'], [1, '#6a4223']]);
    return `<path d="M84 102 Q108 92 100 70 Q96 62 102 56" fill="none" stroke="#6a4223" stroke-width="6" stroke-linecap="round"/>
    <path d="M36 120 Q36 90 60 88 Q84 90 84 120Z" fill="${g.url('fur')}" ${S()}/>
    <circle cx="34" cy="54" r="11" fill="${g.url('fur')}" ${S()}/><circle cx="34" cy="54" r="6" fill="#e8c39b"/>
    <circle cx="86" cy="54" r="11" fill="${g.url('fur')}" ${S()}/><circle cx="86" cy="54" r="6" fill="#e8c39b"/>
    <circle cx="60" cy="56" r="26" fill="${g.url('fur')}" ${S()}/>
    <path d="M42 62 Q42 46 52 46 Q60 50 68 46 Q78 46 78 62 Q78 80 60 80 Q42 80 42 62Z" fill="#ecc9a0" ${S(1.6)}/>
    <ellipse cx="52" cy="56" rx="4" ry="4.6" fill="#fff" ${S(1.2)}/><circle cx="53" cy="57" r="2.4" fill="${OL}"/><circle cx="54" cy="56" r=".9" fill="#fff"/>
    <ellipse cx="68" cy="56" rx="4" ry="4.6" fill="#fff" ${S(1.2)}/><circle cx="69" cy="57" r="2.4" fill="${OL}"/><circle cx="70" cy="56" r=".9" fill="#fff"/>
    <path d="M57 64 h6 M52 70 Q60 77 68 70" fill="none" ${S(1.8)}/>
    <path d="M44 34 Q50 26 58 32 Q52 30 46 38Z" fill="#d9342b" ${S(1.4)}/>
    <circle cx="96" cy="94" r="9" fill="#f2c94c" ${S(1.8)}/><path d="M92 92 l6 4 M96 89 l3 2" stroke="#fff8d0" stroke-width="1.6"/>
    <path d="M84 96 Q90 100 90 94" fill="none" stroke="#6a4223" stroke-width="5" stroke-linecap="round"/>`;
  },
  crab: g => {
    g.rad('shell', [[0, '#ff7a3d'], [1, '#b23a10']], .5, .35, .7);
    return `<path d="M30 92 l-14 12 M36 98 l-8 16 M90 92 l14 12 M84 98 l8 16 M44 100 l-4 16 M76 100 l4 16" ${S(3.2)} fill="none"/>
    <path d="M30 74 L14 50 M90 74 L106 50" ${S(4)} fill="none"/>
    <path d="M4 44 Q8 26 22 34 L16 42 L24 46 Q18 58 4 44Z M116 44 Q112 26 98 34 L104 42 L96 46 Q102 58 116 44Z" fill="${g.url('shell')}" ${S()}/>
    <ellipse cx="60" cy="82" rx="34" ry="22" fill="${g.url('shell')}" ${S()}/>
    <path d="M34 80 Q60 66 86 80" fill="none" stroke="#ffc08a" stroke-width="2.4" opacity=".8"/>
    <path d="M42 90 q4 3 8 0 M70 90 q4 3 8 0" stroke="#7a2508" stroke-width="1.6" fill="none"/>
    <path d="M50 62 V50 M70 62 V50" ${S(3)}/><circle cx="50" cy="46" r="6" fill="#fff" ${S(1.6)}/><circle cx="70" cy="46" r="6" fill="#fff" ${S(1.6)}/>
    <circle cx="51" cy="47" r="3" fill="${OL}"/><circle cx="71" cy="47" r="3" fill="${OL}"/>
    <path d="M52 74 Q60 70 68 74" fill="none" ${S(1.8)}/>
    <path d="M24 66 l10 4 l-2 8 l-10-4z" fill="#9aa7b2" ${S(1.2)}/>`;
  },
  barrel: g => {
    g.lin('wood', [[0, '#7a4a22'], [.5, '#b77b42'], [1, '#6a3d1a']], 1, 0);
    return `<path d="M34 34 Q24 74 34 112 L86 112 Q96 74 86 34Z" fill="${g.url('wood')}" ${S()}/>
    <path d="M47 34 Q42 74 47 112 M60 34 V112 M73 34 Q78 74 73 112" stroke="#5a3214" stroke-width="1.4" opacity=".7"/>
    <path d="M30 52 Q60 46 90 52 M28 94 Q60 100 92 94" stroke="#3e4247" stroke-width="6" fill="none"/>
    <ellipse cx="60" cy="34" rx="26" ry="6" fill="#8a5a2c" ${S(2)}/>
    <rect x="44" y="64" width="32" height="16" rx="3" fill="#f1e4c6" ${S(1.6)}/><text x="60" y="76.5" font-size="11" font-weight="900" text-anchor="middle" fill="#a8261c" font-family="Georgia,serif">XXX</text>
    <path d="M60 28 Q64 14 76 12" fill="none" ${S(2)}/><circle cx="78" cy="11" r="5" fill="#ffb347"/><circle cx="78" cy="11" r="2.5" fill="#fff3b0"/>
    <path d="M70 4 l2 4 M84 6 l-2 3 M86 14 l-4 0" stroke="#ffd166" stroke-width="1.6"/>`;
  },
  siren: g => {
    g.lin('tail', [[0, '#2ee0b0'], [1, '#0b7d72']]);
    g.lin('hairS', [[0, '#ff8c42'], [1, '#c2410c']]);
    return `<path d="M44 120 Q30 98 50 84 Q62 78 70 90 Q78 104 72 120Z" fill="${g.url('tail')}" ${S()}/>
    <path d="M50 96 q8 4 16 0 M48 106 q10 4 20 0" stroke="#bff7e6" stroke-width="1.4" fill="none" opacity=".7"/>
    <path d="M38 40 Q30 92 22 98 Q34 96 40 82 M82 40 Q90 92 98 98 Q86 96 80 82" fill="${g.url('hairS')}" ${S(1.8)}/>
    <path d="M50 76 Q46 92 52 92 L68 92 Q74 92 70 76Z" fill="#f1c7a5" ${S(1.8)}/>
    <path d="M50 82 q4 4 8 0 M62 82 q4 4 8 0" fill="#8fe3d0" ${S(1.4)}/>
    ${pirate({ skin: '#f3cfb0', hat: null, hair: false, beard: null, mouth: 'smirk', eyes: '#0b7d72', brow: 'raised', shirt: false, lapel: false, buttons: false, coat: '#f3cfb0' }, g).replace(/<path d="M22 120[^>]*\/>/, '')}
    <path d="M38 50 Q40 24 60 24 Q80 24 82 50 Q74 34 60 36 Q46 34 38 50Z" fill="${g.url('hairS')}" ${S(1.8)}/>
    <path d="M70 28 l4 -6 l3 6 l6 -2 l-3 6z" fill="#ffd75e" ${S(1.2)}/>
    <path d="M86 70 q8 -10 14 -2 M92 60 q6 -8 12 -2" stroke="#bff3ff" stroke-width="1.6" fill="none"/>`;
  },
  kraken: g => {
    g.rad('krak', [[0, '#c86ee0'], [1, '#5a1f78']], .5, .35, .75);
    const t = (d) => `<path d="${d}" fill="none" stroke="${OL}" stroke-width="12" stroke-linecap="round"/><path d="${d}" fill="none" stroke="#8d3bb0" stroke-width="8" stroke-linecap="round"/>`;
    return t('M36 80 Q16 96 26 114') + t('M48 86 Q40 104 52 118') + t('M72 86 Q80 104 68 118') + t('M84 80 Q104 96 94 114') +
    `<circle cx="27" cy="104" r="1.6" fill="#f1c6ff"/><circle cx="49" cy="108" r="1.6" fill="#f1c6ff"/><circle cx="71" cy="108" r="1.6" fill="#f1c6ff"/><circle cx="93" cy="104" r="1.6" fill="#f1c6ff"/>
    <path d="M30 70 Q28 26 60 24 Q92 26 90 70 Q84 86 60 86 Q36 86 30 70Z" fill="${g.url('krak')}" ${S()}/>
    <circle cx="44" cy="40" r="4" fill="#e7a6ff" opacity=".6"/><circle cx="76" cy="36" r="3" fill="#e7a6ff" opacity=".6"/>
    <ellipse cx="47" cy="60" rx="8" ry="9" fill="#fff" ${S(1.6)}/><ellipse cx="73" cy="60" rx="8" ry="9" fill="#fff" ${S(1.6)}/>
    <circle cx="49" cy="62" r="4.6" fill="${OL}"/><circle cx="75" cy="62" r="4.6" fill="${OL}"/><circle cx="51" cy="59.5" r="1.7" fill="#fff"/><circle cx="77" cy="59.5" r="1.7" fill="#fff"/>
    <path d="M54 74 Q60 79 66 74" fill="none" ${S(1.8)}/>
    <path d="M44 22 l4 -10 l4 8 l6 -10 l4 10 l6 -8 l2 10" fill="#ffd75e" ${S(1.4)}/>`;
  },
  ghostship: g => {
    g.lin('hull', [[0, '#6f8796'], [1, '#2f3f4a']]);
    g.lin('sail', [[0, '#e9f6ff', .95], [1, '#a9d4f2', .55]]);
    return `<path d="M60 92 V14" ${S(3)}/><path d="M38 92 V30" ${S(2.4)}/><path d="M82 92 V30" ${S(2.4)}/>
    <path d="M60 18 Q84 30 62 50 Q74 36 60 22Z M60 52 Q80 62 62 78 Q72 66 60 56Z" fill="${g.url('sail')}" ${S(1.6)}/>
    <path d="M38 34 Q54 44 40 60Z M82 34 Q98 44 84 60Z" fill="${g.url('sail')}" ${S(1.6)}/>
    <path d="M52 30 l4 4 M66 62 l3 3" stroke="#5a7a8c" stroke-width="2"/>
    <path d="M12 88 L108 88 L96 108 L24 108Z" fill="${g.url('hull')}" ${S()}/>
    <path d="M18 96 H102" stroke="#91aebe" stroke-width="1.6"/>
    <circle cx="36" cy="100" r="3" fill="#9ff0ff"/><circle cx="52" cy="100" r="3" fill="#9ff0ff"/><circle cx="68" cy="100" r="3" fill="#9ff0ff"/><circle cx="84" cy="100" r="3" fill="#9ff0ff"/>
    <path d="M60 14 h14 l-4 4 l4 4 h-14z" fill="#1f2a30" ${S(1.2)}/><circle cx="66" cy="18" r="1.6" fill="#e9f6ff"/>
    <path d="M6 112 Q26 104 46 112 Q66 120 86 110 Q102 104 116 112" fill="none" stroke="#9ff0ff" stroke-width="2" opacity=".7"/>`;
  },
  leviathan: g => {
    g.lin('lev', [[0, '#3fa2e8'], [1, '#0f3c75']]);
    return `<path d="M-4 92 Q14 54 36 74 Q52 90 66 62 Q78 38 98 46 Q118 54 110 74 Q100 90 84 84 Q70 112 42 100 Q18 90 -4 104Z" fill="${g.url('lev')}" ${S()}/>
    <path d="M36 74 l6 -12 l6 12 M56 74 l6 -12 l6 10 M76 50 l6 -10 l4 10" fill="#8fd3ff" ${S(1.6)}/>
    <path d="M10 92 Q30 84 44 96 Q60 106 80 86" fill="none" stroke="#bfe7ff" stroke-width="2" opacity=".6"/>
    <path d="M96 62 q6 -3 9 1" fill="none" ${S(2)}/><path d="M104 70 q-6 4 -12 2" fill="none" ${S(1.6)}/>
    <text x="96" y="30" font-size="12" font-weight="900" fill="#e8f6ff" font-family="Georgia,serif">z</text><text x="106" y="20" font-size="9" font-weight="900" fill="#e8f6ff" font-family="Georgia,serif">z</text>`;
  },
  cannon: g => {
    g.lin('iron', [[0, '#6b737c'], [1, '#22272c']]);
    return `${pirate({ skin: '#d9a07a', coat: '#3c5a7a', hat: 'bandana', hatColor: '#c0392b', hair: true, hairColor: '#2a1a0e', beard: null, mouth: 'grin', brow: 'angry', earring: true }, g)}
    <g transform="translate(0 6)"><path d="M58 96 L112 72 L116 86 L64 108Z" fill="${g.url('iron')}" ${S()}/>
    <ellipse cx="114" cy="79" rx="4" ry="7.5" fill="#0d0f11" ${S(1.6)}/><path d="M70 100 L104 85" stroke="#9aa3ab" stroke-width="1.6" opacity=".7"/>
    <circle cx="70" cy="108" r="10" fill="#7a4a22" ${S(2)}/><circle cx="70" cy="108" r="3" fill="${OL}"/></g>
    <circle cx="112" cy="58" r="7" fill="#ffb347" opacity=".95"/><circle cx="104" cy="50" r="4" fill="#ffe08a"/>`;
  },
  fog: g => `${pirate({ skin: '#dcb391', coat: '#3d2b4a', hat: 'hood', hatColor: '#2c1f38', beard: null, mouth: 'smirk', brow: 'raised', eyes: '#5b3a8c', earring: true }, g)}
    <path d="M0 96 Q20 86 40 94 Q60 84 80 94 Q100 86 120 94 V120 H0Z" fill="#e3ebf0" opacity=".75"/>
    <path d="M0 106 Q24 98 48 106 Q72 112 96 102 Q110 98 120 104" fill="none" stroke="#fff" stroke-width="3" opacity=".7"/>
    <path d="M84 104 Q108 72 98 34 Q94 66 78 100Z" fill="#cfd6dc" ${S(1.6)} opacity=".95"/>`,
};

// ---------- recetas de cada ilustración ----------
const ART = {
  cutlass:   { scene: 'day', draw: g => pirate({ skin: '#eabf96', coat: '#a3322a', hat: 'bandana', hatColor: '#2f6bd1', hair: true, hairColor: '#8a4b1f', beard: null, mouth: 'grin', brow: 'raised' }, g) + props.cutlass(g) },
  parrot:    { scene: 'day', draw: g => subjects.parrot(g) },
  monkey:    { scene: 'dusk', draw: g => subjects.monkey(g) },
  sailor:    { scene: 'day', draw: g => pirate({ skin: '#f0c49c', coat: '#f4f1e8', shirt: '#2a4d8f', hat: 'cap', hatColor: '#24427a', beard: 'stubble', beardColor: '#6b4a2c', mouth: 'smile', sash: '#2a4d8f', buttons: false }, g) + `<path d="M30 108 h60 M28 114 h64" stroke="#2a4d8f" stroke-width="3"/>` },
  cannon:    { scene: 'dusk', draw: g => subjects.cannon(g) },
  eyepatch:  { scene: 'storm', draw: g => pirate({ skin: '#d29a72', coat: '#2b2b2b', hat: 'tricorn', patch: true, beard: 'full', beardColor: '#1c1410', mouth: 'grim', brow: 'angry', scar: true, earring: true }, g) + props.hook(g) },
  ladle:     { scene: 'dusk', draw: g => pirate({ skin: '#f0b994', coat: '#e9e2d0', shirt: '#c92a2a', hat: 'chef', beard: 'full', beardColor: '#b0aaa0', mustache: true, mouth: 'smile', buttons: false }, g) + props.ladle(g) },
  crab:      { scene: 'day', draw: g => subjects.crab(g) },
  bandage:   { scene: 'day', draw: g => pirate({ skin: '#c98d65', coat: '#5c7a5a', hat: 'nurse', hair: true, hairColor: '#2a1a0e', beard: null, mouth: 'smirk', brow: 'raised', eyes: '#2f6b4a', earring: true }, g) + props.saw(g) },
  whistle:   { scene: 'storm', draw: g => pirate({ skin: '#b97a52', coat: '#3a3f4a', hat: 'tricorn', hatColor: '#2b2b2b', emblem: false, beard: 'braids', beardColor: '#6e6e6e', mouth: 'grim', brow: 'angry', scar: false }, g) + props.whistle(g) },
  harpoon:   { scene: 'night', draw: g => pirate({ skin: '#ecc7a4', coat: '#3f5f7f', hat: 'hood', hatColor: '#4f6f8f', beard: 'full', beardColor: '#c9a46a', mouth: 'grim', brow: 'normal', eyes: '#3a6d9c' }, g) + props.harpoon(g) },
  barrel:    { scene: 'dusk', draw: g => subjects.barrel(g) },
  fog:       { scene: 'fog', draw: g => subjects.fog(g) },
  siren:     { scene: 'deep', draw: g => subjects.siren(g) },
  kraken:    { scene: 'deep', draw: g => subjects.kraken(g) },
  storm:     { scene: 'storm', draw: g => pirate({ skin: '#e6b48c', coat: '#1b2a4a', hat: 'bicorne', hatColor: '#141c30', hair: true, hairColor: '#b8322a', beard: null, mouth: 'smirk', brow: 'angry', eyes: '#2a6ab0', earring: true, sash: '#e2b34a' }, g) + props.spyglass(g) },
  ghostship: { scene: 'night', draw: g => subjects.ghostship(g) },
  leviathan: { scene: 'deep', draw: g => subjects.leviathan(g) },
  // Héroes
  hero_iron:    { scene: 'storm', draw: g => pirate({ skin: '#dcae86', coat: '#4a5560', hat: 'tricorn', beard: 'long', beardColor: '#8d99a6', mouth: 'grim', brow: 'angry', scar: true }, g) },
  hero_red:     { scene: 'dusk', draw: g => pirate({ skin: '#f0c39d', coat: '#8c1f1a', hat: 'tricorn', hatColor: '#b8322a', trim: '#f2d27a', hair: true, hairColor: '#7a1f19', beard: null, mouth: 'smirk', brow: 'raised', eyes: '#2f6b4a', earring: true, sash: '#2b2b2b' }, g) },
  hero_anchor:  { scene: 'day', draw: g => pirate({ skin: '#c99a72', coat: '#2f6f73', hat: 'cap', hatColor: '#1f4f53', beard: 'full', beardColor: '#e9e4da', mouth: 'smile', brow: 'normal' }, g) + `<path d="M100 120 V64 M90 74 H110 M86 104 Q100 122 114 104" stroke="#3e4247" stroke-width="5" fill="none" stroke-linecap="round"/><circle cx="100" cy="60" r="5" fill="none" stroke="#3e4247" stroke-width="3"/>` },
  hero_compass: { scene: 'night', draw: g => pirate({ skin: '#ecc5a5', coat: '#4b2f8a', hat: 'bicorne', hatColor: '#2f1d5a', trim: '#c9a227', hair: true, hairColor: '#e7c46a', beard: null, mouth: 'smile', brow: 'raised', eyes: '#5b3a8c', earring: true }, g) + `<circle cx="100" cy="100" r="12" fill="#f8f0d8" ${S(2)}/><path d="M100 90 l3 10 l-3 10 l-3 -10z" fill="#c92a2a"/>` },
  // Avatares (sin fondo de escena)
  skull: { draw: () => `<path d="M30 56 Q30 22 60 22 Q90 22 90 56 Q90 72 78 78 L78 92 L42 92 L42 78 Q30 72 30 56Z" fill="#f1ecdf" ${S()}/><circle cx="47" cy="56" r="9" fill="${OL}"/><circle cx="73" cy="56" r="9" fill="${OL}"/><path d="M60 66 l-5 10 h10Z" fill="${OL}"/><path d="M50 84 v8 M60 84 v8 M70 84 v8" ${S(2)}/><path d="M18 104 L102 112 M102 104 L18 112" stroke="#f1ecdf" stroke-width="7" stroke-linecap="round"/>` },
  anchor: { draw: () => `<circle cx="60" cy="24" r="9" fill="none" stroke="#e2b34a" stroke-width="7"/><path d="M60 33 V100 M40 46 H80 M24 74 Q34 104 60 102 Q86 104 96 74" stroke="#e2b34a" stroke-width="8" fill="none" stroke-linecap="round"/>` },
  compass: { draw: () => `<circle cx="60" cy="60" r="40" fill="#f8f0d8" ${S()}/><circle cx="60" cy="60" r="31" fill="none" stroke="#c9a227" stroke-width="2"/><path d="M60 24 l9 36 l-9 36 l-9 -36z" fill="#c92a2a" ${S(1.6)}/><path d="M24 60 l36 -7 l36 7 l-36 7z" fill="#495057" opacity=".7"/>` },
  ship: { draw: () => `<path d="M16 74 L104 74 L92 96 L28 96Z" fill="#8a5a33" ${S()}/><path d="M60 74 V14" ${S(3)}/><path d="M60 18 Q92 32 60 46Z M60 48 Q86 58 60 70Z" fill="#f4f1e8" ${S(1.8)}/><path d="M60 14 h18 l-5 5 l5 5 h-18" fill="#1f1a17"/><path d="M6 104 Q30 96 54 104 Q78 112 112 102" fill="none" stroke="#74c0fc" stroke-width="4"/>` },
  chest: { draw: () => `<rect x="20" y="54" width="80" height="46" rx="5" fill="#9c6b3c" ${S()}/><path d="M20 54 Q60 18 100 54Z" fill="#b07a45" ${S()}/><path d="M20 68 H100" stroke="#e2b34a" stroke-width="6"/><rect x="53" y="60" width="14" height="20" rx="2" fill="#e2b34a" ${S(1.6)}/><circle cx="40" cy="42" r="5" fill="#ffd43b"/><circle cx="74" cy="36" r="5" fill="#ffd43b"/>` },
  hook: { draw: () => `<rect x="44" y="74" width="32" height="34" rx="7" fill="#7a2b20" ${S()}/><path d="M60 74 V44 Q60 16 40 18 Q26 20 28 36" stroke="#cfd6dc" stroke-width="8" fill="none" stroke-linecap="round"/>` },
};

const FRAME = { comun: '#7b98ad', rara: '#3fb27f', epica: '#a678e0', legendaria: '#f0b429' };

export function artSvg(key, rarity = 'comun', { bg = true } = {}) {
  const recipe = ART[key] || ART.skull;
  const g = makeDefs('a' + (++uid) + '_');
  let body = '';
  if (bg && recipe.scene) body += scene(rarity === 'legendaria' && recipe.scene !== 'deep' ? 'gold' : recipe.scene, g);
  body += recipe.draw(g);
  if (bg && recipe.scene) {
    // viñeta suave y brillo de rareza
    g.rad('vig', [[.55, '#000', 0], [1, '#000', .45]], .5, .45, .75);
    body += `<rect width="120" height="120" fill="${g.url('vig')}"/>`;
    if (rarity === 'epica' || rarity === 'legendaria') body += `<rect x="1.5" y="1.5" width="117" height="117" fill="none" stroke="${FRAME[rarity]}" stroke-opacity=".7" stroke-width="3"/>`;
  }
  return `<svg viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" preserveAspectRatio="xMidYMid slice"><defs>${g.d.join('')}</defs>${body}</svg>`;
}
