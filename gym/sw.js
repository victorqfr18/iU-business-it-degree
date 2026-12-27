// Keeps the app on the phone, so it opens without a signal. VERSION is the hash of the files: node tests/run.mjs --stamp
const VERSION = 'e3454aea29', FILES = ['./', 'index.html', 'app.js', 'logic.js', 'store.js', 'claude.js', 'archivo.woff2', 'manifest.webmanifest', 'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png'];
const NAME = 'gymlog-' + VERSION;
addEventListener('install', e => { skipWaiting(); e.waitUntil(caches.open(NAME).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' }))))); });
// Other pages on this site have their own caches: only this app's old ones go
addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith('gymlog-') && n !== NAME).map(n => caches.delete(n)))).then(() => clients.claim())));
addEventListener('fetch', e => { if (e.request.method === 'GET' && new URL(e.request.url).origin === location.origin) e.respondWith(caches.open(NAME).then(c => c.match(e.request, { ignoreSearch: true })).then(r => r ?? fetch(e.request))); });
