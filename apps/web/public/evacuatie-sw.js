/*
 * Makes the evacuation page (/evacuatie) open without a connection (decision 046). Registered
 * with the scope /evacuatie, so it never touches the rest of the site. The page itself fills the
 * cache once it has loaded (features/safety/offline.ts); this only serves from it:
 *  - the page and its settings: from the network, from the cache when that fails or is slow;
 *  - the scripts, styles and fonts: from the cache, their names change with every release.
 * Requests to the API are left alone: the page handles those itself.
 */
const CACHE = 'evacuatie';
const SLOW_MS = 4000;

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin) return;
  if (url.pathname.startsWith('/api/')) return;
  if (url.pathname.startsWith('/assets/')) {
    event.respondWith(cached(request.url).then((response) => response ?? fetch(request)));
    return;
  }
  const key = request.mode === 'navigate' ? '/evacuatie' : request.url;
  event.respondWith(networkFirst(request, key));
});

async function cached(key) {
  return (await caches.open(CACHE)).match(key, { ignoreVary: true });
}

async function networkFirst(request, key) {
  const network = fetch(request);
  // When the cache answers first, a failure of the network is expected.
  network.catch(() => undefined);
  const slow = new Promise((resolve) => setTimeout(resolve, SLOW_MS));
  try {
    const response = await Promise.race([network, slow]);
    if (response) return response;
  } catch {
    // Offline: fall through to the cache.
  }
  return (await cached(key)) ?? network;
}
