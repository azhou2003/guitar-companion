/* global VERSION, PATHS */
const PREFIX = "guitar-companion-";
const CACHE = PREFIX + VERSION;
const assets = new Set(PATHS);
let repair;

function fill(cache) {
  return cache.addAll(
    PATHS.map((path) => new Request(path, { cache: "reload" })),
  );
}

async function complete(cache) {
  const entries = new Set(
    (await cache.keys()).map((request) => new URL(request.url).pathname),
  );
  return PATHS.every((path) => entries.has(path));
}

async function restore(cache) {
  // Storage can be evicted independently of worker registration. Only refill
  // this version from its own deployment, never from a newer app shell.
  const worker = await fetch("/sw.js", { cache: "no-store" });
  if (
    worker.ok &&
    (await worker.text()).startsWith(
      `const VERSION = ${JSON.stringify(VERSION)};`,
    )
  ) {
    await fill(cache);
  }
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE);
      // addAll is atomic. A failed or interrupted update leaves the previous
      // worker and its complete cache in service.
      await fill(cache);
    })(),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const names = await caches.keys();
      await Promise.all(
        names
          .filter((name) => name.startsWith(PREFIX) && name !== CACHE)
          .map((name) => caches.delete(name)),
      );
      await self.clients.claim();
    })(),
  );
});

self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);
  if (event.request.method !== "GET" || url.origin !== self.location.origin)
    return;
  const path = url.pathname === "/index.html" ? "/" : url.pathname;
  if (!assets.has(path)) return;
  event.respondWith(
    (async () => {
      try {
        const cache = await caches.open(CACHE);
        const cached = await cache.match(path);
        if (cached) return cached;
      } catch {
        // The origin still works if the browser cannot access its offline cache.
      }
      return fetch(event.request);
    })(),
  );
});

self.addEventListener("message", (event) => {
  const port = event.ports[0];
  if (event.data !== "offline-ready" || !port) return;
  event.waitUntil(
    (async () => {
      try {
        const cache = await caches.open(CACHE);
        if (!(await complete(cache))) {
          repair ??= restore(cache).finally(() => {
            repair = undefined;
          });
          await repair;
        }
        port.postMessage(await complete(cache));
      } catch {
        port.postMessage(false);
      }
      port.close();
    })(),
  );
});
