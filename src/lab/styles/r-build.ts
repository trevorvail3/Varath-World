/**
 * R buildings (Medieval Pixel Fantasy). Every building is composed from authored parts (stone courses, plaster + timber frame, roof planes with
 * their own tile/slate/shingle/thatch courses, dormers, gables, chimneys, signs, awnings) in a fixed 3/4 top-down view, light from the top-left.
 * Colour only from cfg.pal; weathering only from cfg.mood.weather. Sprites are cached per (cfg.id, kind); makeLit reuses the same geometry.
 * Sprite = (w*24) x ((h+up)*24); anchor ax = 0, ay = canvas height. The bottom GS px are a ground strip (doorstep, spill, ambient occlusion).
 */
import type { BuildingKindX, LitSprite } from "../types.ts";
import { BUILDING_SHAPES } from "../types.ts";
import type { Sprite } from "../kit.ts";
import { Buf, h2, vn, pick, bayer, C, mixC, SHADOW, slab, type Ramp } from "./d-kit.ts";
import type { RCfg } from "./r-cfg.ts";
import type { Pal } from "./r-pal.ts";

const T = 24, GS = 6;
type RL = number[];
type RN = Record<"plaster" | "wood" | "weathered" | "iron" | "cobble" | "slate" | "stone" | "moss" | "grass" | "roof" | "thatch" | "fire" | "ember" | "brass" | "steel" | "leather" | "water" | "mossStone" | "bloomRed" | "bloomGold" | "bloomWhite", Ramp>;
type PP = Omit<Pal, "R"> & { R: RN };
interface Win { x: number; y: number; w: number; h: number; mx: boolean; my: boolean; arch?: boolean }
interface Ctx { b: Buf; W: number; H: number; P: PP; wea: number; lush: number; seed: number; base: number; wins: Win[]; door?: { x: number; y: number; w: number; h: number; lit: boolean }; forge?: { x: number; y: number; w: number; h: number }; wall: "plaster" | "stone" | "plank" }
interface Out { spr: Sprite; wins: Win[]; door?: Ctx["door"]; forge?: Ctx["forge"]; lit: number[] }
const kseed = (k: string): number => { let s = 7; for (let i = 0; i < k.length; i++) s = (s * 31 + k.charCodeAt(i)) | 0; return Math.abs(s) % 997; };
const q = (v: number, s = 0.5): number => Math.round(v / s) * s;
const K = (v: number, a: number, b: number): number => Math.max(a, Math.min(b, v));

// ---------------------------------------------------------------- walls
/** Coursed masonry as a pixel function: rows of varying height, blocks of varying length, lit top/left edges, shadowed mortar. */
function stoneFn(c: Ctx, R: RL, y0: number, ch: number, bw: number, bias: number, moss: number, seed: number, x0: number, x1: number): (x: number, y: number) => number {
  const rows: { y: number; h: number; xs: number[] }[] = []; let yy = y0, r = 0;
  while (yy < c.H + 20) { const rh = ch + (h2(r, 3, seed) > 0.62 ? 1 : 0) - (h2(r, 4, seed) > 0.85 ? 1 : 0); const xs = [x0 - 20 + Math.floor(h2(r, 1, seed) * bw)]; while (xs[xs.length - 1]! < x1 + 20) xs.push(xs[xs.length - 1]! + bw - 3 + Math.floor(h2(xs.length, r, seed + 2) * 8)); rows.push({ y: yy, h: rh, xs }); yy += rh; r++; }
  const rowAt = (y: number): number => { let lo = 0, hi = rows.length - 1; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (rows[m]!.y <= y) lo = m; else hi = m - 1; } return lo; };
  return (x, y) => {
    const ri = rowAt(y), row = rows[ri]!; let k = 0; while (k + 1 < row.xs.length && row.xs[k + 1]! <= x) k++; const bx = row.xs[k]!, ex = (row.xs[k + 1] ?? bx + bw);
    const rx = x - bx, ry = y - row.y; let t = 2.25 + bias + (q(h2(k, ri, seed) - 0.5, 0.25)) * 1.5 + 0.38 - 0.75 * K((x - x0) / Math.max(1, x1 - x0), 0, 1);
    if (ry === 0) t += 0.9; else if (ry === row.h - 1) t -= 1.5; else if (rx === 0) t += 0.5; if (rx === ex - bx - 1) t -= 1.1;
    if (ry <= 1 && rx <= 2 && h2(k, ri, seed + 9) < 0.1) t -= 1.4;
    let col = pick(R, t, x, y, 0.3);
    if (moss > 0.05 && ry >= row.h - 3 && rx > 1 && h2(k, ri, seed + 3) < moss * 0.55 && rx < 5 + Math.floor(h2(k, ri, seed + 4) * 6)) col = pick(c.P.R.moss, 1.2 + (ry === row.h - 3 ? 0.9 : 0) + (rx % 3 === 0 ? 0.4 : 0), x, y, 0.3);
    return col;
  };
}
/** Plaster: broad hand-trowelled patches (hard-edged, quantised), darker under the eaves, with weather cracks added separately. */
function plasterFn(_c: Ctx, R: RL, y0: number, x0: number, x1: number, seed: number, bias = 0): (x: number, y: number) => number {
  return (x, y) => { const p = q((vn(x / 9, y / 7, seed) - 0.5) * 2, 0.5) * 0.35; let t = 2.7 + bias + p + 0.35 - 0.7 * K((x - x0) / Math.max(1, x1 - x0), 0, 1); const ly = y - y0; if (ly < 9) t -= (9 - ly) * 0.09; return pick(R, t, x, y, 0.28); };
}
function plankFn(R: RL, y0: number, x0: number, x1: number, seed: number, bias = 0): (x: number, y: number) => number {
  return (x, y) => { const bi = Math.floor((x - x0) / 5), rx = (x - x0) % 5; let t = 2.3 + bias + q(h2(bi, 1, seed) - 0.5, 0.25) * 1.6 + 0.3 - 0.6 * K((x - x0) / Math.max(1, x1 - x0), 0, 1); if (rx === 0) t += 0.7; else if (rx === 4) t -= 1.2; if (h2(bi, (y - y0) >> 4, seed + 6) > 0.9 && (y - y0) % 16 < 2) t -= 1.0; if ((bi * 5 + y) % 23 === 0 && rx === 2) t -= 0.9; return pick(R, t, x, y, 0.28); };
}
const fill = (c: Ctx, x0: number, y0: number, x1: number, y1: number, fn: (x: number, y: number) => number): void => { for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) c.b.set(x, y, fn(x, y)); };
const tri = (c: Ctx, cx: number, base: number, apex: number, half: number, fn: (x: number, y: number) => number): void => { for (let y = apex; y < base; y++) { const t = (y - apex) / Math.max(1, base - apex); const hw = Math.round(half * t); for (let x = cx - hw; x <= cx + hw; x++) c.b.set(x, y, fn(x, y)); } };
/** Dither a soft shadow band on whatever is already painted (eave shadow). */
function shade(c: Ctx, x0: number, x1: number, y0: number, depth: number, a = 0.42): void { for (let j = 0; j < depth; j++) { const k = 1 - j / depth; for (let x = x0; x < x1; x++) if (c.b.has(x, y0 + j) && bayer(x, y0 + j) < k * 0.9) c.b.blend(x, y0 + j, SHADOW, a); } }
const woodRamp = (c: Ctx, i: number): RL => (h2(i, c.seed, 5) < c.wea * 0.55 ? c.P.R.weathered : c.P.R.wood);
function beamV(c: Ctx, x: number, y0: number, y1: number, W: RL, w = 3): void { for (let y = y0; y < y1; y++) { c.b.set(x, y, W[3]!); c.b.set(x + 1, y, W[2]!); if (w > 2) c.b.set(x + 2, y, W[1]!); if (w > 3) c.b.set(x + 3, y, W[1]!); } }
function beamH(c: Ctx, x0: number, x1: number, y: number, W: RL, h = 3, shadow = true): void { for (let x = x0; x < x1; x++) { c.b.set(x, y, W[3]!); for (let j = 1; j < h - 1; j++) c.b.set(x, y + j, W[2]!); c.b.set(x, y + h - 1, W[1]!); if (shadow && bayer(x, y) < 0.8) c.b.blend(x, y + h, SHADOW, 0.3); } }
function brace(c: Ctx, xa: number, ya: number, xb: number, yb: number, W: RL): void { c.b.line(xa, ya - 1, xb, yb - 1, W[3]!); c.b.line(xa, ya, xb, yb, W[2]!); c.b.line(xa, ya + 1, xb, yb + 1, W[1]!); }
/** Timber frame over a plaster field: posts at given xs, a rail line, optional braces. */
function timberFrame(c: Ctx, x0: number, x1: number, y0: number, y1: number, posts: number[], rails: number[], braces: [number, number, boolean][]): void {
  const all = [x0, ...posts, x1 - 3]; const Wd = woodRamp(c, 1);
  for (const [i, ry, up] of braces) { const a = all[i]! + 3, bb = all[i + 1]!; if (bb - a < 8) continue; if (up) brace(c, a, ry + 12, bb, ry + 1, woodRamp(c, i + 7)); else brace(c, a, ry + 1, bb, ry + 12, woodRamp(c, i + 9)); }
  for (const ry of rails) beamH(c, x0, x1, ry, Wd, 3);
  beamH(c, x0, x1, y0, Wd, 3, false);
  for (let i = 0; i < all.length; i++) beamV(c, all[i]!, y0 + 2, y1, woodRamp(c, i + 3));
}
/** Cracked plaster showing the masonry under it, plus water streaks. Driven by weather. */
function cracks(c: Ctx, x0: number, x1: number, y0: number, y1: number, R: Ramp): void {
  const n = Math.round(c.wea * 4.2); for (let i = 0; i < n; i++) {
    const cx = x0 + 6 + Math.floor(h2(i, c.seed, 21) * (x1 - x0 - 16)), cy = y0 + 4 + Math.floor(h2(i, c.seed, 22) * (y1 - y0 - 14)); const w = 4 + Math.floor(h2(i, c.seed, 23) * 5), h = 3 + Math.floor(h2(i, c.seed, 24) * 3);
    for (let j = 0; j < h; j++) for (let k = 0; k < w; k++) { if (j === 0 && (k === 0 || k === w - 1)) continue; const jj = h2(k, j, c.seed + i) > 0.7 ? 1 : 0; if (k + jj < w) c.b.set(cx + k, cy + j, (j === h - 1 || k === w - 1) ? R[1]! : (j === 0 ? R[2]! : R[3]!)); }
    c.b.set(cx + 1, cy + h, c.P.R.plaster[1]!); c.b.set(cx + w - 1, cy - 1, c.P.R.plaster[1]!);
  }
}
function streak(c: Ctx, x: number, y: number, len: number, a = 0.3): void { if (c.wea < 0.28 && h2(x, y, c.seed) > c.wea * 2) return; for (let j = 0; j < len; j++) if (c.b.has(x, y + j) && bayer(x, y + j) < 1 - j / (len + 2)) c.b.blend(x, y + j, c.P.R.plaster[0]!, a); }

// ---------------------------------------------------------------- openings
interface WinO { shut?: "open" | "none"; sc?: Ramp; bars?: boolean; lintel?: Ramp; box?: boolean; mx?: boolean; my?: boolean; rec?: boolean; round?: boolean; stripe?: boolean }
function win(c: Ctx, x: number, y: number, w: number, h: number, o: WinO = {}): void {
  const b = c.b, P = c.P, W = P.R.wood, S = P.R.slate; const mx = o.mx ?? w >= 9, my = o.my ?? h >= 10;
  const L = o.lintel;
  if (L) { for (let i = -3; i < w + 3; i++) { b.set(x + i, y - 5, L[3]!); b.set(x + i, y - 4, L[2]!); b.set(x + i, y - 3, L[1]!); } b.set(x - 3, y - 5, L[4]!); for (let i = 0; i < w; i++) if (bayer(x + i, y) < 0.5) b.blend(x + i, y - 2, SHADOW, 0.3); }
  for (let j = -2; j < h + 2; j++) for (let i = -2; i < w + 2; i++) { if (o.round && Math.hypot(i - (w - 1) / 2, j - (h - 1) / 2) > w / 2 + 2.2) continue; const edge = i < 0 || j < 0 || i >= w || j >= h; if (!edge) continue; b.set(x + i, y + j, (j < 0 || i < 0) ? (i === -2 || j === -2 ? W[4]! : W[3]!) : (j >= h || i >= w) ? (i === w + 1 || j === h + 1 ? W[0]! : W[1]!) : W[2]!); }
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { if (o.round && Math.hypot(i - (w - 1) / 2, j - (h - 1) / 2) > w / 2 + 0.3) continue; let t = 1.1 + (1 - j / h) * 0.8; if (j < 2) t -= 0.7; if ((i + j) % 6 === 1 && i < w * 0.65 && j < h * 0.8) t = 3.4; b.set(x + i, y + j, pick(S, t, x + i, y + j, 0.2)); }
  if (mx) b.vline(x + (w >> 1), y, h, W[1]!); if (my) b.hline(x, y + (h >> 1), w, W[1]!);
  if (o.bars) for (let i = 1; i < w; i += 3) { b.vline(x + i, y - 1, h + 2, P.R.iron[2]!); b.set(x + i, y - 1, P.R.iron[4]!); b.vline(x + i + 1, y, h, P.R.iron[0]!); }
  for (let i = -3; i < w + 3; i++) { b.set(x + i, y + h + 2, c.wall === "stone" ? P.R.cobble[3]! : W[3]!); b.set(x + i, y + h + 3, c.wall === "stone" ? P.R.cobble[1]! : W[1]!); }
  if (o.shut === "open") { const sc = o.sc ?? P.CLOTH[3]!, sw = Math.max(3, Math.min(5, (w >> 1) + 1));
    for (const side of [-1, 1]) { const sx = side < 0 ? x - 3 - sw : x + w + 2; for (let j = -2; j < h + 3; j++) for (let i = 0; i < sw; i++) { let t = 2.1 + (side < 0 ? 0.5 : -0.2); if (i === (side < 0 ? 0 : sw - 1)) t += (side < 0 ? 0.9 : -1.2); if (i === 1 && sw >= 4) t -= 0.7; if (j === Math.floor(h * 0.3) || j === Math.floor(h * 0.75)) t -= 0.9; b.set(sx + i, y + j, pick(sc, t, sx + i, y + j, 0.2)); } b.set(side < 0 ? sx + sw - 1 : sx, y + 1, P.R.iron[1]!); b.set(side < 0 ? sx + sw - 1 : sx, y + h - 2, P.R.iron[1]!); } }
  if (o.box) { const by = y + h + 4; b.rect(x - 2, by, w + 4, 4, W[2]!); b.hline(x - 2, by, w + 4, W[3]!); b.hline(x - 2, by + 3, w + 4, W[0]!);
    for (let i = -1; i < w + 1; i++) { const hh = 1 + (h2(i, c.seed, 31) > 0.5 ? 1 : 0); b.set(x + i, by - 1, P.R.grass[2 + (i & 1)]!); if (hh > 1) b.set(x + i, by - 2, P.R.grass[3]!); if (h2(i, c.seed, 32) < 0.25 + c.lush * 0.4 && i % 2 === 0) { const fl = [P.R.bloomRed, P.R.bloomGold, P.R.bloomWhite][Math.floor(h2(i, c.seed, 33) * 3)]!; b.set(x + i, by - 2 - (hh - 1), fl[3]!); } } if (c.wall === "plaster") streak(c, x + 1, by + 4, 7); }
  else if (c.wall === "plaster") { streak(c, x + 1, y + h + 4, 8 + Math.floor(h2(x, y, 4) * 6)); streak(c, x + w - 3, y + h + 4, 5 + Math.floor(h2(x, y, 5) * 5)); }
  if (o.rec !== false) c.wins.push({ x, y, w, h, mx, my });
}
interface DoorO { arch?: boolean; lintel: Ramp; wide?: number }
/** Open doorway: dark interior with floor planks, an open leaf on the hinge side, timber jambs, a heavy lintel and two stone steps. */
function doorway(c: Ctx, x: number, y: number, w: number, h: number, o: DoorO): void {
  const b = c.b, P = c.P, W = P.R.wood, L = o.lintel;
  for (let j = -4; j < h; j++) for (let i = -3; i < w + 3; i++) { if (j >= 0 && i >= 0 && i < w) continue; if (j < 0 && (i < -3 || i >= w + 3)) continue; const left = i < 0, top = j < 0; b.set(x + i, y + j, top ? (j === -4 ? L[4]! : j === -3 ? L[3]! : j === -2 ? L[2]! : L[1]!) : left ? (i === -3 ? W[4]! : W[3]!) : (i === w + 2 ? W[0]! : W[1]!)); }
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { if (o.arch && j < 5 && Math.hypot(i - (w - 1) / 2, j - 5) > w / 2 + 0.6) { b.set(x + i, y + j, L[2]!); continue; } let t = 0.2 + (j / h) * 0.55; if (j < 4) t = 0; b.set(x + i, y + j, pick(W, t, x + i, y + j, 0.3)); }
  for (let i = 0; i < w; i++) { b.set(x + i, y + h - 3, W[1]!); b.set(x + i, y + h - 2, W[2]!); b.set(x + i, y + h - 1, (i & 3) === 0 ? W[1]! : W[3]!); }
  for (let j = 2; j < h - 3; j++) { b.set(x, y + j, W[3]!); b.set(x + 1, y + j, W[2]!); b.set(x + 2, y + j, j % 7 === 3 ? W[1]! : W[2]!); } b.set(x, y + 5, P.R.iron[3]!); b.set(x + 1, y + 5, P.R.iron[2]!); b.set(x, y + h - 8, P.R.iron[3]!); b.set(x + 1, y + h - 8, P.R.iron[2]!);
  for (let i = 0; i < w + 6; i++) { if (bayer(x - 3 + i, y - 1) < 0.5) b.blend(x - 3 + i, y - 1 + 0, SHADOW, 0.0); }
  slab(b, x - 5, y + h, w + 10, 3, P.R.cobble, (xx, yy) => (h2(xx >> 2, yy, c.seed) - 0.5)); slab(b, x - 8, y + h + 3, w + 16, 3, P.R.cobble, (xx, yy) => (h2(xx >> 2, yy + 5, c.seed) - 0.5));
  c.door = { x, y, w, h, lit: true };
}
function doubleDoor(c: Ctx, x: number, y: number, w: number, h: number): void {
  const b = c.b, P = c.P, W = P.R.wood, I = P.R.iron, St = P.R.cobble;
  for (let j = -6; j < h; j++) for (let i = -4; i < w + 4; i++) { if (j >= 0 && i >= 0 && i < w) continue; const top = j < 0; b.set(x + i, y + j, top ? (j === -6 ? St[4]! : j <= -4 ? St[3]! : j === -1 ? St[0]! : St[2]!) : i < 0 ? (i === -4 ? St[4]! : St[3]!) : (i === w + 3 ? St[0]! : St[1]!)); }
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { if (j < 5 && Math.hypot(i - (w - 1) / 2, j - 5) > w / 2 + 0.6) { b.set(x + i, y + j, St[1]!); continue; } const half = i < w / 2; let t = 1.7 + (half ? 0.3 : -0.1) + (((i % 4) === 0) ? 0.5 : 0) - ((i % 4) === 3 ? 0.8 : 0); if (i === (w >> 1) - 1 || i === w >> 1) t = 0.2; b.set(x + i, y + j, pick(W, t, x + i, y + j, 0.2)); }
  for (const jy of [7, h - 14, h - 5]) for (let i = 0; i < w; i++) { if (i === (w >> 1) - 1 || i === w >> 1) continue; b.set(x + i, y + jy, I[3]!); b.set(x + i, y + jy + 1, I[2]!); b.set(x + i, y + jy + 2, I[0]!); if (i % 5 === 2) b.set(x + i, y + jy + 1, I[4]!); }
  for (const hx of [(w >> 1) - 4, (w >> 1) + 3]) { for (const rr of [[0, -1], [1, 0], [0, 1], [-1, 0]]) b.set(x + hx + rr[0]!, y + (h >> 1) + rr[1]!, P.R.brass[2]!); b.set(x + hx, y + (h >> 1), P.R.brass[0]!); b.set(x + hx - 1, y + (h >> 1) - 1, P.R.brass[4]!); }
  for (let i = 0; i < w; i += 1) { const t = i / w; if (bayer(x + i, y + 2) < 0.5 - t * 0.2) b.blend(x + i, y + 1 + (i % 2), SHADOW, 0.4); }
  slab(b, x - 7, y + h, w + 14, 3, St, (xx, yy) => (h2(xx >> 2, yy, c.seed) - 0.5)); slab(b, x - 11, y + h + 3, w + 22, 3, St, (xx, yy) => (h2(xx >> 2, yy + 5, c.seed) - 0.5));
  c.door = { x, y, w, h, lit: false };
}

// ---------------------------------------------------------------- roofs
type RStyle = "tile" | "slate" | "thatch" | "shingle";
interface RoofO { x0: number; x1: number; top: number; bot: number; hipL?: number; hipR?: number; R: RL; st: RStyle; seed: number; sag?: number; moss?: number; miss?: number }
function roof(c: Ctx, o: RoofO): void {
  const b = c.b, P = c.P, { x0, x1, top, bot, R, st, seed } = o; const hl = o.hipL ?? 0, hr = o.hipR ?? 0, moss = o.moss ?? c.wea, miss = o.miss ?? c.wea; const ch = st === "tile" ? 5 : st === "slate" ? 4 : st === "shingle" ? 4 : 7; const span = x1 - x0;
  for (let y = top - 1; y < bot + (st === "thatch" ? 6 : 0); y++) {
    const t = K((y - top) / (bot - top), 0, 1); const inL = Math.round(x0 + hl * (1 - t)), inR = Math.round(x1 - hr * (1 - t));
    for (let x = inL; x < inR; x++) {
      const u = (x - x0) / span; const sg = o.sag ? Math.round(o.sag * Math.sin(Math.PI * u)) : 0; if (y < top + sg) continue;
      let yb = bot; if (st === "thatch") yb = bot + 2 + Math.floor(h2(x >> 1, 0, seed) * 4); if (y >= yb) continue;
      const cy = y - top, row = Math.floor(cy / ch), ry = cy % ch; let t2: number; let col = 0; let special = false;
      if (st === "thatch") {
        const sgm = Math.floor((cy + ((x * 3) % 5)) / 7); t2 = 2.2 + q(h2(x, sgm, seed) - 0.5, 0.25) * 1.8; if ((cy % 14) === 6) t2 -= 0.8; if (h2(x >> 1, row, seed + 3) > 0.93) t2 += 0.8;
        if (vn(x / 8, y / 6, seed + 2) > 0.8 - o.miss! * 0.22 && o.miss! > 0.3) t2 += 0.9;
        if (y >= bot - 1) t2 -= 0.5 + (y - bot + 1) * 0.15;
      } else {
        const tw = st === "tile" ? 7 : st === "slate" ? 5 : 4 + (h2(row, 0, seed) > 0.5 ? 1 : 0); const off = st === "shingle" ? Math.floor(h2(row, 7, seed) * tw) : (row & 1) * (tw >> 1) + 1; const xr = x - x0 + off, colI = Math.floor(xr / tw), rx = ((xr % tw) + tw) % tw;
        t2 = 2.05 + q(h2(colI, row, seed) - 0.5, 0.25) * (st === "slate" ? 1.1 : 1.7); if (ry === ch - 1) t2 -= 1.1; else if (ry === ch - 2) t2 += 0.55; else if (ry === 0 && st !== "tile") t2 += 0.25; if (rx === tw - 1) t2 -= 0.55; if (st === "slate" && ry === ch - 1 && (rx === 0 || rx === tw - 1)) t2 += 0.9;
        if (h2(colI, row, seed + 11) < miss * 0.022 && ry < ch) { special = true; col = ry === 0 ? P.R.weathered[3]! : ry === ch - 1 ? P.R.weathered[0]! : P.R.weathered[1]!; }
        if (!special && moss > 0.08 && ry >= 1 && vn(x / 7, y / 5, seed + 5) > 0.86 - moss * 0.24 - t * 0.04 && h2(colI, row, seed + 6) > (ry >= ch - 2 ? 0.2 : 0.55)) { special = true; col = pick(P.R.moss, 0.9 + (ry === ch - 2 ? 0.9 : 0) + (rx & 1) * 0.4, x, y, 0.3); } // clumped patches that cross courses, not one stripe per course
      }
      if (!special) { t2 += 0.55 - 1.0 * u + (1 - t) * 0.12; if (x === inL) t2 += 1.0; if (x === inR - 1) t2 -= 1.2; col = pick(R, t2, x, y, 0.22); }
      if (st === "thatch" && moss > 0.35 && vn(x / 13, y / 9, seed + 9) > 0.9 - moss * 0.16 && y > top + 6) col = pick(P.R.moss, 1.3 + (h2(x, y, 2) > 0.7 ? 0.8 : 0), x, y, 0.3);
      b.set(x, y, col);
    }
  }
  // ridge cap
  const rl = x0 + hl, rr = x1 - hr; for (let x = rl - 1; x < rr + 1; x++) { const u = (x - x0) / span; const sg = o.sag ? Math.round(o.sag * Math.sin(Math.PI * u)) : 0; const ry = top + sg;
    if (st === "thatch") { for (let j = -1; j < 4; j++) b.set(x, ry + j, pick(R, (j === -1 ? 3.9 : j === 0 ? 3.2 : j === 3 ? 0.9 : 2.3) + (x % 5 === 0 ? -0.6 : 0.2) + 0.3 - u * 0.6, x, ry + j, 0.2)); }
    else { b.set(x, ry - 1, R[4]!); b.set(x, ry, R[3]!); b.set(x, ry + 1, x % 6 === 0 ? R[1]! : R[2]!); b.set(x, ry + 2, R[0]!); } }
  if (hl || hr) { for (let j = 0; j <= bot - top; j++) { const t = j / (bot - top); if (hl) { const x = Math.round(x0 + hl * (1 - t)); b.set(x, top + j, R[4]!); b.set(x + 1, top + j, R[3]!); } if (hr) { const x = Math.round(x1 - hr * (1 - t)) - 1; b.set(x, top + j, R[0]!); b.set(x - 1, top + j, R[1]!); } } }
  // eave fascia + rafter tails + shadow on the wall below
  if (st !== "thatch") for (let x = x0; x < x1; x++) { b.set(x, bot, P.R.wood[3]!); b.set(x, bot + 1, P.R.wood[2]!); b.set(x, bot + 2, P.R.wood[0]!); if (x % 6 === 2) b.set(x, bot + 3, P.R.wood[1]!); }
  shade(c, x0 + 2, x1 - 2, bot + (st === "thatch" ? 5 : 3), 9, 0.45);
}
function dormer(c: Ctx, cx: number, baseY: number, w: number, h: number, R: RL, st: RStyle, plR: RL, seed: number, lintel: Ramp): void {
  const b = c.b, x0 = cx - (w >> 1), g = (w >> 1) + 3;
  fill(c, x0, baseY - h, x0 + w, baseY, plasterFn(c, plR, baseY - h, x0, x0 + w, seed, -0.1));
  for (let j = 0; j < h; j++) { b.set(x0, baseY - h + j, c.P.R.wood[3]!); b.set(x0 + w - 1, baseY - h + j, c.P.R.wood[1]!); }
  win(c, x0 + 3, baseY - h + 3, w - 6, h - 6, { mx: true, my: false }); void lintel;
  for (let j = 0; j < g; j++) { const hw = Math.round(((w >> 1) + 2) * (j / g)); for (let x = cx - hw; x <= cx + hw; x++) { const edge = x === cx - hw || x === cx + hw; let t = 2.2 + (x < cx ? 0.6 : -0.5) - j * 0.03; if (edge) t = x < cx ? 4 : 0.2; if (j % 3 === 2 && !edge) t -= 0.7; b.set(x, baseY - h - g + j + 1, pick(R, t, x, j, 0.2)); } }
  for (let x = x0 - 1; x < x0 + w + 1; x++) { b.set(x, baseY - h, c.P.R.wood[2]!); b.set(x, baseY - h + 1, c.P.R.wood[0]!); }
  for (let x = x0; x < x0 + w; x++) if (bayer(x, baseY) < 0.7) b.blend(x, baseY, SHADOW, 0.45);
  b.set(cx, baseY - h - g + 1, R[4]!); void st;
}
function chimney(c: Ctx, x: number, top: number, bot: number, w: number, R: RL, o: { cap?: boolean; flue?: boolean; seed: number; side?: number } = { seed: 1 }): void {
  const b = c.b, sd = o.side ?? Math.max(2, Math.round(w * 0.28)); const fw = w - sd;
  for (let y = top; y < bot; y++) for (let i = 0; i < w; i++) {
    const front = i < fw; const row = Math.floor((y - top) / 5), ry = (y - top) % 5; const off = (row & 1) * 3; const bi = Math.floor((i + off) / 6); let t = (front ? 2.5 : 1.2) + q(h2(bi, row, o.seed) - 0.5, 0.25) * 1.3 - 0.35 * (i / w) * (front ? 1 : 0);
    if (ry === 0) t += 0.8; else if (ry === 4) t -= 1.3; if (!front && i === fw) t = 0.4; if (i === 0) t += 0.7; if (front && (i + off) % 6 === 5) t -= 0.9;
    b.set(x + i, y, pick(R, t, x + i, y, 0.28));
  }
  if (o.cap !== false) { for (let i = -2; i < w + 2; i++) { b.set(x + i, top - 3, R[4]!); b.set(x + i, top - 2, R[3]!); b.set(x + i, top - 1, i < fw ? R[2]! : R[1]!); b.set(x + i, top, R[0]!); } b.set(x - 2, top - 2, R[4]!); if (o.flue !== false) for (let i = 1; i < w - 1; i++) { b.set(x + i, top - 4, R[1]!); } for (let i = 2; i < w - 2; i++) { b.set(x + i, top - 3, c.P.R.iron[0]!); } for (let i = 0; i < w; i++) if (bayer(x + i, top) < 0.5) b.blend(x + i, top + 1, SHADOW, 0.35); }
  for (let i = 0; i < w + 4; i++) if (bayer(x + i, bot) < 0.7) { b.blend(x - 2 + i, bot, SHADOW, 0.45); b.blend(x - 2 + i, bot + 1, SHADOW, 0.25); }
}
function smoke(c: Ctx, cx: number, y: number, n = 3): void {
  const Rs = c.P.R.stone; for (let k = 0; k < n; k++) { const r = 3 + k * 1.5, px = cx + k * 3 + (k & 1), py = y - k * 7; const a = 0.55 - k * 0.12; for (let yy = -r; yy <= r; yy++) for (let xx = -r; xx <= r; xx++) { const d = (xx * xx + yy * yy) / (r * r); if (d > 1) continue; const lit = (xx + yy) < 0; if (bayer(px + xx, py + yy) < (1 - d) * 1.6) c.b.blend(px + xx, py + yy, lit ? Rs[4]! : Rs[3]!, a); } }
}

// ---------------------------------------------------------------- signs, awning, props
type Sign = "bag" | "anvil" | "mug" | "pot";
function emblem(c: Ctx, k: Sign, cx: number, cy: number): void {
  const b = c.b, P = c.P;
  if (k === "bag") { for (let j = -3; j <= 3; j++) for (let i = -3; i <= 3; i++) if (i * i / 9 + (j * j) / 10 <= 1 && j > -3) b.set(cx + i, cy + j + 1, pick(P.R.leather, 2.2 + (i < 0 ? 0.8 : -0.3) - (j > 1 ? 0.6 : 0), cx + i, cy + j, 0.2)); b.hline(cx - 1, cy - 2, 3, P.R.leather[0]!); b.set(cx, cy - 3, P.R.leather[1]!); b.set(cx - 2, cy - 3, P.R.leather[3]!); b.set(cx + 2, cy - 3, P.R.leather[3]!); b.set(cx, cy + 1, P.R.brass[3]!); }
  else if (k === "anvil") { b.rect(cx - 4, cy - 3, 9, 2, P.R.iron[3]!); b.hline(cx - 4, cy - 3, 9, P.R.iron[4]!); b.set(cx - 5, cy - 2, P.R.iron[2]!); b.set(cx - 6, cy - 2, P.R.iron[2]!); b.rect(cx - 2, cy - 1, 5, 2, P.R.iron[1]!); b.rect(cx - 3, cy + 1, 7, 2, P.R.iron[0]!); b.hline(cx - 3, cy + 1, 7, P.R.iron[2]!); b.set(cx + 3, cy - 5, P.R.fire[3]!); b.set(cx + 4, cy - 4, P.R.fire[2]!); }
  else if (k === "mug") { b.rect(cx - 3, cy - 2, 6, 7, P.R.leather[3]!); b.vline(cx - 3, cy - 2, 7, P.R.leather[4]!); b.vline(cx + 2, cy - 2, 7, P.R.leather[1]!); b.hline(cx - 3, cy + 1, 6, P.R.steel[3]!); b.hline(cx - 3, cy + 4, 6, P.R.steel[2]!); b.hline(cx - 3, cy - 3, 6, P.LINEN[4]!); b.set(cx - 2, cy - 4, P.LINEN[3]!); b.set(cx, cy - 4, P.LINEN[4]!); b.set(cx + 2, cy - 4, P.LINEN[3]!); b.vline(cx + 3, cy - 1, 4, P.R.steel[2]!); b.set(cx + 4, cy, P.R.steel[2]!); b.set(cx + 4, cy + 2, P.R.steel[1]!); }
  else { b.rect(cx - 3, cy - 1, 7, 5, P.R.iron[2]!); b.hline(cx - 4, cy - 2, 9, P.R.iron[4]!); b.hline(cx - 3, cy + 4, 7, P.R.iron[0]!); b.vline(cx - 3, cy, 4, P.R.iron[3]!); b.set(cx - 5, cy - 1, P.R.iron[3]!); b.set(cx + 5, cy - 1, P.R.iron[1]!); b.set(cx - 1, cy - 4, P.LINEN[2]!); b.set(cx + 1, cy - 5, P.LINEN[1]!); }
}
function hangSign(c: Ctx, wx: number, y: number, dx: number, k: Sign, face: Ramp): void {
  const b = c.b, I = c.P.R.iron, W = c.P.R.wood; const dir = dx > 0 ? 1 : -1, ax = wx + dx;
  for (let i = 0; i <= Math.abs(dx); i++) { b.set(wx + dir * i, y, I[3]!); b.set(wx + dir * i, y + 1, I[1]!); } b.line(wx, y + 9, wx + dir * Math.round(Math.abs(dx) * 0.7), y + 2, I[2]!); b.set(ax, y + 2, I[3]!); b.set(ax + dir, y + 1, I[3]!);
  const bx = ax - 7 + dir * -1, by = y + 6; for (let j = 0; j < 14; j++) for (let i = 0; i < 14; i++) if (bayer(bx + i + 2, by + j + 2) < 0.6) c.b.blend(bx + i + 2, by + j + 2, SHADOW, 0.3);
  b.vline(bx + 2, y + 2, 5, I[2]!); b.vline(bx + 11, y + 2, 5, I[2]!);
  for (let j = 0; j < 13; j++) for (let i = 0; i < 14; i++) { const edge = i === 0 || j === 0 || i === 13 || j === 12; b.set(bx + i, by + j, edge ? (i === 0 || j === 0 ? W[3]! : W[0]!) : pick(face, 2.5 + (i < 7 ? 0.3 : -0.2), bx + i, by + j, 0.2)); }
  emblem(c, k, bx + 7, by + 6);
}
function awning(c: Ctx, x0: number, x1: number, y: number, A: Ramp, B: Ramp): void {
  const b = c.b; const h = 10;
  for (let j = 0; j < h; j++) for (let x = x0; x < x1; x++) { const s = Math.floor((x - x0) / 5) & 1; const R = s ? B : A; const sc = ((x - x0) % 5); let t = 2.4 + (1 - j / h) * 0.7 + 0.25 - 0.4 * ((x - x0) / (x1 - x0)); if (sc === 0) t += 0.4; if (sc === 4) t -= 0.5; const scallop = (j === h - 1 && (sc === 0 || sc === 4)) || (j > h - 3 && (sc === 0 && h2(x, 0, 1) > 2)); if (j === h - 1 && (sc === 0 || sc === 4)) continue; b.set(x, y + j, pick(R, t - (j >= h - 2 ? 0.7 : 0), x, y + j, 0.25)); void scallop; }
  for (let x = x0; x < x1; x++) { b.set(x, y - 1, c.P.R.wood[3]!); }
  for (let j = 0; j < 7; j++) for (let x = x0 + 1; x < x1 - 1; x++) if (bayer(x, y + h + j) < (1 - j / 7) * 0.8) c.b.blend(x, y + h + j, SHADOW, 0.4);
  for (const px of [x0 + 1, x1 - 3]) { b.set(px, y + h, c.P.R.iron[2]!); b.set(px, y + h + 1, c.P.R.iron[2]!); b.set(px + 1, y + h + 1, c.P.R.iron[0]!); }
}
function crate(c: Ctx, x: number, y: number, w: number, h: number): void {
  const b = c.b, W = c.P.R.wood; for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { let t = 2.2 + (i < w / 2 ? 0.2 : -0.2) + (j % 4 === 3 ? -0.8 : 0); if (j === 0) t += 1.0; if (i === 0) t += 0.6; if (i === w - 1 || j === h - 1) t -= 1.2; b.set(x + i, y + j, pick(W, t, x + i, y + j, 0.2)); }
  b.line(x + 1, y + 1, x + w - 2, y + h - 2, W[1]!); b.line(x + w - 2, y + 1, x + 1, y + h - 2, W[1]!);
  for (let i = 0; i < w + 2; i++) if (bayer(x + i, y + h) < 0.7) b.blend(x - 1 + i, y + h, SHADOW, 0.4);
}
function sack(c: Ctx, cx: number, by: number, r: number): void {
  const b = c.b, L = c.P.LINEN; for (let j = -r - 2; j <= 0; j++) for (let i = -r; i <= r; i++) { const nw = j < -r ? Math.max(0, 2 + (j + r + 2) * 0.0) : r * Math.sqrt(Math.max(0, 1 - ((j + r * 0.2) / (r * 1.2)) ** 2)); if (Math.abs(i) > nw) continue; let t = 2.3 + (i < 0 ? 0.7 : -0.5) - (j > -2 ? 0.5 : 0); if (Math.abs(i) >= nw - 0.2) t -= 0.7; b.set(cx + i, by + j, pick(L, t, cx + i, by + j, 0.2)); }
  b.set(cx, by - r - 1, L[0]!); b.hline(cx - 1, by - r, 3, L[1]!);
  for (let i = -r; i <= r + 1; i++) if (bayer(cx + i, by) < 0.7) b.blend(cx + i, by + 1, SHADOW, 0.4);
}
function barrel(c: Ctx, x: number, y: number, w: number, h: number): void {
  const b = c.b, W = c.P.R.wood, I = c.P.R.iron;
  for (let j = 0; j < h; j++) { const bulge = Math.round(Math.sin((j / (h - 1)) * Math.PI) * 1.2); for (let i = -bulge; i < w + bulge; i++) { const rel = i / w; let t = 2.3 + 0.6 - rel * 1.1 + ((i + 20) % 4 === 0 ? -0.5 : 0); b.set(x + i, y + j, pick(W, t, x + i, y + j, 0.2)); } }
  for (const jy of [2, h - 3]) for (let i = -1; i < w + 1; i++) b.set(x + i, y + jy, I[2]!); b.hline(x, y, w, W[4]!); b.hline(x + 1, y + 1, w - 2, c.P.R.water[3]!); b.hline(x + 1, y + 1, 2, c.P.R.water[4]!);
  for (let i = -1; i < w + 3; i++) if (bayer(x + i, y + h) < 0.7) b.blend(x - 1 + i, y + h, SHADOW, 0.4);
}
function ladder(c: Ctx, x: number, yTop: number, yBot: number, lean: number): void {
  const b = c.b, W = c.P.R.wood; const n = Math.floor((yBot - yTop) / 6);
  b.line(x, yTop, x - lean, yBot, W[3]!); b.line(x + 1, yTop, x + 1 - lean, yBot, W[2]!); b.line(x + 5, yTop, x + 5 - lean, yBot, W[2]!); b.line(x + 6, yTop, x + 6 - lean, yBot, W[1]!);
  for (let i = 1; i <= n; i++) { const t = i / (n + 1); const yy = Math.round(yTop + (yBot - yTop) * t), xx = Math.round(x - lean * t); b.hline(xx, yy, 7, W[3]!); b.hline(xx, yy + 1, 7, W[0]!); }
  for (let j = 0; j < 4; j++) if (bayer(x, yBot + j) < 0.6) b.blend(x - lean + 1, yBot + j, SHADOW, 0.4);
}
function woodpile(c: Ctx, x: number, y: number, w: number, rows: number): void {
  const b = c.b, W = c.P.R.wood; for (let r = 0; r < rows; r++) for (let i = 0; i < w; i += 4) { const ox = (r & 1) * 2; const cxp = x + i + ox, cyp = y - r * 4 - 2; for (let j = -2; j <= 1; j++) for (let k = -2; k <= 1; k++) { if (j * j + k * k > 4) continue; let t = 2.6 + (h2(i, r, 3) - 0.5) * 0.8 + (j + k < 0 ? 0.6 : -0.3); if (j === 0 && k === 0) t = 4 - 0.4; else if ((j * j + k * k) <= 1) t -= 0.4; b.set(cxp + k, cyp + j, pick(W, t, cxp + k, cyp + j, 0.2)); } }
  for (let i = 0; i < w + 4; i++) if (bayer(x + i, y) < 0.7) b.blend(x - 1 + i, y + 1, SHADOW, 0.4);
}
/** Selective foundation: a stone footing course band with a lit top edge. */
function footing(c: Ctx, x0: number, x1: number, y0: number, y1: number, R: RL, seed: number, moss: number): void {
  fill(c, x0, y0, x1, y1, stoneFn(c, R, y0, 5, 11, -0.35, moss, seed + 40, x0, x1)); for (let x = x0; x < x1; x++) { c.b.set(x, y0 - 1, R[1]!); c.b.set(x, y0, R[4]!); }
  if (moss > 0.1) for (let x = x0; x < x1; x++) if (vn(x / 5, 1, seed) > 0.62 - moss * 0.3) { c.b.set(x, y0 - 1, c.P.R.moss[2]!); if (h2(x, seed, 3) > 0.5) c.b.set(x, y0 - 2, c.P.R.moss[3]!); }
}
function groundAO(c: Ctx, x0: number, x1: number): void { for (let j = 0; j < 4; j++) for (let x = x0 - 2; x < x1 + 3; x++) if (bayer(x, c.base + j) < (1 - j / 4) * 0.95) c.b.blend(x, c.base + j, SHADOW, 0.38); }
/** Walls get a darker right corner and brighter left corner so the volume reads. */
function corners(c: Ctx, x0: number, x1: number, y0: number, y1: number): void { for (let y = y0; y < y1; y++) { c.b.blend(x0, y, C("#fff4d0"), 0.22); c.b.blend(x1 - 1, y, SHADOW, 0.35); c.b.blend(x1 - 2, y, SHADOW, 0.15); } }

// ---------------------------------------------------------------- kinds
const ctxFor = (cfg: RCfg, kind: BuildingKindX, wall: Ctx["wall"]): Ctx => { const sh = BUILDING_SHAPES[kind]; const W = sh.w * T, H = (sh.h + sh.up) * T; return { b: new Buf(W, H), W, H, P: cfg.pal as unknown as PP, wea: cfg.mood.weather, lush: cfg.mood.lush, seed: kseed(kind), base: H - GS, wins: [], wall }; };
function litPick(n: number, seed: number): boolean[] { const r: boolean[] = []; for (let i = 0; i < n; i++) r.push(n === 1 ? true : n === 2 ? i === (seed & 1) : (i + seed) % 3 !== 0); return r; }

/** Front-facing cross gable: timber/plaster infill triangle, roof-plane bands either side (lit left, shaded right), valley shadow, barge boards. */
function crossGable(c: Ctx, gx: number, half: number, apex: number, eaveY: number, R: RL, infill: (x: number, y: number) => number, wallFn: (x: number, y: number) => number, o: { win?: { w: number; h: number; y: number; round?: boolean }; braces?: boolean } = {}): void {
  const b = c.b, W = c.P.R.wood; const bandW = 5; const ht = eaveY - apex;
  for (let y = apex - 3; y < eaveY + 3; y++) { const hw = Math.max(0, Math.round(half * ((y - apex) / ht))); for (let t = 0; t < bandW; t++) {
    for (const k of [0, 1]) { const x = k ? gx + hw + 1 + t : gx - hw - 1 - t; if (y < apex && t > 0 && Math.abs(x - gx) > 4 + (apex - y)) continue; let tn = 2.3 + (k ? -0.65 : 0.55) + (((y >> 2) + t) & 1 ? 0.18 : -0.18); if (t === bandW - 1) tn += k ? -1.0 : 0.8; if (t === 0) tn += k ? -0.5 : 0.4; if ((y + t * 2) % 5 === 0) tn -= 0.7; if (y < apex - 1) tn += 0.2; b.set(x, y, pick(R, tn, x, y, 0.22)); }
    } }
  for (let y = apex - 3; y <= apex + 1; y++) for (let x = gx - 3; x <= gx + 3; x++) b.set(x, y, pick(R, y <= apex - 2 ? 3.8 : 2.8 + (x < gx ? 0.3 : -0.4), x, y, 0.2));
  tri(c, gx, eaveY, apex, half, infill);
  for (let y = apex + 1; y < eaveY; y++) { const hw = Math.round(half * ((y - apex) / ht)); b.set(gx - hw, y, W[3]!); b.set(gx - hw + 1, y, W[2]!); b.set(gx + hw, y, W[0]!); b.set(gx + hw - 1, y, W[1]!); }
  fill(c, gx - half - 2, eaveY, gx + half + 3, eaveY + 14, wallFn);
  if (o.braces !== false) { beamV(c, gx - 1, apex + 10, eaveY, W, 3); const hh = Math.round(ht * 0.55); brace(c, gx - Math.round(half * 0.7), eaveY - 2, gx - 3, apex + ht - hh, W); brace(c, gx + 3, apex + ht - hh, gx + Math.round(half * 0.7), eaveY - 2, W); }
  if (o.win) win(c, gx - (o.win.w >> 1), o.win.y, o.win.w, o.win.h, { round: o.win.round ?? false, mx: !(o.win.round), my: false });
  beamH(c, gx - half - 3, gx + half + 4, eaveY, woodRamp(c, gx), 3, true); shade(c, gx - half, gx + half + 1, eaveY + 4, 8, 0.4);
}
function forgeBay(c: Ctx, x: number, y: number, w: number, h: number, trim: Ramp, brickR: RL): void {
  const b = c.b, P = c.P, W = P.R.wood;
  for (let j = -6; j < h; j++) for (let i = -4; i < w + 4; i++) { if (j >= 0 && i >= 0 && i < w) continue; const top = j < 0; b.set(x + i, y + j, top ? (j === -6 ? trim[4]! : j < -3 ? trim[3]! : j === -1 ? W[0]! : W[2]!) : i < 0 ? W[3]! : W[1]!); }
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const d = Math.hypot((i - w * 0.5) / (w * 0.5), (j - h * 0.78) / (h * 0.7)); let t = 0.3 + (1 - Math.min(1, d)) * 1.2; if (j < 4) t = 0; const brick = (j % 4 === 3) || ((i + (Math.floor(j / 4) & 1) * 3) % 6 === 5); if (brick) t -= 0.5; b.set(x + i, y + j, pick(brickR, t, x + i, y + j, 0.3)); }
  const hy = y + h - 9; for (let i = 3; i < w - 3; i++) { b.set(x + i, hy, P.R.stone[3]!); b.set(x + i, hy + 1, P.R.stone[1]!); }
  for (let i = 5; i < w - 5; i++) b.set(x + i, hy - 1, (i & 1) ? P.R.ember[2]! : P.R.ember[1]!); for (let i = 7; i < w - 7; i += 2) b.set(x + i, hy - 2, P.R.ember[3]!);
  for (let j = 0; j < 7; j++) for (let i = 0; i < w; i++) if (bayer(x + i, y + j) < 0.75 - j * 0.1) b.blend(x + i, y + j, SHADOW, 0.5);
  c.forge = { x, y, w, h };
  slab(b, x - 5, y + h, w + 10, 3, P.R.cobble, (xx, yy) => (h2(xx >> 2, yy, c.seed) - 0.5));
}

function paintShop(c: Ctx): void {
  const { b, W, P, base, wea } = c; const Iv = P.REGION["ironvale"]!; const wt = 78;
  groundAO(c, 4, W - 4);
  fill(c, 4, wt, W - 4, base - 11, plasterFn(c, P.R.plaster, wt, 4, W - 4, c.seed)); cracks(c, 4, W - 4, wt, base - 11, Iv.wall);
  footing(c, 3, W - 3, base - 11, base, Iv.wall, c.seed, wea * 0.7);
  timberFrame(c, 4, W - 4, wt, base - 11, [24, 48, 67, 88], [wt + 22], [[0, wt + 22, false], [4, wt + 22, true]]);
  win(c, 11, 100, 22, 12, { mx: true, my: false });
  b.rect(8, 114, 28, 3, P.R.wood[3]!); b.hline(8, 117, 28, P.R.wood[0]!); for (let x = 8; x < 36; x++) if (bayer(x, 117) < 0.6) b.blend(x, 118, SHADOW, 0.35);
  for (let i = 0; i < 3; i++) { const fc = [P.R.bloomGold, P.R.leather, P.R.bloomRed][i]!; b.rect(14 + i * 6, 110, 3, 2, fc[3]!); b.set(14 + i * 6, 110, fc[4]!); }
  win(c, 92, 96, 12, 14, { shut: "open", sc: P.CLOTH[3]!, box: true });
  doorway(c, 53, 114, 14, 24, { lintel: Iv.trim });
  roof(c, { x0: 2, x1: W - 2, top: 28, bot: 80, hipL: 22, hipR: 22, R: P.R.roof, st: "tile", seed: c.seed });
  dormer(c, 40, 64, 20, 15, P.R.roof, "tile", P.R.plaster, c.seed + 3, Iv.trim);
  chimney(c, 82, 14, 54, 12, Iv.wall, { seed: c.seed });
  awning(c, 7, 37, 87, P.CLOTH[3]!, P.LINEN);
  hangSign(c, 70, 88, 12, "bag", P.R.plaster);
  crate(c, 76, 129, 11, 9); crate(c, 78, 122, 8, 7); sack(c, 40, base - 1, 4); sack(c, 47, base - 1, 3);
  corners(c, 4, W - 4, wt, base);
}
function paintSmithy(c: Ctx): void {
  const { b, W, P, base, wea } = c; const Iv = P.REGION["ironvale"]!; const wt = 80;
  groundAO(c, 4, W - 4);
  fill(c, 4, wt, W - 4, base, stoneFn(c, Iv.wall, wt, 6, 14, 0.05, wea * 0.8, c.seed, 4, W - 4)); shade(c, 4, W - 4, wt, 4, 0.2);
  beamH(c, 4, W - 4, wt, woodRamp(c, 2), 3, false); beamV(c, 4, wt, base - 2, P.R.wood, 3); beamV(c, W - 7, wt, base - 2, P.R.wood, 3); beamV(c, 76, wt + 14, base - 2, P.R.weathered, 3);
  roof(c, { x0: 1, x1: W - 1, top: 34, bot: 82, hipL: 26, hipR: 6, R: P.R.weathered, st: "shingle", seed: c.seed });
  // massive forge breast + flue standing in front of the roof, shouldering in to a slimmer stack
  chimney(c, 78, 50, 98, 32, Iv.wall, { seed: c.seed + 1, cap: false, side: 3 });
  for (let j = 0; j < 6; j++) { const inset = Math.round(j * 1.5); for (let x = 78 + 8 - inset; x < 78 + 24 + inset + 0; x++) b.set(x, 44 + j, pick(Iv.wall, 2.9 - j * 0.1 + (x < 94 ? 0.4 : -0.5), x, 44 + j, 0.2)); }
  chimney(c, 86, 10, 46, 16, Iv.wall, { seed: c.seed + 2 }); smoke(c, 91, 6, 3);
  forgeBay(c, 84, 100, 24, 38, Iv.trim, P.R.stone);
  win(c, 66, 106, 8, 10, { bars: true, mx: false, my: false });
  doorway(c, 26, 108, 16, 30, { lintel: Iv.trim });
  hangSign(c, 46, 88, 12, "anvil", P.R.stone);
  crate(c, 8, 129, 10, 9); for (let i = 0; i < 4; i++) b.hline(112, base - 2 - i * 2, 6, P.R.iron[(i & 1) ? 2 : 3]!);
  corners(c, 4, W - 4, wt, base);
}
function paintAshforge(c: Ctx): void {
  const { b, W, P, base, wea } = c; const Iv = P.REGION["ironvale"]!; const wt = 78;
  groundAO(c, 4, W - 4);
  const plas = plasterFn(c, P.R.plaster, wt, 4, W - 4, c.seed, -0.15);
  fill(c, 4, wt, W - 4, base - 20, plas); cracks(c, 4, 76, wt, base - 20, Iv.wall);
  footing(c, 3, W - 3, base - 20, base, Iv.wall, c.seed, wea * 0.6); for (let x = 4; x < W - 4; x++) b.set(x, base - 21, Iv.trim[3]!);
  timberFrame(c, 4, W - 4, wt, base - 20, [40, 74, 112], [], [[0, wt + 4, true]]);
  roof(c, { x0: 1, x1: W - 1, top: 22, bot: 80, R: P.R.slate, st: "slate", seed: c.seed });
  dormer(c, 22, 64, 18, 15, P.R.slate, "slate", P.R.plaster, c.seed + 5, Iv.trim);
  chimney(c, 92, 6, 50, 12, Iv.wall, { seed: c.seed + 2 }); smoke(c, 97, 2, 2);
  crossGable(c, 60, 16, 26, 80, P.R.slate, plasterFn(c, P.R.plaster, 26, 40, 80, c.seed + 6, -0.1), plas, { win: { w: 8, h: 10, y: 50 } });
  win(c, 15, 94, 10, 12, { shut: "open", sc: P.CLOTH[5]!, box: true });
  forgeBay(c, 86, 104, 22, 34, Iv.trim, P.R.stone);
  doorway(c, 53, 110, 14, 28, { lintel: Iv.trim });
  hangSign(c, 49, 88, -10, "anvil", P.R.plaster);
  crate(c, 4, 130, 9, 8);
  corners(c, 4, W - 4, wt, base);
}
function paintCook(c: Ctx): void {
  const { b, W, P, base, wea } = c; const Kn = P.REGION["knuckle"]!; const wt = 80;
  groundAO(c, 4, W - 4);
  fill(c, 4, wt, W - 4, base - 22, plankFn(P.R.weathered, wt, 4, W - 4, c.seed, 0.25));
  fill(c, 3, base - 22, W - 3, base, stoneFn(c, Kn.wall, base - 22, 6, 12, -0.05, wea * 0.7, c.seed, 3, W - 3)); for (let x = 3; x < W - 3; x++) { b.set(x, base - 23, P.R.wood[3]!); b.set(x, base - 22, P.R.wood[1]!); }
  beamV(c, 4, wt, base - 22, P.R.wood, 3); beamV(c, W - 7, wt, base - 22, P.R.wood, 3); beamH(c, 4, W - 4, wt, P.R.wood, 3, false); beamH(c, 4, W - 4, wt + 18, woodRamp(c, 3), 2, true);
  roof(c, { x0: -1, x1: W + 1, top: 30, bot: 84, hipL: 10, hipR: 10, R: P.R.thatch, st: "thatch", seed: c.seed, sag: 2 + Math.round(wea * 3) });
  chimney(c, 12, 8, 62, 14, Kn.wall, { seed: c.seed }); smoke(c, 17, 4, 3);
  win(c, 70, 94, 12, 12, { shut: "open", sc: P.CLOTH[2]!, box: true });
  doorway(c, 28, 106, 14, 32, { lintel: Kn.trim });
  hangSign(c, 46, 90, 9, "pot", P.R.plaster);
  woodpile(c, 56, base - 1, 12, 3);
  barrel(c, 6, base - 12, 8, 12);
  for (let i = 0; i < 3; i++) { b.vline(62 + i * 2, 90, 5 + (i & 1) * 2, P.R.grass[1 + i]!); b.set(62 + i * 2, 95 + (i & 1) * 2, P.R.bloomGold[3]!); }
  corners(c, 4, W - 4, wt, base);
}
function paintHouse(c: Ctx): void {
  const { W, P, base, wea } = c; const Kn = P.REGION["knuckle"]!; const wt = 80;
  groundAO(c, 4, W - 4);
  const stn = stoneFn(c, Kn.wall, wt, 6, 13, 0.1, wea * 0.7, c.seed, 4, W - 4);
  fill(c, 4, wt, W - 4, base, stn); shade(c, 4, W - 4, wt, 4, 0.2);
  beamH(c, 4, W - 4, wt, woodRamp(c, 3), 3, false); beamV(c, 4, wt, base, P.R.wood, 3); beamV(c, W - 7, wt, base, P.R.wood, 3);
  roof(c, { x0: 1, x1: W - 1, top: 34, bot: 82, R: P.R.weathered, st: "shingle", seed: c.seed });
  chimney(c, 72, 12, 48, 12, Kn.wall, { seed: c.seed }); smoke(c, 76, 8, 2);
  crossGable(c, 28, 19, 40, 82, P.R.weathered, plasterFn(c, P.R.plaster, 40, 8, 48, c.seed + 6, -0.1), stn, { win: { w: 10, h: 10, y: 56, round: true } });
  win(c, 13, 98, 12, 12, { shut: "open", sc: P.CLOTH[4]!, box: true, lintel: Kn.trim });
  win(c, 75, 98, 10, 12, { shut: "none", box: true, lintel: Kn.trim });
  doorway(c, 49, 110, 14, 28, { lintel: Kn.trim });
  ladder(c, 87, 80, base - 1, 6); barrel(c, 3, base - 12, 9, 12); sack(c, 70, base - 1, 3);
  corners(c, 4, W - 4, wt, base);
}
function paintInn(c: Ctx): void {
  const { b, W, P, base, wea } = c; const Dr = P.REGION["drover"]!, Iv = P.REGION["ironvale"]!; const wt = 76, jy = 104; const wb = base;
  groundAO(c, 4, W - 4);
  fill(c, 6, jy + 4, W - 6, wb - 10, plasterFn(c, P.R.plaster, jy + 4, 6, W - 6, c.seed + 1, -0.1)); cracks(c, 6, W - 6, jy + 4, wb - 10, Iv.wall);
  footing(c, 5, W - 5, wb - 10, wb, Iv.wall, c.seed, wea * 0.7);
  timberFrame(c, 6, W - 6, jy + 4, wb - 10, [34, 62, 100, 124], [], [[0, jy + 4, true], [4, jy + 4, false]]);
  const upper = plasterFn(c, Dr.wall, wt, 2, W - 2, c.seed, 0.1);
  fill(c, 2, wt, W - 2, jy, upper);
  timberFrame(c, 2, W - 2, wt, jy, [24, 48, 72, 96, 120], [wt + 12], [[0, wt, false], [1, wt, true], [3, wt, false], [4, wt, true]]);
  beamH(c, 0, W, jy, woodRamp(c, 5), 4, false); for (let x = 0; x < W; x++) { b.set(x, jy + 4, P.R.wood[0]!); if (bayer(x, jy) < 0.9) b.blend(x, jy + 5, SHADOW, 0.5); if (bayer(x, jy + 1) < 0.5) b.blend(x, jy + 6, SHADOW, 0.35); }
  for (const bx of [14, 42, 70, 98, 124]) { b.set(bx, jy + 4, P.R.wood[2]!); b.set(bx + 1, jy + 5, P.R.wood[2]!); b.set(bx, jy + 5, P.R.wood[3]!); b.set(bx + 2, jy + 6, P.R.wood[1]!); }
  for (const [wx, o] of [[10, "open"], [34, "none"], [60, "open"], [92, "none"], [112, "open"]] as [number, "open" | "none"][]) win(c, wx, 84, 9, 12, { shut: o, sc: P.CLOTH[o === "open" ? 2 : 0]!, box: wx === 112 || wx === 10 });
  win(c, 16, 112, 12, 10, { shut: "open", sc: P.CLOTH[2]!, lintel: Iv.trim }); win(c, 112, 112, 12, 10, { shut: "open", sc: P.CLOTH[2]!, lintel: Iv.trim });
  doorway(c, 77, 110, 14, 28, { lintel: Iv.trim });
  roof(c, { x0: 0, x1: W, top: 20, bot: wt + 2, R: Dr.roof, st: "tile", seed: c.seed });
  for (const [gx, sd] of [[26, 11], [118, 12]] as [number, number][]) crossGable(c, gx, 17, 32, wt + 2, Dr.roof, plasterFn(c, Dr.wall, 32, gx - 17, gx + 17, c.seed + sd, 0), upper, { win: { w: 8, h: 9, y: 56 } });
  chimney(c, 64, 6, 52, 14, Iv.wall, { seed: c.seed }); smoke(c, 69, 2, 3);
  hangSign(c, 99, 108, 14, "mug", P.R.plaster);
  barrel(c, 6, wb - 12, 9, 12); barrel(c, 17, wb - 10, 8, 10); sack(c, 54, wb - 1, 3);
  b.vline(71, 118, 2, P.R.iron[2]!); b.rect(69, 120, 5, 6, P.R.iron[1]!); b.rect(70, 121, 3, 4, P.R.fire[3]!); b.set(71, 122, P.R.fire[4]!); b.hline(69, 119, 5, P.R.iron[3]!);
  corners(c, 2, W - 2, wt, wb);
}
function paintRuin(c: Ctx): void {
  const { b, W, P, base, wea } = c; const M = P.R.cobble; const mo = 0.35 + wea * 0.65; const sd = c.seed;
  groundAO(c, 4, W - 4);
  // 1. inner face of the back wall, visible where the roof has gone: darker, jagged crest, arched openings
  const backFn = stoneFn(c, M, 56, 6, 13, -0.85, mo * 0.5, sd + 8, 26, W - 6);
  const topB = (x: number): number => 58 + Math.round(h2(x >> 3, 2, sd) * 9) + (x > 112 ? Math.round((x - 112) * 0.55) : 0);
  for (let x = 26; x < W - 6; x++) for (let y = topB(x); y < 138; y++) b.set(x, y, backFn(x, y)); for (let x = 26; x < W - 6; x++) { b.set(x, topB(x), M[3]!); }
  for (const wx of [58, 90, 122]) { const wy = 80; for (let y = wy; y < wy + 24; y++) for (let x = wx - 5; x <= wx + 5; x++) { if (y < wy + 6 && Math.hypot(x - wx, y - (wy + 6)) > 5.6) continue; b.set(x, y, pick(P.R.stone, 0.15 + (y - wy) * 0.025, x, y, 0.3)); } for (let a = 3.14; a < 6.3; a += 0.12) { b.set(wx + Math.cos(a) * 6.3, wy + 6 + Math.sin(a) * 6.3, M[3]!); b.set(wx + Math.cos(a) * 7.3, wy + 6 + Math.sin(a) * 7.3, M[1]!); } for (let x = wx - 6; x <= wx + 6; x++) { b.set(x, wy + 24, M[4]!); b.set(x, wy + 25, M[1]!); } }
  // 2. front wall: tall broken gable end at the left, door section, collapsing stump at the right
  const front = stoneFn(c, M, 90, 6, 14, 0.05, mo, sd, 4, W - 4);
  const topF = (x: number): number => {
    if (x < 34) return 42 + Math.round(Math.abs(x - 19) * 1.7) + Math.round(h2(x >> 1, 9, sd) * 4); // broken, stepped gable end instead of a thin spike
    if (x < 76) return 84 + Math.round(h2(x >> 2, 1, sd) * 9) + (x > 60 ? Math.round((x - 60) * 0.5) : 0);
    if (x < 96) return 100 + Math.round(h2(x >> 2, 6, sd) * 4); return Math.min(base - 18, 98 + Math.round((x - 96) * 0.85) + Math.round(h2(x >> 2, 4, sd) * 7));
  };
  for (let x = 4; x < W - 4; x++) { const t = topF(x); for (let y = t; y < base; y++) b.set(x, y, front(x, y)); b.set(x, t, M[4]!); b.set(x, t + 1, M[3]!); if (x < 34 && x > 6) for (let y = t + 2; y < 84; y++) if (bayer(x, y) < 0.35 + (x - 6) * 0.01) b.set(x, y, mixC(front(x, y), M[0]!, 0.35)); }
  // 3. roof remnants: a sagging slate patch over the left bay, bare rafters reaching to the back wall
  roof(c, { x0: 30, x1: 84, top: 62, bot: 90, hipL: 0, hipR: 46, R: P.R.slate, st: "slate", seed: sd + 3, miss: 1, moss: mo });
  for (let y = 60; y < 96; y++) for (let x = 30; x < 86; x++) { if (y >= 92 || !b.has(x, y)) continue; const n = vn(x / 6, y / 4.5, sd + 12); if (n > 0.66 - wea * 0.08 && y > 64) b.set(x, y, n > 0.8 ? P.R.stone[0]! : pick(P.R.stone, 0.5 + h2(x, y, 2) * 0.6, x, y, 0.3)); }
  for (const [rx, ry, len] of [[56, 63, 40], [68, 66, 32], [78, 69, 24]] as [number, number, number][]) { const W2 = P.R.weathered; for (let i = 0; i < len; i++) { const x = rx + i, y = ry + Math.round(i * 0.45); if (!b.has(x, y)) { b.set(x, y, W2[3]!); b.set(x, y + 1, W2[2]!); b.set(x, y + 2, W2[0]!); } } }
  // 4. broken gable window and a dark arched doorway with a fallen lintel
  const gw = 14, gy = 54; for (let j = 0; j < 20; j++) for (let i = 0; i < 8; i++) { if (j < 4 && Math.hypot(i - 3.5, j - 4) > 4.4) continue; b.set(gw + i, gy + j, pick(P.R.stone, 0.15 + j * 0.03, gw + i, gy + j, 0.3)); }
  for (let i = -1; i < 9; i++) { b.set(gw + i, gy + 20, M[4]!); b.set(gw + i, gy + 21, M[1]!); } c.wins.push({ x: gw, y: gy, w: 8, h: 20, mx: false, my: false, arch: true });
  const dx = 75, dw = 16, dy = base - 36; for (let j = 0; j < 36; j++) for (let i = 0; i < dw; i++) { if (j < 8 && Math.hypot(i - (dw - 1) / 2, j - 8) > dw / 2 + 0.5) continue; b.set(dx + i, dy + j, pick(P.R.stone, 0.1 + (j / 36) * 0.55, dx + i, dy + j, 0.3)); }
  for (let a = 3.14; a < 6.3; a += 0.08) for (let r = 9; r < 12; r++) b.set(dx + 7.5 + Math.cos(a) * r, dy + 8 + Math.sin(a) * r, r === 9 ? M[0]! : r === 10 ? M[3]! : M[4]!);
  b.rect(dx - 4, dy + 8, 4, 28, M[3]!); b.rect(dx + dw, dy + 8, 4, 28, M[1]!); b.set(dx - 4, dy + 8, M[4]!);
  slab(b, dx - 6, base - 3, dw + 12, 3, P.R.cobble, (x, y) => h2(x >> 2, y, sd) - 0.5);
  // 5. vegetation and rubble
  const ivy = (x: number, y0: number, len: number, s2: number): void => { for (let j = 0; j < len; j++) { const xx = x + Math.round(Math.sin(j * 0.55 + s2) * 1.6); for (let k = 0; k < 3; k++) if (h2(j, k, s2) > 0.28) b.set(xx + k - 1, y0 + j, P.R.grass[1 + ((j + k) % 3 === 0 ? 2 : 0) + (k === 0 ? 1 : 0)]!); if (h2(j, 3, s2) > 0.84) b.set(xx + 2, y0 + j, P.R.bloomWhite[3]!); } };
  ivy(9, 50, 38 + Math.round(wea * 14), 1); ivy(40, topF(40) + 2, 20, 3); ivy(70, topF(70) + 2, 14 + Math.round(wea * 12), 5); if (wea > 0.3) ivy(126, 96, 22, 7); ivy(108, topB(108) + 1, 16, 9);
  for (let x = 4; x < W - 4; x += 3) { const t = topF(x); if (h2(x, 1, sd) < mo * 0.5) { b.set(x, t - 1, P.R.moss[2]!); if (h2(x, 2, sd) > 0.5) b.set(x + 1, t - 2, P.R.moss[3]!); } }
  for (let i = 0; i < 9; i++) { const x = 98 + Math.round(h2(i, 1, sd) * 38), y = base - 5 - Math.round(h2(i, 2, sd) * 6), w = 6 + Math.round(h2(i, 3, sd) * 5), h = 4 + Math.round(h2(i, 4, sd) * 3); for (let j = 0; j < h; j++) for (let k = 0; k < w; k++) { let t = 2.4 + (k < w / 2 ? 0.4 : -0.3); if (j === 0) t += 1; if (j === h - 1 || k === w - 1) t -= 1.3; b.set(x + k, y + j, pick(M, t, x + k, y + j, 0.2)); } if (h2(i, 5, 2) < mo) b.hline(x, y, w - 1, P.R.moss[2]!); }
  for (let i = 0; i < 4; i++) { const x = 8 + i * 11, y = base - 3 - (i & 1); b.rect(x, y, 7, 3, M[(i & 1) ? 2 : 3]!); b.hline(x, y, 7, M[4]!); }
  shade(c, 4, 70, 92, 6, 0.25); corners(c, 4, 96, 90, base);
}
function paintVault(c: Ctx): void {
  const { b, W, P, base, wea } = c; const Iv = P.REGION["ironvale"]!; const wt = 78;
  groundAO(c, 2, W - 2);
  fill(c, 5, wt, W - 5, base - 8, stoneFn(c, Iv.wall, wt, 8, 17, 0.2, wea * 0.55, c.seed, 5, W - 5)); shade(c, 5, W - 5, wt, 4, 0.2);
  fill(c, 2, base - 8, W - 2, base, stoneFn(c, P.R.cobble, base - 8, 4, 14, -0.1, wea * 0.4, c.seed + 3, 2, W - 2)); for (let x = 2; x < W - 2; x++) b.set(x, base - 9, Iv.trim[4]!);
  for (const px of [12, W - 20]) { for (let y = wt; y < base - 8; y++) for (let i = 0; i < 8; i++) b.set(px + i, y, pick(Iv.trim, 2.4 + (i < 2 ? 1 : i > 5 ? -1.3 : 0) + (i < 4 ? 0.3 : -0.3), px + i, y, 0.2)); for (let i = -1; i < 9; i++) { b.set(px + i, wt, Iv.trim[4]!); b.set(px + i, wt + 1, Iv.trim[2]!); b.set(px + i, base - 9, Iv.trim[3]!); b.set(px + i, base - 10, Iv.trim[1]!); } }
  win(c, 28, 98, 10, 16, { bars: true, mx: false, my: false, lintel: Iv.trim }); win(c, W - 38, 98, 10, 16, { bars: true, mx: false, my: false, lintel: Iv.trim });
  doubleDoor(c, 48, 108, 24, 30);
  const ex = 60, ey = 93; for (let j = -8; j <= 8; j++) for (let i = -8; i <= 8; i++) { const d = Math.hypot(i, j); if (d > 8.2) continue; let t = 2.4 + (i + j < 0 ? 0.9 : -0.7); if (d > 7) t = (i + j < 0) ? 3.8 : 0.4; else if (d > 5.3 && d < 6.2) t -= 0.9; b.set(ex + i, ey + j, pick(P.R.brass, t, ex + i, ey + j, 0.2)); }
  for (let a = 0; a < 6.28; a += Math.PI / 4) for (let r = 2; r < 5; r++) b.set(ex + Math.cos(a) * r, ey + Math.sin(a) * r, P.R.brass[r === 2 ? 4 : 3]!); for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) b.set(ex + i, ey + j, P.R.brass[1]!); b.set(ex, ey, P.R.brass[0]!); b.set(ex - 1, ey - 1, P.R.brass[4]!);
  for (let i = -9; i < 10; i++) if (bayer(ex + i, ey) < 0.5) b.blend(ex + i, ey + 9, SHADOW, 0.35);
  roof(c, { x0: 1, x1: W - 1, top: 38, bot: 80, hipL: 16, hipR: 16, R: Iv.roof, st: "tile", seed: c.seed });
  const cx = 60; for (let j = 0; j < 14; j++) for (let i = -8; i <= 8; i++) b.set(cx + i, 24 + j, pick(Iv.wall, 2.3 + (i < 0 ? 0.5 : -0.4) + (i === -8 ? 0.7 : 0) + (j < 2 ? 0.7 : 0) - (j > 11 ? 1 : 0), cx + i, j, 0.2));
  for (const lx of [-4, 3]) for (let j = 0; j < 7; j++) for (let i = 0; i < 3; i++) b.set(cx + lx + i, 28 + j, pick(P.R.stone, 0.5 + (j < 1 ? -0.3 : 0), cx + lx + i, j, 0.2));
  for (let j = 0; j < 9; j++) { const hw = 9 - j; for (let i = -hw; i <= hw; i++) b.set(cx + i, 25 - j, pick(P.R.brass, 2.3 + (i < 0 ? 0.8 : -0.5), cx + i, j, 0.2)); } b.set(cx, 15, P.R.brass[4]!); b.vline(cx, 10, 5, P.R.iron[2]!); b.set(cx, 9, P.R.brass[4]!);
  win(c, cx - 3, 28, 6, 7, { mx: false, my: false });
  corners(c, 5, W - 5, wt, base);
}

// ---------------------------------------------------------------- assembly + lit overlay
const cache = new Map<string, Out>();
function build(cfg: RCfg, kind: BuildingKindX): Out {
  const key = cfg.id + "|" + kind; const hit = cache.get(key); if (hit) return hit;
  const wall: Ctx["wall"] = kind === "cookhouse" ? "plank" : kind === "house" || kind === "smithy" || kind === "ruin_hall" || kind === "vault" ? "stone" : "plaster";
  const c = ctxFor(cfg, kind, wall);
  switch (kind) { case "shop": paintShop(c); break; case "smithy": paintSmithy(c); break; case "ashforge": paintAshforge(c); break; case "cookhouse": paintCook(c); break; case "house": paintHouse(c); break; case "inn": paintInn(c); break; case "ruin_hall": paintRuin(c); break; case "vault": paintVault(c); break; }
  const sh = BUILDING_SHAPES[kind]; const out: Out = { spr: { c: c.b.toCanvas(), ax: 0, ay: sh.h * T + sh.up * T }, wins: c.wins, door: c.door, forge: c.forge, lit: litPick(c.wins.length, kseed(kind)).map((v) => (v ? 1 : 0)) };
  cache.set(key, out); return out;
}
export function makeBuilding(cfg: RCfg): (kind: BuildingKindX) => Sprite { return (k) => build(cfg, k).spr; }

export function makeLit(cfg: RCfg): (kind: BuildingKindX) => LitSprite | null {
  const P = cfg.pal as unknown as PP; const G = C(cfg.mood.glowWarm); const HOT = mixC(G, C("#fff4d0"), 0.6); const DEEP = mixC(G, P.R.fire[1]!, 0.55);
  const GR = [DEEP, mixC(DEEP, G, 0.5), G, mixC(G, HOT, 0.45), HOT];
  const litCache = new Map<string, LitSprite | null>();
  return (kind) => {
    const key = cfg.id + "|" + kind; if (litCache.has(key)) return litCache.get(key)!;
    const o = build(cfg, kind); const sh = BUILDING_SHAPES[kind]; const W = sh.w * T, H = (sh.h + sh.up) * T; const b = new Buf(W, H); const lights: LitSprite["lights"] = []; const R2 = (n: number): number => Math.round(n * T);
    const ruin = kind === "ruin_hall";
    o.wins.forEach((w, i) => {
      if (!o.lit[i]) return;
      for (let j = 0; j < w.h; j++) for (let k = 0; k < w.w; k++) {
        if (w.arch && j < w.w / 2 && Math.hypot(k - (w.w - 1) / 2, j - w.w / 2) > w.w / 2 + 0.3) continue;
        if (!ruin && ((w.mx && k === (w.w >> 1)) || (w.my && j === (w.h >> 1)))) continue;
        const x = w.x + k, y = w.y + j; const t = j / Math.max(1, w.h - 1); let idx = 3.2 - t * 1.5 - (ruin ? 1.1 : 0); if (!ruin && k > 0 && j > 0 && k < w.w - 1 && j < w.h - 1) idx += 0.8;
        b.set(x, y, GR[K(Math.round(idx), 0, 4)]!);
      }
      for (let j = -1; j <= w.h; j++) for (let k = -1; k <= w.w; k++) { if (j >= 0 && j < w.h && k >= 0 && k < w.w) continue; if (ruin) continue; if (bayer(w.x + k, w.y + j) < 0.65) b.blend(w.x + k, w.y + j, G, 0.38); }
      lights.push({ x: w.x + w.w / 2, y: w.y + w.h / 2, r: ruin ? R2(1.8) : R2(2.6) });
    });
    if (o.door && o.door.lit) {
      const d = o.door; for (let j = 5; j < d.h - 3; j++) for (let k = 3; k < d.w; k++) { const t = (j - 5) / (d.h - 8); b.set(d.x + k, d.y + j, pick(GR, 0.5 + t * 2.4 - (k > d.w - 4 ? 0.5 : 0), d.x + k, d.y + j, 0.55)); }
      for (let j = 0; j < GS; j++) { const spread = Math.round(j * 1.6); const a = 0.6 - j * 0.07; for (let x = d.x - 4 - spread; x < d.x + d.w + 4 + spread; x++) if (bayer(x, d.y + d.h + j) < (1 - j / (GS + 1)) * 1.2) b.blend(x, d.y + d.h + j, G, a); }
      lights.push({ x: d.x + d.w / 2, y: d.y + d.h - 4, r: R2(2.4) });
    }
    if (o.forge) {
      const f = o.forge, cx = f.x + f.w / 2, cy = f.y + f.h * 0.78;
      for (let j = 4; j < f.h - 1; j++) for (let k = 1; k < f.w - 1; k++) { const d = Math.hypot((k - f.w / 2) / (f.w * 0.5), (j - f.h * 0.78) / (f.h * 0.62)); if (d > 1.0) continue; b.set(f.x + k, f.y + j, pick(P.R.fire, 4.0 - d * 3.0, f.x + k, f.y + j, 0.12)); }
      for (let j = -8; j < f.h + 8; j++) for (let k = -8; k < f.w + 8; k++) { const x = f.x + k, y = f.y + j; if (k >= 1 && k < f.w - 1 && j >= 4 && j < f.h - 1) continue; const d = Math.hypot(x - cx, (y - cy) * 1.1) / (f.w * 0.9); if (d < 0.55) b.blend(x, y, P.R.fire[3]!, 0.34); else if (d < 0.85) b.blend(x, y, P.R.fire[2]!, 0.17); }
      for (let j = 0; j < GS; j++) for (let x = f.x - 6 - j; x < f.x + f.w + 6 + j; x++) if (bayer(x, f.y + f.h + 3 + j) < (1 - j / (GS + 1)) * 0.9 && f.y + f.h + 3 + j < H) b.blend(x, f.y + f.h + 3 + j, P.R.fire[3]!, 0.4);
      lights.push({ x: cx, y: cy - 4, r: R2(3.4) });
    }
    const out: LitSprite | null = lights.length ? { c: b.toCanvas(), lights } : null; litCache.set(key, out); return out;
  };
}
