import { h, clear, api, toast, cardEl, cardDetail, confirmBox, busy, ROLE_LABEL, on, refreshMe, store } from '../core.js';
import { renderSpares } from './spares.js';
import { CARDS, CARD_BY_ID, RARITIES, RARITY_LABEL, isDrawCard } from '/shared/cards.js';
import { GAME_CONFIG } from '/shared/config.js';
import { validateDeck } from '/shared/deck.js';

const RARITY_ORDER = Object.fromEntries(RARITIES.map((r, i) => [r, i]));
const SORTS = {
  coste: (a, b) => a.cost - b.cost || a.name.localeCompare(b.name),
  ataque: (a, b) => b.atk - a.atk || a.cost - b.cost,
  vida: (a, b) => b.hp - a.hp || a.cost - b.cost,
  rareza: (a, b) => RARITY_ORDER[b.rarity] - RARITY_ORDER[a.rarity] || a.cost - b.cost,
  nombre: (a, b) => a.name.localeCompare(b.name),
};

export async function renderCollection(root) {
  let [{ collection }, { decks }] = await Promise.all([api('/collection'), api('/decks')]);
  let tab = location.hash.includes('intercambios') ? 'repetidas' : 'cartas';
  let editing = null; // { id, name, cards }
  const f = { q: '', rarity: '', role: '', bff: '', owned: '', sort: 'coste' };

  const filtered = () => CARDS.filter(c =>
    (!f.q || c.name.toLowerCase().includes(f.q.toLowerCase())) &&
    (!f.rarity || c.rarity === f.rarity) && (!f.role || c.role === f.role) &&
    (!f.bff || (f.bff === 'si') === c.bff) &&
    (!f.owned || (f.owned === 'si') === !!collection[c.id])).sort(SORTS[f.sort]);

  const filters = (onChange) => {
    const sel = (key, label, opts) => h('label.filter', label, h('select', { onchange: e => { f[key] = e.target.value; onChange(); } },
      opts.map(([v, t]) => h('option', { value: v, selected: f[key] === v }, t))));
    return h('div.filters',
      h('input.search', { type: 'search', placeholder: 'Buscar por nombre…', value: f.q, 'aria-label': 'Buscar carta', oninput: e => { f.q = e.target.value; onChange(); } }),
      sel('rarity', 'Rareza', [['', 'Todas'], ...RARITIES.map(r => [r, RARITY_LABEL[r]])]),
      sel('role', 'Tipo', [['', 'Todos'], ...Object.entries(ROLE_LABEL)]),
      sel('bff', 'BFF', [['', 'Todas'], ['si', 'Con BFF'], ['no', 'Sin BFF']]),
      sel('owned', 'Posesión', [['', 'Todas'], ['si', 'Las tengo'], ['no', 'No las tengo']]),
      sel('sort', 'Ordenar', Object.keys(SORTS).map(k => [k, k[0].toUpperCase() + k.slice(1)])));
  };

  const body = h('div');
  let offSpares = null;
  const tabs = h('div.tabs', { role: 'tablist' });
  const draw = () => {
    clear(tabs).append(
      h('button.tab' + (tab === 'cartas' ? '.on' : ''), { role: 'tab', onclick: () => { tab = 'cartas'; editing = null; draw(); } }, 'Cartas'),
      h('button.tab' + (tab === 'mazos' ? '.on' : ''), { role: 'tab', onclick: () => { tab = 'mazos'; draw(); } }, 'Mazos'),
      h('button.tab' + (tab === 'repetidas' ? '.on' : ''), { role: 'tab', onclick: () => { tab = 'repetidas'; draw(); } }, 'Repetidas e intercambios'));
    clear(body);
    if (offSpares) { offSpares(); offSpares = null; }
    if (tab === 'repetidas') { renderSpares(body).then(off => { offSpares = off; }); return; }
    if (tab === 'cartas') drawCards(); else if (editing) drawEditor(); else drawDecks();
  };

  function drawCards() {
    const grid = h('div.card-grid');
    const fill = () => {
      clear(grid);
      const list = filtered();
      if (!list.length) grid.append(h('p.muted', 'Ninguna carta coincide con el filtro.'));
      for (const c of list) grid.append(cardEl(c.id, { qty: collection[c.id] || 0, locked: !collection[c.id], onClick: () => cardDetail(c.id) }));
    };
    const total = Object.values(collection).reduce((a, b) => a + b, 0);
    body.append(h('p.muted', `Tienes ${Object.keys(collection).length} de ${CARDS.length} cartas distintas (${total} en total).`), filters(fill), grid);
    fill();
  }

  function drawDecks() {
    const list = h('div.deck-list');
    for (const d of decks) {
      list.append(h('div.deck-item.panel' + (d.active ? '.active' : ''),
        h('div', h('b', d.name), d.active ? h('span.tag.gold', 'Activo') : null,
          h('div.small' + (d.valid ? '.ok' : '.warn'), d.valid ? `✔ Válido · ${d.cards.length} cartas` : `✖ ${d.errors.join(' ')}`)),
        h('div.row.wrap',
          h('button.btn.small', { onclick: () => { editing = { id: d.id, name: d.name, cards: [...d.cards] }; draw(); } }, 'Editar'),
          !d.active ? h('button.btn.small.gold', { disabled: !d.valid, onclick: e => busy(e.target, async () => {
            await api(`/decks/${d.id}/activate`, { method: 'POST' }); decks = (await api('/decks')).decks; toast('Mazo activo cambiado.'); draw();
          }) }, 'Usar este mazo') : null,
          !d.active ? h('button.btn.small.danger', { onclick: async e => {
            if (!(await confirmBox('Borrar mazo', `¿Seguro que quieres borrar «${d.name}»? No se puede deshacer.`, 'Borrar'))) return;
            busy(e.target, async () => { await api(`/decks/${d.id}`, { method: 'DELETE' }); decks = (await api('/decks')).decks; draw(); });
          } }, 'Borrar') : null)));
    }
    body.append(h('p.muted', `Un mazo necesita exactamente ${GAME_CONFIG.deck.size} cartas: ${GAME_CONFIG.deck.drawCards} de ellas tienen que ser cartas de robo (📜 set «Mapas y Botines»), ni más ni menos. Máximo ${GAME_CONFIG.deck.maxCopies} copias por carta (${GAME_CONFIG.deck.maxCopiesLegendary} si es legendaria).`),
      h('button.btn.gold', { onclick: () => { editing = { id: null, name: 'Nuevo mazo', cards: [] }; draw(); } }, '+ Nuevo mazo'), list);
  }

  function drawEditor() {
    const nameIn = h('input.deck-name', { value: editing.name, maxlength: 30, 'aria-label': 'Nombre del mazo', oninput: e => { editing.name = e.target.value; } });
    const left = h('div.card-grid.small');
    const right = h('ul.deck-cards');
    const status = h('div.deck-status');
    const count = id => editing.cards.filter(x => x === id).length;
    const maxFor = c => Math.min(collection[c.id] || 0, c.rarity === 'legendaria' ? GAME_CONFIG.deck.maxCopiesLegendary : GAME_CONFIG.deck.maxCopies);
    const refresh = () => {
      clear(left);
      for (const c of filtered().filter(c => collection[c.id])) {
        const n = count(c.id), max = maxFor(c);
        left.append(cardEl(c.id, { compact: true, tag: `${isDrawCard(c.id) ? '📜 ' : ''}${n}/${max}`, extraClass: n >= max ? 'maxed' : '', onClick: () => {
          if (n >= max) return toast(`No puedes añadir más copias de ${c.name}.`, 'error');
          if (editing.cards.length >= GAME_CONFIG.deck.size) return toast(`El mazo ya tiene ${GAME_CONFIG.deck.size} cartas.`, 'error');
          const dr = editing.cards.filter(isDrawCard).length, need = GAME_CONFIG.deck.drawCards;
          if (isDrawCard(c.id) && dr >= need) return toast(`Ya llevas ${need} cartas de robo: es el máximo.`, 'error');
          if (!isDrawCard(c.id) && editing.cards.length - dr >= GAME_CONFIG.deck.size - need) return toast(`Deja ${need} huecos para las cartas de robo (📜 Mapas y Botines).`, 'error');
          editing.cards.push(c.id); refresh();
        } }));
      }
      clear(right);
      const grouped = [...new Set(editing.cards)].map(id => CARD_BY_ID[id]).sort(SORTS.coste);
      if (!grouped.length) right.append(h('li.muted', 'Pulsa cartas de la izquierda para añadirlas.'));
      for (const c of grouped) right.append(h('li.deck-row.r-' + c.rarity,
        h('span.cost', String(c.cost)), h('span.dname', (isDrawCard(c.id) ? '📜 ' : '') + c.name), c.bff ? h('span.tag', 'BFF') : null, h('span.x', `x${count(c.id)}`),
        h('button.btn.small', { 'aria-label': `Quitar ${c.name}`, onclick: () => { editing.cards.splice(editing.cards.indexOf(c.id), 1); refresh(); } }, '−')));
      const v = validateDeck(editing.cards, collection);
      const avg = editing.cards.length ? (editing.cards.reduce((a, id) => a + CARD_BY_ID[id].cost, 0) / editing.cards.length).toFixed(1) : '0';
      const bffN = editing.cards.filter(id => CARD_BY_ID[id].bff).length;
      clear(status).append(h('b' + (v.ok ? '.ok' : '.warn'), `${editing.cards.length}/${GAME_CONFIG.deck.size} cartas`),
        h('b' + (v.draws === GAME_CONFIG.deck.drawCards ? '.ok' : '.warn'), ` · 📜 ${v.draws}/${GAME_CONFIG.deck.drawCards} de robo`),
        h('span.muted.small', ` · coste medio ${avg} · ${bffN} con BFF`),
        v.ok ? h('div.ok.small', '✔ Mazo válido') : h('div.warn.small', v.errors.join(' ')));
    };
    const save = async (btn, activate) => busy(btn, async () => {
      if (editing.id) await api(`/decks/${editing.id}`, { method: 'PUT', body: { name: editing.name, cards: editing.cards } });
      else editing.id = (await api('/decks', { method: 'POST', body: { name: editing.name, cards: editing.cards } })).id;
      if (activate) await api(`/decks/${editing.id}/activate`, { method: 'POST' });
      decks = (await api('/decks')).decks;
      toast(activate ? 'Mazo guardado y activado.' : 'Mazo guardado.');
    });
    body.append(h('div.editor',
      h('div.editor-top', h('button.btn.small', { onclick: () => { editing = null; draw(); } }, '← Mazos'), nameIn,
        h('button.btn', { onclick: e => save(e.target, false) }, 'Guardar'),
        h('button.btn.gold', { onclick: e => save(e.target, true) }, 'Guardar y usar')),
      h('div.editor-cols',
        h('div', filters(refresh), left),
        h('aside.panel.deck-side', h('h3', 'Tu mazo'), status, right))));
    refresh();
  }

  clear(root).append(h('div.collection', h('h1.title.sm', 'Colección'), tabs, body));
  draw();
  return () => { if (offSpares) offSpares(); };
}
