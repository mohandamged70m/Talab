/* Talab service worker (ticket 01 shell / ticket 07 share flow).
   Caches ONLY static assets (scripts, styles, images, fonts, icons) so the
   installed PWA shell opens over weak data. HTML documents and API calls
   are NEVER cached: pages carry signed-in owner data and must not be
   served stale (or after sign-out on a shared phone) from Cache Storage. */
const CACHE = "talab-v3";

self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

const STATIC_DESTINATIONS = new Set(["script", "style", "image", "font"]);

function isCacheableStatic(request) {
  if (STATIC_DESTINATIONS.has(request.destination)) return true;
  const url = new URL(request.url);
  return (
    url.pathname.startsWith("/_next/static/") ||
    /\.(?:png|svg|ico|webmanifest)$/.test(url.pathname)
  );
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET" || !request.url.startsWith(self.location.origin)) return;
  if (request.url.includes("/api/")) return;
  if (!isCacheableStatic(request)) return;

  event.respondWith(
    fetch(request)
      .then((res) => {
        if (res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then((cache) => cache.put(request, copy));
        }
        return res;
      })
      .catch(() => caches.match(request)),
  );
});
