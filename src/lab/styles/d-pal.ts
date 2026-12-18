/** Style D palette: every material is a named, hue-shifted ramp defined ONCE here (cool violet/teal shadows -> warm cream highlights). */
import { mkRamp, toHex, mixC, C, type Ramp } from "./d-kit.ts";

const H = {
  grass: ["#1c3a38", "#2b5a37", "#468036", "#6fa23c", "#a3c653"],
  grassDry: ["#3a4a2c", "#5e6e30", "#8a8a3a", "#b0a448", "#d6c46a"],
  forest: ["#14262c", "#1c3d33", "#2a5436", "#3d6b36", "#5a8440"],
  dirt: ["#35252f", "#553a3a", "#7a5842", "#a07a52", "#c9a26c"],
  cobble: ["#2e2838", "#4c4350", "#6e6466", "#938680", "#bdb09c"],
  stone: ["#232638", "#3c4058", "#5b6079", "#8187a0", "#b2b6c8"],
  moss: ["#1f3b2d", "#33603a", "#518a3f", "#7fb04c", "#b0d268"],
  water: ["#12254a", "#1b3f6e", "#2a6590", "#4592ae", "#7cc4c8", "#d8f2e6"],
  sand: ["#6b5a52", "#9c8666", "#c4ac78", "#dcc68e", "#f0e2ae"],
  wood: ["#2a1722", "#47282c", "#6b4230", "#92602f", "#bb8541"],
  thatch: ["#43301f", "#6f5230", "#9c7a38", "#c8a044", "#e8c868"],
  roof: ["#321728", "#5f2434", "#8e3a38", "#bd5a3c", "#e0844f"],
  slate: ["#1e2438", "#313a54", "#4a5876", "#6a7c98", "#90a4b8"],
  plaster: ["#5a4a58", "#8a7a80", "#b8a898", "#dccab0", "#f4e8cc"],
  steel: ["#23263e", "#40486a", "#6d7a9a", "#a0b0c8", "#e4eef2"],
  brass: ["#3e2820", "#6e4a22", "#a4742a", "#d4a640", "#f6dc78"],
  fire: ["#5c1a2a", "#a8301c", "#e0661c", "#ffb030", "#fff0a0"],
  leaf: ["#12292e", "#1c4630", "#2e6a34", "#54923a", "#90bc4a"],
  pine: ["#0f2229", "#17393a", "#245640", "#357548", "#55985a"],
  bark: ["#1e1520", "#352530", "#52382f", "#765238", "#9c7448"],
  leather: ["#2a1a22", "#4a2e2c", "#6e4630", "#946438", "#b88448"],
  bone: ["#4a3e4a", "#7a6c70", "#aa9a8c", "#d4c8b0", "#f0e8d0"],
  ember: ["#2a1620", "#5a2428", "#a04028", "#e07830", "#ffc050"],
};
export const RAMP_HEX = H;
export const R: Record<keyof typeof H, Ramp> = Object.fromEntries(Object.entries(H).map(([k, v]) => [k, mkRamp(v)])) as Record<keyof typeof H, Ramp>;

/** Skin: 6 tones, 4 steps each (ramps share the same cool-shadow/warm-light bias). */
export const SKIN: Ramp[] = [
  ["#7a4a50", "#b47a68", "#dca088", "#fde0c0"], ["#6e4048", "#a86e5c", "#d09478", "#f8d4b0"], ["#603a40", "#945c4c", "#bc8260", "#ecc096"],
  ["#4e2f38", "#7e4c40", "#a46c4c", "#dcaa78"], ["#3a2430", "#62382f", "#864e3a", "#c48a5c"], ["#2c1c2a", "#4a2c2c", "#6a4030", "#a8764a"],
].map(mkRamp);
/** Hair: 8 tones, 4 steps each. */
export const HAIR: Ramp[] = [
  ["#14121e", "#241f30", "#3a3144", "#5c4e60"], ["#1e1220", "#3a2024", "#5c3426", "#8a5a30"], ["#2a1420", "#582428", "#8a3c28", "#c06838"], ["#4a3620", "#8a6a30", "#c8a048", "#f0d078"],
  ["#3a3844", "#66667a", "#9898a8", "#d0d0d8"], ["#241a2c", "#42304a", "#6a4e6e", "#9a7c9c"], ["#6a2a1c", "#a8441e", "#e07430", "#ffb050"], ["#4a4858", "#8a8898", "#c0bec8", "#f0eef0"],
].map(mkRamp);
/** Cloth accents: 6 dyes, 4 steps each (dark->light). */
export const CLOTH: Ramp[] = [
  ["#1c2c58", "#2e4a8c", "#4a76b8", "#86aee0"], ["#4a1630", "#82284a", "#b44868", "#e088a0"], ["#143a34", "#26645a", "#44946e", "#88c898"],
  ["#4a2a14", "#80501e", "#b8802c", "#e8b858"], ["#3a1c50", "#64348e", "#9460b8", "#c898e0"], ["#4a1a1c", "#822826", "#bc4630", "#ec8460"],
].map(mkRamp);
export const LINEN: Ramp = mkRamp(["#5a4a58", "#9a8a90", "#d0c0b0", "#f8ecd4"]);
export const DARKCLOTH: Ramp = mkRamp(["#1a1424", "#2c2438", "#443a50", "#665a70"]);

export const SKY = { day: "#ffffff", dusk: "#e8a070", night: "#2c3470" };

/** Distinct colours across all declared ramps (the report number). */
export function allColours(): string[] {
  const s = new Set<string>(); for (const v of Object.values(H)) for (const c of v) s.add(c);
  for (const r of [...SKIN, ...HAIR, ...CLOTH, LINEN, DARKCLOTH]) for (const c of r) s.add(toHex(c));
  return [...s];
}
export const worldColours = (): string[] => { const s = new Set<string>(); for (const v of Object.values(H)) for (const c of v) s.add(c); return [...s]; };
export { mixC, C };
