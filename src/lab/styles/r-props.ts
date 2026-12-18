/** R settlement / landmark / ruin / interior props. Contract: makeProps(cfg) returns a painter for every kind NOT in NATURE_KINDS. Cached per cfg.id. */
import type { PropKindX, PropCtx } from "../types.ts";
import { PROP_SHAPES } from "../types.ts";
import type { Sprite } from "../kit.ts";
import type { RCfg } from "./r-cfg.ts";
import { Buf } from "./d-kit.ts";
import { T, type PC, type PR, type Painter } from "./r-props-kit.ts";
import * as A from "./r-props-a.ts";
import * as B from "./r-props-b.ts";
import * as Cc from "./r-props-c.ts";
import * as D from "./r-props-d.ts";

const REG: Partial<Record<PropKindX, Painter>> = {
  crate: A.crate, barrel: A.barrel, sack: A.sack, sign: A.sign, bench: A.bench, anvil: A.anvil, chest: A.chest, cart: A.cart, torch: A.torch, banner: A.banner, lamp_post: A.lamp_post, campfire: A.campfire, cookfire: A.cookfire,
  well: B.well, stall_food: B.stall_food, stall_goods: B.stall_goods, forge: B.forge, kiln: B.kiln, shrine_altar: B.shrine_altar,
  pillar: Cc.pillar, pillar_broken: Cc.pillar_broken, arch: Cc.arch, wall_ruin: Cc.wall_ruin, statue: Cc.statue, gravestone: Cc.gravestone,
  fireplace: D.fireplace, table: D.table, chair: D.chair, shelf: D.shelf, bed: D.bed, rug: D.rug, counter: D.counter, hanging_lamp: D.hanging_lamp, workbench: D.workbench, weapon_rack: D.weapon_rack, cauldron: D.cauldron,
};
const VARIANTS = 4;

export function makeProps(cfg: RCfg): (kind: PropKindX, v: number, frame: number, ctx: PropCtx) => Sprite {
  const cache = new Map<string, Sprite>();
  return (kind, v, frame, ctx) => {
    const sh = PROP_SHAPES[kind]; const vv = ((v % VARIANTS) + VARIANTS) % VARIANTS; const f = frame & 1;
    const conn = kind === "wall_ruin" ? (ctx?.conn ?? 0) & 15 : 0; const key = `${kind}|${vv}|${f}|${conn}`;
    const hit = cache.get(key); if (hit) return hit;
    const W = sh.w * T, H = (sh.h + sh.up) * T; const b = new Buf(W, H);
    const pc: PC = { b, W, H, gy: H - 3, v: vv, f, cfg, pal: cfg.pal, P: cfg.pal.R as PR, wx: cfg.mood.weather, conn, glow: 0 };
    const p = REG[kind]; if (p) p(pc);
    const s: Sprite = { c: b.toCanvas(), ax: W >> 1, ay: H }; cache.set(key, s); return s;
  };
}
