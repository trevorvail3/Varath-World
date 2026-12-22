/** tools/lab-perf3-heap.ts — heap-snapshot diff between style-switch cycle A and B (forced GC first): top constructors by retained-count growth.
 *  npx tsx tools/lab-perf3-heap.ts <distDir> [A=4] [B=24] */
import { launchGuarded } from "./net-guard.ts";
import { createServer } from "node:http"; import { readFile } from "node:fs/promises"; import { extname, join } from "node:path"; import { chromium } from "playwright";
const [DIST = "dist", A = "4", B = "24"] = process.argv.slice(2);
const TYPES: Record<string, string> = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".png": "image/png", ".svg": "image/svg+xml", ".json": "application/json" };
const server = createServer(async (q, r) => { const p = new URL(q.url ?? "/", "http://x").pathname; try { const b = await readFile(join(DIST, p)); r.writeHead(200, { "content-type": TYPES[extname(p)] ?? "application/octet-stream" }); r.end(b); } catch { r.writeHead(404); r.end(); } });
await new Promise<void>((r) => server.listen(0, r)); const PORT = (server.address() as { port: number }).port;
const browser = await launchGuarded(chromium, { executablePath: process.env["PW_CHROME"] ?? "/opt/pw-browsers/chromium", args: ["--js-flags=--expose-gc"] });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3 }); const page = await ctx.newPage(); const cdp = await ctx.newCDPSession(page);
await page.goto(`http://127.0.0.1:${PORT}/lab.html?tab=info&scene=varath&spot=gallows&style=r3&tod=night`, { waitUntil: "load" }); await page.waitForSelector("#bench"); await cdp.send("HeapProfiler.enable");
async function snap(): Promise<Map<string, [number, number]>> {
  await cdp.send("HeapProfiler.collectGarbage"); await cdp.send("HeapProfiler.collectGarbage"); const chunks: string[] = []; const onChunk = (e: { chunk: string }): void => { chunks.push(e.chunk); }; cdp.on("HeapProfiler.addHeapSnapshotChunk", onChunk); await cdp.send("HeapProfiler.takeHeapSnapshot", { reportProgress: false }); cdp.off("HeapProfiler.addHeapSnapshotChunk", onChunk);
  const j = JSON.parse(chunks.join("")); const f = j.snapshot.meta.node_fields as string[]; const nf = f.length; const ti = f.indexOf("type"), ni = f.indexOf("name"), si = f.indexOf("self_size"); const types = j.snapshot.meta.node_types[0] as string[]; const m = new Map<string, [number, number]>();
  for (let i = 0; i < j.nodes.length; i += nf) { const t = types[j.nodes[i + ti]] ?? ""; if (t === "hidden" || t === "synthetic") continue; const name: string = t === "object" || t === "closure" || t === "native" ? `${t}:${j.strings[j.nodes[i + ni]]}` : t === "string" ? "string" : t; const e = m.get(name) ?? [0, 0]; e[0]++; e[1] += j.nodes[i + si] as number; m.set(name, e); }
  return m;
}
async function cycles(n: number): Promise<void> { for (let i = 0; i < n; i++) await page.evaluate(() => (window as never as { __labCycle(ids: string[], d: boolean): Promise<void> }).__labCycle(["d", "r1", "r2", "r3"], true)); }
await cycles(Number(A)); const s1 = await snap(); await cycles(Number(B) - Number(A)); const s2 = await snap();
const rows = [...s2.entries()].map(([k, v]) => [k, v[0] - (s1.get(k)?.[0] ?? 0), v[1] - (s1.get(k)?.[1] ?? 0)] as [string, number, number]).sort((a, b) => b[2] - a[2]).slice(0, 15);
console.log(`growth cycle ${A} -> ${B} (count, bytes):`); for (const r of rows) console.log(r[0].slice(0, 70).padEnd(72), r[1], r[2]); await browser.close(); server.close();
