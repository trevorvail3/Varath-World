/** Style E creatures: a gaunt moor hound (ribs and hunger) and a rough-carved stone golem with a glowing flaw. */
import { Px, hash, rng, type Sprite } from "../kit.ts";
import type { Anim, CreatureKind, Dir } from "../types.ts";
import { C, RAMP, shadeEll, stoneBlocks, inkOutline, grain, hatch, atop, type Ramp } from "./e-kit.ts";

const FUR: Ramp = ["#2c2620", "#473d33", "#6a5d4c", "#8c7d66"];

function hound(anim: Anim, f: number, dir: Dir): Sprite {
  const W = 56, H = 40, p = new Px(W, H); const FY = 35;
  const t = anim === "walk" ? (f % 6) / 6 * Math.PI * 2 : 0; const bob = anim === "idle" ? (f % 4 === 2 ? 1 : 0) : anim === "walk" ? (Math.abs(Math.cos(t)) > 0.6 ? 1 : 0) : 0;
  const lunge = anim === "attack" ? [-2, -6, 4, 0][f % 4]! : 0; const jaw = anim === "attack" ? (f === 1 || f === 2 ? 4 : f === 0 ? 1 : 0) : 0; const crouch = anim === "attack" && f === 0 ? 2 : 0;
  if (anim === "death") {
    const k = f; const ox = 26; const oy = [FY - 15, FY - 11, FY - 8, FY - 6][k]!;
    shadeEll(p, ox, oy + 2, 14 - k * 0, 5 - (k > 1 ? 1 : 0), FUR, 3, { hatchCol: FUR[0] }); shadeEll(p, ox - 14, oy, 5, 3, FUR, 4); p.rect(ox - 20, oy + 1, 6, 2, FUR[2]); p.set(ox - 18, oy, C.ink); p.line(ox + 14, oy + 1, ox + 22, oy - (k > 1 ? 0 : 3), FUR[1]);
    for (let i = 0; i < 4; i++) p.hline(ox - 8 + i * 4, oy + 1 - (i % 2), 3, FUR[0]); for (const x of [-6, 2, 10, 16]) p.vline(ox + x, oy + 3, k > 1 ? 2 : 4 + (x % 3), FUR[1]);
    inkOutline(p, {}); grain(p, 5, 0.04, 0.08); return { c: p.c, ax: 28, ay: 38 };
  }
  const sx = 28 + lunge * (dir === "l" ? -1 : 1) * 0; // side: lunge shifts the whole animal forward (left)
  if (dir === "l") {
    const ox = 28 + (dir === "l" ? lunge : 0); const by = FY - 17 + bob + crouch;
    const leg = (x: number, ph: number, hind: boolean, far: boolean): void => {
      const sw = anim === "walk" ? Math.round(Math.sin(t + ph) * 5) : anim === "attack" ? (hind ? 2 : -2) : 0; const lift = anim === "walk" ? Math.max(0, Math.round(-Math.cos(t + ph) * 3)) : 0; const col: Ramp = far ? [FUR[0], FUR[0], FUR[1], FUR[1]] : FUR;
      const hip: [number, number] = [x, by + 8]; const knee: [number, number] = [x + (hind ? 3 : -1) + Math.round(sw * 0.4), by + 14 - Math.round(lift * 0.4)]; const foot: [number, number] = [x + sw, FY - lift - crouch * 0];
      for (let i = 0; i <= 6; i++) { const q = i / 6; const xx = Math.round(hip[0] + (knee[0] - hip[0]) * q), yy = Math.round(hip[1] + (knee[1] - hip[1]) * q); p.rect(xx - 1, yy, hind ? 3 : 2, 2, col[2]); p.set(xx - 1, yy, col[3]); }
      for (let i = 0; i <= 6; i++) { const q = i / 6; const xx = Math.round(knee[0] + (foot[0] - knee[0]) * q), yy = Math.round(knee[1] + (foot[1] - knee[1]) * q); p.rect(xx, yy, 2, 2, col[2]); p.set(xx, yy, col[1]); }
      p.rect(foot[0] - 2, foot[1] - 1, 4, 2, col[1]); p.set(foot[0] - 2, foot[1], col[3]);
    };
    const ph = anim === "walk" ? 0 : 0; leg(ox + 8, 3.1 + ph, true, true); leg(ox - 7, 0 + ph, false, true);
    shadeEll(p, ox + 7, by + 3, 8, 6, FUR, 7, { hatchCol: FUR[0] }); shadeEll(p, ox - 6, by + 4, 8, 7, FUR, 9, { hatchCol: FUR[0] }); shadeEll(p, ox, by + 2, 8, 4, FUR, 11);
    atop(p, () => { for (const x of [ox - 9, ox - 5, ox - 1]) { p.vline(x, by + 4, 6, FUR[0]); p.set(x + 1, by + 9, FUR[0]); } }); p.hline(ox - 8, by - 2, 24, FUR[0]); for (let x = ox - 8; x < ox + 16; x += 2) p.set(x, by - 3 + (x % 3 === 0 ? 1 : 0), FUR[1]);
    leg(ox + 12, 0 + ph, true, false); leg(ox - 10, 3.1 + ph, false, false);
    p.line(ox + 14, by + 1, ox + 22, by + 4 + (anim === "attack" ? -3 : 0), FUR[1]); p.line(ox + 14, by + 2, ox + 22, by + 5 + (anim === "attack" ? -3 : 0), FUR[2]); p.set(ox + 22, by + 5, FUR[0]);
    const hx = ox - 18, hy = by - 2 + (anim === "idle" ? (f % 4 === 1 ? 1 : 0) : 0) + (anim === "walk" ? 1 : 0);
    p.line(ox - 11, by + 1, hx + 3, hy + 3, FUR[2]); p.line(ox - 11, by + 3, hx + 3, hy + 6, FUR[1]); shadeEll(p, hx + 2, hy + 4, 5, 4, FUR, 13); p.rect(hx - 7, hy + 4, 8, 3, FUR[2]); p.hline(hx - 7, hy + 4, 8, FUR[3]); p.rect(hx - 7, hy + 7 + Math.min(jaw, 3), 7, 2, FUR[1]); if (jaw) { p.hline(hx - 6, hy + 7, 6, "#4a1c18"); p.set(hx - 5, hy + 7 + jaw - 1 + 1, C.b3); p.set(hx - 3, hy + 7, C.b3); p.set(hx - 6, hy + 6, C.b3); }
    p.set(hx - 8, hy + 4, C.ink); p.set(hx - 8, hy + 5, C.ink); p.set(hx - 1, hy + 3, "#d9a840"); p.set(hx - 2, hy + 3, C.f1); p.line(hx + 1, hy + 1, hx + 4, hy - 4, FUR[2]); p.line(hx + 3, hy + 1, hx + 6, hy - 3, FUR[1]); p.set(hx + 4, hy - 4, FUR[0]);
    atop(p, () => { for (let y = by - 3; y < by + 12; y++) for (let x = ox - 12; x < ox + 18; x++) if ((x + y * 2) % 7 === 0 && y > by + 4) p.set(x, y, FUR[0]); });
    hatch(p, ox, by + 4, 14, 8, FUR[0], 3, -1);
  } else {
    // front / back
    const back = dir === "u"; const by = FY - 19 + bob + crouch; const cx = 28; const sw = anim === "walk" ? Math.round(Math.sin(t) * 2) : 0;
    for (const s of [-1, 1]) { const x = cx + s * 6 + (s * sw); const lift = anim === "walk" ? (s * Math.sin(t) > 0.4 ? 2 : 0) : 0; p.rect(x - 1, by + 10, 3, 9 - lift, FUR[2]); p.vline(x - 1, by + 10, 9 - lift, FUR[3]); p.vline(x + 1, by + 10, 9 - lift, FUR[1]); p.rect(x - 2, FY - 1 - lift, 5, 2, FUR[1]); p.hline(x - 2, FY - lift, 5, FUR[0]); }
    shadeEll(p, cx, by + 6, 8, 8, FUR, 21, { hatchCol: FUR[0] }); atop(p, () => { for (let i = 0; i < 4; i++) { p.hline(cx - 5, by + 4 + i * 2, 4, FUR[0]); p.hline(cx + 2, by + 4 + i * 2, 4, FUR[0]); } });
    if (!back) { const hy = by - 5 + (anim === "attack" ? 2 : 0); shadeEll(p, cx, hy + 5, 6, 5, FUR, 23); p.rect(cx - 2, hy + 8, 5, 5 + jaw, FUR[2]); p.hline(cx - 2, hy + 8, 5, FUR[3]); p.rect(cx - 2, hy + 12 + jaw, 5, 1, FUR[0]); if (jaw) { p.rect(cx - 1, hy + 12, 3, jaw, "#4a1c18"); p.set(cx - 1, hy + 12, C.b3); p.set(cx + 1, hy + 12, C.b3); } p.set(cx - 3, hy + 4, "#d9a840"); p.set(cx + 3, hy + 4, "#d9a840"); p.set(cx - 3, hy + 3, C.ink); p.set(cx + 3, hy + 3, C.ink); p.set(cx, hy + 10, C.ink); p.set(cx - 1, hy + 10, C.ink); p.line(cx - 4, hy + 1, cx - 7, hy - 5, FUR[2]); p.line(cx + 4, hy + 1, cx + 7, hy - 5, FUR[1]); p.line(cx - 5, hy + 1, cx - 7, hy - 4, FUR[3]); }
    else { shadeEll(p, cx, by + 1, 6, 5, FUR, 25); p.line(cx + 1, by + 8, cx + 7, by - 1 - (anim === "attack" ? 2 : 0), FUR[1]); p.line(cx, by + 8, cx + 6, by - 1, FUR[2]); p.hline(cx - 3, by + 3, 7, FUR[0]); p.line(cx - 3, by - 4, cx - 5, by - 9, FUR[2]); p.line(cx + 3, by - 4, cx + 5, by - 9, FUR[1]); }
  }
  void sx; void RAMP;
  if (anim === "hurt") p.tint("#c83a28", 0.4);
  inkOutline(p, {}); grain(p, 9, 0.04, 0.08);
  p.g.save(); p.g.globalCompositeOperation = "destination-over"; for (let x = -10; x <= 10; x++) if (x % 2 === 0) { p.g.fillStyle = "rgba(24,16,8,0.28)"; p.g.fillRect(28 + x, FY + 1, 1, 1); p.g.fillRect(28 + x + 1, FY + 2, 1, 1); } p.g.restore();
  return { c: p.c, ax: 28, ay: 38 };
}

const ROCK: Ramp = ["#363a38", "#555a56", "#7a7d73", "#a0a294"];
function glowCrack(p: Px, pts: [number, number][], pulse: number): void {
  const col = pulse ? C.f2 : C.f1; for (let i = 0; i < pts.length - 1; i++) { const a = pts[i]!, b = pts[i + 1]!; p.line(a[0] - 1, a[1], b[0] - 1, b[1], C.f0); p.line(a[0] + 1, a[1], b[0] + 1, b[1], C.f0); }
  for (let i = 0; i < pts.length - 1; i++) { const a = pts[i]!, b = pts[i + 1]!; p.line(a[0], a[1], b[0], b[1], col); } for (const q of pts) p.set(q[0], q[1], C.f3);
}
function golem(anim: Anim, f: number, dir: Dir): Sprite {
  const W = 56, H = 64, p = new Px(W, H); const FY = 59, cx = 28; const t = anim === "walk" ? (f % 6) / 6 * Math.PI * 2 : 0; const side = dir === "l", back = dir === "u";
  const bob = anim === "idle" ? (f % 4 === 2 ? 1 : 0) : anim === "walk" ? (Math.abs(Math.sin(t)) > 0.7 ? 1 : 0) : 0; const pulse = anim === "idle" ? f % 2 : anim === "attack" ? 1 : (f + 1) % 2;
  if (anim === "death") {
    const r = rng(41 + f); const heap = [0, 6, 12, 16][f]!; const by = FY - 36 + heap * 1.5;
    if (f < 3) { const sink = [0, 6, 14][f]!; p.rect(cx - 12, by + sink, 24, 22 - sink, ROCK[2]); stoneBlocks(p, cx - 12, by + sink, 24, 22 - sink, 6, { course: 8, ramp: ROCK }); p.rect(cx - 7 + f * 6, by - 8 + sink, 12, 10, ROCK[2]); p.rect(cx - 7 + f * 6, by - 8 + sink, 12, 2, ROCK[3]); glowCrack(p, [[cx, by - 6 + sink], [cx + 1, by + 6 + sink]], f % 2); p.rect(cx - 20, FY - 6, 8, 6, ROCK[2]); p.rect(cx + 14, FY - 8, 8, 8, ROCK[1]); }
    for (let i = 0; i < 6 + f * 5; i++) { const x = cx - 18 + Math.floor(r() * 36), w = 3 + Math.floor(r() * 6), y = FY - 3 - Math.floor(r() * (f * 3 + 2)); const h = 3 + Math.floor(r() * 4); p.rect(x, y - h + 3, w, h, ROCK[1 + (i % 3)]!); p.hline(x, y - h + 3, w, ROCK[3]); p.hline(x, y + 2, w, ROCK[0]); }
    if (f >= 2) { glowCrack(p, [[cx - 4, FY - 5], [cx - 2, FY - 3], [cx - 5, FY - 2]], 1); for (let i = 0; i < 5; i++) p.set(cx - 6 + i * 3, FY - 6 - (i % 2) * 3, C.f2); }
    inkOutline(p, {}); grain(p, 5, 0.05, 0.1); return { c: p.c, ax: 28, ay: 62 };
  }
  const atk = anim === "attack" ? f : -1; const armUp = atk === 0 ? 14 : atk === 1 ? 24 : atk === 2 ? -4 : atk === 3 ? 4 : 0; const lean = atk === 1 ? -2 : atk === 2 ? 3 : 0; const by = FY - 44 + bob + (atk === 2 ? 3 : 0);
  const leg = (x: number, ph: number, far: boolean): void => { const sw = anim === "walk" ? Math.round(Math.sin(t + ph) * (side ? 5 : 0)) : 0; const lift = anim === "walk" ? Math.max(0, Math.round(-Math.cos(t + ph) * 3)) : 0; const w = side ? 10 : 11; const x0 = x + sw - (w >> 1); const y0 = by + 28, h = FY - lift - y0 - 3;
    shadeEll(p, x0 + (w >> 1), y0 + (h >> 1), w / 2 + 1, h / 2 + 1, far ? [ROCK[0], ROCK[0], ROCK[1], ROCK[1]] : ROCK, 31 + Math.floor(ph * 3), { lump: 0.1 }); p.rect(x0 - 1, FY - lift - 4, w + 2, 4, far ? ROCK[1] : ROCK[2]); p.hline(x0 - 1, FY - lift - 4, w + 2, ROCK[3]); p.hline(x0 - 1, FY - lift, w + 2, ROCK[0]); };
  if (side) { leg(cx - 3, 3.1, true); } else { leg(cx - 8, 0, false); leg(cx + 8, 3.1, false); }
  const torsoW = side ? 11 : 17; const tx = cx + lean;
  shadeEll(p, tx, by + 20, torsoW, 12, ROCK, 33, { lump: 0.1 }); p.rect(tx - torsoW + 2, by + 10, torsoW * 2 - 4, 14, ROCK[2]); stoneBlocks(p, tx - torsoW + 1, by + 9, torsoW * 2 - 2, 20, 35, { course: 7, ramp: ROCK, moss: 0.4 });
  atop(p, () => { for (let y = by + 9; y < by + 30; y++) for (let x = tx - torsoW; x < tx + torsoW; x++) if (x > tx + torsoW * 0.4 && (x + y) % 3 === 0) p.set(x, y, "rgba(20,24,22,0.45)"); });
  for (let i = 0; i < 4; i++) { const mx = tx - torsoW + 3 + i * 7; for (let k = 0; k < 4; k++) p.set(mx + k, by + 9 + (k % 2), k % 2 ? C.m3 : C.m2); }
  if (!back) glowCrack(p, side ? [[tx - 3, by + 12], [tx - 1, by + 17], [tx - 4, by + 21], [tx - 2, by + 26]] : [[tx - 2, by + 11], [tx + 1, by + 16], [tx - 3, by + 20], [tx + 2, by + 25], [tx, by + 29]], pulse);
  else glowCrack(p, [[tx + 3, by + 10], [tx, by + 16], [tx + 4, by + 22]], pulse);
  // head: low, sunken between shoulders
  const hx = tx + (side ? -2 : 0); shadeEll(p, hx, by + 5, 7, 6, ROCK, 37, { lump: 0.14 }); p.rect(hx - 4, by + 2, 9, 3, ROCK[1]); p.hline(hx - 4, by + 2, 9, ROCK[3]);
  if (!back) { p.rect(hx - 4 + (side ? -1 : 0), by + 4, 3, 2, C.f2); p.rect(hx + 1 + (side ? -2 : 0), by + 4, 3, 2, C.f2); p.set(hx - 3 + (side ? -1 : 0), by + 4, C.f3); p.set(hx + 2 + (side ? -2 : 0), by + 4, C.f3); p.hline(hx - 3, by + 8, 7, ROCK[0]); }
  // arms
  const armA = (s: number, far: boolean): void => {
    const swing = anim === "walk" ? Math.round(Math.sin(t + (s > 0 ? 0 : 3.1)) * (side ? 6 : 2)) : 0; const sx = side ? tx - 2 : tx + s * (torsoW - 1); const sy = by + 12; const up = armUp;
    const ex = sx + (side ? -swing - (up > 10 ? 4 : 0) : s * 3), ey = sy + 14 - Math.round(up * 0.6) * (up > 0 ? 1 : 1) + (up < 0 ? 6 : 0); const mxx = Math.round((sx + ex) / 2) + (side ? 0 : s * 2), myy = Math.round((sy + ey) / 2);
    const col: Ramp = far ? [ROCK[0], ROCK[0], ROCK[1], ROCK[1]] : ROCK;
    shadeEll(p, mxx, myy, 5, Math.max(5, Math.abs(ey - sy) / 2 + 2), col, 41 + s, { lump: 0.1 }); shadeEll(p, ex, ey + 2, 6, 5.5, col, 43 + s, { lump: 0.14 }); p.hline(ex - 4, ey + 6, 9, col[0]); p.set(ex - 2, ey + 1, col[3]); p.hline(ex - 3, ey + 3, 4, col[0]);
  };
  if (side) armA(1, true); else armA(-1, false); if (!side) armA(1, false);
  if (side) armA(-1, false);
  if (atk === 2) { for (let i = 0; i < 8; i++) { p.set(cx - 20 + i * 5 + (i % 2) * 2, FY - 1 - (i % 3), C.sand0); p.set(cx - 18 + i * 5, FY - 3 - (i % 2) * 2, C.b1); } }
  if (anim === "hurt") p.tint("#c83a28", 0.35);
  inkOutline(p, {}); grain(p, 7, 0.05, 0.1); hatch(p, cx + 6, by + 10, 10, 30, C.ink, 4, -1);
  p.g.save(); p.g.globalCompositeOperation = "destination-over"; for (let x = -16; x <= 16; x++) if (x % 2 === 0) { p.g.fillStyle = "rgba(24,16,8,0.3)"; p.g.fillRect(cx + x, FY + 1, 1, 1); p.g.fillRect(cx + x + 1, FY + 2, 1, 1); } p.g.restore();
  void hash;
  return { c: p.c, ax: 28, ay: 62 };
}
export function paintCreature(kind: CreatureKind, anim: Anim, frame: number, dir: Dir): Sprite { return kind === "hound" ? hound(anim, frame, dir) : golem(anim, frame, dir); }
