/* Service worker: the offline app shell (slice 18). Media and queued captures arrive with their slices.
   VERSION is stamped by scripts/build-manifest.py; a changed file changes it, so the worker updates. */
const VERSION = "d48e3981b31f";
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
  // asset-manifest.json is cached too, so the version line names the files this page is running, not the newest.
  const urls = ['/', '/asset-manifest.json', ...Object.keys(files).filter((f) => f !== 'index.html').map((f) => '/' + f)];
  const cache = await caches.open(SHELL);
  await Promise.all(urls.map((u) => cache.add(new Request(u, { cache: 'reload' }))));
}

self.addEventListener('install', (event) => {
  // No skipWaiting here: a new worker waits until the person taps "Update" (message below) or closes the app, so
  // it never takes over a page that is open, and the page never mixes files of two releases.
  event.waitUntil(precache());
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'skip-waiting') self.skipWaiting();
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
