import { store, h, clear, api, toast, cardEl, confirmBox, modal, busy, refreshMe, pirateHtml } from '../core.js';
import { CARD_BY_ID, HERO_BY_ID, COSMETIC_BY_ID, RARITY_LABEL, RARITIES } from '/shared/cards.js';
import { artImg } from '../art.js';

export async function renderShop(root) {
  let [{ shop }, { collection }] = await Promise.all([api('/shop'), api('/collection'), refreshMe({ maxAge: 5000 })]);
  const coinsEl = h('b', String(store.me.profile.coins));

  const buy = async (btn, kind, itemId, name, price) => {
    if (store.me.profile.coins < price) return toast(`No tienes suficientes doblones (te faltan ${price - store.me.profile.coins}).`, 'error');
    if (!(await confirmBox('Confirmar compra', `¿Comprar «${name}» por ${price} doblones? Te quedarán ${store.me.profile.coins - price}.`, 'Comprar'))) return;
    await busy(btn, async () => {
      const r = await api('/shop/buy', { method: 'POST', body: { kind, itemId } });
      await refreshMe();
      coinsEl.textContent = String(store.me.profile.coins);
      if (kind === 'chest') await openChest(itemId, r.granted, collection);
      else toast(`Comprado: ${name}.`);
      shop = (await api('/shop')).shop;
      collection = (await api('/collection')).collection;
      draw();
    });
  };

  const body = h('div');
  const draw = () => {
    clear(body);
    const pct = v => (v * 100 < 1 ? (v * 100).toFixed(1) : Math.round(v * 100)) + ' %';
    body.append(
      h('h2', 'Cofres'),
      h('div.chest-row', shop.chests.map(c => h('section.panel.chest-offer.' + c.id,
        h('div.chest-art', { html: artImg(c.id, { bg: false }) }),
        h('h3', c.name),
        h('p.small', `${c.size} cartas al azar${c.guarantee ? ` · al menos una ${RARITY_LABEL[c.guarantee].toLowerCase()} o mejor` : ''}`),
        h('ul.odds', RARITIES.map(r => h('li.r-' + r, h('span', RARITY_LABEL[r]), h('b', pct(c.odds[r] || 0))))),
        h('button.btn.gold.big', { onclick: e => buy(e.target, 'chest', c.id, c.name, c.price) }, `Abrir por ${c.price} ●`)))),
      h('h2', '🧵 Sastrería pirata'),
      h('p.small.muted', 'Piezas para tu pirata. Toca una para verla puesta en ', h('a', { href: '#/pirata' }, 'Mi pirata'), '. Los tonos de piel son gratis.'),
      ...shop.pirate.map(c => h('div.tailor-cat', h('h3', c.label), h('div.tailor-row', c.items.map(x => {
        const trial = { ...(store.me.profile.look || {}), [c.id]: c.id === 'extras' ? [x.id] : x.id };
        return h('div.panel.tailor-item' + (x.owned ? '.owned' : ''),
          h('div.thumb', { html: pirateHtml(trial, { bg: false }) }), h('b.small', x.name),
          x.owned ? h('span.tag.gold', 'En tu poder') : h('button.btn.small.gold', { onclick: e => buy(e.target, 'pirate', `${c.id}:${x.id}`, x.name, x.price) }, `${x.price} ●`));
      })))),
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

// ---------- Apertura de cofre ----------
// Las cartas normales salen primero y lo especial al final. Si dentro hay algo
// raro o mejor, el cofre brilla del color de la mejor carta mientras tiembla.
const GLOW = { rara: '#4aa0ff', epica: '#b070ff', legendaria: '#ffcc33' };
function openChest(chestId, granted, collectionBefore) {
  const rank = id => RARITIES.indexOf(CARD_BY_ID[id].rarity);
  const cards = [...granted].sort((a, b) => rank(a) - rank(b));
  const best = CARD_BY_ID[cards[cards.length - 1]].rarity;
  const glow = GLOW[best] || null;
  return new Promise(resolve => {
    const chest = h('div.oc-chest', { html: artImg(chestId, { bg: false }) });
    const aura = h('div.oc-aura' + (glow ? '.on' : ''));
    if (glow) aura.style.setProperty('--glow', glow);
    const stage = h('div.oc-stage', aura, chest);
    const row = h('div.oc-cards');
    const hint = h('p.oc-hint', 'Toca el cofre para abrirlo');
    const done = h('button.btn.gold.big.oc-done', { hidden: true, onclick: () => { wrap.remove(); resolve(); } }, '¡Al mazo!');
    const skip = h('button.btn.small.oc-skip', { onclick: () => revealAll(true) }, 'Saltar');
    const wrap = h('div.oc-wrap.' + chestId, { role: 'dialog', 'aria-label': 'Apertura de cofre' }, skip, stage, hint, row, done);
    document.body.append(wrap);
    let opened = false, shown = 0, timer = null;
    const seen = { ...collectionBefore };
    const showNext = () => {
      if (shown >= cards.length) { clearInterval(timer); done.hidden = false; skip.hidden = true; hint.textContent = ''; return; }
      const id = cards[shown++];
      const k = CARD_BY_ID[id];
      const isNew = !seen[id]; seen[id] = (seen[id] || 0) + 1;
      const last = shown === cards.length && k.rarity !== 'comun';
      const holder = h('div.oc-card' + (last ? '.special' : '') + '.r-' + k.rarity,
        cardEl(id), isNew ? h('span.oc-new', '¡NUEVA!') : null, h('span.oc-rar', RARITY_LABEL[k.rarity]));
      if (GLOW[k.rarity]) holder.style.setProperty('--glow', GLOW[k.rarity]);
      row.append(holder);
      if (last) { clearInterval(timer); setTimeout(() => { timer = setInterval(showNext, 650); }, 1300); }
    };
    function revealAll(fast) {
      if (!opened) open();
      if (fast) { clearInterval(timer); while (shown < cards.length) showNext(); showNext(); }
    }
    function open() {
      if (opened) return; opened = true;
      hint.textContent = '';
      chest.classList.add('shake');
      aura.classList.add('charge');
      setTimeout(() => {
        chest.classList.remove('shake'); chest.classList.add('burst'); aura.classList.add('burst');
        stage.classList.add('opened');
        setTimeout(() => { showNext(); timer = setInterval(showNext, 650); }, 450);
      }, glow ? 1900 : 1200);
    }
    chest.addEventListener('click', open);
    setTimeout(() => { if (!opened) hint.classList.add('pulse'); }, 1500);
  });
}
