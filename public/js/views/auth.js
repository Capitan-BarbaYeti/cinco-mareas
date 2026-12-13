import { h, clear, api, setToken } from '../core.js';
import { artSvg } from '../art.js';

export function renderAuth(root, onDone) {
  let mode = 'login';
  const err = h('p.form-error', { role: 'alert' });
  const user = h('input', { name: 'username', autocomplete: 'username', placeholder: 'Nombre de pirata', maxlength: 16, required: true });
  const pass = h('input', { name: 'password', type: 'password', autocomplete: 'current-password', placeholder: 'Contraseña', required: true });
  const submit = h('button.btn.gold.big', { type: 'submit' }, 'Entrar');
  const toggle = h('button.linkbtn', { type: 'button' });
  const hint = h('p.muted.small');
  const setMode = m => {
    mode = m; err.textContent = '';
    submit.textContent = m === 'login' ? 'Entrar' : 'Crear cuenta';
    toggle.textContent = m === 'login' ? '¿Nuevo en el puerto? Crea tu cuenta' : 'Ya tengo cuenta';
    pass.autocomplete = m === 'login' ? 'current-password' : 'new-password';
    hint.textContent = m === 'login' ? '' : 'Nombre: 3-16 letras, números o _. Contraseña: 6 caracteres o más. Empiezas con 300 doblones, 17 cartas y un mazo listo.';
  };
  toggle.addEventListener('click', () => setMode(mode === 'login' ? 'register' : 'login'));
  const form = h('form.auth-form.panel', {
    onsubmit: async e => {
      e.preventDefault();
      err.textContent = '';
      submit.disabled = true; submit.classList.add('loading');
      try {
        const r = await api(mode === 'login' ? '/login' : '/register', { method: 'POST', body: { username: user.value.trim(), password: pass.value } });
        setToken(r.token);
        location.hash = '#/inicio';
        await onDone();
      } catch (ex) { err.textContent = ex.message; }
      finally { submit.disabled = false; submit.classList.remove('loading'); }
    },
  },
    h('div.auth-logo', { html: artSvg('ship', 'comun', { bg: false }) }),
    h('h1.title', 'Cinco Mareas'),
    h('p.tagline', 'Batallas de cartas piratas en cinco carriles. Prepara tu formación en secreto, revela y que hable el acero.'),
    h('label', 'Nombre de pirata', user), h('label', 'Contraseña', pass), err, submit, hint, toggle);
  setMode('login');
  clear(root).append(h('div.center-screen.auth', form));
  user.focus();
}
