/**
 * Style D characters: a small 3D joint rig (body space x=right, y=up(-), z=forward) projected into the three painted views (d/u/l),
 * with two-bone IK for legs and arms, depth-sorted lit parts, and animation designed per phase (anticipation, follow-through, squash/stretch).
 */
import type { Anim, CharSpec, Dir } from "../types.ts";
import type { Sprite } from "../kit.ts";
import { Buf, type RL, ball, capsule, lamb, lt, pick, h2, C, mixC, SHADOW, type Ramp } from "./d-kit.ts";
import { R, SKIN, HAIR, CLOTH, LINEN, DARKCLOTH } from "./d-pal.ts";
import { mkRamp } from "./d-kit.ts";

export const CW = 44, CH = 48, AX = 22, AY = 45;
type V3 = [number, number, number];
const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]]; const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const mul = (a: V3, k: number): V3 => [a[0] * k, a[1] * k, a[2] * k]; const dot = (a: V3, b: V3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const len = (a: V3): number => Math.hypot(a[0], a[1], a[2]); const nrm = (a: V3): V3 => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
function ik(root: V3, tgt: V3, l1: number, l2: number, bend: V3): { mid: V3; end: V3 } {
  let d = sub(tgt, root); let L = len(d); const mx = l1 + l2 - 0.05; if (L > mx) { d = mul(nrm(d), mx); L = mx; tgt = add(root, d); } if (L < 0.5) L = 0.5;
  const dir = nrm(d); const a = (l1 * l1 - l2 * l2 + L * L) / (2 * L); const h = Math.sqrt(Math.max(0, l1 * l1 - a * a)); const pb = nrm(sub(bend, mul(dir, dot(bend, dir))));
  return { mid: add(add(root, mul(dir, a)), mul(pb, h)), end: tgt };
}
const LEATHER = R.leather, ARM = mkRamp(["#1c2038", "#343c5c", "#5a6888", "#8898b4", "#c4d0e0"]), STEEL = R.steel, WOOD = R.wood, BRASS = R.brass;
const TROU = [mkRamp(["#2a1c28", "#46323a", "#6e4e48", "#98745a"]), mkRamp(["#1e2234", "#343e58", "#566280", "#7e8aa6"]), DARKCLOTH];
const dimCache = new WeakMap<RL, RL>();
const dim = (Rm: RL): RL => { let r = dimCache.get(Rm); if (!r) { r = Rm.map((c) => mixC(c, SHADOW, 0.35)); dimCache.set(Rm, r); } return r; };

interface Look { top: Ramp; sleeve: Ramp; trou: Ramp; boot: Ramp; belt: Ramp; apron: Ramp | null; hat: "none" | "helm" | "hood" | "cap" | "kerch" | "feather"; beard: "none" | "short" | "long"; heavy: boolean; robe: boolean; skirt: "none" | "short" | "long"; tabard: Ramp | null; rolled: boolean; bald: boolean; stoop: number; female: boolean; light: boolean }
function lookOf(s: CharSpec): Look {
  const cl = CLOTH[s.accent % 6]!; const f = s.sex === "f";
  const L: Look = { top: cl, sleeve: cl, trou: TROU[s.accent % 2]!, boot: LEATHER, belt: LEATHER, apron: null, hat: "none", beard: "none", heavy: false, robe: false, skirt: f ? "long" : "none", tabard: null, rolled: false, bald: false, stoop: 0, female: f, light: false };
  if (s.outfit === "light") { L.top = LEATHER; L.sleeve = LINEN; L.skirt = f ? "short" : "none"; L.light = true; L.trou = TROU[2]!; L.boot = R.bark; }
  if (s.outfit === "heavy") { L.top = ARM; L.sleeve = ARM; L.heavy = true; L.hat = "helm"; L.trou = TROU[1]!; L.boot = ARM; L.skirt = f ? "short" : "none"; L.tabard = cl; L.belt = LEATHER; }
  if (s.outfit === "robe") { L.robe = true; L.skirt = "none"; L.sleeve = cl; L.trou = cl; }
  if (s.outfit === "civil" && f) { L.skirt = "long"; L.boot = R.bark; L.light = false; }
  switch (s.role) {
    case "merchant": L.hat = "feather"; L.apron = null; L.top = CLOTH[s.accent % 6]!; L.sleeve = LINEN; L.belt = LEATHER; break;
    case "smith": L.top = R.bark.length ? LINEN : LINEN; L.sleeve = LINEN; L.apron = LEATHER; L.rolled = true; L.beard = "short"; L.trou = TROU[2]!; L.boot = R.bark; break;
    case "guard": L.hat = "helm"; L.heavy = true; L.top = ARM; L.sleeve = ARM; L.tabard = CLOTH[5]!; L.boot = ARM; L.trou = TROU[1]!; L.skirt = "none"; break;
    case "cook": L.apron = LINEN; L.hat = "kerch"; L.top = CLOTH[s.accent % 6]!; L.sleeve = CLOTH[s.accent % 6]!; L.rolled = false; break;
    case "villager": L.beard = "long"; L.stoop = 1.6; L.bald = true; L.robe = true; L.top = R.bark; L.sleeve = R.bark; L.skirt = "none"; break;
    case "footpad": L.hat = "hood"; L.top = DARKCLOTH; L.sleeve = DARKCLOTH; L.trou = DARKCLOTH; L.boot = R.bark; L.belt = LEATHER; break;
  }
  return L;
}

interface Pose { pelvis: V3; neck: V3; head: V3; fl: V3; fr: V3; hl: V3; hr: V3; wdir: V3; wlen: number; eyes: "open" | "closed" | "angry" | "hurt"; mouth: 0 | 1 | 2; rot: number; tx: number; ty: number; flash: number; sway: number; draw: number; orb: number; sx: number }
const PEL = -15.2, SH = 25, SHW = 4.5;
function poseOf(spec: CharSpec, look: Look, anim: Anim, f: number): Pose {
  const wep = spec.weapon; const stoop = look.stoop;
  const P: Pose = { pelvis: [0, PEL, 0], neck: [0, -SH - 1, 0.4 + stoop], head: [0, -31.3, 0.6 + stoop * 1.4], fl: [-2.4, -1.2, 0], fr: [2.4, -1.2, 0], hl: [-5, -14.6, 0.4], hr: [5, -14.6, 0.4], wdir: [-0.15, -1, 0.35], wlen: 1, eyes: "open", mouth: 0, rot: 0, tx: 0, ty: 0, flash: 0, sway: 0, draw: 0, orb: 0, sx: 1 };
  const base = (): void => { if (wep === "sword" || wep === "pickaxe") { P.hr = [4.6, -19, 3.4]; P.wdir = wep === "sword" ? [0.05, -1, 0.5] : [0.1, -0.9, 0.8]; } if (wep === "staff") { P.hr = [4.6, -18.5, 3]; P.wdir = [0, -1, -0.05]; } if (wep === "bow") { P.hl = [-4, -21, 6]; P.hr = [3, -22, 2.5]; P.wdir = [0, -1, 0]; } if (look.stoop) { P.hl[2] += 1; P.hr[2] += 1; } if (spec.shield) { P.hl = [-5.2, -19.5, 3.4]; } };
  if (anim === "idle") {
    const br = Math.sin((f / 4) * Math.PI * 2); P.pelvis[1] += br * 0.35; P.neck[1] += br * 0.7; P.head[1] += br * 0.7; P.hl[1] += br * 0.4; P.hr[1] += br * 0.4; P.hl[0] -= br * 0.3; P.hr[0] += br * 0.3; P.sway = br;
    if (f === 3) P.eyes = "closed"; base(); if (wep === "staff") P.orb = f % 2; P.head[0] += f === 1 ? 0.3 : f === 3 ? -0.3 : 0; return P;
  }
  if (anim === "walk") {
    const ph = (f / 6) * Math.PI * 2; const A = 5.4; const lift = (x: number): number => Math.max(0, Math.cos(x)) * 3.4;
    P.fl = [-2.4, -1.2 - lift(ph), A * Math.sin(ph)]; P.fr = [2.4, -1.2 - lift(ph + Math.PI), A * Math.sin(ph + Math.PI)];
    P.pelvis[1] += -Math.abs(Math.cos(ph)) * 1.0 + 0.9; P.pelvis[2] += 0.4; P.neck = [0, -SH - 1 + (P.pelvis[1] - PEL), 1.1 + stoop]; P.head = [Math.sin(ph) * 0.2, -31.3 + (P.pelvis[1] - PEL) * 0.8 + Math.abs(Math.cos(ph - 0.7)) * -0.3, 1.5 + stoop * 1.4];
    const sw = 4.4; P.hl = [-5, -14.6 + Math.abs(Math.sin(ph)) * 0.0 - 0.6, -sw * Math.sin(ph) + 0.4]; P.hr = [5, -14.6 - 0.6, sw * Math.sin(ph) + 0.4]; P.sway = Math.sin(ph - 0.9) * 1.4;
    if (wep === "sword" || wep === "pickaxe") { P.hr = [4.6, -18, 3.4 + Math.sin(ph) * 1.0]; P.wdir = [0.05, -1, 0.45]; } else if (wep === "staff") { P.hr = [4.6, -18, 3.2 + Math.sin(ph) * 1.4]; P.wdir = [0, -1, -0.05]; } else if (wep === "bow") { P.hl = [-4.4, -17, 5 + Math.sin(ph) * 1.2]; P.hr = [5, -14.6, -sw * 0.8 * Math.sin(ph)]; P.wdir = [0, -1, 0.1]; }
    if (spec.shield) P.hl = [-5.2, -19, 3.4 + Math.sin(ph) * 0.8]; return P;
  }
  if (anim === "attack") {
    base(); const k = f; P.eyes = k === 1 || k === 2 ? "angry" : "open"; P.mouth = k === 1 ? 1 : 0;
    const stance = (crouch: number, lunge: number): void => { P.pelvis = [0, PEL + crouch, lunge * 0.4]; P.fl = [-2.6, -1.2, -2.5 + lunge * 0.3]; P.fr = [2.6, -1.2 - (lunge > 2 ? 0.8 : 0), 2.5 + lunge * 1.2]; P.neck = [0, -SH - 1 + crouch, 0.4 + lunge * 0.7]; P.head = [0, -31.3 + crouch, 0.6 + lunge * 0.9]; };
    if (wep === "sword" || wep === "pickaxe" || wep === "none") {
      const pk = wep === "pickaxe";
      if (k === 0) { stance(2.6, -1.5); P.hr = [4.2, -30, -2.8]; P.wdir = pk ? [0.1, -0.8, -0.9] : [0.2, -0.9, -0.7]; P.hl = [-4.8, -19, 2.2]; P.sx = 0.92; }
      else if (k === 1) { stance(0.5, 2.4); P.hr = [3.4, -24, 6.4]; P.wdir = pk ? [0.05, 0.4, 1] : [0, -0.1, 1]; P.hl = [-5, -17, -1.6]; P.sx = 1.04; }
      else if (k === 2) { stance(1.4, 3.8); P.hr = [2.6, -17.5, 8.4]; P.wdir = pk ? [0, 0.8, 0.9] : [0, 0.45, 1]; P.hl = [-5.4, -15, -2.6]; P.sx = 1.06; }
      else { stance(0.8, 1.2); P.hr = [4.4, -20, 4.8]; P.wdir = pk ? [0.1, -0.5, 1] : [0.05, -0.6, 0.85]; }
      if (wep === "none") { P.wdir = [0, -1, 0]; if (k === 1) P.hr = [1.2, -24.5, 8]; if (k === 2) P.hr = [0.6, -22, 9]; }
      if (spec.shield) P.hl = [-5.2, -19.5, 3.8 + (k === 1 ? 1 : 0)];
    } else if (wep === "bow") {
      P.hl = [-3.4, -23, 7.4]; const draw = [0.4, 1, 1, 0][k]!; P.draw = draw; P.hr = [2.4, -23, 7.4 - draw * 6.8 + (k === 3 ? 1.4 : 0)]; stance(0.8 + (k === 0 ? 0.6 : 0), 0.4); P.fl = [-2.6, -1.2, -2]; P.fr = [2.6, -1.2, 2.2]; P.wdir = [0, -1, 0]; P.eyes = k === 3 ? "open" : "angry";
    } else {
      const up = [0, 1, 1, 0.3][k]!; stance(k === 0 ? 1.6 : 0.2, k === 2 ? 1.6 : 0); P.hr = [3.6, -22 - up * 6 + (k === 2 ? 5 : 0), 3.2 + (k === 2 ? 3 : 0)]; P.hl = [-4, -24 - up * 1.5, 3.5 + (k >= 1 ? 2 : 0)]; P.wdir = k === 2 ? [0, -0.7, 0.7] : [0, -1, 0.1]; P.orb = k === 2 ? 3 : k === 1 ? 2 : 1;
    }
    return P;
  }
  if (anim === "hurt") {
    base(); const k = f; const rec = k === 0 ? 1 : 0.45; P.eyes = k === 0 ? "hurt" : "open"; P.mouth = k === 0 ? 2 : 0; P.flash = k === 0 ? 0.5 : 0;
    P.pelvis = [0, PEL + 0.8 * rec, -1.5 * rec]; P.neck = [0, -SH - 1 + 0.8 * rec, -2.6 * rec]; P.head = [0, -31.3 + 0.8 * rec + (k === 0 ? 0.5 : 0), -3.6 * rec]; P.fl = [-2.6, -1.2, -3 * rec]; P.fr = [2.6, -1.2, 2.2 * rec]; P.hl[2] -= 1.4 * rec; P.hr[2] -= 1.8 * rec; P.hl[1] -= 2 * rec; P.hr[1] -= 3 * rec; P.hl[0] -= 1.2 * rec; P.hr[0] += 1.2 * rec; if (wep === "sword" || wep === "pickaxe") P.wdir = [0.3, -0.9, 0.1]; return P;
  }
  // death: 5 frames, stagger -> buckle -> topple -> lie -> settle
  base(); const k = f; P.eyes = k === 0 ? "hurt" : "closed"; P.mouth = k < 2 ? 2 : 0; P.flash = k === 0 ? 0.35 : 0;
  const ang = [0.12, 0.45, 0.95, 1.4, 1.5708][k]!; P.rot = ang; const crouch = [1.2, 2.6, 1.0, 0, 0][k]!; P.pelvis = [0, PEL + crouch, -1.2 * Math.min(k, 2)]; P.neck = [0, -SH - 1 + crouch, -2.2 - k * 0.4]; P.head = [0, -31.3 + crouch, -3 - k * 0.5];
  P.fl = [-2.6, -1.2, -1 - k * 0.6]; P.fr = [2.6, -1.2, 2.4 - k * 0.3]; P.hl = [-6 - k * 1.2, -17 - k * 1.5, 0.6 - k]; P.hr = [6 + k * 1.2, -17 - k * 2, 0.6 - k * 0.5]; P.wdir = [0.5, -0.4, 0.6]; if (wep === "sword" || wep === "pickaxe") { P.hr = [6, -15, 2 - k * 0.6]; P.wdir = [0.8, -0.2, 0.4 + k * 0.1]; }
  if (spec.shield) P.hl = [-6, -17, 2]; P.ty = -3.5 * Math.sin(ang); P.tx = -Math.sin(ang) * 15; P.sway = 0; return P;
}

type View = Dir;
function projector(view: View, rot: number, tx: number, ty: number): (p: V3) => [number, number] {
  const c = Math.cos(rot), s = Math.sin(rot);
  return (p) => { let sx: number, sy: number; if (view === "d") { sx = -p[0]; sy = p[1] + p[2] * 0.34; } else if (view === "u") { sx = p[0]; sy = p[1] - p[2] * 0.34; } else { sx = -p[2] + p[0] * 0.16; sy = p[1] - p[0] * 0.2; } return [AX + tx + sx * c - sy * s, AY + ty + sx * s + sy * c]; };
}
const depthOf = (view: View, p: V3): number => (view === "d" ? p[2] : view === "u" ? -p[2] : -p[0]);

type Wfn = (t: number) => number;
function ribbon(b: Buf, p0: [number, number], p1: [number, number], w: Wfn, Rm: RL, o: { bias?: number; tex?: (x: number, y: number, s: number, t: number) => number; hem?: (s: number, t: number) => number } = {}): void {
  const ax = p1[0] - p0[0], ay = p1[1] - p0[1]; const L = Math.hypot(ax, ay) || 1; const ux = ax / L, uy = ay / L; const vx = -uy, vy = ux; const n = Rm.length; let wm = 0; for (let i = 0; i <= 10; i++) wm = Math.max(wm, w(i / 10));
  const pad = Math.ceil(wm) + 2; const x0 = Math.floor(Math.min(p0[0], p1[0]) - pad), x1 = Math.ceil(Math.max(p0[0], p1[0]) + pad), y0 = Math.floor(Math.min(p0[1], p1[1]) - pad), y1 = Math.ceil(Math.max(p0[1], p1[1]) + pad);
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const dx = x - p0[0], dy = y - p0[1]; let t = (dx * ux + dy * uy) / L; const s = dx * vx + dy * vy; if (t < 0 || t > 1) continue; const ww = w(t); if (o.hem && t > 0.9) { const hh = o.hem(s, t); if (t > 1 - hh) continue; }
    if (Math.abs(s) > ww) continue; const nx = Math.max(-1, Math.min(1, s / (ww + 0.4))); const l = lamb(nx * 0.85, -0.3); let c = pick(Rm, lt(l, n, o.bias ?? 0) + (o.tex ? o.tex(x, y, s, t) : 0), x, y);
    if (nx < -0.82) c = Rm[n - 2]!; else if (nx > 0.84) c = Rm[0]!; b.set(x, y, c);
  }
}

export function character(spec: CharSpec, anim: Anim, frame: number, view: Dir): Sprite {
  const L = lookOf(spec); const P = poseOf(spec, L, anim, frame); const b = new Buf(CW, CH); const pr = projector(view, P.rot, P.tx, P.ty); const skin = SKIN[spec.skin % 6]!; const hairR = HAIR[spec.hair % 8]!;
  const fem = L.female; const shW = fem ? 3.7 : SHW; const parts: { d: number; f: () => void }[] = []; const push = (d: number, f: () => void): void => { parts.push({ d, f }); };
  const hipX = fem ? 2.5 : 2.2; const sc = (c: V3): [number, number] => pr(c);
  const ps = P.pelvis, nk = P.neck;
  const shL: V3 = [-shW, nk[1] + 1.4, nk[2] * 0.8 + P.pelvis[2] * 0.2], shR: V3 = [shW, nk[1] + 1.4, nk[2] * 0.8 + P.pelvis[2] * 0.2];
  if (view === "l") { shL[0] = -1.2; shR[0] = 1.2; }
  const hpL: V3 = [-hipX, ps[1], ps[2]], hpR: V3 = [hipX, ps[1], ps[2]]; if (view === "l") { hpL[0] = -1.1; hpR[0] = 1.1; }
  const legL = ik(hpL, [P.fl[0] * (view === "l" ? 0.4 : 1), P.fl[1], P.fl[2]], 7.3, 7.7, [0, 0, 1]), legR = ik(hpR, [P.fr[0] * (view === "l" ? 0.4 : 1), P.fr[1], P.fr[2]], 7.3, 7.7, [0, 0, 1]);
  const armL = ik(shL, P.hl, 5.4, 5.6, [-0.5, 0.3, -0.8]), armR = ik(shR, P.hr, 5.4, 5.6, [0.5, 0.3, -0.8]);
  const dimIf = (far: boolean, Rm: RL): RL => (far ? dim(Rm) : Rm);
  const farL = view === "l" ? false : false; void farL;
  // ---- legs
  const drawLeg = (leg: { mid: V3; end: V3 }, hip: V3, side: -1 | 1): void => {
    const far = view === "l" && side > 0; const trou = dimIf(far, L.robe && !L.heavy ? L.trou : L.trou); const boot = dimIf(far, L.boot);
    const h = sc(hip), k = sc(leg.mid), a = sc(leg.end); const toe3: V3 = add(leg.end, [0, 0.6, 3.1]); const toe = sc(toe3); const heel = sc(add(leg.end, [0, 0.5, -1.1]));
    const dp = depthOf(view, leg.end) - 1 + (view === "l" ? -side * 0.01 : 0);
    push(view === "l" ? depthOf(view, hip) - 3 : dp, () => {
      if (!(L.skirt === "long" && !L.heavy && fem && false)) { capsule(b, h[0], h[1], k[0], k[1], 2.2, trou, { r1: 1.9, bias: far ? -0.3 : 0 }); }
      // shin: trousers into boot
      const bt = [k[0] + (a[0] - k[0]) * 0.5, k[1] + (a[1] - k[1]) * 0.5] as [number, number];
      capsule(b, k[0], k[1], bt[0], bt[1], 1.9, L.heavy ? ARM : trou, { r1: 1.8 }); capsule(b, bt[0], bt[1], a[0], a[1], 2.0, boot, { r1: 1.9 });
      capsule(b, a[0], a[1], toe[0], toe[1], 1.75, boot, { r1: 1.6 }); void heel; if (view === "d") b.set(toe[0], toe[1] + 1, boot[0]!); b.set(bt[0] - 1, bt[1], boot[boot.length - 1]!);
      if (L.heavy) { b.set(k[0] - 1, k[1], ARM[4]!); b.set(k[0], k[1] + 1, ARM[4]!); }
    });
  };
  drawLeg(legL, hpL, -1); drawLeg(legR, hpR, 1);
  // ---- skirt / robe / tabard / apron hem
  const pel = sc(ps), nec = sc(nk);
  const hemSway = P.sway * 0.5;
  const longHem = (len2: number, wTop: number, wBot: number, Rm: RL, dpth = 9, hemPattern = true): void => {
    push(dpth, () => {
      const p1: [number, number] = [pel[0] + hemSway, pel[1] + len2]; ribbon(b, [pel[0], pel[1] - 2], p1, (t) => wTop + (wBot - wTop) * t, Rm, { tex: (x, y, s) => Math.sin(s * 1.7 + 1 + hemSway * 0.5) * 0.45 + (h2(x, y >> 2, 1) - 0.5) * 0.25, ...(hemPattern ? { hem: (s: number) => ((Math.abs(Math.round(s)) + (view === "l" ? 1 : 0)) % 3 === 0 ? 0.08 : 0.0) } : {}) });
      const hy = p1[1]; for (let x = Math.round(pel[0] + hemSway - wBot); x <= Math.round(pel[0] + hemSway + wBot); x++) if (b.has(x, hy - 1) && !b.has(x, hy)) b.set(x, hy - 1, Rm[0]!);
    });
  };
  if (L.robe) { longHem(P.pelvis[1] < -10 ? 13.5 : 11, fem ? 4 : 4.4, fem ? 6.2 : 6, L.top, 9); }
  else if (L.skirt === "long") longHem(10, 3.8, 6.4, L.top, 9);
  else if (L.skirt === "short") longHem(5.4, 3.8, 5.2, L.heavy ? L.tabard! : L.top, 9);
  else if (L.tabard) push(9, () => { const p1: [number, number] = [pel[0] + hemSway * 0.5, pel[1] + 8]; if (view !== "l") ribbon(b, [pel[0], pel[1] - 1], p1, () => 2.6, L.tabard!, { tex: (_x, _y, s) => Math.sin(s * 1.5) * 0.3 }); else ribbon(b, [pel[0] - 1.6, pel[1] - 1], [p1[0] - 1.6, p1[1]], () => 1.4, L.tabard!); });
  if (L.apron && (L.apron !== LINEN || spec.role === "cook" || spec.role === "smith")) push(view === "u" ? -8 : 9.5, () => {
    if (view === "u") { b.line(nec[0] - 3, nec[1] + 1, pel[0] - 3, pel[1] - 1, L.apron![1]!); b.line(nec[0] + 3, nec[1] + 1, pel[0] + 3, pel[1] - 1, L.apron![1]!); return; }
    const top: [number, number] = [pel[0] + (nec[0] - pel[0]) * 0.8, pel[1] + (nec[1] - pel[1]) * 0.8]; const p1: [number, number] = [pel[0] + hemSway * 0.5, pel[1] + 9.5]; const aw = view === "l" ? 1.6 : 3.3;
    ribbon(b, view === "l" ? [top[0] - 1.8, top[1]] : top, view === "l" ? [p1[0] - 1.8, p1[1]] : p1, (t) => aw + t * 0.6, L.apron!, { tex: (_x, _y, s) => (Math.abs(s) < 0.6 ? -0.5 : 0) });
    if (view === "d") { b.line(nec[0] - 3, nec[1] + 1, top[0] - 3, top[1], L.apron![2]!); b.line(nec[0] + 3, nec[1] + 1, top[0] + 3, top[1], L.apron![2]!); b.set(pel[0] + 2, pel[1] + 3, L.apron![0]!); b.set(pel[0] - 2, pel[1] + 5, L.apron![4]!); }
  });
  // ---- torso
  const torsoD = 0;
  push(torsoD, () => {
    const side = view === "l"; const base = side ? 3.0 : (fem ? 3.3 : 3.7); const wfn: Wfn = fem ? (t) => (side ? 2.4 + t * 0.8 : 3.6 - t * 1.0 * Math.min(1, t * 3) + (t > 0.65 ? (t - 0.65) * 3.5 : 0) - (t < 0.4 ? t * 1.2 : 0)) : (t) => (side ? 2.9 + Math.sin(t * 3) * 0.3 : base - t * 0.5 + (t > 0.5 ? (t - 0.5) * (L.heavy ? 5.6 : 3.6) : 0));
    const p0: [number, number] = [pel[0], pel[1] + 1.6]; const t0 = L.heavy ? ARM : L.top;
    ribbon(b, p0, [nec[0], nec[1] + 1.4], wfn, t0, { tex: (x, y, s, t) => { let o = 0; if (!L.heavy) o += Math.sin(s * 1.6 + t * 2.4 + P.sway * 0.4) * 0.32; if (L.light && !L.female) o += 0; if (spec.role === "villager") o += (h2(x, y >> 1, 2) - 0.5) * 0.4; return o; } });
    if (L.heavy) { const c: [number, number] = [(p0[0] + nec[0]) / 2, (p0[1] + nec[1]) / 2 + 1]; if (view === "d") { b.vline(c[0], c[1] - 3, 7, ARM[0]!); b.hline(c[0] - 2, c[1] - 2, 5, ARM[4]!); b.set(c[0] - 3, c[1] - 1, ARM[4]!); b.set(c[0] + 3, c[1] + 1, ARM[1]!); } else if (view === "l") { b.vline(c[0] - 1, c[1] - 3, 7, ARM[1]!); b.hline(c[0] - 3, c[1] - 2, 3, ARM[4]!); } else b.hline(c[0] - 3, c[1] - 1, 7, ARM[1]!); if (L.tabard && view !== "u") { ribbon(b, [pel[0], pel[1] + 1], [pel[0] + (nec[0] - pel[0]) * 0.75, pel[1] + (nec[1] - pel[1]) * 0.75], () => (view === "l" ? 1.3 : 2.2), L.tabard, {}); } }
    if (L.light && view === "d") { const c: [number, number] = [(p0[0] + nec[0]) / 2, (p0[1] + nec[1]) / 2]; b.line(c[0] - 3, c[1] - 4, c[0] + 3, c[1] + 3, LEATHER[0]!); b.line(c[0] - 3, c[1] - 5, c[0] + 3, c[1] + 2, LEATHER[3]!); b.set(c[0] + 1, c[1], BRASS[3]!); }
    if (view === "d" && !L.heavy) { const vx = nec[0], vy = nec[1] + 1; b.set(vx, vy + 1, skin[1]!); b.set(vx - 1, vy, skin[2]!); b.set(vx + 1, vy, skin[2]!); b.set(vx, vy + 2, skin[1]!); if (spec.role === "villager") { b.set(vx, vy + 3, R.bark[0]!); } if (fem && !L.robe) { b.set(vx - 1, vy + 4, L.top[3]!); b.set(vx + 1, vy + 4, L.top[0]!); } }
    // belt
    const bt = (L.robe && spec.role !== "villager") || spec.role === "villager" ? 0.5 : 0.14; const bp: [number, number] = [pel[0] + (nec[0] - pel[0]) * bt, pel[1] + (nec[1] - pel[1]) * bt + 1];
    const bw = side ? 3 : (fem ? 3.0 : 3.7); for (let x = Math.round(bp[0] - bw); x <= Math.round(bp[0] + bw); x++) { const nx = (x - bp[0]) / bw; b.set(x, bp[1], nx < -0.7 ? L.belt[3]! : L.belt[2]!); b.set(x, bp[1] + 1, nx > 0.7 ? L.belt[0]! : L.belt[1]!); }
    if (view === "d") { b.set(bp[0], bp[1], BRASS[4]!); b.set(bp[0] + 1, bp[1], BRASS[2]!); b.set(bp[0], bp[1] + 1, BRASS[2]!); }
    if (spec.role === "merchant" && view !== "u") { ball(b, bp[0] + (view === "l" ? -1 : 4), bp[1] + 2, 1.8, 2, LEATHER, {}); b.set(bp[0] + (view === "l" ? -1 : 4), bp[1], BRASS[3]!); }
    if (spec.role === "smith" && view === "d") { capsule(b, bp[0] - 5, bp[1] + 2, bp[0] - 5, bp[1] + 6, 0.9, WOOD); b.rect(bp[0] - 7, bp[1] + 6, 4, 2, ARM[2]!); b.set(bp[0] - 7, bp[1] + 6, ARM[4]!); }
    // neck
    ball(b, nec[0], nec[1] - 0.5, 1.7, 1.9, skin, { rim: false });
  });
  // ---- arms
  const drawArm = (arm: { mid: V3; end: V3 }, sh: V3, side: -1 | 1): void => {
    const far = view === "l" && side > 0; const sl = dimIf(far, L.sleeve); const sk = dimIf(far, skin); const s0 = sc(sh), e = sc(arm.mid), hnd = sc(arm.end);
    push(view === "l" ? depthOf(view, sh) + (far ? -4 : 4) : depthOf(view, arm.end) - 0.2 - (view === "u" ? 0 : 0.0), () => {
      capsule(b, s0[0], s0[1], e[0], e[1], 1.95, sl, { r1: 1.7, bias: far ? -0.3 : 0 });
      const fa = L.rolled || (L.light && !L.heavy) ? (L.light && !L.rolled ? LEATHER : sk) : sl; capsule(b, e[0], e[1], hnd[0], hnd[1], 1.65, L.rolled && L.sleeve ? sk : fa, { r1: 1.45 });
      if (L.heavy) { ball(b, s0[0] + (side < 0 ? -0.5 : 0.5), s0[1], 2.7, 2.4, ARM, {}); capsule(b, e[0], e[1], hnd[0], hnd[1], 1.75, ARM, { r1: 1.6 }); }
      ball(b, hnd[0], hnd[1] + 0.4, 1.55, 1.6, L.heavy ? ARM : sk, { rim: false });
      if (spec.role === "guard" || L.heavy) b.set(hnd[0] - 1, hnd[1], ARM[4]!);
    });
  };
  // shoulders hold the joint at body width; side view fakes near/far
  drawArm(armL, shL, -1); drawArm(armR, shR, 1);
  // ---- head
  const hc = sc(P.head); const headPush = view === "u" ? 8 : 8;
  push(headPush, () => paintHead(b, hc[0], hc[1], view, spec, L, P, skin, hairR));
  // long hair mass in front of / behind torso
  if ((spec.hairStyle === 3 || spec.hairStyle === 2) && L.hat !== "helm" && L.hat !== "hood" && L.hat !== "kerch") push(view === "u" ? 10 : -6, () => { if (spec.hairStyle === 2 && !fem) return; const wob = P.sway * 0.4; const top: [number, number] = [hc[0], hc[1] + 1.5]; if (view === "u") { ribbon(b, [top[0], top[1] + 1], [top[0] + wob, top[1] + 14], (t) => 3.8 - t * 0.9, hairR, { tex: (_x, _y, s) => Math.sin(s * 2) * 0.4 }); } else if (view === "l") { ribbon(b, [top[0] + 2.5, top[1]], [top[0] + 3.4 + wob, top[1] + (spec.hairStyle === 3 ? 13 : 5)], (t) => 2.4 - t * 0.9, hairR, { tex: (_x, _y, s) => Math.sin(s * 2) * 0.4 }); } else if (spec.hairStyle === 3) { ribbon(b, [top[0] - 3.9, top[1] - 0.5], [top[0] - 3.7 + wob * 0.3, top[1] + 9], (t) => 1.6 - t * 0.5, hairR, {}); ribbon(b, [top[0] + 3.9, top[1] - 0.5], [top[0] + 3.7 + wob * 0.3, top[1] + 9], (t) => 1.6 - t * 0.5, hairR, {}); } });
  // ---- held items
  paintHeld(b, parts, push, spec, L, P, view, pr, armL.end, armR.end);
  parts.sort((a, c) => a.d - c.d); for (const p of parts) p.f();
  if (P.flash > 0) b.flash(C("#fff4f0"), P.flash);
  return { c: b.toCanvas(), ax: AX, ay: AY };
}

function paintHead(b: Buf, cx: number, cy: number, view: View, spec: CharSpec, L: Look, P: Pose, skin: Ramp, hair: Ramp): void {
  const fem = L.female; const rx = fem ? 3.7 : 3.9, ry = 4.3; const side = view === "l"; const back = view === "u"; const style = spec.hairStyle % 4;
  const hx = side ? cx + 0.3 : cx; const hood = L.hat === "hood", helm = L.hat === "helm";
  // hair mass (behind face)
  if (!L.bald || back || side) {
    if (!helm && !hood) {
      const sty = L.bald ? 0 : style; const volume = sty === 1 ? 0.7 : 0.4; if (!L.bald) ball(b, hx + (side ? 0.8 : 0), cy - 0.6, rx + volume, ry + 0.35, hair, { rough: 0.05, seed: 3 });
      else { ball(b, hx + (side ? 1.4 : 0), cy + 0.6, rx - 0.1, ry - 1.2, hair, { clipTop: Math.round(cy + 0.5) }); b.set(hx - rx - 0.5, cy + 0.2, hair[2]!); }
      if (sty === 2 && !L.bald) { ball(b, hx + (side ? 3.2 : 0), cy - ry - 0.6, 2.1, 1.9, hair, {}); b.set(hx + (side ? 3 : 0), cy - ry - 1, hair[3]!); } if (sty === 3 && !L.bald && side) ball(b, hx + 3.2, cy + 1.4, 1.7, 3.2, hair, {});
      if (sty === 3 && fem && back) b.rect(hx - 1, cy + 3, 2, 1, hair[1]!);
    }
  }
  // face / skull
  const lit = (x: number, y: number, nx: number, ny: number, Rm: RL, bias = 0): number => pick(Rm, lt(lamb(nx, ny), Rm.length, bias), x, y);
  if (!back) {
    const fxr = side ? 3.1 : rx - 0.35, fyr = ry - 0.55; const fcx = side ? cx - 0.5 : cx, fcy = cy + 0.5;
    for (let y = Math.floor(fcy - fyr - 1); y <= Math.ceil(fcy + fyr + 1); y++) for (let x = Math.floor(fcx - fxr - 1); x <= Math.ceil(fcx + fxr + 1); x++) {
      const nx = (x - fcx) / fxr, ny = (y - fcy) / fyr; if (nx * nx + ny * ny > 1) continue; const hy = y - cy;
      // hairline: fringe covers the forehead; hood/helm cover more
      let isHair = false; const sty = L.bald ? 0 : style; if (!helm && !hood && !L.bald) { const fringe = sty === 1 ? -0.4 + (Math.abs(x - cx) > 2 ? 0.8 : 0) + (h2(x, 4, 1) > 0.6 ? 0.8 : 0) : sty === 0 ? -1.5 + (Math.abs(x - cx) > 2.4 ? 1.2 : 0) + (h2(x, 4, 1) > 0.7 ? 0.7 : 0) : -1.9 + (Math.abs(x - cx) > 2.4 ? 0.8 : 0); if (!side && hy < fringe) isHair = true; if (side && x - cx > 0.3 + (hy < -1 ? -1 : 0) && !L.bald) isHair = true; if (side && hy < -1.9) isHair = true; }
      if (helm || hood) isHair = false; if (isHair) { b.set(x, y, lit(x, y, nx, ny, hair, 0.2)); continue; }
      let c = lit(x, y, nx, ny, skin);
      if (hood) { const cut = side ? hy < -1.4 || x - cx > 1.5 : hy < -1.6; if (cut) c = lit(x, y, nx, ny, DARKCLOTH, 0); else { c = mixC(c, SHADOW, 0.45); } }
      b.set(x, y, c);
    }
    // features
    const ey = Math.round(cy + 1), ex = side ? [Math.round(cx - 2.2)] : [Math.round(cx - 2), Math.round(cx + 2)]; const ink = C("#241830");
    if (!hood || true) for (const x of ex) {
      if (P.eyes === "closed") { b.set(x, ey + 1, ink); if (!side) b.set(x + (x < cx ? 1 : -1), ey + 1, mixC(ink, skin[1]!, 0.5)); }
      else if (P.eyes === "hurt") { b.set(x - 1, ey, ink); b.set(x + 1, ey, ink); b.set(x, ey + 1, ink); b.set(x - 1, ey + 2, ink); b.set(x + 1, ey + 2, ink); }
      else { b.set(x, ey, ink); b.set(x, ey + 1, ink); if (side) b.set(x + 1, ey, skin[3]!); else b.set(x + (x < cx ? 1 : -1), ey, mixC(skin[3]!, C("#ffffff"), 0.2)); if (hood) { b.set(x, ey, C("#f8e8b0")); } if (fem && !hood) b.set(x + (x < cx ? -1 : 1), ey, ink); }
      if (P.eyes === "angry" || P.eyes === "hurt") { b.set(x, ey - 1, hair[0]!); b.set(x + (x < cx ? 1 : -1) * (P.eyes === "angry" ? 1 : -1), ey - (P.eyes === "angry" ? 0 : 1) - 1, hair[0]!); } else if (!hood && !helm) { b.set(x, ey - 2, hair[1]!); b.set(x + (x < cx ? -1 : 1), ey - 2, hair[1]!); }
    }
    if (side) { b.set(cx - 4, cy + 2, skin[3]!); b.set(cx - 3.5, cy + 3, skin[1]!); } else { b.set(cx, ey + 2, skin[1]!); b.set(cx + 1, ey + 2, mixC(skin[2]!, skin[1]!, 0.5)); }
    const my = ey + 3; if (P.mouth === 1) { b.hline(cx - 1 + (side ? -1.5 : 0), my, 3, ink); b.hline(cx - 1 + (side ? -1.5 : 0), my + 1, 3, C("#8a3040")); } else if (P.mouth === 2) { b.set(cx - (side ? 2 : 0), my, ink); b.set(cx + 1 - (side ? 2 : 0), my, ink); b.set(cx - (side ? 2 : 0), my + 1, ink); } else { b.set(cx - (side ? 2 : 0), my, fem ? C("#c05060") : skin[0]!); b.set(cx + 1 - (side ? 2 : 0), my, fem ? C("#c05060") : skin[0]!); }
    if (!side && !hood && !helm) { b.set(cx - 3, ey + 2, mixC(skin[2]!, C("#e08088"), 0.5)); b.set(cx + 3, ey + 2, mixC(skin[1]!, C("#c06070"), 0.5)); }
  } else { // back of head: hair/hood/helm cap handled below; nape of neck skin
    if (L.bald) ball(b, cx, cy + 0.2, rx - 0.2, ry - 0.4, skin, { rim: false }), ball(b, cx, cy + 1.2, rx, ry - 1.4, hair, {});
  }
  // beard
  if (L.beard !== "none" && !back && !helm) {
    const bc = L.beard === "long" ? HAIR[7]! : hair; const bw = side ? 2.2 : 3.2; const bx = side ? cx - 1.5 : cx; const by = cy + 3.1;
    ball(b, bx, by, bw, L.beard === "long" ? 2.8 : 2.2, bc, { rim: false }); if (L.beard === "long") { capsule(b, bx, by + 1.5, bx + (side ? 0.5 : 0), by + 6.4, 2.3, bc, { r1: 1.1, edge: false }); } if (!side) { b.set(cx - 1, by - 1, skin[1]!); b.set(cx, by - 1, skin[1]!); b.set(cx + 1, by - 1, skin[1]!); }
    if (!side) b.hline(cx - 2, cy + 2, 5, bc[1]!);
  }
  // headwear
  if (helm) { const hr = ARM; ball(b, hx, cy - 0.4, rx + 0.9, ry + 0.2, hr, { clipBottom: Math.round(cy + (side ? 1 : 1.5)) }); ball(b, hx, cy + 1, rx + 0.4, 2.6, hr, { clipTop: Math.round(cy + 1) }); if (!back) { if (!side) { b.vline(cx, cy - 1, 5, hr[3]!); b.hline(cx - 2, cy + 1, 5, hr[0]!); b.hline(cx - 3, cy + 2, 7, C("#14101e")); b.vline(cx - 3, cy + 1, 4, hr[1]!); b.vline(cx + 3, cy + 1, 4, hr[1]!); } else { b.hline(cx - 4, cy + 1, 4, hr[0]!); b.hline(cx - 4, cy + 2, 4, C("#14101e")); b.vline(cx - 4, cy + 1, 4, hr[4]!); } } ball(b, hx, cy - 5.4, 1, 1.6, BRASS, { rim: false }); capsule(b, hx + (side ? 1 : 0), cy - 5.6, hx + (side ? 3.5 : 0.5), cy - 4, 1.3, R.fire, { edge: false }); }
  if (hood) { const hr = DARKCLOTH; ball(b, hx + (side ? 0.6 : 0), cy - 0.8, rx + 1.2, ry + 0.5, hr, { rough: 0.05, clipBottom: Math.round(cy + 1.6) }); if (!back) { ball(b, hx + (side ? 0.6 : 0), cy + 2, rx + 0.8, 2.8, hr, { clipTop: Math.round(cy + 1.2) }); if (side) { b.set(cx + 3, cy + 3, hr[2]!); } b.vline(hx + (side ? 1 : 0), cy - ry - 1, 2, hr[3]!); } if (!back) { const mk = CLOTH[5]!; for (let y = Math.round(cy + 2); y < Math.round(cy + 5); y++) for (let x = Math.round(cx - (side ? 2 : 2.5)); x <= Math.round(cx + (side ? 0.5 : 2.5)); x++) b.set(x, y, pick(DARKCLOTH, 1 + (x < cx ? 0.8 : 0), x, y)); void mk; } }
  if (L.hat === "kerch") { ball(b, hx, cy - 1.2, rx + 0.5, ry - 0.8, LINEN, { clipBottom: Math.round(cy - 0.8) }); b.hline(Math.round(hx - rx), Math.round(cy - 0.8), Math.round(rx * 2) + 1, CLOTH[spec.accent % 6]![2]!); if (!back) { b.set(hx - 2, cy - 4, LINEN[4]!); } if (side || back) ball(b, hx + (side ? 4 : 0), cy - 0.5 + (back ? 1 : 0), 1.5, 2, LINEN, {}); }
  if (L.hat === "feather") { const cl = CLOTH[spec.accent % 6]!; ball(b, hx, cy - 2.4, rx + 1.4, 2.7, cl, { clipBottom: Math.round(cy - 1.5) }); ball(b, hx, cy - 3.6, rx - 0.6, 2.2, cl, {}); b.hline(Math.round(hx - rx - 1), Math.round(cy - 1.5), Math.round(rx * 2 + 2), cl[0]!); capsule(b, hx + 2.8, cy - 3.8, hx + 6, cy - 7.5, 0.9, LINEN, { r1: 0.5, edge: false }); b.set(hx + 6, cy - 8, LINEN[4]!); }
}

function paintHeld(b: Buf, parts: { d: number; f: () => void }[], push: (d: number, f: () => void) => void, spec: CharSpec, _L: Look, P: Pose, view: View, pr: (p: V3) => [number, number], hl: V3, hr: V3): void {
  void parts; const wep = spec.weapon; const far = (x: number): boolean => view === "l" && x > 0;
  if (wep !== "none") {
    const hand = hr; const dir = nrm(P.wdir); const h = pr(hand); const tipOf = (l: number): [number, number] => pr(add(hand, mul(dir, l)));
    const d = depthOf(view, hand) + 0.4; const dm = far(hand[0]) ? 0.3 : 0;
    push(d, () => {
      if (wep === "sword") {
        const g = pr(add(hand, mul(dir, 1.2))); const t = tipOf(15); const cg = pr(add(hand, mul(dir, 1.6))); const pm = pr(add(hand, mul(dir, -2.2)));
        const ax = t[0] - g[0], ay = t[1] - g[1]; const L2 = Math.hypot(ax, ay) || 1; const px = -ay / L2, py = ax / L2;
        capsule(b, g[0], g[1], t[0], t[1], 1.6, STEEL, { r1: 0.9, hard: false, bias: 0.4 + dm }); b.line(g[0] - px * 0.6 + ax / L2 * 2, g[1] - py * 0.6 + ay / L2 * 2, t[0] - px * 0.2, t[1] - py * 0.2, STEEL[4]!);
        b.line(cg[0] - px * 2.6, cg[1] - py * 2.6, cg[0] + px * 2.6, cg[1] + py * 2.6, BRASS[3]!); b.set(cg[0] + px * 2.6, cg[1] + py * 2.6, BRASS[1]!); b.set(cg[0] - px * 2.6, cg[1] - py * 2.6, BRASS[4]!);
        capsule(b, h[0], h[1], pm[0], pm[1], 0.9, LEATHER, { edge: false }); b.set(pm[0], pm[1], BRASS[3]!);
        if (P.draw === 0 && (P.rot === 0) && (hand[2] > 5.5) && (P.wdir[1] > -0.2)) { /* swing smear */ const a = pr(add(hand, mul(dir, 10))); const bb = pr([hand[0] - 3, hand[1] - 9, hand[2] + 1]); b.line(a[0], a[1], bb[0], bb[1], C("#fff8e0")); b.set(bb[0] + 1, bb[1], C("#d0e8f8")); }
      } else if (wep === "pickaxe") {
        const t = tipOf(14); const hd = tipOf(12.5); capsule(b, h[0], h[1], t[0], t[1], 1.0, WOOD, { r1: 0.9, edge: false });
        const ax = t[0] - h[0], ay = t[1] - h[1]; const L2 = Math.hypot(ax, ay) || 1; const px = -ay / L2, py = ax / L2; capsule(b, hd[0] - px * 5, hd[1] - py * 5, hd[0] + px * 5, hd[1] + py * 5, 1.2, STEEL, { r1: 0.7 }); b.set(hd[0] - px * 5.5, hd[1] - py * 5.5, STEEL[4]!); b.set(hd[0] + px * 5, hd[1] + py * 5, STEEL[0]!); b.set(hd[0], hd[1], STEEL[3]!);
      } else if (wep === "staff") {
        const bot = pr(add(hand, mul(dir, -13))); const top = pr(add(hand, mul(dir, 17))); capsule(b, bot[0], bot[1], top[0], top[1], 1.15, WOOD, { r1: 1.0, edge: false, bias: dm }); const o = pr(add(hand, mul(dir, 19.6)));
        for (const [dx, dy] of [[-2, -1], [2, -1], [-2, 1], [2, 1]] as [number, number][]) b.set(o[0] + dx, o[1] + dy + 1.5, WOOD[3]!); const glowT = [0.2, 0.7, 1.0, 1.3][P.orb] ?? 0.2; const OR = mkRamp(["#3a1c50", "#7a44b0", "#b888e8", "#e8d0ff", "#ffffff"]);
        ball(b, o[0], o[1], 2.9, 2.9, OR, { bias: glowT }); b.set(o[0] - 1, o[1] - 1, C("#ffffff")); if (P.orb >= 2) { for (const [dx, dy] of [[-4, -3], [4, -2], [0, -5], [3, 3]] as [number, number][]) b.set(o[0] + dx, o[1] + dy, OR[3]!); }
      } else if (wep === "bow") {
        const c = pr(hl); const top: [number, number] = [c[0], c[1] - 10.5], bot: [number, number] = [c[0], c[1] + 10.5]; const bend = view === "l" ? 0 : 0; void bend;
        const arc = (t: number): number => (view === "l" ? -1 : 0) * 0 + Math.sin(t * Math.PI) * (view === "l" ? 3.2 : 0); void arc;
        for (let i = 0; i <= 28; i++) { const t = i / 28; const x = c[0] - (view === "l" ? Math.sin(t * Math.PI) * 3.2 : 0); const y = top[1] + (bot[1] - top[1]) * t; b.set(x, y, t < 0.5 ? WOOD[4]! : WOOD[3]!); b.set(x + 1, y, WOOD[1]!); b.set(x - 1, y, t < 0.5 ? WOOD[3]! : WOOD[2]!); }
        const sx = P.draw > 0 ? pr(hr)[0] : c[0] + (view === "l" ? 1 : 0); const sy = P.draw > 0 ? pr(hr)[1] : c[1]; b.line(top[0], top[1], sx, sy, LINEN[3]!); b.line(sx, sy, bot[0], bot[1], LINEN[3]!);
        b.set(c[0] + 1, c[1], LEATHER[2]!); b.set(c[0] + 1, c[1] + 1, LEATHER[1]!); if (P.draw > 0.5) { const a0 = pr(hr), a1 = pr([hr[0], hr[1], hr[2] + 12]); b.line(a0[0], a0[1], a1[0], a1[1], WOOD[3]!); b.set(a1[0], a1[1], STEEL[4]!); b.set(a0[0], a0[1] - 1, R.fire[3]!); }
      }
    });
  }
  if (spec.shield) {
    const c = pr(hl); const dd = depthOf(view, hl) + 0.9; push(dd, () => {
      const SR = WOOD; const rx = view === "d" ? 5.2 : view === "u" ? 5 : 2.9, ry = 5.9; const cx = c[0] + (view === "l" ? 0 : 0), cy = c[1] + 1;
      if (view === "u") { ball(b, cx, cy, rx, ry, SR, { hard: true }); b.hline(cx - 4, cy - 1, 8, WOOD[0]!); b.hline(cx - 4, cy + 2, 8, WOOD[0]!); return; }
      ball(b, cx, cy, rx, ry, SR, { hard: false, bias: 0.2 }); for (let a = 0; a < 6.3; a += 0.12) { const x = cx + Math.cos(a) * (rx - 0.2), y = cy + Math.sin(a) * (ry - 0.2); b.set(x, y, a > 2.4 && a < 5.0 ? STEEL[3]! : STEEL[1]!); }
      for (let y = -ry + 1; y <= ry - 1; y += 1) b.set(cx + (view === "l" ? 0 : 0), cy + y, WOOD[1]!); ball(b, cx, cy, rx * 0.36, ry * 0.3, STEEL, { rim: false }); b.set(cx - 0.5, cy - 1, STEEL[4]!); if (view === "d") { b.hline(cx - 3, cy - 3, 3, CLOTH[5]![3]!); b.hline(cx + 1, cy - 3, 3, CLOTH[5]![3]!); }
    });
  }
}
