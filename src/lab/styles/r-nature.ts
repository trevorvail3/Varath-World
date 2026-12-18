/** R nature props. STUB: delegates to Style D. Contract: makeNature(cfg) returns a painter for NATURE_KINDS, or null for kinds it does not own. */
import type { PropKindX, PropCtx, PropKind } from "../types.ts";
import { PROP_FALLBACK } from "../types.ts";
import type { Sprite } from "../kit.ts";
import { prop as dProp } from "./d-props.ts";
import type { RCfg } from "./r-cfg.ts";
export const NATURE_KINDS: PropKindX[] = ["tree_oak", "tree_pine", "tree_dead", "gallows_oak", "stump", "log", "bush", "bush_berry", "flowers", "tuft", "pebbles", "mushrooms", "reeds", "rock", "ore_node", "fishing_spot", "bridge", "fence", "fence_post", "gate", "hay",
  "cairn", "standing_stone", "stepping_stones", "scramble_log", "scramble_net", "scramble_rope", "scramble_wall"];
export function makeNature(_cfg: RCfg): (kind: PropKindX, v: number, frame: number, ctx: PropCtx) => Sprite {
  return (kind, v, frame) => dProp((PROP_FALLBACK[kind] ?? kind) as PropKind, v, frame);
}
