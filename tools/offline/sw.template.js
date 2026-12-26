/* Varath World offline app shell (registry C1.15). GENERATED at build time from this template by
 * tools/offline/vite-plugin.ts: the placeholders below are filled in with the build's file list.
 *
 * Rules (each has a test in tools/offline-matrix.ts or tools/check-precache.ts):
 *  - precache EVERY emitted file of the build under a cache named for this build, so a cold start with
 *    no network boots and plays;
 *  - cache-first for the app's own files; a NEW worker installs in the background and WAITS: it takes over
 *    only when no page of the old version is open, or when the player accepts the update (never mid-play);
 *  - never touch another origin, an auth or backend path, or a request that carries credentials: those
 *    go straight to the network, are never cached, and fail normally when offline;
 *  - scope is the folder this file is served from (the app path), nothing wider;
 *  - rollback is by cache name: redeploying an older build brings its own cache name and the activate
 *    step removes the other versions' caches.
 */
const VERSION = "__VERSION__";
const CACHE = "vw-shell-" + VERSION;
const PRECACHE = __PRECACHE__;
/** Highest save format the shell in this build understands (shown by the update-required screen). */
const SAVE_VERSION = __SAVE_VERSION__;

const NEVER_CACHE_PATH = /\/(auth|rest|realtime|functions|storage|api)\//i;

self.addEventListener("install", (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    // "reload": bypass the HTTP cache so the precache holds exactly this build.
    await Promise.all(PRECACHE.map(async (u) => {
      const res = await fetch(new Request(u, { cache: "reload" }));
      if (!res.ok) throw new Error("precache failed: " + u + " " + res.status);
      await cache.put(u, res);
    }));
    // No skipWaiting() here on purpose: see the header comment.
  })());
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    for (const k of await caches.keys()) {
      if (k.startsWith("vw-shell-") && k !== CACHE) await caches.delete(k);
    }
    await self.clients.claim();
  })());
});

self.addEventListener("message", (event) => {
  const d = event.data || {};
  if (d.type === "SKIP_WAITING") self.skipWaiting();
  else if (d.type === "VERSION" && event.source) event.source.postMessage({ type: "VERSION", version: VERSION, saveVersion: SAVE_VERSION, files: PRECACHE.length });
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return; // writes are never ours
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return; // other origins: browser default, never cached
  if (!url.pathname.startsWith(new URL("./", self.location.href).pathname)) return; // outside scope
  if (NEVER_CACHE_PATH.test(url.pathname) || req.headers.has("authorization") || req.headers.has("apikey")) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    // Query strings (?test=1, ?v=) never change the document or asset, so ignore them for the lookup.
    const hit = await cache.match(req, { ignoreSearch: true });
    if (hit) return hit;
    if (req.mode === "navigate") {
      const shell = await cache.match(new URL("./index.html", self.location.href).href);
      if (shell) return shell;
    }
    try { return await fetch(req); } // not part of the build: network, uncached
    catch { return new Response("offline", { status: 503, statusText: "offline" }); }
  })());
});
