// Mensajes privados, chat de partida, mantenimiento y herramientas de administrador.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { boot, testConfig, sleep } from './helpers.js';

process.env.ADMIN_USERNAMES = 'jefe_test';
let env;
before(async () => { env = await boot(testConfig()); });
after(async () => { await env.srv.close(); });

test('mensajes: enviar, recibir en directo, leer, bloquear y denunciar', async () => {
  const a = await env.player(), b = await env.player();
  const got = b.wait('chat:message', m => m.body === 'Hola, marinero');
  const s = await a.api('/messages', { method: 'POST', body: { to: b.name, body: '  Hola, marinero  ' } });
  assert.equal(s.ok, true, s.error);
  const live = await got;
  assert.equal(live.fromName, a.name);
  let inbox = await b.api('/messages');
  assert.equal(inbox.unread, 1);
  assert.equal(inbox.conversations[0].username, a.name);
  const th = await b.api(`/messages/${a.userId}`);
  assert.equal(th.messages.length, 1);
  assert.equal((await b.api('/messages')).unread, 0, 'al abrir la conversación queda leído');
  // validaciones
  assert.equal((await a.api('/messages', { method: 'POST', body: { to: b.name, body: '   ' } })).ok, false);
  assert.equal((await a.api('/messages', { method: 'POST', body: { to: b.name, body: 'x'.repeat(301) } })).ok, false);
  assert.equal((await a.api('/messages', { method: 'POST', body: { to: 'noexiste_zz', body: 'hola' } })).status, 404);
  assert.equal((await a.api('/messages', { method: 'POST', body: { to: a.name, body: 'yo' } })).ok, false);
  const fast = await a.api('/messages', { method: 'POST', body: { toId: b.userId, body: 'otro' } });
  assert.equal(fast.status, 429, 'límite de frecuencia');
  // denunciar: solo el destinatario
  assert.equal((await a.api(`/messages/report/${s.message.id}`, { method: 'POST', body: {} })).ok, false);
  assert.equal((await b.api(`/messages/report/${s.message.id}`, { method: 'POST', body: { reason: 'insultos' } })).ok, true);
  // bloquear
  assert.equal((await b.api(`/messages/${a.userId}/block`, { method: 'POST', body: { block: true } })).ok, true);
  await sleep(900);
  const blocked = await a.api('/messages', { method: 'POST', body: { toId: b.userId, body: '¿me oyes?' } });
  assert.equal(blocked.status, 403);
  // un tercero no ve la conversación
  const c = await env.player();
  assert.equal((await c.api('/messages')).conversations.length, 0);
  [a, b, c].forEach(p => p.close());
});

test('administrador: solo él entra; denuncias, silencio, anuncio, mantenimiento y herramientas', async () => {
  const boss = await env.player('jefe_test');
  const p = await env.player(), q = await env.player();
  assert.equal((await p.api('/admin/overview')).status, 403);
  const ov = await boss.api('/admin/overview');
  assert.equal(ov.ok, true, ov.error);
  assert.ok(ov.system.node);

  // todas las cartas
  const all = await boss.api(`/admin/users/${p.userId}/all-cards`, { method: 'POST', body: { qty: 2 } });
  assert.equal(all.ok, true);
  const coll = await p.api('/collection');
  assert.ok(Object.values(coll.collection).every(n => n >= 2));
  assert.equal(Object.keys(coll.collection).length, all.cards);

  // denuncia -> borrar + silenciar
  const m = await p.api('/messages', { method: 'POST', body: { to: q.name, body: 'eres malísimo' } });
  await q.api(`/messages/report/${m.message.id}`, { method: 'POST', body: {} });
  const reps = await boss.api('/admin/reports');
  const rep = reps.reports.find(r => r.message_id === m.message.id);
  assert.ok(rep, 'la denuncia aparece');
  assert.equal((await boss.api(`/admin/reports/${rep.id}/resolve`, { method: 'POST', body: { deleteMessage: true, muteHours: 1 } })).ok, true);
  const th = await q.api(`/messages/${p.userId}`);
  assert.equal(th.messages[0].body, null, 'mensaje borrado');
  await sleep(900);
  const muted = await p.api('/messages', { method: 'POST', body: { to: q.name, body: 'hola' } });
  assert.equal(muted.status, 403);
  assert.match(muted.error, /silenciado/);
  await boss.api(`/admin/users/${p.userId}/mute`, { method: 'POST', body: { hours: 0 } });
  await sleep(900);
  assert.equal((await p.api('/messages', { method: 'POST', body: { to: q.name, body: 'perdón' } })).ok, true);

  // anuncio en directo
  const ann = q.wait('announce', a => a && a.text === 'Torneo esta noche');
  assert.equal((await boss.api('/admin/announce', { method: 'POST', body: { text: 'Torneo esta noche', hours: 2 } })).ok, true);
  await ann;
  assert.equal((await q.api('/status')).announcement.text, 'Torneo esta noche');

  // mantenimiento: jugadores no pueden buscar partida, el jefe sí
  await boss.api('/admin/maintenance', { method: 'POST', body: { on: true, message: 'Volvemos en 5 minutos' } });
  const qj = await p.emit('queue:join');
  assert.equal(qj.ok, false); assert.match(qj.error, /5 minutos/);
  assert.equal((await p.emit('room:create')).ok, false);
  const bj = await boss.emit('queue:join');
  assert.notEqual(bj.error, 'Volvemos en 5 minutos');
  await boss.emit('queue:leave');
  await boss.api('/admin/maintenance', { method: 'POST', body: { on: false } });
  assert.equal((await p.emit('room:create')).ok, true);
  await p.emit('room:leave');

  // regalo a todos, renombrar, contraseña temporal
  const gift = await boss.api('/admin/bulk/coins', { method: 'POST', body: { amount: 50 } });
  assert.ok(gift.players >= 3);
  assert.equal((await boss.api(`/admin/users/${q.userId}/rename`, { method: 'POST', body: { username: p.name } })).status, 409);
  assert.equal((await boss.api(`/admin/users/${q.userId}/rename`, { method: 'POST', body: { username: 'Renombrado_1' } })).ok, true);
  const pw = await boss.api(`/admin/users/${q.userId}/password`, { method: 'POST', body: {} });
  assert.equal(pw.ok, true);
  assert.equal((await env.api('/login', { method: 'POST', body: { username: 'Renombrado_1', password: pw.password } })).ok, true);

  // registros, estadísticas, copia
  const logs = await boss.api('/admin/logs');
  assert.ok(logs.admin.length >= 5, 'acciones del administrador registradas');
  assert.ok(!JSON.stringify(logs.admin).includes(pw.password), 'la contraseña temporal no queda en el registro');
  const st = await boss.api('/admin/stats');
  assert.equal(st.ok, true);
  const exp = await fetch(env.base + '/api/admin/export', { headers: { authorization: 'Bearer ' + boss.token } }).then(r => r.json());
  assert.ok(exp.users.length >= 3);
  assert.ok(!JSON.stringify(exp).includes('pass_hash'));
  assert.equal((await boss.api('/admin/live')).ok, true);
  [boss, p, q].forEach(x => x.close());
});

test('chat de partida: llega a los dos, con límite y longitud máxima', async () => {
  const a = await env.player(), b = await env.player();
  const room = await a.emit('room:create');
  await b.emit('room:join', { code: room.code });
  await a.emit('room:ready', { ready: true }); await b.emit('room:ready', { ready: true });
  await a.emit('room:start');
  const { matchId } = await a.wait('match:found');
  const got = b.wait('match:chat', c => c.text === '¡Al abordaje!');
  assert.equal((await a.emit('match:chat', { matchId, text: '  ¡Al abordaje!  ' })).ok, true);
  const c = await got;
  assert.equal(c.name, a.name);
  assert.equal((await a.emit('match:chat', { matchId, text: 'otra' })).ok, false, 'demasiado rápido');
  assert.equal((await b.emit('match:chat', { matchId, text: 'x'.repeat(141) })).ok, false);
  await a.emit('match:surrender', { matchId });
  await sleep(400);
  [a, b].forEach(p => p.close());
});
