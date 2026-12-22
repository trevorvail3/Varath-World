/** tools/lab-perf3.ts — Phase 0.5C lab perf harness (extends lab-perf2). Headless Chromium, CDP CPU throttle. NOT physical-device numbers.
 *  npx tsx tools/lab-perf3.ts <distDir> <out.json> "<name>|<query>|<mode>|<kind>" ...
 *  mode: desktop | phone4 | phone6 | phone1 (390x844@3 no throttle). kind: 5s | 60s | 15s.
 *  Reports bench text plus per-pass JS recording ms/frame when query has prof=1 (see engine.ts passMs), and Performance.getMetrics deltas. */
import { launchGuarded } from "./net-guard.ts";
import { createServer } from "node:http"; import { writeFileSync } from "node:fs"; import { readFile } from "node:fs/promises"; import { extname, join } from "node:path"; import { chromium } from "playwright";
const [DIST = "dist", OUT = "docs/v2/generated/lab-perf-0_5c-run.json", ...SPECS] = process.argv.slice(2);
const TYPES: Record<string, string> = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".png": "image/png", ".svg": "image/svg+xml", ".json": "application/json" };
const server = createServer(async (q, r) => { const p = new URL(q.url ?? "/", "http://x").pathname; try { const b = await readFile(join(DIST, p)); r.writeHead(200, { "content-type": TYPES[extname(p)] ?? "application/octet-stream" }); r.end(b); } catch { r.writeHead(404); r.end(); } });
await new Promise<void>((r) => server.listen(0, r)); const PORT = (server.address() as { port: number }).port;
const browser = await launchGuarded(chromium, { executablePath: process.env["PW_CHROME"] ?? "/opt/pw-browsers/chromium", args: ["--enable-precise-memory-info"] });
const MODES: Record<string, { vp: { width: number; height: number }; dpr: number; cpu: number }> = { desktop: { vp: { width: 1280, height: 800 }, dpr: 1, cpu: 1 }, phone1: { vp: { width: 390, height: 844 }, dpr: 3, cpu: 1 }, phone4: { vp: { width: 390, height: 844 }, dpr: 3, cpu: 4 }, phone8: { vp: { width: 390, height: 844 }, dpr: 3, cpu: 8 }, phone6: { vp: { width: 390, height: 844 }, dpr: 3, cpu: 6 } };
const res: Record<string, unknown>[] = [];
for (const spec of SPECS) {
  const [name = "x", query = "", modeName = "desktop", kind = "5s"] = spec.split("|"); const mode = MODES[modeName]!;
  const ctx = await browser.newContext({ viewport: mode.vp, deviceScaleFactor: mode.dpr, hasTouch: modeName !== "desktop", isMobile: modeName !== "desktop" }); const page = await ctx.newPage();
  const cdp = await ctx.newCDPSession(page); if (mode.cpu > 1) await cdp.send("Emulation.setCPUThrottlingRate", { rate: mode.cpu });
  await page.goto(`http://127.0.0.1:${PORT}/lab.html?tab=info&scene=varath&spot=gallows&${query}`, { waitUntil: "load" }); await page.waitForSelector("#bench");
  const m0 = Object.fromEntries((await cdp.send("Performance.getMetrics")).metrics.map((x) => [x.name, x.value]));
  await page.click(kind === "60s" ? "#bench60" : "#bench");
  await page.waitForFunction(() => { const t = document.querySelector("#benchout")?.textContent ?? ""; return t.length > 0 && !/running/.test(t); }, null, { timeout: 300000 });
  const out = (await page.textContent("#benchout")) ?? ""; const m1 = Object.fromEntries((await cdp.send("Performance.getMetrics")).metrics.map((x) => [x.name, x.value]));
  const gl = await page.evaluate(() => { const c = document.createElement("canvas").getContext("webgl"); const x = c?.getExtension("WEBGL_debug_renderer_info"); return c && x ? String(c.getParameter(x.UNMASKED_RENDERER_WEBGL)) : "n/a"; });
  const pass = await page.evaluate(() => { const e = (window as never as { __labEng?: { passMs: Record<string, number>; passN: number } }).__labEng; return e ? { n: e.passN, ms: e.passMs } : null; });
  const perFrame = pass && pass.n ? Object.fromEntries(Object.entries(pass.ms).map(([k, v]) => [k, +(v / pass.n).toFixed(3)])) : null;
  const d = (k: string): number => +(((m1[k] ?? 0) - (m0[k] ?? 0))).toFixed(3);
  res.push({ gl, name, query, mode: modeName, kind, out, passMsPerFrame: perFrame, cdp: { scriptS: d("ScriptDuration"), layoutS: d("LayoutDuration"), taskS: d("TaskDuration"), heapMB: +((m1["JSHeapUsedSize"] ?? 0) / 1048576).toFixed(1) } });
  console.log(name, modeName, out.slice(0, 260), perFrame ? JSON.stringify(perFrame) : ""); await ctx.close();
}
writeFileSync(OUT, JSON.stringify({ note: "Headless Chromium (software GL) on a shared cloud CPU. Desktop and CPU-throttled emulation only; NOT physical-device numbers.", results: res }, null, 1)); await browser.close(); server.close();
