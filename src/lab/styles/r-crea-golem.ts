/**
 * R-family Stone Golem: a hulking guardian built from chamfered stone blocks (lit top face, lit left face, shaded right/bottom, 1 px dark seams
 * between fitted pieces). Rune eyes and a chest sigil glow from cfg.pal.R.fire; moss and cracks scale with cfg.mood.weather. Collapse lerps every
 * block to a rubble mound, so death is built from the same parts as life.
 */
import type { Anim, Dir } from "../types.ts";
import type { Sprite } from "../kit.ts";
import { Buf, h2, mixC } from "./d-kit.ts";
import type { RCfg } from "./r-cfg.ts";

/** Real opaque height measured in the sprite sheet (idle, excluding ground shadow): ~41 px (was 47); 40 was the target, +1 is the brow/moss. A golem is deliberately a little over the 36 px person. */
const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
interface Part { x: number; y: number; w: number; h: number; bev: number; seed: number; rubble?: boolean; dark?: boolean }

export function drawGolem(cfg: RCfg, anim: Anim, f: number, dir: Dir): Sprite {
  const pal = Object.fromEntries(Object.entries(cfg.pal.R).map(([k, v]) => [k, v as unknown as number[]])) as Record<"iron" | "stone" | "fire" | "roof" | "bone" | "leather" | "weathered" | "bark" | "slate" | "moss", number[]>; const W = 60, H = 62, AX = 30, AY = 57, cx = 30, gy = 57; const b = new Buf(W, H); const weather = cfg.mood.weather;
  const S = pal.stone, MOSS = pal.moss, FIRE = pal.fire; const deep = pal.slate[0]!;
  const side = dir === "l", back = dir === "u";
  // ---- pose
  let bob = 0, sway = 0, lift0 = 0, lift1 = 0, glow = 0.55, flash = 0, col = 0, eyeOn = true, squat = 0, lean = 0; let dust = 0, chips = 0;
  let a0 = { x: 0, y: 0 }, a1 = { x: 0, y: 0 }; // fist offsets from rest
  if (anim === "idle") { const k = Math.sin((f / 4) * Math.PI * 2); bob = k * 0.7; glow = [0.35, 0.7, 1, 0.7][f]!; a0 = { x: 0, y: -k * 0.6 }; a1 = { x: 0, y: k * 0.6 }; }
  else if (anim === "walk") { const ph = (f / 6) * Math.PI * 2; lift0 = Math.max(0, Math.sin(ph)) * 4; lift1 = Math.max(0, Math.sin(ph + Math.PI)) * 4; bob = -Math.abs(Math.sin(ph)) * 1.6 + 0.6; sway = Math.sin(ph) * 1; a0 = { x: 0, y: Math.sin(ph) * 2.5 }; a1 = { x: 0, y: -Math.sin(ph) * 2.5 }; glow = 0.55 + 0.35 * Math.abs(Math.cos(ph)); dust = f === 0 ? 1 : f === 3 ? 2 : 0; }
  else if (anim === "attack") {
    // 0 wind-up (crouch, fists rising), 1 overhead (stretched, fists above head), 2 SLAM, 3 recover
    const up = [{ x: 3, y: -16 }, { x: 4, y: -33 }, { x: -2, y: 10 }, { x: 0, y: 2 }][f]!; a0 = { x: -up.x, y: up.y }; a1 = { x: up.x, y: up.y }; squat = [3, -2, 5, 1][f]!; bob = [2, -3, 3, 1][f]!; lean = [-1, -2, 3, 1][f]!; glow = [0.8, 1, 1, 0.7][f]!; dust = f === 2 ? 3 : 0;
  } else if (anim === "hurt") { flash = f === 0 ? 0.26 : 0; sway = f === 0 ? 2 : 1; bob = f === 0 ? -1 : 0; glow = f === 0 ? 0.1 : 0.4; chips = f === 0 ? 1 : 2; a0 = { x: 0, y: -1 }; a1 = { x: 0, y: 1 }; }
  else { col = [0.08, 0.35, 0.65, 0.92, 1][f]!; flash = f === 0 ? 0.22 : 0; glow = [0.3, 0.3, 0.2, 0.12, 0][f]!; eyeOn = f < 2; chips = f; }
  const ox = sway; const dy = bob + squat * 0.5; // whole upper body shift
  const parts: Part[] = []; const add = (x: number, y: number, w: number, h: number, bev: number, seed: number, dark = false): void => { parts.push({ x: Math.round(x), y: Math.round(y), w, h, bev, seed, dark }); };
  const legUp = (l: number): number => Math.round(l);
  const hipY = gy - 18 + squat * 0.4;

  // ---- layout
  b.shadow(cx + 3, gy + 0.5, 21, 3.8, 0.4);
  if (!side) {
    // legs: foot block, gap, shin block (a dark seam shows between them)
    for (const [s, lf] of [[-1, lift0], [1, lift1]] as [number, number][]) {
      const lx = cx + s * 8.5 + ox * 0.3; add(lx - 7, gy - 6 - legUp(lf), 14, 6, 2, 3 + s); add(lx - 5.5, gy - 13 - legUp(lf) * 0.8 + squat * 0.3, 11, 7, 1, 5 + s);
    }
    add(cx - 10 + ox * 0.5, hipY - 1 + bob * 0.5, 20, 7, 2, 9);
    // torso
    const ty = gy - 33 + dy + bob * 0.3; add(cx - 12 + ox + lean * 0.4, ty, 24, 17, 3, 11);
    // arms (behind-shoulder chain: shoulder boulder, elbow block, fist)
    for (const [s, a] of [[-1, a0], [1, a1]] as [number, { x: number; y: number }][]) {
      const shx = cx + s * 15.5 + ox, shy = ty + 6; const fx = shx + (a.y < -10 ? -s * 2 : a.y > 5 ? -s * 5 : s * 1.5), fy = Math.min(shy + 21 + a.y, gy - 12);
      const ex = lerp(shx, fx, 0.5), ey = lerp(shy, fy, 0.5);
      add(ex - 4.5, ey - 3, 9, 9, 1, 20 + s); add(fx - 7, fy - 3, 14, 13, 3, 30 + s);
      add(shx - 7, shy - 7, 14, 12, 3, 40 + s);
    }
    // head sunk between the shoulders, heavy brow overhang
    add(cx - 6 + ox + lean * 0.6, ty - 9 + (squat > 2 ? 2 : 0), 12, 10, 2, 50);
  } else {
    // side view (facing left): far limbs first (dark), then near
    for (const [near, lf] of [[0, lift1], [1, lift0]] as [number, number][]) {
      const lx = cx + (near ? -2 : 4) + ox * 0.3; add(lx - 7, gy - 6 - legUp(lf), 14, 6, 2, 60 + near, !near); add(lx - 5.5, gy - 13 - legUp(lf) * 0.8, 11, 7, 1, 62 + near, !near);
    }
    add(cx - 8, hipY - 1, 16, 7, 2, 70);
    const ty = gy - 33 + dy + bob * 0.3; add(cx - 9 + ox + lean * 0.4, ty, 19, 17, 3, 71);
    // far arm
    add(cx + 3 + ox, ty + 8 + a1.y * 0.4, 8, 9, 1, 72, true); add(cx + 2 + ox + a1.x, Math.min(ty + 17 + a1.y * 0.6, gy - 11), 10, 10, 2, 73, true);
    add(cx - 12 + ox + lean * 0.6, ty - 8, 12, 10, 2, 74);
    // near arm
    const shx = cx - 1 + ox, shy = ty + 6; const fy = Math.min(shy + 21 + a0.y, gy - 12), fx = shx - 3 + (a0.y < -10 ? 0 : a0.y > 5 ? -4 : 0); const ex = lerp(shx, fx, 0.5), ey = lerp(shy, fy, 0.5);
    add(ex - 4.5, ey - 3, 9, 9, 1, 75); add(fx - 7, fy - 3, 14, 13, 3, 76); add(shx - 7, shy - 7, 14, 12, 3, 77);
  }

  // ---- draw parts (collapse lerps to a rubble mound)
  const N = parts.length; const order = parts.map((_p, i) => i);
  const rub = parts.map((p, i) => { const k = (i * 7 + 3) % N; const rw = Math.max(6, Math.round(p.w * 0.75)), rh = Math.max(5, Math.round(p.h * 0.65)); const rx = cx - 15 + (k / Math.max(1, N - 1)) * 28 - rw / 2; const prof = Math.max(0, 1 - Math.abs(rx + rw / 2 - cx) / 17) * 19; const ry = gy - rh - prof * (0.3 + h2(i, 4) * 0.6) + (h2(i, 9) > 0.5 ? 1 : 0); return { x: rx, y: ry, w: rw, h: rh }; });
  if (col > 0.3) order.sort((a, c) => rub[a]!.y - rub[c]!.y);
  const drawn: { x: number; y: number; w: number; h: number; i: number }[] = [];
  for (const i of order) {
    const p = parts[i]!; const t = col; const x = Math.round(lerp(p.x, rub[i]!.x, t)), y = Math.round(lerp(p.y, rub[i]!.y, t)), w = Math.round(lerp(p.w, rub[i]!.w, t)), h = Math.round(lerp(p.h, rub[i]!.h, t));
    chunk(b, x, y, w, h, p.bev, S, p.seed, p.dark === true, deep); drawn.push({ x, y, w, h, i });
  }
  // ---- surface detail: cracks and moss scale with mood.weather
  const mossN = 1 + Math.round(weather * 5), crackN = 1 + Math.round(weather * 3);
  for (const d of drawn) { const p = parts[d.i]!; if (d.w < 6) continue;
    for (let k = 0; k < (d.w > 10 ? mossN * 0.5 + 0.5 : 1); k++) { const mx = d.x + 1 + Math.floor(h2(p.seed, k, 1) * (d.w - 3)), my = d.y + Math.floor(h2(k, p.seed, 2) * Math.min(3, d.h * 0.3)); if (!b.has(mx, my)) continue; const pick = (n: number): number => MOSS[Math.min(4, 2 + n)]!; b.set(mx, my, pick(1)); b.set(mx + 1, my, pick(0)); b.set(mx, my + 1, pick(0)); if (h2(mx, my) > 0.4) b.set(mx + 1, my - 1, pick(2)); b.set(mx - 1, my, pick(2)); }
    if (d.w > 8 && h2(p.seed, 5) < 0.35 + weather * 0.6) { let px = d.x + 2 + Math.floor(h2(p.seed, 6) * (d.w - 5)), py = d.y + 2; for (let k = 0; k < 3 + crackN; k++) { if (b.has(px, py)) b.set(px, py, S[0]!); px += h2(k, p.seed) > 0.5 ? 1 : 0; py += 1; if (py > d.y + d.h - 2) break; } }
  }
  // ---- runes: eyes under the brow, chest sigil
  const head = drawn.find((d) => parts[d.i]!.seed === (side ? 74 : 50)); const torso = drawn.find((d) => parts[d.i]!.seed === (side ? 71 : 11));
  const gi = Math.max(0, Math.min(3, Math.round(glow * 3))); const glowC = [FIRE[1]!, FIRE[2]!, FIRE[3]!, FIRE[4]!][gi]!;
  if (head && col < 0.5) {
    const hx = head.x, hy = head.y; // brow: lit overhang above a dark socket strip
    b.hline(hx + 1, hy + 3, head.w - 2, S[4]!); b.hline(hx, hy + 4, head.w, S[0]!); if (!back) { b.hline(hx + 2, hy + 7, head.w - 4, S[0]!); b.set(hx + 3, hy + 6, S[1]!); b.set(hx + head.w - 4, hy + 6, S[1]!); }
    if (!back && eyeOn) for (const ex of side ? [hx + 3] : [hx + 3, hx + head.w - 5]) { b.rect(ex, hy + 4, 2, 2, deep); b.set(ex, hy + 5, glow > 0.8 ? FIRE[4]! : FIRE[3]!); b.set(ex + 1, hy + 5, FIRE[2]!); b.set(ex, hy + 4, FIRE[1]!); if (glow > 0.6) { b.blend(ex - 1, hy + 5, FIRE[2]!, 0.35); b.blend(ex + 2, hy + 5, FIRE[2]!, 0.25); } }
  }
  if (torso && col < 0.6 && !back) {
    const gx = side ? torso.x + 4 : torso.x + Math.round(torso.w / 2), gyy = torso.y + 7; const c = glowC; const c2 = FIRE[1]!;
    for (const [dx, dyy] of [[0, -3], [-1, -2], [1, -2], [-2, -1], [2, -1], [-3, 0], [3, 0], [-2, 1], [2, 1], [-1, 2], [1, 2], [0, 3], [0, -1], [0, 1]] as [number, number][]) b.set(gx + dx, gyy + dyy, c);
    b.set(gx, gyy, FIRE[4]!); for (const [dx, dyy] of [[-4, 0], [4, 0], [0, -4], [0, 4]] as [number, number][]) b.blend(gx + dx, gyy + dyy, c2, 0.5 * glow); if (glow > 0.7) for (const [dx, dyy] of [[-3, -1], [3, 1], [-2, 4], [2, -4]] as [number, number][]) b.blend(gx + dx, gyy + dyy, FIRE[2]!, 0.3);
  }
  if (col >= 0.9 && glow > 0.05) b.set(cx - 2, gy - 6, FIRE[1]!);
  // ---- effects: dust on footfalls and the slam, chips on hits
  if (dust) { const dd = [0, 0, 0, 0]; void dd; const pts = dust === 3 ? [[-22, 0], [-19, -1], [-16, -2], [16, -2], [19, -1], [22, 0], [-24, -1], [24, -1], [-12, -3], [12, -3]] : dust === 1 ? [[-13, 0], [-15, -1], [-17, 0], [-14, -2]] : [[13, 0], [15, -1], [17, 0], [14, -2]]; for (const [px, py] of pts as [number, number][]) { b.set(cx + px, gy + py, S[3]!); b.set(cx + px + 1, gy + py, S[2]!); } }
  if (chips) for (let k = 0; k < 7; k++) { const a = h2(k, 1) * 6.28; const r = chips === 1 ? 7 + h2(k, 2) * 6 : 5 + h2(k, 2) * 12; const px = Math.round(cx + Math.cos(a) * r * 1.2), py = Math.round(chips === 1 ? gy - 26 - Math.abs(Math.sin(a)) * r : gy - 6 + h2(k, 3) * 3 - (chips === 2 ? 0 : 0)); b.set(px, py, S[k % 2 ? 4 : 2]!); if (k % 3 === 0) b.set(px + 1, py, S[1]!); }
  if (flash) b.flash(pal.bone[4]!, flash);
  return { c: b.toCanvas(), ax: AX, ay: AY };
}

/** A chamfered stone block: lit top face, lit left face, shaded right face, darkest bottom/right seam. Seeded facets and chips, no noise. */
function chunk(b: Buf, x: number, y: number, w: number, h: number, bev: number, S: number[], seed: number, far: boolean, deep: number): void {
  const topH = Math.max(2, Math.round(h * 0.3)); const tone = (i: number): number => (far ? mixC(S[i]!, deep, 0.4) : S[i]!);
  const facetX = Math.round(w * (0.5 + (h2(seed, 1) - 0.5) * 0.3)); const slope = (h2(seed, 2) - 0.5) * 0.8;
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const cxn = Math.min(i, w - 1 - i), cyn = Math.min(j, h - 1 - j); if (cxn + cyn < bev) continue;
    let c: number;
    if (j < topH) c = (j === 0 || (i < 2 && j < topH)) ? tone(4) : tone(3);
    else if (i < facetX + (j - topH) * slope) c = tone(2); else c = tone(1);
    if (j >= h - 2) c = tone(j === h - 1 ? 0 : (i < facetX ? 1 : 0)); else if (i >= w - 1) c = tone(0); else if (i === 0 && j >= topH) c = tone(3);
    // chips: small clustered lighter/darker flecks seeded per block
    const q = h2(i >> 1, j >> 1, seed); if (j >= topH && j < h - 2 && i > 0 && i < w - 1) { if (q > 0.9) c = tone(Math.min(4, (c === S[1] ? 0 : 3))); else if (q < 0.05) c = tone(3); }
    // dark seam between top face and side face
    if (j === topH && i > 0 && i < w - 1) c = tone(1);
    b.set(x + i, y + j, c);
  }
}
