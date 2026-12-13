import { h, clear, api, setToken } from '../core.js';
import { artImg } from '../art.js';

const refCode = () => { try { return localStorage.getItem('cm_ref') || null; } catch { return null; } };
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
        const r = await api(mode === 'login' ? '/login' : '/register', { method: 'POST', body: { username: user.value.trim(), password: pass.value, ref: refCode() } });
        setToken(r.token);
        location.hash = '#/inicio';
        await onDone();
      } catch (ex) { err.textContent = ex.message; }
      finally { submit.disabled = false; submit.classList.remove('loading'); }
    },
  },
    h('img.auth-logo-full', { src: '/img/logo-520.webp', srcset: '/img/logo-520.webp 520w, /img/logo-900.webp 900w', sizes: '(max-width: 600px) 90vw, 420px', alt: 'Cinco Mareas', draggable: 'false' }),
    h('p.tagline', 'Batallas de cartas piratas en cinco carriles. Prepara tu formación en secreto, revela y que hable el acero.'),
    h('label', 'Nombre de pirata', user), h('label', 'Contraseña', pass), err, submit, hint, toggle);
  // Botón «Entrar con Google» (solo si el servidor tiene configurado el Client ID)
  const gbox = h('div.google-box');
  form.insertBefore(gbox, form.querySelector('label'));
  (async () => {
    try {
      const cfg = await api('/config');
      if (!cfg.googleClientId) return;
      await new Promise((res, rej) => {
        const sc = document.createElement('script');
        sc.src = 'https://accounts.google.com/gsi/client'; sc.async = true; sc.onload = res; sc.onerror = rej;
        document.head.append(sc);
      });
      /* global google */
      google.accounts.id.initialize({
        client_id: cfg.googleClientId,
        callback: async ({ credential }) => {
          err.textContent = '';
          try {
            const r = await api('/google', { method: 'POST', body: { credential, ref: refCode() } });
            setToken(r.token); location.hash = '#/inicio'; await onDone();
          } catch (ex) { err.textContent = ex.message; }
        },
      });
      const btn = h('div');
      gbox.append(btn, h('div.or', h('span', 'o con nombre de pirata')));
      google.accounts.id.renderButton(btn, { theme: 'filled_black', size: 'large', text: 'continue_with', shape: 'pill', locale: 'es' });
    } catch { /* sin Google: queda el registro normal */ }
  })();
  setMode('login');
  clear(root).append(h('div.center-screen.auth', form, h('p.small.muted.legal', h('a', { href: '/privacidad.html' }, 'Privacidad'), ' · ', h('a', { href: '/condiciones.html' }, 'Condiciones'))));
  user.focus();
}
