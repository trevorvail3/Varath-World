/** R characters. STUB: delegates to Style D. Contract: makeCharacter(cfg) -> character(spec, anim, frame, dir) Sprite anchored at feet centre. */
import type { StyleDef } from "../types.ts";
import { character as dChar } from "./d-char.ts";
import type { RCfg } from "./r-cfg.ts";
export function makeCharacter(_cfg: RCfg): StyleDef["character"] { return (s, a, f, d) => dChar(s, a, f, d); }
