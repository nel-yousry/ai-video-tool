// Caches only this app's own static files for offline start. Never touches API requests or keys.
const C = 'aivt-v14', FILES = ['./', 'index.html', 'style.css', 'app.js', 'keys.js', 'usage.js', 'api.js', 'render.js', 'toon.js', 'theme.js', 'ui.js', 'vendor/xlsx.mini.min.js', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(C).then(c => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== C).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  const p = u.pathname.slice(u.pathname.lastIndexOf('/') + 1) || './';
  const known = FILES.some(f => f === p || f === './' + p || f.endsWith('/' + p));
  if (!known) return; // never cache anything outside the fixed list
  e.respondWith(fetch(e.request, { redirect: 'error', cache: 'no-cache' }).then(r => { if (r.ok && r.type === 'basic') { const cp = r.clone(); caches.open(C).then(c => c.put(e.request, cp)); } return r; }).catch(() => caches.match(e.request)));
});
