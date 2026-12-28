// Keeps the app on the phone, so it opens without a signal. VERSION is the hash of the files: node tests/stamp.mjs --write
const VERSION = '223b5272ff', FILES = ['./', 'index.html', 'app.css', 'app.js', 'state.js', 'store.js', 'logic.js', 'text.js', 'moves.js', 'draw.js', 'train.js', 'progress.js', 'plan.js', 'coach.js', 'claude.js', 'settings.js', 'import.js', 'sample.js', 'fonts/barlow-latin-400-normal.woff2', 'fonts/barlow-latin-600-normal.woff2', 'fonts/barlow-condensed-latin-600-normal.woff2', 'fonts/barlow-condensed-latin-700-normal.woff2', 'manifest.webmanifest', 'icons/icon.svg', 'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png'];
const NAME = 'topset-' + VERSION;
addEventListener('install', e => { skipWaiting(); e.waitUntil(caches.open(NAME).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' }))))); });
// The other apps on this site have caches of their own: only this app's old ones go
addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith('topset-') && n !== NAME).map(n => caches.delete(n)))).then(() => clients.claim())));
addEventListener('fetch', e => { if (e.request.method === 'GET' && new URL(e.request.url).origin === location.origin) e.respondWith(caches.open(NAME).then(c => c.match(e.request, { ignoreSearch: true })).then(r => r ?? fetch(e.request))); });
