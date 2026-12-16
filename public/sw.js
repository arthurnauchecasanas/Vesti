// VESTY offline cache: network first, cached copy when offline. Supabase calls are never cached.
const CACHE = 'vesti-v4';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(
  caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => {
  const req = e.request;
  // Account data and private photos (Supabase) must never stay in this shared cache.
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.hostname.endsWith('.supabase.co') || url.pathname === '/health') return;
  e.respondWith(fetch(req).then((res) => {
    if (res.ok && (res.type === 'basic' || res.type === 'cors')) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); }
    return res;
  }).catch(() => caches.match(req).then((r) => r || (req.mode === 'navigate' ? caches.match('/') : Response.error()))));
});
