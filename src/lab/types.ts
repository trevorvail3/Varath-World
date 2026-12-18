/** The contract every visual style implements. Mechanics and scene data are shared; ONLY these painters differ. */
import type { Canvas, Sprite } from "./kit.ts";

export type TerrainKind = "grass" | "forest" | "dirt" | "cobble" | "flag" | "water" | "sand" | "planks" | "field";
export type Dir = "d" | "u" | "l"; // facing down / up / left. The engine mirrors "l" for facing right.
export type Anim = "idle" | "walk" | "attack" | "hurt" | "death";
export type Tod = "day" | "dusk" | "night";

export type PropKind =
  | "tree_oak" | "tree_pine" | "tree_dead" | "stump" | "log" | "bush" | "bush_berry" | "flowers" | "tuft" | "pebbles" | "mushrooms" | "reeds"
  | "rock" | "ore_node" | "fishing_spot" | "fence" | "fence_post" | "gate" | "crate" | "barrel" | "sack" | "hay" | "sign" | "well" | "bench"
  | "stall_food" | "stall_goods" | "anvil" | "forge" | "cookfire" | "campfire" | "torch" | "banner" | "lamp_post"
  | "pillar" | "pillar_broken" | "arch" | "wall_ruin" | "statue" | "gravestone" | "cart" | "bridge";
export type BuildingKind = "shop" | "smithy" | "cookhouse" | "house" | "inn" | "ruin_hall";

/** Footprint in tiles (w x h on the ground) and `up` extra tiles of height rising above it. Sprite = (w*tile) x ((h+up)*tile). */
export interface Shape { w: number; h: number; up: number; blocks: boolean; light?: { dx: number; dy: number; r: number } }
export const PROP_SHAPES: Record<PropKind, Shape> = {
  tree_oak: { w: 2, h: 1, up: 2, blocks: true }, tree_pine: { w: 1, h: 1, up: 2, blocks: true }, tree_dead: { w: 1, h: 1, up: 2, blocks: true },
  stump: { w: 1, h: 1, up: 0, blocks: true }, log: { w: 2, h: 1, up: 0, blocks: false }, bush: { w: 1, h: 1, up: 0, blocks: true }, bush_berry: { w: 1, h: 1, up: 0, blocks: true },
  flowers: { w: 1, h: 1, up: 0, blocks: false }, tuft: { w: 1, h: 1, up: 0, blocks: false }, pebbles: { w: 1, h: 1, up: 0, blocks: false }, mushrooms: { w: 1, h: 1, up: 0, blocks: false }, reeds: { w: 1, h: 1, up: 1, blocks: false },
  rock: { w: 1, h: 1, up: 0, blocks: true }, ore_node: { w: 1, h: 1, up: 0, blocks: true }, fishing_spot: { w: 1, h: 1, up: 0, blocks: false },
  fence: { w: 1, h: 1, up: 0, blocks: true }, fence_post: { w: 1, h: 1, up: 0, blocks: true }, gate: { w: 1, h: 1, up: 0, blocks: false },
  crate: { w: 1, h: 1, up: 0, blocks: true }, barrel: { w: 1, h: 1, up: 0, blocks: true }, sack: { w: 1, h: 1, up: 0, blocks: false }, hay: { w: 1, h: 1, up: 0, blocks: true },
  sign: { w: 1, h: 1, up: 1, blocks: true }, well: { w: 2, h: 2, up: 1, blocks: true }, bench: { w: 2, h: 1, up: 0, blocks: true },
  stall_food: { w: 3, h: 1, up: 2, blocks: true }, stall_goods: { w: 3, h: 1, up: 2, blocks: true },
  anvil: { w: 1, h: 1, up: 0, blocks: true }, forge: { w: 2, h: 1, up: 1, blocks: true, light: { dx: 1, dy: 0, r: 4 } }, cookfire: { w: 1, h: 1, up: 0, blocks: true, light: { dx: 0.5, dy: 0.5, r: 4 } },
  campfire: { w: 1, h: 1, up: 0, blocks: true, light: { dx: 0.5, dy: 0.5, r: 5 } }, torch: { w: 1, h: 1, up: 1, blocks: true, light: { dx: 0.5, dy: -0.4, r: 4 } },
  banner: { w: 1, h: 1, up: 2, blocks: true }, lamp_post: { w: 1, h: 1, up: 2, blocks: true, light: { dx: 0.5, dy: -1.4, r: 5 } },
  pillar: { w: 1, h: 1, up: 2, blocks: true }, pillar_broken: { w: 1, h: 1, up: 1, blocks: true }, arch: { w: 3, h: 1, up: 3, blocks: false }, wall_ruin: { w: 2, h: 1, up: 1, blocks: true },
  statue: { w: 1, h: 1, up: 2, blocks: true }, gravestone: { w: 1, h: 1, up: 1, blocks: true }, cart: { w: 2, h: 1, up: 1, blocks: true }, bridge: { w: 1, h: 1, up: 0, blocks: false },
};
/** Buildings: `door` = tile offset (from footprint left) of the door on the bottom row. Lit windows glow at night (`lights`). */
export const BUILDING_SHAPES: Record<BuildingKind, Shape & { door: number }> = {
  shop: { w: 5, h: 3, up: 3, blocks: true, door: 2 }, smithy: { w: 5, h: 3, up: 3, blocks: true, door: 1, light: { dx: 4, dy: 1.5, r: 5 } },
  cookhouse: { w: 4, h: 3, up: 3, blocks: true, door: 1 }, house: { w: 4, h: 3, up: 3, blocks: true, door: 2 }, inn: { w: 6, h: 3, up: 3, blocks: true, door: 3 },
  ruin_hall: { w: 6, h: 4, up: 3, blocks: true, door: 3 },
};

export type Outfit = "civil" | "light" | "heavy" | "robe";
export type WeaponKind = "none" | "sword" | "bow" | "staff" | "pickaxe";
export type Role = "player" | "merchant" | "smith" | "guard" | "cook" | "villager" | "footpad";
export interface CharSpec { sex: "m" | "f"; skin: number; hair: number; hairStyle: number; outfit: Outfit; weapon: WeaponKind; shield: boolean; role: Role; accent: number }
export type CreatureKind = "hound" | "golem";

export type IconId =
  | "sword" | "shield" | "bow" | "staff" | "helm" | "plate" | "leather" | "boots" | "ring" | "potion" | "fish" | "bread" | "ore" | "bar" | "log" | "coin" | "scroll" | "gem" | "pickaxe" | "hatchet" | "rod" | "key" | "herb" | "arrow" | "hammer"
  | "s_mining" | "s_smithing" | "s_woodcutting" | "s_fishing" | "s_cooking" | "s_attack" | "s_strength" | "s_defence" | "s_magic" | "s_ranged" | "s_hitpoints" | "s_crafting"
  | "ui_close" | "ui_gear" | "ui_pack" | "ui_quest" | "ui_skills" | "ui_chat" | "ui_heart" | "ui_mana" | "ui_lock";
export const ICON_IDS: IconId[] = [
  "sword", "shield", "bow", "staff", "helm", "plate", "leather", "boots", "ring", "potion", "fish", "bread", "ore", "bar", "log", "coin", "scroll", "gem", "pickaxe", "hatchet", "rod", "key", "herb", "arrow", "hammer",
  "s_mining", "s_smithing", "s_woodcutting", "s_fishing", "s_cooking", "s_attack", "s_strength", "s_defence", "s_magic", "s_ranged", "s_hitpoints", "s_crafting",
  "ui_close", "ui_gear", "ui_pack", "ui_quest", "ui_skills", "ui_chat", "ui_heart", "ui_mana", "ui_lock",
];

export interface TerrainCtx { x: number; y: number; nb: Record<"n" | "ne" | "e" | "se" | "s" | "sw" | "w" | "nw", TerrainKind>; frame: number }

export interface LightSpec {
  /** Overlay colour + alpha per time of day (alpha 0 = none). Applied with `multiply`. */
  ambient: Record<Tod, { color: string; alpha: number }>;
  /** Light colour for point lights (torches, forge, windows) at night/dusk. */
  glow: string;
  /** Number of hard bands the glow is quantised into (pixel-art friendly). 0 = no point lights. */
  bands: number;
}

export interface StyleDef {
  id: "a" | "b" | "c" | "d" | "e";
  name: string; tagline: string;
  /** What defines this style (shown in the lab), and honest limitations of the prototype. */
  description: string[]; limitations: string[];
  /** Native pixels per map tile, and the integer scale the engine should aim for at ~390 px phone width. */
  tile: number; preferredTilePx: number;
  /** Palette actually used for the world (for the report). */
  palette: string[];
  /** How many frames each animation has and ms per frame. */
  frames: Record<Anim, number>; frameMs: Record<Anim, number>;
  waterFrames: number;
  terrain(kind: TerrainKind, variant: number, ctx: TerrainCtx): Canvas;           // exactly tile x tile
  prop(kind: PropKind, variant: number, frame: number): Sprite;                    // sized by PROP_SHAPES
  building(kind: BuildingKind): Sprite;                                            // sized by BUILDING_SHAPES
  character(spec: CharSpec, anim: Anim, frame: number, dir: Dir): Sprite;          // anchor = feet centre
  creature(kind: CreatureKind, anim: Anim, frame: number, dir: Dir): Sprite;
  icon(id: IconId): Canvas;                                                        // square, native 16..32 px
  light: LightSpec;
  /** Floating combat text + damage colour conventions. */
  fx: { hit: string; crit: string; heal: string; font: string; px: number };
  /** UI: CSS injected under `.lab-ui[data-style="x"]` plus optional generated image variables (data URLs). */
  ui: { css: string; vars?: () => Record<string, string>; fontStack: string };
}
