/* Service worker: the offline app shell (slice 18). Media and queued captures arrive with their slices.
   VERSION is stamped by scripts/build-manifest.py; a changed file changes it, so the worker updates. */
const VERSION = "80d97460b6f2";
const SHELL_PREFIX = 'be4now-shell-';
const SHELL = SHELL_PREFIX + VERSION;
// Media (voice clips, photos) will live in a cache named 'be4now-media'. A deploy never deletes it:
// activation removes only old shell caches, which all start with SHELL_PREFIX.

/**
 * Cache every file in the asset manifest, bypassing the HTTP cache so the copies match this version.
 * @returns {Promise<void>}
 */
async function precache() {
  const res = await fetch('/asset-manifest.json', { cache: 'no-store' });
  const { files } = await res.json();
  const urls = ['/', ...Object.keys(files).filter((f) => f !== 'index.html').map((f) => '/' + f)];
  const cache = await caches.open(SHELL);
  await Promise.all(urls.map((u) => cache.add(new Request(u, { cache: 'reload' }))));
}

self.addEventListener('install', (event) => {
  event.waitUntil(precache().then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) {
      if (key.startsWith(SHELL_PREFIX) && key !== SHELL) await caches.delete(key);
    }
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin || url.pathname.startsWith('/api/')) return;
  if (req.mode === 'navigate') {
    // Network first so a deploy shows at once; the cached shell answers when offline.
    event.respondWith(fetch(req).catch(() => caches.match('/', { cacheName: SHELL }).then((r) => r || Response.error())));
    return;
  }
  event.respondWith(caches.match(req, { cacheName: SHELL }).then((hit) => hit || fetch(req)));
});
