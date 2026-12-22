// Service worker TEMPLATE. `__CACHE_VERSION__` is replaced at build time (and in
// dev) by the Vite `lattice-assets` plugin with a per-build id, so each deploy
// activates a fresh cache and evicts the previous shell. This file is NOT in
// public/ — it is emitted to /service-worker.js by the build. Edit here.
const CACHE_NAME = 'lattice-__CACHE_VERSION__';
const APP_SHELL = [
  /*__PRECACHE_ASSETS__*/
  '/',
  '/index.html',
  '/manifest.webmanifest',
  '/icon.svg',
  '/icon-192.png',
  '/icon-512.png',
  '/apple-touch-icon.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll([...new Set(APP_SHELL)].map((path) =>
        new Request(path, { credentials: 'omit' }),
      )))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => key.startsWith('lattice-') && key !== CACHE_NAME).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;

  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;

  // Never cache API traffic — auth, progress and curriculum must always be live.
  // Caching these would serve one user's (or a guest's) response to everyone.
  if (url.pathname === '/api' || url.pathname.startsWith('/api/') || event.request.headers.has('Authorization')) return;

  // SPA navigations: network-first, fall back to the cached shell when offline.
  if (event.request.mode === 'navigate') {
    event.respondWith(fetch(event.request).catch(async () =>
      (await caches.match('/index.html', { cacheName: CACHE_NAME })) || Response.error(),
    ));
    return;
  }

  // Only immutable assets from the public build manifest can come from the cache.
  // Never write response bodies from an intercepted request.
  if (url.search || !APP_SHELL.includes(url.pathname)) return;
  event.respondWith(
    caches.match(event.request, { cacheName: CACHE_NAME }).then((cached) => cached || fetch(event.request)),
  );
});
