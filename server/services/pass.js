// Pase de temporada: experiencia por jugar y por misiones; 30 niveles de premios.
import { GAME_CONFIG } from '../../shared/config.js';
import { COSMETIC_BY_ID } from '../../shared/cards.js';
import { pirateItem } from '../../shared/pirate.js';
import { HttpError } from '../errors.js';
import { currentSeason } from './seasons.js';

const PC = () => GAME_CONFIG.pass;
export function rewardLabel(r) {
  if (r.coins) return `${r.coins} doblones`;
  if (r.chest) { const c = GAME_CONFIG.economy.chests.find(x => x.id === r.chest); return `${r.n > 1 ? r.n + ' × ' : ''}${c?.name || 'Cofre'}`; }
  if (r.item) { const [, cat, id] = r.item.split(':'); return pirateItem(cat, id)?.name || 'Pieza de pirata'; }
  if (r.cosmetic) return COSMETIC_BY_ID[r.cosmetic]?.name || 'Cosmético';
  return '?';
}

async function row(db, userId) {
  const season = await currentSeason(db);
  const r = await db.one('SELECT xp, claimed, premium FROM season_pass WHERE user_id = $1 AND season_id = $2', [userId, season.id]);
  return { season, xp: r?.xp || 0, claimed: r?.claimed || [], premium: !!r?.premium };
}
const levelOf = xp => Math.min(PC().levels, Math.floor(xp / PC().xpPerLevel));

export async function info(db, userId) {
  const { season, xp, claimed } = await row(db, userId);
  const level = levelOf(xp);
  return {
    season: { id: season.id, name: season.name, endsAt: season.ends_at }, xp, level, levels: PC().levels, xpPerLevel: PC().xpPerLevel,
    xpInLevel: level >= PC().levels ? PC().xpPerLevel : xp % PC().xpPerLevel, xpRules: PC().xp,
    rewards: PC().rewards.map((r, i) => ({ level: i + 1, ...r, label: rewardLabel(r), unlocked: level >= i + 1, claimed: claimed.includes(i + 1) })),
    claimable: PC().rewards.filter((_, i) => level >= i + 1 && !claimed.includes(i + 1)).length,
  };
}

export async function addXp(db, lobby, userId, amount) {
  if (!amount || typeof userId !== 'number') return;
  const season = await currentSeason(db);
  const before = (await db.one('SELECT xp FROM season_pass WHERE user_id = $1 AND season_id = $2', [userId, season.id]))?.xp || 0;
  const r = await db.one(`INSERT INTO season_pass (user_id, season_id, xp) VALUES ($1, $2, $3)
    ON CONFLICT (user_id, season_id) DO UPDATE SET xp = season_pass.xp + EXCLUDED.xp RETURNING xp`, [userId, season.id, amount]);
  const l0 = levelOf(before), l1 = levelOf(r.xp);
  if (l1 > l0) lobby?.send(userId, 'notice', { text: `⭐ ¡Subes al nivel ${l1} del pase de temporada! Recoge tu premio en Temporada.` });
  lobby?.send(userId, 'pass:update', {});
}

export async function claim(db, userId, level) {
  level = Math.trunc(Number(level));
  const reward = PC().rewards[level - 1];
  if (!reward) throw new HttpError(404, 'Ese nivel no existe.');
  const season = await currentSeason(db);
  return db.tx(async t => {
    const r = await t.one('SELECT xp, claimed FROM season_pass WHERE user_id = $1 AND season_id = $2 FOR UPDATE', [userId, season.id]);
    if (!r || levelOf(r.xp) < level) throw new HttpError(400, 'Aún no has llegado a ese nivel.');
    if (r.claimed.includes(level)) throw new HttpError(409, 'Ya lo has recogido.');
    await t.query('UPDATE season_pass SET claimed = array_append(claimed, $3) WHERE user_id = $1 AND season_id = $2', [userId, season.id, level]);
    const out = { level, label: rewardLabel(reward) };
    if (reward.coins) {
      out.coins = (await t.one('UPDATE users SET coins = coins + $1 WHERE id = $2 RETURNING coins', [reward.coins, userId])).coins;
      await t.query(`INSERT INTO ledger (user_id, amount, reason, detail) VALUES ($1, $2, 'pase', $3)`, [userId, reward.coins, JSON.stringify({ level })]);
    }
    if (reward.chest) {
      out.gifts = [];
      for (let i = 0; i < (reward.n || 1); i++) out.gifts.push((await t.one(`INSERT INTO gift_chests (user_id, chest_id, note, from_name) VALUES ($1, $2, $3, 'Pase de temporada') RETURNING id`, [userId, reward.chest, `Nivel ${level} del pase`])).id);
    }
    if (reward.item || reward.cosmetic) await t.query('INSERT INTO owned_items (user_id, item_id) VALUES ($1, $2) ON CONFLICT DO NOTHING', [userId, reward.item || reward.cosmetic]);
    return out;
  });
}
