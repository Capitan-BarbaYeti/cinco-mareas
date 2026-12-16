// Regalo único de las 5 cartas de robo y aviso de una sola vez.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { boot, testConfig } from './helpers.js';
import { runDataMigrations } from '../server/services/migrations.js';
import { DRAW_GIFT } from '../shared/cards.js';

let env;
before(async () => { env = await boot(testConfig()); });
after(async () => { await env.srv.close(); });

test('las cuentas antiguas reciben las 5 cartas de robo una sola vez y ven el aviso', async () => {
  const p = await env.player();
  const db = env.srv.db;
  // Simulamos una cuenta de antes del cambio: sin cartas de robo y sin haber visto el aviso.
  await db.query('DELETE FROM collection WHERE user_id = $1 AND card_id = ANY($2)', [p.userId, DRAW_GIFT]);
  await db.query('UPDATE users SET news_seen = 0 WHERE id = $1', [p.userId]);
  await db.query(`DELETE FROM settings WHERE key = 'mig_regalo_robo_v1'`);
  await runDataMigrations(db);
  await runDataMigrations(db); // la segunda vez no hace nada
  const col = (await p.api('/collection')).collection;
  for (const id of DRAW_GIFT) assert.equal(col[id], 1, id);
  const me = await p.api('/me');
  assert.equal(me.news.length, 1);
  assert.match(me.news[0].text.join(' '), /20 cartas/);
  await p.api('/news/seen', { method: 'POST' });
  assert.equal((await p.api('/me')).news.length, 0);
  // Una cuenta nueva no ve el aviso (ya empieza con mazo de 20 válido).
  const q = await env.player();
  const qm = await q.api('/me');
  assert.equal(qm.news.length, 0);
  assert.equal((await q.api('/decks')).decks[0].valid, true);
  p.close(); q.close();
});
