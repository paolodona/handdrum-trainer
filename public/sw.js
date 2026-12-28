// Each release has its own complete copy of the app, so old and new files never
// mix. The build writes the commit into VERSION, which makes this file change, so
// phones fetch the new release, switch to it and drop the old one.
const VERSION = '__VERSION__';
const DEV = VERSION.startsWith('__');
const CACHE = 'soft-hands-' + VERSION;
const FILES = ['./', 'app.css', 'manifest.webmanifest', 'js/app.js', 'js/trainer.js', 'js/tunes.js', 'js/pan.js', 'js/audio.js', 'js/listen.js', 'js/store.js', 'js/rail.js', 'js/miccheck.js',
  'fonts/figtree-latin-wght-normal.woff2', 'fonts/gabarito-latin-wght-normal.woff2', ...'D12345678'.split('').map(n => `samples/${n}.mp3`), 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-180.png'];
// The ?v= gets past any cache between the phone and the server.
const fill = async () => {
  const cache = await caches.open(CACHE);
  await Promise.all(FILES.map(async f => {
    const r = await fetch(f + '?v=' + VERSION, { cache: 'no-store' });
    if (!r.ok) throw new Error(f);
    await cache.put(f, r);
  }));
};
self.addEventListener('install', e => e.waitUntil(fill().then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const key of await caches.keys()) if (key.startsWith('soft-hands') && key !== CACHE) await caches.delete(key);
  await self.clients.claim();
})()));
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin || url.pathname.endsWith('/version.txt')) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const saved = await cache.match(e.request, { ignoreSearch: true }) ?? (e.request.mode === 'navigate' ? await cache.match('./') : undefined);
    // Running from source there is no version, so always prefer the live file
    if (DEV) return fetch(e.request).catch(() => saved);
    return saved ?? fetch(e.request);
  })());
});
