/**
 * tools/combined-budget.ts
 * ------------------------
 * COMBINED visual performance budget (owner directive 2026-12-18 section 6). Investigation/design only: new files, no src/ change (IVPF C14).
 *
 *   npx tsx tools/combined-budget.ts units                  # unit-cost microbench + offline-audio cost  -> generated/budget/measured-units.json
 *   npx tsx tools/combined-budget.ts scenarios <distDir>    # production client combined scenarios        -> generated/budget/measured-scenarios.json
 *   npx tsx tools/combined-budget.ts boot <distDir>         # boot / asset-generation time + canvas/heap  -> generated/budget/measured-boot.json
 *   npx tsx tools/combined-budget.ts model                  # budget model from the measured files        -> generated/budget/combined-budget.json
 *   npx tsx tools/combined-budget.ts --self-test            # model arithmetic + negative controls (no browser)
 *
 * Env: ROUNDS (3) FRAMES (200) WARM (60) THROTTLES (1,4) CELLS (all) PROFILES (desktop[,phone]) LOAD_MAX (99; the machine is shared:
 * the load reading is RECORDED, never hidden) CPUS (pin list) P1_NOPIN=1.
 *
 * Evidence tiers (never merged): MEASURED-desktop (native Chromium, software raster), EMULATION (CDP CPU throttle 4x/6x),
 * SIM (arithmetic from measured unit costs), ASSUMED (stated assumption), CITED (an existing committed measurement),
 * and PHYSICAL DEVICE: none exists. Throttled Chromium on a shared 4-core VM is not a phone.
 */
import { launchGuarded } from "./net-guard.ts";
import { spawnSync } from "node:child_process";
import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { cpus } from "node:os";
import { join } from "node:path";
import { chromium } from "playwright";
import { CHROME, serveDist } from "./sync-lib.ts";
import { windowState } from "../src/client/weather.ts";

const OUT = join(process.cwd(), "docs/v2/generated/budget");
const env = (k: string, d: string): string => process.env[k] ?? d;
const sub = process.argv[2] ?? "";
const SELF = process.argv.includes("--self-test");

// ------------------------------------------------------------------ small stats
const sum = (a: number[]): number => a.reduce((x, y) => x + y, 0);
const mean = (a: number[]): number => (a.length ? sum(a) / a.length : NaN);
const pct = (s: number[], p: number): number => s[Math.min(s.length - 1, Math.floor(p * s.length))]!;
const r2 = (n: number, dp = 2): number => Math.round(n * 10 ** dp) / 10 ** dp;
function dist(xs: number[]): { n: number; mean: number; median: number; p95: number; p99: number; max: number } {
  const s = [...xs].sort((a, b) => a - b); if (!s.length) return { n: 0, mean: NaN, median: NaN, p95: NaN, p99: NaN, max: NaN };
  return { n: s.length, mean: r2(mean(s)), median: r2(pct(s, 0.5)), p95: r2(pct(s, 0.95)), p99: r2(pct(s, 0.99)), max: r2(s[s.length - 1]!) };
}
const load1 = (): number => Number(readFileSync("/proc/loadavg", "utf8").split(" ")[0]);

// ------------------------------------------------------------------ pin to CPUs (as phase1-perf2.ts)
if (!SELF && sub && sub !== "model" && !process.env["P1_PINNED"] && !process.env["P1_NOPIN"]) {
  const n = cpus().length; const cpuList = env("CPUS", n >= 4 ? `${n - 2},${n - 1}` : String(n - 1));
  if (spawnSync("taskset", ["--version"], { stdio: "ignore" }).status === 0) {
    console.log(`pinning to CPUs ${cpuList} with taskset`);
    const r = spawnSync("taskset", ["-c", cpuList, process.execPath, ...process.execArgv, ...process.argv.slice(1)], { stdio: "inherit", env: { ...process.env, P1_PINNED: cpuList } });
    process.exit(r.status ?? 1);
  }
}

// =================================================================== 1. UNIT COSTS (blank page, real clock)
interface UnitRow { op: string; n: number; ms1x: number; ms4x: number; per1000_1x: number; per1000_4x: number }
async function unitCosts(): Promise<void> {
  const browser = await launchGuarded(chromium, { executablePath: CHROME });
  const profiles = [
    { name: "phone-art (R3 engine buffer, 390x844 view)", w: 225, h: 487, k: 1 },
    { name: "phone-device (production canvas, 390x844@3)", w: 1170, h: 2532, k: 5.2 },
    { name: "desktop-art (R3 engine buffer, 1280x800 view)", w: 768, h: 480, k: 1 },
    { name: "desktop-device (production canvas, 1280x800@1)", w: 1280, h: 800, k: 1.67 },
  ];
  const result: Record<string, UnitRow[]> = {};
  const ctx = await browser.newContext({ viewport: { width: 800, height: 600 } }); const page = await ctx.newPage(); await page.goto("about:blank"); await page.evaluate("window.__name = (f) => f");
  const cdp = await ctx.newCDPSession(page);
  const run = async (throttle: number): Promise<Record<string, Record<string, number>>> => {
    await cdp.send("Emulation.setCPUThrottlingRate", { rate: throttle });
    return page.evaluate((profs) => {
      const out: Record<string, Record<string, number>> = {};
      const med = (a: number[]): number => { const s = [...a].sort((x, y) => x - y); return s[Math.floor(s.length / 2)]!; };
      for (const P of profs) {
        const cv = document.createElement("canvas"); cv.width = P.w; cv.height = P.h; const g = cv.getContext("2d", { willReadFrequently: false })!;
        const art = document.createElement("canvas"); art.width = Math.round(P.w / P.k); art.height = Math.round(P.h / P.k); const ag = art.getContext("2d")!; ag.fillStyle = "#6b8f55"; ag.fillRect(0, 0, art.width, art.height);
        const mk = (w: number, h: number, draw: (c: CanvasRenderingContext2D) => void): HTMLCanvasElement => { const c = document.createElement("canvas"); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); draw(c.getContext("2d")!); return c; };
        const sprite16 = mk(16 * P.k, 16 * P.k, (c) => { c.fillStyle = "#c33"; c.fillRect(0, 0, 999, 999); });
        const spriteChar = mk(56 * P.k, 60 * P.k, (c) => { c.fillStyle = "#38c"; c.fillRect(0, 0, 999, 999); c.fillStyle = "#fc8"; c.fillRect(8 * P.k, 4 * P.k, 40 * P.k, 20 * P.k); });
        const soft = mk(256 * P.k / 1.67, 256 * P.k / 1.67, (c) => { const w = c.canvas.width; const gr = c.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); gr.addColorStop(0, "rgba(170,190,180,1)"); gr.addColorStop(1, "rgba(170,190,180,0)"); c.fillStyle = gr; c.fillRect(0, 0, w, w); });
        const fogLayer = mk(P.w / 3, P.h / 3, (c) => { c.fillStyle = "rgba(198,205,196,0.5)"; c.fillRect(0, 0, 9999, 9999); });
        const flush = (): void => { g.getImageData(0, 0, 1, 1); };
        const rnd = (() => { let s = 7; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; })();
        const ops: Record<string, [number, () => void]> = {
          "empty (flush only)": [1, () => {}],
          "fillRect 2x2 solid (dust/ember mote)": [400, () => { g.fillStyle = "rgba(255,150,60,0.5)"; for (let i = 0; i < 400; i++) g.fillRect(rnd() * P.w, rnd() * P.h, 2 * P.k, 2 * P.k); }],
          "arc fill r=1.5 (mote, individual paths)": [200, () => { g.fillStyle = "rgba(240,247,255,0.7)"; for (let i = 0; i < 200; i++) { g.beginPath(); g.arc(rnd() * P.w, rnd() * P.h, 1.5 * P.k, 0, 6.283); g.fill(); } }],
          "rain drops in ONE stroked path (110 segments)": [110, () => { g.strokeStyle = "rgba(180,205,230,0.38)"; g.lineWidth = 1.1 * P.k; g.beginPath(); for (let i = 0; i < 110; i++) { const x = rnd() * P.w, y = rnd() * P.h; g.moveTo(x, y); g.lineTo(x - 2.4 * P.k, y + 7.5 * P.k); } g.stroke(); }],
          "ellipse fill (splash), 26 individual": [26, () => { g.fillStyle = "rgba(190,215,235,0.22)"; for (let i = 0; i < 26; i++) { g.beginPath(); g.ellipse(rnd() * P.w, rnd() * P.h, 4 * P.k, 1.6 * P.k, 0, 0, 6.283); g.fill(); } }],
          "drawImage 16x16 sprite (prop/fx frame), 100": [100, () => { for (let i = 0; i < 100; i++) g.drawImage(sprite16, rnd() * P.w, rnd() * P.h); }],
          "drawImage 56x60 character frame, 24": [24, () => { for (let i = 0; i < 24; i++) g.drawImage(spriteChar, rnd() * P.w, rnd() * P.h); }],
          "drawImage soft 'lighter' sprite ~150 css px, alpha .05, 9 banks": [9, () => { g.globalCompositeOperation = "lighter"; g.globalAlpha = 0.05; for (let i = 0; i < 9; i++) g.drawImage(soft, rnd() * P.w, rnd() * P.h); g.globalAlpha = 1; g.globalCompositeOperation = "source-over"; }],
          "full-canvas fillRect alpha (biome/night grade)": [1, () => { g.fillStyle = "rgba(12,16,38,0.3)"; g.fillRect(0, 0, P.w, P.h); }],
          "full-canvas 'multiply' composite": [1, () => { g.globalCompositeOperation = "multiply"; g.fillStyle = "rgb(150,160,200)"; g.fillRect(0, 0, P.w, P.h); g.globalCompositeOperation = "source-over"; }],
          "full-canvas 'lighter' composite (glow)": [1, () => { g.globalCompositeOperation = "lighter"; g.fillStyle = "rgb(20,14,6)"; g.fillRect(0, 0, P.w, P.h); g.globalCompositeOperation = "source-over"; }],
          "cached fog layer: drawImage 1/3-res layer upscaled to canvas, alpha .5": [1, () => { g.globalAlpha = 0.5; g.imageSmoothingEnabled = true; g.drawImage(fogLayer, 0, 0, P.w, P.h); g.globalAlpha = 1; }],
          "world->device upscale: drawImage art buffer to full canvas, smoothing off": [1, () => { g.imageSmoothingEnabled = false; g.drawImage(art, 0, 0, P.w, P.h); g.imageSmoothingEnabled = true; }],
          "fillText 14px (float number), 12": [12, () => { g.font = `${14 * P.k}px Georgia`; g.fillStyle = "#fff"; for (let i = 0; i < 12; i++) g.fillText("128", rnd() * P.w, rnd() * P.h); }],
          "rotated sprite (setTransform+drawImage 16x16), 100": [100, () => { for (let i = 0; i < 100; i++) { const a = rnd() * 0.3; g.setTransform(Math.cos(a), Math.sin(a), -Math.sin(a), Math.cos(a), rnd() * P.w, rnd() * P.h); g.drawImage(sprite16, 0, 0); } g.setTransform(1, 0, 0, 1, 0, 0); }],
        };
        const res: Record<string, number> = {};
        for (const [name, [, fn]] of Object.entries(ops)) {
          for (let i = 0; i < 6; i++) { fn(); flush(); } // warm
          // amplify below the 0.1 ms timer grain: R repeats inside one timed block, one flush at the end
          let t1 = 0; { const t0 = performance.now(); for (let i = 0; i < 4; i++) fn(); flush(); t1 = (performance.now() - t0) / 4; }
          const R = Math.max(1, Math.min(60, Math.ceil(10 / Math.max(t1, 0.02))));
          const ts: number[] = []; for (let i = 0; i < 15; i++) { const t0 = performance.now(); for (let r = 0; r < R; r++) fn(); flush(); ts.push((performance.now() - t0) / R); }
          res[name] = med(ts);
        }
        out[P.name] = res;
      }
      return out;
    }, profiles);
  };
  const m1 = await run(1), m4 = await run(4);
  const counts: Record<string, number> = { "empty (flush only)": 1, "fillRect 2x2 solid (dust/ember mote)": 400, "arc fill r=1.5 (mote, individual paths)": 200, "rain drops in ONE stroked path (110 segments)": 110, "ellipse fill (splash), 26 individual": 26, "drawImage 16x16 sprite (prop/fx frame), 100": 100, "drawImage 56x60 character frame, 24": 24, "drawImage soft 'lighter' sprite ~150 css px, alpha .05, 9 banks": 9, "full-canvas fillRect alpha (biome/night grade)": 1, "full-canvas 'multiply' composite": 1, "full-canvas 'lighter' composite (glow)": 1, "cached fog layer: drawImage 1/3-res layer upscaled to canvas, alpha .5": 1, "world->device upscale: drawImage art buffer to full canvas, smoothing off": 1, "fillText 14px (float number), 12": 12, "rotated sprite (setTransform+drawImage 16x16), 100": 100 };
  for (const P of profiles) {
    const base1 = m1[P.name]!["empty (flush only)"]!, base4 = m4[P.name]!["empty (flush only)"]!;
    result[P.name] = Object.keys(m1[P.name]!).filter((k) => k !== "empty (flush only)").map((op) => {
      const n = counts[op]!; const a = Math.max(0, m1[P.name]![op]! - base1), b = Math.max(0, m4[P.name]![op]! - base4);
      return { op, n, ms1x: r2(a, 3), ms4x: r2(b, 3), per1000_1x: r2(a / n * 1000, 3), per1000_4x: r2(b / n * 1000, 3) };
    });
    result[P.name]!.unshift({ op: "BASELINE (flush only, 1x4 readback)", n: 1, ms1x: r2(base1, 3), ms4x: r2(base4, 3), per1000_1x: 0, per1000_4x: 0 });
  }
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: 1 });
  // ---- offline audio cost ----
  const audio = await page.evaluate(async () => {
    const SR = 44100, SECS = 8;
    const mkCtx = (): OfflineAudioContext => new OfflineAudioContext(2, SR * SECS, SR);
    const noiseBuf = (c: BaseAudioContext): AudioBuffer => { const b = c.createBuffer(1, SR * 2, SR); const d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return b; };
    const time = async (build: (c: OfflineAudioContext) => void): Promise<number> => { const c = mkCtx(); build(c); const t0 = performance.now(); await c.startRendering(); return performance.now() - t0; };
    const voiceBed = (c: OfflineAudioContext): void => { const s = c.createBufferSource(); s.buffer = noiseBuf(c); s.loop = true; const hp = c.createBiquadFilter(); hp.type = "highpass"; hp.frequency.value = 400; const lp = c.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 3000; const g = c.createGain(); g.gain.value = 0.05; const lfo = c.createOscillator(); lfo.frequency.value = 0.2; const lg = c.createGain(); lg.gain.value = 0.02; lfo.connect(lg); lg.connect(g.gain); s.connect(hp); hp.connect(lp); lp.connect(g); g.connect(c.destination); s.start(); lfo.start(); };
    const voiceOsc = (c: OfflineAudioContext, k: number): void => { const o = c.createOscillator(); o.type = "triangle"; o.frequency.value = 220 + k * 7; const f = c.createBiquadFilter(); f.type = "lowpass"; f.frequency.value = 1800; const g = c.createGain(); g.gain.value = 0.02; o.connect(f); f.connect(g); g.connect(c.destination); o.start(); };
    const out: Record<string, number> = {};
    const base = await time(() => {}); out["empty graph (8 s render), ms"] = base;
    for (const n of [1, 6, 16, 32]) out[`${n} noise-bed voices (noise->HP->LP->gain + LFO), ms per 8 s`] = await time((c) => { for (let i = 0; i < n; i++) voiceBed(c); });
    for (const n of [1, 6, 16, 32]) out[`${n} oscillator voices (osc->LP->gain), ms per 8 s`] = await time((c) => { for (let i = 0; i < n; i++) voiceOsc(c, i); });
    out["6 beds + 10 osc + convolver reverb (2 s IR) + compressor, ms per 8 s"] = await time((c) => { const comp = c.createDynamicsCompressor(); const conv = c.createConvolver(); const ir = c.createBuffer(2, SR * 2, SR); for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 3); } conv.buffer = ir; conv.connect(comp); comp.connect(c.destination); for (let i = 0; i < 6; i++) { const s = c.createBufferSource(); s.buffer = noiseBuf(c); s.loop = true; const lp = c.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 2500; const g = c.createGain(); g.gain.value = 0.04; s.connect(lp); lp.connect(g); g.connect(c.destination); g.connect(conv); s.start(); } for (let i = 0; i < 10; i++) { const o = c.createOscillator(); o.frequency.value = 200 + i * 31; const g = c.createGain(); g.gain.value = 0.01; o.connect(g); g.connect(comp); o.start(); } });
    return out;
  });
  await ctx.close(); await browser.close();
  mkdirSync(OUT, { recursive: true });
  writeFileSync(join(OUT, "measured-units.json"), JSON.stringify({
    generator: "tools/combined-budget.ts units", generated: new Date().toISOString(), tier: "MEASURED-desktop (1x) and EMULATION (CDP CPU throttle 4x), headless Chromium software raster, shared 4-core VM",
    load1AtStart: load1(), pinnedCpus: process.env["P1_PINNED"] ?? null,
    method: "each op repeated as a batch, followed by getImageData(0,0,1,1) to force the raster flush; median of 15 blocks after warm-ups, each block repeating the batch R times (R chosen so a block is ~10 ms) with ONE flush at the end, reported per batch; net of an empty-block flush baseline (this lifts the 0.1 ms timer grain); ms are per batch, per1000 scales to 1000 ops",
    caveats: ["software rasteriser: GPU-accelerated canvas will change fills/blits/composites (usually cheaper) and readbacks (costlier) in ways not captured", "emulated 4x CPU throttle is not a phone", "a single page, no DOM/HUD, no GC pressure from the game", "net cost can be 0 when below timer resolution (0.1 ms Chromium timer coarsening under isolation: values < 0.1 ms are noise)"],
    profiles: profiles.map((p) => ({ name: p.name, w: p.w, h: p.h, k: p.k })), units: result,
    audioOffline: { tier: "MEASURED-desktop, offline render of 8 s of audio; this is audio-thread CPU, not main-thread frame cost; real-time budget is render ms / 8000", renderMsPer8sAudio: audio },
  }, null, 1) + "\n");
  console.log("wrote measured-units.json");
}

// =================================================================== 2. COMBINED SCENARIOS (production client)
const frac = (n: number): number => { const v = Math.sin(n) * 43758.5453; return v - Math.floor(v); };
const RAIN_SEED: Record<string, number> = { city: 0.13, hills: 0.41 };
const WIN = 300_000, DAYMS = 420_000;
/** Epoch (ms) such that: day phase == `phase` at start, and the rain window at start is (heavy|dry) for the biome and lasts >= `needMs`. */
export function findEpoch(biome: "city" | "hills", rain: "heavy" | "dry", phase: number, needMs = 150_000): number {
  const seed = RAIN_SEED[biome]!; const target = Math.round(phase * DAYMS);
  for (let w = 6_000_000; w < 6_020_000; w++) {
    // WEATHER_TABLE=1 selects windows by the C8.3 table (weather.ts); default keeps the pre-C8.3 hash for the OLD dist.
    const tbl = process.env["WEATHER_TABLE"] === "1";
    let ok: boolean;
    if (tbl) { const st = windowState(biome, w); ok = rain === "heavy" ? st === "storm" : st === "clear"; }
    else { const wet = frac(w * 17.31 + seed); ok = rain === "heavy" ? wet > 0.85 : wet < 0.5; }
    if (!ok) continue; const off = (((target - w * WIN) % DAYMS) + DAYMS) % DAYMS;
    if (off + needMs <= WIN && (!tbl || off >= 45_000)) return w * WIN + off;
  }
  throw new Error("no epoch found");
}
interface Cell { id: string; x: number; y: number; biome: "city" | "hills"; phase: number; rain: "heavy" | "dry"; combat?: string; walk?: boolean; note: string }
const CELLS: Cell[] = [
  { id: "hills-noon-dry", x: 157, y: 160, biome: "hills", phase: 0.5, rain: "dry", note: "open country, day, clear (reference)" },
  { id: "hills-noon-rain", x: 157, y: 160, biome: "hills", phase: 0.5, rain: "heavy", note: "open country, day, heavy rain + lightning gate" },
  { id: "ironvale-noon-dry", x: 193, y: 199, biome: "city", phase: 0.5, rain: "dry", note: "populated town, day, clear" },
  { id: "ironvale-night-dry", x: 193, y: 199, biome: "city", phase: 0.02, rain: "dry", note: "populated town, night (firelight pools), clear" },
  { id: "ironvale-night-rain", x: 193, y: 199, biome: "city", phase: 0.02, rain: "heavy", note: "populated town, night, heavy rain: the owner's 'night + rain + settlement' base case" },
  { id: "ironvale-night-rain-combat", x: 196, y: 193, biome: "city", phase: 0.02, rain: "heavy", combat: "guard_iv_2", note: "same, with the player in melee with a town guard (hit pops, splats, strike pose, sfx): closest available to 'night combat in rain near a settlement'" },
  { id: "ironvale-night-rain-walk", x: 193, y: 199, biome: "city", phase: 0.02, rain: "heavy", walk: true, note: "same base case with the camera moving (walking back and forth)" },
];
const PROFILES: Record<string, { w: number; h: number; dsf: number; touch: boolean }> = { desktop: { w: 1280, h: 800, dsf: 1, touch: false }, phone: { w: 390, h: 844, dsf: 3, touch: true } };

async function scenarios(distDir: string): Promise<void> {
  const ROUNDS = Number(env("ROUNDS", "3")), FRAMES = Number(env("FRAMES", "200")), WARM = Number(env("WARM", "60")), LOAD_MAX = Number(env("LOAD_MAX", "99"));
  const THROTTLES = env("THROTTLES", "1,4").split(",").map(Number); const WANT = env("CELLS", CELLS.map((c) => c.id).join(",")).split(","); const PROFS = env("PROFILES", "desktop").split(",");
  const { server, base } = await serveDist(distDir); const browser = await launchGuarded(chromium, { executablePath: CHROME, args: ["--enable-precise-memory-info"] });
  const loads: { when: string; load1: number }[] = [];
  type Run = { cb: number[]; ivl: number[]; heapMB: number; canvases: number; canvasMPx: number };
  const data: Record<string, Run[]> = {};
  const INIT = (epoch: number): string => `(() => { window.__name = (f) => f;
    const BASE = ${epoch}, t0 = Date.now(), real = Date.now; Date.now = () => BASE + (real() - t0);
    const P = window.__perf = { on: false, cost: [], ivl: [], last: 0 }; const orig = window.requestAnimationFrame.bind(window);
    window.requestAnimationFrame = (cb) => orig((ts) => { if (!P.on) return cb(ts); const a = performance.now(); cb(ts); P.cost.push(performance.now() - a); if (P.last) P.ivl.push(ts - P.last); P.last = ts; });
    const live = []; const mk = document.createElement.bind(document); document.createElement = (t, o) => { const e = mk(t, o); if (String(t).toLowerCase() === "canvas") live.push(new WeakRef(e)); return e; }; window.__canvases = () => { let n = 0, px = 0; for (const w of live) { const c = w.deref(); if (c) { n++; px += c.width * c.height; } } return { n, px }; };
  })();`;
  try {
    for (const pname of PROFS) for (const cell of CELLS.filter((c) => WANT.includes(c.id))) for (const thr of THROTTLES) {
      const key = `${pname}|${cell.id}|x${thr}`; data[key] = [];
      for (let round = 0; round < ROUNDS; round++) {
        const l = load1(); loads.push({ when: `${key} r${round + 1}`, load1: l }); if (l > LOAD_MAX) { console.error(`ABORT: load ${l} > ${LOAD_MAX}`); process.exit(3); }
        const pr = PROFILES[pname]!;
        const ctx = await browser.newContext({ viewport: { width: pr.w, height: pr.h }, deviceScaleFactor: pr.dsf, hasTouch: pr.touch, isMobile: pr.touch, reducedMotion: "no-preference" });
        await ctx.addInitScript(INIT(findEpoch(cell.biome, cell.rain, cell.phase, 150_000)));
        await ctx.route((u) => !u.href.startsWith(base), (r) => r.abort());
        const page = await ctx.newPage(); const cdp = await ctx.newCDPSession(page);
        await page.goto(`${base}/?test=1`, { waitUntil: "load" }); await page.waitForFunction("!!window.__varath", null, { timeout: 60_000 });
        await page.evaluate(([x, y, combat, walk]) => {
          const w = window as never as Record<string, any>; const v = w["__varath"]; const p = v.bridge.state.player; p.skills.vitality = { xp: 1e7, level: 99 }; p.maxHp = 109; p.hp = 109; p.equipment.mainhand = "sword_1";
          v.teleport(x, y);
          if (combat) { setTimeout(() => { v.bridge.send({ type: "INTERACT", objId: combat, path: [{ x: p.pos.x, y: p.pos.y }].slice(1) }); const o = v.bridge.state.objects[combat]; if (o) o.hp = 1e9; setInterval(() => { p.hp = 109; if (o) o.hp = 1e9; if (p.activity.kind !== "combat") v.bridge.send({ type: "INTERACT", objId: combat, path: [] }); }, 1500); }, 800); }
          if (walk) { const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]]; const walkable = v.bridge.walkable; let best: { x: number; y: number }[] = []; for (const [dx, dy] of dirs) { const path: { x: number; y: number }[] = []; for (let i = 1; i <= 22; i++) { const tx = Math.round(p.pos.x) + dx! * i, ty = Math.round(p.pos.y) + dy! * i; if (!walkable(tx, ty)) break; path.push({ x: tx, y: ty }); } if (path.length > best.length) best = path; }
            const fwd = best, back = [...best].reverse().slice(1).concat([{ x: Math.round(p.pos.x), y: Math.round(p.pos.y) }]); let flip = false; setInterval(() => { if (p.path.length === 0) { v.bridge.send({ type: "MOVE", path: flip ? back : fwd }); flip = !flip; } }, 400); }
        }, [cell.x, cell.y, cell.combat ?? "", cell.walk ?? false] as [number, number, string, boolean]);
        if (thr > 1) await cdp.send("Emulation.setCPUThrottlingRate", { rate: thr });
        await page.waitForTimeout(600 * (thr > 1 ? 2 : 1));
        await page.evaluate((wm) => new Promise<void>((res) => { let n = 0; const f = (): void => (++n >= wm ? res() : void requestAnimationFrame(f)); requestAnimationFrame(f); }), WARM);
        await page.evaluate(() => { const P = (window as never as { __perf: { on: boolean; cost: number[]; ivl: number[]; last: number } }).__perf; P.cost.length = 0; P.ivl.length = 0; P.last = 0; P.on = true; });
        await page.waitForFunction((n) => (window as never as { __perf: { cost: number[] } }).__perf.cost.length >= n, FRAMES, { timeout: 600_000, polling: 250 });
        const r = await page.evaluate((n) => { const w = window as never as Record<string, any>; const P = w["__perf"]; P.on = false; const c = w["__canvases"](); return { cb: P.cost.slice(0, n) as number[], ivl: P.ivl.slice(0, n - 1) as number[], heapMB: (performance as never as { memory?: { usedJSHeapSize: number } }).memory ? (performance as never as { memory: { usedJSHeapSize: number } }).memory.usedJSHeapSize / 1048576 : NaN, canvases: c.n as number, canvasMPx: c.px / 1e6 }; }, FRAMES);
        data[key]!.push(r);
        await cdp.send("Emulation.setCPUThrottlingRate", { rate: 1 }).catch(() => {}); await ctx.close();
      }
      console.log(`done ${key}`);
    }
  } finally { await browser.close(); server.close(); }
  const rows = Object.entries(data).map(([key, runs]) => {
    const [profile, cell, thr] = key.split("|") as [string, string, string]; const cb = dist(runs.flatMap((r) => r.cb)), ivl = dist(runs.flatMap((r) => r.ivl));
    const roundMeans = runs.map((r) => r2(mean(r.cb)));
    return { profile, cell, throttle: thr, rounds: runs.length, callbackMs: cb, intervalMs: ivl, fps: r2(1000 / ivl.mean, 1), jankyPct: r2(100 * runs.flatMap((r) => r.ivl).filter((x) => x > 1.45 * ivl.median).length / Math.max(1, runs.flatMap((r) => r.ivl).length), 1), roundMeansMs: roundMeans, roundMeanSdMs: r2(Math.sqrt(sum(roundMeans.map((m) => (m - mean(roundMeans)) ** 2)) / Math.max(1, roundMeans.length - 1))), heapMB: r2(mean(runs.map((r) => r.heapMB)), 1), liveCanvases: Math.round(mean(runs.map((r) => r.canvases))), liveCanvasMPx: r2(mean(runs.map((r) => r.canvasMPx))) };
  });
  mkdirSync(OUT, { recursive: true });
  const file = env("OUTFILE", join(OUT, "measured-scenarios.json"));
  writeFileSync(file, JSON.stringify({ generator: "tools/combined-budget.ts scenarios", generated: new Date().toISOString(), distDir, rounds: ROUNDS, framesPerRun: FRAMES, warmFramesDiscarded: WARM, throttles: THROTTLES, tier: "MEASURED-desktop (x1) / EMULATION (x4); production client (legacy renderer), headless Chromium software raster, REAL clock, Date.now offset to select day phase and rain window", pinnedCpus: process.env["P1_PINNED"] ?? null, loadSamples: loads, cells: CELLS.filter((c) => WANT.includes(c.id)), caveats: ["shared 4-core VM with other jobs running: contention inflates and blurs every number; see loadSamples and roundMeanSdMs", "callbackMs is the game's own rAF callback (update + drawWorld + HUD) as in tools/phase1-perf2.ts; compositor/raster outside the callback is partially included only via canvas flush timing", "CPU throttle emulation is not a phone; no physical device exists in this evidence"], rows }, null, 1) + "\n");
  console.log("cell                         profile throttle  cb mean/med/p95/p99     fps  janky%  heapMB canv");
  for (const r of rows) console.log(`${r.cell.padEnd(28)} ${r.profile.padEnd(7)} ${r.throttle.padEnd(4)}  ${[r.callbackMs.mean, r.callbackMs.median, r.callbackMs.p95, r.callbackMs.p99].map((n) => String(n).padStart(6)).join(" ")}  ${String(r.fps).padStart(5)}  ${String(r.jankyPct).padStart(5)}  ${String(r.heapMB).padStart(6)} ${r.liveCanvases}`);
}

// =================================================================== 3. BOOT / ASSET GENERATION
async function boot(distDir: string): Promise<void> {
  const REPS = Number(env("REPS", "5")); const { server, base } = await serveDist(distDir); const browser = await launchGuarded(chromium, { executablePath: CHROME, args: ["--enable-precise-memory-info"] });
  const rows: Record<string, unknown>[] = [];
  try {
    for (const thr of [1, 4]) for (const pname of ["desktop", "phone"]) {
      const ts: number[] = []; let heap = 0, canv = 0, mp = 0;
      for (let i = 0; i < REPS; i++) {
        const pr = PROFILES[pname]!; const ctx = await browser.newContext({ viewport: { width: pr.w, height: pr.h }, deviceScaleFactor: pr.dsf, hasTouch: pr.touch, isMobile: pr.touch });
        await ctx.addInitScript(`(() => { const live = []; const mk = document.createElement.bind(document); document.createElement = (t, o) => { const e = mk(t, o); if (String(t).toLowerCase() === "canvas") live.push(new WeakRef(e)); return e; }; window.__canvases = () => { let n = 0, px = 0; for (const w of live) { const c = w.deref(); if (c) { n++; px += c.width * c.height; } } return { n, px }; }; })();`);
        await ctx.route((u) => !u.href.startsWith(base), (r) => r.abort());
        const page = await ctx.newPage(); const cdp = await ctx.newCDPSession(page); if (thr > 1) await cdp.send("Emulation.setCPUThrottlingRate", { rate: thr });
        const t0 = Date.now(); await page.goto(`${base}/?test=1`, { waitUntil: "load" }); await page.waitForFunction("!!window.__varath", null, { timeout: 120_000 }); ts.push(Date.now() - t0);
        const m = await page.evaluate(() => { const c = (window as never as { __canvases(): { n: number; px: number } }).__canvases(); const mem = (performance as never as { memory?: { usedJSHeapSize: number } }).memory; return { heap: mem ? mem.usedJSHeapSize / 1048576 : NaN, n: c.n, px: c.px / 1e6 }; });
        heap = m.heap; canv = m.n; mp = m.px; await ctx.close();
      }
      rows.push({ throttle: `x${thr}`, profile: pname, reps: REPS, navigationToSeamMs: dist(ts), heapMBAfterBoot: r2(heap, 1), liveCanvasesAfterBoot: canv, liveCanvasMPxAfterBoot: r2(mp, 2) });
      console.log(`boot x${thr} ${pname}: median ${dist(ts).median} ms`);
    }
  } finally { await browser.close(); server.close(); }
  mkdirSync(OUT, { recursive: true });
  writeFileSync(join(OUT, "measured-boot.json"), JSON.stringify({ generator: "tools/combined-budget.ts boot", generated: new Date().toISOString(), tier: "MEASURED-desktop / EMULATION; page.goto(load) to window.__varath present, cached assets on loopback, real clock", load1: load1(), caveats: ["includes JS parse/compile of the 1.57 MB main bundle and procedural asset generation; cannot separate them without a src hook", "loopback network: real devices add download time (not measured)"], rows }, null, 1) + "\n");
}

// =================================================================== 4. MODEL
type Tag = "measured" | "emulation" | "sim" | "assumed" | "cited" | "proposal";
interface Alloc { system: string; cap: string; basis: string; desktopMs: number | null; phone4xMs: number | null; tag: Tag; note: string }
const rd = <T>(f: string): T | null => { const p = join(OUT, f); return existsSync(p) ? (JSON.parse(readFileSync(p, "utf8")) as T) : null; };

/** Budget arithmetic, exported so the self-test can feed it fixtures. */
export function budgetFor(periodMs: number, reserve: number): number { return periodMs * (1 - reserve); }
export function headroom(budgetMs: number, baselineMs: number): number { return budgetMs - baselineMs; }
export function fits(allocs: number[], headroomMs: number): boolean { return sum(allocs) <= Math.max(0, headroomMs) + 1e-9; }

function model(): void {
  const units = rd<{ units: Record<string, UnitRow[]>; audioOffline: { renderMsPer8sAudio: Record<string, number> } }>("measured-units.json");
  const scen = rd<{ rows: { profile: string; cell: string; throttle: string; callbackMs: { mean: number; median: number; p95: number; p99: number }; intervalMs: { mean: number }; fps: number; jankyPct: number; heapMB: number; liveCanvases: number; liveCanvasMPx: number; roundMeanSdMs: number }[]; loadSamples: { load1: number }[] }>("measured-scenarios.json");
  const boot_ = rd<{ rows: { throttle: string; profile: string; navigationToSeamMs: { median: number }; heapMBAfterBoot: number; liveCanvasesAfterBoot: number; liveCanvasMPxAfterBoot: number }[] }>("measured-boot.json");
  const labFile = rd<{ rows: { name: string; drawMsMean: number; p95: number; fps: number }[] }>("measured-lab.json");
  const RESERVE = 0.4; // ASSUMED share of each frame left for compositor, GC, input, audio thread hand-off, OS jitter
  const periods = { "60 fps": 1000 / 60, "30 fps": 1000 / 30 };
  const budgets = Object.fromEntries(Object.entries(periods).map(([k, v]) => [k, { periodMs: r2(v), callbackBudgetMs: r2(budgetFor(v, RESERVE)) }]));
  // cited lab / weather numbers (existing committed measurements)
  const cited = {
    labR3_night: { desktop: { drawMsMean: 2.7, p95: 4.1, fps: 60.2 }, x4: { drawMsMean: 9.32, p95: 14.1, fps: 52.8 }, x6: { drawMsMean: 13.22, p95: 20.1, fps: 39.2 }, source: "docs/v2/generated/lab-perf-0_5c-after.json (R3 lab engine only, 390x844@3)", tag: "cited" as Tag },
    labR3_day: { desktop: { drawMsMean: 2.24 }, x4: { drawMsMean: 5.7, fps: 59.6 } },
    drawWeather_net: { hills: { x1: 0.71, x4: 2.99 }, hillsHeavyRain: { x1: 0.93, x4: 4.11 }, heartmoorMist: { x1: 0.79, x4: 4.09 }, spineSnow: { x1: 0.13, x4: 0.51 }, source: "docs/v2/generated/living-world/measure-weather-emulation.json (extracted production drawWeather, 1170x2532, software GL)", tag: "cited" as Tag },
    lightingBudget: { jsMsPerFrameMidPhone: 2, jsMsPerFrameDesktop: 0.5, maxLightSources: 24, bufferResolution: "art resolution (~0.1 MP)", source: "docs/v2/PHASE_0_5C_LIGHTING_PERF.md" },
    labMem: { liveCanvases: 2068, liveMPix: 3.9, mbAt4Bpp: 15.6, source: "docs/v2/generated/lab-mem-0_5c-forcedgc-30cycles-nodispose.json (with dispose)", tag: "cited" as Tag },
  };
  // measured production combined scenarios
  const prodRows = scen?.rows ?? [];
  const prod = (cell: string, thr: string, profile = "desktop") => prodRows.find((r) => r.cell === cell && r.throttle === thr && r.profile === profile);
  const incr = (cell: string, ref: string, thr: string, profile = "desktop"): number | null => { const a = prod(cell, thr, profile), b = prod(ref, thr, profile); return a && b ? r2(a.callbackMs.mean - b.callbackMs.mean) : null; };
  const increments = {
    "rain over night town (night-rain minus night-dry)": { x1: incr("ironvale-night-rain", "ironvale-night-dry", "x1"), x4: incr("ironvale-night-rain", "ironvale-night-dry", "x4") },
    "night over day town (night-dry minus noon-dry)": { x1: incr("ironvale-night-dry", "ironvale-noon-dry", "x1"), x4: incr("ironvale-night-dry", "ironvale-noon-dry", "x4") },
    "combat on top of night rain town": { x1: incr("ironvale-night-rain-combat", "ironvale-night-rain", "x1"), x4: incr("ironvale-night-rain-combat", "ironvale-night-rain", "x4") },
    "walking camera on top of night rain town": { x1: incr("ironvale-night-rain-walk", "ironvale-night-rain", "x1"), x4: incr("ironvale-night-rain-walk", "ironvale-night-rain", "x4") },
    "heavy rain over open hills (rain minus dry)": { x1: incr("hills-noon-rain", "hills-noon-dry", "x1"), x4: incr("hills-noon-rain", "hills-noon-dry", "x4") },
  };
  const u = (profile: string, op: string, key: "per1000_1x" | "per1000_4x" | "ms1x" | "ms4x"): number | null => { const rows = units?.units[profile]; const row = rows?.find((x) => x.op.startsWith(op)); return row ? row[key] : null; };
  const PH = "phone-art (R3 engine buffer, 390x844 view)", PHD = "phone-device (production canvas, 390x844@3)";
  const cost = (profile: string, op: string, n: number, per: number, key: "1x" | "4x"): number | null => { const v = u(profile, op, key === "1x" ? "ms1x" : "ms4x"); return v === null ? null : r2(v * (n / per), 3); };
  // proposed allocation (SIM from unit costs on the ART buffer, where the engine composes), caps are the PROPOSAL
  const allocs: Alloc[] = [
    { system: "Character animation (players, NPCs, ghosts)", cap: "24 animated characters in view; cached frames only", basis: "24 x 56x60 frame blits on the art buffer", desktopMs: cost("desktop-art (R3 engine buffer, 1280x800 view)", "drawImage 56x60 character frame", 24, 24, "1x"), phone4xMs: cost(PH, "drawImage 56x60 character frame", 24, 24, "4x"), tag: "sim", note: "excludes pose selection (assumed 0.002 ms per actor) and frame generation (see asset generation row)" },
    { system: "Creature animation", cap: "12 animated creatures in view, bosses count 2", basis: "12 character-sized blits", desktopMs: cost("desktop-art (R3 engine buffer, 1280x800 view)", "drawImage 56x60 character frame", 12, 24, "1x"), phone4xMs: cost(PH, "drawImage 56x60 character frame", 12, 24, "4x"), tag: "sim", note: "20 body classes, 2 have lab frames today; boss animations are CP-6 and wait" },
    { system: "Combat fx (hit pops, splats, projectiles, sparks)", cap: "8 live fx; 6 projectiles; 48 spark primitives; 12 float texts", basis: "12 fillText + 48 fillRect 2x2 + 8 small sprites", desktopMs: null, phone4xMs: null, tag: "sim", note: "sum of the three unit rows below at the caps" },
    { system: "Environment animation (2-3 frame swaps of cached prop frames)", cap: "120 animated props in view; frame swap only, no per-frame transform", basis: "same blit count as static props: incremental cost ~0 by construction", desktopMs: 0.02, phone4xMs: 0.08, tag: "assumed", note: "frame index selection is O(1) per prop; a rotated-sprite sway costs more (unit row) and is NOT proposed" },
    { system: "Wind state", cap: "1 global scalar field, 60 Hz O(1)", basis: "doc 34/38", desktopMs: 0.01, phone4xMs: 0.05, tag: "assumed", note: "design value from doc 38" },
    { system: "Rain", cap: "110 drops (one path) + 26 splashes high; 60/8 low; 0 reduced-motion", basis: "rain path + 26 ellipses on the art buffer", desktopMs: null, phone4xMs: null, tag: "sim", note: "production draws rain at DEVICE resolution today; the proposal moves it to the art buffer" },
    { system: "Fog / mist", cap: "ONE cached art-resolution layer, refreshed at most every 2 s, 1 blit/frame", basis: "cached fog layer unit row", desktopMs: cost("desktop-art (R3 engine buffer, 1280x800 view)", "cached fog layer", 1, 1, "1x"), phone4xMs: cost(PH, "cached fog layer", 1, 1, "4x"), tag: "sim", note: "replaces 9 soft 'lighter' sprites (heartmoor 0.79 ms / 4.09 ms cited at device resolution)" },
    { system: "Lighting (EXISTING optimisation, preserved)", cap: "<= 24 visible light sources; art-resolution buffers; Auto quality tier unchanged", basis: "docs/v2/PHASE_0_5C_LIGHTING_PERF.md", desktopMs: 0.5, phone4xMs: 2.0, tag: "cited", note: "lighting must not be re-implemented at device resolution; do not add per-frame canvas allocation" },
    { system: "Particles (embers, smoke, dust, leaves, drips)", cap: "per-view primitive cap 160 high / 70 low / 0 reduced (doc 38); emitters visible <= 8", basis: "160 fillRect 2x2 equivalents", desktopMs: null, phone4xMs: null, tag: "sim", note: "hard-edged primitives only; no soft sprites per particle" },
    { system: "Decorative fauna", cap: "24 high / 10 low; update 60 Hz <8 tiles, 30 Hz to viewport+2, 0 beyond", basis: "24 x 16x16 blits", desktopMs: cost("desktop-art (R3 engine buffer, 1280x800 view)", "drawImage 16x16 sprite", 24, 100, "1x"), phone4xMs: cost(PH, "drawImage 16x16 sprite", 24, 100, "4x"), tag: "sim", note: "" },
    { system: "World->device upscale (one integer upscale of the art buffer)", cap: "exactly 1 per frame", basis: "upscale unit row", desktopMs: u("desktop-device (production canvas, 1280x800@1)", "world->device upscale", "ms1x"), phone4xMs: u(PHD, "world->device upscale", "ms4x"), tag: "sim", note: "fixed cost of the lab architecture, already inside the lab R3 baseline" },
  ];
  // fill the three composite rows from unit costs
  const sumNN = (...xs: (number | null)[]): number | null => (xs.some((x) => x === null) ? null : r2(sum(xs as number[]), 3));
  const A = "desktop-art (R3 engine buffer, 1280x800 view)";
  const set = (name: string, d: number | null, p: number | null): void => { const a = allocs.find((x) => x.system.startsWith(name))!; a.desktopMs = d; a.phone4xMs = p; };
  set("Combat fx", sumNN(cost(A, "fillText", 12, 12, "1x"), cost(A, "fillRect 2x2", 48, 400, "1x"), cost(A, "drawImage 16x16", 8, 100, "1x")), sumNN(cost(PH, "fillText", 12, 12, "4x"), cost(PH, "fillRect 2x2", 48, 400, "4x"), cost(PH, "drawImage 16x16", 8, 100, "4x")));
  set("Rain", sumNN(cost(A, "rain drops", 110, 110, "1x"), cost(A, "ellipse fill", 26, 26, "1x")), sumNN(cost(PH, "rain drops", 110, 110, "4x"), cost(PH, "ellipse fill", 26, 26, "4x")));
  set("Particles", cost(A, "fillRect 2x2", 160, 400, "1x"), cost(PH, "fillRect 2x2", 160, 400, "4x"));
  const total = (key: "desktopMs" | "phone4xMs"): number | null => (allocs.some((a) => a[key] === null) ? null : r2(sum(allocs.map((a) => a[key] as number)), 3));
  // headroom: R3 engine baseline (cited), and production baseline (measured)
  const labN4 = cited.labR3_night.x4.drawMsMean, labND = cited.labR3_night.desktop.drawMsMean;
  const prodN = prod("ironvale-night-rain", "x1"), prodN4 = prod("ironvale-night-rain", "x4");
  const headroomTable = [
    { baseline: "R3 lab engine, night (cited, 4x emulation)", baselineMs: labN4, tag: "cited" as Tag, headroom60: r2(headroom(budgets["60 fps"]!.callbackBudgetMs, labN4)), headroom30: r2(headroom(budgets["30 fps"]!.callbackBudgetMs, labN4)) },
    { baseline: "R3 lab engine, night (cited, desktop)", baselineMs: labND, tag: "cited" as Tag, headroom60: r2(headroom(budgets["60 fps"]!.callbackBudgetMs, labND)), headroom30: r2(headroom(budgets["30 fps"]!.callbackBudgetMs, labND)) },
    { baseline: "PRODUCTION client, ironvale night + heavy rain (measured, desktop 1280x800)", baselineMs: prodN ? prodN.callbackMs.mean : null, tag: "measured" as Tag, headroom60: prodN ? r2(headroom(budgets["60 fps"]!.callbackBudgetMs, prodN.callbackMs.mean)) : null, headroom30: prodN ? r2(headroom(budgets["30 fps"]!.callbackBudgetMs, prodN.callbackMs.mean)) : null },
    { baseline: "PRODUCTION client, ironvale night + heavy rain (measured, 4x emulation)", baselineMs: prodN4 ? prodN4.callbackMs.mean : null, tag: "emulation" as Tag, headroom60: prodN4 ? r2(headroom(budgets["60 fps"]!.callbackBudgetMs, prodN4.callbackMs.mean)) : null, headroom30: prodN4 ? r2(headroom(budgets["30 fps"]!.callbackBudgetMs, prodN4.callbackMs.mean)) : null },
  ];
  const totDesk = total("desktopMs"), totPh = total("phone4xMs");
  // Upscale and lighting are already inside the lab R3 baseline: counting them against lab headroom would double count.
  const inBaseline = (a: { system: string }) => a.system.startsWith("World->device upscale") || a.system.startsWith("Lighting");
  const newOnly = (k: "desktopMs" | "phone4xMs") => { let t = 0; for (const a of allocs) { if (inBaseline(a)) continue; const v = a[k]; if (typeof v !== "number") return null; t += v; } return r2(t); };
  const newDesk = newOnly("desktopMs"), newPh = newOnly("phone4xMs");
  const hrLab4_30 = headroomTable[0]!.headroom30; const fitsLab30 = totPh !== null && hrLab4_30 !== null ? fits([newPh ?? 0], hrLab4_30) : null;
  const hrLab4_60 = headroomTable[0]!.headroom60; const fitsLab60 = totPh !== null && hrLab4_60 !== null ? fits([newPh ?? 0], hrLab4_60) : null;
  const ladder = [
    { tier: "T0 full", trigger: "start; sustained interval <= 1.2x vsync", actions: "all systems at High caps", expectedSavingMs: 0, tag: "proposal" },
    { tier: "T1 shed decoration", trigger: "interval > 1.2x vsync for 2 s", actions: "fauna 24->10, leaves/drips off, motes off, emitters <= 12 (doc 38 Low column), glow off (existing lab Low)", expectedSavingMs: "unit rows: fauna + particles + glow composite", tag: "proposal" },
    { tier: "T2 shed weather and fx", trigger: "interval > 1.45x vsync for 2 s (existing Auto rule)", actions: "rain drops 110->60, splashes 26->8, fog refresh 2 s->8 s, combat fx 8->4, character/creature animation to 2 frames per state (idle/walk), props static except nearest 40", expectedSavingMs: "unit rows", tag: "proposal" },
    { tier: "T3 30 fps cap", trigger: "T2 for 5 s without recovery", actions: "cap rAF work to 30 fps (render every second frame; game tick unchanged), all fauna and ambient emitters off, weather -> one fog layer + static grade", expectedSavingMs: "halves the per-second cost; budget becomes the 30 fps row", tag: "proposal" },
    { tier: "T4 minimal", trigger: "T3 for 10 s", actions: "no weather, no emitters, no fauna, animated props static, effects text-only; lighting Low", expectedSavingMs: "everything above the existing performance mode (varath-perf)", tag: "proposal" },
    { tier: "Recovery", trigger: "retry one tier up after 8 s (existing lab rule), lock lower tier longer after failed retries", actions: "as the lab Auto tier does today", expectedSavingMs: 0, tag: "cited" },
  ];
  const audio = units?.audioOffline.renderMsPer8sAudio ?? null;
  const audioRows = audio ? Object.entries(audio).map(([k, v]) => ({ graph: k, renderMsPer8s: r2(v, 1), cpuShareOfRealtimeOneCore: r2(v / 8000, 4) })) : null;
  const memory = {
    perCharacterSpecFrames: { frames: "21 animation frames x 3 facings (r mirrored) = 63", pxPerFrame: "56x60 = 3360", mbPerSpecAt4Bpp: r2(63 * 3360 * 4 / 1048576, 2), tag: "sim" },
    atlasBudget: { existing: "15 MB (doc 38)", proposal: "total animated-sprite cache <= 24 MB at 4 B/px on mobile, <= 48 MB desktop, LRU by spec key; character specs resident <= 24 (6 MB mobile cap for characters)", residentSpecsMobile: Math.floor(6 / r2(63 * 3360 * 4 / 1048576, 2)), tag: "proposal" },
    labCited: cited.labMem,
    measuredBoot: boot_?.rows ?? null,
    note: "GPU memory is not measured; canvas MB assumes 4 B/px and is an upper bound. No per-frame allocation is allowed: new buffers are created at load or scene change only.",
  };
  const caps = {
    maxAnimatedCharactersInView: 24, maxAnimatedCreaturesInView: 12, maxBossesAnimated: 2, maxCombatFx: 8, maxProjectiles: 6, maxFloatTexts: 12,
    rain: { drops: { high: 110, low: 60, reduced: 0 }, splashes: { high: 26, low: 8, reduced: 0 } }, particlesPerView: { high: 160, low: 70, reduced: 0 }, decorativeFauna: { high: 24, low: 10, reduced: 0 }, animatedPropsInView: { high: 120, low: 40, reduced: 0 },
    cachedLayerRefresh: { fog: "<= every 2 s (high), 8 s (low)", weatherGrade: "on 300 s window change only", wind: "60 Hz scalar", ambientLight: "on phase change, <= 4 Hz" },
    cullingRules: ["nothing animates beyond viewport + 2 tiles", "fauna 30 Hz between 8 tiles and viewport + 2", "interiors: no weather, no flocks", "tab hidden: stop render loop, audio timers, and weather timers (audio timers are not stopped today)", "off-screen emitters hold state, no draw"],
    audio: { maxConcurrentVoices: 24, maxAmbientBeds: 6, maxOneShotsPerSecond: 12, note: "main-thread cost is graph construction only; limits are PROPOSAL (assumed) until a device audio test exists" },
    assetGeneration: { maxSynchronousGenerationPerFrameMs: 2, maxFramesGeneratedPerFrame: 4, rule: "generate lazily in idle slices (requestIdleCallback or <= 2 ms per frame), never inside the draw call that first needs the frame; show the idle frame until ready", tag: "proposal" },
  };
  const out = {
    generator: "tools/combined-budget.ts model", generated: new Date().toISOString(),
    evidenceTags: { measured: "native Chromium (software raster), this repo, this tool", emulation: "CDP CPU throttle", sim: "arithmetic from measured unit costs", assumed: "stated assumption", cited: "an existing committed measurement", proposal: "a design value", physicalDevice: "NONE EXISTS" },
    assumptions: [
      `RESERVE ${RESERVE}: 40 % of every frame is left for compositor, GC, input and audio hand-off (assumed, not measured); callback budget = period x 0.6 (10.0 ms at 60 fps, 20.0 ms at 30 fps)`,
      "assumed mobile-class target: a mid-range phone is modelled as 4x (and bracketed by 6x) slower than this runner for single-thread JS and canvas raster; this is an ASSUMPTION, no device was measured, and software raster here is not a phone GPU",
      "acceptance remains the owner's physical-device run (docs/v2/PHYSICAL_DEVICE_CHECKLIST.md); nothing in this file is a device result",
    ],
    frameBudgets: budgets, cited, measuredProductionScenarios: prodRows, measuredIncrements: increments,
    unitCosts: units ? { tier: "measured/emulation", profiles: Object.keys(units.units), table: units.units } : null,
    allocation: allocs, allocationTotals: { desktopMs: totDesk, phone4xMs: totPh, newSystemsOnlyDesktopMs: newDesk, newSystemsOnlyPhone4xMs: newPh, note: "newSystemsOnly excludes upscale and lighting, which are already inside the lab R3 baseline" }, headroom: headroomTable,
    verdicts: {
      allocationFitsInR3LabHeadroom_4x_at30fps: fitsLab30, allocationFitsInR3LabHeadroom_4x_at60fps: fitsLab60,
      productionRendererHasHeadroom_4x_at30fps: headroomTable[3]!.headroom30 === null ? null : headroomTable[3]!.headroom30! > 0,
      note: "If the production renderer has no headroom at 4x, NONE of the new systems may ship on top of it: they require the R3 art-resolution composition (or an equal saving) first.",
    },
    degradationLadder: ladder, caps, audio: audioRows, memory, lab: labFile,
  };
  mkdirSync(OUT, { recursive: true });
  writeFileSync(join(OUT, "combined-budget.json"), JSON.stringify(out, null, 1) + "\n");
  console.log(JSON.stringify({ totals: out.allocationTotals, headroom: headroomTable, verdicts: out.verdicts, increments }, null, 1));
}

// =================================================================== 5. SELF-TEST
function selfTest(): void {
  let fail = 0; const check = (n: string, ok: boolean, d = ""): void => { console.log(`${ok ? "PASS" : "FAIL"}  ${n}${d ? "  " + d : ""}`); if (!ok) fail++; };
  check("60 fps callback budget with 40 % reserve is 10.0 ms", Math.abs(budgetFor(1000 / 60, 0.4) - 10) < 1e-9);
  check("30 fps callback budget with 40 % reserve is 20.0 ms", Math.abs(budgetFor(1000 / 30, 0.4) - 20) < 1e-9);
  check("headroom is budget minus baseline", Math.abs(headroom(10, 9.32) - 0.68) < 1e-9);
  check("negative control: allocations summing to 12 ms do NOT fit 0.7 ms headroom", !fits([5, 4, 3], 0.7));
  check("positive control: 0.4 + 0.2 fits 1.0 ms headroom", fits([0.4, 0.2], 1.0));
  check("negative control: negative headroom admits nothing", !fits([0.01], -5));
  check("findEpoch(city, heavy, 0.02) yields a heavy window with the right day phase", (() => { const e = findEpoch("city", "heavy", 0.02); return frac(Math.floor(e / WIN) * 17.31 + RAIN_SEED["city"]!) > 0.85 && Math.abs((e % DAYMS) / DAYMS - 0.02) < 0.001 && (e % WIN) + 150_000 <= WIN; })());
  check("findEpoch(hills, dry, 0.5) yields a dry window", (() => { const e = findEpoch("hills", "dry", 0.5); return frac(Math.floor(e / WIN) * 17.31 + RAIN_SEED["hills"]!) < 0.5; })());
  check("negative control: the heavy and dry selectors disagree", findEpoch("city", "heavy", 0.5) !== findEpoch("city", "dry", 0.5));
  check("dist() of [1,2,3,4,100] has median 3 and max 100", (() => { const d = dist([1, 2, 3, 4, 100]); return d.median === 3 && d.max === 100; })());
  check("measured files, when present, parse and name their tier", ["measured-units.json", "measured-scenarios.json", "measured-boot.json"].every((f) => { const j = rd<{ tier?: string }>(f); return j === null || typeof j.tier === "string"; }));
  console.log(fail ? `\n${fail} FAILED` : "\nall self-tests passed"); process.exit(fail ? 1 : 0);
}

async function main(): Promise<void> {
  if (SELF) return selfTest();
  if (sub === "units") return unitCosts();
  if (sub === "scenarios") return scenarios(process.argv[3] ?? "dist");
  if (sub === "boot") return boot(process.argv[3] ?? "dist");
  if (sub === "model") return model();
  console.error("usage: combined-budget.ts units | scenarios <dist> | boot <dist> | model | --self-test"); process.exit(2);
}
main().catch((e) => { console.error(e); process.exit(1); });
