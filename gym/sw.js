// Keeps the app on the phone, so it opens without a signal. VERSION is the hash of the files: node tests/run.mjs --stamp
const VERSION = 'b5cf975227', FILES = ['./', 'index.html', 'app.js', 'logic.js', 'bjj.js', 'foods.js', 'scan.js', 'store.js', 'claude.js', 'archivo.woff2', 'manifest.webmanifest', 'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png'];
const NAME = 'gymlog-' + VERSION;
// The BJJ photos hardly change, so they keep a cache of their own and an update doesn't fetch them again
const PHOTOS = '22da59a388', PICS = ['double-leg', 'single-leg', 'hip-throw', 'closed-guard', 'scissor-sweep', 'hip-bump', 'elevator-sweep', 'open-guard', 'stack-pass', 'knee-slice', 'half-guard-pass', 'mount', 'side-control', 'knee-on-belly', 'back-control', 'armbar-guard', 'armbar-mount', 'triangle', 'kimura', 'americana', 'guillotine', 'rear-naked-choke', 'cross-collar', 'ankle-lock', 'bridge-roll', 'elbow-escape', 'side-escape', 'back-escape', 'stand-up'].map(f => `bjj/${f}.webp`), ALBUM = 'gymphotos-' + PHOTOS;
// So do the product list and the barcode reader
const STOCK = 'e4afc2e21b', GOODS = ['products.txt', 'zxing/zxing.js', 'zxing/zxing_reader.wasm'], SHELF = 'gymfood-' + STOCK;
const fill = (name, files) => caches.open(name).then(c => Promise.allSettled(files.map(async f => await c.match(f) || c.add(new Request(f, { cache: 'reload' })))));
addEventListener('install', e => { skipWaiting(); e.waitUntil(caches.open(NAME).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => fill(SHELF, GOODS)).then(() => fill(ALBUM, PICS))); });
// Other pages on this site have their own caches: only this app's old ones go
addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith('gymlog-') && n !== NAME || n.startsWith('gymphotos-') && n !== ALBUM || n.startsWith('gymfood-') && n !== SHELF).map(n => caches.delete(n)))).then(() => clients.claim())));
// What didn't arrive with the update is kept the first time it's used
const late = req => { const u = new URL(req.url), p = u.pathname.slice(new URL('./', location).pathname.length), name = GOODS.includes(p) ? SHELF : PICS.includes(p) ? ALBUM : ''; return fetch(req).then(r => { if (name && r.ok) { const copy = r.clone(); caches.open(name).then(c => c.put(p, copy)).catch(() => {}); } return r; }); };
const kept = async req => { for (const n of [NAME, ALBUM, SHELF]) { const r = await (await caches.open(n)).match(req, { ignoreSearch: true }); if (r) return r; } return late(req); };
addEventListener('fetch', e => { if (e.request.method === 'GET' && new URL(e.request.url).origin === location.origin) e.respondWith(kept(e.request)); });
