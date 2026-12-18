/**
 * The R family: three interpretations of ONE visual language ("Medieval Pixel Fantasy"). They share every painter; only `cfg` (palette grade,
 * mood, light spec) differs, so proportions, perspective, sprite rules, interface language and systems are identical by construction.
 */
import type { StyleDef, TerrainKindX } from "../types.ts";
import { CFG, TV_N, TV_TONES, type RCfg } from "./r-cfg.ts";
import { makeTerrain } from "./r-terrain.ts";
import { terrainDerivedHex } from "./r-terrain-util.ts";
import { makeNature, NATURE_KINDS } from "./r-nature.ts";
import { makeProps } from "./r-props.ts";
import { makeBuilding, makeLit } from "./r-build.ts";
import { makeCharacter } from "./r-char.ts";
import { makeCreature } from "./r-crea.ts";
import { makeIcon } from "./r-icons.ts";
import { makeUi } from "./r-ui.ts";
import { h2, vn } from "./d-kit.ts";

/** Deterministic, aperiodic terrain variant: golden-ratio lattice picks the shape (neighbours always differ, no short period), smooth value noise picks a tone patch (large areas drift). */
const KSEED: Record<string, number> = { grass: 1, moss: 2, forest: 3, dirt: 4, road: 5, rock: 6, sand: 7, cobble: 8, flag: 9, planks: 10, field: 11, water: 12, wall: 13 };
function ih(x: number, y: number, s: number): number { let h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(s | 0, 2147483647)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return (h ^ (h >>> 16)) >>> 0; }
export function terrainVariant(kind: TerrainKindX, x: number, y: number): number {
  const s = KSEED[kind] ?? 0, N = TV_N;
  const raw = (a: number, b: number) => ih(a, b, s + 7) % N;
  let shape = raw(x, y); const sl = raw(x - 1, y), su = raw(x, y - 1);
  // never repeat the left or upper neighbour's shape: aperiodic, no visible lattice
  if (shape === sl || shape === su) { const step = 1 + (ih(x, y, s + 99) % (N - 1)); for (let i = 0; i < N; i++) { shape = (shape + step + i) % N; if (shape !== sl && shape !== su) break; } }
  const m = vn(x / 6.5 + s * 3.1, y / 6.5 - s * 1.7, 40 + s); const tone = Math.min(TV_TONES - 1, Math.floor(m * TV_TONES * 0.999)); void h2;
  // columns/rows share a kind-independent hash so a water tile and the land tile across its edge agree where a bank headland sits (see r-terrain shoreBump)
  const ex = (ih(x, 0, 5) & 7) + 8 * (ih(0, y, 6) & 7);
  return ex * TV_N * TV_TONES + tone * TV_N + shape;
}

function make(cfg: RCfg): StyleDef {
  const terrain = makeTerrain(cfg), nature = makeNature(cfg), props = makeProps(cfg), building = makeBuilding(cfg), lit = makeLit(cfg), character = makeCharacter(cfg), creature = makeCreature(cfg), icon = makeIcon(cfg), ui = makeUi(cfg);
  const natureSet = new Set<string>(NATURE_KINDS);
  const cols = [...new Set([...cfg.pal.all(), ...terrainDerivedHex(cfg)])];
  return {
    id: cfg.id, ext: true, name: cfg.name, tagline: cfg.tagline,
    description: [
      "Medieval Pixel Fantasy: 24 px tiles, three-quarter top-down, light from the top-left everywhere, every material a named 5-step hue-shifted ramp (cool violet shadows, warm cream lights). Style D's rig, ramps and animation language are the base.",
      "R1 / R2 / R3 share every painter and differ only by palette grade, weathering, vegetation richness and light spec, so they are three moods of one world rather than three art styles.",
      "Terrain is aperiodic (golden-ratio variant lattice + tone patches), transitions are authored per neighbour, buildings use regional architecture palettes and glow from the inside at dusk and night.",
    ],
    limitations: [], tile: 24, preferredTilePx: 40, palette: cols,
    frames: { idle: 4, walk: 6, attack: 4, hurt: 2, death: 5 }, frameMs: { idle: 420, walk: 72, attack: 115, hurt: 170, death: 190 }, waterFrames: 4,
    terrainVariant, terrain,
    prop: (k, v, f, c) => (natureSet.has(k) ? nature(k, v, f, c ?? { conn: 0, x: 0, y: 0 }) : props(k, v, f, c ?? { conn: 0, x: 0, y: 0 })),
    building, buildingLit: lit, character, creature, icon,
    light: cfg.light, fx: { hit: "#fff4d0", crit: "#ffd040", heal: "#8fe08a", font: "Georgia, serif", px: 13 }, ui,
  };
}
export const R1 = make(CFG.r1), R2 = make(CFG.r2), R3 = make(CFG.r3);
