/* ClipForge service worker — PWA installability only.
 *
 * A fetch handler is required for "Add to Home Screen". This worker is
 * deliberately minimal and safe:
 * - Only GET, same-origin requests are handled.
 * - /api/* always goes straight to the network (API responses are never
 *   cached, so publishes/queue state can never go stale).
 * - Hashed files under /assets/ are immutable, so cache-first is safe.
 * - Everything else (navigations, index.html) is network-first with a
 *   cache fallback, so an offline open still shows the app shell.
 * - POST/PUT/DELETE are never intercepted.
 */
const CACHE = 'clipforge-v1';

self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith('/api/')) return;

  if (url.pathname.startsWith('/assets/')) {
    // Content-hashed, immutable: cache-first.
    event.respondWith(
      caches.open(CACHE).then((cache) =>
        cache.match(request).then(
          (hit) =>
            hit ||
            fetch(request).then((res) => {
              if (res.ok) cache.put(request, res.clone());
              return res;
            }),
        ),
      ),
    );
    return;
  }

  // Navigations + other same-origin GETs: network-first, cache fallback.
  event.respondWith(
    fetch(request)
      .then((res) => {
        if (res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then((cache) => cache.put(request, copy));
        }
        return res;
      })
      .catch(() => caches.match(request)),
  );
});
