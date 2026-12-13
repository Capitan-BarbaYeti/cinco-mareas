// Herramienta de administración por consola (usa DATABASE_URL).
//   node scripts/admin.js eventos
//   node scripts/admin.js crear-evento "Fin de semana pirata" 2 3 "Doble de doblones"   (nombre, multiplicador, días, descripción)
//   node scripts/admin.js borrar-evento 4
//   node scripts/admin.js temporadas
//   node scripts/admin.js cerrar-temporada        (termina la actual; la siguiente se crea sola al instante)
//   node scripts/admin.js dar-doblones NombrePirata 500
import { createDb } from '../server/db.js';
import { currentSeason } from '../server/services/seasons.js';

const [cmd, ...args] = process.argv.slice(2);
const db = createDb();
await db.migrate();
try {
  switch (cmd) {
    case 'eventos':
      console.table(await db.many('SELECT id, name, multiplier::float, starts_at, ends_at FROM game_events ORDER BY id DESC LIMIT 20'));
      break;
    case 'crear-evento': {
      const [name, mult, days, desc = ''] = args;
      if (!name || !(Number(mult) > 0) || !(Number(days) > 0)) throw new Error('Uso: crear-evento "Nombre" multiplicador días ["descripción"]');
      const r = await db.one(`INSERT INTO game_events (name, description, multiplier, starts_at, ends_at)
        VALUES ($1, $2, $3, now(), now() + ($4 || ' days')::interval) RETURNING id`, [name, desc, Number(mult), String(Number(days))]);
      console.log('Evento creado con id', r.id);
      break;
    }
    case 'borrar-evento':
      await db.query('DELETE FROM game_events WHERE id = $1', [Number(args[0])]);
      console.log('Evento borrado.');
      break;
    case 'temporadas':
      console.table(await db.many('SELECT id, name, starts_at, ends_at FROM seasons ORDER BY id DESC'));
      break;
    case 'cerrar-temporada': {
      const s = await currentSeason(db);
      await db.query('UPDATE seasons SET ends_at = now() WHERE id = $1', [s.id]);
      const n = await currentSeason(db);
      console.log(`"${s.name}" cerrada. Nueva temporada: "${n.name}" hasta ${n.ends_at.toISOString()}. Cartas y doblones intactos.`);
      break;
    }
    case 'dar-doblones': {
      const [name, amount] = args;
      const u = await db.one('UPDATE users SET coins = coins + $2 WHERE username_lc = $1 RETURNING id, coins', [String(name).toLowerCase(), Number(amount)]);
      if (!u) throw new Error('No existe ese pirata.');
      await db.query(`INSERT INTO ledger (user_id, amount, reason) VALUES ($1, $2, 'admin')`, [u.id, Number(amount)]);
      console.log('Saldo nuevo:', u.coins);
      break;
    }
    default:
      console.log('Comandos: eventos | crear-evento | borrar-evento | temporadas | cerrar-temporada | dar-doblones');
  }
} catch (e) { console.error('Error:', e.message); process.exitCode = 1; }
finally { await db.close(); }
