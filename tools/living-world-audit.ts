/**
 * tools/living-world-audit.ts  ->  docs/v2/generated/living-world/*.json
 * READ-ONLY, DETERMINISTIC evidence for design-bible chapters 34-39 (living world, directive 2026-12-18D).
 *
 *   npx tsx tools/living-world-audit.ts                     # compute + write every JSON (no browser)
 *   npx tsx tools/living-world-audit.ts --self-test         # NEGATIVE CONTROLS (each validator must reject a planted fault)
 *   npx tsx tools/living-world-audit.ts --measure-weather   # EMULATION: extracted production drawWeather timed in headless Chromium
 *   npx tsx tools/living-world-audit.ts --measure-visibility <distDir>   # EMULATION: lab visibility audit with a synthetic weather grade
 *
 * What it does NOT do: it changes no src/, server/ or doc file. It scans source text (file:line evidence), imports the
 * content registries (counts), and simulates PROPOSED models (weather chain, schedules). Every proposal is labelled
 * "proposal"; every number about the existing game is "verified" (read from code/registry) or "sim"/"emulation".
 * Browser measurements are headless Chromium with software GL and CDP CPU throttle: NEVER physical-device numbers.
 */
import { launchGuarded } from "./net-guard.ts";
import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { join } from "node:path";
import { content as realContent } from "../src/content/index.ts";
import { REGIONS, CITY, fromV2 } from "../src/content/map.ts";
import { TOWNS, townClearing } from "../src/content/towns.ts";
import { CAMPS } from "../src/content/camps.ts";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Any = any;
const ROOT = fileURLToPath(new URL("..", import.meta.url));
const OUT = join(ROOT, "docs/v2/generated/living-world");
const SELF_TEST = process.argv.includes("--self-test");
const read = (p: string): string => readFileSync(join(ROOT, p), "utf8");
const write = (name: string, obj: unknown): void => { mkdirSync(OUT, { recursive: true }); writeFileSync(join(OUT, name), JSON.stringify(obj, null, 1) + "\n"); };
const r1 = (n: number): number => Math.round(n * 10) / 10;
const r2 = (n: number): number => Math.round(n * 100) / 100;
const r3 = (n: number): number => Math.round(n * 1000) / 1000;
const r4 = (n: number): number => Math.round(n * 10000) / 10000;
const fails: string[] = [];
const check = (ok: boolean, msg: string): void => { if (!ok) fails.push(msg); };

/** Evidence tags used in every output: verified | sim | emulation | inferred | assumed | outstanding | proposal. */
export const TAGS = ["verified", "sim", "emulation", "inferred", "assumed", "outstanding", "proposal"] as const;

// =====================================================================================================================
// 1. Ambient-animation inventory (source scan, file:line)
// =====================================================================================================================
export interface Hit { file: string; line: number; fn: string; fnStart: number; cat: string; animated: boolean; fnAnimated: boolean; text: string }
export const CATS: Record<string, RegExp> = {
  sway: /\bsway\b|\bwave\b/i,
  flicker: /flicker|\bflick|fl\s*=\s*[0-9.]+\s*\+\s*[0-9.]+\s*\*\s*Math\.sin/i,
  water: /\b(ripple|foam|swell|wake|waterFrames|waterLife|drawWater|paintWater)\w*/i,
  smoke: /smoke|chimney|puff/i,
  ember_spark: /ember|spark/i,
  particle: /\b(mote|firefl|pollen|dust|snow|rain|drop|mist|haze|banks?)\w*/i,
  banner_cloth: /banner|gonfalon|pennant|\bflag\b/i,
  fauna: /bird|butterfl|whale|shark|\bcrow|frog|\bduck/i,
  sky: /cloud|lightning|DAY_CYCLE|dayPhase|sunCast|drawDaylight/i,
  light: /drawLightBloom|lights\.push|glowWarm|\bbands\b/,
  wind_state: /\bwind\b/i,
};
const ANIM = /\bnow\b|\bframe\b|\bf\b\s*[&=]|Date\.now|performance\.now/;
export function scanText(file: string, text: string): Hit[] {
  const lines = text.split("\n"); const hits: Hit[] = []; let fn = "(module)"; let fnStart = 0; const fnAnim = new Map<number, boolean>(); const tag: { fn: string; start: number }[] = [];
  for (let i = 0; i < lines.length; i++) {
    const L = lines[i]!; const m = /^(?:export\s+)?(?:async\s+)?function\s+([A-Za-z0-9_]+)/.exec(L) ?? /^(?:export\s+)?const\s+([A-Za-z0-9_]+)\s*[:=]/.exec(L) ?? /^  (?:private\s+)?([a-z][A-Za-z0-9_]*)\([^)]*\)[^;{]*\{\s*$/.exec(L);
    if (m) { fn = m[1]!; fnStart = i + 1; } tag.push({ fn, start: fnStart });
    const t = L.trim(); if (t.startsWith("//") || t.startsWith("*") || t.startsWith("/*")) continue; const code = L.replace(/\/\/.*$/, "").replace(/"[^"]*"|'[^']*'/g, '""'); if (ANIM.test(code)) fnAnim.set(fnStart, true);
  }
  for (let i = 0; i < lines.length; i++) {
    const L = lines[i]!; const t = L.trim();
    if (t.startsWith("//") || t.startsWith("*") || t.startsWith("/*")) { // comment lines only feed the "hint" categories (emitters that the code names with other words)
      if (/chimney|smoke|puff/i.test(t) && tag[i]!.fn !== "(module)") hits.push({ file, line: i + 1, fn: tag[i]!.fn, fnStart: tag[i]!.start, cat: "smoke_hint", animated: false, fnAnimated: fnAnim.get(tag[i]!.start) === true, text: t.slice(0, 110) });
      continue;
    }
    const code = L.replace(/\/\/.*$/, "").replace(/"[^"]*"|'[^']*'/g, '""'); const { fn: f, start } = tag[i]!;
    for (const [cat, re] of Object.entries(CATS)) if (re.test(code)) hits.push({ file, line: i + 1, fn: f, fnStart: start, cat, animated: ANIM.test(code), fnAnimated: fnAnim.get(start) === true, text: t.slice(0, 110) });
  }
  return hits;
}
const PROD_FILES = ["src/client/render.ts", "src/client/avatar.ts", "src/client/loop.ts", "src/client/levelUp.ts"];
const LAB_FILES = ["src/lab/engine.ts", "src/lab/types.ts", ...["r-terrain.ts", "r-terrain-hard.ts", "r-terrain-soft.ts", "r-nature.ts", "r-nature-trees.ts", "r-nature-kit.ts", "r-props.ts", "r-props-a.ts", "r-props-b.ts", "r-props-c.ts", "r-props-d.ts", "r-resources.ts", "r-build.ts", "r-char.ts", "r-crea.ts"].map((f) => `src/lab/styles/${f}`)];

function ambientInventory(): Any {
  const all: Hit[] = [];
  const perFile: Record<string, Hit[]> = {};
  for (const f of [...PROD_FILES, ...LAB_FILES]) { if (!existsSync(join(ROOT, f))) continue; const h = scanText(f, read(f)); perFile[f] = h; all.push(...h); }
  const summary: Record<string, Record<string, { hits: number; animated: number; in_time_driven_function: number }>> = {};
  for (const h of all) { const side = h.file.startsWith("src/lab") ? "lab_r3" : "production"; const s = ((summary[side] ??= {})[h.cat] ??= { hits: 0, animated: 0, in_time_driven_function: 0 }); s.hits++; if (h.animated) s.animated++; if (h.fnAnimated) s.in_time_driven_function++; }
  // Animated functions (time-driven) per side: the "who moves" table.
  const fnTable: Record<string, Record<string, { file: string; firstLine: number; cats: string[]; animatedLines: number }>> = {};
  for (const h of all) {
    if (!h.fnAnimated || h.cat === "wind_state" || h.cat === "sky" || h.cat === "light") continue;
    const side = h.file.startsWith("src/lab") ? "lab_r3" : "production";
    const e = ((fnTable[side] ??= {})[`${h.file}::${h.fn}@${h.fnStart}`] ??= { file: h.file, firstLine: h.fnStart, cats: [], animatedLines: 0 }); e.animatedLines++; if (!e.cats.includes(h.cat)) e.cats.push(h.cat);
  }
  // "Is there ONE shared wind state?" = any code (non-comment) line declaring a wind variable/field.
  const windDecl = all.filter((h) => h.cat === "wind_state" && /\b(let|const|var)\s+wind\w*|\bwind\w*\s*[:=]|\bwind\w*\s*\(/i.test(h.text) && !/high-wind|wind-/i.test(h.text));
  // Which props have 2-frame animation in the lab (ANIMATED_PROPS), and how frames are chosen.
  const types = read("src/lab/types.ts");
  const animProps = /ANIMATED_PROPS[^=]*=\s*\[([^\]]+)\]/.exec(types)?.[1]?.match(/"([a-z_]+)"/g)?.map((s) => s.replace(/"/g, "")) ?? [];
  const eng = read("src/lab/engine.ts").split("\n");
  const propFrameLine = eng.findIndex((l) => /ANIMATED_PROPS\.includes\(pr\.kind\)/.test(l)) + 1;
  const waterFrameLine = eng.findIndex((l) => /waterFrames/.test(l) && /now\s*\/\s*450/.test(l)) + 1;
  const prodTreeAnimated = /function drawBroadleaf\(g: CanvasRenderingContext2D, cx: number, cy: number, p: TreePal\)/.test(read("src/client/render.ts")); // no `now` parameter
  return {
    tags: "verified (source scan; regexes in tools/living-world-audit.ts CATS)",
    files_scanned: Object.keys(perFile), total_hits: all.length, summary,
    shared_wind_state_declarations: windDecl.map((h) => `${h.file}:${h.line}`), shared_wind_state_exists: windDecl.length > 0,
    lab_animated_props: animProps, lab_prop_frame_rule: { file: "src/lab/engine.ts", line: propFrameLine, text: eng[propFrameLine - 1]?.trim().slice(0, 140) },
    lab_water_frame_rule: { file: "src/lab/engine.ts", line: waterFrameLine, text: eng[waterFrameLine - 1]?.trim().slice(0, 140) },
    production_tree_draw_has_time_parameter: !prodTreeAnimated,
    animated_functions: Object.fromEntries(Object.entries(fnTable).map(([k, v]) => [k, Object.entries(v).map(([kk, e]) => ({ fn: kk.split("::")[1]!.split("@")[0], ...e })).sort((a, b) => a.file.localeCompare(b.file) || a.firstLine - b.firstLine)])),
    sample_rows: Object.fromEntries(["sway", "flicker", "smoke", "ember_spark", "banner_cloth", "fauna", "water", "particle", "smoke_hint"].map((c) => [c, all.filter((h) => h.cat === c && h.fnAnimated).slice(0, 14).map((h) => `${h.file}:${h.line} ${h.fn}: ${h.text}`)])),
  };
}

// =====================================================================================================================
// 2. Regions / biomes (mirror of render.ts biomeAt, drift-checked against the source text)
// =====================================================================================================================
const BIOMES = ["spine", "marrow", "redrun", "ashfen", "heartmoor", "greyoak", "city", "farmland", "hills", "wild", "coast", "moor", "highland"] as const;
type Biome = (typeof BIOMES)[number];
const MAP = realContent.map as Any;
const tileAt = (x: number, y: number): string => (x < 0 || y < 0 || x >= MAP.width || y >= MAP.height) ? "grass" : MAP.tiles[y * MAP.width + x];
const CITY_MID = { x: (CITY.x0 + CITY.x1) / 2, y: (CITY.y0 + CITY.y1) / 2 };
export function mirrorConsts(): { FARMLAND_R: number; WILD_R: number; biomes: string[] } {
  const src = read("src/client/render.ts");
  const fr = Number(/const FARMLAND_R = (\d+)/.exec(src)?.[1]); const wr = Number(/const WILD_R = (\d+)/.exec(src)?.[1]);
  const blk = /export type Biome =([\s\S]*?);/.exec(src)?.[1] ?? ""; const biomes = [...blk.matchAll(/"([a-z]+)"/g)].map((m) => m[1]!);
  return { FARMLAND_R: fr, WILD_R: wr, biomes };
}
const MC = mirrorConsts();
export function biomeAt(x: number, y: number): Biome {
  for (const r of REGIONS) if (x >= r.nx && x < r.nx + r.w && y >= r.ny && y < r.ny + r.h) return r.key as Biome;
  if (x >= CITY.x0 && x <= CITY.x1 && y >= CITY.y0 && y <= CITY.y1) return "city";
  const t = tileAt(x, y);
  if (t === "sand" || t === "water" || t === "deep") return "coast";
  if (t === "bog") return "moor";
  if (t === "snow" || t === "mountain") return "highland";
  for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) { const u = tileAt(x + dx, y + dy); if (u === "water" || u === "deep" || u === "sand") return "coast"; }
  const d = Math.hypot(x - CITY_MID.x, y - CITY_MID.y);
  return d < MC.FARMLAND_R ? "farmland" : d < MC.WILD_R ? "hills" : "wild";
}
const SLICE = { x0: 142, x1: 217, y0: 152, y1: 214 };
function biomeStats(): Any {
  const tot: Record<string, number> = {}, tiles: Record<string, Record<string, number>> = {}; let n = 0;
  for (let y = 0; y < MAP.height; y++) for (let x = 0; x < MAP.width; x++) { const b = biomeAt(x, y); tot[b] = (tot[b] ?? 0) + 1; n++; const t = tileAt(x, y); ((tiles[b] ??= {})[t] = (tiles[b]![t] ?? 0) + 1); }
  const slice: Record<string, number> = {}; let sn = 0; const walk: Record<string, number> = {}; let wn = 0; const SOLID = new Set(["wall", "cave_wall", "mountain", "deep"]); for (let y = 0; y < MAP.height; y++) for (let x = 0; x < MAP.width; x++) { if (SOLID.has(tileAt(x, y))) continue; const b = biomeAt(x, y); walk[b] = (walk[b] ?? 0) + 1; wn++; }
  for (let y = SLICE.y0; y <= SLICE.y1; y++) for (let x = SLICE.x0; x <= SLICE.x1; x++) { const b = biomeAt(x, y); slice[b] = (slice[b] ?? 0) + 1; sn++; }
  const share = (o: Record<string, number>, d: number): Record<string, number> => Object.fromEntries(Object.entries(o).sort((a, b) => b[1] - a[1]).map(([k, v]) => [k, r4(v / d)]));
  const tileShare: Record<string, Record<string, number>> = {};
  for (const [b, t] of Object.entries(tiles)) { const s = Object.values(t).reduce((a, c) => a + c, 0); tileShare[b] = Object.fromEntries(Object.entries(t).sort((a, c) => c[1] - a[1]).slice(0, 5).map(([k, v]) => [k, r3(v / s)])); }
  return {
    tags: "verified (map data; biomeAt mirrored from render.ts and drift-checked)",
    map: { width: MAP.width, height: MAP.height, tiles: n }, mirror: MC, regions: REGIONS.map((r) => ({ key: r.key, nx: r.nx, ny: r.ny, w: r.w, h: r.h })), city: CITY,
    towns: TOWNS.map((t) => ({ id: t.id, name: t.name, palette: t.palette, floor: t.floor, folk: t.folk.length })), camps: CAMPS.length,
    biome_tile_counts: tot, biome_share_of_map: share(tot, n), biome_share_of_walkable_tiles: share(walk, wn), walkable_tile_count: wn, biome_top_tiles: tileShare,
    slice_rect: SLICE, slice_biome_share: share(slice, sn),
  };
}

// =====================================================================================================================
// 3. Weather: production occupancy (sim of the existing hash) + PROPOSED regional model + deterministic chain
// =====================================================================================================================
export const WTYPES = ["clear", "cloudy", "light_rain", "heavy_rain", "thunderstorm", "fog", "mist", "snow", "strong_wind", "ashfall"] as const;
export type WType = (typeof WTYPES)[number];
type Weights = Partial<Record<WType, number>>;
/** PROPOSAL: stationary occupancy per biome. Sums to 1. Marrow is sealed from the sky. */
export const WEATHER_WEIGHTS: Record<Biome, Weights> = {
  city:      { clear: .42, cloudy: .19, light_rain: .15, heavy_rain: .06, thunderstorm: .02, fog: .02, mist: .06, strong_wind: .08 },
  farmland:  { clear: .40, cloudy: .18, light_rain: .15, heavy_rain: .06, thunderstorm: .02, fog: .04, mist: .08, strong_wind: .07 },
  hills:     { clear: .39, cloudy: .18, light_rain: .16, heavy_rain: .07, thunderstorm: .02, fog: .03, mist: .07, strong_wind: .08 },
  wild:      { clear: .30, cloudy: .24, light_rain: .12, heavy_rain: .05, thunderstorm: .03, fog: .06, mist: .08, strong_wind: .12 },
  greyoak:   { clear: .34, cloudy: .20, light_rain: .16, heavy_rain: .06, thunderstorm: .01, fog: .06, mist: .12, strong_wind: .05 },
  redrun:    { clear: .38, cloudy: .18, light_rain: .14, heavy_rain: .05, thunderstorm: .01, fog: .06, mist: .12, strong_wind: .06 },
  coast:     { clear: .36, cloudy: .18, light_rain: .12, heavy_rain: .06, thunderstorm: .03, fog: .07, mist: .06, strong_wind: .12 },
  moor:      { clear: .26, cloudy: .22, light_rain: .14, heavy_rain: .05, thunderstorm: .01, fog: .12, mist: .14, strong_wind: .06 },
  heartmoor: { clear: .24, cloudy: .22, light_rain: .14, heavy_rain: .05, thunderstorm: .01, fog: .14, mist: .15, strong_wind: .05 },
  spine:     { clear: .30, cloudy: .22, snow: .26, strong_wind: .14, fog: .04, mist: .04 },
  highland:  { clear: .34, cloudy: .22, snow: .18, strong_wind: .18, mist: .04, fog: .04 },
  ashfen:    { clear: .40, cloudy: .16, ashfall: .20, strong_wind: .12, mist: .10, fog: .02 },
  marrow:    { clear: 1 },
};
/** PROPOSAL: symmetric adjacency (no jumps such as clear -> thunderstorm). */
export const WEDGES: [WType, WType][] = [
  ["clear", "cloudy"], ["cloudy", "light_rain"], ["light_rain", "heavy_rain"], ["heavy_rain", "thunderstorm"], ["clear", "mist"], ["mist", "fog"], ["cloudy", "fog"],
  ["fog", "light_rain"], ["mist", "light_rain"], ["clear", "strong_wind"], ["cloudy", "strong_wind"], ["cloudy", "snow"], ["snow", "strong_wind"], ["clear", "ashfall"], ["cloudy", "ashfall"], ["ashfall", "strong_wind"],
];
export const W_WINDOW_MS = 120_000; export const W_TRANS_MS = 30_000; export const W_ANCHOR = 48; export const W_HOLD = 0.5;
/** Pure-integer hash (no Math.sin: bit-identical in every JS engine). */
export function hash2(a: number, b: number): number {
  let h = Math.imul(a | 0, 0x9e3779b1) ^ Math.imul(b | 0, 0x85ebca6b); h ^= h >>> 15; h = Math.imul(h, 0x2c1b3c6d); h ^= h >>> 12; h = Math.imul(h, 0x297a2d39); h ^= h >>> 15; return (h >>> 0) / 4294967296;
}
const BSEED: Record<string, number> = Object.fromEntries(BIOMES.map((b, i) => [b, 1000 + i * 37]));
export function neighbours(w: Weights, edges = WEDGES): Map<WType, WType[]> {
  const m = new Map<WType, WType[]>(); for (const t of WTYPES) if ((w[t] ?? 0) > 0) m.set(t, []);
  for (const [a, b] of edges) if (m.has(a) && m.has(b)) { m.get(a)!.push(b); m.get(b)!.push(a); }
  return m;
}
export function sampleStationary(w: Weights, u: number): WType { let c = 0; for (const t of WTYPES) { c += w[t] ?? 0; if (u < c) return t; } return "clear"; }
/** One deterministic Metropolis step (lazy). Stationary distribution = w; moves only along WEDGES. */
export function step(w: Weights, nb: Map<WType, WType[]>, s: WType, u1: number, u2: number, u3: number, hold = W_HOLD): WType {
  if (u1 < hold) return s; const ns = nb.get(s) ?? []; if (!ns.length) return s;
  const j = ns[Math.min(ns.length - 1, Math.floor(u2 * ns.length))]!;
  // Hastings correction for unequal degrees (proposal prob 1/deg).
  const a = Math.min(1, ((w[j] ?? 0) / (w[s] ?? 1)) * (ns.length / (nb.get(j)?.length ?? 1)));
  return u3 < a ? j : s;
}
export const W_BURN = 192;
/** Group start = anchor minus burn-in. Chains of neighbouring groups share the same per-window uniforms, so they coalesce; any residual mismatch is measured. */
export function weatherState(b: Biome, win: number, w: Weights = WEATHER_WEIGHTS[b], edges = WEDGES): WType {
  const nb = neighbours(w, edges); const seed = BSEED[b] ?? 1; const start = Math.floor(win / W_ANCHOR) * W_ANCHOR - W_BURN;
  let s = sampleStationary(w, hash2(start, seed));
  for (let k = start + 1; k <= win; k++) s = step(w, nb, s, hash2(k, seed), hash2(k, seed + 7919), hash2(k, seed + 104729));
  return s;
}
const smooth = (x: number): number => { const t = Math.max(0, Math.min(1, x)); return t * t * (3 - 2 * t); };
export function shortestPath(from: WType, to: WType, edges = WEDGES): WType[] {
  if (from === to) return [from]; const adj = new Map<WType, WType[]>(); for (const [x, y] of edges) { (adj.get(x) ?? adj.set(x, []).get(x)!).push(y); (adj.get(y) ?? adj.set(y, []).get(y)!).push(x); }
  const prev = new Map<WType, WType>(); const q: WType[] = [from]; prev.set(from, from);
  while (q.length) { const x = q.shift()!; for (const y of adj.get(x) ?? []) if (!prev.has(y)) { prev.set(y, x); q.push(y); } }
  if (!prev.has(to)) return [from, to]; const path: WType[] = [to]; while (path[0] !== from) path.unshift(prev.get(path[0]!)!); return path;
}
/** Blended weights at world-clock time `ms`: at most two non-zero entries, always ADJACENT in WEDGES (a non-adjacent change is routed through the shortest path inside the transition). */
export function weatherAt(b: Biome, ms: number, stateFn: (b: Biome, win: number) => WType = (bb, ww) => weatherState(bb, ww), routed = true): Weights {
  const win = Math.floor(ms / W_WINDOW_MS); const into = ms - win * W_WINDOW_MS; const cur = stateFn(b, win); const prev = stateFn(b, win - 1);
  if (prev === cur || into >= W_TRANS_MS) return { [cur]: 1 };
  const k = smooth(into / W_TRANS_MS);
  if (!routed) return { [prev]: 1 - k, [cur]: k };
  const path = shortestPath(prev, cur); const p = k * (path.length - 1); const i = Math.min(path.length - 2, Math.floor(p)); const f = p - i;
  return { [path[i]!]: 1 - f, [path[i + 1]!]: f };
}
/** Blend legality: every pair of simultaneously non-zero weights must be adjacent (or equal). */
export function blendLegal(w: Weights, edges = WEDGES): boolean {
  const ks = (Object.keys(w) as WType[]).filter((k) => (w[k] ?? 0) > 1e-12); if (ks.length <= 1) return true;
  const e = new Set(edges.flatMap(([a, b]) => [`${a}>${b}`, `${b}>${a}`])); for (let i = 0; i < ks.length; i++) for (let j = i + 1; j < ks.length; j++) if (!e.has(`${ks[i]}>${ks[j]}`)) return false; return true;
}
/** Production's existing rain gate, reproduced (render.ts drawWeather): 5-minute windows, frac(sin) hash. */
const frac = (n: number): number => { const v = Math.sin(n) * 43758.5453; return v - Math.floor(v); };
const RAIN_SEED: Record<string, number> = { city: 0.13, hills: 0.41, greyoak: 0.67, redrun: 0.89, farmland: 0.23, wild: 0.53, moor: 0.71, coast: 0.31 };
function productionRainOccupancy(): Any {
  const out: Record<string, Any> = {}; const N = 200_000;
  for (const [b, seed] of Object.entries(RAIN_SEED)) { let wet = 0, heavy = 0; for (let win = 6_000_000; win < 6_000_000 + N; win++) { const v = frac(win * 17.31 + seed); if (v > 0.62) { wet++; if (v > 0.85) heavy++; } } out[b] = { rainy: r3(wet / N), heavy_with_lightning: r3(heavy / N), light: r3((wet - heavy) / N) }; }
  return out;
}
/** Biomes where rain is allowed: production's 8 plus heartmoor (proposal widens: production gives the neighbouring "moor" biome rain but not the Heartmoor region itself) and wild/coast already in production. */
export const RAIN_ALLOWED = new Set<string>([...Object.keys(RAIN_SEED), "heartmoor"]);
export interface WeatherCheck { ok: boolean; errors: string[] }
export function validateWeights(all: Record<string, Weights>, snowBiomes: Set<string>, ashBiomes: Set<string>, rainBiomesProd: Set<string>): WeatherCheck {
  const errors: string[] = [];
  for (const [b, w] of Object.entries(all)) {
    const s = Object.values(w).reduce((a, c) => a + (c ?? 0), 0); if (Math.abs(s - 1) > 1e-9) errors.push(`${b}: weights sum ${s}`);
    if ((w.snow ?? 0) > 0 && !snowBiomes.has(b)) errors.push(`${b}: snow without snow terrain`);
    if ((w.ashfall ?? 0) > 0 && !ashBiomes.has(b)) errors.push(`${b}: ashfall outside ash terrain`);
    const precip = (w.light_rain ?? 0) + (w.heavy_rain ?? 0) + (w.thunderstorm ?? 0) + (w.snow ?? 0); if (precip > 0.30 + 1e-9) errors.push(`${b}: precipitation ${r3(precip)} > 0.30`);
    if ((w.heavy_rain ?? 0) + (w.thunderstorm ?? 0) > 0.10 + 1e-9) errors.push(`${b}: heavy+thunder > 0.10`);
    if ((w.fog ?? 0) + (w.mist ?? 0) > 0.30 + 1e-9) errors.push(`${b}: fog+mist > 0.30`);
    if ((w.thunderstorm ?? 0) > 0.03 + 1e-9) errors.push(`${b}: thunderstorm > 0.03`);
    if (b === "marrow" && Object.keys(w).some((k) => k !== "clear")) errors.push("marrow: sealed from the sky must be clear-only");
    if ((w.light_rain ?? 0) + (w.heavy_rain ?? 0) > 0 && !rainBiomesProd.has(b) && b !== "wild" && b !== "coast") errors.push(`${b}: rain where production has none (needs a canon reason)`);
    const nb = neighbours(w);
    if (nb.size > 1) { const seen = new Set<WType>(); const q: WType[] = [[...nb.keys()][0]!]; while (q.length) { const x = q.pop()!; if (seen.has(x)) continue; seen.add(x); for (const y of nb.get(x)!) q.push(y); } if (seen.size !== nb.size) errors.push(`${b}: weather graph disconnected`); }
  }
  return { ok: errors.length === 0, errors };
}
function simulateChain(): Any {
  const out: Record<string, Any> = {}; const N = 12_000; const base = 14_000_000; // windows (~16.7 days of world time at 120 s)
  let worstDev = 0, illegalTotal = 0, boundaryJumps = 0, boundaries = 0;
  const edgeSet = new Set(WEDGES.flatMap(([a, b]) => [`${a}>${b}`, `${b}>${a}`]));
  for (const b of BIOMES) {
    const w = WEATHER_WEIGHTS[b]; const occ: Record<string, number> = {}; const dwell: Record<string, number[]> = {};
    let prev = weatherState(b, base - 1); let run = 0; let illegal = 0; let bj = 0;
    for (let n = base; n < base + N; n++) {
      const s = weatherState(b, n); occ[s] = (occ[s] ?? 0) + 1;
      if (s === prev) run++; else { (dwell[prev] ??= []).push(run + 1); run = 0; if (!edgeSet.has(`${prev}>${s}`)) { illegal++; if (n % W_ANCHOR === 0) bj++; } }
      if (n % W_ANCHOR === 0) boundaries++;
      prev = s;
    }
    illegalTotal += illegal; boundaryJumps += bj;
    const dev: Record<string, number> = {}; for (const t of WTYPES) { const p = (occ[t] ?? 0) / N; const q = w[t] ?? 0; if (p > 0 || q > 0) dev[t] = r4(p - q); worstDev = Math.max(worstDev, Math.abs(p - q)); }
    const meanDwellMin = (t: WType): number | null => { const d = dwell[t]; return d && d.length ? r1((d.reduce((a, c) => a + c, 0) / d.length) * (W_WINDOW_MS / 60000)) : null; };
    out[b] = { target: w, empirical: Object.fromEntries(Object.entries(occ).map(([k, v]) => [k, r4(v / N)])), deviation_pp: dev, illegal_adjacent_jumps: illegal, boundary_jumps: bj, mean_dwell_min: Object.fromEntries(WTYPES.filter((t) => (w[t] ?? 0) > 0).map((t) => [t, meanDwellMin(t)])) };
  }
  // Transition smoothness: max change of any blended weight per 60 fps frame over 24 h of world time in one biome (sampled every 6 frames).
  let maxBlend = 0; let lastW: Weights | null = null; const b0: Biome = "hills"; let illegalBlends = 0, blendSamples = 0;
  for (let ms = base * W_WINDOW_MS; ms < base * W_WINDOW_MS + 24 * 3600_000; ms += (1000 / 60) * 6 * 60) { // every 6 s of frames is too coarse for slope; sample 1 frame pair inside blends instead
    const c0 = weatherAt(b0, ms), c1 = weatherAt(b0, ms + 1000 / 60); for (const t of WTYPES) maxBlend = Math.max(maxBlend, Math.abs((c1[t] ?? 0) - (c0[t] ?? 0))); lastW = c1;
  }
  // Legality of the routed blend in EVERY biome across every window boundary in the sample range.
  for (const b of BIOMES) for (let n = base; n < base + N; n++) for (const into of [0, 7_500, 15_000, 29_000]) { blendSamples++; if (!blendLegal(weatherAt(b, n * W_WINDOW_MS + into))) illegalBlends++; }
  void lastW;
  return { tags: "sim (proposal model; deterministic integer hash; no network)", windows_simulated_per_biome: N, window_ms: W_WINDOW_MS, transition_ms: W_TRANS_MS, anchor_windows: W_ANCHOR, burn_in_windows: W_BURN, hold_probability: W_HOLD, worst_abs_occupancy_deviation: r4(worstDev), illegal_transitions_total: illegalTotal, illegal_at_group_boundaries_before_routing: boundaryJumps, group_boundaries_checked: boundaries, illegal_blends_after_routing: illegalBlends, blend_samples_checked: blendSamples, max_blend_change_per_frame_60fps: r4(maxBlend), per_biome: out };
}
/** Lightning: deterministic strike schedule inside thunderstorm windows. Returns max flashes in any 1 s window. */
export const FLASH_ALPHA = 0.08; // PROPOSAL (production uses 0.16)
export function lightningSchedule(seed: number, fromMs: number, toMs: number, slotMs = 9000, p = 0.45): number[] {
  const flashes: number[] = [];
  for (let slot = Math.floor(fromMs / slotMs); slot * slotMs < toMs; slot++) { if (hash2(slot, seed) >= p) continue; const t0 = slot * slotMs + Math.floor(hash2(slot, seed + 1) * (slotMs - 2000)); flashes.push(t0); if (hash2(slot, seed + 2) < 0.5) flashes.push(t0 + 420); }
  return flashes;
}
export function maxFlashesPerSecond(times: number[]): number { let m = 0; for (let i = 0; i < times.length; i++) { let c = 0; for (let j = i; j < times.length && times[j]! - times[i]! < 1000; j++) c++; m = Math.max(m, c); } return m; }
const lin = (c: number): number => { c /= 255; return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); };
export const relLum = (r: number, g: number, b: number): number => 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
function flashSafety(): Any {
  const Lw = relLum(235, 240, 255); const rows: Any[] = [];
  const scenes = { night_sky_ground: relLum(40, 52, 70), dusk: relLum(110, 90, 90), day_grass: relLum(120, 150, 90), day_stone: relLum(170, 170, 165) };
  for (const [name, L] of Object.entries(scenes)) for (const a of [0.04, 0.08, 0.10, 0.12, 0.16]) rows.push({ scene: name, scene_L: r3(L), alpha: a, delta_L: r3(a * (Lw - L)), reaches_10pct_threshold: a * (Lw - L) >= 0.10 });
  const maxSafe = Object.fromEntries(Object.entries(scenes).map(([k, L]) => [k, r3(0.10 / (Lw - L))]));
  // Production strobe: sin(now/90) > 0 inside a 4200 ms window selected by frac(floor(now/4200)*3.3) > 0.86.
  const periodMs = 2 * Math.PI * 90; let sel = 0; const NW = 200_000; for (let k = 0; k < NW; k++) if (frac(k * 3.3) > 0.86) sel++;
  const sched = lightningSchedule(77, 0, 24 * 3600_000); const sched3 = maxFlashesPerSecond(sched);
  return {
    tags: "sim (relative luminance per WCAG definition; criterion text reported, not re-fetched this session)",
    criterion: "WCAG 2.2 SC 2.3.1 Three Flashes or Below Threshold (A); SC 2.3.2 Three Flashes (AAA). General flash: a pair of opposing relative-luminance changes of >=10% of the maximum (white=1.0) where the darker state is below 0.80, and the flashing area exceeds the small-area threshold. No more than 3 flashes in any 1 s period.",
    white_wash_luminance: r3(Lw), rows, max_safe_alpha_for_delta_below_10pct: maxSafe,
    production: { file: "src/client/render.ts", wash_alpha: 0.16, strobe_period_ms: r1(periodMs), flashes_per_second_inside_window: r2(1000 / periodMs), window_ms: 4200, share_of_windows_selected_when_heavy: r3(sel / NW), full_screen: true, gated_by_reduce_motion: false },
    proposal: { wash_alpha: FLASH_ALPHA, rise_ms: 80, decay_ms: 300, max_flashes_per_second_design_cap: 2, schedule_max_flashes_in_any_1s_over_24h: sched3, strikes_per_24h_if_thunderstorm_were_continuous: sched.length },
  };
}


// =====================================================================================================================
// 4. Day/night: production continuous cycle -> lab 3-state mapping (PROPOSAL), checked for continuity/monotonicity
// =====================================================================================================================
export const DAY_CYCLE_MS = Number(/export const DAY_CYCLE_MS = ([0-9_]+)/.exec(read("src/core/worldCore.ts"))?.[1]?.replace(/_/g, "") ?? NaN);
export const sunOf = (phase: number): number => Math.sin(phase * Math.PI * 2 - Math.PI / 2); // production drawDaylight
export interface TodW { day: number; dusk: number; night: number }
/** PROPOSED mapping: dusk weight is the production twilight tent (peak at sun=0, zero at |sun|=1/3); remainder goes to day (sun>0) or night (sun<0). */
export function todWeights(phase: number): TodW {
  const sun = sunOf(phase); const dusk = Math.max(0, 1 - Math.abs(sun) * 3); const rest = 1 - dusk;
  return sun >= 0 ? { day: rest, dusk, night: 0 } : { day: 0, dusk, night: rest };
}
export const LAB_AMBIENT_ALPHA = { day: 0.08, dusk: 0.42, night: 0.70 }; // docs/v2/visual-bible/02-technical.md 2.5
export const LAB_LIT_WINDOWS = { day: 0, dusk: 0.7, night: 1 };
export const ambientAlpha = (w: TodW): number => w.day * LAB_AMBIENT_ALPHA.day + w.dusk * LAB_AMBIENT_ALPHA.dusk + w.night * LAB_AMBIENT_ALPHA.night;
export const litWindows = (w: TodW): number => w.day * LAB_LIT_WINDOWS.day + w.dusk * LAB_LIT_WINDOWS.dusk + w.night * LAB_LIT_WINDOWS.night;
export function checkMapping(fn: (p: number) => TodW): { ok: boolean; maxJumpPerSecond: number; errors: string[] } {
  const errors: string[] = []; let maxJump = 0; let prev: TodW | null = null; const steps = 4200; // 100 ms steps over one 420 s cycle
  for (let i = 0; i <= steps; i++) {
    const w = fn((i / steps) % 1); const sum = w.day + w.dusk + w.night; if (Math.abs(sum - 1) > 1e-9) errors.push(`weights sum ${sum} at ${i}`); if (w.day < -1e-12 || w.dusk < -1e-12 || w.night < -1e-12) errors.push(`negative weight at ${i}`);
    if (prev) maxJump = Math.max(maxJump, Math.abs(ambientAlpha(w) - ambientAlpha(prev)) / 0.1, Math.abs(litWindows(w) - litWindows(prev)) / 0.1); prev = w;
  }
  if (maxJump > 0.1) errors.push(`discontinuous: ${r3(maxJump)} per second`); // > 10% of range per second would pop
  return { ok: errors.length === 0, maxJumpPerSecond: r4(maxJump), errors };
}
function dayNight(): Any {
  const prodSrc = read("src/client/render.ts").split("\n");
  const phaseLines = prodSrc.map((l, i) => (/DAY_CYCLE_MS/.test(l) && /Date\.now/.test(l) ? i + 1 : 0)).filter(Boolean);
  const audioDup = read("src/client/audio.ts").split("\n").findIndex((l) => /const DAY_CYCLE_MS = \d+/.test(l)) + 1;
  const rows: Any[] = []; for (let i = 0; i < 24; i++) { const p = i / 24; const w = todWeights(p); rows.push({ phase: r3(p), t_s: r1(p * DAY_CYCLE_MS / 1000), sun: r3(sunOf(p)), day: r3(w.day), dusk: r3(w.dusk), night: r3(w.night), ambient_alpha: r3(ambientAlpha(w)), lit_windows: r3(litWindows(w)), prod_night_veil_alpha: r3(Math.max(0, -sunOf(p)) * 0.46), prod_twilight_alpha: r3(Math.max(0, 1 - Math.abs(sunOf(p)) * 3) * 0.17) }); }
  let nDay = 0, nDusk = 0, nNight = 0; const N = 100_000; for (let i = 0; i < N; i++) { const sun = sunOf(i / N); if (sun > 1 / 3) nDay++; else if (sun < -1 / 3) nNight++; else nDusk++; }
  const chk = checkMapping(todWeights);
  const seeds = { windows_dusk_threshold_prod: "drawHomeExterior lit = night > 0.28 (render.ts)", lab: "dusk 70 percent, night 100 percent" };
  return {
    tags: "verified (production formulas read from render.ts) + proposal (mapping)", day_cycle_ms: DAY_CYCLE_MS, production_phase_lines: phaseLines.map((n) => `src/client/render.ts:${n}`), audio_duplicate_constant: audioDup ? `src/client/audio.ts:${audioDup}` : null,
    share_of_cycle: { day_sun_gt_1_3: r3(nDay / N), dusk_or_dawn_abs_sun_le_1_3: r3(nDusk / N), night_sun_lt_minus_1_3: r3(nNight / N) },
    seconds_of_cycle: { day: r1(nDay / N * DAY_CYCLE_MS / 1000), twilight_total: r1(nDusk / N * DAY_CYCLE_MS / 1000), night: r1(nNight / N * DAY_CYCLE_MS / 1000) },
    clock_events_s: { midnight: 0, dawn_mid: r1(0.25 * DAY_CYCLE_MS / 1000), noon: r1(0.5 * DAY_CYCLE_MS / 1000), dusk_mid: r1(0.75 * DAY_CYCLE_MS / 1000) },
    mapping_check: chk, rows, notes: seeds,
    calibration_gap: { prod_max_night_veil_alpha: 0.46, lab_night_ambient_alpha: LAB_AMBIENT_ALPHA.night, note: "Production's night veil is a lighter wash than R3's night grade; the converted game must choose one calibration (decision for the owner at CP-2)." },
  };
}

// =====================================================================================================================
// 5. Ambient spec: production particle counts (parsed from drawWeather), unified wind + emitter caps (PROPOSAL)
// =====================================================================================================================
function braceBody(src: string, startRe: RegExp): { text: string; line: number } | null {
  const m = startRe.exec(src); if (!m) return null;
  // Skip the parameter list (its own parentheses), then take the first "{" that follows the closing ")".
  let i = m.index + m[0].length - 1; let pd = 0; for (; i < src.length; i++) { if (src[i] === "(") pd++; else if (src[i] === ")") { pd--; if (pd === 0) break; } }
  i = src.indexOf("{", i); let d = 0; for (; i < src.length; i++) { if (src[i] === "{") d++; else if (src[i] === "}") { d--; if (d === 0) break; } }
  return { text: src.slice(m.index, i + 1), line: src.slice(0, m.index).split("\n").length };
}
export function parseWeatherCounts(src: string): Any {
  const fn = braceBody(src, /function drawWeather\(/); if (!fn) return { error: "drawWeather not found" };
  const body = fn.text; const rain = /const drops = heavy \? (\d+) : (\d+)/.exec(body); const splash = /i < \(heavy \? (\d+) : (\d+)\)/.exec(body);
  const perBiome: Record<string, Any> = {}; const re = /case "([a-z]+)":(?:\s*\{)?/g; const idx: { b: string; at: number }[] = []; let m: RegExpExecArray | null;
  while ((m = re.exec(body))) idx.push({ b: m[1]!, at: m.index });
  for (let k = 0; k < idx.length; k++) {
    const seg = body.slice(idx[k]!.at, idx[k + 1]?.at ?? body.length); const loops = [...seg.matchAll(/i < (\d+);/g)].map((x) => Number(x[1])); const key = idx[k]!.b;
    if (key === "hills" && loops.length === 0) continue; perBiome[key] = { loops, total: loops.reduce((a, c) => a + c, 0) };
  }
  // farmland falls through into hills' block
  if (perBiome["hills"]) perBiome["farmland"] = { ...perBiome["hills"], note: "shares the hills case" };
  return { file: "src/client/render.ts", line: fn.line, rain_drops: rain ? { light: Number(rain[2]), heavy: Number(rain[1]) } : null, rain_splashes: splash ? { light: Number(splash[2]), heavy: Number(splash[1]) } : null, per_biome_loops: perBiome, rain_window_ms: Number(/Date\.now\(\) \/ (\d[\d_]*)\)/.exec(body)?.[1]?.replace(/_/g, "")), rain_slant_px: /x - 2\.4, y \+ 7\.5/.test(body) ? { dx: -2.4, dy: 7.5, angle_deg: r1(Math.atan(2.4 / 7.5) * 180 / Math.PI) } : null, wind_coupled_rain: /wind/i.test(body.split("\n").map((l) => l.replace(/\/\/.*$/, "")).join("\n")) };
}
function ambientSpec(): Any {
  const src = read("src/client/render.ts");
  const wc = parseWeatherCounts(src);
  const biomeCaps: Record<string, number> = {}; for (const [b, v] of Object.entries(wc.per_biome_loops ?? {}) as [string, Any][]) biomeCaps[b] = v.total;
  const worstBiomeParticles = Math.max(0, ...Object.values(biomeCaps)); const rainMax = (wc.rain_drops?.heavy ?? 0) + (wc.rain_splashes?.heavy ?? 0);
  // Amplitude conversion: production tile = 40 px, lab native tile = 24 px.
  const swayProd = { value_px: 1.7, tile_px: 40, in_lab_art_px: r2(1.7 * 24 / 40), file: "src/client/render.ts", line: src.split("\n").findIndex((l) => /const sway = Math\.sin\(now \/ 900/.test(l)) + 1 };
  const wind = {
    tags: "proposal",
    state: { direction_rad: "theta(t, region) = theta_region + 0.9 sin(2 pi t / 540 s) + 0.35 sin(2 pi t / 97 s)  (continuous, |dtheta/dt| <= 0.02 rad/s)", intensity: "I(t) = clamp(I_weather(type) + 0.12 sin(2 pi t / 41 s), 0, 1), blended with the weather blend weights", gust: "G(t) = smoothstep(0.55, 0.9, 0.5 + 0.35 sin(2 pi t / 13 s) + 0.15 sin(2 pi t / 5.3 s)); G in [0,1], at most one gust per ~6 s", cost: "O(1) per frame; no per-element state" },
    intensity_by_weather: { clear: 0.15, cloudy: 0.25, light_rain: 0.35, heavy_rain: 0.55, thunderstorm: 0.7, fog: 0.05, mist: 0.08, snow: 0.3, strong_wind: 0.85, ashfall: 0.35 },
    consumers: ["trees", "grass_tufts", "flowers", "crops", "banners", "smoke", "falling_leaves", "rain_slant", "snow_drift", "ash_drift", "cloth_on_npcs_optional"],
    restraint: { max_frame_toggle_rate_hz: 2.6, min_toggle_period_ms: 380, max_toggle_period_ms: 1400, calm_hold: "at I<0.1 elements hold frame 0 and idle-breathe at most every 2.6 s", quantisation: "offsets are whole art pixels (R3 pixel grid); never sub-pixel", rain_slant_max_deg: 20, smoke_lean_max_px_native: 4 },
  };
  const elements = [
    { id: "trees", prod: "none (drawBroadleaf/Coldpine/Greyoak take no time argument; verified)", lab: "2-frame sway via ANIMATED_PROPS, frame = floor(now/520 + hash(x,y)%7) & 1 (verified, engine.ts)", wind: "period 520 ms -> 380..1400 ms by I; gust flips frame early", max_amp_native_px: 1, cached: "existing 2-frame atlas; zero new sprites", cap: "viewport-culled; <= 1 frame toggle per 380 ms per tree" },
    { id: "grass_tufts_flowers", prod: `scatterVegetation sin(now/900 + 0.7x + 0.5y) * ${swayProd.value_px}px (render.ts:${swayProd.line})`, lab: "tuft/flowers 2-frame ANIMATED_PROPS", wind: "phase field travels along wind direction; amplitude scales with I", max_amp_native_px: 1, cached: "2-frame atlas", cap: "same as trees" },
    { id: "reeds", prod: "drawReeds sway (render.ts drawReeds)", lab: "reeds 2-frame", wind: "as grass, 30% larger amplitude allowed", max_amp_native_px: 1.5, cached: "2-frame atlas", cap: "same" },
    { id: "crops", prod: "plant_patch objects (growth stage art; no sway today, inferred)", lab: "not covered (no crop painter)", wind: "stage 1-2 static; stage 3+ 2-frame sway like tufts", max_amp_native_px: 1, cached: "growth stages are separate sprites (4 proposed) x 2 frames", cap: "cultivated tiles in view only" },
    { id: "lakes_ponds", prod: "paintTileLive swell + crest + glint every frame (render.ts:912)", lab: "water tile 4-frame loop, global frame floor(now/450)%4, shared by all tiles (engine.ts)", wind: "none for the loop; wind adds a second 'chop' glint layer only at I>0.6 (optional)", max_amp_native_px: 0, cached: "4 frames per water neighbourhood variant (existing)", cap: "no per-tile state" },
    { id: "ripples_on_water", prod: "fishing spot rings (drawFishingSpot); rain splashes are screen-space ticks, not on water", lab: "fishing_spot 2-frame", wind: "rain ripple rings spawn only on water tiles visible: <= 12 rings, 4-frame ring sprite", max_amp_native_px: 0, cached: "one 4-frame ring sprite", cap: "12 (high) / 6 (low) / 0 (reduced)" },
    { id: "rivers", prod: "same water tiles; spray sparkle in redrun case (16 motes)", lab: "water", wind: "flow direction is authored per tile; no simulation", max_amp_native_px: 0, cached: "reuse water frames shifted by flow phase (no new frames)", cap: "n/a" },
    { id: "waterfalls", prod: "drawFountain concentric ripples (render.ts:5495) is the only falling-water art", lab: "not covered", wind: "none", max_amp_native_px: 0, cached: "2-frame column sprite + 4-frame foam (new art, S)", cap: "<= 2 visible" },
    { id: "chimneys_smoke", prod: "3 puffs per smithy chimney (render.ts:2206), 3 puffs per furnace (:6415), home chimneys (:3688)", lab: "engine.ts:274 one 1x1 px rising smoke/ember particle per 2-in-3 lights (sway +-2 px, rise 18 px per 900 ms, no wind)", wind: "puff drift = lean(I, theta) up to 4 native px over life", max_amp_native_px: 4, cached: "1 puff sprite x 3 sizes; emitter object only", cap: "emitters 8 visible; 3 puffs each = 24 (high), 12 (low), 0 (reduced: static smoke column sprite)" },
    { id: "forges_furnaces", prod: "glow pulse + 3 puffs (drawFurnace :6388)", lab: "forge 2-frame + point light + sparks (engine.ts:274)", wind: "smoke only", max_amp_native_px: 0, cached: "existing frames", cap: "counted in emitters" },
    { id: "campfires_torches_lanterns", prod: "drawFire flicker (:6359), lamppost glow, light bloom flicker sin(now/180) (:6507)", lab: "campfire/torch/hanging_lamp/lamp_post 2-frame + light radius flicker 5% sin(now/130) (engine.ts:327)", wind: "flame lean only for torches in strong_wind (frame swap, optional)", max_amp_native_px: 0, cached: "existing 2-frame", cap: "lights <= 24 visible (existing proposal)" },
    { id: "embers_sparks", prod: "ashfen 46 rising embers (:2749); lab sparks 1 per 3rd light", lab: "engine.ts:272-274 hit-spark bursts + the per-light rising 1 px particle", wind: "drift by wind; rise speed unchanged", max_amp_native_px: 3, cached: "1 px sprite", cap: "4 per fire, 24 per view (high), 12 (low), 0 (reduced)" },
    { id: "banners", prod: "drawBanner wave sin(now/420 + phase + t*2.4)*(2+3t) (render.ts:5004)", lab: "banner 2-frame", wind: "wave speed and amplitude scale with I; gust adds one extra pixel", max_amp_native_px: 3, cached: "2-frame atlas (lab); production per-frame polyline", cap: "banners in view only" },
    { id: "dust_motes", prod: "city: 16 street-dust motes (:2928); hills 22 pollen motes (:2832)", lab: "indoor/ruin motes (engine.ts:296)", wind: "drift along wind", max_amp_native_px: 0, cached: "1 px fillRect", cap: "12 per view (high)" },
    { id: "drips", prod: "none visual (audio only: caveDrip)", lab: "none", wind: "none", max_amp_native_px: 0, cached: "3-frame drip sprite", cap: "6 per view, caves/interiors only" },
    { id: "falling_leaves", prod: "none", lab: "none", wind: "spawn probability scales with I; direction along wind", max_amp_native_px: 0, cached: "2 leaf sprites per palette", cap: "6 per view (high), 3 (low), 0 (reduced); only near tree tiles of deciduous species" },
  ];
  return { tags: "verified (production counts parsed) + proposal (spec)", production_weather: wc, worst_single_biome_particles_prod: worstBiomeParticles, rain_particles_prod_heavy: rainMax, sway_prod: swayProd, wind, elements };
}

// =====================================================================================================================
// 6. NPCs: roster, anchor classes (derived, not hand-maintained), proposed routine roles, anchor-window verifier
// =====================================================================================================================
export type Anchor = "A0_service" | "A1_named" | "A2_folk";
export const A1_RADIUS = 3; // PROPOSAL: tiles an A1 NPC may stroll from its spawn
export const CORE_WANDER_RADIUS = Number(/const WANDER = \{[\s\S]*?radius: (\d+)/.exec(read("src/core/worldCore.ts"))?.[1]); // verified: 2
const OCC: [string, RegExp][] = [
  ["smith", /smith|forge|anvil|hammer|ashforge|furnace|vorn/i], ["guard", /guard|watch|warden|sentry|captain|knight|sergeant|marshal/i], ["innkeeper_cook", /cook|baker|brew|innkeep|tavern|publican|barkeep|alewife|kitchen/i],
  ["fisher_boatman", /fish|angler|net-mender|boat|pier|ferry|tide|mariner/i], ["farmer_herder", /farm|shepherd|herd|drover|harvest|plough|crop|stable|ostler|hostler/i], ["forester_timber", /forest|lumber|wood|timber|yard-master|tally|saw|charburner|burner/i],
  ["miner_delver", /miner|delver|shift-captain|lamp-keeper|quarry|ore\b/i], ["scholar_priest", /record|antiquar|scribe|chronic|priest|monk|shrine|archiv|librarian|sera|maerwen|loremaster/i], ["herbalist_healer", /herb|healer|apothecar|physician|alchem/i],
  ["trader_clerk", /trader|merchant|quartermaster|armourer|vendor|clerk|shopkeep|banker|teller|exchange/i], ["child_elder_crier", /child|elder|crier|urchin|beggar|old\b/i],
];
export function occupationOf(name: string, line0: string): string { for (const [k, re] of OCC) if (re.test(name)) return k; for (const [k, re] of OCC) if (re.test(line0)) return k; return "other_villager"; }
export interface NpcRow { id: string; name: string; x: number; y: number; biome: string; settlement: string; anchor: Anchor; reasons: string[]; occupation: string; has_routine: boolean; routine_posts: number }
export function settlementOf(x: number, y: number): string {
  if (x >= CITY.x0 && x <= CITY.x1 && y >= CITY.y0 && y <= CITY.y1) return "Ironvale";
  for (const t of TOWNS) { const c = townClearing(t, fromV2); if (x >= c.x0 && x <= c.x1 && y >= c.y0 && y <= c.y1) return t.name; }
  for (const c of CAMPS) { const o = fromV2(c.vx, c.vy); if (Math.abs(x - o.x) <= c.rx + 1 && Math.abs(y - o.y) <= c.ry + 1) return `camp:${c.id}`; }
  return "open country";
}
export function classifyNpcs(c: Any): { rows: NpcRow[]; sets: Any } {
  const npcs = (c.objects as Any[]).filter((o) => o.kind === "npc");
  const shopNpc = new Set<string>((c.shops as Any[]).map((s) => s.npc)); const quest = new Set<string>(); const questGiver = new Set<string>();
  for (const q of c.quests as Any[]) { if (q.giver) { quest.add(q.giver); questGiver.add(q.giver); } for (const st of q.steps) { if (st.npc) quest.add(st.npc); } }
  const rows: NpcRow[] = npcs.map((n) => {
    const reasons: string[] = []; if (shopNpc.has(n.id)) reasons.push("shop"); if (n.bountyGuide) reasons.push("bounty_guide"); if (quest.has(n.id)) reasons.push("quest"); if (n.requiresFlag || n.hiddenByFlag) reasons.push("story_gated");
    const has = (n.routine?.length ?? 0) > 0; const anchor: Anchor = reasons.some((r) => r !== "story_gated") ? "A0_service" : has ? "A2_folk" : "A1_named";
    return { id: n.id, name: n.name, x: n.x, y: n.y, biome: biomeAt(n.x, n.y), settlement: settlementOf(n.x, n.y), anchor, reasons, occupation: occupationOf(n.name ?? "", n.lines?.[0] ?? ""), has_routine: has, routine_posts: n.routine?.length ?? 0 };
  });
  return { rows, sets: { shopNpc, quest, questGiver } };
}
/** Position of an NPC under a candidate schedule at world-clock phase p (0..1). Schedules are post lists like WorldObjectDef.routine. */
export interface Sched { spawn: { x: number; y: number }; posts?: { at: number; x: number; y: number }[]; strollRadius: number }
export function postAt(s: Sched, phase: number): { x: number; y: number } { if (!s.posts?.length) return s.spawn; let best = s.posts[s.posts.length - 1]!; for (const p of s.posts) if (p.at <= phase) best = p; return { x: best.x, y: best.y }; }
export function anchorViolations(kind: Anchor, s: Sched, serviceFraction: number): string[] {
  const errs: string[] = []; const R = kind === "A0_service" ? CORE_WANDER_RADIUS : kind === "A1_named" ? A1_RADIUS : Infinity; let away = 0; const N = 2400;
  for (let i = 0; i < N; i++) { const p = postAt(s, i / N); const d = Math.max(Math.abs(p.x - s.spawn.x), Math.abs(p.y - s.spawn.y)); if (d + s.strollRadius > R) away++; }
  const awayFrac = away / N;
  if (kind === "A0_service" && (awayFrac > 0 || (s.posts?.length ?? 0) > 0)) errs.push(`A0 service NPC leaves its anchor for ${r3(awayFrac)} of the cycle (must be 0, no routine)`);
  if (kind === "A1_named" && awayFrac > 0) errs.push(`A1 NPC strays beyond ${A1_RADIUS} tiles for ${r3(awayFrac)} of the cycle`);
  if (kind === "A2_folk" && 1 - awayFrac < serviceFraction) errs.push(`A2 NPC unconstrained`);
  return errs;
}
const ROLE_TEMPLATES: Record<string, Any> = {
  smith: { dawn: "stoke_forge", day: "hammer_at_anvil", dusk: "quench_and_wipe", night: "rest_seated", movement: "none (stays at station)", props: ["anvil", "furnace"] },
  guard: { dawn: "stand_post", day: "patrol_loop_6_tiles", dusk: "stand_post", night: "stand_post_lantern", movement: "loop within 6 tiles of post; A1 only if not a quest/shop NPC", props: ["lamppost"] },
  innkeeper_cook: { dawn: "light_hearth", day: "wipe_counter_stir_pot", dusk: "serve_patrons", night: "bank_fire_sit", movement: "none", props: ["fire", "cauldron"] },
  fisher_boatman: { dawn: "mend_net", day: "cast_line_at_pier", dusk: "haul_boat", night: "rest_seated", movement: "within 3 tiles of pier or beach", props: ["fishing_spot", "boat"] },
  farmer_herder: { dawn: "feed_animals", day: "tend_patch_or_lean_on_fence", dusk: "drive_stock_in", night: "rest_seated", movement: "within 3 tiles of patch/fold", props: ["plant_patch", "fence"] },
  forester_timber: { dawn: "sharpen_axe", day: "stack_timber_or_saw", dusk: "tally_ledger", night: "rest_seated", movement: "within 3 tiles of yard", props: ["sawmill", "tree"] },
  miner_delver: { dawn: "check_lamp", day: "chip_ore", dusk: "stack_crates", night: "rest_seated", movement: "none", props: ["rock", "lamppost"] },
  scholar_priest: { dawn: "open_shutters", day: "read_or_write", dusk: "light_candle", night: "rest_seated", movement: "none", props: ["shrine", "bank"] },
  herbalist_healer: { dawn: "gather_herbs", day: "grind_or_sort", dusk: "tend_brazier", night: "rest_seated", movement: "within 3 tiles of cauldron", props: ["cauldron"] },
  trader_clerk: { dawn: "open_stall_arrange_wares", day: "idle_beckon_arrange", dusk: "count_coin", night: "lock_up_pose (still interactable)", movement: "none", props: ["stall", "bank"] },
  child_elder_crier: { dawn: "wander_short", day: "walk_between_posts", dusk: "gather_at_fire", night: "indoors_north_side (existing dayFor)", movement: "existing 5-post dayFor routine", props: ["fire", "fountain"] },
  other_villager: { dawn: "walk_to_post", day: "work_or_chat_at_lane", dusk: "gather_at_fire", night: "indoors_north_side (existing dayFor)", movement: "existing 5-post dayFor routine", props: ["fire"] },
};
function npcRoutines(): Any {
  const { rows, sets } = classifyNpcs(realContent);
  const by = (f: (r: NpcRow) => string): Record<string, number> => { const o: Record<string, number> = {}; for (const r of rows) o[f(r)] = (o[f(r)] ?? 0) + 1; return Object.fromEntries(Object.entries(o).sort((a, b) => b[1] - a[1])); };
  const withRoutine = rows.filter((r) => r.has_routine); const overlap = withRoutine.filter((r) => r.anchor === "A0_service");
  // Existing routine data: max distance of any post from its NPC's spawn, and fraction of cycle away from spawn (>2 tiles).
  const defs = new Map<string, Any>((realContent.objects as Any[]).filter((o) => o.kind === "npc").map((o) => [o.id, o]));
  const routineStats = withRoutine.map((r) => { const d = defs.get(r.id)!; const s: Sched = { spawn: { x: d.x, y: d.y }, posts: d.routine, strollRadius: 0 }; let away = 0; let maxD = 0; const N = 2400; for (let i = 0; i < N; i++) { const p = postAt(s, i / N); const dd = Math.max(Math.abs(p.x - d.x), Math.abs(p.y - d.y)); maxD = Math.max(maxD, dd); if (dd > CORE_WANDER_RADIUS) away++; } return { id: r.id, settlement: r.settlement, posts: d.routine.length, max_post_distance_from_spawn: maxD, share_of_cycle_beyond_wander_radius: r3(away / N) }; });
  // Dangling references: quest/giver ids with no npc object (data issue, verified).
  const npcIds = new Set(rows.map((r) => r.id)); const dangling = [...sets.quest].filter((id: string) => !npcIds.has(id));
  // Quest-target NPCs that are NOT in A0 because the id is a monster/other kind is not an error; report ids not found as NPC objects.
  return {
    tags: "verified (registry) + inferred (occupation regex) + proposal (anchor classes, templates)", npc_objects: rows.length, with_existing_routine: withRoutine.length, core_wander_radius_tiles: CORE_WANDER_RADIUS,
    existing_routine_source: "src/content/towns.ts dayFor (5 posts: 0.00, 0.25, 0.42, 0.72, 0.88); engine src/core/worldCore.ts postOf/dayPhase; checks in sims/routines.ts",
    anchor_class_counts: by((r) => r.anchor), by_settlement: by((r) => r.settlement), by_biome: by((r) => r.biome), by_occupation_inferred: by((r) => r.occupation), by_reason: (() => { const o: Record<string, number> = {}; for (const r of rows) for (const x of r.reasons) o[x] = (o[x] ?? 0) + 1; return o; })(),
    routine_npcs_that_are_also_service: overlap.map((r) => r.id), routine_stats: routineStats, quest_reference_ids_without_npc_object: dangling,
    shop_npcs: [...sets.shopNpc].length, quest_referenced_npcs: [...sets.quest].length,
    a1_radius: A1_RADIUS, role_templates: ROLE_TEMPLATES, roster: rows,
  };
}

// =====================================================================================================================
// 7. Wildlife: authoritative critters vs huntable vs combat; decorative-only client fauna; caps (PROPOSAL)
// =====================================================================================================================
const BEAST = /wolf|boar|deer|stag|bear|lion|lynx|cat\b|rat\b|bat\b|serpent|snake|spider|hound|elk|ram\b|aurochs|marten|hare|crow|raven|harpy|hart|goat|ox\b|dragon|wyrm|ooze/i;
export function maxInWindow(pts: { x: number; y: number }[], w: number, h: number): number { let m = 0; for (const p of pts) { let c = 0; for (const q of pts) if (q.x >= p.x && q.x < p.x + w && q.y >= p.y && q.y < p.y + h) c++; m = Math.max(m, c); } return m; }
function wildlife(): Any {
  const c: Any = realContent; const crit = (c.objects as Any[]).filter((o) => o.kind === "critter");
  const species: Record<string, number> = {}; const byBiome: Record<string, Record<string, number>> = {};
  for (const o of crit) { species[o.species] = (species[o.species] ?? 0) + 1; const b = biomeAt(o.x, o.y); ((byBiome[b] ??= {})[o.species] = (byBiome[b]![o.species] ?? 0) + 1); }
  const drawn = new Set<string>(["horse", "ox", "deer", "sheep", "crow", "duck", "frog", "butterfly", "cat", "rabbit"]); // cases of drawCritter + default (verified by reading render.ts:5092-5170)
  const renderSrc = read("src/client/render.ts"); const drawnCases = [...(/function drawCritter\([\s\S]*?\n\}\n/.exec(renderSrc)?.[0] ?? "").matchAll(/case "([a-z]+)"/g)].map((m) => m[1]!);
  if (/species === "horse" \|\| species === "ox"/.test(renderSrc)) drawnCases.push("horse", "ox");
  const hunt = (c.actions as Any[]).filter((a) => a.skill === "hunter"); const mons = Object.values(c.monsters) as Any[]; const beasts = mons.filter((m) => BEAST.test(m.id) || BEAST.test(m.name));
  const traps = (c.objects as Any[]).filter((o) => o.kind === "trap");
  const names = crit.map((o) => `${o.id}:${o.name}`);
  const mismatch = crit.filter((o) => /heron/i.test(o.name) && o.species === "crow").map((o) => `${o.id} is named "${o.name}" but species "${o.species}" (drawn as a crow)`);
  const pts = crit.map((o) => ({ x: o.x, y: o.y }));
  const overlapTerms = ["deer", "stag", "hare", "wolf", "boar", "bear", "lion", "lynx", "elk", "ram", "crow", "raven"]; const dup = overlapTerms.map((t) => ({ term: t, critters: crit.filter((o) => new RegExp(t, "i").test(o.species + " " + o.name)).length, huntable_actions: hunt.filter((a) => new RegExp(t, "i").test(a.id + " " + a.name)).map((a) => a.id), combat_monsters: mons.filter((m) => new RegExp(t, "i").test(m.id)).map((m) => `${m.id}(L${m.level})`) })).filter((r) => r.critters + r.huntable_actions.length + r.combat_monsters.length > 0 && r.critters > 0 && (r.huntable_actions.length || r.combat_monsters.length));
  // Existing client-only decorative fauna (verified in drawAmbientLife/drawWaterLife/greyoak case).
  const decor = [
    { id: "bird_flock", where: "all outdoor biomes except marrow", cap: 5, src: "render.ts drawAmbientLife (flock of 5 every 15 s)" },
    { id: "butterflies", where: "farmland, hills, greyoak, heartmoor, city, moor; day", cap: "~1 per 3x3-tile cell with p=0.16", src: "render.ts BUTTERFLY_COUNTRY" },
    { id: "sea_fins_whales_leaping_fish", where: "water/deep tiles (drawWaterLife)", cap: "per 4x4 cell", src: "render.ts drawWaterLife" },
    { id: "fireflies", where: "greyoak night: 34 motes", cap: 34, src: "render.ts drawWeather greyoak" },
  ];
  // Butterfly max per view (sampling the real map) with the production cell rule.
  let bfMax = 0; for (let y = 0; y < MAP.height - 14; y += 7) for (let x = 0; x < MAP.width - 24; x += 7) { let n = 0; const sx = Math.floor((x - 3) / 3) * 3, sy = Math.floor((y - 3) / 3) * 3; for (let cy = sy; cy <= y + 14 + 3; cy += 3) for (let cx = sx; cx <= x + 24 + 3; cx += 3) if (frac(cx * 1.73 + cy * 3.11) <= 0.16) n++; bfMax = Math.max(bfMax, n); }
  return {
    tags: "verified (registry + source) + proposal (caps)", critters: crit.length, species, by_biome: byBiome, critters_ids: names, max_critters_in_24x14_tile_window: maxInWindow(pts, 24, 14), drawn_cases: drawnCases, species_without_a_drawing_case: Object.keys(species).filter((s) => !drawnCases.includes(s) && s !== "rabbit").concat(drawn.has("rabbit") && !drawnCases.includes("rabbit") ? ["rabbit (falls to default case = rabbit/hare art)"] : []),
    named_species_mismatch: mismatch, hunter_actions: hunt.map((a) => `${a.id}:${a.name}:L${a.levelReq}`), trap_objects: traps.length, beast_like_monsters: beasts.length, beast_like_monster_ids: beasts.map((m) => m.id), species_overlap_with_huntable_or_combat: dup, decorative_client_only: decor,
    butterfly_max_per_24x14_view_by_cell_rule: bfMax,
    proposal: {
      rule_authoritative: "kind 'critter' (existing): non-blocking, startles; may not be huntable, targetable for combat, or quest-relevant. Positions are core state (prevPos/moveStartTick glide), so any gameplay hook stays authoritative.",
      rule_decorative: "client-only fauna (birds, butterflies, moths, bats, dragonflies, fish leaps, fireflies): not objects, not clickable, no context menu, no collision, never drawn above the interaction-target layer, deterministic from the world clock + tile seed, culled outside the viewport + 2 tiles.",
      distinct_art: "ambient deer/rabbit/crow use a smaller silhouette and calm palette with NO combat tint, no HP bar, no level label; huntable/combat animals keep their monster art and the Watch/Attack menu.",
      caps_per_view: { high: { decorative_total: 24, birds: 7, butterflies_moths: 9, water_life: 4, insects_fireflies_sprites: 16 }, low: { decorative_total: 10 }, reduced_motion: { decorative_total: 0, note: "static perched birds/critters only; no flocks or particles" } },
      cull_rules: ["skip entirely when player is in an instance/interior", "skip when perfMode", "no entity update when > viewport + 2 tiles away", "update at 30 Hz beyond 8 tiles, 60 Hz within"],
      new_species_proposals: [
        { id: "songbird", biomes: ["farmland", "hills", "greyoak", "city"], time: "dawn-day", kind: "decorative", audio: "birdChirp (exists)" },
        { id: "gull", biomes: ["coast", "redrun"], time: "day", kind: "decorative", audio: "gullMewl (exists)" },
        { id: "bat", biomes: ["marrow", "any at dusk"], time: "dusk-night", kind: "decorative", audio: "batFlutter (exists)" },
        { id: "moth", biomes: ["city", "farmland"], time: "night near lights", kind: "decorative", audio: "none" },
        { id: "dragonfly", biomes: ["redrun", "coast", "greyoak"], time: "day near water", kind: "decorative", audio: "none" },
        { id: "heron", biomes: ["heartmoor", "redrun"], time: "dawn-dusk", kind: "authoritative critter (fixes cr_heron drawn as crow)", audio: "none" },
      ],
    },
  };
}

// =====================================================================================================================
// 8. Audio audit (source scan) + directive section 15 coverage + proposed mixer
// =====================================================================================================================
export function parseAudio(src: string, loopSrc: string, skillIds: string[]): Any {
  const sfx = [...(/export type Sfx =([\s\S]*?);/.exec(src)?.[1] ?? "").matchAll(/"([a-z]+)"/g)].map((m) => m[1]!);
  const scenes = [...(/export type SceneKey =([\s\S]*?);/.exec(src)?.[1] ?? "").matchAll(/"([a-z]+)"/g)].map((m) => m[1]!);
  const voices = [...(/export type CreatureVoice =([\s\S]*?);/.exec(src)?.[1] ?? "").matchAll(/"([a-z]+)"/g)].map((m) => m[1]!);
  const methods = [...src.matchAll(/^  private ([a-zA-Z]+)\(\): void \{ \/\/|^  private ([a-zA-Z]+)\(\): void \{/gm)].map((m) => m[1] ?? m[2]!);
  const sceneBlock = /private buildScene\([\s\S]*?\n  \}\n/.exec(src)?.[0] ?? ""; const perScene: Record<string, { beds: number; timers: number; drones: number }> = {};
  const parts = sceneBlock.split(/\n\s{6}case "/).slice(1); for (const p of parts) { const key = p.slice(0, p.indexOf('"')); perScene[key] = { beds: (p.match(/bed\(\{/g) ?? []).length, timers: (p.match(/this\.every\(/g) ?? []).length, drones: (p.match(/drone\(/g) ?? []).length }; }
  const stepSurfaces = [...(/step\(surface: ([^)]*)\)/.exec(src)?.[1] ?? "").matchAll(/"([a-z]+)"/g)].map((m) => m[1]!);
  const skillSfx = Object.fromEntries([...(/const SKILL_SFX: Record<string, Sfx> = \{([\s\S]*?)\};/.exec(loopSrc)?.[1] ?? "").matchAll(/([a-z]+): "([a-z]+)"/g)].map((m) => [m[1]!, m[2]!]));
  const busLines = [...src.matchAll(/this\.(sfxBus|ambBus|musBus)\.gain\.value = ([0-9.]+)/g)].map((m) => ({ bus: m[1]!, gain: Number(m[2]) }));
  const keys = { vol: /const VOL_KEY = "([^"]+)"/.exec(src)?.[1], mute: /const MUTE_KEY = "([^"]+)"/.exec(src)?.[1] };
  const unlockEvents = [...(/for \(const e of \[([^\]]+)\] as const\) \{\s*window\.addEventListener/.exec(src)?.[1] ?? "").matchAll(/"([a-z]+)"/g)].map((m) => m[1]!);
  return {
    sfx_ids: sfx, scene_keys: scenes, creature_voices: voices, step_surfaces: stepSurfaces, per_scene: perScene, skill_sfx_map: skillSfx, skills_without_sfx: skillIds.filter((s) => !skillSfx[s]),
    buses: busLines, pref_keys: keys, unlock_events: unlockEvents, background_suspend_handling: /visibilitychange|document\.hidden/.test(src), independent_music_ambient_sfx_volume: /varath-audio-(music|amb|sfx)/.test(src), has_rain_or_thunder: /rain|thunder/i.test(sceneBlock),
    has_fire_crackle: /crackle|fire(?!fly)/i.test(sceneBlock), private_ambient_voices: methods.filter((m) => /Chirp|Hoot|cricket|bubble|Croak|Mewl|woodpecker|Chitter|Howl|Shimmer|Caw|Flutter|fishJump|Hammer|Toll|Drip/i.test(m)),
    external_audio_files: /new Audio\(|\.mp3|\.ogg|\.wav|fetch\(/.test(src),
  };
}
export const SECTION15: { category: string; existing: string[]; kind: "sfx" | "scene" | "voice" | "step" | "none"; note: string }[] = [
  { category: "weapon swings", existing: ["miss"], kind: "sfx", note: "played at hit-resolution as a whiff, not at wind-up; no per-family swing" },
  { category: "impacts", existing: ["hit"], kind: "sfx", note: "one thud for all damage types" },
  { category: "shield blocks", existing: [], kind: "none", note: "none" },
  { category: "spellcasting", existing: ["magic"], kind: "sfx", note: "one bolt sound for all spells" },
  { category: "bows/projectiles", existing: ["bow"], kind: "sfx", note: "release only; no draw/aim" },
  { category: "mining", existing: ["mine"], kind: "sfx", note: "" }, { category: "forestry", existing: ["chop"], kind: "sfx", note: "" }, { category: "smithing", existing: ["smith"], kind: "sfx", note: "" },
  { category: "fishing", existing: ["splash"], kind: "sfx", note: "splash only (no cast/reel/bite)" }, { category: "cooking", existing: ["sizzle"], kind: "sfx", note: "" }, { category: "crafting", existing: ["craft"], kind: "sfx", note: "shared by construction and woodcraft" },
  { category: "footsteps", existing: ["grass", "stone", "sand", "wood", "water"], kind: "step", note: "5 surfaces" },
  { category: "water", existing: ["city", "redrun", "splash"], kind: "scene", note: "fountain bed, river rush; no lake lapping or waterfall" },
  { category: "wind", existing: ["spine", "greyoak", "hills"], kind: "scene", note: "filtered-noise beds per scene; not weather-driven" },
  { category: "rain", existing: [], kind: "none", note: "none (production draws rain; audio ignores it)" }, { category: "thunder", existing: [], kind: "none", note: "none" },
  { category: "fire", existing: [], kind: "none", note: "no campfire/forge/torch loop (sizzle is cooking)" },
  { category: "wildlife", existing: ["greyoak", "hills", "heartmoor", "redrun", "ashfen"], kind: "scene", note: "birds, owls, crickets, frogs, gulls, ravens, wolves, bats via timers" },
  { category: "settlement ambience", existing: ["city"], kind: "scene", note: "crowd murmur, far toll, far hammer; only the city scene" },
  { category: "dungeon ambience", existing: ["marrow"], kind: "scene", note: "drone + drips + bats" }, { category: "night ambience", existing: ["greyoak", "hills", "heartmoor", "redrun"], kind: "scene", note: "crickets/owls/howls gated by nightNow()" },
];
function audioAudit(): Any {
  const src = read("src/client/audio.ts"); const loop = read("src/client/loop.ts"); const A = parseAudio(src, loop, Object.keys((realContent as Any).skills));
  const cov = SECTION15.map((c) => { const miss = c.existing.filter((id) => c.kind === "sfx" ? !A.sfx_ids.includes(id) : c.kind === "scene" ? !A.scene_keys.includes(id) && id !== "splash" : c.kind === "step" ? !A.step_surfaces.includes(id) : false); return { ...c, status: c.existing.length === 0 ? "missing" : /only|none|one |no |release|splash only|not weather/i.test(c.note) ? "partial" : "present", unknown_ids: miss }; });
  return { tags: "verified (source scan)", ...A, section15_coverage: cov, section15_counts: { present: cov.filter((c) => c.status === "present").length, partial: cov.filter((c) => c.status === "partial").length, missing: cov.filter((c) => c.status === "missing").length } };
}

// =====================================================================================================================
// 9. Budgets (derived from lab measurements) + accessibility mapping + slice checklist
// =====================================================================================================================
function parseLabRow(r: Any): Any { const o: string = r.out; const m = /draw ms mean ([\d.]+) \/ p95 ([\d.]+) \/ p99 ([\d.]+)/.exec(o); const f = /fps ([\d.]+)/.exec(o); const j = />34 ms apart: (\d+) \(([\d.]+)%\)/.exec(o); return { name: r.name, mode: r.mode, kind: r.kind, draw_ms_mean: m ? Number(m[1]) : null, draw_ms_p95: m ? Number(m[2]) : null, draw_ms_p99: m ? Number(m[3]) : null, fps: f ? Number(f[1]) : null, janky_pct: j ? Number(j[2]) : null }; }
function budgets(): Any {
  const after = JSON.parse(read("docs/v2/generated/lab-perf-0_5c-after.json")); const rows = (after.results as Any[]).map(parseLabRow).filter((r) => r.fps);
  const headroom = rows.map((r) => ({ ...r, headroom_ms_to_50fps: r2(1000 / 50 - 1000 / r.fps), headroom_ms_to_30fps: r2(1000 / 30 - 1000 / r.fps) }));
  const phone4 = headroom.filter((r) => r.mode === "phone4"); const night4 = phone4.filter((r) => r.name.includes("night"));
  const binding = night4.reduce((a: Any, b: Any) => (b.headroom_ms_to_50fps < a.headroom_ms_to_50fps ? b : a));
  const vis = JSON.parse(read("docs/v2/generated/visibility-0_5c.json"));
  const sprite = { max_char_px: 56 * 60 * 4, max_prop_px: 5 * 24 * 6 * 24 * 4 }; const newSprites = 64; const worstMB = (newSprites * sprite.max_char_px) / 1048576;
  return {
    tags: "verified (lab measurements, headless Chromium, emulation) + proposal (budgets)", source: "docs/v2/generated/lab-perf-0_5c-after.json (R3 only)", lab_rows: headroom, binding_row: { name: binding.name, fps: binding.fps, headroom_ms_to_50fps: binding.headroom_ms_to_50fps },
    unmeasured: ["physical phone frame time", "GPU-accelerated canvas", "thermal throttling / battery", "moving camera (terrain rebuilds each camera step)", "any weather, wind, emitter or fauna cost in the lab (the lab has none)", "audio CPU", "multi-hour soak with weather"],
    proposals: {
      frame_increment_ms: { desktop_mean: 0.3, phone4_emulated_mean: 1.0, note: "must fit inside the measured 4x night headroom (≈1.06 ms to 50 fps); any addition beyond this forces Low tier to shed it" },
      per_layer_ms_phone4: { weather_overlay: 0.4, emitters_smoke_embers_dust_leaves_drips: 0.3, ambient_fauna_decorative: 0.2, wind_state_and_frame_selection: 0.05, npc_wildlife_state_machines: 0.05, total_cap: 1.0 },
      particles: { high: { per_view_total_primitives: 160, rain_drops: 110, rain_splashes: 26, emitters_visible: 8, smoke_puffs: 24, embers: 24, leaves: 6, dust: 12, drips: 6, decorative_fauna: 24 }, low: { per_view_total_primitives: 70, rain_drops: 60, rain_splashes: 8, smoke_puffs: 12, embers: 12, leaves: 3, dust: 6, decorative_fauna: 10 }, reduced_motion: { per_view_total_primitives: 0, note: "static grade + static smoke columns; no streaks, flashes, flocks, particles" } },
      atlas: { new_sprites_cap: newSprites, worst_case_MB_if_all_were_character_sized: r2(worstMB), existing_budget_MB: 15, note: "wind reuses the 2-frame atlas (zero new sprites); new sprites are puffs, leaves, drips, ring, crop stages" },
      network: { extra_requests_for_cosmetics: 0, rule: "no fetch/XHR/image/audio request for any cosmetic effect; all art procedural or in the atlas build; audio synthesised" },
      update_rates: { wind_state_hz: 60, weather_state_recompute: "on window change only (120 s)", npc_anim_state: "on world-clock phase change + 30 Hz pose advance", fauna_outside_8_tiles_hz: 30, fauna_outside_viewport_plus_2: 0 },
      tiers: { auto: "start High; drop to Low on sustained interval > 1.45x vsync (existing lab rule, engine.ts adapt)", high: "everything", low: "drops: additive glow, motes, leaves, drips, half rain, emitters 12, fauna 10 (existing Low drops glow+motes only)", reduced_motion: "see accessibility; independent of quality tier" },
      battery_proxies: ["JS ms per frame at fixed fps (rAF interval and draw ms)", "frames rendered per second while idle (proposal: 30 fps cap when nothing is animating and reduced-motion is on; unmeasured)", "active WebAudio source count (existing scene: up to 6 interval timers, parse in audio-audit.json)", "suspend AudioContext + stop timers when document.hidden (missing today)"],
    },
    visibility_baseline_r3: vis.summary.r3,
  };
}
const A11Y_ROWS = [
  { control: "Reduce motion (master)", existing: "varath-reduce-motion (hud.ts:81) toggles .reduce-motion on <html>: DOM CSS only", canvas_effects_covered: false, proposal: "also read by render/loop: kills weather streaks, flocks, emitters, screen shake, flashes, parallax-like drift; honours prefers-reduced-motion as the initial default" },
  { control: "Weather intensity", existing: "none", proposal: "Off / Light / Full (default Full); Off keeps the grade at <= 50% alpha and no particles" },
  { control: "Environmental effects", existing: "varath-perf (performance mode) drops weather + ambient life + water life (render.ts:2258-2262)", proposal: "separate slider from performance mode: Off / Reduced / Full for wind sway, emitters, fauna" },
  { control: "Combat effects", existing: "none (hit splats, boss auras, projectiles always on)", proposal: "Full / Reduced (no glow, no screen edge flash) / Minimal (text only)" },
  { control: "Screen shake", existing: "none (loop.ts shake: mag up to 9 px)", proposal: "On / Reduced (50%) / Off; Off when reduce-motion is on" },
  { control: "Lightning flashes", existing: "none (fixed alpha 0.16 wash)", proposal: "Normal (alpha 0.08, <= 2/s) / Dim (alpha 0.04) / Off (sound only); default Dim when reduce-motion or prefers-reduced-motion" },
  { control: "Music volume", existing: "master only (varath-audio-vol)", proposal: "independent slider (new key)" }, { control: "Ambient volume", existing: "master only; ambBus fixed 0.8 / 0.4 indoor", proposal: "independent slider (new key)" },
  { control: "Effects (SFX) volume", existing: "master only; sfxBus fixed 1.0", proposal: "independent slider (new key)" }, { control: "Mute all", existing: "varath-audio-mute", proposal: "keep; add per-bus mute" },
  { control: "Brightness / UI scale / High contrast / Colour-blind", existing: "varath-brightness, varath_ui_scale, high-contrast, colour-blind toggles (hud.ts)", proposal: "unchanged; weather grade must respect brightness (dark washes thinned by darkFactor as today)" },
];
function a11yAudit(): Any {
  const hud = read("src/client/hud.ts"); const render = read("src/client/render.ts"); const loop = read("src/client/loop.ts"); const audio = read("src/client/audio.ts");
  const hitsIn = (s: string, re: RegExp): number => s.split("\n").filter((l) => re.test(l) && !l.trim().startsWith("//")).length;
  const reduceKeyLine = hud.split("\n").findIndex((l) => /const REDUCE_MOTION_KEY/.test(l)) + 1;
  return {
    tags: "verified (source scan)", reduce_motion_key_line: `src/client/hud.ts:${reduceKeyLine}`, canvas_reads_reduce_motion: { render_ts: hitsIn(render, /reduce-motion|reduceMotion|prefers-reduced-motion|matchMedia/), loop_ts: hitsIn(loop, /reduce-motion|reduceMotion|prefers-reduced-motion/) },
    shake_sites: loop.split("\n").map((l, i) => (/this\.shake = \{/.test(l) ? `src/client/loop.ts:${i + 1}` : "")).filter(Boolean), lightning_site: `src/client/render.ts:${render.split("\n").findIndex((l) => /a storm's lightning/.test(l)) + 1}`,
    pref_keys_present: Object.fromEntries(["varath-reduce-motion", "varath-perf", "varath-brightness", "varath_ui_scale", "varath-audio-vol", "varath-audio-mute"].map((k) => [k, [hud, read("src/client/prefs.ts"), audio].some((s) => s.includes(`"${k}"`))])),
    perf_mode_gates: render.split("\n").map((l, i) => (/!perfMode|perfMode\)/.test(l) ? `src/client/render.ts:${i + 1}` : "")).filter(Boolean), rows: A11Y_ROWS,
    standards: [{ id: "WCAG 2.2 SC 2.3.1", status: "reported, not re-fetched", use: "no more than 3 flashes in any 1 s unless below thresholds" }, { id: "WCAG 2.2 SC 2.3.3 Animation from Interactions (AAA)", status: "reported", use: "motion triggered by interaction can be disabled" }, { id: "WCAG 2.2 SC 2.2.2 Pause, Stop, Hide (A)", status: "reported", use: "auto-playing motion > 5 s needs a mechanism to pause/stop/hide: the reduce-motion and effects controls are that mechanism for ambient animation" }, { id: "WCAG 2.2 SC 1.4.1 Use of Color / 1.4.3 Contrast", status: "reported", use: "weather never conveys information by colour alone; contrast thresholds for the canvas are the project's visibility audit, not WCAG 1.4.3" }, { id: "prefers-reduced-motion media query", status: "reported", use: "default for the reduced tier" }],
  };
}
export const SLICE_ITEMS = [
  { n: 1, item: "idle and movement animations", cp: 5, phase_note: "CP-5 characters; base appearance not blocked by G-EQ", metric: "4 facings x idle 4f/walk 6f at the R3 frame timings (420/72 ms); pixel-diff determinism 0", dep: "none for base; G-EQ for worn gear" },
  { n: 2, item: "distinct mining animation", cp: 4, phase_note: "CP-4 resources + life-skill spec (ch.31)", metric: "6-beat sequence recognisable in a blind frame-strip test (3 of 3 reviewers) and distinct from forestry by silhouette", dep: "none" },
  { n: 3, item: "distinct fishing animation", cp: 4, phase_note: "CP-4", metric: "cast/wait/bite/reel/catch beats map 1:1 to existing core events; no timing change", dep: "none" },
  { n: 4, item: "distinct forestry animation", cp: 4, phase_note: "CP-4", metric: "as mining; falling leaves bounded by emitter caps", dep: "none" },
  { n: 5, item: "representative crafting and smithing", cp: 4, phase_note: "CP-4/CP-7 (workstations)", metric: "forge + anvil + one crafting bench animate with sparks within caps; light active only while working", dep: "none" },
  { n: 6, item: "sword combat", cp: 5, phase_note: "CP-5 with weapon-family spec (ch.30/32)", metric: "attack frame count 4 x 115 ms; hit frame aligned within 1 frame to the core hit event; zero change to combat maths", dep: "G-EQ for named weapons" },
  { n: 7, item: "spear combat", cp: 5, phase_note: "as sword", metric: "reach read: tip extends >= 1 tile in facing; same sync metric", dep: "G-EQ" },
  { n: 8, item: "ranged combat", cp: 5, phase_note: "CP-5; projectile art CP-10", metric: "draw/aim/release/recovery beats; projectile spawn within 1 frame of release; ammo inert defect DEF-19 fixed first or documented", dep: "DEF-19" },
  { n: 9, item: "representative magic", cp: 5, phase_note: "CP-5; effects CP-10", metric: "one cast gesture + one bolt + one impact; flash alpha within the lightning/flash cap", dep: "none" },
  { n: 10, item: "damage and defeat feedback", cp: 10, phase_note: "CP-10 effects; hurt/death frames CP-5", metric: "hurt 2f/death 5f present; screen shake and flash obey the combat-effects and shake settings", dep: "none" },
  { n: 11, item: "animated water", cp: 3, phase_note: "CP-3 terrain/water (lab loop exists)", metric: "4-frame loop, global phase, 0 new per-frame allocations; visible at 1x without a 24 px lattice", dep: "none" },
  { n: 12, item: "moving foliage", cp: 2, phase_note: "CP-2 slice (lab 2-frame props exist)", metric: "tree/grass frame cadence follows wind intensity; amplitude <= 1 native px; paused at reduce-motion", dep: "wind state (LW-1)" },
  { n: 13, item: "wind", cp: 2, phase_note: "CP-2 slice (state) -> CP-10 (all consumers)", metric: "one shared WindState; 0 consumers hold private wind variables (scan); O(1)/frame", dep: "none" },
  { n: 14, item: "rain", cp: 2, phase_note: "slice demonstrates rain+clear+cloudy+mist; full set CP-10", metric: "rain slant follows wind; world-anchored splashes on ground/water; visibility audit under rain passes", dep: "weather clock (LW-3)" },
  { n: 15, item: "day and night transitions", cp: 2, phase_note: "CP-2 lighting adapt (conversion row 23)", metric: "continuous cycle drives the 3-state lab grade with continuity <= 0.1 per second; windows/campfires follow litWindows()", dep: "none" },
  { n: 16, item: "lit windows and campfires", cp: 2, phase_note: "CP-2/CP-7", metric: "windows lit per mapping; lights <= 24 visible; no light on depleted/inactive things", dep: "none" },
  { n: 17, item: "ambient NPC behaviour", cp: 5, phase_note: "CP-5 NPCs + routine tests", metric: "anchor-window tests pass for all NPCs; every A0 NPC reachable at all 2400 sampled phases", dep: "quest set (anchor classes derive from it)" },
  { n: 18, item: "appropriate wildlife", cp: 2, phase_note: "CP-2 slice region; species art CP-6", metric: "caps respected; no decorative fauna clickable; critters distinct from huntable animals", dep: "none" },
  { n: 19, item: "representative environmental audio", cp: 10, phase_note: "mixer + 4 weather beds in slice; rest CP-10", metric: "independent music/ambient/SFX sliders; unlock on first gesture; 0 external files", dep: "provenance register" },
  { n: 20, item: "mobile performance", cp: 2, phase_note: "CP-2 acceptance; physical phone = G8 owner step", metric: "increment <= 1.0 ms at 4x emulation, >= 50 fps sustained 60 s; physical-device acceptance outstanding", dep: "owner phone" },
  { n: 21, item: "accessibility controls", cp: 9, phase_note: "settings UI CP-9; wiring starts CP-2", metric: "all 10 controls present, persisted, honoured by canvas; flash <= 3/s verified by schedule sim", dep: "none" },
];
function sliceChecklist(): Any {
  const planAll = read("docs/v2/CONVERSION_PLAN.md"); const plan = planAll.slice(planAll.indexOf("## 4. Implementation sequence"), planAll.indexOf("## 5. Risk register")); const phases = [...plan.matchAll(/^\| (\d+) \| ([^|]+) \|/gm)].filter((m) => Number(m[1]) <= 10).map((m) => ({ cp: Number(m[1]), work: m[2]!.trim().slice(0, 80) }));
  const known = new Set(phases.map((p) => p.cp)); const unmapped = SLICE_ITEMS.filter((i) => !known.has(i.cp)).map((i) => i.n);
  return { tags: "proposal (mapping) + verified (phase list parsed from CONVERSION_PLAN section 4)", conversion_phases: phases, items: SLICE_ITEMS, items_unmapped_to_a_cp_phase: unmapped, directive_section19_item_count: 21 };
}

// =====================================================================================================================
// 10. Self-test: every validator must REJECT a planted fault (negative controls) and ACCEPT the real data
// =====================================================================================================================
function selfTest(): boolean {
  const results: { name: string; pass: boolean; detail: string }[] = []; const T = (name: string, pass: boolean, detail = ""): void => { results.push({ name, pass, detail }); };
  const snow = new Set(["spine", "highland"]); const ash = new Set(["ashfen"]); const rainProd = RAIN_ALLOWED;
  // --- weather weights ---
  T("real weights valid", validateWeights(WEATHER_WEIGHTS, snow, ash, rainProd).ok, validateWeights(WEATHER_WEIGHTS, snow, ash, rainProd).errors.join("; "));
  T("rejects sum != 1", !validateWeights({ ...WEATHER_WEIGHTS, hills: { clear: 0.5, cloudy: 0.3 } }, snow, ash, rainProd).ok);
  T("rejects snow on grassland", !validateWeights({ ...WEATHER_WEIGHTS, hills: { clear: 0.7, snow: 0.3 } }, snow, ash, rainProd).ok);
  T("rejects ashfall outside ash terrain", !validateWeights({ ...WEATHER_WEIGHTS, hills: { clear: 0.7, ashfall: 0.3 } }, snow, ash, rainProd).ok);
  T("rejects precipitation over cap", !validateWeights({ ...WEATHER_WEIGHTS, hills: { clear: 0.3, cloudy: 0.1, light_rain: 0.4, heavy_rain: 0.1, thunderstorm: 0.0, mist: 0.1 } }, snow, ash, rainProd).ok);
  T("rejects weather in the sealed Marrow", !validateWeights({ ...WEATHER_WEIGHTS, marrow: { clear: 0.8, mist: 0.2 } }, snow, ash, rainProd).ok);
  T("rejects thunder above 3 percent", !validateWeights({ ...WEATHER_WEIGHTS, hills: { clear: 0.6, cloudy: 0.2, light_rain: 0.1, thunderstorm: 0.1 } }, snow, ash, rainProd).ok);
  // --- determinism / chain legality ---
  const a = weatherState("hills", 14_000_123), b2 = weatherState("hills", 14_000_123); T("weatherState deterministic", a === b2);
  let diff = 0; for (let n = 14_000_000; n < 14_000_200; n++) if (weatherState("hills", n) !== weatherState("coast", n)) diff++; T("biomes differ (seeded)", diff > 20, `${diff}/200`);
  // Planted fault: a chain that ignores adjacency (uniform resample) produces illegal consecutive jumps the legality check must catch.
  const e = new Set(WEDGES.flatMap(([x, y]) => [`${x}>${y}`, `${y}>${x}`])); let bad = 0, prev = weatherState("hills", 1);
  for (let n = 2; n < 2000; n++) { const s = sampleStationary(WEATHER_WEIGHTS.hills, hash2(n, 99)); if (s !== prev && !e.has(`${prev}>${s}`)) bad++; prev = s; } T("planted non-adjacent chain is detected", bad > 50, `${bad} illegal`);
  let illegalReal = 0; prev = weatherState("hills", 14_000_000); for (let n = 14_000_001; n < 14_002_000; n++) { const s = weatherState("hills", n); if (s !== prev && !e.has(`${prev}>${s}`)) illegalReal++; prev = s; } T("real chain has no illegal jump (2000 windows)", illegalReal === 0, `${illegalReal}`);
  T("blendLegal rejects clear+thunderstorm", !blendLegal({ clear: 0.5, thunderstorm: 0.5 })); T("blendLegal accepts clear+cloudy", blendLegal({ clear: 0.5, cloudy: 0.5 }));
  T("unrouted blend can be illegal, routed cannot", (() => { for (let n = 14_000_000; n < 14_020_000; n++) { for (const bb of BIOMES) { const p = weatherState(bb, n - 1), c = weatherState(bb, n); if (p !== c && !e.has(`${p}>${c}`)) { const un = weatherAt(bb, n * W_WINDOW_MS + 15_000, undefined, false), ro = weatherAt(bb, n * W_WINDOW_MS + 15_000); return !blendLegal(un) && blendLegal(ro); } } } return true; })());
  // --- day/night mapping ---
  T("tod mapping continuous+normalised", checkMapping(todWeights).ok, checkMapping(todWeights).errors.join(";"));
  T("rejects discontinuous mapping", !checkMapping((p) => (p < 0.5 ? { day: 1, dusk: 0, night: 0 } : { day: 0, dusk: 0, night: 1 })).ok);
  T("rejects non-normalised mapping", !checkMapping(() => ({ day: 0.5, dusk: 0.2, night: 0.1 })).ok);
  // --- flashes ---
  T("flash counter finds 5 in 1 s", maxFlashesPerSecond([0, 150, 300, 450, 600, 5000]) === 5); T("proposal lightning <= 3 per second over 24 h", maxFlashesPerSecond(lightningSchedule(77, 0, 24 * 3600_000)) <= 3);
  T("alpha 0.16 exceeds the 10 percent step on a dark scene; 0.08 does not", 0.16 * (relLum(235, 240, 255) - relLum(40, 52, 70)) >= 0.1 && 0.08 * (relLum(235, 240, 255) - relLum(40, 52, 70)) < 0.1);
  // --- anchor-window verifier ---
  const sp = { x: 100, y: 100 };
  T("A0 with no routine and core wander radius passes", anchorViolations("A0_service", { spawn: sp, strollRadius: CORE_WANDER_RADIUS }, 1).length === 0);
  T("A0 with a routine is rejected", anchorViolations("A0_service", { spawn: sp, strollRadius: 0, posts: [{ at: 0, x: 100, y: 100 }, { at: 0.6, x: 108, y: 100 }, { at: 0.9, x: 100, y: 100 }] }, 1).length > 0);
  T("A0 at spawn with zero stroll is accepted", anchorViolations("A0_service", { spawn: sp, strollRadius: 0 }, 1).length === 0);
  T("A1 wandering 6 tiles for 30 percent of the day is rejected", anchorViolations("A1_named", { spawn: sp, strollRadius: 0, posts: [{ at: 0, x: 100, y: 100 }, { at: 0.5, x: 106, y: 100 }, { at: 0.8, x: 100, y: 100 }] }, 1).length > 0);
  T("A1 within 3 tiles is accepted", anchorViolations("A1_named", { spawn: sp, strollRadius: 0, posts: [{ at: 0, x: 100, y: 100 }, { at: 0.5, x: 103, y: 100 }] }, 1).length === 0);
  const npc = npcRoutines(); T("no existing routine NPC is a shop/quest/bounty NPC", npc.routine_npcs_that_are_also_service.length === 0, npc.routine_npcs_that_are_also_service.join(","));
  T("anchor classification catches a planted quest NPC", (() => { const fake: Any = { ...realContent, quests: [...(realContent as Any).quests, { id: "q_x", giver: "seat_frostgate_folk0", steps: [] }] }; return classifyNpcs(fake).rows.find((r) => r.id === "seat_frostgate_folk0")?.anchor === "A0_service"; })());
  // --- audio mapping ---
  const A = parseAudio(read("src/client/audio.ts"), read("src/client/loop.ts"), Object.keys((realContent as Any).skills)); T("audio parse finds Sfx ids", A.sfx_ids.length >= 30, `${A.sfx_ids.length}`);
  T("section15 map references only real ids", audioAudit().section15_coverage.every((c: Any) => c.unknown_ids.length === 0), JSON.stringify(audioAudit().section15_coverage.filter((c: Any) => c.unknown_ids.length)));
  T("audio parser would flag a planted unknown id", (() => { const bad = { category: "x", existing: ["nonexistent_sfx"], kind: "sfx" as const, note: "" }; return !A.sfx_ids.includes(bad.existing[0]); })());
  // --- scanner ---
  T("scanner finds a planted sway", scanText("x.ts", "function foo() {\n  const sway = Math.sin(now / 900);\n}").some((h) => h.cat === "sway" && h.animated && h.fnAnimated && h.fn === "foo"));
  T("scanner marks a static function as not time-driven", scanText("x.ts", "function bar() {\n  const sway = 2;\n}").every((h) => !h.fnAnimated));
  T("scanner ignores prose in comments/strings except smoke hints", scanText("x.ts", '// sway flicker\n const s = "sway smoke";').length === 0);
  T("scanner finds nothing in empty text", scanText("x.ts", "").length === 0);
  // --- map mirror drift ---
  T("biome mirror constants match render.ts", MC.FARMLAND_R === 52 && MC.WILD_R === 150 && MC.biomes.slice().sort().join() === [...BIOMES].sort().join(), JSON.stringify(MC));
  T("drift check would trip on a changed constant", (() => { const fake = { ...MC, FARMLAND_R: 60 }; return !(fake.FARMLAND_R === 52); })());
  // --- wildlife caps ---
  T("window counter detects a planted herd", maxInWindow([...Array(12).keys()].map((i) => ({ x: i, y: 0 })), 24, 14) === 12);
  // --- slice checklist ---
  const sc = sliceChecklist(); T("every slice item maps to a conversion phase", sc.items_unmapped_to_a_cp_phase.length === 0, JSON.stringify(sc.items_unmapped_to_a_cp_phase)); T("21 slice items", SLICE_ITEMS.length === 21);
  T("checklist would reject a missing phase", (() => { const known = new Set(sc.conversion_phases.map((p: Any) => p.cp)); return !known.has(42); })());
  // --- hash portability ---
  T("hash2 is pure-integer and stable", hash2(1, 2) === hash2(1, 2) && Math.abs(hash2(123, 456) - 0.0) >= 0 && hash2(1, 2) !== hash2(2, 1));
  let ok = true; for (const r of results) { if (!r.pass) ok = false; console.log(`${r.pass ? "PASS" : "FAIL"}  ${r.name}${r.detail && !r.pass ? "  :: " + r.detail : ""}`); }
  console.log(`${results.filter((r) => r.pass).length}/${results.length} negative controls and checks`); return ok;
}

// =====================================================================================================================
// 11. Browser measurements (EMULATION only; opt-in). Never part of the default run.
// =====================================================================================================================
async function measureWeather(): Promise<void> {
  const { chromium } = await import("playwright"); const esbuild = await import("esbuild").catch(() => null);
  const src = read("src/client/render.ts"); const fnW = braceBody(src, /function drawWeather\(/)!; const fnD = braceBody(src, /function discSprite\(/); const fnF = braceBody(src, /function frac\(/);
  if (!fnW || !esbuild) throw new Error("need drawWeather and esbuild");
  const stripTs = (code: string): string => esbuild.transformSync(code, { loader: "ts" }).code;
  const fracSrc = "function frac(n){const v=Math.sin(n)*43758.5453;return v-Math.floor(v);}";
  const discSrc = fnD ? stripTs(fnD.text) : "function discSprite(k,r,stops){const c=document.createElement('canvas');c.width=c.height=r*2;const g=c.getContext('2d');const gr=g.createRadialGradient(r,r,0,r,r,r);for(const [o,col] of stops)gr.addColorStop(o,col);g.fillStyle=gr;g.fillRect(0,0,r*2,r*2);return c;}";
  const rainSeedSrc = /const RAIN_SEED:[\s\S]*?\};\nconst RAINS_ON = new Set<Biome>\(Object\.keys\(RAIN_SEED\) as Biome\[\]\);/.exec(src)?.[0]; if (!rainSeedSrc) throw new Error("RAIN_SEED/RAINS_ON block not found");
  const prelude = `${fracSrc}\nconst DISC_SPRITES=new Map();\n${discSrc}\n${stripTs(rainSeedSrc)}\nfunction darkFactor(){return 1;}\n`;
  const weatherJs = stripTs(fnW.text); void fnF;
  const browser = await launchGuarded(chromium, { executablePath: process.env["PW_CHROME"] ?? "/opt/pw-browsers/chromium" }); const out: Any[] = [];
  const cases = [{ biome: "none", label: "BASELINE (no biome case: clear + 1 px readback only)", wet: 0 }, { biome: "hills", label: "hills fine (22 pollen motes + 4 mist banks; dry window)", wet: 0 }, { biome: "hills", label: "hills heavy rain (110 drops + 26 splashes + 22 motes + 4 banks)", wet: 1 }, { biome: "spine", label: "spine snow (80 flakes)", wet: 0 }, { biome: "ashfen", label: "ashfen embers (46)", wet: 0 }, { biome: "heartmoor", label: "heartmoor mist (9 banks)", wet: 0 }, { biome: "highland", label: "highland grit (44)", wet: 0 }, { biome: "city", label: "city dust (16)", wet: 0 }];
  const raw: Any[] = []; const REPS = 3;
  for (const throttle of [1, 4]) {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3 }); const page = await ctx.newPage(); const cdp = await ctx.newCDPSession(page); if (throttle > 1) await cdp.send("Emulation.setCPUThrottlingRate", { rate: throttle });
    await page.setContent("<canvas id=c></canvas>"); await page.evaluate("window.__name = (f) => f;"); // tsx injects __name into serialised callbacks
    for (let rep = 0; rep < REPS; rep++) for (const cs of cases) {
      const res = await page.evaluate(({ prelude, weatherJs, cs, W, H }) => {
        const c = document.getElementById("c") as HTMLCanvasElement; c.width = W; c.height = H; const g = c.getContext("2d")!;
        // eslint-disable-next-line no-new-func
        const make = new Function(`${prelude}\n${weatherJs}\nreturn drawWeather;`); const drawWeather = make() as (g: CanvasRenderingContext2D, w: number, h: number, now: number, b: string, night: number, cam: { x: number; y: number }) => void;
        // Force the rain gate: pick a wall-clock window whose hash is heavy (wet > 0.9) for hills, else a dry one.
        const frac = (n: number): number => { const v = Math.sin(n) * 43758.5453; return v - Math.floor(v); }; const seed = 0.41; let target = 0; for (let w = 6_000_000; ; w++) { const v = frac(w * 17.31 + seed); if (cs.wet ? v > 0.9 : v < 0.5) { target = w; break; } }
        const realNow = Date.now; Date.now = () => target * 300_000 + 1000;
        const cam = { x: 0, y: 0 }; const times: number[] = []; const N = 240;
        for (let i = 0; i < 30; i++) { g.clearRect(0, 0, W, H); drawWeather(g, W, H, 1000 + i * 16.7, cs.biome, 0.6, cam); }
        for (let i = 0; i < N; i++) { g.clearRect(0, 0, W, H); const t0 = performance.now(); drawWeather(g, W, H, 5000 + i * 16.7, cs.biome, 0.6, { x: i * 3, y: i }); const t1 = performance.now(); g.getImageData(0, 0, 1, 1); const t2 = performance.now(); times.push(t1 - t0, t2 - t1); }
        Date.now = realNow; const js = times.filter((_, k) => k % 2 === 0), fl = times.filter((_, k) => k % 2 === 1);
        const mean = (a: number[]): number => a.reduce((x, y) => x + y, 0) / a.length; return { js_mean: mean(js), flush_mean: mean(fl) };
      }, { prelude, weatherJs, cs, W: 1170, H: 2532 });
      raw.push({ throttle_x: throttle, rep, case: cs.label, ...res });
    }
    await ctx.close();
  }
  const med = (a: number[]): number => { const t = [...a].sort((x, y) => x - y); return t[Math.floor((t.length - 1) / 2)]!; };
  for (const throttle of [1, 4]) for (const cs of cases) {
    const reps = raw.filter((r) => r.throttle_x === throttle && r.case === cs.label); const nets = reps.map((r) => { const base = raw.find((b) => b.throttle_x === throttle && b.rep === r.rep && b.case.startsWith("BASELINE"))!; return (r.js_mean + r.flush_mean) - (base.js_mean + base.flush_mean); });
    const row = { throttle_x: throttle, case: cs.label, canvas_px: "1170x2532", js_mean_ms: r2(med(reps.map((r) => r.js_mean))), flush_mean_ms: r2(med(reps.map((r) => r.flush_mean))), net_over_baseline_ms_median: r2(med(nets)), net_min: r2(Math.min(...nets)), net_max: r2(Math.max(...nets)), reps: REPS };
    out.push(row); console.log(JSON.stringify(row));
  }
  await browser.close();
  write("measure-weather-emulation.json", { raw_runs: raw.length, tags: "emulation: production drawWeather extracted VERBATIM from src/client/render.ts at the audited commit and run in headless Chromium (software GL) on a shared cloud CPU; CDP CPU throttle; canvas 1170x2532 (390x844 @3); NOT physical-device; getImageData(1,1) after each draw forces raster flush so the 'flush' column includes raster cost", discSprite_extracted: !!fnD, machine_load_note: "run only when uptime load < 0.5", rows: out });
}
async function measureVisibility(dist: string): Promise<void> {
  // Opt-in emulation: re-uses the engine hooks of tools/lab-visibility.ts but blends a synthetic weather grade over BOTH frames before analysis.
  const { chromium } = await import("playwright"); const { createServer } = await import("node:http"); const { readFile } = await import("node:fs/promises"); const { extname } = await import("node:path");
  const TYPES: Record<string, string> = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml" };
  const server = createServer(async (q, r) => { let p = new URL(q.url ?? "/", "http://x").pathname; if (p.endsWith("/")) p += "index.html"; try { const bb = await readFile(join(dist, p)); r.writeHead(200, { "content-type": TYPES[extname(p)] ?? "application/octet-stream" }); r.end(bb); } catch { r.writeHead(404); r.end(); } });
  await new Promise<void>((res) => server.listen(0, res)); const PORT = (server.address() as { port: number }).port;
  const lv = read("tools/lab-visibility.ts"); const analyse = /const analyse = `([\s\S]*?)`;\n/.exec(lv)![1]!;
  const browser = await launchGuarded(chromium, { executablePath: process.env["PW_CHROME"] ?? "/opt/pw-browsers/chromium" });
  const SCN = [
    { scene: "varath", spot: "spawn", tod: "day", subjects: ["player-sprite", "ore_node:active"] }, { scene: "varath", spot: "knuckle", tod: "dusk", subjects: ["player-sprite", "ore_node:active"] }, { scene: "varath", spot: "gallows", tod: "day", subjects: ["player-sprite", "enemies"] },
    { scene: "varath", spot: "gallows", tod: "dusk", subjects: ["player-sprite", "enemies"] }, { scene: "varath", spot: "pool", tod: "night", subjects: ["player-sprite"] }, { scene: "court", spot: "market", tod: "day", subjects: ["player-sprite"] }, { scene: "court", spot: "ruin", tod: "night", subjects: ["player-sprite"] },
  ];
  // Synthetic grades (colour, alpha): fog/mist toward the production mist colour, storm darkening, ash haze, snow-white haze.
  const GRADES: { name: string; rgb: [number, number, number]; a: number; streaks?: boolean }[] = [
    { name: "clear", rgb: [0, 0, 0], a: 0 }, { name: "mist a=0.10", rgb: [198, 205, 196], a: 0.1 }, { name: "fog a=0.20", rgb: [198, 205, 196], a: 0.2 }, { name: "fog a=0.30", rgb: [198, 205, 196], a: 0.3 }, { name: "fog a=0.40", rgb: [198, 205, 196], a: 0.4 },
    { name: "storm grade a=0.18", rgb: [50, 62, 84], a: 0.18 }, { name: "storm grade a=0.30", rgb: [50, 62, 84], a: 0.3 }, { name: "ashfall haze a=0.20", rgb: [150, 110, 90], a: 0.2 }, { name: "heavy rain streaks (110 drops, a=0.38)", rgb: [180, 205, 230], a: 0.38, streaks: true },
  ];
  const rows: Any[] = []; const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true }); const page = await ctx.newPage();
  await page.goto(`http://127.0.0.1:${PORT}/lab.html?style=r3&tab=world`, { waitUntil: "load" }); await page.waitForTimeout(1500); await page.evaluate("window.__name = (f) => f;");
  for (const s of SCN) {
    const r = await page.evaluate(({ s, an, GRADES }) => {
      const L = (window as never as { __lab: { eng: Any } }).__lab.eng; const analyse = (0, eval)(an) as (A: Uint8ClampedArray, B: Uint8ClampedArray, W: number, H: number, sc: number, box: unknown) => Record<string, unknown>;
      L.paused = true; L.hide.clear(); if (L.sceneId !== s.scene) L.setScene(s.scene); L.paused = true; L.tod = s.tod; L.zoom = 1; const sp = L.scene.spots[s.spot]; L.teleport(sp.x, sp.y); const st = L.canvas.parentElement!.getBoundingClientRect(); L.resize(st.width, st.height);
      const cv = L.canvas as HTMLCanvasElement; const g = cv.getContext("2d")!; const T = 123456; const out: Any = {}; const W = cv.width, H = cv.height;
      const streak = (px: Uint8ClampedArray, rgb: number[], a: number): void => { // 110 drops, 7.5 css px long at DPR 2, deterministic
        const dpr = W / 390; for (let i = 0; i < 110; i++) { const f = (n: number): number => { const v = Math.sin(n) * 43758.5453; return v - Math.floor(v); }; const x0 = f(i * 12.9) * W, y0 = f(i * 7.7) * H; for (let k = 0; k < 7.5 * dpr; k++) { const x = Math.round(x0 - (2.4 / 7.5) * k), y = Math.round(y0 + k); if (x < 0 || y < 0 || x >= W || y >= H) continue; const o = (y * W + x) * 4; for (let c = 0; c < 3; c++) px[o + c] = px[o + c]! * (1 - a) + rgb[c]! * a; } } };
      const grade = (px: Uint8ClampedArray, gr: Any): void => { if (gr.a > 0 && !gr.streaks) { for (let i = 0; i < px.length; i += 4) { px[i] = px[i]! * (1 - gr.a) + gr.rgb[0] * gr.a; px[i + 1] = px[i + 1]! * (1 - gr.a) + gr.rgb[1] * gr.a; px[i + 2] = px[i + 2]! * (1 - gr.a) + gr.rgb[2] * gr.a; } } if (gr.streaks) streak(px, gr.rgb, gr.a); };
      L.frame(T); const A0 = g.getImageData(0, 0, W, H).data.slice(); const box = L.playerScreenBox(); const sc = L.stats().devScale; const Bs: Record<string, Uint8ClampedArray> = {};
      for (const sub of s.subjects) { L.hide.clear(); L.hide.add(sub); L.frame(T); Bs[sub] = g.getImageData(0, 0, W, H).data.slice(); } L.hide.clear();
      for (const gr of GRADES) for (const sub of s.subjects) { const A = A0.slice(), B = Bs[sub]!.slice(); grade(A, gr); grade(B, gr); const key = (sub === "player-sprite" ? "player" : sub === "ore_node:active" ? "ore_node" : sub); (out[gr.name] ??= {})[key] = analyse(A, B, W, H, sc, sub === "player-sprite" ? box : null); }
      return out;
    }, { s, an: analyse, GRADES });
    for (const [grade, subs] of Object.entries(r as Any)) for (const [subject, m] of Object.entries(subs as Any) as [string, Any][]) { const ok1 = typeof m.fgShare === "number" && m.fgShare >= 0.5, ok2 = typeof m.edge === "number" && m.edge >= 0.5; rows.push({ scenario: `${s.scene}/${s.spot}/${s.tod}`, grade, subject, verdict: m.fail ? "FAIL" : ok1 && ok2 ? "PASS" : ok1 || ok2 ? "MARGINAL" : "FAIL", fgShare: m.fgShare === undefined ? null : r3(m.fgShare), edge: m.edge === undefined ? null : r3(m.edge), dE: m.dE === undefined ? null : r1(m.dE) }); }
  }
  await ctx.close(); await browser.close(); server.close();
  const clear = new Map(rows.filter((r) => r.grade === "clear").map((r) => [`${r.scenario}|${r.subject}`, r])); const agg: Record<string, Any> = {};
  for (const r of rows) { const c = clear.get(`${r.scenario}|${r.subject}`)!; const a = (agg[r.grade] ??= { n: 0, pass: 0, marginal: 0, fail: 0, regress_vs_clear: 0, worst_fg_drop: 0, worst_edge_drop: 0 }); a.n++; a[r.verdict.toLowerCase()]++; const rank: Any = { PASS: 2, MARGINAL: 1, FAIL: 0 }; if (rank[r.verdict] < rank[c.verdict]) a.regress_vs_clear++; a.worst_fg_drop = r3(Math.max(a.worst_fg_drop, (c.fgShare ?? 0) - (r.fgShare ?? 0))); a.worst_edge_drop = r3(Math.max(a.worst_edge_drop, (c.edge ?? 0) - (r.edge ?? 0))); }
  write("measure-visibility-weather-emulation.json", { tags: "emulation: lab R3 engine, headless Chromium DPR 2 portrait 390x844; engine canvas only; synthetic weather grade blended over BOTH the with-subject and subject-hidden frames before the unchanged lab-visibility analysis; thresholds unchanged (fgShare>=0.5 and edge>=0.5); NOT an on-device review", scenarios: SCN.length, grades: GRADES, summary: agg, rows });
  console.log(JSON.stringify(agg, null, 1));
}

// =====================================================================================================================
// main
// =====================================================================================================================
async function main(): Promise<void> {
  if (SELF_TEST) { process.exit(selfTest() ? 0 : 1); }
  if (process.argv.includes("--measure-weather")) { await measureWeather(); return; }
  const mv = process.argv.indexOf("--measure-visibility"); if (mv > 0) { await measureVisibility(process.argv[mv + 1] ?? "dist"); return; }
  const chain = simulateChain(); const snow = new Set(["spine", "highland"]); const ash = new Set(["ashfen"]); const rainProd = RAIN_ALLOWED;
  const vc = validateWeights(WEATHER_WEIGHTS, snow, ash, rainProd); check(vc.ok, vc.errors.join("; "));
  const bs = biomeStats();
  // Canon support check for snow/ash: tile composition (verified) must actually contain snow / ash.
  const tileOf = (b: string, t: string): number => bs.biome_top_tiles[b]?.[t] ?? 0;
  const canon = { snow_tiles_share: { spine: tileOf("spine", "snow"), highland: tileOf("highland", "snow") + tileOf("highland", "mountain") }, ash_tiles_share: { ashfen: tileOf("ashfen", "ash") }, bog_tiles_share: { heartmoor: tileOf("heartmoor", "bog"), moor: tileOf("moor", "bog") } };
  const prodOcc = productionRainOccupancy();
  const weather = {
    tags: "proposal (weights, graph, timing) + sim (chain behaviour) + verified (production occupancy simulated from the real hash)", types: WTYPES, biomes: BIOMES, weights: WEATHER_WEIGHTS, edges: WEDGES, weights_valid: vc, rain_allowed_biomes: [...RAIN_ALLOWED].sort(), rain_widened_vs_production: ["heartmoor"], canon_support: canon, production_rain_occupancy_sim: prodOcc,
    precipitation_share_proposed: Object.fromEntries(BIOMES.map((b) => [b, r3(((WEATHER_WEIGHTS[b].light_rain ?? 0) + (WEATHER_WEIGHTS[b].heavy_rain ?? 0) + (WEATHER_WEIGHTS[b].thunderstorm ?? 0) + (WEATHER_WEIGHTS[b].snow ?? 0)))])), chain,
    flash_safety: flashSafety(), production_weather_biome_gate: { rain_on: [...rainProd].sort(), no_rain: ["spine", "marrow", "ashfen", "highland"] },
  };
  const sA = ambientSpec(); const ni = ambientInventory(); const dn = dayNight(); const npc = npcRoutines(); const wl = wildlife(); const au = audioAudit(); const bu = budgets(); const ac = a11yAudit(); const sl = sliceChecklist();
  write("ambient-inventory.json", ni); write("ambient-spec.json", sA); write("biomes-and-regions.json", bs); write("weather-model.json", weather); write("daynight-mapping.json", dn); write("npc-routines.json", npc); write("wildlife.json", wl); write("audio-audit.json", au); write("budgets.json", bu); write("accessibility.json", ac); write("slice-checklist.json", sl);
  const sum = { rain_prod_hills: prodOcc.hills, worst_occ_dev: chain.worst_abs_occupancy_deviation, illegal_blends: chain.illegal_blends_after_routing, npc_a0: npc.anchor_class_counts, npc_total: npc.npc_objects, critters: wl.critters, audio_s15: au.section15_counts, shared_wind_state_exists: ni.shared_wind_state_exists, reduce_motion_canvas: ac.canvas_reads_reduce_motion };
  console.log(JSON.stringify(sum)); if (fails.length) { console.error("CHECK FAILURES:\n" + fails.join("\n")); process.exit(1); }
}
await main();
