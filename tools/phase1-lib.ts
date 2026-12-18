/**
 * tools/phase1-lib.ts
 * -------------------
 * Shared helpers for the Conversion Phase 1 evidence tools (phase1-equivalence.ts, phase1-perf.ts):
 * a static server for a built dist, and the deterministic-clock init script. Not a test by itself.
 */
import { createServer, type Server } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join } from "node:path";

export const CHROME = process.env["PW_CHROME"] ?? "/opt/pw-browsers/chromium";
export const DAY_CYCLE_MS = 420_000; // core's DAY_CYCLE_MS; phase = epoch % cycle

const TYPES: Record<string, string> = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".json": "application/json", ".webmanifest": "application/json", ".png": "image/png" };

/** Serve a built dist directory (what `vite preview` serves) on an ephemeral port. */
export async function serveDist(dist: string): Promise<{ server: Server; base: string }> {
  const server = createServer(async (q, r) => {
    let p = new URL(q.url ?? "/", "http://x").pathname; if (p.endsWith("/")) p += "index.html";
    try { const b = await readFile(join(dist, p)); r.writeHead(200, { "content-type": TYPES[extname(p)] ?? "application/octet-stream" }); r.end(b); } catch { r.writeHead(404); r.end(); }
  });
  await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
  return { server, base: `http://127.0.0.1:${(server.address() as { port: number }).port}` };
}

/**
 * A fully deterministic page: requestAnimationFrame is a manual stepper (`__advance(frames)`),
 * performance.now() and Date.now() are driven by the same fake clock (Date.now pinned to a day phase),
 * Math.random is a seeded PRNG. With this, two builds with the same drawing code produce the same pixels.
 */
export function deterministicInit(phase: number, seed = 12345): string {
  return `(() => {
    const BASE = ${Math.round(phase * DAY_CYCLE_MS)};
    let T = 1000; const q = [];
    window.requestAnimationFrame = (cb) => { q.push(cb); return q.length; };
    window.cancelAnimationFrame = () => {};
    performance.now = () => T;
    Date.now = () => BASE + T;
    let s = ${seed} >>> 0;
    Math.random = () => { s |= 0; s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    // Timers run on the SAME fake clock, so nothing depends on how long a page has been alive in real time.
    let tid = 1; const timers = new Map();
    window.setTimeout = (fn, ms, ...a) => { const id = tid++; timers.set(id, { fn, due: T + (ms > 0 ? ms : 0), a, iv: 0 }); return id; };
    window.setInterval = (fn, ms, ...a) => { const id = tid++; const iv = ms > 1 ? ms : 1; timers.set(id, { fn, due: T + iv, a, iv }); return id; };
    window.clearTimeout = window.clearInterval = (id) => { timers.delete(id); };
    const fire = () => {
      for (;;) {
        let best = null, bid = 0;
        for (const [id, t] of timers) if (t.due <= T && (best === null || t.due < best.due || (t.due === best.due && id < bid))) { best = t; bid = id; }
        if (best === null) return;
        if (best.iv) best.due += best.iv; else timers.delete(bid);
        if (typeof best.fn === "function") best.fn(...best.a);
      }
    };
    window.__advance = (frames) => { for (let i = 0; i < frames; i++) { T += 1000 / 60; fire(); const run = q.splice(0); for (const cb of run) cb(T); } return T; };
  })();`;
}
