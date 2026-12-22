/** tools/lab-perf3-diff.ts — pixel-wise A/B of the lab world canvas between two builds (frozen time, same state).
 *  npx tsx tools/lab-perf3-diff.ts <distA> <distB> <out.json> [style=r3]   Reports mean abs diff per channel (0-255) and % of pixels differing by >8 in any channel. */
import { launchGuarded } from "./net-guard.ts";
import { createServer } from "node:http"; import { writeFileSync } from "node:fs"; import { readFile } from "node:fs/promises"; import { extname, join } from "node:path"; import { chromium } from "playwright";
const [A = "", B = "", OUT = "diff.json", STYLE = "r3"] = process.argv.slice(2);
const TYPES: Record<string, string> = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".png": "image/png", ".svg": "image/svg+xml", ".json": "application/json" };
const mkServer = async (dist: string) => { const s = createServer(async (q, r) => { const p = new URL(q.url ?? "/", "http://x").pathname; try { const b = await readFile(join(dist, p)); r.writeHead(200, { "content-type": TYPES[extname(p)] ?? "application/octet-stream" }); r.end(b); } catch { r.writeHead(404); r.end(); } }); await new Promise<void>((r) => s.listen(0, r)); return { s, port: (s.address() as { port: number }).port }; };
const sa = await mkServer(A), sb = await mkServer(B); const browser = await launchGuarded(chromium, { executablePath: process.env["PW_CHROME"] ?? "/opt/pw-browsers/chromium" });
const VPS: [string, number, number, number][] = [["phone390x844@3", 390, 844, 3], ["desktop1280x800@1", 1280, 800, 1]];
const SHOTS: [string, string, string][] = [["varath", "gallows", ""], ["varath", "spawn", ""], ["varath", "pool", ""], ["varath", "smithy", ""], ["court", "", ""], ["interiors", "", ""]];
async function grab(port: number, vp: [string, number, number, number], scene: string, spot: string, tod: string): Promise<Buffer> {
  const ctx = await browser.newContext({ viewport: { width: vp[1], height: vp[2] }, deviceScaleFactor: vp[3], hasTouch: vp[3] > 1, isMobile: vp[3] > 1 }); const page = await ctx.newPage();
  await page.goto(`http://127.0.0.1:${port}/lab.html?style=${STYLE}&scene=${scene}${spot ? "&spot=" + spot : ""}&tod=${tod}&tab=world&hide=1&quality=high`, { waitUntil: "load" }); await page.waitForTimeout(1500);
  const b64 = await page.evaluate(() => { const e = (window as never as { __lab: { eng: { paused: boolean; frame(n: number): void; canvas: HTMLCanvasElement } } }).__lab.eng; e.paused = true; e.frame(7777); const c = e.canvas; const d = c.getContext("2d")!.getImageData(0, 0, c.width, c.height).data; let s = ""; for (let i = 0; i < d.length; i += 0x8000) s += String.fromCharCode(...d.subarray(i, i + 0x8000)); return btoa(s) + "|" + c.width + "x" + c.height; });
  await ctx.close(); const [data, dim] = b64.split("|"); return Buffer.concat([Buffer.from(dim + "\n"), Buffer.from(data!, "base64")]);
}
const rows: Record<string, unknown>[] = [];
for (const vp of VPS) for (const [scene, spot] of SHOTS) for (const tod of ["day", "dusk", "night"]) {
  const a = await grab(sa.port, vp, scene, spot, tod), b = await grab(sb.port, vp, scene, spot, tod); const na = a.indexOf(10), nb = b.indexOf(10); const da = a.subarray(na + 1), db = b.subarray(nb + 1);
  if (a.subarray(0, na).toString() !== b.subarray(0, nb).toString() || da.length !== db.length) { rows.push({ vp: vp[0], scene, spot, tod, error: "size mismatch " + a.subarray(0, na) + " vs " + b.subarray(0, nb) }); continue; }
  let sum = 0, big = 0; const n = da.length / 4; for (let i = 0; i < da.length; i += 4) { let mx = 0; for (let c = 0; c < 3; c++) { const d = Math.abs(da[i + c]! - db[i + c]!); sum += d; if (d > mx) mx = d; } if (mx > 8) big++; }
  const r = { vp: vp[0], scene, spot: spot || "-", tod, meanAbsDiff: +(sum / (n * 3)).toFixed(3), pctPixelsOver8: +(big / n * 100).toFixed(3) }; rows.push(r); console.log(JSON.stringify(r));
}
writeFileSync(OUT, JSON.stringify({ note: "A=baseline build, B=candidate; frozen time (frame(7777)), paused, same scene state. Mean abs diff over RGB, 0-255.", A, B, style: STYLE, rows }, null, 1)); await browser.close(); sa.s.close(); sb.s.close();
