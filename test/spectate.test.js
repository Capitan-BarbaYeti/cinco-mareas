// Ver en directo: solo amigos, solo información pública.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { boot, testConfig } from './helpers.js';

let env;
before(async () => { env = await boot(testConfig()); });
after(async () => { await env.srv.close(); });

test('un amigo puede mirar; un desconocido no; nunca se ven manos ni formaciones secretas', async () => {
  const a = await env.player(), b = await env.player(), x = await env.player();
  await env.srv.db.query(`INSERT INTO friendships (requester, addressee, status) VALUES ($1, $2, 'accepted')`, [a.userId, b.userId]);
  assert.equal((await b.emit('match:watch', { userId: a.userId })).ok, false, 'no está jugando');
  const r = await a.emit('bot:start', { crewId: 'bot_galeon' });
  const matchId = r.matchId;
  await a.wait('match:state', s => s.matchId === matchId && s.phase === 'prep');
  assert.equal((await x.emit('match:watch', { userId: a.userId })).ok, false, 'desconocido');
  const w = await b.emit('match:watch', { userId: a.userId });
  assert.equal(w.ok, true, w.error);
  assert.equal(w.friendSide, 0);
  const txt = JSON.stringify(w.view);
  assert.ok(!txt.includes('"hand"') && !txt.includes('"locked"') && !txt.includes('pending'), 'sin manos ni formaciones ocultas');
  // a coloca una carta: el espectador no debe verla hasta la revelación
  const st = await a.emit('match:state', { matchId });
  const card = st.state.me.hand[0];
  await a.emit('match:confirm', { matchId, placements: [{ uid: card.uid, lane: 2, pos: 'front' }] });
  const c = await b.wait('spect:combat', d => d.matchId === matchId, 20000);
  assert.ok(c.revealed[0].flat().some(u => u.uid === card.uid), 'tras revelar sí se ve');
  await b.wait('spect:state', s => s.matchId === matchId && s.round === 2, 20000);
  await a.emit('match:surrender', { matchId });
  const o = await b.wait('spect:over', d => d.matchId === matchId, 20000);
  assert.equal(o.winner, 1);
  const fr = await b.api('/friends');
  assert.equal(fr.friends.find(f => f.id === a.userId).playing, false);
  a.close(); b.close(); x.close();
});
