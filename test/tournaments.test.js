// Torneos: oficiales (admin, gratis), de jugadores (premio/inscripción, amigos), cuadro y premios.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { boot, testConfig, sleep } from './helpers.js';

process.env.ADMIN_USERNAMES = 'almirante';
let env;
before(async () => { env = await boot(testConfig()); });
after(async () => { await env.srv.close(); });
const coins = async p => (await p.api('/me')).profile.coins;
const setCoins = (p, n) => env.srv.db.query('UPDATE users SET coins = $1 WHERE id = $2', [n, p.userId]);
const T = () => env.srv.tournaments;

async function playOut(t, a, b) {
  // a pulsa listo, b pulsa listo → empieza; b se rinde → gana a
  const r1 = await a.api(`/tournaments/${t}/ready`, { method: 'POST' });
  assert.equal(r1.ok, true, r1.error);
  const fa = a.wait('match:found');
  const r2 = await b.api(`/tournaments/${t}/ready`, { method: 'POST' });
  assert.equal(r2.ok, true, r2.error);
  const { matchId } = await fa;
  await b.wait('match:state', s => s.phase === 'prep');
  b.socket.emit('match:surrender', { matchId });
  const over = await a.wait('match:over');
  assert.equal(over.mode, 'tournament');
  await sleep(300);
}

test('solo el admin crea oficiales; los jugadores no', async () => {
  const p = await env.player();
  const r = await p.api('/tournaments', { method: 'POST', body: { name: 'Falso', size: 4, official: true } });
  assert.equal(r.status, 403);
  const adm = await env.player('almirante');
  const o = await adm.api('/tournaments', { method: 'POST', body: { name: 'Copa del Rey Pirata', size: 4, official: true, prize: 1000, entryFee: 500 } });
  assert.equal(o.ok, true, o.error);
  const list = (await p.api('/tournaments')).tournaments;
  const t = list.find(x => x.id === o.id);
  assert.equal(t.official, true); assert.equal(t.entryFee, 0, 'oficial siempre gratis'); assert.equal(t.prize, 1000);
  await adm.api(`/tournaments/${o.id}/cancel`, { method: 'POST' });
  p.close(); adm.close();
});

test('premio del creador e inscripción: se cobran, se devuelven al salir y al cancelar', async () => {
  const c = await env.player(), j = await env.player();
  await setCoins(c, 1000); await setCoins(j, 300);
  const bad = await c.api('/tournaments', { method: 'POST', body: { name: 'Caro', size: 4, prize: 5000 } });
  assert.equal(bad.ok, false);
  const o = await c.api('/tournaments', { method: 'POST', body: { name: 'Bote gordo', size: 4, prize: 400, entryFee: 100 } });
  assert.equal(o.ok, true, o.error);
  assert.equal(await coins(c), 600);
  assert.equal((await j.api(`/tournaments/${o.id}/join`, { method: 'POST' })).ok, true);
  assert.equal(await coins(j), 200);
  assert.equal((await j.api(`/tournaments/${o.id}/join`, { method: 'POST' })).ok, false, 'no dos veces');
  assert.equal((await j.api(`/tournaments/${o.id}/leave`, { method: 'POST' })).ok, true);
  assert.equal(await coins(j), 300);
  await j.api(`/tournaments/${o.id}/join`, { method: 'POST' });
  assert.equal((await j.api(`/tournaments/${o.id}/cancel`, { method: 'POST' })).status, 403, 'otro no puede cancelar');
  assert.equal((await c.api(`/tournaments/${o.id}/cancel`, { method: 'POST' })).ok, true);
  assert.equal(await coins(c), 1000); assert.equal(await coins(j), 300);
  await setCoins(j, 50);
  const o2 = await c.api('/tournaments', { method: 'POST', body: { name: 'Sin blanca', size: 4, entryFee: 100 } });
  assert.equal((await j.api(`/tournaments/${o2.id}/join`, { method: 'POST' })).ok, false, 'sin dinero no entra');
  await c.api(`/tournaments/${o2.id}/cancel`, { method: 'POST' });
  c.close(); j.close();
});

test('solo amigos: un desconocido no lo ve ni entra', async () => {
  const c = await env.player(), f = await env.player(), x = await env.player();
  await c.api('/friends/request', { method: 'POST', body: { username: f.name } });
  const req = (await f.api('/friends')).incoming?.[0] || (await f.api('/friends')).requests?.[0];
  if (req) await f.api('/friends/respond', { method: 'POST', body: { id: req.id, userId: req.userId ?? req.id, accept: true } });
  await env.srv.db.query(`UPDATE friendships SET status = 'accepted' WHERE requester = $1 AND addressee = $2`, [c.userId, f.userId]);
  const o = await c.api('/tournaments', { method: 'POST', body: { name: 'Entre colegas', size: 4, visibility: 'friends' } });
  assert.ok((await f.api('/tournaments')).tournaments.some(t => t.id === o.id));
  assert.ok(!(await x.api('/tournaments')).tournaments.some(t => t.id === o.id));
  assert.equal((await x.api(`/tournaments/${o.id}/join`, { method: 'POST' })).status, 403);
  assert.equal((await f.api(`/tournaments/${o.id}/join`, { method: 'POST' })).ok, true);
  await c.api(`/tournaments/${o.id}/cancel`, { method: 'POST' });
  c.close(); f.close(); x.close();
});

test('torneo de 3 jugadores: descanso, partidas, final y reparto 70/30 del bote', async () => {
  const [a, b, c] = [await env.player(), await env.player(), await env.player()];
  for (const p of [a, b, c]) await setCoins(p, 500);
  const o = await a.api('/tournaments', { method: 'POST', body: { name: 'Trío', size: 4, prize: 100, entryFee: 50 } });
  for (const p of [a, b, c]) assert.equal((await p.api(`/tournaments/${o.id}/join`, { method: 'POST' })).ok, true);
  assert.equal((await b.api(`/tournaments/${o.id}/start`, { method: 'POST' })).status, 403);
  assert.equal((await a.api(`/tournaments/${o.id}/start`, { method: 'POST' })).ok, true);
  let d = (await a.api(`/tournaments/${o.id}`)).tournament;
  assert.equal(d.status, 'running');
  const r1 = d.rounds[0].matches;
  assert.equal(r1.length, 2);
  const bye = r1.find(m => !m.p0 || !m.p1), real = r1.find(m => m.p0 && m.p1);
  assert.equal(bye.status, 'done'); assert.ok(bye.winner);
  const byId = { [a.userId]: a, [b.userId]: b, [c.userId]: c };
  await playOut(o.id, byId[real.p0], byId[real.p1]);
  d = (await a.api(`/tournaments/${o.id}`)).tournament;
  assert.equal(d.round, 2);
  const fin = d.rounds[1].matches[0];
  assert.deepEqual([fin.p0, fin.p1].sort(), [bye.winner, real.p0].sort());
  const before = { [fin.p0]: await coins(byId[fin.p0]), [fin.p1]: await coins(byId[fin.p1]) };
  await playOut(o.id, byId[fin.p0], byId[fin.p1]);
  d = (await a.api(`/tournaments/${o.id}`)).tournament;
  assert.equal(d.status, 'finished');
  assert.equal(d.winnerId, fin.p0);
  const pool = 100 + 50 * 3;
  assert.equal(d.payout.pool, pool);
  assert.equal(await coins(byId[fin.p0]), before[fin.p0] + Math.floor(pool * 0.7));
  assert.equal(await coins(byId[fin.p1]), before[fin.p1] + pool - Math.floor(pool * 0.7));
  // sin puntos de rango por partidas de torneo
  const st = await env.srv.db.many(`SELECT points FROM season_stats WHERE user_id = ANY($1)`, [[a.userId, b.userId, c.userId]]);
  assert.ok(st.every(s => s.points === 0));
  for (const p of [a, b, c]) p.close();
});

test('plazo vencido: gana quien estaba listo; inicio programado sin gente se cancela', async () => {
  const adm = await env.player('almirante2');
  process.env.ADMIN_USERNAMES = 'almirante,almirante2';
  const a = await env.player(), b = await env.player();
  const o = await adm.api('/tournaments', { method: 'POST', body: { name: 'Oficial rápido', size: 4, official: true, prize: 200 } });
  assert.equal(o.ok, true, o.error);
  await a.api(`/tournaments/${o.id}/join`, { method: 'POST' });
  await b.api(`/tournaments/${o.id}/join`, { method: 'POST' });
  await adm.api(`/tournaments/${o.id}/start`, { method: 'POST' });
  await a.api(`/tournaments/${o.id}/ready`, { method: 'POST' });
  await env.srv.db.query(`UPDATE tournament_matches SET deadline = now() - interval '1 minute' WHERE tournament_id = $1`, [o.id]);
  const c0 = await coins(a);
  await T().tick();
  const d = (await a.api(`/tournaments/${o.id}`)).tournament;
  assert.equal(d.status, 'finished'); assert.equal(d.winnerId, a.userId);
  assert.equal(await coins(a), c0 + 140, 'el juego paga el premio oficial');
  const o2 = await adm.api('/tournaments', { method: 'POST', body: { name: 'Nadie viene', size: 8, official: true, startsAt: new Date(Date.now() + 120000).toISOString() } });
  await env.srv.db.query(`UPDATE tournaments SET starts_at = now() - interval '1 second' WHERE id = $1`, [o2.id]);
  await T().tick();
  assert.equal((await a.api(`/tournaments/${o2.id}`)).tournament.status, 'cancelled');
  adm.close(); a.close(); b.close();
});
