import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { boot, testConfig, sleep } from './helpers.js';
import { CARD_BY_ID } from '../shared/cards.js';
import { validateFormation } from '../shared/formation.js';

let env;
before(async () => { env = await boot(testConfig({ heroStartHp: 8 })); });
after(async () => { await env.srv.close(); });

// Estrategia sencilla de bot de pruebas: coloca cartas asequibles en carriles libres.
function planPlacements(state) {
  const placements = [];
  let energy = state.me.energy;
  const lanes = state.me.board.map(l => l.map(u => ({ bff: u.bff })));
  const hand = [...state.me.hand].sort((a, b) => CARD_BY_ID[a.cardId].cost - CARD_BY_ID[b.cardId].cost);
  for (const c of hand) {
    const card = CARD_BY_ID[c.cardId];
    if (card.cost > energy) continue;
    for (let L = 0; L < 5; L++) {
      const test = [...lanes[L], { bff: card.bff }];
      const f = lanes.map((l, i) => (i === L ? test : l));
      if (validateFormation(f).ok) {
        lanes[L] = test; energy -= card.cost;
        placements.push({ uid: c.uid, lane: L, pos: 'back' });
        break;
      }
    }
  }
  return placements;
}

async function privateMatch(a, b) {
  const room = await a.emit('room:create');
  assert.equal(room.ok, true);
  assert.match(room.code, /^[A-Z2-9]{6}$/);
  const j = await b.emit('room:join', { code: room.code.toLowerCase() });
  assert.equal(j.ok, true, j.error);
  assert.equal((await a.emit('room:start')).ok, false, 'no se puede empezar sin estar listos');
  assert.equal((await a.emit('room:ready', { ready: true })).ok, true);
  assert.equal((await b.emit('room:ready', { ready: true })).ok, true);
  assert.equal((await b.emit('room:start')).ok, false, 'solo el anfitrión empieza');
  const s = await a.emit('room:start');
  assert.equal(s.ok, true, s.error);
  const fa = await a.wait('match:found');
  const fb = await b.wait('match:found');
  assert.equal(fa.matchId, fb.matchId);
  return fa.matchId;
}

test('salas: código inexistente, mal formado o sala llena se rechazan', async () => {
  const [a, b, c] = [await env.player(), await env.player(), await env.player()];
  assert.equal((await a.emit('room:join', { code: 'ZZZZZZ' })).ok, false);
  assert.equal((await a.emit('room:join', { code: '12' })).ok, false);
  const room = await a.emit('room:create');
  assert.equal((await b.emit('room:join', { code: room.code })).ok, true);
  const full = await c.emit('room:join', { code: room.code });
  assert.equal(full.ok, false); assert.match(full.error, /llena/);
  await b.emit('room:leave');
  const st = await a.wait('room:state', d => d && d.members.length === 1);
  assert.equal(st.members[0].username, a.name);
  await a.emit('room:leave');
  [a, b, c].forEach(p => p.close());
});

test('partida privada completa: ocultación, validación, revelación idéntica, final y recompensas únicas', async () => {
  const a = await env.player(), b = await env.player();
  const matchId = await privateMatch(a, b);
  let sa = await a.wait('match:state', s => s.round === 1 && s.phase === 'prep');
  let sb = await b.wait('match:state', s => s.round === 1 && s.phase === 'prep');

  // La vista de B nunca contiene la mano de A.
  const aHandUids = sa.me.hand.map(c => c.uid);
  assert.equal(sb.opp.handCount, sa.me.hand.length);
  assert.ok(!JSON.stringify(sb).includes(aHandUids[0]));

  // Trampas que el servidor debe rechazar:
  const normals = sa.me.hand.filter(c => !CARD_BY_ID[c.cardId].bff);
  if (normals.length >= 2) {
    const r = await a.emit('match:confirm', { matchId, placements: [
      { uid: normals[0].uid, lane: 0, pos: 'front' }, { uid: normals[1].uid, lane: 0, pos: 'back' }] });
    assert.equal(r.ok, false, 'dos normales en un carril');
  }
  const three = sa.me.hand.slice(0, 3).map((c, i) => ({ uid: c.uid, lane: 2, pos: i ? 'back' : 'front' }));
  assert.equal((await a.emit('match:confirm', { matchId, placements: three })).ok, false, 'tres en un carril');
  assert.equal((await a.emit('match:confirm', { matchId, placements: [{ uid: sb.me.hand[0].uid, lane: 0, pos: 'front' }] })).ok, false, 'carta del rival');
  assert.equal((await a.emit('match:confirm', { matchId, placements: [{ uid: 'inventada', lane: 0, pos: 'front' }] })).ok, false, 'carta inventada');
  assert.equal((await a.emit('match:confirm', { matchId, placements: [{ uid: aHandUids[0], lane: 9, pos: 'front' }] })).ok, false, 'carril 10');
  const expensive = sa.me.hand.filter(c => CARD_BY_ID[c.cardId].cost <= 2).slice(0, 3);
  if (expensive.reduce((s, c) => s + CARD_BY_ID[c.cardId].cost, 0) > sa.me.energy) {
    const r = await a.emit('match:confirm', { matchId, placements: expensive.map((c, i) => ({ uid: c.uid, lane: i, pos: 'front' })) });
    assert.equal(r.ok, false, 'energía insuficiente');
  }
  // Datos manipulados (ataque falso) se ignoran: el servidor usa su catálogo.
  const pa = planPlacements(sa).map(p => ({ ...p, atk: 99, hp: 99 }));
  assert.equal((await a.emit('match:confirm', { matchId, placements: pa })).ok, true);
  assert.equal((await a.emit('match:confirm', { matchId, placements: [] })).ok, false, 'no se modifica tras confirmar');

  // B ve que A está listo, pero no ve su formación.
  sb = await b.wait('match:state', s => s.opp.confirmed === true);
  const placedUids = pa.map(p => p.uid);
  for (const m of b.inbox) {
    if (m.ev === 'match:combat') break;
    for (const u of placedUids) assert.ok(!JSON.stringify(m.data).includes(u), 'B no debe recibir la formación oculta de A');
  }
  assert.ok(sb.opp.board.every(l => l.length === 0));

  const pb = planPlacements(sb);
  assert.equal((await b.emit('match:confirm', { matchId, placements: pb })).ok, true);
  const ca = await a.wait('match:combat', c => c.round === 1);
  const cb = await b.wait('match:combat', c => c.round === 1);
  assert.deepEqual(ca.revealed, cb.revealed, 'misma revelación para ambos');
  assert.deepEqual(ca.events, cb.events, 'mismo combate para ambos');
  for (const u of ca.revealed[0].flat()) assert.equal(u.atk, CARD_BY_ID[u.cardId].atk, 'estadísticas del catálogo, no del cliente');

  // Jugar hasta el final con el bot de pruebas.
  let over = null;
  for (let round = 2; round <= 20 && !over; round++) {
    const next = await Promise.race([
      a.wait('match:state', s => s.round === round && s.phase === 'prep', 25000).then(s => ({ s })),
      a.wait('match:over', () => true, 25000).then(o => ({ o })),
    ]);
    if (next.o) { over = next.o; break; }
    const sB = await b.wait('match:state', s => s.round === round && s.phase === 'prep', 5000);
    assert.equal((await a.emit('match:confirm', { matchId, placements: planPlacements(next.s) })).ok, true);
    assert.equal((await b.emit('match:confirm', { matchId, placements: planPlacements(sB) })).ok, true);
  }
  if (!over) over = await a.wait('match:over', () => true, 25000);
  const overB = await b.wait('match:over');
  assert.equal(over.winner, overB.winner);
  assert.ok(['win', 'loss', 'draw'].includes(over.result));

  const rows = (await env.srv.db.query('SELECT * FROM match_rewards WHERE match_id = $1', [matchId])).rows;
  assert.equal(rows.length, 2);
  const meA = await a.api('/me');
  const expected = 300 + (over.result === 'win' ? 100 : over.result === 'draw' ? 50 : 0);
  assert.equal(meA.profile.coins, expected);
  assert.equal(over.reward.coins, expected - 300);

  // Intentar conceder otra vez la misma partida no cambia nada.
  const { recordMatchEnd } = await import('../server/services/seasons.js');
  await recordMatchEnd(env.srv.db, { id: matchId, userIds: [a.userId, b.userId], winner: 0, reason: 'ko', rounds: 3, finalHp: [1, 0] });
  assert.equal((await a.api('/me')).profile.coins, expected);
  assert.equal((await env.srv.db.query('SELECT count(*)::int n FROM match_rewards WHERE match_id = $1', [matchId])).rows[0].n, 2);

  // Historial y clasificación
  const hist = await a.api('/matches');
  assert.equal(hist.matches[0].id, matchId);
  const season = await a.api('/season');
  assert.equal(season.me.points, 0, 'las partidas privadas no cuentan para el rango competitivo');
  a.close(); b.close();
});

test('emparejamiento público, cancelación y abandono por desconexión', async () => {
  const c = await env.player(), d = await env.player();
  assert.equal((await c.emit('queue:join')).ok, true);
  await c.wait('queue:status', s => s.searching === true);
  assert.equal((await c.emit('queue:leave')).ok, true);
  await c.wait('queue:status', s => s.searching === false);
  assert.equal((await c.emit('queue:join')).ok, true);
  assert.equal((await d.emit('queue:join')).ok, true);
  const f1 = await c.wait('match:found'); const f2 = await d.wait('match:found');
  assert.equal(f1.matchId, f2.matchId);
  assert.equal((await c.emit('queue:join')).ok, false, 'no se busca partida estando en una');
  d.close();
  const st = await c.wait('match:state', s => s.opp.connected === false);
  assert.equal(st.opp.connected, false);
  const over = await c.wait('match:over', () => true, 6000);
  assert.equal(over.result, 'win'); assert.equal(over.reason, 'abandon');
  // La partida pública SÍ da puntos de rango
  assert.equal(over.reward.rankPoints, 3);
  assert.equal((await c.api('/season')).me.points, 3, 'ganar una pública da 3 puntos');
  assert.equal((await c.api('/me')).rank.points, 3);
  c.close();
});

test('reconexión dentro del margen conserva la partida', async () => {
  const a = await env.player(), b = await env.player();
  const matchId = await privateMatch(a, b);
  await a.wait('match:state', s => s.phase === 'prep');
  b.close();
  await sleep(300);
  const b2 = await env.connect(b.token, b.name, b.userId);
  const found = await b2.wait('match:found');
  assert.equal(found.matchId, matchId);
  await a.wait('match:state', s => s.opp.connected === true);
  await sleep(1800); // más que el margen de desconexión
  const r = await b2.emit('match:state', { matchId });
  assert.equal(r.ok, true); assert.equal(r.state.phase, 'prep');
  await a.emit('match:surrender', { matchId });
  const o = await b2.wait('match:over');
  assert.equal(o.result, 'win'); assert.equal(o.reason, 'surrender');
  a.close(); b2.close();
});

test('tiempo agotado: quien no confirma juega sin cartas nuevas', async () => {
  const a = await env.player(), b = await env.player();
  const matchId = await privateMatch(a, b);
  const sa = await a.wait('match:state', s => s.phase === 'prep');
  await a.emit('match:confirm', { matchId, placements: planPlacements(sa) });
  const c = await b.wait('match:combat', () => true, 8000);
  assert.ok(c.revealed[b.inbox.find(m => m.ev === 'match:found') ? c.you : 0]);
  assert.ok(c.revealed[c.you].every(l => l.length === 0));
  await a.emit('match:surrender', { matchId });
  a.close(); b.close();
});

test('amigos e invitaciones (incluida caducada)', async () => {
  const a = await env.player(), b = await env.player();
  assert.equal((await a.api('/friends/request', { method: 'POST', body: { username: 'noexiste_xx' } })).ok, false);
  assert.equal((await a.emit('invite:send', { userId: b.userId })).ok, false, 'no sois amigos');
  assert.equal((await a.api('/friends/request', { method: 'POST', body: { username: b.name.toUpperCase() } })).ok, true);
  await b.wait('friends:changed');
  const fb = await b.api('/friends');
  assert.equal(fb.incoming[0].username, a.name);
  assert.equal(fb.incoming[0].password, undefined);
  assert.equal((await b.api('/friends/respond', { method: 'POST', body: { userId: a.userId, accept: true } })).ok, true);
  const fa = await a.api('/friends');
  assert.equal(fa.friends[0].username, b.name);
  assert.equal(fa.friends[0].online, true);

  const inv = await a.emit('invite:send', { userId: b.userId });
  assert.equal(inv.ok, true);
  const got = await b.wait('invite:new');
  assert.equal(got.code, inv.code);
  // Invitación caducada
  await env.srv.db.query(`UPDATE invites SET expires_at = now() - interval '1 second' WHERE id = $1`, [got.id]);
  const exp = await b.emit('invite:respond', { id: got.id, accept: true });
  assert.equal(exp.ok, false); assert.match(exp.error, /caducado/);
  // Nueva invitación válida
  await a.emit('invite:send', { userId: b.userId });
  const got2 = await b.wait('invite:new');
  assert.equal((await b.emit('invite:respond', { id: got2.id, accept: true })).ok, true);
  const room = await a.wait('room:state', r => r && r.members.length === 2);
  assert.equal(room.members[1].username, b.name);
  // Reutilizar la misma invitación no vale
  assert.equal((await b.emit('invite:respond', { id: got2.id, accept: true })).ok, false);
  await a.emit('room:leave'); await b.emit('room:leave');
  a.close(); b.close();
});

test('emotes: llegan a los dos jugadores, solo tres caras y con límite de frecuencia', async () => {
  const a = await env.player(), b = await env.player();
  const matchId = await privateMatch(a, b);
  await a.wait('match:state', s => s.phase === 'prep');
  const gotB = b.wait('match:emote', e => e.emote === 'angry');
  const gotA = a.wait('match:emote', e => e.emote === 'angry');
  assert.equal((await a.emit('match:emote', { matchId, emote: 'angry' })).ok, true);
  const [eb, ea] = await Promise.all([gotB, gotA]);
  assert.equal(eb.side, ea.side);
  const again = await a.emit('match:emote', { matchId, emote: 'happy' });
  assert.equal(again.ok, false, 'demasiado seguido');
  assert.equal((await b.emit('match:emote', { matchId, emote: '<script>' })).ok, false, 'emote desconocido');
  assert.equal((await b.emit('match:emote', { matchId: 'otra', emote: 'sad' })).ok, false);
  await a.emit('match:surrender', { matchId });
  [a, b].forEach(p => p.close());
});

test('reparar rango: recalcula las públicas ya jugadas (vista previa y aplicar)', async () => {
  const { boot: _b } = await import('./helpers.js');
  const adm = await env.player('reparador' + Date.now() % 1000);
  process.env.ADMIN_USERNAMES = adm.name;
  const c = await env.player(), d = await env.player();
  const season = (await c.api('/season')).season;
  // Simula una pública ya jugada que no dio puntos (el fallo)
  await env.srv.db.query(`INSERT INTO matches (id, season_id, mode, p0, p1, hero0, hero1, winner, reason, rounds, ended_at) VALUES (gen_random_uuid(), $1, 'public', $2, $3, 'h_barbaferro', 'h_barbaferro', 0, 'ko', 4, now())`, [season.id, c.userId, d.userId]);
  const pv = await adm.api('/admin/rank-repair');
  const mine = pv.changes.find(x => x.userId === c.userId);
  assert.ok(mine && mine.fixed.points >= 3);
  assert.equal((await c.api('/season')).me.points + 3, mine.fixed.points, 'la vista previa no cambia nada');
  assert.equal((await adm.api('/admin/rank-repair', { method: 'POST' })).ok, true);
  assert.equal((await c.api('/season')).me.points, mine.fixed.points);
  assert.equal((await adm.api('/admin/rank-repair')).changes.length, 0, 'ya cuadra');
  adm.close(); c.close(); d.close();
});
