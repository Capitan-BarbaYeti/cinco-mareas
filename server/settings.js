// Ajustes globales guardados en la base de datos, con copia en memoria.
// - announcement: { text, until } anuncio para todos los jugadores
// - maintenance:  { on, message } bloquea partidas nuevas (no a los administradores)
const cache = new Map();
let loaded = false;

export async function loadSettings(db) {
  const rows = await db.many('SELECT key, value FROM settings');
  cache.clear();
  for (const r of rows) cache.set(r.key, r.value);
  loaded = true;
}
export function getSetting(key, fallback = null) { return cache.has(key) ? cache.get(key) : fallback; }
export async function setSetting(db, key, value) {
  if (value === null) { await db.query('DELETE FROM settings WHERE key = $1', [key]); cache.delete(key); return; }
  await db.query(`INSERT INTO settings (key, value, updated_at) VALUES ($1, $2, now())
    ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = now()`, [key, JSON.stringify(value)]);
  cache.set(key, value);
}
export function announcement() {
  const a = getSetting('announcement');
  if (!a || !a.text) return null;
  if (a.until && new Date(a.until) < new Date()) return null;
  return a;
}
export function maintenance() {
  const m = getSetting('maintenance');
  return m && m.on ? m : null;
}
export const settingsLoaded = () => loaded;
