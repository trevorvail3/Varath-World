/** Style B — props. Bold silhouettes, tonal shading (no outlines), long dithered cast shadows to the right (light from upper-left). */
import { Px, hash, rng, type Sprite } from "../kit.ts";
import { PROP_SHAPES, type PropKind } from "../types.ts";
import { C, cast, lump, sh } from "./b-pal.ts";

const T = 16;
/** Sprite whose footprint is w x h px; canvas may extend right (er) and below (eb) for shadows. Anchor keeps the footprint aligned. */
export function mkSprite(w: number, h: number, er: number, eb: number, f: (p: Px) => void): Sprite { const p = new Px(w + er, h + eb); f(p); return { c: p.c, ax: w / 2, ay: h }; }

export function flame(p: Px, cx: number, by: number, f: number, h = 7, wide = 5): void {
  const ws = [wide, wide, wide - 1, wide - 1, Math.max(2, wide - 2), 2, 1]; for (let k = 0; k < Math.min(h, 7); k++) {
    const w = Math.max(1, ws[k]!); const lean = k >= 4 ? (f ? 1 : -1) * (k >= 6 ? 1 : 0) : 0; const x0 = cx - Math.floor(w / 2) + lean; const y = by - k;
    p.rect(x0, y, w, 1, k < 5 ? C.a1 : C.a2); if (w >= 3) { p.set(x0, y, C.a0); p.set(x0 + w - 1, y, C.a0); }
    if (k < 3 && w >= 3) p.rect(cx - 1 + lean, y, 2, 1, C.a2);
  }
}

function groundShadow(p: Px, x: number, y: number, w: number, h: number): void { cast(p, x, y, w, h, 0.25, 0.4); }

// ---------------------------------------------------------------- trees
function oak(p: Px, v: number, f: number): void {
  const r = rng(hash(v, 11)); const o = Math.floor(r() * 3) - 1;
  groundShadow(p, 8, 41, 30, 7);
  p.rect(14, 34, 5, 14, C.e1); p.vline(14, 34, 14, C.e2); p.vline(18, 34, 14, C.e0); p.rect(13, 45, 7, 3, C.e1); p.set(13, 47, C.e2); p.set(19, 47, C.e0); p.rect(14, 35, 5, 3, C.e0); p.set(15, 42, C.g2); p.set(15, 43, C.g1); p.set(16, 44, C.g1);
  const back: [string, string, string] = [C.k2, C.g0, C.g1], mid: [string, string, string] = [C.g0, C.g1, C.g2], fr: [string, string, string] = [C.g0, C.g2, C.g3];
  lump(p, 9, 24, 9, 10, back, v); lump(p, 24, 24, 9, 10, back, v + 1); lump(p, 16 + f, 14, 11, 10, back, v + 2);
  lump(p, 6 + o, 30, 7, 6, mid, v + 3); lump(p, 26 - o, 30, 7, 6, mid, v + 4); lump(p, 16, 31, 13, 7, mid, v + 5);
  lump(p, 12 + f, 18, 9, 8, fr, v + 6); lump(p, 22, 22, 8, 7, mid, v + 7); lump(p, 14, 27, 7, 5, [C.g0, C.g1, C.g3], v + 8);
  p.dither(9, 34, 14, 4, C.k2, 2); p.dither(6, 34, 6, 3, C.g0, 1); p.dither(22, 34, 7, 3, C.g0, 1);
}
function pine(p: Px, v: number, f: number): void {
  groundShadow(p, 6, 42, 20, 5);
  p.rect(7, 38, 2, 10, C.e1); p.vline(7, 38, 10, C.e2); p.set(6, 47, C.e1); p.set(9, 47, C.e0);
  const n = 5 + (v % 2);
  for (let i = 0; i < n; i++) {
    const yt = 2 + i * 7, yb = yt + 11, hw = 3 + i * 1.8; const sway = (i % 2 && f) ? 1 : 0;
    for (let y = yt; y <= yb; y++) {
      const t = (y - yt) / (yb - yt); let half = Math.round(1 + hw * t); const zig = y >= yb - 1 && (y + i) % 2 ? 1 : 0; half -= zig;
      for (let x = 8 - half; x <= 8 + half - 1; x++) {
        const rel = (x - (8 - half)) / (2 * half); let c: string = C.g1; if (rel < 0.34) c = C.g2; else if (rel > 0.62) c = C.g0; if (y >= yb - 2) c = rel < 0.34 ? C.g1 : C.g0; if (y >= yb - 1) c = C.k2;
        if (rel > 0.3 && rel < 0.38 && (x + y) % 2 === 0) c = c === C.g2 ? C.g1 : c;
        p.set(x + sway, y, c);
      }
      if (t < 0.5 && hash(i, y, v) % 4 === 0) p.set(8 - Math.round(1 + hw * t) + 1 + sway, y, C.g3);
    }
  }
}
function dead(p: Px, v: number): void {
  groundShadow(p, 6, 43, 20, 4);
  p.rect(7, 28, 3, 20, C.e1); p.vline(7, 28, 20, C.e2); p.vline(9, 30, 18, C.e0); p.rect(6, 44, 5, 4, C.e1); p.set(6, 47, C.e2); p.set(10, 47, C.e0); p.rect(6, 41, 2, 1, C.g1); p.rect(7, 46, 2, 1, C.g2);
  const L = (a: number, b: number, c: number, d: number, col: string): void => { p.line(a, b, c, d, col); };
  const sgn = v % 2 ? 1 : -1;
  L(8, 28, 8 - 5 * sgn, 17, C.e1); L(7 + (sgn > 0 ? 0 : 2), 28, 8 + 5 * sgn, 14, C.e0); L(8, 30, 8 + 4 * sgn, 22, C.e1); L(8, 26, 8, 6, C.e1); L(7, 26, 7, 8, C.e2);
  L(8 - 5 * sgn, 17, 8 - 7 * sgn, 11, C.e0); L(8 + 5 * sgn, 14, 8 + 7 * sgn, 7, C.e0); L(8, 14, 5, 9, C.e1); L(8, 14, 11, 8, C.e0); L(8 - 5 * sgn, 17, 8 - 3 * sgn, 12, C.e1);
  p.set(8 - 7 * sgn, 10, C.e0); p.set(8 + 7 * sgn, 6, C.e0);
}
function stump(p: Px, v: number): void {
  groundShadow(p, 6, 11, 11, 4); p.rect(3, 6, 10, 8, C.e1); p.vline(3, 7, 7, C.e2); p.vline(12, 7, 7, C.e0); p.rect(4, 12, 8, 2, C.e0); p.ellipse(8, 6, 5, 3, C.e2); p.ellipse(8, 6, 3, 2, C.e3); p.ellipse(8, 6, 1, 1, C.e2);
  p.set(7, 5, C.e4); if (v % 2) { p.rect(3, 9, 3, 2, C.g2); p.set(4, 8, C.g1); } else p.rect(10, 9, 2, 2, C.g1);
}
function log(p: Px, v: number): void {
  groundShadow(p, 4, 12, 28, 4); p.rect(3, 6, 25, 7, C.e1); p.rect(3, 6, 25, 2, C.e2); p.rect(3, 11, 25, 2, C.e0); p.dither(5, 8, 20, 2, C.e0, 3);
  p.ellipse(4, 9, 2, 3, C.e3); p.set(4, 9, C.e2); p.set(4, 8, C.e2); p.set(3, 9, C.e1);
  p.rect(10 + v % 3, 5, 6, 2, C.g2); p.rect(11 + v % 3, 4, 3, 1, C.g1); p.rect(20, 6, 3, 1, C.g1); for (let i = 0; i < 5; i++) p.set(8 + hash(i, v) % 18, 8 + (i % 3), C.e0);
}
function bush(p: Px, v: number, f: number, berry: boolean): void {
  groundShadow(p, 3, 11, 14, 4);
  lump(p, 7, 8, 6, 5, [C.g0, C.g1, C.g2], v); lump(p, 11 + f * 0, 9, 5, 4, [C.g0, C.g1, C.g2], v + 1); lump(p, 5, 6, 4, 3, [C.g0, C.g2, C.g3], v + 2); p.dither(3, 11, 11, 2, C.g0, 2);
  if (berry) for (let i = 0; i < 5; i++) p.set(4 + hash(i, v) % 9, 5 + hash(v, i) % 6, i % 3 ? C.a0 : C.v0);
}
function flowers(p: Px, v: number, f: number): void {
  const r = rng(hash(v, 22)); const cols = [[C.s4, C.s3], [C.v0, C.s3], [C.a2, C.e3], [C.s4, C.w3]][v % 4]!;
  for (let i = 0; i < 4; i++) { const x = 2 + Math.floor(r() * 11), y = 4 + Math.floor(r() * 9); p.set(x, y + 1, C.g2); p.set(x, y + 2, C.g1); p.set(x + (f && i % 2 ? 1 : 0), y, cols[i % 2]!); }
}
function tuft(p: Px, v: number, f: number): void {
  const r = rng(hash(v, 33)); for (let i = 0; i < 3; i++) { const x = 3 + Math.floor(r() * 10), h = 3 + Math.floor(r() * 3); for (let k = 0; k < h; k++) p.set(x + (k === h - 1 ? (f ? 1 : -1) : 0), 13 - k, k === h - 1 ? C.g3 : k > 1 ? C.g2 : C.g1); }
}
function pebbles(p: Px, v: number): void {
  const r = rng(hash(v, 44)); for (let i = 0; i < 3; i++) { const x = 2 + Math.floor(r() * 10), y = 4 + Math.floor(r() * 9); p.rect(x, y, 2, 1, C.s3); p.set(x + 1, y + 1, C.s1); p.set(x, y + 1, C.s2); p.set(x + 2, y + 1, C.k0); }
}
function mushrooms(p: Px, v: number): void {
  const r = rng(hash(v, 55)); for (let i = 0; i < 3; i++) { const x = 3 + Math.floor(r() * 9), y = 7 + Math.floor(r() * 6); p.set(x, y + 1, C.s3); p.set(x, y + 2, C.s2); p.rect(x - 1, y, 3, 1, i % 2 ? C.v0 : C.e2); p.set(x, y - 1, i % 2 ? C.v0 : C.e2); p.set(x - 1, y, i % 2 ? C.w3 : C.e4); }
}
function reeds(p: Px, v: number, f: number): void {
  const r = rng(hash(v, 66)); groundShadow(p, 4, 28, 10, 3);
  for (let i = 0; i < 6; i++) { const x = 2 + i * 2 + Math.floor(r() * 2), h = 14 + Math.floor(r() * 12); const lean = f ? 1 : 0; for (let k = 0; k < h; k++) p.set(x + (k > h * 0.7 ? lean * (i % 2 ? 1 : -1) : 0), 31 - k, k > h * 0.6 ? C.g3 : C.g2); if (i % 2 === 0) { p.rect(x + (lean * (i % 2 ? 1 : -1)), 31 - h - 2, 2, 4, C.e1); p.set(x, 31 - h - 2, C.e2); } }
  p.dither(2, 29, 12, 3, C.g0, 2);
}
function rock(p: Px, v: number): void {
  groundShadow(p, 4, 11, 13, 5); lump(p, 6, 9, 6, 5, [C.s0, C.s1, C.s2], v); lump(p, 10, 10, 5, 4, [C.s0, C.s1, C.s2], v + 3); lump(p, 5, 7, 3, 2, [C.s1, C.s2, C.s3], v + 5);
  p.set(8, 6, C.k2); p.set(8, 7, C.k2); p.set(9, 8, C.k2); if (v % 2) p.rect(3, 4, 4, 2, C.g2), p.rect(4, 3, 2, 1, C.g1); else p.rect(9, 5, 3, 1, C.g1);
}
function ore(p: Px, v: number): void {
  groundShadow(p, 4, 11, 13, 5); lump(p, 7, 9, 7, 6, [C.k2, C.s0, C.s1], v); lump(p, 11, 10, 4, 4, [C.k1, C.s0, C.s1], v + 1); lump(p, 5, 6, 3, 2, [C.s0, C.s1, C.s2], v + 2);
  p.line(4, 9, 8, 6, C.e2); p.line(5, 10, 9, 7, C.a0); p.line(7, 11, 11, 8, C.e2); p.set(5, 5, C.s4); p.set(9, 8, C.s4); p.set(11, 7, C.w3); p.set(3, 8, C.s3);
}
function fishing(p: Px, _v: number, f: number): void {
  p.ellipse(8, 8, 6 + f, 3 + f, C.w2); p.ellipse(8, 8, 5 + f, 2 + f, C.w1); p.ellipse(8, 8, 3, 1, C.w2); p.ellipse(8, 8, 2, 1, C.w1);
  p.set(7, 8, C.w3); p.set(10 + f, 6, C.s4); p.set(5 - f, 10, C.w3); p.set(11, 9, C.w3); p.hline(6, 7, 2, C.w3);
}
// ---------------------------------------------------------------- yard
function fence(p: Px, v: number): void {
  groundShadow(p, 3, 12, 14, 3);
  const bro = v === 3; p.rect(0, 6, 16, 2, C.e2); p.hline(0, 7, 16, C.e1); if (!bro) { p.rect(0, 10, 16, 2, C.e1); p.hline(0, 11, 16, C.e0); } else { p.rect(0, 10, 6, 2, C.e1); }
  p.rect(6, 3, 3, 11, C.e1); p.vline(6, 3, 11, C.e2); p.vline(8, 4, 10, C.e0); p.hline(6, 3, 3, C.e3);
}
function post(p: Px): void { groundShadow(p, 4, 12, 10, 3); p.rect(6, 3, 3, 11, C.e1); p.vline(6, 3, 11, C.e2); p.vline(8, 4, 10, C.e0); p.hline(6, 3, 3, C.e3); p.set(7, 2, C.e2); }
function gate(p: Px): void {
  groundShadow(p, 5, 12, 12, 3); for (const x of [1, 13]) { p.rect(x, 2, 2, 12, C.e1); p.vline(x, 2, 12, C.e2); p.hline(x, 2, 2, C.e3); }
  p.line(3, 11, 9, 5, C.e2); p.line(3, 12, 9, 6, C.e1); p.rect(3, 4, 7, 1, C.e1); p.rect(3, 12, 7, 1, C.e0); p.vline(3, 4, 9, C.e2);
}
function crate(p: Px, v: number): void {
  groundShadow(p, 3, 12, 14, 3); p.rect(2, 4, 12, 9, C.e1); p.rect(2, 4, 12, 3, C.e2); p.hline(2, 4, 12, C.e3); p.vline(2, 7, 6, C.e2); p.vline(13, 7, 6, C.e0); p.hline(2, 12, 12, C.e0);
  p.hline(2, 7, 12, C.e0); p.line(3, 8, 12, 11, C.e0); p.set(3, 8, C.s3); p.set(12, 8, C.s2); if (v % 2) { p.rect(5, 1, 7, 4, C.e1); p.rect(5, 1, 7, 2, C.e2); p.hline(5, 1, 7, C.e3); }
}
function barrel(p: Px, v: number): void {
  groundShadow(p, 3, 12, 14, 3); p.rect(3, 4, 10, 9, C.e1); p.vline(3, 5, 7, C.e2); p.vline(4, 5, 7, C.e2); p.vline(12, 5, 7, C.e0); p.vline(11, 5, 7, C.e0); p.ellipse(8, 4, 5, 2, C.e2); p.ellipse(8, 4, 3, 1, C.e0);
  p.hline(3, 6, 10, C.s2); p.hline(3, 10, 10, C.s1); p.set(4, 6, C.s3); p.rect(5, 12, 6, 1, C.e0); if (v === 2) p.rect(6, 3, 4, 1, C.w2);
}
function sack(p: Px, v: number): void { groundShadow(p, 4, 12, 11, 3); lump(p, 8, 9, 5, 5, [C.e1, C.e2, C.e3], v); p.rect(6, 4, 4, 2, C.e2); p.hline(6, 6, 4, C.e1); p.set(7, 3, C.e3); p.set(9, 3, C.e2); p.hline(6, 6, 4, C.e0); }
function hay(p: Px, v: number): void { groundShadow(p, 3, 12, 15, 3); p.rect(2, 4, 12, 9, C.e3); p.rect(2, 4, 12, 3, C.e4); p.vline(13, 7, 6, C.e2); p.hline(2, 12, 12, C.e2); p.hline(2, 8, 12, C.e2); p.vline(7, 5, 8, C.e2); for (let i = 0; i < 9; i++) p.set(2 + hash(i, v) % 12, 4 + hash(v, i, 2) % 9, i % 2 ? C.e4 : C.e2); p.set(3, 3, C.e3); p.set(10, 3, C.e4); }
function sign(p: Px, v: number): void {
  groundShadow(p, 5, 28, 10, 3); p.rect(7, 9, 2, 22, C.e1); p.vline(7, 9, 22, C.e2); p.rect(1, 4, 14, 8, C.e2); p.rect(1, 4, 14, 2, C.e3); p.rect(1, 11, 14, 1, C.e0); p.vline(14, 6, 6, C.e1);
  p.rect(3, 7, 8, 1, C.e0); p.rect(3, 9, 5, 1, C.e0); p.set(12, 8, C.e0); p.set(2, 5, C.k2); p.set(13, 5, C.k2); if (v % 2) { p.rect(10, 8, 3, 2, C.s3); }
}
function well(p: Px, v: number): void {
  groundShadow(p, 6, 44, 28, 8); // footprint 32x32 + up16 => H=48
  lump(p, 16, 36, 13, 9, [C.s0, C.s1, C.s2], v); p.ellipse(16, 33, 10, 5, C.s2); p.ellipse(16, 33, 8, 4, C.s1); p.ellipse(16, 34, 7, 3, C.w0); p.ellipse(15, 33, 4, 2, C.w1); p.set(13, 33, C.w2); p.set(14, 34, C.w2);
  for (let i = 0; i < 6; i++) { const x = 5 + i * 4; p.set(x, 38 + (i % 2), C.s0); p.set(x + 1, 40, C.s0); p.set(x + 2, 42, C.s0); } p.rect(5, 43, 22, 2, C.s0); p.dither(22, 38, 6, 6, C.s0, 1); p.rect(4, 41, 3, 2, C.g2); p.rect(21, 44, 5, 1, C.g1);
  p.rect(5, 12, 3, 24, C.e1); p.vline(5, 12, 24, C.e2); p.rect(24, 12, 3, 24, C.e1); p.vline(26, 13, 23, C.e0);
  p.rect(1, 6, 30, 3, C.k2); p.rect(3, 3, 26, 3, C.k3); p.rect(6, 1, 20, 2, C.s0); p.hline(3, 3, 26, C.s1); p.hline(6, 1, 20, C.s2); p.dither(1, 8, 30, 2, C.k0, 2);
  p.rect(8, 11, 16, 2, C.e0); p.vline(16, 12, 14, C.e2); p.rect(14, 26, 5, 4, C.e1); p.hline(14, 26, 5, C.e2); p.hline(14, 29, 5, C.e0);
}
function bench(p: Px): void { groundShadow(p, 4, 11, 30, 4); p.rect(1, 6, 30, 3, C.e2); p.hline(1, 6, 30, C.e3); p.hline(1, 8, 30, C.e1); p.rect(3, 9, 2, 5, C.e0); p.rect(27, 9, 2, 5, C.e0); p.rect(3, 2, 26, 2, C.e1); p.hline(3, 2, 26, C.e2); p.vline(5, 3, 3, C.e0); p.vline(26, 3, 3, C.e0); }
function stall(p: Px, v: number, food: boolean): void {
  const W = 48; groundShadow(p, 6, 44, 52, 8);
  const c1 = food ? C.v0 : C.g1, c2 = food ? C.s3 : C.e2;
  p.rect(3, 16, 3, 30, C.e1); p.vline(3, 16, 30, C.e2); p.rect(42, 16, 3, 30, C.e1); p.vline(44, 17, 29, C.e0);
  p.rect(3, 32, 42, 14, C.e1); p.rect(3, 32, 42, 3, C.e2); p.hline(3, 32, 42, C.e3); p.dither(3, 38, 42, 4, C.e0, 1); p.rect(3, 44, 42, 2, C.e0);
  for (let x = 0; x < W; x += 6) { p.rect(x, 6, 6, 12, (x / 6) % 2 ? c2 : c1); p.rect(x, 18, 6, 2, (x / 6) % 2 ? darkerCol(c2) : darkerCol(c1)); } p.rect(0, 4, W, 3, c1); p.hline(0, 4, W, c2); p.dither(0, 12, W, 6, C.k0, 1); for (let x = 0; x < W; x += 6) p.set(x + 2, 20, (x / 6) % 2 ? c2 : c1);
  p.rect(2, 20, 44, 2, C.k2); p.dither(2, 22, 44, 3, C.k0, 2);
  const r = rng(hash(v, 99, food ? 1 : 2));
  for (let i = 0; i < 8; i++) { const x = 6 + i * 5; if (food) { if (i % 3 === 0) { lump(p, x + 1, 29, 3, 3, [C.e2, C.e3, C.e4], i); } else if (i % 3 === 1) { p.rect(x - 1, 28, 5, 2, C.s3); p.set(x + 4, 28, C.s2); p.set(x, 27, C.s4); } else { p.rect(x, 27, 3, 4, C.g2); p.set(x, 27, C.g3); p.set(x + 1, 28, C.a0); } } else { if (i % 3 === 0) { p.rect(x, 26, 4, 5, C.s2); p.rect(x, 26, 4, 1, C.s3); p.set(x + 3, 28, C.s1); } else if (i % 3 === 1) { p.rect(x - 1, 28, 5, 3, i % 2 ? C.v0 : C.g2); p.hline(x - 1, 28, 5, C.s3); } else { lump(p, x + 1, 29, 2.5, 3, [C.e1, C.e2, C.e3], i); } } }
  p.set(24, 22, C.a2); p.set(24, 23, C.a1); p.set(23, 22, C.a1); void r;
}
const darkerCol = (c: string): string => (c === C.v0 ? C.k3 : c === C.s3 ? C.s2 : c === C.g1 ? C.g0 : c === C.e2 ? C.e1 : c);
function anvil(p: Px): void {
  groundShadow(p, 4, 12, 12, 3); p.rect(5, 9, 6, 5, C.e1); p.hline(5, 9, 6, C.e2); p.vline(10, 10, 4, C.e0);
  p.rect(2, 4, 12, 3, C.s2); p.hline(2, 4, 12, C.s3); p.rect(1, 5, 3, 1, C.s2); p.rect(4, 7, 8, 2, C.s1); p.rect(6, 6, 5, 3, C.s1); p.hline(2, 6, 12, C.s1); p.set(3, 3, C.s4); p.set(5, 3, C.s3); p.set(13, 6, C.s0); p.hline(5, 8, 7, C.s0);
}
function forge(p: Px, _v: number, f: number): void {
  groundShadow(p, 4, 38, 40, 8); // 32x(16+16)=32 => H=32
  p.rect(4, 14, 26, 18, C.s1); p.rect(4, 14, 26, 3, C.s2); p.hline(4, 14, 26, C.s3); p.vline(4, 17, 15, C.s2); p.vline(29, 17, 15, C.s0); p.rect(8, 0, 10, 15, C.s1); p.vline(8, 0, 15, C.s2); p.vline(17, 1, 14, C.s0); p.hline(8, 0, 10, C.s3);
  for (let y = 4; y < 14; y += 4) { p.hline(8, y, 10, C.s0); } for (let y = 17; y < 32; y += 4) p.hline(5, y, 24, C.s0); p.dither(5, 28, 24, 4, C.k2, 1);
  p.rect(9, 17, 12, 12, C.k0); p.rect(10, 16, 10, 1, C.k0); p.rect(9, 17, 12, 1, C.s0); flame(p, 15, 28, f, 7, 7); p.hline(10, 28, 10, C.a0); p.set(12 + f * 3, 26, C.a2); p.dither(10, 22, 10, 2, C.a0, 1);
  p.rect(22, 20, 7, 8, C.e1); p.rect(22, 20, 7, 2, C.e2); p.vline(25, 22, 6, C.e0); p.rect(3, 27, 3, 5, C.e0); p.set(1, 22, C.s3);
}
function cookfire(p: Px, _v: number, f: number): void {
  groundShadow(p, 4, 12, 14, 4); for (let i = 0; i < 7; i++) { const a = (i / 7) * 6.283; p.rect(Math.round(8 + Math.cos(a) * 6), Math.round(11 + Math.sin(a) * 3), 2, 2, i % 2 ? C.s2 : C.s1); }
  p.line(3, 13, 8, 4, C.e1); p.line(13, 13, 8, 4, C.e0); p.line(8, 14, 8, 4, C.e1); p.hline(5, 4, 7, C.e0); p.rect(5, 5, 6, 4, C.s0); p.hline(5, 5, 6, C.s2); p.rect(5, 5, 2, 3, C.s1); p.set(5, 5, C.s3);
  p.rect(5, 12, 6, 1, C.a0); flame(p, 8, 12, f, 5, 5); p.set(5 + f * 5, 10, C.a2);
}
function campfire(p: Px, _v: number, f: number): void {
  groundShadow(p, 3, 12, 15, 4); for (let i = 0; i < 8; i++) { const a = (i / 8) * 6.283; p.rect(Math.round(8 + Math.cos(a) * 6), Math.round(11 + Math.sin(a) * 3), 2, 2, i % 2 ? C.s2 : C.s1); }
  p.line(3, 12, 12, 9, C.e1); p.line(4, 9, 12, 12, C.e0); p.line(3, 11, 11, 8, C.e2); p.rect(5, 10, 6, 2, C.a0); flame(p, 8, 11, f, 7, 6); p.set(4 + f * 7, 6, C.a2); p.set(10 - f * 4, 4, C.a1);
}
function torch(p: Px, _v: number, f: number): void {
  groundShadow(p, 5, 28, 10, 3); p.rect(7, 12, 2, 19, C.e1); p.vline(7, 12, 19, C.e2); p.rect(5, 30, 6, 2, C.s1); p.hline(5, 30, 6, C.s2); p.rect(6, 10, 4, 3, C.e0); p.hline(6, 10, 4, C.s2); flame(p, 8, 9, f, 7, 5);
}
function banner(p: Px, _v: number, f: number): void {
  groundShadow(p, 6, 44, 10, 3); p.rect(7, 2, 2, 46, C.e1); p.vline(7, 2, 46, C.e2); p.rect(5, 1, 6, 2, C.s2); p.hline(5, 1, 6, C.s3); p.rect(5, 46, 6, 2, C.s1);
  p.rect(1, 3, 2, 2, C.s2); p.hline(0, 4, 15, C.e1); const top = 5, hh = 22;
  for (let y = 0; y < hh; y++) { const wob = Math.round(Math.sin((y + f * 3) / 3) * 1); const tip = y > hh - 5 ? Math.floor((y - (hh - 5)) / 2) : 0; for (let x = 2 + tip; x < 14 - tip; x++) { const xx = x + (y > 4 ? wob : 0); p.set(xx, top + y, x < 5 ? C.v0 : x > 10 ? C.k3 : C.v0); } }
  p.vline(3, top, 18, C.s0); p.rect(6, top + 6, 4, 6, C.s3); p.rect(7, top + 8, 2, 2, C.v0); p.set(7, top + 5, C.s3); p.set(8, top + 12, C.s2); p.dither(2, top + 14, 12, 4, C.k0, 1);
}
function lamp(p: Px, _v: number, f: number): void {
  groundShadow(p, 5, 44, 12, 3); p.rect(7, 12, 2, 36, C.s1); p.vline(7, 12, 36, C.s2); p.rect(5, 45, 6, 3, C.s1); p.hline(5, 45, 6, C.s2); p.rect(6, 40, 4, 2, C.s0);
  p.rect(4, 3, 8, 2, C.s1); p.hline(5, 2, 6, C.s2); p.rect(5, 5, 6, 7, C.k0); p.rect(6, 6, 4, 5, C.a1); p.rect(6, 6, 2, 3, C.a2); if (f) p.set(8, 8, C.a2); p.rect(4, 12, 8, 1, C.s1); p.set(4, 5, C.s2); p.set(11, 5, C.s1); p.set(7, 1, C.s3);
}
// ---------------------------------------------------------------- ruins
function pillar(p: Px, v: number): void {
  cast(p, 11, 42, 16, 6, 0.3, 0.42); cast(p, 12, 36, 12, 7, 0.5, 0.38); p.rect(2, 44, 11, 4, C.s2); p.hline(2, 44, 11, C.s3); p.rect(2, 47, 11, 1, C.s0);
  p.rect(3, 8, 9, 37, C.s2); p.vline(3, 8, 37, C.s3); p.vline(4, 8, 37, C.s3); p.vline(8, 8, 37, C.s1); p.vline(9, 8, 37, C.s1); p.vline(10, 8, 37, C.s0); p.vline(11, 8, 37, C.s0);
  p.rect(1, 4, 13, 5, C.s2); p.hline(1, 4, 13, C.s3); p.rect(1, 8, 13, 1, C.s0); p.rect(3, 1, 9, 3, C.s1); p.hline(3, 1, 9, C.s2); p.dither(10, 1, 2, 3, C.s0, 2);
  for (let y = 12; y < 42; y += 7 + (v % 2)) p.hline(3, y, 9, C.s1);
  for (let i = 0; i < 6; i++) { const y = 9 + hash(i, v) * 7 % 32; p.set(4 + hash(i, 2) % 6, y, C.k2); p.set(5 + hash(i, 2) % 6, y + 1, C.k2); }
  p.rect(2, 41, 4, 4, C.g1); p.dither(2, 37, 6, 4, C.g1, 1); p.rect(3, 42, 2, 2, C.g2); p.vline(10, 14, 12, C.g1); p.vline(10, 28, 8, C.g0); p.set(9, 20, C.g2);
}
function pillarB(p: Px, v: number): void {
  cast(p, 10, 25, 18, 6, 0.3, 0.42); p.rect(2, 26, 11, 4, C.s2); p.hline(2, 26, 11, C.s3); p.rect(2, 29, 11, 1, C.s0);
  p.rect(3, 6, 9, 21, C.s2); p.vline(3, 6, 21, C.s3); p.vline(4, 6, 21, C.s3); p.vline(8, 6, 21, C.s1); p.vline(10, 6, 21, C.s0); p.vline(11, 6, 21, C.s0);
  for (let x = 3; x < 12; x++) { const cut = (hash(x, v) % 7) + (x > 8 ? 2 : 0); p.g.clearRect(x, 6, 1, cut); p.set(x, 6 + cut, C.s3); if (x % 3 === 0) p.set(x, 7 + cut, C.k2); }
  p.rect(2, 22, 4, 3, C.s2); p.hline(2, 22, 4, C.s3); p.rect(10, 27, 5, 3, C.s1); p.hline(10, 27, 5, C.s2); p.rect(9, 30, 3, 1, C.k2); p.rect(2, 26, 4, 4, C.g1); p.rect(3, 25, 2, 1, C.g2);
  p.dither(3, 14, 5, 8, C.g1, 1); p.set(9, 16, C.k2); p.set(8, 17, C.k2); p.set(8, 18, C.k2); for (let y = 13; y < 26; y += 6) p.hline(3, y, 9, C.s1);
}
function arch(p: Px, v: number): void {
  const W = 48; void W; cast(p, 14, 58, 42, 6, 0.25, 0.42);
  const pil = (x: number, ruined: boolean): void => { const top = ruined ? 24 : 12; p.rect(x, top, 9, 64 - top - 2, C.s2); p.vline(x, top, 64 - top - 2, C.s3); p.vline(x + 1, top, 62 - top, C.s3); p.vline(x + 6, top, 62 - top, C.s1); p.vline(x + 8, top, 62 - top, C.s0); p.vline(x + 7, top, 62 - top, C.s0); p.rect(x - 2, 56, 13, 6, C.s2); p.hline(x - 2, 56, 13, C.s3); p.rect(x - 2, 61, 13, 1, C.s0); for (let y = top + 6; y < 54; y += 7) p.hline(x, y, 9, C.s1); if (ruined) for (let i = 0; i < 9; i++) { p.rect(x + i, top - (hash(i, v) % 3), 1, 3, i % 3 ? C.s2 : C.s3); } };
  pil(2, false); pil(37, true);
  for (let x = 2; x < 36; x++) { const t = (x - 10) / 17; const yc = Math.round(12 + Math.pow(Math.abs(t), 2) * 14); if (x > 29 && v % 2) continue; p.rect(x, yc - 4, 1, 6, x < 20 ? C.s2 : C.s1); p.set(x, yc - 4, C.s3); p.set(x, yc + 1, C.s0); if (x % 5 === 0) p.vline(x, yc - 3, 4, C.s0); }
  p.rect(16, 6, 6, 8, C.s2); p.hline(16, 6, 6, C.s3); p.vline(21, 7, 7, C.s0); p.set(18, 9, C.k2); p.set(19, 10, C.k2); p.rect(40, 58, 6, 4, C.s1); p.rect(44, 60, 3, 3, C.s0);
  for (let i = 0; i < 10; i++) { p.set(4, 14 + i * 4, C.g2); p.set(5, 16 + i * 4, C.g1); } p.vline(3, 16, 20, C.g1); p.dither(0, 56, 10, 6, C.g1, 1); p.dither(17, 8, 6, 3, C.g1, 1); p.rect(30, 14, 2, 8, C.g1); p.set(31, 22, C.g2); p.set(30, 23, C.g1);
}
function wallRuin(p: Px, v: number): void {
  cast(p, 4, 22, 40, 8, 0.25, 0.4);
  for (let x = 0; x < 32; x++) { const top = 8 + (hash(x >> 1, v) % 7) + ((x > 24 || x < 4) ? 5 : 0); for (let y = top; y < 30; y++) { const course = Math.floor((y - top) / 5) + 0; const off = (hash(course, v) % 8); const bx = (x + off) % 10; const joint = bx === 0 || (y - top) % 5 === 4; const col = hash(Math.floor((x + off) / 10), course, v) % 4 === 0 ? C.s2 : C.s1; p.set(x, y, joint ? C.s0 : (y - top) % 5 === 0 || bx === 1 ? (col === C.s2 ? C.s3 : C.s2) : col); } }
  p.rect(0, 28, 32, 2, C.s0); p.rect(2, 26, 7, 4, C.g1); p.rect(3, 25, 4, 1, C.g2); p.dither(14, 12, 8, 6, C.g1, 1); p.rect(22, 26, 6, 3, C.g0); p.set(12, 18, C.k2); p.set(13, 19, C.k2); p.set(13, 20, C.k2);
}
function statue(p: Px, v: number): void {
  cast(p, 9, 42, 15, 6, 0.3, 0.42);
  p.rect(2, 38, 12, 9, C.s1); p.rect(2, 38, 12, 2, C.s2); p.hline(2, 38, 12, C.s3); p.vline(13, 40, 7, C.s0); p.rect(1, 45, 14, 3, C.s0); p.hline(1, 45, 14, C.s1);
  lump(p, 8, 28, 4.5, 11, [C.s0, C.s1, C.s2], v); p.rect(5, 15, 7, 8, C.s2); p.vline(5, 15, 8, C.s3); p.vline(10, 15, 8, C.s1); p.rect(4, 22, 8, 3, C.s1);
  lump(p, 8, 12, 3.5, 3.5, [C.s1, C.s2, C.s3], v + 1); p.rect(6, 12, 4, 3, C.k2); p.set(7, 12, C.s1); p.rect(5, 8, 6, 2, C.s1); p.set(8, 7, C.s2); p.rect(4, 24, 1, 8, C.s2); p.rect(11, 24, 1, 8, C.s0);
  p.rect(3, 41, 3, 3, C.g1); p.dither(5, 30, 4, 6, C.g1, 1); p.set(9, 20, C.g2); p.set(6, 27, C.k2); p.set(7, 28, C.k2); p.rect(10, 33, 2, 1, C.g1);
}
function grave(p: Px, v: number): void {
  cast(p, 7, 27, 12, 4, 0.3, 0.4); const lean = v === 2 ? 1 : 0; p.rect(3 + lean, 8, 10, 20, C.s2); p.vline(3 + lean, 9, 19, C.s3); p.vline(12 + lean, 9, 19, C.s0); p.vline(11 + lean, 9, 19, C.s1); p.rect(4 + lean, 6, 8, 2, C.s2); p.rect(5 + lean, 4, 6, 2, C.s2); p.hline(5 + lean, 4, 6, C.s3); p.hline(4 + lean, 6, 1, C.s3);
  p.vline(8 + lean, 10, 8, C.s0); p.rect(6 + lean, 12, 5, 1, C.s0); p.set(6 + lean, 20, C.s1); p.rect(5 + lean, 22, 4, 1, C.s1); p.rect(2, 26, 12, 3, C.g1); p.rect(3, 25, 5, 1, C.g2); p.set(10, 24, C.g1); p.dither(3 + lean, 8, 3, 3, C.g1, 1); if (v % 2) { p.rect(3, 29, 2, 1, C.e1); }
}
function cart(p: Px, _v: number): void {
  cast(p, 4, 28, 34, 6, 0.2, 0.4); p.rect(3, 12, 24, 12, C.e1); p.rect(3, 12, 24, 3, C.e2); p.hline(3, 12, 24, C.e3); p.hline(3, 19, 24, C.e0); p.vline(26, 14, 10, C.e0); p.vline(3, 14, 10, C.e2);
  p.rect(5, 8, 20, 4, C.e3); p.dither(5, 8, 20, 4, C.e4, 2); p.hline(5, 11, 20, C.e2); p.line(26, 18, 31, 24, C.e1); p.line(26, 19, 31, 25, C.e0); p.line(3, 16, 0, 20, C.e1);
  p.disc(11, 25, 5, C.e0); p.disc(11, 25, 4, C.e1); p.disc(11, 25, 1, C.s2); p.hline(7, 25, 9, C.e0); p.vline(11, 21, 9, C.e0); p.set(8, 22, C.e2); p.set(14, 28, C.e0); p.rect(3, 29, 1, 1, C.e0);
}
function bridge(p: Px): void { p.rect(0, 2, 16, 12, C.e1); for (let y = 2; y < 14; y += 4) { p.hline(0, y, 16, C.e2); p.hline(0, y + 3, 16, C.e0); } p.rect(0, 2, 2, 12, C.e0); p.rect(14, 2, 2, 12, C.e0); }

export function propSprite(kind: PropKind, v: number, f: number): Sprite {
  const s = PROP_SHAPES[kind]; const W = s.w * T, H = (s.h + s.up) * T; const shadowR = ["tree_oak", "tree_pine", "tree_dead", "pillar", "pillar_broken", "arch", "statue", "well", "stall_food", "stall_goods", "forge", "cart", "wall_ruin", "log", "banner", "lamp_post", "gravestone"].includes(kind) ? 12 : 4;
  const below = kind === "arch" || kind === "well" || kind.startsWith("stall") ? 4 : 0;
  return mkSprite(W, H, shadowR, below, (p) => {
    switch (kind) {
      case "tree_oak": oak(p, v, f); break; case "tree_pine": pine(p, v, f); break; case "tree_dead": dead(p, v); break; case "stump": stump(p, v); break; case "log": log(p, v); break;
      case "bush": bush(p, v, f, false); break; case "bush_berry": bush(p, v, f, true); break; case "flowers": flowers(p, v, f); break; case "tuft": tuft(p, v, f); break; case "pebbles": pebbles(p, v); break;
      case "mushrooms": mushrooms(p, v); break; case "reeds": reeds(p, v, f); break; case "rock": rock(p, v); break; case "ore_node": ore(p, v); break; case "fishing_spot": fishing(p, v, f); break;
      case "fence": fence(p, v); break; case "fence_post": post(p); break; case "gate": gate(p); break; case "crate": crate(p, v); break; case "barrel": barrel(p, v); break; case "sack": sack(p, v); break; case "hay": hay(p, v); break;
      case "sign": sign(p, v); break; case "well": well(p, v); break; case "bench": bench(p); break; case "stall_food": stall(p, v, true); break; case "stall_goods": stall(p, v, false); break;
      case "anvil": anvil(p); break; case "forge": forge(p, v, f); break; case "cookfire": cookfire(p, v, f); break; case "campfire": campfire(p, v, f); break; case "torch": torch(p, v, f); break;
      case "banner": banner(p, v, f); break; case "lamp_post": lamp(p, v, f); break; case "pillar": pillar(p, v); break; case "pillar_broken": pillarB(p, v); break; case "arch": arch(p, v); break;
      case "wall_ruin": wallRuin(p, v); break; case "statue": statue(p, v); break; case "gravestone": grave(p, v); break; case "cart": cart(p, v); break; case "bridge": bridge(p); break;
    }
  });
}
export { sh };
