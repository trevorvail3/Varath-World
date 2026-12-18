/** Shared configuration for the three R interpretations. Painters receive an RCfg and must read ALL colours from cfg.pal and ALL mood-dependent amounts from cfg.mood. */
import { buildPal, GRADES, type Pal } from "./r-pal.ts";
import type { LightSpec } from "../types.ts";

/** Terrain variant encoding (see r.ts terrainVariant): variant = tone * TV_N + shape. `shape` seeds the tile's detail; `tone` (0..TV_TONES-1) shifts the base ramp bias by (tone-1)*TONE_STEP so large areas breathe instead of tiling. */
export const TV_N = 8, TV_TONES = 3, TONE_STEP = 0.55;
export interface Mood {
  /** 0..1 how weathered man-made things are: moss on stone, cracked plaster, sagging thatch, missing tiles, lichen. */
  weather: number;
  /** 0..1 vegetation richness: flower clumps, bush fullness, canopy density, grass tuft density. */
  lush: number;
  /** 0..1 how dark/dense tree canopy shading under trees and in forest floor. */
  canopy: number;
  /** Palette warmth of artificial light (hex) used for window glow, torches. */
  glowWarm: string;
}
export interface RCfg { id: "r1" | "r2" | "r3"; name: string; tagline: string; pal: Pal; mood: Mood; light: LightSpec }

const mkCfg = (id: "r1" | "r2" | "r3", name: string, tagline: string, mood: Mood, light: LightSpec): RCfg => ({ id, name, tagline, pal: buildPal(GRADES[id]), mood, light });
export const CFG: Record<"r1" | "r2" | "r3", RCfg> = {
  r1: mkCfg("r1", "Classic Medieval Fantasy", "Warm natural colour, traditional timber-and-stone architecture, restrained lighting, maximum readability.", { weather: 0.22, lush: 0.85, canopy: 0.45, glowWarm: "#ffb860" },
    { ambient: { day: { color: "#ffffff", alpha: 0 }, dusk: { color: "#f0a878", alpha: 0.28 }, night: { color: "#34407e", alpha: 0.6 } }, indoor: { day: { color: "#e8c8a0", alpha: 0.2 }, dusk: { color: "#d8a070", alpha: 0.32 }, night: { color: "#4a3a58", alpha: 0.5 } }, glow: "#ffb860", bands: 5 }),
  r2: mkCfg("r2", "Atmospheric Medieval Fantasy", "Muted natural colour, ancient forest, weathered architecture, dramatic composition, warm artificial light.", { weather: 0.85, lush: 0.55, canopy: 0.85, glowWarm: "#ffa850" },
    { ambient: { day: { color: "#bccac8", alpha: 0.24 }, dusk: { color: "#a85f78", alpha: 0.5 }, night: { color: "#18205a", alpha: 0.72 } }, indoor: { day: { color: "#c8a888", alpha: 0.34 }, dusk: { color: "#b88060", alpha: 0.44 }, night: { color: "#2e2840", alpha: 0.62 } }, glow: "#ffa850", bands: 5 }),
  r3: mkCfg("r3", "Premium Medieval Fantasy", "The recommended balance: R1's readable warmth with R2's weathered depth and mood; the sustainable production target.", { weather: 0.62, lush: 0.72, canopy: 0.65, glowWarm: "#ffb058" },
    { ambient: { day: { color: "#e6ecea", alpha: 0.08 }, dusk: { color: "#d08a78", alpha: 0.42 }, night: { color: "#26316e", alpha: 0.7 } }, indoor: { day: { color: "#d8b894", alpha: 0.26 }, dusk: { color: "#c89068", alpha: 0.38 }, night: { color: "#3a3248", alpha: 0.56 } }, glow: "#ffb058", bands: 5 }),
};
