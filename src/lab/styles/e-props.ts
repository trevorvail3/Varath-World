/** Style E props: trees with twisted trunks, dry-stone walls, weathered timber, ruins with statuary. All drawn at 32px/tile with ink contour + hatching. */
import { Px, hash, rng, mix, type Sprite } from "../kit.ts";
import { PROP_SHAPES, type PropKind } from "../types.ts";
import { C, RAMP, shadeEll, stoneBlocks, planks, hatch, inkOutline, grain, pick, vnoise, atop, type Ramp } from "./e-kit.ts";

interface Cx { W: number; H: number; v: number; f: number; r: () => number }
type Fn = (p: Px, c: Cx) => void;

export function flame(p: Px, cx: number, by: number, h: number, f: number, mw = 4): void {
  const w = f ? 1 : -1;
  for (let k = 0; k < h; k++) {
    const t = k / h; const half = Math.max(0, Math.sin(Math.PI * Math.pow(1 - t, 0.75)) * mw * (1 - t * 0.2)); const sx = Math.round(Math.sin(t * 3 + f * 2) * t * 1.6 * w);
    const y = by - k; const hw = Math.round(half);
    for (let x = -hw; x <= hw; x++) { const e = Math.abs(x) / (hw + 0.5); p.set(cx + x + sx, y, e > 0.7 || t > 0.8 ? C.f0 : e > 0.35 || t > 0.55 ? C.f1 : t > 0.35 ? C.f2 : C.f3); }
  }
  p.set(cx + w, by - h, C.f1);
}
const rubric = C.r2;
function post(p: Px, x: number, y0: number, y1: number, w = 5, ramp: Ramp = RAMP.wood): void {
  p.rect(x, y0, w, y1 - y0, ramp[2]); p.vline(x, y0, y1 - y0, ramp[3]); p.vline(x + w - 1, y0, y1 - y0, ramp[1]); p.vline(x + w - 2, y0, y1 - y0, ramp[1]);
  for (let y = y0 + 3; y < y1 - 2; y += 7) p.set(x + 1 + (y % 3), y, ramp[0]); p.hline(x, y0, w, ramp[3]);
}
function iron(p: Px, x: number, y: number, w: number, h: number): void { p.rect(x, y, w, h, C.s1); p.hline(x, y, w, C.g0); p.hline(x, y + h - 1, w, C.s0); }
function stone(p: Px, cx: number, cy: number, rx: number, ry: number, r: () => number, ramp: Ramp = RAMP.stone): void { shadeEll(p, cx, cy, rx, ry, ramp, Math.floor(r() * 99), { lump: 0.2 }); }
function mossPatch(p: Px, x: number, y: number, w: number, r: () => number): void { for (let i = 0; i < w; i++) { const hh = 1 + Math.floor(r() * 2); for (let k = 0; k < hh; k++) p.set(x + i, y + k, k === 0 ? (r() < 0.4 ? C.m4 : C.m3) : C.m2); } }
function leafScallops(p: Px, cx: number, cy: number, rx: number, ry: number, r: () => number, n: number, col: string): void { for (let i = 0; i < n; i++) { const a = r() * 6.28, d = 0.35 + r() * 0.55; const x = Math.round(cx + Math.cos(a) * rx * d), y = Math.round(cy + Math.sin(a) * ry * d); p.set(x, y, col); p.set(x + 1, y + 1, col); p.set(x + 2, y, col); } }

function trunk(p: Px, cxBase: number, yBase: number, yTop: number, w0: number, w1: number, sway: number, r: () => number, bark: Ramp = RAMP.wood): void {
  const hgt = yBase - yTop;
  for (let y = yBase; y >= yTop; y--) {
    const t = (yBase - y) / hgt; const cx = Math.round(cxBase + Math.sin(t * 5) * sway + t * sway * 0.6); const w = Math.round(w0 + (w1 - w0) * t + (t < 0.07 ? (0.07 - t) * 40 : 0)); const x0 = cx - (w >> 1);
    p.hline(x0, y, w, bark[2]); p.set(x0, y, bark[3]); p.set(x0 + 1, y, bark[3]); p.set(x0 + w - 1, y, bark[0]); p.set(x0 + w - 2, y, bark[1]); if (w > 8) p.set(x0 + w - 3, y, bark[1]);
    if (hash(y, 3) % 5 === 0) p.set(x0 + 2 + (hash(y) % Math.max(1, w - 5)), y, bark[0]);
    if (r() < 0.2) p.set(x0 + 1 + Math.floor(r() * (w - 2)), y, bark[1]);
  }
  for (let g = 0; g < 3; g++) { const gx = Math.floor(r() * 4); for (let y = yBase - 4 - Math.floor(r() * 10); y > yTop + 3; y -= 1) { const t = (yBase - y) / hgt; const cx = Math.round(cxBase + Math.sin(t * 5) * sway + t * sway * 0.6); if (hash(y, g) % 7 > 1) p.set(cx - 2 + gx + g, y, bark[0]); } }
}
function roots(p: Px, cx: number, gy: number, r: () => number): void {
  for (const s of [-1, 1]) { let x = cx + s * 4, y = gy - 5; for (let k = 0; k < 9; k++) { p.set(x, y, C.t1); p.set(x, y + 1, C.t0); if (k < 4) p.set(x - s, y, C.t2); x += s; y += k % 2 === 0 ? 1 : 0; if (y > gy) y = gy; } p.set(x + s, gy, C.t0); }
  if (r() < 2) for (let i = 0; i < 5; i++) p.set(cx - 6 + i * 3, gy, C.m2);
}
function groundShadow(p: Px, cx: number, cy: number, rx: number, ry: number): void {
  p.g.save(); p.g.globalCompositeOperation = "destination-over";
  for (let y = -ry; y <= ry; y++) for (let x = -rx; x <= rx; x++) { const d = (x * x) / (rx * rx) + (y * y) / (ry * ry); if (d <= 1 && ((x + y) % 2 === 0 || d < 0.45)) { p.g.fillStyle = d < 0.45 ? "rgba(24,18,10,0.34)" : "rgba(24,18,10,0.2)"; p.g.fillRect(cx + x, cy + y, 1, 1); } }
  p.g.restore();
}

const oak: Fn = (p, { f, r }) => {
  const gy = 91; trunk(p, 32, gy, 50, 11, 8, 3, r); roots(p, 32, gy, r);
  for (const [x0, y0, x1, y1] of [[32, 60, 18, 44], [34, 58, 48, 42], [33, 56, 33, 36]] as const) { p.line(x0, y0, x1, y1, C.t1); p.line(x0 + 1, y0, x1 + 1, y1, C.t2); p.line(x0 - 1, y0, x1 - 1, y1, C.t0); }
  const sw = f ? 1 : 0;
  const blobs: [number, number, number, number, Ramp, number][] = [[32, 50, 19, 9, RAMP.moss, 3], [16, 46, 13, 11, RAMP.moss, 5], [49, 46, 13, 11, RAMP.moss, 7], [32, 34, 22, 18, RAMP.moss, 9], [17, 33, 13, 10, RAMP.mossL, 11], [47, 33, 14, 10, RAMP.moss, 13], [26, 22, 14, 11, RAMP.mossL, 15], [42, 23, 14, 11, RAMP.moss, 17], [34, 16, 10, 8, RAMP.mossL, 19]];
  blobs.forEach(([x, y, rx, ry, rp, s]) => shadeEll(p, x + (y < 40 ? sw : 0), y, rx, ry, rp, s, { lump: 0.16, hatchCol: C.m0 }));
  for (const [x, y, rx, ry] of blobs) leafScallops(p, x + sw, y, rx, ry, r, 6, C.m0);
  for (let i = 0; i < 14; i++) { const x = 8 + Math.floor(r() * 48), y = 10 + Math.floor(r() * 36); if (vnoise(x, y, 6, 64, 5) > 0.5) { p.set(x, y, C.m4); p.set(x + 1, y, C.m3); } }
  hatch(p, 30, 28, 34, 30, C.m0, 4, -1); // deep shade underside
  if (p.g) { atop(p, () => { for (let x = 6; x < 58; x += 2) p.set(x, 52 + (x % 5 === 0 ? 1 : 0), C.m0); }); }
  groundShadow(p, 32, gy, 22, 4);
};
const pine: Fn = (p, { f, r }) => {
  const gy = 91; p.vline(15, 60, gy - 60, C.t1); p.vline(16, 60, gy - 60, C.t2); p.vline(17, 60, gy - 60, C.t1); p.vline(14, 70, gy - 70, C.t0); p.vline(18, 78, gy - 78, C.t0);
  for (let k = 0; k < 5; k++) p.hline(14 + (k % 2), gy - k, 5, C.t1);
  p.hline(12, gy - 1, 3, C.t0); p.hline(18, gy - 1, 3, C.t0);
  const tiers: [number, number, number][] = [[68, 20, 14], [55, 17, 12], [42, 14, 10.5], [29, 11, 8.5], [14, 8, 6.5]];
  for (const [y0, hh, hw] of tiers) for (let y = y0; y < y0 + hh + 2; y++) {
    const t = (y - y0) / hh; const half = Math.min(hw, hw * (0.15 + t * 0.95)) * (0.9 + 0.12 * vnoise(y, 2, 3, 32, 4)); const sw = f && y < 40 ? 1 : 0;
    for (let x = -Math.ceil(half); x <= Math.ceil(half); x++) {
      const ed = Math.abs(x) / (half + 0.01); const lit = x < 0 ? 1 : 0; const lowEdge = y > y0 + hh - 2 || (ed > 0.8 && (x + y) % 3 === 0);
      const col = lowEdge ? C.m0 : x < -half * 0.25 && t < 0.6 ? (ed > 0.5 ? C.m3 : C.m2) : x > half * 0.3 ? ((x + y) % 2 === 0 ? C.m0 : C.m1) : (hash(x, y, 8) % 5 === 0 ? C.m1 : C.m2);
      void lit; p.set(16 + x + sw, y, col);
    }
    // drooping bough tips
    for (let i = -Math.floor(hw); i <= Math.floor(hw); i += 3) if (Math.abs(i) > hw * 0.35) { const y2 = y0 + hh + 1 + (hash(i, y0) % 2); const sw2 = f && y0 < 40 ? 1 : 0; p.set(16 + i + sw2, y2, C.m1); p.set(16 + i + sw2, y2 + 1, C.m0); }
  }
  p.set(16, 8, C.m2); p.set(16, 9, C.m1); p.set(16, 10, C.m1);
  void r; groundShadow(p, 16, gy, 11, 3);
};
const dead: Fn = (p, { r }) => {
  const gy = 91; trunk(p, 16, gy, 34, 8, 4, 2, r, [C.t0, C.s1, "#6a5e52", "#827462"]); roots(p, 16, gy, r);
  const br: [number, number, number, number][] = [[16, 62, 5, 44], [17, 54, 27, 40], [16, 46, 8, 28], [16, 40, 22, 22], [10, 36, 3, 24], [24, 30, 29, 18], [16, 34, 14, 14]];
  for (const [x0, y0, x1, y1] of br) { p.line(x0, y0, x1, y1, "#6a5e52"); p.line(x0 + 1, y0, x1 + 1, y1, C.t0); if (y0 > 35) p.line(x0 - 1, y0, x1 - 1, y1, "#827462"); p.line(x1, y1, x1 + (x1 > 16 ? 2 : -2), y1 - 3, C.t0); }
  for (let i = 0; i < 4; i++) { const x = 6 + Math.floor(r() * 20), y = 36 + Math.floor(r() * 20); p.vline(x, y, 4 + Math.floor(r() * 4), C.m2); p.set(x, y + 5, C.m3); }
  groundShadow(p, 16, gy, 10, 3);
};
const stump: Fn = (p, { r }) => {
  p.rect(8, 18, 16, 9, C.t2); p.rect(8, 18, 3, 9, C.t3); p.rect(21, 18, 3, 9, C.t1); p.vline(22, 20, 7, C.t0); for (let i = 0; i < 5; i++) p.vline(10 + i * 3, 21, 4 + (i % 2) * 2, C.t0);
  p.ellipse(16, 17, 9, 4, C.t1); p.ellipse(16, 17, 8, 3, C.o2); p.ellipse(16, 17, 5, 2, C.o1); p.ellipse(16, 17, 2, 1, C.o0); p.set(16, 17, C.o3); p.hline(9, 16, 4, C.o3);
  mossPatch(p, 9, 22, 5, r); mossPatch(p, 21, 25, 3, r); p.hline(6, 27, 4, C.t1); p.hline(22, 27, 5, C.t1); groundShadow(p, 16, 28, 11, 2);
};
const logP: Fn = (p, { r }) => {
  p.rect(6, 14, 52, 11, C.t2); p.rect(6, 14, 52, 2, C.t3); p.rect(6, 22, 52, 3, C.t1); p.hline(8, 24, 48, C.t0);
  for (let x = 10; x < 56; x += 4) p.vline(x, 17 + (x % 3), 3 + (x % 2) * 2, C.t0);
  p.ellipse(8, 19, 3, 6, C.o2); p.ellipse(8, 19, 2, 4, C.o1); p.ellipse(8, 19, 1, 2, C.o0); p.set(7, 17, C.o3); p.vline(5, 15, 8, C.t0);
  p.rect(36, 10, 5, 5, C.t1); p.rect(37, 10, 3, 1, C.t3); mossPatch(p, 14, 13, 9, r); mossPatch(p, 40, 21, 7, r); mossPatch(p, 24, 22, 5, r); groundShadow(p, 32, 26, 28, 3);
};
const bushP = (berries: boolean): Fn => (p, { r, v, f }) => {
  const sw = f ? 1 : 0; shadeEll(p, 16, 20, 13, 8, RAMP.moss, 3 + v, { hatchCol: C.m0 }); shadeEll(p, 10, 16, 8, 7, RAMP.moss, 5 + v); shadeEll(p, 22 + sw, 15, 9, 8, RAMP.mossL, 7 + v);
  leafScallops(p, 16, 17, 13, 8, r, 7, C.m0); for (let i = 0; i < 6; i++) p.set(6 + Math.floor(r() * 20), 9 + Math.floor(r() * 10), C.m4);
  if (berries) for (let i = 0; i < 7; i++) { const x = 7 + Math.floor(r() * 18), y = 11 + Math.floor(r() * 12); p.set(x, y, rubric); p.set(x + 1, y, C.r1); p.set(x, y - 1, C.rust2); }
  hatch(p, 4, 20, 26, 8, C.m0, 3, -1); groundShadow(p, 16, 27, 13, 2);
};
const flowers: Fn = (p, { r, v }) => {
  const cols = [[C.o3, C.o2], [C.b3, C.b2], [C.h1, C.h0], [C.rust2, C.rust]][v % 4]!;
  for (let i = 0; i < 5; i++) { const x = 4 + Math.floor(r() * 24), y = 12 + Math.floor(r() * 14); p.vline(x, y, 6, C.m1); p.set(x + 1, y + 3, C.m2); p.set(x - 1, y + 4, C.m2); p.set(x, y - 1, cols[0]!); p.set(x - 1, y, cols[1]!); p.set(x + 1, y, cols[1]!); p.set(x, y + 1, C.o1); }
};
const tuft: Fn = (p, { r, f }) => {
  for (let i = 0; i < 7; i++) { const x = 8 + Math.floor(r() * 16), h = 5 + Math.floor(r() * 5); const lean = Math.round((r() - 0.5) * 4) + (f ? 1 : 0); for (let k = 0; k < h; k++) p.set(x + Math.round(lean * (k / h) * (k / h)), 26 - k, k > h - 3 ? C.m4 : k > h * 0.5 ? C.m3 : C.m1); p.set(x, 27, C.m0); }
};
const pebbles: Fn = (p, { r }) => { for (let i = 0; i < 5; i++) { const x = 4 + Math.floor(r() * 22), y = 12 + Math.floor(r() * 14); const w = 2 + Math.floor(r() * 3); p.rect(x, y, w, 2, C.s2); p.hline(x, y, w, C.s3); p.hline(x, y + 2, w, C.inkM); p.set(x + w, y + 1, C.inkM); } };
const mushrooms: Fn = (p, { r, v }) => {
  const cap = v % 2 ? [C.rust, C.rust2] : [C.o1, C.o2];
  for (let i = 0; i < 3; i++) { const x = 6 + i * 8 + Math.floor(r() * 3), y = 20 + Math.floor(r() * 6), h = 3 + (i % 2) * 2; p.rect(x, y - h, 2, h + 1, C.b2); p.set(x, y, C.b0); p.hline(x - 2, y - h - 1, 6, cap[0]!); p.hline(x - 1, y - h - 2, 4, cap[1]!); p.hline(x - 2, y - h, 6, C.t0); p.set(x, y - h - 2, C.b3); p.set(x + 2, y - h - 1, C.b3); }
  p.vline(4, 21, 4, C.m2); p.line(4, 21, 2, 19, C.m3); p.line(4, 21, 7, 19, C.m3);
};
const reeds: Fn = (p, { r, f }) => {
  for (let i = 0; i < 8; i++) { const x = 4 + i * 3 + Math.floor(r() * 2), h = 26 + Math.floor(r() * 24); for (let k = 0; k < h; k++) { const lean = Math.round(Math.sin(k * 0.12 + i + f * 1.2) * 1.4 * (k / h)); p.set(x + lean, 60 - k, k % 7 === 0 ? C.m1 : i % 2 ? C.m2 : C.m3); } if (i % 3 === 0) { const lean = Math.round(Math.sin(h * 0.12 + i + f * 1.2) * 1.4); p.rect(x + lean, 60 - h - 5, 2, 6, C.t1); p.set(x + lean, 60 - h - 5, C.t3); } }
  p.hline(2, 61, 28, C.w0);
};
const rock: Fn = (p, { r, v }) => { stone(p, 16, 19, 12, 9, r); stone(p, 9, 23, 6, 4, r); p.line(14, 12, 17, 20, C.s0); p.line(17, 20, 20, 22, C.s0); mossPatch(p, 8 + v, 11, 7, r); hatch(p, 16, 21, 14, 8, C.s0, 3, -1); groundShadow(p, 16, 27, 13, 2); };
const ore: Fn = (p, { r, v, f }) => {
  stone(p, 16, 19, 12, 9, r, RAMP.stone); stone(p, 24, 22, 5, 4, r); p.line(7, 16, 14, 21, C.rust); p.line(8, 16, 15, 22, C.r1); p.line(14, 21, 21, 15, C.rust2); p.line(14, 21, 18, 26, C.rust); p.line(20, 14, 24, 18, C.rust2); p.line(10, 22, 12, 26, C.rust);
  for (const [x, y] of [[9, 17], [16, 22], [21, 16], [19, 24], [23, 19]] as const) { p.set(x, y, C.rust2); p.set(x + 1, y, "#d08a58"); }
  p.set(15 + v, 14, C.b3); if (f) p.set(21, 15, C.b3); hatch(p, 16, 21, 14, 8, C.s0, 3, -1); groundShadow(p, 16, 27, 13, 2);
};
const fishing: Fn = (p, { f }) => {
  for (let k = 0; k < 3; k++) { const rr = 3 + ((k * 4 + f * 3) % 11); const a = 1 - (rr / 14); if (a < 0.1) continue; for (let x = -rr; x <= rr; x++) { const y = Math.round(Math.sqrt(Math.max(0, 1 - (x * x) / (rr * rr))) * rr * 0.5); p.set(16 + x, 18 + y, C.w3); p.set(16 + x, 18 - y, k === 0 ? C.b3 : C.w3); } }
  p.set(14 + f * 3, 15, C.b3); p.set(18 - f * 2, 21, C.o3); p.set(17, 18, C.o2);
};
const fence: Fn = (p, { r }) => {
  stoneBlocks(p, 0, 12, 32, 15, hash(r() * 1e6 | 0, 3), { course: 7, moss: 0.35 }); for (let x = 0; x < 32; x += 11) { p.rect(x + Math.floor(r() * 3), 8, 10, 5, C.s3); p.hline(x, 8, 10, C.s4); p.hline(x, 12, 10, C.ink); p.vline(x + 9, 8, 5, C.ink); }
  mossPatch(p, 4, 7, 6, r); mossPatch(p, 20, 7, 5, r); for (let x = 0; x < 32; x += 3) p.set(x, 27, C.m2);
};
const fencePost: Fn = (p) => { stoneBlocks(p, 10, 20, 12, 7, 5, { course: 4, moss: 0.4 }); post(p, 13, 6, 22, 6); p.rect(12, 5, 8, 2, C.s1); p.hline(12, 5, 8, C.g0); p.rect(13, 12, 6, 2, C.s1); p.set(14, 8, C.ink); groundShadow(p, 16, 27, 8, 2); };
const gate: Fn = (p) => {
  stoneBlocks(p, 0, 8, 6, 19, 9, { course: 6, moss: 0.3 }); stoneBlocks(p, 26, 8, 6, 19, 11, { course: 6, moss: 0.3 });
  for (const y of [11, 17, 23]) { p.rect(6, y, 20, 3, C.t2); p.hline(6, y, 20, C.t3); p.hline(6, y + 2, 20, C.t0); p.hline(6, y + 3, 20, C.ink); } p.line(7, 23, 24, 11, C.t1); p.line(7, 24, 24, 12, C.t0);
  iron(p, 6, 10, 4, 2); iron(p, 6, 22, 4, 2); p.set(23, 17, C.g1); p.set(24, 17, C.s0); p.rect(1, 6, 4, 2, C.s3); p.rect(27, 6, 4, 2, C.s3);
};
const crate: Fn = (p) => {
  p.rect(4, 8, 24, 6, C.t3); p.hline(4, 8, 24, C.t4); p.rect(4, 14, 24, 14, C.t2); planks(p, 5, 15, 22, 12, 4, RAMP.wood, true, 7);
  p.rect(4, 14, 24, 2, C.t1); p.vline(4, 14, 14, C.t3); p.vline(27, 14, 14, C.t0); p.hline(5, 21, 22, C.t1); p.line(7, 16, 25, 26, C.t1); p.hline(4, 14, 24, C.ink);
  for (const [x, y] of [[5, 15], [25, 15], [5, 25], [25, 25]] as const) { p.set(x, y, C.g1); p.set(x + 1, y, C.s1); } p.line(4, 14, 8, 8, C.ink); p.line(28, 14, 24, 8, C.ink); p.hline(8, 11, 16, C.t2); p.hline(8, 12, 16, C.t1);
  groundShadow(p, 16, 28, 13, 2);
};
const barrel: Fn = (p) => {
  p.ellipse(16, 11, 10, 4, C.t1); p.ellipse(16, 11, 8, 3, C.t0); p.ellipse(16, 11, 7, 2, C.t2); p.hline(11, 10, 6, C.t3);
  for (let y = 12; y < 28; y++) { const bulge = Math.round(Math.sin(((y - 12) / 15) * Math.PI) * 2); const x0 = 6 - bulge, w = 20 + bulge * 2; p.hline(x0, y, w, C.t2); p.set(x0, y, C.t0); p.set(x0 + 2, y, C.t3); p.set(x0 + 3, y, C.t3); p.set(x0 + w - 1, y, C.t0); p.set(x0 + w - 2, y, C.t1); p.set(x0 + w - 4, y, C.t1); for (let s = 5; s < w - 2; s += 5) p.set(x0 + s, y, C.t1); }
  for (const y of [14, 25]) { const bulge = Math.round(Math.sin(((y - 12) / 15) * Math.PI) * 2); p.hline(5 - bulge, y, 22 + bulge * 2, C.s1); p.hline(5 - bulge, y + 1, 22 + bulge * 2, C.s0); p.set(8, y, C.g1); }
  p.ellipse(16, 27, 9, 2, C.t0); groundShadow(p, 16, 29, 12, 2);
};
const sack: Fn = (p, { r }) => {
  shadeEll(p, 16, 21, 9, 8, RAMP.bone, 4, { hatchCol: C.b0 }); p.rect(13, 11, 6, 4, C.b1); p.hline(12, 15, 8, C.t1); p.hline(12, 16, 8, C.t0); p.line(12, 11, 10, 8, C.b2); p.line(19, 11, 21, 8, C.b1); p.set(16, 9, C.b0);
  for (let i = 0; i < 4; i++) p.line(9 + i * 4, 18 + (i % 2), 10 + i * 4, 25, C.b0); void r; groundShadow(p, 16, 28, 11, 2);
};
const hay: Fn = (p, { r }) => {
  p.rect(4, 12, 24, 16, C.o2); p.rect(4, 12, 24, 4, C.o3); p.rect(24, 16, 4, 12, C.o1); p.hline(4, 12, 24, C.o3);
  for (let i = 0; i < 40; i++) { const x = 5 + Math.floor(r() * 22), y = 13 + Math.floor(r() * 14); p.hline(x, y, 2 + Math.floor(r() * 4), r() < 0.5 ? C.o1 : C.o3); }
  p.vline(11, 12, 16, C.t1); p.vline(19, 12, 16, C.t1); p.vline(12, 12, 16, C.o0); p.vline(20, 12, 16, C.o0); p.hline(3, 28, 26, C.o0); for (let i = 0; i < 4; i++) p.line(3 + i * 7, 12, 1 + i * 8, 9, C.o2);
  groundShadow(p, 16, 29, 13, 2);
};
const sign: Fn = (p) => {
  post(p, 14, 18, 58, 5); p.rect(5, 12, 22, 16, C.t2); p.rect(5, 12, 22, 2, C.t3); p.hline(5, 27, 22, C.t0); p.rect(7, 15, 18, 10, C.b2); p.hline(7, 15, 18, C.b3); p.hline(7, 24, 18, C.b1);
  p.hline(9, 17, 14, C.inkM); p.hline(9, 20, 11, C.inkM); p.set(9, 17, rubric); p.set(9, 18, rubric); p.line(12, 22, 20, 22, C.inkL); p.set(22, 21, C.inkL); p.set(23, 22, C.inkL); iron(p, 4, 16, 2, 2); iron(p, 26, 16, 2, 2); groundShadow(p, 16, 58, 8, 2);
};
const bench: Fn = (p) => {
  p.rect(4, 12, 56, 5, C.t3); p.hline(4, 12, 56, C.t4); p.hline(4, 16, 56, C.t0); p.rect(4, 17, 56, 3, C.t1); for (let x = 10; x < 56; x += 9) p.hline(x, 14, 5, C.t2);
  for (const x of [8, 50]) { p.rect(x, 19, 5, 9, C.t1); p.vline(x, 19, 9, C.t2); p.vline(x + 4, 19, 9, C.t0); } p.set(6, 14, C.s1); p.set(57, 14, C.s1); groundShadow(p, 32, 29, 28, 2);
};
function awning(p: Px, x: number, y: number, w: number, h: number, a: string, b: string): void {
  for (let i = 0; i < w; i += 8) { const col = (i / 8) % 2 ? a : b; p.rect(x + i, y, Math.min(8, w - i), h, col); p.vline(x + i, y, h, C.ink); }
  for (let i = 0; i < w; i += 8) { const col = (i / 8) % 2 ? a : b; for (let k = 0; k < Math.min(8, w - i); k++) p.set(x + i + k, y + h + (k % 8 < 3 || k % 8 > 4 ? 1 : 2), col); p.set(x + i + 3, y + h + 3, col); p.set(x + i + 4, y + h + 3, col); }
  p.hline(x, y, w, C.b3); hatch(p, x, y + 2, w, h, C.ink, 4, 1); p.hline(x, y + h - 1, w, C.ink);
}
const stallFood: Fn = (p) => {
  post(p, 4, 30, 90, 5); post(p, 87, 30, 90, 5); awning(p, 2, 22, 92, 14, C.r2, C.b2);
  p.rect(6, 60, 84, 10, C.t2); p.hline(6, 60, 84, C.t3); p.rect(6, 70, 84, 18, C.t1); planks(p, 7, 71, 82, 16, 7, RAMP.wood, true, 7); p.hline(6, 70, 84, C.ink);
  for (let i = 0; i < 5; i++) { p.ellipse(16 + i * 6, 56, 3, 3, i % 2 ? C.o1 : C.o2); p.set(15 + i * 6, 54, C.o3); p.set(16 + i * 6, 52, C.m2); } // loaves/apples
  for (let i = 0; i < 4; i++) { const x = 52 + i * 9; p.ellipse(x, 57, 4, 2, C.w2); p.set(x + 4, 56, C.w1); p.set(x - 2, 56, C.ink); p.set(x - 1, 57, C.b3); } p.rect(40, 50, 10, 10, C.t3); p.hline(40, 50, 10, C.t4); p.hline(40, 59, 10, C.ink);
  for (let i = 0; i < 4; i++) { p.vline(14 + i * 20, 38, 8 + (i % 2) * 3, C.m3); p.rect(12 + i * 20, 46 + (i % 2) * 3, 5, 4, i % 2 ? C.r1 : C.b1); } // hanging herbs/sausages
  groundShadow(p, 48, 89, 44, 3);
};
const stallGoods: Fn = (p) => {
  post(p, 4, 30, 90, 5); post(p, 87, 30, 90, 5); awning(p, 2, 22, 92, 14, C.o1, C.b1);
  p.rect(6, 62, 84, 8, C.t3); p.hline(6, 62, 84, C.t4); p.rect(6, 70, 84, 18, C.t1); planks(p, 7, 71, 82, 16, 9, RAMP.wood, true, 7); p.hline(6, 70, 84, C.ink);
  for (let i = 0; i < 4; i++) { const x = 12 + i * 10; shadeEll(p, x, 56, 4, 5, i % 2 ? RAMP.rust : RAMP.dirt, 6 + i); p.hline(x - 2, 50, 5, C.t0); } // pots
  for (const [x, col] of [[58, RAMP.oxb], [66, RAMP.lapis], [74, RAMP.bone]] as const) { p.rect(x, 54, 7, 8, col[2]); p.hline(x, 54, 7, col[3]); p.hline(x, 61, 7, col[0]); p.vline(x + 6, 54, 8, col[1]); p.vline(x + 2, 55, 6, col[1]); }
  p.line(50, 62, 54, 44, C.t1); p.rect(48, 42, 8, 3, C.g0); p.line(84, 62, 82, 46, C.t1); p.rect(80, 44, 6, 3, C.s1);
  for (let i = 0; i < 3; i++) { p.vline(20 + i * 24, 36, 9, C.t0); p.rect(17 + i * 24, 45, 7, 5, C.t1); p.hline(17 + i * 24, 45, 7, C.t3); } groundShadow(p, 48, 89, 44, 3);
};
const anvil: Fn = (p) => {
  p.rect(10, 20, 12, 8, C.t2); p.vline(10, 20, 8, C.t3); p.vline(21, 20, 8, C.t0); p.hline(10, 20, 12, C.t4); p.set(14, 23, C.t0); p.set(17, 25, C.t0);
  p.rect(12, 18, 8, 3, C.s1); p.rect(8, 11, 17, 6, C.g0); p.hline(8, 11, 17, C.g1); p.hline(8, 16, 17, C.s0); p.rect(24, 12, 5, 3, C.g0); p.hline(24, 12, 5, C.g1); p.vline(25, 13, 2, C.g1); p.set(28, 14, C.s0); p.rect(12, 17, 8, 1, C.s0); p.set(12, 12, C.s4); p.set(13, 12, C.s4); p.set(15, 11, C.b3);
  groundShadow(p, 16, 29, 12, 2);
};
const forge: Fn = (p, { f, r }) => {
  stoneBlocks(p, 2, 28, 60, 34, 21, { course: 8, moss: 0.1, ramp: [C.s0, C.s1, "#625a4e", C.s3] }); p.rect(10, 30, 44, 4, C.s1); p.hline(10, 30, 44, C.s3);
  p.rect(14, 38, 36, 16, C.ink); p.rect(16, 40, 32, 12, "#2a1410"); for (let x = 17; x < 47; x++) { const hgt = 3 + Math.round(vnoise(x, 5, 4, 64, 3) * 5 + (f ? 1 : 0)); p.vline(x, 51 - hgt, hgt, x % 3 ? C.f0 : C.f1); p.set(x, 51 - hgt, (x + f) % 2 ? C.f2 : C.f1); } flame(p, 28, 47, 9, f, 5); flame(p, 38, 48, 7, 1 - f, 4); p.set(30 + f, 38, C.f3); p.set(36, 40 + f, C.f2);
  p.rect(22, 4, 20, 26, C.s2); stoneBlocks(p, 22, 4, 20, 26, 5, { course: 7, ramp: [C.s0, C.s1, "#625a4e", C.s3] }); p.rect(20, 2, 24, 4, C.s1); p.hline(20, 2, 24, C.s3); p.rect(26, 6, 6, 5, "#1e1612");
  hatch(p, 14, 38, 36, 6, "#000", 3, 1); p.rect(4, 56, 14, 3, C.t1); p.rect(48, 55, 12, 4, C.g0); p.hline(48, 55, 12, C.g1); void r; groundShadow(p, 32, 62, 30, 2);
};
const cookfire: Fn = (p, { f }) => {
  for (let i = 0; i < 7; i++) { const a = (i / 7) * 6.28; stone(p, Math.round(16 + Math.cos(a) * 9), Math.round(24 + Math.sin(a) * 4), 3, 2, () => 0.3 + i * 0.1, RAMP.stoneL); }
  p.line(8, 28, 16, 8, C.t0); p.line(24, 28, 16, 8, C.t0); p.line(16, 28, 15, 8, C.t1); p.line(9, 28, 17, 8, C.t1);
  p.ellipse(16, 15, 6, 5, C.s0); p.rect(10, 12, 12, 2, C.g0); p.hline(10, 12, 12, C.g1); p.ellipse(16, 12, 5, 1, C.w0); p.set(13, 11, C.f2); p.set(19, 10, C.b3); p.hline(11, 17, 3, C.s1);
  flame(p, 16, 26, 9, f, 5); p.rect(11, 25, 10, 2, C.t0); p.set(12, 24, C.f2); p.set(20, 24, C.f1); p.hline(12, 22, 3, C.f1);
};
const campfire: Fn = (p, { f }) => {
  for (let i = 0; i < 9; i++) { const a = (i / 9) * 6.28; stone(p, Math.round(16 + Math.cos(a) * 11), Math.round(22 + Math.sin(a) * 5), 3, 2, () => 0.2 + i * 0.07, RAMP.stoneL); }
  p.line(8, 22, 24, 17, C.t1); p.line(8, 23, 24, 18, C.t0); p.line(9, 17, 23, 24, C.t2); p.line(9, 18, 23, 25, C.t0); p.hline(10, 20, 12, "#2a1410");
  flame(p, 16, 22, 15, f, 7); flame(p, 11, 21, 8, 1 - f, 3); flame(p, 21, 21, 9, f, 3); p.set(13 + f * 5, 4, C.f2); p.set(19 - f * 3, 2, C.f1); p.set(15, 6 + f, C.f3);
};
const torch: Fn = (p, { f }) => {
  post(p, 14, 26, 58, 4); iron(p, 12, 24, 8, 3); p.rect(13, 14, 6, 11, C.t0); p.hline(13, 18, 6, C.o0); p.hline(13, 21, 6, C.o0); p.rect(12, 12, 8, 3, C.t1);
  flame(p, 16, 14, 12, f, 4); p.set(14 + f * 4, 0, C.f2); groundShadow(p, 16, 58, 6, 2);
};
const banner: Fn = (p, { f }) => {
  post(p, 14, 6, 90, 5); p.rect(5, 8, 22, 3, C.t2); p.hline(5, 8, 22, C.t3); p.rect(3, 7, 3, 5, C.br1); p.rect(26, 7, 3, 5, C.br1); p.set(14, 5, C.br2); p.set(15, 4, C.br1); p.rect(14, 3, 4, 3, C.br1);
  const sw = f ? 1 : 0; for (let y = 11; y < 50; y++) { const wv = Math.round(Math.sin(y * 0.22 + f * 1.6) * 1.1) + sw * (y > 30 ? 1 : 0); const tail = y > 44 ? Math.round((y - 44) * 0.9) : 0; const x0 = 8 + wv + tail, x1 = 24 + wv - tail; p.hline(x0, y, x1 - x0, C.r2); p.set(x0, y, C.rust2); p.set(x1 - 1, y, C.r1); p.set(x1 - 2, y, C.r1); if (y % 5 === 0) p.set(x0 + 3, y, C.r1); }
  p.hline(8, 12, 16, C.br1); for (let y = 18; y < 36; y++) { const t = (y - 18) / 18; p.set(16 + sw, y, C.br2); if (y < 30) { p.set(15 + sw, y + 1, C.br1); } void t; } p.hline(11 + sw, 24, 10, C.br1); p.set(16 + sw, 17, C.br2); p.set(16 + sw, 16, C.br1); groundShadow(p, 16, 90, 7, 2);
};
const lamp: Fn = (p, { f }) => {
  p.rect(14, 28, 4, 62, C.s1); p.vline(14, 28, 62, C.g0); p.vline(17, 28, 62, C.s0); p.rect(12, 80, 8, 10, C.s0); p.hline(12, 80, 8, C.g0); p.rect(11, 86, 10, 4, C.s1);
  p.line(16, 30, 8, 22, C.s1); p.line(8, 22, 8, 26, C.s1); p.rect(5, 26, 7, 2, C.s1); p.set(6, 25, C.g0);
  p.rect(4, 10, 9, 14, C.ink); p.rect(5, 12, 7, 11, f ? "#e9b24f" : "#d9a640"); p.rect(7, 14, 3, 6, C.f3); p.hline(3, 8, 11, C.s1); p.hline(5, 6, 7, C.s0); p.hline(6, 5, 5, C.s1); p.set(8, 3, C.s1); p.set(8, 4, C.s1); p.vline(8, 12, 12, C.ink); p.hline(5, 24, 7, C.s1);
  groundShadow(p, 16, 90, 8, 2);
};
const pillar: Fn = (p, { r }) => {
  p.rect(6, 82, 20, 8, C.s2); p.hline(6, 82, 20, C.s3); p.rect(8, 78, 16, 4, C.s3); p.rect(9, 20, 14, 58, C.s2);
  for (let y = 20; y < 78; y++) { p.set(9, y, C.s3); p.set(10, y, C.s3); p.set(13, y, y % 9 === 0 ? C.s1 : C.s2); p.set(16, y, C.s1); p.set(19, y, C.s1); p.set(20, y, C.s1); p.set(21, y, C.s0); p.set(22, y, C.s0); }
  for (const y of [31, 47, 63]) { p.hline(9, y, 14, C.s0); p.hline(10, y + 1, 12, C.s1); } p.line(12, 36, 16, 44, C.s0); p.line(16, 44, 14, 52, C.s0);
  p.rect(7, 14, 18, 7, C.s3); p.hline(7, 14, 18, C.s4); p.hline(7, 20, 18, C.s0); p.rect(5, 10, 22, 5, C.s2); p.hline(5, 10, 22, C.s4); p.set(5, 10, C.ink); p.set(26, 10, C.ink); p.rect(8, 6, 16, 4, C.s1);
  for (let i = 0; i < 6; i++) p.set(9 + Math.floor(r() * 14), 20 + Math.floor(r() * 56), C.s4); mossPatch(p, 9, 74, 8, r); for (let y = 56; y < 78; y++) if (y % 3) p.set(10 + (y % 2), y, C.m3); p.vline(11, 40, 30, C.m2);
  hatch(p, 17, 22, 6, 56, C.s0, 3, -1); groundShadow(p, 16, 90, 12, 2);
};
const pillarBroken: Fn = (p, { r }) => {
  p.rect(6, 50, 20, 8, C.s2); p.hline(6, 50, 20, C.s3); p.rect(9, 30, 14, 20, C.s2); for (let x = 9; x < 23; x++) { const top = 28 + Math.round(vnoise(x, 1, 3, 64, 6) * 8) + (x > 18 ? 5 : 0); p.vline(x, top, 50 - top, C.s2); }
  for (let y = 32; y < 50; y++) { p.set(9, y, C.s3); p.set(10, y, C.s3); p.set(15, y, C.s1); p.set(21, y, C.s1); p.set(22, y, C.s0); }
  p.line(14, 31, 18, 40, C.s0); p.rect(2, 53, 8, 5, C.s3); p.hline(2, 53, 8, C.s4); p.hline(2, 57, 8, C.ink); p.rect(23, 52, 7, 5, C.s2); p.hline(23, 52, 7, C.s3); p.hline(23, 56, 7, C.ink);
  mossPatch(p, 10, 28, 6, r); mossPatch(p, 6, 49, 6, r); hatch(p, 17, 30, 6, 20, C.s0, 3, -1); groundShadow(p, 16, 58, 13, 2);
};
const arch: Fn = (p, { r }) => {
  stoneBlocks(p, 4, 40, 18, 84, 31, { course: 9, moss: 0.3 }); stoneBlocks(p, 74, 54, 18, 70, 33, { course: 9, moss: 0.3 });
  p.rect(2, 118, 22, 6, C.s2); p.hline(2, 118, 22, C.s3); p.rect(72, 118, 22, 6, C.s2); p.hline(72, 118, 22, C.s3);
  for (let a = 0; a < 180; a += 4) { for (let rr = 24; rr <= 34; rr++) { const ang = (a * Math.PI) / 180; const x = Math.round(48 - Math.cos(ang) * (rr + 0) ), y = Math.round(44 - Math.sin(ang) * rr * 0.95); if (a > 120 && a < 172 && rr > 28) continue; const seg = Math.floor(a / 15); const col = rr === 24 ? C.s1 : rr === 34 ? C.s3 : seg % 2 ? C.s2 : "#6a6d65"; p.set(x, y, col); } }
  for (let a = 0; a < 180; a += 15) { if (a > 120 && a < 172) continue; const ang = (a * Math.PI) / 180; for (let rr = 24; rr <= 34; rr++) p.set(Math.round(48 - Math.cos(ang) * rr), Math.round(44 - Math.sin(ang) * rr * 0.95), C.ink); }
  p.rect(44, 6, 8, 12, C.s3); p.hline(44, 6, 8, C.s4); p.hline(44, 17, 8, C.ink); p.set(47, 9, C.s0);
  for (let i = 0; i < 24; i++) { const a = r() * 3.1, rr = 22 + r() * 14; p.set(Math.round(48 - Math.cos(a) * rr), Math.round(44 - Math.sin(a) * rr * 0.95), r() < 0.5 ? C.m3 : C.m2); }
  for (let x = 4; x < 22; x += 2) p.vline(x, 40 + ((x * 7) % 5), 3 + (x % 4), C.m2); for (let y = 52; y < 80; y += 3) p.set(9 + (y % 4), y, C.m3);
  p.rect(20, 124 - 3, 6, 3, C.s1); p.rect(70, 121, 6, 3, C.s2); p.rect(36, 120, 8, 4, C.s3); p.hline(36, 120, 8, C.s4); p.hline(36, 123, 8, C.ink); hatch(p, 15, 44, 7, 78, C.s0, 3, -1); hatch(p, 85, 58, 7, 62, C.s0, 3, -1); groundShadow(p, 48, 124, 44, 3);
};
const wallRuin: Fn = (p, { r }) => {
  stoneBlocks(p, 2, 24, 60, 36, 41, { course: 9, moss: 0.3, ramp: [C.s0, C.s1, C.s2, C.s3] });
  atop(p, () => { for (let x = 2; x < 62; x++) { const top = 20 + Math.round(vnoise(x, 2, 6, 128, 8) * 14); for (let y = 20; y < top; y++) p.g.clearRect(x, y, 1, 1); } });
  for (let x = 2; x < 62; x++) { const top = 20 + Math.round(vnoise(x, 2, 6, 128, 8) * 14); p.set(x, top, C.s4); p.set(x, top + 1, C.s3); }
  mossPatch(p, 8, 30, 10, r); mossPatch(p, 40, 27, 8, r); p.rect(52, 55, 8, 5, C.s2); p.hline(52, 55, 8, C.s3); hatch(p, 2, 50, 60, 10, C.s0, 4, -1); groundShadow(p, 32, 60, 30, 2);
};
const statue: Fn = (p, { r }) => {
  p.rect(5, 76, 22, 12, C.s2); stoneBlocks(p, 5, 76, 22, 12, 4, { course: 6, moss: 0.2 }); p.rect(3, 72, 26, 5, C.s3); p.hline(3, 72, 26, C.s4); p.hline(3, 76, 26, C.ink);
  p.rect(10, 34, 12, 38, "#868a7c"); for (let y = 34; y < 72; y++) { p.set(10, y, C.s4); p.set(11, y, C.s3); p.set(20, y, C.s1); p.set(21, y, C.s0); if (y % 6 === 0) p.set(14 + (y % 3), y, C.s1); }
  p.rect(8, 40, 3, 28, C.s2); p.rect(21, 40, 3, 28, C.s1); p.hline(9, 70, 14, C.s1);
  p.rect(11, 18, 10, 14, C.s2); p.rect(12, 22, 8, 7, C.s0); p.rect(13, 23, 6, 4, "#2a2a26"); p.rect(10, 14, 12, 6, C.s3); p.hline(10, 14, 12, C.s4); p.rect(12, 11, 8, 4, C.s2);
  p.vline(16, 40, 30, C.s0); p.rect(15, 44, 3, 22, C.s1); p.rect(14, 42, 5, 2, C.s2); p.rect(15, 66, 2, 9, C.s3); p.set(15, 75, C.s4); p.hline(13, 44, 7, C.s3); p.vline(16, 45, 22, C.s3);
  p.rect(8, 38, 4, 4, C.s3); p.rect(20, 38, 4, 4, C.s2); mossPatch(p, 9, 33, 5, r); mossPatch(p, 6, 71, 8, r); for (let y = 40; y < 70; y += 3) p.set(21, y, C.m2);
  hatch(p, 18, 34, 4, 38, C.s0, 3, -1); groundShadow(p, 16, 88, 12, 2);
};
const grave: Fn = (p, { r, v }) => {
  p.rect(7, 22, 18, 34, "#7d8076"); p.rect(8, 18, 16, 6, "#7d8076"); p.rect(10, 15, 12, 4, "#7d8076"); p.rect(12, 13, 8, 3, "#7d8076");
  for (let y = 13; y < 56; y++) { p.set(8 + (y < 22 ? 2 : 0), y, C.s3); p.set(23 - (y < 22 ? 2 : 0), y, C.s1); }
  p.vline(16, 24, 18, C.s0); p.hline(12, 29, 9, C.s0); p.vline(17, 24, 18, C.s3); p.hline(12, 30, 9, C.s3);
  if (v === 2) { p.hline(11, 44, 10, C.s1); p.hline(12, 47, 8, C.s1); }
  p.rect(5, 53, 22, 5, C.s2); p.hline(5, 53, 22, C.s3); p.hline(5, 57, 22, C.ink); mossPatch(p, 7, 52, 9, r); mossPatch(p, 9, 19, 5, r); for (let i = 0; i < 5; i++) { p.vline(3 + i * 6, 52, 4, C.m2); p.set(4 + i * 6, 51, C.m3); }
  hatch(p, 18, 20, 6, 36, C.s0, 3, -1); groundShadow(p, 16, 58, 12, 2);
};
const cart: Fn = (p, { r }) => {
  p.rect(6, 32, 50, 16, C.t2); planks(p, 6, 36, 50, 14, 3, RAMP.wood, false, 5); p.rect(6, 30, 50, 4, C.t3); p.hline(6, 30, 50, C.t4); p.hline(6, 33, 50, C.ink); p.vline(6, 30, 20, C.t0); p.vline(55, 30, 20, C.t0);
  for (let i = 0; i < 26; i++) { const x = 8 + Math.floor(r() * 44); p.hline(x, 26 + Math.floor(r() * 5), 3 + Math.floor(r() * 4), r() < 0.5 ? C.o2 : C.o3); } p.rect(8, 29, 46, 2, C.o1);
  p.line(54, 44, 62, 52, C.t1); p.line(54, 45, 62, 53, C.t0); p.line(6, 44, 1, 52, C.t1);
  p.ellipse(22, 52, 9, 9, C.ink); p.ellipse(22, 52, 8, 8, C.t2); p.ellipse(22, 52, 6, 6, C.t1); p.ellipse(22, 52, 5, 5, C.t2); p.ellipse(22, 52, 2, 2, C.s1); for (let a = 0; a < 6; a++) p.line(22, 52, Math.round(22 + Math.cos((a * Math.PI) / 3) * 7), Math.round(52 + Math.sin((a * Math.PI) / 3) * 7), C.t0); p.set(22, 52, C.g1);
  p.ellipse(22, 52, 8, 8, C.ink); p.ellipse(22, 52, 7, 7, C.t2); p.ellipse(22, 52, 5, 5, C.t1); p.set(20, 49, C.t3); for (let a = 0; a < 8; a++) p.line(22, 52, Math.round(22 + Math.cos((a * Math.PI) / 4) * 6), Math.round(52 + Math.sin((a * Math.PI) / 4) * 6), C.t0); p.ellipse(22, 52, 1, 1, C.g1);
  groundShadow(p, 32, 60, 30, 3);
};
const bridge: Fn = (p) => { planks(p, 2, 0, 28, 32, 6, RAMP.wood, true, 7); p.vline(1, 0, 32, C.ink); p.vline(30, 0, 32, C.ink); post(p, 0, 4, 12, 3); post(p, 29, 4, 12, 3); post(p, 0, 22, 30, 3); post(p, 29, 22, 30, 3); };

const DRAW: Record<PropKind, Fn> = {
  tree_oak: oak, tree_pine: pine, tree_dead: dead, stump, log: logP, bush: bushP(false), bush_berry: bushP(true), flowers, tuft, pebbles, mushrooms, reeds,
  rock, ore_node: ore, fishing_spot: fishing, fence, fence_post: fencePost, gate, crate, barrel, sack, hay, sign, well: (p, c) => well(p, c), bench,
  stall_food: stallFood, stall_goods: stallGoods, anvil, forge, cookfire, campfire, torch, banner, lamp_post: lamp,
  pillar, pillar_broken: pillarBroken, arch, wall_ruin: wallRuin, statue, gravestone: grave, cart, bridge,
};
function well(p: Px, { r }: Cx): void {
  p.ellipse(32, 78, 26, 12, C.s1); p.ellipse(32, 76, 25, 11, C.s2); stoneBlocks(p, 6, 70, 52, 18, 77, { course: 6, moss: 0.25 });
  p.ellipse(32, 70, 25, 10, C.s3); p.ellipse(32, 70, 20, 7, C.s1); p.ellipse(32, 71, 18, 6, C.w0); p.ellipse(32, 72, 14, 4, C.w1); p.hline(24, 71, 5, C.w2); p.hline(34, 73, 6, C.w2);
  atop(p, () => { for (let i = 0; i < 6; i++) { /* nothing: keep ring crisp */ } });
  post(p, 8, 24, 76, 5); post(p, 51, 24, 76, 5); p.rect(6, 22, 52, 4, C.t2); p.hline(6, 22, 52, C.t3); p.hline(6, 25, 52, C.ink);
  p.rect(26, 24, 12, 3, C.t1); p.vline(32, 27, 28, C.b1); p.vline(33, 27, 28, C.b0); p.rect(27, 55, 10, 8, C.t2); p.hline(27, 55, 10, C.t3); p.hline(27, 60, 10, C.s1); p.hline(27, 62, 10, C.t0);
  for (let y = 4; y < 22; y++) { const t = (y - 4) / 18; const x0 = Math.round(14 - t * 10), x1 = Math.round(50 + t * 10); for (let x = x0; x < x1; x++) { p.set(x, y, (x + (y >> 2) * 3) % 8 < 1 ? C.ink : ((x + y) % 7 === 0 ? C.s0 : ((x - (y % 2) * 4) % 8 < 4 ? C.s1 : "#4a4f4d"))); } p.hline(x0, y + (y % 4 === 3 ? 0 : 0), 2, C.s3); }
  p.hline(10, 21, 44, C.ink); p.hline(18, 4, 28, C.s3); p.rect(28, 1, 8, 4, C.s1); for (let i = 0; i < 8; i++) p.hline(10 + Math.floor(r() * 36), 8 + Math.floor(r() * 12), 4, C.m2);
  mossPatch(p, 14, 70, 9, r); hatch(p, 8, 20, 50, 4, C.ink, 3, 1); groundShadow(p, 32, 90, 30, 4);
}

const NO_OUT = new Set<PropKind>(["tuft", "flowers", "pebbles", "fishing_spot", "bridge"]);
export function paintProp(kind: PropKind, v: number, f: number): Sprite {
  const s = PROP_SHAPES[kind]; const W = s.w * 32, H = (s.h + s.up) * 32; const p = new Px(W, H); const seed = hash(kind.length, kind.charCodeAt(2), kind.charCodeAt(kind.length - 1), v + 3);
  const r = rng(seed); DRAW[kind](p, { W, H, v, f, r });
  if (!NO_OUT.has(kind)) { const g = p.g.getImageData(0, 0, W, H); void g; inkOutline(p, { heavy: true }); }
  if (!NO_OUT.has(kind) && kind !== "fishing_spot") grain(p, seed, kind.startsWith("tree") ? 0.04 : 0.06, 0.1);
  void mix; void pick;
  return { c: p.c, ax: W >> 1, ay: H };
}
