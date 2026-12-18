/** Style C creatures: Moor Hound (quadruped) and Stone Golem (chunky boulder giant). */
import { Px, type Sprite } from "../kit.ts";
import type { Anim, CreatureKind, Dir } from "../types.ts";
import { K, OL, poly } from "./c-pal.ts";

const FUR = "#7c6248", FUR2 = "#56402c", FURH = "#a08464", BELLY = "#b89c76", EYE = "#ffb41c";
function shearRows(src: Px, k: number, pivot: number): Px { const o = new Px(src.w, src.h); for (let y = 0; y < src.h; y++) o.g.drawImage(src.c, 0, y, src.w, 1, Math.round((pivot - y) * k), y, src.w, 1); return o; }

// ------------------------------------------------------------------ hound
function hound(p: Px, anim: Anim, f: number, dir: Dir): void {
  const gy = 26; // ground row
  const walk = anim === "walk"; const c = f % 4; const atk = anim === "attack"; const dead = anim === "death";
  const bob = anim === "idle" ? (f % 2) : walk ? (c % 2) : 0;
  let ox = 0; if (atk) ox = [2, -3, -5, 0][f]!; if (anim === "hurt") ox = 2;
  const open = atk && (f === 1 || f === 2);
  if (dir === "l") {
    if (dead) {
      if (f === 0) { ox = 2; }
      const ly = f >= 2 ? 1 : 0;
      if (f >= 1) { // lying on its side
        const y0 = gy - 8; p.ellipse(21, y0 + 4, 12, 4, FUR); p.rect(10, y0 + 5, 22, 2, FUR2); p.rect(12, y0 + 3, 9, 1, BELLY); p.rect(3, y0 + 1, 9, 7, FUR); p.rect(0, y0 + 4, 4, 4, FURH); p.set(0, y0 + 4, K.black); p.rect(6, y0 - 2, 4, 4, FUR2); p.set(6, y0 + 3, K.white); p.line(5, y0 + 3, 7, y0 + 5, K.black); p.line(7, y0 + 3, 5, y0 + 5, K.black);
        if (f === 1) { for (const x of [13, 17, 26, 30]) p.rect(x, y0 + 7 + 0, 3, 5, FUR2); } else { for (const x of [11, 15, 27, 31]) p.rect(x, y0 - 3 + ly, 3, 5, FUR2); p.rect(32, y0 + 2, 6, 2, FUR); }
        return;
      }
    }
    const bx = 20 + ox, by = 16 + bob;
    // tail
    p.line(bx + 10, by - 2, bx + 14, by - 8 - (anim === "hurt" ? -6 : 0), FUR2); p.line(bx + 11, by - 2, bx + 15, by - 8, FUR); p.rect(bx + 13, by - 10, 3, 3, FURH);
    // legs (back pair darker)
    const ls = walk ? [[3, -2, 0, 2], [0, 0, 0, 0], [-3, 2, 0, -2], [0, 0, 0, 0]][c]! : [0, 0, 0, 0]; const lift = walk ? [[0, 2, 0, 0], [2, 0, 0, 2], [0, 0, 2, 0], [0, 2, 0, 0]][c]! : [0, 0, 0, 0];
    const leg = (x: number, l: number, col: string, dx: number): void => { p.rect(x + dx, gy - 7 + bob, 3, 7 - l, col); p.rect(x + dx - 1, gy - 2 - l + 1, 4, 2, FURH); };
    leg(bx + 8, lift[3]!, FUR2, ls[3]!); leg(bx - 9, lift[1]!, FUR2, ls[1]!);
    // body
    p.ellipse(bx + 1, by, 12, 6, FUR); p.rect(bx - 10, by, 22, 5, FUR); p.rect(bx - 6, by + 3, 14, 3, BELLY); p.rect(bx + 4, by - 6, 8, 3, FUR2); p.rect(bx - 6, by - 6, 8, 1, FURH); p.hline(bx - 1, by - 3, 3, FUR2);
    leg(bx + 5, lift[2]!, FUR, ls[2]!); leg(bx - 12, lift[0]!, FUR, ls[0]!);
    // head
    const hx = bx - 15 - (atk ? 1 : 0), hy = by - 9 + (anim === "hurt" ? 2 : 0);
    p.rect(hx, hy, 10, 9, FUR); p.rect(hx + 6, hy, 4, 9, FUR2); p.rect(hx - 5, hy + 3, 6, 5, FURH); p.rect(hx - 6, hy + 3, 2, 3, K.black); p.rect(hx, hy + 1, 3, 1, FURH);
    p.rect(hx + 5, hy - 5, 4, 6, FUR2); p.rect(hx + 6, hy - 7, 2, 3, FUR2); p.rect(hx + 5, hy - 5, 1, 5, FUR);
    p.rect(hx + 1, hy + 2, 2, 2, K.black); p.set(hx + 1, hy + 2, EYE); p.set(hx + 2, hy + 2, EYE);
    if (open) { p.rect(hx - 5, hy + 6, 7, 3, K.red2); p.rect(hx - 5, hy + 6, 7, 1, K.black); for (let i = 0; i < 3; i++) { p.set(hx - 5 + i * 2, hy + 6, K.white); p.set(hx - 4 + i * 2, hy + 8, K.white); } p.rect(hx - 5, hy + 8, 6, 2, FURH); } else { p.hline(hx - 5, hy + 6, 6, FUR2); }
    p.rect(hx - 1, hy + 7, 5, 2, BELLY); // collar patch
    p.rect(hx + 3, hy + 8, 6, 2, K.red); p.set(hx + 5, hy + 10, K.yel);
  } else {
    const bx = 20, by = 17 + bob; const front = dir === "d";
    if (dead) { /* use the side-view corpse look from the front */ }
    // legs
    const lift = walk ? [[0, 2], [2, 0], [0, 0], [0, 2]][c]! : [0, 0];
    for (const [x, l] of [[bx - 8, lift[0]!], [bx + 4, lift[1]!]] as const) { p.rect(x, gy - 8 + bob, 4, 8 - l, FUR); p.rect(x, gy - 3 - l + 1, 4, 3, FURH); p.hline(x, gy - l, 4, FUR2); }
    if (!front) { p.line(bx + 6, by - 2, bx + 10, by - 11 - (f % 2) * 2, FUR2); p.line(bx + 7, by - 2, bx + 11, by - 11 - (f % 2) * 2, FUR); p.rect(bx + 9, by - 14 - (f % 2) * 2, 3, 3, FURH); }
    p.ellipse(bx, by, 10, 7, FUR); p.rect(bx - 10, by - 1, 20, 6, FUR); p.rect(bx + 4, by - 2, 6, 7, FUR2); p.rect(bx - 6, by - 5, 6, 1, FURH);
    if (front) {
      const hy = by - 13 + (atk ? 2 : 0) + (anim === "hurt" ? 1 : 0);
      p.rect(bx - 7, hy, 14, 11, FUR); p.rect(bx + 3, hy, 4, 11, FUR2); p.rect(bx - 7, hy, 14, 1, FURH);
      p.rect(bx - 9, hy - 5, 5, 8, FUR2); p.rect(bx + 4, hy - 5, 5, 8, FUR2); p.rect(bx - 9, hy - 5, 2, 7, FUR); p.rect(bx - 8, hy - 7, 3, 3, FUR2); p.rect(bx + 5, hy - 7, 3, 3, FUR2);
      p.rect(bx - 5, hy + 3, 3, 3, K.black); p.rect(bx + 2, hy + 3, 3, 3, K.black); p.rect(bx - 5, hy + 3, 2, 2, EYE); p.rect(bx + 2, hy + 3, 2, 2, EYE);
      p.rect(bx - 3, hy + 6, 6, 5, FURH); p.rect(bx - 2, hy + 6, 4, 2, K.black); if (atk && (f === 1 || f === 2)) { p.rect(bx - 3, hy + 9, 6, 3, K.red2); p.set(bx - 3, hy + 9, K.white); p.set(bx + 2, hy + 9, K.white); p.set(bx - 1, hy + 9, K.white); } p.rect(bx - 6, by - 3, 12, 2, K.red); p.set(bx, by - 1, K.yel);
    } else { p.rect(bx - 6, by - 13, 12, 9, FUR); p.rect(bx + 2, by - 13, 4, 9, FUR2); p.rect(bx - 6, by - 13, 12, 1, FURH); p.rect(bx - 8, by - 17, 4, 7, FUR2); p.rect(bx + 4, by - 17, 4, 7, FUR2); p.rect(bx - 8, by - 17, 1, 6, FUR); p.rect(bx - 3, by - 4, 6, 2, K.red); p.set(bx, by - 2, K.yel); p.rect(bx - 2, by - 8, 4, 3, FUR2); }
  }
}

// ------------------------------------------------------------------ golem
const SEP = "#3a4050";
function slab(p: Px, x: number, y: number, w: number, h: number, seed: number, tone: 0 | 1 = 0, glow = false): void {
  const [a, b, c] = tone ? [K.s2, K.s3, SEP] : [K.s2, K.s3, K.s3];
  p.rect(x, y, w, h, a); p.rect(x, y, w, 2, K.s1); p.vline(x, y, h - 1, K.s1); p.rect(x + w - 3, y + 2, 3, h - 2, b); p.rect(x, y + h - 3, w, 3, b); p.hline(x + 1, y + h - 1, w - 1, c);
  const cx = x + 2 + ((seed * 5) % Math.max(1, w - 6)), cy = y + 3 + ((seed * 3) % Math.max(1, h - 8)); p.line(cx, cy, cx + 2, cy + 3, b); p.set(cx + 3, cy + 3, b);
  if (seed % 3 === 0) { p.rect(x + 1, y + 1, 4, 2, K.moss); p.set(x + 2, y + 3, K.l3); }
  if (glow) { p.set(cx + 1, cy + 1, K.ember); p.set(cx + 2, cy + 2, K.fire); }
}
function golem(p: Px, anim: Anim, f: number, dir: Dir): void {
  const gy = 54; const c = f % 4; const walk = anim === "walk"; const atk = anim === "attack"; const dead = anim === "death";
  if (dead && f >= 2) { // rubble
    const y0 = gy - 12; const pcs: [number, number, number, number][] = [[6, y0 + 4, 12, 8], [18, y0 + 1, 14, 11], [32, y0 + 5, 11, 7], [12, y0 + 8, 10, 4], [26, y0 + 8, 8, 4], [14, y0 - 4, 8, 6]];
    pcs.forEach(([x, y, w, h], i) => slab(p, x, y, w, h, i + 1, 0, i === 1 && f === 2)); p.rect(21, y0 + 2, 4, 3, f === 3 ? K.s3 : K.ember); p.set(22, y0 + (f === 3 ? 3 : 2), f === 3 ? K.ember : K.fire); return;
  }
  let bob = anim === "idle" ? f % 2 : walk ? (c % 2 ? -1 : 0) : 0; let arm: "rest" | "mid" | "up" | "down" = "rest"; let lean = 0;
  if (atk) { arm = (["mid", "up", "down", "rest"] as const)[f]!; bob = [0, -2, 2, 0][f]!; lean = [0, 2, -3, 0][f]!; }
  if (anim === "hurt") { lean = 2; arm = "mid"; }
  const lLift = walk ? (c === 1 ? 3 : 0) : 0, rLift = walk ? (c === 3 ? 3 : 0) : 0; const ls = walk ? [3, 0, -3, 0][c]! : 0;
  const front = dir === "d";
  const armY = (): [number, number] => arm === "up" ? [2, -1] : arm === "mid" ? [14, 12] : arm === "down" ? [26, 44] : [18, 42]; // [armTop, fistTop]
  const [aT, fT] = armY();
  if (dir === "l") {
    // far leg + far arm (darker), then near leg, torso, head, near arm
    slab(p, 24 - ls, 40, 10, 14 - rLift, 4, 1); p.rect(23 - ls, 51 - rLift, 12, 4, K.s3);
    slab(p, 30 + lean, aT + bob + 2, 9, (arm === "up" ? 16 : 28), 5, 1); slab(p, 29 + lean, fT + bob + 2, 11, 10, 6, 1);
    slab(p, 13 + ls, 40, 10, 14 - lLift, 2); p.rect(12 + ls, 51 - lLift, 12, 4, K.s2);
    poly(p, [[11 + lean, 18 + bob], [36 + lean, 17 + bob], [40 + lean, 30 + bob], [34 + lean, 41 + bob], [14 + lean, 41 + bob], [9 + lean, 30 + bob]], K.s2);
    poly(p, [[11 + lean, 18 + bob], [25 + lean, 17 + bob], [22 + lean, 32 + bob], [14 + lean, 41 + bob], [9 + lean, 30 + bob]], K.s1);
    poly(p, [[33 + lean, 20 + bob], [40 + lean, 30 + bob], [34 + lean, 41 + bob], [28 + lean, 41 + bob]], K.s3); p.hline(14 + lean, 40 + bob, 20, SEP);
    p.rect(15 + lean, 24 + bob, 3, 8, K.ember); p.set(15 + lean, 24 + bob, K.fire); p.rect(26 + lean, 22 + bob, 5, 2, K.moss); p.set(27 + lean, 24 + bob, K.l3); p.line(26 + lean, 30 + bob, 30 + lean, 36 + bob, K.s3);
    slab(p, 3 + lean, 5 + bob, 16, 14, 7); p.rect(4 + lean, 9 + bob, 7, 3, K.s3); p.rect(5 + lean, 10 + bob, 3, 2, K.ember); p.set(5 + lean, 10 + bob, K.fire); p.hline(5 + lean, 15 + bob, 7, SEP);
    slab(p, 8 + lean, aT + bob, 11, (arm === "up" ? 18 : 28), 8); slab(p, 5 + lean, fT + bob, 15, 11, 9);
  } else {
    slab(p, 13, 39, 10, 15 - lLift, 2); p.rect(11, 51 - lLift, 14, 4, K.s3); slab(p, 25, 39, 10, 15 - rLift, 3); p.rect(23, 51 - rLift, 14, 4, K.s3);
    // arms behind torso edge
    slab(p, 0, aT + bob, 10, (arm === "up" ? 18 : 28), 4); slab(p, 38, aT + bob, 10, (arm === "up" ? 18 : 28), 5);
    slab(p, 0, fT + bob, 13, 11, 6); slab(p, 35, fT + bob, 13, 11, 7);
    poly(p, [[7 + lean, 15 + bob], [41 + lean, 15 + bob], [38 + lean, 28 + bob], [35 + lean, 42 + bob], [13 + lean, 42 + bob], [10 + lean, 28 + bob]], K.s2);
    poly(p, [[7 + lean, 15 + bob], [22 + lean, 15 + bob], [20 + lean, 28 + bob], [16 + lean, 42 + bob], [13 + lean, 42 + bob], [10 + lean, 28 + bob]], K.s1);
    poly(p, [[34 + lean, 15 + bob], [41 + lean, 15 + bob], [38 + lean, 28 + bob], [35 + lean, 42 + bob], [30 + lean, 42 + bob]], K.s3); p.hline(13 + lean, 41 + bob, 22, SEP); p.vline(10, aT + bob, 6, SEP);
    slab(p, 3 + lean, 12 + bob, 13, 11, 9); slab(p, 32 + lean, 12 + bob, 13, 11, 10);
    if (front) {
      slab(p, 16 + lean, 3 + bob, 16, 15, 11); p.rect(17 + lean, 9 + bob, 14, 2, K.s3); p.rect(19 + lean, 11 + bob, 4, 3, K.ember); p.rect(26 + lean, 11 + bob, 4, 3, K.ember); p.set(19 + lean, 11 + bob, K.fire); p.set(26 + lean, 11 + bob, K.fire); p.hline(20 + lean, 16 + bob, 8, SEP);
      p.rect(23 + lean, 22 + bob, 3, 14, K.ember); p.rect(18 + lean, 27 + bob, 13, 3, K.ember); p.set(24 + lean, 25 + bob, K.fire); p.set(24 + lean, 28 + bob, K.fire); p.rect(15 + lean, 33 + bob, 3, 1, K.s3);
    } else { slab(p, 16 + lean, 3 + bob, 16, 15, 12); p.rect(17 + lean, 14 + bob, 14, 2, K.moss); p.rect(19 + lean, 16 + bob, 4, 2, K.l3); p.line(24 + lean, 22 + bob, 20 + lean, 34 + bob, K.s3); p.line(30 + lean, 24 + bob, 28 + lean, 36 + bob, K.s3); }
  }
  if (atk && f === 2) for (let i = 0; i < 7; i++) { p.rect(0 + i * 2, gy - 1 - (i % 2) * 2, 2, 2, K.cream2); p.rect(34 + i * 2, gy - 1 - (i % 2) * 2, 2, 2, K.cream2); }
  if (dead && f === 1) { p.rect(22, 20, 4, 4, K.fire); p.line(20, 16, 26, 30, K.ember); }
}

export function paintCreature(kind: CreatureKind, anim: Anim, frame: number, dir: Dir): Sprite {
  const W = kind === "golem" ? 48 : 40, H = kind === "golem" ? 64 : 34; const raw = new Px(W, H); const gy = kind === "golem" ? 61 : 32;
  if (kind === "hound") { raw.g.translate(0, 5); hound(raw, anim, frame, dir); raw.g.setTransform(1, 0, 0, 1, 0, 0); } else { raw.g.translate(0, 6); golem(raw, anim, frame, dir); raw.g.setTransform(1, 0, 0, 1, 0, 0); }
  let out = raw;
  if (anim === "death" && kind === "golem" && frame === 0) out = shearRows(raw, 0.06, gy);
  if (anim === "death" && kind === "hound" && frame === 0 && dir !== "l") out = shearRows(raw, 0.12, gy);
  out.outline(OL, true);
  if (anim === "hurt") out.tint("#ff3030", frame === 0 ? 0.55 : 0.28); if (anim === "death" && frame === 0) out.tint("#ff3030", 0.3);
  return { c: out.c, ax: W >> 1, ay: gy };
}
