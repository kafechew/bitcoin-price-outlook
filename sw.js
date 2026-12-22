// Offline support: always try the network first so new prices show, fall back to the saved copy.
const CACHE = 'btc-outlook-v25';
const FILES = ['./', 'index.html', 'models.js', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png',
  'data/btc_daily.csv', 'data/events.json', 'data/backtest.json', 'data/diary.csv', 'data/rm_index.json', 'app.js', 'app-more.js', 'data/us.json', 'learn.html', 'story.html', 'story-core.js', 'i18n.js', 'count.js', 'lang/ms.json', 'lang/zh.json', 'ms/', 'zh/'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== self.location.origin) return; // live price and fonts go straight to the network
  e.respondWith(fetch(e.request).then((r) => { if (r.ok) { const copy = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); } return r; })
    .catch(() => caches.match(e.request, { ignoreSearch: true }).then((r) => r || caches.match(/\/(ms|zh)\//.test(u.pathname) ? /\/(ms|zh)\//.exec(u.pathname)[1] + '/' : 'index.html'))));
});
