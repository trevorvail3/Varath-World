/** The contract every visual style implements. Mechanics and scene data are shared; ONLY these painters differ. */
import type { Canvas, Sprite } from "./kit.ts";

export type TerrainKind = "grass" | "forest" | "dirt" | "cobble" | "flag" | "water" | "sand" | "planks" | "field";
/** Extended kinds (R-family only; other styles use TERRAIN_FALLBACK): moss floor, hill rock/outcrop, packed road, city/room wall. */
export type TerrainKindX = TerrainKind | "moss" | "rock" | "road" | "wall";
export const EXT_TERRAIN: TerrainKindX[] = ["moss", "rock", "road", "wall"];
export const TERRAIN_FALLBACK: Record<string, TerrainKindX> = { moss: "grass", rock: "cobble", road: "dirt", wall: "flag" };
export type Dir = "d" | "u" | "l"; // facing down / up / left. The engine mirrors "l" for facing right.
export type Anim = "idle" | "walk" | "attack" | "hurt" | "death";
export type Tod = "day" | "dusk" | "night";

export type PropKind =
  | "tree_oak" | "tree_pine" | "tree_dead" | "stump" | "log" | "bush" | "bush_berry" | "flowers" | "tuft" | "pebbles" | "mushrooms" | "reeds"
  | "rock" | "ore_node" | "fishing_spot" | "fence" | "fence_post" | "gate" | "crate" | "barrel" | "sack" | "hay" | "sign" | "well" | "bench"
  | "stall_food" | "stall_goods" | "anvil" | "forge" | "cookfire" | "campfire" | "torch" | "banner" | "lamp_post"
  | "pillar" | "pillar_broken" | "arch" | "wall_ruin" | "statue" | "gravestone" | "cart" | "bridge";
/** Extended props (R-family): real Varath landmarks and interior furnishings. Other styles draw PROP_FALLBACK instead. */
export type PropKindX = PropKind
  | "standing_stone" | "gallows_oak" | "kiln" | "chest" | "scramble_log" | "scramble_net" | "scramble_rope" | "scramble_wall" | "stepping_stones" | "cairn" | "shrine_altar"
  | "forage_spot" | "fireplace" | "table" | "chair" | "shelf" | "bed" | "rug" | "counter" | "hanging_lamp" | "workbench" | "weapon_rack" | "cauldron";
export type BuildingKind = "shop" | "smithy" | "cookhouse" | "house" | "inn" | "ruin_hall";
export type BuildingKindX = BuildingKind | "ashforge" | "vault";
export const EXT_BUILDINGS: BuildingKindX[] = ["ashforge", "vault"];
export const BUILDING_FALLBACK: Record<string, BuildingKind> = { ashforge: "smithy", vault: "shop" };

/** Footprint in tiles (w x h on the ground) and `up` extra tiles of height rising above it. Sprite = (w*tile) x ((h+up)*tile). */
export interface Shape { w: number; h: number; up: number; blocks: boolean; light?: { dx: number; dy: number; r: number } }
export const PROP_SHAPES: Record<PropKindX, Shape> = {
  tree_oak: { w: 2, h: 1, up: 2, blocks: true }, tree_pine: { w: 1, h: 1, up: 2, blocks: true }, tree_dead: { w: 1, h: 1, up: 2, blocks: true },
  stump: { w: 1, h: 1, up: 0, blocks: true }, log: { w: 2, h: 1, up: 0, blocks: false }, bush: { w: 1, h: 1, up: 0, blocks: true }, bush_berry: { w: 1, h: 1, up: 0, blocks: true },
  flowers: { w: 1, h: 1, up: 0, blocks: false }, tuft: { w: 1, h: 1, up: 0, blocks: false }, pebbles: { w: 1, h: 1, up: 0, blocks: false }, mushrooms: { w: 1, h: 1, up: 0, blocks: false }, reeds: { w: 1, h: 1, up: 1, blocks: false },
  rock: { w: 1, h: 1, up: 0, blocks: true }, ore_node: { w: 1, h: 1, up: 0, blocks: true, light: { dx: 0.5, dy: 0.35, r: 1.7 } }, fishing_spot: { w: 1, h: 1, up: 0, blocks: false },
  fence: { w: 1, h: 1, up: 0, blocks: true }, fence_post: { w: 1, h: 1, up: 0, blocks: true }, gate: { w: 1, h: 1, up: 0, blocks: false },
  crate: { w: 1, h: 1, up: 0, blocks: true }, barrel: { w: 1, h: 1, up: 0, blocks: true }, sack: { w: 1, h: 1, up: 0, blocks: false }, hay: { w: 1, h: 1, up: 0, blocks: true },
  sign: { w: 1, h: 1, up: 1, blocks: true }, well: { w: 2, h: 2, up: 1, blocks: true }, bench: { w: 2, h: 1, up: 0, blocks: true },
  stall_food: { w: 3, h: 1, up: 2, blocks: true }, stall_goods: { w: 3, h: 1, up: 2, blocks: true },
  anvil: { w: 1, h: 1, up: 0, blocks: true }, forge: { w: 2, h: 1, up: 1, blocks: true, light: { dx: 1, dy: 0, r: 4 } }, cookfire: { w: 1, h: 1, up: 0, blocks: true, light: { dx: 0.5, dy: 0.5, r: 4 } },
  campfire: { w: 1, h: 1, up: 0, blocks: true, light: { dx: 0.5, dy: 0.5, r: 5 } }, torch: { w: 1, h: 1, up: 1, blocks: true, light: { dx: 0.5, dy: -0.4, r: 4 } },
  banner: { w: 1, h: 1, up: 2, blocks: true }, lamp_post: { w: 1, h: 1, up: 2, blocks: true, light: { dx: 0.5, dy: -1.4, r: 5 } },
  pillar: { w: 1, h: 1, up: 2, blocks: true }, pillar_broken: { w: 1, h: 1, up: 1, blocks: true }, arch: { w: 3, h: 1, up: 3, blocks: false }, wall_ruin: { w: 2, h: 1, up: 1, blocks: true },
  statue: { w: 1, h: 1, up: 2, blocks: true }, gravestone: { w: 1, h: 1, up: 1, blocks: true }, cart: { w: 2, h: 1, up: 1, blocks: true }, bridge: { w: 1, h: 1, up: 0, blocks: false },
  standing_stone: { w: 1, h: 1, up: 2, blocks: true }, gallows_oak: { w: 2, h: 1, up: 3, blocks: true }, kiln: { w: 2, h: 1, up: 1, blocks: true, light: { dx: 1, dy: 0.35, r: 4 } },
  chest: { w: 1, h: 1, up: 0, blocks: true }, forage_spot: { w: 1, h: 1, up: 0, blocks: false }, scramble_log: { w: 3, h: 1, up: 0, blocks: false }, scramble_net: { w: 2, h: 1, up: 2, blocks: false }, scramble_rope: { w: 1, h: 1, up: 2, blocks: false },
  scramble_wall: { w: 2, h: 1, up: 1, blocks: false }, stepping_stones: { w: 3, h: 1, up: 0, blocks: false }, cairn: { w: 1, h: 1, up: 1, blocks: true }, shrine_altar: { w: 2, h: 1, up: 1, blocks: true, light: { dx: 1, dy: 0.2, r: 3 } },
  fireplace: { w: 2, h: 1, up: 2, blocks: true, light: { dx: 1, dy: 0.2, r: 6 } }, table: { w: 2, h: 1, up: 0, blocks: true }, chair: { w: 1, h: 1, up: 0, blocks: false }, shelf: { w: 2, h: 1, up: 2, blocks: true },
  bed: { w: 2, h: 1, up: 1, blocks: true }, rug: { w: 2, h: 2, up: 0, blocks: false }, counter: { w: 3, h: 1, up: 1, blocks: true }, hanging_lamp: { w: 1, h: 1, up: 2, blocks: false, light: { dx: 0.5, dy: -1.2, r: 5 } },
  workbench: { w: 2, h: 1, up: 1, blocks: true }, weapon_rack: { w: 2, h: 1, up: 2, blocks: true }, cauldron: { w: 1, h: 1, up: 1, blocks: true, light: { dx: 0.5, dy: 0.2, r: 3 } },
};
/** What non-extended styles draw in place of an extended prop (footprint/blocking still come from PROP_SHAPES of the REAL kind). */
export const PROP_FALLBACK: Partial<Record<PropKindX, PropKind>> = {
  standing_stone: "statue", gallows_oak: "tree_dead", kiln: "forge", chest: "crate", scramble_log: "log", scramble_net: "fence", scramble_rope: "sign", scramble_wall: "wall_ruin", stepping_stones: "pebbles", cairn: "rock", shrine_altar: "statue", forage_spot: "tuft",
  fireplace: "forge", table: "bench", chair: "bench", shelf: "crate", bed: "hay", rug: "tuft", counter: "stall_goods", hanging_lamp: "lamp_post", workbench: "anvil", weapon_rack: "fence", cauldron: "cookfire",
};
/** Props drawn flat on the ground (under everything) and props with 2 animation frames. */
export const DECAL_PROPS: PropKindX[] = ["tuft", "flowers", "pebbles", "mushrooms", "bridge", "rug", "stepping_stones"];
export const ANIMATED_PROPS: PropKindX[] = ["tree_oak", "tree_pine", "bush", "bush_berry", "flowers", "tuft", "reeds", "banner", "torch", "campfire", "cookfire", "forge", "fishing_spot", "ore_node", "forage_spot", "kiln", "fireplace", "hanging_lamp", "cauldron", "shrine_altar", "gallows_oak", "lamp_post"];
/** Passed to prop() so fences, walls and gates can join their neighbours: conn bits n=1 e=2 s=4 w=8 (neighbour of the same kind). */
export interface PropCtx { conn: number; x: number; y: number }
/** Buildings: `door` = tile offset (from footprint left) of the door on the bottom row. Lit windows glow at night (`lights`). */
export const BUILDING_SHAPES: Record<BuildingKindX, Shape & { door: number }> = {
  shop: { w: 5, h: 3, up: 3, blocks: true, door: 2 }, smithy: { w: 5, h: 3, up: 3, blocks: true, door: 1, light: { dx: 4, dy: 1.5, r: 5 } },
  cookhouse: { w: 4, h: 3, up: 3, blocks: true, door: 1 }, house: { w: 4, h: 3, up: 3, blocks: true, door: 2 }, inn: { w: 6, h: 3, up: 3, blocks: true, door: 3 },
  ruin_hall: { w: 6, h: 4, up: 3, blocks: true, door: 3 },
  ashforge: { w: 5, h: 3, up: 3, blocks: true, door: 2, light: { dx: 4, dy: 1.5, r: 5 } }, vault: { w: 5, h: 3, up: 3, blocks: true, door: 2 },
};

export type Outfit = "civil" | "light" | "heavy" | "robe";
export type WeaponKind = "none" | "sword" | "bow" | "staff" | "pickaxe";
export type Role = "player" | "merchant" | "smith" | "guard" | "cook" | "villager" | "footpad";
export interface CharSpec { sex: "m" | "f"; skin: number; hair: number; hairStyle: number; outfit: Outfit; weapon: WeaponKind; shield: boolean; role: Role; accent: number;
  /** R-family extras (ignored by A-E): facial hair 0 none, 1 stubble, 2 full, 3 long/braided; body build 0 slim, 1 average, 2 broad. Undefined = decided by the painter from role + sex. */
  beard?: number; build?: number }
export type CreatureKind = "hound" | "golem";

export type IconId =
  | "sword" | "shield" | "bow" | "staff" | "helm" | "plate" | "leather" | "boots" | "ring" | "potion" | "fish" | "bread" | "ore" | "bar" | "log" | "coin" | "scroll" | "gem" | "pickaxe" | "hatchet" | "rod" | "key" | "herb" | "arrow" | "hammer"
  | "s_mining" | "s_smithing" | "s_woodcutting" | "s_fishing" | "s_cooking" | "s_attack" | "s_strength" | "s_defence" | "s_magic" | "s_ranged" | "s_hitpoints" | "s_crafting"
  | "ui_close" | "ui_gear" | "ui_pack" | "ui_quest" | "ui_skills" | "ui_chat" | "ui_heart" | "ui_mana" | "ui_lock";
export const ICON_IDS_BASE: IconId[] = [
  "sword", "shield", "bow", "staff", "helm", "plate", "leather", "boots", "ring", "potion", "fish", "bread", "ore", "bar", "log", "coin", "scroll", "gem", "pickaxe", "hatchet", "rod", "key", "herb", "arrow", "hammer",
  "s_mining", "s_smithing", "s_woodcutting", "s_fishing", "s_cooking", "s_attack", "s_strength", "s_defence", "s_magic", "s_ranged", "s_hitpoints", "s_crafting",
  "ui_close", "ui_gear", "ui_pack", "ui_quest", "ui_skills", "ui_chat", "ui_heart", "ui_mana", "ui_lock",
];

/** Extended icon set (R-family): more weapons/armour/tools/food/potions/ores/skills, quest indicators and interface actions. */
export type IconIdExt =
  | "dagger" | "axe" | "mace" | "crossbow" | "gloves" | "cape" | "knife" | "tongs" | "meat" | "apple" | "cheese" | "potion_mana" | "ore_coal" | "ore_copper" | "log_oak" | "fish_raw" | "coin_stack"
  | "s_prayer" | "s_thieving" | "s_agility" | "s_farming" | "s_hunter" | "q_new" | "q_active" | "q_done" | "ui_buy" | "ui_sell" | "ui_equip" | "ui_check" | "ui_info" | "ui_map" | "ui_book" | "ui_up";
export const ICON_IDS_EXT: IconIdExt[] = ["dagger", "axe", "mace", "crossbow", "gloves", "cape", "knife", "tongs", "meat", "apple", "cheese", "potion_mana", "ore_coal", "ore_copper", "log_oak", "fish_raw", "coin_stack",
  "s_prayer", "s_thieving", "s_agility", "s_farming", "s_hunter", "q_new", "q_active", "q_done", "ui_buy", "ui_sell", "ui_equip", "ui_check", "ui_info", "ui_map", "ui_book", "ui_up"];
export const ICON_FALLBACK: Record<IconIdExt, IconId> = { dagger: "sword", axe: "hatchet", mace: "hammer", crossbow: "bow", gloves: "leather", cape: "leather", knife: "sword", tongs: "hammer", meat: "bread", apple: "herb", cheese: "bread", potion_mana: "potion", ore_coal: "ore", ore_copper: "ore", log_oak: "log", fish_raw: "fish", coin_stack: "coin",
  s_prayer: "s_magic", s_thieving: "s_attack", s_agility: "s_strength", s_farming: "herb", s_hunter: "s_ranged", q_new: "ui_quest", q_active: "ui_quest", q_done: "ui_quest", ui_buy: "coin", ui_sell: "coin", ui_equip: "ui_gear", ui_check: "ui_quest", ui_info: "ui_chat", ui_map: "scroll", ui_book: "scroll", ui_up: "ui_pack" };
export type AnyIcon = IconId | IconIdExt;
export const ICON_IDS: IconId[] = ICON_IDS_BASE;

export interface TerrainCtx { x: number; y: number; scene?: string; /** Neighbours with extended kinds mapped to base kinds (what A-E expect); R-family styles read `nbx`. */
  nb: Record<"n" | "ne" | "e" | "se" | "s" | "sw" | "w" | "nw", TerrainKind>; nbx: Record<"n" | "ne" | "e" | "se" | "s" | "sw" | "w" | "nw", TerrainKindX>; frame: number }

export interface LightSpec {
  /** Overlay colour + alpha per time of day (alpha 0 = none). Applied with `multiply`. */
  ambient: Record<Tod, { color: string; alpha: number }>;
  /** Interior scenes: ambient per time of day (optional; falls back to `ambient`). */
  indoor?: Record<Tod, { color: string; alpha: number }>;
  /** Light colour for point lights (torches, forge, windows) at night/dusk. */
  glow: string;
  /** Number of hard bands the glow is quantised into (pixel-art friendly). 0 = no point lights. */
  bands: number;
}

/** Lit-window overlay: same size as the building sprite, only the lit panes/door spill on transparent. Drawn above the night multiply. `lights` are glow centres in sprite pixels. */
export interface LitSprite { c: Canvas; lights: { x: number; y: number; r: number }[] }
export interface StyleDef {
  id: "a" | "b" | "c" | "d" | "e" | "r1" | "r2" | "r3";
  /** true = implements extended terrain/props/buildings/icons, positional terrain variants, lit overlays (the R family). */
  ext?: boolean;
  /** Deterministic position-aware terrain variant (so tiles never repeat on a 4-cycle). Engine caches by the returned number. */
  terrainVariant?(kind: TerrainKindX, x: number, y: number): number;
  buildingLit?(kind: BuildingKindX): LitSprite | null;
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
  terrain(kind: TerrainKindX, variant: number, ctx: TerrainCtx): Canvas;           // exactly tile x tile
  prop(kind: PropKindX, variant: number, frame: number, ctx?: PropCtx): Sprite;                    // sized by PROP_SHAPES
  building(kind: BuildingKindX): Sprite;                                            // sized by BUILDING_SHAPES
  character(spec: CharSpec, anim: Anim, frame: number, dir: Dir): Sprite;          // anchor = feet centre
  creature(kind: CreatureKind, anim: Anim, frame: number, dir: Dir): Sprite;
  icon(id: AnyIcon): Canvas;                                                        // square, native 16..32 px
  light: LightSpec;
  /** Floating combat text + damage colour conventions. */
  fx: { hit: string; crit: string; heal: string; font: string; px: number };
  /** UI: CSS injected under `.lab-ui[data-style="x"]` plus optional generated image variables (data URLs). */
  ui: { css: string; vars?: () => Record<string, string>; fontStack: string };
}

/**
 * Gathering-resource variant encoding (Phase 0.5C, painters in styles/r-resources.ts). No engine change: state and tier ride in the prop variant `v`.
 *   ore_node / fishing_spot / forage_spot :  v = tier (0..7) + 8 * depleted      (resV)  — v 0 = tier 0, active: the legacy ore_node.
 *   tree_oak / tree_pine / tree_dead      :  v = species (0..15) + 16 * felled + 32 * harvestable  (treeV) — plain species v (no flags) = decorative scenery.
 */
export const RES = { TIER_MASK: 7, DEPLETED: 8, TREE_SPECIES_MASK: 15, TREE_FELLED: 16, TREE_HARVEST: 32 } as const;
export const resV = (tier: number, depleted = false): number => (tier & RES.TIER_MASK) | (depleted ? RES.DEPLETED : 0);
export const treeV = (species: number, felled = false, harvestable = true): number => (species & RES.TREE_SPECIES_MASK) | (felled ? RES.TREE_FELLED : 0) | (harvestable ? RES.TREE_HARVEST : 0);
