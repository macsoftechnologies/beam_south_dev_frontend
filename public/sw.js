const CACHE_NAME = 'beam-dev-south-shell-v2';

self.addEventListener('install', (event) => {
  const scopeUrl = self.registration?.scope || '/';
  const normalizedBase = scopeUrl.endsWith('/') ? scopeUrl : `${scopeUrl}/`;
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll([scopeUrl, `${normalizedBase}index.html`]).catch(() => {}))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('beam-dev-south-shell-') && k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  const scopePath = new URL(self.registration?.scope || self.location.origin).pathname;
  if (!url.pathname.startsWith(scopePath)) return;

  // Navigation requests (SPA routes): network-first, fall back to cached app shell index
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res && res.ok) {
            const clone = res.clone();
            caches.open(CACHE_NAME).then((c) => c.put(req, clone));
          }
          return res;
        })
        .catch(() =>
          caches.match(req).then((m) => {
            if (m) return m;
            const normalizedScope = scopePath.endsWith('/') ? scopePath : `${scopePath}/`;
            return caches.match(scopePath).then((rootHit) => rootHit || caches.match(`${normalizedScope}index.html`));
          })
        )
    );
    return;
  }

  // Static JS/CSS/font/asset chunks inside Vite scope: stale-while-revalidate / network with cache fallback
  if (/\.(js|jsx|css|woff2?|png|jpe?g|svg|pdf|ico|json)$/i.test(url.pathname) || url.pathname.includes('/assets/')) {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res && res.ok) {
            const clone = res.clone();
            caches.open(CACHE_NAME).then((c) => c.put(req, clone));
          }
          return res;
        })
        .catch(() => caches.match(req))
    );
  }
});
