/**
 * tools/lab-shot2.ts — URL-driven screenshots of the visual lab (any style / scene / spot / time / tab / panel / viewport).
 *   npx tsx tools/lab-shot2.ts <distDir> <outDir> "<name>|<query>|<WxH@dpr>|<waitMs>" ...
 * e.g.  npx tsx tools/lab-shot2.ts dist shots/q "r3-spawn|style=r3&scene=varath&spot=spawn&tod=day|390x844@2"
 * Query keys (see src/lab/main.ts): style (d r1 r2 r3 a b c e) scene (varath court interiors) spot tod (day dusk night) tab (world compare chars icons ui info) panel zoom.
 * Extras: &hide=1 hides the HUD overlay chrome for pure-world crops; &attack=1 starts the nearest fight and waits.
 */
import { launchGuarded } from "./net-guard.ts";
import { createServer } from "node:http";
import { mkdirSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { extname, join } from "node:path";
import { chromium } from "playwright";
const [DIST = "dist", OUT = "shots/lab", ...SPECS] = process.argv.slice(2);
mkdirSync(OUT, { recursive: true });
const TYPES: Record<string, string> = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".json": "application/json", ".png": "image/png", ".webmanifest": "application/manifest+json" };
const server = createServer(async (q, r) => { let p = new URL(q.url ?? "/", "http://x").pathname; if (p.endsWith("/")) p += "index.html"; try { const b = await readFile(join(DIST, p)); r.writeHead(200, { "content-type": TYPES[extname(p)] ?? "application/octet-stream" }); r.end(b); } catch { r.writeHead(404); r.end("nf"); } });
await new Promise<void>((r) => server.listen(0, r)); const PORT = (server.address() as { port: number }).port;
const browser = await launchGuarded(chromium, { executablePath: process.env["PW_CHROME"] ?? "/opt/pw-browsers/chromium" });
const errs: string[] = [];
for (const spec of SPECS) {
  const [name = "shot", query = "", vp = "390x844@2", waitS = "1800"] = spec.split("|"); const m = /^(\d+)x(\d+)@(\d+(?:\.\d+)?)$/.exec(vp) ?? ["", "390", "844", "2"];
  const ctx = await browser.newContext({ viewport: { width: Number(m[1]), height: Number(m[2]) }, deviceScaleFactor: Number(m[3]), hasTouch: true, isMobile: true }); const page = await ctx.newPage();
  page.on("pageerror", (e) => errs.push(`${name}: ${e.message.slice(0, 220)}`)); page.on("console", (c) => { if (c.type() === "error") errs.push(`${name}: console ${c.text().slice(0, 200)}`); });
  await page.goto(`http://127.0.0.1:${PORT}/lab.html?${query}`, { waitUntil: "load" }); await page.waitForTimeout(Number(waitS));
  if (query.includes("attack=1")) { await page.evaluate(() => (window as never as { __lab: { eng: { attackNearest(): void } } }).__lab.eng.attackNearest()); await page.waitForTimeout(3000); }
  await page.screenshot({ path: join(OUT, `${name}.png`) }); await ctx.close();
}
await browser.close(); server.close();
if (errs.length) { console.log("ERRORS:\n" + [...new Set(errs)].slice(0, 15).join("\n")); process.exitCode = 1; } else console.log("no page errors");
