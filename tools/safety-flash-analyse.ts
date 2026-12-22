/**
 * tools/safety-flash-analyse.ts
 * -----------------------------
 * AUTOMATED frame-sequence flash analysis of the game canvas (DEF-25 evidence tool).
 *
 *   npx tsx tools/safety-flash-analyse.ts --self-test [--out docs/v2/generated/safety/flash-analyser-selftest.json]
 *   npx tsx tools/safety-flash-analyse.ts --capture --dist dist --label current --out docs/v2/generated/safety/def25-current.json
 *        [--scenarios storm-night-hills,hurt-single,...] [--storm-start-ms N --storm-frames M] [--list]
 *
 * *** AUTOMATED ANALYSIS IS NOT CERTIFIED PHOTOSENSITIVITY COMPLIANCE. ***
 * It is a screening approximation of the WCAG 2.x SC 2.3.1 general-flash and red-flash tests on a
 * downsampled, canvas-only, virtual-clock capture. It is not the Harding FPA / Ofcom test, it does
 * not model a physical display, viewing distance or the DOM overlay, and no person or accredited
 * tool has certified anything. The criterion wording used here is RECALLED, NOT RE-FETCHED (the
 * w3.org host was refused by the session proxy on 2026-12-18): treat every threshold as UNVERIFIED
 * until a human re-reads https://www.w3.org/TR/WCAG22/ (SC 2.3.1, "general flash and red flash
 * thresholds") and records the date.
 *
 * Thresholds implemented (recalled, unverified):
 *  - A general flash is a pair of opposing changes in relative luminance of 10% or more of the maximum
 *    relative luminance (0..1) where the darker state's relative luminance is below 0.80.
 *  - A red flash is a pair of opposing transitions involving a saturated red; saturated red is
 *    R/(R+G+B) >= 0.8, and the change in (R-G-B)*320 (negatives set to 0) is > 20. (Here R,G,B are the
 *    gamma-encoded 0..1 values; the exact encoding the criterion intends is part of what is unverified.)
 *  - Content passes if there are no more than three general flashes and no more than three red flashes in
 *    any one second, OR the combined flashing area is no more than 25% of any 341x256 px rectangle on a
 *    1024x768 view (the Understanding document's 0.006 steradian approximation). This tool maps that
 *    window onto the frame as 1/3 x 1/3 of the viewport. It also reports the whole frame, the
 *    conservative reading for a handheld phone where the whole screen is about one 10 degree field.
 *
 * Method (approximation of the above, stated so nobody over-reads it):
 *  - Per pixel of a box-filtered grid, relative luminance (Rec.709 weights on linearised sRGB) is tracked
 *    through time; a "transition" is a swing of >= 0.10 from the last extremum (zig-zag filter), counted
 *    only if the darker end is < 0.80. A flash is two opposing transitions; flashes in a 1 s window =
 *    floor(transitions / 2) (standard reading) and max(0, transitions - 1) (conservative reading).
 *  - For every 1 s sliding window the flashed area is the largest fraction of any (1/3 x 1/3 of frame)
 *    window that has >= k flashes; the "area-qualified flash rate" is the largest k whose area >= 25%.
 *    The general (or red) test is reported EXCEEDS when that rate is > 3.
 *
 * The self-test runs known-bad strobe fixtures (must be flagged) and known-safe fixtures (must pass); the
 * process exits 1 if any control is mis-classified, so a broken analyser cannot report "safe".
 */
import { launchGuarded } from "./net-guard.ts";
import { createServer } from "node:http";
import { mkdirSync, writeFileSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { dirname, extname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

// ---------------------------------------------------------------------------------------------
// Analyser (pure; no browser)
// ---------------------------------------------------------------------------------------------

export interface FrameSeq { w: number; h: number; fps: number; frames: Uint8ClampedArray[] }

export interface AnalyseOpts {
  lumThreshold?: number;   // 0.10
  darkerBelow?: number;    // 0.80
  areaFraction?: number;   // 0.25
  maxPerSecond?: number;   // 3
  winFracX?: number;       // 341/1024
  winFracY?: number;       // 256/768
  redThreshold?: number;   // 20
  redSaturation?: number;  // 0.8
  kMax?: number;           // highest flash rate probed
}

const D: Required<AnalyseOpts> = {
  lumThreshold: 0.10, darkerBelow: 0.80, areaFraction: 0.25, maxPerSecond: 3,
  winFracX: 341 / 1024, winFracY: 256 / 768, redThreshold: 20, redSaturation: 0.8, kMax: 10,
};

const LIN = (() => {
  const t = new Float32Array(256);
  for (let i = 0; i < 256; i++) { const c = i / 255; t[i] = c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); }
  return t;
})();

/** Relative luminance 0..1 of an sRGB pixel. */
export function relLum(r: number, g: number, b: number): number {
  return 0.2126 * LIN[r & 255]! + 0.7152 * LIN[g & 255]! + 0.0722 * LIN[b & 255]!;
}

/** The recalled red metric: 0 unless saturated red (R/(R+G+B) >= 0.8); then max(0,(R-G-B))*320 on 0..1 values. */
export function redMetric(r: number, g: number, b: number, sat = D.redSaturation): number {
  const s = r + g + b;
  if (s <= 0 || r / s < sat) return 0;
  const v = (r - g - b) / 255;
  return v > 0 ? v * 320 : 0;
}

/** Zig-zag transition detector over a per-pixel time series. Returns per-frame flag arrays (1 = a transition was confirmed at that frame). */
function transitions(series: Float32Array[], n: number, thr: number, darkerBelow: number | null): Uint8Array[] {
  const T = series.length;
  const out: Uint8Array[] = [];
  const ext = new Float32Array(n);
  const dir = new Int8Array(n);
  for (let t = 0; t < T; t++) {
    const flags = new Uint8Array(n);
    const row = series[t]!;
    if (t === 0) { ext.set(row); out.push(flags); continue; }
    for (let p = 0; p < n; p++) {
      const v = row[p]!, e = ext[p]!, d = dir[p]!;
      if (d === 0) {
        if (v - e >= thr) { if (darkerBelow === null || Math.min(e, v) < darkerBelow) flags[p] = 1; dir[p] = 1; ext[p] = v; }
        else if (e - v >= thr) { if (darkerBelow === null || Math.min(e, v) < darkerBelow) flags[p] = 1; dir[p] = -1; ext[p] = v; }
      } else if (d === 1) {
        if (v > e) ext[p] = v;
        else if (e - v >= thr) { if (darkerBelow === null || Math.min(e, v) < darkerBelow) flags[p] = 1; dir[p] = -1; ext[p] = v; }
      } else {
        if (v < e) ext[p] = v;
        else if (v - e >= thr) { if (darkerBelow === null || Math.min(e, v) < darkerBelow) flags[p] = 1; dir[p] = 1; ext[p] = v; }
      }
    }
    out.push(flags);
  }
  return out;
}

interface TestResult {
  peakFlashesPerSecondAnyPixel: number;
  peakFlashesPerSecondAnyPixelConservative: number;
  areaQualifiedFlashesPerSecond: number;
  areaQualifiedFlashesPerSecondConservative: number;
  /** Largest fraction of any (1/3 x 1/3) window that flashes at least once in some 1 s window. */
  maxFlashedAreaWindow: number;
  /** Largest fraction of the WHOLE frame that flashes at least once in some 1 s window. */
  maxFlashedAreaWholeFrame: number;
  /** Largest fraction of the whole frame with >= 4 flashes (exceeding frequency) in some 1 s window. */
  maxAreaAboveThreeWholeFrame: number;
  /** Area-qualified rate using the whole frame as the window (phone, conservative). */
  areaQualifiedFlashesPerSecondWholeFrame: number;
  verdict: "BELOW_THRESHOLD" | "EXCEEDS_THRESHOLD";
  verdictConservative: "BELOW_THRESHOLD" | "EXCEEDS_THRESHOLD";
  verdictWholeFrame: "BELOW_THRESHOLD" | "EXCEEDS_THRESHOLD";
  note: string;
}

function evaluate(flags: Uint8Array[], w: number, h: number, fps: number, o: Required<AnalyseOpts>): TestResult {
  const T = flags.length, n = w * h;
  const win = Math.max(1, Math.round(fps));
  const wx = Math.max(1, Math.round(w * o.winFracX)), wy = Math.max(1, Math.round(h * o.winFracY));
  const counts = new Int16Array(n);
  let peak = 0, peakCons = 0;
  const K = o.kMax;
  const bestWin = new Float64Array(K + 1), bestWhole = new Float64Array(K + 1);
  const bestWinCons = new Float64Array(K + 1);
  const integ = new Int32Array((w + 1) * (h + 1));
  const areaFor = (cnt: Int16Array, k: number, cons: boolean, wholeFrame: boolean): number => {
    // mask: flashes >= k
    let any = 0;
    for (let p = 0; p < n; p++) { const c = cnt[p]!; const f = cons ? (c > 0 ? c - 1 : 0) : (c >> 1); if (f >= k) any++; }
    if (any === 0) return 0;
    if (wholeFrame) return any / n;
    for (let y = 0; y < h; y++) {
      let rs = 0;
      for (let x = 0; x < w; x++) {
        const c = cnt[y * w + x]!; const f = cons ? (c > 0 ? c - 1 : 0) : (c >> 1);
        rs += f >= k ? 1 : 0;
        integ[(y + 1) * (w + 1) + (x + 1)] = integ[y * (w + 1) + (x + 1)]! + rs;
      }
    }
    let best = 0;
    const X = Math.max(1, w - wx + 1), Y = Math.max(1, h - wy + 1);
    for (let y = 0; y < Y; y++) for (let x = 0; x < X; x++) {
      const x1 = Math.min(w, x + wx), y1 = Math.min(h, y + wy);
      const s = integ[y1 * (w + 1) + x1]! - integ[y * (w + 1) + x1]! - integ[y1 * (w + 1) + x]! + integ[y * (w + 1) + x]!;
      if (s > best) best = s;
    }
    return best / (wx * wy);
  };
  const consBestWhole = new Float64Array(K + 1);
  for (let t = 0; t < T; t++) {
    const f = flags[t]!;
    for (let p = 0; p < n; p++) counts[p] = (counts[p]! + f[p]!) as number;
    if (t >= win) { const old = flags[t - win]!; for (let p = 0; p < n; p++) counts[p] = (counts[p]! - old[p]!) as number; }
    if (t < win - 1 && t !== T - 1) continue;
    let any = false;
    for (let p = 0; p < n; p++) {
      const c = counts[p]!;
      if (c > 0) any = true;
      if ((c >> 1) > peak) peak = c >> 1;
      if (c - 1 > peakCons) peakCons = c - 1;
    }
    if (!any) continue;
    for (let k = 1; k <= K; k++) {
      const a = areaFor(counts, k, false, false); if (a > bestWin[k]!) bestWin[k] = a;
      const aw = areaFor(counts, k, false, true); if (aw > bestWhole[k]!) bestWhole[k] = aw;
      const ac = areaFor(counts, k, true, false); if (ac > bestWinCons[k]!) bestWinCons[k] = ac;
      const acw = areaFor(counts, k, true, true); if (acw > consBestWhole[k]!) consBestWhole[k] = acw;
      if (a === 0 && aw === 0 && ac === 0) break;
    }
  }
  const qual = (arr: Float64Array): number => { let q = 0; for (let k = 1; k <= K; k++) if (arr[k]! > o.areaFraction) q = k; return q; };
  const aq = qual(bestWin), aqc = qual(bestWinCons), aqw = qual(bestWhole);
  const ex = (q: number): "BELOW_THRESHOLD" | "EXCEEDS_THRESHOLD" => (q > o.maxPerSecond ? "EXCEEDS_THRESHOLD" : "BELOW_THRESHOLD");
  return {
    peakFlashesPerSecondAnyPixel: peak,
    peakFlashesPerSecondAnyPixelConservative: Math.max(0, peakCons),
    areaQualifiedFlashesPerSecond: aq,
    areaQualifiedFlashesPerSecondConservative: aqc,
    maxFlashedAreaWindow: round(bestWin[1] ?? 0),
    maxFlashedAreaWholeFrame: round(bestWhole[1] ?? 0),
    maxAreaAboveThreeWholeFrame: round(bestWhole[o.maxPerSecond + 1] ?? 0),
    areaQualifiedFlashesPerSecondWholeFrame: aqw,
    verdict: ex(aq), verdictConservative: ex(aqc), verdictWholeFrame: ex(aqw),
    note: "flashes counted as floor(transitions/2); conservative = transitions-1; area window = 1/3 x 1/3 of frame; whole-frame variant treats the entire frame as one field",
  };
}

const round = (v: number): number => Math.round(v * 10000) / 10000;

export interface Analysis {
  frames: number; seconds: number; grid: string; fps: number;
  luminance: { meanMin: number; meanMax: number; meanStepMax: number; pixelStepP50Max: number; pixelStepP95Max: number; pixelStepMax: number; meanSwingsOver0_02: number; meanSwingsPerSecondMax: number };
  general: TestResult;
  red: TestResult;
}

export function analyse(seq: FrameSeq, opts: AnalyseOpts = {}): Analysis {
  const o = { ...D, ...opts };
  const n = seq.w * seq.h, T = seq.frames.length;
  const lum: Float32Array[] = [], red: Float32Array[] = [];
  let meanMin = 1, meanMax = 0, meanStepMax = 0, prevMean = -1, p50Max = 0, p95Max = 0, stepMax = 0;
  let prev: Float32Array | null = null;
  const stepBuf = new Float32Array(n);
  for (let t = 0; t < T; t++) {
    const f = seq.frames[t]!;
    const L = new Float32Array(n), R = new Float32Array(n);
    let sum = 0;
    for (let p = 0, i = 0; p < n; p++, i += 4) {
      const r = f[i]!, g = f[i + 1]!, b = f[i + 2]!;
      const l = relLum(r, g, b);
      L[p] = l; sum += l; R[p] = redMetric(r, g, b, o.redSaturation);
    }
    const mean = sum / n;
    if (mean < meanMin) meanMin = mean; if (mean > meanMax) meanMax = mean;
    if (prevMean >= 0 && Math.abs(mean - prevMean) > meanStepMax) meanStepMax = Math.abs(mean - prevMean);
    prevMean = mean;
    if (prev) {
      for (let p = 0; p < n; p++) stepBuf[p] = Math.abs(L[p]! - prev[p]!);
      const sorted = Float32Array.from(stepBuf).sort();
      const p50 = sorted[Math.floor(n * 0.5)]!, p95 = sorted[Math.floor(n * 0.95)]!, mx = sorted[n - 1]!;
      if (p50 > p50Max) p50Max = p50; if (p95 > p95Max) p95Max = p95; if (mx > stepMax) stepMax = mx;
    }
    prev = L;
    lum.push(L); red.push(R);
  }
  // Whole-frame mean luminance swings of >= 0.02 (evidence that an effect really fired, and how often per second).
  const meanSeries = lum.map((L) => { const a = new Float32Array(1); let s = 0; for (let p = 0; p < n; p++) s += L[p]!; a[0] = s / n; return a; });
  const mt = transitions(meanSeries, 1, 0.02, null);
  const swingFrames: number[] = []; mt.forEach((f, t) => { if (f[0]) swingFrames.push(t); });
  let swingsPerSecMax = 0; const winF = Math.max(1, Math.round(seq.fps));
  for (let i = 0; i < swingFrames.length; i++) { let c = 0; for (let j = i; j < swingFrames.length && swingFrames[j]! - swingFrames[i]! < winF; j++) c++; if (c > swingsPerSecMax) swingsPerSecMax = c; }
  const gf = transitions(lum, n, o.lumThreshold, o.darkerBelow);
  const rf = transitions(red, n, o.redThreshold, null);
  return {
    frames: T, seconds: round(T / seq.fps), grid: `${seq.w}x${seq.h}`, fps: seq.fps,
    luminance: { meanMin: round(meanMin), meanMax: round(meanMax), meanStepMax: round(meanStepMax), pixelStepP50Max: round(p50Max), pixelStepP95Max: round(p95Max), pixelStepMax: round(stepMax), meanSwingsOver0_02: swingFrames.length, meanSwingsPerSecondMax: swingsPerSecMax },
    general: evaluate(gf, seq.w, seq.h, seq.fps, o),
    red: evaluate(rf, seq.w, seq.h, seq.fps, o),
  };
}

// ---------------------------------------------------------------------------------------------
// Fixtures (positive and negative controls)
// ---------------------------------------------------------------------------------------------

type Rgb = [number, number, number];
interface Fixture { id: string; description: string; expect: { general: "BELOW_THRESHOLD" | "EXCEEDS_THRESHOLD"; red: "BELOW_THRESHOLD" | "EXCEEDS_THRESHOLD" }; seq: FrameSeq }

function fixture(id: string, description: string, expect: Fixture["expect"], fn: (t: number, x: number, y: number, w: number, h: number) => Rgb, seconds = 3, fps = 60): Fixture {
  const w = 48, h = 36, frames: Uint8ClampedArray[] = [];
  for (let t = 0; t < seconds * fps; t++) {
    const f = new Uint8ClampedArray(w * h * 4);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const [r, g, b] = fn(t / fps, x, y, w, h); const i = (y * w + x) * 4;
      f[i] = r; f[i + 1] = g; f[i + 2] = b; f[i + 3] = 255;
    }
    frames.push(f);
  }
  return { id, description, expect, seq: { w, h, fps, frames } };
}
const sq = (t: number, hz: number): boolean => Math.floor(t * hz * 2) % 2 === 0; // square wave, `hz` flashes per second
const grey = (v: number): Rgb => [v, v, v];

export function fixtures(): Fixture[] {
  const B: Fixture["expect"] = { general: "EXCEEDS_THRESHOLD", red: "BELOW_THRESHOLD" };
  const S: Fixture["expect"] = { general: "BELOW_THRESHOLD", red: "BELOW_THRESHOLD" };
  return [
    fixture("BAD-white-black-6hz-fullscreen", "NEGATIVE CONTROL (must be flagged): full-screen black/white square wave, 6 flashes per second", B, (t) => (sq(t, 6) ? grey(255) : grey(0))),
    fixture("BAD-grey-6hz-fullscreen", "NEGATIVE CONTROL (must be flagged): full-screen dark/mid grey, 6 flashes per second (dark state below 0.80, swing about 0.2)", B, (t) => (sq(t, 6) ? grey(150) : grey(30))),
    fixture("BAD-red-black-6hz-fullscreen", "NEGATIVE CONTROL (must be flagged on red): full-screen saturated red/black, 6 per second", { general: "EXCEEDS_THRESHOLD", red: "EXCEEDS_THRESHOLD" }, (t) => (sq(t, 6) ? [255, 0, 0] : [0, 0, 0])),
    fixture("BAD-white-black-4hz-halfscreen", "NEGATIVE CONTROL: left half of the screen strobes at 4 per second (area 50%)", B, (t, x, _y, w) => (x < w / 2 && sq(t, 4) ? grey(255) : grey(0))),
    fixture("SAFE-static-night", "POSITIVE CONTROL (must pass): static dark scene", S, () => grey(20)),
    fixture("SAFE-slow-fade-0.5hz", "POSITIVE CONTROL (must pass): full-screen sinusoidal fade, 0.5 per second, swing 0.5", S, (t) => grey(Math.round(127 + 127 * Math.sin(2 * Math.PI * 0.5 * t)))),
    fixture("SAFE-small-strobe-6hz", "POSITIVE CONTROL (must pass by area): a 6x5 cell patch strobes at 6 per second (about 9% of a 1/3 window)", S, (t, x, y) => (x < 6 && y < 5 && sq(t, 6) ? grey(255) : grey(0))),
    fixture("SAFE-low-amplitude-8hz", "POSITIVE CONTROL (must pass by magnitude): full-screen luminance swing below 10% at 8 per second", S, (t) => (sq(t, 8) ? grey(135) : grey(110))),
    fixture("SAFE-bright-both-states", "POSITIVE CONTROL (must pass by the 0.80 rule): both states above relative luminance 0.80", S, (t) => (sq(t, 6) ? grey(255) : grey(236))),
    fixture("SAFE-red-slow-pulse", "POSITIVE CONTROL: saturated-red edge vignette pulsing at 0.7 per second", S, (t) => { const a = 0.5 + 0.5 * Math.sin(2 * Math.PI * 0.7 * t); return [Math.round(60 + 120 * a), 0, 0]; }),
    fixture("FREQ-white-black-2hz-fullscreen", "DOCUMENTS THE RULE (expected BELOW by frequency): full-screen black/white at 2 flashes per second is within the 3-per-second allowance even though every pixel swings 100%; this is the DEF-25 cadence class (about 1.77 Hz) and shows why the owner's directive (remove abrupt high-intensity full-screen flashes) is stricter than the numeric test", S, (t) => (sq(t, 2) ? grey(255) : grey(0))),
  ];
}

export function selfTest(): { ok: boolean; rows: Record<string, unknown>[] } {
  const rows: Record<string, unknown>[] = []; let ok = true;
  for (const f of fixtures()) {
    const a = analyse(f.seq);
    const got = { general: a.general.verdict, red: a.red.verdict };
    const pass = got.general === f.expect.general && got.red === f.expect.red;
    if (!pass) ok = false;
    rows.push({ id: f.id, description: f.description, expected: f.expect, got, pass, generalAreaQualifiedPerSecond: a.general.areaQualifiedFlashesPerSecond, redAreaQualifiedPerSecond: a.red.areaQualifiedFlashesPerSecond, peakFlashesPerSecondAnyPixel: a.general.peakFlashesPerSecondAnyPixel, maxFlashedAreaWindow: a.general.maxFlashedAreaWindow });
  }
  // Mutation check: with the luminance threshold made unreachable the known-bad strobe must stop being flagged,
  // proving the controls exercise the detection logic rather than passing trivially.
  const bad = fixtures()[0]!;
  const broken = analyse(bad.seq, { lumThreshold: 5 }).general.verdict;
  const mutationOk = broken === "BELOW_THRESHOLD";
  if (!mutationOk) ok = false;
  rows.push({ id: "MUTATION-detector-disabled", description: "Known-bad strobe analysed with an unreachable luminance threshold must NOT be flagged (detector really is what flags it)", expected: { general: "BELOW_THRESHOLD" }, got: { general: broken, red: "n/a" }, pass: mutationOk, generalAreaQualifiedPerSecond: 0, redAreaQualifiedPerSecond: 0, peakFlashesPerSecondAnyPixel: 0, maxFlashedAreaWindow: 0 });
  return { ok, rows };
}

// ---------------------------------------------------------------------------------------------
// Capture driver (Playwright / Chromium, virtual clock)
// ---------------------------------------------------------------------------------------------

interface Scenario {
  id: string; description: string; teleport: [number, number]; epoch: number; startMs: number; frames: number;
  viewport: { w: number; h: number; dpr: number };
  /** JS run in the page after warm-up and before capture; `vt()` returns virtual ms. */
  setup?: string;
  /** JS run before every captured frame; `i` is the frame index. */
  each?: string;
  /** Also record the canvas transform translation each frame (screen shake). */
  recordTransform?: boolean;
}

// Epoch values (ms) chosen so that Date.now() at virtual t=0 puts the hash-gated 5-minute rain window at
// "heavy" for the biome for at least 90 s and the 7-minute day cycle just before midnight (night veil near
// its maximum). Found by tools/safety-flash-analyse.ts --find-epochs reasoning replicated in the doc.
const EPOCH_NIGHT_HILLS = 1766008840000;
const EPOCH_NIGHT_CITY = 1766005900000;
const EPOCH_NOON_HILLS = 1766005270000;
const PHONE = { w: 390, h: 844, dpr: 2 };
const DESK = { w: 1024, h: 768, dpr: 1 };

const SCENARIOS: Scenario[] = [
  { id: "storm-night-hills-desktop", description: "Heavy rain at night over the hills (95,245), 1024x768. Lightning slot 3 (12.6 s to 16.8 s virtual) is inside the capture.", teleport: [95, 245], epoch: EPOCH_NIGHT_HILLS, startMs: 11000, frames: 540, viewport: DESK },
  { id: "storm-night-hills-phone", description: "Same storm, 390x844 at DPR 2 (phone portrait).", teleport: [95, 245], epoch: EPOCH_NIGHT_HILLS, startMs: 11000, frames: 540, viewport: PHONE },
  { id: "storm-night-city-desktop", description: "Heavy rain at night in Ironvale (193,199), 1024x768.", teleport: [193, 199], epoch: EPOCH_NIGHT_CITY, startMs: 11000, frames: 540, viewport: DESK },
  { id: "storm-noon-hills-desktop", description: "Heavy rain at noon over the hills, 1024x768 (brighter base: smaller luminance step).", teleport: [95, 245], epoch: EPOCH_NOON_HILLS, startMs: 11000, frames: 540, viewport: DESK },
  { id: "hurt-single-night-hills", description: "One player hit (red edge vignette) at night, no storm gate relied on; 1024x768.", teleport: [95, 245], epoch: EPOCH_NIGHT_HILLS, startMs: 2000, frames: 180, viewport: DESK, setup: "window.__varath.game.hurtFlash = vt();" },
  { id: "hurt-every-tick-night-hills", description: "Worst realistic red flashing: a hit on every 600 ms game tick for 6 s (1.67 Hz), 1024x768.", teleport: [95, 245], epoch: EPOCH_NIGHT_HILLS, startMs: 2000, frames: 360, viewport: DESK, each: "if (i % 36 === 0) window.__varath.game.hurtFlash = vt();" },
  { id: "lowhp-pulse-night-hills", description: "Player at 20% HP: the steady danger pulse (sin(now/220)), 1024x768.", teleport: [95, 245], epoch: EPOCH_NIGHT_HILLS, startMs: 2000, frames: 300, viewport: DESK, setup: "const p = window.__varath.bridge.state.player; p.hp = Math.max(1, Math.floor(p.maxHp * 0.2));" },
  { id: "shake-boss-kill", description: "Boss-kill screen shake (mag 6, 440 ms) recorded as canvas translation; no flash analysis relevance.", teleport: [95, 245], epoch: EPOCH_NIGHT_HILLS, startMs: 2000, frames: 60, viewport: DESK, recordTransform: true, setup: "window.__varath.game.shake = { born: vt(), mag: 6, dur: 440 };" },
  { id: "shake-player-died", description: "Player-death screen shake (mag 9, 500 ms) recorded as canvas translation.", teleport: [95, 245], epoch: EPOCH_NIGHT_HILLS, startMs: 2000, frames: 60, viewport: DESK, recordTransform: true, setup: "window.__varath.game.shake = { born: vt(), mag: 9, dur: 500 };" },
];

const VCLOCK = (epoch: number): string => `(() => {
  const q = []; let vt = ${0};
  window.requestAnimationFrame = (cb) => { q.push(cb); return q.length; };
  window.cancelAnimationFrame = () => {};
  performance.now = () => vt;
  Date.now = () => ${epoch} + vt;
  window.__vt = { step(ms) { vt += ms; const cbs = q.splice(0); for (const c of cbs) { try { c(vt); } catch (e) { console.error('frame error', String(e)); } } }, now() { return vt; } };
  window.__tf = [];
  const st = CanvasRenderingContext2D.prototype.setTransform;
  CanvasRenderingContext2D.prototype.setTransform = function (...a) { if (a.length === 6 && this.canvas && this.canvas.id === 'game') window.__tf.push([a[4], a[5]]); return st.apply(this, a); };
})();`;

/** Page-side: step one frame, box-filter the canvas into a gw x gh RGB grid, append to a buffer. */
const PAGE_CAPTURE = `((n, dt, gw, gh, eachSrc, recordTransform) => {
  const vt = () => window.__vt.now();
  const each = eachSrc ? new Function('i', 'vt', eachSrc) : null;
  const cv = document.getElementById('game');
  const g = cv.getContext('2d');
  const W = cv.width, H = cv.height;
  const out = new Uint8Array(n * gw * gh * 4);
  const tf = [];
  const sums = new Float32Array(gw * gh * 3), cnt = new Float32Array(gw * gh);
  for (let i = 0; i < n; i++) {
    if (each) each(i, vt);
    window.__tf.length = 0;
    window.__vt.step(dt);
    if (recordTransform) tf.push(window.__tf.length ? window.__tf[0] : [0, 0]);
    const d = g.getImageData(0, 0, W, H).data;
    sums.fill(0); cnt.fill(0);
    for (let y = 0; y < H; y++) { const gy = Math.min(gh - 1, Math.floor(y * gh / H)); for (let x = 0; x < W; x++) { const gx = Math.min(gw - 1, Math.floor(x * gw / W)); const c = gy * gw + gx, k = (y * W + x) * 4; sums[c * 3] += d[k]; sums[c * 3 + 1] += d[k + 1]; sums[c * 3 + 2] += d[k + 2]; cnt[c]++; } }
    const base = i * gw * gh * 4;
    for (let c = 0; c < gw * gh; c++) { const m = cnt[c] || 1; out[base + c * 4] = Math.round(sums[c * 3] / m); out[base + c * 4 + 1] = Math.round(sums[c * 3 + 1] / m); out[base + c * 4 + 2] = Math.round(sums[c * 3 + 2] / m); out[base + c * 4 + 3] = 255; }
  }
  window.__capBuf = out; window.__capTf = tf;
  return { bytes: out.length, tf };
})`;

const TYPES: Record<string, string> = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".webmanifest": "application/manifest+json" };

async function capture(dist: string, label: string, ids: string[], out: string, stormStart: number | null, stormFrames: number | null): Promise<void> {
  const { chromium } = await import("playwright");
  const server = createServer(async (q, r) => {
    let p = new URL(q.url ?? "/", "http://x").pathname; if (p.endsWith("/")) p += "index.html";
    try { const b = await readFile(join(dist, p)); r.writeHead(200, { "content-type": TYPES[extname(p)] ?? "application/octet-stream" }); r.end(b); } catch { r.writeHead(404); r.end("nf"); }
  });
  await new Promise<void>((res) => server.listen(0, res));
  const port = (server.address() as { port: number }).port;
  const browser = await launchGuarded(chromium, { executablePath: process.env["PW_CHROME"] ?? "/opt/pw-browsers/chromium" });
  const results: Record<string, unknown>[] = [];
  for (const base of SCENARIOS.filter((s) => ids.length === 0 || ids.includes(s.id))) {
    const sc: Scenario = base.id.startsWith("storm-") ? { ...base, startMs: stormStart ?? base.startMs, frames: stormFrames ?? base.frames } : base;
    const t0 = Date.now();
    const ctx = await browser.newContext({ viewport: { width: sc.viewport.w, height: sc.viewport.h }, deviceScaleFactor: sc.viewport.dpr });
    await ctx.addInitScript(VCLOCK(sc.epoch));
    await ctx.addInitScript(`try { localStorage.setItem('varath-perf','0'); localStorage.setItem('varath-brightness','1'); } catch (e) {}`);
    const page = await ctx.newPage();
    const errs: string[] = [];
    page.on("pageerror", (e) => errs.push(e.message.slice(0, 200)));
    await page.goto(`http://127.0.0.1:${port}/?test=1`, { waitUntil: "load" });
    await page.waitForFunction("!!window.__varath", null, { timeout: 30_000 });
    await page.evaluate(([x, y]) => (window as never as { __varath: { teleport(a: number, b: number): void } }).__varath.teleport(x as number, y as number), sc.teleport);
    // Warm up on the virtual clock in coarse steps (the loop clamps its own dt), then a fine pass before capture.
    await page.evaluate(([startMs]) => { const v = (window as never as { __vt: { step(m: number): void; now(): number } }).__vt; while (v.now() < (startMs as number) - 1000) v.step(50); while (v.now() < (startMs as number)) v.step(1000 / 60); }, [sc.startMs]);
    if (sc.setup) await page.evaluate(`(() => { const vt = () => window.__vt.now(); ${sc.setup} })()`);
    const gw = 128, aspect = sc.viewport.h / sc.viewport.w, gh = Math.max(16, Math.round(gw * aspect));
    const res = await page.evaluate(`${PAGE_CAPTURE}(${sc.frames}, ${1000 / 60}, ${gw}, ${gh}, ${JSON.stringify(sc.each ?? "")}, ${sc.recordTransform ? "true" : "false"})`) as { bytes: number; tf: number[][] };
    // Pull the buffer out in chunks (base64) to stay under CDP message limits.
    const frameBytes = gw * gh * 4, chunk = 60, frames: Uint8ClampedArray[] = [];
    for (let s = 0; s < sc.frames; s += chunk) {
      const e = Math.min(sc.frames, s + chunk);
      const b64 = await page.evaluate(`(() => { const a = window.__capBuf.subarray(${s * frameBytes}, ${e * frameBytes}); let s = ''; for (let i = 0; i < a.length; i += 8192) s += String.fromCharCode.apply(null, a.subarray(i, i + 8192)); return btoa(s); })()`) as string;
      const buf = Buffer.from(b64, "base64");
      for (let f = 0; f < e - s; f++) frames.push(new Uint8ClampedArray(buf.buffer, buf.byteOffset + f * frameBytes, frameBytes).slice());
    }
    const seq: FrameSeq = { w: gw, h: gh, fps: 60, frames };
    const a = analyse(seq);
    const row: Record<string, unknown> = { id: sc.id, startMsUsed: sc.startMs, framesUsed: sc.frames, description: sc.description, viewport: sc.viewport, epochAtT0: sc.epoch, startMs: sc.startMs, analysis: a, pageErrors: errs, wallSeconds: Math.round((Date.now() - t0) / 100) / 10 };
    if (sc.recordTransform) row["shake"] = shakeStats(res.tf, sc.viewport.dpr);
    results.push(row);
    console.log(`${sc.id}: general ${a.general.verdict} (area-qualified ${a.general.areaQualifiedFlashesPerSecond}/s, peak any pixel ${a.general.peakFlashesPerSecondAnyPixel}/s, flashed area ${a.general.maxFlashedAreaWindow}); red ${a.red.verdict} (${a.red.areaQualifiedFlashesPerSecond}/s); mean lum ${a.luminance.meanMin}..${a.luminance.meanMax}, max median step ${a.luminance.pixelStepP50Max}`);
    await ctx.close();
  }
  await browser.close(); server.close();
  const doc = {
    tool: "tools/safety-flash-analyse.ts", label, dist, generated: new Date().toISOString(),
    disclaimer: "AUTOMATED ANALYSIS IS NOT CERTIFIED PHOTOSENSITIVITY COMPLIANCE. Screening approximation of WCAG 2.x SC 2.3.1 on a downsampled, canvas-only, virtual-clock capture (headless Chromium, software rendering). Thresholds recalled from memory and NOT re-fetched (w3.org refused by the session proxy, 2026-12-18): UNVERIFIED.",
    results,
  };
  mkdirSync(dirname(resolve(out)), { recursive: true });
  writeFileSync(out, JSON.stringify(doc, null, 1));
  console.log("wrote", out);
}

/** Screen-shake stats from per-frame canvas translation (device px): peak displacement in CSS px and dominant rate. */
function shakeStats(tf: number[][], dpr: number): Record<string, unknown> {
  const xs = tf.map((p) => p[0]!), ys = tf.map((p) => p[1]!);
  const mag = tf.map((p) => Math.hypot(p[0]!, p[1]!) / dpr);
  const peak = Math.max(0, ...mag);
  const zc = (a: number[]): number => { let c = 0; for (let i = 1; i < a.length; i++) if ((a[i - 1]! < 0 && a[i]! >= 0) || (a[i - 1]! > 0 && a[i]! <= 0)) c++; return c; };
  const active = tf.filter((p) => p[0] !== 0 || p[1] !== 0).length;
  const seconds = Math.max(1 / 60, active / 60);
  return { peakDisplacementCssPx: round(peak), activeFrames: active, activeSeconds: round(active / 60), zeroCrossingsPerSecondX: round(zc(xs) / 2 / seconds), zeroCrossingsPerSecondY: round(zc(ys) / 2 / seconds), note: "60 fps sampling aliases motion above 30 Hz; the analytic rates from the source (sin(age/18), cos(age/13)) are 8.8 Hz and 12.2 Hz" };
}

// ---------------------------------------------------------------------------------------------
// CLI
// ---------------------------------------------------------------------------------------------

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  const arg = (k: string, d = ""): string => { const i = args.indexOf(k); return i >= 0 ? (args[i + 1] ?? d) : d; };
  if (args.includes("--list")) { for (const s of SCENARIOS) console.log(s.id, "-", s.description); return; }
  if (args.includes("--self-test")) {
    const r = selfTest();
    for (const row of r.rows) console.log(`${row["pass"] ? "ok  " : "FAIL"} ${String(row["id"]).padEnd(36)} general=${(row["got"] as Record<string, string>)["general"]} red=${(row["got"] as Record<string, string>)["red"]} (area-qualified general ${row["generalAreaQualifiedPerSecond"]}/s, red ${row["redAreaQualifiedPerSecond"]}/s)`);
    const out = arg("--out", "");
    if (out) { mkdirSync(dirname(resolve(out)), { recursive: true }); writeFileSync(out, JSON.stringify({ tool: "tools/safety-flash-analyse.ts --self-test", generated: new Date().toISOString(), allControlsCorrect: r.ok, disclaimer: "Controls prove the analyser separates known-bad from known-safe synthetic strobes. They do not certify any game content.", rows: r.rows }, null, 1)); console.log("wrote", out); }
    console.log(r.ok ? "SELF-TEST OK: every positive and negative control classified as expected" : "SELF-TEST FAILED");
    process.exit(r.ok ? 0 : 1);
  }
  if (args.includes("--capture")) {
    const dist = arg("--dist", "dist"), label = arg("--label", "current"), out = arg("--out", `docs/v2/generated/safety/def25-${label}.json`);
    const ids = arg("--scenarios", "").split(",").filter(Boolean);
    const ss = arg("--storm-start-ms", ""), sf = arg("--storm-frames", "");
    await capture(dist, label, ids, out, ss ? Number(ss) : null, sf ? Number(sf) : null);
    return;
  }
  console.log("usage: --self-test [--out f] | --capture --dist <dir> --label <name> --out <f> [--scenarios a,b] | --list");
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  main().catch((e: unknown) => { console.error(e); process.exit(1); });
}
