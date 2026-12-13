// Mensajes privados entre piratas: lista de conversaciones + conversación abierta.
import { store, h, clear, on, api, toast, avatarEl, confirmBox, emitLocal } from '../core.js';

const fmtTime = d => {
  const t = new Date(d), now = new Date();
  return t.toDateString() === now.toDateString() ? t.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' }) : t.toLocaleDateString('es-ES', { day: 'numeric', month: 'short' }) + ' ' + t.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });
};

export async function renderMessages(root) {
  const myId = store.me.profile.id;
  let openId = Number((location.hash.split('/')[2] || '').trim()) || null;
  let convs = [];
  let thread = null;
  const offs = [];

  const listBox = h('div.conv-list');
  const threadBox = h('section.panel.thread');
  const newTo = h('input', { placeholder: 'Nombre del pirata', maxlength: 16, 'aria-label': 'Escribir a…' });
  const page = h('div.messages' + (openId ? '.open' : ''),
    h('aside.panel.conv-side',
      h('h2', 'Mensajes'),
      h('form.row.newmsg', { onsubmit: async e => {
        e.preventDefault();
        const name = newTo.value.trim();
        if (!name) return;
        const hit = convs.find(c => c.username.toLowerCase() === name.toLowerCase());
        if (hit) return go(hit.userId);
        // Abrimos una conversación vacía con ese nombre; se crea al mandar el primer mensaje.
        thread = { user: { id: null, username: name }, messages: [], blocked: false, pendingName: name };
        openId = null; page.classList.add('open'); drawThread(); newTo.value = '';
      } }, newTo, h('button.btn.small.gold', { type: 'submit' }, 'Escribir')),
      listBox),
    threadBox);
  clear(root).append(page);

  function go(id) { location.hash = '#/mensajes/' + id; }

  async function loadList() {
    const r = await api('/messages');
    convs = r.conversations;
    store.unread = r.unread; emitLocal('unread', r.unread);
    drawList();
  }
  function drawList() {
    clear(listBox);
    if (!convs.length) listBox.append(h('p.muted.small', 'Aún no tienes mensajes. Escribe a un amigo desde aquí o desde la pestaña Amigos.'));
    for (const c of convs) {
      listBox.append(h('button.conv' + (c.userId === openId ? '.on' : '') + (c.unread ? '.unread' : ''), { onclick: () => go(c.userId) },
        avatarEl(c.avatar, 36),
        h('div.conv-txt', h('div.row.spread', h('b', c.username), h('span.muted.small', fmtTime(c.at))),
          h('div.small.muted.ellipsis', (c.mine ? 'Tú: ' : '') + c.last)),
        c.unread ? h('span.badge', String(c.unread)) : null));
    }
  }

  const input = h('textarea', { rows: 2, maxlength: 300, placeholder: 'Escribe un mensaje… (Intro para enviar)', 'aria-label': 'Mensaje' });
  const counter = h('span.small.muted', '0/300');
  input.addEventListener('input', () => { counter.textContent = `${input.value.length}/300`; });
  input.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendMsg(); } });
  const msgsEl = h('div.msgs', { 'aria-live': 'polite' });

  async function sendMsg() {
    const body = input.value.trim();
    if (!body || !thread) return;
    const payload = thread.user.id ? { toId: thread.user.id, body } : { to: thread.pendingName, body };
    const sendBtn = threadBox.querySelector('.send-btn'); if (sendBtn) sendBtn.disabled = true;
    try {
      const r = await api('/messages', { method: 'POST', body: payload });
      input.value = ''; counter.textContent = '0/300';
      if (!thread.user.id) { go(r.message.to); return; }
      addMessage(r.message);
      loadList();
    } catch (e) { toast(e.message, 'error'); }
    finally { if (sendBtn) sendBtn.disabled = false; input.focus(); }
  }

  function msgEl(m) {
    const mine = m.from === myId;
    return h('div.msg' + (mine ? '.mine' : '') + (m.deleted ? '.deleted' : ''), { 'data-id': m.id },
      h('div.bubble', m.deleted ? h('i.muted', 'Mensaje borrado por un moderador') : m.body),
      h('div.meta', fmtTime(m.at), mine ? (m.read ? ' · ✓✓' : ' · ✓') : null,
        !mine && !m.deleted ? h('button.linkbtn.small', { title: 'Denunciar este mensaje', onclick: async () => {
          if (!(await confirmBox('Denunciar mensaje', 'El administrador revisará este mensaje. ¿Denunciarlo?', 'Denunciar'))) return;
          try { await api(`/messages/report/${m.id}`, { method: 'POST', body: {} }); toast('Mensaje denunciado. Gracias.'); } catch (e) { toast(e.message, 'error'); }
        } }, 'Denunciar') : null));
  }
  function addMessage(m) {
    if (msgsEl.querySelector(`[data-id="${m.id}"]`)) return;
    thread.messages.push(m);
    msgsEl.querySelector('.empty-thread')?.remove();
    msgsEl.append(msgEl(m));
    msgsEl.scrollTop = msgsEl.scrollHeight;
  }

  function drawThread() {
    clear(threadBox);
    if (!thread) { threadBox.append(h('div.thread-empty', h('p.muted', 'Elige una conversación o escribe a alguien.'))); return; }
    const u = thread.user;
    clear(msgsEl);
    if (!thread.messages.length) msgsEl.append(h('p.muted.small.empty-thread', `Empieza la conversación con ${u.username}.`));
    thread.messages.forEach(m => msgsEl.append(msgEl(m)));
    threadBox.append(
      h('div.thread-head',
        h('button.btn.small.hide-desktop', { onclick: () => { location.hash = '#/mensajes'; } }, '←'),
        u.avatar ? avatarEl(u.avatar, 32) : null, h('b', u.username),
        u.id ? h('button.btn.small' + (thread.blocked ? '' : '.danger'), { style: { marginLeft: 'auto' }, onclick: async () => {
          const block = !thread.blocked;
          if (block && !(await confirmBox('Bloquear', `${u.username} no podrá escribirte. Puedes desbloquearlo cuando quieras.`, 'Bloquear'))) return;
          await api(`/messages/${u.id}/block`, { method: 'POST', body: { block } });
          thread.blocked = block; toast(block ? 'Bloqueado.' : 'Desbloqueado.'); drawThread(); loadList();
        } }, thread.blocked ? 'Desbloquear' : 'Bloquear') : null),
      msgsEl,
      thread.blocked ? h('p.warn.small', 'Tienes bloqueado a este pirata.') :
        h('div.composer', input, h('div.row.spread', counter, h('button.btn.gold.send-btn', { onclick: sendMsg }, 'Enviar'))));
    msgsEl.scrollTop = msgsEl.scrollHeight;
    if (!thread.blocked) input.focus();
  }

  async function openThread(id) {
    if (!id) { thread = null; page.classList.remove('open'); drawThread(); return; }
    try {
      thread = await api(`/messages/${id}`);
      page.classList.add('open');
      drawThread();
      loadList();
    } catch (e) { toast(e.message, 'error'); thread = null; drawThread(); }
  }

  offs.push(on('chat:message', m => {
    const other = m.from === myId ? m.to : m.from;
    if (thread && thread.user.id === other) {
      addMessage(m);
      if (m.from !== myId) api(`/messages/${other}`).catch(() => {}); // marcar como leído
    }
    loadList();
  }));

  await loadList();
  await openThread(openId);
  return () => { offs.forEach(f => f()); };
}
