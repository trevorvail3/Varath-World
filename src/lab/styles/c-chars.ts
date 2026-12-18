/** Style C characters: chunky blocky ~18x30 figures, big head (~1/4), colour-coded gear silhouettes. Canvas 44x54, feet centre (22,52). */
import { Px, hash, type Sprite } from "../kit.ts";
import type { Anim, CharSpec, Dir } from "../types.ts";
import { K, OL, SKIN, HAIR, ACC } from "./c-pal.ts";

export const CW = 44, CH = 54, CX = 22, YB = 51; // YB = feet bottom row; anchor ay = YB + 1
const TOP = YB - 29;
type V2 = [number, number];
const RAD = Math.PI / 180;

interface Look {
  body: [string, string, string]; pants: [string, string]; boots: [string, string]; belt: string; sleeve: [string, string]; bare: boolean;
  hat: "none" | "toque" | "floppy" | "helm" | "hood" | "wizard" | "cap"; hatCol: [string, string]; plume?: string; apron?: [string, string]; tabard?: [string, string]; pouch: boolean; beard: boolean; cane: boolean; hammer: boolean; ladle: boolean; cloak?: [string, string];
}

function look(s: CharSpec): Look {
  const acc = ACC[((s.accent % 8) + 8) % 8]!;
  const base: Look = { body: [acc[0], acc[1], acc[2]], pants: ["#6a4a30", "#4c3220"], boots: [K.leather2, "#3a2412"], belt: K.leather2, sleeve: [acc[0], acc[1]], bare: false, hat: "none", hatCol: [acc[0], acc[1]], pouch: false, beard: false, cane: false, hammer: false, ladle: false };
  if (s.outfit === "light") { base.body = [K.leather, K.leather2, "#b07a44"]; base.sleeve = [acc[0], acc[1]]; base.pants = ["#4a5a3a", "#34402a"]; base.belt = K.dark; }
  if (s.outfit === "heavy") { base.body = [K.iron1, K.iron2, K.steel]; base.sleeve = [K.iron1, K.iron2]; base.pants = [K.iron2, K.iron3]; base.boots = [K.iron3, "#3a4150"]; base.belt = K.iron3; base.hat = "helm"; base.hatCol = [K.iron1, K.iron2]; base.tabard = [acc[0], acc[1]]; }
  if (s.outfit === "robe") { base.body = [acc[0], acc[1], acc[2]]; base.hat = "wizard"; base.hatCol = [acc[0], acc[1]]; base.belt = K.yel2; }
  switch (s.role) {
    case "merchant": base.body = [K.blu, K.blu2, "#7ea4ff"]; base.sleeve = [K.blu, K.blu2]; base.hat = "floppy"; base.hatCol = [K.blu, K.blu2]; base.pouch = true; base.belt = K.yel2; base.pants = ["#4a4a6a", "#34344c"]; break;
    case "smith": base.body = ["#d8d0c0", "#b0a894", "#fff"]; base.sleeve = ["#d8d0c0", "#b0a894"]; base.bare = true; base.apron = [K.leather, K.leather2]; base.pants = ["#4a4450", "#322e3a"]; base.hammer = true; base.beard = true; base.hat = "none"; break;
    case "guard": base.tabard = [K.red, K.red2]; base.plume = K.red; break;
    case "cook": base.body = [K.white, "#c4c0b4", "#fff"]; base.sleeve = [K.white, "#c4c0b4"]; base.hat = "toque"; base.hatCol = [K.white, "#c4c0b4"]; base.apron = [K.white, "#d4d0c4"]; base.pants = ["#5a6a8a", "#44506a"]; base.ladle = true; break;
    case "villager": base.body = ["#9a7a4c", "#765a34", "#c8a46c"]; base.sleeve = ["#9a7a4c", "#765a34"]; base.hat = "none"; base.beard = s.sex === "m"; base.cane = true; base.belt = K.cream2; break;
    case "footpad": base.body = [K.rof_grn2, K.rof_grn3, K.grn]; base.sleeve = [K.rof_grn2, K.rof_grn3]; base.hat = "hood"; base.hatCol = [K.rof_grn2, K.rof_grn3]; base.pants = ["#3a3028", "#261e18"]; base.boots = ["#2a2018", "#16110e"]; base.belt = K.leather; base.cloak = [K.rof_grn3, "#103a1c"]; break;
  }
  return base;
}

interface Pose { bob: number; ll: number; lr: number; sl: number; sr: number; aw: V2; ao: V2; kneel: boolean; ang: number; wmode: "idle" | "swing" | "draw" | "cast" | "punch"; wf: number; lunge: number }
function pose(anim: Anim, f: number, dir: Dir, s: CharSpec): Pose {
  const P: Pose = { bob: 0, ll: 0, lr: 0, sl: 0, sr: 0, aw: [0, 0], ao: [0, 0], kneel: false, ang: -80, wmode: "idle", wf: 0, lunge: 0 };
  if (anim === "idle") { P.bob = f === 1 ? 1 : 0; P.aw = [0, f === 1 ? 1 : 0]; P.ao = [0, f === 1 ? 1 : 0]; }
  if (anim === "walk") {
    const c = f % 4; P.bob = c % 2 === 0 ? 1 : 0; P.ll = c === 0 ? 0 : c === 1 ? 3 : 0; P.lr = c === 2 ? 0 : c === 3 ? 3 : 0;
    if (dir === "l") { P.sl = [3, 0, -3, 0][c]!; P.sr = [-3, 0, 3, 0][c]!; P.ll = c === 1 ? 2 : 0; P.lr = c === 3 ? 2 : 0; } else { P.ll = c === 0 ? 2 : c === 1 ? 0 : 0; P.lr = c === 2 ? 2 : 0; }
    P.aw = [0, c === 0 || c === 1 ? -1 : 1]; P.ao = [0, c === 2 || c === 3 ? -1 : 1];
    if (dir === "l") { P.aw = [c === 0 ? -2 : c === 2 ? 2 : 0, 0]; P.ao = [c === 0 ? 2 : c === 2 ? -2 : 0, 0]; }
  }
  if (anim === "hurt") { P.bob = 1; P.aw = [-1, -3]; P.ao = [1, -3]; P.lunge = f === 0 ? 3 : 1; }
  if (anim === "attack") {
    const w = s.weapon; P.bob = f === 1 || f === 2 ? 1 : 0;
    if (w === "sword" || w === "pickaxe") { P.wmode = "swing"; P.wf = f; P.ang = [-118, -52, 28, -80][f]!; P.aw = [[-1, -7], [3, -4], [6, 0], [0, 0]][f] as V2; P.lunge = f === 2 ? 2 : 0; }
    else if (w === "bow") { P.wmode = "draw"; P.wf = f; P.aw = [[0, -4], [-1, -4], [0, -4], [0, 0]][f] as V2; P.ao = [[1, -4], [-1, -4], [4, -4], [0, 0]][f] as V2; }
    else if (w === "staff") { P.wmode = "cast"; P.wf = f; P.aw = [[0, -3], [0, -9], [0, -9], [0, 0]][f] as V2; P.lunge = 0; }
    else { P.wmode = "punch"; P.wf = f; P.aw = [[0, -2], [2, -3], [7, -2], [0, 0]][f] as V2; P.lunge = f === 2 ? 2 : 0; }
  }
  if (anim === "death") { P.kneel = f >= 1; P.bob = f === 0 ? 1 : 6; }
  return P;
}

/** thick 3-wide limb from (x0,y0) to (x1,y1) */
function limb(p: Px, x0: number, y0: number, x1: number, y1: number, c: [string, string], hand: string | null, vertical = true): void {
  const steep = Math.abs(y1 - y0) >= Math.abs(x1 - x0) || vertical;
  for (let k = -1; k <= 1; k++) p.line(x0 + (steep ? k : 0), y0 + (steep ? 0 : k), x1 + (steep ? k : 0), y1 + (steep ? 0 : k), k === 1 ? c[1] : c[0]);
  if (hand) { p.rect(x1 - 1, y1 - 1, 3, 3, hand); p.set(x1 + 1, y1 + 1, hand); }
}
function ln(p: Px, x0: number, y0: number, x1: number, y1: number, c: string): void { p.line(Math.round(x0), Math.round(y0), Math.round(x1), Math.round(y1), c); }

// ---------------------------------------------------------------- weapons
function sword(p: Px, hx: number, hy: number, a: number, len = 13): void {
  const dx = Math.cos(a * RAD), dy = Math.sin(a * RAD); const at = (t: number, o = 0): V2 => [Math.round(hx + dx * t - dy * o), Math.round(hy + dy * t + dx * o)];
  for (let t = -2; t <= 1; t += 0.5) { const [x, y] = at(t); p.set(x, y, K.leather2); }
  for (let o = -3; o <= 3; o++) { const [x, y] = at(2.5, o); p.set(x, y, o === 0 ? K.gold : K.gold2); }
  for (let t = 3.5; t <= 3.5 + len; t += 0.5) { const m = at(t); const e = at(t, 1); const e2 = at(t, -1); if (t < 3.5 + len - 2) { p.set(e2[0], e2[1], K.iron2); p.set(e[0], e[1], K.iron1); } p.set(m[0], m[1], K.steel); }
  const tip = at(4 + len); p.set(tip[0], tip[1], K.white);
}
function pick(p: Px, hx: number, hy: number, a: number): void {
  const dx = Math.cos(a * RAD), dy = Math.sin(a * RAD); const at = (t: number, o = 0): V2 => [Math.round(hx + dx * t - dy * o), Math.round(hy + dy * t + dx * o)];
  for (let t = -2; t <= 13; t += 0.5) { const [x, y] = at(t); p.set(x, y, K.wd1); const [x2, y2] = at(t, 1); p.set(x2, y2, K.wd2); }
  for (let o = -6; o <= 6; o++) { const bend = Math.abs(o) > 3 ? (Math.abs(o) - 3) * 0.8 : 0; const [x, y] = at(12 - bend, o); p.set(x, y, Math.abs(o) > 4 ? K.steel : K.iron1); const [x2, y2] = at(13 - bend, o); p.set(x2, y2, K.iron3); const [x3, y3] = at(11 - bend, o); p.set(x3, y3, K.iron2); }
}
function staff(p: Px, hx: number, hy: number, glow: [string, string, string], f: number, cast: boolean): void {
  p.rect(hx, hy - 24, 2, 33, K.wd1); p.vline(hx + 1, hy - 24, 33, K.wd2); p.rect(hx - 1, hy - 24, 4, 2, K.iron2);
  const oy = hy - 29; const r = cast && f >= 1 ? 4 : 3; p.disc(hx + 1, oy, r, glow[1]); p.disc(hx + 1, oy - 1 + 0, r - 1, glow[0]); p.set(hx, oy - 2, K.white); p.set(hx + 1, oy - 2, K.white);
  p.rect(hx - 2, oy + 3, 6, 2, K.iron2);
  if (cast && f >= 1) { const rr = f === 1 ? 6 : 9; for (let i = 0; i < 12; i++) { const th = (i / 12) * 6.283 + f; p.set(Math.round(hx + 1 + Math.cos(th) * rr), Math.round(oy + Math.sin(th) * rr), i % 2 ? K.white : glow[2]); } if (f === 2) for (let i = 0; i < 5; i++) p.rect(hx + 5 + i * 3, oy - 1 + (i % 2), 2, 2, glow[0]); }
}
function bow(p: Px, hx: number, hy: number, pull: number, dir: Dir, arrow: boolean, flying: boolean): void {
  const up = dir === "u"; const fx = dir === "l" ? -1 : 1;
  if (dir === "l") { // side: bow arc faces forward (left)
    for (let y = -8; y <= 8; y++) { const x = Math.round(-(8 - Math.abs(y) * 0.9) * 0.45 + (Math.abs(y) > 5 ? 1 : 0)); p.set(hx + x * -1 * -1 - 1, hy + y, K.wd1); p.set(hx + x - 0, hy + y, K.wd1); p.set(hx + x + 1, hy + y, K.wd2); }
    ln(p, hx + 1, hy - 8, hx + 3 + pull, hy, K.cream); ln(p, hx + 3 + pull, hy, hx + 1, hy + 8, K.cream);
    if (arrow) { const ax = hx + 3 + pull; p.hline(ax - 14 * (flying ? -1 : 1) * 0 - (flying ? 14 : 10), hy, flying ? 14 : 14, K.wdh); p.set(hx - (flying ? 16 : 11), hy, K.steel); p.set(hx - (flying ? 15 : 10), hy, K.iron1); p.set(ax - 1, hy - 1, K.red); p.set(ax, hy + 1, K.red); }
  } else {
    const sx = up ? -1 : 1; // bow arc bulges outward from body
    for (let y = -9; y <= 9; y++) { const x = Math.round(Math.sqrt(Math.max(0, 81 - y * y)) * 0.38) * sx; p.set(hx + x, hy + y, K.wd1); p.set(hx + x + sx, hy + y, K.wd2); if (Math.abs(y) < 3) p.set(hx + x - sx, hy + y, K.leather2); }
    ln(p, hx, hy - 9, hx - sx * pull * 0 - sx * 0, hy + 9, K.cream);
    if (arrow) { const ay0 = flying ? (up ? hy - 18 : hy + 4) : hy - 3; if (up) { p.vline(hx, flying ? hy - 22 : hy - 10, 14, K.wdh); p.set(hx, flying ? hy - 23 : hy - 11, K.steel); p.set(hx - 1, hy + 2, K.red); p.set(hx + 1, hy + 3, K.red); } else { p.vline(hx, ay0, 14, K.wdh); p.set(hx, ay0 + 14, K.steel); p.set(hx - 1, ay0 + 1, K.red); p.set(hx + 1, ay0, K.red); } }
  }
  void fx;
}
function shield(p: Px, x: number, y: number, acc: [string, string, string], w = 9, h = 12): void {
  p.rect(x, y + 1, w, h - 3, acc[0]); p.rect(x + 1, y, w - 2, 1, acc[0]); p.rect(x + 1, y + h - 2, w - 2, 1, acc[1]); p.rect(x + 2, y + h - 1, w - 4, 1, acc[1]); p.rect(x + w - 3, y + 1, 3, h - 3, acc[1]);
  p.rect(x, y, w, 1, K.steel); p.vline(x, y, h - 2, K.iron1); p.vline(x + w - 1, y, h - 2, K.iron2);
  const cx = x + (w >> 1), cy = y + (h >> 1) - 1; p.rect(cx - 1, cy - 3, 3, 7, K.yel); p.rect(cx - 3, cy - 1, 7, 3, K.yel); p.rect(cx, cy - 1, 1, 3, K.yel2);
}

// ---------------------------------------------------------------- head
function hairShape(p: Px, s: CharSpec, L: Look, dir: Dir, hx: number, hy: number): void {
  const [hc, hs] = HAIR[((s.hair % 8) + 8) % 8]!; const st = ((s.hairStyle % 4) + 4) % 4; const f = s.sex === "f"; const hatCovers = L.hat === "helm" || L.hat === "hood";
  if (hatCovers) return;
  if (dir === "u") {
    p.rect(hx - 5, hy, 10, 10, hc); p.rect(hx - 4, hy - 1, 8, 1, hc); p.rect(hx + 2, hy + 2, 3, 8, hs); p.hline(hx - 5, hy + 9, 10, hs);
    if (f && (st === 3 || st === 0)) { p.rect(hx - 5, hy + 8, 10, 6 + (st === 3 ? 4 : 0), hc); p.rect(hx + 1, hy + 9, 4, 5 + (st === 3 ? 4 : 0), hs); }
    if (f && st === 2) { p.disc(hx, hy - 2, 3, hc); p.set(hx + 1, hy - 2, hs); }
    return;
  }
  if (dir === "d") {
    if (st === 1 && !f) { p.rect(hx - 5, hy + 2, 2, 4, hc); p.rect(hx + 3, hy + 2, 2, 4, hc); p.rect(hx - 4, hy + 1, 8, 1, hs); }
    else {
      p.rect(hx - 5, hy + 1, 10, 3, hc); p.rect(hx - 4, hy, 8, 1, hc); p.rect(hx + 1, hy + 1, 4, 3, hs); p.hline(hx - 5, hy + 3, 10, hc);
      if (st === 2 && !f) { p.rect(hx - 5, hy + 3, 5, 2, hc); p.set(hx - 5, hy + 5, hc); p.rect(hx + 3, hy + 3, 2, 2, hs); }
      else if (st === 3 && !f) { p.rect(hx - 6, hy + 2, 2, 5, hc); p.rect(hx + 4, hy + 2, 2, 5, hs); p.set(hx - 3, hy + 4, hc); p.set(hx, hy + 4, hc); p.set(hx + 2, hy + 4, hc); }
      else { p.rect(hx - 5, hy + 4, 2, 2 + (f ? 1 : 0), hc); p.rect(hx + 3, hy + 4, 2, 2 + (f ? 1 : 0), hs); p.set(hx - 3, hy + 4, hc); p.set(hx + 2, hy + 4, hs); }
    }
    if (f) {
      if (st === 3) { p.rect(hx - 6, hy + 3, 2, 12, hc); p.rect(hx + 4, hy + 3, 2, 12, hs); p.rect(hx - 4, hy + 3, 3, 2, hc); }
      else if (st === 1) { p.rect(hx - 6, hy + 3, 2, 8, hc); p.rect(hx + 4, hy + 3, 2, 8, hs); }
      else if (st === 2) { p.disc(hx, hy - 2, 3, hc); p.set(hx + 1, hy - 3, hs); p.rect(hx - 6, hy + 3, 1, 4, hc); p.rect(hx + 5, hy + 3, 1, 4, hs); }
      else { p.rect(hx + 4, hy + 4, 2, 9, hs); p.rect(hx + 5, hy + 12, 1, 3, hs); p.rect(hx - 6, hy + 3, 2, 4, hc); }
    }
  } else { // side (facing left)
    p.rect(hx - 4, hy + 1, 9, 3, hc); p.rect(hx - 3, hy, 7, 1, hc); p.rect(hx + 1, hy + 1, 5, 9 + (f && st === 3 ? 6 : 0), hc); p.rect(hx + 3, hy + 3, 3, 7 + (f && st === 3 ? 6 : 0), hs); p.rect(hx - 5, hy + 3, 3, 1, hc);
    if (f && st === 0) { p.rect(hx + 5, hy + 4, 3, 8, hc); p.rect(hx + 6, hy + 8, 2, 4, hs); }
    if (f && st === 2) { p.disc(hx + 3, hy - 1, 3, hc); }
    if (f && st === 1) p.rect(hx + 1, hy + 8, 6, 3, hs);
    if (st === 1 && !f) { p.rect(hx - 4, hy + 1, 9, 1, hc); p.rect(hx - 3, hy + 2, 4, 1, K.black); p.rect(hx - 4, hy + 2, 3, 1, SKIN[((s.skin % 6) + 6) % 6]![0]); }
    if (st === 3 && !f) p.rect(hx - 5, hy + 2, 3, 3, hc);
  }
}
function drawHead(p: Px, s: CharSpec, L: Look, dir: Dir, hx: number, hy: number): void {
  const [sk, ss] = SKIN[((s.skin % 6) + 6) % 6]!; const eye = "#241814"; const [hc, hs] = HAIR[((s.hair % 8) + 8) % 8]!;
  const masked = L.hat === "hood"; const helm = L.hat === "helm";
  if (dir === "d") {
    p.rect(hx - 5, hy + 3, 10, 7, sk); p.rect(hx + 3, hy + 4, 2, 6, ss); p.hline(hx - 4, hy + 10, 8, ss);
    p.g.clearRect(hx - 5, hy + 9, 1, 1); p.g.clearRect(hx + 4, hy + 9, 1, 1);
    p.set(hx - 3, hy + 6, eye); p.set(hx - 3, hy + 7, eye); p.set(hx + 2, hy + 6, eye); p.set(hx + 2, hy + 7, eye);
    if (s.sex === "f") { p.set(hx - 3, hy + 5, eye); p.set(hx + 2, hy + 5, eye); p.hline(hx - 1, hy + 9, 2, K.red2); } else p.hline(hx - 1, hy + 9, 2, ss);
    if (L.beard) { p.rect(hx - 4, hy + 8, 8, 3, hc); p.rect(hx - 3, hy + 11, 6, 2, hc); p.rect(hx + 1, hy + 9, 3, 4, hs); p.hline(hx - 1, hy + 8, 2, ss); }
  } else if (dir === "l") {
    p.rect(hx - 5, hy + 3, 9, 7, sk); p.rect(hx + 2, hy + 4, 2, 6, ss); p.hline(hx - 4, hy + 10, 7, ss); p.set(hx - 6, hy + 7, sk); p.set(hx - 6, hy + 8, ss); p.set(hx - 3, hy + 6, eye); p.set(hx - 3, hy + 7, eye); p.hline(hx - 4, hy + 9, 2, ss);
    p.g.clearRect(hx - 5, hy + 9, 1, 1);
    if (L.beard) { p.rect(hx - 5, hy + 8, 5, 4, hc); p.rect(hx - 1, hy + 8, 3, 3, hs); }
  } else { p.rect(hx - 5, hy + 3, 10, 7, sk); p.rect(hx - 4, hy + 10, 8, 1, ss); }
  if (!helm && !masked) hairShape(p, s, L, dir, hx, hy);
  // headgear
  const [h0, h1] = L.hatCol;
  switch (L.hat) {
    case "toque": p.rect(hx - 4, hy - 1, 8, 5, h0); p.rect(hx - 6, hy - 6, 12, 5, h0); p.rect(hx + 2, hy - 5, 4, 6, h1); p.hline(hx - 5, hy + 3, 10, h1); p.hline(hx - 6, hy - 6, 8, "#fff"); p.rect(hx - 5, hy + 1, 10, 2, h0); break;
    case "floppy": p.rect(hx - 8, hy + 1, 16, 3, h0); p.rect(hx - 8, hy + 3, 16, 1, h1); p.rect(hx - 5, hy - 5, 10, 6, h0); p.rect(hx + 1, hy - 5, 4, 6, h1); p.hline(hx - 5, hy - 1, 10, K.yel); p.line(hx + 4, hy - 4, hx + 8, hy - 9, K.yel); p.line(hx + 5, hy - 4, hx + 9, hy - 8, K.cream); break;
    case "cap": p.rect(hx - 5, hy, 10, 4, h0); p.rect(hx - 5, hy + 3, 10, 1, h1); break;
    case "wizard": p.rect(hx - 8, hy + 1, 16, 3, h0); p.rect(hx - 8, hy + 3, 16, 1, h1); poly(p, [[hx - 5, hy + 1], [hx + 5, hy + 1], [hx + 2, hy - 8], [hx + 5, hy - 12], [hx - 1, hy - 9]], h0); p.rect(hx + 1, hy - 4, 4, 5, h1); p.rect(hx - 5, hy - 1, 10, 2, K.yel); break;
    case "hood": {
      const hd = L.hatCol; p.rect(hx - 6, hy + 1, 12, 11, hd[0]); p.rect(hx - 5, hy, 10, 1, hd[0]); p.rect(hx + 2, hy + 1, 4, 11, hd[1]);
      if (dir === "d") { p.rect(hx - 4, hy + 4, 8, 6, sk); p.rect(hx - 4, hy + 8, 8, 4, "#2a2018"); p.rect(hx - 4, hy + 8, 8, 1, K.red2); p.set(hx - 3, hy + 6, eye); p.set(hx + 2, hy + 6, eye); p.set(hx - 3, hy + 5, K.white); p.set(hx + 2, hy + 5, K.white); p.rect(hx - 3, hy + 4, 6, 1, hd[1]); }
      else if (dir === "l") { p.rect(hx - 6, hy + 4, 5, 6, sk); p.rect(hx - 6, hy + 8, 5, 4, "#2a2018"); p.set(hx - 4, hy + 6, eye); p.set(hx - 4, hy + 5, K.white); p.rect(hx - 6, hy + 3, 6, 1, hd[1]); }
      break;
    }
    case "helm": {
      p.rect(hx - 6, hy + 1, 12, 10, K.iron1); p.rect(hx - 5, hy, 10, 1, K.iron1); p.rect(hx + 2, hy + 1, 4, 10, K.iron2); p.hline(hx - 6, hy + 1, 11, K.steel); p.rect(hx - 6, hy + 4, 12, 1, K.iron3); p.hline(hx - 5, hy + 11, 10, K.iron3);
      if (dir === "d") { p.rect(hx - 4, hy + 5, 8, 2, K.black); p.vline(hx, hy + 4, 7, K.iron2); p.rect(hx - 4, hy + 8, 8, 1, K.iron2); p.set(hx - 3, hy + 5, K.eyeR); p.set(hx + 2, hy + 5, K.eyeR); }
      else if (dir === "l") { p.rect(hx - 6, hy + 5, 6, 2, K.black); p.rect(hx - 6, hy + 7, 3, 4, K.iron2); p.set(hx - 5, hy + 5, K.eyeR); }
      if (L.plume) { p.rect(hx - 1, hy - 4, 3, 4, L.plume); p.rect(hx, hy - 5, 2, 1, L.plume); if (dir === "l") { p.rect(hx + 1, hy - 3, 4, 3, L.plume); p.rect(hx + 4, hy - 1, 3, 4, K.red2); } else p.rect(hx + 1, hy - 4, 2, 4, K.red2); } else { p.rect(hx - 1, hy - 1, 3, 2, K.iron3); }
      break;
    }
  }
}
function poly(p: Px, pts: [number, number][], col: string): void {
  const ys = pts.map((q) => q[1]); const y0 = Math.floor(Math.min(...ys)), y1 = Math.ceil(Math.max(...ys));
  for (let y = y0; y <= y1; y++) { const xs: number[] = []; const yc = y + 0.5; for (let i = 0; i < pts.length; i++) { const a = pts[i]!, b = pts[(i + 1) % pts.length]!; if ((a[1] <= yc && b[1] > yc) || (b[1] <= yc && a[1] > yc)) xs.push(a[0] + ((yc - a[1]) / (b[1] - a[1])) * (b[0] - a[0])); } xs.sort((m, n) => m - n); for (let i = 0; i + 1 < xs.length; i += 2) { const xa = Math.round(xs[i]!), xb = Math.round(xs[i + 1]!); if (xb > xa) p.hline(xa, y, xb - xa, col); } }
}

// ---------------------------------------------------------------- body
function drawBody(p: Px, s: CharSpec, anim: Anim, f: number, dir: Dir): void {
  const L = look(s); const P = pose(anim, f, dir, s); const cx = CX; const female = s.sex === "f"; const acc = ACC[((s.accent % 8) + 8) % 8]!;
  const bob = P.bob; const ty = TOP + 10 + bob; const hy = TOP + bob + (P.kneel ? 0 : 0); const sy = ty + 1; const heavy = s.outfit === "heavy"; const robe = s.outfit === "robe"; const sk = SKIN[((s.skin % 6) + 6) % 6]![0];
  const legTop = TOP + 21 + (P.kneel ? 5 : 0); const legH = 9 - (P.kneel ? 5 : 0);
  const lunge = P.lunge * (dir === "l" ? -1 : dir === "u" ? 0 : 0); const lx = dir === "l" ? lunge : 0;
  const longGown = robe || (s.role === "villager");
  const handSk = L.bare ? sk : (heavy ? K.iron3 : sk);
  const weapon = s.weapon; const sideW = dir === "u" ? 1 : -1; // screen side of weapon hand for d/u
  const showWeapon = anim !== "death" || f < 2;
  // ----- legs -----
  const leg = (x: number, lift: number, shade: boolean, hgt = legH): void => {
    const h = Math.max(2, hgt - lift); const c = shade ? L.pants[1] : L.pants[0]; p.rect(x, legTop, 4, h, c);
    const bh = Math.min(3, h); p.rect(x - (dir === "l" ? 1 : 0), legTop + h - bh, 4 + (dir === "l" ? 1 : 0), bh, shade ? L.boots[1] : L.boots[0]); p.hline(x - (dir === "l" ? 1 : 0), legTop + h - bh, 4 + (dir === "l" ? 1 : 0), shade ? L.boots[1] : K.leather);
    if (heavy) { p.rect(x, legTop + 2, 4, 1, K.iron1); p.set(x + 1, legTop + 4, K.steel); }
  };
  if (P.kneel) { // kneeling: thighs forward, shin on ground
    p.rect(cx - 5, TOP + 21 + bob - 4, 4, 5, L.pants[0]); p.rect(cx + 1, TOP + 21 + bob - 4, 4, 5, L.pants[1]); p.rect(cx - 5, YB - 3, 5, 3, L.boots[0]); p.rect(cx + 1, YB - 3, 5, 3, L.boots[1]);
  } else if (dir === "l") { leg(cx - 2 + P.sr + lx + 1, P.lr, true); leg(cx - 3 + P.sl + lx, P.ll, false); }
  else { leg(cx - 5, P.ll, false); leg(cx + 1, P.lr, true); }
  // ----- far weapon arm (side view) behind torso -----
  const handW: V2 = dir === "l" ? [cx - 8 + P.aw[0] + lx, sy + 10 + P.aw[1]] : [cx + sideW * 7 + P.aw[0] * -sideW * -1 * (dir === "u" ? -1 : 1), sy + 9 + P.aw[1]];
  const sleeve = L.bare ? [sk, SKIN[((s.skin % 6) + 6) % 6]![1]] as [string, string] : L.sleeve;
  const sleeveUp = L.bare ? ([L.body[0], L.body[1]] as [string, string]) : L.sleeve;
  if (dir === "l" && weapon !== "none" && showWeapon && !(weapon === "bow" || weapon === "staff")) limb(p, cx - 1 + lx, sy, handW[0] + 2, handW[1], [sleeve[1], sleeve[1]], handSk, false);
  // ----- torso -----
  const bw = dir === "l" ? 8 : 10; const bx = dir === "l" ? cx - 4 + lx : cx - 5;
  const torso = (): void => {
    if (longGown) { // robe: trapezoid to the ground
      const bottom = YB - (P.kneel ? 0 : 1); for (let y = ty; y <= bottom; y++) { const t = (y - ty) / (bottom - ty); const w = Math.round(bw / 2 + t * (dir === "l" ? 3 : (female ? 3 : 2))); p.hline(cx - w + (dir === "l" ? lx : 0), y, w * 2, L.body[0]); p.hline(cx + w - 3 + (dir === "l" ? lx : 0), y, 3, L.body[1]); }
      p.hline(cx - 7, bottom, 14, L.body[1]); if (dir === "d") { p.vline(cx, ty + 2, bottom - ty - 2, L.body[1]); p.hline(cx - 2, ty + 1, 4, sk); }
      p.rect(bx, ty + 8, bw, 2, L.belt); if (dir === "d") p.rect(cx - 1, ty + 8, 2, 2, K.gold);
      if (female && dir !== "l") { p.rect(bx + 1, ty + 8, bw - 2, 1, L.belt); }
      return;
    }
    p.rect(bx, ty, bw, 11, L.body[0]); p.rect(bx + bw - 3, ty, 3, 11, L.body[1]); p.hline(bx, ty + 10, bw, L.body[1]);
    if (female && !heavy) { p.g.clearRect(bx, ty + 5, 1, 4); p.g.clearRect(bx + bw - 1, ty + 5, 1, 4); }
    if ((dir as Dir) === "u") return void p.rect(bx + 1, ty + 8, bw - 2, 2, L.belt);
    if (heavy) { p.rect(bx, ty, bw, 4, K.iron1); p.rect(bx + 1, ty + 1, bw - 5, 1, K.steel); p.hline(bx, ty + 4, bw, K.iron3); if (L.tabard && dir === "d") { p.rect(cx - 2, ty + 4, 4, 7, L.tabard[0]); p.rect(cx + 1, ty + 4, 1, 7, L.tabard[1]); p.set(cx - 1, ty + 5, K.yel); } if (dir === "l") { p.rect(bx + 1, ty + 4, bw - 2, 7, L.tabard ? L.tabard[0] : L.body[0]); p.rect(bx + bw - 3, ty + 4, 2, 7, L.tabard ? L.tabard[1] : L.body[1]); } p.set(bx + 1, ty + 2, K.white); }
    else if (s.outfit === "light" || s.role === "footpad") { p.hline(bx, ty, bw, L.sleeve[0]); if (dir === "d") { p.line(bx + 1, ty + 1, bx + bw - 2, ty + 8, K.cream3); p.line(bx + bw - 2, ty + 1, bx + 1, ty + 8, K.leather2); } p.rect(bx, ty + 8, bw, 3, L.body[1]); }
    else if (dir === "d") { p.rect(cx - 2, ty, 4, 2, sk); p.set(cx - 1, ty + 1, SKIN[((s.skin % 6) + 6) % 6]![1]); p.vline(cx + 3, ty + 2, 6, acc[2]); p.set(bx + 1, ty + 2, L.body[2]); p.set(bx + 2, ty + 2, L.body[2]); }
    if (L.apron && dir !== "u") { p.rect(cx - 3, ty + 3, 6, 11, L.apron[0]); p.rect(cx + 1, ty + 3, 2, 11, L.apron[1]); p.hline(cx - 3, ty + 3, 6, L.apron[1]); if (s.role === "cook") { p.set(cx - 2, ty + 8, K.orn); p.set(cx - 1, ty + 9, K.orn2); } }
    p.rect(bx, ty + 8, bw, 2, L.belt); if (dir === "d") p.rect(cx - 1, ty + 8, 3, 2, heavy ? K.gold : K.yel);
    if (L.pouch && dir !== "u") { p.rect(cx + 3, ty + 9, 4, 5, K.leather); p.rect(cx + 3, ty + 9, 4, 1, K.yel2); p.set(cx + 5, ty + 12, K.yel); }
  };
  torso();
  // skirt for civil/light/heavy women
  if (female && !longGown) { const top = ty + 9; for (let y = top; y <= YB - 4 - (P.kneel ? -4 : 0); y++) { const t = y - top; const w = (dir === "l" ? 4 : 5) + Math.floor(t / 2); p.hline(cx - w + (dir === "l" ? lx : 0), y, w * 2, heavy ? K.iron2 : L.body[1] === acc[1] || true ? (heavy ? K.iron1 : L.body[0]) : L.body[0]); p.hline(cx + w - 3 + (dir === "l" ? lx : 0), y, 3, heavy ? K.iron3 : L.body[1]); }
    p.hline(cx - 7, YB - 4, 14, heavy ? K.iron3 : L.body[1]); if (dir !== "u") { p.rect(bx, ty + 8, bw, 2, L.belt); if (dir === "d") p.rect(cx - 1, ty + 8, 3, 2, K.yel); } if (L.apron && dir !== "u") p.rect(cx - 3, ty + 9, 6, 11, L.apron[0]); }
  if (L.cloak && dir === "u") { p.rect(cx - 6, ty - 1, 12, 22, L.cloak[0]); p.rect(cx + 2, ty - 1, 4, 22, L.cloak[1]); p.hline(cx - 6, ty + 20, 12, L.cloak[1]); }
  // ----- arms -----
  const armSide = (x: number, hand: V2, c: [string, string], shoulderPad: boolean): void => {
    limb(p, x, sy, hand[0], hand[1], c, handSk, true);
    if (shoulderPad && heavy) { p.rect(x - 2, sy - 2, 5, 4, K.iron1); p.rect(x - 2, sy - 2, 5, 1, K.steel); p.rect(x + 1, sy, 2, 2, K.iron2); }
    else if (L.bare && s.role === "smith") { /* bare forearms */ p.rect(x - 1, sy, 3, 3, L.body[0]); }
  };
  if (dir === "d" || dir === "u") {
    const wx = cx + sideW * 7, ox = cx - sideW * 7; // weapon side (screen), off-hand side
    const hw: V2 = [wx + (P.aw[0] * (dir === "u" ? -1 : 1)), sy + 9 + P.aw[1] + (P.aw[1] < -2 ? 0 : 0)];
    const ho: V2 = [ox + P.ao[0] * (dir === "u" ? -1 : 1), sy + 9 + P.ao[1]];
    armSide(ox, ho, sleeveUp, true); armSide(wx, hw, sleeveUp, true);
    handWeap = hw; handOff = ho;
  } else {
    // facing left: near (off/shield) arm in front of the torso, weapon arm already drawn behind
    const hn: V2 = [cx - 6 + lx + P.ao[0] + (P.wmode === "punch" ? 0 : 0), sy + 9 + P.ao[1]];
    limb(p, cx - 2 + lx, sy, hn[0], hn[1], sleeveUp, handSk, true);
    if (heavy) { p.rect(cx - 4 + lx, sy - 2, 5, 4, K.iron1); p.rect(cx - 4 + lx, sy - 2, 5, 1, K.steel); }
    if (weapon === "none" || weapon === "bow" || weapon === "staff") { const hw2: V2 = [cx - 8 + P.aw[0] + lx, sy + 10 + P.aw[1]]; limb(p, cx - 2 + lx, sy, hw2[0] + 1, hw2[1], sleeveUp, handSk, false); handWeap = hw2; } else handWeap = handW;
    handOff = hn;
  }
  // ----- head -----
  const headX = cx + (dir === "l" ? lx - 1 : 0) + (anim === "hurt" ? (dir === "l" ? 1 : -1) * 0 : 0);
  drawHead(p, s, L, dir, headX, hy + (L.cane && !L.hat ? 1 : 0));
  // ----- weapon / shield / props -----
  if (showWeapon) {
    const [hx0, hy0] = handWeap; const fl = dir === "l" ? -1 : 1; const ang = (a: number): number => (dir === "l" ? 180 - a : dir === "u" ? 180 - a : a);
    if (weapon === "sword") { const a = P.wmode === "swing" ? P.ang : (dir === "l" ? -78 : -102); sword(p, hx0, hy0 - 1, ang(a)); if (P.wmode === "swing" && (P.wf === 1 || P.wf === 2)) { for (let k = 0; k < 9; k++) { const aa = ((P.wf === 1 ? -110 : -50) + k * (P.wf === 1 ? 7 : 9)); const r = 15 + (k % 2); const xx = Math.round(hx0 + Math.cos(ang(aa) * RAD) * r), yy = Math.round(hy0 + Math.sin(ang(aa) * RAD) * r); p.set(xx, yy, k % 3 === 0 ? K.white : K.foam); } } }
    else if (weapon === "pickaxe") { pick(p, hx0, hy0 - 1, ang(P.wmode === "swing" ? P.ang : -75)); if (P.wmode === "swing" && P.wf === 2) for (let k = 0; k < 6; k++) p.set(hx0 + fl * (8 + k), hy0 + 8 - (k % 2) * 8 + 4, K.sh); }
    else if (weapon === "staff") staff(p, hx0 - (dir === "l" ? 0 : 1), hy0, ACC[((s.accent + 6) % 8)]!.length ? [K.mith, K.mith2, "#b8f4ff"] : [K.mith, K.mith2, "#b8f4ff"], P.wf, P.wmode === "cast");
    else if (weapon === "bow") { const w = P.wmode === "draw" ? P.wf : -1; bow(p, hx0 + (dir === "l" ? -1 : 0), hy0 - 2 + (w >= 0 ? -1 : 0), w === 1 ? 4 : w === 0 ? 2 : 0, dir, w === 0 || w === 1 || w === 2, w === 2); }
    else if (L.hammer) { p.rect(hx0, hy0 - 8, 2, 11, K.wd1); p.rect(hx0 - 2, hy0 - 11, 6, 4, K.iron1); p.rect(hx0 - 2, hy0 - 8, 6, 1, K.iron3); p.set(hx0 - 1, hy0 - 10, K.white); }
    else if (L.cane) { p.rect(hx0, hy0 - 12, 2, 18, K.wd1); p.vline(hx0 + 1, hy0 - 12, 18, K.wd2); p.rect(hx0 - 1, hy0 - 14, 4, 3, K.wd1); }
    else if (L.ladle) { p.rect(hx0, hy0 - 9, 2, 11, K.wd1); p.disc(hx0 + 1, hy0 - 10, 2, K.iron1); p.set(hx0 + 1, hy0 - 10, K.iron3); }
    if (s.shield && dir !== "l") shield(p, handOff[0] - 4 + (dir === "u" ? 0 : 1), handOff[1] - 6, [acc[0], acc[1], acc[2]], 9, 12);
    if (s.shield && dir === "l") shield(p, cx - 7 + lx, sy + 1, [acc[0], acc[1], acc[2]], 8, 12);
    if (P.wmode === "punch" && P.wf === 2) { p.rect(handWeap[0] - 1, handWeap[1] - 1, 4, 4, sk); }
  }
}
let handWeap: V2 = [0, 0], handOff: V2 = [0, 0];

// ---------------------------------------------------------------- transforms for death / outline
function shear(src: Px, k: number, pivot: number): Px {
  const o = new Px(src.w, src.h); for (let y = 0; y < src.h; y++) { const dx = Math.round((pivot - y) * k); o.g.drawImage(src.c, 0, y, src.w, 1, dx, y, src.w, 1); } return o;
}
function lie(src: Px, lift: number): Px {
  const o = new Px(src.w, src.h); const g = o.g; g.imageSmoothingEnabled = false; g.save(); g.translate(CX - 9, YB - 8 - lift); g.rotate(Math.PI / 2); g.translate(-CX, -(YB - 4)); g.drawImage(src.c, 0, 0); g.restore(); return o;
}

export function paintChar(spec: CharSpec, anim: Anim, frame: number, dir: Dir): Sprite {
  const raw = new Px(CW, CH); drawBody(raw, spec, anim, frame, dir);
  let out = raw;
  if (anim === "death") {
    if (frame === 0) out = shear(raw, 0.16, YB); else if (frame === 1) out = shear(raw, 0.1, YB); else if (frame === 2) out = lie(raw, 6); else out = lie(raw, 0);
  } else if (anim === "hurt") out = shear(raw, frame === 0 ? -0.1 : -0.05, YB);
  out.outline(OL, true);
  if (anim === "hurt") out.tint("#ff3030", frame === 0 ? 0.55 : 0.28);
  if (anim === "death" && frame === 0) out.tint("#ff3030", 0.3);
  void hash;
  return { c: out.c, ax: CX, ay: YB + 1 };
}
