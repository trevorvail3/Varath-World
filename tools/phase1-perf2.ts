/**
 * tools/phase1-perf2.ts
 * ---------------------
 * Conversion Phase 1 CONTROLLED PAIRED performance harness (independent-review upgrade of phase1-perf.ts).
 *
 * Variants (production game via its offline ?test=1 seam, REAL clock, 1280x800@1):
 *   A  baseline build (seam absent)         A2 baseline build again (A/A pair: the NOISE FLOOR)
 *   B  seam build, flag OFF (the default)   C  seam build, flag ON (?art=seam)
 * Design controls:
 *  - ROUNDS (default 10) x FRAMES (default 300) per variant per cell, after WARM discarded frames (default 90).
 *  - Within a round the four variants run back to back; the ORDER is rotated each round and reversed on odd
 *    rounds (counterbalanced), so slow drift and "first/last in round" bias average out. Each run is a fresh
 *    browser context. A and B/C of the same round form a PAIR; the statistic is the per-round ratio.
 *  - Measured: absolute frame-callback ms per frame (the game's own rAF callback: update + drawWorld + HUD),
 *    as mean / median / p95 / p99 pooled over rounds; the frame interval (fps) alongside.
 *  - Relative difference vs A = mean over rounds of (variant round-mean / A round-mean) - 1, with a 95%
 *    percentile-bootstrap CI over rounds (5000 resamples, seeded) and the stdev of the per-round ratios.
 *    The A2 vs A row is the noise floor: B and C only mean something relative to it.
 *  - Verdict per row against THRESH (default 5 %, the plan's criterion; do not edit it to obtain a pass):
 *    PASS if CI upper bound < THRESH; EXCEEDS if CI lower bound > THRESH; otherwise INCONCLUSIVE.
 *    The A2 row has no verdict; it is the floor (if its CI is wider than +-THRESH the run is too noisy).
 *  - Load gate: /proc/loadavg (1 min) is read before the run and before EVERY round; above LOAD_MAX
 *    (default 1.0) at start the harness ABORTS (exit 3). Mid-run the limit is LOAD_MAX + 1.0 because the
 *    harness's own pinned browser legitimately contributes up to ~1 to the load average (document the
 *    readings; they are written into the output JSON).
 *  - Pinned with taskset to CPUS (default: the last two CPUs) when taskset exists; set P1_NOPIN=1 to skip.
 *
 * Usage (run only on a quiet machine; check `uptime` first):
 *   npx tsx tools/phase1-perf2.ts <baselineDist> <seamDist> [out.json]
 * Env: ROUNDS=10 FRAMES=300 WARM=90 THROTTLES=1,4 SCENARIOS=ironvale-noon,ironvale-night,knuckle-plateau-noon
 *      THRESH=5 LOAD_MAX=1.0 CPUS=2,3 P1_NOPIN=1
 * Smoke test only:  ROUNDS=1 FRAMES=60 WARM=30 THROTTLES=1 SCENARIOS=ironvale-noon LOAD_MAX=99 npx tsx tools/phase1-perf2.ts ...
 * Exit: 0 ok, 2 usage, 3 aborted by load gate.
 */
import { launchGuarded } from "./net-guard.ts";
import { spawnSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { cpus } from "node:os";
import { chromium } from "playwright";
import { CHROME, DAY_CYCLE_MS, serveDist } from "./phase1-lib.ts";

const env = (k: string, d: string): string => process.env[k] ?? d;
const [BASE_DIST = "", SEAM_DIST = "", OUT = "docs/v2/generated/phase1-seam/perf2.json"] = process.argv.slice(2);
if (!BASE_DIST || !SEAM_DIST) { console.error("usage: phase1-perf2.ts <baselineDist> <seamDist> [out.json]"); process.exit(2); }

// --- pin to fixed CPUs by re-executing under taskset (chromium inherits the affinity) ---
if (!process.env["P1_PINNED"] && !process.env["P1_NOPIN"]) {
  const n = cpus().length; const cpuList = env("CPUS", n >= 4 ? `${n - 2},${n - 1}` : String(n - 1));
  const has = spawnSync("taskset", ["--version"], { stdio: "ignore" }).status === 0;
  if (has) {
    console.log(`pinning to CPUs ${cpuList} with taskset`);
    const r = spawnSync("taskset", ["-c", cpuList, process.execPath, ...process.execArgv, ...process.argv.slice(1)], { stdio: "inherit", env: { ...process.env, P1_PINNED: cpuList } });
    process.exit(r.status ?? 1);
  }
  console.warn("taskset not available: running unpinned");
}

const ROUNDS = Number(env("ROUNDS", "10")), FRAMES = Number(env("FRAMES", "300")), WARM = Number(env("WARM", "90"));
const THRESH = Number(env("THRESH", "5")), LOAD_MAX = Number(env("LOAD_MAX", "1.0"));
const THROTTLES = env("THROTTLES", "1,4").split(",").map(Number);
const ALL: [string, number, number, number][] = [["ironvale-noon", 193, 199, 0.5], ["ironvale-night", 193, 199, 0.02], ["knuckle-plateau-noon", 157, 160, 0.5]];
const WANT = env("SCENARIOS", ALL.map((s) => s[0]).join(",")).split(",");
const SCENARIOS = ALL.filter((s) => WANT.includes(s[0]));
type V = "A" | "A2" | "B" | "C";
const VARIANTS: [V, "base" | "seam", string][] = [["A", "base", ""], ["A2", "base", ""], ["B", "seam", ""], ["C", "seam", "&art=seam"]];

const load1 = (): number => Number(readFileSync("/proc/loadavg", "utf8").split(" ")[0]);
const loadLog: { when: string; load1: number }[] = [];
function gate(where: string, limit: number): void {
  const l = load1(); loadLog.push({ when: where, load1: l });
  if (l > limit) { console.error(`ABORT: load average ${l} > ${limit} before ${where}. Re-run on a quiet machine.`); process.exit(3); }
}

// ---- statistics ----
const sum = (a: number[]): number => a.reduce((x, y) => x + y, 0);
const mean = (a: number[]): number => sum(a) / Math.max(1, a.length);
const sd = (a: number[]): number => { if (a.length < 2) return 0; const m = mean(a); return Math.sqrt(sum(a.map((x) => (x - m) ** 2)) / (a.length - 1)); };
const pct = (s: number[], p: number): number => s[Math.min(s.length - 1, Math.floor(p * s.length))]!;
function dist(xs: number[]): { n: number; mean: number; median: number; p95: number; p99: number } {
  const s = [...xs].sort((a, b) => a - b);
  return { n: s.length, mean: +mean(s).toFixed(3), median: +pct(s, 0.5).toFixed(3), p95: +pct(s, 0.95).toFixed(3), p99: +pct(s, 0.99).toFixed(3) };
}
let seed = 20261218; const rnd = (): number => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
function bootCI(xs: number[], B = 5000): [number, number] {
  if (xs.length < 2) return [NaN, NaN];
  const ms: number[] = [];
  for (let b = 0; b < B; b++) { let t = 0; for (let i = 0; i < xs.length; i++) t += xs[Math.floor(rnd() * xs.length)]!; ms.push(t / xs.length); }
  ms.sort((a, b) => a - b); return [ms[Math.floor(0.025 * B)]!, ms[Math.floor(0.975 * B)]!];
}

const INIT = (phase: number): string => `(() => {
  window.__name = (f) => f;
  const BASE = ${Math.round(phase * DAY_CYCLE_MS)}, t0 = Date.now(), real = Date.now; Date.now = () => BASE + (real() - t0);
  const P = window.__perf = { on: false, cost: [], ivl: [], last: 0 };
  const orig = window.requestAnimationFrame.bind(window);
  window.requestAnimationFrame = (cb) => orig((ts) => {
    if (!P.on) return cb(ts);
    const a = performance.now(); cb(ts); P.cost.push(performance.now() - a);
    if (P.last) P.ivl.push(ts - P.last); P.last = ts;
  });
})();`;

interface Run { cost: number[]; ivl: number[] }
function order(round: number): V[] {
  const names = VARIANTS.map((v) => v[0]); const k = round % names.length;
  const rot = [...names.slice(k), ...names.slice(0, k)];
  return round % 2 === 1 ? rot.reverse() : rot;
}

async function main(): Promise<void> {
  gate("start", LOAD_MAX);
  console.log(`rounds=${ROUNDS} frames=${FRAMES} warm=${WARM} throttles=${THROTTLES} scenarios=${SCENARIOS.map((s) => s[0])} pinned=${process.env["P1_PINNED"] ?? "no"} load1=${load1()}`);
  const servers = { base: await serveDist(BASE_DIST), seam: await serveDist(SEAM_DIST) };
  const browser = await launchGuarded(chromium, { executablePath: CHROME });
  // data[cell][variant][round]
  const data: Record<string, Record<V, Run[]>> = {};
  try {
    for (const [sname, x, y, phase] of SCENARIOS) for (const thr of THROTTLES) {
      const cell = `${sname}|x${thr}`; data[cell] = { A: [], A2: [], B: [], C: [] };
      for (let round = 0; round < ROUNDS; round++) {
        gate(`${cell} round ${round + 1}`, LOAD_MAX + 1.0);
        for (const vname of order(round)) {
          const [, which, query] = VARIANTS.find((v) => v[0] === vname)!;
          const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1, reducedMotion: "reduce" });
          await ctx.addInitScript(INIT(phase));
          const base = servers[which].base;
          await ctx.route((u) => !u.href.startsWith(base), (r) => r.abort());
          const page = await ctx.newPage(); const cdp = await ctx.newCDPSession(page);
          await page.goto(`${base}/?test=1${query}`, { waitUntil: "load" });
          await page.waitForFunction("!!window.__varath", null, { timeout: 30_000 });
          await page.evaluate(([tx, ty]) => (window as never as { __varath: { teleport(a: number, b: number): void } }).__varath.teleport(tx!, ty!), [x, y]);
          await cdp.send("Emulation.setCPUThrottlingRate", { rate: thr });
          await page.waitForTimeout(600 * (thr > 1 ? 2 : 1));
          // discard WARM frames (JIT, caches, chunk build), then record exactly FRAMES
          await page.evaluate((w) => new Promise<void>((res) => { let n = 0; const f = () => (++n >= w ? res() : requestAnimationFrame(f)); requestAnimationFrame(f); }), WARM);
          await page.evaluate(() => { const P = (window as never as { __perf: { on: boolean; cost: number[]; ivl: number[]; last: number } }).__perf; P.cost.length = 0; P.ivl.length = 0; P.last = 0; P.on = true; });
          await page.waitForFunction((n) => (window as never as { __perf: { cost: number[] } }).__perf.cost.length >= n, FRAMES, { timeout: 300_000, polling: 200 });
          const r = await page.evaluate((n) => { const P = (window as never as { __perf: { on: boolean; cost: number[]; ivl: number[] } }).__perf; P.on = false; return { cost: P.cost.slice(0, n), ivl: P.ivl.slice(0, n - 1) }; }, FRAMES);
          data[cell]![vname].push(r);
          await cdp.send("Emulation.setCPUThrottlingRate", { rate: 1 }).catch(() => {});
          await ctx.close();
        }
      }
      console.log(`done ${cell}`);
    }
  } finally { await browser.close(); servers.base.server.close(); servers.seam.server.close(); }

  const rows: Record<string, unknown>[] = [];
  for (const cell of Object.keys(data)) {
    const d = data[cell]!; const rm = (v: V): number[] => d[v].map((r) => mean(r.cost));
    const aMeans = rm("A");
    for (const [v] of VARIANTS) {
      const cost = dist(d[v].flatMap((r) => r.cost)), ivl = dist(d[v].flatMap((r) => r.ivl));
      const ratios = rm(v).map((m, i) => m / aMeans[i]! - 1); // per-round paired ratio vs A
      const pctR = ratios.map((r) => r * 100);
      const [lo, hi] = v === "A" ? [0, 0] : bootCI(pctR);
      const verdict = v === "A" ? "reference" : v === "A2" ? "noise-floor" : hi < THRESH ? "PASS" : lo > THRESH ? "EXCEEDS" : "INCONCLUSIVE";
      rows.push({
        cell, variant: v, rounds: d[v].length, framesPerRound: FRAMES,
        callbackMs: cost, frameIntervalMs: ivl, fps: +(1000 / ivl.mean).toFixed(2),
        roundMeansMs: rm(v).map((m) => +m.toFixed(3)), roundMeanStdevMs: +sd(rm(v)).toFixed(3),
        relVsA_pct: v === "A" ? 0 : +mean(pctR).toFixed(2), relVsA_ci95_pct: v === "A" ? [0, 0] : [+lo.toFixed(2), +hi.toFixed(2)],
        relVsA_stdevOfRoundRatios_pct: v === "A" ? 0 : +sd(pctR).toFixed(2),
        absDiffVsA_ms: +(cost.mean - dist(d["A"].flatMap((r) => r.cost)).mean).toFixed(3), thresholdPct: THRESH, verdict,
      });
    }
  }
  const out = { generated: new Date().toISOString(), baselineDist: BASE_DIST, seamDist: SEAM_DIST, rounds: ROUNDS, framesPerRun: FRAMES, warmFramesDiscarded: WARM, thresholdPct: THRESH, loadMax: LOAD_MAX, pinnedCpus: process.env["P1_PINNED"] ?? null, loadSamples: loadLog, caveat: "headless Chromium, software rendering, CDP CPU throttle is emulation: not a phone. Compare B and C against the A2-vs-A noise floor.", rows };
  writeFileSync(OUT, JSON.stringify(out, null, 1));
  console.log("\ncell                       var  cb mean/med/p95/p99 (ms)          fps   rel vs A %  [95% CI]        sd%   absΔms  verdict");
  for (const r of rows as { cell: string; variant: string; callbackMs: ReturnType<typeof dist>; fps: number; relVsA_pct: number; relVsA_ci95_pct: number[]; relVsA_stdevOfRoundRatios_pct: number; absDiffVsA_ms: number; verdict: string }[]) {
    const c = r.callbackMs;
    console.log(`${r.cell.padEnd(26)} ${r.variant.padEnd(3)}  ${[c.mean, c.median, c.p95, c.p99].map((n) => n.toFixed(2).padStart(6)).join(" ")}   ${r.fps.toFixed(1).padStart(5)}  ${String(r.relVsA_pct).padStart(6)}  [${r.relVsA_ci95_pct.join(", ")}]  ${String(r.relVsA_stdevOfRoundRatios_pct).padStart(5)}  ${String(r.absDiffVsA_ms).padStart(6)}  ${r.verdict}`);
  }
}
main().catch((e) => { console.error(e); process.exit(1); });
