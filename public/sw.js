// Ochenaa service worker: lets phones install Ochenaa as an app.
// Always asks the network first, so a new version shows up straight away;
// the saved copy is only used when there is no connection.
const CACHE = 'ochenaa-v6';
const SHELL = ['/', '/style.css', '/carry.js', '/chithi.css', '/motion.css', '/v6.css', '/lists.js', '/papers.js', '/cards.js', '/motion.js', '/topics.js', '/scenes.js', '/app.js', '/rooms.js', '/games.js', '/spaces.js', '/letters.js', '/radio.js', '/meet.js', '/friends.js', '/play.js', '/logo-192.png', '/logo-96.png', '/hero-boy.jpg', '/manifest.webmanifest', '/fonts/manrope-latin-400-normal.woff2', '/fonts/manrope-latin-500-normal.woff2', '/fonts/manrope-latin-600-normal.woff2', '/fonts/manrope-latin-700-normal.woff2', '/fonts/cormorant-garamond-latin-600-normal.woff2', '/fonts/cormorant-garamond-latin-700-normal.woff2'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).catch(() => {}));
  self.skipWaiting();
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;
  if (url.pathname.startsWith('/socket.io') || url.pathname.startsWith('/api/')) return; // live data: never cached
  e.respondWith(
    fetch(req).then(res => {
      if (res.ok && SHELL.includes(url.pathname) && !url.search) {
        const copy = res.clone();
        caches.open(CACHE).then(c => c.put(url.pathname, copy)).catch(() => {});
      }
      return res;
    }).catch(() => caches.match(url.pathname).then(r => r || (req.mode === 'navigate' ? caches.match('/') : null)).then(r => r || Response.error()))
  );
});
