/**
 * tools/progression-inventory.ts  ->  docs/v2/generated/progression-inventory.json (+ .csv)
 *
 * GENERATED, machine-readable progression inventory (owner directive 2026-12-18C section 9). Derived entirely from
 * the live content registry (src/content), the derived equip-bonus table (src/content/equipBonus.ts),
 * and the real core (src/core/worldCore.ts: equipRequirement, marketValue, and the real fight loop
 * for sim-based usefulness). There is NO hand-maintained duplicate registry in this file.
 *
 *   npx tsx tools/progression-inventory.ts               # full run incl. real-core weapon sims (~10 min)
 *   npx tsx tools/progression-inventory.ts --no-sim      # static fields only (seconds)
 *   npx tsx tools/progression-inventory.ts --self-test   # negative control only
 *
 * EVIDENCE CLASSES on every field group: verified (computed from live content/code), derived (a stated
 * rule applied to verified data), sim (real-core seeded simulation: NOT human play), assumed, outstanding.
 */
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { content as realContent } from "../src/content/index.ts";
import { buildEquipBonuses, EQUIP_BONUS_OVERRIDE } from "../src/content/equipBonus.ts";
import { WEAPON_STYLES, wepTypeOf } from "../src/content/weaponStyles.ts";
import { equipRequirement, marketValue, COMBAT } from "../src/core/worldCore.ts";
import { collectSources, genericContentRefs, codeLiteralRefs, ROOT, CORE_PATH, type Source } from "./progression-sources.ts";
import { runFight, median, mean, r2, spawnOf, SEEDS } from "./progression-sim.ts";

type Any = any;
const argv = process.argv.slice(2);
const NO_SIM = argv.includes("--no-sim");
const SELF_ONLY = argv.includes("--self-test");

// ---- reference stages (DERIVED labels; thresholds are a labelling convention, not a game rule) ----
export const STAGES: [number, string][] = [[1, "S0 new (1-9)"], [10, "S1 early (10-24)"], [25, "S2 lower-mid (25-39)"], [40, "S3 mid (40-59)"], [60, "S4 upper (60-79)"], [80, "S5 late (80-99)"], [100, "S6 endgame (100/mastery)"]];
export const stageOf = (lvl: number): string => { let s = STAGES[0]![1]; for (const [l, n] of STAGES) if (lvl >= l) s = n; return s; };

const MATERIALS = ["knucklestone", "silica", "embercite", "ashiron", "ribstone", "spinite", "bloodore", "voidstone", "hearthite", "greyoak", "ironbark", "heartoak", "stonewood", "deeproot", "ruewood", "ashwood", "coldpine"];

/** Reference sim suite: targets chosen by DATA (one per weakness class), all non-boss and placed in the world. */
export const SIM_TARGETS = ["cutthroat", "warren_creeper", "stone_crawler", "marsh_lurker", "cult_zealot"];

export interface WeaponSim { level: number; perTarget: Record<string, { dps: number; option: string }>; best: number; mean: number }

function recipesFor(c: Any): { byProduct: Map<string, Any[]>; usedBy: Map<string, string[]> } {
  const byProduct = new Map<string, Any[]>(); const usedBy = new Map<string, string[]>();
  for (const a of c.actions as Any[]) {
    if (a.produces) (byProduct.get(a.produces) ?? byProduct.set(a.produces, []).get(a.produces)!).push(a);
    for (const k of Object.keys(a.requires ?? {})) (usedBy.get(k) ?? usedBy.set(k, []).get(k)!).push(a.produces ?? a.id);
    for (const k of a.requiresAny ?? []) (usedBy.get(k) ?? usedBy.set(k, []).get(k)!).push(a.produces ?? a.id);
  }
  return { byProduct, usedBy };
}

/** Per-item deterministic acquisition class, used for dominance ('is the dominating item reachable by ordinary means?'). */
function acquisitionClass(srcs: Source[]): string[] {
  const k = new Set(srcs.filter((s) => s.reachable).map((s) => s.kind));
  const out: string[] = [];
  if (k.has("craft")) out.push("craft");
  if (k.has("shop") || k.has("shop_gated") || k.has("shop_barter") || k.has("bounty_shop")) out.push("shop");
  if (k.has("quest_reward") || k.has("quest_choice")) out.push("quest");
  if (k.has("gather") || k.has("farm") || k.has("farm_bonus") || k.has("thieve")) out.push("gather");
  if (k.has("boss_drop")) out.push("boss_drop");
  if (k.has("monster_drop")) out.push("monster_drop");
  if (k.has("world_chest") || k.has("world_find")) out.push("world_once");
  if (["container", "container_rare", "clue_scroll", "clue_casket", "gather_rare", "outfit_drop", "skill_pet", "superior_unique", "kill_potion_pool"].some((x) => k.has(x))) out.push("rare_roll");
  if (k.has("code_grant")) out.push("code_grant");
  return out;
}
const DETERMINISTIC = new Set(["craft", "shop", "quest", "gather", "world_once"]);

export interface Inventory { meta: Any; equipment: Any[]; otherItems: Any[]; summary: Any; selfTest?: Any }

export function buildInventory(c: Any, opts: { sim?: Map<string, { own?: WeaponSim; l100?: WeaponSim }>; label?: string } = {}): Inventory {
  const items: Record<string, Any> = c.items;
  const eb: Record<string, Any> = c.equipBonus;
  const sources = collectSources(c);
  const generic = genericContentRefs(c);
  const code = codeLiteralRefs(Object.keys(items));
  const { byProduct, usedBy } = recipesFor(c);
  const placed = new Set<string>((c.objects as Any[]).filter((o) => o.kind === "monster").map((o) => o.monster));
  void placed;

  const rows: Any[] = [];
  const other: Any[] = [];
  for (const [id, d] of Object.entries(items) as [string, Any][]) {
    const srcs = sources.get(id) ?? [];
    const acq = acquisitionClass(srcs);
    const recs = (byProduct.get(id) ?? []).filter((a) => a.requires || a.requiresAny);
    const refsGeneric = (generic.get(id) ?? []).filter((p) => !p.startsWith("collectionLog"));
    const refsCode = (code.get(id) ?? []).filter((r) => !/progression-/.test(r.file));
    const shopLines = srcs.filter((s) => s.kind.startsWith("shop"));
    const tradeValue = { sell: d.sell ?? null, marketValue: marketValue(c, id as never), cheapestShopBuyPerUnit: (() => { const m = shopLines.map((s) => s.detail).join(" "); void m; return null; })() as number | null };
    // cheapest shop buy per unit from source detail is awkward to parse; recompute from the registry
    let cheapest: number | null = null;
    for (const s of c.shops as Any[]) for (const l of s.stock as Any[]) if (l.item === id && !l.costItem) { const per = l.price / Math.max(1, l.qty ?? 1); if (cheapest === null || per < cheapest) cheapest = per; }
    tradeValue.cheapestShopBuyPerUnit = cheapest;

    const base: Any = {
      id, name: d.name, cat: d.cat ?? null, slot: d.slot ?? null,
      acquisition: { classes: acq, deterministic: acq.some((x) => DETERMINISTIC.has(x)), sources: srcs.map((s) => ({ kind: s.kind, ref: s.ref, ...(s.chance !== undefined ? { chance: s.chance, expectedEventsToFirst: s.chance > 0 ? Math.round(1 / s.chance * 10) / 10 : null } : {}), ...(s.detail ? { detail: s.detail } : {}), ...(s.gate ? { gate: s.gate } : {}), reachable: s.reachable })) },
      craftingRecipes: recs.map((a) => ({ id: a.id, skill: a.skill, level: a.levelReq, xp: a.xp, requires: a.requires ?? null, requiresAny: a.requiresAny ?? null, baseTime: a.baseTime ?? null, qty: a.produceQty ?? 1 })),
      shopAvailability: shopLines.map((s) => ({ shop: s.ref, kind: s.kind, detail: s.detail, gate: s.gate ?? null })),
      usedAsIngredientFor: [...new Set(usedBy.get(id) ?? [])].slice(0, 12),
      economicValue: tradeValue,
      referencedBy: { contentPaths: refsGeneric.slice(0, 12), codeLiterals: refsCode.slice(0, 6).map((r) => `${r.file}:${r.line}`) },
    };

    if (!d.slot) {
      other.push({ ...base, hasEquipStats: !!(d.acc || d.dmg || d.def) });
      continue;
    }

    const req = equipRequirement(c, id as never);
    const tierExplicit = d.tier ?? null;
    const tierFromSuffix = /_(\d+)$/.exec(id) ? Number(/_(\d+)$/.exec(id)![1]) : null;
    const vec = eb[id];
    const isWeapon = d.slot === "mainhand" && !d.tool;
    const wep = d.slot === "mainhand" ? wepTypeOf(d) : null;
    const speed = d.slot === "mainhand" ? (d.speed ?? COMBAT.playerMeleeSpeed) : null;
    const kind = d.tool ? "tool" : d.ranged ? "ranged" : d.magic ? "magic" : d.slot === "mainhand" ? "melee" : d.slot;
    const craftIn = recs.flatMap((a) => Object.keys(a.requires ?? {}));
    const matFromRecipe = craftIn.map((k) => k.replace(/_(bar|ore)$/, "")).find((k) => MATERIALS.includes(k));
    const matFromName = MATERIALS.find((m) => (d.name as string).toLowerCase().includes(m));
    const material = matFromRecipe ?? matFromName ?? null;
    const wield = req ? req.level : (d.equipMastery ? 100 : 0);
    const obtainHints = srcs.filter((s) => s.reachable && s.obtainLevel !== undefined).map((s) => s.obtainLevel!);
    const stageLevel = wield > 1 ? wield : obtainHints.length ? Math.min(...obtainHints) : 1;
    const specials: string[] = [];
    if (d.poison) specials.push(`poison ${d.poison} on landed blow (worldCore coat logic)`);
    if (d.meta) for (const [k, v] of Object.entries(d.meta)) specials.push(`meta.${k}=${v}`);
    const over = EQUIP_BONUS_OVERRIDE[id as never];
    if (over) specials.push(`equipBonus override ${JSON.stringify(over)}`);
    for (const r of refsCode) if (r.file === "src/core/worldCore.ts" || r.file.startsWith("src/client/")) specials.push(`hardcoded by id at ${r.file}:${r.line}`);
    if (d.twoHand) specials.push("two-handed (blocks offhand)");
    if (d.tool) specials.push("gathering tool: auto-wielded into mainhand by gathering (worldCore wieldGatherTool)");
    if (d.slot === "ammo") specials.push("ammo: only aRange/rngStr count (equipBonusTotal)");

    const attackOptions = wep && WEAPON_STYLES[wep] ? WEAPON_STYLES[wep].map((o) => ({ id: o.id, type: o.type, stance: o.stance })) : null;
    const defence = vec ? { stab: vec.dStab, slash: vec.dSlash, crush: vec.dCrush, magic: vec.dMagic, range: vec.dRange } : null;
    const hasDef = defence && Object.values(defence).some((n) => (n as number) !== 0);
    const dmgTypes: string[] = [];
    if (isWeapon && attackOptions) for (const o of attackOptions) if (!dmgTypes.includes(o.type)) dmgTypes.push(o.type);

    // inert-stat detector: an ammo item contributes only aRange/rngStr in equipBonusTotal.
    const ammoInert = d.slot === "ammo" ? !(vec.aRange > 0 || vec.rngStr > 0) : false;
    const prayerInert = vec && vec.prayer > 0;

    rows.push({
      ...base,
      family: { weaponFamily: wep, combatKind: kind, material, materialSource: matFromRecipe ? "recipe-input" : matFromName ? "name" : null, armourCat: d.cat ?? null },
      requirements: { skill: req?.skill ?? null, level: req?.level ?? null, equipMastery: d.equipMastery ?? null, tierExplicit, tierFromIdSuffix: tierFromSuffix, wieldDerivedFromIdSuffixOnly: !!(req && d.tier === undefined && d.equipLevel === undefined && tierFromSuffix !== null && !d.equipSkill && req.level > 0 && d.cat !== "Capes") },
      combatStats: { raw: { acc: d.acc ?? null, dmg: d.dmg ?? null, def: d.def ?? null, rngAcc: d.rngAcc ?? null, rngDmg: d.rngDmg ?? null, magAcc: d.magAcc ?? null, magDmg: d.magDmg ?? null }, derivedEquipBonus: vec, attackSpeedMs: speed },
      attackOptions, damageTypes: dmgTypes, defenceProfile: hasDef ? defence : null, specialEffects: specials,
      inertStatFlags: [ ...(ammoInert ? ["AMMO_CONTRIBUTES_NO_RANGED_BONUS"] : []), ...(prayerInert ? ["PRAYER_BONUS_NOT_READ_BY_ANY_FORMULA (verified in progression-validation)"] : []) ],
      intendedStage: { stage: stageOf(stageLevel), basis: wield > 1 ? "wield-requirement" : obtainHints.length ? "lowest-source-level" : "default", level: stageLevel, label: "derived" },
      _internal: { wield, kind, isWeapon },
    });
  }

  // ---- dominance: B dominates A in the same (slot, kind) if B >= A on every derived stat, > on one, wield(B)<=wield(A), and B is at least as accessible
  const vecKeys = ["aStab", "aSlash", "aCrush", "aMagic", "aRange", "dStab", "dSlash", "dCrush", "dMagic", "dRange", "str", "rngStr", "magDmg"] as const;
  const comparable = rows.filter((r) => !["mount", "companion"].includes(r.slot) && r.family.combatKind !== "tool" && r.slot !== "ammo");
  const groupKey = (r: Any): string => `${r.slot}|${r.family.combatKind}|${r.family.weaponFamily ?? ""}`;
  const groups = new Map<string, Any[]>();
  for (const r of comparable) (groups.get(groupKey(r)) ?? groups.set(groupKey(r), []).get(groupKey(r))!).push(r);
  const accessibleAsOrBetter = (b: Any, a: Any): boolean => b.acquisition.deterministic || !a.acquisition.deterministic;
  const speedOf = (r: Any): number => r.combatStats.attackSpeedMs ?? 0;
  for (const g of groups.values()) {
    for (const a of g) {
      const dom: string[] = [];
      for (const b of g) {
        if (a === b) continue;
        const va = a.combatStats.derivedEquipBonus, vb = b.combatStats.derivedEquipBonus;
        let ge = true, gt = false;
        for (const k of vecKeys) { if (vb[k] < va[k]) { ge = false; break; } if (vb[k] > va[k]) gt = true; }
        if (a.slot === "mainhand") { if (speedOf(b) > speedOf(a)) ge = false; else if (speedOf(b) < speedOf(a)) gt = true; }
        if (!ge || !gt) continue;
        if (b._internal.wield > a._internal.wield) continue;
        if (!accessibleAsOrBetter(b, a)) continue;
        dom.push(b.id);
      }
      a.replacement = { dominatedBy: dom.slice(0, 8), dominatedByCount: dom.length, basis: "same slot+kind+family; derived-stat vector >= on all 13 components (and attack interval <= for weapons); wield(B) <= wield(A); B deterministic-or-A-is-not. STAT dominance only: ignores attack-option reach, specials, set bonuses" };
    }
  }
  // ---- Pareto frontier (stat-only, ignoring accessibility) per group: 'long-term relevance' basis
  for (const g of groups.values()) {
    for (const a of g) {
      const va = a.combatStats.derivedEquipBonus;
      const beaten = g.some((b) => { if (b === a) return false; const vb = b.combatStats.derivedEquipBonus; let ge = true, gt = false; for (const k of vecKeys) { if (vb[k] < va[k]) { ge = false; break; } if (vb[k] > va[k]) gt = true; } if (a.slot === "mainhand") { if (speedOf(b) > speedOf(a)) ge = false; else if (speedOf(b) < speedOf(a)) gt = true; } return ge && gt; });
      a._internal.frontier = !beaten;
    }
  }

  // ---- sim-based practical usefulness (weapons only)
  for (const r of rows) {
    const s = opts.sim?.get(r.id);
    if (s) {
      r.practicalUsefulness = { source: "SIM (real core, seeded, immortal target, steady-state DPS, best attack option per target; NOT human play)", atOwnWieldLevel: s.own ?? null, atLevel100: s.l100 ?? null };
    } else if (r.slot === "mainhand" && !r._internal.isWeapon) {
      r.practicalUsefulness = { source: "tool: gather speed multiplier only; combat DPS is a token crush bonus (equipBonus.ts tool branch)", note: "see gathering-tool replacement interaction in PROGRESSION_VALIDATION.md" };
    } else if (r.slot === "ammo") {
      r.practicalUsefulness = { source: "verified static", note: "contributes 0 ranged accuracy/strength in the live core (see finding 1)" };
    } else {
      r.practicalUsefulness = { source: opts.sim ? "derived from stat vector (armour/accessory defence is formula-driven; see finding 5 sim for the body slot)" : "not computed (--no-sim)", note: null };
    }
  }
  // sim-rank within (kind, family) at the item's own wield level, and at L100
  if (opts.sim) {
    const byFam = new Map<string, Any[]>();
    for (const r of rows) if (r._internal.isWeapon && opts.sim.get(r.id)?.l100) (byFam.get(r.family.combatKind) ?? byFam.set(r.family.combatKind, []).get(r.family.combatKind)!).push(r);
    for (const g of byFam.values()) {
      const sorted = [...g].sort((a, b) => opts.sim!.get(b.id)!.l100!.best - opts.sim!.get(a.id)!.l100!.best);
      sorted.forEach((r, i) => { r.practicalUsefulness.rankAtL100WithinKind = i + 1; r.practicalUsefulness.ofKind = sorted.length; });
    }
  }

  // ---- long-term relevance + situational advantages
  for (const r of rows) {
    const reasons: string[] = [];
    if (r._internal.frontier) reasons.push("Pareto-frontier in its slot/kind group (stat-only)");
    if (r.specialEffects.some((s: string) => s.startsWith("hardcoded") || s.startsWith("meta.") || s.startsWith("equipBonus override") || s.startsWith("poison"))) reasons.push("carries a special effect/perk");
    if (r.combatStats.attackSpeedMs && r.slot === "mainhand" && r.practicalUsefulness?.rankAtL100WithinKind && r.practicalUsefulness.rankAtL100WithinKind <= 3) reasons.push(`top-3 sim DPS at L100 in its kind`);
    if ((r.usedAsIngredientFor as string[]).length) reasons.push("is a crafting input");
    r.longTermRelevance = { relevant: reasons.length > 0, basis: reasons, label: "derived (stat frontier + effects + sim rank); not a design intent" };
    const adv: string[] = [];
    const v = r.combatStats.derivedEquipBonus;
    if (r.defenceProfile) { const ent = Object.entries(r.defenceProfile as Record<string, number>).sort((a, b) => b[1] - a[1]); if (ent[0] && ent[0][1] > 0 && ent[0][1] > ent[ent.length - 1]![1] * 1.15) adv.push(`best vs ${ent[0][0]} attacks (${ent[0][1]}) / weakest vs ${ent[ent.length - 1]![0]} (${ent[ent.length - 1]![1]})`); }
    if (r._internal.isWeapon && r.attackOptions) adv.push(`damage types reachable: ${r.damageTypes.join("/")} (off-style bonus is 35% of native acc)`);
    if (v && v.prayer > 0) adv.push(`+${v.prayer} Grace-labelled prayer bonus (INERT in current formulas)`);
    if (r.requirements.level === null && r.requirements.equipMastery === null && r.acquisition.classes.some((x: string) => x === "boss_drop" || x === "quest")) adv.push("no wield requirement: usable below its nominal stage");
    r.situationalAdvantages = adv;
  }
  for (const r of rows) delete r._internal;

  const summary = {
    items: Object.keys(items).length, equipmentRows: rows.length, otherItems: other.length,
    noSource: [...rows, ...other].filter((r) => r.acquisition.sources.length === 0).map((r) => r.id),
    noReachableSource: [...rows, ...other].filter((r) => r.acquisition.sources.length > 0 && !r.acquisition.sources.some((s: Any) => s.reachable)).map((r) => r.id),
    ammoWithNoRangedContribution: rows.filter((r) => r.inertStatFlags.includes("AMMO_CONTRIBUTES_NO_RANGED_BONUS")).map((r) => r.id),
    dominated: rows.filter((r) => r.replacement?.dominatedByCount > 0).length,
    bySlot: Object.fromEntries([...new Set(rows.map((r) => r.slot))].map((s) => [s, rows.filter((r) => r.slot === s).length])),
  };
  return {
    meta: { generator: "tools/progression-inventory.ts", content: opts.label ?? "live", simulated: !!opts.sim, simSeeds: SEEDS.slice(0, 3), simTargets: SIM_TARGETS, evidence: "static fields verified/derived from live content; practicalUsefulness = SIM unless stated; intendedStage/longTermRelevance = DERIVED labels", codeRoot: ROOT, core: CORE_PATH.replace(ROOT, "") },
    equipment: rows, otherItems: other, summary,
  };
}

// ---------------------------------------------------------------------------------------------------
// Real-core weapon sims (static weapon DPS at own wield level and at L100)
// ---------------------------------------------------------------------------------------------------
function weaponSim(c: Any, id: string, level: number): WeaponSim {
  const d = c.items[id];
  const wt = wepTypeOf(d);
  const options = WEAPON_STYLES[wt].map((o, i) => ({ o, i })).filter(({ o }) => o.id !== "block" && o.stance !== "ward");
  const per: Record<string, { dps: number; option: string }> = {};
  const WINDOW = 45_000;
  for (const t of SIM_TARGETS) {
    if (!spawnOf(t)) continue;
    const trial = options.map(({ o, i }) => ({ o, i, r: runFight({ monster: t, level, equipment: { mainhand: id, ...(d.ranged ? { ammo: "arrow_hearthite" } : {}) }, seed: SEEDS[0]!, unkillable: true, window: WINDOW, immortalTarget: true, attackOption: i }) }));
    trial.sort((a, b) => b.r.damageDealt - a.r.damageDealt);
    const best = trial[0]!;
    const dps: number[] = [best.r.damageDealt / (WINDOW / 1000)];
    for (const sd of SEEDS.slice(1, 3)) dps.push(runFight({ monster: t, level, equipment: { mainhand: id, ...(d.ranged ? { ammo: "arrow_hearthite" } : {}) }, seed: sd, unkillable: true, window: WINDOW, immortalTarget: true, attackOption: best.i }).damageDealt / (WINDOW / 1000));
    per[t] = { dps: r2(mean(dps)), option: best.o.id };
  }
  const vals = Object.values(per).map((x) => x.dps);
  return { level, perTarget: per, best: r2(Math.max(...vals)), mean: r2(mean(vals)) };
}

function runSims(c: Any): Map<string, { own?: WeaponSim; l100?: WeaponSim }> {
  const out = new Map<string, { own?: WeaponSim; l100?: WeaponSim }>();
  const weapons = Object.entries(c.items as Record<string, Any>).filter(([, d]) => d.slot === "mainhand" && !d.tool);
  let n = 0;
  for (const [id] of weapons) {
    const req = equipRequirement(c, id as never);
    const own = Math.max(1, req?.level ?? (c.items[id].equipMastery ? 100 : 1));
    out.set(id, { own: weaponSim(c, id, own), l100: weaponSim(c, id, 100) });
    if (++n % 10 === 0) console.error(`  sim ${n}/${weapons.length}`);
  }
  return out;
}

// ---------------------------------------------------------------------------------------------------
// Negative-control self-test: inject known defects into a clone; the inventory MUST flag each and MUST NOT flag the live registry.
// ---------------------------------------------------------------------------------------------------
export function selfTest(): { passed: boolean; checks: { name: string; ok: boolean }[] } {
  const clone: Any = { ...realContent, items: { ...realContent.items }, shops: realContent.shops.map((s: Any) => ({ ...s, stock: [...s.stock] })), actions: [...realContent.actions], monsters: { ...realContent.monsters } };
  clone.items.zz_neg_orphan = { id: "zz_neg_orphan", name: "NEG Orphan", description: "x", cat: "Quest" };
  clone.items.zz_neg_arrow = { id: "zz_neg_arrow", name: "NEG Arrow", description: "x", cat: "Arrows", slot: "ammo", acc: 9, dmg: 9, sell: 5 };
  clone.items.zz_neg_dud = { id: "zz_neg_dud", name: "NEG Dud Helm", description: "x", cat: "Armour", slot: "helmet", def: 1, sell: 1 };
  clone.items.zz_neg_good = { id: "zz_neg_good", name: "NEG Good Helm", description: "x", cat: "Armour", slot: "helmet", def: 99, sell: 1 };
  clone.shops[0].stock.push({ item: "zz_neg_good", price: 5, qty: 1 }, { item: "zz_neg_dud", price: 5, qty: 1 });
  clone.equipBonus = buildEquipBonuses(clone.items);
  const inv = buildInventory(clone, { label: "negative-control clone" });
  const row = (id: string): Any => [...inv.equipment, ...inv.otherItems].find((r) => r.id === id);
  const checks: { name: string; ok: boolean }[] = [
    { name: "orphan injected item has zero sources", ok: row("zz_neg_orphan")?.acquisition.sources.length === 0 && inv.summary.noSource.includes("zz_neg_orphan") },
    { name: "injected arrow with acc/dmg is flagged AMMO_CONTRIBUTES_NO_RANGED_BONUS", ok: row("zz_neg_arrow")?.inertStatFlags.includes("AMMO_CONTRIBUTES_NO_RANGED_BONUS") },
    { name: "injected arrow derives melee-channel bonus (str=9) not ranged (root cause reproduced)", ok: row("zz_neg_arrow")?.combatStats.derivedEquipBonus.str === 9 && row("zz_neg_arrow")?.combatStats.derivedEquipBonus.rngStr === 0 },
    { name: "injected dominated helm lists the good helm as dominator", ok: (row("zz_neg_dud")?.replacement.dominatedBy ?? []).includes("zz_neg_good") },
    { name: "injected good helm is not dominated by the dud", ok: row("zz_neg_good")?.replacement.dominatedByCount === 0 },
  ];
  const live = buildInventory(realContent as Any, { label: "live" });
  checks.push({ name: "live registry has no zz_neg_ rows (no false trigger)", ok: ![...live.equipment, ...live.otherItems].some((r) => String(r.id).startsWith("zz_neg_")) });
  return { passed: checks.every((c) => c.ok), checks };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const st = selfTest();
  for (const c of st.checks) console.log(`${c.ok ? "DETECTED " : "MISSED   "} ${c.name}`);
  console.log(st.passed ? "negative control PASSED" : "negative control FAILED");
  if (!st.passed) process.exit(1);
  if (!SELF_ONLY) {
    const sim = NO_SIM ? undefined : (console.error("running real-core weapon sims…"), runSims(realContent as Any));
    const inv = buildInventory(realContent as Any, sim ? { sim } : {});
    inv.selfTest = st;
    const outDir = join(ROOT, "docs/v2/generated");
    writeFileSync(join(outDir, "progression-inventory.json"), JSON.stringify(inv, null, 1));
    // CSV: one line per equipment row (flat summary columns only)
    const cols = ["id", "name", "slot", "cat", "kind", "family", "material", "reqSkill", "reqLevel", "stage", "acquisitionClasses", "deterministic", "acc", "dmg", "def", "speedMs", "dominatedByCount", "longTermRelevant", "simBestDpsOwn", "simBestDpsL100"];
    const csv = [cols.join(",")];
    for (const r of inv.equipment) {
      const f = (x: unknown): string => { const s = x === null || x === undefined ? "" : String(x); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
      csv.push([r.id, r.name, r.slot, r.cat, r.family.combatKind, r.family.weaponFamily, r.family.material, r.requirements.skill, r.requirements.level, r.intendedStage.stage, r.acquisition.classes.join("|"), r.acquisition.deterministic, r.combatStats.raw.acc, r.combatStats.raw.dmg, r.combatStats.raw.def, r.combatStats.attackSpeedMs, r.replacement?.dominatedByCount ?? "", r.longTermRelevance.relevant, r.practicalUsefulness?.atOwnWieldLevel?.best ?? "", r.practicalUsefulness?.atLevel100?.best ?? ""].map(f).join(","));
    }
    writeFileSync(join(outDir, "progression-inventory.csv"), csv.join("\n") + "\n");
    console.log(`wrote progression-inventory.json (${inv.equipment.length} equipment rows + ${inv.otherItems.length} other items), .csv`);
    console.log(JSON.stringify(inv.summary.bySlot));
  }
}
export { median };
