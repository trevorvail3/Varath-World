/**
 * tools/lab-shots.ts — screenshots of the visual lab for QC and the owner report.
 *   npx tsx tools/lab-shots.ts <distDir> <outDir> <styles,comma> [shots,comma] [dpr]
 * Shots: market fight ruin night-market dusk-ruin chars chars-attack info ui-pack ui-gear ui-skills ui-quests ui-dialogue ui-shop ui-smith ui-crafting ui-tooltips ui-toasts ui-settings ui-character land-market land-ui-shop
 */
import { launchGuarded } from "./net-guard.ts";
import { createServer } from "node:http";
import { mkdirSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { extname, join } from "node:path";
import { chromium } from "playwright";

const [DIST = "dist", OUT = "shots/lab", STYLES = "a,b,c,d,e", SHOTS = "market,fight,ruin,night-market,chars,ui-shop,ui-smith", DPR = "2"] = process.argv.slice(2);
mkdirSync(OUT, { recursive: true });
const TYPES: Record<string, string> = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".json": "application/json", ".png": "image/png", ".webmanifest": "application/manifest+json" };
const server = createServer(async (q, r) => { let p = new URL(q.url ?? "/", "http://x").pathname; if (p.endsWith("/")) p += "index.html"; try { const b = await readFile(join(DIST, p)); r.writeHead(200, { "content-type": TYPES[extname(p)] ?? "application/octet-stream" }); r.end(b); } catch { r.writeHead(404); r.end(); } });
await new Promise<void>((r) => server.listen(0, r)); const PORT = (server.address() as { port: number }).port;
const browser = await launchGuarded(chromium, { executablePath: process.env["PW_CHROME"] ?? "/opt/pw-browsers/chromium" });
const errs: string[] = [];
for (const style of STYLES.split(",")) for (const shot of SHOTS.split(",")) {
  const land = shot.startsWith("land-"); const s = land ? shot.slice(5) : shot;
  const ctx = await browser.newContext({ viewport: land ? { width: 844, height: 390 } : { width: 390, height: 844 }, deviceScaleFactor: Number(DPR), hasTouch: true, isMobile: true });
  const page = await ctx.newPage(); page.on("pageerror", (e) => errs.push(`${style}/${shot}: ${e.message.slice(0, 200)}`)); page.on("console", (m) => { if (m.type() === "error") errs.push(`${style}/${shot}: console ${m.text().slice(0, 160)}`); });
  const u = new URLSearchParams({ style }); let wait = 1500;
  if (s === "market") { u.set("tab", "world"); u.set("act", "market"); } else if (s === "fight") { u.set("tab", "world"); u.set("act", "fight"); wait = 4500; } else if (s === "ruin") { u.set("tab", "world"); u.set("act", "ruin"); }
  else if (s === "night-market") { u.set("tab", "world"); u.set("act", "market"); u.set("tod", "night"); } else if (s === "dusk-ruin") { u.set("tab", "world"); u.set("act", "ruin"); u.set("tod", "dusk"); }
  else if (s === "chars" || s === "chars-attack") u.set("tab", "chars"); else if (s === "info") u.set("tab", "info"); else if (s.startsWith("ui-")) { u.set("tab", "ui"); u.set("panel", s.slice(3)); u.set("act", "market"); }
  await page.goto(`http://127.0.0.1:${PORT}/lab.html?${u}`, { waitUntil: "load" }); await page.waitForTimeout(wait);
  if (s === "fight") { await page.evaluate(() => (window as never as { __lab: { eng: { attackNearest(): void } } }).__lab.eng.attackNearest()); await page.waitForTimeout(2500); }
  if (s === "chars-attack") { await page.getByText("attack", { exact: true }).first().click(); await page.waitForTimeout(300); }
  await page.screenshot({ path: join(OUT, `${style}-${shot}.png`) }); await ctx.close();
}
await browser.close(); server.close(); if (errs.length) { console.log("ERRORS:\n" + [...new Set(errs)].slice(0, 15).join("\n")); process.exitCode = 1; } else console.log("no page errors");
