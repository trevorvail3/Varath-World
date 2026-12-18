/** R creatures: Hill Wolf / Moor Hound and Stone Golem. makeCreature(cfg) -> creature(kind, anim, frame, dir), Sprite anchored at the feet centre. */
import type { StyleDef } from "../types.ts";
import type { RCfg } from "./r-cfg.ts";
import { drawHound } from "./r-crea-hound.ts";
import { drawGolem } from "./r-crea-golem.ts";
export function makeCreature(cfg: RCfg): StyleDef["creature"] { return (k, a, f, d) => (k === "hound" ? drawHound(cfg, a, f, d) : drawGolem(cfg, a, f, d)); }
