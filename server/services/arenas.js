// Copas y arenas.
import { ARENAS, arenaByTrophies, arenaInfo } from '../../shared/arenas.js';

export async function info(db, userId) {
  const u = await db.one('SELECT trophies, arena FROM users WHERE id = $1', [userId]);
  return arenaInfo(u?.trophies || 0, u?.arena || 1);
}

// Suma (o resta) copas. Nunca por debajo del suelo de la arena más alta alcanzada.
// Al llegar a arenas nuevas da sus premios (doblones + cofres de regalo).
export async function addTrophies(db, lobby, userId, delta, why = '') {
  if (!delta || typeof userId !== 'number') return null;
  const res = await db.tx(async t => {
    const u = await t.one('SELECT trophies, arena FROM users WHERE id = $1 FOR UPDATE', [userId]);
    if (!u) return null;
    const floor = ARENAS[u.arena - 1].min;
    const trophies = Math.max(floor, u.trophies + delta);
    const reached = Math.max(u.arena, arenaByTrophies(trophies).n);
    const rewards = [];
    for (let n = u.arena + 1; n <= reached; n++) {
      const a = ARENAS[n - 1], r = a.reward || {};
      if (r.coins) {
        await t.query('UPDATE users SET coins = coins + $1 WHERE id = $2', [r.coins, userId]);
        await t.query(`INSERT INTO ledger (user_id, amount, reason, detail) VALUES ($1, $2, 'arena_nueva', $3)`, [userId, r.coins, JSON.stringify({ arena: n })]);
      }
      for (const c of r.chests || []) await t.query(`INSERT INTO gift_chests (user_id, chest_id, note, from_name) VALUES ($1, $2, $3, 'Arenas')`, [userId, c, `¡Llegaste a ${a.name}!`]);
      rewards.push({ arena: n, name: a.name, icon: a.icon, coins: r.coins || 0, chests: r.chests || [] });
    }
    await t.query('UPDATE users SET trophies = $2, arena = $3 WHERE id = $1', [userId, trophies, reached]);
    return { before: u.trophies, trophies, delta: trophies - u.trophies, arena: reached, rewards };
  });
  if (res && lobby) {
    for (const r of res.rewards) {
      lobby.send(userId, 'arena:up', r);
    }
    lobby.send(userId, 'gift:update', {});
  }
  return res;
}
