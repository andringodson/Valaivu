// Offline support for the rider page. Files are cached when a rider saves a district, not before.
self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()))
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url)
  if (e.request.method !== 'GET' || url.origin !== location.origin) return
  if (e.request.mode === 'navigate') e.respondWith(fetch(e.request).catch(() => caches.match('/ride')))
  else e.respondWith(caches.match(e.request).then((hit) => hit ?? fetch(e.request)))
})
