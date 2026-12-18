/** Style E characters: ~44px tall, ~6-head proportions, cloaks/hoods/boots, one accent per role, restrained weighty animation. */
import { Px, hash, rng, mix, rgb, type Sprite } from "../kit.ts";
import type { Anim, CharSpec, Dir } from "../types.ts";
import { C, RAMP, SKIN, HAIR, ACCENT, inkOutline, grain, hatch, atop, type Ramp } from "./e-kit.ts";

export const CW = 56, CH = 60, CX = 28, FEET = 54;
const LEATHER: Ramp = ["#2e1d12", "#4c3220", "#6b4a2e", "#8a6340"];
const LINEN: Ramp = ["#6a5c44", "#8a7a5c", "#a8977a", "#c4b494"];
const OAT: Ramp = ["#5a5040", "#7a6e56", "#988a6c", "#b4a688"];
const GREY: Ramp = ["#33373a", "#4a4f50", "#646a66", "#828778"];
const GG: Ramp = ["#1f2a22", "#2f3d30", "#455645", "#5e7358"];
const TROUS: Ramp = ["#2a2018", "#3e3024", "#54422f", "#6c573e"];
const BRIG: Ramp = ["#2a1a14", "#44281c", "#5e3a26", "#7a4e32"];
const STEEL: Ramp = [C.s0, "#575c5a", "#8a8e86", C.s4];

interface Look { top: Ramp; bottom: Ramp; boots: Ramp; cloak?: Ramp; apron?: Ramp; tabard?: Ramp; helm?: boolean; hood?: boolean; mask?: boolean; beard?: "short" | "long"; head?: "scarf" | "kerchief" | "cap" | "band"; dress?: boolean; robe?: boolean; rivets?: boolean; mail?: boolean; sleeves?: "full" | "rolled"; pouch?: boolean; hunch?: number; accentTrim?: Ramp }
function look(s: CharSpec): Look {
  const acc = ACCENT[s.accent % ACCENT.length]!; const f = s.sex === "f";
  switch (s.role) {
    case "player": {
      const L: Look = { top: LINEN, bottom: TROUS, boots: LEATHER, cloak: RAMP.lapis, sleeves: "full" };
      if (s.outfit === "light") { L.top = LEATHER; } if (s.outfit === "heavy") { L.top = BRIG; L.helm = true; L.rivets = true; L.mail = true; } if (s.outfit === "robe") { L.top = OAT; L.robe = true; }
      return L;
    }
    case "merchant": return { top: acc, bottom: TROUS, boots: LEATHER, dress: true, apron: RAMP.bone, head: "scarf", pouch: true, sleeves: "full", accentTrim: RAMP.brass };
    case "smith": return { top: LINEN, bottom: GREY, boots: LEATHER, apron: LEATHER, beard: "short", head: "band", sleeves: "rolled" };
    case "guard": return { top: BRIG, bottom: GREY, boots: LEATHER, tabard: RAMP.oxb, helm: true, rivets: true, mail: true, sleeves: "full", cloak: ["#2a2420", "#3e342c", "#54483a", "#6a5c4a"] };
    case "cook": return { top: acc, bottom: TROUS, boots: LEATHER, dress: f, apron: RAMP.bone, head: "kerchief", sleeves: "rolled" };
    case "villager": return { top: OAT, bottom: OAT, boots: LEATHER, robe: true, beard: s.sex === "m" ? "long" : undefined as never, hunch: 1, sleeves: "full", accentTrim: acc };
    case "footpad": return { top: GG, bottom: TROUS, boots: LEATHER, cloak: GG, hood: true, mask: true, sleeves: "full" };
  }
}

interface Pose { bob: number; lean: number; lf: [number, number]; rf: [number, number]; aw: number; as: number; ww: number; cape: number; crouch: number; flash: boolean; fx?: "slash" | "cast" | "arrow" | "swing" | undefined; draw?: number }
const P0: Pose = { bob: 0, lean: 0, lf: [0, 0], rf: [0, 0], aw: 14, as: 14, ww: 14, cape: 0, crouch: 0, flash: false };

function poseFor(anim: Anim, f: number, w: CharSpec["weapon"], dir: Dir): Pose {
  const q = { ...P0, lf: [0, 0] as [number, number], rf: [0, 0] as [number, number] };
  if (anim === "idle") { q.bob = [0, 0, 1, 0][f % 4]!; q.aw = 14 + (f % 4 === 2 ? 3 : 0); q.as = 14 + (f % 4 === 2 ? 2 : 0); q.cape = f % 4 === 2 ? 1 : 0; q.ww = q.aw; return q; }
  if (anim === "walk") {
    const ph = (f % 6) / 6 * Math.PI * 2; const s = Math.sin(ph), c = Math.cos(ph);
    q.bob = Math.abs(c) > 0.7 ? 1 : 0; q.bob = (f % 3 === 0) ? 1 : 0;
    if (dir === "l") { q.lf = [Math.round(s * 5), Math.max(0, Math.round(-c * 2))]; q.rf = [-Math.round(s * 5), Math.max(0, Math.round(c * 2))]; } else { q.lf = [0, s > 0.3 ? 2 : 0]; q.rf = [0, s < -0.3 ? 2 : 0]; }
    q.aw = 14 + Math.round(-s * 16); q.as = 14 + Math.round(s * 14); q.ww = q.aw; q.cape = Math.round(s * 1.5) + 1; return q;
  }
  if (anim === "hurt") { q.bob = 1; q.lean = 2; q.aw = 40; q.as = 40; q.ww = 40; q.flash = true; q.cape = 2; return q; }
  if (anim === "death") { q.bob = [1, 6, 0, 0][f]!; q.lean = [2, 3, 0, 0][f]!; q.aw = 50; q.as = 40; q.ww = 50; q.flash = f === 0; q.crouch = f === 1 ? 1 : 0; return q; }
  // attack
  const A: Record<string, [number, number, number][]> = { // [arm, weapon, bob/lean encoded]
    sword: [[160, 170, 0], [135, 115, 1], [55, 30, 2], [30, 14, 1]], pickaxe: [[175, 195, 0], [150, 170, 1], [70, 40, 3], [30, 20, 2]],
    staff: [[40, 12, 0], [110, 130, 0], [85, 90, 1], [60, 70, 1]], bow: [[85, 85, 0], [85, 85, 0], [85, 85, 1], [80, 80, 1]], none: [[10, 10, 0], [-30, -30, 1], [88, 88, 3], [40, 40, 1]],
  };
  const e = A[w]![f % 4]!; q.aw = e[0]; q.ww = e[1]; q.lean = e[2]; q.bob = f === 0 ? 0 : 1; q.fx = w === "sword" ? (f === 2 ? "slash" : undefined) : w === "staff" ? (f >= 2 ? "cast" : undefined) : w === "bow" ? (f === 3 ? "arrow" : undefined) : w === "pickaxe" ? (f === 2 ? "swing" : undefined) : undefined;
  q.draw = w === "bow" ? [0, 1, 2, 0][f % 4]! : 0; q.as = w === "bow" ? 80 : 14; if (w === "bow") { q.aw = 80; } q.cape = f >= 2 ? 3 : 0;
  return q;
}

/** Thick shaded limb between two joints; ramp dark->light. */
function seg(p: Px, x0: number, y0: number, x1: number, y1: number, w: number, r: Ramp, dark = false): void {
  const dx = x1 - x0, dy = y1 - y0; const steep = Math.abs(dy) >= Math.abs(dx); const n = Math.max(Math.abs(dx), Math.abs(dy), 1);
  for (let i = 0; i <= n; i++) {
    const t = i / n; const x = Math.round(x0 + dx * t), y = Math.round(y0 + dy * t);
    for (let k = 0; k < w; k++) { const col = dark ? r[k === 0 ? 2 : 1] : k === 0 ? r[3] : k === w - 1 ? r[1] : k === w - 2 && w > 3 ? r[1] : r[2]; if (steep) p.set(x - (w >> 1) + k, y, col); else p.set(x, y - (w >> 1) + k, col); }
  }
}
function polyRows(p: Px, rows: [number, number, number][], r: Ramp, o: { fold?: number; seed?: number } = {}): void {
  for (const [y, x0, x1] of rows) {
    const w = x1 - x0 + 1; for (let x = x0; x <= x1; x++) { const k = x - x0; let col = r[2]; if (k === 0) col = r[3]; else if (k === 1 && w > 7) col = (y % 2 ? r[3] : r[2]); else if (k >= w - 2) col = r[1]; else if (k >= w - 4 && w > 8) col = (x + y) % 2 === 0 ? r[1] : r[2]; if (o.fold && (x - x0) % o.fold === o.fold - 1 && y % 5 !== 0) col = r[1]; p.set(x, y, col); }
    if (o.seed && hash(y, o.seed) % 9 === 0) p.set(x0 + 2 + (hash(y, 3) % Math.max(1, w - 4)), y, r[3]);
  }
}
const skinOf = (s: CharSpec): Ramp => SKIN[Math.min(SKIN.length - 1, Math.max(0, s.skin))]!;
const hairOf = (s: CharSpec): string => HAIR[Math.min(HAIR.length - 1, Math.max(0, s.hair))]!;

function hand(p: Px, x: number, y: number, sk: Ramp): void { p.rect(x - 1, y, 3, 3, sk[2]); p.set(x - 1, y, sk[3]); p.set(x + 1, y + 2, sk[1]); p.set(x, y + 2, sk[1]); }

/** Weapon drawn from a hand position at angle (deg from straight-down, rotating "out" by sign). */
function weapon(p: Px, kind: CharSpec["weapon"], hx: number, hy: number, ang: number, sgn: number, o: { front?: boolean; draw?: number } = {}): void {
  const a = (ang * Math.PI) / 180; const dx = Math.sin(a) * sgn, dy = Math.cos(a);
  const at = (t: number): [number, number] => [Math.round(hx + dx * t), Math.round(hy + dy * t)];
  const thick = (x: number, y: number, col: string, col2?: string): void => { p.set(x, y, col); if (Math.abs(dx) < Math.abs(dy)) p.set(x + 1, y, col2 ?? col); else p.set(x, y + 1, col2 ?? col); };
  if (kind === "sword") {
    for (let t = -3; t < 3; t++) { const [x, y] = at(t); p.set(x, y, C.t1); } const g1 = at(3); const gx = Math.round(-dy * 3), gy = Math.round(dx * 3); p.line(g1[0] - gx, g1[1] - gy, g1[0] + gx, g1[1] + gy, C.br1); p.set(g1[0], g1[1], C.br2);
    for (let t = 4; t < 21; t++) { const [x, y] = at(t); thick(x, y, t > 17 ? "#e0e0d6" : "#c8c9bf", "#7e8380"); } const [tx, ty] = at(21); p.set(tx, ty, "#e8e8de"); const [mx, my] = at(-4); p.set(mx, my, C.br1);
  } else if (kind === "pickaxe") {
    for (let t = -4; t < 17; t++) { const [x, y] = at(t); thick(x, y, C.t2, C.t1); } const [hx2, hy2] = at(16); const px = Math.round(-dy), py = Math.round(dx);
    for (let k = -6; k <= 6; k++) { const bend = Math.round(k * k * 0.07); p.set(hx2 + px * k + Math.round(dx * bend), hy2 + py * k + Math.round(dy * bend), Math.abs(k) > 4 ? "#d0d0c6" : C.g0); p.set(hx2 + px * k + Math.round(dx * bend) + 1, hy2 + py * k + Math.round(dy * bend), C.s1); }
  } else if (kind === "staff") {
    for (let t = -8; t < 26; t++) { const [x, y] = at(t); p.set(x, y, C.t1); p.set(x + 1, y, t % 5 === 0 ? C.t0 : C.t2); } const [kx, ky] = at(26); p.rect(kx - 1, ky - 1, 4, 3, C.t0); p.set(kx, ky - 1, C.t2); p.set(kx + 2, ky - 2, C.t1); p.set(kx - 1, ky - 2, C.t1); const [ox, oy] = at(24); p.set(ox + 2, oy + 1, C.b2);
  } else if (kind === "bow") {
    const bx = hx, by = hy; const top = o.front ? 0 : 0; void top; const sg = sgn;
    for (let k = -12; k <= 12; k++) { const bow = Math.round(Math.cos((k / 12) * 1.4) * 4); p.set(bx + sg * (bow - 3) + (sg < 0 ? 0 : 0), by + k, Math.abs(k) > 9 ? C.t3 : C.t2); p.set(bx + sg * (bow - 3) + 1, by + k, C.t1); }
    const dr = o.draw ?? 0; const sx = bx + sg * (-3 + 0), sy0 = by - 12, sy1 = by + 12; const pull = -sg * (dr * 3); p.line(sx + sg * 0, sy0, bx + pull, by, "#d8d0b8"); p.line(bx + pull, by, sx, sy1, "#d8d0b8");
    if (dr > 0) { p.line(bx + pull, by, bx + sg * 8, by, C.t3); p.set(bx + sg * 9, by, C.g1); p.set(bx + pull, by, C.b3); }
  } else if (kind === "none") { /* fist only */ }
}
function arrowFly(p: Px, x: number, y: number, sg: number): void { for (let k = 0; k < 9; k++) p.set(x + sg * k, y, k > 6 ? C.g1 : C.t3); p.set(x + sg * 9, y, "#e0e0d6"); p.set(x - sg, y - 1, C.b2); p.set(x - sg, y + 1, C.b2); }

function drawHead(p: Px, s: CharSpec, lk: Look, dir: Dir, T: number, lean: number): void {
  const sk = skinOf(s), hc = hairOf(s), hcD = mix(hc, "#000", 0.35), hcL = mix(hc, "#fff", 0.22); const f = s.sex === "f"; const cx = CX + lean; const hy = T + (lk.hunch ?? 0);
  const side = dir === "l"; const back = dir === "u";
  if (side) {
    // profile facing left
    p.rect(cx - 3, hy + 1, 7, 7, sk[2]); p.vline(cx - 3, hy + 3, 3, sk[3]); p.set(cx - 4, hy + 4, sk[2]); p.set(cx - 4, hy + 5, sk[2]); p.set(cx - 3, hy + 6, sk[2]); p.vline(cx + 3, hy + 2, 5, sk[1]); p.set(cx - 2, hy + 4, C.ink); p.set(cx - 2, hy + 3, mix(hc, "#000", 0.2)); p.set(cx - 3, hy + 6, sk[1]); p.hline(cx - 2, hy + 7, 5, sk[1]); p.set(cx, hy + 6, sk[1]);
    p.rect(cx - 1, hy + 8, 3, 2, sk[1]); if (f) p.set(cx - 3, hy + 6, "#9a4a3a");
  } else if (back) { p.rect(cx - 3, hy + 1, 7, 8, sk[2]); p.rect(cx - 1, hy + 8, 3, 2, sk[1]); }
  else {
    p.rect(cx - 3, hy + 1, 7, 7, sk[2]); p.vline(cx - 3, hy + 2, 5, sk[3]); p.vline(cx + 3, hy + 2, 5, sk[1]); p.hline(cx - 2, hy + 7, 5, sk[1]); p.set(cx - 3, hy + 1, sk[2]); p.set(cx + 3, hy + 7, sk[1]);
    p.set(cx - 2, hy + 4, C.ink); p.set(cx + 2, hy + 4, C.ink); p.hline(cx - 3, hy + 3, 2, mix(hc, "#000", 0.25)); p.hline(cx + 1, hy + 3, 3, mix(hc, "#000", 0.25)); p.set(cx, hy + 5, sk[1]); p.set(cx, hy + 4, sk[3]); p.set(cx, hy + 7, f ? "#9a4a3a" : sk[0]); if (f) { p.set(cx - 2, hy + 3, C.ink); p.set(cx + 2, hy + 3, C.ink); }
    p.rect(cx - 1, hy + 8, 3, 2, sk[1]);
  }
  if (lk.beard) {
    const long = lk.beard === "long"; const bc = long ? "#cfcabd" : "#5a3c26"; const bl = long ? C.b3 : hc;
    if (!side && !back) { p.rect(cx - 3, hy + 5, 7, 2, bc); p.hline(cx - 2, hy + 7, 5, bc); p.rect(cx - 2, hy + 8, 5, long ? 6 : 1, bc); if (long) { p.hline(cx - 1, hy + 14, 3, bc); p.set(cx - 2, hy + 9, bl); p.set(cx + 1, hy + 11, bl); p.set(cx, hy + 6, sk[1]); p.hline(cx - 1, hy + 6, 3, sk[1]); } p.set(cx - 3, hy + 5, bl); }
    else if (side) { p.rect(cx - 3, hy + 5, 4, 3, bc); p.set(cx - 4, hy + 6, bc); p.rect(cx - 3, hy + 8, 4, long ? 6 : 1, bc); p.set(cx - 3, hy + 6, bl); }
  }
  // headgear / hair
  const hair = (): void => {
    const st = s.hairStyle % 4;
    if (back) { p.rect(cx - 4, hy, 9, 8, hc); p.hline(cx - 3, hy - 1, 7, hc); p.vline(cx + 3, hy + 1, 7, hcD); p.hline(cx - 3, hy + 2, 3, hcL); if (st === 2 || f) { p.rect(cx - 4, hy + 6, 9, f ? 10 : 3, hc); p.vline(cx + 3, hy + 6, f ? 10 : 3, hcD); p.set(cx - 2, hy + 9, hcL); } if (st === 3) p.rect(cx - 2, hy + 7, 5, 4, hc); return; }
    if (side) { p.rect(cx - 3, hy - 1, 8, 4, hc); p.hline(cx - 2, hy - 2, 6, hc); p.rect(cx + 1, hy + 2, 4, 5, hc); p.hline(cx - 3, hy + 1, 2, hc); p.hline(cx - 2, hy, 3, hcL); p.vline(cx + 4, hy + 3, 4, hcD); if (st === 2 || f) { p.rect(cx + 1, hy + 6, 5, f ? 8 : 3, hc); p.vline(cx + 5, hy + 7, f ? 7 : 2, hcD); } if (st === 3) { p.disc(cx + 5, hy + 5, 2, hc); } return; }
    p.rect(cx - 4, hy, 9, 3, hc); p.hline(cx - 3, hy - 1, 7, hc); p.hline(cx - 2, hy - 2, 5, hc); p.vline(cx - 4, hy + 2, 3, hc); p.vline(cx + 4, hy + 2, 3, hcD); p.hline(cx - 3, hy, 3, hcL); p.hline(cx - 1, hy + 1, 3, hcD);
    if (st === 1) { p.vline(cx - 4, hy + 3, 3, hc); p.vline(cx + 4, hy + 3, 4, hcD); p.set(cx - 3, hy + 2, hc); }
    if (st === 2 || (f && st === 0)) { p.rect(cx - 5, hy + 1, 2, 11, hc); p.rect(cx + 4, hy + 1, 2, 11, hcD); p.set(cx - 5, hy + 8, hcL); }
    if (st === 3) { p.disc(cx, hy - 3, 2, hc); p.set(cx - 1, hy - 4, hcL); p.set(cx, hy - 1, hcD); }
    if (f && st === 1) { p.rect(cx - 5, hy + 1, 2, 8, hc); p.rect(cx + 4, hy + 1, 2, 8, hcD); }
  };
  if (lk.hood) {
    const hd = lk.cloak ?? GG; const sx = side ? 1 : 0;
    p.rect(cx - 4 + sx, hy - 2, 9, 11, hd[2]); p.hline(cx - 3 + sx, hy - 3, 7, hd[2]); p.hline(cx - 2 + sx, hy - 4, 5, hd[3]); p.vline(cx + 4 + sx, hy - 1, 10, hd[1]); p.vline(cx - 4 + sx, hy - 1, 9, hd[3]); p.rect(cx - 5 + sx, hy + 8, 11, 3, hd[2]); p.hline(cx - 5 + sx, hy + 10, 11, hd[1]);
    if (!back) { const fx0 = side ? cx - 4 : cx - 2; p.rect(fx0, hy + 1, side ? 4 : 5, 6, "#1a1612"); p.set(fx0 + (side ? 1 : 1), hy + 4, "#c8b890"); if (!side) p.set(fx0 + 3, hy + 4, "#c8b890"); if (lk.mask) p.rect(fx0, hy + 5, side ? 4 : 5, 2, "#2a2c28"); else { p.rect(fx0 + (side ? 0 : 1), hy + 5, side ? 3 : 3, 2, sk[1]); } }
  } else if (lk.helm) {
    const st = STEEL; p.rect(cx - 4, hy - 1, 9, 5, st[2]); p.hline(cx - 3, hy - 2, 7, st[2]); p.hline(cx - 2, hy - 3, 5, st[3]); p.vline(cx - 4, hy, 4, st[3]); p.vline(cx + 4, hy, 5, st[1]); p.hline(cx - 4, hy + 3, 9, st[1]); p.hline(cx - 3, hy - 1, 3, st[3]);
    if (!back && !side) { p.rect(cx - 1, hy + 3, 3, 4, st[2]); p.set(cx, hy + 3, st[3]); p.set(cx, hy + 6, st[1]); } else if (side) { p.rect(cx - 4, hy + 3, 2, 3, st[2]); p.set(cx - 4, hy + 5, st[3]); p.rect(cx + 1, hy + 3, 4, 5, st[1]); } else p.rect(cx - 4, hy + 3, 9, 5, st[1]);
    p.set(cx + 2, hy - 1, st[0]); p.set(cx - 2, hy + 3, st[3]);
  } else {
    hair();
    if (lk.head === "scarf" || lk.head === "kerchief") { const k = lk.head === "kerchief" ? RAMP.bone : RAMP.oxb; const sc = lk.head === "scarf" ? (ACCENT[s.accent % ACCENT.length]!) : k; p.rect(cx - 4, hy - 1, 9, 4, sc[2]); p.hline(cx - 3, hy - 2, 7, sc[3]); p.hline(cx - 4, hy + 2, 9, sc[1]); p.vline(cx + 4, hy, 4, sc[1]); p.hline(cx - 4, hy + 3, 3, sc[2]); if (!back && !side) { p.set(cx + 4, hy + 4, sc[2]); p.set(cx + 5, hy + 5, sc[1]); } if (lk.head === "kerchief") { p.set(cx - 2, hy, C.r2); p.set(cx + 2, hy + 1, C.r2); p.set(cx, hy - 1, C.r2); } if (back || side) p.rect(cx + (side ? 2 : -2), hy + 3, 4, 3, sc[2]); }
    else if (lk.head === "band") { p.hline(cx - 4, hy + 1, 9, RAMP.oxb[1]); p.hline(cx - 4, hy + 2, 9, RAMP.oxb[0]); }
  }
}

function legs(p: Px, s: CharSpec, lk: Look, dir: Dir, T: number, pose: Pose): void {
  const f = s.sex === "f"; const hipY = T + 23; const L = pose.lf, R = pose.rf;
  const trouser = lk.robe || (lk.dress) ? null : lk.bottom;
  const boot = (x: number, y: number, w: number, side: boolean): void => { const b = lk.boots; p.rect(x, y, w, 55 - y - 1 + 0, b[2]); p.vline(x, y, 55 - y - 1, b[3]); p.vline(x + w - 1, y, 55 - y - 1, b[1]); p.hline(x, y, w, b[1]); p.hline(x - 1, FEET, w + (side ? 2 : 1), b[0]); p.hline(x, y + 1, w, b[3]); if (w > 3) p.set(x + 1, y + 3, C.br1); };
  if (dir === "l") {
    const hipx = CX + pose.lean; const draw = (fx: number, lift: number, far: boolean): void => {
      const foot = [hipx + fx, FEET - lift] as const; const knee = [hipx + Math.round(fx * 0.4) - 1, hipY + 11 - Math.round(lift * 0.3)] as const; const r = trouser ?? (far ? mix(lk.top[1], "#000", 0.2) : lk.top[1]) as never;
      void r; const tr = trouser ?? lk.bottom; const rr: Ramp = far ? [tr[0], tr[0], tr[1], tr[1]] : tr;
      seg(p, hipx, hipY, knee[0], knee[1], 4, rr); seg(p, knee[0], knee[1], foot[0], foot[1] - 8, 4, rr);
      boot(foot[0] - 2, foot[1] - 9, 4, true); p.rect(foot[0] - 4, foot[1] - 2, 3, 2, lk.boots[far ? 1 : 2]); p.hline(foot[0] - 5, foot[1] - 1, 4, lk.boots[0]); p.set(foot[0] - 4, foot[1] - 2, lk.boots[3]);
      if (far) atop(p, () => { for (let yy = hipY; yy < FEET; yy++) for (let xx = foot[0] - 6; xx < hipx + 6; xx++) if ((xx + yy) % 2 === 0) p.set(xx, yy, "rgba(20,12,6,0.25)"); });
    };
    draw(L[0], L[1], true); draw(R[0], R[1], false); return;
  }
  const lx = CX - 4 + pose.lean, rx = CX + 1 + pose.lean;
  const one = (x: number, off: [number, number], leftSide: boolean): void => {
    const tr = trouser ?? lk.bottom; const yEnd = FEET - off[1]; const hipx = x + 1;
    seg(p, hipx + 1, hipY, hipx + 1 + off[0], yEnd - 8, 4, tr); if (leftSide) { p.vline(x, hipY + 2, yEnd - 8 - hipY - 2, tr[3]); } p.vline(x + 3, hipY + 3, yEnd - 8 - hipY - 3, tr[1]); for (let yy = hipY + 5; yy < yEnd - 9; yy += 6) p.set(x + 1 + (yy % 2), yy, tr[1]);
    boot(x + off[0], yEnd - 9, 4, false); p.hline(x + off[0] - 1, yEnd - 8, 6, lk.boots[3]);
    if (dir === "d") { p.hline(x + off[0], yEnd - 1, 4, lk.boots[3]); p.set(x + off[0] + 1, yEnd - 3, lk.boots[3]); }
  };
  one(lx, L, true); one(rx, R, false);
  void f;
}

function torso(p: Px, s: CharSpec, lk: Look, dir: Dir, T: number, pose: Pose): void {
  const f = s.sex === "f"; const cx = CX + pose.lean + (dir === "l" ? 0 : 0); const y0 = T + 9;
  const top = lk.top; const side = dir === "l"; const back = dir === "u"; const rows: [number, number, number][] = [];
  const hw = (y: number): number => { // half width by row offset
    if (side) return y < 3 ? 4 : y < 12 ? 4 : y < 15 ? 4 : 4;
    if (f) { if (y < 2) return 4; if (y < 6) return 4; if (y < 10) return 3; if (y < 13) return 4; return 5; }
    if (y < 1) return 5; if (y < 4) return 6; if (y < 10) return 5; return 5;
  };
  const endY = lk.robe ? 33 : lk.dress ? 29 : f ? 17 : 15;
  for (let y = 0; y < endY; y++) { let w = hw(Math.min(y, 14)); if (y >= 15) w = lk.robe ? 5 + Math.floor((y - 15) / 5) : f ? 5 + Math.floor((y - 15) / 3) : 5; if (lk.dress && y >= 15) w = 5 + Math.floor((y - 15) / 2.4); if (f && !lk.dress && !lk.robe && y >= 15) w = 5 + Math.floor((y - 15) / 1.6); if (side) { w = Math.min(w, 4) + (y >= 15 ? Math.floor((y - 14) / 4) : 0); } const off = side ? 0 : 0; rows.push([y0 + y, cx - w + off, cx + w - 1 + off + (side ? 0 : 0)]); }
  polyRows(p, rows, lk.robe ? top : top, { fold: lk.robe || lk.dress ? 4 : 0, seed: 11 });
  // collar / neckline
  if (!back) { const sk = skinOf(s); if (dir === "d") { p.hline(cx - 1, y0, 3, sk[1]); p.set(cx, y0 + 1, sk[1]); } p.hline(cx - 2, y0 - 1 + 1, 1, top[3]); }
  // belt
  const by = y0 + 13; if (!lk.robe) { p.hline(cx - 5, by, side ? 8 : 10, LEATHER[1]); p.hline(cx - 5, by + 1, side ? 8 : 10, LEATHER[0]); if (!back && !side) { p.rect(cx - 1, by, 3, 2, C.br2); p.set(cx, by, C.br0); } if (side) p.set(cx - 4, by, C.br2); } else { p.hline(cx - 5, by + 1, 10, lk.accentTrim ? lk.accentTrim[2] : LEATHER[1]); p.set(cx, by + 1, C.br2); p.vline(cx + 4, by + 2, 3, LEATHER[1]); }
  if (lk.rivets && !back) { for (let y = y0 + 2; y < y0 + 13; y += 3) for (let x = cx - 4 + (y % 2); x < cx + 4; x += 3) p.set(x, y, C.br2); p.hline(cx - 5, y0 + 1, 10, STEEL[1]); }
  if (lk.mail) { p.hline(cx - 6, y0 + 15, 12, STEEL[2]); for (let x = cx - 6; x < cx + 6; x++) p.set(x, y0 + 16, x % 2 ? STEEL[1] : STEEL[3]); }
  if (lk.tabard && !back) { const t = lk.tabard; for (let y = y0 + 1; y < y0 + 23; y++) { const w = 3; p.hline(cx - w, y, w * 2, t[2]); p.set(cx - w, y, t[3]); p.set(cx + w - 1, y, t[1]); } p.vline(cx, y0 + 3, 16, C.br1); p.hline(cx - 2, y0 + 9, 4, C.br1); p.hline(cx - 3, y0 + 23, 6, t[0]); p.hline(cx - 2, y0 + 22, 2, C.br0); }
  if (lk.tabard && back) { const t = lk.tabard; for (let y = y0 + 1; y < y0 + 23; y++) p.hline(cx - 3, y, 6, t[1]); p.vline(cx, y0 + 4, 14, t[0]); }
  if (lk.apron && !back) { const a = lk.apron; const w = lk.apron === RAMP.bone ? 4 : 4; const yy1 = lk.dress || f ? y0 + 26 : y0 + 25; for (let y = y0 + 3; y < Math.min(yy1, y0 + (lk.dress ? 27 : 24)); y++) { const ww = w + (y > y0 + 14 ? 1 : 0); p.hline(cx - ww, y, ww * 2 - (side ? 3 : 0), a[2]); p.set(cx - ww, y, a[3]); p.set(cx + ww - 1 - (side ? 3 : 0), y, a[1]); } p.hline(cx - 4, y0 + 3, 8, a[3]); p.hline(cx - w, y0 + Math.min(23, yy1 - y0) - 1, w * 2, a[0]); if (a === LEATHER) { p.rect(cx - 2, y0 + 8, 4, 3, a[1]); p.hline(cx - 2, y0 + 8, 4, a[3]); p.set(cx - 1, y0 + 6, "#2a2c28"); p.set(cx, y0 + 7, "#2a2c28"); } else { p.vline(cx - 1, y0 + 4, 14, a[1]); } p.vline(cx - 3, y0 + 1, 3, a[1]); p.vline(cx + 2, y0 + 1, 3, a[1]); }
  if (lk.pouch && !back) { p.rect(cx + 3, y0 + 13, 4, 4, LEATHER[2]); p.hline(cx + 3, y0 + 13, 4, LEATHER[3]); p.hline(cx + 3, y0 + 16, 4, LEATHER[0]); p.set(cx + 5, y0 + 14, C.br2); }
  if (lk.robe && lk.accentTrim && !back) { const t = lk.accentTrim; p.vline(cx, y0 + 2, 28, t[1]); p.hline(cx - 6, y0 + 31, 12, t[2]); p.set(cx - 1, y0 + 6, C.br2); }
  if (lk.robe && lk.hunch) hatch(p, cx - 6, y0 + 14, 12, 18, top[0], 4, -1);
  if (lk.cloak && !lk.hood && !back && s.role === "player") { // collar + brass clasp
    p.hline(cx - 5, y0, 10, lk.cloak[2]); p.hline(cx - 5, y0 + 1, 10, lk.cloak[1]); p.set(cx - 5, y0, lk.cloak[3]); p.rect(cx - 1, y0 + 1, 3, 2, C.br2); p.set(cx, y0 + 2, C.br0);
  }
  if (lk.hood && !back) { const h = lk.cloak!; p.hline(cx - 5, y0, 10, h[2]); p.hline(cx - 4, y0 + 1, 8, h[1]); }
  // shoulder shading + wash
  hatch(p, cx + (side ? 1 : 2), y0 + 2, 4, endY - 2, top[0], 3, -1);
  if (lk.tabard || lk.apron) { /* hatch already via main */ }
}

function arm(p: Px, s: CharSpec, lk: Look, dir: Dir, T: number, pose: Pose, which: "w" | "s"): { x: number; y: number } {
  const f = s.sex === "f"; const sk = skinOf(s); const cx = CX + pose.lean; const sh = f ? 4 : 5;
  let sx: number, sgn: number;
  if (dir === "l") { sx = cx - 1 + (which === "s" ? 0 : -1); sgn = -1; } else if (dir === "d") { sx = which === "w" ? cx - sh - 1 : cx + sh; sgn = which === "w" ? -1 : 1; } else { sx = which === "w" ? cx + sh : cx - sh - 1; sgn = which === "w" ? 1 : -1; }
  const sy = T + 11; const ang = which === "w" ? pose.aw : pose.as; const a = (Math.min(ang, 175) * Math.PI) / 180; const len = 11;
  const ex = Math.round(sx + Math.sin(a) * sgn * len), ey = Math.round(sy + Math.cos(a) * len);
  const far = dir === "l" && which === "w" && false; const sleeve = lk.top; const tone = far ? [sleeve[0], sleeve[0], sleeve[1], sleeve[1]] as unknown as Ramp : sleeve;
  const rolled = lk.sleeves === "rolled";
  if (rolled) { const mx = Math.round(sx + (ex - sx) * 0.4), my = Math.round(sy + (ey - sy) * 0.4); seg(p, sx, sy, mx, my, 3, tone); seg(p, mx, my, ex, ey, 3, [sk[0], sk[1], sk[2], sk[3]]); p.set(mx, my, tone[1]); if (lk.apron === LEATHER) { p.set(ex, ey - 2, C.ink); } }
  else seg(p, sx, sy, ex, ey, 3, tone);
  if (lk.mail && !rolled) { p.set(sx, sy, STEEL[3]); p.set(sx + sgn, sy + 1, STEEL[2]); p.set(sx, sy + 2, STEEL[1]); }
  if (lk.cloak && s.role === "player" && dir !== "l") { /* sleeve cuff */ }
  hand(p, ex, ey, sk); if (lk.sleeves !== "rolled") p.hline(ex - 1, ey - 1, 3, tone[3]);
  return { x: ex, y: ey };
}

function cloakBack(p: Px, lk: Look, dir: Dir, T: number, pose: Pose): void {
  const cl = lk.cloak!; const cx = CX + pose.lean; const y0 = T + 9; const hem = y0 + (lk.hood ? 30 : 32); const lag = pose.cape;
  const rows: [number, number, number][] = [];
  for (let y = y0; y < hem; y++) { const t = (y - y0) / (hem - y0); if (dir === "l") { const bx = cx + 2 + Math.round(t * (3 + lag * 1.5)) + (y > y0 + 2 ? 1 : 0); rows.push([y, cx + 1, bx + 3]); } else { const w = 6 + Math.round(t * 3) + (lag > 1 ? 1 : 0); rows.push([y, cx - w + Math.round(lag * 0.5), cx + w - 1 + Math.round(lag * 0.5)]); } }
  polyRows(p, rows, cl, { fold: 5, seed: 5 }); for (let x = (dir === "l" ? cx + 1 : cx - 9); x < (dir === "l" ? cx + 8 + lag * 2 : cx + 9); x++) { const d = (x + (hash(x, 4) % 2)) % 3; p.set(x, hem + (d === 0 ? 1 : 0), d === 0 ? cl[0] : cl[1]); p.set(x, hem - 1, cl[0]); }
}

function shield(p: Px, lk: Look, s: CharSpec, dir: Dir, ax: number, ay: number): void {
  const heavy = s.role === "guard" || lk.helm; const base = s.role === "guard" ? RAMP.oxb : RAMP.wood; void heavy;
  const W = dir === "l" ? 8 : 11, Hh = 19; const x0 = dir === "l" ? ax - 3 : ax - 4;
  for (let y = 0; y < Hh; y++) { const w = y < Hh - 6 ? W : Math.max(1, W - Math.round((y - (Hh - 6)) * (W / 6))); const xx = x0 + Math.floor((W - w) / 2); for (let x = 0; x < w; x++) { const k = x; let col = base[2]; if (k === 0) col = base[3]; else if (k >= w - 2) col = base[1]; else if (y % 7 === 3) col = base[1]; if (y === 0) col = base[3]; p.set(xx + x, ay - 6 + y, col); } }
  p.vline(x0 + (W >> 1), ay - 6, Hh - 2, STEEL[1]); p.hline(x0 + 1, ay + 1, W - 2, STEEL[1]); p.set(x0 + (W >> 1), ay + 1, C.br2); p.set(x0 + (W >> 1) + 1, ay - 5, STEEL[3]);
  if (s.role === "guard") { p.hline(x0 + 1, ay - 3, 3, C.br1); p.set(x0 + 2, ay + 6, C.t0); p.line(x0 + 2, ay + 4, x0 + 3, ay + 8, C.r0); }
  p.set(x0 + 1, ay - 5, STEEL[3]); p.set(x0 + 1, ay + 7, STEEL[3]); p.line(x0 + 2, ay + 6, x0 + 5, ay + 9, base[0]); p.set(x0 + W - 3, ay - 1, base[0]);
}

function drawUpright(spec: CharSpec, anim: Anim, frame: number, dir: Dir): Px {
  const lk = look(spec); const pose = poseFor(anim, frame, spec.weapon, dir); const p = new Px(CW, CH);
  const crouchLift = pose.crouch ? 6 : 0; const T = 11 + pose.bob + (pose.crouch ? 0 : 0); const wp = spec.weapon;
  const sgnW = dir === "l" ? -1 : dir === "d" ? -1 : 1;
  const bowHand = wp === "bow";
  if (pose.crouch) { pose.lf = [-3, 0]; pose.rf = [3, 0]; }
  void crouchLift;
  // back layer
  if (lk.cloak && (dir !== "d" || lk.hood || true)) cloakBack(p, lk, dir, T, pose);
  if (dir === "u") { legs(p, spec, lk, dir, T, pose); torso(p, spec, lk, dir, T, pose);
    const sa = arm(p, spec, lk, dir, T, pose, "s"); const wa = arm(p, spec, lk, dir, T, pose, "w");
    if (wp !== "none") weapon(p, wp, wa.x, wa.y, pose.ww, 1, { draw: pose.draw ?? 0 }); if (spec.shield && !bowHand) shield(p, lk, spec, dir, sa.x, sa.y);
    if (lk.cloak) { const cl = lk.cloak; const cx = CX + pose.lean; const y0 = T + 9; for (let y = y0; y < y0 + 30; y++) { const t = (y - y0) / 30; const w = 6 + Math.round(t * 3); p.hline(cx - w, y, w * 2, cl[2]); p.set(cx - w, y, cl[3]); p.set(cx - w + 1, y, cl[3]); p.set(cx + w - 1, y, cl[1]); p.set(cx + w - 2, y, cl[1]); if ((y + 1) % 4) p.set(cx - 2, y, cl[1]); p.set(cx + 2, y, cl[1]); if (y % 6 === 0) p.set(cx - 4, y, cl[3]); } hatch(p, cx, y0, 9, 30, cl[0], 3, -1); for (let x = cx - 9; x < cx + 9; x++) { p.set(x, y0 + 30, (x % 3) ? cl[1] : cl[0]); p.set(x, y0 + 31, x % 3 === 0 ? cl[0] : cl[1]); } p.rect(cx - 5, y0 - 1, 10, 4, cl[3]); p.hline(cx - 4, y0 + 2, 8, cl[1]); }
    drawHead(p, spec, lk, dir, T, pose.lean); return p;
  }
  if (dir === "l") {
    // far arm (weapon arm when shield absent behind body is drawn later)
    const farArm = arm(p, spec, lk, dir, T, { ...pose, aw: spec.shield || bowHand ? pose.aw : 14, as: bowHand ? pose.as : pose.as }, "s");
    legs(p, spec, lk, dir, T, pose); torso(p, spec, lk, dir, T, pose); if (bowHand && wp === "bow") { weapon(p, "bow", farArm.x, farArm.y, 90, -1, { draw: pose.draw ?? 0 }); }
    drawHead(p, spec, lk, dir, T, pose.lean);
    const near = arm(p, spec, lk, dir, T, pose, "w"); if (wp !== "none" && wp !== "bow") weapon(p, wp, near.x, near.y, pose.ww, -1);
    if (spec.shield && wp !== "bow" && wp !== "staff") shield(p, lk, spec, dir, CX - 2 + pose.lean, T + 18);
    if (pose.fx === "slash") { for (let i = 0; i < 20; i++) { const a = (-20 + i * 6) * Math.PI / 180; p.set(Math.round(CX - 2 + Math.sin(a + 1.1) * -22), Math.round(T + 16 + Math.cos(a + 1.1) * 20 - 10), i % 3 ? C.b3 : C.b2); } }
    if (pose.fx === "arrow") arrowFly(p, CX - 14, T + 14, -1); if (pose.fx === "cast") { for (let i = 0; i < 12; i++) { const a = i * 0.6; p.set(Math.round(CX - 22 + Math.cos(a) * (3 + i * 0.4)), Math.round(T + 4 + Math.sin(a) * (3 + i * 0.4)), i % 3 ? C.f2 : C.b3); } p.disc(CX - 22, T + 4, 2, C.f1); p.set(CX - 22, T + 4, C.f3); }
    if (pose.fx === "swing") for (let i = 0; i < 14; i++) p.set(CX - 18 - Math.round(i * 0.6), T + 6 + i, i % 2 ? C.b2 : C.b3);
    return p;
  }
  // front view
  const sa = arm(p, spec, lk, dir, T, pose, "s");
  legs(p, spec, lk, dir, T, pose); torso(p, spec, lk, dir, T, pose);
  const wa = arm(p, spec, lk, dir, T, pose, "w");
  if (wp === "bow") weapon(p, "bow", wa.x, wa.y, 90, sgnW, { draw: pose.draw ?? 0 }); else if (wp !== "none") weapon(p, wp, wa.x, wa.y, pose.ww, sgnW);
  if (spec.shield && wp !== "bow" && wp !== "staff") shield(p, lk, spec, dir, sa.x, sa.y);
  drawHead(p, spec, lk, dir, T, pose.lean);
  if (pose.fx === "slash") { for (let i = 0; i < 22; i++) { const a = (150 - i * 7) * Math.PI / 180; p.set(Math.round(CX - 4 + Math.sin(a) * -17), Math.round(T + 9 + Math.cos(a) * 18), i % 3 ? C.b3 : C.b2); } }
  if (pose.fx === "arrow") { p.set(CX - 12, T + 12, C.b3); p.set(CX - 12, T + 13, C.g1); }
  if (pose.fx === "cast") { p.disc(CX - 14, T - 2, 2, C.f1); p.set(CX - 14, T - 2, C.f3); p.set(CX - 17, T - 5, C.f2); p.set(CX - 11, T - 4, C.b3); }
  if (pose.fx === "swing") for (let i = 0; i < 14; i++) p.set(CX - 20 + i, T + 14 + Math.round(i * 0.5), i % 2 ? C.b2 : C.b3);
  return p;
}

function lyingFrom(up: Px, stage: number): Px {
  const out = new Px(CW, CH); const src = up.g.getImageData(0, 0, CW, CH); const dst = out.g.createImageData(CW, CH); const dy = stage === 2 ? -4 : 0;
  for (let y = 0; y < CH; y++) for (let x = 0; x < CW; x++) {
    const i = (y * CW + x) * 4; if (!src.data[i + 3]) continue; const X = 6 + (FEET - y) + (stage === 2 ? 1 : 0), Y = 47 + (x - CX) + dy; if (X < 0 || Y < 0 || X >= CW || Y >= CH) continue; const j = (Y * CW + X) * 4; dst.data[j] = src.data[i]!; dst.data[j + 1] = src.data[i + 1]!; dst.data[j + 2] = src.data[i + 2]!; dst.data[j + 3] = 255;
  }
  out.g.putImageData(dst, 0, 0); return out;
}

export function paintChar(spec: CharSpec, anim: Anim, frame: number, dir: Dir): Sprite {
  const seed = hash(spec.hair, spec.skin, spec.accent, anim.length, frame, dir.charCodeAt(0));
  let p: Px;
  if (anim === "death" && frame >= 2) { const base = drawUpright({ ...spec, weapon: spec.weapon }, "idle", 0, dir === "u" ? "u" : dir === "d" ? "d" : "l"); p = lyingFrom(base, frame); if (frame === 3) p.tint("#1a1008", 0.12); }
  else p = drawUpright(spec, anim, frame, dir);
  inkOutline(p, { heavy: false }); grain(p, seed, 0.035, 0.08);
  if (anim === "hurt" || (anim === "death" && frame === 0)) p.tint("#c83a28", 0.4);
  // ground contact smudge (under the feet, behind everything)
  p.g.save(); p.g.globalCompositeOperation = "destination-over"; const lie = anim === "death" && frame >= 2; for (let y = -1; y <= 1; y++) for (let x = lie ? -20 : -8; x <= (lie ? 22 : 8); x++) if ((x + y) % 2 === 0) { p.g.fillStyle = "rgba(24,16,8,0.28)"; p.g.fillRect(lie ? 28 + x : CX + x, lie ? 51 + y : FEET + 1 + y, 1, 1); } p.g.restore();
  void rgb; void rng;
  return { c: p.c, ax: CX, ay: 56 };
}
