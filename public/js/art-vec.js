// ============================================================
// ESTILO VECTORIAL ESTILIZADO: siluetas fuertes, formas angulosas y
// deliberadas, contornos limpios y una paleta cerrada. Luz desde arriba a
// la izquierda; sombra en bloque a la derecha. Se hornea a imágenes.
// ============================================================
const INK = '#17110e';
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

function defs(id) { return ''; }

// ---------- escenas: bandas planas, disco grande detrás del personaje ----------
const SKIES = {
  dusk:  { top: '#a9472f', mid: '#e0874a', hz: '#f2b866', disc: '#ffd98a', sea: '#2c6266', sea2: '#1d4649', foam: '#f6e3b4' },
  blood: { top: '#4a1414', mid: '#8e2a22', hz: '#d0583a', disc: '#f4a64a', sea: '#5a2a26', sea2: '#3a1a18', foam: '#e8b08a' },
  night: { top: '#0f1824', mid: '#1b2b3d', hz: '#2c4558', disc: '#efe4c4', sea: '#1f3a4a', sea2: '#152a36', foam: '#9fb8c0' },
  storm: { top: '#202d2f', mid: '#33494a', hz: '#57716c', disc: '#9fb3a6', sea: '#2f4a4a', sea2: '#213636', foam: '#c9d6cc' },
  deep:  { top: '#082429', mid: '#0f3a3e', hz: '#1d5b5a', disc: '#2f7d74', sea: '#13474a', sea2: '#0c3436', foam: '#7fd0c0' },
  fog:   { top: '#6f8079', mid: '#93a39a', hz: '#bcc8bc', disc: '#e4ecdf', sea: '#4f625c', sea2: '#3c4d48', foam: '#e9efe4' },
  ember: { top: '#5e2316', mid: '#b04a26', hz: '#ec8a3e', disc: '#ffd27a', sea: '#5a3426', sea2: '#40251c', foam: '#f6c88a' },
};
function scene(name, id) {
  const c = SKIES[name] || SKIES.dusk;
  let s = `<rect width="120" height="120" fill="${c.top}"/>`;
  s += `<rect y="40" width="120" height="46" fill="${c.mid}"/><rect y="70" width="120" height="16" fill="${c.hz}"/>`;
  // rayos de luz en abanico
  if (name === 'deep') for (let k = 0; k < 5; k++) s += `<path d="M${8 + k * 26} 0 L${20 + k * 26} 0 L${34 + k * 26} 120 L${18 + k * 26} 120Z" fill="${c.foam}" opacity=".06"/>`;
  // disco
  s += `<circle cx="60" cy="54" r="40" fill="${c.disc}" opacity=".18"/><circle cx="60" cy="54" r="33" fill="${c.disc}"/>`;
  if (name === 'night') s += `<circle cx="70" cy="46" r="30" fill="${c.mid}" opacity=".55"/>`;
  if (name === 'storm') s += `<path d="M100 4 L90 26 L97 26 L86 50 L104 22 L96 22 L106 4Z" fill="#f2e6b0" stroke="${INK}" stroke-width="1"/>`;
  // nubes angulosas
  s += `<path d="M-2 26 L18 22 L30 26 L46 20 L58 25 L40 30 L-2 31Z M78 16 L96 12 L108 16 L122 13 L122 20 L84 21Z" fill="${c.top}" opacity=".8"/>`;
  // barco en el horizonte
  if (name !== 'deep') s += `<path d="M6 84 L26 84 L23 88 L9 88Z M14 84 V70 M21 84 V73 M14 71 L20 77 L14 77Z M21 74 L25 78 L21 78Z" fill="${INK}" stroke="${INK}" stroke-width="1" stroke-linejoin="round" opacity=".85"/>`;
  // mar en bandas con olas en zigzag
  s += `<path d="M0 86 L10 84 L20 86 L30 84 L40 86 L50 84 L60 86 L70 84 L80 86 L90 84 L100 86 L110 84 L120 86 V120 H0Z" fill="${c.sea}"/>`;
  s += `<path d="M0 100 L15 97 L30 100 L45 97 L60 100 L75 97 L90 100 L105 97 L120 100 V120 H0Z" fill="${c.sea2}"/>`;
  s += `<path d="M8 92 L16 90 L24 92 M50 94 L60 92 L70 94 M92 91 L100 89 L108 91" stroke="${c.foam}" stroke-width="1.4" fill="none" opacity=".55"/>`;
  if (name === 'deep') for (const [x, y, r] of [[18, 40, 2], [24, 30, 1.4], [98, 60, 2.2], [104, 48, 1.4], [92, 20, 1.6]]) s += `<circle cx="${x}" cy="${y}" r="${r}" fill="none" stroke="${c.foam}" stroke-width="1"/>`;
  if (name === 'storm' || name === 'night') for (let i = 0; i < 10; i++) s += `<path d="M${(i * 23) % 120} ${(i * 37) % 70} l-3 8" stroke="${c.foam}" stroke-width=".9" opacity=".35"/>`;
  return s;
}

// ---------- el pirata en vector: caras angulosas, dos tonos ----------
const FACES = {
  // contorno, sombra (lado derecho con corte en zigzag por la nariz), y línea de barbilla
  brute: { p: 'M38 34 L82 34 L86 56 L80 76 L66 88 L54 88 L40 76 L34 56Z', sh: 'M64 34 L82 34 L86 56 L80 76 L66 88 L60 88 L64 74 L61 66 L67 50Z', top: 34, chin: 88 },
  gaunt: { p: 'M41 32 L79 32 L82 56 L75 80 L64 90 L56 90 L45 80 L38 56Z', sh: 'M63 32 L79 32 L82 56 L75 80 L64 90 L60 90 L64 76 L61 66 L66 48Z', top: 32, chin: 90 },
  wide:  { p: 'M36 36 L84 36 L89 58 L83 78 L70 86 L50 86 L37 78 L31 58Z', sh: 'M64 36 L84 36 L89 58 L83 78 L70 86 L61 86 L65 74 L62 66 L68 50Z', top: 36, chin: 86 },
};
const W = (w = 2.2) => `stroke="${INK}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"`;
function tint(hex, toward, k) {
  const a = parseInt(hex.slice(1), 16), b = parseInt(toward.slice(1), 16);
  const m = (x, y) => Math.round(x + (y - x) * k);
  const r = m(a >> 16, b >> 16), g = m((a >> 8) & 255, (b >> 8) & 255), bl = m(a & 255, b & 255);
  return '#' + ((1 << 24) | (r << 16) | (g << 8) | bl).toString(16).slice(1);
}
const shade2 = hex => tint(hex, '#1a2238', .42);   // sombra fría
const light2 = hex => tint(hex, '#fff2d6', .22);   // luz cálida

function brute(o, id) {
  let skin = o.skin || '#c48e66';
  if (o.sick) skin = tint(skin, '#7f9a6a', .35);
  const skS = shade2(skin), skL = light2(skin);
  const coat = o.coat || '#3a2c26', coS = shade2(coat), coL = light2(coat);
  const F = FACES[o.face || 'brute'];
  let s = '';
  // ---- torso ----
  s += `<path d="M8 120 L16 98 L40 88 L60 100 L80 88 L104 98 L112 120Z" fill="${coat}" ${W()}/>`;
  s += `<path d="M60 100 L80 88 L104 98 L112 120 L66 120Z" fill="${coS}"/>`;
  s += `<path d="M16 98 L40 88 L44 94 L24 104Z" fill="${coL}"/>`;
  s += `<path d="M10 116 L17 99 L39 89" fill="none" stroke="${o.rim || '#ffe3a8'}" stroke-width="1.6" opacity=".55"/><path d="M81 89 L103 99 L110 116" fill="none" stroke="${o.rim || '#ffe3a8'}" stroke-width="1.2" opacity=".3"/>`;
  // solapas
  s += `<path d="M40 88 L52 112 L56 96 Z" fill="${coL}" ${W(1.6)}/><path d="M80 88 L68 112 L64 96Z" fill="${coS}" ${W(1.6)}/>`;
  if (o.shirt !== false) { const sh = o.shirt || '#d8c9a2'; s += `<path d="M48 88 L60 108 L72 88 L66 86 L60 96 L54 86Z" fill="${sh}" ${W(1.6)}/><path d="M60 96 L66 86 L72 88 L60 108Z" fill="${shade2(sh)}"/>`; }
  if (o.stripes) s += `<path d="M44 96 L52 112 M70 112 L76 96" stroke="#e8e0cc" stroke-width="2.2" opacity=".8"/><path d="M14 108 L40 100 M12 114 L40 106 M80 100 L106 108 M80 106 L108 114" stroke="#2a3448" stroke-width="2.4"/>`;
  if (o.royal) s += `<path d="M40 88 L52 112 M80 88 L68 112" stroke="${P.gold}" stroke-width="2.4" fill="none"/><path d="M24 112 L30 104 L36 112Z M84 112 L90 104 L96 112Z" fill="${P.gold}" ${W(1)}/>`;
  if (o.strap) s += `<path d="M34 90 L42 88 L92 120 L80 120Z" fill="#4a2e1c" ${W(1.6)}/><rect x="58" y="101" width="9" height="8" fill="${P.gold}" ${W(1.2)}/>`;
  if (o.chain) s += `<path d="M48 90 L60 104 L72 90" fill="none" stroke="${P.gold}" stroke-width="2.2" stroke-dasharray="2.4 1.6"/><path d="M56.5 101 L60 108 L63.5 101Z" fill="${P.gold}" ${W(1)}/>`;
  if (o.epaulettes) s += `<path d="M14 100 L22 90 L40 88 L42 94 L22 102Z" fill="${P.gold}" ${W(1.6)}/><path d="M106 100 L98 90 L80 88 L78 94 L98 102Z" fill="${tint(P.gold, '#1a2238', .3)}" ${W(1.6)}/><path d="M18 102 L16 108 M24 102 L22 108 M102 102 L104 108 M96 102 L98 108" ${W(1.4)}/>`;
  if (o.blood) s += `<path d="M30 106 L36 102 L40 108 L34 112Z M86 98 L92 96 L90 102Z M42 114 L44 120 L40 120Z" fill="${P.blood2}"/>`;
  // ---- cuello ----
  s += `<path d="M50 78 L70 78 L72 94 L60 100 L48 94Z" fill="${skS}" ${W(1.8)}/>`;
  if (o.tattoo) s += `<path d="M52 86 L56 90 L53 93 M64 84 L67 88 L64 91" stroke="#2c5a78" stroke-width="1.6" fill="none"/>`;
  // ---- pelo largo trasero ----
  const hairC = o.hairC || '#2a1c14';
  if (o.longHair) s += `<path d="M34 44 L26 92 L32 116 L44 110 L46 82 L40 56Z M86 44 L94 92 L88 116 L76 110 L74 82 L80 56Z" fill="${hairC}" ${W(1.8)}/><path d="M86 44 L94 92 L88 116 L82 112 L86 80 L80 56Z" fill="${shade2(hairC)}"/>`;
  else if (o.hair) s += `<path d="M34 50 L30 82 L38 92 L42 82 L46 60Z M86 50 L90 82 L82 92 L78 82 L74 60Z" fill="${hairC}" ${W(1.8)}/>`;
  // ---- orejas ----
  s += `<path d="M36 52 L28 54 L30 66 L38 68Z" fill="${skin}" ${W(1.8)}/>`;
  s += o.earTorn ? `<path d="M84 52 L92 54 L90 58 L93 61 L90 66 L82 68Z" fill="${skS}" ${W(1.8)}/>` : `<path d="M84 52 L92 54 L90 66 L82 68Z" fill="${skS}" ${W(1.8)}/>`;
  if (o.earring) s += `<circle cx="30" cy="70" r="3" fill="none" stroke="${P.gold}" stroke-width="2"/>`;
  // ---- cabeza ----
  s += `<path d="${F.p}" fill="${skin}" ${W(2.4)}/>`;
  s += `<path d="${F.sh}" fill="${skS}"/>`;
  s += `<path d="M38 60 L48 58 L44 66Z" fill="${skL}"/><path d="M44 38 L56 36 L52 40Z" fill="${skL}"/>`; // pómulo y frente
  if (o.stubble || o.beard === 'stubble') s += `<path d="M40 70 L46 80 L54 ${F.chin - 2} L66 ${F.chin - 2} L74 80 L80 70 L72 76 L60 78 L48 76Z" fill="${tint(skin, '#2a1c14', .35)}" opacity=".85"/>`;
  if (o.old) s += `<path d="M46 40 L56 39 M64 39 L74 40 M42 72 L46 76 M78 72 L74 76" ${W(1)}/>`;
  // cuencas
  s += `<path d="M42 49 L57 49 L56 56 L44 56Z" fill="${tint(skin, '#2a1c14', .3)}"/><path d="M63 49 L78 49 L76 56 L64 56Z" fill="${tint(skS, '#1a1012', .35)}"/>`;
  // ojos
  const eye = (x, dir) => `<path d="M${x - 5.5} 53 L${x - 1} 50.6 L${x + 5.5} 52.6 L${x + 1} 55.2Z" fill="${o.sick ? '#d6d6a8' : P.bone}" ${W(1.3)}/>
    <rect x="${x + dir - 1.8}" y="51" width="3.6" height="3.6" fill="${o.eye || '#2a1c10'}"/><rect x="${x + dir - .6}" y="51.6" width="1.2" height="1.2" fill="#fff"/>
    ${o.fem ? `<path d="M${x - 6} 52 L${x - 8} 50 M${x + 5.5} 52 L${x + 7.5} 50" ${W(1.1)}/>` : ''}`;
  if (o.patch) s += `<path d="M30 40 L90 58" ${W(2)}/><path d="M42 47 L58 49 L57 59 L46 60 Z" fill="${INK}"/>` + eye(70, -1);
  else if (o.deadEye) s += eye(70, -1) + `<path d="M44.5 53 L49 50.6 L55.5 52.6 L51 55.2Z" fill="#c9cdb8" ${W(1.3)}/>`;
  else s += eye(50, 1) + eye(70, -1);
  // cejas
  const bc = o.browC || o.beardC || hairC;
  const BR = {
    angry: ['M40 45 L57 48 L56 51 L41 48Z', 'M80 45 L63 48 L64 51 L79 48Z'],
    scowl: ['M40 47 L57 47 L57 50 L41 50Z', 'M80 43 L63 48 L64 51 L79 46Z'],
    mad:   ['M40 41 L57 49 L55.5 52 L40 45Z', 'M80 41 L63 49 L64.5 52 L80 45Z'],
  }[o.brow || 'angry'];
  s += `<path d="${o.patch ? BR[1] : BR.join(' ')}" fill="${bc}" ${W(1)}/>`;
  if (o.warpaint) s += `<path d="M38 55 L82 55 L82 59 L38 59Z" fill="${o.warpaint}" opacity=".7"/>`;
  // nariz
  const NO = {
    crooked: 'M58 50 L62 50 L66 66 L60 69 L54 66Z',
    broken:  'M58 50 L62 50 L60 57 L67 64 L60 69 L54 65Z',
    beak:    'M57 48 L62 48 L69 64 L61 69 L56 64 L60 60Z',
  }[o.nose || 'crooked'];
  s += `<path d="${NO}" fill="${skin}" ${W(1.8)}/><path d="M61 51 L65 66 L60 69Z" fill="${skS}"/><path d="M58 52 L56 63" stroke="${skL}" stroke-width="1.6"/>`;
  if (o.monocle) s += `<circle cx="70" cy="53" r="7" fill="#cfe8f0" fill-opacity=".25" stroke="${P.gold}" stroke-width="2"/><path d="M76 57 Q84 74 80 96" stroke="${P.gold}" stroke-width="1" fill="none"/>`;
  if (o.noseRing) s += `<circle cx="60" cy="70.5" r="2.2" fill="none" stroke="${P.gold}" stroke-width="1.4"/>`;
  if (o.wart) s += `<rect x="45" y="63" width="3" height="3" transform="rotate(45 46.5 64.5)" fill="${skS}" ${W(.8)}/>`;
  // boca
  const mouth = o.mouth || 'sneer';
  const teeth = (pts, gold) => pts.map(([x, y, w, hh], i) => `<rect x="${x}" y="${y}" width="${w}" height="${hh}" fill="${gold && i === 1 ? P.gold : '#e6d6a8'}" stroke="${INK}" stroke-width=".7"/>`).join('');
  const lip = o.fem ? '#9a3328' : null;
  if (!o.beard || o.beard === 'stubble' || o.beard === 'goatee') {
    if (mouth === 'sneer') s += `<path d="M48 76 L71 72 L67 80 L53 81Z" fill="#3a0e0c" ${W(1.6)}/>` + teeth([[52, 75.5, 3.2, 2.4], [57, 74.8, 3.2, 2.8], [63, 74, 3.2, 2.4]], o.goldTooth) + (lip ? `<path d="M48 76 L71 72" stroke="${lip}" stroke-width="2"/>` : '');
    else if (mouth === 'grim') s += `<path d="M49 77 L71 76" ${W(2.4)}/>` + (lip ? `<path d="M50 77 L70 76" stroke="${lip}" stroke-width="2.4"/>` : '');
    else if (mouth === 'roar') s += `<path d="M47 72 L73 72 L68 86 L52 86Z" fill="#2a0806" ${W(1.8)}/><path d="M50 72 L52 76 L54 72 L56 76 L58 72 L60 76 L62 72 L64 76 L66 72 L68 76 L70 72Z M53 86 L55 82 L57 86 L59 82 L61 86 L63 82 L65 86 L67 82 L68 86Z" fill="#e6d6a8" stroke="${INK}" stroke-width=".7"/>`;
    else if (mouth === 'smirk') s += `<path d="M50 77 L64 76 L71 71" fill="none" ${W(2.2)}/>` + (lip ? `<path d="M51 77 L64 76 L70 72" fill="none" stroke="${lip}" stroke-width="2"/>` : '');
  }
  // barbas
  if (o.beard && o.beard !== 'stubble') {
    const bcol = o.beardC || '#22160e', bS = shade2(bcol);
    const BE = {
      full:   'M36 62 L40 80 L46 92 L50 86 L54 96 L58 88 L62 98 L66 88 L70 94 L74 86 L80 80 L84 62 L78 74 L70 78 L60 76 L50 78 L42 74Z',
      long:   'M36 62 L38 92 L46 106 L50 98 L54 112 L58 100 L62 114 L66 100 L70 110 L74 98 L82 90 L84 62 L78 76 L70 79 L60 77 L50 79 L42 76Z',
      braids: 'M38 64 L42 84 L50 90 L48 108 L54 108 L56 92 L64 92 L66 108 L72 108 L70 90 L78 84 L82 64 L76 76 L70 79 L60 77 L50 79 L44 76Z',
      goatee: 'M53 79 L60 96 L67 79 L60 81Z',
    };
    const bsz = { pequena: 'translate(60 76) scale(.92 .82) translate(-60 -76)', mediana: '', grande: 'translate(60 76) scale(1.12 1.3) translate(-60 -76)' }[o.beardSize] || '';
    s += bsz ? `<g transform="${bsz}">` : '<g>';
    s += `<path d="${BE[o.beard] || BE.full}" fill="${bcol}" ${W(1.8)}/>`;
    if (o.beard !== 'goatee') {
      s += `<path d="M62 77 L70 79 L78 76 L84 62 L80 82 L72 96 L66 90Z" fill="${bS}" opacity=".9"/>`;
      s += `<path d="M46 84 L48 92 M54 86 L55 94 M66 86 L65 94" stroke="${light2(bcol)}" stroke-width="1.2"/>`;
      s += `<path d="M46 74 L54 69 L60 72 L66 69 L74 74 L68 77 L60 75 L52 77Z" fill="${tint(bcol, '#000', .15)}" ${W(1.3)}/>`;
      if (mouth === 'roar' || mouth === 'sneer') s += `<path d="M52 77 L68 77 L65 82 L55 82Z" fill="#2a0806" ${W(1)}/>` + teeth([[55, 77, 2.6, 2], [58.6, 77, 2.6, 2.2], [62.2, 77, 2.6, 2]], o.goldTooth);
    }
    s += '</g>';
  }
  // cicatrices
  for (const sc of o.scars || []) {
    if (sc === 'cheek') s += `<path d="M66 58 L76 72" stroke="#d27a68" stroke-width="2"/><path d="M68 62 l4 -2 M70 65.5 l4 -2 M72.5 69 l4 -2" ${W(.9)}/>`;
    if (sc === 'brow') s += `<path d="M44 38 L52 58" stroke="#d27a68" stroke-width="1.8"/><path d="M46 42 l3 -1.5 M48 47 l3 -1.5 M50 52 l3 -1.5" ${W(.8)}/>`;
    if (sc === 'lip') s += `<path d="M56 70 L54 82" stroke="#d27a68" stroke-width="1.6"/>`;
  }
  // pelo y calva
  if (o.bald) s += `<path d="M42 36 L56 33 L50 37Z" fill="${skL}"/>`;
  else if (o.longHair && !o.hat) s += `<path d="M34 50 L36 28 L50 20 L70 20 L84 28 L86 50 L80 36 L70 32 L60 38 L48 32 L40 38Z" fill="${hairC}" ${W(1.8)}/>`;
  else if (o.hair && !o.hat) s += `<path d="M34 48 L36 28 L60 20 L84 28 L86 48 L80 36 L76 42 L72 32 L66 40 L60 30 L54 40 L48 32 L44 42 L40 36Z" fill="${hairC}" ${W(1.8)}/>`;
  // sombreros
  const hc = o.hatC || '#1d1614', hS = shade2(hc), hL = light2(hc);
  if (o.hat === 'tricorn') {
    s += `<path d="M14 48 L30 22 L60 12 L90 22 L106 48 L94 44 L86 50 L60 40 L34 50 L26 44Z" fill="${hc}" ${W(2.4)}/>`;
    s += `<path d="M68 14 L90 22 L106 48 L94 44 L86 50 L72 44 L76 30Z" fill="${hS}"/><path d="M30 22 L50 15 L36 32Z" fill="${hL}"/>`;
    s += `<path d="M26 44 L34 50 L60 40 L86 50 L94 44" fill="none" stroke="${P.gold}" stroke-width="2.4"/>`;
    if (o.emblem !== false) s += `<g transform="translate(60 26)"><path d="M-8 8 L8 1 M8 8 L-8 1" stroke="${P.bone}" stroke-width="2.6" stroke-linecap="round"/><path d="M-5.5 0 L-5.5 -5 L-3 -8 L3 -8 L5.5 -5 L5.5 0 L3 2.5 L3 5 L-3 5 L-3 2.5Z" fill="${P.bone}" ${W(1.1)}/><rect x="-3.8" y="-4" width="2.6" height="2.6" fill="${INK}"/><rect x="1.2" y="-4" width="2.6" height="2.6" fill="${INK}"/></g>`;
  } else if (o.hat === 'bicorne') {
    s += `<path d="M8 44 L34 16 L60 10 L86 16 L112 44 L86 34 L60 36 L34 34Z" fill="${hc}" ${W(2.4)}/><path d="M70 12 L86 16 L112 44 L86 34 L72 34 L78 22Z" fill="${hS}"/>`;
    s += `<path d="M34 34 L60 36 L86 34" stroke="${P.gold}" stroke-width="2.2" fill="none"/><path d="M88 18 L100 2 L104 8 L92 22Z" fill="${P.blood2}" ${W(1.4)}/>`;
  } else if (o.hat === 'bandana') {
    s += `<path d="M32 50 L34 30 L50 22 L70 22 L86 30 L88 50 L76 42 L60 40 L44 42Z" fill="${hc}" ${W(2.2)}/><path d="M66 22 L86 30 L88 50 L76 42 L70 40 L72 28Z" fill="${hS}"/>`;
    s += `<path d="M86 42 L100 44 L98 50 L102 58 L88 52Z" fill="${hc}" ${W(1.6)}/>`;
    s += `<path d="M42 30 L46 34 M54 26 L58 30 M66 26 L70 30" stroke="${hL}" stroke-width="2"/>`;
  } else if (o.hat === 'cap') {
    s += `<path d="M36 44 L38 28 L60 22 L82 28 L84 44Z" fill="${hc}" ${W(2.2)}/><path d="M68 23 L82 28 L84 44 L70 44Z" fill="${hS}"/><path d="M32 44 L88 44 L88 50 L32 50Z" fill="${hS}" ${W(1.8)}/>`;
  } else if (o.hat === 'hood') {
    s += `<path d="M24 76 L22 38 L40 16 L60 10 L80 16 L98 38 L96 76 L86 50 L72 38 L60 36 L48 38 L34 50Z" fill="${hc}" ${W(2.4)}/><path d="M68 12 L80 16 L98 38 L96 76 L86 50 L74 38 L76 24Z" fill="${hS}"/><path d="M40 16 L56 11 L38 34Z" fill="${hL}"/>`;
  } else if (o.hat === 'skullcap') {
    s += `<path d="M34 46 L36 28 L60 20 L84 28 L86 46 L72 38 L60 37 L48 38Z" fill="${hc}" ${W(2.2)}/><path d="M66 21 L84 28 L86 46 L72 38 L70 30Z" fill="${hS}"/>`;
  }
  if (o.pipe) s += `<path d="M64 78 L80 84" stroke="#3a2618" stroke-width="3" stroke-linecap="round"/><path d="M78 80 L88 80 L87 92 L80 92Z" fill="#5a3a22" ${W(1.6)}/><path d="M84 76 q-4 -6 2 -10 q4 -4 0 -10" stroke="#d8d4c8" stroke-width="1.6" fill="none" opacity=".7"/>`;
  return s;
}

// ---------- TU PIRATA (personalizable) ----------
// o = opciones de lookToDraw (shared/pirate.js)
// Figura del pirata sin fondo (sirve para su retrato y para cartas basadas en un pirata)
export function pirateFigure(o, id) {
  let body = '';
  if (o.ghost) body += `<circle cx="60" cy="62" r="54" fill="#7ad0b0" opacity=".16"/><circle cx="60" cy="62" r="42" fill="#a8f0d0" opacity=".1"/>`;
  let fig = brute(o, id);
  if (o.parrot) fig += `<g transform="translate(-2 -4)"><path d="M16 96 L22 78 L30 72 L36 76 L34 92 L24 100Z" fill="#c8301e" ${W(1.6)}/><path d="M24 82 L30 76 L34 80 L30 92Z" fill="#2a7a3a" ${W(1.2)}/><path d="M30 72 L36 70 L38 76 L34 76Z" fill="#e8c84a" ${W(1.2)}/><circle cx="31.5" cy="74.5" r="1.3" fill="${INK}"/><path d="M18 98 L12 112 L22 104Z" fill="#2a5aa8" ${W(1.2)}/></g>`;
  if (o.hook) {
    const metal = o.hook === 'garfio_oro' ? P.gold : P.steel;
    fig += `<path d="M98 122 L100 104 L110 104 L112 122Z" fill="${tint(o.coat || '#3a2c26', '#000', .25)}" ${W(1.8)}/><path d="M98 104 L112 104 L110 98 L100 98Z" fill="#4a2e1c" ${W(1.4)}/><path d="M105 98 V84 Q105 70 94 72 Q88 74 90 82" fill="none" stroke="${INK}" stroke-width="6.5" stroke-linecap="round"/><path d="M105 98 V84 Q105 70 94 72 Q88 74 90 82" fill="none" stroke="${metal}" stroke-width="3.6" stroke-linecap="round"/><path d="M103 88 V80" stroke="#fff" stroke-width="1" opacity=".6"/>`;
  }
  if (o.ghost) fig = `<g opacity=".93">${fig}</g><path d="M30 30 q-6 12 0 22 M90 32 q6 12 0 24 M44 100 q-4 10 2 20 M78 102 q4 8 -2 18" stroke="#a8f0d0" stroke-width="2" fill="none" opacity=".7"/>`;
  return body + fig;
}
export function pirateSvg(o, { bg = true, size = 256, scene: sc = 'dusk', crop = false } = {}) {
  n++;
  const id = 'p' + n;
  const body = (bg ? scene(o.ghost ? 'night' : sc, id) : '') + pirateFigure(o, id);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${crop ? '18 8 84 84' : '0 0 120 120'}" width="${size}" height="${size}">${body}</svg>`;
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
  const wood = { capitan: '#5a1a14', naufrago: '#4a4a38', fantasma: '#2a4a44', oro: '#c8962a', barbayeti: '#cfe4ee' }[kind] || '#6a4422';
  const wood2 = shadow(wood);
  const metal = { capitan: P.gold, naufrago: '#5a7a6a', fantasma: '#7ad0b0', oro: '#ffe08a', barbayeti: '#6aa8d8' }[kind] || '#55534c';
  let s = `<ellipse cx="60" cy="108" rx="48" ry="7" fill="#000" opacity=".45"/>`;
  if (kind === 'fantasma') s += `<ellipse cx="60" cy="62" rx="56" ry="50" fill="#7ad0b0" opacity=".16"/>`;
  if (kind === 'oro') s += `<ellipse cx="60" cy="62" rx="56" ry="50" fill="#ffd25a" opacity=".18"/>`;
  if (kind === 'barbayeti') s += `<ellipse cx="60" cy="62" rx="56" ry="50" fill="#bfe8ff" opacity=".22"/>`;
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
  if (kind === 'fantasma') {
    s += `<path d="M14 58 L106 58 L102 104 L18 104Z M12 58 Q14 22 60 20 Q106 22 108 58Z" fill="#a8f0d0" opacity=".12"/>`;
    s += `<path d="M6 70 Q14 82 8 96 M112 66 Q104 80 112 94" stroke="#7a8a86" stroke-width="3" stroke-dasharray="4 2" fill="none"/>`;
    s += `<g transform="translate(60 40)"><path d="M-9 2 Q-9 -10 0 -10 Q9 -10 9 2 Q9 7 5 8 L5 11 L-5 11 L-5 8 Q-9 7 -9 2Z" fill="#d8f0e4" ${st(1.4)}/><circle cx="-3.5" cy="0" r="2.6" fill="#7af0c8"/><circle cx="3.5" cy="0" r="2.6" fill="#7af0c8"/></g>`;
    s += `<path d="M24 22 q-6 -10 2 -18 M96 24 q6 -10 -2 -18 M44 104 q-4 8 2 14 M78 104 q4 8 -2 14" stroke="#a8f0d0" stroke-width="2.2" fill="none" opacity=".8"/>`;
  } else if (kind === 'oro') {
    s += `<path d="M24 50 Q30 30 54 26" stroke="#fff6c0" stroke-width="3" fill="none" opacity=".8"/>`;
    for (const [x, y] of [[20, 108], [32, 112], [92, 110], [104, 106], [82, 114]]) s += `<ellipse cx="${x}" cy="${y}" rx="6" ry="3.5" fill="${P.gold}" ${st(1)}/>`;
    for (const [x, y] of [[16, 30], [104, 36], [60, 8], [10, 80]]) s += `<path d="M${x} ${y - 6} l2 4 l4 2 l-4 2 l-2 4 l-2 -4 l-4 -2 l4 -2z" fill="#fff6c0"/>`;
    s += `<text x="60" y="96" text-anchor="middle" font-family="Georgia, serif" font-weight="bold" font-size="14" fill="#7a5a10">●</text>`;
  } else if (kind === 'barbayeti') {
    // barba de yeti colgando del cierre, escarcha y corona
    s += `<path d="M44 74 Q42 96 50 112 Q54 104 56 116 Q60 106 64 116 Q66 104 70 112 Q78 96 76 74 Q60 82 44 74Z" fill="#f4f8fb" ${st(1.8)}/><path d="M50 84 q2 12 0 20 M60 86 v22 M70 84 q-2 12 0 20" stroke="#b8d0de" stroke-width="1.4" fill="none"/>`;
    s += `<path d="M12 58 Q14 22 60 20 Q106 22 108 58 L100 62 L94 56 L86 63 L78 56 L70 63 L60 56 L50 63 L42 56 L34 63 L26 56 L18 62Z" fill="#ffffff" opacity=".55"/>`;
    s += `<path d="M38 20 L44 4 L52 16 L60 0 L68 16 L76 4 L82 20Z" fill="${P.gold}" ${st(1.6)}/><circle cx="60" cy="9" r="2.4" fill="#6ab0ff" ${st(.8)}/>`;
    for (const [x, y] of [[14, 36], [106, 40], [8, 90], [112, 92]]) s += `<path d="M${x} ${y - 6} V${y + 6} M${x - 5} ${y - 3} L${x + 5} ${y + 3} M${x + 5} ${y - 3} L${x - 5} ${y + 3}" stroke="#e8f6ff" stroke-width="1.8"/>`;
  } else if (kind === 'normal') {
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
  chest_fantasma: { draw: () => chestArt('fantasma') },
  chest_oro:      { draw: () => chestArt('oro') },
  chest_barbayeti: { draw: () => chestArt('barbayeti') },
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

// ---- Expansión "Garfios y Galernas" ----
const PROPS3 = {
  grapple: `<path d="M118 4 Q96 40 88 84" fill="none" stroke="#8a6a3a" stroke-width="2.4" stroke-dasharray="3 2"/><path d="M110 14 l8 -8 M110 14 l-2 -10 M110 14 l10 2" stroke="${INK}" stroke-width="5" stroke-linecap="round"/><path d="M110 14 l8 -8 M110 14 l-2 -10 M110 14 l10 2" stroke="${P.steel}" stroke-width="3" stroke-linecap="round"/><path d="M82 120 L88 86 L96 88 L92 120Z" fill="#c48e66" ${st(1.8)}/>`,
  rod: `<path d="M96 120 L110 8" stroke="#4a3020" stroke-width="4" stroke-linecap="round"/><path d="M110 8 Q118 40 112 70" fill="none" stroke="#d8d4c8" stroke-width="1"/><path d="M112 70 q-6 6 0 10 q4 2 4 -3" fill="none" stroke="${P.steel}" stroke-width="2"/><circle cx="18" cy="40" r="6" fill="#a8f0d0" opacity=".5"/><circle cx="26" cy="28" r="3.5" fill="#a8f0d0" opacity=".45"/><circle cx="14" cy="22" r="2" fill="#a8f0d0" opacity=".4"/>`,
  whirl: `<path d="M8 100 Q20 76 44 84 Q64 92 56 106 Q48 116 34 108" fill="none" stroke="#7ad0d0" stroke-width="3"/><path d="M14 92 Q24 70 50 76" fill="none" stroke="#a8f0e8" stroke-width="2" opacity=".7"/><path d="M84 30 Q100 18 112 30 Q118 44 104 48 Q94 50 96 40" fill="none" stroke="#7ad0d0" stroke-width="3"/>`,
  ram: `<path d="M70 104 L118 92 L118 108 L72 116Z" fill="#6a4a2a" ${st(2)}/><path d="M108 90 L120 88 L120 112 L108 110Z" fill="${P.steelD}" ${st(1.6)}/><path d="M80 102 L84 114 M94 98 L98 110" stroke="${INK}" stroke-width="1.6"/>`,
  wind: `<path d="M4 30 Q30 24 48 32 M2 44 Q26 40 40 46 M6 58 Q22 56 32 60" fill="none" stroke="#e8f0f0" stroke-width="2.4" opacity=".75" stroke-linecap="round"/><path d="M48 32 q8 4 4 10 q-4 4 -8 0" fill="none" stroke="#e8f0f0" stroke-width="2.4" opacity=".75"/>`,
  anchor: `<g transform="translate(96 92)"><path d="M0 -24 V22 M-10 -14 H10" ${st(4)}/><path d="M0 -24 V22 M-10 -14 H10" stroke="#6a6a6a" stroke-width="2.4"/><circle cx="0" cy="-28" r="4" fill="none" ${st(3)}/><path d="M-16 8 Q-14 24 0 24 Q14 24 16 8" fill="none" ${st(4)}/><path d="M-16 8 Q-14 24 0 24 Q14 24 16 8" fill="none" stroke="#6a6a6a" stroke-width="2.4"/><path d="M-20 10 l4 -6 l3 6z M20 10 l-4 -6 l-3 6z" fill="#6a6a6a" ${st(1)}/></g>`,
  chainarm: `<path d="M20 120 Q24 96 40 90" fill="none" stroke="#7a7a7a" stroke-width="3" stroke-dasharray="4 2"/>`,
  firecracker: `<path d="M86 118 L98 82 L106 84 L96 120Z" fill="#b03a2a" ${st(1.8)}/><path d="M98 82 L106 84" stroke="${P.bone}" stroke-width="3"/><path d="M102 83 Q104 74 110 72" fill="none" stroke="${INK}" stroke-width="1.4"/><path d="M110 72 l4 -6 l1 6 l5 -2 l-4 5 l5 3 l-6 0z" fill="#ffd25a" ${st(.8)}/>`,
  bomb: `<circle cx="98" cy="100" r="14" fill="#2a2a2a" ${st(2)}/><path d="M92 92 q3 -3 6 -2" stroke="#6a6a6a" stroke-width="2" fill="none"/><path d="M104 88 L108 80" stroke="#8a6a3a" stroke-width="2.6"/><path d="M108 80 l4 -7 l1 6 l6 -2 l-4 5 l5 3 l-6 1z" fill="#ffb03a" ${st(.8)}/>`,
  pot: `<path d="M74 96 L112 96 L108 120 L78 120Z" fill="#3a3a3a" ${st(2)}/><path d="M72 94 H114" ${st(3)}/><path d="M80 90 q4 -8 0 -14 M92 90 q4 -10 0 -18 M104 90 q4 -8 0 -14" fill="none" stroke="#d8d4c8" stroke-width="1.8" opacity=".7"/><path d="M110 90 L96 60" stroke="#6a4a2a" stroke-width="3"/>`,
  bloodhand: `<path d="M84 120 L88 96 Q96 90 104 96 L108 120Z" fill="#c48e66" ${st(1.8)}/><path d="M88 100 L104 102" stroke="${P.blood2}" stroke-width="2.4"/><path d="M98 104 l-1 6 M94 104 l0 4" stroke="${P.blood2}" stroke-width="1.4"/>`,
  musket: `<path d="M70 120 L116 20" stroke="#5a3a20" stroke-width="5" stroke-linecap="round"/><path d="M104 46 L118 14" stroke="${P.steelD}" stroke-width="3.4" stroke-linecap="round"/><path d="M110 18 l6 -4" stroke="#d8d4c8" stroke-width="2" opacity=".6"/>`,
  coins: `<g>${[[88, 108], [100, 104], [94, 96], [108, 112], [82, 114]].map(([x, y]) => `<ellipse cx="${x}" cy="${y}" rx="6" ry="4" fill="${P.gold}" ${st(1.1)}/><path d="M${x - 2} ${y} h4" stroke="#7a5a1a" stroke-width="1"/>`).join('')}</g><path d="M14 104 L34 100 L36 116 L16 118Z" fill="#e2d2a2" ${st(1.4)}/><path d="M18 106 h12 M18 110 h10" stroke="${INK}" stroke-width=".8"/>`,
  harpoonbig: `<path d="M100 120 L112 10" stroke="#5a3a20" stroke-width="5" stroke-linecap="round"/><path d="M112 4 l-10 14 l7 1 l-3 12 l13 -18z" fill="${P.steel}" ${st(1.6)}/><path d="M6 104 Q20 96 30 104" fill="none" stroke="#2a4a5a" stroke-width="10" stroke-linecap="round"/>`,
};
const SUBJ3 = {
  gull: () => `<path d="M10 112 h60" stroke="#3a2618" stroke-width="5" stroke-linecap="round"/>
    <path d="M40 110 Q30 84 44 68 Q56 56 70 64 Q82 72 76 92 Q70 106 60 110Z" fill="#ecebe4" ${st(2.2)}/>
    <path d="M66 62 Q82 72 76 92 Q70 106 60 110 L56 110 Q70 90 64 70Z" fill="#b8bcb6"/>
    <path d="M60 70 Q88 40 112 50 Q96 56 92 70 Q80 66 66 78Z" fill="#9aa4a8" ${st(2)}/><path d="M92 62 Q102 52 112 50" fill="none" stroke="${INK}" stroke-width="3"/>
    <path d="M50 78 Q20 52 8 62 Q24 66 26 80 Q36 76 46 86Z" fill="#9aa4a8" ${st(2)}/>
    <path d="M60 66 Q66 50 80 52 Q90 56 86 68 Q80 76 68 74Z" fill="#ecebe4" ${st(2)}/>
    <path d="M86 60 L104 64 L86 68Z" fill="#e8b84a" ${st(1.4)}/><circle cx="104" cy="64" r="1.4" fill="${P.blood2}"/>
    <circle cx="78" cy="60" r="2.6" fill="${INK}"/><circle cx="79" cy="59" r=".8" fill="#fff"/><path d="M73 55 L83 57" stroke="${INK}" stroke-width="2"/>
    <path d="M90 74 L106 70 L104 80Z" fill="#c8a050" ${st(1.2)}/><path d="M94 74 l8 -2" stroke="#8a6a2a" stroke-width="1"/>
    <path d="M52 110 l-6 6 M60 110 l2 7" stroke="#e8a04a" stroke-width="2.4"/>`,
  figurehead: () => `<path d="M30 120 Q20 70 40 40 Q56 20 76 26 Q96 34 92 60 Q90 90 100 120Z" fill="#8a5a32" ${st(2.4)}/>
    <path d="M76 26 Q96 34 92 60 Q90 90 100 120 L84 120 Q78 84 80 56 Q82 36 76 26Z" fill="#5a3a20"/>
    <path d="M40 40 Q38 20 60 14 Q84 12 88 34 Q72 22 56 28 Q44 34 40 40Z" fill="#6a4426" ${st(2)}/>
    <path d="M36 50 Q30 70 36 90 M42 60 Q38 78 44 96" fill="none" stroke="#4a2e18" stroke-width="2"/>
    <path d="M50 48 L58 46 L56 52 L50 52Z M66 46 L74 48 L74 52 L68 52Z" fill="#c8ffd8" ${st(1)}/><circle cx="54" cy="49" r="1.4" fill="${INK}"/><circle cx="70" cy="49" r="1.4" fill="${INK}"/>
    <path d="M60 50 L64 62 L58 64" fill="none" stroke="#4a2e18" stroke-width="2"/>
    <path d="M52 70 Q62 66 72 70 Q66 76 62 76 Q56 76 52 70Z" fill="#2a1208" ${st(1.4)}/><path d="M55 70 l2 3 l2 -3 l2 3 l2 -3 l2 3 l2 -3" stroke="#e3d4ae" stroke-width="1" fill="none"/>
    <path d="M44 84 Q60 92 80 84 L82 96 Q60 104 42 96Z" fill="${P.gold}" ${st(1.6)}/>
    <path d="M30 100 l-8 -4 M28 108 l-10 0 M96 100 l8 -4 M98 108 l10 0" stroke="${P.blood2}" stroke-width="2"/>
    <circle cx="60" cy="50" r="40" fill="#a8f0d0" opacity=".08"/>`,
  twincannon: () => {
    const barrel = (y, len) => `<path d="M28 ${y - 9} L${28 + len} ${y - 8} Q${36 + len} ${y - 8} ${36 + len} ${y} Q${36 + len} ${y + 8} ${28 + len} ${y + 8} L28 ${y + 9} Q18 ${y + 9} 18 ${y} Q18 ${y - 9} 28 ${y - 9}Z" fill="#3a3a36" ${st(2.2)}/>
      <path d="M28 ${y - 7} L${28 + len} ${y - 6}" stroke="#6a6a62" stroke-width="2"/>
      <path d="M44 ${y - 9} v18 M${20 + len} ${y - 8} v16" stroke="${INK}" stroke-width="2.4"/><path d="M${18 + len * .5} ${y - 4} q4 2 8 0" stroke="${P.rust}" stroke-width="2.4" fill="none"/>
      <ellipse cx="${36 + len}" cy="${y}" rx="3" ry="7.5" fill="${INK}"/>
      <path d="M${40 + len} ${y - 4} q8 -6 14 -2 q6 4 0 8" fill="#d8d4c8" opacity=".55"/>`;
    return `<path d="M8 110 h104" stroke="#2a1a10" stroke-width="5"/>
    <path d="M16 106 L30 72 L92 72 L100 106Z" fill="#4a3020" ${st(2.2)}/><path d="M60 72 L92 72 L100 106 L64 106Z" fill="#2e1c10"/>
    <path d="M30 86 L94 86" stroke="#2a1a10" stroke-width="2"/>
    <circle cx="32" cy="104" r="10" fill="#3a2414" ${st(2)}/><circle cx="84" cy="104" r="10" fill="#3a2414" ${st(2)}/>
    <path d="M32 96 v16 M24 104 h16 M84 96 v16 M76 104 h16" stroke="#6a4a2a" stroke-width="1.6"/><circle cx="32" cy="104" r="2.6" fill="${INK}"/><circle cx="84" cy="104" r="2.6" fill="${INK}"/>
    ${barrel(58, 62)}${barrel(36, 54)}
    <path d="M24 36 L22 58" stroke="#4a3020" stroke-width="4"/><circle cx="23" cy="47" r="3" fill="${P.brass}" ${st(1)}/>
    <path d="M18 28 Q14 20 18 14" fill="none" stroke="${INK}" stroke-width="1.4"/><path d="M18 14 l-3 -6 l4 3 l2 -6 l1 6 l5 -2 l-4 5z" fill="#ffd25a" ${st(.8)}/>
    <path d="M6 70 Q2 60 8 52 M4 86 Q0 80 4 74" stroke="#9a9a90" stroke-width="3" fill="none" opacity=".5"/>`;
  },
  abyssal: () => SUBJ.kraken().replace(/#6a3446/g, '#1e4a5a').replace(/#3a1a26/g, '#0e2a34').replace(/#5a2a3a/g, '#1a5a6a').replace(/#9a6a7a/g, '#4a8a9a').replace(/#c49aa0/g, '#7ae0d0').replace(/#d6b04a/g, '#7af0c8') +
    `<path d="M40 18 L46 2 L52 16 L60 0 L68 16 L74 2 L80 18" fill="${P.gold}" ${st(1.6)}/><circle cx="60" cy="60" r="56" fill="#7ae0d0" opacity=".06"/>`,
};
const ART3 = {
  grappler:    { scene: 'dusk',  draw: id => brute({ skin: '#b8865e', coat: '#4a3a2a', shirt: '#d8c9a2', hat: 'bandana', hatC: '#2a4a6a', hair: true, hairC: '#3a2414', mouth: 'smirk', brow: 'scowl', face: 'gaunt', nose: 'crooked', strap: true, earring: true, stubble: true, beard: 'stubble' }, id) + PROPS3.grapple },
  soulfisher:  { scene: 'fog',   draw: id => brute({ skin: '#a8a898', coat: '#2a3a3a', shirt: '#6a7a6a', hat: 'hood', hatC: '#24363a', beard: 'long', beardC: '#c8c8b8', mouth: 'grim', brow: 'scowl', eye: '#7ae0d0', face: 'gaunt', nose: 'beak', old: true, sick: true }, id) + PROPS3.rod },
  whirlwitch:  { scene: 'deep',  draw: id => brute({ fem: true, skin: '#a8c0b0', coat: '#1e3a4a', shirt: '#7ad0d0', hat: false, longHair: true, hairC: '#1a4a5a', mouth: 'smirk', brow: 'mad', eye: '#a8f0e8', face: 'gaunt', nose: 'beak', chain: true, earring: true, warpaint: '#2a6a7a', rim: '#7ae0d0' }, id) + PROPS3.whirl },
  abyssal:     { scene: 'deep',  draw: () => SUBJ3.abyssal() },
  ram:         { scene: 'ember', draw: id => brute({ skin: '#b07a52', coat: '#4a2a1a', shirt: false, hat: 'skullcap', hatC: '#5a2a1a', bald: false, mouth: 'roar', brow: 'mad', bloodshot: true, face: 'wide', nose: 'broken', scars: ['brow'], tattoo: true, stubble: true, beard: 'stubble' }, id) + PROPS3.ram },
  bull:        { scene: 'dusk',  draw: id => brute({ skin: '#8a5a3a', coat: '#6a5a3a', shirt: false, bald: true, beard: 'full', beardC: '#1a120c', mouth: 'roar', brow: 'mad', face: 'wide', nose: 'broken', noseRing: true, earTorn: true, tattoo: true, strap: true }, id) + `<path d="M30 34 Q18 24 22 10 Q30 22 40 30Z M90 34 Q102 24 98 10 Q90 22 80 30Z" fill="#e3d4ae" ${st(1.6)}/>` },
  galeforce:   { scene: 'storm', draw: id => brute({ fem: true, skin: '#c89a78', coat: '#1c2a48', shirt: '#e0d0a8', hat: 'tricorn', hatC: '#1a1a2a', emblem: false, longHair: true, hairC: '#e8e4d8', mouth: 'smirk', brow: 'scowl', eye: '#5a8aaa', face: 'gaunt', nose: 'beak', epaulettes: true, chain: true, scars: ['cheek'] }, id) + PROPS3.wind + PROPS.cutlass },
  anchorman:   { scene: 'storm', draw: id => brute({ skin: '#b8865e', coat: '#a89a7c', shirt: '#2a3448', hat: 'cap', hatC: '#22283a', beard: 'full', beardC: '#5a3a20', mouth: 'grim', brow: 'scowl', face: 'wide', nose: 'broken', tattoo: true }, id) + `<path d="M24 108 h72 M22 114 h76" stroke="#2a3448" stroke-width="3"/>` + PROPS3.anchor + PROPS3.chainarm },
  ironbosun:   { scene: 'night', draw: id => brute({ skin: '#a87452', coat: '#3a3a40', shirt: '#7a7a7a', hat: 'bicorne', hatC: '#2a2a30', beard: 'braids', beardC: '#7a7468', mouth: 'grim', brow: 'angry', face: 'brute', nose: 'broken', epaulettes: true, scars: ['cheek'], old: true }, id) + PROPS3.anchor },
  firecracker: { scene: 'ember', draw: id => brute({ skin: '#c8956a', coat: '#6a3a2a', shirt: '#d8c9a2', hat: 'bandana', hatC: '#c8301e', hair: true, hairC: '#2a1a10', mouth: 'sneer', goldTooth: true, brow: 'mad', face: 'gaunt', nose: 'crooked', scars: ['brow', 'cheek'], blood: true }, id) + PROPS3.firecracker },
  sapper:      { scene: 'ember', draw: id => brute({ fem: true, skin: '#d0a07a', coat: '#4a3a2a', shirt: '#c8b890', hat: 'skullcap', hatC: '#3a3a3a', longHair: true, hairC: '#a04a1a', mouth: 'roar', brow: 'mad', bloodshot: true, face: 'gaunt', nose: 'crooked', strap: true, warpaint: '#2a2a2a' }, id) + PROPS3.bomb },
  gull:        { scene: 'dusk',  draw: () => SUBJ3.gull() },
  galleycook:  { scene: 'ember', draw: id => brute({ fem: true, skin: '#c48a6a', coat: '#e2d6c0', shirt: '#6a1a12', hat: 'bandana', hatC: '#e8e0d0', longHair: true, hairC: '#5a3a20', mouth: 'smirk', brow: 'scowl', face: 'wide', nose: 'crooked', earring: true }, id) + PROPS3.pot },
  bloodbrother:{ scene: 'blood', draw: id => brute({ skin: '#b88a62', coat: '#4a1a18', shirt: '#d8c9a2', hat: 'bandana', hatC: '#141414', hair: true, hairC: '#141010', mouth: 'grim', brow: 'angry', face: 'brute', nose: 'broken', scars: ['brow'], earring: true, beard: 'goatee', beardC: '#141010' }, id) + PROPS3.bloodhand },
  marksman:    { scene: 'night', draw: id => brute({ skin: '#c8a888', coat: '#2a3a2a', shirt: '#7a8a6a', hat: 'tricorn', hatC: '#1a2418', emblem: false, mouth: 'grim', brow: 'scowl', eye: '#4a6a4a', face: 'gaunt', nose: 'beak', patch: true, strap: true, stubble: true, beard: 'stubble' }, id) + PROPS3.musket },
  figurehead:  { scene: 'fog',   draw: () => SUBJ3.figurehead() },
  moneylender: { scene: 'night', draw: id => brute({ fem: true, skin: '#e0ccc0', coat: '#3a2a4a', shirt: '#d8c8a0', hat: 'tricorn', hatC: '#2a1a3a', emblem: false, longHair: true, hairC: '#c8c8c0', mouth: 'smirk', goldTooth: true, brow: 'scowl', eye: '#8a7a3a', face: 'gaunt', nose: 'beak', chain: true, earring: true, old: true }, id) + PROPS3.coins },
  twincannon:  { scene: 'storm', draw: () => SUBJ3.twincannon() },
  wanderer:    { scene: 'deep',  draw: id => `<circle cx="60" cy="60" r="54" fill="#7ad0b0" opacity=".1"/>` + brute({ skin: '#8aa898', coat: '#2a3a34', shirt: '#4a6a5a', hat: false, longHair: true, hairC: '#3a6a4a', beard: 'long', beardC: '#3a6a4a', mouth: 'grim', brow: 'angry', eye: '#a8f0d0', deadEye: true, face: 'gaunt', nose: 'beak', sick: true, old: true, rim: '#a8f0d0' }, id) + `<path d="M30 60 q-6 12 0 22 M90 62 q6 12 0 24" stroke="#3a8a5a" stroke-width="2.6" fill="none"/>` + PROPS.lantern },
  whalecaptain:{ scene: 'storm', draw: id => `<path d="M0 40 Q30 10 70 16 Q110 20 120 8 L120 70 Q80 60 40 70 Q10 76 0 70Z" fill="#3a4a5a" opacity=".55"/>` + brute({ skin: '#9a6a48', coat: '#5a6a7a', shirt: '#e0d0a8', hat: 'tricorn', hatC: '#2a3a4a', beard: 'full', beardC: '#e8e4d8', mouth: 'roar', brow: 'mad', face: 'wide', nose: 'broken', epaulettes: true, chain: true, scars: ['cheek', 'brow'], old: true, earring: true }, id) + PROPS3.harpoonbig },
};
Object.assign(ART, ART3);

// ---- Arenas ----
const ARENA_ART = {
  arena_1: { scene: 'dusk', draw: () => `<path d="M0 92 h120 v28 H0z" fill="#1a3a4a" opacity=".6"/>
    <path d="M10 84 L120 84 L120 90 L10 90Z" fill="#6a4426" ${st(1.8)}/>${[16, 36, 56, 76, 96, 116].map(x => `<path d="M${x} 90 v26" stroke="#4a2e18" stroke-width="5"/>`).join('')}
    <path d="M30 76 h10 v8 h-10z" fill="#3a2414" ${st(1.4)}/><path d="M28 74 h14" ${st(3)}/><path d="M40 78 Q56 74 66 84" stroke="#c8b890" stroke-width="2" fill="none"/>
    <path d="M60 100 Q74 112 96 100 L92 96 L64 96Z" fill="#8a5a32" ${st(1.8)}/><path d="M78 96 V70" stroke="#4a2e18" stroke-width="2.4"/><path d="M78 72 L94 88 L78 88Z" fill="#e8dcc0" ${st(1.2)}/>
    <path d="M100 74 h8 v10 h-8z M98 72 h12" fill="#6a4a2a" ${st(1.2)}/>` },
  arena_2: { scene: 'ember', draw: () => `<path d="M14 118 V58 L60 30 L106 58 V118Z" fill="#5a3a22" ${st(2.2)}/><path d="M60 30 L106 58 V118 H84 V58Z" fill="#3e2616"/>
    <path d="M8 60 L60 26 L112 60" fill="none" stroke="#2a1a10" stroke-width="7" stroke-linecap="round"/>
    <rect x="24" y="70" width="16" height="14" fill="#ffcf6a" ${st(1.6)}/><rect x="80" y="70" width="16" height="14" fill="#ffb84a" ${st(1.6)}/><path d="M32 70 v14 M24 77 h16 M88 70 v14 M80 77 h16" stroke="#6a3a1a" stroke-width="1.4"/>
    <path d="M50 118 V92 Q60 84 70 92 V118Z" fill="#3a2414" ${st(1.8)}/>
    <path d="M60 44 v8" stroke="${INK}" stroke-width="1.4"/><rect x="48" y="52" width="24" height="14" rx="2" fill="#c8a060" ${st(1.4)}/><path d="M55 55 h8 v7 h-8z M63 57 q3 0 3 2.5 q0 2.5 -3 2.5" fill="#f4e4b0" stroke="${INK}" stroke-width="1"/>
    <circle cx="66" cy="48" r="3" fill="#2a7a3a" ${st(1)}/><path d="M68 47 l3 -1" stroke="#e8c84a" stroke-width="1.4"/>` },
  arena_3: { scene: 'dusk', draw: () => `<path d="M0 96 Q60 84 120 96 V120 H0Z" fill="#e2c88a" ${st(1.4)}/><path d="M0 104 Q30 98 60 104 T120 102" stroke="#fff" stroke-width="2" fill="none" opacity=".6"/>
    <path d="M26 98 Q22 60 32 36" fill="none" stroke="#6a4426" stroke-width="5"/><path d="M32 36 Q14 30 4 40 Q18 34 30 40 Q20 26 34 22 Q34 32 34 38 Q46 26 58 34 Q44 34 36 40 Q52 42 54 54 Q42 44 34 42Z" fill="#3a7a3a" ${st(1.4)}/>
    <path d="M70 100 L76 70 L104 78 L110 104Z" fill="#5a3a22" ${st(1.8)}/><path d="M84 74 L90 50 M90 50 L100 56" stroke="#3a2414" stroke-width="3"/><path d="M90 52 L100 58 L98 66 L90 62Z" fill="#c8b890" ${st(1)} opacity=".8"/><path d="M76 84 h28 M74 92 h32" stroke="#3a2414" stroke-width="1.4"/>` },
  arena_4: { scene: 'night', draw: () => `<path d="M0 120 V40 Q20 10 60 12 Q100 10 120 40 V120 H96 V74 Q60 44 24 74 V120Z" fill="#2a2a30" ${st(2.2)}/><path d="M24 74 Q60 44 96 74" fill="none" stroke="#141418" stroke-width="3"/>
    <path d="M30 104 h22 v14 h-22z M34 92 h16 v12 h-16z" fill="#6a4a2a" ${st(1.4)}/><path d="M30 111 h22 M34 98 h16" stroke="#3a2414" stroke-width="1"/>
    <path d="M78 96 v20" stroke="#4a2e18" stroke-width="2.4"/><path d="M72 86 h12 v12 h-12z" fill="#ffcf6a" ${st(1.4)}/><circle cx="78" cy="92" r="16" fill="#ffcf6a" opacity=".18"/>
    <path d="M60 104 Q64 96 70 104 Q74 112 66 116 Q58 116 60 104Z" fill="#3a3a6a" ${st(1)}/>` },
  arena_5: { scene: 'blood', draw: () => `<path d="M0 120 V64 h14 v-8 h12 v8 h14 v-8 h12 v8 h16 v-8 h12 v8 h14 v-8 h12 v8 h14 V120Z" fill="#6a6258" ${st(2)}/>
    <path d="M0 80 h120 M0 96 h120 M20 64 v16 M50 80 v16 M86 64 v16 M30 96 v24 M70 96 v24 M104 80 v16" stroke="#4a443c" stroke-width="1.4"/>
    ${[24, 60, 96].map(x => `<path d="M${x - 8} 74 h16 v8 h-16z" fill="#2a2a28" ${st(1.4)}/><circle cx="${x}" cy="78" r="2.5" fill="${INK}"/>`).join('')}
    <path d="M60 56 V20" stroke="#4a2e18" stroke-width="2.4"/><path d="M60 22 h24 l-6 7 l6 7 h-24z" fill="#8e1d16" ${st(1.4)}/><path d="M66 26 l4 4 l4 -4" stroke="#e3d4ae" stroke-width="1.4" fill="none"/>
    <path d="M100 44 q6 -8 2 -14 M16 40 q-4 -6 2 -12" stroke="#9a9a90" stroke-width="3" fill="none" opacity=".5"/>` },
  arena_6: { scene: 'deep', draw: () => `<path d="M0 104 Q30 96 60 104 T120 104 V120 H0Z" fill="#1a4a5a" opacity=".7"/>
    ${[[14, 120, '#e87a6a'], [32, 120, '#d85a8a'], [100, 120, '#e8a04a'], [86, 120, '#c84a6a']].map(([x, y, c]) => `<path d="M${x} ${y} q-6 -16 0 -26 q4 10 2 14 q6 -14 10 -6 q-6 8 -4 18z" fill="${c}" ${st(1.4)}/>`).join('')}
    <path d="M40 104 Q44 76 60 72 Q80 72 84 104Z" fill="#5a5a5a" ${st(2)}/>
    <path d="M60 72 Q58 60 64 56 Q72 54 72 64 Q72 70 66 74Z" fill="#a8d0b8" ${st(1.4)}/><path d="M56 70 Q48 64 52 54 Q62 48 70 52" fill="#2a6a7a" ${st(1.4)}/>
    <path d="M70 74 Q86 78 92 92 Q96 86 100 92 Q96 96 92 94 Q84 88 74 84Z" fill="#3aa08a" ${st(1.4)}/>` },
  arena_7: { scene: 'fog', draw: () => `<g opacity=".7"><path d="M12 92 L108 92 L98 108 L22 108Z" fill="#3a4a44" ${st(1.6)}/><path d="M40 92 V30 M76 92 V38" stroke="#2a3a34" stroke-width="3"/>
    <path d="M42 34 Q60 40 42 70 Z M42 34 Q30 52 42 70Z" fill="#a8c0b0" opacity=".6"/><path d="M78 42 Q94 50 78 78Z" fill="#a8c0b0" opacity=".5"/><path d="M40 30 h-14 l6 -6z" fill="#2a3a34"/></g>
    <circle cx="96" cy="26" r="10" fill="#d8f0e4" opacity=".5"/><path d="M0 100 Q30 92 60 100 T120 98 V120 H0Z" fill="#c8d8d0" opacity=".35"/><path d="M0 84 Q40 76 80 86 T120 80" stroke="#e0ece6" stroke-width="6" fill="none" opacity=".35"/>` },
  arena_8: { scene: 'storm', draw: () => `<path d="M0 104 Q30 92 60 104 T120 100 V120 H0Z" fill="#1a2a3a"/>
    <path d="M70 108 L76 44 L92 44 L98 108Z" fill="#e8e4d8" ${st(2)}/><path d="M72 64 h24 M71 82 h26 M70 98 h28" stroke="#b03a2a" stroke-width="6"/>
    <path d="M72 44 h24 v-12 h-24z" fill="#2a2a2a" ${st(1.6)}/><circle cx="84" cy="38" r="5" fill="#ffe08a"/><path d="M84 38 L4 20 L4 44Z" fill="#ffe08a" opacity=".22"/>
    <path d="M70 26 L76 26 L84 22" stroke="${INK}" stroke-width="2"/><path d="M30 0 L22 26 L30 26 L20 50 L38 20 L30 20 L36 0Z" fill="#fff6a0" ${st(1)}/>` },
  arena_9: { scene: 'deep', draw: () => `<path d="M0 90 Q30 82 60 90 T120 88 V120 H0Z" fill="#0e2a34" opacity=".8"/>
    ${[[18, 1], [48, -1], [82, 1], [104, -1]].map(([x, d]) => `<path d="M${x} 120 Q${x - 10 * d} 90 ${x + 4 * d} 70 Q${x + 16 * d} 52 ${x + 6 * d} 36 Q${x - 2 * d} 30 ${x + 2 * d} 26" fill="none" stroke="${INK}" stroke-width="11" stroke-linecap="round"/><path d="M${x} 120 Q${x - 10 * d} 90 ${x + 4 * d} 70 Q${x + 16 * d} 52 ${x + 6 * d} 36 Q${x - 2 * d} 30 ${x + 2 * d} 26" fill="none" stroke="#6a3446" stroke-width="7" stroke-linecap="round"/>${[0, 1, 2].map(k => `<circle cx="${x + (k - 1) * 2 * d + 2 * d}" cy="${92 - k * 18}" r="1.6" fill="#c49aa0"/>`).join('')}`).join('')}
    <circle cx="60" cy="100" r="9" fill="#d6b04a" opacity=".8"/><circle cx="60" cy="100" r="3.5" fill="${INK}"/>` },
  arena_10: { scene: 'night', draw: () => `<path d="M0 100 Q60 90 120 100 V120 H0Z" fill="#e8f2f8" ${st(1.4)}/>
    <path d="M34 104 V54 Q34 36 46 34 L46 22 L54 30 L60 16 L66 30 L74 22 L74 34 Q86 36 86 54 V104Z" fill="#bfe0ef" ${st(2.2)}/><path d="M42 104 V62 h36 V104" fill="#8ac0d8" ${st(1.6)}/>
    <path d="M44 70 Q60 76 76 70 L74 80 Q60 86 46 80Z" fill="#f4f8fb" ${st(1.4)}/><path d="M48 80 Q50 96 56 100 Q60 92 64 100 Q70 96 72 80" fill="#f4f8fb" ${st(1.4)}/>
    <path d="M48 26 L52 14 L56 22 L60 8 L64 22 L68 14 L72 26Z" fill="${P.gold}" ${st(1.4)}/><circle cx="60" cy="18" r="2" fill="#6ab0ff"/>
    ${[[14, 30], [104, 24], [20, 70], [100, 66], [60, 50]].map(([x, y]) => `<path d="M${x} ${y - 5} V${y + 5} M${x - 4} ${y - 2.5} L${x + 4} ${y + 2.5} M${x + 4} ${y - 2.5} L${x - 4} ${y + 2.5}" stroke="#fff" stroke-width="1.4"/>`).join('')}` },
};
Object.assign(ART, ARENA_ART);

export function vecSvg(key, { bg = true, size = 256 } = {}) {
  n++;
  const id = 'v' + n;
  const recipe = ART[key] || ART.skull;
  let body = '';
  if (bg && recipe.scene) body += scene(recipe.scene, id);
  body += recipe.draw(id);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" width="${size}" height="${size}">${body}</svg>`;
}

// ---- Set «Mapas y Botines» ----
const PROPS4 = {
  map: `<path d="M74 98 L112 92 L116 118 L78 122Z" fill="#e8d8a8" ${st(1.6)}/><path d="M74 98 q-4 4 0 8 M112 92 q4 4 0 8" fill="none" ${st(1.4)}/><path d="M82 108 q8 -6 14 0 t14 -2" fill="none" stroke="#8a6a3a" stroke-width="1.2" stroke-dasharray="2 2"/><path d="M104 102 l6 6 M110 102 l-6 6" stroke="#b03a2e" stroke-width="2"/>`,
  cards: `<g transform="translate(96 102)">${[-30, -12, 6, 24].map((r, i) => `<g transform="rotate(${r})"><rect x="-7" y="-22" width="14" height="20" rx="2" fill="${i === 3 ? '#f2e8d0' : '#e8dcc0'}" ${st(1.2)}/><path d="M-3 -16 l3 -3 l3 3 l-3 3z" fill="${i % 2 ? '#b03a2e' : INK}"/></g>`).join('')}</g>`,
  book: `<path d="M70 104 L94 98 L118 104 L118 120 L94 114 L70 120Z" fill="#e8dcc0" ${st(1.6)}/><path d="M94 98 V114" ${st(1.4)}/><path d="M74 108 l16 -4 M74 112 l16 -4 M98 104 l16 4 M98 108 l16 4" stroke="#7a6a4a" stroke-width=".9"/><path d="M106 96 L118 70" stroke="${INK}" stroke-width="3.2" stroke-linecap="round"/><path d="M118 70 Q124 76 116 84 L108 92Z" fill="#f2f0e8" ${st(1.2)}/>`,
  orb: `<circle cx="96" cy="100" r="17" fill="#c8a0f0" opacity=".2"/><circle cx="96" cy="100" r="12" fill="#8a6ac8" ${st(1.8)}/><circle cx="92" cy="96" r="4" fill="#f0e0ff" opacity=".7"/><path d="M84 114 h24 l-4 6 h-16z" fill="${P.gold}" ${st(1.4)}/>`,
  ledger: `<path d="M74 92 h30 v28 h-30z" fill="#6a2a1a" ${st(1.8)}/><path d="M78 92 v28" stroke="#3a1a10" stroke-width="2"/><rect x="84" y="98" width="16" height="8" fill="${P.gold}" ${st(1)}/><path d="M104 104 h8 a4 4 0 1 1 0 8 h-8" fill="none" stroke="${P.brass}" stroke-width="3"/><path d="M112 112 v6 h4" fill="none" stroke="${P.brass}" stroke-width="2.4"/>`,
  helmet: `<circle cx="98" cy="102" r="15" fill="${P.brass}" ${st(2)}/><circle cx="98" cy="102" r="7" fill="#7ab0c8" ${st(1.6)}/><path d="M94 98 q3 -2 6 0" stroke="#e0f4ff" stroke-width="1.4" fill="none"/>${[[84, 102], [112, 102], [98, 88]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2.4" fill="${P.brass}" ${st(1)}/>`).join('')}<circle cx="22" cy="40" r="4" fill="#a8e0f0" opacity=".5"/><circle cx="28" cy="28" r="2.5" fill="#a8e0f0" opacity=".45"/>`,
  crowbar: `<path d="M90 120 L112 52 Q114 44 106 44" fill="none" stroke="${INK}" stroke-width="7" stroke-linecap="round"/><path d="M90 120 L112 52 Q114 44 106 44" fill="none" stroke="${P.steel}" stroke-width="4" stroke-linecap="round"/>`,
  relic: `<path d="M86 120 Q78 106 86 94 L86 88 L102 88 L102 94 Q110 106 102 120Z" fill="#c07a4a" ${st(1.8)}/><path d="M84 88 h20" ${st(2.4)}/><path d="M84 104 h20" stroke="#7a3a1a" stroke-width="2"/><path d="M106 80 L116 70" stroke="#6a4a2a" stroke-width="3" stroke-linecap="round"/><path d="M116 70 l4 -6 l2 2 l-4 6z" fill="#d8c8a0" ${st(1)}/>`,
  letters: `<path d="M20 96 L44 92 L46 118 L22 120Z" fill="#8a5a32" ${st(1.6)}/><path d="M24 92 L32 80 L44 88" fill="#e8dcc0" ${st(1.2)}/><path d="M86 100 h24 v16 h-24z" fill="#f2e8d0" ${st(1.4)}/><path d="M86 100 l12 9 l12 -9" fill="none" ${st(1.2)}/><circle cx="98" cy="110" r="2.4" fill="#b03a2e"/>`,
  seaweed: `<path d="M18 120 q-6 -14 2 -26 q6 -10 -2 -22 M104 120 q8 -16 -2 -28 q-6 -10 2 -20" fill="none" stroke="#2a7a4a" stroke-width="3.4" stroke-linecap="round"/><circle cx="30" cy="60" r="3" fill="#a8f0d0" opacity=".45"/><circle cx="92" cy="40" r="2.4" fill="#a8f0d0" opacity=".45"/>`,
};
const ART4 = {
  errandboy:    { scene: 'dusk',  draw: id => brute({ skin: '#d8a882', coat: '#7a4a2a', shirt: '#e0d0a8', hat: 'cap', hatC: '#3a5a7a', hair: true, hairC: '#8a4a1a', mouth: 'smirk', brow: 'scowl', face: 'gaunt', nose: 'crooked', strap: true }, id) + PROPS4.letters },
  gossipbird:   { scene: 'fog',   draw: () => SUBJ.parrot() + `<path d="M78 46 h14 v10 h-14z" fill="#f2e8d0" ${st(1.2)} transform="rotate(-12 85 51)"/><path d="M80 48 h8 M80 51 h6" stroke="${INK}" stroke-width=".8" transform="rotate(-12 85 51)"/>` },
  bottleman:    { scene: 'deep',  draw: id => brute({ skin: '#c89a78', coat: '#2a4a5a', shirt: '#d8c9a2', hat: 'bandana', hatC: '#e8d8a0', hair: true, hairC: '#3a2414', mouth: 'smirk', brow: 'scowl', face: 'gaunt', nose: 'beak', earring: true, stubble: true, beard: 'stubble' }, id) + PROPS.bottle },
  cardsharp:    { scene: 'night', draw: id => brute({ skin: '#c8a080', coat: '#4a1a2a', shirt: '#e8e0d0', hat: 'tricorn', hatC: '#1a1a2a', emblem: false, longHair: true, hairC: '#1a1414', mouth: 'smirk', goldTooth: true, brow: 'scowl', eye: '#8a3a4a', face: 'gaunt', nose: 'beak', chain: true, beard: 'goatee', beardC: '#1a1414' }, id) + PROPS4.cards },
  lookout:      { scene: 'storm', draw: id => brute({ fem: true, skin: '#c89a78', coat: '#5a6a3a', shirt: '#d8c9a2', hat: 'bandana', hatC: '#c8301e', longHair: true, hairC: '#d8a040', mouth: 'grim', brow: 'scowl', face: 'gaunt', nose: 'crooked', earring: true }, id) + PROPS.spyglass },
  cartographer: { scene: 'dusk',  draw: id => brute({ fem: true, skin: '#a87452', coat: '#2a4a3a', shirt: '#e0d0a8', hat: 'tricorn', hatC: '#3a2a1a', emblem: false, longHair: true, hairC: '#1a1010', mouth: 'smirk', brow: 'scowl', eye: '#5a8a6a', face: 'gaunt', nose: 'beak', chain: true, earring: true }, id) + PROPS4.map },
  scribe:       { scene: 'ember', draw: id => brute({ skin: '#e0c4a8', coat: '#3a3a4a', shirt: '#e8e0d0', hat: false, bald: true, beard: 'long', beardC: '#c8c8c0', mouth: 'grim', brow: 'scowl', face: 'gaunt', nose: 'beak', old: true, monocle: true }, id) + PROPS4.book },
  wrecker:      { scene: 'storm', draw: id => brute({ skin: '#9a6a48', coat: '#4a3a2a', shirt: false, hat: 'skullcap', hatC: '#2a2a2a', mouth: 'roar', brow: 'mad', face: 'brute', nose: 'broken', scars: ['brow', 'cheek'], tattoo: true, beard: 'full', beardC: '#3a2414' }, id) + PROPS4.crowbar + PROPS3.coins },
  fortune:      { scene: 'night', draw: id => brute({ fem: true, skin: '#c8a888', coat: '#4a2a5a', shirt: '#e0c870', hat: 'bandana', hatC: '#7a2a6a', longHair: true, hairC: '#2a1a2a', mouth: 'smirk', brow: 'scowl', eye: '#b088e0', face: 'gaunt', nose: 'beak', earring: true, chain: true, old: true }, id) + PROPS4.orb },
  quartermaster:{ scene: 'dusk',  draw: id => brute({ skin: '#b8865e', coat: '#2a3448', shirt: '#e0d0a8', hat: 'bicorne', hatC: '#22283a', beard: 'full', beardC: '#7a5a3a', mouth: 'grim', brow: 'scowl', face: 'wide', nose: 'crooked', epaulettes: true, chain: true }, id) + PROPS4.ledger },
  diver:        { scene: 'deep',  draw: id => brute({ skin: '#b8865e', coat: '#5a5a4a', shirt: '#8a8a7a', hat: 'skullcap', hatC: '#5a5a4a', mouth: 'grim', brow: 'scowl', face: 'wide', nose: 'broken', stubble: true, beard: 'stubble', strap: true }, id) + PROPS4.helmet },
  gravedigger:  { scene: 'fog',   draw: id => brute({ fem: true, skin: '#d0c0b0', coat: '#2a2a2a', shirt: '#5a5a5a', hat: 'hood', hatC: '#1a1a1a', longHair: true, hairC: '#e8e4d8', mouth: 'grim', brow: 'scowl', eye: '#7a8a7a', face: 'gaunt', nose: 'beak', old: true }, id) + PROPS2.shovel + PROPS.lantern.replace(/translate\([^)]*\)/, '').replace('<path d="M98 64', '<path d="M18 64').replace(/M92 64/, 'M12 64').replace(/x="93"/, 'x="13"').replace(/cx="98"/, 'cx="18"') },
  drownwitch:   { scene: 'deep',  draw: id => brute({ fem: true, skin: '#9ab8b0', coat: '#1a3a3a', shirt: '#4a7a7a', hat: false, longHair: true, hairC: '#2a5a4a', mouth: 'sneer', brow: 'mad', eye: '#a8f0e8', face: 'gaunt', nose: 'beak', sick: true, chain: true, rim: '#7ae0d0' }, id) + PROPS3.whirl + PROPS4.seaweed },
  archaeologist:{ scene: 'ember', draw: id => brute({ fem: true, skin: '#c48a6a', coat: '#8a7a5a', shirt: '#e8e0c8', hat: 'cap', hatC: '#a89a6a', longHair: true, hairC: '#6a3a1a', mouth: 'smirk', brow: 'scowl', face: 'gaunt', nose: 'crooked', strap: true, monocle: true }, id) + PROPS4.relic },
  sunkenadmiral:{ scene: 'deep',  draw: id => `<circle cx="60" cy="60" r="54" fill="#7ad0b0" opacity=".1"/>` + brute({ skin: '#8aa898', coat: '#1a2a3a', shirt: '#4a6a5a', hat: 'bicorne', hatC: '#1a2a2a', beard: 'full', beardC: '#3a6a4a', mouth: 'grim', brow: 'angry', eye: '#a8f0d0', face: 'brute', nose: 'broken', epaulettes: true, chain: true, sick: true, old: true, rim: '#a8f0d0' }, id) + PROPS4.seaweed + PROPS.cutlass },
};
Object.assign(ART, ART4);

// El auténtico Capitán BarbaYeti (carta legendaria y su forma espectral)
const BY_NORMAL = {"skin": "#e2b690", "face": "gaunt", "mouth": "sneer", "eye": "#3a5a3a", "hairC": "#e8e4d8", "beardC": "#e8e4d8", "browC": "#e8e4d8", "bald": false, "hair": true, "longHair": false, "beard": "long", "stubble": false, "beardSize": "grande", "coat": "#5a1a4a", "shirt": "#e8d8a8", "strap": false, "chain": true, "epaulettes": true, "blood": false, "stripes": false, "royal": true, "hat": "tricorn", "hatC": "#1d1614", "patch": true, "deadEye": false, "monocle": false, "hook": "garfio_oro", "earring": true, "scars": ["cheek"], "tattoo": false, "goldTooth": true, "pipe": true, "parrot": false, "ghost": false, "brow": "scowl", "nose": "crooked"};
const BY_GHOST = {"skin": "#9fd0b8", "face": "gaunt", "mouth": "sneer", "eye": "#a8f0d0", "hairC": "#e8e4d8", "beardC": "#e8e4d8", "browC": "#e8e4d8", "bald": false, "hair": true, "longHair": false, "beard": "long", "stubble": false, "beardSize": "grande", "coat": "#5a1a4a", "shirt": "#e8d8a8", "strap": false, "chain": true, "epaulettes": true, "blood": false, "stripes": false, "royal": true, "hat": "tricorn", "hatC": "#1d1614", "patch": true, "deadEye": false, "monocle": false, "hook": "garfio_oro", "earring": true, "scars": ["cheek"], "tattoo": false, "goldTooth": true, "pipe": true, "parrot": false, "ghost": true, "brow": "scowl", "nose": "crooked", "sick": false, "rim": "#a8f0d0"};
Object.assign(ART, {
  barbayeti: { scene: 'dusk', draw: id => pirateFigure(BY_NORMAL, id) },
  barbayeti_ghost: { scene: 'night', draw: id => pirateFigure(BY_GHOST, id) },
});

export const VEC_KEYS = Object.keys(ART);

