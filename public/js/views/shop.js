import { store, h, clear, api, toast, cardEl, confirmBox, modal, busy, refreshMe, heroArt } from '../core.js';
import { CARD_BY_ID, HERO_BY_ID, COSMETIC_BY_ID, RARITY_LABEL } from '/shared/cards.js';
import { artImg } from '../art.js';

export async function renderShop(root) {
  let shop = (await api('/shop')).shop;
  let collection = (await api('/collection')).collection;
  await refreshMe();
  const coinsEl = h('b', String(store.me.profile.coins));

  const buy = async (btn, kind, itemId, name, price) => {
    if (store.me.profile.coins < price) return toast(`No tienes suficientes doblones (te faltan ${price - store.me.profile.coins}).`, 'error');
    if (!(await confirmBox('Confirmar compra', `¿Comprar «${name}» por ${price} doblones? Te quedarán ${store.me.profile.coins - price}.`, 'Comprar'))) return;
    await busy(btn, async () => {
      const r = await api('/shop/buy', { method: 'POST', body: { kind, itemId } });
      await refreshMe();
      coinsEl.textContent = String(store.me.profile.coins);
      if (kind === 'pack') {
        await modal('¡Cofre abierto!', h('div.pack-open', r.granted.map((id, i) => {
          const c = cardEl(id); c.style.animationDelay = `${i * 0.25}s`; c.classList.add('reveal'); return c;
        })), [{ label: '¡Genial!', primary: true }]);
      } else toast(`Comprado: ${name}.`);
      shop = (await api('/shop')).shop;
      collection = (await api('/collection')).collection;
      draw();
    });
  };

  const body = h('div');
  const draw = () => {
    clear(body);
    const odds = Object.entries(shop.pack.odds).map(([r, p]) => `${RARITY_LABEL[r]} ${Math.round(p * 100)} %`).join(' · ');
    body.append(
      h('section.panel.pack-offer',
        h('div.pack-art', { html: artImg('chest', { bg: false }) }),
        h('div', h('h2', shop.pack.name), h('p', `${shop.pack.size} cartas al azar.`), h('p.muted.small', `Probabilidad por carta: ${odds}`),
          h('button.btn.gold.big', { onclick: e => buy(e.target, 'pack', 'pack_basic', shop.pack.name, shop.pack.price) }, `Abrir por ${shop.pack.price} ●`))),
      h('h2', 'Héroes'),
      h('div.shop-row', shop.heroes.map(x => {
        const hero = HERO_BY_ID[x.id];
        return h('div.panel.shop-item', heroArt(x.id), h('b', hero.name), h('p.small.muted', hero.desc),
          x.owned ? h('span.tag.gold', 'En tu poder') : h('button.btn.gold', { onclick: e => buy(e.target, 'hero', x.id, hero.name, x.price) }, `${x.price} ●`));
      })),
      h('h2', 'Cosméticos'),
      h('div.shop-row', shop.cosmetics.map(x => {
        const c = COSMETIC_BY_ID[x.id];
        return h('div.panel.shop-item', h('div.cardback.big.back-' + c.style), h('b', c.name),
          x.owned ? h('span.tag.gold', 'En tu poder') : h('button.btn.gold', { onclick: e => buy(e.target, 'cosmetic', x.id, c.name, x.price) }, `${x.price} ●`));
      })),
      h('h2', 'Cartas sueltas'),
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
