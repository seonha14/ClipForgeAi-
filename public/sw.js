/* ClipForge service worker — PWA installability only.
 *
 * A fetch handler is required for "Add to Home Screen". This worker is
 * deliberately minimal and safe:
 * - Only GET, same-origin requests are handled.
 * - /api/* always goes straight to the network (API responses are never
 *   cached, so publishes/queue state can never go stale).
 * - Hashed files under /assets/ are immutable, so cache-first is safe.
 * - Navigations are network-only (DEF-04): a cached index.html is worse
 *   than an offline error — a stale shell shows the old title/version
 *   after a deploy, and the app needs the network for /api/* anyway.
 * - POST/PUT/DELETE are never intercepted.
 */
// DEF-04: bump on every release that changes index.html/shell so the old
// cache is dropped on activate.
const CACHE = 'clipforge-v1.8.6';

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

  // DEF-04: navigations are network-only — never cache index.html.
  // A stale cached shell is worse than an offline error.
  event.respondWith(fetch(request));
});
