/* A trivial cache-first worker used only by tools/sw-fixture-test.ts (registry C0.4). */
const CACHE = "fixture-v1";
const LEAK_URL = "https://example.invalid/worker-leak"; // deliberate: see the message handler
const FILES = ["./", "./index.html", "./app.js"];
self.addEventListener("install", (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting())); });
self.addEventListener("activate", (e) => { e.waitUntil(self.clients.claim()); });
self.addEventListener("message", (e) => {
  // Deliberate violation used as the harness's negative control: a worker-originated off-origin request.
  if (e.data === "leak") e.waitUntil(fetch(LEAK_URL).catch(() => {}));
});
self.addEventListener("fetch", (e) => {
  const u = new URL(e.request.url);
  if (u.origin !== self.location.origin) return;
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then((r) => r || fetch(e.request)));
});
