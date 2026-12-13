// Ilustraciones originales en SVG (vectoriales, ligeras y sin derechos de terceros).
// Cada clave devuelve el contenido interior de un <svg viewBox="0 0 100 100">.
const INK = '#1c130c';
const S = `stroke="${INK}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"`;

const hat = (x = 50, y = 30, c = '#1f1a17') =>
  `<path d="M${x - 30} ${y + 6} Q${x} ${y - 22} ${x + 30} ${y + 6} Q${x} ${y - 2} ${x - 30} ${y + 6}Z" fill="${c}" ${S}/>
   <path d="M${x - 8} ${y - 4} l4 4 l4 -4 l4 4" stroke="#e9dcc0" stroke-width="2" fill="none"/>`;
const face = (x = 50, y = 50, skin = '#e0b48a') =>
  `<circle cx="${x}" cy="${y}" r="20" fill="${skin}" ${S}/>`;
const eyes = (x = 50, y = 48) =>
  `<circle cx="${x - 7}" cy="${y}" r="2.6" fill="${INK}"/><circle cx="${x + 7}" cy="${y}" r="2.6" fill="${INK}"/>`;

const ART = {
  cutlass: () => `${face(46, 52)}${hat(46, 34, '#7a2b20')}${eyes(46, 52)}
    <path d="M38 62 q8 6 16 0" fill="none" ${S}/>
    <path d="M70 26 Q88 44 74 78" fill="none" stroke="#cfd6dc" stroke-width="7" stroke-linecap="round"/>
    <path d="M70 26 Q88 44 74 78" fill="none" ${S} stroke-width="2"/>
    <rect x="66" y="76" width="16" height="6" rx="2" fill="#c9a227" ${S}/>`,
  parrot: () => `<path d="M40 85 Q30 60 42 38 Q52 20 66 30 Q76 40 66 56 Q60 70 62 88Z" fill="#2f9e44" ${S}/>
    <path d="M62 30 Q80 30 78 44 Q72 40 66 42Z" fill="#f2b632" ${S}/>
    <circle cx="58" cy="36" r="4" fill="#fff" ${S} stroke-width="2"/><circle cx="59" cy="36" r="1.6" fill="${INK}"/>
    <path d="M42 50 Q28 58 34 76" fill="#d9342b" ${S}/><path d="M20 90 h60" ${S}/>`,
  monkey: () => `<circle cx="50" cy="52" r="24" fill="#8a5a33" ${S}/><circle cx="26" cy="48" r="8" fill="#8a5a33" ${S}/><circle cx="74" cy="48" r="8" fill="#8a5a33" ${S}/>
    <ellipse cx="50" cy="60" rx="15" ry="12" fill="#e6c39b" ${S}/>${eyes(50, 48)}<path d="M44 64 q6 4 12 0" fill="none" ${S}/>
    <circle cx="80" cy="76" r="9" fill="#f2c94c" ${S}/><path d="M77 74 l6 4" stroke="#fff" stroke-width="2"/>`,
  sailor: () => `${face(50, 50)}<rect x="28" y="26" width="44" height="12" rx="4" fill="#2a4d8f" ${S}/>${eyes(50, 50)}
    <path d="M43 60 q7 5 14 0" fill="none" ${S}/><path d="M26 92 Q30 72 50 72 Q70 72 74 92Z" fill="#f4f1e8" ${S}/>
    <path d="M30 80 h40 M29 86 h42" stroke="#2a4d8f" stroke-width="4"/>`,
  cannon: () => `<rect x="18" y="40" width="56" height="22" rx="10" transform="rotate(-18 46 51)" fill="#3b3f45" ${S}/>
    <circle cx="74" cy="38" r="6" fill="#111" ${S}/><circle cx="36" cy="70" r="14" fill="#8a5a33" ${S}/><circle cx="36" cy="70" r="4" fill="${INK}"/>
    <circle cx="84" cy="26" r="7" fill="#f2994a" opacity=".9"/><circle cx="90" cy="18" r="4" fill="#f2c94c"/>`,
  eyepatch: () => `${face(50, 52, '#d6a47c')}${hat(50, 34)}<path d="M30 42 L72 58" ${S}/><ellipse cx="42" cy="50" rx="7" ry="6" fill="${INK}"/>
    <circle cx="58" cy="50" r="2.6" fill="${INK}"/><path d="M42 64 q8 -4 16 2" fill="none" ${S}/><path d="M34 66 q16 16 32 0 q-16 26 -32 0Z" fill="#5a3a22" ${S}/>`,
  ladle: () => `${face(46, 54)}<path d="M28 38 Q26 18 46 22 Q66 18 64 38Z" fill="#fff" ${S}/>${eyes(46, 54)}
    <path d="M38 64 q8 6 16 0" fill="none" ${S}/><path d="M74 20 L74 64" stroke="#8a5a33" stroke-width="6" stroke-linecap="round"/>
    <ellipse cx="74" cy="70" rx="10" ry="8" fill="#b8bec4" ${S}/>`,
  crab: () => `<ellipse cx="50" cy="60" rx="26" ry="18" fill="#d9480f" ${S}/><path d="M28 54 L14 40 M72 54 L86 40" ${S}/>
    <path d="M8 34 q6 -12 14 -2 q-6 4 -2 8Z M92 34 q-6 -12 -14 -2 q6 4 2 8Z" fill="#d9480f" ${S}/>
    <path d="M30 70 l-10 10 M38 74 l-6 12 M70 70 l10 10 M62 74 l6 12" ${S}/>
    <circle cx="42" cy="46" r="4" fill="#fff" ${S} stroke-width="2"/><circle cx="58" cy="46" r="4" fill="#fff" ${S} stroke-width="2"/>
    <path d="M30 58 h40" stroke="#ffd8a8" stroke-width="3"/>`,
  bandage: () => `${face(50, 50, '#c68d63')}<path d="M28 40 Q50 24 72 40 L72 34 Q50 16 28 34Z" fill="#fff" ${S}/>
    <path d="M47 27 h6 v-6 h4 v6 h6" stroke="#c92a2a" stroke-width="3" fill="none"/>${eyes(50, 50)}
    <path d="M44 61 q6 4 12 0" fill="none" ${S}/><path d="M74 66 l12 -12 M78 72 l12 -12" stroke="#cfd6dc" stroke-width="4"/>`,
  whistle: () => `${face(50, 50, '#b97a52')}${hat(50, 32, '#2b2b2b')}<path d="M38 46 l8 2 M62 46 l-8 2" ${S}/>${eyes(50, 52)}
    <path d="M36 62 q14 -6 28 0" fill="#5a5a5a" ${S}/><rect x="60" y="64" width="20" height="8" rx="4" fill="#c9a227" ${S}/>`,
  harpoon: () => `${face(40, 56, '#e7c09a')}<path d="M20 50 Q40 26 60 50" fill="#4a6c8c" ${S}/>${eyes(40, 56)}
    <path d="M30 70 q10 8 20 0 q-10 16 -20 0Z" fill="#c29b62" ${S}/><path d="M64 88 L88 12" stroke="#8a5a33" stroke-width="5"/>
    <path d="M88 12 l-10 6 l6 2 l-2 8 Z" fill="#cfd6dc" ${S}/>`,
  barrel: () => `<path d="M30 20 Q22 50 30 82 L70 82 Q78 50 70 20Z" fill="#9c6b3c" ${S}/>
    <path d="M27 36 h46 M26 66 h48" stroke="#4b4f54" stroke-width="5"/><path d="M45 52 h10" ${S}/>
    <path d="M50 20 Q56 10 66 12" fill="none" ${S}/><circle cx="68" cy="11" r="5" fill="#f2994a"/>
    <text x="50" y="58" text-anchor="middle" font-size="12" font-weight="700" fill="${INK}">XXX</text>`,
  fog: () => `<path d="M8 60 Q20 50 34 58 Q48 46 62 56 Q78 46 92 58 L92 70 L8 70Z" fill="#cfd8dc" opacity=".9"/>
    ${face(50, 42, '#d8b08c')}<path d="M26 34 Q50 4 74 34 Q50 24 26 34Z" fill="#3d2b4a" ${S}/>
    <path d="M40 40 h8 M54 40 h8" ${S}/><path d="M44 52 q6 3 12 0" fill="none" ${S}/>
    <path d="M10 78 Q30 68 50 78 Q70 88 90 76" fill="none" stroke="#cfd8dc" stroke-width="6"/>`,
  siren: () => `<path d="M30 40 Q20 70 40 88 Q50 70 60 88 Q80 70 70 40Z" fill="#12b886" ${S}/>
    ${face(50, 34, '#f1c7a5')}<path d="M30 30 Q28 70 22 74 M70 30 Q72 70 78 74" stroke="#e8590c" stroke-width="6" fill="none"/>
    <path d="M30 24 Q50 4 70 24" fill="#e8590c" ${S}/>${eyes(50, 34)}<path d="M45 42 q5 3 10 0" fill="none" ${S}/>
    <path d="M44 60 l6 -4 l6 4" stroke="#c3fae8" stroke-width="2" fill="none"/>`,
  kraken: () => `<path d="M28 50 Q28 18 50 18 Q72 18 72 50 Z" fill="#9c36b5" ${S}/>
    <path d="M30 50 Q16 70 24 86 M42 52 Q36 76 44 90 M58 52 Q64 76 56 90 M70 50 Q84 70 76 86" stroke="#9c36b5" stroke-width="8" fill="none" stroke-linecap="round"/>
    <circle cx="42" cy="38" r="6" fill="#fff" ${S} stroke-width="2"/><circle cx="58" cy="38" r="6" fill="#fff" ${S} stroke-width="2"/>
    <circle cx="43" cy="39" r="2.4" fill="${INK}"/><circle cx="59" cy="39" r="2.4" fill="${INK}"/>`,
  storm: () => `${face(50, 54, '#e3b98f')}${hat(50, 36, '#1b2a4a')}${eyes(50, 54)}<path d="M42 66 q8 4 16 0" fill="none" ${S}/>
    <path d="M14 22 Q20 10 32 16 Q40 6 50 14 L50 22 Z" fill="#868e96"/><path d="M70 10 L60 32 L70 30 L62 50" stroke="#ffd43b" stroke-width="4" fill="none"/>
    <path d="M28 76 Q50 96 72 76" fill="#1b2a4a" ${S}/>`,
  ghostship: () => `<path d="M14 66 L86 66 L76 82 L24 82Z" fill="#5c7080" ${S} opacity=".95"/>
    <path d="M50 66 V14" ${S}/><path d="M50 18 Q74 30 50 44Z M50 46 Q70 54 50 62Z" fill="#d0ebff" ${S} opacity=".85"/>
    <path d="M50 20 Q30 30 50 42Z" fill="#d0ebff" ${S} opacity=".7"/><circle cx="30" cy="74" r="2.5" fill="#a5d8ff"/><circle cx="44" cy="74" r="2.5" fill="#a5d8ff"/><circle cx="58" cy="74" r="2.5" fill="#a5d8ff"/>
    <path d="M6 88 Q26 80 46 88 Q66 96 94 86" fill="none" stroke="#a5d8ff" stroke-width="3"/>`,
  leviathan: () => `<path d="M6 70 Q20 40 40 56 Q56 70 70 48 Q80 32 94 40 Q86 56 74 64 Q56 84 36 72 Q20 62 6 70Z" fill="#1864ab" ${S}/>
    <circle cx="84" cy="42" r="3" fill="#ffd43b"/><path d="M40 56 l4 -8 l4 8 M54 62 l4 -8 l4 6" fill="#74c0fc" ${S} stroke-width="2"/>
    <path d="M18 84 q4 -6 8 0 q4 6 8 0 M60 86 q4 -6 8 0 q4 6 8 0" fill="none" stroke="#a5d8ff" stroke-width="3"/>
    <text x="74" y="24" font-size="12" fill="#fff" font-weight="700">z z</text>`,
  hero_iron: () => `${face(50, 46, '#dcae86')}${hat(50, 28)}${eyes(50, 44)}<path d="M28 52 Q50 98 72 52 Q50 64 28 52Z" fill="#8d99a6" ${S}/>
    <path d="M40 62 v14 M50 64 v18 M60 62 v14" stroke="#5c6670" stroke-width="2"/>`,
  hero_red: () => `${face(50, 48, '#f0c39d')}<path d="M24 36 Q50 4 76 36 Q50 26 24 36Z" fill="#b8322a" ${S}/>
    <path d="M28 40 Q20 80 30 90 M72 40 Q80 80 70 90" stroke="#7a1f19" stroke-width="7" fill="none"/>${eyes(50, 48)}
    <path d="M44 58 q6 4 12 0" fill="none" ${S}/><circle cx="72" cy="20" r="5" fill="#fff" ${S} stroke-width="2"/>`,
  hero_anchor: () => `${face(46, 48, '#c99a72')}<path d="M26 40 Q46 20 66 40" fill="#2f6f73" ${S}/>${eyes(46, 48)}
    <path d="M32 58 Q46 82 60 58Z" fill="#f1f3f5" ${S}/><path d="M80 18 V80 M68 30 H92 M64 70 Q80 92 96 70" stroke="#495057" stroke-width="6" fill="none" stroke-linecap="round"/>`,
  hero_compass: () => `${face(50, 46, '#e9c2a0')}<path d="M24 34 Q50 10 76 34 L80 40 L20 40Z" fill="#6741d9" ${S}/>
    <path d="M28 40 Q18 70 26 80 M72 40 Q82 70 74 80" stroke="#c9a227" stroke-width="6" fill="none"/>${eyes(50, 48)}
    <circle cx="50" cy="80" r="11" fill="#f8f0d8" ${S}/><path d="M50 72 l3 8 l-3 8 l-3 -8Z" fill="#c92a2a"/>`,
  skull: () => `<path d="M26 46 Q26 18 50 18 Q74 18 74 46 Q74 60 64 64 L64 76 L36 76 L36 64 Q26 60 26 46Z" fill="#f1ecdf" ${S}/>
    <circle cx="40" cy="46" r="7" fill="${INK}"/><circle cx="60" cy="46" r="7" fill="${INK}"/><path d="M50 54 l-4 8 h8Z" fill="${INK}"/>
    <path d="M42 70 v6 M50 70 v6 M58 70 v6" ${S} stroke-width="2"/><path d="M16 86 L84 92 M84 86 L16 92" stroke="#f1ecdf" stroke-width="6" stroke-linecap="round"/>`,
  anchor: () => `<circle cx="50" cy="20" r="8" fill="none" stroke="#c9a227" stroke-width="6"/><path d="M50 28 V84 M34 40 H66 M20 62 Q30 88 50 86 Q70 88 80 62" stroke="#c9a227" stroke-width="7" fill="none" stroke-linecap="round"/>`,
  compass: () => `<circle cx="50" cy="50" r="34" fill="#f8f0d8" ${S}/><circle cx="50" cy="50" r="26" fill="none" stroke="#c9a227" stroke-width="2"/>
    <path d="M50 20 l7 30 l-7 30 l-7 -30Z" fill="#c92a2a" ${S} stroke-width="2"/><path d="M20 50 l30 -6 l30 6 l-30 6Z" fill="#495057" opacity=".7"/>`,
  ship: () => `<path d="M14 62 L86 62 L76 80 L24 80Z" fill="#8a5a33" ${S}/><path d="M50 62 V12" ${S}/>
    <path d="M50 16 Q76 28 50 40Z M50 42 Q72 50 50 58Z" fill="#f4f1e8" ${S}/><path d="M50 12 h16 l-4 5 l4 5 h-16" fill="#1f1a17"/>
    <path d="M6 88 Q26 80 46 88 Q66 96 94 86" fill="none" stroke="#74c0fc" stroke-width="4"/>`,
  chest: () => `<rect x="18" y="44" width="64" height="38" rx="4" fill="#9c6b3c" ${S}/><path d="M18 44 Q50 14 82 44Z" fill="#b07a45" ${S}/>
    <path d="M18 56 H82" stroke="#c9a227" stroke-width="5"/><rect x="44" y="50" width="12" height="16" rx="2" fill="#c9a227" ${S}/>
    <circle cx="34" cy="34" r="4" fill="#ffd43b"/><circle cx="62" cy="30" r="4" fill="#ffd43b"/>`,
  hook: () => `<rect x="38" y="62" width="24" height="26" rx="6" fill="#7a2b20" ${S}/><path d="M50 62 V36 Q50 14 34 16 Q22 18 24 32" stroke="#cfd6dc" stroke-width="7" fill="none" stroke-linecap="round"/>`,
};

const BG = {
  comun: ['#3a6e8f', '#204a63'], rara: ['#2f7d5b', '#1a4d38'], epica: ['#7046a8', '#3e2466'], legendaria: ['#c08a1e', '#6e4a0a'],
};

export function artSvg(key, rarity = 'comun', { bg = true } = {}) {
  const draw = ART[key] || ART.skull;
  const [a, b] = BG[rarity] || BG.comun;
  const id = 'g' + Math.random().toString(36).slice(2, 8);
  const back = bg ? `<defs><radialGradient id="${id}" cx="50%" cy="35%" r="75%"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></radialGradient></defs>
    <rect width="100" height="100" fill="url(#${id})"/><path d="M0 84 Q25 76 50 84 Q75 92 100 82 V100 H0Z" fill="#000" opacity=".18"/>` : '';
  return `<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">${back}${draw()}</svg>`;
}
