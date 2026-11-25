// The service worker, filled in by build/service-worker.ts at build time. It
// caches the app shell on install so the app opens and logs with no network.
// Logs live in IndexedDB, which needs no network either.

const CACHE = "__VERSION__";
const URLS = ["__URLS__"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(URLS))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key))),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET" || new URL(request.url).origin !== self.location.origin) return;

  // Pages: the network first, so a deploy shows up, then the cached shell offline.
  if (request.mode === "navigate") {
    event.respondWith(fetch(request).catch(() => caches.match("./", { cacheName: CACHE })));
    return;
  }

  // ignoreVary: hosts may send "Vary: Origin", and the page's crossorigin
  // script and stylesheet requests carry an Origin header that addAll's didn't.
  event.respondWith(
    caches
      .match(request, { cacheName: CACHE, ignoreVary: true })
      .then((cached) => cached ?? fetch(request)),
  );
});
