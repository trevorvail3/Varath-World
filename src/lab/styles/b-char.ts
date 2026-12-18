/** Style B — characters + creatures. Canvas 24x26, body ~12x21 (3.5 heads), feet row 24, anchor (12,25). No outlines; the player owns the only saturated warm scarf/cloak. */
import { Px, type Sprite } from "../kit.ts";
import type { Anim, CharSpec, CreatureKind, Dir } from "../types.ts";
import { C, darker, lump } from "./b-pal.ts";

const CW = 24, CH = 26, FOOT = 24;
const SKIN = [C.e4, C.e3, C.e2, C.e1], HAIR = [C.k1, C.e0, C.e1, C.e3, C.s3, C.e2, C.s4, C.s4], ACC = [C.g2, C.v0, C.s3, C.e2, C.g1, C.s1];

interface Look { skin: string; skinD: string; hair: string; hairD: string; main: string; mainL: string; mainD: string; legs: string; legsD: string; boots: string; belt: string; trim: string; plate: boolean; robe: boolean; skirt: boolean; hood: boolean; helm: boolean; toque: boolean; cap: boolean; apron: string | null; scarf: boolean; beard: boolean; longHair: boolean; bun: boolean; f: boolean; stoop: number }

function look(s: CharSpec): Look {
  const skin = SKIN[s.skin % 4]!, hair = HAIR[s.hair % 8]!; const trim = ACC[s.accent % 6]!; const f = s.sex === "f";
  const L: Look = { skin, skinD: darker(skin), hair, hairD: darker(hair), main: C.s1, mainL: C.s2, mainD: C.s0, legs: C.e1, legsD: C.e0, boots: C.e0, belt: C.e2, trim, plate: false, robe: false, skirt: false, hood: false, helm: false, toque: false, cap: false, apron: null, scarf: s.role === "player", beard: false, longHair: false, bun: false, f, stoop: 0 };
  const hs = s.hairStyle % 4;
  if (hs === 1) { if (f) L.longHair = false; else L.beard = true; } if (hs === 2) L.longHair = true; if (hs === 3) L.bun = true;
  switch (s.outfit) {
    case "light": Object.assign(L, { main: C.e1, mainL: C.e2, mainD: C.e0, legs: C.e0, legsD: C.k2, boots: C.k2, belt: C.e3 }); break;
    case "heavy": Object.assign(L, { main: C.s2, mainL: C.s3, mainD: C.s1, legs: C.s1, legsD: C.s0, boots: C.s0, belt: C.s0, plate: true, helm: true }); break;
    case "robe": Object.assign(L, { main: s.role === "villager" ? C.g1 : C.v0, mainL: s.role === "villager" ? C.g2 : C.s2, mainD: s.role === "villager" ? C.g0 : C.k3, robe: true, belt: C.e2, legs: C.k3, legsD: C.k2, boots: C.k2 }); break;
    default:
      switch (s.role) {
        case "merchant": Object.assign(L, { main: C.v0, mainL: C.s2, mainD: C.k3, legs: C.k3, legsD: C.k2, belt: C.e3, cap: true }); break;
        case "smith": Object.assign(L, { main: C.e2, mainL: C.e3, mainD: C.e1, legs: C.e0, legsD: C.k2, apron: C.k3 }); break;
        case "cook": Object.assign(L, { main: C.g1, mainL: C.g2, mainD: C.g0, legs: C.k3, legsD: C.k2, apron: C.s4, toque: true }); break;
        case "footpad": Object.assign(L, { main: C.k3, mainL: C.s0, mainD: C.k2, legs: C.k2, legsD: C.k1, boots: C.k1, belt: C.e1, hood: true }); break;
        case "player": Object.assign(L, { main: C.s2, mainL: C.s3, mainD: C.s1 }); break;
        case "guard": break;
        default: break;
      }
  }
  if (s.role === "footpad") { L.hood = true; L.main = C.k3; L.mainL = C.s0; L.mainD = C.k2; }
  if (s.role === "villager") L.stoop = 1;
  if (f && !L.plate && !L.robe) L.skirt = true; if (f && (L.robe || L.plate)) L.skirt = true;
  return L;
}

interface Pose { by: number; drop: number; lL: number; lR: number; aL: number; aR: number; lean: number; swing: number; flash: number; lie: boolean; atk: number }

function pose(anim: Anim, f: number): Pose {
  const P: Pose = { by: 0, drop: 0, lL: 0, lR: 0, aL: 0, aR: 0, lean: 0, swing: 0, flash: 0, lie: false, atk: -1 };
  if (anim === "idle") { P.by = f % 2; P.aL = f % 2 ? 0 : 0; }
  else if (anim === "walk") { P.by = [0, -1, 0, 0, -1, 0][f % 6]!; P.lL = [0, 1, 1, 0, 0, 0][f % 6]!; P.lR = [0, 0, 0, 0, 1, 1][f % 6]!; P.aL = [0, 1, 1, 0, -1, -1][f % 6]!; P.aR = -P.aL; P.swing = [2, 1, 0, -1, -2, -1][f % 6]!; }
  else if (anim === "attack") { P.atk = f; P.by = [0, 0, 1, 0][f % 4]!; P.lean = [1, -1, -2, 0][f % 4]!; }
  else if (anim === "hurt") { P.flash = f === 0 ? 1 : 0; P.lean = f === 0 ? 2 : 1; P.by = f === 0 ? -1 : 0; }
  else { const fr = f % 4; P.lean = [2, 1, 0, 0][fr]!; P.drop = [1, 5, 0, 0][fr]!; P.lie = fr >= 2; P.by = 0; }
  return P;
}

// ----------------------------------------------------------------- weapons
function vec(ang: number, len: number): [number, number] { const a = (ang * Math.PI) / 180; return [Math.round(Math.cos(a) * len), Math.round(Math.sin(a) * len)]; }
function sword(p: Px, x: number, y: number, ang: number, len = 9): void {
  const [bx, by] = vec(ang, 2); const [ex, ey] = vec(ang, len); const [px, py] = vec(ang + 90, 2);
  p.line(x - Math.sign(bx), y - Math.sign(by), x + bx, y + by, C.e2); p.line(x + bx + px, y + by + py, x + bx - px, y + by - py, C.e3); const [sx, sy] = vec(ang, 3);
  p.line(x + sx, y + sy, x + ex, y + ey, C.s3); const [tx, ty] = vec(ang, len - 3); p.line(x + tx, y + ty, x + ex, y + ey, C.s4); p.set(x + ex, y + ey, C.s4);
}
function pick(p: Px, x: number, y: number, ang: number): void {
  const [ex, ey] = vec(ang, 9); p.line(x, y, x + ex, y + ey, C.e2); const [hx, hy] = vec(ang, 8); const [px, py] = vec(ang + 90, 4);
  p.line(x + hx - px, y + hy - py, x + hx + px, y + hy + py, C.s3); p.set(x + hx - px, y + hy - py, C.s4); p.set(x + hx + px, y + hy + py, C.s2); const [qx, qy] = vec(ang, 9); p.set(x + qx, y + qy, C.s2);
}
function staff(p: Px, x: number, y: number, tilt: number, glow: number): void {
  p.line(x - tilt, y + 8, x + tilt, y - 9, C.e2); p.line(x - tilt + 1, y + 8, x + tilt + 1, y - 9, C.e1); const ox = x + tilt, oy = y - 10;
  p.rect(ox - 1, oy - 1, 3, 3, C.w2); p.set(ox, oy, C.w3); p.set(ox - 1, oy - 1, C.s4); p.set(ox + 1, oy + 1, C.w1);
  if (glow) { for (const [dx, dy] of [[-3, -1], [3, 0], [0, -4], [-2, 2], [3, -3]] as const) if ((dx + glow) % 2) p.set(ox + dx, oy + dy, glow > 1 ? C.s4 : C.w3); }
}
function bow(p: Px, x: number, y: number, draw: number, fwd: number, vertical = true): void {
  // fwd = -1 (bulge left) or +1 ; vertical bow; draw 0..1 pulls the string back
  for (let k = -5; k <= 5; k++) { const bulge = Math.round(((25 - k * k) / 25) * 2); p.set(x + fwd * bulge, y + k, k % 2 ? C.e2 : C.e1); }
  const pull = Math.round(draw * 3); for (let k = -5; k <= 5; k++) { const sx = k === 0 ? x - fwd * (1 + pull) : x - fwd * (k * k < 4 ? 0 : 0); if (Math.abs(k) >= 5 || k === 0) p.set(sx, y + k, C.s3); }
  if (pull) { p.line(x - fwd * (1 + pull), y, x, y - 5, C.s3); p.line(x - fwd * (1 + pull), y, x, y + 5, C.s3); }
  void vertical;
}
function arrow(p: Px, x: number, y: number, fwd: number, len: number): void { for (let i = 0; i < len; i++) p.set(x + fwd * i, y, i === len - 1 ? C.s4 : i < 2 ? C.e3 : C.e2); p.set(x + fwd * (len), y, C.s4); }
function shield(p: Px, x: number, y: number, heavy: boolean, w = 7, h = 8): void {
  const base = heavy ? C.s2 : C.e2, rim = heavy ? C.s3 : C.e3, dk = heavy ? C.s1 : C.e1;
  for (let j = 0; j < h; j++) { const inset = j < 1 ? 1 : j >= h - 2 ? Math.min(2, j - (h - 3)) : 0; for (let i = inset; i < w - inset; i++) p.set(x + i, y + j, i === inset || j === 0 ? rim : i === w - inset - 1 || j >= h - 2 ? dk : base); }
  p.vline(x + (w >> 1), y + 1, h - 2, heavy ? C.s1 : C.e0); p.hline(x + 1, y + 3, w - 2, heavy ? C.s1 : C.e0); p.set(x + (w >> 1), y + 3, heavy ? C.s4 : C.s3);
}
function weaponPose(spec: CharSpec, pz: Pose, dir: Dir): { ang: number; hx: number; hy: number; fx: number } {
  // returns hand offset relative to the weapon-side shoulder and blade angle. dir d: shoulder at (16,ty+1); l: near hand ahead; u: behind.
  const a = pz.atk; const w = spec.weapon;
  const swordA = dir === "l" ? [-30, -125, 170, 125] : dir === "d" ? [-95, -80, 75, 100] : [-95, -110, -60, -80];
  const swordH = dir === "l" ? [[-3, 0], [-5, -3], [-8, 2], [-7, 4]] : dir === "d" ? [[1, -2], [1, -5], [0, 3], [0, 5]] : [[1, -2], [1, -5], [0, -2], [0, 0]];
  if (a < 0) return { ang: w === "pickaxe" ? (dir === "l" ? -125 : -68) : (dir === "l" ? -138 : -80), hx: dir === "l" ? -5 : 1, hy: dir === "l" ? 5 : 4, fx: 0 };
  if (w === "pickaxe") { const ang = [-70, -100, 60, 100][a]!; const h = swordH[a]!; return { ang: dir === "u" ? [-80, -100, -60, -80][a]! : ang, hx: h[0]!, hy: h[1]!, fx: a === 2 ? 1 : 0 }; }
  const h = swordH[a]!; return { ang: swordA[a]!, hx: h[0]!, hy: h[1]!, fx: a === 1 || a === 2 ? 1 : 0 };
}

// ----------------------------------------------------------------- body views
function head(p: Px, L: Look, hx: number, hy: number, view: "d" | "u" | "l"): void {
  // head box: 6 wide x 6 tall at (hx,hy)
  const sk = L.skin, sd = L.skinD;
  if (view === "d") {
    p.rect(hx, hy + 1, 6, 5, sk); p.vline(hx + 5, hy + 2, 4, sd); p.hline(hx + 1, hy + 5, 4, sd); p.hline(hx + 1, hy, 4, sk);
    if (!L.hood) { p.set(hx + 1, hy + 3, C.k0); p.set(hx + 4, hy + 3, C.k0); }
    if (L.hood) { p.rect(hx - 1, hy - 1, 8, 7, C.k3); p.rect(hx, hy - 1, 6, 1, C.s0); p.rect(hx + 1, hy + 1, 4, 4, C.k0); p.set(hx + 1, hy + 3, C.s4); p.set(hx + 4, hy + 3, C.s4); p.vline(hx - 1, hy, 6, C.s0); p.vline(hx + 6, hy, 6, C.k2); p.rect(hx + 1, hy + 5, 4, 1, C.k2); return; }
    if (L.helm) { p.rect(hx - 1, hy - 1, 8, 6, C.s2); p.hline(hx - 1, hy - 1, 8, C.s3); p.vline(hx - 1, hy, 5, C.s3); p.vline(hx + 6, hy, 5, C.s1); p.rect(hx + 1, hy + 2, 4, 1, C.k0); p.vline(hx + 3, hy + 2, 4, C.k1); p.rect(hx - 1, hy + 5, 2, 2, C.s1); p.rect(hx + 5, hy + 5, 2, 2, C.s0); p.set(hx + 2, hy, C.s4); return; }
    if (L.toque) { p.rect(hx, hy - 3, 6, 4, C.s4); p.rect(hx - 1, hy - 5, 8, 3, C.s4); p.hline(hx - 1, hy - 3, 8, C.s3); p.vline(hx + 6, hy - 5, 5, C.s3); p.hline(hx, hy, 6, C.s3); }
    else if (L.cap) { p.rect(hx - 1, hy - 1, 8, 2, L.trim === C.v0 ? C.v0 : C.v0); p.rect(hx, hy - 2, 6, 1, C.v0); p.hline(hx - 1, hy + 1, 8, C.k3); p.set(hx, hy - 2, C.s2); }
    else { p.rect(hx, hy - 1, 6, 2, L.hair); p.hline(hx, hy - 1, 6, L.hair); p.vline(hx, hy + 1, L.longHair ? 8 : 2, L.hair); p.vline(hx + 5, hy + 1, L.longHair ? 8 : 2, L.hairD); p.hline(hx + 1, hy + 1, 4, L.hairD); p.hline(hx + 2, hy - 1, 2, lightHair(L.hair)); if (L.longHair) { p.vline(hx - 1, hy + 1, 7, L.hair); p.vline(hx + 6, hy + 1, 7, L.hairD); } if (L.bun) { p.rect(hx + 2, hy - 3, 3, 2, L.hair); p.set(hx + 2, hy - 3, lightHair(L.hair)); } }
    if (L.beard) { p.rect(hx + 1, hy + 4, 4, 2, L.hair === C.k1 ? C.e0 : L.hair); p.set(hx + 2, hy + 6, L.hair); p.set(hx + 3, hy + 6, L.hair); p.hline(hx + 2, hy + 4, 2, sd); }
  } else if (view === "u") {
    p.rect(hx, hy, 6, 6, L.hair); p.vline(hx + 5, hy + 1, 5, L.hairD); p.hline(hx + 1, hy, 4, lightHair(L.hair)); p.hline(hx + 1, hy + 5, 4, L.hairD);
    if (L.hood) { p.rect(hx - 1, hy - 1, 8, 8, C.k3); p.vline(hx - 1, hy, 7, C.s0); p.vline(hx + 6, hy, 7, C.k2); p.hline(hx, hy - 1, 6, C.s0); p.vline(hx + 3, hy + 1, 5, C.k2); return; }
    if (L.helm) { p.rect(hx - 1, hy - 1, 8, 8, C.s2); p.vline(hx - 1, hy, 7, C.s3); p.vline(hx + 6, hy, 7, C.s1); p.hline(hx - 1, hy - 1, 8, C.s3); p.vline(hx + 3, hy, 7, C.s1); return; }
    if (L.toque) { p.rect(hx - 1, hy - 5, 8, 5, C.s4); p.vline(hx + 6, hy - 5, 5, C.s3); p.rect(hx, hy, 6, 1, C.s3); }
    if (L.cap) { p.rect(hx - 1, hy - 2, 8, 3, C.v0); p.set(hx, hy - 2, C.s2); }
    if (L.longHair) { p.rect(hx, hy + 6, 6, 5, L.hair); p.rect(hx + 1, hy + 11, 4, 1, L.hairD); p.vline(hx + 5, hy + 6, 5, L.hairD); p.vline(hx - 1, hy + 2, 5, L.hair); p.vline(hx + 6, hy + 2, 5, L.hairD); }
    if (L.bun) { p.rect(hx + 2, hy - 3, 3, 3, L.hair); p.set(hx + 2, hy - 3, lightHair(L.hair)); }
  } else {
    p.rect(hx, hy + 1, 6, 5, sk); p.rect(hx - 1, hy + 3, 1, 1, sk); // nose
    p.hline(hx + 1, hy + 5, 4, sd); p.set(hx + 1, hy + 3, C.k0);
    if (L.hood) { p.rect(hx - 1, hy - 1, 8, 7, C.k3); p.rect(hx, hy + 1, 3, 4, C.k0); p.set(hx + 1, hy + 3, C.s4); p.vline(hx + 6, hy, 6, C.k2); p.hline(hx, hy - 1, 7, C.s0); p.vline(hx - 1, hy + 1, 4, C.s0); p.set(hx - 2, hy + 3, C.k3); return; }
    if (L.helm) { p.rect(hx - 1, hy - 1, 8, 6, C.s2); p.hline(hx - 1, hy - 1, 8, C.s3); p.rect(hx - 1, hy + 2, 5, 1, C.k0); p.vline(hx - 1, hy, 3, C.s3); p.rect(hx + 3, hy + 3, 4, 4, C.s1); p.vline(hx + 6, hy, 6, C.s0); p.rect(hx - 1, hy + 3, 3, 3, C.s1); p.set(hx, hy + 1, C.s4); return; }
    if (L.toque) { p.rect(hx, hy - 3, 6, 4, C.s4); p.rect(hx - 1, hy - 5, 8, 3, C.s4); p.vline(hx + 6, hy - 5, 6, C.s3); p.hline(hx - 1, hy - 3, 8, C.s3); }
    else if (L.cap) { p.rect(hx - 1, hy - 1, 8, 2, C.v0); p.rect(hx, hy - 2, 6, 1, C.v0); p.hline(hx - 2, hy + 1, 4, C.k3); }
    else { p.rect(hx + 1, hy - 1, 6, 2, L.hair); p.rect(hx + 4, hy + 1, 3, 5, L.hair); p.vline(hx + 6, hy + 1, 5, L.hairD); p.vline(hx + 3, hy + 1, 3, L.hairD); p.set(hx, hy, L.hair); p.hline(hx + 1, hy + 1, 2, L.hairD); p.hline(hx + 2, hy - 1, 2, lightHair(L.hair)); if (L.longHair) { p.rect(hx + 4, hy + 5, 3, 6, L.hair); p.vline(hx + 6, hy + 5, 6, L.hairD); } if (L.bun) p.rect(hx + 4, hy - 3, 3, 3, L.hair); }
    if (L.beard) { p.rect(hx, hy + 4, 3, 2, L.hair === C.k1 ? C.e0 : L.hair); p.set(hx + 1, hy + 6, L.hair); p.set(hx - 1, hy + 4, L.hair); }
  }
}
const lightHair = (h: string): string => (h === C.k1 ? C.k3 : h === C.s4 ? C.s4 : h === C.e0 ? C.e1 : h === C.e1 ? C.e2 : h === C.e3 ? C.e4 : h === C.e2 ? C.e3 : h === C.s3 ? C.s4 : C.s3);

function legsFront(p: Px, L: Look, P: Pose, ty: number): void {
  const bottom = FOOT; const top = ty + 8; const draw = (x: number, lift: number, col: string, colD: string): void => {
    const b = bottom - lift; if (b < top) return; p.rect(x, top, 3, b - top + 1, col); p.vline(x + 2, top, b - top + 1, colD); p.rect(x - (L.plate ? 0 : 0), b - 1, 3, 2, L.boots); p.hline(x, b, 3, darker(L.boots)); p.set(x, b - 1, L.plate ? C.s2 : lightHair(L.boots));
  };
  draw(9, P.lL, L.legs, L.legsD); draw(12, P.lR, L.legsD, darker(L.legsD));
}
function legsSide(p: Px, L: Look, P: Pose, ty: number, walking: boolean): void {
  const top = ty + 8; const sw = walking ? P.swing : 0; const draw = (x: number, lift: number, col: string): void => { const b = FOOT - lift; if (b < top) return; p.rect(x, top, 3, b - top + 1, col); p.rect(x - 1, b - 1, 4, 2, L.boots); p.hline(x - 1, b, 4, darker(L.boots)); };
  draw(10 + sw, walking && P.swing < 0 ? 1 : 0, L.legsD); draw(10 - sw, walking && P.swing > 0 ? 1 : 0, L.legs); if (!walking) { p.rect(11, top, 3, FOOT - top + 1, L.legs); p.rect(10, FOOT - 1, 4, 2, L.boots); p.hline(10, FOOT, 4, darker(L.boots)); p.vline(11, top + 1, 5, L.legsD); }
}

function torsoFront(p: Px, L: Look, ty: number, spec: CharSpec): void {
  const f = L.f; const x0 = f ? 9 : 8, w = f ? 6 : 8;
  const row = (j: number, x: number, ww: number): void => { p.rect(x, ty + j, ww, 1, L.main); p.set(x, ty + j, L.mainL); p.set(x + 1, ty + j, j % 2 ? L.main : L.mainL); p.set(x + ww - 1, ty + j, L.mainD); p.set(x + ww - 2, ty + j, j % 2 ? L.mainD : L.main); };
  for (let j = 0; j < 8; j++) { if (L.skirt && j >= 6) break; row(j, x0, w); }
  if (L.plate) { p.rect(x0, ty, w, 3, C.s3); p.hline(x0, ty, w, C.s4); p.rect(x0, ty + 3, w, 3, C.s2); p.vline(x0 + (w >> 1), ty + 3, 4, C.s1); p.hline(x0, ty + 6, w, C.s0); p.vline(x0 + w - 1, ty, 6, C.s1); p.rect(x0 - 1, ty, 2, 2, C.s3); p.rect(x0 + w - 1, ty, 2, 2, C.s2); p.set(x0 - 1, ty, C.s4); }
  if (L.skirt) { const sw = L.plate ? 1 : 2; for (let j = 6; j < 12; j++) { const e = Math.min(sw, Math.floor((j - 5) / 2)); const x = x0 - e, ww = w + 2 * e; p.rect(x, ty + j, ww, 1, L.robe || L.plate ? (L.plate ? C.s1 : L.main) : L.mainD === C.s0 ? C.s1 : L.main); p.set(x, ty + j, L.mainL); p.set(x + ww - 1, ty + j, L.mainD); if (j > 8 && j % 2) p.set(x + 3, ty + j, L.mainD); } p.hline(x0 - 1, ty + 11, w + 2, L.mainD); }
  if (L.robe && !L.f) { for (let j = 8; j < 14; j++) { const e = Math.min(2, (j - 6) >> 1); p.rect(x0 - e, ty + j, w + 2 * e, 1, L.main); p.set(x0 - e, ty + j, L.mainL); p.set(x0 + w + e - 1, ty + j, L.mainD); } p.hline(x0 - 2, ty + 13, w + 4, L.mainD); p.vline(12, ty + 4, 10, L.mainD); }
  if (L.apron) { p.rect(x0 + 1, ty + 2, w - 2, 7, L.apron); p.vline(x0 + w - 2, ty + 2, 7, darker(L.apron)); p.hline(x0 + 1, ty + 2, w - 2, L.apron === C.s4 ? C.s4 : C.s2); if (L.apron === C.k3) { p.set(x0 + 2, ty + 5, C.s3); p.set(x0 + 2, ty + 6, C.s2); p.set(x0 + 5, ty + 5, C.s3); } }
  if (!L.plate && !L.apron && !L.robe) p.hline(x0, ty + (f ? 5 : 6), w, L.belt);
  if (L.robe) p.hline(x0, ty + 6, w, L.belt === C.e2 ? C.e2 : L.belt);
  if (spec.outfit === "light" && !L.plate) { p.vline(x0 + 2, ty, 6, C.e0); p.vline(x0 + w - 3, ty, 6, C.e0); p.set(x0 + 1, ty + 1, C.e3); }
  if (L.f && !L.plate && !L.apron) p.hline(x0, ty + 4, w, L.mainD);
}
function scarfFront(p: Px, L: Look, ty: number, tail: number): void { if (!L.scarf) return; p.rect(9, ty - 1, 6, 2, C.a1); p.hline(9, ty - 1, 6, C.a2); p.hline(9, ty + 1, 6, C.a0); p.set(15, ty - 1, C.a0); p.rect(13, ty + 1, 2, 5 + tail, C.a1); p.vline(14, ty + 1, 5 + tail, C.a0); p.set(13, ty + 5 + tail, C.a0); }

function armFront(p: Px, L: Look, x: number, y0: number, len: number, hand: boolean, dark = false): void {
  p.rect(x, y0, 2, len, dark ? L.mainD : L.main); p.vline(x, y0, len, dark ? L.mainD : L.mainL); if (L.plate) { p.set(x, y0, C.s4); p.rect(x, y0 + 1, 2, 1, C.s3); } if (L.apron === C.k3) p.rect(x, y0 + len - 2, 2, 2, L.skin);
  if (hand) p.rect(x, y0 + len, 2, 1, L.skin);
}

function drawFront(p: Px, L: Look, P: Pose, spec: CharSpec, anim: Anim, f: number, dir: "d" | "u"): void {
  const back = dir === "u"; const hy = 4 + P.by + P.drop + L.stoop, ty = hy + 6; const wp = weaponPose(spec, P, dir); const atk = anim === "attack"; const hx0 = 9 + (P.lean > 0 ? 0 : 0);
  if (!(P.drop > 3)) legsFront(p, L, P, ty); else { p.rect(8, FOOT - 3, 4, 3, L.legs); p.rect(12, FOOT - 3, 4, 3, L.legsD); p.rect(8, FOOT - 1, 8, 2, L.boots); }
  torsoFront(p, L, ty, spec);
  if (back && L.scarf) { p.rect(9, ty, 6, 9, C.a0); p.vline(9, ty, 9, C.a1); p.rect(9, ty, 6, 2, C.a1); p.vline(14, ty + 2, 7, darker(C.a0)); p.hline(9, ty + 9, 6, darker(C.a0)); for (let y = ty + 3; y < ty + 9; y += 2) p.set(12, y, C.a1); }

  // arms
  const sL = ty + 1;
  armFront(p, L, 6, sL + P.aL, 6 - P.aL, true);
  if (spec.shield && !(atk && spec.weapon === "bow")) { if (back) { p.rect(5, ty + 1, 3, 7, C.e1); p.vline(5, ty + 1, 7, C.e2); } else { shield(p, 1, ty + 1 + P.aL, L.plate, 7, 8); p.rect(7, ty + 3, 1, 2, L.skin); } }
  const weaponHand = (): void => {
    const rx = 16, ry = ty + 1;
    if (spec.weapon === "none") { armFront(p, L, rx, ry + P.aR, 6 - P.aR, true); return; }
    if (spec.weapon === "sword") { const hx = rx + wp.hx, hy2 = ry + 4 + wp.hy; if (atk) { p.line(rx + 1, ry, hx, hy2, L.main); p.line(rx, ry, hx - 1, hy2, L.main); } else armFront(p, L, rx, ry + P.aR, 5, true); p.set(hx, hy2, L.skin); sword(p, hx, hy2, wp.ang, 10); }
    if (spec.weapon === "pickaxe") { const hx = rx + wp.hx, hy2 = ry + 4 + wp.hy; if (atk) { p.line(rx + 1, ry, hx, hy2, L.main); } else armFront(p, L, rx, ry + P.aR, 5, true); p.set(hx, hy2, L.skin); pick(p, hx, hy2, wp.ang); }
    if (spec.weapon === "staff") { armFront(p, L, rx, ry - (atk ? 2 : 0), 5, true); staff(p, rx + 1, ry + 3 - (atk ? 3 : 0), atk ? 0 : 1, atk ? [0, 1, 2, 1][P.atk]! : 0); }
    if (spec.weapon === "bow") { armFront(p, L, rx, ry + 1, 5, true); bow(p, rx + 2, ry + 4, atk ? [0.7, 1, 0, 0][P.atk]! : 0, 1); if (atk && P.atk < 2) arrow(p, rx + 2, ry + 4, -1, 1); if (atk && P.atk === 2) { p.vline(rx + 2, ry + 9, 3, C.s4); p.set(rx + 2, ry + 12, C.s3); } }
  };
  weaponHand();
  if (anim === "attack" && spec.weapon === "none") { const o = [0, 2, 4, 1][P.atk]!; p.rect(16, ry0(ty) + 3 + o, 2, 2, L.skin); }
  if (atk && (spec.weapon === "sword" || spec.weapon === "pickaxe") && wp.fx) { const arc = back ? [[]] : P.atk === 1 ? [[18, ty - 4], [20, ty - 2], [21, ty + 1], [21, ty + 3]] : [[21, ty + 4], [20, ty + 6], [18, ty + 8], [15, ty + 9]]; for (const [ax, ay] of arc) if (ax !== undefined) { p.set(ax, ay!, C.s4); p.set(ax - 1, ay!, C.s2); } }
  scarfFront(p, L, ty, anim === "walk" ? [0, 1, 1, 0, 1, 1][f % 6]! : f % 2);
  head(p, L, hx0 + (P.lean > 0 ? 0 : 0), hy, dir);
  if (L.scarf && !back) p.hline(9, ty - 1, 6, C.a2);
}
const ry0 = (ty: number): number => ty;

function drawSide(p: Px, L: Look, P: Pose, spec: CharSpec, anim: Anim, f: number): void {
  const hy = 4 + P.by + P.drop + L.stoop, ty = hy + 6; const lean = P.lean; const wp = weaponPose(spec, P, "l"); const atk = anim === "attack"; const walking = anim === "walk";
  const sx = lean; // upper-body offset to the right when leaning back (facing left)
  if (!(P.drop > 3)) legsSide(p, L, P, ty, walking); else { p.rect(9, FOOT - 3, 6, 3, L.legs); p.rect(8, FOOT - 1, 7, 2, L.boots); }
  // far arm (behind torso)
  if (!L.scarf || true) { p.rect(11 + sx, ty + 1, 2, 5, L.mainD); }
  // torso
  const tx = 9 + sx, tw = 6; for (let j = 0; j < 8; j++) { if (L.skirt && j >= 6) break; p.rect(tx, ty + j, tw, 1, L.main); p.set(tx, ty + j, L.mainL); p.set(tx + tw - 1, ty + j, L.mainD); }
  if (L.plate) { p.rect(tx, ty, tw, 3, C.s3); p.hline(tx, ty, tw, C.s4); p.rect(tx, ty + 3, tw, 3, C.s2); p.hline(tx, ty + 6, tw, C.s0); p.vline(tx + tw - 1, ty, 6, C.s1); }
  if (L.skirt) { for (let j = 6; j < 12; j++) { const e = Math.min(2, (j - 5) >> 1); p.rect(tx - e, ty + j, tw + 2 * e, 1, L.plate ? C.s1 : L.main); p.set(tx - e, ty + j, L.mainL); p.set(tx + tw + e - 1, ty + j, L.mainD); } p.hline(tx - 2, ty + 11, tw + 4, L.mainD); }
  if (L.robe && !L.f) { for (let j = 8; j < 14; j++) { const e = Math.min(2, (j - 6) >> 1); p.rect(tx - e, ty + j, tw + 2 * e, 1, L.main); p.set(tx - e, ty + j, L.mainL); p.set(tx + tw + e - 1, ty + j, L.mainD); } p.hline(tx - 2, ty + 13, tw + 4, L.mainD); }
  if (L.apron) { p.rect(tx - 1, ty + 2, 2, 7, L.apron); p.hline(tx - 1, ty + 2, 2, C.s3); }
  if (!L.plate && !L.robe) p.hline(tx, ty + 6, tw, L.belt);
  if (L.scarf) { p.rect(tx - 1, ty - 1, 6, 2, C.a1); p.hline(tx - 1, ty - 1, 6, C.a2); p.hline(tx - 1, ty + 1, 6, C.a0); const w = walking || anim === "idle" ? [0, 1, 0, -1, 0, 1][f % 6]! : 0; p.rect(tx + 5, ty, 4, 2, C.a1); p.rect(tx + 8, ty + 1 + w, 3, 2, C.a0); p.set(tx + 11, ty + 2 + w, C.a0); p.hline(tx + 5, ty, 4, C.a2); }
  // head
  head(p, L, 8 + sx, hy, "l");
  // near arm + weapon
  const shX = 10 + sx, shY = ty + 1;
  const ahx = shX + wp.hx, ahy = shY + 4 + wp.hy;
  if (spec.shield) { shield(p, 7 + sx, ty + 1 + (anim === "walk" ? P.aL : 0), L.plate, 6, 8); }
  if (spec.weapon === "none") { if (atk) { const o = [2, -2, -5, -1][P.atk]!; p.rect(shX + o - 1, shY + 2, 3, 2, L.main); p.rect(shX + o - 3, shY + 2, 2, 2, L.skin); } else if (!spec.shield) { p.rect(shX, shY + (walking ? P.aL : 0), 2, 6, L.main); p.vline(shX, shY + (walking ? P.aL : 0), 6, L.mainL); p.rect(shX, shY + 6 + (walking ? P.aL : 0), 2, 1, L.skin); } }
  else if (spec.weapon === "sword" || spec.weapon === "pickaxe") {
    p.line(shX + 1, shY, ahx + 1, ahy, L.main); p.line(shX, shY, ahx, ahy, L.mainL); p.set(ahx, ahy, L.skin); p.set(ahx - 1, ahy, L.skin);
    if (spec.weapon === "sword") { sword(p, ahx - 1, ahy, wp.ang, 10); } else pick(p, ahx - 1, ahy, wp.ang);
    if (atk && wp.fx) { const arc = P.atk === 1 ? [[2, 4], [1, 6], [2, 8]] : [[-9, 9], [-7, 12], [-4, 13]]; for (const [ax, ay] of arc!) p.set(shX + ax!, shY + ay! - 4, C.s4); }
  } else if (spec.weapon === "staff") { p.rect(shX - 1, shY + 1, 2, 4, L.main); p.rect(shX - 3, shY + 3, 2, 2, L.skin); staff(p, shX - 3, ty + 2 - (atk && P.atk > 0 ? 2 : 0), atk ? [-1, 0, 1, 0][P.atk]! : 0, atk ? [0, 1, 2, 1][P.atk]! : 0); if (L.plate === false && atk && P.atk >= 2) { for (let i = 1; i < 4; i++) p.set(shX - 6 - i * 2, ty + 3 - (i % 2), i % 2 ? C.w3 : C.s4); } }
  else if (spec.weapon === "bow") { p.rect(shX - 2, shY + 1, 3, 2, L.main); p.rect(shX - 4, shY + 1, 2, 2, L.skin); const dr = atk ? [0.6, 1, 0, 0][P.atk]! : 0; bow(p, shX - 5, shY + 3, dr, -1); if (atk && P.atk < 2) arrow(p, shX - 5 + Math.round(dr * 3), shY + 3, -1, 6); if (atk && P.atk === 2) { for (let i = 0; i < 4; i++) p.set(shX - 8 - i * 2, shY + 3, i === 3 ? C.s4 : C.e3); } }
}

function drawLie(p: Px, L: Look, spec: CharSpec, fr: number): void {
  const y = FOOT - 5 + (fr === 2 ? -2 : 0); const sink = fr === 2 ? 0 : 0;
  if (fr === 2) { // collapsing: tipped on one side
    p.rect(5, y + 1, 14, 5, L.main); p.rect(5, y + 1, 14, 1, L.mainL); p.rect(16, y + 2, 5, 4, L.legs); p.rect(20, y + 3, 2, 3, L.boots); p.rect(1, y - 1, 6, 6, L.skin); p.rect(1, y - 2, 6, 2, L.hair); p.rect(9, y - 3, 3, 4, L.main); return;
  }
  void sink; p.rect(5, y + 2, 13, 4, L.main); p.rect(5, y + 2, 13, 1, L.mainL); p.dither(5, y + 5, 13, 1, L.mainD, 2); p.rect(17, y + 3, 5, 3, L.legs); p.rect(21, y + 3, 2, 3, L.boots); p.rect(1, y + 1, 5, 5, L.skin); p.rect(1, y, 5, 2, L.hair); p.set(1, y + 3, C.k0);
  if (L.helm) { p.rect(1, y, 6, 4, C.s2); p.hline(1, y, 6, C.s3); } if (L.hood) { p.rect(0, y, 7, 6, C.k3); } if (L.scarf) { p.rect(6, y + 1, 3, 3, C.a1); p.rect(8, y + 4, 4, 2, C.a0); }
  if (spec.weapon === "sword") { p.hline(10, y + 6, 8, C.s3); p.set(9, y + 6, C.e3); } if (spec.shield) { p.rect(12, y - 1, 5, 4, L.plate ? C.s2 : C.e2); p.hline(12, y - 1, 5, L.plate ? C.s3 : C.e3); }
  if (spec.weapon === "bow") { p.vline(9, y - 3, 8, C.e2); } if (spec.weapon === "staff") { p.hline(1, y + 7, 20, C.e2); } if (spec.weapon === "pickaxe") { p.hline(6, y + 7, 12, C.e2); p.rect(5, y + 5, 2, 4, C.s3); }
}

export function characterSprite(spec: CharSpec, anim: Anim, frame: number, dir: Dir): Sprite {
  const p = new Px(CW, CH); const L = look(spec); const P = pose(anim, frame);
  if (anim === "death" && P.lie) drawLie(p, L, spec, frame % 4);
  else if (dir === "l") drawSide(p, L, P, spec, anim, frame); else drawFront(p, L, P, spec, anim, frame, dir);
  if (anim === "hurt" && frame === 0) p.tint(C.s4, 0.62); else if (anim === "hurt") p.tint(C.a0, 0.22);
  return { c: p.c, ax: 12, ay: 25 };
}

// ----------------------------------------------------------------- creatures
function hound(p: Px, anim: Anim, f: number, dir: Dir): void {
  const fur = C.e1, furL = C.e2, furD = C.e0;
  const gal = anim === "walk" ? [0, 1, 2, 1, 0, -1][f % 6]! : 0; const bob = anim === "idle" ? f % 2 : anim === "walk" ? (f % 3 === 1 ? -1 : 0) : 0;
  const lunge = anim === "attack" ? [ -1, -3, -4, -1][f % 4]! : 0; const jaw = anim === "attack" && (f === 1 || f === 2); const lie = anim === "death" && f >= 2;
  if (dir === "l") {
    const x0 = 3 - lunge; if (lie) { p.rect(3, 15, 17, 5, fur); p.rect(3, 15, 17, 1, furL); p.rect(1, 16, 5, 4, fur); p.rect(0, 17, 2, 2, furD); p.set(3, 17, C.k0); p.rect(19, 17, 4, 2, furD); p.rect(8, 20, 8, 1, furD); p.rect(5, 19, 2, 2, C.e0); return; }
    const down = anim === "death" ? [0, 3][Math.min(1, f)]! : 0; const yb = 13 + bob + down;
    p.rect(x0 + 6, yb - 4, 11, 6, fur); p.rect(x0 + 6, yb - 4, 11, 1, furL); p.rect(x0 + 6, yb + 1, 11, 1, furD); p.dither(x0 + 9, yb - 3, 6, 3, furD, 1); p.rect(x0 + 15, yb - 5, 3, 3, fur); // haunch/shoulder
    p.rect(x0 + 1, yb - 7, 6, 5, fur); p.rect(x0 + 1, yb - 7, 6, 1, furL); p.rect(x0 - 2, yb - 5, 4, 3, furL); p.rect(x0 - 3, yb - 4, 2, 2, furD); p.set(x0 + 2, yb - 5, C.a2); p.set(x0 + 2, yb - 5, C.a1); p.rect(x0 + 5, yb - 9, 2, 3, furD); p.set(x0 + 5, yb - 9, fur);
    if (jaw) { p.rect(x0 - 2, yb - 2, 4, 2, C.k0); p.set(x0 - 2, yb - 3, C.s4); p.set(x0, yb - 3, C.s4); p.set(x0 - 2, yb, C.s4); }
    p.hline(x0, yb - 2, 3, C.s4 === C.s4 && anim === "attack" ? C.s4 : furD);
    // legs
    const lg = (x: number, d: number, col: string): void => { p.rect(x + d, yb + 1, 2, 5 - Math.max(0, d > 1 ? 1 : 0), col); p.rect(x + d - 1, yb + 5, 3, 1, furD); };
    lg(x0 + 3, gal, furL); lg(x0 + 7, -gal, fur); lg(x0 + 12, -gal, furD); lg(x0 + 16, gal, fur);
    // tail
    p.line(x0 + 17, yb - 3, x0 + 20, yb - 6 + (anim === "idle" ? f : 0), fur); p.set(x0 + 20, yb - 6 + (anim === "idle" ? f : 0), furL);
    p.dither(x0 + 6, yb - 4, 11, 1, furL, 1);
  } else {
    const front = dir === "d"; const lift = anim === "walk" ? (f % 2 ? 1 : 0) : 0; const yb = 11 + bob + (anim === "death" ? [0, 3][Math.min(1, f)]! : 0); const ln = anim === "attack" ? [0, 2, 3, 0][f % 4]! : 0;
    if (lie) { p.rect(4, 15, 17, 6, fur); p.rect(4, 15, 17, 1, furL); p.dither(4, 19, 17, 2, furD, 1); p.rect(2, 16, 6, 5, front ? furL : fur); p.rect(1, 18, 2, 2, furD); p.rect(4, 14, 2, 2, furD); p.set(3, 17, C.k0); p.rect(18, 21, 4, 1, furD); p.rect(8, 21, 2, 1, furD); p.rect(13, 21, 2, 1, furD); return; }
    // body, hind legs and tail
    p.rect(8, yb, 8, 8, fur); p.rect(8, yb, 2, 8, furL); p.vline(15, yb + 1, 7, furD); p.dither(10, yb + 4, 5, 3, furD, 1);
    p.rect(9, yb + 8 - lift, 2, 5, furL); p.rect(13, yb + 8 - (anim === "walk" && !lift ? 1 : 0), 2, 5, furD); p.rect(8, yb + 12, 3, 1, C.e0); p.rect(13, yb + 12, 3, 1, C.e0);
    if (front) {
      p.rect(9, yb - 6 + ln, 6, 6, fur); p.rect(9, yb - 6 + ln, 6, 1, furL); p.rect(8, yb - 9 + ln, 2, 4, furD); p.rect(14, yb - 9 + ln, 2, 4, furD); p.set(8, yb - 9 + ln, fur); p.set(15, yb - 9 + ln, fur);
      p.rect(10, yb - 3 + ln, 4, 3, C.e3); p.set(11, yb - 1 + ln, C.k0); p.set(12, yb - 1 + ln, C.k0); p.set(10, yb - 4 + ln, C.a1); p.set(13, yb - 4 + ln, C.a1);
      if (jaw) { p.rect(10, yb - 1 + ln, 4, 2, C.k0); p.set(10, yb + 1 + ln, C.s4); p.set(13, yb + 1 + ln, C.s4); p.set(11, yb - 1 + ln, C.s4); p.set(12, yb - 1 + ln, C.s4); }
    } else {
      p.rect(9, yb - 5, 6, 6, furD); p.rect(8, yb - 8, 2, 4, furD); p.rect(14, yb - 8, 2, 4, furD); p.set(8, yb - 8, fur); p.set(9, yb - 4, fur); p.line(12, yb + 1, 12, yb - 3 - (f % 2), fur); p.set(12, yb - 4 - (f % 2), furL);
    }
  }
}
function golem(p: Px, anim: Anim, f: number, dir: Dir): void {
  const idle = anim === "idle" ? f % 2 : 0; const st = anim === "walk" ? [0, 1, 0, -1, 0, 1][f % 6]! : 0; const atk = anim === "attack" ? f % 4 : -1; const dead = anim === "death" ? f % 4 : -1;
  const S: [string, string, string] = [C.s0, C.s1, C.s2];
  if (dead >= 2) { for (const [cx, cy, rx, ry] of [[10, 28, 9, 4], [6, 25, 4, 3], [16, 26, 4, 3], [19, 29, 3, 2], [12, 24, 4, 2]] as number[][]) lump(p, cx!, cy!, rx!, ry!, S, cx! + cy!); p.rect(4, 31, 17, 1, C.k2); if (dead === 2) { lump(p, 12, 20, 5, 4, S, 3); } p.set(10, 26, C.g2); p.rect(14, 28, 3, 1, C.g1); return; }
  const drop = dead === 1 ? 6 : dead === 0 ? 2 : 0; const by = idle + drop;
  // legs
  const legs = (x: number, sw: number): void => { p.rect(x, 22 + drop + Math.max(0, sw), 5, 9 - drop - Math.max(0, sw), C.s1); p.vline(x, 22 + drop, 9 - drop, C.s2); p.vline(x + 4, 22 + drop, 9 - drop, C.s0); p.rect(x - 1, 29 - (sw > 0 ? 1 : 0), 7, 3, C.s1); p.hline(x - 1, 29, 7, C.s2); p.hline(x - 1, 31, 7, C.s0); };
  legs(5, st); legs(14, -st);
  if (dir === "l") { // side-ish: bulk shifted, one huge arm forward
    lump(p, 13, 16 + by, 8, 8, S, 1); lump(p, 14, 10 + by, 5, 4, [C.s1, C.s2, C.s3], 2); lump(p, 8, 14 + by, 5, 6, S, 3);
    const arm = atk === 1 ? -5 : atk === 2 ? -9 : atk === 3 ? -3 : 0; lump(p, 6 + arm, 20 + by + (atk === 2 ? 3 : 0), 4, 7, [C.s0, C.s1, C.s2], 4); lump(p, 5 + arm, 26 + by, 5, 4, [C.s0, C.s2, C.s3], 5);
    p.rect(11, 9 + by, 3, 2, C.k0); p.set(11, 9 + by, C.a2); p.set(12, 9 + by, C.a1);
  } else {
    lump(p, 12, 16 + by, 9, 8, S, 6); lump(p, 12, 9 + by, 5, 4.5, [C.s1, C.s2, C.s3], 7); lump(p, 3, 18 + by + (atk === 2 ? 4 : 0) - (atk === 1 ? 5 : 0), 3.5, 8, S, 8); lump(p, 21, 18 + by + (atk === 2 ? 4 : 0) - (atk === 1 ? 5 : 0), 3.5, 8, [C.s0, C.s1, C.s2], 9);
    lump(p, 3, 26 + by + (atk === 2 ? 3 : 0) - (atk === 1 ? 6 : 0), 4, 3.5, [C.s0, C.s2, C.s3], 10); lump(p, 21, 26 + by + (atk === 2 ? 3 : 0) - (atk === 1 ? 6 : 0), 4, 3.5, [C.s0, C.s1, C.s2], 11);
    if (dir === "d") { p.rect(9, 8 + by, 2, 2, C.k0); p.rect(13, 8 + by, 2, 2, C.k0); p.set(9, 8 + by, C.a2); p.set(13, 8 + by, C.a2); p.set(10, 9 + by, C.a1); p.set(14, 9 + by, C.a1); p.hline(10, 12 + by, 4, C.k2); p.set(12, 16 + by, C.a0); p.set(11, 17 + by, C.a1); p.set(12, 18 + by, C.a0); } else { p.dither(8, 10 + by, 8, 4, C.s0, 1); }
  }
  // moss + cracks (strong tonal read, no outlines)
  p.rect(7, 12 + by, 4, 2, C.g1); p.rect(8, 11 + by, 2, 1, C.g2); p.rect(15, 20 + by, 3, 2, C.g1); p.set(16, 19 + by, C.g2); p.set(10, 18 + by, C.k2); p.set(11, 19 + by, C.k2); p.set(11, 20 + by, C.k2); p.set(14, 14 + by, C.k2);
  if (atk === 2) p.dither(0, 31, 24, 1, C.s3, 2);
}
export function creatureSprite(kind: CreatureKind, anim: Anim, frame: number, dir: Dir): Sprite {
  const hnd = kind === "hound"; const p = new Px(hnd ? 26 : 26, hnd ? 22 : 34);
  if (hnd) hound(p, anim, frame, dir); else golem(p, anim, frame, dir);
  if (anim === "hurt") { if (frame === 0) p.tint(C.s4, 0.62); else p.tint(C.a0, 0.22); }
  return { c: p.c, ax: hnd ? 13 : 12, ay: hnd ? 20 : 33 };
}
