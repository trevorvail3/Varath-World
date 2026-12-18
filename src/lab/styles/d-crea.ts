/** Style D creatures: Moor Hound (fur, bite lunge) and Stone Golem (moss-grown boulders with a pulsing ember core). */
import type { Anim, CreatureKind, Dir } from "../types.ts";
import type { Sprite } from "../kit.ts";
import { Buf, ball, capsule, C, mkRamp, h2, mixC } from "./d-kit.ts";
import { R } from "./d-pal.ts";

const FUR = mkRamp(["#1c1828", "#362e3e", "#574a52", "#7e6a66", "#aa9484"]);
const FUR2 = mkRamp(["#2a2230", "#4a3e48", "#6e5e60", "#96827a", "#c4b09c"]);
const ink = C("#181020"), tooth = C("#f4ecd8"), redEye = C("#ff6a3a");
const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

export function hound(anim: Anim, f: number, view: Dir): Sprite {
  const W = 48, H = 32, AX = 24, AY = 29; const b = new Buf(W, H);
  let bob = 0, headDy = 0, headDx = 0, jaw = 0, tail = 0, lunge = 0, flash = 0, lie = 0, bodyDy = 0; let legs: [number, number][] = [[0, 0], [0, 0], [0, 0], [0, 0]]; let eyeClosed = false; let crouch = 0;
  if (anim === "idle") { bob = Math.sin((f / 4) * Math.PI * 2) * 0.5; tail = Math.sin((f / 4) * Math.PI * 2) * 2; headDy = bob * 0.6 + (f === 2 ? 0.5 : 0); }
  else if (anim === "walk") { const ph = (f / 6) * Math.PI * 2; legs = [[Math.sin(ph) * 5, Math.max(0, Math.cos(ph)) * 3.2], [Math.sin(ph + Math.PI) * 5, Math.max(0, Math.cos(ph + Math.PI)) * 3.2], [Math.sin(ph + Math.PI * 0.5) * 5, Math.max(0, Math.cos(ph + Math.PI * 0.5)) * 3.2], [Math.sin(ph + Math.PI * 1.5) * 5, Math.max(0, Math.cos(ph + Math.PI * 1.5)) * 3.2]]; bob = -Math.abs(Math.sin(ph)) * 1.1; tail = Math.sin(ph) * 3; headDy = -bob * 0.2; }
  else if (anim === "attack") { const k = f; crouch = [2.2, -0.5, 0, 0.6][k]!; lunge = [-3, 5, 8, 2][k]!; jaw = [0, 0.6, 1, 0.2][k]!; headDx = lunge * 0.4; headDy = [1, -1, 0, 0][k]!; legs = [[-3 + lunge * 0.3, k === 1 ? 2 : 0], [-1 + lunge * 0.3, 0], [3 + lunge * 0.2, 0], [4 + lunge * 0.2, k === 1 ? 1 : 0]]; tail = 2; bob = -crouch * 0.2 - (k === 1 ? 1.5 : 0); }
  else if (anim === "hurt") { const k = f; flash = k === 0 ? 0.55 : 0; headDx = k === 0 ? -2.5 : -1; headDy = k === 0 ? 1.2 : 0.5; jaw = k === 0 ? 0.7 : 0; lunge = k === 0 ? -3 : -1; legs = [[2, 0], [3, 0], [-2, 0], [-1, 0]]; tail = -2; eyeClosed = k === 0; }
  else { const k = f; lie = [0.1, 0.45, 0.8, 1, 1][k]!; flash = k === 0 ? 0.4 : 0; eyeClosed = k > 0; jaw = k < 2 ? 0.5 : 0; tail = 0; headDy = lie * 3; headDx = -lie * 2; }
  const L = view === "l"; const cx = 24;
  const lieOff = lie * 6; const by = 16 + bob + crouch * 0.6 + bodyDy + lieOff; // body centre y
  if (L) {
    const gy = 27; b.shadow(cx + 3, gy, 17, 3, 0.35);
    if (lie > 0.7) { // lying on its side: flattened body, legs stuck out
      ball(b, cx, gy - 5, 11, 4, FUR, { rough: 0.05, seed: 2 }); ball(b, cx - 10, gy - 6, 4, 3.4, FUR, {}); ball(b, cx - 13, gy - 5, 2.2, 1.8, FUR2, {}); b.set(cx - 11, gy - 7, ink); b.set(cx - 12, gy - 7, ink); for (const [x, dy] of [[-5, 0], [-2, 1], [5, 0], [8, 1]] as [number, number][]) capsule(b, cx + x, gy - 7 + dy, cx + x - 4 + dy * 3, gy - 12 - dy, 1.4, FUR, { r1: 1.0 }); capsule(b, cx + 10, gy - 6, cx + 16, gy - 4, 1.2, FUR, { r1: 0.8 }); if (flash) b.flash(C("#fff4f0"), flash); return { c: b.toCanvas(), ax: AX, ay: AY };
    }
    // far legs, tail, body, near legs, head
    const leg = (hx: number, idx: number, near: boolean): void => { const R_ = near ? FUR : FUR.map((c) => mixC(c, C("#241838"), 0.3)); const [dx, lift] = legs[idx]!; const fx = hx + dx + lunge * 0.3, fy = gy - lift; const hy = by + 2; const kneeX = hx + dx * 0.4 + 1.5, kneeY = lerp(hy, fy, 0.5); capsule(b, hx + lunge * 0.3, hy, kneeX, kneeY, 2.4, R_, { r1: 1.7 }); capsule(b, kneeX, kneeY, fx, fy - 1, 1.6, R_, { r1: 1.3 }); capsule(b, fx, fy - 1, fx - 2, fy, 1.4, near ? FUR2 : R_, { r1: 1.3 }); };
    leg(cx + 8, 3, false); leg(cx - 8, 1, false);
    const tx = cx + 12, ty = by - 2; capsule(b, tx, ty, tx + 5, ty - 4 - tail * 0.5, 1.6, FUR, { r1: 0.8 }); capsule(b, tx + 5, ty - 4 - tail * 0.5, tx + 6 + tail * 0.4, ty - 8 - tail * 0.2, 0.9, FUR2, { r1: 0.6, edge: false });
    ball(b, cx + 5, by + 0.5, 8.5, 4.6, FUR, { rough: 0.04, seed: 7 }); ball(b, cx - 5 + lunge * 0.3, by - 0.5, 6.4, 5.4, FUR, { rough: 0.04, seed: 8 });
    for (let i = 0; i < 6; i++) { b.set(cx - 2 + i * 3, by - 4 + (i % 2), FUR[4]!); b.set(cx - 1 + i * 3, by - 3, FUR[1]!); } for (let i = 0; i < 4; i++) { const sx = cx - 6 + i * 4 + lunge * 0.2; b.set(sx, by - 5 - (i % 2), FUR[3]!); b.set(sx + 1, by - 4, FUR[3]!); }
    leg(cx + 6, 2, true); leg(cx - 9, 0, true);
    const hx = cx - 12 + headDx + lunge * 0.4, hy = by - 3.5 + headDy; capsule(b, cx - 8 + lunge * 0.3, by - 2, hx + 1, hy + 1, 3.2, FUR, { r1: 2.9 });
    ball(b, hx, hy, 4.3, 3.8, FUR, { rough: 0.03 }); const mz = hx - 4.2; capsule(b, hx - 1, hy + 1.2, mz, hy + 1.4 + jaw * 0.4, 2.0, FUR2, { r1: 1.6 }); b.set(mz - 1, hy + 0.4, ink); b.set(mz - 1, hy + 1.2, ink);
    if (jaw > 0.2) { const jy = hy + 3 + jaw * 3; capsule(b, hx - 1, hy + 2.8, mz + 0.5, jy, 1.4, FUR, { r1: 1.1 }); b.set(mz, jy - 1, tooth); b.set(mz + 2, jy - 1, tooth); b.set(mz + 1, hy + 2.2, tooth); b.hline(mz, hy + 2.5, 5, C("#7a1c2c")); b.set(mz + 3, hy + 2, tooth); } else { b.hline(mz, hy + 2.6, 5, ink); b.set(mz + 1, hy + 3, tooth); }
    ball(b, hx + 2.4, hy - 3.6, 1.7, 2.5, FUR, { rim: false }); b.set(hx + 2.4, hy - 3, FUR2[1]!); ball(b, hx + 0.5, hy - 3.8, 1.5, 2.2, FUR2, { rim: false });
    if (eyeClosed) b.hline(hx - 3, hy - 0.5, 2, ink); else { b.set(hx - 2.5, hy - 0.5, redEye); b.set(hx - 2.5, hy - 1.5, ink); b.set(hx - 3.5, hy - 1, ink); }
  } else if (view === "d") {
    const gy = 27; b.shadow(cx + 2, gy, 12, 3, 0.35); ball(b, cx, by - 3, 8.2, 5.8, FUR, { rough: 0.03 }); for (const [dx, i] of [[-5, 1], [5, 0]] as [number, number][]) { const [, lift] = legs[i]!; capsule(b, cx + dx * 0.9, by + 1, cx + dx, gy - lift - 1, 2.0, FUR2, { r1: 1.7 }); ball(b, cx + dx, gy - lift - 0.5, 2.3, 1.4, FUR2, { rim: false }); }
    ball(b, cx, by + 3, 7.6, 6.3, FUR, { rough: 0.03, seed: 4 }); const hy = by - 2 + headDy + (lunge * 0.3), hx = cx + headDx * 0.2; ball(b, hx - 5, hy - 4.3, 1.9, 3.2, FUR, { rim: false }); ball(b, hx + 5, hy - 4.3, 1.9, 3.2, FUR, { rim: false });
    ball(b, hx, hy, 5, 4.6, FUR, { rough: 0.03 }); ball(b, hx, hy + 2.6, 2.9, 2.2, FUR2, { rim: false }); b.set(hx, hy + 2, ink); b.set(hx - 1, hy + 2, ink); b.set(hx + 1, hy + 2, ink);
    if (eyeClosed) { b.hline(hx - 3, hy - 0.5, 2, ink); b.hline(hx + 2, hy - 0.5, 2, ink); } else { for (const x of [hx - 2.5, hx + 2.5]) { b.set(x, hy - 0.5, redEye); b.set(x, hy - 1.5, ink); } }
    if (jaw > 0.2) { b.rect(hx - 2, hy + 3, 5, 1 + Math.round(jaw * 2), C("#7a1c2c")); b.set(hx - 2, hy + 3, tooth); b.set(hx + 2, hy + 3, tooth); } else b.hline(hx - 2, hy + 4, 5, ink);
  } else {
    const gy = 27; b.shadow(cx + 2, gy, 12, 3, 0.35); ball(b, cx, by - 1, 8.4, 6.6, FUR, { rough: 0.03 }); for (const [dx, i] of [[-5, 2], [5, 3]] as [number, number][]) { const [, lift] = legs[i]!; capsule(b, cx + dx * 0.9, by + 2, cx + dx, gy - lift - 1, 2.2, FUR2, { r1: 1.8 }); ball(b, cx + dx, gy - lift - 0.5, 2.3, 1.4, FUR2, { rim: false }); }
    capsule(b, cx, by - 2, cx + tail * 0.8, by - 11, 1.6, FUR, { r1: 0.8, edge: false }); const hy = by - 7 + headDy; ball(b, cx - 3.6, hy - 2.5, 1.8, 3, FUR, { rim: false }); ball(b, cx + 3.6, hy - 2.5, 1.8, 3, FUR, { rim: false }); ball(b, cx, hy, 4.6, 4.2, FUR, {});
  }
  if (flash) b.flash(C("#fff4f0"), flash);
  void h2; return { c: b.toCanvas(), ax: AX, ay: AY };
}

export function golem(anim: Anim, f: number, view: Dir): Sprite {
  const W = 52, H = 60, AX = 26, AY = 57; const b = new Buf(W, H); const S = R.stone; const cx = 26; const gy = 56;
  let bob = 0, swing = 0, armUp = 0, slam = 0, flash = 0, glow = 0.6, collapse = 0, sway = 0, squash = 0; let eyeOn = true;
  if (anim === "idle") { bob = Math.sin((f / 4) * Math.PI * 2) * 0.6; glow = 0.4 + (f % 2) * 0.5; }
  else if (anim === "walk") { const ph = (f / 6) * Math.PI * 2; swing = Math.sin(ph); bob = -Math.abs(Math.sin(ph)) * 1.4; sway = Math.sin(ph) * 1.0; glow = 0.6 + Math.abs(Math.cos(ph)) * 0.4; }
  else if (anim === "attack") { armUp = [0.8, 1, 0.1, 0.2][f]!; slam = [0, 0, 1, 0.5][f]!; squash = [1.5, -1, 2.2, 0.6][f]!; glow = [0.8, 1, 1, 0.7][f]!; bob = [1.5, -2.5, 1.5, 0.5][f]!; }
  else if (anim === "hurt") { flash = f === 0 ? 0.5 : 0; sway = f === 0 ? -2 : -1; glow = f === 0 ? 0 : 0.3; bob = f === 0 ? 0.8 : 0.3; }
  else { collapse = [0.1, 0.4, 0.7, 0.95, 1][f]!; flash = f === 0 ? 0.35 : 0; glow = Math.max(0, 0.6 - f * 0.2); eyeOn = f < 2; }
  b.shadow(cx + 4, gy + 0.5, 20, 3.8, 0.4);
  const side = view === "l"; const back = view === "u"; const sh = side ? 2.2 : 11; const hipY = 38 + bob * 0.5 + collapse * 14; const topY = 20 + bob + squash * 0.6 + collapse * 26;
  // pieces: rubble positions when collapsed
  const P = (x: number, y: number, rx: number, ry: number, rubX: number, rubY: number, seed: number, Rm = S): void => { const t = collapse; ball(b, lerp(x, rubX, t) + sway * (1 - t) * (1 - y / 60), lerp(y, rubY, t), lerp(rx, rx * 0.8, t), lerp(ry, ry * 0.7, t), Rm, { rough: 0.1, seed, tex: (px, py) => (h2(px >> 1, py >> 1, seed) - 0.5) * 0.9 }); };
  const legF = (dx: number, ph: number): void => { const sw = swing * ph * 4; P(cx + dx + sw * 0.4, hipY + 7 + (swing * ph > 0.5 ? -1.5 : 0), 6.2, 9.4, cx + dx * 1.8 + (dx < 0 ? -5 : 4), 53, dx * 3 + 1); P(cx + dx + sw, gy - 5 - Math.max(0, swing * ph) * 2.5, 7, 4.6, cx + dx * 2, 54, dx + 9); };
  if (side) { legF(-4, -1); legF(4, 1); } else { legF(-8, 1); legF(8, -1); }
  const armAt = (dx: number, ph: number): void => {
    const sy = topY + 7; const up = armUp; const hx = cx + dx * (1 + (up > 0.5 ? -0.3 : 0.15)) + (side ? -swing * ph * 5 : 0); const hy = lerp(sy + 21 + swing * ph * (side ? 0 : 2), sy - 12, up) + slam * 22;
    const rubX = cx + dx * 1.6 + (dx < 0 ? -4 : 4), rubY = 51 + (dx < 0 ? 0 : 1); const t = collapse; const ex = lerp(cx + dx + (hx - cx - dx) * 0.4, rubX, t), ey = lerp((sy + hy) / 2 + 2, rubY - 2, t); capsule(b, lerp(cx + dx * 0.9, rubX, t), lerp(sy, rubY - 3, t), ex, ey, 4.4, S, { r1: 4, tex: (x, y) => (h2(x >> 1, y >> 1, 5) - 0.5) * 0.8 });
    P(hx, hy, 5.8, 5.4, rubX + dx * 0.2, rubY, dx + 13); if (!t) { b.hline(hx - 3, hy + 2, 6, S[0]!); b.set(hx - 4, hy - 1, S[4]!); if (slam > 0.8) { b.set(hx - 6, gy - 2, S[3]!); b.set(hx + 6, gy - 3, S[3]!); b.set(hx + 8, gy - 1, S[2]!); b.set(hx - 8, gy - 1, S[3]!); } }
  };
  if (side) armAt(2, -1); else if (!back) { /* arms drawn after torso */ }
  const dxS = side ? 0 : 0; void dxS;
  P(cx, hipY - 1, side ? 8 : 11, 5.6, cx, 52, 21); P(cx + sway * 0.5, (hipY + topY) / 2 + 1, side ? 8.2 : 12.2, 11.4, cx - 2, 49, 22, S);
  const tY = (hipY + topY) / 2 + 1; if (!collapse) {
    // moss, cracks, and the ember core
    for (let i = 0; i < 16; i++) { const x = cx - 10 + Math.floor(h2(i, 7) * 20), y = topY - 6 + Math.floor(h2(7, i) * 8); if (b.has(x, y) && h2(x, y, 2) > 0.2) b.set(x, y, R.moss[2 + (i % 3)]!); } b.line(cx - 7, tY + 2, cx - 4, tY + 8, S[0]!); b.line(cx + 6, tY - 5, cx + 8, tY + 3, S[0]!);
    if (!back) { const gc = side ? cx - 6 : cx; const E = [R.fire[1]!, R.fire[2]!, R.fire[3]!, R.fire[4]!]; const gi = Math.round(glow * 2.6); ball(b, gc, tY - 2, side ? 2.4 : 3.2, 3.2, [C("#3a1020"), C("#7a2420"), E[Math.min(3, gi)]!, E[Math.min(3, gi + 1)]!, C("#fff0b0")], { rim: false }); b.set(gc, tY - 2, C("#fff8d8")); b.hline(gc - 5, tY - 8, 3, E[1]!); b.hline(gc + 3, tY - 8, 3, E[1]!); }
    else { for (let i = 0; i < 4; i++) { b.set(cx - 6 + i * 4, tY - 6 + (i % 2) * 3, R.moss[3]!); b.set(cx - 5 + i * 4, tY - 5 + (i % 2) * 3, R.moss[2]!); } }
  }
  if (!side) { armAt(-sh, 1); armAt(sh, -1); } else armAt(-2, 1);
  for (const dx of side ? [-1] : [-1, 1]) P(cx + dx * (side ? 0 : 12), topY + 1, 5.6, 4.6, cx + dx * 9, 50, dx + 30);
  const hy = topY - 6 + bob * 0.4 + collapse * 7; P(cx - 0.5, hy, side ? 6 : 7, 6, cx + 6, 52, 40, S);
  if (!collapse && !back) { const ex = side ? [cx - 4] : [cx - 3, cx + 3]; const ec = eyeOn ? (glow > 0.8 ? C("#fff0a0") : R.fire[3]!) : S[1]!; for (const x of ex) { b.rect(x - 1, hy - 1, 3, 2, C("#1c1018")); if (eyeOn) { b.set(x, hy - 1, ec); b.set(x, hy, R.fire[2]!); } } b.hline(cx - 3, hy + 3, 6, S[0]!); b.set(cx - 2, hy + 2, S[4]!); }
  if (!collapse) { for (let i = 0; i < 5; i++) b.set(cx - 4 + i, hy - 5 - (i % 2), R.moss[2 + (i % 3 === 0 ? 1 : 0)]!); b.set(cx + 3, hy - 6, R.moss[4]!); }
  if (collapse > 0.8) for (let i = 0; i < 8; i++) { b.set(cx - 14 + Math.floor(h2(i, 3) * 28), 54 + (i % 3), S[1 + (i % 3)]!); }
  if (flash) b.flash(C("#fff4f0"), flash);
  return { c: b.toCanvas(), ax: AX, ay: AY };
}
export function creature(kind: CreatureKind, anim: Anim, frame: number, dir: Dir): Sprite { return kind === "hound" ? hound(anim, frame, dir) : golem(anim, frame, dir); }
