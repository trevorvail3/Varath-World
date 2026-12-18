/**
 * R characters, shared core: sprite frame, vector maths, two-bone IK, the cloth ribbon painter, the per-palette colour kit and the
 * Look / Pose types. Everything here reads colour only from the R palette (cfg.pal).
 */
import { Buf, type RL, lamb, lt, pick, mixC, C, mkRamp } from "./d-kit.ts";
import type { Pal } from "./r-pal.ts";

/** Sprite frame (native px). Feet centre = (AX, AY). Generous headroom for raised weapons, bow draw and the death fall. */
export const CW = 56, CH = 60, AX = 28, AY = 56;
export type V3 = [number, number, number];
export const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const mul = (a: V3, k: number): V3 => [a[0] * k, a[1] * k, a[2] * k];
export const dot = (a: V3, b: V3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const len = (a: V3): number => Math.hypot(a[0], a[1], a[2]);
export const nrm = (a: V3): V3 => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
export function ik(root: V3, tgt: V3, l1: number, l2: number, bend: V3): { mid: V3; end: V3 } {
  let d = sub(tgt, root); let L = len(d); const mx = l1 + l2 - 0.05; if (L > mx) { d = mul(nrm(d), mx); L = mx; tgt = add(root, d); } if (L < 0.5) L = 0.5;
  const dir = nrm(d); const a = (l1 * l1 - l2 * l2 + L * L) / (2 * L); const h = Math.sqrt(Math.max(0, l1 * l1 - a * a)); const pb = nrm(sub(bend, mul(dir, dot(bend, dir))));
  return { mid: add(add(root, mul(dir, a)), mul(pb, h)), end: tgt };
}
export type View = "d" | "u" | "l";
export type Proj = (p: V3) => [number, number];
export function projector(view: View, rot: number, tx: number, ty: number): Proj {
  const c = Math.cos(rot), s = Math.sin(rot);
  return (p) => { let sx: number, sy: number; if (view === "d") { sx = -p[0]; sy = p[1] + p[2] * 0.34; } else if (view === "u") { sx = p[0]; sy = p[1] - p[2] * 0.34; } else { sx = -p[2] + p[0] * 0.16; sy = p[1] - p[0] * 0.2; } return [AX + tx + sx * c - sy * s, AY + ty + sx * s + sy * c]; };
}
export const depthOf = (view: View, p: V3): number => (view === "d" ? p[2] : view === "u" ? -p[2] : -p[0]);

export type Wfn = (t: number) => number;
export interface RibbonOpts { bias?: number; tex?: (x: number, y: number, s: number, t: number) => number; hem?: (s: number, t: number) => number; hard?: boolean }
/** Lit tapered cloth strip from p0 to p1 with per-t half width. Left edge picks a light rim, right edge the deep tone: selective outlining without a black line. */
export function ribbon(b: Buf, p0: [number, number], p1: [number, number], w: Wfn, Rm: RL, o: RibbonOpts = {}): void {
  const ax = p1[0] - p0[0], ay = p1[1] - p0[1]; const L = Math.hypot(ax, ay) || 1; const ux = ax / L, uy = ay / L; const vx = -uy, vy = ux; const n = Rm.length; let wm = 0; for (let i = 0; i <= 10; i++) wm = Math.max(wm, w(i / 10));
  const pad = Math.ceil(wm) + 2; const x0 = Math.floor(Math.min(p0[0], p1[0]) - pad), x1 = Math.ceil(Math.max(p0[0], p1[0]) + pad), y0 = Math.floor(Math.min(p0[1], p1[1]) - pad), y1 = Math.ceil(Math.max(p0[1], p1[1]) + pad);
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const dx = x - p0[0], dy = y - p0[1]; const t = (dx * ux + dy * uy) / L; const s = dx * vx + dy * vy; if (t < 0 || t > 1) continue; const ww = w(t); if (o.hem && t > 0.9) { const hh = o.hem(s, t); if (t > 1 - hh) continue; }
    if (Math.abs(s) > ww) continue; const nx = Math.max(-1, Math.min(1, s / (ww + 0.4))); const l = lamb(nx * 0.85, -0.3);
    const tt = lt(l, n, o.bias ?? 0) + (o.tex ? o.tex(x, y, s, t) : 0); let c = o.hard ? Rm[Math.max(0, Math.min(n - 1, Math.round(tt)))]! : pick(Rm, tt, x, y);
    if (nx < -0.82) c = Rm[n - 2]!; else if (nx > 0.84) c = Rm[0]!; b.set(x, y, c);
  }
}

/** Every colour ramp the characters need, resolved once per palette. `cloth` = NPC dye accents (never the player's cobalt/saffron). */
export interface Kit {
  pal: Pal; LEATHER: RL; BOOT: RL; PLATE: RL; MAIL: RL; STEEL: RL; WOOD: RL; BRASS: RL; FIRE: RL; BARK: RL; STRAW: RL; LINEN: RL; DARK: RL; MUD: RL; SOOT: RL; BONE: RL;
  COBALT: RL; SAFF: RL; SKIN: RL[]; HAIR: RL[]; cloth: RL[]; wool: RL[]; heraldry: RL[]; trou: RL[]; ORB: RL; INK: number; LIP: number; BLUSH: number;
}
const kits = new WeakMap<Pal, Kit>();
/** Plate: steel one step darker so armour reads as metal against grass instead of as near-white. */
const plate = (g: RL): RL => [g[0]!, g[1]!, mixC(g[1]!, g[2]!, 0.5), g[2]!, g[3]!];
/** Cobalt: the 4-step cloth blue stretched to 5 with a deeper mid so lit areas stay saturated rather than sky-blue. */
const ramp5 = (c: RL): RL => [c[0]!, mixC(c[0]!, c[1]!, 0.5), c[1]!, mixC(c[1]!, c[2]!, 0.55), c[2]!];
/** Saffron: the gold bloom ramp pulled toward orange and capped before the cream top, so it reads as dyed cloth. */
const saff = (g: RL): RL => [g[0]!, g[1]!, mixC(g[1]!, g[2]!, 0.55), g[2]!, mixC(g[2]!, g[3]!, 0.45)];
export function kitOf(pal: Pal): Kit {
  const k0 = kits.get(pal); if (k0) return k0; const R0 = pal.R as unknown as Record<string, RL>; const r = (n: string): RL => R0[n]!;
  const k: Kit = {
    pal, LEATHER: r("leather"), BOOT: r("leather"), PLATE: plate(r("steel")), MAIL: r("iron"), STEEL: r("steel"), WOOD: r("wood"), BRASS: r("brass"), FIRE: r("fire"), BARK: r("bark"), STRAW: r("thatch"), LINEN: pal.LINEN as RL, DARK: pal.DARKCLOTH as RL, MUD: r("mud"), SOOT: r("iron"), BONE: r("bone"),
    COBALT: ramp5(pal.CLOTH[0]! as RL), SAFF: saff(r("bloomGold")), SKIN: pal.SKIN as RL[], HAIR: pal.HAIR as RL[],
    cloth: [ramp5(pal.CLOTH[1]! as RL), ramp5(pal.CLOTH[2]! as RL), ramp5(pal.CLOTH[4]! as RL), ramp5(pal.CLOTH[5]! as RL), r("clay"), r("leafWarm"), r("mossStone"), r("weathered")],
    wool: [r("weathered"), r("sand"), r("dirt"), r("bark"), r("mossStone"), r("bone")],
    heraldry: [ramp5(pal.CLOTH[5]! as RL), r("pine"), ramp5(pal.CLOTH[1]! as RL), r("mossStone")],
    trou: [r("bark"), r("weathered"), pal.DARKCLOTH as RL, r("mud"), r("leather")],
    ORB: mkRamp(["#3a1c50", "#7a44b0", "#a878e0", "#cfa8f4", "#f0e0ff"]), INK: C("#241830"), LIP: C("#c05060"), BLUSH: C("#e08088"),
  }; kits.set(pal, k); return k;
}
export const mixOf = mixC;

export type Hat = "none" | "kettle" | "nasal" | "hood" | "coif" | "flatcap" | "feather" | "strawA" | "strawB" | "felt" | "kerchief" | "cook" | "circlet" | "headband" | "mageHat";
export type Torso = "tunic" | "jerkin" | "plate" | "mail" | "robe" | "coat";
export type Tool = "none" | "tongs" | "hammer" | "ladle" | "purse";
export interface Look {
  torso: Torso; top: RL; sleeve: RL; forearm: RL | null; trou: RL; boot: RL; belt: RL; skirt: "none" | "tunic" | "short" | "long"; skirtR: RL;
  apron: RL | null; tabard: RL | null; tabardTrim: RL | null; sash: RL | null; trim: RL | null; scarf: RL | null; mask: RL | null; cloak: RL | null;
  hat: Hat; hatR: RL; plume: RL | null; beard: number; hairStyle: number; hairR: RL; skin: RL; female: boolean;
  rolled: boolean; mail: boolean; heavy: boolean; pauldron: boolean; pouch: boolean; satchel: boolean; tool: Tool; soot: boolean; patch: number; weather: number;
  stoop: number; build: number; dh: number; armK: number; legK: number; shW: number; torsoK: number; hipX: number; spear: boolean; dagger: boolean; guardMark: boolean; player: boolean;
}
export interface Pose {
  pelvis: V3; neck: V3; head: V3; fl: V3; fr: V3; hl: V3; hr: V3; wdir: V3; eyes: "open" | "closed" | "angry" | "hurt"; mouth: 0 | 1 | 2; rot: number; tx: number; ty: number; flash: number;
  sway: number; draw: number; orb: number; sx: number; shL?: V3; shR?: V3; front: number; tw: number; bowAim: V3 | null; strZ: number; prev?: { hr: V3; wdir: V3 }; gait: number; lookDx: number; bendL: V3; bendR: V3; bdir: V3; arrow: boolean;
}
export const SHADOW_DIM = 0.35;
