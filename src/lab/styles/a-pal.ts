/** Style A (Classic 16-bit fantasy): palette ramps + a tiny RGBA pixel buffer used for all art (fast, no canvas readbacks). */
import { mk, type Canvas } from "../kit.ts";

export type Col = string | number;
const cc = new Map<string, number>();
/** "#rrggbb" -> packed ABGR (little-endian RGBA) */
export function C(h: Col): number {
  if (typeof h === "number") return h;
  let v = cc.get(h); if (v !== undefined) return v;
  const f = h.length === 4 ? "#" + h[1]! + h[1]! + h[2]! + h[2]! + h[3]! + h[3]! : h;
  v = ((255 << 24) | (parseInt(f.slice(5, 7), 16) << 16) | (parseInt(f.slice(3, 5), 16) << 8) | parseInt(f.slice(1, 3), 16)) >>> 0; cc.set(h, v); return v;
}
export const px = (c: number): [number, number, number] => [c & 255, (c >> 8) & 255, (c >> 16) & 255];
export const pack = (r: number, g: number, b: number): number => ((255 << 24) | (Math.max(0, Math.min(255, Math.round(b))) << 16) | (Math.max(0, Math.min(255, Math.round(g))) << 8) | Math.max(0, Math.min(255, Math.round(r)))) >>> 0;
export function mixC(a: Col, b: Col, t: number): number { const A = px(C(a)), B = px(C(b)); return pack(A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t, A[2] + (B[2] - A[2]) * t); }
export const toHex = (c: number): string => { const [r, g, b] = px(c); return "#" + [r, g, b].map((v) => v.toString(16).padStart(2, "0")).join(""); };
export const mixH = (a: Col, b: Col, t: number): string => toHex(mixC(a, b, t));

/** 5-tone ramps: [outline-ish, shadow, base, light, highlight]; shadows lean cool/purple, highlights lean warm yellow. */
export type Ramp = string[];
export const R = {
  grass: ["#1c3a2e", "#2d6b3c", "#4b9b3a", "#86c743", "#d6ee78"],
  leaf: ["#17352f", "#215c3a", "#369338", "#64bf43", "#b6e25c"],
  pine: ["#122c34", "#1b4d42", "#2b7648", "#4ea155", "#9acf6c"],
  dirt: ["#3a2230", "#684035", "#936243", "#c28b55", "#e6b878"],
  stone: ["#27243e", "#4b4a6c", "#7a7c9a", "#a9adc2", "#dcdfe8"],
  wood: ["#2d1830", "#5a3030", "#8c5a36", "#bb8848", "#e6bb6a"],
  sand: ["#5b4038", "#a98c5c", "#d8bc7a", "#efdc9e", "#fff4c8"],
  water: ["#1a2858", "#2a579f", "#3f87cc", "#7cc0ea", "#d8f4ff"],
  roofRed: ["#38142e", "#76213a", "#ab3c3a", "#d9653e", "#f59d55"],
  slate: ["#1c2248", "#37487f", "#5b75b2", "#88a3d8", "#c4d8f4"],
  thatch: ["#4a2a24", "#8c5a2a", "#c58a38", "#ebbb55", "#fde48c"],
  plaster: ["#4b3042", "#9d7d7c", "#d8bf9f", "#f1dfbc", "#fff8e0"],
  steel: ["#222845", "#4a5a82", "#8696ba", "#bacae2", "#f6faff"],
  gold: ["#4a2822", "#9a5c26", "#dc9420", "#f6cc3c", "#fff2a2"],
  fire: ["#8a1c2a", "#d8402a", "#f08a2c", "#fcc83c", "#fff2a8"],
  soil: ["#2e1c2a", "#573428", "#7a4a33", "#a06840", "#c48a54"],
  ink: ["#161028", "#2a2048", "#3a3a78", "#5a5ea8", "#98a0d8"], // night-navy ramp for glass/dark stuff
};
export const OUT = "#1e1430"; // global outline tint (deep violet, never black)
const CLOTH = ["#b83a3a", "#3a6ac0", "#3a9a4a", "#8a48b0", "#d8842a", "#2a9a9a", "#c8a030", "#c05a86"];
const clothCache = new Map<string, Ramp>();
export function cloth(i: number): Ramp {
  const base = CLOTH[((i % 8) + 8) % 8]!; let r = clothCache.get(base); if (r) return r;
  r = [mixH(base, "#2a1650", 0.72), mixH(base, "#2e1c68", 0.42), base, mixH(base, "#ffe9a8", 0.28), mixH(base, "#fff4c0", 0.55)]; clothCache.set(base, r); return r;
}
export const clothRampOf = (hex: string): Ramp => [mixH(hex, "#2a1650", 0.72), mixH(hex, "#2e1c68", 0.42), hex, mixH(hex, "#ffe9a8", 0.28), mixH(hex, "#fff4c0", 0.55)];
const SK = ["#fbd5b5", "#f1b78a", "#dd9a6a", "#bf7a4c", "#8f5638", "#5f3a2c"];
export function skin(i: number): Ramp { const b = SK[((i % 6) + 6) % 6]!; return [mixH(b, "#4a1a40", 0.7), mixH(b, "#7a2e5a", 0.34), b, mixH(b, "#fff0c0", 0.3), mixH(b, "#fff8dc", 0.55)]; }
const HR = ["#2b2030", "#6b3e24", "#95522a", "#b34a24", "#e3bd52", "#d9782e", "#4b5272", "#e8e6e4"];
export function hair(i: number): Ramp { const b = HR[((i % 8) + 8) % 8]!; return [mixH(b, "#14082a", 0.62), mixH(b, "#2a1660", 0.38), b, mixH(b, "#ffe8a0", 0.3), mixH(b, "#fff6c8", 0.55)]; }

/** Pixel buffer (premultiplied-free, alpha is 0 or 255). */
export class Buf {
  d: Uint32Array;
  constructor(public w: number, public h: number) { this.d = new Uint32Array(w * h); }
  set(x: number, y: number, c: Col): this { x |= 0; y |= 0; if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.d[y * this.w + x] = C(c); return this; }
  get(x: number, y: number): number { x |= 0; y |= 0; return x < 0 || y < 0 || x >= this.w || y >= this.h ? 0 : this.d[y * this.w + x]!; }
  clear(x: number, y: number): this { if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.d[y * this.w + x] = 0; return this; }
  rect(x: number, y: number, w: number, h: number, c: Col): this { const v = C(c); for (let j = Math.max(0, y | 0); j < Math.min(this.h, (y | 0) + (h | 0)); j++) for (let i = Math.max(0, x | 0); i < Math.min(this.w, (x | 0) + (w | 0)); i++) this.d[j * this.w + i] = v; return this; }
  hl(x: number, y: number, w: number, c: Col): this { return this.rect(x, y, w, 1, c); }
  vl(x: number, y: number, h: number, c: Col): this { return this.rect(x, y, 1, h, c); }
  line(x0: number, y0: number, x1: number, y1: number, c: Col): this {
    x0 |= 0; y0 |= 0; x1 |= 0; y1 |= 0; const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1; let e = dx + dy;
    for (;;) { this.set(x0, y0, c); if (x0 === x1 && y0 === y1) break; const e2 = 2 * e; if (e2 >= dy) { e += dy; x0 += sx; } if (e2 <= dx) { e += dx; y0 += sy; } } return this;
  }
  ell(cx: number, cy: number, rx: number, ry: number, c: Col): this {
    const v = C(c); const X = Math.ceil(rx), Y = Math.ceil(ry);
    for (let y = -Y; y <= Y; y++) for (let x = -X; x <= X; x++) if ((x * x) / ((rx + 0.42) * (rx + 0.42)) + (y * y) / ((ry + 0.42) * (ry + 0.42)) <= 1) { const px_ = Math.round(cx) + x, py_ = Math.round(cy) + y; if (px_ >= 0 && py_ >= 0 && px_ < this.w && py_ < this.h) this.d[py_ * this.w + px_] = v; }
    return this;
  }
  disc(cx: number, cy: number, r: number, c: Col): this { return this.ell(cx, cy, r, r, c); }
  /** Stepped-shading sphere/blob: shadow disc, then base / light / highlight discs shifted toward the top-left light. */
  orb(cx: number, cy: number, rx: number, ry: number, ramp: Ramp, hi = true): this {
    this.ell(cx, cy, rx, ry, ramp[1]!); this.ell(cx - 0.5, cy - 0.5, rx - 0.9, ry - 0.9, ramp[2]!);
    if (rx > 2.4) this.ell(cx - rx * 0.28, cy - ry * 0.3, rx * 0.55, ry * 0.5, ramp[3]!);
    if (hi && rx > 3) this.set(Math.round(cx - rx * 0.4), Math.round(cy - ry * 0.45), ramp[4]!);
    return this;
  }
  blit(s: Buf, x: number, y: number, flip = false): this {
    for (let j = 0; j < s.h; j++) for (let i = 0; i < s.w; i++) { const v = s.d[j * s.w + i]!; if (!v) continue; const dx = (x | 0) + (flip ? s.w - 1 - i : i), dy = (y | 0) + j; if (dx >= 0 && dy >= 0 && dx < this.w && dy < this.h) this.d[dy * this.w + dx] = v; }
    return this;
  }
  clone(): Buf { const b = new Buf(this.w, this.h); b.d.set(this.d); return b; }
  tint(col: Col, amt: number): this { const [r, g, b] = px(C(col)); for (let i = 0; i < this.d.length; i++) { const v = this.d[i]!; if (!v) continue; const [R_, G, B] = px(v); this.d[i] = pack(R_ + (r - R_) * amt, G + (g - G) * amt, B + (b - B) * amt); } return this; }
  /** Dither-fill pixels where the mask test is true: checker pattern of colour c inside a rect. */
  checker(x: number, y: number, w: number, h: number, c: Col, phase = 0): this { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (((i + j + phase) & 1) === 0) this.set(x + i, y + j, c); return this; }
  toCanvas(): Canvas { const m = mk(this.w, this.h); const id = m.g.createImageData(this.w, this.h); new Uint32Array(id.data.buffer).set(this.d); m.g.putImageData(id, 0, 0); return m.c; }
  count(): Set<number> { const s = new Set<number>(); for (const v of this.d) if (v) s.add(v); return s; }
}

/** Coloured ("selective") outline: each outline pixel takes the colour of what it hugs, darkened toward the deep-violet tint. */
export function selout(b: Buf, amt = 0.62, tint: Col = OUT, diag = false): Buf {
  const src = b.d, w = b.w, h = b.h, out = new Uint32Array(src); const T = px(C(tint));
  const A = (x: number, y: number): number => (x < 0 || y < 0 || x >= w || y >= h) ? 0 : src[y * w + x]!;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (src[y * w + x]) continue; let r = 0, g = 0, bl = 0, n = 0;
    const add = (v: number): void => { if (v) { const p = px(v); r += p[0]; g += p[1]; bl += p[2]; n++; } };
    add(A(x - 1, y)); add(A(x + 1, y)); add(A(x, y - 1)); add(A(x, y + 1)); if (diag && !n) { add(A(x - 1, y - 1)); add(A(x + 1, y - 1)); add(A(x - 1, y + 1)); add(A(x + 1, y + 1)); }
    if (n) out[y * w + x] = pack(r / n + (T[0] - r / n) * amt, g / n + (T[1] - g / n) * amt, bl / n + (T[2] - g / n * 0 - bl / n) * amt);
  }
  b.d.set(out); return b;
}
/** Seeded integer hash -> 0..n-1 */
export const H = (n: number, ...v: number[]): number => { let h = 2166136261; for (const x of v) { h ^= (x | 0) + 0x9e3779b9; h = Math.imul(h, 16777619); h ^= h >>> 15; } return (h >>> 0) % n; };
