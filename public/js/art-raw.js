// ============================================================
// ESTILO "CRUDO": ilustración entintada de novela gráfica oscura.
// Sombras duras (claroscuro), paleta sucia y apagada, trazo irregular,
// caras brutales. Se hornea a imágenes (tools/bake) para el juego.
// ============================================================
const INK = '#100a07';
const P = {
  bone: '#e3d4ae', paper: '#cdb88c', rust: '#8a3b22', blood: '#6e110d', blood2: '#9b1c15',
  gold: '#c3923a', brass: '#9a7330', steel: '#9aa3a3', steelD: '#5a6464',
  sea: '#1d3638', sea2: '#0c1a1c', fog: '#7a857e',
};
let n = 0;
const st = (w = 2.2, c = INK) => `stroke="${c}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"`;
function shade(hex, f) {
  const v = parseInt(hex.slice(1), 16); let r = v >> 16, g = (v >> 8) & 255, b = v & 255;
  const t = f < 0 ? 0 : 255, k = Math.abs(f);
  r = Math.round(r + (t - r) * k); g = Math.round(g + (t - g) * k); b = Math.round(b + (t - b) * k);
  return '#' + ((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1);
}
const shadow = (hex) => { // sombra fría y sucia
  const v = parseInt(hex.slice(1), 16); let r = v >> 16, g = (v >> 8) & 255, b = v & 255;
  r = Math.round(r * .55 + 14); g = Math.round(g * .52 + 12); b = Math.round(b * .56 + 18);
  return '#' + ((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1);
};

function defs(id) {
  return `<defs>
  <filter id="${id}r" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency="1.6" numOctaves="1" seed="${n}" result="t"/><feDisplacementMap in="SourceGraphic" in2="t" scale="0.9"/></filter>
  <filter id="${id}g"><feTurbulence type="fractalNoise" baseFrequency="1.3" numOctaves="2" seed="${n + 7}" stitchTiles="stitch"/><feColorMatrix values="0 0 0 0 .1  0 0 0 0 .07  0 0 0 0 .05  0 0 0 .55 -.18"/></filter>
  <filter id="${id}s"><feTurbulence type="fractalNoise" baseFrequency="0.05" numOctaves="3" seed="${n + 3}"/><feColorMatrix values="0 0 0 0 .08  0 0 0 0 .05  0 0 0 0 .03  0 0 0 .9 -.35"/></filter>
  <pattern id="${id}hatch" width="3" height="3" patternUnits="userSpaceOnUse" patternTransform="rotate(35)"><rect width="3" height="3" fill="none"/><path d="M0 0 V3" stroke="${INK}" stroke-width="1" opacity=".55"/></pattern>
  <pattern id="${id}stub" width="3.2" height="3" patternUnits="userSpaceOnUse"><circle cx="1" cy="1" r=".55" fill="${INK}" opacity=".55"/><circle cx="2.6" cy="2.4" r=".45" fill="${INK}" opacity=".4"/></pattern>
  </defs>`;
}

// ---------- escenas sucias ----------
const SKIES = {
  storm: ['#4a5450', '#1e2624', '#2b3a3a', '#0d1616'],
  blood: ['#8a3a26', '#3a1610', '#3a2a24', '#140c0a'],
  night: ['#1f2a33', '#0a0f14', '#18242a', '#060b0d'],
  fog:   ['#8d968e', '#4e5853', '#4a5650', '#1e2624'],
  deep:  ['#1d4644', '#081a1c', '#0f2a2a', '#040e10'],
  ember: ['#a0602a', '#3a1a0c', '#3a2618', '#120a06'],
};
function scene(name, id) {
  const [a, b, c, d] = SKIES[name] || SKIES.storm;
  let s = `<linearGradient id="${id}sk" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>
  <linearGradient id="${id}se" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${c}"/><stop offset="1" stop-color="${d}"/></linearGradient>
  <rect width="120" height="120" fill="url(#${id}sk)"/>`;
  if (name === 'blood' || name === 'ember') s += `<circle cx="88" cy="56" r="18" fill="#c7642f" opacity=".85"/><circle cx="88" cy="56" r="26" fill="#c7642f" opacity=".18"/>`;
  if (name === 'night') s += `<circle cx="90" cy="24" r="11" fill="#d8d2b4"/><circle cx="94" cy="21" r="10" fill="#1f2a33" opacity=".35"/>`;
  if (name === 'storm') s += `<path d="M98 0 L90 20 L95 20 L86 42" stroke="#d9dcc0" stroke-width="1.6" fill="none"/>`;
  // nubes rotas
  s += `<path d="M-4 30 Q10 18 26 26 Q38 14 54 24 Q66 16 80 26 L80 34 L-4 38Z" fill="${shade(b, -.15)}" opacity=".6"/>`;
  // barco fantasma en el horizonte
  if (name !== 'deep') s += `<path d="M6 76 h22 l-3 4 h-16z M14 76 v-14 M22 76 v-11 M14 63 l7 6 h-7z M22 66 l5 5 h-5z" fill="${INK}" stroke="${INK}" stroke-width=".8" opacity=".8"/>`;
  s += `<path d="M0 78 Q20 74 40 79 T80 77 T120 78 V120 H0Z" fill="url(#${id}se)"/>`;
  s += `<path d="M6 86 q8 -3 14 0 M44 92 q8 -3 16 0 M84 86 q7 -3 14 0" stroke="#cfd6c8" stroke-opacity=".25" stroke-width="1.2" fill="none"/>`;
  if (name === 'storm' || name === 'night') for (let i = 0; i < 14; i++) s += `<path d="M${(i * 17) % 124} ${(i * 29) % 70} l-4 10" stroke="#c9d2cc" stroke-opacity=".22" stroke-width=".8"/>`;
  if (name === 'deep') for (let i = 0; i < 6; i++) s += `<path d="M${10 + i * 20} 0 L${20 + i * 22} 120" stroke="#9fd8cf" stroke-opacity=".06" stroke-width="8"/>`;
  return s;
}

// ---------- el pirata bruto ----------
// o: skin, coat, hat, hatC, hair, hairC, beard, beardC, brow, eye, mouth, nose, patch, scars[], earTorn,
//    stubble, old, sick, blood, earring, goldTooth, bald, tattoo, shirt, strap, chain, epaulettes, face
function brute(o, id) {
  const skin = o.skin || '#b98b62', sk2 = shadow(skin), skHi = shade(skin, .18);
  const coat = o.coat || '#3a2a22', coat2 = shadow(coat);
  let s = '';
  // torso
  s += `<path d="M14 120 Q16 92 40 84 L60 94 L80 84 Q104 92 106 120Z" fill="${coat}" ${st()}/>`;
  s += `<path d="M72 88 Q96 92 104 108 L106 120 L76 120 Q82 104 72 88Z" fill="${coat2}"/><path d="M22 104 Q26 94 38 88 Q30 98 30 112Z" fill="${shade(coat, .12)}" opacity=".7"/>`;
  s += `<path d="M30 104 q6 4 4 14 M88 100 q-4 6 -2 18 M50 110 l3 8" stroke="${INK}" stroke-width="1.2" fill="none" opacity=".7"/>`; // pliegues
  if (o.shirt !== false) s += `<path d="M48 86 L60 106 L72 86 L66 84 L60 94 L54 84Z" fill="${o.shirt || '#b8a882'}" ${st(1.6)}/><path d="M60 106 L72 86 L66 84 L60 94Z" fill="${shadow(o.shirt || '#b8a882')}"/>`;
  if (o.strap) s += `<path d="M38 88 L86 120" stroke="${INK}" stroke-width="9"/><path d="M38 88 L86 120" stroke="#4a3020" stroke-width="6"/><rect x="58" y="100" width="9" height="8" fill="${P.brass}" ${st(1.2)}/>`;
  if (o.chain) s += `<path d="M48 88 Q60 102 72 88" fill="none" stroke="${P.gold}" stroke-width="1.8" stroke-dasharray="2.2 1.4"/><path d="M57 98 l3 6 l3 -6z" fill="${P.gold}" ${st(1)}/>`;
  if (o.epaulettes) s += `<path d="M18 100 q6 -12 22 -12 l2 7 q-14 2 -20 11z M102 100 q-6 -12 -22 -12 l-2 7 q14 2 20 11z" fill="${P.brass}" ${st(1.4)}/><path d="M22 104 l-2 7 M27 101 l-2 7 M98 104 l2 7 M93 101 l2 7" stroke="${INK}" stroke-width="1.2"/>`;
  if (o.fem) o.stubble = false;
  if (o.blood) s += `<path d="M34 108 q3 -4 6 0 q2 4 -2 6 q-5 1 -4 -6z M41 116 l1 4 M76 100 q4 -2 5 2 q-1 4 -5 2z" fill="${P.blood}"/>`;
  // cuello con nuez y sombra
  s += `<path d="M50 74 L50 90 Q60 96 70 90 L70 74Z" fill="${sk2}" ${st(1.8)}/>`;
  if (o.tattoo) s += `<path d="M53 84 l4 3 l-2 3 M64 82 q3 3 0 6" stroke="#2f4a58" stroke-width="1.3" fill="none"/>`;
  // pelo trasero grasiento
  if (o.longHair) s += `<path d="M34 46 Q22 90 30 116 L42 110 L46 86 Q40 70 40 52Z M86 46 Q98 90 90 116 L78 110 L74 86 Q80 70 80 52Z" fill="${o.hairC || '#2a1c12'}" ${st(1.8)}/>`;
  else if (o.hair) s += `<path d="M34 50 Q30 78 38 90 L42 82 L44 92 L48 60Z M86 50 Q90 78 82 90 L78 82 L76 92 L72 60Z" fill="${o.hairC || '#2a1c12'}" ${st(1.8)}/>`;
  // orejas (una rota)
  s += `<path d="M36 52 q-8 2 -6 10 q2 8 8 6z" fill="${skin}" ${st(1.8)}/>`;
  s += o.earTorn ? `<path d="M84 52 q8 2 6 7 l-3 -1 l2 4 q-1 5 -7 6z" fill="${sk2}" ${st(1.8)}/>` : `<path d="M84 52 q8 2 6 10 q-2 8 -8 6z" fill="${sk2}" ${st(1.8)}/>`;
  if (o.earring) s += `<circle cx="34" cy="68" r="2.6" fill="none" stroke="${P.gold}" stroke-width="1.8"/>`;
  // cabeza angulosa
  const faces = {
    brute: 'M36 46 Q36 26 60 25 Q84 26 84 46 L85 62 Q84 76 74 82 L66 86 L54 86 L46 82 Q36 76 35 62Z',
    gaunt: 'M38 44 Q38 24 60 24 Q82 24 82 44 L80 64 Q76 80 64 88 L56 88 Q44 80 40 64Z',
    wide:  'M34 48 Q34 26 60 26 Q86 26 86 48 L86 64 Q84 80 70 84 L50 84 Q36 80 34 64Z',
  };
  const fp = faces[o.face || 'brute'];
  s += `<path d="${fp}" fill="${skin}" ${st(2.4)}/>`;
  // claroscuro siguiendo el volumen: la luz viene de arriba a la izquierda
  s += `<path d="M68 26 Q84 30 84 46 L85 62 Q84 76 74 82 L66 86 Q60 87 58 86 Q70 80 73 70 Q76 62 72 56 Q78 50 76 42 Q74 32 68 26Z" fill="${sk2}" opacity=".9"/>`;
  s += `<path d="M66 82 Q72 72 74 62" stroke="${shadow(sk2)}" stroke-width="1" fill="none" opacity=".6"/>`;
  // cuencas hundidas que se funden con las cejas
  s += `<path d="M40 47 Q48 41 58 46 L58 52 Q50 57 41 53Z" fill="${shadow(skin)}" opacity=".55"/><path d="M62 46 Q72 41 80 47 L79 53 Q70 57 62 52Z" fill="${shadow(sk2)}" opacity=".75"/>`;
  // ojeras, pómulos y surcos nasolabiales
  s += `<path d="M44 56 q6 3 12 0 M64 56 q6 3 12 0" stroke="${INK}" stroke-width=".9" fill="none" opacity=".55"/>`;
  s += `<path d="M40 62 Q46 66 50 64 M80 62 Q74 66 70 64" stroke="${INK}" stroke-width="1" fill="none" opacity=".5"/>`;
  s += `<path d="M53 66 Q48 72 50 78 M67 66 Q72 72 70 78" stroke="${INK}" stroke-width="1.2" fill="none" opacity=".65"/>`;
  // luces: frente, pómulo izquierdo, puente de la nariz
  s += `<path d="M44 34 q6 -4 12 -2" stroke="${skHi}" stroke-width="2.2" fill="none" opacity=".75"/><path d="M42 60 q4 -2 7 0" stroke="${skHi}" stroke-width="2" fill="none" opacity=".7"/>`;
  // mandíbula y barbilla
  s += `<path d="M50 84 Q60 88 70 84" stroke="${shadow(skin)}" stroke-width="1.4" fill="none" opacity=".6"/><path d="M60 82 v3" stroke="${INK}" stroke-width=".9" opacity=".5"/>`;
  if (o.stubble) s += `<path d="${fp}" fill="url(#${id}stub)" clip-path="inset(55% 0 0 0)"/>`;
  if (o.sick) s += `<path d="${fp}" fill="#6f8a5a" opacity=".22"/>`;
  if (o.old) s += `<path d="M46 34 h12 M48 37 h10 M64 34 h10 M40 58 l-3 3 M80 58 l3 3 M44 70 q4 4 8 4" stroke="${INK}" stroke-width="1" opacity=".55" fill="none"/>`;
  // ojos: pequeños, entornados, esclerótica amarillenta
  const eye = (x, dir) => {
    const sclera = o.sick ? '#c9c9a0' : '#d6c89a';
    return `<path d="M${x - 5} 51 Q${x} ${47.5} ${x + 5} 51 Q${x} ${53.5} ${x - 5} 51Z" fill="${sclera}" ${st(1.3)}/>
      <circle cx="${x + dir}" cy="51" r="1.9" fill="${o.eye || '#3a2a18'}"/><circle cx="${x + dir}" cy="51" r=".8" fill="${INK}"/>
      <circle cx="${x + dir + .7}" cy="50.3" r=".45" fill="#fff" opacity=".8"/>
      <path d="M${x - 5.5} 50 Q${x} 46.5 ${x + 5.5} 50" stroke="${INK}" stroke-width="2" fill="none"/>
      ${o.bloodshot ? `<path d="M${x - 4} 51.5 l2 -.6 M${x + 3.6} 50.8 l-1.8 .3" stroke="#a0302a" stroke-width=".5"/>` : ''}`;
  };
  if (o.patch) s += `<path d="M30 40 L88 56" stroke="${INK}" stroke-width="1.8"/><path d="M42 46 Q50 42 58 48 Q58 57 50 58 Q42 57 42 46Z" fill="${INK}"/><path d="M45 48 q4 -2 8 1" stroke="#3a3430" stroke-width="1" fill="none"/>` + eye(70, -1);
  else if (o.deadEye) s += eye(70, -1) + `<path d="M45 51 Q50 47.5 55 51 Q50 53.5 45 51Z" fill="#bfc2b0" ${st(1.3)}/><path d="M44.5 50 Q50 46.5 55.5 50" stroke="${INK}" stroke-width="2" fill="none"/>`;
  else s += eye(50, 1) + eye(70, -1);
  // cejas gruesas en V (enfado)
  const bc = o.browC || o.beardC || o.hairC || '#1c120c';
  const brows = {
    angry: `M40 43 L57 47 L56 49 L41 46Z M80 43 L63 47 L64 49 L79 46Z`,
    scowl: `M40 45 L57 46 L57 48.5 L41 48Z M80 41 L63 46 L64 48.5 L79 44Z`,
    mad:   `M40 40 L57 48 L55.5 50 L40 43Z M80 40 L63 48 L64.5 50 L80 43Z`,
  };
  s += `<path d="${o.patch ? brows[o.brow || 'angry'].split('Z')[1] + 'Z' : brows[o.brow || 'angry']}" fill="${bc}" ${st(.8)}/>`;
  // nariz grande y torcida, con lado en sombra
  const noses = {
    crooked: 'M58 50 Q55 58 52 64 Q56 68 61 67 Q65 68 66 64 Q62 58 62 50',
    broken:  'M59 50 Q62 55 56 60 Q53 65 56 67 Q61 69 65 65 Q63 58 63 50',
    beak:    'M58 48 Q66 56 66 64 Q62 69 56 66 Q55 62 58 60',
  };
  s += `<path d="${noses[o.nose || 'crooked']}" fill="${skin}" ${st(1.8)}/><path d="M61 52 Q64 60 64 66 Q62 67 61 67 Q63 60 60 52Z" fill="${sk2}"/><path d="M58 53 Q57 58 56 62" stroke="${skHi}" stroke-width="1.4" fill="none" opacity=".8"/><circle cx="57" cy="64.5" r=".9" fill="${skHi}" opacity=".8"/>`;
  s += `<path d="M54 66 q2 1.5 4 0 M62 66 q2 1.5 4 0" stroke="${INK}" stroke-width="1.2" fill="none"/>`;
  // boca: mueca torcida con dientes podridos
  const mouth = o.mouth || 'sneer';
  if (!o.beard || o.beard === 'stubble' || o.beard === 'goatee') {
    if (mouth === 'sneer') {
      s += `<path d="M49 75 Q58 71 71 72 Q66 78 58 78 Q52 78 49 75Z" fill="#3a0f0c" ${st(1.6)}/>`;
      s += `<path d="M53 74.5 h3 v2 h-3z M57.5 74 h3 v2.4 h-3z M63 73.6 h3 v2 h-3z" fill="#c9b47a" stroke="${INK}" stroke-width=".6"/>`;
      if (o.goldTooth) s += `<path d="M60.5 73.8 h2.5 v2.4 h-2.5z" fill="${P.gold}" stroke="${INK}" stroke-width=".6"/>`;
    } else if (mouth === 'grim') {
      s += `<path d="M50 76 Q60 73 70 76" fill="none" ${st(2)}/><path d="M50 78 q10 3 20 0" stroke="${INK}" stroke-width=".9" opacity=".5" fill="none"/>`;
    } else if (mouth === 'roar') {
      s += `<path d="M48 72 Q60 68 72 72 Q70 84 60 85 Q50 84 48 72Z" fill="#2a0a08" ${st(1.8)}/><path d="M51 72.5 l2 3 l2 -3.3 l2 3 l2 -3.4 l2 3 l2 -3.3 l2 3 l2 -3" fill="#cdb57c" stroke="${INK}" stroke-width=".6"/><path d="M54 84 l2 -3 l2 2.6 l2 -2.8 l2 2.6 l2 -2.6" fill="#cdb57c" stroke="${INK}" stroke-width=".6"/>`;
    } else if (mouth === 'smirk') {
      s += `<path d="M51 76 Q60 77 70 71" fill="none" ${st(2)}/><path d="M69 70 l2 3" ${st(1.2)}/>`;
    }
  }
  // barbas desgreñadas
  if (o.beard && o.beard !== 'stubble') {
    const bcol = o.beardC || '#1c120c';
    const beards = {
      full:  'M36 60 Q36 84 44 92 L46 98 L50 92 L54 100 L58 93 L62 101 L66 93 L70 99 L74 91 Q84 84 84 60 Q78 74 70 74 Q66 70 60 71 Q54 70 50 74 Q42 74 36 60Z',
      long:  'M36 60 Q34 92 44 104 L48 112 L52 102 L56 114 L60 103 L64 114 L68 102 L72 111 L76 102 Q86 90 84 60 Q78 76 70 75 Q66 71 60 72 Q54 71 50 75 Q42 76 36 60Z',
      braids: 'M38 62 Q40 84 50 90 L48 108 L54 108 L56 92 Q60 94 64 92 L66 108 L72 108 L70 90 Q80 84 82 62 Q76 76 70 75 Q66 71 60 72 Q54 71 50 75 Q44 76 38 62Z',
      goatee: 'M53 78 Q60 94 67 78 Q62 80 60 80 Q57 80 53 78Z',
    };
    s += `<path d="${beards[o.beard] || beards.full}" fill="${bcol}" ${st(1.8)}/>`;
    if (o.beard !== 'goatee') {
      s += `<path d="M62 74 Q72 74 80 66 Q80 84 72 92 Q66 84 62 74Z" fill="${shadow(bcol)}" opacity=".6"/>`;
      s += `<path d="M46 82 q2 6 1 12 M54 84 q1 6 0 12 M66 84 q-1 6 0 12 M74 82 q-2 6 -1 10" stroke="${shade(bcol, .25)}" stroke-width=".9" fill="none" opacity=".8"/>`;
      // bigote caído
      s += `<path d="M47 73 Q53 67 60 71 Q67 67 73 73 Q70 77 66 76 Q62 74 60 74 Q58 74 54 76 Q50 77 47 73Z" fill="${shade(bcol, -.1)}" ${st(1.3)}/>`;
      if (o.mouth === 'roar' || o.mouth === 'sneer') s += `<path d="M53 77 Q60 74 67 77 Q63 81 60 81 Q57 81 53 77Z" fill="#2a0a08" ${st(1)}/><path d="M55 77 h2.4 v1.6 h-2.4z M58.6 76.6 h2.4 v1.8 h-2.4z M62.4 76.8 h2.2 v1.6 h-2.2z" fill="#c9b47a"/>${o.goldTooth ? `<path d="M58.6 76.6 h2.4 v1.8 h-2.4z" fill="${P.gold}"/>` : ''}`;
    }
  }
  // cicatrices con puntos de sutura
  for (const sc of o.scars || []) {
    if (sc === 'cheek') s += `<path d="M66 58 L76 72" stroke="#c06a5a" stroke-width="1.8"/><path d="M68 62 l4 -2 M70 65 l4 -2 M72 68 l4 -2" stroke="${INK}" stroke-width=".8"/>`;
    if (sc === 'brow') s += `<path d="M44 38 L52 56" stroke="#c06a5a" stroke-width="1.6"/><path d="M46 42 l3 -1.5 M48 47 l3 -1.5 M50 52 l3 -1.5" stroke="${INK}" stroke-width=".7"/>`;
    if (sc === 'lip') s += `<path d="M56 70 L54 80" stroke="#c06a5a" stroke-width="1.4"/>`;
  }
  if (o.wart) s += `<circle cx="47" cy="63" r="1.6" fill="${sk2}" ${st(.8)}/>`;
  if (o.fem) s += `<path d="M50 74 Q60 71 70 74" stroke="#6e2a22" stroke-width="2.6" fill="none" stroke-linecap="round"/><path d="M46 34 q4 -2 6 0" stroke="${INK}" stroke-width=".8" opacity=".4"/>`;
  if (o.warpaint) s += `<path d="M40 56 L56 58 M64 58 L80 56" stroke="${o.warpaint}" stroke-width="3" opacity=".75"/>`;
  if (o.noseRing) s += `<circle cx="60" cy="68.5" r="2" fill="none" stroke="${P.gold}" stroke-width="1.2"/>`;
  // pelo superior / calva
  if (o.bald) s += `<path d="M42 32 q8 -5 16 -4" stroke="${skHi}" stroke-width="2.2" fill="none" opacity=".7"/>`;
  else if (o.longHair) s += `<path d="M36 50 Q30 20 60 20 Q90 20 84 50 Q80 34 70 32 Q58 38 46 32 Q40 36 36 50Z" fill="${o.hairC || '#2a1c12'}" ${st(1.8)}/>`;
  else if (o.hair && !o.hat) s += `<path d="M36 46 Q34 22 60 22 Q86 22 84 46 L80 36 L76 42 L72 32 L66 40 L60 30 L54 40 L48 32 L44 42 L40 36Z" fill="${o.hairC || '#2a1c12'}" ${st(1.8)}/>`;
  // sombreros raídos
  const hc = o.hatC || '#1e1612', hc2 = shadow(hc);
  if (o.hat === 'tricorn') {
    s += `<path d="M18 44 Q26 16 60 12 Q94 16 102 44 L96 42 L92 46 Q78 34 60 36 Q42 34 28 46 L24 42Z" fill="${hc}" ${st(2.4)}/>`;
    s += `<path d="M70 14 Q94 18 102 44 L96 42 L92 46 Q82 36 72 35 Q78 26 70 14Z" fill="${hc2}"/><path d="M30 34 Q40 20 56 16" stroke="${shade(hc, .25)}" stroke-width="1.6" fill="none"/>`;
    s += `<path d="M28 46 Q42 34 60 36 Q78 34 92 46" fill="none" stroke="${P.brass}" stroke-width="1.6" opacity=".8"/>`;
    s += `<circle cx="78" cy="24" r="1.6" fill="${shade(hc, .3)}"/><path d="M40 22 l6 3 l-2 3" stroke="${shade(hc, .25)}" stroke-width="1" fill="none"/>`; // agujero y remiendo
    if (o.emblem !== false) s += `<g transform="translate(60 25)"><path d="M-7 7 L7 1 M7 7 L-7 1" stroke="${P.bone}" stroke-width="2.4"/><path d="M-5 -1 Q-5 -8 0 -8 Q5 -8 5 -1 Q5 2 3 3 L3 5 L-3 5 L-3 3 Q-5 2 -5 -1Z" fill="${P.bone}" ${st(1.1)}/><path d="M-3.4 -3 h2.4 v2.6 h-2.4z M1 -3 h2.4 v2.6 h-2.4z" fill="${INK}"/></g>`;
  } else if (o.hat === 'bicorne') {
    s += `<path d="M12 40 Q36 8 60 10 Q84 8 108 40 Q84 30 60 32 Q36 30 12 40Z" fill="${hc}" ${st(2.4)}/><path d="M72 10 Q90 12 108 40 Q90 32 74 31 Q80 20 72 10Z" fill="${hc2}"/>`;
    s += `<path d="M86 16 q12 -16 18 -6 q-7 2 -12 10" fill="${P.blood2}" ${st(1.4)}/>`;
  } else if (o.hat === 'bandana') {
    s += `<path d="M34 46 Q34 22 60 22 Q86 22 86 46 Q74 38 60 38 Q46 38 34 46Z" fill="${hc}" ${st(2.2)}/><path d="M70 23 Q86 26 86 46 Q78 40 70 38 Q74 30 70 23Z" fill="${hc2}"/>`;
    s += `<path d="M84 40 l14 4 l-3 6 l3 6 l-14 -6" fill="${hc}" ${st(1.6)}/>`;
    s += `<path d="M42 30 l2 2 M52 26 l2 2 M64 26 l2 2 M74 30 l2 2" stroke="${shade(hc, .35)}" stroke-width="1.4"/>`;
  } else if (o.hat === 'cap') {
    s += `<path d="M36 44 Q36 24 60 24 Q84 24 84 44Z" fill="${hc}" ${st(2.2)}/><path d="M70 25 Q84 28 84 44 L70 44 Q74 34 70 25Z" fill="${hc2}"/><path d="M34 44 h52 v5 h-52z" fill="${shadow(hc)}" ${st(1.6)}/>`;
  } else if (o.hat === 'hood') {
    s += `<path d="M26 72 Q20 14 60 12 Q100 14 94 72 Q88 42 60 38 Q32 42 26 72Z" fill="${hc}" ${st(2.4)}/><path d="M70 14 Q100 18 94 72 Q90 50 76 40 Q80 26 70 14Z" fill="${hc2}"/>`;
  } else if (o.hat === 'skullcap') {
    s += `<path d="M36 44 Q36 22 60 22 Q84 22 84 44 Q72 36 60 36 Q48 36 36 44Z" fill="${hc}" ${st(2.2)}/>`;
  }
  return s;
}

// ---------- objetos ----------
const PROPS = {
  cutlass: `<path d="M86 108 Q114 70 100 26 Q96 64 80 102Z" fill="${P.steel}" ${st(1.8)}/><path d="M92 96 Q108 66 100 30 Q100 66 88 98Z" fill="#cfd3cc" opacity=".6"/><path d="M98 50 l3 6 M95 66 l3 5" stroke="${P.blood2}" stroke-width="2.2"/><path d="M74 100 h18 l2 7 h-22z" fill="${P.brass}" ${st(1.6)}/><path d="M80 107 v13" stroke="#3a2618" stroke-width="5"/>`,
  harpoon: `<path d="M98 120 L108 6" stroke="#4a3020" stroke-width="5" stroke-linecap="round"/><path d="M108 2 l-9 11 l6 1 l-2 10 l11 -15z" fill="${P.steel}" ${st(1.6)}/><path d="M104 14 q-1 6 2 10" stroke="${P.blood2}" stroke-width="1.6" fill="none"/>`,
  cleaver: `<path d="M94 120 L98 80" stroke="#4a3020" stroke-width="5" stroke-linecap="round"/><path d="M90 82 L112 72 L116 92 L96 98Z" fill="${P.steel}" ${st(1.8)}/><path d="M104 80 q4 3 6 8 M98 86 q3 2 4 6" stroke="${P.blood2}" stroke-width="1.8" fill="none"/>`,
  whip: `<path d="M84 104 q14 -4 20 -16 q4 -10 -4 -16 q-8 -4 -12 4" fill="none" stroke="#3a2618" stroke-width="2.4"/><rect x="80" y="100" width="12" height="7" fill="#3a2618" ${st(1.2)}/>`,
  saw: `<path d="M86 118 L110 72 L117 76 L95 120Z" fill="${P.steel}" ${st(1.6)}/><path d="M90 112 l3 2 M94 104 l3 2 M98 96 l3 2 M102 88 l3 2 M106 80 l3 2" stroke="${INK}" stroke-width="1.2"/><path d="M96 98 l6 4 l-1 4" stroke="${P.blood2}" stroke-width="2" fill="none"/><rect x="104" y="62" width="10" height="14" transform="rotate(28 109 69)" fill="#3a2618" ${st(1.4)}/>`,
  pistol: `<path d="M82 98 L112 86 L114 92 L90 104Z" fill="${P.steelD}" ${st(1.6)}/><path d="M84 100 q-4 10 2 16 l8 -2 q-4 -6 0 -12z" fill="#4a3020" ${st(1.4)}/><circle cx="114" cy="89" r="2" fill="${INK}"/><path d="M116 84 q6 -4 4 -10" stroke="#9aa09a" stroke-width="2" fill="none" opacity=".6"/>`,
  knives: `<g transform="rotate(-20 96 80)"><path d="M92 40 L100 40 L98 84 L94 84Z" fill="${P.steel}" ${st(1.4)}/><rect x="91" y="84" width="10" height="4" fill="${P.brass}" ${st(1)}/><path d="M94 88 v16" stroke="#3a2618" stroke-width="4"/></g><g transform="rotate(14 106 86)"><path d="M104 52 L110 52 L109 88 L105 88Z" fill="${P.steel}" ${st(1.2)}/><path d="M104 88 h7 v3 h-7z" fill="${P.brass}"/><path d="M107 91 v12" stroke="#3a2618" stroke-width="3.4"/><path d="M106 60 l2 8" stroke="${P.blood2}" stroke-width="1.6"/></g><path d="M18 96 l6 -12 l3 12" fill="${P.steel}" ${st(1.2)}/>`,
  axe: `<path d="M96 120 L104 40" stroke="#4a3020" stroke-width="5.5" stroke-linecap="round"/><path d="M100 46 Q80 40 82 62 Q92 56 102 60Z" fill="${P.steelD}" ${st(1.8)}/><path d="M104 44 Q118 44 116 62 Q110 56 103 58Z" fill="${P.steelD}" ${st(1.6)}/><path d="M84 54 q4 3 6 8 M88 50 l3 4" stroke="${P.blood2}" stroke-width="2" fill="none"/><path d="M83 60 q-1 4 1 7" stroke="${P.blood}" stroke-width="1.6" fill="none"/>`,
  shield: `<ellipse cx="90" cy="96" rx="24" ry="26" fill="#5a3a20" ${st(2.2)}/><path d="M90 70 V122 M68 90 Q90 86 112 90 M68 104 Q90 108 112 104" stroke="${INK}" stroke-width="3.5" fill="none"/><path d="M68 90 Q90 86 112 90 M68 104 Q90 108 112 104" stroke="#55534c" stroke-width="2" fill="none"/><path d="M80 78 l4 6 M100 112 l3 -5" stroke="${P.steel}" stroke-width="2"/><path d="M96 80 q4 2 3 8" stroke="${P.blood}" stroke-width="2" fill="none"/>`,
  bottle: `<path d="M96 120 L96 96 Q96 88 101 84 L101 72 L109 72 L109 84 Q114 88 114 96 L114 120Z" fill="#3a5a2a" fill-opacity=".85" ${st(1.8)}/><rect x="100" y="66" width="10" height="7" fill="#8a6a3a" ${st(1.2)}/><path d="M99 98 h12 v10 h-12z" fill="${P.paper}" ${st(1)}/><path d="M102 101 l6 4 M108 101 l-6 4" stroke="${INK}" stroke-width="1"/><path d="M100 90 q2 -2 4 0" stroke="#bfe0a0" stroke-width="1.2" fill="none"/>`,
  spyglass: `<path d="M74 96 L116 66" stroke="${INK}" stroke-width="11" stroke-linecap="round"/><path d="M74 96 L116 66" stroke="${P.brass}" stroke-width="7" stroke-linecap="round"/><path d="M90 85 l4 6 M102 76 l4 6" stroke="${INK}" stroke-width="1.6"/><ellipse cx="116" cy="66" rx="3" ry="5" transform="rotate(-35 116 66)" fill="#a8d0e0" ${st(1)}/>`,
  noose: `<path d="M104 0 V44" stroke="#8a6a3a" stroke-width="3"/><path d="M104 44 q-10 2 -10 14 q0 14 10 14 q10 0 10 -14 q0 -12 -10 -14z" fill="none" stroke="#8a6a3a" stroke-width="3.4"/><path d="M100 40 h8 M100 36 h8 M100 32 h8" stroke="${INK}" stroke-width="1.2"/>`,
  jar: `<path d="M88 120 L88 92 Q88 86 94 86 L110 86 Q116 86 116 92 L116 120Z" fill="#7aa08a" fill-opacity=".55" ${st(1.8)}/><rect x="90" y="80" width="24" height="7" fill="#6a4a2a" ${st(1.2)}/><path d="M94 100 q4 -6 8 0 q4 6 8 0 M94 110 q4 -5 8 0 q3 4 7 0" stroke="#1a0a10" stroke-width="3" fill="none"/>`,
  lantern: `<path d="M98 64 V58 M92 64 h12 l2 6 v20 l-2 6 h-12 l-2 -6 v-20z" fill="#2a2420" ${st(1.6)}/><rect x="93" y="70" width="10" height="20" fill="#e8a040"/><circle cx="98" cy="80" r="14" fill="#e8a040" opacity=".15"/>`,
  cleaverBig: `<path d="M86 120 L92 84" stroke="#4a3020" stroke-width="6" stroke-linecap="round"/><path d="M82 84 L114 66 L120 94 L92 102Z" fill="${P.steel}" ${st(2)}/><path d="M86 86 L112 72" stroke="#cfd3cc" stroke-width="1.4" opacity=".7"/><path d="M98 80 q6 4 8 12 M106 76 q3 4 3 10 M92 92 l2 6" stroke="${P.blood2}" stroke-width="2.4" fill="none"/><circle cx="110" cy="96" r="2" fill="${P.blood}"/>`,
  hook: `<path d="M96 120 v-14" stroke="#4a2018" stroke-width="10"/><path d="M96 106 V92 Q96 76 84 78 Q78 80 80 88" fill="none" stroke="${P.steel}" stroke-width="5" stroke-linecap="round"/><path d="M80 88 l1 4" stroke="${P.blood2}" stroke-width="2.4"/>`,
};

// ---------- criaturas y objetos ----------
const SUBJ = {
  parrot: () => `<path d="M26 108 h66" stroke="#3a2618" stroke-width="6" stroke-linecap="round"/>
    <path d="M46 106 Q32 70 46 44 Q58 24 76 32 Q92 42 86 64 Q78 86 74 106Z" fill="#3f6a3a" ${st(2.2)}/>
    <path d="M66 34 Q90 40 86 64 Q80 84 74 106 L64 106 Q76 80 74 56 Q72 42 66 34Z" fill="#253e24"/>
    <path d="M50 64 l-4 4 M54 74 l-5 3 M56 86 l-5 2 M48 56 l-4 2" stroke="${INK}" stroke-width="1.2"/>
    <path d="M50 82 Q40 94 44 114 L56 108 Q52 94 58 86Z" fill="#2b3f6e" ${st(1.8)}/><path d="M46 98 Q40 106 44 118 L50 112Z" fill="${P.blood2}" ${st(1.6)}/>
    <path d="M74 36 Q98 34 98 54 Q92 50 82 52 Q80 46 74 44Z" fill="#b08a3a" ${st(1.8)}/><path d="M82 52 Q92 56 94 52 Q90 60 84 58" fill="#7a5a22" ${st(1.4)}/>
    <path d="M62 40 l12 8" stroke="${INK}" stroke-width="1.2"/>
    <path d="M64 42 Q70 38 76 42 Q72 48 64 42Z" fill="#d6c89a" ${st(1.2)}/><circle cx="71" cy="42.6" r="1.6" fill="${INK}"/>
    <path d="M58 30 l3 -6 l2 5 l3 -6 l1 6" stroke="#3f6a3a" stroke-width="2" fill="none"/>
    <path d="M54 104 l-3 8 M64 104 l1 8" ${st(2.4)}/><circle cx="34" cy="108" r="2" fill="${P.blood}"/>`,
  monkey: () => `<path d="M84 102 Q110 92 102 68 Q98 60 104 54" fill="none" stroke="#3a2416" stroke-width="6" stroke-linecap="round"/>
    <path d="M34 120 Q34 90 60 88 Q86 90 86 120Z" fill="#5a3a22" ${st(2)}/>
    <circle cx="32" cy="54" r="11" fill="#5a3a22" ${st(2)}/><circle cx="32" cy="54" r="6" fill="#a07a5a"/>
    <path d="M86 44 q12 2 10 12 l-4 -1 l2 5 q-3 6 -9 4z" fill="#5a3a22" ${st(2)}/>
    <path d="M34 56 Q34 30 60 30 Q86 30 86 56 Q86 82 60 82 Q34 82 34 56Z" fill="#5a3a22" ${st(2.2)}/>
    <path d="M72 32 Q86 36 86 56 Q86 80 70 82 Q80 62 72 32Z" fill="#3a2416"/>
    <path d="M42 62 Q42 46 52 46 Q60 50 68 46 Q78 46 78 62 Q78 80 60 80 Q42 80 42 62Z" fill="#a07a5a" ${st(1.6)}/>
    <path d="M44 50 L57 54 L56 56 L45 53Z M76 50 L63 54 L64 56 L75 53Z" fill="${INK}"/>
    <path d="M46 57 Q51 54 56 57 Q51 60 46 57Z M64 57 Q69 54 74 57 Q69 60 64 57Z" fill="#c9a43a" ${st(1)}/><circle cx="52" cy="57" r="1.3" fill="${INK}"/><circle cx="68" cy="57" r="1.3" fill="${INK}"/>
    <path d="M57 64 h6" ${st(1.6)}/><path d="M48 70 Q60 66 72 70 Q68 78 60 78 Q52 78 48 70Z" fill="#2a0a08" ${st(1.4)}/>
    <path d="M51 70 l1.5 4 l1.5 -4 M67 70 l1.5 4 l1.5 -4" fill="#e3d4ae" stroke="${INK}" stroke-width=".6"/>
    <path d="M66 36 L72 50" stroke="#c06a5a" stroke-width="1.6"/>
    <path d="M90 92 q4 -6 10 -2 l-2 8 q-6 2 -8 -6z" fill="${P.gold}" ${st(1.4)}/><path d="M92 106 l4 2 M88 112 l3 1" stroke="${P.blood2}" stroke-width="1.6"/>`,
  crab: () => `<path d="M30 92 l-16 12 M36 98 l-9 16 M90 92 l16 12 M84 98 l9 16 M44 100 l-4 16 M76 100 l4 16" ${st(3.4)} fill="none"/>
    <path d="M30 74 L12 50 M90 74 L108 50" ${st(4.6)} fill="none"/><path d="M30 74 L12 50 M90 74 L108 50" stroke="#7a2a14" stroke-width="2.4" fill="none"/>
    <path d="M2 44 Q6 22 22 32 L14 40 L26 44 Q20 58 2 44Z M118 44 Q114 22 98 32 L106 40 L94 44 Q100 58 118 44Z" fill="#8a3a1c" ${st(2.2)}/>
    <path d="M6 44 l3 -5 l3 4 l3 -5 M114 44 l-3 -5 l-3 4 l-3 -5" stroke="#d8c49a" stroke-width="1" fill="none"/>
    <path d="M24 82 Q24 60 60 60 Q96 60 96 82 Q96 104 60 104 Q24 104 24 82Z" fill="#8a3a1c" ${st(2.4)}/>
    <path d="M76 61 Q96 64 96 82 Q96 104 74 104 Q88 86 76 61Z" fill="#5a2210"/>
    ${[[38, 76], [48, 70], [70, 72], [80, 80], [44, 88], [58, 94]].map(([x, y]) => `<path d="M${x} ${y} l2 -3 l2 3 l-2 2z" fill="#cdbf9a" ${st(.8)}/>`).join('')}
    <path d="M50 62 V48 M70 62 V48" ${st(3)}/><circle cx="50" cy="45" r="4.5" fill="#d6c89a" ${st(1.4)}/><circle cx="70" cy="45" r="4.5" fill="#d6c89a" ${st(1.4)}/>
    <circle cx="51" cy="46" r="2" fill="${INK}"/><circle cx="69" cy="46" r="2" fill="${INK}"/>
    <path d="M50 92 Q60 88 70 92" fill="none" ${st(1.8)}/>`,
  barrel: () => `<path d="M32 30 Q22 72 32 114 L88 114 Q98 72 88 30Z" fill="#5a3a20" ${st(2.4)}/>
    <path d="M76 30 L88 30 Q98 72 88 114 L78 114 Q84 72 76 30Z" fill="#3a2414"/>
    <path d="M46 30 Q41 72 46 114 M60 30 V114 M74 30 Q79 72 74 114" stroke="${INK}" stroke-width="1.2" opacity=".6"/>
    <path d="M28 50 Q60 44 92 50 M26 94 Q60 100 94 94" stroke="${INK}" stroke-width="7" fill="none"/><path d="M28 50 Q60 44 92 50 M26 94 Q60 100 94 94" stroke="#4a4a44" stroke-width="4" fill="none"/>
    <ellipse cx="60" cy="30" rx="28" ry="6" fill="#4a3018" ${st(2)}/>
    <path d="M42 64 L78 62 L80 82 L44 84Z" fill="#b8a77c" ${st(1.4)}/><path d="M52 70 Q52 65 60 65 Q68 65 68 70 Q68 74 65 75 L65 77 L55 77 L55 75 Q52 74 52 70Z" fill="${P.blood}"/><path d="M55 68.6 h3 v3 h-3z M62 68.6 h3 v3 h-3z" fill="#b8a77c"/>
    <path d="M60 24 Q64 10 78 8" fill="none" ${st(2)}/><circle cx="80" cy="7" r="4.5" fill="#e0a040"/><circle cx="80" cy="7" r="2" fill="#fff0b0"/>
    <path d="M72 2 l2 3 M88 4 l-3 2 M86 12 l-4 -1" stroke="#e0a040" stroke-width="1.4"/>
    <path d="M40 114 q4 4 0 6 M84 114 q-2 4 2 6" stroke="#2a2a2a" stroke-width="3" fill="none"/>
    <path d="M34 104 q4 -2 6 2" stroke="#1a1a1a" stroke-width="2" fill="none"/>`,
  siren: (id) => `<path d="M44 120 Q28 96 50 82 Q62 76 72 88 Q80 104 72 120Z" fill="#1f5a52" ${st(2.2)}/>
    <path d="M62 80 Q72 88 72 120 L60 120 Q66 98 62 80Z" fill="#0e3430"/>
    ${[[50, 96], [58, 100], [54, 108], [62, 110], [48, 104]].map(([x, y]) => `<path d="M${x} ${y} q3 -3 6 0" stroke="#4f9a8a" stroke-width="1" fill="none"/>`).join('')}
    <path d="M36 36 Q28 96 18 100 Q30 98 38 84 M84 36 Q92 96 102 100 Q90 98 82 84" fill="#141a18" ${st(1.8)}/>
    <path d="M50 74 Q46 90 52 90 L68 90 Q74 90 70 74Z" fill="#9aa48e" ${st(1.8)}/>
    <path d="M38 48 Q38 26 60 26 Q82 26 82 48 L82 60 Q80 78 60 80 Q40 78 38 60Z" fill="#a4ae98" ${st(2.2)}/>
    <path d="M70 27 Q82 30 82 48 L82 60 Q80 78 68 80 Q76 60 70 27Z" fill="#6f7a66"/>
    <path d="M42 46 Q50 42 57 47 L56 54 Q50 57 43 53Z M63 47 Q70 42 78 46 L77 53 Q70 57 64 54Z" fill="#2a3430"/>
    <path d="M45 51 Q50 48 55 51 Q50 53 45 51Z M65 51 Q70 48 75 51 Q70 53 65 51Z" fill="#c8f0d0"/><circle cx="50" cy="51" r="1.1" fill="${INK}"/><circle cx="70" cy="51" r="1.1" fill="${INK}"/>
    <path d="M46 70 Q60 76 74 70 Q68 80 60 80 Q52 80 46 70Z" fill="#1a0806" ${st(1.4)}/>
    <path d="M49 71 l2 4 l2 -3.6 l2 4 l2 -3.8 l2 4 l2 -3.8 l2 4 l2 -3.6 l2 3.6 l2 -3.4" fill="#e3d4ae" stroke="${INK}" stroke-width=".5"/>
    <path d="M58 56 Q56 62 60 64 Q63 63 62 58" fill="none" ${st(1.3)}/>
    <path d="M36 48 Q36 22 60 20 Q84 22 84 48 L80 38 L76 46 L70 34 L64 44 L58 32 L52 44 L46 34 L42 44Z" fill="#141a18" ${st(1.8)}/>
    <path d="M30 60 l-4 2 M90 60 l4 2" stroke="#4f9a8a" stroke-width="2"/>`,
  kraken: () => {
    const t = d => `<path d="${d}" fill="none" stroke="${INK}" stroke-width="13" stroke-linecap="round"/><path d="${d}" fill="none" stroke="#5a2a3a" stroke-width="9" stroke-linecap="round"/>`;
    return t('M34 78 Q8 92 18 116') + t('M46 86 Q34 104 46 120') + t('M74 86 Q86 104 74 120') + t('M86 78 Q112 92 102 116') + t('M30 70 Q6 66 4 44') + t('M90 70 Q114 66 116 44') +
    [[16, 106], [12, 98], [44, 110], [76, 110], [104, 106], [8, 54], [112, 54]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2" fill="#c49aa0" ${st(.6)}/>`).join('') +
    `<path d="M28 70 Q24 22 60 18 Q96 22 92 70 Q86 88 60 88 Q34 88 28 70Z" fill="#6a3446" ${st(2.4)}/>
    <path d="M72 21 Q96 26 92 70 Q86 88 70 88 Q84 56 72 21Z" fill="#3a1a26"/>
    <path d="M40 30 l4 6 M50 24 l2 7 M74 26 l-3 6" stroke="#9a6a7a" stroke-width="1.6"/>
    <path d="M38 58 Q46 48 56 56 Q48 66 38 58Z" fill="#d6b04a" ${st(1.6)}/><path d="M46 52 v10" stroke="${INK}" stroke-width="2.6"/>
    <path d="M64 56 Q74 48 82 58 Q72 66 64 56Z" fill="#d6b04a" ${st(1.6)}/><path d="M73 52 v10" stroke="${INK}" stroke-width="2.6"/>
    <path d="M36 52 L56 54 M84 52 L64 54" stroke="${INK}" stroke-width="2.2"/>
    <path d="M50 74 Q60 70 70 74 Q66 82 60 82 Q54 82 50 74Z" fill="#1a0608" ${st(1.4)}/><path d="M53 74 l1.5 3 l1.5 -3 l1.5 3 l1.5 -3 l1.5 3 l1.5 -3 l1.5 3 l1.5 -3" fill="#e3d4ae" stroke="${INK}" stroke-width=".5"/>`;
  },
  ghostship: () => {
    const sail = (x, y, w, h) => `<path d="M${x} ${y} Q${x + w / 2} ${y + 3} ${x + w} ${y} Q${x + w + 3} ${y + h / 2} ${x + w} ${y + h} L${x + w * .8} ${y + h - 4} L${x + w * .62} ${y + h + 1} L${x + w * .4} ${y + h - 5} L${x + w * .2} ${y + h} L${x} ${y + h - 2} Q${x + 3} ${y + h / 2} ${x} ${y}Z" fill="#b9c2b0" fill-opacity=".85" ${st(1.4)}/><path d="M${x + w * .5} ${y + 4} l-2 6 l3 3" stroke="${INK}" stroke-width="1" fill="none"/>`;
    return `<ellipse cx="60" cy="70" rx="58" ry="46" fill="#7aa89a" opacity=".12"/>
    <path d="M60 92 V8 M34 92 V26 M86 92 V26" ${st(3)}/><path d="M46 16 H74 M22 34 H46 M74 34 H98 M44 50 H76" ${st(2)}/>
    ${sail(46, 17, 28, 26)}${sail(22, 35, 24, 22)}${sail(74, 35, 24, 22)}${sail(44, 51, 32, 22)}
    <path d="M60 8 h18 l-5 5 l5 5 h-18z" fill="${INK}"/><path d="M66 11 q2 -2 4 0 q0 3 -2 3 q-2 0 -2 -3z" fill="${P.bone}"/>
    <path d="M6 86 L114 86 L102 108 L18 108Z" fill="#3a4a46" ${st(2.4)}/><path d="M86 86 L114 86 L102 108 L82 108 Q88 96 86 86Z" fill="#1e2a28"/>
    <path d="M12 94 H108 M16 101 H104" stroke="#6a7a74" stroke-width="1.2" opacity=".7"/>
    <path d="M28 88 l4 8 M50 88 l-2 10 M84 88 l3 9" stroke="${INK}" stroke-width="1.4"/>
    ${[30, 46, 62, 78, 94].map(x => `<rect x="${x - 3}" y="95" width="6" height="5" fill="#a8e8c8" ${st(1)}/>`).join('')}
    <path d="M2 112 Q24 104 44 112 Q64 120 84 110 Q102 104 120 112" fill="none" stroke="#a8e8c8" stroke-width="2" opacity=".5"/>
    <path d="M20 108 q2 8 -2 12 M98 108 q-2 6 2 12" stroke="#2a3a36" stroke-width="3" fill="none"/>`;
  },
  leviathan: () => `<path d="M-6 120 Q2 70 30 56 Q50 46 70 50 Q100 54 112 76 Q118 92 108 104 Q96 116 74 108 Q56 102 44 112 Q30 122 -6 120Z" fill="#1f3e48" ${st(2.4)}/>
    <path d="M70 50 Q100 54 112 76 Q118 92 108 104 Q100 112 86 110 Q102 86 70 50Z" fill="#0f222a"/>
    <path d="M58 74 Q84 66 108 82 Q100 102 80 98 Q66 96 58 74Z" fill="#1a0808" ${st(2)}/>
    <path d="M62 76 l3 7 l3 -8 l3 8 l3 -9 l3 9 l3 -9 l3 9 l3 -8 l3 8 l3 -7 l3 6" fill="#d8c8a0" stroke="${INK}" stroke-width=".6"/>
    <path d="M66 94 l3 -6 l3 6 l3 -7 l3 7 l3 -6 l3 6 l3 -5" fill="#d8c8a0" stroke="${INK}" stroke-width=".6"/>
    <path d="M78 58 Q86 54 92 60 Q86 64 78 58Z" fill="#d6b04a" ${st(1.4)}/><path d="M85 56 v7" stroke="${INK}" stroke-width="2.2"/>
    <path d="M30 56 l2 -12 l6 10 M42 50 l4 -12 l5 11 M56 48 l5 -12 l4 12" fill="#2f5866" ${st(1.6)}/>
    <path d="M20 80 q6 4 10 0 M30 92 q6 4 10 0 M14 98 q6 4 10 0" stroke="#4a7a86" stroke-width="1.2" fill="none"/>
    <path d="M96 66 l6 2 M100 72 l6 1" stroke="#a03028" stroke-width="1.4"/>`,
  rat: () => `<path d="M14 108 h92" stroke="#3a2618" stroke-width="5"/>
    <path d="M96 100 Q116 96 116 78 Q116 66 108 64" fill="none" stroke="#a07a6a" stroke-width="3.4" stroke-linecap="round"/>
    <path d="M30 104 Q24 70 54 62 Q84 56 98 80 Q104 102 86 106Z" fill="#4a3e38" ${st(2.2)}/>
    <path d="M70 60 Q90 62 98 80 Q102 98 88 104 Q94 84 70 60Z" fill="#2a221e"/>
    <path d="M44 74 l-3 -4 M52 70 l-2 -5 M62 68 l0 -5 M74 70 l2 -5 M84 76 l4 -4" stroke="${INK}" stroke-width="1.2"/>
    <path d="M36 72 Q16 66 10 80 Q16 90 34 88Z" fill="#4a3e38" ${st(2)}/>
    <path d="M10 80 Q6 80 6 83 Q8 86 12 84" fill="#c08a8a" ${st(1.2)}/>
    <circle cx="40" cy="64" r="8" fill="#6a5a54" ${st(1.8)}/><circle cx="40" cy="64" r="4" fill="#b88a8a"/><path d="M36 58 l6 3" ${st(1)}/>
    <path d="M22 75 Q26 72 30 75 Q26 78 22 75Z" fill="#e04a30" ${st(1)}/><circle cx="26" cy="75" r="1" fill="${INK}"/>
    <path d="M14 86 l2 6 l2 -5 l2 5 l1 -5" fill="#d8c8a0" stroke="${INK}" stroke-width=".6"/>
    <path d="M8 84 l-8 -2 M8 86 l-8 2 M10 82 l-6 -6" stroke="${INK}" stroke-width=".8"/>
    <path d="M40 106 l-3 6 M58 106 l-2 6 M80 106 l2 6" ${st(2.4)}/>
    <path d="M30 96 q3 -3 6 0 M46 98 l4 4" stroke="#7a8a3a" stroke-width="1.6" fill="none"/>`,
  carronade: () => `<path d="M10 108 h100" stroke="#2a1a10" stroke-width="5"/>
    <path d="M18 104 L36 80 L96 80 L102 104Z" fill="#4a3020" ${st(2.2)}/><path d="M60 80 L96 80 L102 104 L64 104Z" fill="#2e1c10"/>
    <circle cx="34" cy="104" r="9" fill="#3a2414" ${st(2)}/><circle cx="86" cy="104" r="9" fill="#3a2414" ${st(2)}/><circle cx="34" cy="104" r="2.4" fill="${INK}"/><circle cx="86" cy="104" r="2.4" fill="${INK}"/>
    <path d="M30 60 L94 58 Q104 58 104 70 Q104 82 94 82 L30 80 Q22 80 22 70 Q22 60 30 60Z" fill="#3a3a36" ${st(2.2)}/>
    <path d="M30 62 L94 60" stroke="#6a6a62" stroke-width="2"/>
    <path d="M44 60 v20 M70 59 v22" stroke="${INK}" stroke-width="2.4"/><path d="M50 64 q4 2 8 0 M78 74 q4 2 6 -1" stroke="${P.rust}" stroke-width="2.6" fill="none"/>
    <ellipse cx="104" cy="70" rx="3" ry="9" fill="${INK}"/>
    <path d="M6 66 Q14 56 6 50 M8 76 Q0 80 2 90" stroke="#9a9a90" stroke-width="4" fill="none" opacity=".5"/>
    <path d="M114 66 q6 4 6 -4 M112 78 q6 2 4 8" stroke="#e0a040" stroke-width="2" fill="none"/>`,
  mortar: () => `<path d="M14 112 h92" stroke="#2a1a10" stroke-width="5"/>
    <path d="M24 110 L32 88 L88 88 L96 110Z" fill="#5a5a54" ${st(2.2)}/><path d="M62 88 L88 88 L96 110 L66 110Z" fill="#34342f"/>
    <path d="M30 96 h60" stroke="${INK}" stroke-width="1.4"/>
    <path d="M36 92 L46 42 Q60 32 76 42 L84 92Z" fill="#3a3a36" ${st(2.4)}/><path d="M62 36 Q76 40 76 42 L84 92 L66 92 Q74 64 62 36Z" fill="#22221f"/>
    <ellipse cx="61" cy="41" rx="15" ry="5" fill="${INK}"/>
    <path d="M42 66 h36 M40 78 h40" stroke="${INK}" stroke-width="3"/><path d="M42 66 h36 M40 78 h40" stroke="${P.brass}" stroke-width="1.6"/>
    <path d="M58 34 Q54 18 62 6 Q70 18 64 34" fill="#e8a040" opacity=".9"/><path d="M60 30 Q60 20 62 12 Q66 20 63 30" fill="#fff0b0"/>
    <path d="M40 30 Q30 20 40 10 M84 26 Q94 16 86 6" stroke="#9a9a90" stroke-width="5" fill="none" opacity=".45"/>
    <circle cx="100" cy="98" r="6" fill="#2a2a26" ${st(1.4)}/><circle cx="108" cy="104" r="5" fill="#2a2a26" ${st(1.4)}/>`,
  shark: () => `<path d="M-4 70 Q30 40 70 46 Q100 50 118 70 Q104 80 90 82 Q70 98 40 94 Q14 92 -4 80Z" fill="#5a6a72" ${st(2.4)}/>
    <path d="M10 84 Q40 92 70 88 Q90 84 104 76 Q90 80 70 82 Q40 86 10 84Z" fill="#cfd3c8" ${st(1.2)}/>
    <path d="M70 46 Q100 50 118 70 Q104 80 90 82 Q100 64 70 46Z" fill="#3a464e"/>
    <path d="M52 46 L62 16 L74 48Z" fill="#5a6a72" ${st(2)}/><path d="M62 16 L74 48 L66 48Z" fill="#3a464e"/>
    <path d="M30 52 l6 6 M40 48 l6 6 M50 46 l6 6 M22 58 l6 6" stroke="#2a363c" stroke-width="2.4"/>
    <path d="M78 72 Q96 66 116 72 Q104 86 88 84 Q80 80 78 72Z" fill="#1a0808" ${st(1.6)}/>
    <path d="M82 72 l2 5 l2 -5.5 l2 6 l2 -6 l2 6 l2 -6 l2 6 l2 -6 l2 5.5 l2 -5 l2 4" fill="#e8dcc0" stroke="${INK}" stroke-width=".6"/>
    <path d="M86 82 l2 -4 l2 4 l2 -4 l2 4 l2 -4 l2 3" fill="#e8dcc0" stroke="${INK}" stroke-width=".6"/>
    <path d="M92 58 Q98 54 102 60 Q96 64 92 58Z" fill="#d8c898" ${st(1.2)}/><circle cx="97" cy="59" r="1.8" fill="${INK}"/>
    <path d="M100 84 q4 6 0 12 M108 82 q2 8 -2 14" stroke="${P.blood2}" stroke-width="2.4" fill="none"/>
    <path d="M88 64 l6 -4" stroke="#c06a5a" stroke-width="1.6"/>
    <path d="M-4 70 L-14 54 L-2 64 M-4 80 L-14 96 L-2 84" fill="#5a6a72" ${st(1.6)}/>`,
  skullqueen: (id) => `<path d="M14 120 Q16 92 40 84 L60 94 L80 84 Q104 92 106 120Z" fill="#2a1a2e" ${st()}/>
    <path d="M72 88 Q96 92 104 108 L106 120 L76 120 Q82 104 72 88Z" fill="#160e1a"/>
    <path d="M38 88 Q60 112 82 88" fill="none" stroke="${P.gold}" stroke-width="2" stroke-dasharray="3 2"/>
    <path d="M34 46 Q22 90 30 118 L42 112 L46 86 Q40 70 40 52Z M86 46 Q98 90 90 118 L78 112 L74 86 Q80 70 80 52Z" fill="#d8d0c0" ${st(1.6)}/>
    <path d="M38 50 Q38 26 60 26 Q82 26 82 50 Q82 66 74 72 L74 84 L46 84 L46 72 Q38 66 38 50Z" fill="${P.bone}" ${st(2.4)}/>
    <path d="M66 27 Q82 30 82 50 Q82 66 74 72 L74 84 L68 84 Q78 60 66 27Z" fill="#a8987a"/>
    <path d="M44 48 Q50 42 57 50 Q54 60 46 58 Q42 54 44 48Z M63 50 Q70 42 76 48 Q78 54 74 58 Q66 60 63 50Z" fill="${INK}"/>
    <circle cx="50" cy="51" r="1.6" fill="#d04030"/><circle cx="70" cy="51" r="1.6" fill="#d04030"/>
    <path d="M60 60 l-4 7 h8Z" fill="${INK}"/>
    <path d="M48 74 h24 M50 74 v8 M55 74 v8 M60 74 v8 M65 74 v8 M70 74 v8" ${st(1.4)}/>
    <path d="M58 72 h4 v3 h-4z" fill="${P.gold}"/>
    <path d="M40 30 L44 12 L50 24 L54 8 L60 22 L66 8 L70 24 L76 12 L80 30 Q60 24 40 30Z" fill="${P.gold}" ${st(1.8)}/>
    <path d="M44 12 l0 0 M54 8 l0 0" stroke="${P.bone}" stroke-width="3" stroke-linecap="round"/>
    <path d="M46 26 l3 -6 l3 6 M57 24 l3 -6 l3 6 M68 26 l3 -6 l3 6" fill="${P.bone}" stroke="${INK}" stroke-width=".8"/>
    <circle cx="60" cy="16" r="2.4" fill="#b02030" ${st(.8)}/>
    <path d="M28 108 l-6 -20 M92 108 l6 -20" stroke="#4a8a6a" stroke-width="2" opacity=".6"/>`,
  cannon: (id) => brute({ skin: '#9a6a46', coat: '#3a3028', hat: 'bandana', hatC: '#6a1a12', hair: true, hairC: '#1a120c', beard: 'stubble', stubble: true, mouth: 'sneer', goldTooth: true, brow: 'mad', earring: true, scars: ['cheek'], strap: true, face: 'wide', nose: 'broken', blood: true }, id) +
    `<path d="M56 102 L112 76 L116 90 L62 114Z" fill="#2a2e2e" ${st(2.2)}/><path d="M60 106 L112 82" stroke="#5a6262" stroke-width="1.6"/><ellipse cx="114" cy="83" rx="4" ry="7.5" fill="${INK}"/>
    <circle cx="68" cy="112" r="9" fill="#3a2414" ${st(2)}/><circle cx="68" cy="112" r="2.6" fill="${INK}"/>
    <circle cx="114" cy="62" r="6" fill="#e0a040" opacity=".9"/><path d="M104 56 q8 -10 16 -4" stroke="#8a8a80" stroke-width="3" fill="none" opacity=".5"/>`,
  fog: (id) => brute({ skin: '#a88a72', coat: '#2a2430', hat: 'hood', hatC: '#24202a', mouth: 'smirk', brow: 'scowl', eye: '#6a5a8a', earring: true, scars: ['brow'], face: 'gaunt', nose: 'beak', sick: true }, id) +
    `<path d="M0 96 Q20 86 40 94 Q60 84 80 94 Q100 86 120 94 V120 H0Z" fill="#9aa49c" opacity=".55"/>
    <path d="M0 106 Q24 98 48 106 Q72 112 96 102 Q110 98 120 104" fill="none" stroke="#c8d0c8" stroke-width="3" opacity=".5"/>` + PROPS.cutlass,
};


// ---------- caras para emotes (cabeza grande, expresión exagerada) ----------
function emoteFace(kind) {
  const skin = kind === 'angry' ? '#c8604a' : '#c8946a', sk2 = shadow(skin);
  let s = `<path d="M18 62 Q18 22 60 20 Q102 22 102 62 Q102 104 60 108 Q18 104 18 62Z" fill="${skin}" ${st(3)}/>`;
  s += `<path d="M74 22 Q102 28 102 62 Q102 100 66 108 Q90 70 74 22Z" fill="${sk2}" opacity=".85"/>`;
  s += `<path d="M30 40 q8 -6 16 -4" stroke="${shade(skin, .25)}" stroke-width="3" fill="none"/>`;
  // barba de tres días y cicatriz
  s += `<path d="M24 74 Q30 102 60 106 Q90 102 96 74 Q88 92 60 94 Q32 92 24 74Z" fill="#2a1c12" opacity=".35"/>`;
  s += `<path d="M78 42 L88 60" stroke="#a04a3a" stroke-width="2.4"/><path d="M80 47 l4 -2 M83 52 l4 -2" stroke="${INK}" stroke-width="1"/>`;
  // sombrero
  s += `<path d="M6 40 Q20 4 60 2 Q100 4 114 40 Q96 30 60 30 Q24 30 6 40Z" fill="#1e1612" ${st(3)}/><path d="M20 30 Q60 22 100 30" stroke="${P.brass}" stroke-width="2" fill="none"/>`;
  s += `<g transform="translate(60 15)"><path d="M-6 5 L6 0 M6 5 L-6 0" stroke="${P.bone}" stroke-width="2.4"/><circle r="5" fill="${P.bone}" ${st(1)}/><path d="M-2.6 -1 h2 v2 h-2z M.8 -1 h2 v2 h-2z" fill="${INK}"/></g>`;
  if (kind === 'happy') {
    s += `<path d="M30 54 Q40 44 50 54" ${st(3.4)} fill="none"/><path d="M70 54 Q80 44 90 54" ${st(3.4)} fill="none"/>`;
    s += `<path d="M28 68 Q60 66 92 68 Q86 98 60 98 Q34 98 28 68Z" fill="#3a0a08" ${st(2.6)}/>`;
    s += `<path d="M34 69 h52 v7 q-26 4 -52 0z" fill="#e8d8b0" stroke="${INK}" stroke-width="1"/><path d="M44 69 v8 M54 69 v8 M64 69 v8 M74 69 v8" stroke="${INK}" stroke-width="1"/><path d="M54 69 h10 v8 h-10z" fill="${P.gold}" stroke="${INK}" stroke-width="1"/>`;
    s += `<path d="M48 88 Q60 82 72 88 Q66 96 60 96 Q54 96 48 88Z" fill="#b8443a"/>`;
    s += `<path d="M22 64 q-4 -2 -6 2 M98 64 q4 -2 6 2" stroke="${INK}" stroke-width="1.6" fill="none"/>`;
  } else if (kind === 'sad') {
    s += `<path d="M30 46 L48 52 M90 46 L72 52" ${st(3)}/>`;
    s += `<ellipse cx="40" cy="58" rx="6" ry="5" fill="#e8dcc0" ${st(2)}/><ellipse cx="80" cy="58" rx="6" ry="5" fill="#e8dcc0" ${st(2)}/><circle cx="40" cy="60" r="2.6" fill="${INK}"/><circle cx="80" cy="60" r="2.6" fill="${INK}"/>`;
    s += `<path d="M38 64 Q34 80 38 92 Q42 96 44 90 Q44 80 40 64Z" fill="#8ac8e8" ${st(1.4)}/><path d="M82 64 Q86 76 84 84 Q80 88 78 82 Q78 74 82 64Z" fill="#8ac8e8" ${st(1.4)}/>`;
    s += `<path d="M44 92 Q60 78 76 92" ${st(3.4)} fill="none"/><path d="M52 86 l2 5 M66 86 l-1 5" stroke="#e8d8b0" stroke-width="2.4"/>`;
  } else {
    s += `<path d="M26 40 L52 54 L50 58 L26 46Z M94 40 L68 54 L70 58 L94 46Z" fill="${INK}"/>`;
    s += `<path d="M34 58 Q42 54 50 60 Q42 64 34 58Z M70 60 Q78 54 86 58 Q78 64 70 60Z" fill="#f0e0a0" ${st(1.6)}/><circle cx="44" cy="59.5" r="2" fill="#a01a10"/><circle cx="76" cy="59.5" r="2" fill="#a01a10"/>`;
    s += `<path d="M30 76 Q60 66 90 76 Q86 100 60 102 Q34 100 30 76Z" fill="#2a0806" ${st(2.6)}/>`;
    s += `<path d="M34 76 l4 7 l4 -8 l4 8 l4 -9 l4 9 l4 -9 l4 9 l4 -9 l4 8 l4 -8 l4 7" fill="#e8d8b0" stroke="${INK}" stroke-width=".8"/>`;
    s += `<path d="M42 100 l4 -7 l4 6 l4 -7 l4 7 l4 -7 l4 6 l4 -6" fill="#e8d8b0" stroke="${INK}" stroke-width=".8"/>`;
    s += `<path d="M14 26 q-6 -8 0 -14 q4 6 8 4 M104 26 q6 -8 0 -14 q-4 6 -8 4" fill="#d8d8d0" opacity=".7" ${st(1)}/>`;
    s += `<path d="M86 30 l6 -4 l-2 6 l6 -2 l-4 5" stroke="#a01a10" stroke-width="3" fill="none"/>`;
  }
  return s;
}


// ---------- cofres de la tienda ----------
function chestArt(kind) {
  const wood = kind === 'capitan' ? '#5a1a14' : kind === 'naufrago' ? '#4a4a38' : '#6a4422';
  const wood2 = shadow(wood);
  const metal = kind === 'capitan' ? P.gold : kind === 'naufrago' ? '#5a7a6a' : '#55534c';
  let s = `<ellipse cx="60" cy="108" rx="48" ry="7" fill="#000" opacity=".45"/>`;
  // cuerpo
  s += `<path d="M14 58 L106 58 L102 104 L18 104Z" fill="${wood}" ${st(2.6)}/>`;
  s += `<path d="M82 58 L106 58 L102 104 L84 104 Q88 80 82 58Z" fill="${wood2}"/>`;
  s += `<path d="M16 72 H104 M17 88 H103" stroke="${INK}" stroke-width="1.4" opacity=".6"/>`;
  // tapa
  s += `<path d="M12 58 Q14 22 60 20 Q106 22 108 58Z" fill="${wood}" ${st(2.6)}/>`;
  s += `<path d="M74 21 Q106 26 108 58 L86 58 Q88 34 74 21Z" fill="${wood2}"/>`;
  s += `<path d="M24 50 Q30 30 54 26" stroke="${shade(wood, .3)}" stroke-width="2" fill="none" opacity=".7"/>`;
  // herrajes
  for (const x of [26, 94]) s += `<path d="M${x - 5} 22 Q${x - 6} 40 ${x - 5} 104 L${x + 5} 104 Q${x + 6} 40 ${x + 5} 22Z" fill="${metal}" ${st(1.8)}/><circle cx="${x}" cy="66" r="1.8" fill="${INK}"/><circle cx="${x}" cy="96" r="1.8" fill="${INK}"/>`;
  s += `<path d="M10 56 H110 V62 H10Z" fill="${metal}" ${st(1.8)}/>`;
  s += `<rect x="50" y="54" width="20" height="22" rx="3" fill="${metal}" ${st(2)}/><path d="M60 62 v8" stroke="${INK}" stroke-width="3"/><circle cx="60" cy="62" r="3" fill="${INK}"/>`;
  if (kind === 'normal') {
    s += `<path d="M36 80 l6 10 M70 92 l8 -6" stroke="${INK}" stroke-width="1.6"/>`;
  } else if (kind === 'naufrago') {
    s += `<path d="M18 104 q4 -14 -2 -24 M30 104 q2 -10 -4 -16 M98 104 q-2 -14 4 -22" stroke="#3a7a3a" stroke-width="3" fill="none"/>`;
    for (const [x, y] of [[34, 68], [44, 94], [78, 82], [90, 70], [40, 40], [70, 34], [62, 96]]) s += `<path d="M${x - 4} ${y} q4 -6 8 0z" fill="#c8c0a8" ${st(1)}/>`;
    s += `<path d="M84 30 q8 -4 10 4 q-6 4 -10 -4z" fill="#d0a080" ${st(1)}/><circle cx="20" cy="40" r="3" fill="none" stroke="#a8e0d0" stroke-width="1.2"/><circle cx="14" cy="30" r="2" fill="none" stroke="#a8e0d0" stroke-width="1"/>`;
  } else {
    s += `<g transform="translate(60 40)"><path d="M-8 2 Q-8 -9 0 -9 Q8 -9 8 2 Q8 6 5 7 L5 10 L-5 10 L-5 7 Q-8 6 -8 2Z" fill="${P.bone}" ${st(1.4)}/><path d="M-5 -2 h3.6 v3.6 h-3.6z M1.4 -2 h3.6 v3.6 h-3.6z" fill="${INK}"/><path d="M-14 12 L14 -6 M14 12 L-14 -6" stroke="${P.bone}" stroke-width="2.6" stroke-linecap="round"/></g>`;
    for (const [x, y, c] of [[30, 82, '#c02030'], [86, 84, '#2a6ac0'], [40, 96, '#2a9a4a'], [76, 96, '#c02030']]) s += `<path d="M${x} ${y - 5} l5 5 l-5 5 l-5 -5z" fill="${c}" ${st(1.2)}/><path d="M${x - 1} ${y - 3} l2 2" stroke="#fff" stroke-width="1"/>`;
    s += `<path d="M30 20 l3 -8 l3 8 M84 20 l3 -8 l3 8" fill="${P.gold}" ${st(1)}/>`;
    s += `<path d="M40 58 q-6 -8 2 -14 M80 58 q6 -8 -2 -14" stroke="${P.gold}" stroke-width="2" fill="none" opacity=".8"/>`;
  }
  return s;
}

// ---------- recetas ----------
const ART = {
  cutlass:   { scene: 'blood', draw: id => brute({ skin: '#c4936a', coat: '#4a1e18', hat: 'bandana', hatC: '#2a3a5a', hair: true, hairC: '#5a3018', mouth: 'sneer', goldTooth: true, brow: 'mad', face: 'gaunt', nose: 'crooked', strap: true, scars: ['lip'], stubble: true, beard: 'stubble' }, id) + PROPS.cutlass },
  parrot:    { scene: 'storm', draw: () => SUBJ.parrot() },
  monkey:    { scene: 'ember', draw: () => SUBJ.monkey() },
  sailor:    { scene: 'storm', draw: id => brute({ skin: '#b8865e', coat: '#a89a7c', shirt: '#2a3448', hat: 'cap', hatC: '#22283a', beard: 'stubble', stubble: true, mouth: 'grim', brow: 'scowl', face: 'wide', nose: 'broken', tattoo: true, earTorn: true }, id) + `<path d="M24 108 h72 M22 114 h76" stroke="#2a3448" stroke-width="3"/>` },
  cannon:    { scene: 'ember', draw: id => SUBJ.cannon(id) },
  eyepatch:  { scene: 'night', draw: id => brute({ skin: '#a87452', coat: '#26221e', hat: 'tricorn', patch: true, beard: 'full', beardC: '#140c08', mouth: 'sneer', goldTooth: true, brow: 'angry', scars: ['cheek'], earring: true, face: 'brute', nose: 'broken', strap: true, chain: true, blood: true }, id) + PROPS.hook },
  ladle:     { scene: 'ember', draw: id => brute({ skin: '#c89a78', coat: '#8a7e66', shirt: '#6a1a12', hat: 'skullcap', hatC: '#9a9080', beard: 'full', beardC: '#7a7468', mouth: 'roar', brow: 'mad', old: true, face: 'wide', nose: 'crooked', wart: true, blood: true, bloodshot: true }, id) + PROPS.cleaver },
  crab:      { scene: 'deep', draw: () => SUBJ.crab() },
  bandage:   { scene: 'storm', draw: id => brute({ skin: '#9a6a48', coat: '#3a4232', hat: 'bandana', hatC: '#8a8270', hair: true, hairC: '#1a120c', mouth: 'grim', brow: 'scowl', eye: '#3a5a3a', earring: true, face: 'gaunt', nose: 'beak', blood: true, scars: ['brow'] }, id) + PROPS.saw },
  whistle:   { scene: 'storm', draw: id => brute({ skin: '#8a5a3a', coat: '#2e3236', hat: 'tricorn', hatC: '#1a1816', emblem: false, beard: 'braids', beardC: '#5a5a54', mouth: 'roar', brow: 'mad', old: true, face: 'brute', nose: 'broken', strap: true, scars: ['cheek'], bloodshot: true }, id) + PROPS.whip },
  harpoon:   { scene: 'night', draw: id => brute({ skin: '#c8a888', coat: '#2a3a44', hat: 'hood', hatC: '#34444e', beard: 'full', beardC: '#8a7448', mouth: 'grim', brow: 'scowl', eye: '#4a6a7a', face: 'gaunt', nose: 'beak', strap: true, deadEye: true }, id) + PROPS.harpoon },
  barrel:    { scene: 'ember', draw: () => SUBJ.barrel() },
  fog:       { scene: 'fog', draw: id => SUBJ.fog(id) },
  siren:     { scene: 'deep', draw: id => SUBJ.siren(id) },
  kraken:    { scene: 'deep', draw: () => SUBJ.kraken() },
  storm:     { scene: 'storm', draw: id => brute({ skin: '#c09070', coat: '#1c2638', hat: 'bicorne', hatC: '#121822', hair: true, hairC: '#6a1a12', mouth: 'smirk', brow: 'scowl', eye: '#3a5a7a', earring: true, face: 'gaunt', nose: 'beak', epaulettes: true, chain: true, scars: ['brow'] }, id) + PROPS.pistol },
  ghostship: { scene: 'night', draw: () => SUBJ.ghostship() },
  leviathan: { scene: 'deep', draw: () => SUBJ.leviathan() },
  rat:        { scene: 'ember', draw: () => SUBJ.rat() },
  fisher:     { scene: 'fog', draw: id => brute({ skin: '#c48a6a', coat: '#5a5a3a', hat: 'skullcap', hatC: '#7a3020', beard: 'full', beardC: '#7a5a3a', mouth: 'sneer', brow: 'scowl', bloodshot: true, face: 'wide', nose: 'broken', sick: false, wart: true, earTorn: true }, id) + PROPS.bottle },
  lookout:    { scene: 'storm', draw: id => brute({ skin: '#b88a62', coat: '#3a3a44', hat: 'bandana', hatC: '#4a5a2a', hair: true, hairC: '#2a1a10', mouth: 'smirk', brow: 'scowl', face: 'gaunt', nose: 'beak', patch: true, earring: true }, id) + PROPS.spyglass },
  thug:       { scene: 'ember', draw: id => brute({ skin: '#a87a56', coat: '#3a2a20', shirt: false, hat: false, bald: true, mouth: 'roar', brow: 'mad', face: 'wide', nose: 'broken', scars: ['brow', 'cheek', 'lip'], earTorn: true, tattoo: true, stubble: true, beard: 'stubble', noseRing: true, blood: true }, id) + `<path d="M84 104 q8 -10 18 -6 q6 4 2 12 q-6 6 -16 4z" fill="#a87a56" ${st(1.8)}/><path d="M88 100 l-2 -4 M94 98 l0 -5 M100 99 l2 -4" stroke="${P.steel}" stroke-width="2.6"/>` },
  carronade:  { scene: 'storm', draw: () => SUBJ.carronade() },
  looter:     { scene: 'night', draw: id => brute({ skin: '#a89880', coat: '#2a2622', hat: 'hood', hatC: '#3a342c', mouth: 'sneer', goldTooth: true, brow: 'scowl', eye: '#8a7a3a', face: 'gaunt', nose: 'beak', sick: true, chain: true, earring: true }, id) + PROPS.lantern + `<path d="M14 112 q10 -10 20 -2 l-2 8z" fill="#c8b890" ${st(1.4)}/><path d="M18 108 l2 -4 M24 106 l1 -4" stroke="${INK}" stroke-width="1"/>` },
  knives:     { scene: 'blood', draw: id => brute({ skin: '#c09a7a', coat: '#4a1a18', hat: 'bandana', hatC: '#141414', hair: true, hairC: '#141010', mouth: 'smirk', brow: 'mad', eye: '#4a6a4a', face: 'gaunt', nose: 'crooked', scars: ['cheek'], strap: true, earring: true }, id) + PROPS.knives },
  shieldboy:  { scene: 'fog', draw: id => brute({ skin: '#c8a07a', coat: '#5a4a32', hat: 'cap', hatC: '#3a3a3a', mouth: 'grim', brow: 'scowl', face: 'brute', nose: 'broken', scars: ['brow'], blood: true }, id) + PROPS.shield },
  axeman:     { scene: 'blood', draw: id => brute({ skin: '#b07850', coat: '#3a2a1a', shirt: false, hat: 'bandana', hatC: '#6a1a12', beard: 'braids', beardC: '#a04a1a', mouth: 'roar', brow: 'mad', bloodshot: true, face: 'wide', nose: 'broken', warpaint: '#8e1d16', strap: true, blood: true, earring: true }, id) + PROPS.axe },
  leech:      { scene: 'night', draw: id => brute({ skin: '#b8b0a0', coat: '#1e1e22', hat: 'tricorn', hatC: '#141418', emblem: false, mouth: 'smirk', brow: 'scowl', eye: '#6a2a2a', face: 'gaunt', nose: 'beak', sick: true, old: true, chain: true }, id) + PROPS.jar },
  hangman:    { scene: 'blood', draw: id => brute({ skin: '#9a7a5a', coat: '#141010', shirt: '#141010', hat: 'hood', hatC: '#0e0c0c', mouth: 'grim', brow: 'angry', eye: '#c8a040', face: 'brute', nose: 'broken', stubble: true, beard: 'stubble' }, id) + `<path d="M40 50 Q50 44 58 50 L58 54 L40 54Z M62 50 Q70 44 80 50 L80 54 L62 54Z" fill="#0e0c0c" opacity=".7"/>` + PROPS.noose },
  widow:      { scene: 'night', draw: id => brute({ fem: true, skin: '#d0a888', coat: '#141018', shirt: '#2a2030', hat: 'tricorn', hatC: '#0e0c10', emblem: false, longHair: true, hairC: '#0e0a0a', mouth: 'grim', brow: 'scowl', eye: '#4a6a7a', face: 'gaunt', nose: 'crooked', scars: ['lip'], earring: true, chain: true }, id) + PROPS.pistol },
  mortar:     { scene: 'ember', draw: () => SUBJ.mortar() },
  sisters:    { scene: 'blood', draw: id => `<g transform="translate(-22 6) scale(.86)">${brute({ fem: true, skin: '#c89068', coat: '#4a1a20', longHair: true, hairC: '#6a1a10', hat: 'bandana', hatC: '#1a1a1a', mouth: 'smirk', brow: 'mad', eye: '#3a5a3a', face: 'gaunt', nose: 'crooked', scars: ['cheek'], earring: true, warpaint: '#1a1a1a' }, id + 'a')}</g><g transform="translate(36 10) scale(.86)">${brute({ fem: true, skin: '#c89068', coat: '#2a1a1a', longHair: true, hairC: '#6a1a10', mouth: 'sneer', brow: 'angry', eye: '#3a5a3a', face: 'gaunt', nose: 'crooked', patch: true, noseRing: true }, id + 'b')}</g>` + PROPS.knives },
  drowned:    { scene: 'deep', draw: id => brute({ skin: '#8aa090', coat: '#2a3a36', shirt: '#5a6a5a', hat: 'tricorn', hatC: '#1a2624', emblem: false, longHair: true, hairC: '#2a4a32', mouth: 'roar', brow: 'scowl', eye: '#c8e8c0', deadEye: true, face: 'gaunt', nose: 'beak', sick: true, old: true, scars: ['cheek'] }, id) + `<path d="M40 30 q-4 10 0 20 M80 30 q4 10 0 22 M50 90 q-2 10 2 18" stroke="#3a6a3a" stroke-width="2.4" fill="none"/><circle cx="96" cy="50" r="3" fill="none" stroke="#a8e0d0" stroke-width="1"/><circle cx="102" cy="40" r="2" fill="none" stroke="#a8e0d0" stroke-width="1"/><circle cx="98" cy="30" r="1.4" fill="none" stroke="#a8e0d0" stroke-width="1"/>` },
  witch:      { scene: 'fog', draw: id => brute({ fem: true, skin: '#a8a080', coat: '#2a3020', hat: 'hood', hatC: '#2a3a24', longHair: true, hairC: '#c8c0b0', mouth: 'sneer', brow: 'scowl', eye: '#9ac040', face: 'gaunt', nose: 'beak', wart: true, old: true, sick: true, chain: true }, id) + `<path d="M84 120 L86 92 Q92 84 104 84 Q116 84 118 96 L116 120Z" fill="#2a2a24" ${st(1.8)}/><ellipse cx="102" cy="88" rx="14" ry="4" fill="#6ac040" opacity=".8"/><path d="M96 84 q-2 -8 2 -14 M104 82 q2 -10 -2 -16" stroke="#9ae060" stroke-width="2" fill="none" opacity=".6"/><path d="M106 86 l4 -2 l-1 4z" fill="${P.bone}"/>` },
  gunner:     { scene: 'ember', draw: id => brute({ skin: '#8a6a4a', coat: '#2a2a2e', hat: 'cap', hatC: '#1a1a1a', beard: 'full', beardC: '#3a3a3a', mouth: 'roar', brow: 'mad', bloodshot: true, face: 'wide', nose: 'broken', earTorn: true, scars: ['brow'], epaulettes: true, strap: true }, id) + `<path d="M40 40 Q50 36 56 40 M64 40 Q72 36 80 40" stroke="#1a1a1a" stroke-width="3" opacity=".6"/>` + PROPS.pistol },
  shark:      { scene: 'deep', draw: () => SUBJ.shark() },
  butcher:    { scene: 'blood', draw: id => brute({ skin: '#c08868', coat: '#d0c0a0', shirt: '#8a2a20', hat: 'skullcap', hatC: '#3a1a14', beard: 'long', beardC: '#2a1810', mouth: 'roar', goldTooth: true, brow: 'mad', bloodshot: true, face: 'wide', nose: 'broken', scars: ['cheek', 'brow'], blood: true, earring: true, chain: true }, id) + `<path d="M30 96 q4 10 0 20 M44 100 q3 8 0 16 M70 98 q-3 8 2 18 M84 102 q4 6 2 14" stroke="${P.blood2}" stroke-width="3.4" fill="none" opacity=".85"/>` + PROPS.cleaverBig },
  skullqueen: { scene: 'night', draw: id => SUBJ.skullqueen(id) },
  hero_iron:    { scene: 'storm', draw: id => brute({ skin: '#a8805e', coat: '#3a4248', hat: 'tricorn', beard: 'long', beardC: '#8a908e', mouth: 'grim', brow: 'angry', scars: ['brow', 'cheek'], old: true, face: 'brute', nose: 'broken', epaulettes: true, chain: true, bloodshot: true }, id) },
  hero_red:     { scene: 'blood', draw: id => brute({ skin: '#c89c7a', coat: '#5a1410', hat: 'tricorn', hatC: '#4a120e', hair: true, hairC: '#4a0e0a', mouth: 'smirk', brow: 'scowl', eye: '#3a5a3a', earring: true, face: 'gaunt', nose: 'beak', chain: true, scars: ['lip'], blood: true }, id) + PROPS.pistol },
  hero_anchor:  { scene: 'fog', draw: id => brute({ skin: '#9a7050', coat: '#26403e', hat: 'cap', hatC: '#1a2c2a', beard: 'full', beardC: '#c8c0b0', mouth: 'grim', brow: 'scowl', old: true, face: 'wide', nose: 'crooked', strap: true, earTorn: true, tattoo: true }, id) + `<path d="M102 120 V64 M92 74 H112 M86 104 Q102 124 118 104" stroke="#2a2e2e" stroke-width="6" fill="none" stroke-linecap="round"/><circle cx="102" cy="60" r="5" fill="none" stroke="#2a2e2e" stroke-width="3"/>` },
  hero_compass: { scene: 'night', draw: id => brute({ skin: '#c8a688', coat: '#2e2244', hat: 'bicorne', hatC: '#1e1630', hair: true, hairC: '#b8a060', mouth: 'smirk', brow: 'scowl', eye: '#5a4a8a', earring: true, face: 'gaunt', nose: 'beak', chain: true, deadEye: true }, id) + `<circle cx="100" cy="100" r="12" fill="#cdb88c" ${st(2)}/><path d="M100 90 l3 10 l-3 10 l-3 -10z" fill="${P.blood2}"/>` },
  // avatares sin fondo
  chest_normal:   { draw: () => chestArt('normal') },
  chest_naufrago: { draw: () => chestArt('naufrago') },
  chest_capitan:  { draw: () => chestArt('capitan') },
  emote_happy: { draw: () => emoteFace('happy') },
  emote_sad:   { draw: () => emoteFace('sad') },
  emote_angry: { draw: () => emoteFace('angry') },
  skull:   { draw: () => `<path d="M28 56 Q28 20 60 20 Q92 20 92 56 Q92 72 80 78 L80 94 L40 94 L40 78 Q28 72 28 56Z" fill="${P.bone}" ${st(2.4)}/><path d="M72 21 Q92 24 92 56 Q92 72 80 78 L80 94 L72 94 Q82 60 72 21Z" fill="#a8987a"/><path d="M38 50 Q46 44 56 52 Q52 64 42 62 Q36 58 38 50Z M64 52 Q74 44 82 50 Q84 58 78 62 Q68 64 64 52Z" fill="${INK}"/><path d="M60 64 l-5 10 h10Z" fill="${INK}"/><path d="M48 86 v8 M56 86 v8 M64 86 v8 M72 86 v8" ${st(2)}/><path d="M70 28 L66 40 L72 46" stroke="${INK}" stroke-width="1.4" fill="none"/><path d="M14 104 L106 114 M106 104 L14 114" stroke="${P.bone}" stroke-width="8" stroke-linecap="round"/><path d="M14 104 L106 114 M106 104 L14 114" stroke="${INK}" stroke-width="1.2" stroke-linecap="round" opacity=".6"/>` },
  anchor:  { draw: () => `<circle cx="60" cy="22" r="9" fill="none" stroke="${INK}" stroke-width="9"/><circle cx="60" cy="22" r="9" fill="none" stroke="#5a6262" stroke-width="5"/><path d="M60 31 V100 M38 44 H82 M22 74 Q32 106 60 104 Q88 106 98 74" stroke="${INK}" stroke-width="11" fill="none" stroke-linecap="round"/><path d="M60 31 V100 M38 44 H82 M22 74 Q32 106 60 104 Q88 106 98 74" stroke="#5a6262" stroke-width="6" fill="none" stroke-linecap="round"/><path d="M64 50 v40" stroke="#8a9292" stroke-width="2"/><path d="M80 88 q4 -2 6 2" stroke="${P.rust}" stroke-width="3"/>` },
  compass: { draw: () => `<circle cx="60" cy="60" r="42" fill="#cdb88c" ${st(2.4)}/><circle cx="60" cy="60" r="34" fill="none" stroke="${P.brass}" stroke-width="2"/><path d="M60 22 l9 38 l-9 38 l-9 -38z" fill="${P.blood2}" ${st(1.6)}/><path d="M60 60 l9 0 l-9 38 l-9 -38z" fill="#3a3a36"/><path d="M30 40 L50 70" stroke="${INK}" stroke-width="1.2" opacity=".6"/>` },
  ship:    { draw: () => `<path d="M14 74 L106 74 L94 98 L26 98Z" fill="#4a3020" ${st(2.4)}/><path d="M86 74 L106 74 L94 98 L82 98 Q88 86 86 74Z" fill="#2a1a10"/><path d="M60 74 V12" ${st(3)}/><path d="M60 16 Q92 30 60 46Z M60 48 Q88 58 60 70Z" fill="#b9ad8e" ${st(1.8)}/><path d="M60 12 h20 l-5 5 l5 5 h-20" fill="${INK}"/><path d="M68 15 q2 -2 4 0 q0 3 -2 3 q-2 0 -2 -3z" fill="${P.bone}"/><path d="M4 106 Q30 98 54 106 Q78 114 116 104" fill="none" stroke="#3a5a5a" stroke-width="4"/>` },
  chest:   { draw: () => `<path d="M18 54 L102 54 L102 102 L18 102Z" fill="#4a3018" ${st(2.4)}/><path d="M82 54 L102 54 L102 102 L86 102 Q90 78 82 54Z" fill="#2e1c0e"/><path d="M18 54 Q60 18 102 54Z" fill="#5a3a20" ${st(2.4)}/><path d="M18 68 H102" stroke="${INK}" stroke-width="7"/><path d="M18 68 H102" stroke="${P.brass}" stroke-width="3"/><rect x="53" y="60" width="14" height="20" fill="${P.brass}" ${st(1.6)}/><path d="M30 46 l4 -6 l4 6 M78 42 l4 -6 l4 6" fill="${P.gold}" ${st(1.2)}/><path d="M36 102 q2 6 -2 10" stroke="${P.blood}" stroke-width="3" fill="none"/>` },
  hook:    { draw: () => `<path d="M42 72 L78 72 L78 108 L42 108Z" fill="#4a1a12" ${st(2.4)}/><path d="M70 72 L78 72 L78 108 L72 108 Q74 90 70 72Z" fill="#2a0e0a"/><path d="M60 72 V44 Q60 14 38 18 Q24 22 28 38" stroke="${INK}" stroke-width="10" fill="none" stroke-linecap="round"/><path d="M60 72 V44 Q60 14 38 18 Q24 22 28 38" stroke="${P.steel}" stroke-width="6" fill="none" stroke-linecap="round"/><path d="M28 38 l1 5" stroke="${P.blood2}" stroke-width="3"/>` },
  parrot_av: { draw: () => SUBJ.parrot() },
  kraken_av: { draw: () => SUBJ.kraken() },
};

// ---------- Expansión "Mareas Malditas": objetos y criaturas ----------
const PROPS2 = {
  net: `<path d="M70 86 L114 70 L118 112 L80 120Z" fill="#c9b07a" fill-opacity=".35" ${st(1.8)}/><path d="M76 92 L116 80 M78 100 L117 90 M79 108 L118 100 M84 86 L90 118 M94 82 L100 118 M104 76 L110 116" stroke="#c9b07a" stroke-width="1.6"/><circle cx="112" cy="74" r="3" fill="#d24a2a" ${st(1)}/><circle cx="82" cy="118" r="3" fill="#d24a2a" ${st(1)}/>`,
  mug: `<path d="M88 92 L108 92 L106 120 L90 120Z" fill="#8a5a2a" ${st(2)}/><path d="M108 98 Q118 100 116 108 Q114 114 106 114" fill="none" ${st(2.4)}/><path d="M86 92 Q90 82 98 86 Q104 80 110 88 L110 94 L86 94Z" fill="#f2ead2" ${st(1.6)}/><path d="M92 100 V116 M98 100 V116 M104 100 V116" stroke="#5a3a1a" stroke-width="1.6"/>`,
  shovel: `<path d="M98 120 L106 40" stroke="#5a3a20" stroke-width="5" stroke-linecap="round"/><path d="M100 30 L114 32 L112 52 L104 58 L96 50Z" fill="${P.steelD}" ${st(1.8)}/><path d="M100 44 l8 2" stroke="#3a2a1a" stroke-width="2"/>`,
  cups: `<path d="M74 112 L82 98 L90 112Z M90 112 L98 98 L106 112Z M106 112 L114 98 L122 112Z" fill="#9a6a3a" ${st(1.6)}/><circle cx="98" cy="116" r="2.6" fill="#e8e0c8" ${st(.8)}/><path d="M70 114 H122" ${st(2)}/>`,
  swords2: `<path d="M84 110 Q112 74 104 30 Q98 66 80 104Z" fill="${P.steel}" ${st(1.8)}/><path d="M76 104 h16 l2 6 h-20z" fill="${P.gold}" ${st(1.4)}/><path d="M36 110 Q8 74 16 30 Q22 66 40 104Z" fill="${P.steel}" ${st(1.8)}/><path d="M28 104 h16 l2 6 h-20z" fill="${P.gold}" ${st(1.4)}/><path d="M104 46 l3 6 M16 46 l-3 6" stroke="${P.blood2}" stroke-width="2"/>`,
  knuckles: `<path d="M84 100 L110 96 L112 110 L86 114Z" fill="#c48e66" ${st(1.8)}/><path d="M86 98 L110 94 L110 100 L86 104Z" fill="${P.gold}" ${st(1.4)}/><circle cx="90" cy="100" r="2" fill="${INK}"/><circle cx="98" cy="99" r="2" fill="${INK}"/><circle cx="106" cy="98" r="2" fill="${INK}"/><path d="M112 92 l4 -4 M114 100 l6 -1" stroke="${P.blood2}" stroke-width="2"/>`,
  poster: `<path d="M80 74 L114 70 L118 112 L84 116Z" fill="#e2d2a2" ${st(1.8)}/><text x="99" y="84" text-anchor="middle" font-size="7" font-family="Georgia" font-weight="bold" fill="${INK}" transform="rotate(-6 99 84)">SE BUSCA</text><rect x="90" y="86" width="16" height="16" fill="#8a6a4a" transform="rotate(-6 98 94)" ${st(1)}/><text x="101" y="110" text-anchor="middle" font-size="7" font-family="Georgia" fill="${P.blood2}" transform="rotate(-6 101 110)">100 ●</text>`,
  cane: `<path d="M96 120 L102 70 Q104 62 96 62 Q90 62 90 68" fill="none" stroke="#6a4a2a" stroke-width="5" stroke-linecap="round"/><circle cx="91" cy="68" r="3" fill="${P.gold}" ${st(1)}/>`,
  trident: `<path d="M100 120 L106 24" stroke="#3a6a6a" stroke-width="4.5" stroke-linecap="round"/><path d="M94 30 L96 14 L100 26 L106 8 L110 26 L116 14 L116 32 Q106 40 94 30Z" fill="${P.gold}" ${st(1.6)}/>`,
  fangs: `<path d="M54 76 L56 81 L58 76Z M62 76 L64 81 L66 76Z" fill="#f4ecd8" stroke="${INK}" stroke-width=".7"/>`,
  shellcrown: `<path d="M34 34 L40 18 L48 28 L54 12 L60 26 L66 12 L72 28 L80 18 L86 34 Q60 28 34 34Z" fill="#e8b8a0" ${st(1.8)}/><path d="M40 18 L42 28 M54 12 L56 26 M66 12 L64 26 M80 18 L78 28" stroke="#b07060" stroke-width="1.2"/><circle cx="60" cy="30" r="3" fill="#7ad0d0" ${st(1)}/><circle cx="46" cy="32" r="2" fill="#f2ead2" ${st(.8)}/><circle cx="74" cy="32" r="2" fill="#f2ead2" ${st(.8)}/>`,
  sharkfin: `<path d="M6 96 L22 70 L30 96Z" fill="#5a6a72" ${st(1.8)}/><path d="M22 70 L30 96 L24 96Z" fill="#3a464e"/>`,
  flames: `<path d="M84 120 Q80 104 88 98 Q90 108 94 104 Q92 92 100 86 Q104 98 108 96 Q114 104 112 120Z" fill="#e8742a" ${st(1.6)}/><path d="M92 120 Q90 110 96 106 Q98 112 102 110 Q106 114 104 120Z" fill="#ffd27a"/>`,
  chainshot: `<circle cx="16" cy="40" r="5" fill="#2a2a2a" ${st(1.4)}/><circle cx="34" cy="28" r="5" fill="#2a2a2a" ${st(1.4)}/><path d="M20 37 L30 31" stroke="#6a6a6a" stroke-width="2" stroke-dasharray="2 1.5"/><circle cx="96" cy="24" r="3" fill="#2a2a2a"/><circle cx="104" cy="34" r="2.4" fill="#2a2a2a"/><circle cx="88" cy="36" r="2" fill="#2a2a2a"/>`,
};
const SUBJ2 = {
  mysterybarrel: () => `<circle cx="60" cy="66" r="44" fill="#ffd27a" opacity=".25"/>` + SUBJ.barrel().replace(/<path d="M42 64 L78 62[\s\S]*?<\/path>|<path d="M42 64 L78 62 L80 82 L44 84Z"[^>]*\/>[\s\S]*?fill="#b8a77c"\/>/, '') +
    `<path d="M42 62 L78 60 L80 84 L44 86Z" fill="#e8d8a8" ${st(1.6)}/><text x="61" y="81" text-anchor="middle" font-family="Georgia, serif" font-weight="bold" font-size="22" fill="#b03a2a" stroke="${INK}" stroke-width="1.2" paint-order="stroke">?</text>` +
    `<path d="M14 30 l4 4 l-4 4 l-4 -4z M104 40 l3 3 l-3 3 l-3 -3z M100 96 l4 4 l-4 4 l-4 -4z" fill="#ffe08a" ${st(.8)}/>`,
  grapeshot: () => SUBJ.carronade() + PROPS2.chainshot,
  octopus: () => SUBJ.kraken().replace(/#6a3446/g, '#c0502a').replace(/#3a1a26/g, '#7a2a14').replace(/#5a2a3a/g, '#a8401f').replace(/#9a6a7a/g, '#e08a5a').replace(/#c49aa0/g, '#f4c0a0').replace(/#d6b04a/g, '#f2e6b0'),
  skeleton: () => `<path d="M20 120 L28 98 L46 92 L60 100 L74 92 L92 98 L100 120Z" fill="#2a2a30" ${st()}/>
    <path d="M44 96 L76 96 M44 104 L76 104 M46 112 L74 112 M60 96 V120" stroke="${P.bone}" stroke-width="3.4" stroke-linecap="round"/>
    <path d="M52 80 L68 80 L68 92 L52 92Z" fill="${P.bone}" ${st(1.6)}/>
    <path d="M36 52 Q36 26 60 26 Q84 26 84 52 Q84 66 74 72 L74 84 L46 84 L46 72 Q36 66 36 52Z" fill="${P.bone}" ${st(2.4)}/>
    <path d="M66 27 Q84 30 84 52 Q84 66 74 72 L74 84 L68 84 Q78 60 66 27Z" fill="#b8a888"/>
    <path d="M42 48 L56 46 L56 58 L44 60Z M64 46 L78 48 L76 60 L64 58Z" fill="${INK}"/><circle cx="50" cy="53" r="2" fill="#7ad0d0"/><circle cx="70" cy="53" r="2" fill="#7ad0d0"/>
    <path d="M60 62 L56 70 H64Z" fill="${INK}"/><path d="M48 76 H72 M52 76 V83 M56 76 V83 M60 76 V83 M64 76 V83 M68 76 V83" ${st(1.4)}/>
    <path d="M40 30 Q50 22 58 26" stroke="#3a6a3a" stroke-width="2.4" fill="none"/>
    <path d="M86 96 Q112 70 104 30 Q98 64 80 92Z" fill="${P.steelD}" ${st(1.6)}/><path d="M78 92 h12 l1 5 h-14z" fill="#6a4a2a" ${st(1.2)}/>`,
};
Object.assign(PROPS, PROPS2);
Object.assign(SUBJ, SUBJ2);
const ART2 = {
  netter:     { scene: 'fog', draw: id => brute({ fem: true, skin: '#c89070', coat: '#3a5a5a', shirt: '#c8b88a', hat: 'bandana', hatC: '#a84a2a', longHair: true, hairC: '#3a2214', mouth: 'smirk', brow: 'scowl', eye: '#2a4a3a', face: 'gaunt', nose: 'crooked', earring: true, scars: ['cheek'] }, id) + PROPS.net },
  slippery:   { scene: 'dusk', draw: id => brute({ skin: '#d0a07a', coat: '#7a3a2a', shirt: '#e0d0a8', hat: 'bandana', hatC: '#2a4a6a', hair: true, hairC: '#5a3018', mouth: 'smirk', brow: 'scowl', face: 'gaunt', nose: 'beak', earring: true }, id) + PROPS.knives },
  barkeep:    { scene: 'ember', draw: id => brute({ skin: '#c08a68', coat: '#5a3a28', shirt: '#e8dcc0', bald: true, patch: true, beard: 'full', beardC: '#6a3a1a', mouth: 'sneer', goldTooth: true, brow: 'angry', face: 'wide', nose: 'broken', earring: true }, id) + PROPS.mug },
  brawler:    { scene: 'blood', draw: id => brute({ skin: '#b07a52', coat: '#2e2620', shirt: false, hat: 'skullcap', hatC: '#8a2a1a', beard: 'stubble', stubble: true, mouth: 'roar', brow: 'mad', bloodshot: true, face: 'wide', nose: 'broken', scars: ['brow', 'lip'], strap: true, blood: true, tattoo: true }, id) + PROPS.knuckles },
  grapeshot:  { scene: 'storm', draw: () => SUBJ.grapeshot() },
  trickster:  { scene: 'night', draw: id => brute({ skin: '#c89a78', coat: '#3a2a4a', shirt: '#d8c8a0', hat: 'cap', hatC: '#5a2a5a', hair: true, hairC: '#1a1010', mouth: 'smirk', goldTooth: true, brow: 'scowl', eye: '#6a5a2a', face: 'gaunt', nose: 'beak', earring: true, chain: true }, id) + PROPS.cups },
  snarler:    { scene: 'storm', draw: id => brute({ skin: '#a87a58', coat: '#3a3a2a', bald: true, mouth: 'roar', brow: 'mad', bloodshot: true, face: 'brute', nose: 'broken', tattoo: true, earTorn: true, scars: ['cheek'], warpaint: '#2a3a5a', beard: 'goatee', beardC: '#2a1a10' }, id) },
  boarder:    { scene: 'dusk', draw: id => brute({ skin: '#c49068', coat: '#6a2a1a', shirt: '#d8c8a0', hat: 'bandana', hatC: '#2a2a2a', hair: true, hairC: '#3a2010', mouth: 'roar', brow: 'mad', face: 'brute', nose: 'crooked', strap: true, earring: true, stubble: true, beard: 'stubble' }, id) + PROPS.axe },
  mysterybarrel: { scene: 'night', draw: () => SUBJ.mysterybarrel() },
  gravedigger: { scene: 'night', draw: id => brute({ skin: '#a89c88', coat: '#2a2622', hat: 'hood', hatC: '#3a3630', mouth: 'grim', brow: 'scowl', eye: '#7a6a3a', face: 'gaunt', nose: 'beak', sick: true, old: true, beard: 'stubble', stubble: true }, id) + PROPS.shovel + PROPS.lantern.replace(/translate|98|92/g, m => m) },
  oldman:     { scene: 'fog', draw: id => brute({ skin: '#c8a080', coat: '#4a3a2a', bald: true, beard: 'long', beardC: '#e8e4d8', mouth: 'grim', brow: 'angry', browC: '#e8e4d8', old: true, face: 'gaunt', nose: 'crooked', patch: true, wart: true }, id) + PROPS.cane },
  duelist:    { scene: 'blood', draw: id => brute({ skin: '#d0a888', coat: '#1e1e2a', shirt: '#c8b8a0', hat: 'bicorne', hatC: '#141418', hair: true, hairC: '#2a1810', mouth: 'smirk', brow: 'scowl', eye: '#3a5a6a', face: 'gaunt', nose: 'beak', scars: ['cheek'], beard: 'goatee', beardC: '#2a1810' }, id) + PROPS.swords2 },
  tamer:      { scene: 'deep', draw: id => PROPS.sharkfin + brute({ skin: '#a0704e', coat: '#2a4a4a', hat: 'tricorn', hatC: '#2a2a22', emblem: false, beard: 'full', beardC: '#1a1410', mouth: 'grim', brow: 'angry', face: 'brute', nose: 'broken', scars: ['brow'], strap: true, earring: true }, id) + PROPS.whip },
  bounty:     { scene: 'ember', draw: id => brute({ skin: '#b88a62', coat: '#4a3020', hat: 'tricorn', hatC: '#3a2414', emblem: false, mouth: 'grim', brow: 'scowl', eye: '#5a4a2a', face: 'gaunt', nose: 'crooked', stubble: true, beard: 'stubble', scars: ['cheek'], chain: true }, id) + PROPS.poster },
  countess:   { scene: 'blood', draw: id => brute({ fem: true, skin: '#e0ccc0', coat: '#6a1018', shirt: '#1a0a0e', hat: 'tricorn', hatC: '#1a0a0e', emblem: false, longHair: true, hairC: '#140808', mouth: 'smirk', brow: 'scowl', eye: '#a01a1a', face: 'gaunt', nose: 'beak', chain: true, earring: true }, id) + PROPS.fangs + `<path d="M48 76 L46 82" stroke="${P.blood2}" stroke-width="1.6"/>` },
  tidewitch:  { scene: 'deep', draw: id => brute({ fem: true, skin: '#9ab0a0', coat: '#1e3a40', hat: 'hood', hatC: '#24525a', longHair: true, hairC: '#d8e0d0', mouth: 'smirk', brow: 'scowl', eye: '#7ae0d0', face: 'gaunt', nose: 'beak', old: true, chain: true }, id) + PROPS.trident },
  octopus:    { scene: 'deep', draw: () => SUBJ.octopus() },
  hellcook:   { scene: 'ember', draw: id => brute({ fem: true, skin: '#c48a6a', coat: '#e2d6c0', shirt: '#8a2a20', hat: 'skullcap', hatC: '#e8e0d0', longHair: true, hairC: '#6a1a0a', mouth: 'roar', brow: 'mad', face: 'wide', nose: 'crooked', blood: true, scars: ['cheek'], warpaint: '#2a1a14' }, id) + PROPS.flames + PROPS.cleaverBig },
  dutchman:   { scene: 'night', draw: id => `<circle cx="60" cy="60" r="56" fill="#7ad0b0" opacity=".12"/>` + brute({ skin: '#8aa898', coat: '#1e3a34', shirt: '#4a6a5a', hat: 'tricorn', hatC: '#16302a', beard: 'long', beardC: '#3a6a4a', mouth: 'roar', brow: 'angry', eye: '#a8f0d0', deadEye: true, face: 'brute', nose: 'beak', sick: true, old: true, scars: ['cheek'], epaulettes: true, chain: true, rim: '#a8f0d0' }, id) + `<path d="M40 30 q-6 12 0 22 M82 32 q6 12 0 24 M52 96 q-4 10 2 20" stroke="#3a8a5a" stroke-width="2.6" fill="none"/>` + PROPS.hook },
  calypso:    { scene: 'deep', draw: id => brute({ fem: true, skin: '#a87a5a', coat: '#1a4a5a', shirt: '#7ad0d0', longHair: true, hairC: '#1a5a5a', mouth: 'smirk', brow: 'scowl', eye: '#7ae0d0', face: 'gaunt', nose: 'crooked', chain: true, earring: true, warpaint: '#e8b8a0', rim: '#7ae0d0' }, id) + PROPS.shellcrown + PROPS.trident },
  skeleton:   { scene: 'night', draw: () => SUBJ.skeleton() },
};
Object.assign(ART, ART2);

export function rawSvg(key, { bg = true, size = 256 } = {}) {
  n++;
  const id = 'r' + n;
  const recipe = ART[key] || ART.skull;
  const figure = recipe.draw(id);
  let body = '';
  if (bg && recipe.scene) body += scene(recipe.scene, id);
  body += `<g filter="url(#${id}r)">${figure}</g>`;
  if (bg && recipe.scene) {
    body += `<radialGradient id="${id}v" cx=".5" cy=".45" r=".72"><stop offset=".55" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".6"/></radialGradient><rect width="120" height="120" fill="url(#${id}v)"/>`;
    body += `<rect width="120" height="120" filter="url(#${id}s)" opacity=".55"/>`;
  }
  if (bg && recipe.scene) body += `<rect width="120" height="120" filter="url(#${id}g)" opacity=".45" style="mix-blend-mode:multiply"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" width="${size}" height="${size}">${defs(id)}${body}</svg>`;
}
export const RAW_KEYS = Object.keys(ART);
