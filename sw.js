// Monitor linije brez povezave: stran se ob povezavi vedno prebere sveža (posodobitve pridejo takoj),
// shranjena kopija se uporabi, kadar povezave ni ali je zelo počasna. Shranjena je zaklenjena stran.
// Videi, meritve in testni posnetek ne gredo skozi shrambo.
// Ista domena gosti še druga orodja, zato brišemo samo shrambe z začetkom 'ml-'.
const PAGE = 'ml-page-v1';
const CORE = ['./', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'icon-maskable-512.png', 'apple-touch-icon.png'];
const FILES = new Set(CORE.map(u => new URL(u, self.registration.scope).href));

self.addEventListener('install', e => {
  e.waitUntil(caches.open(PAGE).then(c => c.addAll(CORE.map(u => new Request(u, { cache: 'no-cache' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('ml-') && k !== PAGE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || req.headers.has('range')) return;
  const u = new URL(req.url), key = u.origin + u.pathname.replace(/\/index\.html$/, '/');
  if (!FILES.has(key)) return;
  e.respondWith((async () => {
    const cache = await caches.open(PAGE);
    const net = fetch(key, { cache: 'no-cache' }).then(async r => { if (r.ok) await cache.put(key, r.clone()); return r; });
    e.waitUntil(net.catch(() => {}));
    const hit = await cache.match(key);
    if (!hit) return net;
    const slow = new Promise(r => setTimeout(r, 5000, null));
    try { const r = await Promise.race([net, slow]); return r && r.ok ? r : hit; } catch (err) { return hit; }
  })());
});
