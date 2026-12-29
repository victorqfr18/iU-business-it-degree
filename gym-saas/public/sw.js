// Keeps this gym's app on the phone, so it opens without a signal. The server fills in the three names
const PREFIX = 'gym:%SLUG%:', NAME = PREFIX + '%VERSION%', FILES = ['./', '%FILES%'];
addEventListener('install', e => { skipWaiting(); e.waitUntil(caches.open(NAME).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' }))))); });
addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith(PREFIX) && n !== NAME).map(n => caches.delete(n)))).then(() => clients.claim())));
addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin || u.pathname.includes('/api/')) return;
  e.respondWith((async () => {
    const c = await caches.open(NAME), hit = await c.match(e.request, { ignoreSearch: true }); if (hit) return hit;
    const r = await fetch(e.request); if (r.ok && /\/(photo|clip)\//.test(u.pathname)) e.waitUntil(c.put(e.request, r.clone())); return r;
  })());
});
