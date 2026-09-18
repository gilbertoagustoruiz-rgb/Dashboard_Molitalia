const CACHE_NAME = 'ventas-dashboard-v4';
const APP_SHELL = new URL('./', self.registration.scope).toString();
const MANIFEST = new URL('manifest.webmanifest?v=todino-1', self.registration.scope).toString();
const TODINO_ICON = new URL('icons/todino-512.png', self.registration.scope).toString();
const TODINO_MASKABLE_ICON = new URL('icons/todino-512-maskable.png', self.registration.scope).toString();

const isSameOrigin = (url) => url.origin === self.location.origin;
const isApiRequest = (url) => /\/api(?:\/|$)/.test(url.pathname);
const isStaticAsset = (request) => ['style', 'script', 'image', 'font', 'manifest'].includes(request.destination);
const isNetworkFirstAsset = (request) => ['style', 'script', 'manifest'].includes(request.destination);

const fetchAndCache = (request) => {
  const networkRequest = new Request(request, { cache: 'no-store' });
  return fetch(networkRequest)
    .then((response) => {
      if (response.ok) {
        const copy = response.clone();
        void caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
      }
      return response;
    })
    .catch(() => caches.match(request));
};

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll([APP_SHELL, MANIFEST, TODINO_ICON, TODINO_MASKABLE_ICON]))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((cacheNames) => Promise.all(
        cacheNames
          .filter((cacheName) => cacheName !== CACHE_NAME)
          .map((cacheName) => caches.delete(cacheName)),
      ))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (!isSameOrigin(url) || isApiRequest(url) || url.pathname.endsWith('/sw.js')) return;

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response.ok) {
            const copy = response.clone();
            void caches.open(CACHE_NAME).then((cache) => cache.put(APP_SHELL, copy));
          }
          return response;
        })
        .catch(() => caches.match(APP_SHELL)),
    );
    return;
  }

  if (!isStaticAsset(request)) return;

  event.respondWith(
    isNetworkFirstAsset(request)
      ? fetchAndCache(request)
      : caches.match(request).then((cached) => cached || fetchAndCache(request)),
  );
});