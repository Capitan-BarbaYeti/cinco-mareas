// Cambios de datos de una sola vez. Cada uno se marca en la tabla settings
// para que nunca se repita, aunque el servidor se reinicie.
import { DRAW_GIFT } from '../../shared/cards.js';

export async function runDataMigrations(db) {
  await db.tx(async t => {
    await t.query('SELECT pg_advisory_xact_lock(424242)');
    const done = await t.one(`SELECT 1 AS x FROM settings WHERE key = 'mig_regalo_robo_v1'`);
    if (done) return;
    // Mazos de 20 con 5 cartas de robo: regalo de las 5 comunes de robo a todas las cuentas que ya existen.
    for (const cardId of DRAW_GIFT) {
      await t.query(`INSERT INTO collection (user_id, card_id, qty) SELECT id, $1, 1 FROM users
        ON CONFLICT (user_id, card_id) DO UPDATE SET qty = collection.qty + 1`, [cardId]);
    }
    await t.query(`INSERT INTO settings (key, value) VALUES ('mig_regalo_robo_v1', $1)`, [JSON.stringify({ at: new Date().toISOString() })]);
    console.log('[migración] regaladas las 5 cartas de robo a todas las cuentas');
  });
}
