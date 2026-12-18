/** Style A creatures: Moor Hound (quadruped, 3 views) and Stone Golem (boulder body, glowing rune). */
import type { Anim, CreatureKind, Dir } from "../types.ts";
import type { Sprite } from "../kit.ts";
import { Buf, H, R, mixH, selout, type Ramp } from "./a-pal.ts";

const FUR: Ramp = ["#2a2230", "#4a4048", "#74655e", "#9c8a78", "#c8b8a0"];
const ROCK: Ramp = ["#241f38", "#47445f", "#79748a", "#a49cae", "#d8d0dc"];
const CYAN = ["#1c6a78", "#3ac8c8", "#8af0ff", "#ffffff"];

function chunk(b: Buf, x: number, y: number, w: number, h: number, ramp: Ramp = ROCK, round = 1): void {
  b.rect(x, y, w, h, ramp[2]!); b.hl(x + round, y, w - round * 2, ramp[3]!).vl(x, y + round, h - round * 2, ramp[3]!).hl(x + 1, y + h - 1, w - 1, ramp[1]!).vl(x + w - 1, y + 1, h - 1, ramp[1]!);
  for (let i = 0; i < round; i++) { b.clear(x + i, y + round - 1 - i < 0 ? y : y + round - 1 - i); } b.set(x + 1, y + 1, ramp[4]!); b.hl(x + 2, y + h - 2, w - 3, mixH(ramp[2]!, ramp[1]!, 0.5));
  for (let i = 0; i < Math.max(1, (w * h) / 40); i++) b.set(x + 2 + H(Math.max(1, w - 4), x, y, i), y + 2 + H(Math.max(1, h - 4), x, y, i, 3), ramp[1]!);
}
function moss(b: Buf, x: number, y: number, n: number): void { for (let i = 0; i < n; i++) b.set(x + i, y + (i & 1), i % 3 === 0 ? "#6aa845" : "#4f8a3c").set(x + i, y + 1 + (i & 1), "#2d6b3c"); }

// ------------------------------------------------------------------ hound
function houndSide(b: Buf, anim: Anim, f: number, atk: number): void {
  const walk = anim === "walk"; const g = f % 6; const bob = anim === "idle" ? [0, 0, 1, 1][f % 4]! : walk ? [0, -1, 0, 0, -1, 0][g]! : 0; const stretch = anim === "attack" ? [-1, 3, 5, 1][atk]! : 0; const crouch = anim === "attack" && atk === 0 ? 2 : 0;
  const lx = (n: number): number => n - stretch; const by = 8 + bob + crouch;
  const lg = walk ? [[-3, -1], [-1, 0], [1, 0], [3, -1], [1, 0], [-1, 0]][g]!.slice() as number[] : [0, 0];
  const lg2 = walk ? -lg[0]! : 0; const ll = walk ? [0, 0, -1, -1, 0, 0][g]! : 0, ll2 = walk ? [-1, 0, 0, 0, 0, -1][g]! : 0;
  const leg = (x: number, dx: number, lift: number, far: boolean): void => { const c = far ? FUR.map((v) => mixH(v, "#2e1c68", 0.3)) : FUR; const top = by + 5, bot = 19 + lift; b.rect(x + dx, top, 2, bot - top, c[2]!).vl(x + dx, top, bot - top, c[3]!).vl(x + dx + 1, top, bot - top, c[1]!); b.rect(x + dx - 1, bot - 1, 4, 2, c[1]!).hl(x + dx - 1, bot - 1, 3, c[3]!); b.set(x + dx - 1, bot, c[4]!); };
  leg(lx(9), lg[0]!, ll, true); leg(lx(19), lg2, ll2, true);
  b.ell(lx(15) + 1, by + 2, 8, 4, FUR[2]!).ell(lx(15), by + 1, 8, 3, FUR[3]!).hl(lx(9), by + 5, 14, FUR[1]!).ell(lx(11), by + 3, 4, 3, FUR[2]!).hl(lx(11), by - 2, 10, FUR[4]!).hl(lx(9), by - 1, 4, FUR[4]!); b.hl(lx(12), by + 4, 11, FUR[1]!);
  for (let i = 0; i < 5; i++) b.set(lx(11) + i * 3, by + 1 + (i & 1), FUR[1]!); b.hl(lx(8), by + 3, 3, FUR[4]!);
  leg(lx(11), -lg[0]!, ll2, false); leg(lx(21), -lg2, ll, false);
  // tail
  const tw = anim === "idle" ? [0, 1, 0, -1][f % 4]! : walk ? (g & 1 ? 1 : 0) : 0; b.line(lx(22), by + 1, lx(25) + tw, by - 3, FUR[2]!).line(lx(23), by + 1, lx(26) + tw, by - 3, FUR[1]!).set(lx(26) + tw, by - 4, FUR[3]!);
  // head
  const hy = by - 3 + (anim === "attack" ? atk === 1 || atk === 2 ? 1 : 0 : 0); const hx = lx(3);
  b.rect(hx + 3, hy + 1, 8, 6, FUR[2]!).hl(hx + 3, hy + 1, 8, FUR[3]!).vl(hx + 3, hy + 2, 5, FUR[3]!).hl(hx + 4, hy + 6, 7, FUR[1]!).rect(hx, hy + 3, 4, 3, FUR[3]!).hl(hx, hy + 3, 3, FUR[4]!).hl(hx, hy + 5, 4, FUR[1]!).set(hx - 1, hy + 4, "#1a1028").set(hx, hy + 4, "#1a1028");
  if (anim === "attack" && (atk === 1 || atk === 2)) { b.hl(hx, hy + 6, 4, "#7a1a34").set(hx, hy + 6, "#ffffff").set(hx + 2, hy + 6, "#ffffff").hl(hx + 1, hy + 7, 3, FUR[1]!); b.set(hx + 1, hy + 3, "#ffffff"); }
  b.set(hx + 4, hy + 3, "#ffd060").set(hx + 5, hy + 3, "#ff6a30"); b.set(hx + 4, hy + 2, FUR[1]!).set(hx + 5, hy + 2, FUR[1]!);
  b.rect(hx + 8, hy - 2, 3, 4, FUR[1]!).set(hx + 8, hy - 2, FUR[2]!).set(hx + 9, hy - 3, FUR[1]!).set(hx + 9, hy - 1, FUR[2]!).rect(hx + 10, hy - 1, 2, 3, FUR[0]!); b.rect(hx + 8, hy + 6, 4, 2, FUR[1]!).hl(hx + 8, hy + 6, 4, FUR[2]!);
}
function houndFront(b: Buf, anim: Anim, f: number, back: boolean, atk: number): void {
  const walk = anim === "walk"; const g = f % 6; const bob = anim === "idle" ? [0, 0, 1, 1][f % 4]! : walk ? [0, -1, 0, 0, -1, 0][g]! : 0; const lun = anim === "attack" ? [0, 1, 2, 0][atk]! : 0; const by = 8 + bob + lun;
  const ld = walk ? [1, 1, 0, -1, -1, 0][g]! : 0;
  const leg = (x: number, dy: number): void => { const bot = 19 + (dy < 0 ? dy : 0); b.rect(x, by + 4, 3, bot - by - 4, FUR[2]!).vl(x, by + 4, bot - by - 4, FUR[3]!).vl(x + 2, by + 4, bot - by - 4, FUR[1]!); b.rect(x - 1, bot - 1, 5, 2, FUR[1]!).hl(x - 1, bot - 1, 5, FUR[3]!); };
  leg(9, ld); leg(16, -ld);
  b.ell(14, by + 4, 7, 5, FUR[2]!).ell(13.5, by + 3, 6.5, 4, FUR[3]!).hl(8, by + 8, 12, FUR[1]!).vl(20, by + 3, 5, FUR[1]!);
  if (!back) { b.ell(14, by + 6, 3, 3, FUR[4]!); b.ell(14, by + 6, 2, 2, "#e8d8c0"); }
  const hy = by - 3 + (anim === "attack" && atk > 0 ? 1 : 0);
  if (back) { b.rect(10, hy - 1, 9, 8, FUR[2]!).hl(10, hy - 1, 9, FUR[3]!).hl(10, hy + 6, 9, FUR[1]!); b.rect(10, hy - 4, 3, 4, FUR[1]!).rect(16, hy - 4, 3, 4, FUR[0]!); const tw = anim === "idle" ? [0, 1, 0, -1][f % 4]! : 0; b.line(14, by + 3, 14 + tw, by - 4, FUR[2]!).line(15, by + 3, 15 + tw, by - 4, FUR[1]!); }
  else {
    b.rect(10, hy, 9, 7, FUR[2]!).hl(10, hy, 9, FUR[3]!).vl(10, hy + 1, 6, FUR[3]!).vl(18, hy + 1, 6, FUR[1]!).hl(11, hy + 6, 7, FUR[1]!); b.rect(12, hy + 4, 5, 4, FUR[3]!).hl(12, hy + 4, 5, FUR[4]!).hl(12, hy + 7, 5, FUR[1]!); b.rect(14, hy + 4, 2, 2, "#1a1028").set(14, hy + 4, "#3a3050");
    b.rect(10, hy - 3, 3, 4, FUR[1]!).set(10, hy - 3, FUR[2]!).set(10, hy - 2, FUR[2]!).rect(17, hy - 3, 3, 4, FUR[0]!).set(18, hy - 3, FUR[1]!); b.set(11, hy + 2, "#ffd060").set(12, hy + 2, "#ff6a30").set(16, hy + 2, "#ff6a30").set(17, hy + 2, "#ffd060"); b.hl(11, hy + 1, 3, FUR[0]!).hl(16, hy + 1, 3, FUR[0]!);
    if (anim === "attack" && (atk === 1 || atk === 2)) { b.hl(12, hy + 7, 5, "#7a1a34").set(12, hy + 7, "#ffffff").set(16, hy + 7, "#ffffff"); }
  }
}
function composeHound(anim: Anim, f: number, dir: Dir): Buf {
  const b = new Buf(28, 22); const atk = anim === "attack" ? f % 4 : 0; if (dir === "l") houndSide(b, anim, f, atk); else houndFront(b, anim, f, dir === "u", atk); return b;
}
function flipV(s: Buf): Buf { const o = new Buf(s.w, s.h); for (let y = 0; y < s.h; y++) o.d.set(s.d.subarray(y * s.w, y * s.w + s.w), (s.h - 1 - y) * s.w); return o; }
function shift(s: Buf, dx: number, dy: number): Buf { const o = new Buf(s.w, s.h); for (let y = 0; y < s.h; y++) for (let x = 0; x < s.w; x++) { const v = s.d[y * s.w + x]!; const nx = x + dx, ny = y + dy; if (v && nx >= 0 && ny >= 0 && nx < s.w && ny < s.h) o.d[ny * s.w + nx] = v; } return o; }

// ------------------------------------------------------------------ golem
function composeGolem(anim: Anim, f: number, dir: Dir): Buf {
  const b = new Buf(36, 40); const walk = anim === "walk"; const g = f % 6; const atk = anim === "attack" ? f % 4 : 0;
  const bob = anim === "idle" ? [0, 0, 1, 1][f % 4]! : walk ? [0, 0, -1, 0, 0, -1][g]! : 0; const ld = walk ? [1, 1, 0, -1, -1, 0][g]! : 0; const pulse = anim === "idle" ? f % 4 : 1;
  const arm = anim === "attack" ? [-9, -13, 4, 0][atk]! : walk ? ld * 2 : anim === "idle" ? [0, 0, 1, 1][f % 4]! : 0;
  const hurt = anim === "hurt";
  const y0 = 9 + bob;
  // legs
  if (dir === "l") { for (const [x, d, far] of [[15, -ld, true], [20, ld, false]] as [number, number, boolean][]) { const c = far ? ROCK.map((v) => mixH(v, "#2e1c68", 0.3)) : ROCK; chunk(b, x + d, 25 + bob, 8, 12 - (d > 0 ? 1 : 0) - bob, c, 2); chunk(b, x + d - 1, 34 + (d > 0 ? -1 : 0), 10, 4, c, 1); } }
  else { chunk(b, 10, 25 + bob, 8, 12 - bob - (ld > 0 ? 1 : 0), ROCK, 2); chunk(b, 9, 34 - (ld > 0 ? 1 : 0), 10, 4, ROCK, 1); chunk(b, 19, 25 + bob, 8, 12 - bob - (ld < 0 ? 1 : 0), ROCK, 2); chunk(b, 18, 34 - (ld < 0 ? 1 : 0), 10, 4, ROCK, 1); }
  // arms behind for side
  const armBlock = (x: number, a: number, left: boolean): void => {
    const ay = y0 + 5 + (a > 0 ? a : 0), up = a < -4;
    if (up) { chunk(b, x + (left ? 1 : -1), y0 - 3, 6, 9, ROCK, 2); chunk(b, x - 1 + (left ? 1 : -1), y0 - 8, 8, 6, ROCK, 2); b.hl(x + (left ? 2 : 0), y0 - 7, 4, ROCK[4]!); }
    else { chunk(b, x, ay, 6, 11, ROCK, 2); chunk(b, x - 1, ay + 9, 8, 7, ROCK, 2); b.hl(x, ay + 10, 6, ROCK[4]!); }
  };
  if (dir === "l") { armBlock(24 + (anim === "attack" ? -2 : 0), arm, false); }
  // torso
  chunk(b, 11, y0 + 1, 15, 17, ROCK, 3); b.hl(12, y0 + 12, 13, ROCK[1]!); b.hl(13, y0 + 13, 11, ROCK[0]!);
  if (dir === "d") { const pc = [CYAN[1]!, CYAN[2]!, CYAN[1]!, CYAN[0]!][pulse]!; b.disc(18, y0 + 8, 3, CYAN[0]!).disc(18, y0 + 8, 2, pc).set(18, y0 + 7, CYAN[3]!); b.line(14, y0 + 3, 16, y0 + 6, ROCK[0]!).line(22, y0 + 10, 21, y0 + 14, ROCK[0]!); b.hl(15, y0 + 11, 2, CYAN[0]!); }
  if (dir === "u") { b.line(16, y0 + 3, 19, y0 + 9, ROCK[0]!).line(19, y0 + 9, 17, y0 + 14, ROCK[0]!); moss(b, 13, y0 + 2, 6); }
  if (dir === "l") { b.line(15, y0 + 5, 17, y0 + 10, ROCK[0]!); b.disc(14, y0 + 8, 1.6, CYAN[1]!).set(13, y0 + 7, CYAN[3]!); }
  if (dir === "d") moss(b, 12, y0 + 1, 5);
  // shoulders
  if (dir !== "l") { b.orb(9.5, y0 + 4, 5.2, 4.6, ROCK, true); b.orb(27.5, y0 + 4, 5.2, 4.6, ROCK, false); moss(b, 6, y0 + 1, 4); }
  else b.orb(18, y0 + 4, 5.4, 4.6, ROCK, true);
  // head
  const hx = dir === "l" ? 11 : 14; const hy = y0 - 6 + (anim === "attack" && atk === 0 ? -1 : 0);
  chunk(b, hx, hy, dir === "l" ? 9 : 9, 9, ROCK, 2); b.hl(hx + 1, hy + 7, 7, ROCK[1]!);
  if (dir === "d") { const ec = hurt ? "#ffffff" : "#ffd060"; b.rect(hx + 1, hy + 3, 3, 2, "#241f38").rect(hx + 5, hy + 3, 3, 2, "#241f38").hl(hx + 1, hy + 3, 3, ec).hl(hx + 5, hy + 3, 3, ec); b.hl(hx + 3, hy + 6, 3, ROCK[0]!); b.set(hx + 2, hy + 4, "#ff8a30").set(hx + 6, hy + 4, "#ff8a30"); }
  if (dir === "l") { b.rect(hx, hy + 3, 3, 2, "#241f38").hl(hx, hy + 3, 3, hurt ? "#ffffff" : "#ffd060"); b.set(hx + 1, hy + 4, "#ff8a30"); b.hl(hx, hy + 6, 4, ROCK[0]!); }
  if (dir === "u") moss(b, hx + 1, hy, 6);
  // arms front
  if (dir === "l") { armBlock(10 + (anim === "attack" ? 0 : 0), -arm, true); }
  else { armBlock(2, arm, true); armBlock(28, arm, false); }
  if (anim === "attack" && atk === 2) { for (const [x, y] of [[3, 35], [8, 37], [29, 36], [33, 34], [12, 38], [25, 38]]) b.rect(x!, y!, 2, 2, ROCK[3]!).set(x!, y!, ROCK[4]!); }
  return b;
}
function rubble(b: Buf, lvl: number): void {
  const spots: [number, number, number, number][] = [[6, 31, 9, 7], [16, 29, 11, 9], [26, 32, 8, 6], [11, 25, 8, 7], [21, 26, 7, 6], [3, 35, 5, 4], [29, 36, 5, 3]];
  spots.slice(0, 3 + lvl * 2).forEach(([x, y, w, h]) => chunk(b, x, y, w, h, ROCK, 2)); moss(b, 14, 29, 5); b.rect(17, 28 - lvl, 3, 2, "#3ac8c8"); b.set(18, 28 - lvl, "#ffffff"); b.set(10, 31, "#3ac8c8");
}

export function creature(kind: CreatureKind, anim: Anim, frame: number, dir: Dir): Sprite {
  if (kind === "hound") {
    let b: Buf;
    if (anim === "death") { const idle = composeHound("idle", 0, dir); const base = composeHound("hurt", 0, dir); if (frame === 0) { b = shift(base, 1, 1); b.tint("#ff5050", 0.3); } else if (frame === 1) { b = shift(base, 2, 3); b.tint("#ff5050", 0.15); } else { b = shift(flipV(idle), 0, frame === 2 ? 0 : 1); b.tint("#8a6a8a", 0.12); } }
    else { b = composeHound(anim, frame, dir); if (anim === "hurt") { b = shift(b, 1, 0); b.tint(frame === 0 ? "#ffffff" : "#ff4040", frame === 0 ? 0.65 : 0.35); } }
    selout(b); return { c: b.toCanvas(), ax: 14, ay: 20 };
  }
  let b: Buf;
  if (anim === "death") { b = composeGolem("hurt", 0, dir); if (frame === 0) { b.tint("#ff6a6a", 0.25); } else if (frame === 1) { const s = new Buf(36, 40); for (let y = 0; y < 40; y++) { const sy = y < 10 ? -1 : y; if (sy >= 0) s.d.set(b.d.subarray(((y - 10 + 10) % 40) * 36, ((y - 10 + 10) % 40) * 36 + 36), y * 36); } b = shift(b, 0, 6); b.tint("#8a7a9a", 0.15); rubble(b, 0); } else if (frame === 2) { b = new Buf(36, 40); const bb = shift(composeGolem("idle", 0, dir), 0, 16); for (let y = 24; y < 40; y++) for (let x = 0; x < 36; x++) b.d[y * 36 + x] = bb.d[y * 36 + x]!; rubble(b, 1); } else { b = new Buf(36, 40); rubble(b, 2); } }
  else { b = composeGolem(anim, frame, dir); if (anim === "hurt") b.tint(frame === 0 ? "#ffffff" : "#ff4040", frame === 0 ? 0.6 : 0.3); }
  selout(b, 0.62); return { c: b.toCanvas(), ax: 18, ay: 38 };
}
export const _r = R;
