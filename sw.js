// Hält die App-Dateien offline bereit. Bei jeder neuen Version VERSION erhöhen.
const VERSION = 'wg-tool-v67';
const DATEIEN = ['./', 'index.html', 'style.css?v=67', 'logbuch.js?v=67', 'hilfe.js?v=67', 'logic.js?v=67', 'app.js?v=67', 'manifest.webmanifest',
  'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(DATEIEN)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n !== VERSION).map(n => caches.delete(n))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return; // Sheet & Texterkennung immer live
  // Erst Netz (damit Updates sofort ankommen), sonst Offline-Kopie
  e.respondWith(fetch(e.request, { cache: 'no-cache' }).then(r => {
    const kopie = r.clone();
    caches.open(VERSION).then(c => c.put(e.request, kopie));
    return r;
  }).catch(() => caches.match(e.request)));
});
