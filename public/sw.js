const SHELL_CACHE = "syamz-garage-shell-v1";
const SHELL_FILES = ["/", "/index.html", "/manifest.webmanifest", "/pwa-icon.svg", "/pwa-icon-192.png", "/pwa-icon-512.png"];
const VITE_STATIC_ASSET = /^\/assets\/[^/]+\.(?:js|css|svg|png|webp|woff2?)$/i;
const INDEX_ASSET = /(?:src|href)="(\/assets\/[^\"]+\.(?:js|css|svg|png|webp|woff2?))"/gi;

async function cacheAppShell() {
  const cache = await caches.open(SHELL_CACHE);
  await cache.addAll(SHELL_FILES);
  const page = await fetch("/index.html");
  if (!page.ok) return;
  const html = await page.text();
  const assets = Array.from(html.matchAll(INDEX_ASSET), (match) => match[1]);
  if (assets.length) await cache.addAll(assets);
}

self.addEventListener("install", (event) => {
  event.waitUntil(cacheAppShell().then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys
        .filter((key) => key.startsWith("syamz-garage-") && key !== SHELL_CACHE)
        .map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/api/") || url.pathname.startsWith("/account/") || url.pathname.startsWith("/media/")) return;

  if (request.mode === "navigate") {
    event.respondWith(fetch(request).catch(() => caches.match("/index.html")));
    return;
  }

  if (url.pathname === "/manifest.webmanifest" || url.pathname === "/pwa-icon.svg" || VITE_STATIC_ASSET.test(url.pathname)) {
    event.respondWith(
      caches.open(SHELL_CACHE).then(async (cache) => {
        const cached = await cache.match(request);
        if (cached) return cached;
        const response = await fetch(request);
        if (response.ok) await cache.put(request, response.clone());
        return response;
      }),
    );
  }
});
