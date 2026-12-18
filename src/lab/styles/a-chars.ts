/** Style A characters: one parametric 16x24 (~2.7 heads) rig, 3 views, all outfits/weapons/roles/sexes, all animations. */
import type { Anim, CharSpec, Dir, Outfit, WeaponKind } from "../types.ts";
import type { Sprite } from "../kit.ts";
import { Buf, H, R, clothRampOf, cloth, hair, mixH, selout, skin, toHex, mixC, type Ramp } from "./a-pal.ts";

export const CW = 32, CH = 32, AX = 16, AY = 29;
const LEATHER: Ramp = ["#2e1a22", "#5a3028", "#8a5a38", "#b88650", "#e0b070"];
const DARK: Ramp = ["#0e0e1c", "#1c2034", "#2c3a48", "#44566a", "#6c8298"];
const GOLD = R.gold, STEEL = R.steel, WOOD = R.wood;

interface Look { sk: Ramp; hr: Ramp; main: Ramp; trim: Ramp; pants: Ramp; boots: Ramp; f: boolean; spec: CharSpec; outfit: Outfit; role: CharSpec["role"]; hs: number; apron?: Ramp | undefined; beard: 0 | 1 | 2; hood: boolean; accentCol: Ramp }
function look(s: CharSpec): Look {
  let outfit = s.outfit; const role = s.role; if (role === "guard") outfit = "heavy"; if (role === "footpad") outfit = "light";
  const acc = cloth(s.accent); let main = acc; let pants: Ramp = ["#1c1830", "#3a2a3e", "#5e4448", "#7e5e58", "#a08070"]; let apron: Ramp | undefined; let beard: 0 | 1 | 2 = 0; let hood = false;
  if (role === "smith") { main = clothRampOf("#6e6a84"); apron = LEATHER; beard = 1; }
  if (role === "cook") { apron = R.plaster; }
  if (role === "villager" && s.sex === "m") beard = 2;
  if (role === "footpad") { main = DARK; pants = DARK; hood = true; }
  if (outfit === "light" && role !== "footpad") { pants = ["#14202a", "#24384a", "#3e5a6a", "#5e7e88", "#8aa8a8"]; }
  if (outfit === "heavy") pants = STEEL;
  return { sk: skin(s.skin), hr: hair(s.hair), main, trim: GOLD, pants, boots: ["#1a1020", "#3a2230", "#5a3a34", "#7e5a46", "#a8805c"], f: s.sex === "f", spec: s, outfit, role, hs: ((s.hairStyle % 4) + 4) % 4, apron, beard, hood, accentCol: acc };
}

interface Pose { bob: number; lDy: number; rDy: number; nDx: number; nLift: number; fDx: number; fLift: number; aL: number; aR: number; hurt: boolean; blink: boolean; handR?: [number, number]; ang: number; fxSlash?: [number, number]; strike?: number; stage: number; hold?: boolean; cast?: number; draw?: number; lunge: number }

function pose(spec: CharSpec, anim: Anim, f: number, dir: Dir): Pose {
  const P: Pose = { bob: 0, lDy: 0, rDy: 0, nDx: 0, nLift: 0, fDx: 0, fLift: 0, aL: 0, aR: 0, hurt: false, blink: false, ang: -Math.PI / 2, stage: -1, lunge: 0 };
  const wk = spec.weapon;
  if (anim === "idle") { P.bob = [0, 0, 1, 1][f % 4]!; P.blink = f % 4 === 3; P.aL = [0, 0, 1, 1][f % 4]!; P.aR = P.aL; }
  else if (anim === "walk") {
    const g = f % 6; P.bob = [0, 0, -1, 0, 0, -1][g]!; const ld = [1, 1, 0, -1, -1, 0][g]!;
    P.lDy = ld; P.rDy = -ld; P.nDx = [-2, -1, 0, 2, 1, 0][g]!; P.fDx = -P.nDx; P.nLift = [0, 0, 0, 0, -1, -1][g]!; P.fLift = [0, -1, -1, 0, 0, 0][g]!;
    P.aL = dir === "l" ? 0 : -ld; P.aR = dir === "l" ? 0 : ld;
  } else if (anim === "hurt") { P.hurt = true; P.bob = 1; P.blink = f === 1; }
  else if (anim === "attack") { P.stage = f % 4; P.lunge = f === 1 || f === 2 ? 1 : 0; P.bob = P.lunge; }
  void wk; return P;
}

// ---------------------------------------------------------------- helpers
function limb(b: Buf, sx: number, sy: number, hx: number, hy: number, sleeve: Ramp | null, sk: Ramp, sleeveFrac = 0.55, gl?: Ramp): void {
  const n = Math.max(Math.abs(hx - sx), Math.abs(hy - sy), 1); const vert = Math.abs(hy - sy) >= Math.abs(hx - sx);
  for (let i = 0; i <= n; i++) {
    const t = i / n; const x = Math.round(sx + (hx - sx) * t), y = Math.round(sy + (hy - sy) * t); const isSleeve = sleeve && t < sleeveFrac; const hand = i >= n - 0;
    const c1 = hand ? (gl ? gl[3]! : sk[3]!) : isSleeve ? sleeve![2]! : (gl ? gl[2]! : sk[2]!); const c2 = hand ? (gl ? gl[2]! : sk[2]!) : isSleeve ? sleeve![1]! : (gl ? gl[1]! : sk[1]!);
    if (vert) { b.set(x, y, c1).set(x + 1, y, c2); } else { b.set(x, y, c1).set(x, y + 1, c2); }
  }
}
function sword(b: Buf, hx: number, hy: number, ang: number, len = 10): void {
  const dx = Math.cos(ang), dy = Math.sin(ang), px = -dy, py = dx;
  const p = (t: number, o: number): [number, number] => [hx + dx * t + px * o, hy + dy * t + py * o];
  for (let t = -2; t <= 0; t++) { const [x, y] = p(t, 0); b.set(x, y, WOOD[1]!); }
  { const [x, y] = p(-3, 0); b.set(x, y, GOLD[3]!); }
  for (let o = -2; o <= 2; o++) { const [x, y] = p(1, o); b.set(x, y, Math.abs(o) === 2 ? GOLD[1]! : GOLD[3]!); }
  for (let t = 2; t <= len; t++) { const [x, y] = p(t, 0); const [x2, y2] = p(t, 1); const [x3, y3] = p(t, -1); b.set(x2, y2, STEEL[1]!); b.set(x3, y3, STEEL[4]!); b.set(x, y, STEEL[3]!); }
  { const [x, y] = p(len + 1, 0); b.set(x, y, STEEL[4]!); }
}
function pick(b: Buf, hx: number, hy: number, ang: number): void {
  const dx = Math.cos(ang), dy = Math.sin(ang), px = -dy, py = dx; const p = (t: number, o: number): [number, number] => [hx + dx * t + px * o, hy + dy * t + py * o];
  for (let t = -3; t <= 9; t++) { const [x, y] = p(t, 0); b.set(x, y, WOOD[2]!); const [x2, y2] = p(t, 1); b.set(x2, y2, WOOD[1]!); }
  for (let o = -5; o <= 5; o++) { const arc = Math.abs(o) > 3 ? 2 : Math.abs(o) > 1 ? 1 : 0; const [x, y] = p(9 - arc, o); b.set(x, y, Math.abs(o) > 3 ? STEEL[4]! : STEEL[3]!); const [x2, y2] = p(10 - arc, o); b.set(x2, y2, STEEL[1]!); const [x3, y3] = p(8 - arc, o); if (Math.abs(o) < 3) b.set(x3, y3, STEEL[2]!); }
}
function staff(b: Buf, hx: number, hy: number, ang: number, glow = 0, len = 24): void {
  const dx = Math.cos(ang), dy = Math.sin(ang), px = -dy, py = dx; const p = (t: number, o: number): [number, number] => [hx + dx * t + px * o, hy + dy * t + py * o];
  for (let t = -5; t <= len; t++) { const [x, y] = p(t, 0); b.set(x, y, WOOD[3]!); const [x2, y2] = p(t, 1); b.set(x2, y2, WOOD[1]!); }
  const [ox, oy] = p(len + 2, 0); for (const o of [-2, 2]) { const [x, y] = p(len, o); b.set(x, y, WOOD[2]!); const [x2, y2] = p(len + 1, o * 1.2); b.set(x2, y2, WOOD[3]!); }
  const col = glow ? ["#7a3ac0", "#d070ff", "#ffa8ff", "#ffffff"] : ["#2a5aa0", "#4aa8e8", "#a0e0ff", "#ffffff"];
  b.disc(ox, oy, 2.4, col[0]!).disc(ox, oy, 1.7, col[1]!).set(ox - 1, oy - 1, col[3]!).set(ox, oy - 1, col[2]!);
  if (glow) { for (let a = 0; a < 8; a++) { const t = a / 8 * 6.283; b.set(ox + Math.cos(t) * 4.5, oy + Math.sin(t) * 4.5, a & 1 ? "#ffa8ff" : "#d070ff"); } }
}
function bow(b: Buf, x: number, y: number, flip: number, pull = 0, arrow = false, dirX = 0, dirY = 1): void {
  // vertical bow: grip at (x,y); limbs curve toward the archer (flip=+1: archer to the right of bow?) -> tips offset
  for (let k = -9; k <= 9; k++) { const t = Math.abs(k); const off = Math.round((t * t) / 40); const bx = x - flip * off * 0 + flip * off; b.set(bx, y + k, WOOD[3]!); b.set(bx + flip, y + k, WOOD[1]!); if (t < 2) b.set(bx - flip, y + k, GOLD[3]!); }
  const tipx = x + flip * Math.round(81 / 40); const sx = tipx - flip * pull;
  for (let k = -9; k <= 9; k++) { const mid = Math.abs(k) / 9; const sxx = Math.round(tipx - flip * pull * (1 - mid)); b.set(sxx, y + k, "#fff4d0"); }
  if (arrow) { for (let t = 0; t < 9; t++) b.set(sx - flip * 0 + dirX * t, y + dirY * t - (dirY ? 0 : 0), t > 6 ? "#fff" : WOOD[3]!); b.set(sx + dirX * 9, y + dirY * 9, STEEL[4]!); }
}
function shield(b: Buf, x: number, y: number, back: boolean, big = 1): void {
  const rows = [5, 7, 7, 7, 7, 7, 6, 5, 3]; rows.forEach((w, i) => {
    const x0 = x - (w >> 1); b.hl(x0, y + i, w, WOOD[2]!); b.set(x0, y + i, WOOD[3]!); b.set(x0 + w - 1, y + i, WOOD[1]!);
    if (!back && i > 0 && i < 8) b.set(x0 + w - 2, y + i, WOOD[1]!);
  });
  for (let i = 0; i < 9; i++) { const w = rows[i]!; const x0 = x - (w >> 1); b.set(x0, y + i, STEEL[3]!); b.set(x0 + w - 1, y + i, STEEL[1]!); } b.hl(x - 2, y, 5, STEEL[4]!).hl(x - 1, y + 8, 3, STEEL[1]!);
  b.hl(x - 3, y + 2, 7, STEEL[2]!).hl(x - 3, y + 6, 7, STEEL[1]!).vl(x, y + 1, 7, STEEL[2]!);
  if (!back) { b.disc(x, y + 4, 1.6, STEEL[3]!).set(x - 1, y + 3, STEEL[4]!).set(x, y + 5, STEEL[1]!); } void big;
}
const EYE = "#241838";

// ---------------------------------------------------------------- head
function drawHead(b: Buf, L: Look, P: Pose, dir: Dir, oy: number, ox = 0): void {
  const sk = L.sk, hr = L.hr, f = L.f; const y0 = 5 + oy; const x = (n: number): number => n + ox;
  const hairBlock = (): void => { /* defined per view below */ };
  void hairBlock;
  if (dir === "d") {
    // back hair / long hair behind shoulders
    if (f && L.hs === 1) { b.rect(x(21), y0 + 4, 2, 7, hr[2]!).vl(x(22), y0 + 5, 6, hr[1]!).set(x(21), y0 + 3, "#c83a3a"); }
    // face
    b.rect(x(12), y0 + 3, 8, 5, sk[2]!).hl(x(13), y0 + 8, 6, sk[1]!).vl(x(12), y0 + 4, 3, sk[3]!).vl(x(19), y0 + 4, 4, sk[1]!).hl(x(12), y0 + 3, 8, sk[1]!);
    b.set(x(11), y0 + 5, sk[2]!).set(x(11), y0 + 6, sk[1]!).set(x(20), y0 + 5, sk[2]!).set(x(20), y0 + 6, sk[1]!);
    if (!L.hood || true) {
      const closed = P.blink || P.hurt && P.stage === -1 && false;
      if (closed || P.hurt) { b.hl(x(13), y0 + 5, 2, EYE).hl(x(17), y0 + 5, 2, EYE); } else { b.vl(x(13), y0 + 5, 2, EYE).vl(x(18), y0 + 5, 2, EYE); b.set(x(14), y0 + 5, "#ffffff").set(x(17), y0 + 5, "#ffffff"); b.set(x(14), y0 + 5, EYE).set(x(17), y0 + 5, EYE); b.vl(x(13), y0 + 5, 1, "#ffffff").vl(x(18), y0 + 5, 1, "#ffffff"); b.vl(x(13), y0 + 6, 1, EYE).vl(x(18), y0 + 6, 1, EYE); b.set(x(14), y0 + 6, EYE).set(x(17), y0 + 6, EYE); }
      b.set(x(15), y0 + 6, sk[1]!).set(x(16), y0 + 6, sk[1]!); // nose shade
      if (f) { b.set(x(12), y0 + 7, "#f08a8a").set(x(19), y0 + 7, "#f08a8a"); b.hl(x(15), y0 + 7, 2, "#c8484a"); b.set(x(13), y0 + 4, EYE).set(x(18), y0 + 4, EYE); } else { b.hl(x(15), y0 + 7, 2, mixH(sk[1]!, "#4a1a30", 0.5)); }
    }
    if (L.beard) { const bc = hr; if (L.beard === 1) { b.rect(x(12), y0 + 6, 8, 3, bc[2]!).hl(x(13), y0 + 9, 6, bc[1]!).hl(x(15), y0 + 7, 2, sk[1]!).vl(x(12), y0 + 6, 3, bc[3]!); b.hl(x(14), y0 + 6, 4, bc[3]!); b.set(x(15), y0 + 7, "#7a2e2e"); } else { b.rect(x(12), y0 + 6, 8, 4, bc[3]!).rect(x(13), y0 + 10, 6, 3, bc[3]!).hl(x(14), y0 + 13, 4, bc[2]!).vl(x(19), y0 + 6, 5, bc[2]!).vl(x(18), y0 + 10, 3, bc[2]!).vl(x(12), y0 + 6, 5, bc[4]!); b.hl(x(14), y0 + 6, 4, bc[4]!).hl(x(15), y0 + 7, 2, sk[1]!).set(x(15), y0 + 7, "#a05a5a"); } }
    // hair top
    if (!L.hood) {
      if (f) { b.rect(x(13), y0, 6, 1, hr[2]!).rect(x(12), y0 + 1, 8, 2, hr[2]!).rect(x(11), y0 + 2, 10, 2, hr[2]!); b.hl(x(13), y0, 3, hr[3]!).hl(x(12), y0 + 1, 3, hr[3]!).set(x(13), y0, hr[4]!); b.hl(x(12), y0 + 3, 8, hr[1]!);
        if (L.hs === 0 || L.hs === 3) { b.rect(x(11), y0 + 3, 2, 7, hr[2]!).rect(x(19), y0 + 3, 2, 7, hr[2]!).vl(x(11), y0 + 3, 7, hr[3]!).vl(x(20), y0 + 4, 6, hr[1]!); b.hl(x(13), y0 + 3, 6, hr[1]!).set(x(14), y0 + 3, hr[2]!).set(x(17), y0 + 3, hr[2]!); }
        else { b.rect(x(11), y0 + 3, 2, 4, hr[2]!).rect(x(19), y0 + 3, 2, 4, hr[2]!); b.set(x(15), y0 + 3, hr[2]!).set(x(16), y0 + 3, hr[2]!).set(x(14), y0 + 3, hr[1]!).set(x(17), y0 + 3, hr[1]!); }
        if (L.hs === 2) { b.disc(x(15.5), y0 - 1.5, 2.6, hr[1]!).disc(x(15), y0 - 2, 2, hr[2]!).set(x(14), y0 - 3, hr[4]!).hl(x(13), y0 - 1, 5, hr[1]!); b.set(x(18), y0 + 0, "#c83a3a"); }
      } else {
        b.rect(x(13), y0, 6, 1, hr[2]!).rect(x(12), y0 + 1, 8, 1, hr[2]!).rect(x(11), y0 + 2, 10, 1, hr[2]!); b.hl(x(13), y0, 3, hr[3]!).hl(x(12), y0 + 1, 4, hr[3]!).set(x(13), y0, hr[4]!); b.vl(x(11), y0 + 3, 4, hr[2]!).vl(x(20), y0 + 3, 4, hr[1]!).hl(x(12), y0 + 3, 8, hr[1]!);
        if (L.hs === 0) { b.rect(x(12), y0 + 3, 5, 1, hr[2]!).set(x(13), y0 + 4, hr[2]!).set(x(14), y0 + 4, hr[1]!); b.set(x(16), y0 + 3, hr[1]!); }
        else if (L.hs === 1) { b.rect(x(13), y0, 6, 3, sk[3]!); b.hl(x(14), y0 + 1, 3, sk[4]!); b.rect(x(11), y0 + 2, 2, 5, hr[2]!).rect(x(19), y0 + 2, 2, 5, hr[2]!); b.hl(x(12), y0 + 3, 8, sk[2]!); b.hl(x(13), y0 + 3, 2, hr[3]!).hl(x(17), y0 + 3, 2, hr[3]!); b.hl(x(13), y0 + 4, 2, hr[3]!).hl(x(17), y0 + 4, 2, hr[3]!); }
        else if (L.hs === 2) { b.rect(x(11), y0 + 3, 2, 7, hr[2]!).rect(x(19), y0 + 3, 2, 7, hr[2]!).vl(x(11), y0 + 3, 7, hr[3]!).vl(x(20), y0 + 3, 7, hr[1]!); b.hl(x(12), y0 + 3, 8, hr[1]!); b.set(x(13), y0 + 4, hr[2]!).set(x(14), y0 + 4, hr[2]!).set(x(17), y0 + 4, hr[2]!); }
        else { for (const sx of [12, 14, 16, 18]) b.rect(x(sx), y0 - 2 - (sx % 4 === 0 ? 1 : 0), 2, 3, hr[2]!).set(x(sx), y0 - 2 - (sx % 4 === 0 ? 1 : 0), hr[4]!); b.rect(x(12), y0 + 1, 8, 1, hr[2]!); b.hl(x(12), y0 + 3, 8, hr[1]!); b.rect(x(11), y0 + 3, 1, 3, hr[2]!).rect(x(20), y0 + 3, 1, 3, hr[1]!); }
      }
    }
    if (!f && !L.beard && L.hs !== 1) { b.hl(x(13), y0 + 4, 2, hr[1]!).hl(x(17), y0 + 4, 2, hr[1]!); } else if (L.beard) { b.hl(x(13), y0 + 4, 2, hr[3]!).hl(x(17), y0 + 4, 2, hr[3]!); }
    if (L.hood) { // hood + mask
      b.rect(x(10), y0 + 1, 12, 4, L.main[2]!).rect(x(11), y0 - 1, 10, 3, L.main[2]!).rect(x(13), y0 - 2, 6, 2, L.main[3]!).hl(x(11), y0 + 4, 10, L.main[1]!).vl(x(10), y0 + 2, 9, L.main[3]!).vl(x(21), y0 + 2, 9, L.main[1]!).vl(x(11), y0 + 5, 8, L.main[2]!).vl(x(20), y0 + 5, 8, L.main[1]!);
      b.hl(x(12), y0 + 3, 8, L.main[0]!); b.rect(x(12), y0 + 6, 8, 4, "#9a2a3a").hl(x(12), y0 + 6, 8, "#d8504a").hl(x(12), y0 + 9, 8, "#5a1a30"); b.set(x(13), y0 + 4, "#ffd060").set(x(18), y0 + 4, "#ffd060"); b.set(x(13), y0 + 5, EYE).set(x(18), y0 + 5, EYE).hl(x(14), y0 + 3, 4, L.main[1]!);
    }
  } else if (dir === "u") {
    b.rect(x(11), y0, 10, 8, L.hood ? L.main[2]! : hr[2]!).rect(x(12), y0 - 1, 8, 1, L.hood ? L.main[2]! : hr[2]!).rect(x(13), y0 + 8, 6, 1, L.hood ? L.main[1]! : sk[1]!);
    const hc = L.hood ? L.main : hr; b.rect(x(12), y0 + 1, 3, 3, hc[3]!).set(x(13), y0, hc[4]!).vl(x(11), y0 + 1, 7, hc[3]!).vl(x(20), y0 + 1, 7, hc[1]!).hl(x(12), y0 + 7, 8, hc[1]!); b.vl(x(16), y0 + 3, 4, hc[1]!); b.set(x(15), y0 + 4, hc[1]!);
    if (!L.hood && (!f || L.hs === 0 || L.hs === 1) && !(f && L.hs === 3)) { b.rect(x(14), y0 + 8, 4, 1, sk[2]!); b.set(x(11), y0 + 5, sk[2]!).set(x(20), y0 + 5, sk[1]!); }
    if (f && L.hs === 2) { b.disc(x(15.5), y0 - 1.5, 2.6, hr[1]!).disc(x(15), y0 - 2, 2, hr[2]!).set(x(14), y0 - 3, hr[4]!); }
    if (f && L.hs === 1) { b.rect(x(14), y0 + 7, 3, 9, hr[2]!).vl(x(14), y0 + 7, 9, hr[3]!).vl(x(16), y0 + 8, 8, hr[1]!); b.set(x(15), y0 + 7, "#c83a3a"); }
    if (!f && L.beard === 0) b.hl(x(12), y0 + 7, 8, hc[1]!);
  } else {
    // side view facing left
    b.rect(x(12), y0 + 3, 5, 6, sk[2]!).vl(x(12), y0 + 4, 4, sk[3]!).hl(x(13), y0 + 8, 4, sk[1]!).vl(x(16), y0 + 4, 4, sk[1]!); b.set(x(11), y0 + 6, sk[3]!).set(x(11), y0 + 5, sk[3]!); b.set(x(12), y0 + 2, sk[2]!);
    if (P.blink || P.hurt) b.hl(x(12), y0 + 5, 2, EYE); else { b.vl(x(13), y0 + 5, 2, EYE); b.set(x(12), y0 + 5, "#ffffff"); b.set(x(12), y0 + 5, EYE); b.set(x(13), y0 + 5, "#ffffff"); b.set(x(13), y0 + 6, EYE); b.set(x(12), y0 + 6, EYE); b.set(x(13), y0 + 5, EYE); }
    b.set(x(12), y0 + 7, mixH(sk[1]!, "#4a1a30", 0.5)); if (f) { b.set(x(12), y0 + 7, "#c8484a").set(x(14), y0 + 7, "#f08a8a"); b.set(x(13), y0 + 4, EYE); b.set(x(11), y0 + 6, sk[2]!); }
    b.set(x(16), y0 + 5, sk[1]!).set(x(16), y0 + 6, sk[2]!); // ear
    if (L.beard) { const bc = hr; if (L.beard === 1) { b.rect(x(12), y0 + 6, 5, 3, bc[2]!).hl(x(12), y0 + 9, 4, bc[1]!).vl(x(12), y0 + 6, 3, bc[3]!); } else { b.rect(x(11), y0 + 6, 6, 4, bc[3]!).rect(x(12), y0 + 10, 5, 3, bc[3]!).hl(x(13), y0 + 13, 3, bc[2]!).vl(x(16), y0 + 6, 7, bc[2]!).vl(x(11), y0 + 6, 4, bc[4]!); b.set(x(12), y0 + 6, sk[1]!); } }
    if (!L.hood) {
      b.rect(x(13), y0, 7, 1, hr[2]!).rect(x(12), y0 + 1, 9, 2, hr[2]!).rect(x(17), y0 + 3, 4, 6, hr[2]!).vl(x(20), y0 + 2, 7, hr[1]!).hl(x(13), y0, 4, hr[3]!).hl(x(12), y0 + 1, 4, hr[3]!).set(x(14), y0, hr[4]!).hl(x(17), y0 + 8, 3, hr[1]!);
      if (L.hs === 1 && !f) { b.rect(x(13), y0, 5, 2, sk[3]!); b.hl(x(14), y0 + 1, 3, sk[4]!); b.rect(x(12), y0 + 2, 2, 1, hr[3]!); b.rect(x(17), y0 + 2, 4, 7, hr[2]!); }
      else { b.hl(x(12), y0 + 3, 3, hr[2]!).set(x(12), y0 + 4, hr[2]!).hl(x(13), y0 + 3, 2, hr[1]!); }
      if (L.hs === 3 && !f) for (const sx of [13, 15, 17]) b.rect(x(sx), y0 - 2, 2, 3, hr[2]!).set(x(sx), y0 - 2, hr[4]!);
      if (f && L.hs === 2) { b.disc(x(18), y0 - 1.5, 2.6, hr[1]!).disc(x(17.5), y0 - 2, 2, hr[2]!).set(x(17), y0 - 3, hr[4]!); }
      if (f && L.hs === 1) { b.rect(x(20), y0 + 3, 3, 9, hr[2]!).vl(x(22), y0 + 4, 8, hr[1]!); b.set(x(21), y0 + 3, "#c83a3a"); }
      if (L.hs === 2 && !f) { b.rect(x(17), y0 + 3, 4, 8, hr[2]!); }
      b.set(x(16), y0 + 4, hr[1]!);
    } else {
      b.rect(x(12), y0 + 1, 9, 3, L.main[2]!).rect(x(13), y0 - 1, 7, 2, L.main[3]!).rect(x(17), y0 + 3, 4, 10, L.main[1]!).hl(x(12), y0 + 3, 5, L.main[0]!).vl(x(12), y0 + 4, 1, L.main[3]!).vl(x(20), y0 + 2, 11, L.main[0]!); b.rect(x(12), y0 + 6, 5, 3, "#9a2a3a").hl(x(12), y0 + 6, 5, "#d8504a").set(x(13), y0 + 4, "#ffd060").set(x(13), y0 + 5, EYE).set(x(13), y0 + 3, EYE); b.set(x(11), y0 + 6, "#9a2a3a");
    }
  }
}
function hairBack(b: Buf, L: Look, dir: Dir, oy: number, ox: number): void {
  if (!L.f || L.hood || L.outfit === "heavy") return; const hr = L.hr, y0 = 5 + oy;
  if (L.hs === 3) { if (dir === "l") { b.rect(17 + ox, y0 + 3, 5, 15, hr[1]!).vl(21 + ox, y0 + 4, 12, hr[0]!).vl(17 + ox, y0 + 5, 11, hr[2]!); } else { b.rect(10 + ox, y0 + 3, 12, 14, hr[1]!); b.vl(10 + ox, y0 + 4, 12, hr[2]!); b.vl(21 + ox, y0 + 4, 12, hr[0]!); } }
  else if (L.hs === 0 && dir === "l") b.rect(17 + ox, y0 + 3, 5, 9, hr[1]!);
}
function hat(b: Buf, L: Look, dir: Dir, oy: number): void {
  const y0 = 5 + oy;
  if (L.role === "cook") { // puffy white cap
    const w = R.plaster; b.rect(11, y0 + 2, 10, 2, w[3]!).hl(11, y0 + 3, 10, w[2]!); b.ell(16, y0 - 1, 5.2, 3, w[3]!).ell(13, y0 - 2, 2.4, 2, w[4]!).ell(19, y0 - 1.5, 2.4, 2, w[3]!).hl(12, y0 + 1, 8, w[2]!).set(14, y0 - 3, "#ffffff").hl(12, y0 + 2, 8, w[4]!);
    if (dir !== "d") b.hl(11, y0 + 3, 10, w[1]!);
  } else if (L.role === "merchant") { // soft cap with feather
    const c = cloth(L.spec.accent); b.rect(11, y0 + 1, 10, 3, c[2]!).hl(11, y0 + 3, 10, c[1]!).hl(12, y0, 8, c[3]!).hl(13, y0 - 1, 6, c[3]!).set(13, y0 - 1, c[4]!).vl(11, y0 + 1, 3, c[3]!); b.rect(11, y0 + 3, 10, 1, GOLD[3]!); b.line(19, y0, 24, y0 - 4, "#f4f0ff"); b.line(19, y0 + 1, 24, y0 - 3, "#c8c0f0"); b.set(20, y0 + 1, GOLD[3]!);
    if (dir === "l") { b.clear(11, y0 + 3); }
  } else if (L.role === "smith") { b.rect(11, y0 + 3, 10, 1, "#c83a3a").hl(11, y0 + 4, 10, "#7a1a34").set(21, y0 + 4, "#c83a3a").set(22, y0 + 5, "#7a1a34"); }
  if (L.outfit === "heavy") { // helmet
    const s = STEEL; b.rect(11, y0 + 1, 10, 3, s[2]!).rect(12, y0 - 1, 8, 2, s[3]!).rect(13, y0 - 2, 6, 1, s[3]!).hl(13, y0 - 1, 3, s[4]!).hl(11, y0 + 3, 10, s[1]!).vl(11, y0 + 1, 8, s[3]!).vl(20, y0 + 1, 8, s[1]!).hl(12, y0, 3, s[4]!);
    if (dir === "d") { b.vl(15, y0 + 3, 4, s[3]!).vl(16, y0 + 3, 4, s[2]!); b.rect(11, y0 + 4, 2, 5, s[2]!).rect(19, y0 + 4, 2, 5, s[1]!); } else if (dir === "l") { b.rect(17, y0 + 3, 4, 8, s[2]!).vl(12, y0 + 3, 4, s[3]!); b.set(12, y0 + 6, s[3]!); } else { b.rect(11, y0 + 4, 10, 6, s[2]!).hl(11, y0 + 9, 10, s[1]!).vl(20, y0 + 4, 6, s[1]!); }
    const pc = cloth(L.spec.accent); b.rect(15, y0 - 4, 2, 3, pc[2]!).set(15, y0 - 5, pc[3]!).hl(15, y0 - 2, 2, pc[1]!); b.rect(14, y0 - 3, 4, 2, pc[3]!).set(14, y0 - 3, pc[4]!);
    if (dir === "u") b.rect(15, y0 + 8, 2, 4, pc[2]!);
  }
}

// ---------------------------------------------------------------- body (front/back)
function legsFB(b: Buf, L: Look, P: Pose): void {
  const hip = 21 + P.bob, foot = 28; const pc = L.pants, bc = L.boots; const robe = L.outfit === "robe";
  const leg = (x0: number, dy: number, left: boolean): void => {
    const bot = foot + (dy > 0 ? 0 : dy); b.rect(x0, hip, 4, bot - hip + 1, pc[2]!); b.vl(left ? x0 : x0 + 1, hip, bot - hip + 1, pc[3]!); b.vl(x0 + 3, hip, bot - hip + 1, pc[1]!);
    if (L.outfit === "heavy") { b.hl(x0, hip + 3, 4, STEEL[4]!); b.hl(x0, hip + 4, 4, STEEL[1]!); b.set(x0 + 1, hip + 3, "#ffffff"); }
    const fy = bot - 2; b.rect(x0 - (left ? 0 : 0), fy, 4, 3, L.outfit === "heavy" ? STEEL[2]! : bc[2]!).hl(x0, fy, 4, L.outfit === "heavy" ? STEEL[4]! : bc[3]!).hl(x0, bot, 4, L.outfit === "heavy" ? STEEL[1]! : bc[1]!).vl(x0 + 3, fy, 3, L.outfit === "heavy" ? STEEL[1]! : bc[1]!);
  };
  if (robe) { b.rect(11, hip - 1, 10, 6 - P.bob, L.main[2]!); b.hl(12, 27, 4, bc[1]!).hl(17, 27, 4, bc[1]!); b.rect(12, 27, 3, 2, bc[2]!).rect(17, 27, 3, 2, bc[2]!); b.hl(12, 27, 3, bc[3]!).hl(17, 27, 3, bc[3]!); return; }
  leg(12, P.lDy, true); leg(16, P.rDy, false);
  b.vl(15, hip, 6, pc[1]!); if (L.f && L.outfit === "civil" && L.role !== "smith") { /* skirt drawn in torso */ }
}
function torsoFB(b: Buf, L: Look, P: Pose, back: boolean): void {
  const y = 14 + P.bob, f = L.f; const m = L.main; const x0 = f ? 13 : 12, w = f ? 6 : 8; const o = L.outfit;
  if (o === "civil" || L.role === "smith" || L.role === "cook" || L.role === "merchant") {
    b.rect(x0, y, w, 7, m[2]!).vl(x0, y, 7, m[3]!).vl(x0 + w - 1, y, 7, m[1]!).hl(x0, y + 6, w, m[1]!);
    if (!back) { b.hl(15, y, 2, L.sk[1]!).set(15, y + 1, L.sk[1]!).hl(14, y, 1, m[4]!).hl(17, y, 1, m[4]!); b.set(x0 + 1, y + 1, m[4]!); }
    b.hl(x0, y + 5, w, WOOD[1]!); b.hl(x0, y + 5, w, mixH(WOOD[1]!, WOOD[2]!, 0.3)); if (!back) b.hl(15, y + 5, 2, GOLD[3]!);
    if (f) { const sy = y + 6; for (let r = 0; r < 4; r++) { b.rect(x0 - 1 - r, sy + r, w + 2 + r * 2, 1, r === 3 ? m[1]! : m[2]!); b.set(x0 - 1 - r, sy + r, m[3]!); b.set(x0 + w + r, sy + r, m[1]!); } if (!back) b.set(x0 + 1, sy + 1, m[3]!); }
    if (L.role === "smith") { const a = L.apron!; b.rect(13, y + 1, 6, 10, a[2]!).vl(13, y + 1, 10, a[3]!).vl(18, y + 1, 10, a[1]!).hl(13, y + 10, 6, a[1]!).hl(13, y + 1, 6, a[3]!); b.vl(13, y, 1, a[0]!).vl(18, y, 1, a[0]!); b.rect(14, y + 5, 4, 3, a[1]!).hl(14, y + 5, 4, a[3]!); b.hl(13, y + 5, 6, WOOD[1]!); b.set(15, y + 4, a[4]!).set(16, y + 4, a[4]!); }
    if (L.role === "cook") { const a = L.apron!; b.rect(12, y + 2, 8, 10, a[3]!).vl(12, y + 2, 10, a[4]!).vl(19, y + 2, 10, a[2]!).hl(12, y + 11, 8, a[2]!).hl(12, y + 2, 8, a[4]!); b.rect(14, y + 6, 4, 2, a[2]!).hl(14, y + 6, 4, a[1]!); b.hl(13, y + 5, 6, a[2]!); b.vl(13, y, 2, a[3]!).vl(18, y, 2, a[3]!); b.hl(12, y + 4, 8, L.main[1]!); }
    if (L.role === "merchant") { b.rect(10, y + 5, 3, 3, LEATHER[2]!).hl(10, y + 5, 3, LEATHER[4]!).set(11, y + 5, GOLD[3]!).hl(10, y + 7, 3, LEATHER[0]!); b.hl(x0, y, w, GOLD[3]!).set(x0, y, GOLD[4]!); b.vl(15, y + 1, 4, GOLD[2]!).vl(16, y + 1, 4, GOLD[3]!); }
  } else if (o === "light") {
    const lt = L.role === "footpad" ? L.main : LEATHER; const sh = L.role === "footpad" ? ["#2a3a4a", "#3a5060", "#5a7080"] : ["#e8d0a0", "#f4e4b8", "#fff0c8"];
    b.rect(x0, y, w, 7, lt[2]!).vl(x0, y, 7, lt[3]!).vl(x0 + w - 1, y, 7, lt[1]!).hl(x0, y + 6, w, lt[1]!); if (!back) { b.hl(15, y, 2, sh[0]!).set(15, y + 1, sh[0]!); b.set(x0, y, lt[4]!); }
    if (!back) { b.line(x0, y + 1, x0 + w - 1, y + 5, L.role === "footpad" ? "#1a2230" : "#3a2218"); b.line(x0 + 1, y + 1, x0 + w - 1, y + 4, L.role === "footpad" ? "#26324a" : "#5a3a28"); b.set(x0 + 3, y + 3, GOLD[3]!); }
    b.hl(x0, y + 5, w, "#3a2218"); b.set(15, y + 5, STEEL[3]!).set(16, y + 5, STEEL[3]!);
    if (f) { const sy = y + 6; for (let r = 0; r < 2; r++) { b.rect(x0 - 1 - r, sy + r, w + 2 + r * 2, 1, lt[2]!).set(x0 - 1 - r, sy + r, lt[3]!).set(x0 + w + r, sy + r, lt[1]!); } }
    b.set(x0 - 1, y + 1, lt[3]!).set(x0 + w, y + 1, lt[1]!); // shoulder pads
    if (L.role === "footpad") b.rect(11, y + 2, 10, 2, "#9a2a3a").hl(11, y + 2, 10, "#d8504a"); // scarf
  } else if (o === "heavy") {
    const s = STEEL; b.rect(x0, y, w, 7, s[2]!).vl(x0, y, 7, s[3]!).vl(x0 + w - 1, y, 7, s[1]!).hl(x0, y + 6, w, s[1]!).hl(x0, y, w, s[3]!); b.set(x0 + 1, y + 1, s[4]!).set(x0 + 1, y + 2, "#ffffff"); b.hl(x0, y + 4, w, s[1]!); b.hl(x0, y + 5, w, GOLD[2]!);
    if (!back) { b.vl(15, y + 1, 3, s[3]!).vl(16, y + 1, 3, s[1]!); } else { b.vl(15, y + 1, 5, s[1]!); }
    const tc = cloth(L.spec.accent); b.rect(15, y + 6, 2, 6, tc[2]!).vl(15, y + 6, 6, tc[3]!).vl(16, y + 6, 6, tc[1]!).set(15, y + 11, tc[1]!); b.set(15, y + 5, GOLD[3]!).set(16, y + 5, GOLD[3]!);
    for (let i = 0; i < 4; i++) b.rect(x0 - 1 + (i & 1), y + 7, 3, 3, s[2]!).hl(x0 - 1 + (i & 1), y + 7, 3, s[3]!).hl(x0 - 1 + (i & 1), y + 9, 3, s[1]!); // tassets (overwritten below)
    b.rect(x0 - 1, y + 7, w + 2, 3, s[2]!); for (let i = 0; i < w + 2; i += 3) b.vl(x0 - 1 + i, y + 7, 3, s[1]!); b.hl(x0 - 1, y + 7, w + 2, s[3]!).hl(x0 - 1, y + 9, w + 2, s[1]!); b.rect(15, y + 7, 2, 5, tc[2]!).vl(15, y + 7, 5, tc[3]!);
    // pauldrons
    b.orb(10.5, y + 1.5, 2.6, 2.4, s, true).hl(9, y + 2, 4, GOLD[2]!); b.orb(21.5, y + 1.5, 2.6, 2.4, s, false).hl(19, y + 2, 4, GOLD[2]!); b.set(9, y, "#ffffff");
  } else { // robe
    const rr = m; for (let r = 0; r < 13; r++) { const ww = r < 4 ? 8 : 8 + Math.min(4, (r - 3)); const xx = 16 - ww / 2; b.rect(xx, y + r, ww, 1, rr[2]!); b.set(xx, y + r, rr[3]!); b.set(xx + ww - 1, y + r, rr[1]!); b.set(xx + ww - 2, y + r, rr[1]!); }
    b.hl(11, y + 12, 10, rr[1]!); if (!back) { b.vl(16, y + 5, 8, rr[1]!); b.hl(15, y, 2, L.sk[1]!); b.hl(14, y, 1, rr[4]!).hl(17, y, 1, rr[4]!); b.set(15, y + 1, L.sk[1]!); } b.hl(12, y + 5, 8, GOLD[2]!).hl(12, y + 6, 8, GOLD[1]!); b.set(15, y + 5, GOLD[4]!); if (!back) { b.vl(15, y + 7, 5, GOLD[3]!); } b.vl(11, y + 6, 6, rr[3]!);
    if (L.f) { b.vl(12, y + 2, 3, rr[3]!); }
    for (let i = 0; i < 5; i++) b.set(12 + H(8, i, 3), y + 8 + H(4, i), rr[1]!);
  }
}
function armsFB(b: Buf, L: Look, P: Pose, dir: Dir, handR: [number, number], handL: [number, number]): void {
  const y = 15 + P.bob; const o = L.outfit; const slv = L.role === "smith" || L.role === "cook" ? null : null; void slv;
  const sleeve = (): Ramp | null => { if (L.role === "smith") return null; if (o === "heavy") return STEEL; if (o === "light") return L.role === "footpad" ? L.main : LEATHER; return L.main; };
  const gl = o === "heavy" ? STEEL : o === "light" ? (L.role === "footpad" ? DARK : LEATHER) : undefined; const sl = sleeve(); const fr = L.role === "smith" || L.role === "cook" ? 0.3 : o === "robe" ? 0.8 : 0.5;
  const xl = L.f ? 12 : 11, xr = L.f ? 19 : 20;
  const rS: [number, number] = dir === "d" ? [xl, y] : [xr, y], lS: [number, number] = dir === "d" ? [xr, y] : [xl, y];
  limb(b, rS[0], rS[1], handR[0], handR[1], sl, L.sk, fr, gl); limb(b, lS[0], lS[1], handL[0], handL[1], sl, L.sk, fr, gl);
}

// ---------------------------------------------------------------- side body
function bodySide(b: Buf, L: Look, P: Pose, handFar: [number, number], handNear: [number, number], weaponFirst: () => void, weaponLast: () => void): void {
  const y = 14 + P.bob, f = L.f; const o = L.outfit; const m = L.main; const hip = 21 + P.bob; const foot = 28;
  const legSide = (dx: number, lift: number, near: boolean): void => {
    const bot = foot + (lift < 0 ? lift : 0); const x0 = 14 + dx; const pc = near ? L.pants : L.pants.map((c) => mixH(c, "#2e1c68", 0.3)); const bc = near ? L.boots : L.boots.map((c) => mixH(c, "#2e1c68", 0.3));
    b.rect(x0, hip, 4, bot - hip - 1, pc[2]!).vl(x0, hip, bot - hip, pc[3]!).vl(x0 + 3, hip, bot - hip, pc[1]!);
    const heavy = o === "heavy"; const bcc = heavy ? (near ? STEEL : STEEL.map((c) => mixH(c, "#2e1c68", 0.3))) : bc; if (heavy) { b.rect(x0, hip, 4, bot - hip - 1, bcc[2]!).vl(x0, hip, bot - hip, bcc[3]!).vl(x0 + 3, hip, bot - hip, bcc[1]!); b.hl(x0, hip + 3, 4, STEEL[4]!); }
    b.rect(x0 - 2, bot - 2, 6, 3, bcc[2]!).hl(x0 - 2, bot - 2, 6, bcc[3]!).hl(x0 - 2, bot, 6, bcc[1]!).vl(x0 + 3, bot - 2, 3, bcc[1]!).set(x0 - 2, bot - 1, bcc[3]!);
  };
  if (o !== "robe") { legSide(P.fDx, P.fLift, false); }
  // far arm
  const sx = 16; limb(b, sx, y + 1, handFar[0], handFar[1], o === "heavy" ? STEEL.map((c) => mixH(c, "#2e1c68", 0.25)) : L.role === "smith" ? null : o === "light" ? LEATHER.map((c) => mixH(c, "#2e1c68", 0.25)) : m.map((c) => mixH(c, "#2e1c68", 0.25)), L.sk, 0.5);
  weaponFirst();
  if (o !== "robe") legSide(P.nDx, P.nLift, true);
  // torso
  const tw = f ? 5 : 6; const tx = 16 - (tw >> 1) - 0;
  if (o === "civil" || L.role === "smith" || L.role === "cook" || L.role === "merchant") {
    b.rect(tx, y, tw, 7, m[2]!).vl(tx, y, 7, m[3]!).vl(tx + tw - 1, y, 7, m[1]!).hl(tx, y + 6, tw, m[1]!).hl(tx, y + 5, tw, WOOD[1]!); b.set(tx, y + 5, GOLD[3]!);
    if (f) { for (let r = 0; r < 4; r++) { b.rect(tx - 1 - (r > 1 ? 1 : 0), y + 6 + r, tw + 2 + (r > 1 ? 2 : 0), 1, r === 3 ? m[1]! : m[2]!); b.set(tx - 1 - (r > 1 ? 1 : 0), y + 6 + r, m[3]!); } }
    if (L.role === "smith") { const a = L.apron!; b.rect(tx - 1, y + 1, 2, 10, a[2]!).vl(tx - 1, y + 1, 10, a[3]!).hl(tx - 1, y + 10, 2, a[1]!); }
    if (L.role === "cook") { const a = L.apron!; b.rect(tx - 1, y + 2, 3, 10, a[3]!).vl(tx - 1, y + 2, 10, a[4]!).hl(tx - 1, y + 11, 3, a[2]!); b.hl(tx, y + 4, tw, m[1]!); }
    if (L.role === "merchant") { b.rect(tx + tw - 1, y + 5, 3, 3, LEATHER[2]!).hl(tx + tw - 1, y + 5, 3, LEATHER[4]!); b.hl(tx, y, tw, GOLD[3]!); }
  } else if (o === "light") { const lt = L.role === "footpad" ? L.main : LEATHER; b.rect(tx, y, tw, 7, lt[2]!).vl(tx, y, 7, lt[3]!).vl(tx + tw - 1, y, 7, lt[1]!).hl(tx, y + 6, tw, lt[1]!).hl(tx, y + 5, tw, "#3a2218"); b.line(tx, y + 1, tx + tw - 1, y + 5, L.role === "footpad" ? "#1a2230" : "#3a2218"); if (L.role === "footpad") b.rect(tx, y + 2, tw, 2, "#9a2a3a").hl(tx, y + 2, tw, "#d8504a"); if (f) { b.rect(tx - 1, y + 6, tw + 2, 2, lt[2]!); } b.rect(tx + tw - 1, y + 1, 3, 4, lt[1]!); }
  else if (o === "heavy") { const s = STEEL; b.rect(tx, y, tw + 1, 7, s[2]!).vl(tx, y, 7, s[3]!).vl(tx + tw, y, 7, s[1]!).hl(tx, y, tw + 1, s[3]!).hl(tx, y + 6, tw + 1, s[1]!).hl(tx, y + 5, tw + 1, GOLD[2]!).set(tx + 1, y + 1, s[4]!).set(tx + 1, y + 2, "#ffffff"); const tc = cloth(L.spec.accent); b.rect(tx - 1, y + 7, tw + 3, 4, s[2]!).hl(tx - 1, y + 7, tw + 3, s[3]!).hl(tx - 1, y + 10, tw + 3, s[1]!); b.vl(tx - 1, y + 8, 4, tc[2]!); b.rect(tx + 1, y + 7, 2, 5, tc[2]!).vl(tx + 1, y + 7, 5, tc[3]!); b.rect(tx + tw - 1, y + 1, 3, 4, s[1]!); }
  else { for (let r = 0; r < 13; r++) { const ww = r < 4 ? 6 : 6 + Math.min(4, r - 3); const xx = 16 - ww / 2; b.rect(xx, y + r, ww, 1, m[2]!); b.set(xx, y + r, m[3]!); b.set(xx + ww - 1, y + r, m[1]!); } b.hl(13, y + 5, 6, GOLD[2]!); b.hl(12, y + 12, 8, m[1]!); b.rect(14, 27, 3, 2, L.boots[2]!).rect(17, 28, 2, 1, L.boots[2]!); }
  // near arm (L / shield arm)
  const nl = o === "heavy" ? STEEL : L.role === "smith" ? null : o === "light" ? (L.role === "footpad" ? L.main : LEATHER) : m;
  limb(b, sx, y + 1, handNear[0], handNear[1], nl, L.sk, 0.5, o === "heavy" ? STEEL : o === "light" ? (L.role === "footpad" ? DARK : LEATHER) : undefined);
  if (o === "heavy") b.orb(16, y + 1.5, 2.4, 2.2, STEEL, true).hl(15, y + 2, 3, GOLD[2]!);
  weaponLast();
}

// ---------------------------------------------------------------- compose a full pose
export function composeChar(spec: CharSpec, anim: Anim, f: number, dir: Dir): Buf {
  const L = look(spec); const P = pose(spec, anim, f, dir); const b = new Buf(CW, CH); const wk: WeaponKind = spec.weapon; const sh = spec.shield && wk !== "bow" && wk !== "staff"; const st = P.stage; const atk = anim === "attack";
  const roleTool = wk === "none" && L.role === "smith"; const cane = wk === "none" && L.role === "villager";
  const bob = P.bob;
  hairBack(b, L, dir, bob + (L.role === "villager" ? 1 : 0), P.hurt ? -1 : 0);
  // ----- hand targets
  const idleR: Record<Dir, [number, number]> = { d: [10, 20 + bob + P.aR], u: [21, 20 + bob + P.aR], l: [14, 20 + bob] };
  const idleL: Record<Dir, [number, number]> = { d: [21, 20 + bob + P.aL], u: [10, 20 + bob + P.aL], l: [17, 20 + bob + P.aL] };
  let hR = idleR[dir].slice() as [number, number]; let hL = idleL[dir].slice() as [number, number]; let ang = dir === "d" ? -Math.PI / 2 : dir === "u" ? -Math.PI / 2 : -Math.PI / 2 - 0.55;
  if (wk === "staff") ang = -Math.PI / 2 - (dir === "l" ? 0.1 : 0);
  if (wk === "pickaxe" || roleTool) ang = dir === "l" ? -Math.PI / 2 + 0.5 : -Math.PI / 2 + (dir === "d" ? -0.12 : 0.12);
  const sgn = dir === "u" ? -1 : 1; // u view mirrors x motion
  let slash: { cx: number; cy: number; r: number; a0: number; a1: number } | null = null; let fxStar: [number, number] | null = null; let bowPull = 0; let arrow = false; let glow = 0;
  if (atk) {
    const mx = (x: number): number => dir === "u" ? 32 - x : x; // mirror helper for d-authored coordinates
    if (wk === "sword" || wk === "pickaxe" || (wk === "none" && roleTool)) {
      const sw = wk !== "pickaxe" && !roleTool;
      if (dir === "l") { const T: [number, number, number][] = [[18, 13, -1.2], [10, 18, Math.PI + 0.12], [9, 23, Math.PI - 0.95], [14, 19, -Math.PI / 2 - 0.55]]; [hR[0], hR[1], ang] = T[st]!; if (st === 3) { hR = [14, 20 + bob]; } if (st === 1 || st === 2) { slash = { cx: hR[0], cy: hR[1], r: 11, a0: st === 1 ? -1.9 : Math.PI + 0.12, a1: st === 1 ? Math.PI + 0.12 : Math.PI - 0.95 }; } }
      else { const T: [number, number, number][] = [[9, 13, -Math.PI / 2], [13, 19, -0.12], [17, 23, 0.95], [10, 20, -Math.PI / 2]]; const [x, y, a] = T[st]!; hR = [mx(x), y]; ang = dir === "u" ? Math.PI - a : a; if (st === 3) { hR = idleR[dir].slice() as [number, number]; } if (st === 1 || st === 2) { slash = { cx: mx(x), cy: y, r: 11, a0: dir === "u" ? Math.PI - (st === 1 ? -1.9 : -0.12) : st === 1 ? -1.9 : -0.12, a1: dir === "u" ? Math.PI - (st === 1 ? -0.12 : 0.95) : st === 1 ? -0.12 : 0.95 }; } }
      if (!sw) { /* tool swings the same arc */ }
    } else if (wk === "bow") {
      bowPull = [0, 4, 0, 0][st]!; arrow = st === 1 || st === 2; const side = dir === "l"; if (side) { hL = [9, 18 + bob]; hR = st === 1 ? [15, 18 + bob] : [10, 18 + bob]; } else { hL = [dir === "d" ? 22 : 9, 17 + bob]; hR = [dir === "d" ? (st === 1 ? 14 : 10) : (st === 1 ? 17 : 21), st === 1 ? 17 + bob : 20 + bob]; }
    } else if (wk === "staff") {
      glow = st === 1 || st === 2 ? 1 : 0; const T: [number, number, number][] = [[9, 14, -Math.PI / 2], [dir === "l" ? 9 : 12, 18, dir === "l" ? -2.4 : -1.35], [dir === "l" ? 9 : 12, 18, dir === "l" ? -2.4 : -1.35], [10, 20, -Math.PI / 2]]; const [x, y, a] = T[st]!; hR = dir === "l" ? [x + 2, y] : [mx(x), y]; ang = dir === "u" ? Math.PI - a : a; if (st === 3) hR = idleR[dir].slice() as [number, number]; if (st === 2) fxStar = [dir === "l" ? 2 : dir === "d" ? 14 : 18, dir === "d" ? 27 : 8];
    } else { // punch
      const T: [number, number][] = [[9, 18], [14, 22], [15, 24], [10, 20]]; const [x, y] = T[st]!; hR = dir === "l" ? [st === 0 ? 17 : st === 3 ? 14 : 8, st === 0 ? 18 : 19 + bob] : [mx(x), y]; if (st === 2) fxStar = dir === "l" ? [4, 19] : [mx(15), 27];
    }
  }
  if (wk === "sword" && !atk && dir !== "l") hR = [dir === "d" ? 9 : 22, 20 + bob + P.aR];
  if (wk === "bow" && !atk) { hL = dir === "l" ? [9, 19 + bob] : [dir === "d" ? 22 : 9, 18 + bob]; hR = dir === "l" ? [14, 20 + bob] : idleR[dir]; }
  if (wk === "staff" && !atk) hR = dir === "d" ? [9, 20 + bob + P.aR] : dir === "u" ? [22, 20 + bob + P.aR] : [11, 19 + bob];
  if (wk === "pickaxe" && !atk) hR = dir === "d" ? [9, 20 + bob + P.aR] : dir === "u" ? [22, 20 + bob + P.aR] : [11, 19 + bob];
  if (roleTool && !atk) hR = dir === "d" ? [9, 20 + bob + P.aR] : dir === "u" ? [22, 20 + bob + P.aR] : [11, 19 + bob];
  if (cane && !atk) hR = dir === "d" ? [9, 21 + bob] : dir === "u" ? [22, 21 + bob] : [11, 21 + bob];
  if (sh && !atk) hL = dir === "d" ? [21, 19 + bob + P.aL] : dir === "u" ? [10, 19 + bob + P.aL] : [17, 19 + bob];
  if (sh && atk) hL = dir === "d" ? [21, 19 + bob] : dir === "u" ? [10, 19 + bob] : [17, 19 + bob];
  const ho = P.hurt ? -1 : 0; // lean back on hurt

  const drawWeapon = (): void => {
    const [hx, hy] = hR;
    if (wk === "sword") { sword(b, hx, hy, ang, 10); if (slash) arc(b, slash, STEEL[4]!, "#bfe8ff"); }
    else if (wk === "pickaxe" || roleTool) { if (roleTool) { hammer(b, hx, hy, ang); if (slash) arc(b, slash, "#ffd8a0", "#fff4d0"); } else { pick(b, hx, hy, ang); if (slash) arc(b, slash, STEEL[4]!, "#bfe8ff"); } }
    else if (wk === "staff") { staff(b, hx, hy, ang, glow, 17); if (fxStar) burst(b, fxStar[0], fxStar[1]); }
    else if (wk === "bow") { const fl = dir === "d" ? 1 : dir === "u" ? -1 : -1; const bx = dir === "l" ? 8 : dir === "d" ? 23 : 8; bow(b, bx, 17 + bob, dir === "d" ? -1 : dir === "u" ? 1 : 1, bowPull, arrow, dir === "l" ? -1 : 0, dir === "d" ? 1 : dir === "u" ? -1 : 0); void fl; }
    else if (cane) { b.vl(hx, hy - 8, 16, WOOD[3]!); b.vl(hx + 1, hy - 8, 16, WOOD[1]!); b.hl(hx - 1, hy - 9, 3, WOOD[4]!); b.set(hx - 2, hy - 8, WOOD[3]!); }
    else if (wk === "none" && fxStar) burst(b, fxStar[0], fxStar[1]);
  };
  const drawShield = (): void => { if (!sh) return; if (dir === "d") shield(b, 23, 15 + bob, false); else if (dir === "u") shield(b, 8, 15 + bob, true); else shield(b, 17, 15 + bob, false); };
  const drawQuiver = (): void => { if (wk === "bow" && dir !== "d") { b.rect(dir === "u" ? 17 : 19, 12 + bob, 3, 9, LEATHER[2]!).hl(dir === "u" ? 17 : 19, 12 + bob, 3, LEATHER[4]!); for (let i = 0; i < 3; i++) b.set((dir === "u" ? 17 : 19) + i, 11 + bob, i === 1 ? "#ffffff" : R.fire[1]!); } };

  if (dir === "l") {
    const farHand: [number, number] = hR;
    bodySide(b, L, P, farHand, hL, () => { drawQuiver(); }, () => { drawHeadAll(); drawWeapon(); drawShield(); });
  } else {
    drawQuiver();
    if (L.f && L.hs === 3 && dir === "d") { /* hair behind: drawn inside head */ }
    legsFB(b, L, P);
    if (dir === "u" && wk !== "none") { /* weapon behind back? keep in front for readability */ }
    if (L.outfit === "robe" || L.f && L.outfit === "civil" && false) { /* handled */ }
    if (L.f && L.hs === 3 && dir === "d") { /* back hair drawn in head */ }
    torsoFB(b, L, P, dir === "u");
    armsFB(b, L, P, dir, hR, hL);
    drawHeadAll(); drawWeapon(); drawShield();
  }
  function drawHeadAll(): void { const oy = bob + (L.role === "villager" ? 1 : 0); drawHead(b, L, P, dir, oy, ho); hat(b, L, dir, oy); }
  void sgn; void ho;
  if (P.hurt) { /* tint applied by caller */ }
  return b;
}
function arc(b: Buf, s: { cx: number; cy: number; r: number; a0: number; a1: number }, c1: string, c2: string): void {
  const n = 14; for (let i = 0; i <= n; i++) { const t = s.a0 + (s.a1 - s.a0) * (i / n); const rr = s.r + 1; b.set(s.cx + Math.cos(t) * rr, s.cy + Math.sin(t) * rr, i % 3 ? c2 : c1); if (i > 3 && i < n - 1) b.set(s.cx + Math.cos(t) * (rr + 1), s.cy + Math.sin(t) * (rr + 1), c1); }
}
function hammer(b: Buf, hx: number, hy: number, ang: number): void {
  const dx = Math.cos(ang), dy = Math.sin(ang), px = -dy, py = dx; const p = (t: number, o: number): [number, number] => [hx + dx * t + px * o, hy + dy * t + py * o];
  for (let t = -2; t <= 8; t++) { const [x, y] = p(t, 0); b.set(x, y, WOOD[3]!); const [x2, y2] = p(t, 1); b.set(x2, y2, WOOD[1]!); }
  for (let o = -2; o <= 2; o++) for (let t = 7; t <= 10; t++) { const [x, y] = p(t, o); b.set(x, y, t === 7 || o === -2 ? STEEL[4]! : t === 10 || o === 2 ? STEEL[1]! : STEEL[2]!); }
}
function burst(b: Buf, x: number, y: number): void {
  b.disc(x, y, 2.2, "#ffa8ff").disc(x, y, 1.4, "#ffffff"); for (let a = 0; a < 8; a++) { const t = a / 8 * 6.283; b.set(x + Math.cos(t) * 4, y + Math.sin(t) * 4, a & 1 ? "#d070ff" : "#a0e0ff"); b.set(x + Math.cos(t) * 3, y + Math.sin(t) * 3, "#ffffff"); }
}

// ---------------------------------------------------------------- public: animation wrapper (hurt, death transforms)
function shear(src: Buf, k: number, pivotY = 28): Buf { const o = new Buf(src.w, src.h); for (let y = 0; y < src.h; y++) { const dx = Math.round(Math.max(0, pivotY - y) * k); for (let x = 0; x < src.w; x++) { const v = src.d[y * src.w + x]!; if (v && x + dx < src.w) o.d[y * src.w + x + dx] = v; } } return o; }
function squash(src: Buf, y0: number, n: number): Buf { const o = new Buf(src.w, src.h); for (let y = 0; y < src.h; y++) { const sy = y < n ? -1 : y < y0 + n ? y - n : y; if (sy < 0 || sy >= src.h) continue; o.d.set(src.d.subarray(sy * src.w, sy * src.w + src.w), y * src.w); } return o; }
function lie(src: Buf): Buf {
  const r = new Buf(src.h, src.w); for (let y = 0; y < src.h; y++) for (let x = 0; x < src.w; x++) { const v = src.d[y * src.w + x]!; if (v) r.d[x * r.w + (src.h - 1 - y)] = v; }
  let maxY = 0, minX = 99, maxX = 0; for (let y = 0; y < r.h; y++) for (let x = 0; x < r.w; x++) if (r.d[y * r.w + x]) { maxY = Math.max(maxY, y); minX = Math.min(minX, x); maxX = Math.max(maxX, x); }
  const o = new Buf(CW, CH); const dy = 28 - maxY; const dx = 15 - ((minX + maxX) >> 1); for (let y = 0; y < r.h; y++) for (let x = 0; x < r.w; x++) { const v = r.d[y * r.w + x]!; if (v && y + dy >= 0 && x + dx >= 0 && x + dx < CW) o.d[(y + dy) * CW + x + dx] = v; } return o;
}
export function character(spec: CharSpec, anim: Anim, frame: number, dir: Dir): Sprite {
  let b: Buf;
  if (anim === "death") {
    const base = composeChar({ ...spec }, "hurt", 1, dir); const idle = composeChar({ ...spec }, "idle", 0, dir);
    if (frame === 0) { b = shear(base, 0.16); b.tint("#ff5050", 0.25); }
    else if (frame === 1) { b = shear(squash(base, 22, 3), 0.3); b.tint("#ff5050", 0.12); }
    else if (frame === 2) { b = shear(squash(base, 21, 6), 0.55); b.tint("#8a5a8a", 0.12); }
    else { b = lie(idle); b.tint("#6a5a8a", 0.12); }
  } else {
    b = composeChar(spec, anim, frame, dir);
    if (anim === "hurt") { b.tint(frame === 0 ? "#ffffff" : "#ff4040", frame === 0 ? 0.65 : 0.35); }
  }
  selout(b, 0.6, undefined, false);
  return { c: b.toCanvas(), ax: AX, ay: AY };
}
export const _h = (): number => H(2, 1) + 0 * mixC(1, 2, 0) + 0 * toHex(1).length;
