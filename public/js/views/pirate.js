// Mi pirata: editor del personaje. Las piezas gratis se ponen sin más;
// las de pago se compran aquí mismo o en la Tienda.
import { store, h, clear, api, toast, busy, confirmBox, refreshMe, pirateArt, pirateHtml } from '../core.js';
import { PIRATE_CATS, normalizeLook, canUse, pirateItemKey, DEFAULT_LOOK } from '/shared/pirate.js';
import { RANKS } from '/shared/ranks.js';

export async function renderPirate(root) {
  await refreshMe({ maxAge: 3000 });
  let look = normalizeLook(store.me.profile.look);
  const saved = JSON.stringify(look);
  let cat = 'piel';
  const owned = () => new Set(store.me.profile.owned);
  const preview = h('div.pirate-preview');
  const tabs = h('div.tabs.pirate-tabs');
  const grid = h('div.pirate-grid');
  const saveBtn = h('button.btn.gold.big', { onclick: e => busy(e.target, save) }, 'Guardar mi pirata');
  const dirty = () => JSON.stringify(look) !== saved;

  async function save() {
    await api('/me', { method: 'PUT', body: { look } });
    await refreshMe(); toast('¡Tu pirata está listo para zarpar!');
    location.hash = '#/inicio';
  }
  function drawPreview() { clear(preview).append(pirateArt(look)); saveBtn.disabled = !dirty(); }
  function drawTabs() {
    clear(tabs).append(...PIRATE_CATS.map(c => h('button.tab' + (c.id === cat ? '.on' : ''), { onclick: () => { cat = c.id; drawTabs(); drawGrid(); } }, c.label)));
  }
  function drawGrid() {
    const c = PIRATE_CATS.find(x => x.id === cat);
    const own = owned();
    clear(grid).append(...c.items.map(it => {
      const usable = canUse(c.id, it.id, own);
      const on = c.multi ? look[c.id].includes(it.id) : look[c.id] === it.id;
      const trial = c.multi ? { ...look, [c.id]: on ? look[c.id] : [...look[c.id], it.id] } : { ...look, [c.id]: it.id };
      const thumb = it.color && c.id !== 'piel'
        ? h('div.swatch', { style: { background: it.color } })
        : h('div.thumb', { html: pirateHtml(trial, { bg: false }) });
      let foot;
      if (usable) foot = h('span.small', it.price ? '✔ Tuyo' : 'Gratis');
      else if (it.unlockRank != null) foot = h('span.small.locked-note', `🔒 Llega a ${RANKS[it.unlockRank].name}`);
      else if (it.pass) foot = h('span.small.locked-note', `⭐ Pase, nivel ${it.pass}`);
      else foot = h('button.btn.small.gold', { onclick: ev => { ev.stopPropagation(); buy(ev.target, c, it); } }, `${it.price} ●`);
      return h('button.pirate-opt' + (on ? '.on' : '') + (usable ? '' : '.locked') + (it.id === 'fantasma' ? '.ghost' : ''), {
        title: it.desc || it.name,
        onclick: () => {
          if (c.multi) look[c.id] = on ? look[c.id].filter(x => x !== it.id) : [...look[c.id], it.id];
          else look[c.id] = it.id;
          if (!usable) toast(it.pass ? `Pieza exclusiva del pase de temporada (nivel ${it.pass}). Te la enseño, pero aún no puedes guardarla.` : it.unlockRank != null ? `Esta piel se gana al llegar a ${RANKS[it.unlockRank].name}. Te la enseño, pero aún no puedes guardarla.` : `Te lo enseño puesto. Para guardarlo, cómpralo por ${it.price} doblones.`);
          drawPreview(); drawGrid();
        },
      }, thumb, h('b.small', it.name), foot);
    }));
  }
  async function buy(btn, c, it) {
    if (!(await confirmBox('Comprar', `¿Comprar «${it.name}» por ${it.price} doblones?`, 'Comprar'))) return;
    await busy(btn, async () => {
      await api('/shop/buy', { method: 'POST', body: { kind: 'pirate', itemId: `${c.id}:${it.id}` } });
      await refreshMe(); toast(`¡${it.name} es tuyo!`);
      if (c.multi) { if (!look[c.id].includes(it.id)) look[c.id] = [...look[c.id], it.id]; } else look[c.id] = it.id;
      drawPreview(); drawGrid();
    });
  }
  function locked() {
    const own = owned();
    return PIRATE_CATS.flatMap(c => (c.multi ? look[c.id] : [look[c.id]]).filter(id => !canUse(c.id, id, own)));
  }
  const random = () => {
    const own = owned();
    for (const c of PIRATE_CATS) {
      const mine = c.items.filter(i => canUse(c.id, i.id, own));
      look[c.id] = c.multi ? mine.filter(() => Math.random() < .35).map(i => i.id) : mine[Math.floor(Math.random() * mine.length)].id;
    }
    drawPreview(); drawGrid();
  };
  const origSave = save;
  saveBtn.onclick = e => busy(e.target, async () => {
    const l = locked();
    if (l.length) { toast('Llevas puestas piezas que aún no tienes (con candado). Cómpralas o quítatelas para guardar.', 'error'); return; }
    await origSave();
  });

  clear(root).append(h('div.pirate-editor',
    h('h1.title.sm', '🏴‍☠️ Mi pirata'),
    h('p.muted', 'Así te verán los demás en las partidas. Todos los tonos de piel son gratis; el resto de piezas se prueban gratis y se compran con doblones aquí mismo.'),
    h('div.pirate-layout',
      h('div.panel.pirate-left', preview,
        h('div.row.wrap.center', saveBtn,
          h('button.btn', { onclick: random }, '🎲 Al azar (con lo que tienes)'),
          h('button.btn.small', { onclick: () => { look = normalizeLook(JSON.parse(saved)); drawPreview(); drawGrid(); } }, 'Deshacer'),
          h('button.btn.small', { onclick: () => { look = { ...DEFAULT_LOOK, piel: look.piel, extras: [] }; drawPreview(); drawGrid(); } }, 'Pirata básico'))),
      h('div.panel.pirate-right', tabs, grid))));
  drawTabs(); drawGrid(); drawPreview();
}
