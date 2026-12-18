/**
 * tools/progression-audit.ts  ->  docs/v2/generated/progression-audit.json
 *
 * READ-ONLY, DETERMINISTIC content audit for the V2 progression framework.
 * Imports the live registries (src/content, src/core exports), parses a few
 * non-exported constants out of src/core/worldCore.ts by regex (and asserts the
 * parse), and reports. It never writes under src/. It makes no network calls and
 * uses no clock or RNG.
 *
 *   npx tsx tools/progression-audit.ts              # audit, write JSON, print summary
 *   npx tsx tools/progression-audit.ts --tables     # also print the markdown tables used by the report
 *   npx tsx tools/progression-audit.ts --inject     # NEGATIVE CONTROL: corrupt a clone, assert every defect is flagged
 *
 * EVIDENCE CLASSES used in findings:
 *   verified    computed by this script from live content, or read from a cited source line
 *   reported    taken from a recorded fixture (sims/baseline.*.json) this script did not regenerate
 *   inferred    a conclusion drawn from verified facts (the inference is stated)
 *   assumed     depends on a stated modelling assumption (all model output is an ESTIMATE)
 *   outstanding not determinable from the repo; needs owner input or a playtest
 *
 * Every number labelled "est" comes from the MODEL section (formulas mirrored from
 * worldCore.ts, neutral stance unless noted, no food/eating/travel/deaths). They are
 * upper-bound SPEEDS and relative comparisons, never measured play time.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { content as realContent } from "../src/content/index.ts";
import { buildEquipBonuses } from "../src/content/equipBonus.ts";
import { WEAPON_STYLES, wepTypeOf } from "../src/content/weaponStyles.ts";
import {
  COMBAT, CONTAINER_TABLES, CLUE_TIERS, POTION_POOL, SUPERIOR_UNIQUES, FOUNDER_ITEMS, ASCENDANT_EMBER,
  MASTERY_TIERS, HUNT_GATES, BOSS_MILESTONE_KILLS, HOUSE_TIERS, BARBER_FEE,
  equipRequirement, vigourBaseHit,
} from "../src/core/worldCore.ts";
import { REGIONS, DUNGEONS, ARENAS, CITY } from "../src/content/map.ts";
import { LEVEL_CAP, XP_CAP } from "../src/content/xpCurve.ts";

type Any = any; // content registries are heterogeneous; the audit reads them structurally.
const argv = process.argv.slice(2);
const INJECT = argv.includes("--inject");
const TABLES = argv.includes("--tables");

// ---------------------------------------------------------------------------
// Source-text facts (non-exported constants parsed from worldCore.ts / render.ts)
// ---------------------------------------------------------------------------
const rd = (rel: string): string => readFileSync(new URL(rel, import.meta.url), "utf8");
const CORE_SRC = rd("../src/core/worldCore.ts");
const CORE_LINES = CORE_SRC.split("\n");
const RENDER_SRC = rd("../src/client/render.ts"); // read-only
const lineOf = (re: RegExp, lines = CORE_LINES): number => lines.findIndex((l) => re.test(l)) + 1;
const parseFail: string[] = [];

function parseNumArray(name: string): number[] {
  const m = new RegExp(`const ${name}[^=]*=\\s*\\[([^\\]]*)\\]`).exec(CORE_SRC);
  if (!m) { parseFail.push(name); return []; }
  return m[1]!.split(",").map((s) => Number(s.trim()));
}
function parseNumRecord(startRe: RegExp): Record<string, number> {
  const i = CORE_LINES.findIndex((l) => startRe.test(l));
  const out: Record<string, number> = {};
  if (i < 0) { parseFail.push(String(startRe)); return out; }
  for (let j = i + 1; j < CORE_LINES.length && !/^\};?/.test(CORE_LINES[j]!); j++) {
    const m = /^\s*([a-z_]+):\s*([\d.]+),/.exec(CORE_LINES[j]!);
    if (m) out[m[1]!] = Number(m[2]);
  }
  return out;
}
function parseScalar(name: string): number {
  const m = new RegExp(`const ${name}\\s*(?::[^=]+)?=\\s*([\\d_.\\s/*]+);`).exec(CORE_SRC);
  if (!m || !/^[\d_.\s/*]+$/.test(m[1]!)) { parseFail.push(name); return NaN; }
  return Function(`"use strict";return (${m[1]!.replace(/_/g, "")})`)() as number;
}
const GEAR_TIER_REQS = parseNumArray("GEAR_TIER_REQS");
const TOOL_TIER_REQS = parseNumArray("TOOL_TIER_REQS");
const TOOL_TIER_SPEED = parseNumArray("TOOL_TIER_SPEED");
const XP_RATE = parseNumRecord(/^const XP_RATE/);
const SPEC: Record<string, number> = {};
for (const m of CORE_SRC.matchAll(/const SPEC_([A-Z]+)_MULT = ([\d.]+);/g)) SPEC[m[1]!.toLowerCase()] = Number(m[2]);
const BASIC_BOLT = parseScalar("BASIC_BOLT_FACTOR");
const OUTFIT_DROP = parseScalar("OUTFIT_DROP_CHANCE");
const ELITE_LEVEL = parseScalar("ELITE_LEVEL");
const STYLE_MODS: Record<string, { acc: number; dmg: number; def: number }> = {};
{
  const i = CORE_LINES.findIndex((l) => /^const STYLE_MODS/.test(l));
  for (let j = i + 1; i >= 0 && !/^\};/.test(CORE_LINES[j]!); j++) {
    const m = /^\s*(\w+):\s*\{ acc: ([\d.]+), dmg: ([\d.]+), def: ([\d.]+) \}/.exec(CORE_LINES[j]!);
    if (m) STYLE_MODS[m[1]!] = { acc: +m[2]!, dmg: +m[3]!, def: +m[4]! };
  }
  if (!Object.keys(STYLE_MODS).length) parseFail.push("STYLE_MODS");
}
const CRAFT_CAP_MS = /Math\.min\(action\.baseTime \?\? \(1800 \+ action\.levelReq \* 25\), 9000\)/.test(CORE_SRC) ? 9000 : (parseFail.push("craftInterval"), 9000);

// ---------------------------------------------------------------------------
// Combat model: mirrors worldCore.ts (accuracyFrom 7811, maxHitFrom 7607, effLevel 7548,
// monsterAttackRoll/DefenceRoll, weakness/off-style handling in playerSwing ~7920-8010)
// ---------------------------------------------------------------------------
const accuracyFrom = (a0: number, d0: number): number => {
  const a = Math.max(1, a0), d = Math.max(1, d0);
  return a > d ? 1 - (d + 2) / (2 * (a + 1)) : a / (2 * (d + 1));
};
const effLvl = (level: number, mult: number): number => Math.max(1, Math.floor(level * mult)) + COMBAT.effLvlBase;
const maxHitFrom = (effStr: number, strBonus: number): number =>
  Math.max(1, Math.floor((0.5 + (effStr * (strBonus + COMBAT.rollBase)) / COMBAT.maxHitDivisor) * COMBAT.maxHitScale));
const monDefRoll = (def: number): number => Math.max(1, def * COMBAT.monsterDefenceScale + COMBAT.monsterDefenceBase);
const monAttRoll = (acc: number): number => Math.max(1, acc * COMBAT.monsterAttackScale);

interface Tgt { id?: string; def: number; weak: string[]; boss: boolean; level: number; hp: number; scaleguard?: number }

const r1 = (n: number): number => Math.round(n * 10) / 10;
const r2 = (n: number): number => Math.round(n * 100) / 100;
const r0 = (n: number): number => Math.round(n);

// ---------------------------------------------------------------------------
// The audit proper: a pure function of a Content-shaped object, so the negative control can
// run it over a corrupted clone.
// ---------------------------------------------------------------------------
interface Finding { rank: number; code: string; cls: string; title: string; evidence: string; cite?: string; ids?: string[] }

export function audit(c: Any, opts: { includeModel?: boolean } = {}): Any {
  const includeModel = opts.includeModel !== false;
  const items: Record<string, Any> = c.items;
  const eq: Record<string, Any> = buildEquipBonuses(items);
  const F: Finding[] = [];
  const find = (f: Finding): void => { F.push(f); };
  const R: Any = {};

  const tierFromId = (id: string): number | undefined => { const m = /_(\d+)$/.exec(id); return m ? Number(m[1]) : undefined; };
  const effTier = (d: Any): number | undefined => d.tier ?? tierFromId(d.id);
  const EQ_SLOTS = new Set(["mainhand", "armor", "helmet", "legs", "boots", "offhand", "ring", "necklace", "cape", "ammo"]);
  const req = (id: string): { skill: string; level: number } | null => equipRequirement(c, id as never);
  const styleClass = (d: Any): string => {
    if (d.tool) return "tool";
    if (d.slot === "mainhand") return d.magic ? "magic" : d.ranged ? "ranged" : "melee";
    if (["armor", "helmet", "legs", "boots", "offhand"].includes(d.slot ?? "")) {
      if (d.cat === "Leather Armour") return "leather";
      if (d.equipSkill === "draw") return "ranged";
      if (d.equipSkill === "faith") return "magic";
      return "melee";
    }
    return "other";
  };
  const monsters: Record<string, Any> = c.monsters;
  const placedMonsters = new Set<string>((c.objects as Any[]).filter((o) => o.kind === "monster").map((o) => o.monster));

  // ---------------- 1. Sources / sinks ----------------------------------
  type Src = { kind: string; ref: string; note?: string; reachable?: boolean };
  const sources = new Map<string, Src[]>();
  const addSrc = (id: unknown, s: Src): void => {
    if (typeof id !== "string") return;
    if (!sources.has(id)) sources.set(id, []);
    sources.get(id)!.push({ reachable: true, ...s });
  };
  for (const a of c.actions as Any[]) {
    const kind = a.requires || a.requiresAny ? "craft" : "gather";
    if (a.produces) addSrc(a.produces, { kind, ref: a.id, note: a.skill });
    if (a.rareDrop) addSrc(a.rareDrop.item, { kind: "action_rare", ref: a.id, note: `p=${a.rareDrop.chance}` });
    if (a.seedDrop) addSrc(a.seedDrop.item, { kind: "action_rare", ref: a.id, note: `p=${a.seedDrop.chance}` });
  }
  for (const [mid, m] of Object.entries(monsters) as [string, Any][]) {
    for (const d of m.drops ?? []) addSrc(d.item, { kind: m.boss ? "boss_drop" : "monster_drop", ref: mid, note: `p=${d.chance}`, reachable: placedMonsters.has(mid) });
  }
  for (const s of c.shops as Any[]) for (const l of s.stock) {
    addSrc(l.item, { kind: l.costItem ? "shop_barter" : l.requiresRep || l.requiresFlag ? "shop_gated" : "shop", ref: s.id, note: l.costItem ? `${l.costQty ?? 1}x${l.costItem}` : `${l.price}g/${l.qty}` });
  }
  for (const q of c.quests as Any[]) {
    for (const r of q.reward?.items ?? []) addSrc(r.item, { kind: "quest_reward", ref: q.id });
    for (const st of q.steps) for (const o of st.options ?? []) if (o.giveItem) addSrc(o.giveItem, { kind: "quest_reward", ref: q.id });
  }
  for (const [id, cr] of Object.entries(c.crops) as [string, Any][]) { addSrc(cr.produce, { kind: "crop", ref: id }); addSrc(cr.bonusDrop, { kind: "crop", ref: id }); }
  for (const t of c.thieveTargets as Any[]) for (const l of t.loot ?? []) addSrc(l.item, { kind: "thieve", ref: t.id });
  for (const o of c.objects as Any[]) {
    for (const l of o.loot ?? []) addSrc(l.item ?? l, { kind: "world_chest", ref: o.id });
    if (typeof o.item === "string") addSrc(o.item, { kind: "world_object", ref: o.id });
    if (o.find?.item) addSrc(o.find.item, { kind: "world_object", ref: o.id });
  }
  for (const [cid, t] of Object.entries(CONTAINER_TABLES) as [string, Any][]) {
    for (const l of t.lines) addSrc(l.item, { kind: "container", ref: cid, note: `w=${l.w}` });
    for (const r of t.rare ?? []) addSrc(r.item, { kind: "container_rare", ref: cid, note: `1/${r.one}` });
  }
  for (const t of CLUE_TIERS as Any[]) { addSrc(t.item, { kind: "clue", ref: t.tier, note: `1/${t.odds}` }); addSrc(t.casket, { kind: "clue", ref: t.tier }); }
  for (const p of POTION_POOL as Any[]) addSrc(p.item, { kind: "kill_potion_pool", ref: "any-kill" });
  for (const l of c.bountyShop as Any[]) addSrc(l.item, { kind: "bounty_shop", ref: "marks", note: `${l.cost} marks` });
  for (const id of SUPERIOR_UNIQUES) addSrc(id, { kind: "superior_unique", ref: "bounty-unlock" });
  for (const id of FOUNDER_ITEMS) addSrc(id, { kind: "code_grant", ref: "founder" });
  addSrc(ASCENDANT_EMBER, { kind: "code_grant", ref: "mastery-star" });
  for (const cat of c.collectionLog ?? []) if (cat.id === "earned") for (const e of cat.entries) addSrc(e.item, { kind: "code_grant", ref: "earned", note: e.tier });
  for (const [id, d] of Object.entries(items)) {
    if (typeof d.meta?.skillBonus === "string" && d.slot !== "companion") addSrc(id, { kind: "outfit_drop", ref: `skill:${d.meta.skillBonus}`, note: `1/${Math.round(1 / OUTFIT_DROP)} per gather (parsed)` });
    if (typeof d.meta?.petSkill === "string") addSrc(id, { kind: "skill_pet", ref: `skill:${d.meta.petSkill}` });
    if (d.doseNext) addSrc(d.doseNext, { kind: "dose_chain", ref: id });
  }
  const KIND_RANK: Record<string, number> = { shop: 1, craft: 2, gather: 3, crop: 3, shop_gated: 4, quest_reward: 4, thieve: 5, shop_barter: 5, bounty_shop: 5, container: 6, clue: 6, monster_drop: 7, kill_potion_pool: 7, world_chest: 8, world_object: 8, boss_drop: 9, container_rare: 9, action_rare: 9, outfit_drop: 9, skill_pet: 9, superior_unique: 9, code_grant: 9, dose_chain: 9 };
  const srcKinds = (id: string): string[] => [...new Set((sources.get(id) ?? []).filter((s) => s.reachable !== false).map((s) => s.kind))];
  const bestKind = (id: string): string => srcKinds(id).sort((a, b) => (KIND_RANK[a] ?? 99) - (KIND_RANK[b] ?? 99))[0] ?? "none";
  const isBossOnly = (id: string): boolean => { const k = srcKinds(id); return k.length > 0 && k.every((x) => x === "boss_drop"); };

  const orphans: string[] = [];
  const codeLiteralOnly: string[] = [];
  const unreachableOnly: string[] = [];
  for (const id of Object.keys(items)) {
    const all = sources.get(id) ?? [];
    if (!all.length) { (CORE_SRC.includes(`"${id}"`) ? codeLiteralOnly : orphans).push(id); }
    else if (!all.some((s) => s.reachable !== false)) unreachableOnly.push(id);
  }

  // sinks
  const sinks = new Map<string, Set<string>>();
  const addSink = (id: unknown, why: string): void => { if (typeof id !== "string") return; if (!sinks.has(id)) sinks.set(id, new Set()); sinks.get(id)!.add(why); };
  for (const a of c.actions as Any[]) {
    for (const k of Object.keys(a.requires ?? {})) addSink(k, `input:${a.skill}`);
    for (const k of a.requiresAny ?? []) addSink(k, `input:${a.skill}`);
  }
  for (const f of Object.values(c.furniture) as Any[]) for (const k of Object.keys(f.materials ?? {})) addSink(k, "input:construction");
  for (const h of HOUSE_TIERS) for (const k of Object.keys(h.materials)) addSink(k, "input:construction");
  for (const cr of Object.values(c.crops) as Any[]) addSink(cr.seed, "input:farming");
  for (const q of c.quests as Any[]) for (const st of q.steps) { if (st.item && (st.type === "gather" || st.type === "deliver")) addSink(st.item, "quest"); for (const o of st.options ?? []) { addSink(o.takeItem, "quest"); } }
  for (const s of c.shops as Any[]) for (const l of s.stock) if (l.costItem) addSink(l.costItem, "barter");
  for (const g of Object.values(HUNT_GATES) as Any[]) addSink(g.item, "hunt-gate");
  for (const [id, d] of Object.entries(items)) {
    if (d.slot && EQ_SLOTS.has(d.slot)) addSink(id, "equip");
    if (d.tool) addSink(id, "tool");
    if (d.heals) addSink(id, "food");
    if (d.buff || d.energyRestore || d.graceRestore || d.curePoison || d.doseNext) addSink(id, "potion");
    if (d.buryXp) addSink(id, "bury");
    if (d.container) addSink(id, "container");
    if (d.slot === "mount" || d.slot === "companion") addSink(id, "cosmetic-utility");
    if ((d.sell ?? 0) > 0) addSink(id, "gold-sale");
  }
  const noSink = Object.keys(items).filter((id) => !sinks.has(id));
  const goldOnly = Object.keys(items).filter((id) => { const s = sinks.get(id); return s && s.size === 1 && s.has("gold-sale"); });
  const neverOutput = orphans;
  const neverInputNorOutput = noSink.filter((id) => orphans.includes(id));

  // sources with no item / dead sources
  const deadSources = {
    unplacedMonstersWithDrops: Object.entries(monsters).filter(([id, m]) => !placedMonsters.has(id) && (m.drops ?? []).length).map(([id]) => id),
    monstersNoDrops: Object.entries(monsters).filter(([, m]) => !(m.drops ?? []).length).map(([id]) => id),
    shopsEmpty: (c.shops as Any[]).filter((s) => !s.stock.length).map((s) => s.id),
    actionsNoOutput: (c.actions as Any[]).filter((a) => !a.produces && !a.meltAll && !a.rareDrop).map((a) => a.id),
    dropsUnknownItem: [] as string[],
    shopUnknownItem: [] as string[],
    badChance: [] as string[],
  };
  for (const [mid, m] of Object.entries(monsters) as [string, Any][]) for (const d of m.drops ?? []) {
    if (!(d.item in items)) deadSources.dropsUnknownItem.push(`${mid}:${d.item}`);
    if (!(d.chance > 0 && d.chance <= 1)) deadSources.badChance.push(`${mid}:${d.item}@${d.chance}`);
  }
  for (const s of c.shops as Any[]) for (const l of s.stock) if (!(l.item in items)) deadSources.shopUnknownItem.push(`${s.id}:${l.item}`);

  const catCount: Record<string, number> = {}; const slotCount: Record<string, number> = {};
  for (const d of Object.values(items)) { catCount[d.cat ?? "-"] = (catCount[d.cat ?? "-"] ?? 0) + 1; slotCount[d.slot ?? "-"] = (slotCount[d.slot ?? "-"] ?? 0) + 1; }
  const srcKindCount: Record<string, number> = {};
  for (const id of Object.keys(items)) for (const k of srcKinds(id)) srcKindCount[k] = (srcKindCount[k] ?? 0) + 1;
  R.inventory = {
    itemCount: Object.keys(items).length, byCategory: catCount, bySlot: slotCount, itemsBySourceKind: srcKindCount,
    orphans, codeGrantedLiteralOnly: codeLiteralOnly, onlyFromUnplacedMonsters: unreachableOnly,
    noSink: noSink.length, noSinkIds: noSink, goldSaleOnly: goldOnly.length,
    neverOutputCount: neverOutput.length, neverInputNorOutput,
    deadSources,
  };
  if (orphans.length) find({ rank: 2, code: "ORPHAN_ITEM", cls: "verified", title: `${orphans.length} items have no acquisition source in data or in a literal in worldCore.ts`, evidence: orphans.join(", "), ids: orphans });
  if (unreachableOnly.length) find({ rank: 2, code: "UNREACHABLE_SOURCE", cls: "verified", title: `${unreachableOnly.length} items are dropped only by monsters that are never placed in the world`, evidence: unreachableOnly.join(", "), ids: unreachableOnly });
  if (deadSources.dropsUnknownItem.length) find({ rank: 1, code: "DROP_UNKNOWN_ITEM", cls: "verified", title: "drop tables reference unknown item ids", evidence: deadSources.dropsUnknownItem.join(", "), ids: deadSources.dropsUnknownItem });
  if (deadSources.badChance.length) find({ rank: 1, code: "DROP_BAD_CHANCE", cls: "verified", title: "drop chance outside (0,1]", evidence: deadSources.badChance.join(", "), ids: deadSources.badChance });
  if (noSink.length) find({ rank: 4, code: "NO_SINK", cls: "verified", title: `${noSink.length} items have no sink at all (not an input, not equippable/consumable, sell value 0 or absent)`, evidence: noSink.slice(0, 40).join(", ") + (noSink.length > 40 ? " ..." : ""), ids: noSink });

  // ---------------- 2. Equipment ladder ---------------------------------
  const wepSpeed = (d: Any): number => d.speed || COMBAT.playerMeleeSpeed;
  // Three different "levels" for a piece of gear, kept apart on purpose:
  //   wield   = the skill level the game demands to wear it (equipRequirement), 0 if none
  //   obtain  = the lowest level at which a source is open: recipe level (craft), monster level (drop), 1 (shop)
  //   nominal = the level used to MODEL it: wield if gated, else the level of the lowest monster that drops it
  //             (uniques), else 1. This is a modelling convenience, flagged wherever it matters.
  const craftLevelOf = new Map<string, number>();
  for (const a of c.actions as Any[]) if (a.produces && (a.requires || a.requiresAny)) craftLevelOf.set(a.produces, Math.min(craftLevelOf.get(a.produces) ?? 999, a.levelReq));
  const obtainLevelOf = (id: string): number => {
    const lvls: number[] = [];
    for (const s of sources.get(id) ?? []) {
      if (s.reachable === false) continue;
      if (s.kind === "craft") lvls.push(craftLevelOf.get(id) ?? 1);
      else if (s.kind === "boss_drop" || s.kind === "monster_drop") lvls.push(monsters[s.ref]?.level ?? 1);
      else lvls.push(1);
    }
    return lvls.length ? Math.min(...lvls) : 1;
  };
  const nominalLevelOf = (id: string): number => {
    if ((items[id]?.equipMastery ?? 0) > 0) return 100; // mastery-gated gear sits above level 100
    const r = req(id); if (r) return r.level;
    const kinds = srcKinds(id);
    const dropOnly = kinds.length > 0 && kinds.every((k) => k === "boss_drop" || k === "monster_drop");
    return dropOnly ? obtainLevelOf(id) : 1;
  };
  /** Best expected DPS (free action only) of weapon `id` at player level L vs a target. */
  function weaponModel(id: string, L: number, t: Tgt, stanceOnly?: string): { dps: number; maxHit: number; hit: number; option: string; type: string } | null {
    const d = items[id]; const b = eq[id]; if (!d || !b) return null;
    const cls = styleClass(d); if (cls !== "melee" && cls !== "ranged" && cls !== "magic") return null;
    const wt = wepTypeOf(d);
    const opts = WEAPON_STYLES[wt] ?? WEAPON_STYLES.unarmed;
    let best: Any = null;
    for (const o of opts) {
      if (stanceOnly && o.stance !== stanceOnly) continue;
      const sm = STYLE_MODS[o.stance]!;
      const accBonus = o.type === "stab" ? b.aStab : o.type === "slash" ? b.aSlash : o.type === "crush" ? b.aCrush : o.type === "ranged" ? b.aRange : b.aMagic;
      const strBonus = o.type === "ranged" ? b.rngStr : o.type === "magic" ? b.magDmg : b.str;
      const exploit = t.weak.includes(o.type);
      let att = effLvl(L, sm.acc) * (accBonus + COMBAT.rollBase);
      if (exploit) att = Math.round(att * COMBAT.weaknessAcc);
      let mh = maxHitFrom(effLvl(L, sm.dmg), strBonus);
      if (o.type === "magic") mh = Math.max(1, Math.round(mh * BASIC_BOLT));
      const top = Math.max(1, exploit ? Math.round(mh * COMBAT.weaknessDmg) : mh);
      let pen = 1;
      if (t.scaleguard && !exploit && o.type !== "ranged" && o.type !== "magic") pen = 1 - t.scaleguard;
      else if (t.scaleguard && !exploit) pen = 1 - t.scaleguard; // scaleguard applies to any non-exploiting blow in playerSwing
      else if (t.boss && !exploit) pen = COMBAT.bossOffStyleDmg;
      else if (!t.boss && !exploit && t.weak.length > 0 && t.level >= ELITE_LEVEL) pen = COMBAT.eliteOffStyleDmg;
      const hit = accuracyFrom(att, monDefRoll(t.def));
      const dps = (hit * (top / 2) * pen) / (wepSpeed(d) / 1000);
      if (!best || dps > best.dps) best = { dps, maxHit: top, hit, option: o.id, type: o.type };
    }
    return best;
  }
  const weakNeutral: Tgt = { def: 50, weak: [], boss: false, level: 1, hp: 100 };

  const gear: Any[] = [];
  for (const [id, d] of Object.entries(items)) {
    if (!d.slot || !EQ_SLOTS.has(d.slot) || d.tool) continue;
    const r = req(id);
    const cls = styleClass(d);
    const nominal = nominalLevelOf(id);
    const row: Any = {
      id, name: d.name, slot: d.slot, cat: d.cat, style: cls, wep: d.slot === "mainhand" ? wepTypeOf(d) : undefined,
      tier: effTier(d) ?? null, reqSkill: r?.skill ?? null, reqLevel: r?.level ?? 0, mastery: d.equipMastery ?? 0, nominalLevel: nominal, obtainLevel: obtainLevelOf(id),
      acc: d.acc ?? 0, dmg: d.dmg ?? 0, def: d.def ?? 0, speed: d.slot === "mainhand" ? wepSpeed(d) : null, twoHand: !!d.twoHand,
      rngAcc: d.rngAcc ?? 0, magAcc: d.magAcc ?? 0, rarity: d.rarity ?? null,
      bonus: eq[id], sources: srcKinds(id), bestSource: bestKind(id), bossOnly: isBossOnly(id), sell: d.sell ?? null,
    };
    if (includeModel && d.slot === "mainhand") {
      // gearPower: modelled DPS at a FIXED reference (player L70 in every relevant skill, neutral target def 50),
      // so tier-to-tier ratios isolate the gear (acc, dmg, speed) from the wearer's level. Free action only.
      const m = weaponModel(id, 70, { ...weakNeutral, def: 50 });
      row.gearPower = m ? r2(m.dps) : 0; row.refMaxHit = m?.maxHit ?? null;
      const mNom = weaponModel(id, Math.max(1, nominal), { ...weakNeutral, def: 50 });
      row.dpsAtNominalLevel = mNom ? r2(mNom.dps) : null;
    }
    // single comparable scalar: weapons -> gearPower, armour -> def, jewellery -> def + 0.5*(acc+dmg)
    row.power = d.slot === "mainhand" ? (row.gearPower ?? 0) : d.slot === "ammo" ? 0 : (d.def ?? 0) + (["ring", "necklace"].includes(d.slot) ? (d.acc ?? 0) * 0.5 + (d.dmg ?? 0) * 0.5 : 0);
    gear.push(row);
  }
  R.gear = gear;

  // ladders: style x slot (weapons also split by family), sorted by (nominal level, power)
  const ladderKey = (g: Any): string => (g.slot === "mainhand" ? `${g.style}/${g.wep}` : `${g.style}/${g.slot}`);
  const ladders: Record<string, Any[]> = {};
  for (const g of gear) { if (g.style === "other" && !["ring", "necklace", "cape"].includes(g.slot)) continue; (ladders[ladderKey(g)] ??= []).push(g); }
  // thresholds on the single-slot power ratio between adjacent standard rungs. Weapon power is gear-only DPS at a
  // fixed level (compressed by the +64 roll base), armour power is raw def.
  const STEEP = 1.6, FLAT = 1.03;
  const ladderFlags: Any[] = [];
  const ladderTable: Any = {};
  for (const [k, arr] of Object.entries(ladders)) {
    arr.sort((a, b) => a.nominalLevel - b.nominalLevel || a.obtainLevel - b.obtainLevel || a.power - b.power);
    const std = arr.filter((g) => !g.bossOnly && g.mastery === 0 && (g.rarity === null || g.rarity === undefined) && g.bestSource !== "none");
    const rows: Any[] = [];
    let prev: Any = null;
    for (const g of arr) {
      const ratio = prev && prev.power > 0 ? g.power / prev.power : null;
      const lvGap = prev ? g.nominalLevel - prev.nominalLevel : null;
      rows.push({ id: g.id, lvl: g.nominalLevel, obtain: g.obtainLevel, tier: g.tier, power: r2(g.power), ratioToPrev: ratio === null ? null : r2(ratio), lvGapToPrev: lvGap, src: g.bestSource, boss: g.bossOnly, mastery: g.mastery });
      prev = g;
    }
    ladderTable[k] = rows;
    // flag steep adjacent jumps in the STANDARD (non-boss, non-mastery) ladder only
    const s2 = std.filter((g) => g.power > 0);
    for (let i = 1; i < s2.length; i++) {
      const a = s2[i - 1], b = s2[i]; const ratio = b.power / a.power;
      if (ratio > STEEP && b.nominalLevel >= 20 && b.nominalLevel > a.nominalLevel) ladderFlags.push({ ladder: k, kind: "steep", from: a.id, to: b.id, ratio: r2(ratio), levels: `${a.nominalLevel}->${b.nominalLevel}` });
      if (ratio < FLAT && b.nominalLevel > a.nominalLevel) ladderFlags.push({ ladder: k, kind: "flat", from: a.id, to: b.id, ratio: r2(ratio), levels: `${a.nominalLevel}->${b.nominalLevel}` });
      if (b.nominalLevel - a.nominalLevel >= 15) ladderFlags.push({ ladder: k, kind: "level-gap", from: a.id, to: b.id, ratio: r2(ratio), levels: `${a.nominalLevel}->${b.nominalLevel}` });
    }
    const top = s2[s2.length - 1];
    if (s2.length >= 3 && top && top.nominalLevel < 60) ladderFlags.push({ ladder: k, kind: "standard-ladder-ends-early", at: top.id, level: top.nominalLevel, note: "no standard (non-boss, non-mastery, non-rare) item above this level" });
  }
  R.ladders = ladderTable; R.ladderFlags = ladderFlags;

  // tier coverage per family (dead tiers)
  const tierCoverage: Any = {};
  for (const fam of ["sword", "dagger", "spear", "hammer", "claymore"]) {
    const have = new Set(gear.filter((g) => g.slot === "mainhand" && g.wep === fam && g.tier !== null).map((g) => g.tier));
    tierCoverage[fam] = { have: [...have].sort((a: number, b: number) => a - b), missingOf1to10: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].filter((t) => !have.has(t)) };
  }
  for (const slot of ["helmet", "armor", "legs", "boots", "offhand"]) {
    const have = new Set(gear.filter((g) => g.slot === slot && g.style === "melee" && g.cat === "Armour" && g.tier !== null).map((g) => g.tier));
    tierCoverage[`melee-${slot}`] = { have: [...have].sort((a: number, b: number) => a - b), missingOf1to10: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].filter((t) => !have.has(t)) };
  }
  R.tierCoverage = tierCoverage;

  // armour SET power by tier (sum of the standard helmet/body/legs/boots/shield) -> defence-roll multiplier vs previous tier
  const setTable: Any[] = [];
  for (const [label, filt] of [
    ["melee plate (cat Armour)", (g: Any) => /^(helm|armor|legs|boot|shield)_\d+$/.test(g.id)],
    ["leather (craft)", (g: Any) => g.cat === "Leather Armour"],
    ["ranged armour", (g: Any) => g.cat === "Ranged Armour"],
    ["magic robes", (g: Any) => g.cat === "Magic Robes"],
  ] as [string, (g: Any) => boolean][]) {
    const std2 = gear.filter((g) => filt(g) && !g.bossOnly && g.mastery === 0 && !g.rarity && g.tier !== null && g.slot !== "ring" && g.slot !== "cape");
    const leatherKey = (g: Any): string => (label.startsWith("leather") ? String(/^(leath|cured|hard|master)_/.exec(g.id)?.[1] ?? "?") : String(g.tier ?? "?"));
    const groups = new Map<string, Any[]>(); const keyOf = (g: Any): string => (label.startsWith("leather") ? leatherKey(g) : String(g.tier));
    for (const g of std2) (groups.get(keyOf(g)) ?? (() => { const a: Any[] = []; groups.set(keyOf(g), a); return a; })()).push(g);
    const ordered = [...groups.entries()].map(([k, arr]) => ({ k, arr, set: arr.reduce((n, g) => n + g.def, 0), lvl: Math.max(...arr.map((g) => g.nominalLevel)), obt: Math.max(...arr.map((g) => g.obtainLevel)), obtMin: Math.min(...arr.map((g) => g.obtainLevel)) })).sort((a, b) => a.lvl - b.lvl || a.set - b.set);
    let prev: Any = null;
    for (const o of ordered) {
      setTable.push({ family: label, tierKey: o.k, pieces: o.arr.length, setDef: o.set, wieldLevel: o.lvl, obtainLevelRange: `${o.obtMin}-${o.obt}`, defRollMultVsPrev: prev ? r2((o.set + 64) / (prev.set + 64)) : null });
      prev = o;
    }
  }
  R.armourSets = setTable;
  // wield-vs-obtain decoupling for the metal ladder
  const tierMatrix: Any[] = [];
  for (const t of [1, 3, 4, 5, 6, 9, 10]) {
    const ms = gear.filter((g) => g.cat !== "Leather Armour" && g.tier === t && ["Weapons", "Armour"].includes(g.cat) && !g.rarity && g.style === "melee");
    if (!ms.length) continue;
    tierMatrix.push({ tier: t, wield: `${ms[0]!.reqSkill ?? "-"}${GEAR_TIER_REQS[t] ?? 0}`, pieces: ms.length, obtainLevels: `${Math.min(...ms.map((g) => g.obtainLevel))}-${Math.max(...ms.map((g) => g.obtainLevel))}`, sources: [...new Set(ms.flatMap((g) => g.sources))].join("/") });
  }
  R.tierMatrix = tierMatrix;
  // level lever vs gear lever (model, assumed): DPS of the tier-1 sword vs the best standard sword at several levels
  if (includeModel) {
    const stdSwords = gear.filter((g) => g.wep === "sword" && !g.bossOnly && !g.rarity && g.mastery === 0).sort((a, b) => a.nominalLevel - b.nominalLevel);
    const lever: Any[] = [];
    for (const L of [10, 20, 30, 50, 70, 100]) {
      const t50: Tgt = { ...weakNeutral, def: 50 };
      const base = weaponModel("sword_1", L, t50)!.dps;
      const bestG = [...stdSwords].reverse().find((g) => g.nominalLevel <= L)!;
      const bm = weaponModel(bestG.id, L, t50)!.dps;
      lever.push({ level: L, tier1SwordDps: r2(base), bestStandardSword: bestG.id, bestStandardDps: r2(bm), gearLeverVsTier1: r2(bm / base), maxHitTier1: weaponModel("sword_1", L, t50)!.maxHit, maxHitBest: weaponModel(bestG.id, L, t50)!.maxHit });
    }
    const lvlLift = r2(weaponModel("sword_1", 100, { ...weakNeutral, def: 50 })!.dps / weaponModel("sword_1", 10, { ...weakNeutral, def: 50 })!.dps);
    R.levers = { label: "ESTIMATE (assumed): neutral stance, target def 50, free action only", rows: lever, tier1SwordL100overL10: lvlLift };
  }

  R.gearTierReqs = GEAR_TIER_REQS; R.toolTierReqs = TOOL_TIER_REQS;

  // redundancy: same style class + same slot + same damage type; B dominates A if easier-or-equal req and >= on all stats
  const dominated: Any[] = [];
  const cmp = gear.filter((g) => g.slot !== "cape" && g.slot !== "ammo" && g.style !== "other" || ["ring", "necklace"].includes(g.slot));
  for (const a of cmp) {
    for (const b of cmp) {
      if (a.id === b.id || a.slot !== b.slot || a.style !== b.style) continue;
      if (a.slot === "mainhand") {
        const da = items[a.id], dbb = items[b.id];
        if ((da.attackStyle ?? "") !== (dbb.attackStyle ?? "") || (da.ranged ?? false) !== (dbb.ranged ?? false)) continue;
        if (b.twoHand && !a.twoHand) continue;
        if (b.nominalLevel > a.nominalLevel || b.mastery > a.mastery) continue;
        const ge = b.acc >= a.acc && b.dmg >= a.dmg && b.speed <= a.speed;
        const gt = b.acc > a.acc || b.dmg > a.dmg || b.speed < a.speed;
        if (ge && gt) dominated.push({ worse: a.id, better: b.id, slot: a.slot, worseReq: a.reqLevel, betterReq: b.reqLevel, worseObtain: a.obtainLevel, betterObtain: b.obtainLevel, bossOnlyBetter: b.bossOnly, redundant: b.obtainLevel <= a.obtainLevel });
      } else {
        if (b.nominalLevel > a.nominalLevel || b.mastery > a.mastery) continue;
        const ge = b.def >= a.def && b.acc >= a.acc && b.dmg >= a.dmg && b.rngAcc >= a.rngAcc && b.magAcc >= a.magAcc;
        const gt = b.def > a.def || b.acc > a.acc || b.dmg > a.dmg || b.rngAcc > a.rngAcc || b.magAcc > a.magAcc;
        if (ge && gt && Math.abs(a.def) + Math.abs(a.acc) + Math.abs(a.dmg) > 0) dominated.push({ worse: a.id, better: b.id, slot: a.slot, worseReq: a.reqLevel, betterReq: b.reqLevel, worseObtain: a.obtainLevel, betterObtain: b.obtainLevel, bossOnlyBetter: b.bossOnly, redundant: b.obtainLevel <= a.obtainLevel });
      }
    }
  }
  const redundantPairs = dominated.filter((p) => p.redundant);
  const worseAll = new Set(dominated.map((p) => p.worse));
  const worseRedundant = new Set(redundantPairs.map((p) => p.worse));
  R.dominance = {
    definition: "A is dominated by B when same slot, same style class, same damage type (weapons), B has <= wield level, B >= A on every stat and speed and > on one. 'redundant' = B is also obtainable at an equal-or-lower level than A, so A is never a useful stepping stone.",
    pairs: dominated.length, dominatedItems: worseAll.size, trulyRedundantItems: worseRedundant.size,
    redundantExamples: redundantPairs.slice(0, 60), steppingStoneExamples: dominated.filter((p) => !p.redundant).slice(0, 40),
  };
  if (worseRedundant.size) find({ rank: 3, code: "REDUNDANT_GEAR", cls: "verified", title: `${worseRedundant.size} equippable items are strictly dominated by an item that is wearable and obtainable no later (never a useful rung)`, evidence: redundantPairs.slice(0, 12).map((p) => `${p.worse} < ${p.better}`).join("; "), ids: [...worseRedundant] });
  if (worseAll.size > worseRedundant.size) find({ rank: 5, code: "DOMINATED_STEPPING_STONE", cls: "verified", title: `${worseAll.size - worseRedundant.size} further items are dominated on stats but obtainable earlier than the item that beats them (legitimate stepping stones)`, evidence: dominated.filter((p) => !p.redundant).slice(0, 8).map((p) => `${p.worse} < ${p.better}`).join("; "), ids: [...worseAll].filter((x) => !worseRedundant.has(x)) });

  // ammo inertness (verified from the derived bonus vector)
  const ammoRows = gear.filter((g) => g.slot === "ammo");
  const ammoInert = ammoRows.filter((g) => g.bonus.aRange === 0 && g.bonus.rngStr === 0);
  R.ammo = { count: ammoRows.length, withNoRangedEffect: ammoInert.length, ids: ammoInert.map((g) => g.id), withRawAccOrDmg: ammoRows.filter((g) => g.acc > 0 || g.dmg > 0).map((g) => g.id) };
  const ammoCite = lineOf(/if \(slot === "ammo"\) \{/);
  if (ammoRows.length && ammoInert.length === ammoRows.length) find({ rank: 1, code: "AMMO_INERT", cls: "verified", title: `All ${ammoRows.length} ammo items contribute 0 ranged accuracy and 0 ranged strength: the ammo ladder is combat-inert (only the poison coat and the quiver count matter)`, evidence: `derived EquipBonus.aRange/rngStr == 0 for ${ammoInert.map((g) => g.id).join(", ")}; equipBonusTotal reads only aRange/rngStr from the ammo slot`, cite: `src/core/worldCore.ts:${ammoCite}; src/content/equipBonus.ts (ranged branch needs def.ranged or rngAcc/rngDmg; arrows carry acc/dmg and are derived as melee)`, ids: ammoInert.map((g) => g.id) });

  // ungated drops
  const ungated = gear.filter((g) => g.reqLevel === 0 && g.mastery === 0 && g.bossOnly && ["mainhand", "armor", "helmet", "legs", "boots", "offhand"].includes(g.slot));
  R.ungatedBossDrops = ungated.map((g) => ({ id: g.id, slot: g.slot, power: r2(g.power), nominalLevel: g.nominalLevel }));
  if (ungated.length) find({ rank: 3, code: "UNGATED_BOSS_GEAR", cls: "verified", title: `${ungated.length} boss-only weapons/armour carry no equip requirement (a level-1 character can wear them once dropped)`, evidence: ungated.map((g) => `${g.id}(power ${r1(g.power)})`).join(", "), ids: ungated.map((g) => g.id) });

  // prayer bonus inert
  const prayerReads = [] as string[];
  CORE_LINES.forEach((l, i) => { if (/\.prayer\b/.test(l)) prayerReads.push(`worldCore.ts:${i + 1}`); });
  const prayerItems = Object.entries(eq).filter(([, b]) => b.prayer > 0).length;
  R.prayerBonus = { itemsWithPrayerBonus: prayerItems, coreReferences: prayerReads };
  if (prayerItems > 0 && prayerReads.length === 1) find({ rank: 3, code: "PRAYER_BONUS_INERT", cls: "verified", title: `EquipBonus.prayer is derived for ${prayerItems} items (robes, capes) and summed, but never read by a combat or Grace formula; it is only displayed (hud.ts:2327 'Grace')`, evidence: `only reference in src/core: ${prayerReads.join(", ")}`, cite: "src/core/worldCore.ts:2321; src/client/hud.ts:2327; src/content/equipBonus.ts prayerOf()" });

  // ---------------- 3. Skills ------------------------------------------
  const xpT = c.xpForLevel as number[];
  const skillIds = Object.keys(c.skills);
  const xpRows = [1, 10, 20, 30, 40, 50, 60, 70, 75, 80, 90, 99, 100].map((L) => ({ level: L, xp: xpT[L], pctOfL100: r2(((xpT[L] ?? 0) / (xpT[100] ?? 1)) * 100) }));
  R.xpCurve = { formula: "cum[n+1]=floor(sum_{k<=n} floor(k+300*2^(k/7.5))/4) rescaled so L100=12,000,000 (xpCurve.ts)", levelCap: LEVEL_CAP, xpCap: XP_CAP, masteryTiers: MASTERY_TIERS, rows: xpRows, xpToLevel100: xpT[100], halfwayLevelByXp: (() => { let l = 1; while (l < 100 && (xpT[l + 1] ?? 0) <= (xpT[100] ?? 0) / 2) l++; return l; })() };

  // unlock events per skill
  const unlocks: Record<string, Map<number, string[]>> = {};
  const ev = (sk: string, lv: number, what: string): void => { if (!lv || lv < 1) return; ((unlocks[sk] ??= new Map()).get(lv) ?? (() => { const a: string[] = []; unlocks[sk]!.set(lv, a); return a; })()).push(what); };
  for (const a of c.actions as Any[]) ev(a.skill, a.levelReq, `action:${a.id}`);
  for (const cr of Object.values(c.crops) as Any[]) ev("farming", cr.levelReq, `crop:${cr.id}`);
  for (const f of Object.values(c.furniture) as Any[]) ev("construction", f.levelReq, `furn:${f.id}`);
  for (const t of c.thieveTargets as Any[]) ev("thieving", t.levelReq, `target:${t.id}`);
  for (const h of HOUSE_TIERS) ev("construction", h.levelReq, `house:${h.name}`);
  for (const sp of c.spells as Any[]) ev("faith", sp.faithReq, `spell:${sp.id}`);
  for (const g of c.bountyGuides as Any[]) ev("bounty", g.levelReq, `guide:${g.id}`);
  for (const arr of Object.values(c.bountyTasks) as Any[]) for (const t of arr) ev("bounty", t.minLevel, `task:${t.monster}`);
  for (const o of c.objects as Any[]) if (o.kind === "agility_obstacle") ev("agility", o.levelReq, `obstacle:${o.id}`);
  for (const q of c.quests as Any[]) if (q.requiresLevel?.skill) ev(q.requiresLevel.skill, q.requiresLevel.level, `quest:${q.id}`);
  for (const g of gear) if (g.reqSkill && g.reqLevel) ev(g.reqSkill, g.reqLevel, `gear:${g.id}`);
  for (const [id, d] of Object.entries(items)) if (d.tool) { const r = req(id); if (r) ev(r.skill, r.level, `tool:${id}`); }
  const deadLevels: Any = {};
  for (const sk of skillIds) {
    const m = unlocks[sk] ?? new Map<number, string[]>();
    const lv = [...m.keys()].filter((l) => l >= 1 && l <= 100).sort((a, b) => a - b);
    let longest = 0, longestFrom = 0; let p = 1;
    for (const l of [...lv, 101]) { const gap = l - p; if (gap > longest) { longest = gap; longestFrom = p; } p = l + 1; }
    const last = lv[lv.length - 1] ?? 0;
    deadLevels[sk] = { unlockEvents: lv.reduce((n, l) => n + m.get(l)!.length, 0), levelsWithAnUnlock: lv.length, firstUnlock: lv[0] ?? null, lastUnlock: last || null, longestDeadRun: longest, longestDeadRunFrom: longestFrom, levelsAfterLastUnlock: 100 - last };
  }
  const STAT_ONLY = new Set(["vitality", "vigour"]); // every level already raises HP / max hit; no gate needed
  for (const sk of skillIds) deadLevels[sk].statOnly = STAT_ONLY.has(sk);
  R.deadLevels = deadLevels;

  // producers / consumers => cross-skill graph
  const producerSkills = new Map<string, Set<string>>();
  const addProd = (id: unknown, sk: string): void => { if (typeof id !== "string") return; (producerSkills.get(id) ?? (() => { const s = new Set<string>(); producerSkills.set(id, s); return s; })()).add(sk); };
  for (const a of c.actions as Any[]) { if (a.produces) addProd(a.produces, a.skill); if (a.rareDrop) addProd(a.rareDrop.item, a.skill); if (a.seedDrop) addProd(a.seedDrop.item, a.skill); }
  for (const cr of Object.values(c.crops) as Any[]) { addProd(cr.produce, "farming"); addProd(cr.bonusDrop, "farming"); addProd(cr.seed, "farming"); }
  for (const t of c.thieveTargets as Any[]) for (const l of t.loot ?? []) addProd(l.item, "thieving");
  for (const m of Object.values(monsters) as Any[]) for (const d of m.drops ?? []) addProd(d.item, "combat");
  for (const s of c.shops as Any[]) for (const l of s.stock) if (!l.costItem) addProd(l.item, "gold(shop)");
  const edges = new Map<string, number>();
  const bump = (a: string, b: string): void => { if (a === b) return; const k = `${a}->${b}`; edges.set(k, (edges.get(k) ?? 0) + 1); };
  for (const a of c.actions as Any[]) for (const inp of [...Object.keys(a.requires ?? {}), ...(a.requiresAny ?? [])]) for (const p of producerSkills.get(inp) ?? []) bump(p, a.skill);
  for (const cr of Object.values(c.crops) as Any[]) for (const p of producerSkills.get(cr.seed) ?? []) if (p !== "farming") bump(p, "farming");
  for (const f of Object.values(c.furniture) as Any[]) for (const inp of Object.keys(f.materials ?? {})) for (const p of producerSkills.get(inp) ?? []) bump(p, "construction");
  // outputs that feed combat (equipment, food, potions, ammo, tools)
  const combatFeed = new Map<string, number>();
  for (const [id, d] of Object.entries(items)) {
    const isCombatInput = (d.slot && EQ_SLOTS.has(d.slot) && !d.tool) || d.heals || d.buff || d.graceRestore || d.doseNext;
    if (!isCombatInput) continue;
    for (const p of producerSkills.get(id) ?? []) if (!["combat", "gold(shop)"].includes(p)) { bump(p, "combat"); combatFeed.set(p, (combatFeed.get(p) ?? 0) + 1); }
  }
  const toolFeed = new Map<string, number>();
  for (const [id, d] of Object.entries(items)) if (d.tool) for (const p of producerSkills.get(id) ?? []) { bump(p, d.tool === "pickaxe" ? "mining" : d.tool === "hatchet" ? "forestry" : "fishing"); toolFeed.set(p, (toolFeed.get(p) ?? 0) + 1); }
  const edgeList = [...edges.entries()].map(([k, w]) => { const [from, to] = k.split("->"); return { from, to, weight: w }; }).sort((a, b) => b.weight - a.weight);
  R.skillGraph = { edges: edgeList };

  // does each skill produce anything anyone needs?
  const reasons: Any = {};
  for (const sk of skillIds) {
    const produced = new Set<string>();
    for (const a of c.actions as Any[]) if (a.skill === sk && a.produces) produced.add(a.produces);
    if (sk === "farming") for (const cr of Object.values(c.crops) as Any[]) produced.add(cr.produce);
    if (sk === "thieving") for (const t of c.thieveTargets as Any[]) for (const l of t.loot ?? []) produced.add(l.item);
    const used = { otherSkillInput: 0, gear: 0, consumable: 0, tool: 0, furniture: 0, goldOnly: 0, questOnly: 0 };
    for (const id of produced) {
      const s = sinks.get(id) ?? new Set();
      const crossIn = [...s].some((w) => w.startsWith("input:") && w !== `input:${sk}`);
      if (crossIn) used.otherSkillInput++;
      if (s.has("equip")) used.gear++;
      if (s.has("food") || s.has("potion") || s.has("bury")) used.consumable++;
      if (s.has("tool")) used.tool++;
      if (s.has("input:construction")) used.furniture++;
      if (!crossIn && !s.has("equip") && !s.has("food") && !s.has("potion") && !s.has("tool") && !s.has("bury") && !s.has("quest")) used.goldOnly++;
    }
    reasons[sk] = { itemsProduced: produced.size, ...used, feedsCombat: combatFeed.get(sk) ?? 0, outEdges: edgeList.filter((e) => e.from === sk).length, inEdges: edgeList.filter((e) => e.to === sk).length };
  }
  R.skillReasons = reasons;
  // service skills: no item output, but a mechanic that gives the number a purpose (counts are from content)
  const barterLines = (c.shops as Any[]).flatMap((sh) => sh.stock.filter((l: Any) => l.costItem === "agility_mark"));
  R.serviceReasons = {
    bounty: { monstersGatedByBountyLevel: Object.values(monsters).filter((m: Any) => (m.bountyReq ?? 0) > 0).length, hauledShopItems: (c.bountyShop as Any[]).length, permanentUnlocks: (c.bountyUnlocks as Any[]).length, guides: (c.bountyGuides as Any[]).length },
    agility: { courses: [...new Set((c.objects as Any[]).filter((o) => o.kind === "agility_obstacle").map((o) => o.course))].length, obstacles: (c.objects as Any[]).filter((o) => o.kind === "agility_obstacle").length, markShopLines: barterLines.length, note: "run-energy duration/recharge (blurb); gear: trail_* set (4 pieces) from marks" },
    thieving: { targets: (c.thieveTargets as Any[]).length, lootItems: [...new Set((c.thieveTargets as Any[]).flatMap((t) => (t.loot ?? []).map((l: Any) => l.item)))].length, note: "gold + stall loot" },
    faith: { spells: (c.spells as Any[]).length, blessings: (c.spells as Any[]).filter((s: Any) => s.kind === "blessing").length, note: "Grace pool, blessings, spells" },
    construction: { houseTiers: HOUSE_TIERS.length, furniturePieces: Object.keys(c.furniture).length, note: "comfort only sets home_* flags (worldCore.ts homeComfort); bed moves respawn; rooms unseal by tier" },
  };
  for (const k of Object.keys(R.serviceReasons)) { const v: Any = R.serviceReasons[k]; v.total = Object.values(v).filter((x) => typeof x === "number").reduce((a: number, b: Any) => a + (b as number), 0); }

  // time-to-level estimates
  if (includeModel) {
    const rates = JSON.parse(rd("../sims/baseline.rates.json")) as { rows: { skill: string; tier: number; level: number; perMin: number; intervalMs: number }[] };
    const FALLBACK_PER_MIN = 15; // ASSUMPTION, same low-end figure tools/audit-economy.ts uses
    const toolTiersFor = (skill: string): number[] => [...new Set(rates.rows.filter((r) => r.skill === skill).map((r) => r.tier))].sort((a, b) => a - b);
    const gatherRate = (skill: string, lvl: number): { perMin: number; basis: string } => {
      const tiers = toolTiersFor(skill);
      if (!tiers.length) return { perMin: FALLBACK_PER_MIN, basis: "assumed 15/min (no fixture row)" };
      const t = [...tiers].reverse().find((x) => (TOOL_TIER_REQS[x] ?? 1) <= lvl) ?? tiers[0]!;
      const bucket = lvl < 75 ? 50 : 100;
      const row = rates.rows.find((r) => r.skill === skill && r.tier === t && r.level === bucket);
      return { perMin: row?.perMin ?? FALLBACK_PER_MIN, basis: row ? `reported fixture: ${skill} tier ${t} @L${bucket}` : "assumed 15/min" };
    };
    const plantPatches = (c.objects as Any[]).filter((o) => o.kind === "plant_patch").length;
    const treePatches = (c.objects as Any[]).filter((o) => o.kind === "tree_patch").length;
    type Method = { name: string; lvl: number; xph: (L: number) => number; modelled: string };
    const methods: Record<string, Method[]> = {};
    const addM = (sk: string, m: Method): void => { (methods[sk] ??= []).push(m); };
    for (const a of c.actions as Any[]) {
      if (!(a.xp > 0)) continue;
      const rate = XP_RATE[a.skill] ?? 1;
      if (a.requires || a.requiresAny) {
        const iv = Math.min(a.baseTime ?? 1800 + a.levelReq * 25, CRAFT_CAP_MS);
        addM(a.skill, { name: a.id, lvl: a.levelReq, xph: () => (a.xp * rate * 3_600_000) / iv, modelled: "craft: xp*XP_RATE*3.6e6/interval, inputs on hand, 100% success" });
      } else {
        addM(a.skill, { name: a.id, lvl: a.levelReq, xph: (L) => a.xp * rate * gatherRate(a.skill, L).perMin * 60, modelled: "gather: xp*XP_RATE*items/min (fixture for mining/forestry, assumed 15/min otherwise)" });
      }
    }
    for (const cr of Object.values(c.crops) as Any[]) {
      const patches = cr.type === "tree" ? treePatches : plantPatches;
      addM("farming", { name: `crop:${cr.id}`, lvl: cr.levelReq, xph: () => (patches * (cr.xpPlant + cr.baseChance * cr.xpHarvest) * (XP_RATE.farming ?? 1)) / (cr.growthMs / 3_600_000), modelled: `crop: ${patches} patches all replanted at once (real-time growth bound)` });
    }
    // combat skills via the DPS model against the strongest placed non-boss monster at or below level L
    const nonBoss = (Object.values(monsters) as Any[]).filter((m) => !m.boss && placedMonsters.has(m.id)).sort((a, b) => a.level - b.level);
    const monsterAtOrBelow = (L: number): Any => { let pick = nonBoss[0]; for (const m of nonBoss) if (m.level <= L) pick = m; return pick; };
    const meleeW = gear.filter((g) => g.slot === "mainhand" && g.style === "melee" && g.mastery === 0 && !items[g.id].tool);
    const rangedW = gear.filter((g) => g.slot === "mainhand" && g.style === "ranged" && g.mastery === 0);
    const magicW = gear.filter((g) => g.slot === "mainhand" && g.style === "magic" && g.mastery === 0);
    const bestDpsAt = (pool: Any[], L: number, t: Tgt, stance?: string): number => {
      let best = 0;
      for (const g of pool) { if (g.nominalLevel > L) continue; const m = weaponModel(g.id, L, t, stance); if (m && m.dps > best) best = m.dps; }
      return best;
    };
    const tgtOf = (m: Any): Tgt => ({ id: m.id, def: m.def ?? 0, weak: m.weakness ?? [], boss: !!m.boss, level: m.level, hp: m.hp });
    const combatXph = (skill: string, pool: Any[], stance: string | undefined, share: number) => (L: number): number => {
      const m = monsterAtOrBelow(L); if (!m) return 0;
      const dps = bestDpsAt(pool, L, tgtOf(m), stance);
      return dps * 3600 * 1.5 * share * (XP_RATE[skill] ?? 1);
    };
    for (let L = 1; L <= 100; L += 1) { /* pre-warm nothing; combat methods are level-parametric */ }
    addM("edge", { name: "melee:edge stance", lvl: 1, xph: combatXph("edge", meleeW, "edge", 1), modelled: "combat DPS model x1.5xp/dmg; best weapon<=L vs strongest placed non-boss monster<=L; no eating/travel/respawn" });
    addM("vigour", { name: "melee:vigour stance", lvl: 1, xph: combatXph("vigour", meleeW, "vigour", 1), modelled: "same as edge" });
    addM("ward", { name: "melee:ward stance", lvl: 1, xph: combatXph("ward", meleeW, "ward", 1), modelled: "same as edge, ward stance (dmg x0.82)" });
    addM("draw", { name: "ranged", lvl: 1, xph: combatXph("draw", rangedW, undefined, 1), modelled: "same; bow only (ammo inert); ignores arrow supply" });
    addM("faith", { name: "magic free bolt", lvl: 1, xph: combatXph("faith", magicW, undefined, 1), modelled: "same; free bolt x0.55; excludes spell xp and bone burying" });
    addM("vitality", { name: "melee by-product (0.5xp/dmg)", lvl: 1, xph: (L) => combatXph("vitality", meleeW, "vigour", 1)(L) * (0.5 / 1.5), modelled: "0.5xp per damage dealt, vigour stance" });
    const hoursTo = (sk: string, target: number): number | null => {
      const ms = methods[sk]; if (!ms || !ms.length) return null;
      let hours = 0;
      for (let L = 1; L < target; L++) {
        const need = (xpT[L + 1] ?? 0) - (xpT[L] ?? 0);
        const avail = ms.filter((m) => m.lvl <= L).map((m) => m.xph(L));
        const best = Math.max(0, ...avail);
        if (best <= 0) return null;
        hours += need / best;
      }
      return hours;
    };
    const bestAt = (sk: string, L: number): { name: string; xph: number } | null => {
      const ms = methods[sk]; if (!ms) return null; let best: Any = null;
      for (const m of ms) if (m.lvl <= L) { const x = m.xph(L); if (!best || x > best.xph) best = { name: m.name, xph: x }; }
      return best;
    };
    const times: Any = {};
    for (const sk of skillIds) {
      const modelled = !!methods[sk]?.length;
      times[sk] = {
        modelled, xpRate: XP_RATE[sk] ?? null,
        hoursToL25: modelled ? hoursTo(sk, 25) : null, hoursToL50: modelled ? hoursTo(sk, 50) : null, hoursToL75: modelled ? hoursTo(sk, 75) : null, hoursToL90: modelled ? hoursTo(sk, 90) : null, hoursToL100: modelled ? hoursTo(sk, 100) : null,
        bestMethodAtL10: bestAt(sk, 10)?.name ?? null, bestMethodAtL50: bestAt(sk, 50)?.name ?? null, bestMethodAtL90: bestAt(sk, 90)?.name ?? null,
        xphAtL10: r0(bestAt(sk, 10)?.xph ?? 0), xphAtL50: r0(bestAt(sk, 50)?.xph ?? 0), xphAtL90: r0(bestAt(sk, 90)?.xph ?? 0),
      };
      for (const k of ["hoursToL25", "hoursToL50", "hoursToL75", "hoursToL90", "hoursToL100"]) if (typeof times[sk][k] === "number") times[sk][k] = r1(times[sk][k]);
    }
    R.timeToLevel = { label: "ESTIMATE (assumed): upper-bound training speed, 100% uptime, inputs on hand, no banking/travel/eating/deaths; units hours", skills: times, farmingPatches: { plant: plantPatches, tree: treePatches }, unmodelled: skillIds.filter((s) => !methods[s]?.length) };
    const claim = 25;
    const maxers = Object.entries(times).filter(([, v]: Any) => v.modelled && typeof v.hoursToL100 === "number");
    R.timeToLevel.vsSourceClaim = { claimHoursToMax: claim, claimCite: "src/core/worldCore.ts XP_RATE comment ('~25-hours-to-max target')", modelled: maxers.map(([k, v]: Any) => ({ skill: k, hoursToL100: v.hoursToL100, ratioToClaim: r2(v.hoursToL100 / claim) })) };
  }

  // ---------------- 4. Monsters and bosses ------------------------------
  const arenaFor = (x: number): string => { const a = ARENAS.find((ar: Any) => x >= ar.x && x < ar.x + 13); return a ? `arena:${a.dungeon}` : "arena:?"; };
  const regionOf = (o: Any): string => {
    if (o.y >= 430) { const d = DUNGEONS.find((dd: Any) => o.x >= dd.x0 && o.x < dd.x0 + dd.w && o.y >= dd.y0 && o.y < dd.y0 + dd.h); return d ? `dungeon:${d.id}` : "dungeon:?"; }
    if (o.y >= 400) return arenaFor(o.x);
    const r = REGIONS.find((rg: Any) => o.x >= rg.nx && o.x < rg.nx + rg.w && o.y >= rg.ny && o.y < rg.ny + rg.h);
    if (r) return `region:${r.key}`;
    if (o.x >= CITY.x0 - 12 && o.x <= CITY.x1 + 12 && o.y >= CITY.y0 - 12 && o.y <= CITY.y1 + 12) return "central:ironvale-knuckle";
    return "wilds";
  };
  const monRegions = new Map<string, Set<string>>();
  for (const o of c.objects as Any[]) if (o.kind === "monster") (monRegions.get(o.monster) ?? (() => { const s = new Set<string>(); monRegions.set(o.monster, s); return s; })()).add(regionOf(o));
  const monRows = (Object.values(monsters) as Any[]).map((m) => ({
    id: m.id, level: m.level, hp: m.hp, maxHit: m.maxHit, acc: m.acc ?? 0, def: m.def ?? 0, speed: m.speed ?? COMBAT.monsterSpeed, style: m.attackStyle ?? "melee", range: m.attackRange ?? 1,
    weak: m.weakness ?? [], boss: !!m.boss, mechanics: (m.mechanics ?? []).map((x: Any) => x.type), xp: m.xp, drops: (m.drops ?? []).length, placed: placedMonsters.has(m.id),
    regions: [...(monRegions.get(m.id) ?? [])].sort(), poison: m.poison ?? 0, venom: !!m.venom, bountyReq: m.bountyReq ?? 0,
  })).sort((a, b) => a.level - b.level);
  const weakCount: Record<string, number> = {}; let weakless = 0;
  for (const m of monRows) { if (!m.weak.length) weakless++; for (const w of m.weak) weakCount[w] = (weakCount[w] ?? 0) + 1; }
  const styleCount: Record<string, number> = {}; for (const m of monRows) styleCount[m.style] = (styleCount[m.style] ?? 0) + 1;
  const byBand: Record<string, number> = {};
  for (const m of monRows) { const b = m.level >= 100 ? "100+" : `${Math.floor(m.level / 10) * 10}-${Math.floor(m.level / 10) * 10 + 9}`; byBand[b] = (byBand[b] ?? 0) + 1; }
  R.monsters = { count: monRows.length, bosses: monRows.filter((m) => m.boss).length, placed: monRows.filter((m) => m.placed).length, withWeakness: monRows.length - weakless, noWeakness: weakless, weaknessStyleCounts: weakCount, attackStyleCounts: styleCount, levelBands: byBand, rows: monRows };
  const mechRows = monRows.filter((m) => !m.boss && m.mechanics.length);
  R.monsters.nonBossWithMechanics = mechRows.map((m) => m.id);
  const rendersSrc = (() => { const i = RENDER_SRC.indexOf("function drawMonsterBody"); const j = RENDER_SRC.indexOf("\nfunction ", i + 10); return RENDER_SRC.slice(i, j > 0 ? j : i + 20000); })();
  const bespokeBody = new Set([...rendersSrc.matchAll(/case "([a-z_]+)":/g)].map((m) => m[1]!));
  const scaleBlock = /const MONSTER_SCALE[^{]*\{([\s\S]*?)\n\};/.exec(RENDER_SRC)?.[1] ?? "";
  const monsterScale: Record<string, number> = {}; for (const m of scaleBlock.matchAll(/([a-z_]+):\s*([\d.]+)/g)) monsterScale[m[1]!] = Number(m[2]);

  // expected kills per unique
  const expectedKillsAll = (ps: number[]): number => { // E[kills until every independent drop has appeared at least once] by inclusion-exclusion
    const n = ps.length; let e = 0;
    for (let mask = 1; mask < 1 << n; mask++) { let q = 1, bits = 0; for (let i = 0; i < n; i++) if (mask & (1 << i)) { q *= 1 - ps[i]!; bits++; } e += (bits % 2 ? 1 : -1) / (1 - q); }
    return e;
  };
  const stdCeil = (slotKey: string, style: string, lvl: number): number => {
    let best = 0;
    for (const g of gear) if (g.slot === slotKey && g.style === style && !g.bossOnly && g.mastery === 0 && !g.rarity && g.nominalLevel <= lvl && g.bestSource !== "none") best = Math.max(best, g.power);
    return best;
  };
  const bossRows: Any[] = [];
  for (const m of (Object.values(monsters) as Any[]).filter((x) => x.boss).sort((a, b) => a.level - b.level)) {
    const uniq = (m.drops ?? []).filter((d: Any) => d.tier === "legendary" || d.tier === "rare");
    const gearDrops = (m.drops ?? []).filter((d: Any) => items[d.item]?.slot && EQ_SLOTS.has(items[d.item].slot)).map((d: Any) => {
      const g = gear.find((x) => x.id === d.item); const ceil = g ? stdCeil(g.slot, g.style, Math.max(g.nominalLevel, m.level)) : 0;
      return { item: d.item, chance: d.chance, tier: d.tier, slot: g?.slot, style: g?.style, req: g?.reqLevel ?? 0, power: g ? r2(g.power) : 0, standardCeilingAtThatLevel: r2(ceil), ratioToCeiling: ceil > 0 && g ? r2(g.power / ceil) : null, isUpgrade: g ? g.power > ceil : false };
    });
    const nonUpgrade = gearDrops.filter((g: Any) => !g.isUpgrade && g.slot !== "ring" && g.slot !== "necklace" && g.slot !== "cape");
    const ps = uniq.map((d: Any) => d.chance as number);
    const boostMax = 1 + COMBAT.weaknessAcc * 0; // placeholder to keep types simple
    void boostMax;
    bossRows.push({
      id: m.id, level: m.level, hp: m.hp, maxHit: m.maxHit, style: m.attackStyle, weak: m.weakness ?? [], mechanics: (m.mechanics ?? []).map((x: Any) => x.type), regions: [...(monRegions.get(m.id) ?? [])],
      hasBespokeBody: bespokeBody.has(m.id), monsterScale: monsterScale[m.id] ?? 1, uniques: uniq.map((d: Any) => ({ item: d.item, chance: d.chance, oneIn: Math.round(1 / d.chance), tier: d.tier })),
      expectedKillsToFirstUnique: ps.length ? r1(1 / (1 - ps.reduce((q: number, p: number) => q * (1 - p), 1))) : null,
      expectedKillsToFullUniqueSet: ps.length ? r0(expectedKillsAll(ps)) : null, gearDrops, nonUpgradeGearDrops: nonUpgrade.map((g: Any) => g.item),
      materialDrops: (m.drops ?? []).filter((d: Any) => !items[d.item]?.slot || !EQ_SLOTS.has(items[d.item].slot)).map((d: Any) => `${d.item}@${d.chance}`),
    });
  }
  R.bosses = bossRows;
  R.bossMilestones = { kills: BOSS_MILESTONE_KILLS, note: "xp reward = kills*100 (worldCore.ts bossMilestones)" };
  const bossNonUp = bossRows.filter((b) => b.nonUpgradeGearDrops.length);
  if (bossNonUp.length) find({ rank: 3, code: "BOSS_DROP_NOT_UPGRADE", cls: "verified", title: `${bossNonUp.length} bosses drop weapons/armour whose power does not exceed the best standard (non-boss, non-rare) item available at that level`, evidence: bossNonUp.map((b) => `${b.id}: ${b.nonUpgradeGearDrops.join("/")}`).join("; "), ids: bossNonUp.map((b) => b.id) });
  const bossNoGear = bossRows.filter((b) => !b.gearDrops.length);
  if (bossNoGear.length) find({ rank: 4, code: "BOSS_NO_GEAR_DROP", cls: "verified", title: `${bossNoGear.length} bosses drop no equipment at all`, evidence: bossNoGear.map((b) => b.id).join(", "), ids: bossNoGear.map((b) => b.id) });

  // boss threat and counters (model): hit chance on a player at level L in best set per incoming type
  if (includeModel) {
    const armourSlots = ["helmet", "armor", "legs", "boots", "offhand", "cape", "ring", "necklace"];
    const defKey: Record<string, string> = { stab: "dStab", slash: "dSlash", crush: "dCrush", ranged: "dRange", magic: "dMagic" };
    const bestSet = (type: string, L: number): { total: number; picks: Record<string, string> } => {
      let total = 0; const picks: Record<string, string> = {};
      for (const sl of armourSlots) {
        let best: Any = null;
        for (const g of gear) { if (g.slot !== sl || g.mastery > 0 || g.nominalLevel > L) continue; const v = g.bonus[defKey[type]!]; if (!best || v > best.v) best = { id: g.id, v }; }
        if (best && best.v > 0) { total += best.v; picks[sl] = best.id; }
      }
      return { total, picks };
    };
    const bossThreat: Any[] = [];
    const setsByStyle: Record<string, Set<string>> = {};
    for (const b of bossRows) {
      const L = Math.min(100, Math.max(1, b.level));
      const type = b.style ?? "crush";
      const set = bestSet(type, L); const bare = 0;
      const attRoll = monAttRoll(monsters[b.id].acc ?? 0);
      const hitBare = accuracyFrom(attRoll, effLvl(L, 1) * (bare + COMBAT.rollBase));
      const hitSet = accuracyFrom(attRoll, effLvl(L, 1) * (set.total + COMBAT.rollBase));
      const spd = (monsters[b.id].speed ?? COMBAT.monsterSpeed) / 1000;
      const dpsBare = (hitBare * (b.maxHit / 2)) / spd, dpsSet = (hitSet * (b.maxHit / 2)) / spd;
      (setsByStyle[type] ??= new Set()).add(JSON.stringify(set.picks));
      // player offence model at L (best weapon any style, level-gated, mastery excluded)
      const t: Tgt = { id: b.id, def: monsters[b.id].def ?? 0, weak: b.weak, boss: true, level: b.level, hp: b.hp, scaleguard: (monsters[b.id].mechanics ?? []).find((x: Any) => x.type === "scaleguard")?.reduce };
      const cands: Any[] = [];
      for (const g of gear) if (g.slot === "mainhand" && g.mastery === 0 && ["melee", "ranged", "magic"].includes(g.style) && g.nominalLevel <= L) { const mm = weaponModel(g.id, L, t); if (mm) cands.push({ id: g.id, style: g.style, dps: mm.dps, type: mm.type, opt: mm.option }); }
      cands.sort((x, y) => y.dps - x.dps);
      const bestByStyle: Any = {}; for (const cd of cands) if (!bestByStyle[cd.style]) bestByStyle[cd.style] = { id: cd.id, dps: r2(cd.dps), type: cd.type };
      const top = cands[0];
      const ttk = top ? b.hp / top.dps : null;
      bossThreat.push({
        boss: b.id, assumedPlayerLevel: L, incoming: type, bestArmourTotalDef: set.total, hitChanceBare: r2(hitBare), hitChanceBestSet: r2(hitSet), armourReducesHitChanceBy: r2(1 - hitSet / Math.max(hitBare, 1e-9)), bossDpsVsBare: r1(dpsBare), bossDpsVsBestSet: r1(dpsSet),
        bestWeaponByStyle: bestByStyle, bestWeapon: top ? { id: top.id, style: top.style, damageType: top.type, option: top.opt } : null, estTimeToKillSec: ttk ? r0(ttk) : null,
        weaponStyleWinnerMatchesWeakness: top ? (b.weak.includes(top.type)) : null,
      });
    }
    R.bossThreat = { label: "ESTIMATE (assumed): player level = boss level (cap 100), neutral stance, best level-gated weapon any style, mastery gear excluded, no mechanics (slam/cleave dodge, heals, enrage), no food", rows: bossThreat };
    // specialisation index: how many distinct best weapons / best armour sets exist across bosses
    const bestW = new Set(bossThreat.map((r) => r.bestWeapon?.id).filter(Boolean));
    const bestStyle = new Set(bossThreat.map((r) => r.bestWeapon?.style).filter(Boolean));
    R.specialisation = { bosses: bossThreat.length, distinctBestWeapons: bestW.size, distinctBestWeaponStyles: [...bestStyle], bestWeaponIds: [...bestW], distinctArmourSetsByIncomingStyle: Object.fromEntries(Object.entries(setsByStyle).map(([k, v]) => [k, v.size])), note: "distinctBestWeapons near 1 means one item wins everywhere (no specialisation)" };
    // armour specialisation at L100 per incoming type
    R.armourBestAt100 = Object.fromEntries(Object.keys(defKey).map((t) => [t, bestSet(t, 100)]));
    R.armourBestAt50 = Object.fromEntries(Object.keys(defKey).map((t) => [t, bestSet(t, 50)]));
    R.armourBestAt75 = Object.fromEntries(Object.keys(defKey).map((t) => [t, bestSet(t, 75)]));
    // boss kill time estimate vs level-matched fixture
    const ttkFix = JSON.parse(rd("../sims/baseline.ttk.json")) as { rows: { monster: string; ttkMs: number | null; deathsPer100: number }[] };
    R.bossFixtureCompare = bossRows.map((b) => { const fx = ttkFix.rows.find((r) => r.monster === b.id); const th = bossThreat.find((r: Any) => r.boss === b.id); return { boss: b.id, fixtureTtkSec: fx?.ttkMs ? r0(fx.ttkMs / 1000) : null, fixtureDeathsPer100: fx?.deathsPer100 ?? null, modelTtkSec: th?.estTimeToKillSec ?? null, evidence: "fixture=reported (sims/baseline.ttk.json, level-matched harness player); model=assumed" }; });
    // hours to complete a boss unique set (assumed): kills * (ttk + 9s respawn) -- model upper-bound speed
    for (const b of bossRows) { const th = bossThreat.find((r: Any) => r.boss === b.id); if (th?.estTimeToKillSec && b.expectedKillsToFullUniqueSet) b.estHoursToFullUniqueSet = r1((b.expectedKillsToFullUniqueSet * (th.estTimeToKillSec + COMBAT.respawn / 1000)) / 3600); b.estSecondsPerKill = th?.estTimeToKillSec ?? null; }
  }

  // boss chain: item power ratio vs earlier bosses
  const chain: Any[] = [];
  let bestSeen: Record<string, number> = {};
  for (const b of bossRows) {
    const ups: Any[] = [];
    for (const g of b.gearDrops) {
      if (!g.slot || !["mainhand", "armor", "helmet", "legs", "boots", "offhand"].includes(g.slot)) continue;
      const key = `${g.style}/${g.slot}`;
      const prev = bestSeen[key] ?? 0;
      ups.push({ item: g.item, key, ratioVsBestEarlierBoss: prev ? r2(g.power / prev) : null });
      bestSeen[key] = Math.max(prev, g.power);
    }
    chain.push({ boss: b.id, level: b.level, upgrades: ups });
  }
  R.bossChain = chain;

  // ---------------- 5. Economy ----------------------------------------
  const shopPrice = new Map<string, { unit: number; shop: string }>();
  for (const s of c.shops as Any[]) for (const l of s.stock) if (!l.costItem && !l.requiresFlag && !l.requiresRep && l.price > 0) {
    const unit = l.price / Math.max(1, l.qty); const cur = shopPrice.get(l.item);
    if (!cur || unit < cur.unit) shopPrice.set(l.item, { unit, shop: s.id });
  }
  const arbitrage: Any[] = [];
  for (const [id, p] of shopPrice) { const sell = items[id]?.sell ?? 0; if (sell > p.unit) arbitrage.push({ item: id, buyUnit: r2(p.unit), sell, profitPerUnit: r2(sell - p.unit), shop: p.shop }); }
  arbitrage.sort((a, b) => b.profitPerUnit - a.profitPerUnit);
  const recipes: Any[] = (c.actions as Any[]).filter((a) => a.produces && (a.requires || a.requiresAny)).map((a) => {
    const ins = Object.entries(a.requires ?? {}) as [string, number][];
    const inVal = ins.reduce((s, [i, q]) => s + (items[i]?.sell ?? 0) * q, 0);
    const outVal = (items[a.produces]?.sell ?? 0) * (a.produceQty ?? 1);
    return { id: a.id, skill: a.skill, level: a.levelReq, xp: a.xp, inputs: ins.map(([i, q]) => `${q}x${i}`), output: `${a.produceQty ?? 1}x${a.produces}`, inputSellValue: inVal, outputSellValue: outVal, valueAdd: outVal - inVal, anyInput: !!a.requiresAny };
  });
  const negRecipes = recipes.filter((r) => !r.anyInput && r.inputSellValue > 0 && r.outputSellValue > 0 && r.valueAdd < 0);
  const produceChains = { recipes: recipes.length, withNegativeValueAdd: negRecipes.length, examples: negRecipes.slice(0, 25) };
  const sellZero = Object.entries(items).filter(([id, d]) => (d.sell === undefined || d.sell === 0) && srcKinds(id).length && !["Quest", "Capes", "Founder"].includes(d.cat ?? "") && d.slot !== "companion" && d.slot !== "mount");
  const faucets = { shopSell: "all items with sell>0 (every item)", containerCoins: Object.fromEntries(Object.entries(CONTAINER_TABLES).map(([k, t]: Any) => [k, t.coins])), questGold: (c.quests as Any[]).reduce((s, q) => s + (q.reward?.gold ?? 0), 0), thievingGoldTargets: (c.thieveTargets as Any[]).filter((t) => t.gold).length };
  const sinksGold = { barberFee: BARBER_FEE, houseTiersGold: HOUSE_TIERS.map((h) => h.gold), shopLinesGold: (c.shops as Any[]).reduce((n, s) => n + s.stock.filter((l: Any) => !l.costItem).length, 0), note: "Repair/degradation sink: none found in data (assumed absent; verify)." };
  R.economy = { shopPricedItems: shopPrice.size, arbitrageItems: arbitrage.length, arbitrageTop: arbitrage.slice(0, 20), recipeGraph: produceChains, sellZeroObtainable: sellZero.length, faucets, sinks: sinksGold, note: "see docs/v2/generated/economy-audit.md for the gold/hour model (this audit does not duplicate it)" };
  if (arbitrage.length) find({ rank: 2, code: "SHOP_ARBITRAGE", cls: "verified", title: `${arbitrage.length} items can be bought from a shop for less than their sell value`, evidence: arbitrage.slice(0, 8).map((a) => `${a.item} buy ${a.buyUnit} sell ${a.sell}`).join("; "), ids: arbitrage.map((a) => a.item) });
  if (negRecipes.length) find({ rank: 4, code: "NEGATIVE_VALUE_RECIPE", cls: "verified", title: `${negRecipes.length} recipes output less sell value than their inputs (pure XP sinks; acceptable only if intended)`, evidence: negRecipes.slice(0, 8).map((r) => `${r.id} (${r.valueAdd})`).join("; "), ids: negRecipes.map((r) => r.id) });

  // ---------------- 6. Combat summary --------------------------------
  const archetypeSpread = { note: "defence spreads per archetype are in src/content/equipBonus.ts DEFENCE_SPREAD (plate .55 magic vs robe 1.15 magic)" };
  const wepFamilies = Object.fromEntries(Object.entries(WEAPON_STYLES).map(([k, v]) => [k, v.map((o) => `${o.id}:${o.type}/${o.stance}`)]));
  const ringsNecks = gear.filter((g) => ["ring", "necklace"].includes(g.slot));
  R.combat = {
    constants: { ...COMBAT, STYLE_MODS, SPEC_MULT: SPEC, BASIC_BOLT, ELITE_LEVEL, formulaVersionNote: "see COMBAT_FORMULA_VERSION in worldCore.ts" },
    formulas: {
      effectiveLevel: "max(1,floor(level*stanceMult*blessingMult))+8  (worldCore.ts effLevel)",
      attackRoll: "effLevel(Edge|Draw|Faith, acc) * (typeBonus + 64)",
      defenceRoll: "effLevel(Ward, def) * (defBonusVsIncomingType + 64)",
      hitChance: "a>d ? 1-(d+2)/(2(a+1)) : a/(2(d+1))   (accuracyFrom)",
      maxHit: "max(1, floor((0.5 + effLevel(Vigour|Draw|Faith, dmg) * (str|rngStr|magDmg + 64)/640) * 9))",
      damageRoll: "uniform integer 0..max (special: 1..max)",
      weakness: "exploiting a weakness: attack roll x1.5, max hit x1.4; boss off-style dmg x0.6; elite (>=L40 with a weakness) off-style x0.85; scaleguard cuts non-exploiting blows",
      monsterHit: "accuracyFrom(acc*30, playerDefRoll(incomingType)); damage uniform 0..maxHit, x1.4 for non-bosses",
      attackSpeed: "weapon speed ms (default 2400); monster speed ms (default 3000); eating delays next swing",
      xpPerDamage: "1.5 xp to the attack skill (controlled splits 3 ways) + 0.5 xp Vitality, then x XP_RATE[skill]",
      specials: SPEC,
    },
    weaponFamilies: wepFamilies,
    meleeFamiliesCount: Object.keys(WEAPON_STYLES).length,
    blessings: (c.spells as Any[]).filter((s) => s.kind === "blessing").map((s) => ({ id: s.id, faithReq: s.faithReq, deflect: s.deflectStyle ?? null, boostAcc: s.boostAcc ?? null, boostDmg: s.boostDmg ?? null, boostDef: s.boostDef ?? null, drainPerSec: s.drainPerSec })),
    spells: (c.spells as Any[]).map((s) => ({ id: s.id, kind: s.kind, faithReq: s.faithReq, cost: s.cost, dmgMult: s.dmgMult ?? null })),
    consumables: {
      food: Object.values(items).filter((d) => d.heals).length, potions: Object.values(items).filter((d) => d.buff || d.graceRestore || d.energyRestore || d.curePoison).length,
      buffKeys: [...new Set(Object.values(items).map((d) => d.buff).filter(Boolean))],
    },
    equipmentThatDoesSomethingBeyondStats: ["bounty_helm/bounty_helm_g (+10%/+18% damage vs bounty target, worldCore.ts:8020)", "pale_greaves (-10% damage taken, :8663)", "barrow_king_signet (regen when hurt, :8144)", "drowned_seal (food heals half, :3729)", "storm_mantle (:6195)", "skill capes (per-skill perks, :289-307)", "poison-coated weapons/ammo (:8070)", archetypeSpread],
    ringsNecklaces: ringsNecks.length,
    prayerBonus: R.prayerBonus,
  };

  // ---------------- 7. Save / ID safety ------------------------------
  const questIds = (c.quests as Any[]).map((q) => q.id);
  const flagsInContent = new Set<string>();
  for (const q of c.quests as Any[]) { for (const f of q.reward?.flags ?? []) flagsInContent.add(f); for (const f of q.requiresFlags ?? []) flagsInContent.add(f); for (const f of q.blockedByFlags ?? []) flagsInContent.add(f); for (const st of q.steps) for (const o of st.options ?? []) for (const f of o.flags ?? []) flagsInContent.add(f); }
  R.saveSafety = {
    note: "Never rename or delete these identifiers; saves persist them verbatim (src/core/save.ts SavedProgress; SAVE_VERSION=1 with an empty migration table).",
    persistedIdKinds: {
      itemIds: { count: Object.keys(items).length, via: "inventory[].item, bank keys, equipment values, home.storage keys, home.placed[].item, collection[]", note: "ALL item ids" },
      skillIds: { ids: skillIds, via: "skills{id: xp}" },
      questIds: { count: questIds.length, via: "quests{}, questsDone[]" },
      storyFlags: { count: flagsInContent.size, via: "flags[] (content-referenced flags only; core also sets flags like mastery:<skill>:<n>, pz_<group>, key_*)" },
      monsterIdsForBossKills: { ids: bossRows.map((b) => b.id), via: "bossKills{id:n}, bossMilestonesClaimed['<id>:<k>'], combatFeats['<id>:<feat>']" },
      achievementIds: { count: (c.achievements as Any[]).length, via: "achievements[]" },
      diaryIds: { count: (c.diaries as Any[]).length, via: "diariesClaimed[]" },
      loreIds: { count: (c.lore as Any[]).length, via: "lore[]" },
      cropAndPatchIds: { crops: Object.keys(c.crops), patchObjects: (c.objects as Any[]).filter((o) => o.kind === "plant_patch" || o.kind === "tree_patch").map((o) => o.id), via: "farms{patchObjectId:{crop,plantedAt,fert}}" },
      housing: { plotObjects: (c.objects as Any[]).filter((o) => o.kind === "housing_plot").map((o) => o.id), furnitureIds: Object.keys(c.furniture).length, surfaceIds: Object.keys(c.surfaces).length, via: "housing{plots,furniture{hotspotId:pieceId}}, home{wall,floor,tier}" },
      bountyIds: { guideIds: (c.bountyGuides as Any[]).map((g) => g.id), unlockIds: (c.bountyUnlocks as Any[]).map((u) => u.id), via: "bounty{guideId,unlocks[],task.monster}" },
      attackOptionByType: { families: Object.keys(WEAPON_STYLES), via: "attackOptionByType{family:index} - INDEX into WEAPON_STYLES lists: never reorder options inside a family" },
      spellIds: { ids: (c.spells as Any[]).map((s) => s.id), via: "autocastSpell" },
      factions: { ids: (c.factions as Any[]).map((f) => f.id), via: "reputation{}" },
      clueTargets: { via: "clues{tier: worldObjectId}, clueSteps[].target: world object ids" },
      worldObjectIds: { count: (c.objects as Any[]).length, via: "clues, farms, housing, lastWaystone, spawn/pos are coordinates (map layout changes would strand positions)" },
      equipmentSlots: { via: "equipment{slot:item}: slot names mainhand/armor/helmet/legs/boots/offhand/ring/necklace/cape/ammo/mount/companion" },
    },
    hardRules: [
      "Item ids: never rename; add new ids instead. Item stat changes are save-safe, id changes are not.",
      "Content that retires must stay in `items` (even if unobtainable) or be migrated via save.ts MIGRATIONS with a SAVE_VERSION bump.",
      "XP curve: saved XP is the source of truth; levels derive from xpForLevel. Any curve change must keep every table value <= the old (xpCurve.ts header says this was done once) to avoid de-levelling.",
      "attackOptionByType stores an index: keep WEAPON_STYLES option order stable per family.",
      "Weapon family is derived from id prefix in wepTypeOf(): renaming sword_/dagger_/spear_/hammer_/claymore_ ids silently changes attack options.",
      "Gear tier is derived from the _<n> id suffix (tierFromId) when `tier` is absent: renaming changes level requirements.",
      "Boss ids are persisted in bossKills/combatFeats keys; collection-log categories are derived from drop tables so reordering is safe.",
    ],
    idSuffixDependents: gear.filter((g) => items[g.id].tier === undefined && tierFromId(g.id) !== undefined).length,
  };
  const suffixTier = gear.filter((g) => items[g.id].tier === undefined && tierFromId(g.id) !== undefined);
  if (suffixTier.length) find({ rank: 4, code: "ID_SUFFIX_COUPLING", cls: "verified", title: `${suffixTier.length} equippable items get their level requirement only from the _<n> suffix of their id`, evidence: "equipRequirement falls back to tierFromId(id); renaming any of these changes the equip gate, and wepTypeOf() derives weapon family from the id prefix", cite: "src/core/worldCore.ts tierFromId/equipRequirement; src/content/weaponStyles.ts wepTypeOf", ids: suffixTier.map((g) => g.id) });

  // ---------------- 8. Art dependency ------------------------------
  const ladderGear = gear.filter((g) => g.tier !== null && ["Armour", "Weapons", "Leather Armour", "Ranged Armour", "Magic Robes", "Jewellery"].includes(g.cat));
  const uniqueGear = gear.filter((g) => g.rarity || g.mastery > 0 || ["Legendary Armour", "Legendary Weapons", "Bone Armour", "Bone Weapons", "Greenhood Armour", "Greenhood Weapons", "Prophet's Regalia", "Prophet's Weapons", "Ascendant Armour", "Ascendant Weapons", "Trails", "Ashen Regalia", "Legendary Jewellery"].includes(g.cat));
  R.artDependencies = {
    note: "Render approach is from src/client/render.ts/gearLook.ts read-only: gear art is a tier-ladder metal palette; named unique sets have bespoke looks keyed by id prefix.",
    equipmentTotals: { equippable: gear.length, ladderTiered: ladderGear.length, namedUniqueOrRare: uniqueGear.length, capes: gear.filter((g) => g.slot === "cape").length, jewellery: gear.filter((g) => ["ring", "necklace"].includes(g.slot)).length, mounts: slotCount.mount ?? 0, companions: slotCount.companion ?? 0, skillingOutfits: gear.filter((g) => g.cat === "Gathering Gear").length },
    ladderTiersThatMayChange: ["melee ladder: no tier 2/7/8 items and standard ladder ends at L50 (see ladder flags)", "ammo ladder: combat-inert (AMMO_INERT)", "boss uniques with no level gate or that are not upgrades (UNGATED_BOSS_GEAR / BOSS_DROP_NOT_UPGRADE)"],
    bossArt: bossRows.map((b) => ({ id: b.id, level: b.level, bespokeBody: b.hasBespokeBody, scale: b.monsterScale, uniques: b.uniques.map((u: Any) => u.item), gearDropCount: b.gearDrops.length, regions: b.regions })),
    bossClassNotFlagged: monRows.filter((m) => !m.boss && (monsterScale[m.id] ?? 1) >= 1.35).map((m) => ({ id: m.id, level: m.level, scale: monsterScale[m.id] })),
    humanoidMonsters: monRows.filter((m) => !bespokeBody.has(m.id)).length, bespokeBodyMonsters: monRows.filter((m) => bespokeBody.has(m.id)).length,
  };

  // ---------------- 9. Harness consistency (sim "best gear" selection) ----
  const harnessPick = (L: number, slot: string): string | null => {
    let best: { id: string; tier: number } | null = null;
    for (const [id, d] of Object.entries(items)) {
      if (d.slot !== slot) continue; const r = req(id); if (r && r.level > L) continue;
      const tier = d.tier ?? 0; if (!best || tier > best.tier) best = { id, tier };
    }
    return best?.id ?? null;
  };
  const trueBest = (L: number, slot: string): string | null => { let b: Any = null; for (const g of gear) if (g.slot === slot && g.mastery === 0 && g.nominalLevel <= L && g.reqLevel <= L && g.style === "melee") if (!b || g.power > b.power) b = g; return b?.id ?? null; };
  R.simHarnessGear = { note: "sims/harness.ts levelMatchedPlayer picks the item with the highest def.tier ?? 0 per slot; most ladder items have no explicit tier, so the pick can differ from the strongest wearable", at50: ["armor", "helmet", "legs", "boots", "offhand"].map((s) => ({ slot: s, harness: harnessPick(50, s), strongestMeleeWearable: trueBest(50, s) })), at100: ["armor", "helmet", "legs", "boots", "offhand"].map((s) => ({ slot: s, harness: harnessPick(100, s), strongestMeleeWearable: trueBest(100, s) })) };

  // ---------------- 10. Model validation ---------------------------------
  const parity: Any[] = [];
  for (const L of [1, 10, 25, 50, 75, 100]) parity.push({ level: L, core: vigourBaseHit(L), model: maxHitFrom(L + COMBAT.effLvlBase, 0), match: vigourBaseHit(L) === maxHitFrom(L + COMBAT.effLvlBase, 0) });
  R.modelValidation = { maxHitParityVsCore: parity, allMatch: parity.every((p) => p.match), parsedConstants: { GEAR_TIER_REQS, TOOL_TIER_REQS, TOOL_TIER_SPEED, XP_RATE, STYLE_MODS, SPEC, BASIC_BOLT, OUTFIT_DROP, ELITE_LEVEL, craftIntervalCapMs: CRAFT_CAP_MS }, parseFailures: parseFail, xpRateKeysMatchSkills: Object.keys(XP_RATE).sort().join() === skillIds.slice().sort().join(),
    gearTierReqConsistency: (() => { const bad: string[] = []; for (const g of gear) { const d = items[g.id]; const t = effTier(d); if (t !== undefined && d.equipLevel === undefined && d.equipSkill === undefined && ["mainhand", "armor", "helmet", "legs", "boots", "offhand"].includes(g.slot) && !d.ranged && !d.magic && d.cat !== "Capes") { const exp = GEAR_TIER_REQS[t] ?? 0; const got = g.reqLevel; if ((exp > 1 ? exp : 0) !== got) bad.push(`${g.id}:${exp}!=${got}`); } } return bad; })() };
  if (!R.modelValidation.allMatch || parseFail.length) find({ rank: 1, code: "MODEL_PARITY", cls: "verified", title: "audit model disagrees with the core or a constant failed to parse; ALL modelled figures are void", evidence: JSON.stringify({ parity, parseFail }) });

  // ---------------- Weakness / combat diversity findings -----------------
  const bossNoWeak = bossRows.filter((b) => !b.weak.length);
  if (bossNoWeak.length) find({ rank: 4, code: "BOSS_NO_WEAKNESS", cls: "verified", title: `${bossNoWeak.length} bosses have no weakness`, evidence: bossNoWeak.map((b) => b.id).join(", "), ids: bossNoWeak.map((b) => b.id) });
  if (R.specialisation && R.specialisation.distinctBestWeapons <= 3) find({ rank: 2, code: "LOW_SPECIALISATION", cls: "assumed", title: `Only ${R.specialisation.distinctBestWeapons} distinct best weapon(s) across ${R.specialisation.bosses} bosses in the DPS model: best-in-slot is not boss-specific`, evidence: `best weapons: ${R.specialisation.bestWeaponIds.join(", ")}; styles ${R.specialisation.distinctBestWeaponStyles.join("/")}` });

  // ---------------- skill structure findings -----------------------------
  for (const sk of skillIds) {
    const dl = deadLevels[sk];
    if (dl.longestDeadRun >= 20 && !dl.statOnly) find({ rank: 3, code: "DEAD_LEVELS", cls: "verified", title: `${sk}: ${dl.longestDeadRun} consecutive levels with no unlock event (from L${dl.longestDeadRunFrom})`, evidence: JSON.stringify(dl), ids: [sk] });
    const rs = reasons[sk];
    if (!["edge","ward","draw","faith","vitality","vigour"].includes(sk) && rs.itemsProduced === 0 && rs.outEdges === 0 && !(R.serviceReasons[sk]?.total > 0)) find({ rank: 4, code: "SKILL_NO_OUTPUT", cls: "verified", title: `${sk} produces no items and feeds no other skill`, evidence: JSON.stringify(rs), ids: [sk] });
  }

  F.sort((a, b) => a.rank - b.rank);
  R.findings = F;
  R.counts = { items: Object.keys(items).length, actions: (c.actions as Any[]).length, monsters: Object.keys(monsters).length, bosses: bossRows.length, shops: (c.shops as Any[]).length, quests: (c.quests as Any[]).length, skills: skillIds.length, equippable: gear.length };
  return R;
}

// ---------------------------------------------------------------------------
// Markdown tables (for the report)
// ---------------------------------------------------------------------------
function md(R: Any): string {
  const out: string[] = [];
  const t = (title: string, head: string[], rows: (string | number | null)[][]): void => {
    out.push(`\n#### ${title}\n`, `| ${head.join(" | ")} |`, `|${head.map(() => "---").join("|")}|`);
    for (const r of rows) out.push(`| ${r.map((x) => (x === null || x === undefined ? "-" : String(x))).join(" | ")} |`);
  };
  t("XP curve", ["Level", "Total XP", "% of L100"], R.xpCurve.rows.map((r: Any) => [r.level, r.xp.toLocaleString("en-US"), r.pctOfL100]));
  for (const k of ["melee/sword", "melee/dagger", "melee/spear", "melee/hammer", "melee/claymore", "ranged/mainhand".replace("mainhand", "bow"), "magic/staff"]) {
    const rows = R.ladders[k]; if (!rows) continue;
    t(`Weapon ladder: ${k} (power = modelled DPS at fixed ref: L70, target def 50, neutral)`, ["id", "req/nominal L", "tier", "power", "x prev", "L gap", "best source", "boss-only"], rows.map((r: Any) => [r.id, r.lvl, r.tier, r.power, r.ratioToPrev, r.lvGapToPrev, r.src, r.boss ? "yes" : ""]));
  }
  for (const k of ["melee/armor", "ranged/armor", "magic/armor"]) {
    const rows = R.ladders[k]; if (!rows) continue;
    t(`Body-armour ladder: ${k} (power = def)`, ["id", "req/nominal L", "tier", "def", "x prev", "L gap", "best source", "boss-only"], rows.map((r: Any) => [r.id, r.lvl, r.tier, r.power, r.ratioToPrev, r.lvGapToPrev, r.src, r.boss ? "yes" : ""]));
  }
  t("Ladder flags", ["ladder", "kind", "from", "to", "ratio", "levels"], R.ladderFlags.map((f: Any) => [f.ladder, f.kind, f.from ?? f.at, f.to ?? "", f.ratio ?? "", f.levels ?? f.level ?? ""]));
  if (R.timeToLevel) t("Time-to-level ESTIMATES (hours, upper-bound speed)", ["skill", "modelled", "XP_RATE", "L25", "L50", "L75", "L90", "L100", "best method @L50"], Object.entries(R.timeToLevel.skills).map(([k, v]: Any) => [k, v.modelled ? "yes" : "no", v.xpRate, v.hoursToL25, v.hoursToL50, v.hoursToL75, v.hoursToL90, v.hoursToL100, v.bestMethodAtL50]));
  t("Unlock coverage per skill (level 1-100)", ["skill", "unlock events", "levels with an unlock", "first", "last", "longest dead run", "from L", "levels after last"], Object.entries(R.deadLevels).map(([k, v]: Any) => [k, v.unlockEvents, v.levelsWithAnUnlock, v.firstUnlock, v.lastUnlock, v.longestDeadRun, v.longestDeadRunFrom, v.levelsAfterLastUnlock]));
  t("Skill output reasons", ["skill", "items produced", "feed other skill", "gear", "consumable", "tool", "furniture", "gold-only", "feeds combat (items)", "out-edges", "in-edges"], Object.entries(R.skillReasons).map(([k, v]: Any) => [k, v.itemsProduced, v.otherSkillInput, v.gear, v.consumable, v.tool, v.furniture, v.goldOnly, v.feedsCombat, v.outEdges, v.inEdges]));
  t("Cross-skill edges (producer -> consumer, weight = recipes/links)", ["from", "to", "weight"], R.skillGraph.edges.slice(0, 40).map((e: Any) => [e.from, e.to, e.weight]));
  t("Bosses", ["boss", "L", "HP", "maxHit", "style", "weak", "mechanics", "region", "bespoke body", "scale", "uniques (1 in n)", "E[kills] first", "E[kills] full set"], R.bosses.map((b: Any) => [b.id, b.level, b.hp, b.maxHit, b.style, b.weak.join("/"), b.mechanics.join("/"), b.regions.join("/"), b.hasBespokeBody ? "yes" : "no", b.monsterScale, b.uniques.map((u: Any) => `${u.item} 1/${u.oneIn}`).join(", "), b.expectedKillsToFirstUnique, b.expectedKillsToFullUniqueSet]));
  if (R.bossThreat) t("Boss model (ESTIMATE)", ["boss", "assumed L", "incoming", "best-set def", "hit% bare", "hit% best set", "best weapon", "dmg type", "est TTK s", "fixture TTK s (reported)"], R.bossThreat.rows.map((r: Any) => [r.boss, r.assumedPlayerLevel, r.incoming, r.bestArmourTotalDef, r.hitChanceBare, r.hitChanceBestSet, r.bestWeapon?.id, r.bestWeapon?.damageType, r.estTimeToKillSec, R.bossFixtureCompare.find((x: Any) => x.boss === r.boss)?.fixtureTtkSec]));
  t("Boss gear drops vs standard ceiling", ["boss", "item", "slot", "req", "power", "std ceiling", "ratio", "upgrade"], R.bosses.flatMap((b: Any) => b.gearDrops.map((g: Any) => [b.id, g.item, g.slot, g.req, g.power, g.standardCeilingAtThatLevel, g.ratioToCeiling, g.isUpgrade ? "yes" : "NO"])));
  t("Findings", ["rank", "code", "class", "title"], R.findings.map((f: Finding) => [f.rank, f.code, f.cls, f.title]));
  return out.join("\n");
}

// ---------------------------------------------------------------------------
// Negative control
// ---------------------------------------------------------------------------
function runNegativeControl(): boolean {
  const c: Any = structuredClone(realContent);
  const it = c.items;
  it["zz_neg_orphan"] = { id: "zz_neg_orphan", name: "NEG orphan helm", description: "x", cat: "Armour", slot: "helmet", def: 5, sell: 10 };
  it["sword_zz_neg_blade"] = { id: "sword_zz_neg_blade", name: "NEG blade", description: "x", cat: "Weapons", slot: "mainhand", attackStyle: "slash", wepType: "sword", acc: 400, dmg: 200, equipLevel: 51, sell: 5 };
  it["zz_neg_dud"] = { id: "zz_neg_dud", name: "NEG dud", description: "x", cat: "Armour", slot: "legs", equipLevel: 25, def: 1, sell: 1 };
  it["zz_neg_junk"] = { id: "zz_neg_junk", name: "NEG junk", description: "x", cat: "Materials", sell: 0 };
  it["zz_neg_cheap"] = { id: "zz_neg_cheap", name: "NEG cheap", description: "x", cat: "Materials", sell: 1000 };
  c.shops.push({ id: "zz_neg_shop", npc: "x", name: "NEG", greeting: "", stock: [{ item: "sword_zz_neg_blade", price: 9999, qty: 1 }, { item: "zz_neg_cheap", price: 1, qty: 1 }, { item: "zz_neg_junk", price: 5, qty: 1 }] });
  c.monsters["zz_neg_boss"] = { id: "zz_neg_boss", name: "NEG boss", level: 60, hp: 500, maxHit: 20, xp: 1, boss: true, weakness: [], desc: "", drops: [{ item: "bones", chance: 1, tier: "always" }, { item: "zz_missing_item", chance: 0.5 }, { item: "sword_zz_neg_blade", chance: 1.5, tier: "rare" }, { item: "zz_neg_dud", chance: 0.1, tier: "rare" }] };
  c.objects.push({ id: "zz_neg_boss_obj", kind: "monster", monster: "zz_neg_boss", x: 10, y: 10, name: "NEG" });
  c.skills["zz_neg_skill"] = { name: "NEG", icon: "x", blurb: "x" };
  c.actions.push({ id: "zz_neg_act", skill: "zz_neg_skill", name: "NEG", levelReq: 95, xp: 10, produces: "zz_neg_junk" });
  const R = audit(c);
  const codes = (code: string): string => JSON.stringify(R.findings.filter((f: Finding) => f.code === code));
  const checks: [string, boolean][] = [
    ["ORPHAN_ITEM flags zz_neg_orphan", codes("ORPHAN_ITEM").includes("zz_neg_orphan")],
    ["DROP_UNKNOWN_ITEM flags zz_missing_item", codes("DROP_UNKNOWN_ITEM").includes("zz_missing_item")],
    ["DROP_BAD_CHANCE flags chance 1.5", codes("DROP_BAD_CHANCE").includes("sword_zz_neg_blade@1.5")],
    ["SHOP_ARBITRAGE flags zz_neg_cheap", codes("SHOP_ARBITRAGE").includes("zz_neg_cheap")],
    ["REDUNDANT_GEAR flags zz_neg_dud", codes("REDUNDANT_GEAR").includes("zz_neg_dud")],
    ["steep ladder jump flagged for sword_zz_neg_blade", R.ladderFlags.some((f: Any) => f.kind === "steep" && f.to === "sword_zz_neg_blade")],
    ["UNGATED/boss-only drop not an upgrade: zz_neg_boss listed in BOSS_DROP_NOT_UPGRADE", codes("BOSS_DROP_NOT_UPGRADE").includes("zz_neg_boss")],
    ["NO_SINK flags zz_neg_junk", codes("NO_SINK").includes("zz_neg_junk")],
    ["DEAD_LEVELS flags zz_neg_skill", codes("DEAD_LEVELS").includes("zz_neg_skill")],
  ];
  const clean = audit(structuredClone(realContent));
  const leaked = JSON.stringify(clean.findings).includes("zz_neg_");
  checks.push(["real content produces no zz_neg_ findings (no false trigger)", !leaked]);
  let ok = true;
  console.log("NEGATIVE CONTROL (corrupted clone of live content)");
  for (const [n, pass] of checks) { console.log(`  ${pass ? "DETECTED " : "MISSED   "} ${n}`); if (!pass) ok = false; }
  console.log(ok ? `negative control PASSED (${checks.length}/${checks.length})` : "negative control FAILED");
  return ok;
}

// ---------------------------------------------------------------------------
if (INJECT) {
  process.exit(runNegativeControl() ? 0 : 1);
} else {
  const R = audit(realContent);
  const outPath = new URL("../docs/v2/generated/progression-audit.json", import.meta.url);
  writeFileSync(outPath, JSON.stringify({ generator: "tools/progression-audit.ts", evidenceClasses: ["verified", "reported", "inferred", "assumed", "outstanding"], ...R }, null, 1) + "\n");
  console.log(`items ${R.counts.items} | equippable ${R.counts.equippable} | actions ${R.counts.actions} | monsters ${R.counts.monsters} (bosses ${R.counts.bosses}) | skills ${R.counts.skills}`);
  console.log(`orphans ${R.inventory.orphans.length} | code-literal-only ${R.inventory.codeGrantedLiteralOnly.length} | unreachable-only ${R.inventory.onlyFromUnplacedMonsters.length} | no-sink ${R.inventory.noSink} | dominated ${R.dominance.dominatedItems} (redundant ${R.dominance.trulyRedundantItems}) | ladder flags ${R.ladderFlags.length}`);
  console.log(`model parity ${R.modelValidation.allMatch ? "OK" : "FAIL"} | parse failures ${R.modelValidation.parseFailures.length}`);
  console.log("\nFINDINGS (ranked)");
  for (const f of R.findings as Finding[]) console.log(`  [${f.rank}] ${f.code} (${f.cls}) ${f.title}`);
  if (TABLES) console.log(md(R));
}
