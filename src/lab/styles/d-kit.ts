/**
 * Style D toolkit: a fast packed-pixel buffer (one putImageData per sprite, no readback), light-aware shaders
 * (top-left light everywhere), ordered-dither ramp picking and tiny noise. Everything is deterministic.
 */
import { mk, type Canvas } from "../kit.ts";

export type RL = number[];
export type Ramp = [number, number, number, number, number, ...number[]];
const cc = new Map<string, number>();
/** "#rrggbb" -> packed little-endian ABGR */
export function C(h: string): number {
  let v = cc.get(h); if (v === undefined) { const n = parseInt(h.slice(1), 16); v = (0xff000000 | ((n & 255) << 16) | (n & 0xff00) | (n >> 16)) >>> 0; cc.set(h, v); } return v;
}
export const R_ = (c: number): number => c & 255; export const G_ = (c: number): number => (c >> 8) & 255; export const B_ = (c: number): number => (c >> 16) & 255;
export const pack = (r: number, g: number, b: number): number => (0xff000000 | (Math.max(0, Math.min(255, b | 0)) << 16) | (Math.max(0, Math.min(255, g | 0)) << 8) | Math.max(0, Math.min(255, r | 0))) >>> 0;
export function mixC(a: number, b: number, t: number): number { return pack(R_(a) + (R_(b) - R_(a)) * t, G_(a) + (G_(b) - G_(a)) * t, B_(a) + (B_(b) - B_(a)) * t); }
export const toHex = (c: number): string => "#" + [R_(c), G_(c), B_(c)].map((v) => v.toString(16).padStart(2, "0")).join("");
export const mkRamp = (hexes: string[]): Ramp => hexes.map(C) as Ramp;

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
export const bayer = (x: number, y: number): number => (BAYER[((y & 3) << 2) | (x & 3)]! + 0.5) / 16;
export function h2(x: number, y: number, s = 0): number { let h = (x * 374761393 + y * 668265263 + s * 2147483647) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16; return (h >>> 0) / 4294967296; }
/** Smooth value noise, period-free. */
export function vn(x: number, y: number, s = 0): number {
  const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi; const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
  const a = h2(xi, yi, s), b = h2(xi + 1, yi, s), c = h2(xi, yi + 1, s), d = h2(xi + 1, yi + 1, s); return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
/** Pick from a ramp with float index t, dithering between neighbours with a Bayer matrix (soft hi-bit gradients). */
export function pick(R: RL, t: number, x: number, y: number, dither = 0.55): number {
  const n = R.length - 1; if (t <= 0) return R[0]!; if (t >= n) return R[n]!; const i = Math.floor(t), f = t - i;
  const k = Math.min(1, Math.max(0, (f - 0.5) / dither + 0.5)); return bayer(x, y) < k ? R[i + 1]! : R[i]!;
}

export class Buf {
  w: number; h: number; d: Uint32Array;
  constructor(w: number, h: number) { this.w = Math.round(w); this.h = Math.round(h); this.d = new Uint32Array(this.w * this.h); }
  set(x: number, y: number, c: number): void { x = Math.round(x); y = Math.round(y); if (x < 0 || y < 0 || x >= this.w || y >= this.h) return; this.d[y * this.w + x] = c; }
  get(x: number, y: number): number { x = Math.round(x); y = Math.round(y); return x < 0 || y < 0 || x >= this.w || y >= this.h ? 0 : this.d[y * this.w + x]!; }
  has(x: number, y: number): boolean { return (this.get(x, y) >>> 24) > 0; }
  /** Alpha-blend colour c at strength a (0..1) over what is there (writes semi-transparent over empty pixels). */
  blend(x: number, y: number, c: number, a: number): void {
    x = Math.round(x); y = Math.round(y); if (x < 0 || y < 0 || x >= this.w || y >= this.h) return; const i = y * this.w + x; const o = this.d[i]!; const oa = o >>> 24;
    if (oa === 0) { this.d[i] = ((Math.round(255 * a) << 24) | (c & 0xffffff)) >>> 0; return; }
    const m = mixC(o, c, a); this.d[i] = ((Math.max(oa, 255) << 24) | (m & 0xffffff)) >>> 0;
  }
  rect(x: number, y: number, w: number, h: number, c: number): void { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.set(x + i, y + j, c); }
  hline(x: number, y: number, w: number, c: number): void { for (let i = 0; i < w; i++) this.set(x + i, y, c); }
  vline(x: number, y: number, h: number, c: number): void { for (let j = 0; j < h; j++) this.set(x, y + j, c); }
  line(x0: number, y0: number, x1: number, y1: number, c: number): void {
    x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1); const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1; let e = dx + dy;
    for (let n = 0; n < 400; n++) { this.set(x0, y0, c); if (x0 === x1 && y0 === y1) break; const e2 = 2 * e; if (e2 >= dy) { e += dy; x0 += sx; } if (e2 <= dx) { e += dx; y0 += sy; } }
  }
  blit(s: Buf, x: number, y: number, flip = false): void { for (let j = 0; j < s.h; j++) for (let i = 0; i < s.w; i++) { const c = s.d[j * s.w + i]!; if (c >>> 24) this.set(flip ? x + s.w - 1 - i : x + i, y + j, c); } }
  /** Dithered soft ellipse shadow (alpha blended dark violet) — used for cast shadows and ambient occlusion. */
  shadow(cx: number, cy: number, rx: number, ry: number, a = 0.4, col = SHADOW): void {
    for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
      const d = ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2; if (d > 1) continue; const k = 1 - d; if (k > 0.55) this.blend(x, y, col, a); else if (k > 0.2 && bayer(x, y) < k * 1.4) this.blend(x, y, col, a * 0.8);
    }
  }
  /** Soft contact AO: darken (blend) a horizontal strip with dithering at the object base. */
  ao(x: number, y: number, w: number, h: number, a = 0.35): void { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const k = 1 - j / h; if (bayer(x + i, y + j) < k) this.blend(x + i, y + j, SHADOW, a); } }
  toCanvas(): Canvas { const m = mk(this.w, this.h); const id = new ImageData(new Uint8ClampedArray(this.d.slice().buffer as ArrayBuffer), this.w, this.h); m.g.putImageData(id, 0, 0); return m.c; }
  /** Mix every opaque pixel towards a colour (hurt flash). */
  flash(c: number, t: number): void { for (let i = 0; i < this.d.length; i++) { const o = this.d[i]!; if (o >>> 24) this.d[i] = ((o & 0xff000000) | (mixC(o, c, t) & 0xffffff)) >>> 0; } }
  /** Selective outline for sprites: shadow-side edge pixels darken into the ramp's deep tone; light-side edge pixels brighten. */
  selout(dark: number, lightT = 0.22, darkT = 0.5): void {
    const s = this.d.slice(); const A = (x: number, y: number): boolean => x >= 0 && y >= 0 && x < this.w && y < this.h && (s[y * this.w + x]! >>> 24) > 200;
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) {
      const c = s[y * this.w + x]!; if ((c >>> 24) < 200) continue; const ob = !A(x, y + 1), or = !A(x + 1, y), ot = !A(x, y - 1), ol = !A(x - 1, y);
      if (ob || or) this.d[y * this.w + x] = ((c & 0xff000000) | (mixC(c, dark, darkT) & 0xffffff)) >>> 0;
      else if (ot || ol) this.d[y * this.w + x] = ((c & 0xff000000) | (mixC(c, CREAM, lightT) & 0xffffff)) >>> 0;
    }
  }
}
export const SHADOW = C("#241838"); export const CREAM = C("#fff4d0");

/** Light vector: top-left, slightly toward viewer. */
const LX = -0.52, LY = -0.68, LZ = 0.52;
/** Lambert term for a surface normal (nx, ny in -1..1, nz derived). Returns ~ -0.9..1. */
export function lamb(nx: number, ny: number): number { const nz = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny)); return nx * LX + ny * LY + nz * LZ; }
/** Convert a lambert value to a ramp index position. */
export function lt(l: number, n: number, bias = 0): number { return Math.max(0, Math.min(n - 1, (l * 0.5 + 0.55) * (n - 1) * 1.1 + bias)); }

export interface BallOpts { bias?: number; rough?: number; seed?: number; tex?: (x: number, y: number, nx: number, ny: number) => number; rim?: boolean; hard?: boolean; clipTop?: number; clipBottom?: number }
/** A lit ellipsoid with selective outlining: deep ramp tone on the shadow edge, bright rim on the light edge. */
export function ball(b: Buf, cx: number, cy: number, rx: number, ry: number, R: RL, o: BallOpts = {}): void {
  const n = R.length; const seed = o.seed ?? 1; const rough = o.rough ?? 0;
  const ins = (x: number, y: number): boolean => {
    const dx = (x - cx) / rx, dy = (y - cy) / ry; let r2 = dx * dx + dy * dy; if (rough) r2 *= 1 + rough * (h2(x, y, seed) - 0.5) * 2; return r2 <= 1;
  };
  for (let y = Math.floor(cy - ry - 1); y <= Math.ceil(cy + ry + 1); y++) {
    if (o.clipTop !== undefined && y < o.clipTop) continue; if (o.clipBottom !== undefined && y > o.clipBottom) continue;
    for (let x = Math.floor(cx - rx - 1); x <= Math.ceil(cx + rx + 1); x++) {
      if (!ins(x, y)) continue; const nx = Math.max(-1, Math.min(1, (x - cx) / rx)), ny = Math.max(-1, Math.min(1, (y - cy) / ry)); const l = lamb(nx, ny);
      const edge = !ins(x - 1, y) || !ins(x + 1, y) || !ins(x, y - 1) || !ins(x, y + 1);
      let t = lt(l, n, o.bias ?? 0); if (o.tex) t += o.tex(x, y, nx, ny);
      let c: number;
      if (edge && rx > 2.2 && ry > 2.2) { c = (l > 0.35 && (nx < -0.2 || ny < -0.3)) ? R[n - 2]! : (l < 0.55 ? R[0]! : R[Math.max(0, n - 4)]!); if (o.rim === false) c = pick(R, t, x, y); }
      else c = o.hard ? R[Math.round(t)]! : pick(R, t, x, y);
      b.set(x, y, c);
    }
  }
}
/** A lit capsule (limb, trunk, rope) between two points. */
export function capsule(b: Buf, x0: number, y0: number, x1: number, y1: number, rad: number, R: RL, o: { bias?: number; tex?: (x: number, y: number) => number; edge?: boolean; r1?: number; hard?: boolean } = {}): void {
  const n = R.length; const r1 = o.r1 ?? rad; const dx = x1 - x0, dy = y1 - y0, L2 = dx * dx + dy * dy || 1; const pad = Math.ceil(Math.max(rad, r1)) + 1;
  const mnx = Math.floor(Math.min(x0, x1) - pad), mxx = Math.ceil(Math.max(x0, x1) + pad), mny = Math.floor(Math.min(y0, y1) - pad), mxy = Math.ceil(Math.max(y0, y1) + pad);
  const inside = (x: number, y: number): [boolean, number, number, number] => { let t = ((x - x0) * dx + (y - y0) * dy) / L2; t = Math.max(0, Math.min(1, t)); const px = x0 + dx * t, py = y0 + dy * t; const r = rad + (r1 - rad) * t; const d = Math.hypot(x - px, y - py); return [d <= r, (x - px) / r, (y - py) / r, d / r]; };
  for (let y = mny; y <= mxy; y++) for (let x = mnx; x <= mxx; x++) {
    const [ok, nx, ny, d] = inside(x, y); if (!ok) continue; const l = lamb(Math.max(-1, Math.min(1, nx)), Math.max(-1, Math.min(1, ny)));
    let c = o.hard ? R[Math.round(lt(l, n, o.bias ?? 0) + (o.tex ? o.tex(x, y) : 0))]! : pick(R, lt(l, n, o.bias ?? 0) + (o.tex ? o.tex(x, y) : 0), x, y);
    if (o.edge && d > 0.7 && Math.min(rad, r1) > 1.6) c = l < 0.35 ? R[0]! : R[n - 2]!;
    b.set(x, y, c);
  }
}
/** Bevelled slab: bright top/left edges, deep bottom/right edges, textured fill. */
export function slab(b: Buf, x: number, y: number, w: number, h: number, R: RL, tex?: (x: number, y: number) => number): void {
  const n = R.length;
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    let c = R[2]!; if (tex) c = pick(R, 2 + tex(x + i, y + j), x + i, y + j);
    if (j === 0) c = R[n - 2]!; else if (i === 0) c = R[Math.min(n - 1, 3)]!; else if (j === h - 1) c = R[0]!; else if (i === w - 1) c = R[1]!;
    b.set(x + i, y + j, c);
  }
}
/** Polygon fill with per-pixel shader callback. */
export function poly(b: Buf, pts: [number, number][], fn: (x: number, y: number) => number | null): void {
  let mnx = 1e9, mxx = -1e9, mny = 1e9, mxy = -1e9; for (const [x, y] of pts) { mnx = Math.min(mnx, x); mxx = Math.max(mxx, x); mny = Math.min(mny, y); mxy = Math.max(mxy, y); }
  for (let y = Math.floor(mny); y <= Math.ceil(mxy); y++) for (let x = Math.floor(mnx); x <= Math.ceil(mxx); x++) {
    let inside = false; const px = x + 0.5, py = y + 0.5;
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) { const [xi, yi] = pts[i]!, [xj, yj] = pts[j]!; if ((yi > py) !== (yj > py) && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi) inside = !inside; }
    if (inside) { const c = fn(x, y); if (c !== null) b.set(x, y, c); }
  }
}
