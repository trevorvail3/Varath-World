/** Style A buildings: half-timbered plaster / dressed stone, hip roofs of real shingle rows, lit windows, signs, chimneys. */
import { BUILDING_SHAPES, type BuildingKind } from "../types.ts";
import type { Sprite } from "../kit.ts";
import { Buf, H, R, mixC, mixH, selout, toHex, type Ramp } from "./a-pal.ts";
import { flame, groundShadow, shingles, stoneBlocks, thatch } from "./a-draw.ts";

const TERRA: Ramp = ["#3a1a2e", "#80402e", "#b8603a", "#dc8a4a", "#f8bc70"];
const CHAR: Ramp = ["#1c1a30", "#34345a", "#4e5280", "#74789e", "#a8aecc"];
const GLASS = ["#a86a34", "#ffb84a", "#ffd870", "#fff0a8"];
const W_ = R.wood;

function roofHip(b: Buf, x0: number, x1: number, yTop: number, yBot: number, ramp: Ramp | "thatch", seed: number, inset = 10, skipSide = false): void {
  const w = x1 - x0, h = yBot - yTop; const t = new Buf(w, h); const rp: Ramp = ramp === "thatch" ? R.thatch : ramp;
  if (ramp === "thatch") thatch(t, 0, 0, w, h, R.thatch, seed); else shingles(t, 0, 0, w, h, ramp, 4, 6, seed);
  for (let y = 0; y < h; y++) {
    const k = y / (h - 1); const left = Math.round(inset * (1 - k)), right = w - 1 - left;
    for (let x = left; x <= right; x++) {
      let c = t.d[y * w + x]!; const sw = skipSide ? 0 : 5 + Math.round(k * 2);
      if (x - left < sw) c = mixC(c, rp[4]!, 0.2); else if (right - x < sw) c = mixC(c, rp[0]!, 0.38);
      b.d[(yTop + y) * b.w + x0 + x] = c;
    }
    if (!skipSide) { const sw = 5 + Math.round(k * 2); b.set(x0 + right - sw, yTop + y, rp[1]!); }
  }
  b.hl(x0 + inset, yTop, w - inset * 2, rp[4]!).hl(x0 + inset - 1, yTop + 1, w - inset * 2 + 2, rp[3]!).hl(x0 + inset - 1, yTop + 2, w - inset * 2 + 2, rp[1]!);
  for (let x = x0 + inset + 2; x < x1 - inset - 1; x += 4) b.set(x, yTop + 1, rp[4]!).set(x + 1, yTop + 2, rp[0]!);
  b.hl(x0, yBot - 1, w, rp[0]!).hl(x0, yBot - 2, w, rp[1]!);
}
function plaster(b: Buf, x: number, y: number, w: number, h: number, seed: number, warm = 0): void {
  const p = R.plaster; b.rect(x, y, w, h, warm ? mixH(p[3]!, "#f0c898", warm) : p[3]!);
  for (let i = 0; i < w * h / 26; i++) b.set(x + H(w, seed, i), y + H(h, seed, i, 3), i % 3 ? p[2]! : p[4]!);
  b.rect(x, y, w, 3, p[2]!).hl(x, y + 3, w, mixH(p[2]!, p[3]!, 0.5)); for (let i = 0; i < w; i += 5) b.set(x + i + H(3, i, seed), y + 4 + H(3, i), p[2]!);
}
function beam(b: Buf, x: number, y: number, w: number, h: number): void { b.rect(x, y, w, h, W_[1]!); if (w > h) b.hl(x, y, w, W_[2]!).hl(x, y + h - 1, w, W_[0]!); else b.vl(x, y, h, W_[2]!).vl(x + w - 1, y, h, W_[0]!); }
function brace(b: Buf, x0: number, y0: number, x1: number, y1: number): void { b.line(x0, y0, x1, y1, W_[1]!); b.line(x0 + 1, y0, x1 + 1, y1, W_[2]!); }
function windowA(b: Buf, x: number, y: number, shutter: string | null, box = true, w = 10, h = 12): void {
  if (shutter) { const sr = [mixH(shutter, "#2a1650", 0.5), mixH(shutter, "#2a1650", 0.25), shutter, mixH(shutter, "#fff0c0", 0.3)]; for (const sx of [x - 4, x + w + 1]) { b.rect(sx, y, 3, h, sr[2]!).vl(sx, y, h, sr[3]!).vl(sx + 2, y, h, sr[1]!); for (let k = 2; k < h - 1; k += 3) b.hl(sx, y + k, 3, sr[0]!); } }
  b.rect(x - 1, y - 1, w + 2, h + 2, W_[1]!).hl(x - 1, y - 1, w + 2, W_[3]!);
  for (let j = 0; j < h; j++) b.hl(x, y + j, w, j < 3 ? GLASS[3]! : j < h - 4 ? GLASS[2]! : GLASS[1]!);
  b.vl(x + (w >> 1), y, h, W_[1]!).hl(x, y + (h >> 1) - 1, w, W_[1]!); b.set(x + 1, y + 1, "#ffffff").set(x + 2, y + 1, "#fff8d0").set(x + 1, y + 2, "#fff8d0"); b.hl(x, y + h - 1, w, GLASS[0]!);
  b.rect(x - 2, y + h, w + 4, 2, W_[3]!).hl(x - 2, y + h + 1, w + 4, W_[1]!);
  if (box) { b.rect(x - 2, y + h + 2, w + 4, 3, W_[2]!).hl(x - 2, y + h + 4, w + 4, W_[1]!); const fc = ["#e8484a", "#f6cc3c", "#f4f0ff", "#c878e8"]; for (let i = 0; i < w + 4; i += 2) { b.set(x - 2 + i, y + h + 1, i % 4 ? R.leaf[3]! : R.leaf[2]!); b.set(x - 2 + i + (i & 2 ? 1 : 0), y + h, fc[(i / 2 + 1) & 3]!); } }
}
function awning(b: Buf, x: number, y: number, w: number, ramp: Ramp, cream = "#f4ead0"): void {
  for (let j = 0; j < 7; j++) { const ins = Math.max(0, 2 - j); for (let i = ins; i < w - ins; i++) { const st = Math.floor(i / 4) & 1; b.set(x + i, y + j, j === 0 ? (st ? "#fff8e0" : ramp[3]!) : j > 4 ? (st ? "#c8b898" : ramp[1]!) : st ? cream : ramp[2]!); } }
  for (let i = 0; i < w; i += 4) { const st = Math.floor(i / 4) & 1; b.rect(x + i, y + 7, 4, 2, st ? cream : ramp[2]!).set(x + i + 3, y + 8, st ? "#c8b898" : ramp[1]!).hl(x + i + 1, y + 9, 2, st ? "#c8b898" : ramp[1]!); }
}
function door(b: Buf, x: number, yb: number, w = 12, h = 22, steps = true): void {
  const t = yb - h; b.rect(x - 2, t - 2, w + 4, h + 2, R.stone[2]!).vl(x - 2, t - 2, h + 2, R.stone[3]!).vl(x + w + 1, t - 2, h + 2, R.stone[1]!).hl(x - 1, t - 2, w + 2, R.stone[4]!);
  for (let j = 0; j < h; j++) { const rr = j < 3 ? 3 - j : 0; b.hl(x + rr, t + j, w - rr * 2, j < 1 ? W_[3]! : W_[2]!); }
  for (let i = 0; i < w; i += 4) b.vl(x + i, t + 3, h - 3, W_[1]!).vl(x + i + 1, t + 3, h - 3, W_[3]!);
  b.hl(x + 1, t + 7, w - 2, IRON_[2]!).hl(x + 1, t + h - 7, w - 2, IRON_[2]!).set(x + 1, t + 7, IRON_[4]!).set(x + 1, t + h - 7, IRON_[4]!); b.set(x + w - 3, t + 13, R.gold[3]!).set(x + w - 3, t + 14, R.gold[1]!);
  b.hl(x - 2, yb - 1, w + 4, R.stone[1]!); if (steps) { b.rect(x - 3, yb, w + 6, 2, R.stone[3]!).hl(x - 3, yb + 1, w + 6, R.stone[1]!).hl(x - 3, yb, w + 6, R.stone[4]!); }
}
const IRON_ = R.steel;
function chimney(b: Buf, x: number, yTop: number, w: number, h: number, seed: number, brick = false): void {
  const t = new Buf(w, h); if (brick) { t.rect(0, 0, w, h, "#8a3a3a"); for (let y = 0; y < h; y += 3) { t.hl(0, y, w, "#5a2430"); for (let xx = (y / 3 & 1) * 2; xx < w; xx += 4) t.vl(xx, y, 3, "#5a2430"); } for (let i = 0; i < w * h / 9; i++) t.set(H(w, seed, i), H(h, seed, i, 4), "#b85a46"); t.vl(0, 0, h, "#b85a46").vl(w - 1, 0, h, "#4a1a2e"); } else { stoneBlocks(t, 0, 0, w, h, seed, 4, R.stone, 0); }
  b.blit(t, x, yTop); b.rect(x - 1, yTop - 3, w + 2, 3, brick ? "#b85a46" : R.stone[3]!).hl(x - 1, yTop - 3, w + 2, brick ? "#d8806a" : R.stone[4]!).hl(x - 1, yTop - 1, w + 2, brick ? "#5a2430" : R.stone[1]!); b.rect(x + 1, yTop - 3, w - 2, 1, "#1a1028");
}
function lantern(b: Buf, x: number, y: number): void { b.vl(x, y - 3, 3, IRON_[2]!).rect(x - 1, y, 3, 4, IRON_[1]!).rect(x, y + 1, 1, 2, "#ffe890").set(x, y + 1, "#ffffff"); b.hl(x - 2, y - 3, 3, IRON_[2]!); }
function hangSign(b: Buf, x: number, y: number, icon: string): void {
  b.hl(x, y, 9, IRON_[2]!).vl(x, y, 4, IRON_[1]!); b.vl(x + 2, y + 1, 3, IRON_[0]!).vl(x + 7, y + 1, 3, IRON_[0]!);
  b.rect(x + 1, y + 4, 8, 9, W_[2]!).hl(x + 1, y + 4, 8, W_[3]!).hl(x + 1, y + 12, 8, W_[1]!).vl(x + 1, y + 4, 9, W_[3]!).vl(x + 8, y + 4, 9, W_[1]!);
  if (icon === "coin") { b.disc(x + 5, y + 8, 2.4, R.gold[3]!).set(x + 4, y + 7, R.gold[4]!).set(x + 5, y + 9, R.gold[1]!); }
  else if (icon === "anvil") { b.hl(x + 2, y + 7, 6, IRON_[3]!).hl(x + 4, y + 8, 3, IRON_[2]!).hl(x + 3, y + 9, 5, IRON_[1]!).set(x + 1, y + 7, IRON_[3]!); b.set(x + 5, y + 6, R.fire[3]!); }
  else if (icon === "bread") { b.ell(x + 5, y + 8, 3, 2, "#d8a050").hl(x + 3, y + 7, 4, "#f4d088").set(x + 6, y + 9, "#8a5a2a"); }
  else { b.rect(x + 3, y + 6, 4, 5, "#e8c870").hl(x + 3, y + 6, 4, "#fff4c0").rect(x + 7, y + 7, 2, 3, IRON_[3]!).hl(x + 3, y + 7, 4, "#fffce8"); }
}
function foundation(b: Buf, x: number, w: number, yb: number, seed: number): void { const t = new Buf(w, 7); stoneBlocks(t, 0, 0, w, 7, seed, 4, R.stone, 1); b.blit(t, x, yb - 7); b.hl(x, yb - 8, w, R.stone[4]!); b.hl(x, yb - 1, w, R.stone[0]!); }
function ivy(b: Buf, x: number, y: number, len: number, seed: number): void { for (let k = 0; k < len; k++) { b.set(x + (k % 5 === 2 ? 1 : 0), y + k, k % 3 === 0 ? "#6aa845" : "#2d6b3c"); if (k % 4 === 1) b.set(x + 1 + (k & 1), y + k, "#4f8a3c").set(x - 1, y + k + 1, "#2d6b3c"); } void seed; }

export function building(kind: BuildingKind): Sprite {
  const sh = BUILDING_SHAPES[kind]; const W = sh.w * 16, Ht = (sh.h + sh.up) * 16; const b = new Buf(W, Ht); const base = Ht; const dx = sh.door * 16;
  switch (kind) {
    case "shop": {
      const wt = base - 42; roofHip(b, 0, W, 6, wt + 4, R.roofRed, 1); chimney(b, 56, 2, 11, 24, 3);
      plaster(b, 4, wt, W - 8, 42, 2); beam(b, 4, wt, W - 8, 4); beam(b, 4, wt, 3, 42); beam(b, W - 7, wt, 3, 42); beam(b, 28, wt, 3, 42); beam(b, 49, wt, 3, 42); brace(b, 7, wt + 5, 14, wt + 12);
      windowA(b, 12, wt + 14, "#3a9a4a", true); windowA(b, 56, wt + 20, null, false, 14, 12); awning(b, 52, wt + 11, 22, R.roofRed);
      for (let i = 0; i < 3; i++) { const x = 58 + i * 4; b.rect(x, wt + 28, 3, 4, [R.fire[1]!, "#4a68b0", "#8ac043"][i]!).set(x, wt + 28, "#fff0c0"); } b.hl(55, wt + 32, 17, W_[3]!);
      door(b, dx + 2, base - 7, 12, 22); foundation(b, 4, W - 8, base, 2); hangSign(b, 63, wt - 2 + 8, "coin"); lantern(b, dx - 4, wt + 24); beam(b, 4, wt + 35, 20, 2);
      break;
    }
    case "smithy": {
      const wt = base - 42; roofHip(b, 0, W, 6, wt + 4, CHAR, 5); chimney(b, 54, -0, 14, 30, 7); b.set(60, 1, "#1a1028").set(61, 1, "#1a1028");
      stoneBlocks(b, 4, wt, W - 8, 42, 4, 5, R.stone, 5); b.hl(4, wt, W - 8, R.stone[4]!); beam(b, 4, wt, W - 8, 4); beam(b, 4, wt, 3, 42); beam(b, W - 7, wt, 3, 42); beam(b, 36, wt, 3, 42);
      // forge opening with glow
      b.rect(47, wt + 14, 24, 28, R.stone[3]!).rect(49, wt + 16, 20, 26, "#1a1028"); for (let y = 0; y < 22; y++) { const t = y / 22; const c = t < 0.4 ? mixH("#2a1020", R.fire[1]!, t / 0.4) : t < 0.75 ? mixH(R.fire[1]!, R.fire[3]!, (t - 0.4) / 0.35) : mixH(R.fire[3]!, "#fff2a8", (t - 0.75) / 0.25); b.hl(50, wt + 18 + y, 18, c); }
      for (let i = 0; i < 10; i++) b.set(51 + H(16, i), wt + 24 + H(14, i, 2), R.fire[4]!); b.rect(52, wt + 37, 14, 3, "#3a2030"); b.ell(60, wt + 41, 8, 2, R.fire[3]!);
      for (let i = 0; i < 9; i++) { const x = 49 + i * 2.5; b.vl(x, wt + 16, 3, IRON_[2]!); } b.hl(47, wt + 14, 24, R.stone[4]!); b.hl(46, wt + 13, 26, R.stone[3]!); b.vl(46, wt + 14, 28, R.stone[3]!); b.vl(71, wt + 14, 28, R.stone[1]!);
      b.rect(40, wt + 42 - 5, 4, 5, W_[2]!).hl(40, wt + 37, 4, W_[3]!); // anvil stand hint
      windowA(b, 44 - 28, wt + 16, "#8a6a48", false, 8, 10); door(b, dx + 2, base - 7, 12, 22); foundation(b, 4, W - 8, base, 4); hangSign(b, 33, wt + 6, "anvil"); lantern(b, dx + 20, wt + 18);
      for (let i = 0; i < 3; i++) { b.vl(8 + i * 4, wt + 5, 8, IRON_[2]!); b.set(8 + i * 4, wt + 13, IRON_[3]!); } b.hl(6, wt + 5, 12, W_[3]!);
      break;
    }
    case "cookhouse": {
      const wt = base - 42; roofHip(b, 0, W, 6, wt + 4, "thatch", 9, 8); chimney(b, 40, 0, 12, 22, 11, true);
      plaster(b, 4, wt, W - 8, 42, 6, 0.18); beam(b, 4, wt, W - 8, 4); beam(b, 4, wt, 3, 42); beam(b, W - 7, wt, 3, 42); beam(b, 36, wt, 3, 42); brace(b, W - 14, wt + 5, W - 9, wt + 12);
      windowA(b, 9, wt + 14, "#c8584a", true); windowA(b, 44, wt + 14, "#c8584a", true); awning(b, 5, wt + 8, 18, R.roofRed);
      door(b, dx + 2, base - 7, 12, 22); foundation(b, 4, W - 8, base, 6); hangSign(b, 34, wt + 6, "bread"); lantern(b, dx + 19, wt + 22);
      for (let i = 0; i < 3; i++) { b.vl(48 + i * 3, wt + 4, 5, "#8a6a48"); b.rect(47 + i * 3, wt + 9, 3, 4, "#b04a3a").set(47 + i * 3, wt + 9, "#d8705a"); }
      break;
    }
    case "house": {
      const wt = base - 42; roofHip(b, 0, W, 6, wt + 4, R.slate, 13, 8); chimney(b, 8, 4, 10, 20, 15);
      plaster(b, 4, wt, W - 8, 42, 8); beam(b, 4, wt, W - 8, 4); beam(b, 4, wt, 3, 42); beam(b, W - 7, wt, 3, 42); beam(b, 28, wt, 2, 42); beam(b, 50, wt, 2, 42); brace(b, 7, wt + 24, 14, wt + 34);
      windowA(b, 13, wt + 14, "#3a6ac0", true); windowA(b, 46, wt + 14, "#3a6ac0", true); door(b, dx + 2, base - 7, 12, 22); foundation(b, 4, W - 8, base, 8); lantern(b, dx + 19, wt + 22);
      ivy(b, 6, wt + 6, 22, 1); b.set(50, wt - 4, "#fff");
      break;
    }
    case "inn": {
      const wt = base - 42; roofHip(b, 0, W, 4, wt + 4, TERRA, 21, 12); chimney(b, 12, 0, 12, 24, 23);
      // dormer
      b.rect(40, 12, 16, 16, R.plaster[3]!); roofHip(b, 38, 58, 6, 18, TERRA, 29, 5, true); b.rect(43, 17, 10, 10, W_[1]!); b.rect(44, 18, 8, 8, GLASS[2]!).vl(48, 18, 8, W_[1]!).hl(44, 21, 8, W_[1]!).set(45, 19, "#fff"); b.hl(41, 27, 14, W_[3]!);
      plaster(b, 4, wt, W - 8, 42, 10, 0.1); beam(b, 4, wt, W - 8, 4); beam(b, 4, wt, 3, 42); beam(b, W - 7, wt, 3, 42); beam(b, 32, wt, 3, 42); beam(b, 61, wt, 3, 42); brace(b, 7, wt + 5, 14, wt + 12); brace(b, 80, wt + 12, 87, wt + 5);
      windowA(b, 13, wt + 14, "#8a48b0", true); windowA(b, 70, wt + 14, "#8a48b0", true); windowA(b, 40, wt + 14, null, false, 6, 10);
      door(b, dx + 2, base - 7, 12, 22); foundation(b, 4, W - 8, base, 10); hangSign(b, 66, wt + 6, "tankard"); lantern(b, dx - 4, wt + 22); lantern(b, dx + 19, wt + 22);
      break;
    }
    case "ruin_hall": {
      const wt = base - 54;
      // roof remnants: left half slate, right half collapsed rafters
      roofHip(b, 0, 56, 10, wt + 6, CHAR, 31, 10, true); for (const [hx, hy] of [[14, 22], [36, 28], [24, 36]] as [number, number][]) { b.rect(hx, hy, 7, 5, "#1a1028").hl(hx - 1, hy - 1, 9, CHAR[4]!); b.line(hx, hy + 5, hx + 6, hy, W_[1]!); }
      { const back = new Buf(40, 44); stoneBlocks(back, 0, 0, 40, 44, 21, 6, R.stone, 6); back.tint("#2a1c48", 0.55); for (let x = 0; x < 40; x++) { const top = 6 + H(8, x >> 2, 5) + (x > 28 ? (x - 28) * 2 : 0); for (let y = 0; y < Math.min(44, top); y++) back.clear(x, y); } b.blit(back, 54, wt - 30); }
      for (const [x0, y0, x1, y1] of [[56, wt - 4, 70, wt - 28], [64, wt - 2, 82, wt - 24], [74, wt, 90, wt - 14]] as [number, number, number, number][]) { b.line(x0, y0, x1, y1, W_[1]!); b.line(x0, y0 + 1, x1, y1 + 1, W_[2]!); b.line(x0, y0 + 2, x1, y1 + 2, W_[0]!); }
      b.line(60, wt - 6, 88, wt - 6, W_[2]!); b.line(60, wt - 5, 88, wt - 5, W_[0]!);
      stoneBlocks(b, 4, wt, W - 8, 54, 12, 6, R.stone, 14); for (let x = 74; x < 92; x += 1) { const cut = 4 + H(7, x >> 1, 3); for (let y = wt; y < wt + cut; y++) b.clear(x, y); }
      beam(b, 4, wt + 2, 60, 3); b.hl(4, wt, 66, R.stone[4]!);
      for (const wx of [14, 36, 72]) { b.rect(wx - 1, wt + 15, 12, 16, R.stone[4]!); b.rect(wx, wt + 17, 10, 14, "#241838"); for (let y = 0; y < 14; y++) b.hl(wx, wt + 17 + y, 10, mixH("#241838", "#4a3a78", y / 14 * 0.7)); b.ell(wx + 5, wt + 17, 5, 3, R.stone[4]!).ell(wx + 5, wt + 18, 4, 2.4, "#241838"); b.set(wx + 3, wt + 25, "#8a7ad8").set(wx + 6, wt + 26, "#b8a8f8"); }
      b.rect(dx + 1, wt + 22, 14, 32, R.stone[4]!); b.rect(dx + 2, wt + 24, 12, 30, "#120a22"); b.ell(dx + 8, wt + 25, 6, 4, R.stone[4]!).ell(dx + 8, wt + 26, 5, 3.4, "#120a22"); for (let y = 0; y < 30; y++) b.hl(dx + 2, wt + 24 + y, 12, mixH("#120a22", "#3a2a60", y / 30 * 0.6));
      b.set(dx + 6, wt + 40, "#8a7ad8").set(dx + 10, wt + 40, "#8a7ad8"); b.rect(dx - 1, base - 3, 18, 3, R.stone[3]!).hl(dx - 1, base - 3, 18, R.stone[4]!).hl(dx - 1, base - 1, 18, R.stone[1]!);
      b.rect(4, base - 6, 20, 6, R.stone[2]!).hl(4, base - 6, 20, R.stone[4]!); b.rect(76, base - 5, 14, 5, R.stone[2]!).hl(76, base - 5, 14, R.stone[4]!); b.rect(28, base - 3, 6, 3, R.stone[3]!); b.rect(64, base - 4, 5, 4, R.stone[1]!);
      ivy(b, 8, wt + 4, 30, 2); ivy(b, 52, wt + 6, 24, 3); ivy(b, 88, wt + 12, 16, 4); ivy(b, 24, wt + 2, 14, 5);
      for (let x = 6; x < 70; x += 7) b.set(x + H(3, x), wt - 1, "#4f8a3c").set(x + 1, wt - 1, "#6aa845");
      break;
    }
  }
  selout(b, 0.6); groundShadow(b, W / 2, base - 1, W / 2 + 1, 2.5, 70);
  void flame; void toHex;
  return { c: b.toCanvas(), ax: W >> 1, ay: Ht };
}
