// Keeps a complete copy of the app on the phone, so it opens without internet.
// The build fills in the version and the list of files.
const VERSION = '958ed9b363', FILES = ["./","app.css","fonts/rubik-arabic.woff2","fonts/rubik-cyrillic.woff2","fonts/rubik-hebrew.woff2","fonts/rubik-latin-ext.woff2","fonts/rubik-latin.woff2","icons/icon-180.png","icons/icon-192.png","js/about.js","js/act.js","js/app.js","js/chart.js","js/colors.js","js/config.js","js/defaults.js","js/food.js","js/habits.js","js/health.js","js/icons.js","js/internship.js","js/mark.js","js/model.js","js/native.js","js/nav.js","js/picture.js","js/platform.js","js/progress.js","js/pwa.js","js/remind.js","js/settings.js","js/start.js","js/store.js","js/today.js","js/training.js","js/ui.js","js/units.js","js/util.js","js/vendor.js","js/xlsx.js","manifest.webmanifest","theme.js"];
const CACHE = 'habity-' + VERSION;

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
  for (const k of await caches.keys()) if (/^(tracker|habity)-/.test(k) && k !== CACHE) await caches.delete(k);
  await self.clients.claim();
})()));

self.addEventListener('message', e => { if (e.data === 'go') self.skipWaiting(); });

self.addEventListener('fetch', e => {
  const q = e.request, u = new URL(q.url);
  if (q.method !== 'GET' || u.origin !== location.origin || u.href.startsWith(self.registration.scope + 'help/')) return;   // the public help pages are not part of the app
  e.respondWith((async () => {
    const c = await caches.open(CACHE), hit = await c.match(q.mode === 'navigate' ? './' : q, { ignoreSearch: true });
    return hit || fetch(q);
  })());
});
