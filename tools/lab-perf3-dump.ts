/** Dump the frozen-time world canvas of a build to PNG: npx tsx tools/lab-perf3-dump.ts <dist> <out.png> <query> [WxH@dpr] */
import { launchGuarded } from "./net-guard.ts";
import { createServer } from "node:http"; import { writeFileSync } from "node:fs"; import { readFile } from "node:fs/promises"; import { extname, join } from "node:path"; import { chromium } from "playwright";
const [DIST = "", OUT = "o.png", Q = "style=r3&scene=varath&tod=night", VP = "390x844@3"] = process.argv.slice(2); const m = /(\d+)x(\d+)@(\d+)/.exec(VP)!;
const server = createServer(async (q, r) => { const p = new URL(q.url ?? "/", "http://x").pathname; try { const b = await readFile(join(DIST, p)); r.writeHead(200, { "content-type": ({ ".html": "text/html", ".js": "text/javascript", ".css": "text/css" } as Record<string, string>)[extname(p)] ?? "application/octet-stream" }); r.end(b); } catch { r.writeHead(404); r.end(); } });
await new Promise<void>((r) => server.listen(0, r)); const PORT = (server.address() as { port: number }).port; const browser = await launchGuarded(chromium, { executablePath: process.env["PW_CHROME"] ?? "/opt/pw-browsers/chromium" });
const ctx = await browser.newContext({ viewport: { width: +m[1]!, height: +m[2]! }, deviceScaleFactor: +m[3]! }); const page = await ctx.newPage(); await page.goto(`http://127.0.0.1:${PORT}/lab.html?${Q}&tab=world&hide=1&quality=high`); await page.waitForTimeout(1500);
const url = await page.evaluate(() => { const e = (window as never as { __lab: { eng: { paused: boolean; frame(n: number): void; canvas: HTMLCanvasElement } } }).__lab.eng; e.paused = true; e.frame(7777); return e.canvas.toDataURL("image/png"); });
writeFileSync(OUT, Buffer.from(url.split(",")[1]!, "base64")); await browser.close(); server.close();
