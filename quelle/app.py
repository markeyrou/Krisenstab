#!/usr/bin/env python3
"""Baut die App-Fassung: quelle/bau.py erzeugt spiel.html, dieses Skript macht daraus ../index.html
(mit Manifest, App-Symbol, Offline-Speicher). Aufruf aus dem Ordner quelle:  python3 bau.py && python3 app.py"""
import json, os, re, sys, time
hier = os.path.dirname(os.path.abspath(__file__)); ziel = os.path.dirname(hier)
s = open(os.path.join(hier, 'spiel.html'), encoding='utf-8').read()
kopf = '''<link rel="manifest" href="manifest.json">
<meta name="theme-color" content="#0e1628">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-status-bar-style" content="black">
<meta name="apple-mobile-web-app-title" content="Krisenstab">
<link rel="apple-touch-icon" href="icon-180.png">
<link rel="icon" href="icon-192.png">
'''
assert s.count('</head>') == 1 and s.count('</body>') == 1
s = s.replace('</head>', kopf + '</head>', 1)
s = s.replace('</body>', '<script>try{if("serviceWorker" in navigator){navigator.serviceWorker.register("sw.js").catch(function(){});}}catch(e){}</script>\n</body>', 1)
open(os.path.join(ziel, 'index.html'), 'w', encoding='utf-8').write(s)
json.dump({"name": "Krisenstab Europa", "short_name": "Krisenstab", "start_url": "./", "scope": "./", "display": "fullscreen",
           "orientation": "any", "background_color": "#0e1628", "theme_color": "#0e1628",
           "icons": [{"src": "icon-192.png", "sizes": "192x192", "type": "image/png"},
                     {"src": "icon-512.png", "sizes": "512x512", "type": "image/png", "purpose": "any maskable"}]},
          open(os.path.join(ziel, 'manifest.json'), 'w'), ensure_ascii=False, indent=1)
fassung = 'krisenstab-' + time.strftime('%Y%m%d%H%M%S')
open(os.path.join(ziel, 'sw.js'), 'w').write('''// Krisenstab Europa: Offline-Speicher. Jeder Bau bekommt eine neue Fassung.
const FASSUNG = '%s';
const DATEIEN = ['./', './index.html', './manifest.json', './icon-192.png', './icon-512.png', './icon-180.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(FASSUNG).then(c => c.addAll(DATEIEN))); self.skipWaiting(); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n !== FASSUNG).map(n => caches.delete(n))))); self.clients.claim(); });
// erst Netz (damit Updates sofort ankommen), ohne Netz aus dem Speicher
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  e.respondWith(fetch(e.request, { cache: 'no-cache' }).then(r => { const k = r.clone(); caches.open(FASSUNG).then(c => c.put(e.request, k)); return r; })
    .catch(() => caches.match(e.request).then(r => r || caches.match('./index.html'))));
});
''' % fassung)
for n in ('icon-180.png', 'icon-192.png', 'icon-512.png'):
    open(os.path.join(ziel, n), 'wb').write(open(os.path.join(hier, n), 'rb').read())
print('App gebaut:', fassung)
