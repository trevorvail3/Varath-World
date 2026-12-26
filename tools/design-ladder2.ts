/**
 * tools/design-ladder2.ts  ->  docs/v2/generated/design/ladder2.json
 * -------------------------------------------------------------------
 * DESIGN + SIMULATION ONLY (owner direction 1). Completes the ORDINARY equipment ladder per style/slot/band,
 * decomposes and resolves the "wield-50 wall" (previous finding: model unlock time 5.7 h -> 24.5 h melee at wield 50),
 * and tests horizontal (family-niche) choice. Nothing under src/ or content is changed: scenario patches are IN-MEMORY
 * overlays on the validated inventory rows and (for combat sims) on the live registry, restored and checked.
 *
 *   npx tsx tools/design-ladder2.ts              # self-test, then generate (about 3-6 min: real-core family/niche sims)
 *   npx tsx tools/design-ladder2.ts --self-test
 *   npx tsx tools/design-ladder2.ts --no-sim     # static + hours model only (seconds)
 *
 * Differences from tools/design-ladder.ts (kept untouched):
 *  - unlock hours are FULL-CHAIN: wield skill + craft skill + the gathering/smelting levels needed to make the recipe inputs
 *    (e.g. spear_10 needs Smithing 95 for the bar and Mining 93 for the ore, not only the 94 of the recipe). Sequential model, upper bound.
 *  - the gap tables are by access level in the owner's provisional bands (1-30 / 31-50 / 51-70 / 71-90 / 91-100).
 *  - scenarios are ease-only (never raise a requirement) unless explicitly marked and flagged.
 *
 * Evidence tags: verified (static content) | sim (real core, seeded) | model (hours arithmetic on the audit anchors) | assumed | inferred | outstanding.
 * Hours are MODEL ESTIMATES (upper-bound training speed, inputs on hand). No player data exists.
 */
import { existsSync } from "node:fs";
import { join } from "node:path";
import {
  Any, content, equipment, audit, defSum, bonus, styleOf, primaryType, ordinaryRoute, fightX, bestOption, writeOut, flag, r1, r2, r3, mean, median, GEN_DIR,
} from "./design-lib.ts";
import { buildModel, hoursTo as modelHoursTo, type Patch } from "./design-pacing.ts";
import { deriveEquipBonus } from "../src/content/equipBonus.ts";

const C: Any = content;
const NO_SIM = flag("no-sim");
export const BANDS = [{ id: "early", lo: 1, hi: 30 }, { id: "developing", lo: 31, hi: 50 }, { id: "mid", lo: 51, hi: 70 }, { id: "late", lo: 71, hi: 90 }, { id: "end", lo: 91, hi: 100 }] as const;
export const bandOf = (lvl: number): string => (BANDS.find((b) => lvl >= b.lo && lvl <= b.hi)?.id ?? (lvl < 1 ? "early" : "end"));

// ---------------------------------------------------------------------------------------------
// Rows
// ---------------------------------------------------------------------------------------------
interface Craft { skill: string; level: number; requires: Record<string, number> }
export interface Row {
  id: string; name: string; slot: string; group: string; family: string | null; material: string | null;
  wield: { skill: string; level: number } | null; craft: Craft | null; shop: boolean; ordinary: boolean; questFloor: number; power: number; placeholder: boolean; note: string;
}
function archetype(e: Any): string {
  const b = bonus(e); if (!defSum(e)) return "none";
  const m = Math.max(b.dStab, b.dSlash, b.dCrush, b.dMagic, b.dRange);
  return b.dMagic === m && b.dMagic > b.dCrush ? "robe" : b.dRange === m && b.dRange > b.dCrush ? "leather" : "plate";
}
function groupOf(e: Any): string {
  if (e.slot === "mainhand") { const s = styleOf(e); if (s === "ranged") return "ranged"; if (s === "magic") return "magic"; const t = primaryType(e.id); return t === "stab" ? "stab" : t === "slash" ? "slash" : t === "crush" ? "crush" : "melee-other"; }
  if (["armor", "helmet", "legs", "boots"].includes(e.slot)) return archetype(e);
  return e.slot; // offhand, cape, ring, necklace, ammo
}
const GEAR = equipment.filter((e) => !["mount", "companion"].includes(e.slot) && e.family.combatKind !== "tool" && e.cat !== "Gathering Gear" && e.cat !== "Tools");
function baseRows(): Row[] {
  return GEAR.map((e) => {
    const o = ordinaryRoute(e); const c = e.craftingRecipes[0]; const shop = (e.acquisition.sources as Any[]).some((s) => s.kind === "shop");
    return {
      id: e.id, name: e.name, slot: e.slot, group: groupOf(e), family: e.family.weaponFamily ?? null, material: e.family.material ?? null,
      wield: e.requirements.skill ? { skill: e.requirements.skill, level: e.requirements.level } : null,
      craft: c ? { skill: c.skill, level: c.level, requires: c.requires ?? {} } : null, shop, ordinary: o.ok && !(e.requirements.equipMastery), questFloor: o.questFloor ?? 0,
      power: e.slot === "mainhand" ? e.practicalUsefulness?.atLevel100?.mean ?? 0 : defSum(e), placeholder: false, note: "",
    };
  });
}

// ---------------------------------------------------------------------------------------------
// Scenario engine (ease-only overlays)
// ---------------------------------------------------------------------------------------------
export interface Placeholder { id: string; name: string; slot: string; group: string; family: string | null; material: string | null; wield: { skill: string; level: number } | null; craft: Craft | null; powerFrom: string; powerFactor: number; source: string; statIntent: string; gap: string }
export interface Scenario {
  id: string; label: string;
  /** craft level overrides for existing items (ease-only unless flagged) */
  craftLevel?: Record<string, number>;
  /** NEW craft routes for existing item ids (additive recipe rows) */
  addRecipes?: Record<string, Craft>;
  /** action level overrides (ore / bar / log gates); ease-only */
  actionLevel?: Record<string, number>;
  placeholders?: Placeholder[];
}
const baseActions: Any[] = C.actions;
const buyable = new Set<string>();
for (const s of C.shops as Any[]) for (const l of s.stock as Any[]) if (!l.requiresFlag && !l.requiresRep && !l.costItem) buyable.add(l.item);
const producers = new Map<string, Any[]>();
for (const a of baseActions) if (a.produces) { const l = producers.get(a.produces) ?? []; l.push(a); producers.set(a.produces, l); }

/** Resolve the recipe inputs to the skills and levels a player must own (cheapest producer per input), plus the number of base gather actions. */
export function chainOf(recipe: Craft, scn: Scenario | null): { need: Record<string, number>; gatherActions: number; hidden: string[] } {
  const need: Record<string, number> = {}; const hidden: string[] = []; let gather = 0;
  const bump = (sk: string, lv: number): void => { need[sk] = Math.max(need[sk] ?? 0, lv); };
  bump(recipe.skill, recipe.level);
  const lv = (a: Any): number => scn?.actionLevel?.[a.id] ?? a.levelReq;
  const walk = (item: string, qty: number, depth: number): void => {
    if (buyable.has(item) || depth > 5) return;
    const ps = (producers.get(item) ?? []).filter((a) => !a.questOnly);
    if (!ps.length) return;
    const pick = ps.slice().sort((a, b) => lv(a) - lv(b) || Number(!!a.requires) - Number(!!b.requires))[0]!;
    const per = pick.produceQty ?? 1; const runs = Math.ceil(qty / per);
    bump(pick.skill, lv(pick));
    if (pick.requires) { for (const [k, q] of Object.entries(pick.requires as Record<string, number>)) walk(k, q * runs, depth + 1); }
    else gather += runs;
  };
  for (const [k, q] of Object.entries(recipe.requires)) walk(k, q, 0);
  for (const [sk, l] of Object.entries(need)) if (sk !== recipe.skill && l > recipe.level) hidden.push(`${sk} ${l}`);
  return { need, gatherActions: gather, hidden };
}

const baseModel = buildModel();
const auditAnchor = (skill: string, L: number): number | null => {
  const t = audit.timeToLevel.skills[skill]; if (!t?.modelled) return null;
  if (L <= 1) return 0;
  const pts: [number, number][] = [[1, 0], [25, t.hoursToL25], [50, t.hoursToL50], [75, t.hoursToL75], [90, t.hoursToL90], [100, t.hoursToL100]];
  for (let i = 1; i < pts.length; i++) { const [l0, h0] = pts[i - 1]!, [l1, h1] = pts[i]!; if (L <= l1) return h0 + ((L - l0) / (l1 - l0)) * (h1 - h0); }
  return t.hoursToL100;
};
const modelCache = new Map<string, Record<string, Any[]>>();
function modelFor(scn: Scenario | null): Record<string, Any[]> {
  if (!scn || !scn.actionLevel || !Object.keys(scn.actionLevel).length) return baseModel;
  const hit = modelCache.get(scn.id); if (hit) return hit;
  const patch: Patch = { actions: Object.fromEntries(Object.entries(scn.actionLevel).map(([k, v]) => [k, { levelReq: v }])) };
  const m = buildModel(patch); modelCache.set(scn.id, m); return m;
}
/** Scenario hours = audit anchor x (scenario model / baseline model): a pure ratio on the audit's number. */
export function hoursScn(skill: string, L: number, scn: Scenario | null): number | null {
  const a = auditAnchor(skill, L); if (a === null) return null;
  if (!scn || !scn.actionLevel) return a;
  const mb = modelHoursTo(baseModel, skill, L), ms = modelHoursTo(modelFor(scn), skill, L);
  return mb && ms ? a * (ms / mb) : a;
}

export interface Resolved extends Row { accessOld: number; accessChain: number; need: Record<string, number>; gatherActions: number; hidden: string[]; hours: number | null }
export function resolve(rows: Row[], scn: Scenario | null): Resolved[] {
  const all: Row[] = rows.map((r) => ({ ...r }));
  if (scn) {
    for (const r of all) {
      const cl = scn.craftLevel?.[r.id]; if (cl !== undefined && r.craft) r.craft = { ...r.craft, level: cl };
      const ar = scn.addRecipes?.[r.id]; if (ar) { r.craft = ar; r.ordinary = true; r.note = "additive craft route (existing item id)"; }
    }
    for (const p of scn.placeholders ?? []) {
      const nb = rows.find((r) => r.id === p.powerFrom); all.push({ id: p.id, name: p.name, slot: p.slot, group: p.group, family: p.family, material: p.material, wield: p.wield, craft: p.craft, shop: false, ordinary: true, questFloor: 0, power: r2((nb?.power ?? 0) * p.powerFactor), placeholder: true, note: p.statIntent });
    }
  }
  return all.map((r) => {
    const ch = r.craft && !r.shop ? chainOf(r.craft, scn) : { need: {} as Record<string, number>, gatherActions: 0, hidden: [] as string[] };
    const need: Record<string, number> = { ...ch.need };
    if (r.wield) need[r.wield.skill] = Math.max(need[r.wield.skill] ?? 0, r.wield.level);
    let hours: number | null = 0;
    for (const [sk, l] of Object.entries(need)) { const h = hoursScn(sk, l, scn); hours = hours === null || h === null ? null : hours + h; }
    const accessOld = Math.max(r.wield?.level ?? 0, r.craft && !r.shop ? r.craft.level : 0, r.questFloor);
    const accessChain = Math.max(accessOld, ...Object.entries(need).filter(([sk]) => !["edge", "ward", "draw", "faith", "vigour", "vitality"].includes(sk)).map(([, l]) => l), r.wield?.level ?? 0);
    return { ...r, accessOld, accessChain, need, gatherActions: ch.gatherActions, hidden: ch.hidden, hours: hours === null ? null : r2(hours) };
  });
}

// ---------------------------------------------------------------------------------------------
// Gap tables: group x slot x band
// ---------------------------------------------------------------------------------------------
const TABLE_GROUPS: { slot: string; groups: string[] }[] = [
  { slot: "mainhand", groups: ["stab", "slash", "crush", "ranged", "magic"] },
  { slot: "offhand", groups: ["offhand"] },
  { slot: "helmet", groups: ["plate", "leather", "robe"] }, { slot: "armor", groups: ["plate", "leather", "robe"] },
  { slot: "legs", groups: ["plate", "leather", "robe"] }, { slot: "boots", groups: ["plate", "leather", "robe"] },
  { slot: "cape", groups: ["cape"] }, { slot: "ring", groups: ["ring"] }, { slot: "necklace", groups: ["necklace"] }, { slot: "ammo", groups: ["ammo"] },
];
export function gapTable(rs: Resolved[]): Any {
  const out: Any[] = [];
  for (const t of TABLE_GROUPS) for (const g of t.groups) {
    const pool = rs.filter((r) => r.slot === t.slot && r.group === g);
    if (!pool.length) continue;
    const cells: Any = {}; const holes: string[] = [];
    for (const b of BANDS) {
      const ord = pool.filter((r) => r.ordinary && bandOf(r.accessChain) === b.id);
      const non = pool.filter((r) => !r.ordinary && bandOf(Math.max(r.accessOld, r.wield?.level ?? 0)) === b.id);
      const best = ord.slice().sort((a, c) => c.power - a.power)[0];
      cells[b.id] = { ordinary: ord.length, best: best?.id ?? null, bestPower: best ? r1(best.power) : null, nonOrdinary: non.length };
      if (!ord.length) holes.push(b.id);
    }
    out.push({ slot: t.slot, group: g, items: pool.length, ordinaryItems: pool.filter((r) => r.ordinary).length, topOrdinaryAccess: Math.max(0, ...pool.filter((r) => r.ordinary).map((r) => r.accessChain)), cells, holes });
  }
  return out;
}
/** Holes that matter: a hole in a band that lies BELOW the group's own top ordinary access (a missing rung) or the group is entirely absent in the band. */
export function holeSummary(table: Any[]): Any {
  const byBand: Record<string, number> = {}; let total = 0; const list: string[] = [];
  for (const row of table) for (const h of row.holes as string[]) {
    if (["cape", "ring", "necklace", "ammo", "offhand"].includes(row.group) && h === "end" && row.topOrdinaryAccess >= 91) continue;
    byBand[h] = (byBand[h] ?? 0) + 1; total++; list.push(`${row.slot}/${row.group}/${h}`);
  }
  return { total, byBand, list };
}

// ---------------------------------------------------------------------------------------------
// Kit staircase: best ordinary item per slot reachable within H hours (full chain, sequential model)
// ---------------------------------------------------------------------------------------------
const KIT_SLOTS = ["mainhand", "offhand", "helmet", "armor", "legs", "boots"] as const;
function styleGroups(style: "melee" | "ranged" | "magic"): string[] { return style === "melee" ? ["stab", "slash", "crush"] : [style]; }
function poolFor(rs: Resolved[], style: "melee" | "ranged" | "magic", slot: string): Resolved[] {
  return rs.filter((r) => r.ordinary && r.hours !== null && r.slot === slot && (slot === "mainhand" ? styleGroups(style).includes(r.group) : slot === "offhand" ? r.group === "offhand" && r.power > 0 : ["plate", "leather", "robe"].includes(r.group)));
}
const topPowerCache = new Map<string, number>();
function topPower(base: Resolved[], style: "melee" | "ranged" | "magic", slot: string): number {
  const k = `${style}|${slot}`; const hit = topPowerCache.get(k); if (hit !== undefined) return hit;
  const v = Math.max(1, ...poolFor(base, style, slot).map((r) => r.power)); topPowerCache.set(k, v); return v;
}
export function staircase(rs: Resolved[], base: Resolved[], style: "melee" | "ranged" | "magic"): Any {
  const pools = KIT_SLOTS.map((s) => ({ slot: s, items: poolFor(rs, style, s).sort((a, b) => a.hours! - b.hours! || b.power - a.power), top: topPower(base, style, s) }));
  const times = [...new Set(pools.flatMap((p) => p.items.map((i) => i.hours!)))].sort((a, b) => a - b);
  const steps: Any[] = []; let last = -1; const indexAt = (h: number): { idx: number; pick: Record<string, string> } => {
    let sum = 0; const pick: Record<string, string> = {};
    for (const p of pools) { const av = p.items.filter((i) => i.hours! <= h); const best = av.slice().sort((a, b) => b.power - a.power)[0]; if (best) { sum += best.power / p.top; pick[p.slot] = best.id; } }
    return { idx: r3(sum / pools.length), pick };
  };
  for (const h of times) { const { idx, pick } = indexAt(h); if (idx >= last + 0.02) { steps.push({ hours: h, index: idx, kit: pick }); last = idx; } }
  const finalIdx = indexAt(times[times.length - 1] ?? 0).idx;
  const hoursAt = (target: number): number | null => { for (const h of times) if (indexAt(h).idx >= target * finalIdx - 1e-9) return h; return null; };
  const marks = [0.4, 0.55, 0.7, 0.85, 0.95, 1.0]; const ms = marks.map((m) => ({ fractionOfFinal: m, hours: hoursAt(m) }));
  const ratios: number[] = []; for (let i = 1; i < ms.length; i++) { const a = ms[i - 1]!.hours, b = ms[i]!.hours; if (a && b && a > 0.5) ratios.push(r2(b / a)); }
  return { style, finalIndex: finalIdx, steps, milestones: ms, stepRatios: ratios, maxStepRatioFrom0p5h: ratios.length ? Math.max(...ratios) : null, hoursToFinal: times[times.length - 1] ?? null };
}
/** Legacy view (design-ladder.ts kitFor): best ordinary item per slot with WIELD <= W, hours as sum over distinct skills. Reproduces the 5.7 h -> 24.5 h figures; `full` adds the chain. */
export function legacyKit(rs: Resolved[], style: "melee" | "ranged" | "magic", W: number): Any {
  const need: Record<string, number> = {}; const needFull: Record<string, number> = {}; const kit: Record<string, string> = {};
  for (const slot of KIT_SLOTS) {
    const cands = rs.filter((r) => !r.placeholder && r.ordinary && r.slot === slot && (r.wield?.level ?? 0) <= W && r.questFloor <= W && (slot === "mainhand" ? styleGroups(style).includes(r.group) : slot === "offhand" ? r.group === "offhand" && r.power > 0 : ["plate", "leather", "robe"].includes(r.group)));
    const best = cands.sort((a, b) => b.power - a.power || (b.wield?.level ?? 0) - (a.wield?.level ?? 0))[0]; if (!best) continue;
    kit[slot] = best.id;
    if (best.wield) need[best.wield.skill] = Math.max(need[best.wield.skill] ?? 0, best.wield.level);
    if (best.craft && !best.shop) need[best.craft.skill] = Math.max(need[best.craft.skill] ?? 0, best.craft.level);
    for (const [sk, l] of Object.entries(best.need)) needFull[sk] = Math.max(needFull[sk] ?? 0, l);
  }
  const hrs = (n: Record<string, number>): number | null => { let t = 0; for (const [sk, l] of Object.entries(n)) { const h = auditAnchor(sk, l); if (h === null) return null; t += h; } return r2(t); };
  const limiting = Object.entries(needFull).map(([sk, l]) => ({ sk, l, h: auditAnchor(sk, l) ?? 0 })).sort((a, b) => b.h - a.h)[0];
  return { style, W, kit, craftOnlyHours: hrs(need), fullChainHours: hrs(needFull), skillsFull: needFull, limiting: limiting ? `${limiting.sk} ${limiting.l} (${r1(limiting.h)} h)` : null };
}

// ---------------------------------------------------------------------------------------------
// Scenarios. All ease-only except where marked. Existing item ids and recipes are never removed.
// ---------------------------------------------------------------------------------------------
// Voidstone is tier 9 (wield 40, power ~97% of hearthite) and drop-only today. R-A gives it a craft route. Levels spread by slot like every other tier
// (boots/helm first, body last). legs_9 does not exist: a placeholder (proposal) below.
// C5.2 has since shipped these overlays into the registry. The historical overlay tables stay (they document the decision) but are filtered
// to what is NOT yet in the registry, so every scenario stays a valid additive/ease-only overlay on the live content and S0 is the live state.
const VOID_RECIPES_ALL: Record<string, Craft> = {
  boot_9: { skill: "smithing", level: 78, requires: { voidstone_bar: 3 } }, helm_9: { skill: "smithing", level: 79, requires: { voidstone_bar: 3 } },
  dagger_9: { skill: "smithing", level: 79, requires: { voidstone_bar: 2 } }, sword_9: { skill: "smithing", level: 80, requires: { voidstone_bar: 3 } },
  hammer_9: { skill: "smithing", level: 81, requires: { voidstone_bar: 4 } }, spear_9: { skill: "smithing", level: 82, requires: { voidstone_bar: 4 } },
  shield_9: { skill: "smithing", level: 82, requires: { voidstone_bar: 4 } }, claymore_9: { skill: "smithing", level: 83, requires: { voidstone_bar: 5 } },
  armor_9: { skill: "smithing", level: 85, requires: { voidstone_bar: 6 } },
};
const hasRecipeFor = (id: string): boolean => (C.actions as Any[]).some((a) => a.produces === id && a.requires);
const VOID_RECIPES: Record<string, Craft> = Object.fromEntries(Object.entries(VOID_RECIPES_ALL).filter(([id]) => !hasRecipeFor(id)));
const voidRecipeCheck = (): boolean => Object.keys(VOID_RECIPES_ALL).every((id) => C.items[id]);
// R-B: the chain levels that currently sit ABOVE the recipes that use them.
const CHAIN_EASE_ALL: Record<string, number> = { mine_voidstone: 72, smelt_voidstone: 76, mine_hearthite: 88, smelt_hearthite: 90 };
const CHAIN_EASE: Record<string, number> = Object.fromEntries(Object.entries(CHAIN_EASE_ALL).filter(([id, lv]) => lv < ((C.actions as Any[]).find((a) => a.id === id)?.levelReq ?? 0)));

const PLACEHOLDERS: Placeholder[] = [
  { id: "legs_9", name: "Voidstone Leg Plate (placeholder)", slot: "legs", group: "plate", family: null, material: "voidstone", wield: { skill: "ward", level: 40 }, craft: { skill: "smithing", level: 81, requires: { voidstone_bar: 5 } }, powerFrom: "armor_9", powerFactor: 0.85, source: "craft", statIntent: "completes the voidstone plate set (boot_9/helm_9/armor_9/shield_9 exist; legs do not). def about 0.85x armor_9 following the armor_10 to legs_8 ratio", gap: "legs/plate/late" },
  { id: "spear_5", name: "Spinite Spear (placeholder)", slot: "mainhand", group: "stab", family: "spear", material: "spinite", wield: { skill: "edge", level: 25 }, craft: { skill: "smithing", level: 47, requires: { spinite_bar: 3 } }, powerFrom: "spear_4", powerFactor: 1.08, source: "craft", statIntent: "fills the missing tier 5 spear (dagger_5 and sword_5 exist); step 1.08x over spear_4 (inside S-4 1.25x)", gap: "mainhand/stab/developing" },
  { id: "hammer_5", name: "Spinite Mace (placeholder)", slot: "mainhand", group: "crush", family: "hammer", material: "spinite", wield: { skill: "edge", level: 25 }, craft: { skill: "smithing", level: 45, requires: { spinite_bar: 3 } }, powerFrom: "hammer_4", powerFactor: 1.08, source: "craft", statIntent: "fills the missing tier 5 crush weapon", gap: "mainhand/crush/developing" },
];
const SCEN_BASE: Scenario = { id: "S0", label: "S0 baseline (current content)" };
const SCEN_A: Scenario = { id: "R1", label: "R1 additive only: craft routes for existing voidstone gear (no requirement changes)", addRecipes: VOID_RECIPES };
PLACEHOLDERS.splice(0, PLACEHOLDERS.length, ...PLACEHOLDERS.filter((p) => !C.items[p.id]));
const legs9Ph = PLACEHOLDERS.filter((p) => p.id === "legs_9");
const SCEN_B: Scenario = { id: "R2", label: "R2 recommended: R1 + ease-only chain re-timing (voidstone ore/bar 88->72/76, hearthite ore/bar 93/95->88/90) + legs_9 placeholder", addRecipes: VOID_RECIPES, actionLevel: CHAIN_EASE, placeholders: legs9Ph };
const SCEN_C: Scenario = { id: "R3", label: "R3 R2 + tier-5 fills (spear_5, hammer_5 placeholders)", addRecipes: VOID_RECIPES, actionLevel: CHAIN_EASE, placeholders: PLACEHOLDERS };
/** R2b: the heavier option: also ease the hearthite recipes themselves (recorded for comparison; NOT recommended: it pulls the endgame band into the late band). */
const SCEN_B2: Scenario = { id: "R2b", label: "R2b comparison: R2 + hearthite recipes eased by 6 levels (pulls endgame gear into 84-91)", addRecipes: VOID_RECIPES, actionLevel: CHAIN_EASE, placeholders: legs9Ph, craftLevel: Object.fromEntries(GEAR.filter((e) => e.family.material === "hearthite" && e.craftingRecipes[0]).map((e) => [e.id, Math.min(e.craftingRecipes[0].level, Math.max(80, e.craftingRecipes[0].level - 6))])) };
/** R4 deeper option: voidstone chain pulled to 66/70 and voidstone recipes to 69-76, hearthite chain 86/89. Larger canon-parity deviation (M88 voidstone), tested for the T-7 step bound. */
const R4_RECIPE_LEVELS: Record<string, number> = Object.fromEntries(Object.entries(VOID_RECIPES_ALL).map(([k, v]) => [k, v.level - 9]));
const R4_CHAIN: Record<string, number> = { mine_voidstone: 66, smelt_voidstone: 70, mine_hearthite: 86, smelt_hearthite: 89 };
const SCEN_R4: Scenario = { id: "R4", label: "R4 deeper: voidstone ore/bar 88->66/70, voidstone recipes 69-76, hearthite ore/bar 86/89 (larger canon-parity deviation)", addRecipes: Object.fromEntries(Object.entries(VOID_RECIPES).map(([k, v]) => [k, { ...v, level: v.level - 9 }])), craftLevel: Object.fromEntries(Object.entries(R4_RECIPE_LEVELS).filter(([k]) => hasRecipeFor(k) && !(k in VOID_RECIPES)).map(([k, v]) => { const cur = baseRows().find((r) => r.id === k)?.craft?.level ?? 99; return [k, Math.min(v, cur)] as [string, number]; })), actionLevel: Object.fromEntries(Object.entries(R4_CHAIN).map(([k, v]) => [k, Math.min(v, (C.actions as Any[]).find((a) => a.id === k)?.levelReq ?? v)])), placeholders: legs9Ph.map((p) => ({ ...p, craft: { skill: "smithing", level: 72, requires: { voidstone_bar: 5 } } })) };
export const SCENARIOS: Scenario[] = [SCEN_BASE, SCEN_A, SCEN_B, SCEN_C, SCEN_B2, SCEN_R4];

/** Ease-only validator: a scenario may never raise a craft level or an action level, remove a row, or reuse an existing id for a placeholder. */
export function validateScenario(scn: Scenario, baseRows0: Row[]): { ok: boolean; problems: string[] } {
  const problems: string[] = [];
  for (const [id, lv] of Object.entries(scn.craftLevel ?? {})) { const r = baseRows0.find((x) => x.id === id); if (!r?.craft) problems.push(`craftLevel on ${id}: no existing recipe`); else if (lv > r.craft.level) problems.push(`craftLevel ${id} raised ${r.craft.level} -> ${lv}`); }
  for (const [id, lv] of Object.entries(scn.actionLevel ?? {})) { const a = baseActions.find((x) => x.id === id); if (!a) problems.push(`actionLevel on unknown action ${id}`); else if (lv > a.levelReq) problems.push(`actionLevel ${id} raised ${a.levelReq} -> ${lv}`); }
  for (const id of Object.keys(scn.addRecipes ?? {})) { const r = baseRows0.find((x) => x.id === id); if (!r) problems.push(`addRecipes on unknown item ${id}`); else if (r.craft) problems.push(`addRecipes ${id}: already has a recipe`); }
  for (const p of scn.placeholders ?? []) if (equipment.some((e: Any) => e.id === p.id)) problems.push(`placeholder ${p.id} collides with an existing item id`);
  return { ok: problems.length === 0, problems };
}

// ---------------------------------------------------------------------------------------------
// Step-ratio (S-4) per weapon family under a scenario: consecutive ordinary rungs by access
// ---------------------------------------------------------------------------------------------
function familyLadder(rs: Resolved[]): Any {
  const out: Any = {};
  for (const fam of ["dagger", "sword", "spear", "hammer", "claymore"]) {
    const rungs = rs.filter((r) => r.slot === "mainhand" && r.family === fam && r.ordinary).sort((a, b) => a.accessChain - b.accessChain || a.power - b.power);
    const steps = rungs.map((r, i) => ({ id: r.id, access: r.accessChain, power: r1(r.power), hours: r.hours, ratio: i ? r2(r.power / rungs[i - 1]!.power) : null }));
    out[fam] = { rungs: steps, maxRatio: Math.max(1, ...steps.map((s) => s.ratio ?? 1)) };
  }
  return out;
}

// ---------------------------------------------------------------------------------------------
// Real-core sims: family niches (is choice horizontal?), power safety, 2H vs 1H+shield
// ---------------------------------------------------------------------------------------------
const FAMS = ["dagger", "sword", "spear", "hammer", "claymore"] as const;
const tierId = (fam: string, tier: number): string => `${fam}_${tier}`;
function placedMonsters(lo: number, hi: number): Any[] {
  const placed = new Set((C.objects as Any[]).filter((o) => o.kind === "monster").map((o) => o.monster));
  return Object.values(C.monsters as Record<string, Any>).filter((m) => !m.boss && placed.has(m.id) && m.level >= lo && m.level <= hi && (m.weakness ?? []).length).sort((a, b) => a.level - b.level);
}
function dps(monster: string, level: number, weapon: string, ammo?: string): number {
  const eq: Record<string, string> = { mainhand: weapon }; if (ammo) eq["ammo"] = ammo;
  const it = C.items[weapon]; const nOpt = it?.wepType === "spear" ? 3 : it?.wepType === "dagger" || it?.wepType === "sword" || it?.wepType === "claymore" || it?.wepType === "hammer" ? 1 : 1;
  const opt = nOpt > 1 ? bestOption(monster, level, eq, nOpt) : 0;
  return mean([7, 19, 43].map((s) => fightX({ monster, level, equipment: eq, seed: s, mode: "dps", window: 12_000, attackOption: opt }).damageDealt / 12));
}
function familyNiche(tier: number, level: number, lo: number, hi: number): Any {
  const ms = placedMonsters(lo, hi); const rows: Any[] = []; const wins: Record<string, number> = {}; let n = 0;
  const present = FAMS.filter((f) => C.items[tierId(f, tier)]);
  for (const m of ms) {
    const per: Record<string, number> = {}; for (const f of present) per[f] = r2(dps(m.id, level, tierId(f, tier)));
    const win = Object.entries(per).sort((a, b) => b[1] - a[1])[0]!; wins[win[0]] = (wins[win[0]] ?? 0) + 1; n++;
    rows.push({ monster: m.id, level: m.level, weakness: m.weakness, dps: per, winner: win[0], spearMargin: per["spear"] ? r2(win[1] / Math.max(0.001, Object.entries(per).filter(([k]) => k !== "spear").sort((a, b) => b[1] - a[1])[0]?.[1] ?? 0.001)) : null });
  }
  const shares = Object.fromEntries(Object.entries(wins).map(([k, v]) => [k, r2(v / Math.max(1, n))]));
  const nonSpearWins = rows.filter((r) => r.winner !== "spear").map((r) => ({ monster: r.monster, winner: r.winner, weakness: r.weakness }));
  return { tier, wearerLevel: level, monsterBand: [lo, hi], families: present, monsters: n, winShare: shares, distinctWinners: Object.keys(wins).length, nonSpearWins, rows };
}
/** Break-even: what uniform multiplier k on (acc, dmg) would a non-spear family need to MATCH the spear on its best-ratio monster, and what does it cost the spear's other matchups. */
function breakEven(tier: number, level: number, lo: number, hi: number): Any {
  const ms = placedMonsters(lo, hi); const spear = tierId("spear", tier); const out: Any[] = [];
  if (!C.items[spear]) return { tier, rows: [] };
  const spearDps: Record<string, number> = {}; for (const m of ms) spearDps[m.id] = dps(m.id, level, spear);
  for (const f of FAMS.filter((x) => x !== "spear" && C.items[tierId(x, tier)])) {
    const id = tierId(f, tier); const base = C.items[id];
    const own: Record<string, number> = {}; for (const m of ms) own[m.id] = dps(m.id, level, id);
    const bestM = ms.slice().sort((a, b) => own[b.id]! / spearDps[b.id]! - own[a.id]! / spearDps[a.id]!)[0]!;
    const ratioBest = own[bestM.id]! / spearDps[bestM.id]!;
    const meanRatio = mean(ms.map((m) => own[m.id]! / spearDps[m.id]!));
    // search k
    let lo2 = 1, hi2 = 4; const saved = C.items[id], savedEb = C.equipBonus[id];
    const dpsAt = (k: number, mon: string): number => { C.items[id] = { ...base, acc: Math.round(base.acc * k), dmg: Math.round(base.dmg * k) }; C.equipBonus[id] = deriveEquipBonus(C.items[id]); return dps(mon, level, id); };
    try { for (let i = 0; i < 9; i++) { const mid = (lo2 + hi2) / 2; if (dpsAt(mid, bestM.id) >= spearDps[bestM.id]!) hi2 = mid; else lo2 = mid; } } finally { C.items[id] = saved; C.equipBonus[id] = savedEb; }
    const restored = C.items[id] === saved && C.equipBonus[id] === savedEb;
    out.push({ family: f, id, bestTarget: bestM.id, bestTargetWeakness: bestM.weakness, ratioToSpearOnBest: r2(ratioBest), meanRatioToSpear: r2(meanRatio), kToMatchSpearOnBest: r2(hi2), restoredOk: restored });
  }
  return { tier, wearerLevel: level, monsterBand: [lo, hi], spear, rows: out, readout: "k <= 1.25 means a family rung could be a niche inside the S-1 band; k > 1.5 means the niche cannot be made from stats alone without leaving the S-2 specialist band" };
}
function shieldVsTwoHand(): Any {
  const rows: Any[] = []; const lvl = 60;
  const common = { armor: "armor_6", helmet: "helm_6", legs: "legs_6", boots: "boot_6" };
  const kits: Record<string, Record<string, string>> = { "spear_6 (2H)": { mainhand: "spear_6", ...common }, "sword_6 + shield_6": { mainhand: "sword_6", offhand: "shield_6", ...common }, "dagger_6 + shield_6": { mainhand: "dagger_6", offhand: "shield_6", ...common }, "hammer_6 + shield_6": { mainhand: "hammer_6", offhand: "shield_6", ...common } };
  for (const t of ["highwayman", "cutthroat", "marauder", "stone_crawler"]) for (const [k, eq] of Object.entries(kits)) {
    let win = 0, deaths = 0; const ttk: number[] = [], lost: number[] = [];
    for (const s of [7, 19, 43, 61]) { const opt = eq["mainhand"] === "spear_6" ? bestOption(t, lvl, eq, 3) : 0; const r = fightX({ monster: t, level: lvl, equipment: eq, seed: s, mode: "kill", food: 20, foodItem: "cooked_meat", attackOption: opt, limitMs: 300_000 }); if (r.died) deaths++; if (r.ttkMs !== null && !r.died) { win++; ttk.push(r.ttkMs / 1000); } lost.push(r.damageTaken); }
    rows.push({ target: t, kit: k, win: `${win}/4`, ttkS: ttk.length ? r1(median(ttk)!) : null, hpLost: r1(mean(lost)), deaths });
  }
  return { wearerLevel: lvl, rows, evidence: "sim: real HP, 20 cooked_meat, 4 seeds" };
}
/** In-memory variants of an existing rung (placeholder stat tests): does a speed/accuracy/damage variant win somewhere without breaching S-1/S-2? */
function variantTest(baseId: string, ammo: string | undefined, level: number, lo: number, hi: number, variants: Record<string, { acc: number; dmg: number; speed: number }>): Any {
  const ms = placedMonsters(lo, hi); const base = C.items[baseId]; const rows: Any[] = [];
  const baseDps: Record<string, number> = {}; for (const m of ms) baseDps[m.id] = dps(m.id, level, baseId, ammo);
  const out: Any[] = [];
  for (const [vn, v] of Object.entries(variants)) {
    const id = `${baseId}`; const saved = C.items[id], savedEb = C.equipBonus[id];
    const per: Record<string, number> = {};
    try { C.items[id] = { ...base, acc: Math.round(base.acc * v.acc), dmg: Math.round(base.dmg * v.dmg), speed: Math.round((base.speed ?? 2400) * v.speed) }; C.equipBonus[id] = deriveEquipBonus(C.items[id]); for (const m of ms) per[m.id] = dps(m.id, level, id, ammo); } finally { C.items[id] = saved; C.equipBonus[id] = savedEb; }
    const ratios = ms.map((m) => per[m.id]! / baseDps[m.id]!);
    out.push({ variant: vn, mult: v, meanRatio: r2(mean(ratios)), maxRatio: r2(Math.max(...ratios)), minRatio: r2(Math.min(...ratios)), winsOver: ms.filter((m) => per[m.id]! > baseDps[m.id]! * 1.05).map((m) => `${m.id}(${m.level},${(m.weakness ?? []).join("/")})`), loses: ms.filter((m) => per[m.id]! < baseDps[m.id]! * 0.8).length, restoredOk: C.items[id] === saved });
    void rows;
  }
  return { base: baseId, wearerLevel: level, monsters: ms.length, variants: out };
}

// ---------------------------------------------------------------------------------------------
// Boss rewards by band (meaningful, non-mandatory; existing items only)
// ---------------------------------------------------------------------------------------------
function bossRewards(rs: Resolved[]): Any {
  const bossMonsters = Object.values(C.monsters as Record<string, Any>).filter((m) => m.boss);
  const out: Any[] = [];
  for (const b of bossMonsters) {
    const gear = ((b.drops ?? []) as Any[]).filter((d) => C.items[d.item]?.slot && !["companion", "mount"].includes(C.items[d.item].slot)).map((d) => d.item);
    const rows = gear.map((g) => rs.find((r) => r.id === g)).filter((r): r is Resolved => !!r);
    if (!rows.length) { out.push({ boss: b.id, level: b.level, band: bandOf(b.level), gear: [], roles: ["none"] }); continue; }
    const roles: string[] = [];
    for (const r of rows) {
      const peers = rs.filter((x) => x.slot === r.slot && x.group === r.group && x.ordinary && x.accessChain <= Math.max(1, b.level));
      const bestPeer = Math.max(0, ...peers.map((x) => x.power));
      const rel = bestPeer ? r.power / bestPeer : 0;
      roles.push(`${r.id}:${r.group} ${rel >= 1.05 ? "upgrade" : rel >= 0.95 ? "peer" : "below-ordinary"} (${r2(rel)}x best ordinary of same slot/group at access<=${b.level})`);
    }
    out.push({ boss: b.id, level: b.level, band: bandOf(b.level), gear: gear, roles });
  }
  return out.sort((a, b) => a.level - b.level);
}

// ---------------------------------------------------------------------------------------------
// Self-test (negative controls)
// ---------------------------------------------------------------------------------------------
function selfTest(): boolean {
  const checks: [string, boolean][] = [];
  const base = baseRows();
  const rs0 = resolve(base, null);
  const s10 = rs0.find((r) => r.id === "spear_10")!;
  const lvOf = (id: string): number => (C.actions as Any[]).find((a) => a.id === id)!.levelReq;
  checks.push(["chain: spear_10 needs Smithing = max(recipe, bar smelt) and Mining = hearthite ore level (live registry), not only the recipe", s10.need["smithing"] === Math.max(94, lvOf("smelt_hearthite")) && s10.need["mining"] === lvOf("mine_hearthite")]);
  const deep = rs0.find((r) => r.id === "staff_deeproot")!;
  checks.push(["chain: staff_deeproot (Woodcraft 75) needs Forestry 90 for deeproot_log (hidden gate)", deep.need["forestry"] === 90 && deep.hidden.some((h) => h.startsWith("forestry"))]);
  // The 24.5 h figure was recorded on the pre-C5.2 registry (hearthite chain 93/95, no voidstone recipes). With voidstone craftable the W50 best-in-slot set is
  // chosen from a larger pool, so the number legitimately moves; keep a loose sanity band instead of an exact reproduction.
  const w50 = legacyKit(rs0, "melee", 50).craftOnlyHours ?? 0;
  checks.push(["legacy kit at wield 50 stays inside a sanity band 18-30 h (was 24.5 h before C5.2)", w50 >= 18 && w50 <= 30]);
  checks.push(["legacy kit reproduces the prior 5.7 h at wield 30 (melee)", Math.abs((legacyKit(rs0, "melee", 30).craftOnlyHours ?? 0) - 5.7) < 0.6]);
  checks.push(["voidstone recipe ids all exist in the registry", voidRecipeCheck()]);
  // negative controls on the validator
  const raise: Scenario = { id: "zz_neg_raise", label: "raises", actionLevel: { smelt_hearthite: 99 }, craftLevel: { spear_10: 99 } };
  checks.push(["negative control: a scenario that RAISES a requirement is rejected", !validateScenario(raise, base).ok && validateScenario(raise, base).problems.length === 2]);
  const dup: Scenario = { id: "zz_neg_dup", label: "dup", placeholders: [{ id: "spear_10", name: "dup", slot: "mainhand", group: "stab", family: "spear", material: null, wield: null, craft: null, powerFrom: "spear_4", powerFactor: 1, source: "craft", statIntent: "neg", gap: "neg" }], addRecipes: { spear_10: { skill: "smithing", level: 90, requires: {} } } };
  checks.push(["negative control: a placeholder reusing an existing id and a duplicate recipe are rejected", validateScenario(dup, base).problems.length === 2]);
  for (const s of SCENARIOS) checks.push([`scenario ${s.id} is valid ease-only/additive`, validateScenario(s, base).ok]);
  // negative control: an injected unreachable item (craft 99 mining 99 chain) must not lower the hours of the final milestone and must not be picked early
  const fake: Row = { id: "zz_neg_fake", name: "x", slot: "mainhand", group: "stab", family: "spear", material: null, wield: { skill: "edge", level: 1 }, craft: { skill: "smithing", level: 99, requires: { hearthite_bar: 9 } }, shop: false, ordinary: true, questFloor: 0, power: 9999, placeholder: false, note: "" };
  const withFake = resolve([...base, fake], null);
  const sc0 = staircase(rs0, rs0, "melee"), scF = staircase(withFake, rs0, "melee");
  const early = scF.steps.filter((s: Any) => s.hours < 20).every((s: Any) => !Object.values(s.kit).includes("zz_neg_fake"));
  checks.push(["negative control: an injected over-powered but expensive item only appears at its (high) unlock hours", early]);
  // R2 must not change the top ordinary power (no creep): the final kit is the same ids' power ceiling
  const rsB = resolve(base, SCEN_B);
  checks.push(["R2 keeps the top ordinary weapon power ceiling (spear_10 stays the top): max power equal to baseline", Math.max(...rsB.filter((r) => r.slot === "mainhand" && r.ordinary).map((r) => r.power)) === Math.max(...rs0.filter((r) => r.slot === "mainhand" && r.ordinary).map((r) => r.power))]);
  checks.push(["R2 lowers the hours of the final melee kit (ease-only cannot raise it)", staircase(rsB, rs0, "melee").hoursToFinal! <= sc0.hoursToFinal!]);
  checks.push(["no zz_neg_ id leaked into the registry", !equipment.some((e) => e.id.startsWith("zz_neg_")) && !JSON.stringify(Object.keys(C.items)).includes("zz_neg_")]);
  for (const [n, ok] of checks) console.log(`${ok ? "PASS" : "FAIL"}  ${n}`);
  return checks.every(([, ok]) => ok);
}

// ---------------------------------------------------------------------------------------------
function main(): void {
  if (!selfTest()) { console.error("self-test failed"); process.exit(1); }
  if (flag("self-test")) return;
  const base = baseRows();
  const rs0 = resolve(base, null);
  const results: Any = {};
  for (const s of SCENARIOS) {
    const v = validateScenario(s, base); const rs = resolve(base, s);
    const table = gapTable(rs);
    results[s.id] = {
      label: s.label, validation: v,
      holes: holeSummary(table),
      stair: { melee: staircase(rs, rs0, "melee"), ranged: staircase(rs, rs0, "ranged"), magic: staircase(rs, rs0, "magic") },
      legacyKits: (["melee", "ranged", "magic"] as const).flatMap((st) => [30, 40, 50, 62, 78].map((W) => legacyKit(rs, st, W))),
      familyLadders: familyLadder(rs),
    };
    if (s.id === "S0" || s.id === "R3") results[s.id].gapTable = table;
  }
  // baseline decomposition of the wall (melee W50 kit, full chain)
  const k50 = legacyKit(rs0, "melee", 50);
  const wallRows = Object.entries(k50.skillsFull as Record<string, number>).map(([sk, l]) => ({ skill: sk, level: l, hoursAlone: r1(auditAnchor(sk, l) ?? 0) })).sort((a, b) => b.hoursAlone - a.hoursAlone);
  const hidden = rs0.filter((r) => r.hidden.length && r.ordinary).map((r) => ({ id: r.id, recipe: r.craft ? `${r.craft.skill} ${r.craft.level}` : null, hiddenGates: r.hidden, accessOld: r.accessOld, accessChain: r.accessChain })).sort((a, b) => b.accessChain - b.accessOld - (a.accessChain - a.accessOld));
  // materials estimate for the final melee/ranged/magic kits (gather actions at 17/min)
  const mats = (style: "melee" | "ranged" | "magic", scnRows: Resolved[]): Any => { const kit = legacyKit(scnRows, style, 100); const ids = Object.values(kit.kit) as string[]; const acts = ids.reduce((a, id) => a + (scnRows.find((r) => r.id === id)?.gatherActions ?? 0), 0); return { style, kitIds: ids, gatherActions: acts, hoursAt17PerMin: r2(acts / 17 / 60) }; };
  const matsOut = (["melee", "ranged", "magic"] as const).map((st) => mats(st, rs0));
  let niche: Any = null, shield: Any = null, variants: Any = null, power: Any = null;
  if (!NO_SIM) {
    niche = { tier6_L60: familyNiche(6, 60, 40, 75), tier9_L80: familyNiche(9, 80, 55, 100), tier10_L100: familyNiche(10, 100, 70, 110), tier4_L40: familyNiche(4, 40, 25, 55) };
    niche.breakEven = [breakEven(6, 60, 40, 75), breakEven(10, 100, 70, 110)];
    shield = shieldVsTwoHand();
    variants = {
      ranged: variantTest("deeproot_warbow", "arrow_hearthite", 80, 55, 100, { "quick (speed x0.8, acc x1.05, dmg x0.85)": { acc: 1.05, dmg: 0.85, speed: 0.8 }, "heavy (speed x1.3, acc x1.0, dmg x1.35)": { acc: 1.0, dmg: 1.35, speed: 1.3 }, "accurate (acc x1.25, dmg x0.9)": { acc: 1.25, dmg: 0.9, speed: 1.0 } }),
      magic: variantTest("staff_deeproot", undefined, 80, 55, 100, { "quick (speed x0.8, acc x1.05, dmg x0.85)": { acc: 1.05, dmg: 0.85, speed: 0.8 }, "heavy (speed x1.3, dmg x1.35)": { acc: 1.0, dmg: 1.35, speed: 1.3 } }),
    };
    // power safety: top ordinary melee weapon per scenario at stage levels vs the same suite
    const suite = ["stone_crawler", "marsh_lurker", "cult_zealot"]; power = [];
    for (const [lvl, id] of [[40, "spear_4"], [60, "spear_6"], [80, "spear_9"], [100, "spear_10"]] as [number, string][]) power.push({ wearerLevel: lvl, weapon: id, meanDps: r2(mean(suite.map((m) => dps(m, lvl, id)))) });
  }
  const bosses = bossRewards(resolve(base, SCEN_C));
  const out = {
    meta: { generator: "tools/design-ladder2.ts", bands: BANDS, evidence: "static rows verified (inventory); hours model (audit anchors, upper bound, sequential skills, gold/travel not modelled); combat = sim (real core, seeded, bot)", scenarioRule: "ease-only or additive; no id changes; no requirement raised; no row removed", noSim: NO_SIM, ladder1Present: existsSync(join(GEN_DIR, "design/equipment-ladder.json")) },
    scenarios: results,
    wall: { melee50Baseline: k50, perSkillHoursAlone: wallRows, hiddenGates: hidden.slice(0, 25), hiddenGateCount: hidden.length, materialsFinalKits: matsOut },
    niche, shieldVsTwoHand: shield, variants, powerSafety: power,
    placeholders: PLACEHOLDERS.map((p) => ({ ...p, craft: p.craft })), bossRewards: bosses,
    timeToUnlock: {
      milestones: [30, 40, 50, 62, 78].map((W) => ({ label: `W${W}`, hours: legacyKit(rs0, "melee", W).fullChainHours, scenarios: Object.fromEntries(SCENARIOS.map((s) => [s.id === "S0" ? "S0" : s.id, legacyKit(resolve(base, s), "melee", W).fullChainHours])) })),
    },
  };
  writeOut("ladder2.json", out);
  const r2s = results["R2"]; const s0 = results["S0"];
  console.log(`wrote ladder2.json; holes S0 ${s0.holes.total} -> R2 ${r2s.holes.total} -> R3 ${results["R3"].holes.total}; melee final hours S0 ${s0.stair.melee.hoursToFinal} -> R2 ${r2s.stair.melee.hoursToFinal}`);
  void median;
}
main();
