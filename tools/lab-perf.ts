/** tools/lab-perf.ts — per-style atlas + frame cost in headless Chromium (desktop and phone EMULATION). Not a phone measurement.
 *  npx tsx tools/lab-perf.ts <distDir> <out.json> */
import { launchGuarded } from "./net-guard.ts";
import { createServer } from "node:http"; import { writeFileSync, readdirSync, readFileSync } from "node:fs"; import { readFile } from "node:fs/promises"; import { extname, join } from "node:path"; import { gzipSync } from "node:zlib"; import { chromium } from "playwright";
const [DIST = "dist", OUT = "lab-perf.json"] = process.argv.slice(2);
const TYPES: Record<string, string> = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".png": "image/png", ".svg": "image/svg+xml" };
const server = createServer(async (q, r) => { let p = new URL(q.url ?? "/", "http://x").pathname; try { const b = await readFile(join(DIST, p)); r.writeHead(200, { "content-type": TYPES[extname(p)] ?? "application/octet-stream" }); r.end(b); } catch { r.writeHead(404); r.end(); } });
await new Promise<void>((r) => server.listen(0, r)); const PORT = (server.address() as { port: number }).port;
const browser = await launchGuarded(chromium, { executablePath: process.env["PW_CHROME"] ?? "/opt/pw-browsers/chromium" });
const res: Record<string, unknown>[] = [];
for (const [mode, vp, dpr] of [["desktop", { width: 1280, height: 800 }, 1], ["phone-emulated", { width: 390, height: 844 }, 3]] as const) for (const style of ["a", "b", "c", "d", "e"]) {
  const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: dpr, hasTouch: mode !== "desktop", isMobile: mode !== "desktop" }); const page = await ctx.newPage();
  await page.goto(`http://127.0.0.1:${PORT}/lab.html?style=${style}&tab=info`, { waitUntil: "load" }); await page.waitForSelector("#bench"); await page.click("#bench");
  await page.waitForFunction(() => /frames/.test(document.querySelector("#benchout")?.textContent ?? ""), null, { timeout: 30000 });
  const out = await page.textContent("#benchout"); const txt = await page.textContent(".lab-info table");
  const cdp = await ctx.newCDPSession(page); await cdp.send("HeapProfiler.collectGarbage"); const m = Object.fromEntries((await cdp.send("Performance.getMetrics")).metrics.map((x) => [x.name, x.value]));
  res.push({ mode, style, bench: out, table: txt, heapMB: +((m["JSHeapUsedSize"] ?? 0) / 1048576).toFixed(1) }); await ctx.close();
}
let js = 0, gz = 0; for (const f of readdirSync(join(DIST, "assets"))) if (f.endsWith(".js")) { const b = readFileSync(join(DIST, "assets", f)); js += b.length; gz += gzipSync(b).length; }
writeFileSync(OUT, JSON.stringify({ results: res, allJsKB: Math.round(js / 1024), allJsGzipKB: Math.round(gz / 1024) }, null, 1)); await browser.close(); server.close(); console.log("ok");
