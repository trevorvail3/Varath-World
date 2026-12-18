/** R buildings. STUB: delegates to Style D. Contract: makeBuilding(cfg) -> sprite sized (w*24) x ((h+up)*24), anchor ay = h*24 + up*24 (base line); makeLit(cfg) -> lit-window overlay of identical size or null. */
import type { BuildingKindX, BuildingKind, LitSprite } from "../types.ts";
import { BUILDING_FALLBACK } from "../types.ts";
import type { Sprite } from "../kit.ts";
import { building as dBuilding } from "./d-build.ts";
import type { RCfg } from "./r-cfg.ts";
export function makeBuilding(_cfg: RCfg): (kind: BuildingKindX) => Sprite { return (k) => dBuilding((BUILDING_FALLBACK[k] ?? k) as BuildingKind); }
export function makeLit(_cfg: RCfg): (kind: BuildingKindX) => LitSprite | null { return () => null; }
