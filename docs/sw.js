// Network first so updates arrive at once; the saved copy is only for no signal.
const CACHE = 'bowlful-6dee297ea4', FILES = ['./', 'icon.png', 'manifest.webmanifest'];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith('bowlful-') && n !== CACHE).map(n => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith(self.registration.scope)) return;
  const saved = () => caches.match(e.request, { ignoreSearch: true });
  e.respondWith((async () => {
    const net = fetch(e.request).then(async r => { if (r.ok) (await caches.open(CACHE)).put(e.request.url.split(/[?#]/)[0], r.clone()); return r; });
    net.catch(() => {});
    const slow = new Promise(r => setTimeout(r, 2500)).then(saved);
    try { return (await Promise.race([net, slow])) || await net; } catch { return (await saved()) || Response.error(); }
  })());
});
