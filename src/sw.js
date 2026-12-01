// Service worker: lets the installed calculator open and calculate offline.
// scripts/build.mjs writes one copy next to each language page (its scope is that page) and fills in
// VERSION (a hash of every file below), PAGE and ASSETS.
// Every request is network-first, so an online visit always gets the latest files; the cache is the fallback.
const VERSION = '__VERSION__';
const PAGE = '__PAGE__';
const ASSETS = __ASSETS__;
const PREFIX = 'calc|' + PAGE + '|';
const CACHE = PREFIX + VERSION;

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll([PAGE, ...ASSETS]))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith(PREFIX) && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  const isPage = req.mode === 'navigate' && url.pathname === PAGE;
  if (!isPage && !ASSETS.includes(url.pathname)) return; // anything else: the browser as usual
  const key = isPage ? PAGE : url.pathname; // ?game=omaha is the same page
  event.respondWith(
    (async () => {
      const cache = await caches.open(CACHE);
      try {
        const res = await fetch(req);
        if (res.ok && !res.redirected) await cache.put(key, res.clone());
        return res;
      } catch (err) {
        const hit = await cache.match(key);
        if (hit) return hit;
        throw err;
      }
    })(),
  );
});
