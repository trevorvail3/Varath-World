/** Style B — buildings: simple dark masses, tonal roofs, lit windows and warm doorways, long shadows. */
import { Px, hash, type Sprite } from "../kit.ts";
import { BUILDING_SHAPES, type BuildingKind } from "../types.ts";
import { C, cast, darker, sh } from "./b-pal.ts";
import { flame } from "./b-props.ts";

const T = 16;

/** Coursed stone wall. `jag` optionally clips the top per column (ruins). */
function stoneWall(p: Px, x: number, y: number, w: number, h: number, seed: number, dark = false, jag?: (i: number) => number): void {
  for (let i = 0; i < w; i++) {
    const cut = jag ? jag(i) : 0;
    for (let j = cut; j < h; j++) {
      const course = Math.floor(j / 6), off = hash(course, seed) % 9, bx = (i + off) % 9, k = Math.floor((i + off) / 9);
      const joint = bx === 0 || j % 6 === 5; const pick = hash(k, course, seed) % 5; let col: string = pick === 0 ? C.s2 : C.s1; if (dark) col = pick === 0 ? C.s1 : C.s0;
      let c = col; if (joint) c = dark ? C.k2 : C.s0; else if (j % 6 === 0 || bx === 1) c = dark ? C.s1 : (col === C.s2 ? C.s3 : C.s2); else if (j % 6 === 4 || bx === 8) c = darker(col);
      p.set(x + i, y + j, c);
    }
  }
  // soft gradient: darker toward the foot, lighter nowhere (no glow)
  p.dither(x, y + h - 5, w, 3, C.k2, 1);
}
function plankWall(p: Px, x: number, y: number, w: number, h: number, seed: number): void {
  for (let i = 0; i < w; i++) { const bd = i % 5 === 0; for (let j = 0; j < h; j++) { const g = hash(i, j >> 3, seed) % 9 === 0; p.set(x + i, y + j, bd ? C.e0 : i % 5 === 1 ? C.e2 : g ? C.e0 : C.e1); } }
  p.dither(x, y + h - 5, w, 3, C.k2, 1);
}
function plaster(p: Px, x: number, y: number, w: number, h: number, seed: number): void {
  p.rect(x, y, w, h, C.s2); for (let i = 0; i < 40; i++) p.set(x + hash(i, seed) % w, y + hash(seed, i) % h, i % 3 ? C.s1 : C.s3); p.vline(x, y, h, C.s3); p.vline(x + w - 1, y, h, C.s1);
}
function beams(p: Px, x: number, y: number, w: number, h: number, step: number): void {
  p.hline(x, y, w, C.e0); p.hline(x, y + 1, w, C.e1); for (let i = 0; i <= w; i += step) p.rect(x + Math.min(i, w - 2), y, 2, h, C.e0);
}
function win(p: Px, x: number, y: number, w = 5, h = 6, lit = true): void {
  p.rect(x - 1, y - 1, w + 2, h + 2, C.k1); p.rect(x, y, w, h, lit ? C.a1 : C.k0); if (lit) { p.rect(x, y, w - 2, 2, C.a2); p.set(x + w - 1, y + h - 1, C.a0); p.vline(x + (w >> 1), y, h, C.k1); p.hline(x, y + (h >> 1), w, C.k1); } p.hline(x - 1, y + h + 1, w + 2, C.s2); p.hline(x - 1, y - 2, w + 2, C.s1);
}
function door(p: Px, x: number, w: number, hgt: number, groundY: number, glow = true): void {
  const y = groundY - hgt; p.rect(x - 1, y - 1, w + 2, hgt + 1, C.k1); p.rect(x, y, w, hgt, C.k0); p.set(x - 1, y - 1, C.k3); p.set(x + w, y - 1, C.k3);
  if (glow) { p.dither(x + 1, groundY - 7, w - 2, 2, C.a0, 1); p.rect(x + 1, groundY - 5, w - 2, 2, C.a0); p.rect(x + 1, groundY - 3, w - 2, 2, C.a1); p.dither(x + 1, groundY - 4, w - 2, 1, C.a1, 2); p.hline(x + 2, groundY - 1, w - 4, C.a2); p.set(x + (w >> 1), groundY - 2, C.a2); }
  p.rect(x - 2, groundY, w + 4, 1, C.s2); p.rect(x - 1, groundY - 1, w + 2, 1, C.s1);
}
function roof(p: Px, x0: number, y0: number, x1: number, y1: number, inset: number, kind: "slate" | "thatch" | "ruin", seed: number): void {
  for (let y = y0; y <= y1; y++) {
    const t = (y - y0) / (y1 - y0); const xl = x0 + Math.round(inset * (1 - t)), xr = x1 - Math.round(inset * (1 - t));
    for (let x = xl; x <= xr; x++) {
      const rel = (x - xl) / Math.max(1, xr - xl); const row = y - y0; const sh2 = row % 5; let c: string;
      if (kind === "slate") {
        c = C.k3; const st = (x + (Math.floor(row / 5) % 2) * 3) % 6; if (sh2 === 4) c = C.k2; else if (st === 0) c = C.s0; else if (sh2 === 0) c = C.s1;
        if (rel < 0.18) c = sh2 === 4 ? C.s0 : (st === 0 ? C.s1 : C.s0 === c ? C.s1 : C.k3 === c ? C.s0 : c); if (rel > 0.8) c = sh2 === 4 ? C.k1 : st === 0 ? C.k2 : C.k2 === c ? C.k1 : C.k2;
      } else if (kind === "thatch") {
        c = hash(x, row, seed) % 4 === 0 ? C.e2 : C.e1; if (sh2 === 4) c = C.e0; else if (sh2 === 0) c = hash(x, seed) % 2 ? C.e2 : C.e1; if (rel < 0.15 && sh2 !== 4) c = C.e2; if (rel > 0.78) c = sh2 === 4 ? C.k2 : hash(x, row) % 3 === 0 ? C.e0 : C.e0 === c ? C.e0 : C.e1;
        if (hash(x, row, seed + 3) % 19 === 0) c = C.g1;
      } else { c = C.s0; }
      p.set(x, y, c);
    }
    p.set(xl, y, kind === "thatch" ? C.e2 : C.s2); p.set(xr, y, C.k1);
  }
  p.hline(x0 + inset, y0, x1 - x0 - 2 * inset + 1, kind === "thatch" ? C.e3 : C.s3); // ridge catches light
  p.rect(x0, y1 - 1, x1 - x0 + 1, 2, kind === "thatch" ? C.e0 : C.k1); p.dither(x0, y1 - 3, x1 - x0 + 1, 2, C.k1, 2);
}
function eaveShadow(p: Px, x: number, y: number, w: number): void { sh(p, x, y, w, 2, 0.45); p.dither(x, y + 2, w, 3, C.k0, 1); }
function chimney(p: Px, x: number, y: number, w: number, h: number, seed: number): void { stoneWall(p, x, y, w, h, seed, true); p.rect(x - 1, y - 2, w + 2, 3, C.s1); p.hline(x - 1, y - 2, w + 2, C.s2); p.rect(x + 1, y - 1, w - 2, 1, C.k0); p.vline(x + w - 1, y, h, C.k2); }
function ivy(p: Px, x: number, y: number, h: number, seed: number): void { for (let j = 0; j < h; j++) { const o = Math.round(Math.sin(j / 3 + seed) * 1.2); p.set(x + o, y + j, j % 4 === 3 ? C.g2 : C.g1); if (j % 5 === 2) p.set(x + o + 1, y + j, C.g2); if (j % 7 === 3) p.set(x + o - 1, y + j, C.g0); } }

export function buildingSprite(kind: BuildingKind): Sprite {
  const s = BUILDING_SHAPES[kind]; const W = s.w * T, H = (s.h + s.up) * T; const er = 16, eb = 6; const p = new Px(W + er, H + eb); const g = H - 1; const dx = s.door * T;
  // long cast shadow to the right and below (drawn first, under the walls)
  cast(p, W - 4, H - 22, 26, 22, 0.1, 0.4); cast(p, 6, H, W + 6, 5, 0.2, 0.42);
  switch (kind) {
    case "shop": {
      stoneWall(p, 3, 52, W - 6, H - 52, 3); roof(p, 0, 8, W - 1, 56, 8, "slate", 1); chimney(p, 58, 0, 8, 20, 5); eaveShadow(p, 3, 56, W - 6);
      for (const x of [9, 63]) win(p, x, 66, 6, 7);
      // striped awning over the door
      for (let x = 28; x < 52; x += 4) { p.rect(x, 62, 4, 9, ((x - 28) / 4) % 2 ? C.s3 : C.v0); p.rect(x, 71, 4, 2, ((x - 28) / 4) % 2 ? C.s2 : C.k3); } p.hline(27, 61, 26, C.e0); sh(p, 28, 73, 24, 3, 0.4);
      door(p, dx + 2, 12, 20, g); p.rect(dx + 4, 65, 8, 4, C.e1); p.rect(dx + 7, 66, 2, 2, C.a2); // coin sign
      p.rect(2, 72, 3, 24, C.e1); p.rect(75, 72, 3, 24, C.e1); ivy(p, 6, 54, 14, 1); p.rect(8, 80, 8, 3, C.s3); p.hline(8, 80, 8, C.s4); p.rect(8, 83, 8, 2, C.e0);
      break;
    }
    case "smithy": {
      stoneWall(p, 3, 52, W - 6, H - 52, 8, true); roof(p, 0, 12, W - 1, 56, 10, "slate", 2); chimney(p, 60, 0, 11, 26, 9); eaveShadow(p, 3, 56, W - 6);
      p.rect(51, 64, 20, 32, C.k0); p.rect(52, 63, 18, 1, C.k0); p.rect(51, 66, 20, 5, C.k0); p.rect(54, 76, 14, 20, C.a0); p.rect(56, 80, 10, 16, C.a1); p.rect(58, 84, 6, 12, C.a2); p.dither(53, 71, 16, 5, C.a0, 2); p.dither(55, 76, 12, 4, C.a1, 2); flame(p, 61, 90, 0, 7, 7);
      p.rect(50, 62, 22, 2, C.s2); p.rect(49, 60, 2, 36, C.s1); p.rect(71, 60, 2, 36, C.s0);
      win(p, 9, 70, 5, 6, true); door(p, dx + 1, 12, 20, g); p.rect(26, 56, 2, 2, C.s2); p.rect(8, 80, 6, 2, C.s3); // horseshoe sign
      p.rect(28, 66, 8, 2, C.e0); p.line(32, 67, 32, 74, C.e0); p.rect(30, 72, 6, 4, C.s2); p.hline(30, 72, 6, C.s3); p.set(31, 73, C.s4);
      break;
    }
    case "cookhouse": {
      plankWall(p, 3, 54, W - 6, H - 54, 4); roof(p, 0, 12, W - 1, 58, 6, "thatch", 3); chimney(p, 8, 0, 9, 24, 12); eaveShadow(p, 3, 58, W - 6);
      p.rect(3, 80, W - 6, 16, C.s1); stoneWall(p, 3, 82, W - 6, 14, 6, true);
      win(p, 40, 66, 7, 6, true); win(p, 52, 66, 6, 6, true); door(p, dx + 2, 12, 20, g);
      for (let i = 0; i < 4; i++) { p.vline(36 + i * 3, 58, 4 + (i % 2), C.e2); p.set(36 + i * 3, 62 + (i % 2), i % 2 ? C.g2 : C.e3); } p.rect(2, 90, 5, 6, C.e1); p.rect(2, 90, 5, 2, C.e2);
      break;
    }
    case "house": {
      plankWall(p, 3, 54, W - 6, H - 54, 14); roof(p, 0, 14, W - 1, 58, 6, "thatch", 7); chimney(p, 44, 2, 8, 22, 21); eaveShadow(p, 3, 58, W - 6);
      p.rect(3, 84, W - 6, 12, C.s1); stoneWall(p, 3, 84, W - 6, 12, 14, true);
      win(p, 10, 66, 6, 7, true); win(p, 46, 66, 6, 7, false); door(p, dx + 2, 12, 20, g); p.rect(8, 76, 10, 3, C.e0); p.set(9, 75, C.g2); p.set(12, 75, C.s4); p.set(15, 75, C.v0); p.set(10, 74, C.g3);
      break;
    }
    case "inn": {
      stoneWall(p, 3, 60, W - 6, H - 60, 20); plaster(p, 3, 40, W - 6, 22, 22); beams(p, 3, 40, W - 6, 22, 14); roof(p, 0, 4, W - 1, 44, 12, "slate", 5); chimney(p, 70, 0, 9, 14, 33); eaveShadow(p, 3, 44, W - 6);
      for (const x of [12, 30, 62, 78]) { win(p, x, 49, 5, 6, true); } for (const x of [12, 78]) win(p, x, 70, 6, 7, true);
      door(p, dx + 2, 12, 22, g); p.rect(dx - 8, 63, 2, 12, C.e1); p.rect(dx - 8, 62, 12, 2, C.e1); p.rect(dx - 6, 66, 6, 6, C.e2); p.rect(dx - 5, 67, 4, 2, C.s4); p.rect(dx - 5, 70, 4, 1, C.s3); // tankard sign
      p.rect(dx + 18, 70, 2, 3, C.s1); p.rect(dx + 17, 66, 4, 5, C.a2); p.rect(dx + 18, 67, 2, 3, C.a1); p.rect(dx + 17, 65, 4, 1, C.s1); // lantern
      p.rect(3, 90, 8, 6, C.e1); p.rect(3, 90, 8, 2, C.e2);
      break;
    }
    case "ruin_hall": {
      const jag = (i: number): number => { if (i < 24) return 4 + (hash(i >> 1, 3) % 5) + (i > 17 ? (i - 17) * 4 : 0); if (i < 56) return 52 + (hash(i >> 2, 9) % 9); if (i < 82) return 40 + (hash(i >> 1, 5) % 10); return 62 + (hash(i >> 1, 6) % 14) - (i > 90 ? 6 : 0); };
      stoneWall(p, 2, 0, W - 4, H, 41, true, jag); p.vline(2, 4, 108, C.s2); p.vline(3, 6, 106, C.s1);
      // surviving roof slab with a hole and bare rafters
      roof(p, 54, 24, 88, 52, 8, "slate", 9); p.g.clearRect(66, 30, 14, 12); for (let i = 0; i < 5; i++) p.line(58 + i * 7, 52, 62 + i * 5, 24, C.e0); p.rect(60, 36, 26, 2, C.e0); p.rect(66, 44, 10, 2, C.e0); p.set(70, 33, C.e1);
      // tower slit and broken windows
      p.rect(9, 22, 4, 10, C.k0); p.rect(10, 20, 2, 2, C.k0); p.rect(8, 32, 6, 1, C.s2); p.set(11, 28, C.w2);
      for (const x of [34, 68, 82]) { p.rect(x, 72, 6, 11, C.k0); p.rect(x + 1, 70, 4, 2, C.k0); p.rect(x - 1, 83, 8, 2, C.s2); p.vline(x - 1, 72, 11, C.s2); p.vline(x + 6, 72, 11, C.s1); p.set(x + 3, 78, C.w2); }
      // pointed arch doorway
      for (let k = 0; k < 8; k++) { const hw = Math.min(8, 3 + k * 0.9); p.rect(Math.round(dx + 8 - hw), 56 + k, Math.round(hw * 2), 1, C.k0); }
      p.rect(dx, 64, 16, 32, C.k0); p.rect(dx - 3, 62, 3, 34, C.s2); p.vline(dx - 3, 62, 34, C.s3); p.rect(dx + 16, 64, 3, 32, C.s1); p.vline(dx + 18, 64, 32, C.s0);
      for (let k = 0; k < 9; k++) { const hw = Math.min(8, 3 + k * 0.9); p.set(Math.round(dx + 8 - hw) - 1, 56 + k, C.s3); p.set(Math.round(dx + 8 + hw), 56 + k, C.s1); } p.hline(dx + 4, 55, 8, C.s3); p.rect(dx + 6, 52, 4, 3, C.s2);
      p.rect(dx + 2, 91, 12, 5, C.k2); p.set(dx + 6, 86, C.a1); p.set(dx + 9, 89, C.a1); p.set(dx + 7, 92, C.a2); p.set(dx + 8, 92, C.a1); p.rect(dx - 2, 95, 20, 1, C.s2); p.rect(dx - 4, 96, 24, 1, C.s1);
      // buttress, fallen masonry, ivy
      p.rect(28, 76, 5, 36, C.s1); p.vline(28, 76, 36, C.s2); p.rect(26, 106, 9, 5, C.s1);
      for (const [x, y, w, h] of [[6, 104, 10, 7], [18, 108, 7, 4], [74, 106, 11, 5], [58, 110, 6, 2], [89, 103, 5, 8], [40, 109, 8, 2]] as number[][]) { p.rect(x!, y!, w!, h!, C.s1); p.hline(x!, y!, w!, C.s2); p.hline(x!, y! + h! - 1, w!, C.s0); p.set(x! + 1, y! + 1, C.s3); }
      ivy(p, 6, 14, 90, 0.5); ivy(p, 22, 34, 50, 2); ivy(p, 56, 62, 26, 4); ivy(p, 90, 58, 40, 1); ivy(p, 72, 50, 14, 3); p.dither(2, 98, W - 4, 13, C.g1, 1); p.rect(44, 107, 12, 3, C.g1); p.rect(46, 106, 5, 1, C.g2); p.rect(4, 100, 6, 2, C.g2);
      break;
    }
  }
  return { c: p.c, ax: 0, ay: H };
}
