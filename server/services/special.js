// Cartas especiales (Capitán BarbaYeti): solo para quien está en la última arena
// y además tiene rango Capitán o superior en la temporada actual.
import { CARD_BY_ID } from '../../shared/cards.js';
import { SPECIAL_RULES } from '../../shared/arenas.js';
import { rankIndex, RANKS } from '../../shared/ranks.js';

export async function specialStatus(q, userId) {
  const u = await q.one('SELECT arena FROM users WHERE id = $1', [userId]);
  // Sin crear temporadas aquí: puede llamarse dentro de una transacción.
  const s = await q.one(`SELECT st.points FROM season_stats st JOIN seasons se ON se.id = st.season_id
    WHERE st.user_id = $1 AND se.starts_at <= now() AND se.ends_at > now() ORDER BY se.id DESC LIMIT 1`, [userId]);
  const r = SPECIAL_RULES.barbayeti;
  const arenaOk = (u?.arena || 1) >= r.arena, rankOk = rankIndex(s?.points || 0) >= r.rank;
  return { ok: arenaOk && rankOk, arenaOk, rankOk };
}
export const isSpecial = id => !!CARD_BY_ID[id]?.special;
export function specialReason(who = 'Necesitas') {
  const r = SPECIAL_RULES.barbayeti;
  return `${who} estar en la arena ${r.arena} y tener rango ${RANKS[r.rank].name} o superior para conseguir al Capitán BarbaYeti.`;
}
