/**
 * tools/lighting-calibration.ts
 * -----------------------------
 * Day/night calibration STUDY (owner directive 2026-12-18, section 2: delegated calibration).
 *
 *   npx tsx tools/lighting-calibration.ts <distDir> lab     [outDir]   R3 lab engine: legibility sweep of the ambient alpha
 *   npx tsx tools/lighting-calibration.ts <distDir> prod    [outDir]   production renderer: night-veil scale sweep (frame statistics)
 *   npx tsx tools/lighting-calibration.ts <distDir> perf    [outDir]   cost of the lighting pass at several alphas (4x CPU throttle)
 *   npx tsx tools/lighting-calibration.ts <distDir> propose [outDir]   derive the proposal table from the three JSON files
 *   npx tsx tools/lighting-calibration.ts --self-test                  unit checks of the metric code (known contrast pairs)
 *
 * WHAT THIS IS: objective, repeatable MEASURED PROXIES of legibility, produced by headless Chromium (software
 * GL) from rendered frames. WHAT IT IS NOT: player testing, a physical-device measurement, or a verdict that a
 * value is "fun". Final values still need the human and physical-device review listed in the design note
 * (docs/v2/design-bible/46-daynight-calibration.md).
 *
 * Method (lab): for every (scene, time of day, ambient alpha) the R3 lab engine draws the frame twice with the same
 * clock, once normally and once with the subject hidden (engine.hide). The pixels that differ ARE the subject; a
 * ring around that mask is the background it is seen against (same idea as tools/lab-visibility.ts, whose
 * thresholds are kept unchanged: fgShare >= 0.5 and edge >= 0.5, CIELAB dE76 >= 20 / >= 15). Each frame is then
 * re-measured through three DISPLAY MODELS applied to the pixels in linear light (L' = k L + flare):
 *   ref          k 1.00 flare 0.000   as rendered
 *   dim-phone    k 0.35 flare 0.005   a phone at low brightness / battery saver, dark room
 *   sun-glare    k 0.85 flare 0.100   bright ambient light reflecting off the glass (raised black level)
 * Navigation proxy: mean luminance of walkable, prop-free tiles by terrain class, as the WCAG-style ratio
 * (L1 + 0.05) / (L2 + 0.05) between path tiles (dirt, cobble, flag, planks) and grass/forest, and between water and grass.
 */
import { launchGuarded } from "./net-guard.ts";
import { createServer } from "node:http";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { dirname, extname, join, resolve } from "node:path";

// ------------------------------------------------------------------------------------------------
// shared metric code (also serialised into the page)
// ------------------------------------------------------------------------------------------------
export const DISPLAYS = {
  ref: { k: 1, flare: 0 },
  "dim-phone": { k: 0.35, flare: 0.005 },
  "sun-glare": { k: 0.85, flare: 0.1 },
} as const;
type DisplayId = keyof typeof DISPLAYS;

const lin = (c: number): number => { const v = c / 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
const enc = (l: number): number => { const v = l <= 0.0031308 ? l * 12.92 : 1.055 * Math.pow(l, 1 / 2.4) - 0.055; return Math.max(0, Math.min(255, Math.round(v * 255))); };
export const displayLut = (id: DisplayId): Uint8Array => { const d = DISPLAYS[id]; const t = new Uint8Array(256); for (let i = 0; i < 256; i++) t[i] = enc(Math.min(1, d.k * lin(i) + d.flare)); return t; };
export const relLum = (r: number, g: number, b: number): number => 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
export const contrastRatio = (l1: number, l2: number): number => (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);

function selfTest(): void {
  const fails: string[] = [];
  const ck = (ok: boolean, m: string): void => { if (!ok) fails.push(m); };
  ck(Math.abs(contrastRatio(relLum(255, 255, 255), relLum(0, 0, 0)) - 21) < 0.01, "white/black contrast must be 21:1");
  ck(Math.abs(contrastRatio(0.5, 0.5) - 1) < 1e-9, "equal luminance contrast must be 1");
  const dim = displayLut("dim-phone"), ref = displayLut("ref"), glare = displayLut("sun-glare");
  ck(ref[0] === 0 && ref[255] === 255 && ref[128] === 128, "ref display must be identity");
  ck(dim[255]! < ref[255]! && dim[0]! >= 0, "dim display must darken white");
  ck(glare[0]! > 0, "glare must lift black");
  const cr = (id: DisplayId): number => { const lut = displayLut(id); return contrastRatio(relLum(lut[40]!, lut[40]!, lut[40]!), relLum(lut[20]!, lut[20]!, lut[20]!)); };
  ck(cr("sun-glare") < cr("ref"), "glare must reduce the contrast of two dark greys");
  ck(cr("dim-phone") < cr("ref"), "a dim display must reduce the contrast of two dark greys");
  if (fails.length) { console.error("SELF-TEST FAIL\n  " + fails.join("\n  ")); process.exit(1); }
  console.log("lighting-calibration self-test OK (contrast and display-model controls)");
}

// ------------------------------------------------------------------------------------------------
// lab sweep
// ------------------------------------------------------------------------------------------------
const TYPES: Record<string, string> = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".webmanifest": "application/manifest+json" };
async function serve(dist: string): Promise<{ port: number; close: () => void }> {
  const server = createServer(async (q, r) => { let p = new URL(q.url ?? "/", "http://x").pathname; if (p.endsWith("/")) p += "index.html"; try { const b = await readFile(join(dist, p)); r.writeHead(200, { "content-type": TYPES[extname(p)] ?? "application/octet-stream" }); r.end(b); } catch { r.writeHead(404); r.end("nf"); } });
  await new Promise<void>((res) => server.listen(0, res));
  return { port: (server.address() as { port: number }).port, close: () => server.close() };
}
/** tsx/esbuild wraps inlined functions with a __name helper that does not exist in the page. */
const NAME_SHIM = "window.__name = (f) => f;";
const CHROME = process.env["PW_CHROME"] ?? "/opt/pw-browsers/chromium";

interface LabScn { scene: string; spot: string; tod: "dusk" | "night"; indoor: boolean; label: string; region: string; subjects: string[] }
const LAB_SCENES: LabScn[] = [
  { scene: "varath", spot: "spawn", tod: "night", indoor: false, label: "Ironvale spawn", region: "town-outdoor", subjects: ["player-sprite", "ore_node:active"] },
  { scene: "varath", spot: "gate", tod: "night", indoor: false, label: "Ironvale north wall", region: "town-outdoor", subjects: ["player-sprite"] },
  { scene: "varath", spot: "knuckle", tod: "night", indoor: false, label: "Knuckle Hills outcrop", region: "hills", subjects: ["player-sprite", "ore_node:active"] },
  { scene: "varath", spot: "gallows", tod: "night", indoor: false, label: "Gallows Oak (enemies)", region: "hills", subjects: ["player-sprite", "enemies"] },
  { scene: "varath", spot: "oldwood", tod: "night", indoor: false, label: "Old Wood (forest)", region: "forest", subjects: ["player-sprite"] },
  { scene: "varath", spot: "pool", tod: "night", indoor: false, label: "Head-stream pool (water)", region: "water", subjects: ["player-sprite"] },
  { scene: "court", spot: "market", tod: "night", indoor: false, label: "Market court (crowded)", region: "town-outdoor", subjects: ["player-sprite"] },
  { scene: "court", spot: "ruin", tod: "night", indoor: false, label: "Ruin court (enemies)", region: "ruin", subjects: ["player-sprite", "enemies"] },
  { scene: "interiors", spot: "smithy", tod: "night", indoor: true, label: "Smithy interior", region: "indoor", subjects: ["player-sprite"] },
  { scene: "interiors", spot: "hall", tod: "night", indoor: true, label: "Hearth hall interior", region: "indoor", subjects: ["player-sprite"] },
  { scene: "varath", spot: "knuckle", tod: "dusk", indoor: false, label: "Knuckle Hills outcrop (dusk)", region: "hills", subjects: ["player-sprite", "ore_node:active"] },
  { scene: "varath", spot: "gallows", tod: "dusk", indoor: false, label: "Gallows Oak (dusk)", region: "hills", subjects: ["player-sprite", "enemies"] },
  { scene: "varath", spot: "oldwood", tod: "dusk", indoor: false, label: "Old Wood (dusk)", region: "forest", subjects: ["player-sprite"] },
  { scene: "court", spot: "market", tod: "dusk", indoor: false, label: "Market court (dusk)", region: "town-outdoor", subjects: ["player-sprite"] },
];
const SWEEP: Record<string, number[]> = { night: [0.3, 0.4, 0.5, 0.6, 0.7, 0.8], dusk: [0.2, 0.3, 0.42, 0.52], indoor: [0.3, 0.4, 0.56, 0.66] };

/** In-page analysis, serialised. Returns metrics for one scenario/alpha across all display models. */
const PAGE_ANALYSE = `(function(){
  function lin(c){c/=255;return c<=0.04045?c/12.92:Math.pow((c+0.055)/1.055,2.4)}
  function enc(l){const v=l<=0.0031308?l*12.92:1.055*Math.pow(l,1/2.4)-0.055;return Math.max(0,Math.min(255,Math.round(v*255)))}
  function lab(r,g,b){const R=lin(r),G=lin(g),B=lin(b);let x=(R*0.4124+G*0.3576+B*0.1805)/0.95047,y=R*0.2126+G*0.7152+B*0.0722,z=(R*0.0193+G*0.1192+B*0.9505)/1.08883;const f=t=>t>0.008856?Math.cbrt(t):7.787*t+16/116;const fx=f(x),fy=f(y),fz=f(z);return[116*fy-16,500*(fx-fy),200*(fy-fz),y]}
  const dE=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);
  function lut(k,flare){const t=new Uint8Array(256);for(let i=0;i<256;i++)t[i]=enc(Math.min(1,k*lin(i)+flare));return t}
  function apply(a,t){const o=new Uint8ClampedArray(a.length);for(let i=0;i<a.length;i+=4){o[i]=t[a[i]];o[i+1]=t[a[i+1]];o[i+2]=t[a[i+2]];o[i+3]=255}return o}
  function subject(A,B,W,H,sc,box){
    const x0=box?Math.max(0,box.x-6):0,y0=box?Math.max(0,box.y-6):0,x1=box?Math.min(W,box.x+box.w+6):W,y1=box?Math.min(H,box.y+box.h+6):H;
    const mask=new Uint8Array(W*H);let area=0;
    for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){const i=(y*W+x)*4;if(Math.abs(A[i]-B[i])+Math.abs(A[i+1]-B[i+1])+Math.abs(A[i+2]-B[i+2])>14){mask[y*W+x]=1;area++}}
    return{mask,area,x0,y0,x1,y1}}
  function measure(A,B,W,H,sc,m){
    const {mask,x0,y0,x1,y1}=m;const rr=Math.max(2,Math.round(sc*2.5));const ring=new Uint8Array(W*H);
    for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){if(!mask[y*W+x])continue;for(let dy=-rr;dy<=rr;dy++)for(let dx=-rr;dx<=rr;dx++){const xx=x+dx,yy=y+dy;if(xx<0||yy<0||xx>=W||yy>=H)continue;if(!mask[yy*W+xx])ring[yy*W+xx]=1}}
    let fr=0,fg=0,fb=0,fn=0,br=0,bg=0,bb=0,bn=0;
    for(let k=0;k<W*H;k++){const i=k*4;if(mask[k]){fr+=A[i];fg+=A[i+1];fb+=A[i+2];fn++}else if(ring[k]){br+=B[i];bg+=B[i+1];bb+=B[i+2];bn++}}
    const F=lab(fr/fn,fg/fn,fb/fn),Bk=lab(br/bn,bg/bn,bb/bn);
    let share=0,n=0,edgeN=0,edgeOk=0;
    for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){const k=y*W+x;if(!mask[k])continue;const i=k*4;const L=lab(A[i],A[i+1],A[i+2]);n++;if(dE(L,Bk)>=20)share++;
      let nb=-1;for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){const xx=x+dx,yy=y+dy;if(xx<0||yy<0||xx>=W||yy>=H)continue;if(!mask[yy*W+xx]){nb=(yy*W+xx)*4;break}}
      if(nb>=0){edgeN++;const Lb=lab(B[nb],B[nb+1],B[nb+2]);if(dE(L,Lb)>=15)edgeOk++}}
    const cr=(Math.max(F[3],Bk[3])+0.05)/(Math.min(F[3],Bk[3])+0.05);
    const fgShare=share/n,edge=edgeN?edgeOk/edgeN:0;
    return{fgShare,edge,dE:dE(F,Bk),cr,verdict:fgShare>=0.5&&edge>=0.5?'PASS':(fgShare>=0.5||edge>=0.5)?'MARGINAL':'FAIL'}}
  function frameStats(A,W,H){const n=W*H;const Ls=new Float32Array(n);let s=0;for(let p=0,i=0;p<n;p++,i+=4){const l=0.2126*lin(A[i])+0.7152*lin(A[i+1])+0.0722*lin(A[i+2]);Ls[p]=l;s+=l}
    const sorted=Float32Array.from(Ls).sort();let b2=0,b5=0;for(let p=0;p<n;p++){if(Ls[p]<0.02)b2++;if(Ls[p]<0.005)b5++}
    return{meanL:s/n,p05:sorted[Math.floor(n*0.05)],p50:sorted[Math.floor(n*0.5)],p95:sorted[Math.floor(n*0.95)],shareBelow0_02:b2/n,shareBelow0_005:b5/n}}
  return {lut,apply,subject,measure,frameStats};
})()`;

async function runLab(dist: string, outDir: string): Promise<void> {
  const { chromium } = await import("playwright");
  const srv = await serve(dist);
  const browser = await launchGuarded(chromium, { executablePath: CHROME });
  const rows: Record<string, unknown>[] = [];
  const nav: Record<string, unknown>[] = [];
  const vp = { w: 390, h: 844 };
  const ctx = await browser.newContext({ viewport: { width: vp.w, height: vp.h }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => console.log("pageerror", e.message.slice(0, 160)));
  await page.addInitScript(NAME_SHIM);
  await page.goto(`http://127.0.0.1:${srv.port}/lab.html?style=r3&tab=world`, { waitUntil: "load" });
  await page.waitForTimeout(1500);
  const t0 = Date.now();
  for (const s of LAB_SCENES) {
    const sweepKey = s.indoor ? "indoor" : s.tod;
    for (const alpha of SWEEP[sweepKey]!) {
      const r = await page.evaluate(({ s, alpha, an, displays }) => {
        const L = (window as never as { __lab: { eng: any } }).__lab.eng; const A_ = (0, eval)(an) as any;
        L.paused = true; L.hide.clear(); if (L.sceneId !== s.scene) L.setScene(s.scene); L.paused = true; L.tod = s.tod; L.zoom = 1;
        const spec = (s.indoor && L.style.light.indoor ? L.style.light.indoor : L.style.light.ambient)[s.tod]; const orig = spec.alpha; spec.alpha = alpha;
        const sp = L.scene.spots[s.spot]; L.teleport(sp.x, sp.y); const st = L.canvas.parentElement!.getBoundingClientRect(); L.resize(st.width, st.height);
        const cv = L.canvas as HTMLCanvasElement; const g = cv.getContext("2d")!; const T = 123456; const W = cv.width, H = cv.height;
        L.frame(T); const A = g.getImageData(0, 0, W, H).data.slice(); const box = L.playerScreenBox(); const sc = L.stats().devScale;
        const out: Record<string, unknown> = { subjects: {}, frame: {}, nav: {} };
        const luts: Record<string, Uint8Array> = {}; for (const [id, d] of Object.entries(displays as Record<string, { k: number; flare: number }>)) luts[id] = A_.lut(d.k, d.flare);
        for (const id of Object.keys(luts)) (out["frame"] as Record<string, unknown>)[id] = A_.frameStats(A_.apply(A, luts[id]), W, H);
        // navigation proxy: walkable, prop-free tile centres by terrain class
        const T_ = L.style.tile as number, scl = L.view.scale as number, cam = L.cam as { x: number; y: number }; const terr = L.scene.terrain as string[][]; const blocked = L.scene.blocked as boolean[][];
        const cls: Record<string, string> = { dirt: "path", cobble: "path", flag: "path", planks: "path", grass: "ground", forest: "ground", field: "ground", water: "water", sand: "sand" };
        const acc: Record<string, Record<string, { s: number; n: number }>> = {}; for (const id of Object.keys(luts)) acc[id] = {};
        const Aby: Record<string, Uint8ClampedArray> = {}; for (const id of Object.keys(luts)) Aby[id] = A_.apply(A, luts[id]);
        for (let ty = 0; ty < terr.length; ty++) for (let tx = 0; tx < terr[ty]!.length; tx++) {
          const k = cls[terr[ty]![tx]!]; if (!k || blocked[ty]![tx]) continue;
          const cx = Math.round((tx * T_ + T_ / 2 - cam.x) * scl), cy = Math.round((ty * T_ + T_ / 2 - cam.y) * scl); const half = Math.max(1, Math.round(T_ * scl * 0.25));
          if (cx - half < 0 || cy - half < 0 || cx + half >= W || cy + half >= H) continue;
          for (const id of Object.keys(luts)) { const a = Aby[id]!;
            let sl = 0, nl = 0; for (let y = cy - half; y <= cy + half; y++) for (let x = cx - half; x <= cx + half; x++) { const i = (y * W + x) * 4; const f = (c: number): number => { const v = c / 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; sl += 0.2126 * f(a[i]!) + 0.7152 * f(a[i + 1]!) + 0.0722 * f(a[i + 2]!); nl++; }
            const o = (acc[id]![k] ??= { s: 0, n: 0 }); o.s += sl / nl; o.n++; }
        }
        for (const id of Object.keys(luts)) { const o: Record<string, number> = {}; for (const [k, v] of Object.entries(acc[id]!)) { o[k] = v.s / v.n; o[k + "_n"] = v.n; } (out["nav"] as Record<string, unknown>)[id] = o; }
        for (const sub of s.subjects as string[]) {
          L.hide.clear(); L.hide.add(sub); L.frame(T); const B = g.getImageData(0, 0, W, H).data.slice();
          const m = A_.subject(A, B, W, H, sc, sub === "player-sprite" ? box : null); const key = sub === "player-sprite" ? "player" : sub === "ore_node:active" ? "ore_node" : sub;
          if (m.area < 120) { (out["subjects"] as Record<string, unknown>)[key] = { fail: "subject not visible / too small" }; continue; }
          const per: Record<string, unknown> = {};
          for (const id of Object.keys(luts)) per[id] = A_.measure(A_.apply(A, luts[id]), A_.apply(B, luts[id]), W, H, sc, m);
          (out["subjects"] as Record<string, unknown>)[key] = per;
        }
        L.hide.clear(); spec.alpha = orig; return out;
      }, { s, alpha, an: PAGE_ANALYSE, displays: DISPLAYS });
      const rr = r as { subjects: Record<string, Record<string, Record<string, number | string>> | { fail: string }>; frame: Record<string, Record<string, number>>; nav: Record<string, Record<string, number>> };
      for (const [subject, per] of Object.entries(rr.subjects)) {
        if ("fail" in per) { rows.push({ scene: s.scene, spot: s.spot, label: s.label, region: s.region, tod: s.tod, indoor: s.indoor, alpha, subject, display: "all", verdict: "NOT-VISIBLE" }); continue; }
        for (const [display, m] of Object.entries(per)) rows.push({ scene: s.scene, spot: s.spot, label: s.label, region: s.region, tod: s.tod, indoor: s.indoor, alpha, subject, display, ...m });
      }
      for (const display of Object.keys(rr.frame)) {
        const n = rr.nav[display]!; const path = n["path"], ground = n["ground"], water = n["water"];
        nav.push({ scene: s.scene, spot: s.spot, label: s.label, region: s.region, tod: s.tod, indoor: s.indoor, alpha, display, ...rr.frame[display], pathTiles: n["path_n"] ?? 0, groundTiles: n["ground_n"] ?? 0, waterTiles: n["water_n"] ?? 0, pathVsGroundCR: path !== undefined && ground !== undefined ? Math.round(contrastRatio(path, ground) * 1000) / 1000 : null, waterVsGroundCR: water !== undefined && ground !== undefined ? Math.round(contrastRatio(water, ground) * 1000) / 1000 : null });
      }
    }
    console.log(`lab ${s.label} ${s.tod} done (${Math.round((Date.now() - t0) / 1000)} s)`);
  }
  await browser.close(); srv.close();
  mkdirSync(resolve(outDir), { recursive: true });
  writeFileSync(join(outDir, "lab-sweep.json"), JSON.stringify({ tool: "tools/lighting-calibration.ts lab", generated: new Date().toISOString(), what: "MEASURED PROXIES from rendered frames (R3 lab engine, headless Chromium, 390x844 at DPR 2, zoom 1). Not player testing and not a physical-device measurement.", displays: DISPLAYS, thresholds: { fgShare: 0.5, edge: 0.5, dE76FgVsBg: 20, dE76EdgePx: 15, source: "unchanged from tools/lab-visibility.ts" }, sweep: SWEEP, r3Defaults: { night: 0.7, dusk: 0.42, indoorNight: 0.56, day: 0.08 }, rows, navigation: nav }, null, 1));
  console.log("wrote", join(outDir, "lab-sweep.json"), rows.length, "subject rows,", nav.length, "frame/navigation rows");
}

// ------------------------------------------------------------------------------------------------
// production veil sweep
// ------------------------------------------------------------------------------------------------
const VCLOCK = (epoch: number): string => `(() => {
  const q = []; let vt = 0;
  window.requestAnimationFrame = (cb) => { q.push(cb); return q.length; };
  window.cancelAnimationFrame = () => {};
  performance.now = () => vt; Date.now = () => ${epoch} + vt;
  window.__vt = { step(ms) { vt += ms; const cbs = q.splice(0); for (const c of cbs) { try { c(vt); } catch (e) {} } }, now() { return vt; } };
  window.__veilScale = 1; window.__veilHits = 0;
  const rf = CanvasRenderingContext2D.prototype.fillRect;
  CanvasRenderingContext2D.prototype.fillRect = function (x, y, w, h) {
    const fs = this.fillStyle;
    if (typeof fs === 'string' && fs.indexOf('rgba(12, 16, 38,') === 0) { const m = /rgba\\(12, 16, 38, ([0-9.]+)\\)/.exec(fs); if (m) { window.__veilHits++; this.fillStyle = 'rgba(12,16,38,' + Math.min(1, parseFloat(m[1]) * window.__veilScale) + ')'; const r = rf.call(this, x, y, w, h); this.fillStyle = fs; return r; } }
    return rf.call(this, x, y, w, h);
  };
})();`;

/** Epoch (ms at virtual t=0) 3 s before midnight on the 7-minute cycle, with the 5-minute rain window clear (wet<=0.62) or heavy (>0.85) for a biome seed. */
function findEpoch(seed: number, heavy: boolean): number {
  const frac = (n: number): number => { const v = Math.sin(n) * 43758.5453; return v - Math.floor(v); };
  for (let k = Math.ceil(1766000000000 / 420000); k < Math.ceil(1766000000000 / 420000) + 50000; k++) {
    const E = k * 420000 - 3000; const w1 = Math.floor(E / 300000), w2 = Math.floor((E + 60000) / 300000); const wet = frac(w1 * 17.31 + seed);
    if (w1 === w2 && (heavy ? wet > 0.85 : wet <= 0.55)) return E;
  }
  throw new Error("no epoch");
}
const PROD_SCENES: { id: string; label: string; at: [number, number]; seed: number; storm: boolean; region: string }[] = [
  { id: "city", label: "Ironvale (city, outdoor)", at: [193, 199], seed: 0.13, storm: false, region: "town-outdoor" },
  { id: "hills", label: "Knuckle Hills", at: [95, 245], seed: 0.41, storm: false, region: "hills" },
  { id: "wild", label: "Wild forest", at: [330, 330], seed: 0.53, storm: false, region: "forest" },
  { id: "coast", label: "Coast / water", at: [282, 250], seed: 0.31, storm: false, region: "water" },
  { id: "marrow", label: "Marrow Deeps (cave region)", at: [287, 49], seed: 0.0, storm: false, region: "cave" },
  { id: "hills-storm", label: "Knuckle Hills in a heavy-rain storm", at: [95, 245], seed: 0.41, storm: true, region: "storm" },
];
const VEIL = [0.3, 0.38, 0.46, 0.55, 0.62, 0.7];

async function runProd(dist: string, outDir: string): Promise<void> {
  const { chromium } = await import("playwright");
  const srv = await serve(dist);
  const browser = await launchGuarded(chromium, { executablePath: CHROME });
  const rows: Record<string, unknown>[] = [];
  for (const sc of PROD_SCENES) {
    const epoch = findEpoch(sc.seed, sc.storm);
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
    await ctx.addInitScript(NAME_SHIM);
    await ctx.addInitScript(VCLOCK(epoch));
    await ctx.addInitScript(`try { localStorage.setItem('varath-perf','0'); localStorage.setItem('varath-brightness','1'); } catch (e) {}`);
    const page = await ctx.newPage();
    await page.goto(`http://127.0.0.1:${srv.port}/?test=1`, { waitUntil: "load" });
    await page.waitForFunction("!!window.__varath", null, { timeout: 30_000 });
    await page.evaluate(([x, y]) => (window as never as { __varath: { teleport(a: number, b: number): void } }).__varath.teleport(x as number, y as number), sc.at);
    for (const v of VEIL) {
      const r = await page.evaluate(({ scale, an, displays }) => {
        const w = window as never as { __vt: { step(m: number): void }; __veilScale: number; __veilHits: number };
        w.__veilScale = scale; w.__veilHits = 0;
        for (let i = 0; i < 20; i++) w.__vt.step(50); for (let i = 0; i < 4; i++) w.__vt.step(1000 / 60);
        const A_ = (0, eval)(an) as any; const cv = document.getElementById("game") as HTMLCanvasElement; const g = cv.getContext("2d")!; const A = g.getImageData(0, 0, cv.width, cv.height).data;
        const out: Record<string, unknown> = { hits: w.__veilHits };
        for (const [id, d] of Object.entries(displays as Record<string, { k: number; flare: number }>)) out[id] = A_.frameStats(A_.apply(A, A_.lut(d.k, d.flare)), cv.width, cv.height);
        return out;
      }, { scale: v / 0.46, an: PAGE_ANALYSE, displays: DISPLAYS });
      const o = r as Record<string, unknown>;
      for (const display of Object.keys(DISPLAYS)) rows.push({ scene: sc.id, label: sc.label, region: sc.region, veilMax: v, veilScaleVsProduction: Math.round((v / 0.46) * 1000) / 1000, display, veilFillsIntercepted: o["hits"], ...(o[display] as Record<string, number>) });
    }
    console.log("prod", sc.id, "done");
    await ctx.close();
  }
  await browser.close(); srv.close();
  mkdirSync(resolve(outDir), { recursive: true });
  writeFileSync(join(outDir, "prod-veil-sweep.json"), JSON.stringify({ tool: "tools/lighting-calibration.ts prod", generated: new Date().toISOString(), what: "Production renderer, virtual clock at midnight (veil at its maximum), the night-veil fill rgba(12,16,38,a) rescaled in the page by intercepting CanvasRenderingContext2D.fillRect (test harness only; src not edited). Whole-frame luminance statistics at 390x844 DPR 2. The production renderer has no subject-hide hook, so PER-SUBJECT contrast is only measured in the lab (lab-sweep.json). MEASURED PROXIES, not player testing.", productionVeilMax: 0.46, displays: DISPLAYS, veilValues: VEIL, rows }, null, 1));
  console.log("wrote", join(outDir, "prod-veil-sweep.json"), rows.length, "rows");
}

// ------------------------------------------------------------------------------------------------
// perf
// ------------------------------------------------------------------------------------------------
async function runPerf(dist: string, outDir: string): Promise<void> {
  const { chromium } = await import("playwright");
  const srv = await serve(dist);
  const browser = await launchGuarded(chromium, { executablePath: CHROME });
  const rows: Record<string, unknown>[] = [];
  const modes = [{ name: "desktop 1280x800 DPR1, no throttle", vp: { width: 1280, height: 800 }, dpr: 1, cpu: 1 }, { name: "phone-emulated 390x844 DPR3, 4x CPU throttle", vp: { width: 390, height: 844 }, dpr: 3, cpu: 4 }];
  for (const mode of modes) for (const alpha of [0.3, 0.46, 0.7, 0.8]) for (const rep of [1, 2]) {
    const ctx = await browser.newContext({ viewport: mode.vp, deviceScaleFactor: mode.dpr, hasTouch: mode.cpu > 1, isMobile: mode.cpu > 1 }); const page = await ctx.newPage();
    await page.addInitScript(NAME_SHIM);
    const cdp = await ctx.newCDPSession(page); if (mode.cpu > 1) await cdp.send("Emulation.setCPUThrottlingRate", { rate: mode.cpu });
    await page.goto(`http://127.0.0.1:${srv.port}/lab.html?style=r3&tab=world&scene=varath&spot=gallows`, { waitUntil: "load" }); await page.waitForTimeout(1200);
    const r = await page.evaluate(async (a) => {
      const L = (window as never as { __lab: { eng: any } }).__lab.eng; L.tod = "night"; L.paused = false; L.style.light.ambient.night.alpha = a;
      await new Promise((res) => setTimeout(res, 1500));
      const iv: number[] = []; let last = performance.now(); const end = last + 5000;
      await new Promise<void>((res) => { const f = (t: number): void => { iv.push(t - last); last = t; if (t < end) requestAnimationFrame(f); else res(); }; requestAnimationFrame(f); });
      iv.shift(); iv.sort((x, y) => x - y); const mean = iv.reduce((x, y) => x + y, 0) / iv.length;
      return { frames: iv.length, meanMs: mean, p50: iv[Math.floor(iv.length * 0.5)], p95: iv[Math.floor(iv.length * 0.95)], p99: iv[Math.floor(iv.length * 0.99)], fps: 1000 / mean, drawMsEngine: L.stats().drawMs, quality: L.qEff };
    }, alpha);
    rows.push({ mode: mode.name, nightAlpha: alpha, rep, ...(r as Record<string, unknown>) });
    console.log("perf", mode.name, alpha, rep, JSON.stringify(r).slice(0, 140));
    await ctx.close();
  }
  await browser.close(); srv.close();
  mkdirSync(resolve(outDir), { recursive: true });
  writeFileSync(join(outDir, "perf.json"), JSON.stringify({ tool: "tools/lighting-calibration.ts perf", generated: new Date().toISOString(), what: "rAF frame interval over 5 s after a 1.5 s settle, R3 lab engine at Gallows Oak by night, ambient alpha swept. Headless Chromium (software GL) on a shared cloud CPU; CDP CPU throttle is emulation. NOT physical-device numbers. Run-to-run noise is a few fps.", rows }, null, 1));
  console.log("wrote", join(outDir, "perf.json"));
}

// ------------------------------------------------------------------------------------------------
// proposal
// ------------------------------------------------------------------------------------------------
type Row = Record<string, number | string | boolean | null>;
const round3 = (v: number): number => Math.round(v * 1000) / 1000;
function runPropose(outDir: string): void {
  const lab = JSON.parse(readFileSync(join(outDir, "lab-sweep.json"), "utf8")) as { rows: Row[]; navigation: Row[] };
  const prod = JSON.parse(readFileSync(join(outDir, "prod-veil-sweep.json"), "utf8")) as { rows: Row[] };
  // Pass-share per (region group, tod, alpha, display): share of subject rows with verdict PASS.
  const groups = new Map<string, { pass: number; marginal: number; fail: number; n: number }>();
  for (const r of lab.rows) {
    if (r["verdict"] === "NOT-VISIBLE") continue;
    const grp = r["indoor"] ? "indoor-night" : `${r["tod"]}`;
    for (const key of [`${grp}|all|${r["alpha"]}|${r["display"]}`, `${grp}|${r["region"]}|${r["alpha"]}|${r["display"]}`]) {
      const g = groups.get(key) ?? { pass: 0, marginal: 0, fail: 0, n: 0 }; g.n++; if (r["verdict"] === "PASS") g.pass++; else if (r["verdict"] === "MARGINAL") g.marginal++; else g.fail++; groups.set(key, g);
    }
  }
  const curve = [...groups.entries()].map(([k, v]) => { const [grp = "", region = "", alpha = "0", display = ""] = k.split("|"); return { group: grp, region, alpha: Number(alpha), display, passShare: Math.round((v.pass / v.n) * 1000) / 1000, nonFailShare: Math.round(((v.pass + v.marginal) / v.n) * 1000) / 1000, n: v.n }; }).sort((a, b) => (a.group + a.region + a.display).localeCompare(b.group + b.region + b.display) || a.alpha - b.alpha);
  // Legibility ceiling per (group, region): the highest swept alpha at which ALL of these hold (region means over the scenes of that region):
  //   crushed-black share (relative luminance < 0.02) on the as-rendered display   <= 0.15
  //   crushed-black share on the dim-phone display model                            <= 0.40
  //   mean edge separation of player and enemy subjects on the as-rendered display  >= 0.50
  // The thresholds are the study's own judgement (stated here so they can be argued with); ore nodes fail the lab-visibility test at every alpha and are reported separately.
  const RULE = { crushRef: 0.15, crushDim: 0.4, edgeRef: 0.5 };
  const navRows = (JSON.parse(readFileSync(join(outDir, "lab-sweep.json"), "utf8")) as { navigation: Row[] }).navigation;
  const mean = (v: number[]): number => (v.length ? v.reduce((x, y) => x + y, 0) / v.length : NaN);
  const ceilings: Record<string, unknown>[] = [];
  const combos = new Set(navRows.map((r) => `${r["indoor"] ? "indoor-night" : r["tod"]}|${r["region"]}`));
  for (const key of [...combos].sort()) {
    const [group = "", region = ""] = key.split("|");
    const inGroup = (r: Row): boolean => (r["indoor"] ? "indoor-night" : String(r["tod"])) === group && r["region"] === region;
    const alphas = [...new Set(navRows.filter(inGroup).map((r) => Number(r["alpha"])))].sort((x, y) => x - y);
    const per = alphas.map((al) => {
      const nr = (d: string): Row[] => navRows.filter((r) => inGroup(r) && Number(r["alpha"]) === al && r["display"] === d);
      const ed = lab.rows.filter((r) => inGroup(r) && Number(r["alpha"]) === al && r["display"] === "ref" && (r["subject"] === "player" || r["subject"] === "enemies") && r["verdict"] !== "NOT-VISIBLE").map((r) => Number(r["edge"]));
      const out = { alpha: al, crushRef: round3(mean(nr("ref").map((r) => Number(r["shareBelow0_02"])))), crushDim: round3(mean(nr("dim-phone").map((r) => Number(r["shareBelow0_02"])))), crushGlare: round3(mean(nr("sun-glare").map((r) => Number(r["shareBelow0_02"])))), meanLumRef: round3(mean(nr("ref").map((r) => Number(r["meanL"])))), edgePlayerEnemyRef: round3(mean(ed)), pathVsGroundCRRef: round3(mean(nr("ref").map((r) => Number(r["pathVsGroundCR"] ?? NaN)).filter((x) => !Number.isNaN(x)))) };
      return { ...out, ok: out.crushRef <= RULE.crushRef && out.crushDim <= RULE.crushDim && (Number.isNaN(out.edgePlayerEnemyRef) || out.edgePlayerEnemyRef >= RULE.edgeRef) };
    });
    const okAlphas = per.filter((x) => x.ok).map((x) => x.alpha);
    ceilings.push({ group, region, scenes: [...new Set(navRows.filter(inGroup).map((r) => String(r["label"])))], ceilingAlpha: okAlphas.length ? Math.max(...okAlphas) : null, note: okAlphas.length ? "" : "no swept alpha satisfied the rule: the lowest swept value is still too dark or too flat for this region", curve: per });
  }
  const knees = ceilings;
  // Same rule (crush only; the production renderer has no subject-hide hook) applied to the production night-veil sweep.
  const prodScenes = [...new Set(prod.rows.map((r) => String(r["scene"])))];
  const prodCeilings = prodScenes.map((sc) => {
    const rowsFor = (d: string): Row[] => prod.rows.filter((r) => r["scene"] === sc && r["display"] === d).sort((x, y) => Number(x["veilMax"]) - Number(y["veilMax"]));
    const refRows = rowsFor("ref"), dimRows = rowsFor("dim-phone");
    const curveP = refRows.map((r, i) => ({ veilMax: Number(r["veilMax"]), crushRef: round3(Number(r["shareBelow0_02"])), crushDim: round3(Number(dimRows[i]?.["shareBelow0_02"])), meanLumRef: round3(Number(r["meanL"])), ok: Number(r["shareBelow0_02"]) <= RULE.crushRef && Number(dimRows[i]?.["shareBelow0_02"]) <= RULE.crushDim }));
    const oks = curveP.filter((c) => c.ok).map((c) => c.veilMax);
    const okRef = curveP.filter((c) => c.crushRef <= RULE.crushRef).map((c) => c.veilMax);
    return { scene: sc, ceilingVeilMax: oks.length ? Math.max(...oks) : null, ceilingVeilMaxAsRenderedOnly: okRef.length ? Math.max(...okRef) : null, note: oks.length ? "" : "no swept veil value satisfied the rule: the scene is already darker than the rule allows at the lowest swept veil (0.30)", curve: curveP };
  });
  writeFileSync(join(outDir, "proposal-inputs.json"), JSON.stringify({ tool: "tools/lighting-calibration.ts propose", generated: new Date().toISOString(), rule: RULE, note: "Mechanical summary of lab-sweep.json: pass share (fgShare>=0.5 and edge>=0.5) of subject rows per alpha and display model (binary and nearly flat across alpha, so NOT used to choose), and a legibility ceiling per region from the explicit rule above. The proposal table in docs/v2/design-bible/46-daynight-calibration.md applies judgement (atmosphere floor, regional intent) on top of these numbers and says so.", curve, ceilings: knees, productionCeilings: prodCeilings, productionFrameStats: prod.rows.filter((r) => r["display"] === "ref" || r["display"] === "dim-phone").map((r) => ({ scene: r["scene"], veilMax: r["veilMax"], display: r["display"], meanL: r["meanL"], p05: r["p05"], shareBelow0_02: r["shareBelow0_02"], intercepted: r["veilFillsIntercepted"] })) }, null, 1));
  console.log("wrote", join(outDir, "proposal-inputs.json"));
}

async function main(): Promise<void> {
  const a = process.argv.slice(2);
  if (a.includes("--self-test")) { selfTest(); return; }
  const [dist = "dist", mode = "", out = "docs/v2/generated/lighting"] = a;
  mkdirSync(dirname(resolve(out, "x")), { recursive: true });
  if (mode === "lab") await runLab(dist, out);
  else if (mode === "prod") await runProd(dist, out);
  else if (mode === "perf") await runPerf(dist, out);
  else if (mode === "propose") runPropose(out);
  else console.log("usage: <distDir> lab|prod|perf|propose [outDir] | --self-test");
}
main().catch((e: unknown) => { console.error(e); process.exit(1); });
