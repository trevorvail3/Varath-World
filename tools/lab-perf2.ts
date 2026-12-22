/** tools/lab-perf2.ts — Phase 0.5B perf matrix in headless Chromium: 5 s bench per style/tod, 60 s sustained, style-switch (atlas dispose/rebuild) test, heap.
 *  DESKTOP = 1280x800 no throttle. PHONE-EMULATED = 390x844@3 + 4x CPU throttle (CDP). Neither is a phone measurement; physical = none yet.
 *  npx tsx tools/lab-perf2.ts <distDir> <out.json> */
import { launchGuarded } from "./net-guard.ts";
import { createServer } from "node:http"; import { writeFileSync } from "node:fs"; import { readFile } from "node:fs/promises"; import { extname, join } from "node:path"; import { chromium } from "playwright";
const [DIST = "dist", OUT = "docs/v2/generated/lab-perf-r.json"] = process.argv.slice(2);
const TYPES: Record<string, string> = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".png": "image/png", ".svg": "image/svg+xml", ".json": "application/json" };
const server = createServer(async (q, r) => { const p = new URL(q.url ?? "/", "http://x").pathname; try { const b = await readFile(join(DIST, p)); r.writeHead(200, { "content-type": TYPES[extname(p)] ?? "application/octet-stream" }); r.end(b); } catch { r.writeHead(404); r.end(); } });
await new Promise<void>((r) => server.listen(0, r)); const PORT = (server.address() as { port: number }).port;
const browser = await launchGuarded(chromium, { executablePath: process.env["PW_CHROME"] ?? "/opt/pw-browsers/chromium", args: ["--enable-precise-memory-info"] });
type Mode = { name: string; vp: { width: number; height: number }; dpr: number; cpu: number };
const MODES: Mode[] = [{ name: "desktop", vp: { width: 1280, height: 800 }, dpr: 1, cpu: 1 }, { name: "phone-emulated-4xCPU", vp: { width: 390, height: 844 }, dpr: 3, cpu: 4 }];
const res: Record<string, unknown>[] = [];
async function run(mode: Mode, style: string, tod: string, kind: "5s" | "60s" | "switch") {
  const ctx = await browser.newContext({ viewport: mode.vp, deviceScaleFactor: mode.dpr, hasTouch: mode.name !== "desktop", isMobile: mode.name !== "desktop" }); const page = await ctx.newPage();
  const cdp = await ctx.newCDPSession(page); if (mode.cpu > 1) await cdp.send("Emulation.setCPUThrottlingRate", { rate: mode.cpu });
  const t0 = Date.now(); await page.goto(`http://127.0.0.1:${PORT}/lab.html?style=${style}&scene=varath&spot=gallows&tod=${tod}&tab=info`, { waitUntil: "load" }); await page.waitForSelector("#bench");
  const loadMs = Date.now() - t0; const btn = kind === "5s" ? "#bench" : kind === "60s" ? "#bench60" : "#benchsw"; const t1 = Date.now(); await page.click(btn);
  await page.waitForFunction(() => { const t = document.querySelector("#benchout")?.textContent ?? ""; return t.length > 0 && !/running|switching/.test(t); }, null, { timeout: kind === "60s" ? 240000 : 90000 });
  const out = (await page.textContent("#benchout")) ?? ""; const m = Object.fromEntries((await cdp.send("Performance.getMetrics")).metrics.map((x) => [x.name, x.value]));
  res.push({ mode: mode.name, style, tod, kind, loadMs, wallMs: Date.now() - t1, out, heapMB: +((m["JSHeapUsedSize"] ?? 0) / 1048576).toFixed(1) }); await ctx.close(); console.log(mode.name, style, tod, kind, out.slice(0, 160));
}
for (const mode of MODES) {
  for (const style of ["d", "r1", "r2", "r3"]) for (const tod of ["day", "night"]) await run(mode, style, tod, "5s");
  await run(mode, "r3", "night", "switch");
  for (const style of ["r3", "r2"]) await run(mode, style, "night", "60s");
}
writeFileSync(OUT, JSON.stringify({ note: "Headless Chromium on a shared cloud CPU. Desktop and CPU-throttled emulation only — NOT physical-device numbers.", results: res }, null, 1)); await browser.close(); server.close(); console.log("done");
