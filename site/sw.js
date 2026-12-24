/* Keeps the whole game on the device, so it opens at once and works without internet. */
'use strict';
const KEEP = 'atlas-' + 'VERSION', FILES = [/*FILES*/];
addEventListener('install', e => e.waitUntil(caches.open(KEEP).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => skipWaiting())));
addEventListener('activate', e => e.waitUntil(caches.keys().then(all => Promise.all(all.filter(k => k.startsWith('atlas-') && k !== KEEP).map(k => caches.delete(k)))).then(() => clients.claim())));
addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  e.respondWith(caches.open(KEEP).then(c => c.match(e.request, { ignoreSearch: true })).then(r => r || fetch(e.request)));
});
