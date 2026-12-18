/** R settlement / landmark / ruin / interior props. STUB: delegates to Style D. Contract: makeProps(cfg) returns a painter for every kind NOT in NATURE_KINDS. */
import type { PropKindX, PropCtx, PropKind } from "../types.ts";
import { PROP_FALLBACK } from "../types.ts";
import type { Sprite } from "../kit.ts";
import { prop as dProp } from "./d-props.ts";
import type { RCfg } from "./r-cfg.ts";
export function makeProps(_cfg: RCfg): (kind: PropKindX, v: number, frame: number, ctx: PropCtx) => Sprite {
  return (kind, v, frame) => dProp((PROP_FALLBACK[kind] ?? kind) as PropKind, v, frame);
}
