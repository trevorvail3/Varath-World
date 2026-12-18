/** Style D terrain: 24px tiles, painted base layers cached per (kind, variant, frame); neighbours intrude with organic, tile-continuous edges. */
import type { TerrainCtx, TerrainKind } from "../types.ts";
import { Buf, bayer, h2, pick, type Ramp } from "./d-kit.ts";
import { R } from "./d-pal.ts";
import { rng } from "../kit.ts";
import { C } from "./d-kit.ts";

const T = 24;
const PRIO: Record<TerrainKind, number> = { grass: 0, forest: 1, field: 2, dirt: 3, sand: 4, flag: 5, cobble: 6, water: 8, planks: 9 };
/** Periodic value noise (tiles seamlessly at 24px). */
function vnp(x: number, y: number, cell: number, s: number): number {
  const n = Math.max(1, Math.round(T / cell)); const fx = (x / T) * n, fy = (y / T) * n; const xi = Math.floor(fx), yi = Math.floor(fy); const u = fx - xi, v = fy - yi; const su = u * u * (3 - 2 * u), sv = v * v * (3 - 2 * v);
  const H = (a: number, b: number): number => h2(((a % n) + n) % n, ((b % n) + n) % n, s); const a = H(xi, yi), b = H(xi + 1, yi), c = H(xi, yi + 1), d = H(xi + 1, yi + 1);
  return a + (b - a) * su + (c - a) * sv + (a - b - c + d) * su * sv;
}
const baseCache = new Map<string, Buf>();

function tuft(b: Buf, x: number, y: number, hi: number, mid: number, lo: number, tall = 0): void {
  b.set(x, y, hi); b.set(x - 1, y + 1, mid); b.set(x + 1, y + 1, mid); b.set(x, y + 1, lo); if (tall) { b.set(x, y - 1, hi); b.set(x - 1, y, mid); }
}
function paintGrass(b: Buf, v: number, ramp: Ramp, dry: boolean): void {
  const r = rng(900 + v * 13 + (dry ? 5 : 0)); const G = ramp;
  for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) {
    const n = vnp(x, y, 12, 10 + v), n2 = vnp(x, y, 6, 30 + v); let t = 2.0 + (n - 0.5) * 1.0 + (n2 - 0.5) * 0.35; const dp = vnp(x, y, 12, 60 + v); if (!dry && dp > 0.72) { b.set(x, y, pick(R.grassDry, 1.8 + (n2 - 0.5) * 2, x, y)); continue; }
    b.set(x, y, pick(G, t, x, y));
  }
  const nT = dry ? 5 : 7; for (let i = 0; i < nT; i++) { const x = 1 + Math.floor(r() * 22), y = 1 + Math.floor(r() * 21); tuft(b, x, y, G[4]!, G[3]!, G[1]!, r() < 0.4 ? 1 : 0); }
  for (let i = 0; i < 3; i++) { const x = 1 + Math.floor(r() * 22), y = 2 + Math.floor(r() * 21); b.set(x, y, G[1]!); b.set(x + 1, y, G[1]!); }
  // long-grass patches: taller blades with warm tips and dark roots
  for (let cy = 0; cy < T; cy += 3) for (let cx = 0; cx < T; cx += 3) {
    if (vnp(cx, cy, 8, 90 + v) > 0.66 && h2(cx, cy, v) > 0.3) { const x = cx + (h2(cx, cy, 3) > 0.5 ? 1 : 0), y = cy + 1; b.set(x, y + 2, G[0]!); b.set(x, y + 1, G[1]!); b.set(x, y, G[3]!); b.set(x + (h2(cx, cy, 5) > 0.5 ? 1 : -1), y - 1, G[4]!); b.set(x + 1, y + 1, G[2]!); }
  }
  if (!dry) {
    // clover and the odd tiny flower
    const cl = (x: number, y: number): void => { b.set(x, y, R.moss[3]!); b.set(x + 1, y, R.moss[2]!); b.set(x, y + 1, R.moss[2]!); b.set(x + 1, y + 1, R.moss[4]!); };
    for (let i = 0; i < 2; i++) cl(2 + Math.floor(r() * 19), 3 + Math.floor(r() * 18));
    if (v % 2 === 0) { const x = 3 + Math.floor(r() * 17), y = 3 + Math.floor(r() * 17); const fc = [C("#f4ecd0"), C("#f0d060"), C("#c8a0e0")][v % 3]!; b.set(x, y, fc); b.set(x, y + 1, R.grass[1]!); }
  }
}
function paintForest(b: Buf, v: number): void {
  const r = rng(1300 + v * 17); const F = R.forest;
  for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) { const n = vnp(x, y, 8, 20 + v), n2 = vnp(x, y, 4, 70 + v); let t = 1.8 + (n - 0.5) * 1.0 + (n2 - 0.5) * 0.45; if (vnp(x, y, 12, 40 + v) > 0.75) t += 0.5; b.set(x, y, pick(F, t, x, y)); }
  for (let i = 0; i < 7; i++) { const x = 1 + Math.floor(r() * 22), y = 1 + Math.floor(r() * 22); const c = [R.ember[3]!, R.bark[4]!, R.moss[3]!, R.ember[2]!][Math.floor(r() * 4)]!; b.set(x, y, c); b.set(x + 1, y, R.bark[1]!); }
  for (let i = 0; i < 2; i++) { const x = 2 + Math.floor(r() * 16), y = 3 + Math.floor(r() * 18); const d = r() < 0.5 ? 1 : -1; b.set(x, y, R.bark[3]!); b.set(x + 1, y + (d > 0 ? 0 : 1), R.bark[2]!); b.set(x + 2, y + (d > 0 ? 1 : 0), R.bark[2]!); b.set(x + 3, y + 1, R.bark[1]!); }
  for (let i = 0; i < 5; i++) { const x = 1 + Math.floor(r() * 22), y = 1 + Math.floor(r() * 21); tuft(b, x, y, F[4]!, F[3]!, F[0]!); }
}
function paintDirt(b: Buf, v: number): void {
  const r = rng(1700 + v * 19); const D = R.dirt;
  for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) { const n = vnp(x, y, 8, 11 + v), n2 = vnp(x, y, 3, 55 + v); let t = 2.1 + (n - 0.5) * 1.0 + (n2 - 0.5) * 0.7; b.set(x, y, pick(D, t, x, y)); }
  for (let i = 0; i < 18; i++) { const x = Math.floor(r() * 24), y = Math.floor(r() * 24); b.set(x, y, r() < 0.5 ? D[1]! : D[3]!); }
  for (let i = 0; i < 4; i++) { const x = 1 + Math.floor(r() * 21), y = 1 + Math.floor(r() * 21); b.set(x, y, D[4]!); b.set(x + 1, y, D[3]!); b.set(x + 1, y + 1, D[0]!); b.set(x, y + 1, D[1]!); }
  const x = 3 + Math.floor(r() * 16), y = 4 + Math.floor(r() * 15); b.set(x, y, R.grass[3]!); b.set(x + 1, y + 1, R.grass[2]!); b.set(x - 1, y + 1, R.grass[1]!);
  for (let i = 0; i < 3; i++) { const x = Math.floor(r() * 20), y = 2 + Math.floor(r() * 19); b.hline(x, y, 3 + Math.floor(r() * 3), D[1]!); }
}
function paintCobble(b: Buf, v: number): void {
  const C_ = R.cobble; const rows: [number, number][] = [[0, 8], [8, 8], [16, 8]]; const r = rng(2100 + v * 23);
  b.rect(0, 0, T, T, C_[1]!);
  rows.forEach(([y0, h], ri) => {
    let x = -((ri * 4 + v * 3) % 7) - 2; while (x < T) {
      const w = 8 + Math.floor(r() * 5); const x0 = Math.max(0, x), x1 = Math.min(T, x + w - 1); const tone = 2.1 + (r() - 0.5) * 0.9;
      for (let j = 0; j < h - 1; j++) for (let i = x0; i < x1; i++) {
        const lx = i - x, ly = j; let c = pick(C_, tone + (h2(i, y0 + j, v) - 0.5) * 0.5, i, y0 + j);
        if (ly === 0) c = C_[3]!; if (lx === 0 && ly < h - 2) c = C_[3]!; if (ly === 0 && lx < 3) c = C_[4]!; if (ly === h - 2) c = C_[0]!; if (i === x1 - 1) c = C_[0]!;
        b.set(i, y0 + j, c);
      }
      if (r() < 0.45) b.set(x0 + 1 + Math.floor(r() * (w - 3)), y0 + 2, C_[4]!);
      x += w;
    }
  });
  for (let i = 0; i < 4; i++) { const x = Math.floor(r() * 22), y = Math.floor(r() * 22); if (b.get(x, y) === C_[1]!) { b.set(x, y, R.moss[2]!); b.set(x + 1, y, R.moss[1]!); } }
  for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) if (b.get(x, y) === C_[1]! && vnp(x, y, 10, 77 + v) > 0.6 && h2(x, y, 4) > 0.3) b.set(x, y, R.moss[1]!);
}
function paintFlag(b: Buf, v: number): void {
  const S = R.stone; const r = rng(2500 + v * 29); const cx = 10 + Math.floor(r() * 5), cy = 9 + Math.floor(r() * 5);
  b.rect(0, 0, T, T, S[0]!); const rects: [number, number, number, number][] = [[0, 0, cx, cy], [cx, 0, T - cx, cy + 2], [0, cy, cx + 2, T - cy], [cx + 2, cy + 2, T - cx - 2, T - cy - 2]];
  rects.forEach(([x, y, w, h], i) => {
    const tone = 2.1 + (r() - 0.5) * 0.8; for (let j = 0; j < h - 1; j++) for (let k = 0; k < w - 1; k++) {
      let c = pick(S, tone + (vnp(x + k, y + j, 6, 40 + i) - 0.5) * 1.3 + (h2(x + k, y + j, v) - 0.5) * 0.4, x + k, y + j); if (j === 0) c = S[3]!; if (k === 0) c = S[3]!; if (j === 0 && k < 3) c = S[4]!; if (j === h - 2) c = S[1]!; if (k === w - 2) c = S[1]!; b.set(x + k, y + j, c);
    }
  });
  for (let i = 0; i < 2; i++) { const x = 2 + Math.floor(r() * 19), y = 2 + Math.floor(r() * 19); b.line(x, y, x + 3, y + 2 + Math.floor(r() * 3), S[0]!); b.set(x + 1, y, S[1]!); }
  for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) { const m = vnp(x, y, 8, 120 + v); if (m > 0.62) { const c = b.get(x, y); if (c === S[0]! || c === S[1]! || h2(x, y, 9) < 0.35) b.set(x, y, pick(R.moss, 1.4 + (m - 0.62) * 8, x, y)); } }
}
function paintSand(b: Buf, v: number): void {
  const r = rng(2900 + v * 31); const S = R.sand;
  for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) { const n = vnp(x, y, 12, 5 + v); const rip = Math.sin((x * 0.5 + y * 0.9) + n * 5 + v) * 0.5; b.set(x, y, pick(S, 2.3 + (n - 0.5) * 1.1 + (rip > 0.42 ? -0.8 : rip < -0.42 ? 0.6 : 0), x, y)); }
  for (let i = 0; i < 12; i++) b.set(Math.floor(r() * 24), Math.floor(r() * 24), r() < 0.5 ? S[4]! : S[1]!);
  for (let i = 0; i < 2; i++) { const x = 2 + Math.floor(r() * 19), y = 2 + Math.floor(r() * 19); b.set(x, y, R.cobble[4]!); b.set(x + 1, y, R.cobble[3]!); b.set(x + 1, y + 1, R.cobble[1]!); }
}
function paintPlanks(b: Buf, v: number): void {
  const W = R.wood; const r = rng(3300 + v * 37); b.rect(0, 0, T, T, W[0]!);
  for (let k = 0; k < 4; k++) {
    const y0 = k * 6; const tone = 2.2 + (r() - 0.5) * 0.9; const joint = 6 + Math.floor(r() * 12);
    for (let j = 0; j < 5; j++) for (let x = 0; x < T; x++) {
      const grain = Math.sin(x * 0.7 + k * 3 + v + j * 0.6) * 0.3 + (vnp(x, y0 + j, 4, 14 + k) - 0.5) * 0.9; let c = pick(W, tone + grain, x, y0 + j); if (j === 0) c = W[4]!; if (j === 4) c = W[1]!; if (x === joint) c = W[0]!; b.set(x, y0 + j, c);
    }
    for (const nx of [1, 22]) { b.set(nx, y0 + 2, W[0]!); b.set(nx - 1, y0 + 1, W[4]!); }
  }
}
function paintField(b: Buf, v: number): void {
  const D = R.dirt; const r = rng(3700 + v * 41);
  for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) {
    const col = (x + 1) % 6; let c: number; if (col === 0 || col === 1) c = pick(D, 0.6 + (col === 1 ? 0.5 : 0) + (h2(x, y, v) - 0.5) * 0.5, x, y); else if (col === 2) c = D[3]!; else if (col === 5) c = D[1]!; else c = pick(D, 2.0 + (h2(x, y, v + 4) - 0.5) * 0.9, x, y);
    b.set(x, y, c);
  }
  for (let rr = 0; rr < 4; rr++) for (let rowY = 2; rowY < T; rowY += 6) {
    const cx = rr * 6 + 4 - 1; const y = rowY + ((rr + v) % 2); const grown = (v + rr) % 3; const G = R.leaf;
    b.set(cx, y + 2, G[0]!); b.set(cx, y + 1, G[2]!); b.set(cx - 1, y, G[3]!); b.set(cx + 1, y + 1, G[3]!); b.set(cx, y, G[4]!);
    if (grown > 0) { b.set(cx + 1, y - 1, G[4]!); b.set(cx - 1, y + 1, G[2]!); } if (grown > 1) b.set(cx, y - 1, R.thatch[4]!);
  }
  void r;
}
const SIN = Math.sin;
function paintWater(b: Buf, v: number, f: number, nb: TerrainCtx["nb"] | null): void {
  const W = R.water; const ph = (f * Math.PI) / 2;
  for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) {
    const w1 = SIN((x + v * 5) * 0.55 + y * 0.32 - ph), w2 = SIN((x * 0.3 - y * 0.62) + ph * 1 + v), w3 = SIN((x * 0.2 + y * 0.15) - ph * 0.5 + v * 2);
    let t = 2.0 + (w1 * 0.4 + w2 * 0.35 + w3 * 0.25) * 0.85; const crest = SIN((x + v * 3) * 0.8 + y * 1.7 + ph * 1 + w3 * 1.5) + SIN(x * 0.5 - y * 0.35 + ph * 2);
    let c = pick(W, t, x, y); if (crest > 1.65 && (x + y) % 2 === 0) c = W[4]!; else if (crest > 1.9) c = W[5]!;
    b.set(x, y, c);
  }
  for (let i = 0; i < 3; i++) { const x = Math.floor(h2(i, v, f + 3) * 22) + 1, y = Math.floor(h2(v, i, f + 9) * 22) + 1; if (h2(x, y, f) < 0.55) { b.set(x, y, W[5]!); } }
  if (nb) {
    const lit = (k: TerrainKind): boolean => k !== "water";
    const shade = (x: number, y: number, a: number, col: number): void => { if (bayer(x, y) < a) b.set(x, y, col); };
    // bank reflections / dock shadow / shallow ring, rippled with the frame
    for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) {
      const wob = Math.round(SIN(y * 1.1 + ph + v) * 1.2), wobx = Math.round(SIN(x * 0.9 + ph * 1.3) * 1);
      if (lit(nb.n) && y < 7) { const dark = nb.n === "planks" ? W[0]! : R.leaf[1]!; shade(x + wob, y, (1 - y / 7) * (nb.n === "planks" ? 1.0 : 0.7) * (h2(x + wob, 1, 2) > 0.3 ? 1 : 0.4), dark); }
      if (lit(nb.s) && y > 20) { shade(x, y, ((y - 20) / 4) * 0.45, W[3]!); if (nb.s === "planks") shade(x, y, ((y - 20) / 4) * 0.6, W[0]!); }
      if (lit(nb.w) && x < 5) shade(x, y + wobx, (1 - x / 5) * 0.6, nb.w === "planks" ? W[0]! : (nb.w === "sand" ? W[3]! : R.leaf[1]!));
      if (lit(nb.e) && x > 18) shade(x, y + wobx, ((x - 18) / 5) * 0.6, nb.e === "planks" ? W[0]! : (nb.e === "sand" ? W[3]! : R.leaf[1]!));
    }
  }
}

function base(kind: TerrainKind, v: number, f = 0): Buf {
  const key = `${kind}|${v}|${f}`; let b = baseCache.get(key); if (b) return b; b = new Buf(T, T);
  switch (kind) {
    case "grass": paintGrass(b, v, R.grass, false); break; case "forest": paintForest(b, v); break; case "dirt": paintDirt(b, v); break; case "cobble": paintCobble(b, v); break;
    case "flag": paintFlag(b, v); break; case "sand": paintSand(b, v); break; case "planks": paintPlanks(b, v); break; case "field": paintField(b, v); break; case "water": paintWater(b, v, f, null); break;
  }
  baseCache.set(key, b); return b;
}

/** Edge depth profile along an edge coordinate u: tapered so adjacent tiles always meet at the same depth. */
function depth(u: number, kind: TerrainKind, v: number, side: number): number {
  const [base_, amp] = kind === "cobble" || kind === "flag" ? [1.6, 1.4] : kind === "water" ? [3.2, 1.8] : kind === "sand" ? [2.6, 2.0] : [2.4, 2.6]; const ph1 = (v * 1.7 + side * 2.1), ph2 = (v * 2.9 + side * 0.7);
  const taper = Math.pow(Math.sin((Math.PI * (u + 0.5)) / T), 0.55); const n = 0.6 * SIN((u / T) * Math.PI * 2 * 2 + ph1) + 0.4 * SIN((u / T) * Math.PI * 2 * 3 + ph2);
  const j = (h2(Math.floor(u / 2), side, v) - 0.5) * 1.1 * taper; return base_ + (amp * n + j) * taper;
}

export function terrain(kind: TerrainKind, v: number, ctx: TerrainCtx): HTMLCanvasElement {
  const out = new Buf(T, T); const own = base(kind, v, kind === "water" ? ctx.frame : 0);
  if (kind === "water") { paintWater(out, v, ctx.frame, ctx.nb); return out.toCanvas(); }
  out.d.set(own.d);
  const nb = ctx.nb; const mask = new Array<TerrainKind | null>(T * T).fill(null); const dist = new Float32Array(T * T).fill(99);
  const put = (x: number, y: number, k: TerrainKind, d: number): void => { const i = y * T + x; const cur = mask[i]; if (!cur || PRIO[k] > PRIO[cur]) { mask[i] = k; dist[i] = d; } else if (cur === k && d < dist[i]!) dist[i] = d; };
  const sides: [keyof TerrainCtx["nb"], number][] = [["n", 0], ["s", 1], ["w", 2], ["e", 3]];
  for (const [key, si] of sides) {
    const k = nb[key]; if (PRIO[k] <= PRIO[kind] || k === kind) continue;
    for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) {
      const u = si < 2 ? x : y; const dd = depth(u, k, v, si); const e = si === 0 ? y : si === 1 ? T - 1 - y : si === 2 ? x : T - 1 - x; if (e < dd) put(x, y, k, dd - e);
    }
  }
  const corners: [keyof TerrainCtx["nb"], number, number][] = [["nw", -0.5, -0.5], ["ne", T - 0.5, -0.5], ["sw", -0.5, T - 0.5], ["se", T - 0.5, T - 0.5]];
  for (const [key, cx, cy] of corners) {
    const k = nb[key]; if (PRIO[k] <= PRIO[kind] || k === kind) continue; const nbx = key[1] === "w" ? "w" : "e", nby = key[0] === "n" ? "n" : "s";
    if (nb[nbx as "w"] === k && nb[nby as "n"] === k) continue;
    for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) { const d = Math.hypot(x - cx, y - cy); const rr = 3.4 + (h2(x >> 1, y >> 1, v + 7) - 0.5) * 1.6; if (d < rr) put(x, y, k, rr - d); }
  }
  for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) {
    const k = mask[y * T + x]; if (!k) continue; const src = base(k, v, 0); let c = src.get(x, y); const dd = dist[y * T + x]!;
    // lip: the very edge of the intruding material gets a deep shadow line + a bright catch-light on its top-left
    if (dd < 1.15) {
      if (k === "water") c = bayer(x, y) < 0.5 ? R.water[5]! : R.water[4]!; else if (k === "dirt" || k === "field") c = R.dirt[1]!; else if (k === "cobble") c = R.cobble[0]!; else if (k === "flag") c = R.stone[1]!; else if (k === "sand") c = R.sand[4]!; else if (k === "planks") c = R.wood[0]!;
    } else if (dd < 2.2 && k === "water") c = R.water[3]!; else if (dd < 2.2 && k === "sand") c = R.sand[3]!;
    out.set(x, y, c);
  }
  // wet-sand / ambient occlusion where the lower terrain meets a raised material
  for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) {
    if (mask[y * T + x]) continue; let adj: TerrainKind | null = null; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) { const k = mask[(y + dy) * T + x + dx]; if (x + dx >= 0 && x + dx < T && y + dy >= 0 && y + dy < T && k) adj = k; }
    if (adj === "water") out.set(x, y, R.sand[1]!); else if (adj === "cobble" || adj === "flag") out.blend(x, y, R.grass[0]!, 0.45); else if (adj === "dirt") { if (bayer(x, y) < 0.35) out.blend(x, y, R.dirt[0]!, 0.35); }
  }
  // grass blades hanging over harder edges
  const low = (k: TerrainKind): boolean => k === "grass" || k === "forest";
  if (kind === "dirt" || kind === "cobble" || kind === "flag" || kind === "sand" || kind === "field") for (const [key, si] of sides) {
    if (!low(nb[key]) || PRIO[nb[key]] >= PRIO[kind]) continue; const G = nb[key] === "forest" ? R.forest : R.grass;
    for (let u = 0; u < T; u++) { const hh = h2(u, si + 11, v); if (hh > 0.34) continue; const len = hh < 0.12 ? 2 : 1; for (let d = 0; d < len; d++) { const [x, y] = si === 0 ? [u, d] : si === 1 ? [u, T - 1 - d] : si === 2 ? [d, u] : [T - 1 - d, u]; out.set(x, y, d === 0 ? G[2]! : G[3]!); } }
  }
  return out.toCanvas();
}
