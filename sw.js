// Krisenstab Europa: Offline-Speicher. Jeder Bau bekommt eine neue Fassung.
const FASSUNG = 'krisenstab-20261214115841';
const DATEIEN = ['./', './index.html', './manifest.json', './icon-192.png', './icon-512.png', './icon-180.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(FASSUNG).then(c => c.addAll(DATEIEN))); self.skipWaiting(); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n !== FASSUNG).map(n => caches.delete(n))))); self.clients.claim(); });
// erst Netz (damit Updates sofort ankommen), ohne Netz aus dem Speicher
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  e.respondWith(fetch(e.request, { cache: 'no-cache' }).then(r => { const k = r.clone(); caches.open(FASSUNG).then(c => c.put(e.request, k)); return r; })
    .catch(() => caches.match(e.request).then(r => r || caches.match('./index.html'))));
});
