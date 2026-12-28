// Fresh copy when online, saved copy when offline or slow.
const CACHE = 'soft-hands';
const FILES = ['./', 'app.css', 'manifest.webmanifest', 'js/app.js', 'js/trainer.js', 'js/tunes.js', 'js/pan.js', 'js/audio.js', 'js/listen.js', 'js/store.js',
  'fonts/figtree-latin-wght-normal.woff2', 'fonts/gabarito-latin-wght-normal.woff2', ...'D12345678'.split('').map(n => `samples/${n}.mp3`), 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-180.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const saved = await cache.match(e.request, { ignoreSearch: true }) ?? (e.request.mode === 'navigate' ? await cache.match('./') : undefined);
    const live = fetch(e.request).then(r => { if (r.ok) cache.put(e.request, r.clone()); return r; });
    if (!saved) return live;
    return Promise.race([live.catch(() => saved), new Promise(r => setTimeout(() => r(saved), 2500))]);
  })());
});
