/** R creatures. STUB: delegates to Style D. Contract: makeCreature(cfg) -> creature(kind, anim, frame, dir) Sprite anchored at feet centre. */
import type { StyleDef } from "../types.ts";
import { creature as dCrea } from "./d-crea.ts";
import type { RCfg } from "./r-cfg.ts";
export function makeCreature(_cfg: RCfg): StyleDef["creature"] { return (k, a, f, d) => dCrea(k, a, f, d); }
