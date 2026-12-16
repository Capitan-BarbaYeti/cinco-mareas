// Bots con doblones, rangos competitivos, fin de temporada e invitaciones.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { boot, testConfig, sleep } from './helpers.js';
import { rankDelta, rankInfo, RANKS } from '../shared/ranks.js';
import { GAME_CONFIG } from '../shared/config.js';

let env;
before(async () => { env = await boot(testConfig({ heroStartHp: 4 })); });
after(async () => { await env.srv.close(); });

test('rangos: 10 rangos, fácil al principio y perder resta arriba', () => {
  assert.equal(RANKS.length, 10);
  assert.equal(rankInfo(0).name, 'Grumete');
  assert.equal(rankInfo(6).level, 2);
  assert.equal(rankInfo(9999).level, 10);
  assert.equal(rankDelta('loss', 10), 0, 'abajo no se pierde nada');
  assert.equal(rankDelta('loss', 500), -4);
  assert.equal(rankDelta('loss', 31), -1);
  assert.equal(rankDelta('win', 0), 3);
  for (let i = 1; i < RANKS.length; i++) assert.ok(RANKS[i].min - RANKS[i - 1].min >= RANKS[Math.max(0, i - 1)].min - RANKS[Math.max(0, i - 2)].min, 'cada rango cuesta más que el anterior');
});

// Juega una batalla contra bots en el servidor: el humano se rinde o no coloca nada.
async function botMatch(p, crewId, { surrender = false } = {}) {
  const r = await p.emit('bot:start', { crewId });
  assert.equal(r.ok, true, r.error);
  const matchId = r.matchId;
  if (surrender) {
    await p.wait('match:state', s => s.matchId === matchId && s.phase === 'prep');
    await p.emit('match:surrender', { matchId });
  } else {
    // Confirmar sin cartas cada ronda hasta que el bot gane.
    const loop = async () => {
      for (;;) {
        const s = await p.wait('match:state', x => x.matchId === matchId && x.phase === 'prep' && !x.me.confirmed, 20000).catch(() => null);
        if (!s) return;
        await p.emit('match:confirm', { matchId, placements: [] });
      }
    };
    loop();
  }
  return p.wait('match:over', o => o.matchId === matchId, 60000);
}

test('bots: se juegan en el servidor, la derrota no paga y la victoria paga según la tripulación', async () => {
  const p = await env.player();
  const over = await botMatch(p, 'bot_borrachos', { surrender: true });
  assert.equal(over.mode, 'bot');
  assert.equal(over.result, 'loss');
  assert.equal(over.reward.coins, 0);
  assert.equal(over.meta.crewId, 'bot_borrachos');
  // Victoria simulada: registramos el final directamente con el servicio (mismo código que usa el servidor).
  const { startBotRecord, recordBotMatch } = await import('../server/services/progress.js');
  const id = crypto.randomUUID();
  await startBotRecord(env.srv.db, id, p.userId, 'bot_galeon');
  const w = await recordBotMatch(env.srv.db, { id, userId: p.userId, crewId: 'bot_galeon', result: 'win', reason: 'ko', rounds: 5 });
  assert.equal(w.coins, 200);
  const again = await recordBotMatch(env.srv.db, { id, userId: p.userId, crewId: 'bot_galeon', result: 'win', reason: 'ko', rounds: 5 });
  assert.equal(again.coins, 0, 'no se cobra dos veces');
  const id2 = crypto.randomUUID();
  await startBotRecord(env.srv.db, id2, p.userId, 'bot_borrachos');
  assert.equal((await recordBotMatch(env.srv.db, { id: id2, userId: p.userId, crewId: 'bot_borrachos', result: 'win', reason: 'ko', rounds: 3 })).coins, 50);
  const id3 = crypto.randomUUID();
  await startBotRecord(env.srv.db, id3, p.userId, 'bot_borrachos');
  assert.equal((await recordBotMatch(env.srv.db, { id: id3, userId: p.userId, crewId: 'bot_borrachos', result: 'draw', reason: 'max_rounds', rounds: 20 })).coins, 25);
  const me = await p.api('/me');
  assert.equal(me.profile.coins, 300 + 200 + 50 + 25);
  assert.equal(me.bots.rewardedToday, 3);
  assert.equal((await p.emit('bot:start', { crewId: 'no_existe' })).ok, false);
  p.close();
});

test('bots: límite diario de victorias con premio', async () => {
  const p = await env.player();
  const { startBotRecord, recordBotMatch } = await import('../server/services/progress.js');
  let last;
  for (let i = 0; i <= GAME_CONFIG.bots.dailyRewardedWins; i++) {
    const id = crypto.randomUUID();
    await startBotRecord(env.srv.db, id, p.userId, 'bot_borrachos');
    last = await recordBotMatch(env.srv.db, { id, userId: p.userId, crewId: 'bot_borrachos', result: 'win', reason: 'ko', rounds: 3 });
  }
  assert.equal(last.coins, 0);
  assert.equal(last.limitReached, true);
  p.close();
});

test('rango competitivo: solo partidas públicas, y se cobra al cerrar la temporada', async () => {
  const a = await env.player(), b = await env.player();
  const { recordMatchEnd, currentSeason } = await import('../server/services/seasons.js');
  const season = await currentSeason(env.srv.db);
  const mk = async (mode) => {
    const id = crypto.randomUUID();
    await env.srv.db.query('INSERT INTO matches (id, season_id, mode, p0, p1, hero0, hero1) VALUES ($1,$2,$3,$4,$5,$6,$6)', [id, season.id, mode, a.userId, b.userId, 'h_barbaferro']);
    return recordMatchEnd(env.srv.db, { id, mode, userIds: [a.userId, b.userId], winner: 0, reason: 'ko', rounds: 3, finalHp: [3, 0] });
  };
  await mk('private');
  assert.equal((await a.api('/me')).rank.points, 0);
  const r = await mk('public');
  assert.equal(r[a.userId].reward.rankPoints, 3);
  assert.equal(r[b.userId].reward.rankPoints, 0, 'en Grumete perder no resta');
  // Subimos a "a" a Capitán y cerramos la temporada.
  await env.srv.db.query('UPDATE season_stats SET points = 150 WHERE season_id = $1 AND user_id = $2', [season.id, a.userId]);
  const before = (await a.api('/me')).profile.coins;
  assert.equal((await a.api('/me')).rank.name, 'Capitán');
  await env.srv.db.query("UPDATE seasons SET ends_at = now() - interval '1 second' WHERE id = $1", [season.id]);
  const next = await currentSeason(env.srv.db);
  assert.notEqual(next.id, season.id);
  await sleep(200);
  const me = await a.api('/me');
  assert.equal(me.profile.coins, before + RANKS[6].seasonCoins);
  assert.equal(me.rank.points, 0, 'el rango se reinicia');
  assert.equal(me.seasonPayouts.length, 1);
  await a.api('/season/payouts/seen', { method: 'POST' });
  assert.equal((await a.api('/me')).seasonPayouts.length, 0);
  // Repartir otra vez no paga dos veces
  const { settleEndedSeasons } = await import('../server/services/seasons.js');
  assert.equal((await settleEndedSeasons(env.srv.db)).length, 0);
  // Impulso de inicio de temporada: terminó en Capitán → x2 en los puntos que gana durante 7 días.
  assert.equal(me.seasonBoost.mult, 2);
  assert.equal((await b.api('/me')).seasonBoost, null, 'Grumete no tiene impulso');
  const r2 = await mk('public');
  assert.equal(r2[a.userId].reward.rankPoints, 6);
  assert.equal(r2[a.userId].reward.rankBoost, 2);
  assert.equal(r2[b.userId].reward.rankPoints, 0);
  assert.equal((await a.api('/season')).boost.rank, 'Capitán');
  // Pasada la semana, se acaba el impulso.
  await env.srv.db.query("UPDATE seasons SET starts_at = now() - interval '8 days' WHERE id = $1", [next.id]);
  assert.equal((await mk('public'))[a.userId].reward.rankPoints, 3);
  assert.equal((await a.api('/me')).seasonBoost, null);
  a.close(); b.close();
});

test('invitaciones: enlace propio, se paga una vez cuando el invitado juega 3 batallas contra bots', async () => {
  const host = await env.player();
  const me = await host.api('/me');
  const code = me.referral.code;
  assert.match(code, /^[A-Z0-9]{7}$/);
  const reg = await env.api('/register', { method: 'POST', body: { username: 'Invitado' + (Date.now() % 10000), password: 'secreto123', ref: code } });
  assert.equal(reg.ok, true);
  const guest = await env.connect(reg.token, 'inv', reg.userId);
  assert.equal((await host.api('/me')).referral.invited, 1);
  const coins0 = (await host.api('/me')).profile.coins;
  const { startBotRecord, recordBotMatch, checkReferral } = await import('../server/services/progress.js');
  for (let i = 0; i < 3; i++) {
    const id = crypto.randomUUID();
    await startBotRecord(env.srv.db, id, guest.userId, 'bot_borrachos');
    await recordBotMatch(env.srv.db, { id, userId: guest.userId, crewId: 'bot_borrachos', result: 'loss', reason: 'ko', rounds: 3 });
    const paid = await checkReferral(env.srv.db, guest.userId);
    if (i < 2) assert.equal(paid, null);
    else assert.equal(paid.coins, 100);
  }
  assert.equal(await checkReferral(env.srv.db, guest.userId), null, 'solo una vez');
  const m = await host.api('/me');
  assert.equal(m.profile.coins, coins0 + 100);
  assert.equal(m.referral.rewarded, 1);
  // código propio o inválido no hace nada
  const self = await env.api('/register', { method: 'POST', body: { username: 'Raro' + (Date.now() % 10000), password: 'secreto123', ref: '<script>' } });
  assert.equal(self.ok, true);
  host.close(); guest.close();
});

test('eventos x2: doblan los doblones de bots y de partidas competitivas, pero NO los puntos de rango', async () => {
  const a = await env.player(), b = await env.player();
  await env.srv.db.query(`INSERT INTO game_events (name, multiplier, starts_at, ends_at) VALUES ('Fin de semana doble', 2, now() - interval '1 minute', now() + interval '1 hour')`);
  const { startBotRecord, recordBotMatch } = await import('../server/services/progress.js');
  const id = crypto.randomUUID();
  await startBotRecord(env.srv.db, id, a.userId, 'bot_borrachos');
  const bot = await recordBotMatch(env.srv.db, { id, userId: a.userId, crewId: 'bot_borrachos', result: 'win', reason: 'ko', rounds: 3 });
  assert.equal(bot.coins, 100);
  assert.match(bot.formula, /Fin de semana doble/);
  const { recordMatchEnd, currentSeason } = await import('../server/services/seasons.js');
  const season = await currentSeason(env.srv.db);
  const mid = crypto.randomUUID();
  await env.srv.db.query('INSERT INTO matches (id, season_id, mode, p0, p1, hero0, hero1) VALUES ($1,$2,$3,$4,$5,$6,$6)', [mid, season.id, 'public', a.userId, b.userId, 'h_barbaferro']);
  const r = await recordMatchEnd(env.srv.db, { id: mid, mode: 'public', userIds: [a.userId, b.userId], winner: 0, reason: 'ko', rounds: 3, finalHp: [3, 0] });
  assert.equal(r[a.userId].reward.coins, 200);
  assert.equal(r[a.userId].reward.rankPoints, 3, 'el rango no se multiplica');
  await env.srv.db.query(`UPDATE game_events SET ends_at = now() WHERE name = 'Fin de semana doble'`);
  a.close(); b.close();
});
