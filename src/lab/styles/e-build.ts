/** Style E buildings: Knuckle Hills grey stone, plaster-and-timber upper floors, moss-streaked slate and patched thatch; a ruined hall with a fallen roof. */
import { Px, hash, rng, type Sprite } from "../kit.ts";
import { BUILDING_SHAPES, type BuildingKind } from "../types.ts";
import { C, RAMP, stoneBlocks, planks, hatch, dithAtop, inkOutline, grain, vnoise, pick, atop, type Ramp } from "./e-kit.ts";
import { flame } from "./e-props.ts";

const SHADE = "rgba(28,20,12,0.38)";
function lerp(a: number, b: number, t: number): number { return a + (b - a) * t; }

function timberFrame(p: Px, x: number, y: number, w: number, h: number, seed: number, o: { bays?: number; brace?: boolean } = {}): void {
  const r = rng(seed); p.rect(x, y, w, h, C.b2);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const n = vnoise(x + i, y + j, 5, 256, seed); if (n > 0.7 && (i + j) % 2 === 0) p.set(x + i, y + j, C.b3); else if (n < 0.28 && (i + j) % 2 === 0) p.set(x + i, y + j, C.b1); }
  for (let i = 0; i < 40; i++) p.set(x + Math.floor(r() * w), y + Math.floor(r() * h), r() < 0.5 ? C.b1 : C.b3);
  for (let i = 0; i < 3; i++) { const cx = x + 6 + Math.floor(r() * (w - 12)), cy = y + 4 + Math.floor(r() * (h - 14)); p.line(cx, cy, cx + 2, cy + 4, C.b0); p.line(cx + 2, cy + 4, cx + 1, cy + 7, C.b0); }
  const bays = o.bays ?? Math.max(2, Math.round(w / 34)); const bw = w / bays; const beam = (bx: number, by: number, bw2: number, bh: number): void => { p.rect(bx, by, bw2, bh, C.t2); if (bw2 > bh) { p.hline(bx, by, bw2, C.t3); p.hline(bx, by + bh - 1, bw2, C.t0); for (let g = 0; g < bw2; g += 11) p.hline(bx + g + 2, by + 1 + (g % 2), 5, C.t1); } else { p.vline(bx, by, bh, C.t3); p.vline(bx + bw2 - 1, by, bh, C.t0); for (let g = 0; g < bh; g += 9) p.vline(bx + 1 + (g % 2), by + g + 2, 4, C.t1); } };
  for (let i = 0; i <= bays; i++) beam(Math.min(x + w - 4, Math.round(x + i * bw - (i === bays ? 0 : 0))), y, 4, h);
  beam(x, y, w, 4); beam(x, y + h - 4, w, 4); if (h > 50) beam(x, y + Math.round(h / 2) - 2, w, 3);
  if (o.brace !== false) for (let i = 0; i < bays; i++) if ((i + seed) % 2 === 0) { const bx = Math.round(x + i * bw) + 4; const top = y + 4, bot = y + h - 5; for (let k = 0; k < 3; k++) p.line(bx + k, top, bx + Math.round(bw) - 5 + k, Math.min(bot, top + Math.round(bw) - 1), k === 1 ? C.t2 : C.t1); }
  dithAtop(p, x, y + 4, w, 5, SHADE, 2);
  hatch(p, x, y + h - 14, w, 10, C.b0, 4, 1);
}
function slateRoof(p: Px, ex0: number, ex1: number, y1: number, rx0: number, rx1: number, y0: number, ramp: Ramp, seed: number, moss = 0.4): void {
  const r = rng(seed); const rowH = 7; const patch = [[Math.floor(r() * 3) + 1, Math.floor(r() * 6)], [Math.floor(r() * 4) + 6, Math.floor(r() * 5) + 8]];
  for (let y = y0; y < y1; y++) {
    const t = (y - y0) / (y1 - y0); const xl = Math.round(lerp(rx0, ex0, t)), xr = Math.round(lerp(rx1, ex1, t)); const k = Math.floor((y - y0) / rowH), ly = (y - y0) % rowH; const off = (hash(k, seed) % 9);
    for (let x = xl; x <= xr; x++) {
      const sx = (x - xl + off + (k % 2) * 4) % 9, id = Math.floor((x - xl + off + (k % 2) * 4) / 9);
      let col: string; const tone = hash(k, id, seed) % 10; let b = tone < 2 ? ramp[1] : tone < 8 ? ramp[2] : ramp[3];
      if (patch.some(([pr, pc]) => k === pr && id === pc)) b = C.t3;
      if (ly === rowH - 1) col = C.ink; else if (sx === 0 && ly > 1) col = ramp[0]; else if (ly === 0) col = ramp[3]; else if (ly >= rowH - 3) col = (x + y) % 2 === 0 ? ramp[0] : b; else col = (hash(x, y, seed) % 11 === 0) ? ramp[1] : b;
      p.set(x, y, col);
    }
  }
  for (let y = y0; y < y1; y++) { const t = (y - y0) / (y1 - y0); const xl = Math.round(lerp(rx0, ex0, t)), xr = Math.round(lerp(rx1, ex1, t)); for (let x = xl; x <= xr; x++) { const n = vnoise(x, y, 7, 256, seed + 5); if (n > 1 - moss * 0.5 && (y - y0) % rowH < 3 && hash(x, y) % 3 !== 0) p.set(x, y, hash(x, y, 2) % 3 ? C.m2 : C.m3); } }
  // ridge cap
  const rr = Math.round(lerp(rx0, rx1, 0)); p.rect(rr - 1, y0 - 2, rx1 - rx0 + 3, 4, ramp[3]); p.hline(rr - 1, y0 - 2, rx1 - rx0 + 3, C.s4); p.hline(rr - 1, y0 + 1, rx1 - rx0 + 3, C.ink); for (let x = rr; x < rx1; x += 8) p.vline(x, y0 - 1, 2, C.ink);
  // hip lines
  p.line(rx0, y0 + 1, ex0, y1 - 1, C.ink); p.line(rx1, y0 + 1, ex1, y1 - 1, C.ink);
  // eave lip + shadow handled by caller
  p.hline(ex0, y1 - 1, ex1 - ex0 + 1, C.ink); p.hline(ex0 + 1, y1, ex1 - ex0 - 1, C.ink);
}
function thatchRoof(p: Px, ex0: number, ex1: number, y1: number, rx0: number, rx1: number, y0: number, seed: number): void {
  const r = rng(seed);
  for (let y = y0; y < y1; y++) {
    const t = (y - y0) / (y1 - y0); const xl = Math.round(lerp(rx0, ex0, t)), xr = Math.round(lerp(rx1, ex1, t));
    for (let x = xl; x <= xr; x++) {
      const n = vnoise(x, y * 0.22, 3, 4096, seed) * 0.7 + vnoise(x * 0.5, y, 4, 4096, seed + 3) * 0.3; let col: string = n > 0.66 ? C.o3 : n > 0.5 ? C.o2 : n > 0.34 ? C.o1 : C.o0;
      if ((y - y0) % 13 === 12) col = (x % 2) ? C.t1 : C.o0; else if ((y - y0) % 13 === 11) col = n > 0.5 ? C.o1 : C.o0; if (y > y1 - 12) col = (y + x) % 3 === 0 ? C.o0 : col;
      p.set(x, y, col);
    }
  }
  for (let i = 0; i < 5; i++) { const mx = rx0 + 20 + Math.floor(r() * (rx1 - rx0 - 20)), my = y0 + 18 + Math.floor(r() * (y1 - y0 - 40)); for (let k = 0; k < 18; k++) { const a = r() * 6.28, d = r() * 7; p.set(Math.round(mx + Math.cos(a) * d * 1.4), Math.round(my + Math.sin(a) * d * 0.7), r() < 0.5 ? C.m2 : C.m3); } }
  const px0 = rx0 + 10 + Math.floor(r() * 30); p.rect(px0, y0 + 26, 22, 16, C.o3); for (let i = 0; i < 22; i += 2) p.vline(px0 + i, y0 + 26, 16, i % 4 ? C.o2 : "#e8cd80"); p.hline(px0, y0 + 41, 22, C.o0); // fresh patch
  for (let x = ex0; x <= ex1; x += 3) { const hgt = 1 + (hash(x, seed) % 4); p.vline(x, y1, hgt, C.o0); p.set(x, y1 + hgt, C.ink); }
  p.line(rx0, y0, ex0, y1, C.o0); p.line(rx1, y0, ex1, y1, C.o0); p.rect(rx0, y0 - 3, rx1 - rx0, 4, C.o1); p.hline(rx0, y0 - 3, rx1 - rx0, C.o3); for (let x = rx0; x < rx1; x += 4) p.vline(x, y0 - 4, 2, C.o2);
}
function windowAt(p: Px, x: number, y: number, w: number, h: number, o: { lit?: boolean; shutters?: boolean; seed?: number; sill?: boolean } = {}): void {
  p.rect(x - 2, y - 2, w + 4, h + 4, C.s3); p.hline(x - 2, y - 2, w + 4, C.s4); p.rect(x - 1, y - 1, w + 2, h + 2, C.ink);
  const g = o.lit === false ? C.w0 : "#b9873a"; p.rect(x, y, w, h, g); for (let j = 0; j < h; j++) p.hline(x, y + j, w, j < h * 0.35 ? (o.lit === false ? C.w1 : "#dba850") : j > h * 0.75 ? (o.lit === false ? "#1c2a2c" : "#8e6428") : g);
  p.rect(x + 1, y + 1, 3, 2, o.lit === false ? C.w2 : "#f1d28a"); p.vline(x + (w >> 1), y, h, C.t0); p.hline(x, y + (h >> 1), w, C.t0); p.vline(x + (w >> 1) + 1, y, h, C.t1);
  if (o.sill !== false) { p.rect(x - 3, y + h + 1, w + 6, 3, C.s3); p.hline(x - 3, y + h + 3, w + 6, C.ink); }
  if (o.shutters) { for (const sx of [x - 7, x + w + 1]) { p.rect(sx, y - 1, 6, h + 2, C.t2); p.vline(sx, y - 1, h + 2, C.t3); p.vline(sx + 5, y - 1, h + 2, C.ink); for (let k = 2; k < h; k += 3) p.hline(sx + 1, y + k, 4, C.t1); p.set(sx + 3, y - 1, C.ink); } }
  void o.seed;
}
function doorAt(p: Px, x: number, y: number, w: number, h: number, seed: number, arch = true): void {
  p.rect(x - 4, y - 5, w + 8, h + 5, C.s3); stoneBlocks(p, x - 4, y - 5, w + 8, h + 5, seed, { course: 6 }); p.rect(x - 1, y - 1, w + 2, h + 1, C.ink);
  p.rect(x, y, w, h, C.t1); planks(p, x, y, w, h, seed + 1, RAMP.wood, true, 5);
  if (arch) { p.rect(x - 1, y - 3, w + 2, 3, C.s3); p.hline(x - 1, y - 3, w + 2, C.s4); p.hline(x - 1, y - 1, w + 2, C.ink); }
  for (const yy of [y + 6, y + h - 12]) { p.rect(x, yy, w, 3, C.s1); p.hline(x, yy, w, C.g0); p.hline(x, yy + 2, w, C.s0); p.rect(x + w - 4, yy - 1, 3, 5, C.s1); p.set(x + 1, yy + 1, C.g1); }
  p.ellipse(x + w - 5, y + (h >> 1), 2, 2, C.s0); p.set(x + w - 5, y + (h >> 1), C.br2); p.rect(x - 6, y + h, w + 12, 3, C.s2); p.hline(x - 6, y + h, w + 12, C.s3); p.hline(x - 6, y + h + 2, w + 12, C.ink);
  dithAtop(p, x, y, w, 6, SHADE, 2);
}
function plinth(p: Px, x: number, y: number, w: number, r: () => number): void { p.rect(x, y, w, 5, C.s1); p.hline(x, y, w, C.s3); p.hline(x, y + 4, w, C.ink); for (let i = 0; i < 6; i++) { const mx = x + Math.floor(r() * (w - 6)); for (let k = 0; k < 4; k++) p.set(mx + k, y - 1 - (k % 2), k % 2 ? C.m3 : C.m2); } }
function chimney(p: Px, x: number, y0: number, y1: number, w: number, seed: number, sooty = false): void {
  stoneBlocks(p, x, y0, w, y1 - y0, seed, { course: 7, ramp: sooty ? [C.ink, C.s0, C.s1, C.s2] : RAMP.stone }); p.rect(x - 2, y0 - 3, w + 4, 4, C.s2); p.hline(x - 2, y0 - 3, w + 4, C.s3); p.hline(x - 2, y0 + 1, w + 4, C.ink); p.rect(x + 3, y0 - 6, w - 6, 4, "#1c1612");
  if (sooty) hatch(p, x, y0, w, 14, C.ink, 3, 1);
}
function hangSign(p: Px, x: number, y: number, kind: "coin" | "anvil" | "kettle" | "loaf"): void {
  p.rect(x - 14, y - 2, 16, 3, C.s1); p.set(x - 14, y, C.g1); p.line(x - 14, y + 1, x - 14, y + 6, C.s1); p.vline(x - 6, y + 1, 4, C.s0); p.vline(x - 1, y + 1, 4, C.s0);
  p.rect(x - 11, y + 5, 14, 14, C.t2); p.hline(x - 11, y + 5, 14, C.t3); p.hline(x - 11, y + 18, 14, C.ink); p.vline(x - 11, y + 5, 14, C.t3); p.vline(x + 2, y + 5, 14, C.t0); p.rect(x - 9, y + 7, 10, 10, C.b2);
  if (kind === "coin") { p.disc(x - 4, y + 12, 3, C.br1); p.disc(x - 4, y + 12, 2, C.br2); p.set(x - 4, y + 12, C.br0); } else if (kind === "anvil") { p.rect(x - 8, y + 10, 8, 3, C.s0); p.rect(x - 6, y + 13, 4, 3, C.s0); p.rect(x - 4, y + 8, 3, 2, C.s0); } else if (kind === "kettle") { p.ellipse(x - 4, y + 13, 4, 3, C.s0); p.hline(x - 8, y + 10, 8, C.s0); p.set(x - 9, y + 12, C.s0); p.line(x - 7, y + 10, x - 1, y + 10, C.s0); p.set(x - 4, y + 8, C.s0); p.rect(x - 3, y + 7, 3, 2, rubricRed()); } else { p.ellipse(x - 4, y + 12, 4, 3, C.o2); p.hline(x - 7, y + 11, 6, C.o1); p.set(x - 5, y + 10, C.o3); }
}
const rubricRed = (): string => C.r2;
function lantern(p: Px, x: number, y: number): void { p.vline(x, y - 8, 7, C.s0); p.rect(x - 3, y - 1, 7, 9, C.ink); p.rect(x - 2, y, 5, 7, "#e0a640"); p.rect(x - 1, y + 2, 3, 3, C.f3); p.hline(x - 3, y - 1, 7, C.s1); p.hline(x - 3, y + 7, 7, C.s1); }
function eaveShadow(p: Px, x: number, y: number, w: number): void { atop(p, () => { for (let j = 0; j < 8; j++) for (let i = 0; i < w; i++) if ((i + j) % 2 === 0 || j < 3) p.set(x + i, y + j, j < 3 ? "rgba(28,20,12,0.55)" : j < 5 ? "rgba(28,20,12,0.35)" : "rgba(28,20,12,0.2)"); }); }

const mix2 = (c: string): Ramp => [C.ink, C.s0, c, C.s2];

function shop(p: Px, W: number, H: number, r: () => number): void {
  const eave = 100, base = H - 4;
  timberFrame(p, 6, eave, W - 12, 52, 4, { bays: 5 }); stoneBlocks(p, 6, 150, W - 12, base - 150, 12, { course: 9, moss: 0.3 }); plinth(p, 6, base - 4, W - 12, r);
  windowAt(p, 24, 116, 22, 20, { shutters: true }); windowAt(p, 114, 116, 22, 20, { shutters: true }); windowAt(p, 70, 114, 20, 22, { lit: false });
  for (const x of [20, 112]) { p.rect(x, 154, 28, 20, C.ink); p.rect(x + 1, 155, 26, 18, "#8a6428"); p.rect(x + 2, 156, 24, 5, "#d0a248"); p.vline(x + 14, 155, 18, C.t0); p.rect(x - 2, 174, 32, 4, C.t2); p.hline(x - 2, 174, 32, C.t3); p.rect(x + 3, 168, 6, 5, C.o2); p.rect(x + 12, 166, 7, 7, C.rust2); p.rect(x + 20, 169, 5, 4, C.b2); }
  doorAt(p, 66, 142, 28, base - 142 - 3, 5);
  slateRoof(p, -2, W + 2, eave, 38, W - 38, 12, mix2(C.s2), 8, 0.7); eaveShadow(p, 6, eave, W - 12);
  // dormer
  p.rect(64, 54, 32, 24, C.b2); timberFrame(p, 64, 54, 32, 24, 9, { bays: 1, brace: false }); windowAt(p, 74, 58, 12, 12, { sill: false }); slateRoof(p, 60, 100, 52, 74, 86, 38, mix2(C.s3), 4, 0.3); p.hline(60, 52, 41, C.ink);
  chimney(p, 112, 2, 40, 14, 6); slateRoof(p, 62, 98, 78, 78, 82, 77, mix2(C.s2), 2, 0);
  awningStripe(p, 52, 134, 56);
  hangSign(p, W - 12, 126, "coin"); lantern(p, 30, 142); void pick;
}
function awningStripe(p: Px, x: number, y: number, w: number): void { for (let i = 0; i < w; i += 7) { const c = (i / 7) % 2 ? C.b2 : C.r2; p.rect(x + i, y, Math.min(7, w - i), 10, c); p.vline(x + i, y, 10, C.ink); for (let k = 0; k < Math.min(7, w - i); k++) p.set(x + i + k, y + 10 + (k > 1 && k < 5 ? 2 : 1), c); } p.hline(x, y, w, C.ink); p.hline(x, y + 9, w, C.r0); hatch(p, x, y + 2, w, 8, C.r0, 4, 1); }
function smithy(p: Px, W: number, H: number, r: () => number): void {
  const eave = 100, base = H - 4; const dark: Ramp = [C.ink, "#34302c", "#4c4a44", "#68665c"];
  stoneBlocks(p, 6, eave, W - 12, base - eave, 17, { course: 9, moss: 0.1, ramp: dark }); hatch(p, 6, eave, W - 12, base - eave, C.ink, 5, 1); plinth(p, 6, base - 4, W - 12, r);
  windowAt(p, 78, 112, 18, 16, { shutters: false }); windowAt(p, 18, 138, 8, 12, { sill: false });
  // forge opening
  p.rect(108, 124, 40, base - 124, C.ink); for (let y = 128; y < base - 2; y++) { const t = (y - 128) / (base - 130); for (let x = 112; x < 144; x++) { const e = Math.abs(x - 128) / 16; const g = 1 - t * 0.6 - e * 0.5; p.set(x, y, g > 0.7 ? C.f2 : g > 0.5 ? C.f1 : g > 0.32 ? C.f0 : g > 0.15 ? C.rust : "#2a1410"); } }
  p.rect(112, base - 14, 32, 3, "#2a1410"); for (let x = 114; x < 142; x += 3) p.set(x, base - 13, C.f2); flame(p, 124, base - 12, 12, 0, 5); flame(p, 134, base - 12, 9, 1, 4);
  atop(p, () => { for (let i = 0; i < 12; i++) p.set(112 + Math.floor(r() * 32), 124 + Math.floor(r() * 30), "rgba(0,0,0,0.5)"); });
  for (let a = 0; a < 90; a += 6) { const ang = (a * Math.PI) / 180; for (let rr = 21; rr <= 25; rr++) p.set(Math.round(128 - Math.cos(ang * 2) * rr), Math.round(130 - Math.sin(ang * 2) * rr * 0.25), C.s2); }
  p.rect(102, 120, 52, 5, C.s2); p.hline(102, 120, 52, C.s3); p.hline(102, 124, 52, C.ink); p.rect(104, 122, 3, 28, C.s1); p.rect(149, 122, 3, 28, C.s1);
  doorAt(p, 34, 144, 26, base - 144 - 3, 7);
  p.rect(70, 140, 24, 3, C.t1); for (let i = 0; i < 5; i++) { p.vline(72 + i * 5, 143, 6 + (i % 2) * 3, C.s0); p.rect(70 + i * 5, 149 + (i % 2) * 3, 4, 2, C.g0); } // hanging tools
  slateRoof(p, -2, W + 2, eave, 30, W - 38, 14, mix2("#4a4d4b"), 21, 0.2); hatch(p, 0, 14, W, 86, C.ink, 7, 1); eaveShadow(p, 6, eave, W - 12);
  chimney(p, 112, -2 + 4, 62, 24, 8, true); p.rect(118, 0, 12, 4, "#1c1612"); hangSign(p, 24, 118, "anvil"); void pick;
}
function cookhouse(p: Px, W: number, H: number, r: () => number): void {
  const eave = 102, base = H - 4;
  timberFrame(p, 6, eave, W - 12, base - eave - 38, 11, { bays: 4 }); stoneBlocks(p, 6, base - 40, W - 12, 36, 19, { course: 9, moss: 0.35 }); plinth(p, 6, base - 4, W - 12, r);
  windowAt(p, 78, 118, 20, 18, { shutters: true }); windowAt(p, 18, 118, 18, 18, { shutters: true });
  p.rect(70, 154, 36, 16, C.ink); p.rect(72, 156, 32, 12, "#8a6428"); p.rect(72, 156, 32, 4, "#d0a248"); p.rect(66, 170, 44, 4, C.t2); p.hline(66, 170, 44, C.t3); // serving hatch
  for (let i = 0; i < 4; i++) { p.vline(76 + i * 8, 140, 8 + (i % 2) * 3, C.m3); p.rect(74 + i * 8, 148 + (i % 2) * 3, 5, 4, i % 2 ? C.r1 : C.o1); }
  doorAt(p, 38, 146, 26, base - 146 - 3, 14);
  thatchRoof(p, -2, W + 2, eave, 34, W - 34, 14, 31); eaveShadow(p, 6, eave, W - 12);
  chimney(p, 12, 28, 78, 18, 9); p.rect(14, 22, 14, 4, "#1c1612");
  p.vline(104, 134, 12, C.s0); p.ellipse(104, 148, 4, 3, C.s0); p.rect(100, 144, 9, 2, C.s1); lantern(p, 100, 150 - 4);
}
function house(p: Px, W: number, H: number, r: () => number): void {
  const eave = 104, base = H - 4;
  timberFrame(p, 6, eave, W - 12, base - eave - 26, 12, { bays: 3 }); stoneBlocks(p, 6, base - 28, W - 12, 24, 23, { course: 9, moss: 0.4 }); plinth(p, 6, base - 4, W - 12, r);
  windowAt(p, 20, 122, 20, 18, { shutters: true }); windowAt(p, 90, 122, 18, 18, { lit: false, shutters: true });
  for (const x of [16, 86]) { p.rect(x, 144, 28, 6, C.t1); p.hline(x, 144, 28, C.t3); for (let i = 0; i < 6; i++) { p.vline(x + 3 + i * 4, 140 - (i % 3), 4 + (i % 3), C.m3); p.set(x + 3 + i * 4, 139 - (i % 3), i % 2 ? C.h1 : C.o3); } }
  doorAt(p, 68, 144, 24, base - 144 - 3, 16);
  thatchRoof(p, -2, W + 2, eave, 30, W - 30, 18, 33); eaveShadow(p, 6, eave, W - 12); chimney(p, 94, 30, 74, 16, 5); p.rect(97, 25, 10, 4, "#1c1612");
}
function inn(p: Px, W: number, H: number, r: () => number): void {
  const eave = 100, base = H - 4; const sh: Ramp = [C.t0, C.t1, "#6a4a30", C.t3];
  stoneBlocks(p, 6, 146, W - 12, base - 146, 27, { course: 9, moss: 0.3 }); plinth(p, 6, base - 4, W - 12, r);
  timberFrame(p, 2, eave, W - 4, 48, 14, { bays: 6 }); p.rect(0, 146, W, 5, C.t1); p.hline(0, 146, W, C.t3); p.hline(0, 150, W, C.ink); for (let x = 4; x < W - 4; x += 12) p.rect(x, 150, 4, 3, C.t0); // jetty
  for (const x of [20, 62, 126, 156]) windowAt(p, x, 114, 16, 20, { shutters: x < 100 ? false : false });
  for (const x of [22, 148]) windowAt(p, x, 160, 16, 16, { sill: true }); windowAt(p, 60, 160, 14, 16, { lit: false });
  windowAt(p, 118, 160, 14, 16, { lit: true });
  doorAt(p, 98, 142, 28, base - 142 - 3, 29); lantern(p, 90, 150); lantern(p, 134, 150);
  slateRoof(p, -4, W + 4, eave, 44, W - 44, 12, sh, 41, 0.35); eaveShadow(p, 2, eave, W - 4);
  for (const x of [44, 120]) { timberFrame(p, x, 58, 28, 22, 6 + x, { bays: 1, brace: false }); windowAt(p, x + 8, 61, 12, 12, { sill: false }); slateRoof(p, x - 4, x + 32, 56, x + 8, x + 20, 44, sh, x, 0.2); p.hline(x - 4, 56, 36, C.ink); }
  chimney(p, 86, 0, 36, 16, 3); p.rect(90, -4 + 4, 8, 3, "#1c1612"); hangSign(p, W - 16, 112, "kettle");
}
function ruinHall(p: Px, W: number, H: number, r: () => number): void {
  const base = H - 4; const dark: Ramp = [C.s0, C.s1, "#6a6c64", C.s3];
  const top = (x: number): number => 52 + Math.round(vnoise(x, 3, 9, 4096, 12) * 46) + (x > 150 ? 20 : 0) + (x > 66 && x < 96 ? -14 : 0);
  stoneBlocks(p, 4, 46, W - 8, base - 46, 55, { course: 10, moss: 0.35, ramp: dark });
  atop(p, () => { for (let x = 0; x < W; x++) for (let y = 40; y < top(x); y++) p.g.clearRect(x, y, 1, 1); });
  for (let x = 4; x < W - 4; x++) { const t = top(x); p.set(x, t, C.s4); p.set(x, t + 1, C.s3); if (x % 7 < 3) p.set(x, t - 1, C.m3); }
  // fallen roof: rafters + broken slates on right
  for (const [x0, y0, x1, y1] of [[110, 36, 190, 70], [128, 30, 176, 62], [150, 24, 190, 52]] as const) { p.line(x0, y0, x1, y1, C.t0); p.line(x0, y0 + 1, x1, y1 + 1, C.t1); p.line(x0 + 2, y0 + 2, x1 + 2, y1 + 2, C.t2); }
  slateRoof(p, 120, W - 4, 96, 150, 176, 56, [C.ink, C.s0, C.s1, C.s2], 61, 0.9); p.rect(120, 60, 30, 36, C.ink);
  for (let i = 0; i < 6; i++) { const x = 122 + i * 5, y = 62 + (hash(i, 5) % 22); p.rect(x, y, 4, 10, C.t0); p.vline(x, y, 10, C.t1); }
  atop(p, () => { for (let y = 60; y < 96; y++) for (let x = 120; x < 150; x++) if ((x + y) % 2 === 0) p.set(x, y, "rgba(0,0,0,0.4)"); });
  // lancet windows
  for (const x of [26, 62, 148]) { p.rect(x - 2, 100, 14, 36, C.s3); for (let k = 0; k < 8; k++) p.hline(x - 2 + k, 98 + (7 - k) / 1.4, 14 - k * 2, C.s3); p.rect(x, 102, 10, 33, C.ink); for (let k = 0; k < 6; k++) p.hline(x + k, 100 + (5 - k), 10 - k * 2, C.ink); p.rect(x + 1, 104, 8, 30, "#222a2a"); p.rect(x + 3, 108, 3, 24, C.w1); p.vline(x + 5, 104, 30, C.s2); p.rect(x - 3, 136, 16, 3, C.s2); p.hline(x - 3, 136, 16, C.s3); }
  p.rect(70, 98, 4, 8, C.m2); // ivy cascades
  for (let i = 0; i < 70; i++) { const x = 8 + Math.floor(r() * 180), y = 60 + Math.floor(r() * 90); if (vnoise(x, y, 14, 4096, 3) > 0.62) { p.set(x, y, r() < 0.5 ? C.m3 : C.m2); p.set(x, y + 1, C.m1); } }
  for (let x = 170; x < 186; x += 2) p.vline(x, 70, 40 + (x % 5) * 6, C.m2);
  // doorway: pointed arch, dark interior with a hint of floor
  p.rect(90, 150, 44, base - 150, C.s3); stoneBlocks(p, 88, 140, 48, base - 140, 77, { course: 7, ramp: [C.s1, C.s2, C.s3, C.s4] });
  for (let y = 136; y < base - 6; y++) { const w = y < 156 ? Math.round(20 * Math.sin(((y - 136) / 24) * 1.5)) : 20; if (w <= 0) continue; p.hline(112 - w, y, w * 2, C.ink); }
  for (let y = 146; y < base - 6; y++) { const w = y < 158 ? Math.round(16 * Math.sin(((y - 146) / 16) * 1.5)) : 16; if (w <= 0) continue; p.hline(112 - w, y, w * 2, y > base - 22 ? "#25201a" : "#171410"); }
  p.rect(100, base - 12, 24, 3, C.s2); p.hline(100, base - 12, 24, C.s3); p.rect(96, base - 8, 32, 5, C.s2); p.hline(96, base - 8, 32, C.s3); p.hline(96, base - 4, 32, C.ink);
  p.rect(110, 128, 4, 8, C.s4); p.rect(108, 124, 8, 5, C.s3); p.set(111, 130, C.s0); // keystone with sigil
  p.vline(104, base - 40, 30, "#3a342c"); p.vline(121, base - 36, 26, "#3a342c");
  plinth(p, 4, base - 4, W - 8, r); for (let i = 0; i < 9; i++) { const x = 6 + Math.floor(r() * 170), y = base - 12 + Math.floor(r() * 6); p.rect(x, y, 6 + Math.floor(r() * 6), 5, C.s2); p.hline(x, y, 8, C.s3); p.hline(x, y + 4, 8, C.ink); }
  hatch(p, 60, 60, 14, 90, C.s0, 4, -1); mossLine(p, r, W); p.rect(14, 138, 20, 3, C.s2);
}
function mossLine(p: Px, r: () => number, W: number): void { for (let i = 0; i < 40; i++) { const x = 6 + Math.floor(r() * (W - 12)), y = 56 + Math.floor(r() * 100); if (vnoise(x, y, 8, 4096, 4) > 0.65) for (let k = 0; k < 4; k++) p.set(x + k, y + (k % 2), k % 2 ? C.m3 : C.m2); } }

const FN: Record<BuildingKind, (p: Px, W: number, H: number, r: () => number) => void> = { shop, smithy, cookhouse, house, inn, ruin_hall: ruinHall };
export function paintBuilding(kind: BuildingKind): Sprite {
  const s = BUILDING_SHAPES[kind]; const W = s.w * 32, H = (s.h + s.up) * 32; const p = new Px(W, H); const seed = hash(kind.length, kind.charCodeAt(0), kind.charCodeAt(2), 77); const r = rng(seed);
  FN[kind](p, W, H, r); inkOutline(p, { heavy: true }); grain(p, seed, 0.05, 0.09);
  p.g.save(); p.g.globalCompositeOperation = "destination-over";
  for (let y = 0; y < 8; y++) for (let x = 4; x < W - 4; x++) if ((x + y) % 2 === 0 || y < 3) { p.g.fillStyle = y < 3 ? "rgba(24,18,10,0.3)" : "rgba(24,18,10,0.16)"; p.g.fillRect(x, H - 4 + y - 3, 1, 1); }
  p.g.restore();
  return { c: p.c, ax: W >> 1, ay: H };
}
