/**
 * R-family palette: ONE set of canonical material ramps (hue-shifted: cool violet/teal shadows -> warm cream lights), graded per
 * interpretation. R1/R2/R3 differ ONLY through `Grade` (saturation / value / hue bias per material group) and `Mood` (weathering etc.),
 * so proportions, shapes and sprite rules are identical by construction. Painters never hard-code colours: they read `cfg.pal`.
 */
import { mkRamp, type Ramp } from "./d-kit.ts";

export type Group = "foliage" | "earth" | "stone" | "wood" | "water" | "warm" | "metal" | "skin" | "cloth";
export interface GradeOne { sat: number; val: number; hue: number }
export type Grade = Record<Group, GradeOne> & { coolShadow: number };

/** Canonical ramps, 5 steps (water 6): index 0 = deepest shadow ... 4 = brightest light. Cool/violet shadows, warm cream lights. */
const BASE: Record<string, { g: Group; h: string[] }> = {
  grass: { g: "foliage", h: ["#1c3a38", "#2b5a37", "#468036", "#6fa23c", "#a3c653"] },
  meadow: { g: "foliage", h: ["#24403a", "#3a6a3a", "#5c9440", "#8cba48", "#c4dc6c"] },
  grassDry: { g: "foliage", h: ["#3a4a2c", "#5e6e30", "#8a8a3a", "#b0a448", "#d6c46a"] },
  forest: { g: "foliage", h: ["#14262c", "#1c3d33", "#2a5436", "#3d6b36", "#5a8440"] },
  moss: { g: "foliage", h: ["#1f3b2d", "#33603a", "#518a3f", "#7fb04c", "#b0d268"] },
  leaf: { g: "foliage", h: ["#12292e", "#1c4630", "#2e6a34", "#54923a", "#90bc4a"] },
  leafWarm: { g: "foliage", h: ["#2a2a2c", "#4a4a28", "#76702e", "#a49a38", "#d2c458"] },
  pine: { g: "foliage", h: ["#0f2229", "#17393a", "#245640", "#357548", "#55985a"] },
  bloomRed: { g: "foliage", h: ["#4a1626", "#8a2a3a", "#c4484a", "#e8806a", "#ffc0a0"] },
  bloomGold: { g: "foliage", h: ["#6a3a1c", "#b0701c", "#e0a828", "#f4d450", "#fff0a0"] },
  bloomBlue: { g: "foliage", h: ["#26306a", "#3e58a8", "#6c8ad8", "#a4baf0", "#e0eaff"] },
  bloomWhite: { g: "foliage", h: ["#6a6a84", "#a4a4b8", "#d4d0d8", "#f4eee8", "#ffffff"] },
  dirt: { g: "earth", h: ["#35252f", "#553a3a", "#7a5842", "#a07a52", "#c9a26c"] },
  mud: { g: "earth", h: ["#241c26", "#3a2c30", "#5a4234", "#7a5c42", "#9c7a54"] },
  sand: { g: "earth", h: ["#6b5a52", "#9c8666", "#c4ac78", "#dcc68e", "#f0e2ae"] },
  clay: { g: "earth", h: ["#4a2a2c", "#7a4434", "#a8643c", "#cc8a50", "#e8b078"] },
  cobble: { g: "stone", h: ["#2e2838", "#4c4350", "#6e6466", "#938680", "#bdb09c"] },
  stone: { g: "stone", h: ["#232638", "#3c4058", "#5b6079", "#8187a0", "#b2b6c8"] },
  hillrock: { g: "stone", h: ["#2a2630", "#4a4248", "#70645c", "#9c8a78", "#c8b49a"] },
  knuckle: { g: "stone", h: ["#2c2430", "#4e3e44", "#7a5c58", "#a8826c", "#d4aa8c"] },
  slate: { g: "stone", h: ["#1e2438", "#313a54", "#4a5876", "#6a7c98", "#90a4b8"] },
  plaster: { g: "stone", h: ["#5a4a58", "#8a7a80", "#b8a898", "#dccab0", "#f4e8cc"] },
  mossStone: { g: "stone", h: ["#1e2c2c", "#344a3c", "#566a4a", "#82946a", "#b0be8c"] },
  wood: { g: "wood", h: ["#2a1722", "#47282c", "#6b4230", "#92602f", "#bb8541"] },
  bark: { g: "wood", h: ["#1e1520", "#352530", "#52382f", "#765238", "#9c7448"] },
  thatch: { g: "wood", h: ["#43301f", "#6f5230", "#9c7a38", "#c8a044", "#e8c868"] },
  weathered: { g: "wood", h: ["#26222a", "#403a3c", "#625850", "#8a7c68", "#b4a48a"] },
  leather: { g: "wood", h: ["#2a1a22", "#4a2e2c", "#6e4630", "#946438", "#b88448"] },
  roof: { g: "warm", h: ["#321728", "#5f2434", "#8e3a38", "#bd5a3c", "#e0844f"] },
  fire: { g: "warm", h: ["#5c1a2a", "#a8301c", "#e0661c", "#ffb030", "#fff0a0"] },
  ember: { g: "warm", h: ["#2a1620", "#5a2428", "#a04028", "#e07830", "#ffc050"] },
  brass: { g: "warm", h: ["#3e2820", "#6e4a22", "#a4742a", "#d4a640", "#f6dc78"] },
  steel: { g: "metal", h: ["#23263e", "#40486a", "#6d7a9a", "#a0b0c8", "#e4eef2"] },
  iron: { g: "metal", h: ["#1c1e2c", "#32364a", "#505870", "#7a849a", "#aab4c4"] },
  bone: { g: "stone", h: ["#4a3e4a", "#7a6c70", "#aa9a8c", "#d4c8b0", "#f0e8d0"] },
  water: { g: "water", h: ["#12254a", "#1b3f6e", "#2a6590", "#4592ae", "#7cc4c8", "#d8f2e6"] },
  deepwater: { g: "water", h: ["#0c1838", "#13305a", "#1c4c78", "#2e6c92", "#58a0b0", "#a8d8d4"] },
};
export type RampName = keyof typeof BASE;

/** Regional architecture: Ironvale default + the production settlement palettes (src/client/render.ts SETTLEMENT_PALETTES), each wall + roof triple expanded to a 5-step ramp. */
const REGION_SRC: Record<string, { wall: [string, string, string]; roof: [string, string, string]; trim: string }> = {
  ironvale: { wall: ["#5a5668", "#7a7684", "#a09aa0"], roof: ["#3a4a64", "#566684", "#7a8aa4"], trim: "#c8b08a" },
  knuckle: { wall: ["#5a4a48", "#7a625a", "#9c8272"], roof: ["#7a4a30", "#a06a42", "#c48e5a"], trim: "#d8b890" },
  frostgate: { wall: ["#4a5560", "#5e6b78", "#71808e"], roof: ["#3b4a5a", "#54677c", "#2b3743"], trim: "#c0d0dc" },
  deeplight: { wall: ["#463d34", "#5a4f43", "#6b5d4d"], roof: ["#3a3128", "#52463a", "#26201a"], trim: "#9c8a6c" },
  saltreach: { wall: ["#7d7a6e", "#928e80", "#a49f8f"], roof: ["#9a8f6a", "#b4a982", "#786e4e"], trim: "#d8d0b8" },
  emberhearth: { wall: ["#3e3833", "#4e463f", "#5c524a"], roof: ["#7a2f22", "#a84a30", "#4e1a12"], trim: "#e08a50" },
  mirehold: { wall: ["#443f34", "#544d3e", "#63593f"], roof: ["#5a5f38", "#75794a", "#3c4126"], trim: "#9aa070" },
  lodgehold: { wall: ["#5a4f42", "#6e6150", "#7e7060"], roof: ["#6a5238", "#856a48", "#472e1f"], trim: "#b49a74" },
  redmouth: { wall: ["#5e4238", "#714f42", "#82604c"], roof: ["#846540", "#9c8250", "#6a5232"], trim: "#c89a78" },
  drover: { wall: ["#6a5c48", "#7e6f56", "#8e7d62"], roof: ["#8a7642", "#a08a52", "#6e5d33"], trim: "#d4c090" },
  fold: { wall: ["#5c5a4e", "#6e6c5c", "#7e7c6a"], roof: ["#7e7a4e", "#97925e", "#605d38"], trim: "#c8c4a0" },
};

export interface Pal {
  R: Record<RampName, Ramp>; hex: Record<RampName, string[]>;
  SKIN: Ramp[]; HAIR: Ramp[]; CLOTH: Ramp[]; LINEN: Ramp; DARKCLOTH: Ramp;
  REGION: Record<string, { wall: Ramp; roof: Ramp; trim: Ramp }>;
  /** Every distinct hex colour declared (the palette report number). */
  all(): string[];
}

// ---- colour maths (HSL) ----
function rgb(h: string): [number, number, number] { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
function toHexs(r: number, g: number, b: number): string { const c = (v: number): string => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0"); return "#" + c(r) + c(g) + c(b); }
function hsl(h: string): [number, number, number] {
  const [r0, g0, b0] = rgb(h); const r = r0 / 255, g = g0 / 255, b = b0 / 255; const mx = Math.max(r, g, b), mn = Math.min(r, g, b); const l = (mx + mn) / 2; if (mx === mn) return [0, 0, l];
  const d = mx - mn; const s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn); const hh = mx === r ? ((g - b) / d + (g < b ? 6 : 0)) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; return [hh * 60, s, l];
}
function fromHsl(h: number, s: number, l: number): string {
  h = ((h % 360) + 360) % 360; const c = (1 - Math.abs(2 * l - 1)) * s; const x = c * (1 - Math.abs(((h / 60) % 2) - 1)); const m = l - c / 2; const [r, g, b] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
  return toHexs((r + m) * 255, (g + m) * 255, (b + m) * 255);
}
/** Grade one colour: hue shift, saturation and value multipliers; dark steps additionally lean toward cool violet by `cool` (atmospheric R2 deepens shadows). */
export function gradeHex(hex: string, g: GradeOne, cool: number, step: number, steps: number): string {
  const [h, s, l] = hsl(hex); const dark = Math.max(0, 1 - step / Math.max(1, steps - 1) * 1.8); let hh = h + g.hue, ss = Math.max(0, Math.min(1, s * g.sat)), ll = Math.max(0, Math.min(1, l * g.val));
  if (cool > 0 && dark > 0) { const target = 255; const dh = ((target - hh + 540) % 360) - 180; hh += dh * cool * dark * 0.25; ss = Math.min(1, ss * (1 + cool * dark * 0.1)); }
  return fromHsl(hh, ss, ll);
}
const expand = (t: [string, string, string]): string[] => [toHexs(...rgb(t[0]).map((v) => v * 0.62) as [number, number, number]), t[0], t[1], t[2], toHexs(...rgb(t[2]).map((v) => Math.min(255, v * 1.22 + 14)) as [number, number, number])];

const SKIN_H = [["#7a4a50", "#b47a68", "#dca088", "#fde0c0"], ["#6e4048", "#a86e5c", "#d09478", "#f8d4b0"], ["#603a40", "#945c4c", "#bc8260", "#ecc096"], ["#4e2f38", "#7e4c40", "#a46c4c", "#dcaa78"], ["#3a2430", "#62382f", "#864e3a", "#c48a5c"], ["#2c1c2a", "#4a2c2c", "#6a4030", "#a8764a"]];
const HAIR_H = [["#14121e", "#241f30", "#3a3144", "#5c4e60"], ["#1e1220", "#3a2024", "#5c3426", "#8a5a30"], ["#2a1420", "#582428", "#8a3c28", "#c06838"], ["#4a3620", "#8a6a30", "#c8a048", "#f0d078"], ["#3a3844", "#66667a", "#9898a8", "#d0d0d8"], ["#241a2c", "#42304a", "#6a4e6e", "#9a7c9c"], ["#6a2a1c", "#a8441e", "#e07430", "#ffb050"], ["#4a4858", "#8a8898", "#c0bec8", "#f0eef0"]];
const CLOTH_H = [["#1c2c58", "#2e4a8c", "#4a76b8", "#86aee0"], ["#4a1630", "#82284a", "#b44868", "#e088a0"], ["#143a34", "#26645a", "#44946e", "#88c898"], ["#4a2a14", "#80501e", "#b8802c", "#e8b858"], ["#3a1c50", "#64348e", "#9460b8", "#c898e0"], ["#4a1a1c", "#822826", "#bc4630", "#ec8460"]];
const LINEN_H = ["#5a4a58", "#9a8a90", "#d0c0b0", "#f8ecd4"], DARK_H = ["#1a1424", "#2c2438", "#443a50", "#665a70"];

export function buildPal(gr: Grade): Pal {
  const R = {} as Record<RampName, Ramp>; const hx = {} as Record<RampName, string[]>; const used = new Set<string>();
  for (const [k, v] of Object.entries(BASE)) { const g = gr[v.g]; const hs = v.h.map((c, i) => gradeHex(c, g, gr.coolShadow, i, v.h.length)); hx[k as RampName] = hs; R[k as RampName] = mkRamp(hs); hs.forEach((c) => used.add(c)); }
  const gradeSet = (src: string[][], grp: Group): Ramp[] => src.map((r) => { const hs = r.map((c, i) => gradeHex(c, gr[grp], gr.coolShadow, i, r.length)); hs.forEach((c) => used.add(c)); return mkRamp(hs); });
  const one = (r: string[], grp: Group): Ramp => { const hs = r.map((c, i) => gradeHex(c, gr[grp], gr.coolShadow, i, r.length)); hs.forEach((c) => used.add(c)); return mkRamp(hs); };
  const REGION: Pal["REGION"] = {};
  for (const [k, v] of Object.entries(REGION_SRC)) { const w = expand(v.wall).map((c, i) => gradeHex(c, gr.stone, gr.coolShadow, i, 5)); const r = expand(v.roof).map((c, i) => gradeHex(c, gr.warm, gr.coolShadow, i, 5)); const t = expand([v.trim, v.trim, v.trim]).map((c, i) => gradeHex(c, gr.stone, 0, i, 5)); [...w, ...r, ...t].forEach((c) => used.add(c)); REGION[k] = { wall: mkRamp(w), roof: mkRamp(r), trim: mkRamp(t) }; }
  return { R, hex: hx, SKIN: gradeSet(SKIN_H, "skin"), HAIR: gradeSet(HAIR_H, "wood"), CLOTH: gradeSet(CLOTH_H, "cloth"), LINEN: one(LINEN_H, "cloth"), DARKCLOTH: one(DARK_H, "cloth"), REGION, all: () => [...used] };
}

const NEUTRAL: GradeOne = { sat: 1, val: 1, hue: 0 };
/** R1: warm natural colours, strong readability. R2: muted, cooler shadows, greener-blue foliage, weathered stone. R3: the production balance. */
export const GRADES: Record<"r1" | "r2" | "r3", Grade> = {
  r1: { foliage: { sat: 1.18, val: 1.07, hue: 6 }, earth: { sat: 1.14, val: 1.05, hue: 2 }, stone: { sat: 1.05, val: 1.05, hue: 3 }, wood: { sat: 1.1, val: 1.04, hue: 1 }, water: { sat: 1.08, val: 1.04, hue: 0 }, warm: { sat: 1.1, val: 1.04, hue: 0 }, metal: NEUTRAL, skin: NEUTRAL, cloth: { sat: 1.1, val: 1.03, hue: 0 }, coolShadow: 0 },
  r2: { foliage: { sat: 0.52, val: 0.8, hue: -14 }, earth: { sat: 0.62, val: 0.86, hue: -4 }, stone: { sat: 0.66, val: 0.9, hue: -8 }, wood: { sat: 0.7, val: 0.86, hue: -3 }, water: { sat: 0.66, val: 0.82, hue: -5 }, warm: { sat: 0.86, val: 0.94, hue: 0 }, metal: { sat: 0.75, val: 0.92, hue: 0 }, skin: { sat: 0.92, val: 0.96, hue: 0 }, cloth: { sat: 1.12, val: 1.04, hue: 0 }, coolShadow: 0.95 },
  r3: { foliage: { sat: 0.9, val: 0.95, hue: -3 }, earth: { sat: 0.92, val: 0.97, hue: -1 }, stone: { sat: 0.92, val: 0.97, hue: -2 }, wood: { sat: 0.93, val: 0.96, hue: -1 }, water: { sat: 0.9, val: 0.95, hue: -1 }, warm: { sat: 0.96, val: 0.98, hue: 0 }, metal: { sat: 0.92, val: 0.97, hue: 0 }, skin: { sat: 0.98, val: 0.99, hue: 0 }, cloth: { sat: 0.9, val: 0.96, hue: 0 }, coolShadow: 0.35 },
};
export const REGION_KEYS = Object.keys(REGION_SRC);
