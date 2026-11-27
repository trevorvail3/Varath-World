/**
 * The bridge to Varath canon.
 *
 * The RPG does not copy the world's data: it reads the same files Varath World
 * reads (`../../src/content`), which were themselves generated from the idle
 * game. Item names, descriptions, stats, monster stats and drop tables, the
 * lore fragments and the Devotion spellbook all come from there, so a sword is
 * the same sword in every Varath game. This file only *adapts* that data to a
 * real-time first-person game: weapon kinds, weights, and a damage scale.
 */

import { items as canonItems } from "../../src/content/items.ts";
import { monsters as canonMonsters } from "../../src/content/monsters.ts";
import { lore as canonLore } from "../../src/content/lore.ts";
import { spells as canonSpells } from "../../src/content/spells.ts";
import { factions as canonFactions } from "../../src/content/factions.ts";

export type EquipSlot = "mainhand" | "offhand" | "helmet" | "armor" | "legs" | "boots" | "ring" | "necklace" | "cape";
export const EQUIP_SLOTS: EquipSlot[] = ["mainhand", "offhand", "helmet", "armor", "legs", "boots", "cape", "necklace", "ring"];
export type WeaponKind = "sword" | "dagger" | "spear" | "hammer" | "claymore" | "bow" | "staff" | "tool";

export interface Item {
  id: string;
  name: string;
  desc: string;
  icon: string;
  cat: string;
  /** Broad inventory tab. */
  group: "Weapons" | "Apparel" | "Potions" | "Food" | "Books" | "Keys" | "Misc" | "Ammo";
  value: number;
  weight: number;
  slot?: EquipSlot;
  kind?: WeaponKind;
  twoHand?: boolean;
  acc: number;
  dmg: number;
  def: number;
  /** Canon swing time in ms (OSRS-style); used to scale swing speed. */
  speed: number;
  tier: number;
  heals: number;
  rarity: string;
  quest: boolean;
  stack: boolean;
  /** Potion / tome effect, for RPG-only behaviour. */
  use?: { type: "grace" | "stamina" | "buff" | "tome" | "heal"; amount?: number; spell?: string; buff?: string };
  /** Light vs heavy armour — drives which skill trains when you are struck. */
  armourClass?: "light" | "heavy" | "robe";
}

const TIER_FROM_NAME: [RegExp, number][] = [
  [/^Knucklestone/, 1], [/^Ashiron/, 3], [/^Ribstone/, 4], [/^Spinite/, 5], [/^Goldbound/, 5],
  [/^Bloodore/, 6], [/^Palesteel/, 7], [/^Voidstone/, 9], [/^Hearthite/, 10], [/^Ascendant/, 11],
];

/** Colour of a metal on the canon material ladder — read by the viewmodel. */
export const TIER_COLOR: Record<number, number> = {
  0: 0x8a8070, 1: 0x8f8574, 2: 0x8f8574, 3: 0x5c5f66, 4: 0xd9d2bf, 5: 0x8fa2b8,
  6: 0x9b3a32, 7: 0xc8ccd4, 8: 0xc8ccd4, 9: 0x3b2f4a, 10: 0xe08a3a, 11: 0xf2d27a,
};

function kindOf(id: string, d: Record<string, unknown>): WeaponKind | undefined {
  if (d.ranged) return "bow";
  if (d.magic) return "staff";
  const wt = d.wepType as string | undefined;
  if (wt === "dagger" || wt === "spear" || wt === "hammer" || wt === "claymore") return wt;
  if (/pickaxe|hatchet|rod_/.test(id)) return "tool";
  if (/flail|maul/.test(id)) return "hammer";
  return "sword";
}

const WEIGHT: Record<string, number> = {
  sword: 9, dagger: 2.5, spear: 11, hammer: 13, claymore: 19, bow: 6, staff: 8, tool: 7,
  helmet: 4, armor: 16, legs: 9, boots: 4, offhand: 9, ring: 0.2, necklace: 0.4, cape: 1.5,
};

function adapt(raw: Record<string, unknown>): Item {
  const id = raw.id as string;
  const name = raw.name as string;
  const cat = (raw.cat as string) ?? "Misc";
  const slot = raw.slot as string | undefined;
  const wearable = slot && (["mainhand", "offhand", "helmet", "armor", "legs", "boots", "ring", "necklace", "cape"] as string[]).includes(slot);
  let tier = (raw.tier as number) ?? 0;
  if (!tier) {
    const m = /_(\d+)$/.exec(id);
    if (m) tier = +m[1]!;
    else for (const [re, t] of TIER_FROM_NAME) if (re.test(name)) { tier = t; break; }
  }
  const kind = slot === "mainhand" ? kindOf(id, raw) : undefined;
  let group: Item["group"] = "Misc";
  if (slot === "mainhand") group = "Weapons";
  else if (wearable) group = "Apparel";
  else if (slot === "ammo" || cat === "Arrows") group = "Ammo";
  else if (cat === "Potions" || cat === "Combat Items") group = "Potions";
  else if (raw.heals) group = "Food";
  else if (/key/i.test(id)) group = "Keys";
  let armourClass: Item["armourClass"];
  if (wearable && slot !== "mainhand" && slot !== "ring" && slot !== "necklace" && slot !== "cape") {
    if (/^mag_|prophet_|robe|witch/.test(id)) armourClass = "robe";
    else if (/leath|cured|hard_|master_|rng_|greenhood|trail_|pale_|prosp|lumber|angler|farmer/.test(id)) armourClass = "light";
    else armourClass = "heavy";
  }
  let weight = 0.5;
  if (kind) weight = WEIGHT[kind] ?? 6;
  else if (wearable && slot) weight = (WEIGHT[slot] ?? 3) * (armourClass === "heavy" ? 1 : 0.5);
  else if (cat === "Ores" || cat === "Bars" || cat === "Logs") weight = 2;
  else if (group === "Ammo" || id === "worn_coin") weight = 0;
  else if (group === "Potions") weight = 0.4;
  const it: Item = {
    id, name, cat, group, tier,
    desc: (raw.description as string) ?? "",
    icon: (raw.icon as string) ?? "•",
    value: (raw.sell as number) ?? 1,
    weight,
    acc: (raw.acc as number) ?? 0,
    dmg: (raw.dmg as number) ?? 0,
    def: (raw.def as number) ?? 0,
    speed: (raw.speed as number) ?? (kind === "dagger" ? 1700 : kind === "bow" ? 2400 : 2600),
    heals: (raw.heals as number) ?? 0,
    rarity: (raw.rarity as string) ?? (cat.startsWith("Legendary") ? "legendary" : "common"),
    quest: cat === "Quest",
    stack: true,
  };
  if (wearable) it.slot = slot as EquipSlot;
  if (kind) it.kind = kind;
  if (raw.twoHand) it.twoHand = true;
  if (armourClass) it.armourClass = armourClass;
  // Canon potions that mean something in real-time play.
  if (id === "health_elixir") it.use = { type: "heal", amount: 50 };
  if (/^potion_grace|^pot_deepgrace/.test(id)) it.use = { type: "grace", amount: id.includes("deep") ? 80 : 40 };
  if (/^pot_runner/.test(id)) it.use = { type: "stamina", amount: 100 };
  if (/^pot_warrior/.test(id)) it.use = { type: "buff", buff: "vigour" };
  if (/^pot_battlemind/.test(id)) it.use = { type: "buff", buff: "edge" };
  if (/^pot_ironhide|shield_oil/.test(id)) it.use = { type: "buff", buff: "ward" };
  if (/^pot_archer/.test(id)) it.use = { type: "buff", buff: "draw" };
  if (it.use && it.group === "Misc") it.group = "Potions";
  return it;
}

export const ITEMS: Record<string, Item> = {};
for (const raw of Object.values(canonItems)) {
  const it = adapt(raw as unknown as Record<string, unknown>);
  ITEMS[it.id] = it;
}

// --- RPG-only items. Kept few, and written in the canon voice. ------------
function addItem(p: Partial<Item> & { id: string; name: string }) {
  ITEMS[p.id] = {
    desc: "", icon: "•", cat: "Misc", group: "Misc", value: 1, weight: 0.5, acc: 0, dmg: 0, def: 0,
    speed: 2600, tier: 0, heals: 0, rarity: "common", quest: false, stack: true, ...p,
  };
}
addItem({ id: "lockpick", name: "Lockpick", icon: "🗝️", desc: "A bent sliver of ashiron. In good hands, a key to every door; in poor ones, a sliver of ashiron.", value: 4, weight: 0.05 });
addItem({ id: "torch", name: "Torch", icon: "🔥", desc: "Pitch-soaked rag on a stick. Holds back the dark and nothing else.", value: 2, weight: 1 });
addItem({ id: "faced_coin", name: "Faced Coin", icon: "🪙", cat: "Quest", quest: true, desc: "An Underloft coin that was never struck smooth. There is a face on it, worn to a smudge — a name the watcher was meant to find.", weight: 0 });
addItem({ id: "maerwen_rubbing", name: "Maerwen's Rubbing", icon: "📜", cat: "Quest", quest: true, desc: "A charcoal rubbing of Pale script: a running wolf, cut over and over, and a road going north.", weight: 0 });
addItem({ id: "warm_stone", name: "Warm Black Stone", icon: "🪨", cat: "Quest", quest: true, desc: "Taken from the seam-tender's altar. It is warm in the hand, and stays warm.", weight: 0.5 });
const tome = (spell: string, name: string, value: number) =>
  addItem({ id: `tome_${spell}`, name: `Rite: ${name}`, icon: "📕", group: "Books", cat: "Rites", value, weight: 1, use: { type: "tome", spell },
    desc: `A worn rite-book of the Heartmoor faithful. Reading it teaches ${name}.` });
tome("emberbolt", "Emberbolt", 220);
tome("aegis", "Aegis", 300);
tome("marrow_grip", "Marrow Grip", 380);
tome("wayfare", "Wayfare", 260);
tome("oruns_wrath", "Orun's Wrath", 900);
if (ITEMS.worn_coin) { ITEMS.worn_coin.weight = 0; ITEMS.worn_coin.group = "Misc"; }
for (const id of ["tablet_barrow", "barrow_key", "shard_of_orun"]) if (ITEMS[id]) ITEMS[id]!.weight = 0;

export const item = (id: string): Item => {
  const it = ITEMS[id];
  if (!it) throw new Error(`unknown item ${id}`);
  return it;
};

// --- Monsters --------------------------------------------------------------
export interface Drop { item: string; chance: number; min?: number; max?: number; tier?: string }
export interface MonsterDef {
  id: string; name: string; level: number; hp: number; acc: number; def: number;
  maxHit: number; speed: number; xp: number; attackStyle: string; weakness: string[]; desc: string; drops: Drop[];
}
export const MONSTERS: Record<string, MonsterDef> = {};
for (const raw of Object.values(canonMonsters) as unknown as Record<string, unknown>[]) {
  MONSTERS[raw.id as string] = {
    id: raw.id as string, name: raw.name as string, level: (raw.level as number) ?? 1, hp: (raw.hp as number) ?? 10,
    acc: (raw.acc as number) ?? 1, def: (raw.def as number) ?? 0, maxHit: (raw.maxHit as number) ?? 1,
    speed: (raw.speed as number) ?? 3000, xp: (raw.xp as number) ?? 10, attackStyle: (raw.attackStyle as string) ?? "crush",
    weakness: (raw.weakness as string[]) ?? [], desc: (raw.desc as string) ?? "", drops: (raw.drops as Drop[]) ?? [],
  };
}

// --- Lore, spells, factions -----------------------------------------------
export interface LoreEntry { id: string; title: string; category: string; text: string[]; gold: number }
export const LORE: LoreEntry[] = canonLore.map((l) => ({ id: l.id, title: l.title, category: l.category, text: l.text, gold: l.reward?.gold ?? 0 }));

export interface SpellDef {
  id: string; name: string; icon: string; req: number; cost: number;
  kind: "attack" | "heal" | "teleport" | "ward" | "curse"; dmgMult: number; heal: number; blurb: string;
}
const RPG_SPELLS = new Set(["spark", "mend", "emberbolt", "wayfare", "aegis", "marrow_grip", "oruns_wrath"]);
export const SPELLS: SpellDef[] = canonSpells
  .filter((s) => RPG_SPELLS.has(s.id))
  .map((s) => ({
    id: s.id, name: s.name, icon: s.icon,
    // Canon Grace pools are small (one per Devotion level); the RPG pool is
    // Skyrim-sized, so costs scale x4 and requirements are softened to fit a
    // 15-to-100 skill.
    req: Math.max(0, Math.round((s.faithReq ?? 1) * 0.8)),
    cost: (s.cost ?? 0) * 4,
    kind: s.kind as SpellDef["kind"],
    dmgMult: s.dmgMult ?? 1, heal: (s.heal ?? 0) * 3, blurb: s.blurb,
  }));
export const spell = (id: string) => SPELLS.find((s) => s.id === id)!;

export const FACTIONS = canonFactions;
