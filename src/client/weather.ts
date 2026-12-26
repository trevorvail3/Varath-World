/**
 * src/client/weather.ts
 * ---------------------
 * C8.3 / C8.4 / C2.2 / DEF-27 S7: the weather clock, the per-biome table and the
 * lightning schedule. Pure and deterministic in the injected clock (no Date.now,
 * no DOM, no allocation per call beyond one shared scratch object), so a test
 * can replay any hour and two clients on the same clock see the same sky.
 *
 * Weather runs in 5-minute windows. Each window hashes (window index, biome seed)
 * to one state from that biome's table. Where two neighbouring windows are
 * incompatible (a storm into fog, snow into rain) the old state fades out first
 * and the new one fades in after, so an illegal blend is never on screen; where
 * they are compatible they cross-fade. Continuity is bounded (<= 0.1 per second).
 */
import type { Biome } from "./render.ts";

let clockOverride: number | null = null;
/** The shared world clock (ms): weather windows and the day cycle both read it, never Date.now() directly. Tests inject. */
export function worldClockMs(): number { return clockOverride ?? Date.now(); }
export function setWorldClockForTest(ms: number | null): void { clockOverride = ms; }

export const WEATHER_WINDOW_MS = 300_000;
const FADE_MS = 40_000; // total cross-fade at a window edge (half out, half in when incompatible)

export type WeatherKind = "clear" | "drizzle" | "rain" | "storm" | "fog" | "snow" | "ash";
const KINDS: WeatherKind[] = ["clear", "drizzle", "rain", "storm", "fog", "snow", "ash"];

/** Per-biome table: cumulative-weight list over one window hash. */
const TABLE: Record<Biome, Partial<Record<WeatherKind, number>>> = {
  city:      { clear: 62, drizzle: 14, rain: 14, storm: 5, fog: 5 },
  hills:     { clear: 52, drizzle: 14, rain: 14, storm: 6, fog: 14 },
  greyoak:   { clear: 44, drizzle: 14, rain: 14, storm: 6, fog: 22 },
  redrun:    { clear: 50, drizzle: 14, rain: 14, storm: 6, fog: 16 },
  farmland:  { clear: 60, drizzle: 14, rain: 14, storm: 6, fog: 6 },
  wild:      { clear: 46, drizzle: 14, rain: 14, storm: 6, fog: 20 },
  moor:      { clear: 38, drizzle: 14, rain: 14, storm: 6, fog: 28 },
  coast:     { clear: 46, drizzle: 14, rain: 16, storm: 8, fog: 16 },
  highland:  { clear: 50, drizzle: 10, rain: 10, storm: 4, snow: 26 },
  spine:     { clear: 30, snow: 70 },
  heartmoor: { clear: 40, fog: 60 },
  ashfen:    { clear: 40, ash: 60 },
  marrow:    { clear: 100 }, // underground: no sky
};

const SEED: Record<Biome, number> = {
  city: 0.13, hills: 0.41, greyoak: 0.67, redrun: 0.89, farmland: 0.23, wild: 0.53,
  moor: 0.71, coast: 0.31, highland: 0.97, spine: 0.19, heartmoor: 0.59, ashfen: 0.83, marrow: 0.05,
};

/** Which states may be on screen together (cross-faded). Everything else goes through clear. */
const BLEND_OK = new Set<string>([
  "clear|drizzle", "drizzle|rain", "rain|storm", "clear|fog", "clear|snow", "clear|ash", "clear|rain",
  "drizzle|fog", // a wet mist
]);
const legal = (a: WeatherKind, b: WeatherKind): boolean =>
  a === b || BLEND_OK.has(`${a}|${b}`) || BLEND_OK.has(`${b}|${a}`);

const fr = (v: number): number => v - Math.floor(v);
const hash = (win: number, seed: number): number => fr(Math.sin(win * 12.9898 + seed * 78.233) * 43758.5453);

/** The raw state for a window (no blending). */
export function windowState(biome: Biome, win: number): WeatherKind {
  const t = TABLE[biome];
  let total = 0;
  for (const k of KINDS) total += t[k] ?? 0;
  let r = hash(win, SEED[biome]) * total;
  for (const k of KINDS) { const w = t[k] ?? 0; if (r < w) return k; r -= w; }
  return "clear";
}

export interface Weather {
  rain: number;   // 0..1 rain intensity (drizzle .3, rain .65, storm 1)
  storm: number;  // 0..1 storm weight (lightning allowed above 0.6)
  fog: number;    // 0..1
  snow: number;   // 0..1
  ash: number;    // 0..1
}
const OUT: Weather = { rain: 0, storm: 0, fog: 0, snow: 0, ash: 0 };

function add(w: Weather, k: WeatherKind, amt: number): void {
  if (amt <= 0) return;
  switch (k) {
    case "drizzle": w.rain = Math.max(w.rain, 0.3 * amt); break;
    case "rain": w.rain = Math.max(w.rain, 0.65 * amt); break;
    case "storm": w.rain = Math.max(w.rain, 1 * amt); w.storm = Math.max(w.storm, amt); break;
    case "fog": w.fog = Math.max(w.fog, amt); break;
    case "snow": w.snow = Math.max(w.snow, amt); break;
    case "ash": w.ash = Math.max(w.ash, amt); break;
    default: break;
  }
}
const smooth = (x: number): number => { const t = Math.max(0, Math.min(1, x)); return t * t * (3 - 2 * t); };

/**
 * Weather in `biome` at clock time `clockMs` (the shared world clock; callers pass
 * `worldClockMs()`, tests pass any number). Returns a shared scratch object.
 */
export function weatherAt(biome: Biome, clockMs: number): Weather {
  OUT.rain = 0; OUT.storm = 0; OUT.fog = 0; OUT.snow = 0; OUT.ash = 0;
  const win = Math.floor(clockMs / WEATHER_WINDOW_MS);
  const into = clockMs - win * WEATHER_WINDOW_MS;
  const cur = windowState(biome, win);
  if (into >= FADE_MS) { add(OUT, cur, 1); return OUT; }
  const prev = windowState(biome, win - 1);
  const p = into / FADE_MS; // 0..1 across the fade
  if (legal(prev, cur)) { add(OUT, prev, 1 - smooth(p)); add(OUT, cur, smooth(p)); }
  else { add(OUT, prev, 1 - smooth(p * 2)); add(OUT, cur, smooth(p * 2 - 1)); } // out, then in
  return OUT;
}

/** The ids of every state currently non-zero in `w` (for tests and the legality check). */
export function activeKinds(w: Weather): WeatherKind[] {
  const o: WeatherKind[] = [];
  if (w.rain > 0 && w.storm > 0) o.push("storm");
  else if (w.rain > 0.5) o.push("rain");
  else if (w.rain > 0) o.push("drizzle");
  if (w.fog > 0) o.push("fog");
  if (w.snow > 0) o.push("snow");
  if (w.ash > 0) o.push("ash");
  return o;
}
/** True when no illegal pair (storm+fog, snow+rain, ash+rain, ...) is on screen at once. */
export function blendLegal(w: Weather): boolean {
  if (w.storm > 0 && (w.fog > 0 || w.snow > 0 || w.ash > 0)) return false;
  if (w.rain > 0 && (w.snow > 0 || w.ash > 0)) return false;
  if (w.fog > 0 && (w.snow > 0 || w.ash > 0)) return false;
  if (w.snow > 0 && w.ash > 0) return false;
  if (w.rain > 0.5 && w.fog > 0) return false; // rain proper or storm never with fog; drizzle may
  return true;
}

// --- Lightning (C2.2 / DEF-25) -------------------------------------------------
/** A strike slot every 4.2 s; at most one in ~7 slots fires, so a storm gives a flash group about every 30 s. */
export const BOLT_SLOT_MS = 4200;
const PULSE_UP_MS = 120, PULSE_DOWN_MS = 300, PULSE_GAP_MS = 380; // second pulse starts 380 ms after the first

export interface Bolt {
  /** Strike position as a fraction of the view (0..1). */
  x: number; y: number;
  /** Flash envelope now, 0..1 (peak <= 1; callers scale by their alpha cap). */
  level: number;
}
const BOLT: Bolt = { x: 0.5, y: 0.3, level: 0 };

/** Which slots fire (deterministic in the window and slot indices). */
export function boltFires(slot: number): boolean { return fr(slot * 3.3) > 0.86; }

function pulse(dt: number): number {
  if (dt < 0 || dt > PULSE_UP_MS + PULSE_DOWN_MS) return 0;
  if (dt < PULSE_UP_MS) return 0.5 - 0.5 * Math.cos((dt / PULSE_UP_MS) * Math.PI); // gradual rise (no step)
  return 0.5 + 0.5 * Math.cos(((dt - PULSE_UP_MS) / PULSE_DOWN_MS) * Math.PI);     // slow decay
}

/**
 * The lightning flash at `clockMs` for a storm of weight `storm` (0..1), or null.
 * Two pulses per strike (at 0 and +380 ms), so at most 2 flashes in any second;
 * strikes are at least one slot (4.2 s) apart. Position varies per strike.
 */
export function lightningAt(clockMs: number, storm: number): Bolt | null {
  if (storm < 0.6) return null;
  const slot = Math.floor(clockMs / BOLT_SLOT_MS);
  if (!boltFires(slot)) return null;
  const dt = clockMs - slot * BOLT_SLOT_MS - 400; // strike 400 ms into the slot
  const lv = Math.max(pulse(dt), pulse(dt - PULSE_GAP_MS) * 0.7);
  if (lv <= 0.001) return null;
  BOLT.x = 0.15 + 0.7 * fr(slot * 7.13);
  BOLT.y = 0.08 + 0.35 * fr(slot * 2.71);
  BOLT.level = lv * storm;
  return BOLT;
}
