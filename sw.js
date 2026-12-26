// Keeps a complete copy of the app on the phone, so it opens without internet.
// The build fills in the version and the list of files.
const VERSION = '14c93c3e7e', FILES = ["./","app.css","icons/icon-180.png","icons/icon-192.png","js/app.js","js/chart.js","js/defaults.js","js/food.js","js/icons.js","js/model.js","js/nav.js","js/platform.js","js/progress.js","js/settings.js","js/store.js","js/streaks.js","js/today.js","js/training.js","js/ui.js","js/util.js","js/vendor.js","js/xlsx.js","manifest.webmanifest"];
const CACHE = 'tracker-' + VERSION;

// Some hosts answer with a redirect; Safari refuses a stored one for opening a page, so it is copied into a plain answer
const plain = async r => r.redirected ? new Response(await r.blob(), { status: 200, headers: { 'content-type': r.headers.get('content-type') || 'text/html' } }) : r;

self.addEventListener('install', e => e.waitUntil((async () => {
  const c = await caches.open(CACHE);
  await Promise.all(FILES.map(async f => {
    const r = await fetch(new Request(f + '?v=' + VERSION, { cache: 'reload' }));   // never an old copy from the host's cache
    if (!r.ok) throw new Error(f + ' ' + r.status);
    await c.put(f, await plain(r));
  }));
})()));

self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('tracker-') && k !== CACHE) await caches.delete(k);
  await self.clients.claim();
})()));

self.addEventListener('message', e => { if (e.data === 'go') self.skipWaiting(); });

self.addEventListener('fetch', e => {
  const q = e.request;
  if (q.method !== 'GET' || new URL(q.url).origin !== location.origin) return;
  e.respondWith((async () => {
    const c = await caches.open(CACHE), hit = await c.match(q.mode === 'navigate' ? './' : q, { ignoreSearch: true });
    return hit || fetch(q);
  })());
});
