// Acceso a PostgreSQL. La cadena de conexión llega por la variable de
// entorno DATABASE_URL (nunca escrita en el código).
import pg from 'pg';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));

export function createDb(connectionString = process.env.DATABASE_URL) {
  if (!connectionString) throw new Error('Falta la variable de entorno DATABASE_URL.');
  // La contraseña puede ir aparte (DATABASE_PASSWORD) para no tener que editar la dirección a mano.
  if (process.env.DATABASE_PASSWORD) {
    const u = new URL(connectionString);
    u.password = encodeURIComponent(process.env.DATABASE_PASSWORD);
    connectionString = u.toString();
  }
  const needsSsl = process.env.DATABASE_SSL === 'true' || /supabase\.(co|com)|render\.com|neon\.tech/.test(connectionString);
  const pool = new pg.Pool({
    connectionString,
    max: Number(process.env.DATABASE_POOL_MAX || 8),
    ssl: needsSsl ? { rejectUnauthorized: false } : undefined,
  });
  pool.on('error', err => console.error('[db] error en conexión inactiva:', err.message));

  const db = {
    pool,
    query: (text, params) => pool.query(text, params),
    async one(text, params) { const r = await pool.query(text, params); return r.rows[0] || null; },
    async many(text, params) { const r = await pool.query(text, params); return r.rows; },
    // Transacción: fn recibe un cliente con query/one/many.
    async tx(fn) {
      const client = await pool.connect();
      const c = {
        query: (t, p) => client.query(t, p),
        one: async (t, p) => (await client.query(t, p)).rows[0] || null,
        many: async (t, p) => (await client.query(t, p)).rows,
      };
      try {
        await client.query('BEGIN');
        const out = await fn(c);
        await client.query('COMMIT');
        return out;
      } catch (e) {
        await client.query('ROLLBACK').catch(() => {});
        throw e;
      } finally {
        client.release();
      }
    },
    async migrate() {
      const sql = readFileSync(join(here, 'schema.sql'), 'utf8');
      await pool.query(sql);
    },
    close: () => pool.end(),
  };
  return db;
}
