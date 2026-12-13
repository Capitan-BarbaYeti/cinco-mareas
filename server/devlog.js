// Guarda en memoria los últimos errores y avisos del servidor para verlos
// desde el panel de administrador (sin tener que entrar en Render).
const MAX = 200;
const entries = [];
export const startedAt = Date.now();
function push(level, args) {
  const text = args.map(a => a instanceof Error ? (a.stack || a.message) : typeof a === 'object' ? safe(a) : String(a)).join(' ');
  entries.push({ t: new Date().toISOString(), level, text: text.slice(0, 2000) });
  if (entries.length > MAX) entries.shift();
}
function safe(o) { try { return JSON.stringify(o); } catch { return String(o); } }
let installed = false;
export function installDevLog() {
  if (installed) return;
  installed = true;
  for (const level of ['error', 'warn']) {
    const orig = console[level].bind(console);
    console[level] = (...args) => { push(level, args); orig(...args); };
  }
  process.on('unhandledRejection', e => push('error', ['Promesa sin capturar:', e]));
}
export const devLogEntries = () => [...entries].reverse();
export function clearDevLog() { entries.length = 0; }
