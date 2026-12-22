/**
 * tools/sync-lib.ts
 * -----------------
 * Shared plumbing for the DEF-27 synchronisation investigation (tools/sync-*.ts). Investigation only: it
 * reads the production client through the existing ?test=1 seam (`__varath`) and never edits src/ (IVPF C14).
 *
 *  - `clockInit()`  a fully manual page clock: requestAnimationFrame is a stepper (`__advance(frames)`),
 *                   performance.now() and Date.now() run on the same fake clock, and `__jump(ms)` moves the
 *                   clock forward WITHOUT running any frame (what a backgrounded tab / long GC pause does:
 *                   rAF stops, then resumes with a much later timestamp).
 *  - `bootPage()`   launch headless Chromium against a built dist and wait for the seam.
 */
import { launchGuarded } from "./net-guard.ts";
import { createServer, type Server } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join } from "node:path";
import { chromium, type Browser, type Page, type BrowserContext } from "playwright";

export const CHROME = process.env["PW_CHROME"] ?? "/opt/pw-browsers/chromium";
export const DAY_CYCLE_MS = 420_000;
const TYPES: Record<string, string> = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".json": "application/json", ".webmanifest": "application/json", ".png": "image/png" };

export async function serveDist(dist: string): Promise<{ server: Server; base: string }> {
  const server = createServer(async (q, r) => {
    let p = new URL(q.url ?? "/", "http://x").pathname; if (p.endsWith("/")) p += "index.html";
    try { const b = await readFile(join(dist, p)); r.writeHead(200, { "content-type": TYPES[extname(p)] ?? "application/octet-stream" }); r.end(b); } catch { r.writeHead(404); r.end(); }
  });
  await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
  return { server, base: `http://127.0.0.1:${(server.address() as { port: number }).port}` };
}

/** Manual clock. `epochBase` is the value of Date.now() when performance.now() == 1000. `perfOrigin` shifts performance.now()
 *  relative to Date.now() (models two clients that loaded the page at different moments). */
export function clockInit(epochBase: number, seed = 12345, perfOrigin = 1000): string {
  return `(() => {
    let T = ${perfOrigin}; const q = [];
    const EB = ${epochBase} - ${perfOrigin};
    window.requestAnimationFrame = (cb) => { q.push(cb); return q.length; };
    window.cancelAnimationFrame = () => {};
    performance.now = () => T;
    Date.now = () => EB + T;
    let s = ${seed} >>> 0;
    Math.random = () => { s |= 0; s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    let tid = 1; const timers = new Map();
    window.setTimeout = (fn, ms, ...a) => { const id = tid++; timers.set(id, { fn, due: T + (ms > 0 ? ms : 0), a, iv: 0 }); return id; };
    window.setInterval = (fn, ms, ...a) => { const id = tid++; const iv = ms > 1 ? ms : 1; timers.set(id, { fn, due: T + iv, a, iv }); return id; };
    window.clearTimeout = window.clearInterval = (id) => { timers.delete(id); };
    const fire = () => { for (;;) { let best = null, bid = 0;
      for (const [id, t] of timers) if (t.due <= T && (best === null || t.due < best.due || (t.due === best.due && id < bid))) { best = t; bid = id; }
      if (best === null) return; if (best.iv) best.due += best.iv; else timers.delete(bid);
      if (typeof best.fn === "function") best.fn(...best.a); } };
    window.__advance = (frames) => { for (let i = 0; i < frames; i++) { T += 1000 / 60; fire(); const run = q.splice(0); for (const cb of run) cb(T); } return T; };
    window.__jump = (ms) => { T += ms; return T; };
    window.__now = () => T;
  })();`;
}

export interface Booted { browser: Browser; ctx: BrowserContext; page: Page; close(): Promise<void> }
export async function bootPage(base: string, epochBase: number, opts: { seed?: number; perfOrigin?: number; viewport?: { width: number; height: number }; dsf?: number; query?: string; reducedMotion?: "reduce" | "no-preference"; browser?: Browser } = {}): Promise<Booted> {
  const browser = opts.browser ?? await launchGuarded(chromium, { executablePath: CHROME });
  const ctx = await browser.newContext({ viewport: opts.viewport ?? { width: 1280, height: 800 }, deviceScaleFactor: opts.dsf ?? 1, reducedMotion: opts.reducedMotion ?? "no-preference" });
  await ctx.addInitScript(clockInit(epochBase, opts.seed ?? 12345, opts.perfOrigin ?? 1000));
  await ctx.route((u) => !u.href.startsWith(base), (r) => r.abort());
  const page = await ctx.newPage();
  await page.goto(`${base}/?test=1&probe=1${opts.query ?? ""}`, { waitUntil: "load" });
  await page.waitForFunction("!!window.__varath", null, { timeout: 30_000 });
  return { browser, ctx, page, close: async () => { await ctx.close(); if (!opts.browser) await browser.close(); } };
}
