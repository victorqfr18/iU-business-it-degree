// Keeps the app on the phone, so it opens without a signal. VERSION is the hash of the files: node tests/run.mjs --stamp
const VERSION = 'c239f93b8d', FILES = ['./', 'index.html', 'app.css', 'app.js', 'logic.js', 'store.js', 'calendar.html', 'calendar.js', 'archivo.woff2', 'manifest.webmanifest', 'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png'];
const NAME = 'money-' + VERSION;
addEventListener('install', e => { skipWaiting(); e.waitUntil(caches.open(NAME).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' }))))); });
// The other apps on this site have caches of their own: only this app's old ones go
addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith('money-') && n !== NAME).map(n => caches.delete(n)))).then(() => clients.claim())));
addEventListener('fetch', e => { if (e.request.method === 'GET' && new URL(e.request.url).origin === location.origin) e.respondWith(caches.open(NAME).then(c => c.match(e.request, { ignoreSearch: true })).then(r => r ?? fetch(e.request))); });
