/**
 * tools/soak.ts
 * -------------
 * Extended-session stability probe: frame timing, JS heap growth, DOM/listener growth, error accumulation,
 * UI responsiveness and save reliability over a timed session of scripted play.
 *
 *   npx tsx tools/soak.ts <distDir> <label> <seconds> <phone|desktop> [outJson]
 *
 * WHAT THIS IS: headless Chromium on a software-rendered CPU, mobile *emulation* (viewport + touch) for
 * "phone". WHAT IT IS NOT: a physical phone. Frame times here are NOT iPhone frame times; heap growth and
 * error accumulation are meaningful, the milliseconds are only comparable between runs on this machine.
 * Supabase is mocked (offline character via ?test=1); no real account, no cloud save is exercised.
 */
import { launchGuarded } from "./net-guard.ts";
import { createServer } from "node:http";
import { writeFileSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { extname, join } from "node:path";
import { chromium } from "playwright";

const [DIST = "dist", LABEL = "run", SECS = "300", KIND = "desktop", OUT = ""] = process.argv.slice(2);
const CHROME = process.env["PW_CHROME"] ?? "/opt/pw-browsers/chromium";
const TYPES: Record<string, string> = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".json": "application/json", ".webmanifest": "application/manifest+json", ".png": "image/png", ".woff2": "font/woff2" };
const server = createServer(async (q, r) => {
  let p = new URL(q.url ?? "/", "http://x").pathname; if (p.endsWith("/")) p += "index.html";
  try { const b = await readFile(join(DIST, p)); r.writeHead(200, { "content-type": TYPES[extname(p)] ?? "application/octet-stream" }); r.end(b); } catch { r.writeHead(404); r.end(); }
});
await new Promise<void>((r) => server.listen(0, r));
const PORT = (server.address() as { port: number }).port;

const phone = KIND === "phone";
const browser = await launchGuarded(chromium, { executablePath: CHROME });
const ctx = await browser.newContext(phone ? { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 } : { viewport: { width: 1280, height: 800 } });
await ctx.addInitScript(() => { (window as unknown as { __name: unknown }).__name = (f: unknown) => f; });
const page = await ctx.newPage();
await page.route("**/*.supabase.co/**", (r) => r.fulfill({ status: r.request().method() === "GET" ? 200 : 201, contentType: "application/json", body: "[]" }));
const errors: string[] = [];
page.on("pageerror", (e) => errors.push("pageerror: " + e.message.slice(0, 160)));
page.on("console", (m) => { if (m.type() === "error") errors.push("console: " + m.text().slice(0, 160)); });
let requests = 0; page.on("request", (r) => { if (!r.url().startsWith(`http://127.0.0.1:${PORT}`)) requests++; });
await page.goto(`http://127.0.0.1:${PORT}/?test=1`, { waitUntil: "load" });
await page.waitForFunction("!!window.__varath", null, { timeout: 30000 });
await page.waitForTimeout(1500);
const cdp = await ctx.newCDPSession(page);
await cdp.send("Performance.enable");

const STOPS: [number, number][] = [[193, 199], [160, 163], [95, 245], [330, 330], [282, 250], [287, 49]];
async function metrics(): Promise<{ heapMB: number; nodes: number; listeners: number }> {
  await cdp.send("HeapProfiler.collectGarbage");
  const m = Object.fromEntries((await cdp.send("Performance.getMetrics")).metrics.map((x) => [x.name, x.value]));
  return { heapMB: +((m["JSHeapUsedSize"] ?? 0) / 1048576).toFixed(2), nodes: m["Nodes"] ?? 0, listeners: m["JSEventListeners"] ?? 0 };
}
async function frames(ms: number): Promise<{ mean: number; p95: number; max: number; long: number; n: number }> {
  return page.evaluate((dur) => new Promise<{ mean: number; p95: number; max: number; long: number; n: number }>((res) => {
    const d: number[] = []; let last = performance.now(); const end = last + dur;
    const f = (t: number): void => { d.push(t - last); last = t; if (t < end) requestAnimationFrame(f); else { d.shift(); d.sort((a, b) => a - b); const n = d.length; res({ mean: +(d.reduce((a, b) => a + b, 0) / n).toFixed(1), p95: +(d[Math.floor(n * 0.95)] ?? 0).toFixed(1), max: +(d[n - 1] ?? 0).toFixed(1), long: d.filter((x) => x > 50).length, n }); } };
    requestAnimationFrame(f);
  }), ms);
}
const saveInfo = (): Promise<{ ok: boolean; bytes: number; gold: number | null }> => page.evaluate(() => {
  let ok = true, bytes = 0, gold: number | null = null;
  for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i)!; if (/save/i.test(k) && !/session/.test(k)) { const v = localStorage.getItem(k) ?? ""; bytes += v.length; try { const j = JSON.parse(v); const p = (j && (j.player ?? j.blob?.player ?? j)) as { gold?: number }; if (typeof p?.gold === "number") gold = p.gold; } catch { ok = false; } } }
  return { ok, bytes, gold };
});

const samples: Record<string, unknown>[] = [];
const t0 = Date.now(); const total = Number(SECS) * 1000; let stop = 0, step = 0;
const base = await metrics(); const baseSave = await saveInfo();
while (Date.now() - t0 < total) {
  const [x, y] = STOPS[stop++ % STOPS.length]!;
  await page.evaluate(([a, b]) => (window as never as { __varath: { teleport(a: number, b: number): void } }).__varath.teleport(a as number, b as number), [x, y]);
  // scripted input: taps around the avatar, open/close a dock tab
  const vp = page.viewportSize()!;
  for (let i = 0; i < 6; i++) { await page.mouse.click(vp.width * (0.25 + 0.5 * Math.random()), vp.height * (0.25 + 0.4 * Math.random())); await page.waitForTimeout(700); }
  const tab = page.locator(".dock-tab").nth(step++ % 4); if (await tab.count()) { await tab.click({ force: true, timeout: 2000 }).catch(() => undefined); await page.waitForTimeout(400); await tab.click({ force: true, timeout: 2000 }).catch(() => undefined); }
  const fr = await frames(3000);
  const m = await metrics(); const s = await saveInfo();
  samples.push({ tMin: +((Date.now() - t0) / 60000).toFixed(2), ...fr, ...m, saveOk: s.ok, saveBytes: s.bytes, errors: errors.length });
}
// responsiveness: time for a tap-to-intent round trip is not observable headless; use input-to-next-frame latency
const lat = await page.evaluate(() => new Promise<number>((res) => { const t = performance.now(); requestAnimationFrame(() => requestAnimationFrame(() => res(performance.now() - t))); }));
// reload and confirm the offline save survives and the game boots again
await page.reload({ waitUntil: "load" });
const reloaded = await page.waitForFunction("!!window.__varath", null, { timeout: 30000 }).then(() => true, () => false);
const after = await saveInfo();
const first = samples[0] as { mean: number; p95: number; heapMB: number }, last = samples[samples.length - 1] as { mean: number; p95: number; heapMB: number };
const result = {
  label: LABEL, kind: KIND, seconds: Number(SECS), samples: samples.length, environment: phone ? "headless Chromium, software rendering, mobile EMULATION 390x844 dpr2 (not a phone)" : "headless Chromium, software rendering, 1280x800 desktop",
  heapMBStartAfterGC: base.heapMB, heapMBEndAfterGC: last.heapMB, heapGrowthMB: +(last.heapMB - base.heapMB).toFixed(2), nodesStart: base.nodes, nodesEnd: (samples[samples.length - 1] as { nodes: number }).nodes,
  listenersStart: base.listeners, listenersEnd: (samples[samples.length - 1] as { listeners: number }).listeners,
  frameMeanFirst: first.mean, frameMeanLast: last.mean, frameP95Last: last.p95, longFramesTotal: samples.reduce((a, s) => a + (s["long"] as number), 0),
  worstFrameMs: Math.max(...samples.map((s) => s["max"] as number)), twoFrameLatencyMs: +lat.toFixed(1),
  errors: errors.length, errorSamples: [...new Set(errors)].slice(0, 5), externalRequests: requests, saveJsonValidThroughout: samples.every((s) => s["saveOk"]), saveBytesStart: baseSave.bytes, saveBytesEnd: after.bytes, reloadBootedOk: reloaded, goldAfterReload: after.gold,
  series: samples,
};
if (OUT) writeFileSync(OUT, JSON.stringify(result, null, 1)); else console.log(JSON.stringify({ ...result, series: undefined }, null, 1));
await browser.close(); server.close();
