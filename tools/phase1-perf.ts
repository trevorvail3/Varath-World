/**
 * tools/phase1-perf.ts
 * --------------------
 * Conversion Phase 1 performance-regression sample. REAL clock (not the deterministic stepper): headless
 * Chromium runs the production game through its ?test=1 offline seam, a requestAnimationFrame wrapper
 * records, per frame, (a) the cost of the game's frame callback on the main thread (update + drawWorld +
 * HUD) and (b) the interval between frames (so back-pressure from painting shows up too). Reported as
 * distributions (mean / p50 / p95 / p99 / max), plus fps = 1000 / mean interval, NOT draw-ms alone.
 *
 *   npx tsx tools/phase1-perf.ts <baselineDist> <seamDist> [out.json] [rounds=3] [frames=300]
 *
 * Variants: A baseline (seam absent), A2 baseline again (run-to-run noise floor), B seam build flag OFF,
 * C seam build flag ON (?art=seam). Rounds are interleaved (A, A2, B, C, A, A2, ...) to spread drift.
 * Scenarios: ironvale noon / ironvale night / knuckle-plateau noon, at 1x and 4x CDP CPU throttle.
 * Caveat (also in docs/v2/PHASE_1_SEAM.md): headless software rendering on a shared sandbox, NOT a phone.
 */
import { launchGuarded } from "./net-guard.ts";
import { writeFileSync } from "node:fs";
import { chromium } from "playwright";
import { CHROME, DAY_CYCLE_MS, serveDist } from "./phase1-lib.ts";

const [BASE_DIST = "", SEAM_DIST = "", OUT = "docs/v2/generated/phase1-seam/perf.json", ROUNDS_S = "3", FRAMES_S = "300"] = process.argv.slice(2);
if (!BASE_DIST || !SEAM_DIST) { console.error("usage: phase1-perf.ts <baselineDist> <seamDist> [out.json] [rounds] [frames]"); process.exit(2); }
const ROUNDS = Number(ROUNDS_S), FRAMES = Number(FRAMES_S), WARM = 90;
const SCENARIOS: [string, number, number, number][] = [["ironvale-noon", 193, 199, 0.5], ["ironvale-night", 193, 199, 0.02], ["knuckle-plateau-noon", 157, 160, 0.5]];
const THROTTLES = [1, 4];
const VARIANTS: [string, "base" | "seam", string][] = [["A", "base", ""], ["A2", "base", ""], ["B", "seam", ""], ["C", "seam", "&art=seam"]];

interface Dist { n: number; mean: number; p50: number; p95: number; p99: number; max: number }
const q = (s: number[], p: number): number => s[Math.min(s.length - 1, Math.floor(p * s.length))]!;
function dist(xs: number[]): Dist {
  const s = [...xs].sort((a, b) => a - b); const n = s.length; const mean = s.reduce((a, b) => a + b, 0) / Math.max(1, n);
  return { n, mean: +mean.toFixed(3), p50: +q(s, 0.5).toFixed(3), p95: +q(s, 0.95).toFixed(3), p99: +q(s, 0.99).toFixed(3), max: +(s[n - 1] ?? 0).toFixed(3) };
}

const INIT = (phase: number): string => `(() => {
  window.__name = (f) => f; // tsx/esbuild wraps named arrow functions; page.evaluate needs the helper
  const BASE = ${Math.round(phase * DAY_CYCLE_MS)}, t0 = Date.now(), real = Date.now; Date.now = () => BASE + (real() - t0);
  const P = window.__perf = { on: false, cost: [], ivl: [], last: 0 };
  const orig = window.requestAnimationFrame.bind(window);
  window.requestAnimationFrame = (cb) => orig((ts) => {
    if (!P.on) return cb(ts);
    const a = performance.now(); cb(ts); P.cost.push(performance.now() - a);
    if (P.last) P.ivl.push(ts - P.last); P.last = ts;
  });
})();`;

async function main(): Promise<void> {
  const servers = { base: await serveDist(BASE_DIST), seam: await serveDist(SEAM_DIST) };
  const browser = await launchGuarded(chromium, { executablePath: CHROME });
  const pool: Record<string, { cost: number[]; ivl: number[]; roundMeans: number[] }> = {};
  try {
    for (const [sname, x, y, phase] of SCENARIOS) for (const thr of THROTTLES) {
      for (let round = 0; round < ROUNDS; round++) for (const [vname, which, query] of VARIANTS) {
        const key = `${sname}|x${thr}|${vname}`;
        const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1, reducedMotion: "reduce" });
        await ctx.addInitScript(INIT(phase));
        const base = servers[which].base;
        await ctx.route((u) => !u.href.startsWith(base), (r) => r.abort());
        const page = await ctx.newPage();
        const cdp = await ctx.newCDPSession(page);
        await page.goto(`${base}/?test=1${query}`, { waitUntil: "load" });
        await page.waitForFunction("!!window.__varath", null, { timeout: 30_000 });
        await page.evaluate(([tx, ty]) => (window as never as { __varath: { teleport(a: number, b: number): void } }).__varath.teleport(tx!, ty!), [x, y]);
        await cdp.send("Emulation.setCPUThrottlingRate", { rate: thr });
        await page.waitForTimeout(600 * (thr > 1 ? 2 : 1));
        await page.evaluate((w) => new Promise<void>((res) => { let n = 0; const f = () => (++n >= w ? res() : requestAnimationFrame(f)); requestAnimationFrame(f); }), WARM);
        await page.evaluate(() => { const P = (window as never as { __perf: { on: boolean; cost: number[]; ivl: number[]; last: number } }).__perf; P.cost.length = 0; P.ivl.length = 0; P.last = 0; P.on = true; });
        await page.waitForFunction((n) => (window as never as { __perf: { cost: number[] } }).__perf.cost.length >= n, FRAMES, { timeout: 180_000, polling: 200 });
        const r = await page.evaluate(() => { const P = (window as never as { __perf: { on: boolean; cost: number[]; ivl: number[] } }).__perf; P.on = false; return { cost: P.cost.slice(), ivl: P.ivl.slice() }; });
        const e = (pool[key] ??= { cost: [], ivl: [], roundMeans: [] });
        e.cost.push(...r.cost); e.ivl.push(...r.ivl); e.roundMeans.push(+(r.ivl.reduce((a, b) => a + b, 0) / Math.max(1, r.ivl.length)).toFixed(3));
        await cdp.send("Emulation.setCPUThrottlingRate", { rate: 1 }).catch(() => {});
        await ctx.close();
      }
      console.log(`done ${sname} x${thr}`);
    }
  } finally { await browser.close(); servers.base.server.close(); servers.seam.server.close(); }

  const rows: Record<string, unknown>[] = [];
  for (const [sname] of SCENARIOS) for (const thr of THROTTLES) {
    const get = (v: string) => pool[`${sname}|x${thr}|${v}`]!;
    const a = get("A"); const aCost = dist(a.cost), aIvl = dist(a.ivl);
    for (const [v] of VARIANTS) {
      const p = get(v); const c = dist(p.cost), iv = dist(p.ivl);
      rows.push({
        scenario: sname, cpuThrottle: thr, variant: v, frames: c.n,
        frameCallbackMs: c, frameIntervalMs: iv, fps: +(1000 / iv.mean).toFixed(2),
        callbackMeanVsA_pct: +(((c.mean / aCost.mean) - 1) * 100).toFixed(2), callbackP95VsA_pct: +(((c.p95 / aCost.p95) - 1) * 100).toFixed(2),
        intervalMeanVsA_pct: +(((iv.mean / aIvl.mean) - 1) * 100).toFixed(2), roundIntervalMeans: p.roundMeans,
      });
    }
  }
  const out = {
    generated: new Date().toISOString(), baselineDist: BASE_DIST, seamDist: SEAM_DIST, rounds: ROUNDS, framesPerRun: FRAMES, warmFrames: WARM,
    caveat: "headless Chromium, software rendering, shared sandbox, CDP CPU throttle is emulation: not a phone. A2 is a second baseline run: |A2 vs A| is the noise floor to compare B and C against.",
    rows,
  };
  writeFileSync(OUT, JSON.stringify(out, null, 1));
  console.log("scenario              thr variant  cb mean/p95/p99 (ms)        interval mean/p95/p99 (ms)   fps   cbMean%vsA cbP95%vsA");
  for (const r of rows as { scenario: string; cpuThrottle: number; variant: string; frameCallbackMs: Dist; frameIntervalMs: Dist; fps: number; callbackMeanVsA_pct: number; callbackP95VsA_pct: number }[]) {
    const c = r.frameCallbackMs, i = r.frameIntervalMs;
    console.log(`${r.scenario.padEnd(21)} x${r.cpuThrottle}  ${r.variant.padEnd(3)}  ${[c.mean, c.p95, c.p99].map((n) => n.toFixed(2).padStart(6)).join(" ")}   ${[i.mean, i.p95, i.p99].map((n) => n.toFixed(2).padStart(7)).join(" ")}   ${r.fps.toFixed(1).padStart(5)}  ${String(r.callbackMeanVsA_pct).padStart(7)}  ${String(r.callbackP95VsA_pct).padStart(7)}`);
  }
}
main().catch((e) => { console.error(e); process.exit(1); });
