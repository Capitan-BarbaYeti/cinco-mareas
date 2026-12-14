import { store, h, clear, api, toast, cardEl, cardDetail, confirmBox, modal, busy, refreshMe, pirateHtml } from '../core.js';
import { CARD_BY_ID, HERO_BY_ID, COSMETIC_BY_ID, RARITY_LABEL, RARITIES } from '/shared/cards.js';
import { artImg } from '../art.js';
import { SFX } from '../sfx.js';

export async function renderShop(root) {
  let [{ shop }, { collection }] = await Promise.all([api('/shop'), api('/collection'), refreshMe({ maxAge: 5000 })]);
  const coinsEl = h('b', String(store.me.profile.coins));

  const buy = async (btn, kind, itemId, name, price, count = 1, { skipConfirm = false } = {}) => {
    const total = price * count;
    if (store.me.profile.coins < total) return toast(`No tienes suficientes doblones (te faltan ${total - store.me.profile.coins}).`, 'error');
    if (!skipConfirm && !(await confirmBox('Confirmar compra', `¿Comprar ${count > 1 ? count + ' × ' : ''}«${name}» por ${total} doblones? Te quedarán ${store.me.profile.coins - total}.`, 'Comprar'))) return;
    const run = async () => {
      const r = await api('/shop/buy', { method: 'POST', body: { kind, itemId, count } });
      await refreshMe();
      coinsEl.textContent = String(store.me.profile.coins);
      if (kind === 'chest') {
        const again = await openChests(r.opened || [{ chest: itemId, granted: r.granted, refund: 0 }], collection, {
          againLabel: `Abrir otro (${price} ●)`, canAgain: () => store.me.profile.coins >= price });
        collection = (await api('/collection')).collection;
        if (again) return run2();
      } else { toast(`Comprado: ${name}.`); SFX.coins(); }
      shop = (await api('/shop')).shop;
      collection = (await api('/collection')).collection;
      draw();
    };
    const run2 = async () => { count = 1; return run(); };
    await (btn ? busy(btn, run) : run());
  };

  const body = h('div');
  const draw = () => {
    clear(body);
    const pct = v => (v * 100 < 1 ? (v * 100).toFixed(1) : Math.round(v * 100)) + ' %';
    body.append(
      h('h2', 'Cofres'),
      h('p.small.muted', `En los cofres solo salen cartas de tu arena (${store.me.arena?.arena || 1}: ${store.me.arena?.name || ''}) y de las anteriores. `, h('a', { href: '#/arenas' }, 'Ver arenas')),
      h('div.chest-row', shop.chests.map(c => h('section.panel.chest-offer.' + c.id,
        h('div.chest-art', { html: artImg(c.id, { bg: false }) }),
        h('h3', c.name),
        h('p.small', `${c.size} cartas al azar${c.guarantee ? ` · al menos una ${RARITY_LABEL[c.guarantee].toLowerCase()} o mejor` : ''}`),
        h('ul.odds', RARITIES.map(r => h('li.r-' + r, h('span', RARITY_LABEL[r]), h('b', c.odds[r] ? pct(c.odds[r]) : '—')))),
        c.pool ? h('details.chest-pool', h('summary.small', `Solo cartas fantasmales (${c.pool.length}) · ver cuáles`), h('p.small', c.pool.map(id => CARD_BY_ID[id]?.name).filter(Boolean).join(' · '))) : null,
        c.refundChance ? h('p.small.gold-note', `✨ ${pct(c.refundChance)} de probabilidad de que te devuelva los ${c.price} doblones.`) : null,
        (shop.chestArena?.[c.id] || 1) > (store.me.arena?.arena || 1)
          ? h('a.btn.big', { href: '#/arenas' }, `🔒 Se desbloquea en la arena ${shop.chestArena[c.id]}`)
          : h('button.btn.gold.big', { onclick: e => buy(e.target, 'chest', c.id, c.name, c.price) }, `Abrir por ${c.price} ●`),
        h('div.row.multi-open', h('span.small.muted', 'Varios seguidos:'), ...[3, 5, 10].map(n => h('button.btn.small', {
          disabled: store.me.profile.coins < c.price * n || (shop.chestArena?.[c.id] || 1) > (store.me.arena?.arena || 1), title: `${n} cofres por ${c.price * n} doblones`,
          onclick: e => buy(e.target, 'chest', c.id, c.name, c.price, n) }, `×${n}`)))))),
      h('section.panel.row.spread', h('div', h('h2', '🏴‍☠️ Ropa y complementos para tu pirata'), h('p.small.muted', 'Se prueban y se compran en Mi pirata.')), h('a.btn.gold', { href: '#/pirata' }, 'Ir a Mi pirata')),
      h('h2', 'Cosméticos'),
      h('div.shop-row', shop.cosmetics.map(x => {
        const c = COSMETIC_BY_ID[x.id];
        return h('div.panel.shop-item', h('div.cardback.big.back-' + c.style), h('b', c.name),
          x.owned ? h('span.tag.gold', 'En tu poder') : h('button.btn.gold', { onclick: e => buy(e.target, 'cosmetic', x.id, c.name, x.price) }, `${x.price} ●`));
      })),
      h('h2', 'Cartas sueltas'), h('p.small.muted', 'Siempre las mismas cuatro. Las demás solo salen en los cofres.'),
      h('div.card-grid', shop.cards.map(x => {
        const c = CARD_BY_ID[x.id];
        return h('div.shop-card', cardEl(x.id, { qty: collection[x.id] || 0, locked: !collection[x.id] }),
          h('button.btn.small.gold', { onclick: e => buy(e.target, 'card', x.id, c.name, x.price) }, `${x.price} ●`));
      })));
  };
  clear(root).append(h('div.shop', h('div.row.spread', h('h1.title.sm', 'Tienda del puerto'), h('div.coinbox.big', h('span.coin-ico', '●'), coinsEl, ' doblones')),
    h('p.muted', 'Todo se paga con doblones ganados jugando. No hay pagos con dinero real.'), body));
  draw();
}

const GLOW = { rara: '#4aa0ff', epica: '#b070ff', legendaria: '#ffcc33' };

// ---------- Apertura de cofres ----------
// Primero se toca el cofre. Luego sale UNA carta grande boca abajo: tócala para
// darle la vuelta y vuelve a tocar para pasar a la siguiente. Si la carta es rara
// o mejor, el dorso ya brilla de su color (¡suspense!). Lo mejor sale al final.
export function openChest(chestId, granted, collectionBefore) {
  return openChests([{ chest: chestId, granted, refund: 0 }], collectionBefore);
}
export function openChests(results, collectionBefore = {}, { againLabel, canAgain } = {}) {
  const rank = id => RARITIES.indexOf(CARD_BY_ID[id].rarity);
  const queue = [];
  results.forEach((r, ci) => {
    [...r.granted].sort((a, b) => rank(a) - rank(b)).forEach(id => queue.push({ id, ci }));
    if (r.refund) queue.push({ refund: r.refund, ci });
  });
  const best = queue.filter(q => q.id).map(q => CARD_BY_ID[q.id].rarity).sort((a, b) => RARITIES.indexOf(b) - RARITIES.indexOf(a))[0];
  const glow = GLOW[best] || null;
  const chestId = results[0].chest;
  return new Promise(resolve => {
    const close = v => { wrap.remove(); document.removeEventListener('keydown', key); resolve(v); };
    const chest = h('div.oc-chest', { html: artImg(chestId, { bg: false }) });
    const aura = h('div.oc-aura' + (glow ? '.on' : ''));
    if (glow) aura.style.setProperty('--glow', glow);
    const stage = h('div.oc-stage', aura, chest, results.length > 1 ? h('span.oc-count', `×${results.length}`) : null);
    const hint = h('p.oc-hint', results.length > 1 ? `Toca para abrir los ${results.length} cofres` : 'Toca el cofre para abrirlo');
    const flipBox = h('div.flip-zone', { hidden: true });
    const counter = h('p.oc-counter');
    const skip = h('button.btn.small.oc-skip', { onclick: () => summary() }, 'Ver todas');
    const wrap = h('div.oc-wrap.oc-flip.' + chestId, { role: 'dialog', 'aria-label': 'Apertura de cofre' }, skip, stage, hint, counter, flipBox);
    document.body.append(wrap);
    const key = e => { if (e.key === 'Escape') summary(); else if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); step(); } };
    document.addEventListener('keydown', key);
    const seen = { ...collectionBefore };
    const isNew = queue.map(q => { if (!q.id) return false; const n = !seen[q.id]; seen[q.id] = (seen[q.id] || 0) + 1; return n; });
    let opened = false, idx = -1, flipped = false, cur = null, done = false;

    function show(i) {
      idx = i; flipped = false;
      const q = queue[i];
      const rar = q.id ? CARD_BY_ID[q.id].rarity : 'legendaria';
      const front = q.id
        ? h('div.flip-front.r-' + rar, cardEl(q.id), isNew[i] ? h('span.oc-new', '¡NUEVA!') : null, h('span.oc-rar', RARITY_LABEL[rar]))
        : h('div.flip-front.refund', h('div.refund-coin', '●'), h('b', '¡Cofre de oro!'), h('p', `Te devolvemos ${q.refund} doblones`));
      const back = h('div.flip-back', h('div.cardback.big.back-' + (store.me?.profile?.cardBack ? (store.me.profile.cardBack.replace('back_', '')) : 'classic')), h('span.flip-q', '?'));
      const g = q.id ? GLOW[rar] : GLOW.legendaria;
      cur = h('div.flip-card' + (g ? '.glowing' : ''), h('div.flip-inner', back, front));
      if (g) cur.style.setProperty('--glow', g);
      clear(flipBox).append(cur);
      counter.textContent = `Carta ${i + 1} de ${queue.length}` + (results.length > 1 ? ` · cofre ${q.ci + 1} de ${results.length}` : '');
      hint.textContent = 'Toca la carta para darle la vuelta';
    }
    function step() {
      if (done) return;
      if (!opened) return open();
      if (idx < 0) return;
      if (!flipped) {
        flipped = true; cur.classList.add('flipped');
        const q = queue[idx];
        if (!q.id) SFX.coins(); else { const r = CARD_BY_ID[q.id].rarity; if (r === 'legendaria') SFX.win(); else if (r === 'epica') SFX.heal(); else SFX.card(); }
        hint.textContent = idx + 1 < queue.length ? 'Toca otra vez para la siguiente' : 'Toca para terminar';
        return;
      }
      if (idx + 1 < queue.length) show(idx + 1); else summary();
    }
    function open() {
      if (opened) return; opened = true;
      hint.textContent = '';
      chest.classList.add('shake'); aura.classList.add('charge');
      setTimeout(() => {
        chest.classList.remove('shake'); chest.classList.add('burst'); aura.classList.add('burst');
        setTimeout(() => { stage.hidden = true; flipBox.hidden = false; show(0); }, 450);
      }, glow ? 1700 : 1000);
    }
    function summary() {
      if (done) return; done = true;
      stage.hidden = true; skip.hidden = true; counter.textContent = ''; hint.textContent = '';
      const refund = results.reduce((a, r) => a + (r.refund || 0), 0);
      clear(flipBox).append(h('div.oc-summary',
        h('h2', results.length > 1 ? `Has abierto ${results.length} cofres` : '¡Esto es lo que había!'),
        refund ? h('p.gold-note', `✨ ¡Te han devuelto ${refund} doblones!`) : null,
        h('div.oc-cards', queue.filter(q => q.id).map((q, i) => {
          const k = CARD_BY_ID[q.id]; const el = h('div.oc-card.r-' + k.rarity, cardEl(q.id, { compact: true, onClick: () => cardDetail(q.id) }), isNew[queue.indexOf(q)] ? h('span.oc-new', '¡NUEVA!') : null);
          if (GLOW[k.rarity]) el.style.setProperty('--glow', GLOW[k.rarity]); return el;
        })),
        h('div.row.center', h('button.btn.gold.big.oc-done', { onclick: () => close(false) }, '¡Al mazo!'),
          againLabel && canAgain && canAgain() ? h('button.btn.big', { onclick: () => close(true) }, againLabel) : null)));
      flipBox.hidden = false;
    }
    chest.addEventListener('click', open);
    flipBox.addEventListener('click', e => { if (!e.target.closest('.oc-summary')) step(); });
    setTimeout(() => { if (!opened) hint.classList.add('pulse'); }, 1500);
  });
}
