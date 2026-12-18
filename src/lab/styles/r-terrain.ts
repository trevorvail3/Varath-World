/** R terrain painters. STUB: delegates to Style D until replaced. Contract: makeTerrain(cfg) returns terrain(kind, variant, ctx) -> exactly 24x24 canvas. Uses ctx.nbx (extended neighbour kinds). */
import type { StyleDef, TerrainKind } from "../types.ts";
import { TERRAIN_FALLBACK } from "../types.ts";
import { terrain as dTerrain } from "./d-terrain.ts";
import type { RCfg } from "./r-cfg.ts";
export function makeTerrain(_cfg: RCfg): StyleDef["terrain"] {
  return (kind, v, ctx) => dTerrain((TERRAIN_FALLBACK[kind] ?? kind) as TerrainKind, v % 4, ctx);
}
