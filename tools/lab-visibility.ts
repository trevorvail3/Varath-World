/**
 * tools/lab-visibility.ts — OBJECTIVE visibility audit for the visual lab (player, enemies, resource nodes).
 *   npx tsx tools/lab-visibility.ts <distDir> <out.json> [styles=d,r1,r2,r3] [quick]
 *
 * Method: for each (style, viewport, scenario) the engine draws the frame twice with the same clock, once normally and once with the subject
 * hidden (engine.hide). The pixels that differ ARE the subject (including its see-through "ghost" when occluded). A ring 1-3 native pixels
 * wide around that mask is read from the hidden frame = what the subject is seen against. Metrics (CIELAB, D65):
 *   fgShare  share of subject pixels with dE76 >= 20 from the mean background colour
 *   edge     share of silhouette-boundary pixels whose dE76 to the adjacent background pixel is >= 15 (does the shape separate from what is behind it?)
 *   cr       WCAG relative-luminance contrast ratio of subject mean vs background mean (reference only; WCAG does not define a game standard)
 * PASS (heuristic, defined here, NOT an industry standard): fgShare >= 0.50 AND edge >= 0.50. MARGINAL: exactly one of the two. Subject area must be >= 120 device px.
 * Subjects: player, enemies (all on screen, aggregated), ore_node (resource nodes on screen, aggregated).
 * Computed from the engine canvas only (HUD/DOM overlays excluded). Chromium headless; desktop-class GPU-less raster, so absolute timings elsewhere differ but colours do not.
 */
import { launchGuarded } from "./net-guard.ts";
import { createServer } from "node:http";
import { writeFileSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { extname, join } from "node:path";
import { chromium } from "playwright";
const [DIST = "dist", OUT = "docs/v2/generated/visibility.json", STYLES = "d,r1,r2,r3", QUICK = ""] = process.argv.slice(2);
const TYPES: Record<string, string> = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml" };
const server = createServer(async (q, r) => { let p = new URL(q.url ?? "/", "http://x").pathname; if (p.endsWith("/")) p += "index.html"; try { const b = await readFile(join(DIST, p)); r.writeHead(200, { "content-type": TYPES[extname(p)] ?? "application/octet-stream" }); r.end(b); } catch { r.writeHead(404); r.end("nf"); } });
await new Promise<void>((r) => server.listen(0, r)); const PORT = (server.address() as { port: number }).port;
const browser = await launchGuarded(chromium, { executablePath: process.env["PW_CHROME"] ?? "/opt/pw-browsers/chromium" });

interface Scn { scene: string; spot: string; tod: "day" | "dusk" | "night"; zoom: number; label: string; subjects: string[] }
const BASE: Omit<Scn, "zoom">[] = [
  { scene: "varath", spot: "spawn", tod: "day", label: "spawn · day", subjects: ["player-sprite", "ore_node:active"] }, { scene: "varath", spot: "spawn", tod: "night", label: "spawn · night", subjects: ["player-sprite", "ore_node:active"] },
  { scene: "varath", spot: "knuckle", tod: "day", label: "knuckle outcrop · day", subjects: ["player-sprite", "ore_node:active"] }, { scene: "varath", spot: "knuckle", tod: "dusk", label: "knuckle outcrop · dusk", subjects: ["player-sprite", "ore_node:active"] },
  { scene: "varath", spot: "gallows", tod: "day", label: "gallows oak (enemies) · day", subjects: ["player-sprite", "enemies"] }, { scene: "varath", spot: "gallows", tod: "dusk", label: "gallows oak (enemies) · dusk", subjects: ["player-sprite", "enemies"] }, { scene: "varath", spot: "gallows", tod: "night", label: "gallows oak (enemies) · night", subjects: ["player-sprite", "enemies"] },
  { scene: "varath", spot: "pool", tod: "night", label: "head-stream pool · night (fireflies)", subjects: ["player-sprite"] }, { scene: "varath", spot: "oldwood", tod: "day", label: "old wood (forest) · day", subjects: ["player-sprite"] }, { scene: "varath", spot: "oldwood", tod: "dusk", label: "old wood (forest) · dusk", subjects: ["player-sprite"] }, { scene: "varath", spot: "oldwood", tod: "night", label: "old wood (forest) · night", subjects: ["player-sprite"] },
  { scene: "varath", spot: "gate", tod: "night", label: "Ironvale wall · night", subjects: ["player-sprite"] }, { scene: "court", spot: "market", tod: "day", label: "market (crowded) · day", subjects: ["player-sprite"] }, { scene: "court", spot: "market", tod: "dusk", label: "market (crowded) · dusk", subjects: ["player-sprite"] }, { scene: "court", spot: "market", tod: "night", label: "market (crowded) · night", subjects: ["player-sprite"] },
  { scene: "court", spot: "ruin", tod: "dusk", label: "ruin court · dusk", subjects: ["player-sprite", "enemies"] }, { scene: "court", spot: "ruin", tod: "night", label: "ruin court · night", subjects: ["player-sprite", "enemies"] }, { scene: "court", spot: "fight", tod: "day", label: "fight clearing · day", subjects: ["player-sprite", "enemies"] },
  { scene: "interiors", spot: "smithy", tod: "day", label: "smithy interior · day", subjects: ["player-sprite"] }, { scene: "interiors", spot: "hall", tod: "night", label: "hearth hall · night", subjects: ["player-sprite"] },
];
const ZOOMED = ["spawn · day", "old wood (forest) · night", "gallows oak (enemies) · dusk", "market (crowded) · day"];
const scns: Scn[] = [...BASE.map((b) => ({ ...b, zoom: 1 })), ...(QUICK ? [] : BASE.filter((b) => ZOOMED.includes(b.label)).flatMap((b) => [0.5, 2].map((z) => ({ ...b, zoom: z, label: `${b.label} @zoom ${z}` }))))];
const VPS = [{ name: "portrait 390x844", w: 390, h: 844 }, { name: "landscape 844x390", w: 844, h: 390 }];

/* in-page analysis (kept dependency-free; serialised into the page) */
const analyse = `(function(){
  function lin(c){c/=255;return c<=0.04045?c/12.92:Math.pow((c+0.055)/1.055,2.4)}
  function lab(r,g,b){const R=lin(r),G=lin(g),B=lin(b);let x=(R*0.4124+G*0.3576+B*0.1805)/0.95047,y=R*0.2126+G*0.7152+B*0.0722,z=(R*0.0193+G*0.1192+B*0.9505)/1.08883;const f=t=>t>0.008856?Math.cbrt(t):7.787*t+16/116;const fx=f(x),fy=f(y),fz=f(z);return[116*fy-16,500*(fx-fy),200*(fy-fz),y]}
  const dE=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);
  return function(A,B,W,H,sc,box){
    const x0=box?Math.max(0,box.x-6):0,y0=box?Math.max(0,box.y-6):0,x1=box?Math.min(W,box.x+box.w+6):W,y1=box?Math.min(H,box.y+box.h+6):H;
    const mask=new Uint8Array(W*H);let area=0;
    for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){const i=(y*W+x)*4;if(Math.abs(A[i]-B[i])+Math.abs(A[i+1]-B[i+1])+Math.abs(A[i+2]-B[i+2])>14){mask[y*W+x]=1;area++}}
    if(area<120)return{area,fail:'subject not visible / too small'};
    const rr=Math.max(2,Math.round(sc*2.5));const ring=new Uint8Array(W*H);
    for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){if(!mask[y*W+x])continue;for(let dy=-rr;dy<=rr;dy++)for(let dx=-rr;dx<=rr;dx++){const xx=x+dx,yy=y+dy;if(xx<0||yy<0||xx>=W||yy>=H)continue;if(!mask[yy*W+xx])ring[yy*W+xx]=1}}
    let fr=0,fg=0,fb=0,fn=0,br=0,bg=0,bb=0,bn=0;
    for(let k=0;k<W*H;k++){const i=k*4;if(mask[k]){fr+=A[i];fg+=A[i+1];fb+=A[i+2];fn++}else if(ring[k]){br+=B[i];bg+=B[i+1];bb+=B[i+2];bn++}}
    const F=lab(fr/fn,fg/fn,fb/fn),Bk=lab(br/bn,bg/bn,bb/bn);
    let share=0,n=0,edgeN=0,edgeOk=0;
    for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){const k=y*W+x;if(!mask[k])continue;const i=k*4;const L=lab(A[i],A[i+1],A[i+2]);n++;if(dE(L,Bk)>=20)share++;
      let nb=-1;for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){const xx=x+dx,yy=y+dy;if(xx<0||yy<0||xx>=W||yy>=H)continue;if(!mask[yy*W+xx]){nb=(yy*W+xx)*4;break}}
      if(nb>=0){edgeN++;const Lb=lab(B[nb],B[nb+1],B[nb+2]);if(dE(L,Lb)>=15)edgeOk++}}
    const cr=(Math.max(F[3],Bk[3])+0.05)/(Math.min(F[3],Bk[3])+0.05);
    return{area,fgShare:share/n,edge:edgeN?edgeOk/edgeN:0,dE:dE(F,Bk),cr,fgL:F[0],bgL:Bk[0]};
  }})()`;

const rows: Record<string, unknown>[] = [];
for (const style of STYLES.split(",")) for (const vp of VPS) {
  const ctx = await browser.newContext({ viewport: { width: vp.w, height: vp.h }, deviceScaleFactor: 2, hasTouch: true, isMobile: true }); const page = await ctx.newPage();
  page.on("pageerror", (e) => console.log("pageerror", style, e.message.slice(0, 160)));
  await page.goto(`http://127.0.0.1:${PORT}/lab.html?style=${style}&tab=world`, { waitUntil: "load" }); await page.waitForTimeout(1500);
  for (const s of scns) {
    if (vp.name.startsWith("landscape") && s.zoom !== 1) continue; // zoom matrix on portrait only
    const r = await page.evaluate(({ s, an }) => {
      const L = (window as never as { __lab: { eng: any } }).__lab.eng; const analyse = (0, eval)(an) as (A: Uint8ClampedArray, B: Uint8ClampedArray, W: number, H: number, sc: number, box: unknown) => Record<string, unknown>;
      L.paused = true; L.hide.clear(); if (L.sceneId !== s.scene) L.setScene(s.scene); L.paused = true; L.tod = s.tod; L.zoom = s.zoom; const sp = L.scene.spots[s.spot]; L.teleport(sp.x, sp.y); const st = L.canvas.parentElement!.getBoundingClientRect(); L.resize(st.width, st.height);
      const cv = L.canvas as HTMLCanvasElement; const g = cv.getContext("2d")!; const T = 123456; const out: Record<string, unknown> = {};
      L.frame(T); const A = g.getImageData(0, 0, cv.width, cv.height).data.slice(); const box = L.playerScreenBox(); const sc = L.stats().devScale;
      for (const sub of s.subjects) { L.hide.clear(); L.hide.add(sub); L.frame(T); const B = g.getImageData(0, 0, cv.width, cv.height).data; out[sub === "player-sprite" ? "player" : sub === "ore_node:active" ? "ore_node" : sub] = analyse(A, B, cv.width, cv.height, sc, sub === "player-sprite" ? box : null); }
      L.hide.clear(); return out;
    }, { s, an: analyse });
    for (const [subject, m] of Object.entries(r as Record<string, Record<string, number | string>>)) {
      const ok1 = typeof m["fgShare"] === "number" && (m["fgShare"] as number) >= 0.5, ok2 = typeof m["edge"] === "number" && (m["edge"] as number) >= 0.5; const verdict = m["fail"] ? "FAIL" : ok1 && ok2 ? "PASS" : ok1 || ok2 ? "MARGINAL" : "FAIL";
      rows.push({ style, viewport: vp.name, scenario: s.label, scene: s.scene, tod: s.tod, zoom: s.zoom, subject, verdict, ...m });
    }
  }
  await ctx.close();
}
await browser.close(); server.close();
const summary: Record<string, Record<string, { pass: number; marginal: number; fail: number; n: number; meanDE: number }>> = {};
for (const r of rows) { const st = String(r["style"]), sj = String(r["subject"]); const a = ((summary[st] ??= {})[sj] ??= { pass: 0, marginal: 0, fail: 0, n: 0, meanDE: 0 }); a.n++; if (r["verdict"] === "PASS") a.pass++; else if (r["verdict"] === "MARGINAL") a.marginal++; else a.fail++; a.meanDE += Number(r["dE"] ?? 0); }
for (const st of Object.values(summary)) for (const a of Object.values(st)) a.meanDE = Math.round((a.meanDE / a.n) * 10) / 10;
writeFileSync(OUT, JSON.stringify({ method: "see header of tools/lab-visibility.ts; heuristic thresholds: fgShare>=0.5 and edge>=0.5", generated: "headless Chromium, DPR 2, engine canvas only", summary, rows }, null, 1));
console.log(JSON.stringify(summary, null, 1)); console.log(rows.length, "measurements ->", OUT);
