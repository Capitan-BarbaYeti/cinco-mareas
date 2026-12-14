// Repetidas: desguazar por doblones e intercambiar con otros piratas.
import { h, clear, api, toast, cardEl, confirmBox, busy, on, refreshMe, store } from '../core.js';
import { CARD_BY_ID, RARITY_LABEL, RARITIES } from '/shared/cards.js';
import { GAME_CONFIG } from '/shared/config.js';

const name = id => CARD_BY_ID[id]?.name || id;
const listText = obj => Object.entries(obj).map(([id, n]) => `${name(id)} ×${n}`).join(', ');
const STATUS = { open: 'Abierta', accepted: 'Aceptada', declined: 'Rechazada', cancelled: 'Cancelada', expired: 'Caducada' };

export async function renderSpares(box) {
  const eco = GAME_CONFIG.economy;
  let mine = {}, trades = [];
  const scrapBox = h('section.panel'), tradeBox = h('section.panel'), listBox = h('section.panel');
  clear(box).append(
    h('p.small.muted', `Las «repetidas» son las copias que te sobran: conservas siempre 1 de cada carta y las que usa tu mazo activo. Reúne ${eco.portraitCopies} copias de una carta a la vez para desbloquear su retrato (logro).`),
    h('div.grid2', scrapBox, tradeBox), listBox);

  async function load() {
    [mine, trades] = await Promise.all([api('/spares').then(r => r.spares), api('/trades').then(r => r.trades)]);
    drawScrap(); drawTrades();
  }

  // ---------- Desguace ----------
  function drawScrap() {
    const ids = Object.keys(mine).sort((a, b) => RARITIES.indexOf(CARD_BY_ID[b].rarity) - RARITIES.indexOf(CARD_BY_ID[a].rarity) || name(a).localeCompare(name(b)));
    const total = ids.reduce((acc, id) => acc + mine[id] * eco.scrapValue[CARD_BY_ID[id].rarity], 0);
    clear(scrapBox).append(h('h2', '🔨 Desguazar repetidas'),
      h('p.small', 'Por cada copia: ', RARITIES.map(r => h('span.tag.r-' + r, `${RARITY_LABEL[r]} ${eco.scrapValue[r]} ●`))),
      ids.length ? h('ul.spare-list', ids.map(id => {
        const c = CARD_BY_ID[id], n = h('input', { type: 'number', min: 1, max: mine[id], value: mine[id], style: { width: '4rem' }, 'aria-label': `Copias de ${c.name}` });
        return h('li.spare.r-' + c.rarity, h('b', c.name), h('span.small.muted', ` ${RARITY_LABEL[c.rarity]} · te sobran ${mine[id]}`),
          h('span.spare-act', n, h('button.btn.small.danger', { onclick: async e => {
            const k = Number(n.value), coins = k * eco.scrapValue[c.rarity];
            if (!(await confirmBox('Desguazar', `¿Desguazar ${k} × ${c.name} por ${coins} doblones? No se puede deshacer.`, 'Desguazar'))) return;
            busy(e.target, async () => { const r = await api('/scrap', { method: 'POST', body: { cardId: id, n: k } }); toast(`+${r.coins} doblones.`); await refreshMe(); await load(); });
          } }, 'Desguazar')));
      })) : h('p.muted', 'No tienes cartas repetidas.'),
      ...(ids.length ? [h('p.small.muted', `Si desguazaras todas, sacarías ${total} doblones.`)] : []));
  }

  // ---------- Proponer intercambio ----------
  function drawTrades() {
    const who = h('input', { placeholder: 'Nombre del pirata', maxlength: 16, 'aria-label': 'Con quién' });
    const friends = (store.me?.friends || []).map(f => h('option', { value: f.username }));
    const dl = h('datalist', { id: 'trade-friends' }, friends); who.setAttribute('list', 'trade-friends');
    const theirsBox = h('div');
    const give = {}, want = {};
    const sideSel = (spares, target, label) => {
      const ids = Object.keys(spares);
      if (!ids.length) return h('p.small.muted', label === 'das' ? 'No tienes repetidas para ofrecer.' : 'No tiene repetidas.');
      return h('ul.spare-list.pickable', ids.map(id => {
        const n = h('input', { type: 'number', min: 0, max: Math.min(10, spares[id]), value: 0, style: { width: '3.6rem' }, 'aria-label': `${name(id)}`,
          oninput: e => { const v = Math.max(0, Math.min(Number(e.target.max), Math.trunc(Number(e.target.value) || 0))); if (v) target[id] = v; else delete target[id]; } });
        return h('li.spare.r-' + CARD_BY_ID[id].rarity, h('b', name(id)), h('span.small.muted', ` (${spares[id]})`), h('span.spare-act', n));
      }));
    };
    const send = h('button.btn.gold', { disabled: true, onclick: e => busy(e.target, async () => {
      if (!Object.keys(give).length || !Object.keys(want).length) { toast('Elige al menos una carta que das y una que pides.', 'error'); return; }
      await api('/trades', { method: 'POST', body: { to: who.value.trim(), give, want } });
      toast('Oferta enviada.'); await load();
    }) }, 'Enviar oferta');
    const look = h('button.btn.small', { onclick: e => busy(e.target, async () => {
      const r = await api('/spares/' + encodeURIComponent(who.value.trim()));
      for (const k of Object.keys(want)) delete want[k];
      const f = await api('/trades/fee?to=' + encodeURIComponent(who.value.trim())).catch(() => ({}));
      clear(theirsBox).append(h('h3', `Pides a ${r.user}`), sideSel(r.spares, want, 'pides'),
        f.fee ? h('p.small.locked-note', `🏆 Os separan ${f.gap} copas: este intercambio cuesta ${f.fee} doblones a cada uno (se cobra al aceptarlo).`) : h('p.small.muted', '🏆 Estáis cerca en copas: el intercambio es gratis.'));
      send.disabled = !Object.keys(r.spares).length;
    }) }, 'Ver sus repetidas');
    clear(tradeBox).append(h('h2', '🔄 Proponer intercambio'),
      h('div.row.newmsg', who, dl, look),
      h('h3', 'Das'), sideSel(mine, give, 'das'), theirsBox, send,
      h('p.small.muted', `Hasta 3 cartas por lado y ${eco.maxOpenTrades} ofertas abiertas. Caducan a las ${eco.tradeHours} h.`));

    const incoming = trades.filter(t => t.status === 'open' && !t.mine), outgoing = trades.filter(t => t.status === 'open' && t.mine), past = trades.filter(t => t.status !== 'open');
    const row = t => h('li.trade.panel',
      h('div.row.spread', h('b', t.mine ? `Para ${t.toName}` : `De ${t.fromName}`), h('span.small.muted', `${STATUS[t.status]} · ${new Date(t.resolvedAt || t.createdAt).toLocaleString('es-ES')}`)),
      h('div.small', t.mine ? 'Das: ' : 'Te da: ', h('b', listText(t.give))),
      h('div.small', t.mine ? 'Pides: ' : 'Te pide: ', h('b', listText(t.want))),
      t.fee ? h('div.small.locked-note', `Peaje por diferencia de copas: ${t.fee} doblones cada uno`) : null,
      t.status !== 'open' ? null : t.mine
        ? h('button.btn.small', { onclick: e => busy(e.target, async () => { await api(`/trades/${t.id}/cancel`, { method: 'POST' }); toast('Oferta cancelada.'); await load(); }) }, 'Cancelar')
        : h('div.row', h('button.btn.small.gold', { onclick: async e => {
            if (!(await confirmBox('Aceptar intercambio', `Recibes ${listText(t.give)} y entregas ${listText(t.want)}.${t.fee ? ` Por la diferencia de copas, pagáis ${t.fee} doblones cada uno.` : ''} ¿Aceptar?`, 'Aceptar'))) return;
            busy(e.target, async () => { await api(`/trades/${t.id}/accept`, { method: 'POST' }); toast('¡Intercambio hecho!'); await refreshMe(); await load(); });
          } }, 'Aceptar'),
          h('button.btn.small.danger', { onclick: e => busy(e.target, async () => { await api(`/trades/${t.id}/decline`, { method: 'POST' }); toast('Oferta rechazada.'); await load(); }) }, 'Rechazar')));
    clear(listBox).append(h('h2', 'Ofertas'),
      h('h3', `Recibidas (${incoming.length})`), incoming.length ? h('ul.trades', incoming.map(row)) : h('p.small.muted', 'Ninguna.'),
      h('h3', `Enviadas (${outgoing.length})`), outgoing.length ? h('ul.trades', outgoing.map(row)) : h('p.small.muted', 'Ninguna.'),
      ...(past.length ? [h('details', h('summary', `Últimos 7 días (${past.length})`), h('ul.trades', past.map(row)))] : []));
  }

  const off = on('trade:update', () => load().catch(() => {}));
  await load();
  return off;
}
