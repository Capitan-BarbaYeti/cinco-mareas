// Service worker mínimo: permite instalar Cinco Mareas como aplicación.
// Siempre pide primero a la red (así cada actualización se ve al momento);
// solo si no hay conexión usa la última copia guardada. La API y el tiempo
// real nunca se guardan.
const CACHE = 'cm-v1';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin || url.pathname.startsWith('/api') || url.pathname.startsWith('/socket.io')) return;
  e.respondWith(fetch(req).then(res => {
    if (res.ok && (url.pathname.startsWith('/img/') || url.pathname === '/' || /\.(js|css|html|png|webp)$/.test(url.pathname))) {
      const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)).catch(() => {});
    }
    return res;
  }).catch(() => caches.match(req).then(r => r || caches.match('/'))));
});
