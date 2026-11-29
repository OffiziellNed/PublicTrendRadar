// Service worker Trend Radar: selalu ambil data terbaru dari internet,
// dan pakai salinan terakhir kalau HP sedang offline.
const VERSION = 'radar-v1';

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  event.respondWith((async () => {
    const cache = await caches.open(VERSION);
    try {
      const res = await fetch(req);
      if (res.ok && (req.mode === 'navigate' || url.pathname.startsWith('/api/trend-radar') || url.pathname.startsWith('/_next/static/') || url.pathname.startsWith('/icons/'))) {
        cache.put(req, res.clone());
      }
      return res;
    } catch {
      return (await cache.match(req)) || (req.mode === 'navigate' ? await cache.match('/') : null) || Response.error();
    }
  })());
});
