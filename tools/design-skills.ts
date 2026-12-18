/**
 * tools/design-skills.ts  ->  docs/v2/generated/design/life-skills.json
 *
 * READ-ONLY, DETERMINISTIC design evidence for the 15 life-skill ladders
 * (docs/v2/design-bible/20-life-skills.md, 21-profession-equipment.md).
 * Imports the live registries; reads docs/v2/generated/progression-audit.json
 * (time-to-level estimates, dead-level cross-check) and sims/baseline.rates.json
 * (recorded gather throughput). It never writes under src/. No network, no clock, no RNG.
 *
 *   npx tsx tools/design-skills.ts              # compute, write JSON, print summary
 *   npx tsx tools/design-skills.ts --self-test  # NEGATIVE CONTROLS (injected defects must be detected)
 *
 * EVIDENCE CLASSES (same as docs/v2/PROGRESSION_VALIDATION.md):
 *   verified    computed here from live content or read from a cited source line
 *   reported    taken from a recorded fixture this tool did not regenerate
 *   estimate    a model number (hours, ratios); never measured play
 *   proposal    a design suggestion; nothing here changes src/ or any id
 *
 * The PROPOSALS table below is the only authored content. Every proposal is a data row
 * the registry does not contain today; the tool proves (a) its suggested id collides with
 * nothing, (b) it names an existing skill (D-003: no new skills), (c) with all proposals
 * applied no life skill has a dead run longer than MAX_DEAD_RUN levels.
 */
import { readFileSync, writeFileSync, mkdirSync, readdirSync, statSync } from "node:fs";
import { content as realContent } from "../src/content/index.ts";
import { HOUSE_TIERS, equipRequirement } from "../src/core/worldCore.ts";

type Any = any;
const argv = process.argv.slice(2);
const SELF_TEST = argv.includes("--self-test");

export const LIFE = ["mining", "smithing", "forestry", "woodcraft", "hunter", "fishing", "cooking", "farming",
  "survivalist", "herblore", "construction", "crafting", "bounty", "thieving", "agility"] as const;
export const MAX_DEAD_RUN = 10; // PROPOSED standard: no more than 10 consecutive levels without a new unlock

const rd = (rel: string): string => readFileSync(new URL(rel, import.meta.url), "utf8");
const readJson = (rel: string): Any => JSON.parse(rd(rel));
const CORE_SRC = rd("../src/core/worldCore.ts");

// ---------------------------------------------------------------------------
// Unlock events (replicates the source list of tools/progression-audit.ts so the
// two can be cross-checked; see crossCheck()).
// ---------------------------------------------------------------------------
export function unlockEvents(c: Any): Record<string, Map<number, string[]>> {
  const U: Record<string, Map<number, string[]>> = {};
  const ev = (sk: string, lv: number, what: string): void => {
    if (!lv || lv < 1) return;
    const m = (U[sk] ??= new Map());
    const a = m.get(lv) ?? []; a.push(what); m.set(lv, a);
  };
  for (const a of c.actions) ev(a.skill, a.levelReq, "action:" + a.id);
  for (const cr of Object.values<Any>(c.crops)) ev("farming", cr.levelReq, "crop:" + cr.id);
  for (const f of Object.values<Any>(c.furniture)) ev("construction", f.levelReq, "furn:" + f.id);
  for (const t of c.thieveTargets) ev("thieving", t.levelReq, "target:" + t.id);
  for (const h of HOUSE_TIERS) ev("construction", h.levelReq, "house:" + h.name);
  for (const g of c.bountyGuides) ev("bounty", g.levelReq, "guide:" + g.id);
  for (const arr of Object.values<Any>(c.bountyTasks)) for (const t of arr) ev("bounty", t.minLevel, "task:" + t.monster);
  for (const o of c.objects) if (o.kind === "agility_obstacle") ev("agility", o.levelReq, "obstacle:" + o.id);
  for (const q of c.quests) if (q.requiresLevel?.skill) ev(q.requiresLevel.skill, q.requiresLevel.level, "quest:" + q.id);
  for (const [id, d] of Object.entries<Any>(c.items)) {
    if (!d.slot && !d.tool) continue;
    const r = equipRequirement(c, id as never);
    if (r) ev(r.skill, r.level, "gear:" + id);
  }
  return U;
}

export interface Run { from: number; to: number; len: number }
/** Consecutive levels in 1..100 with no unlock, longer than `min`. */
export function deadRuns(levels: number[], min = 0): Run[] {
  const lv = [...new Set(levels.filter((l) => l >= 1 && l <= 100))].sort((a, b) => a - b);
  const out: Run[] = [];
  let p = 1;
  for (const l of [...lv, 101]) {
    const len = l - p;
    if (len > min) out.push({ from: p, to: l - 1, len });
    p = l + 1;
  }
  return out;
}
const longest = (runs: Run[]): Run => runs.reduce((a, b) => (b.len > a.len ? b : a), { from: 0, to: 0, len: 0 });

// ---------------------------------------------------------------------------
// Time-to-level (ESTIMATE): piecewise-linear in XP between the audit's modelled
// anchors (L25/L50/L75/L90/L100). Unmodelled skills (bounty, thieving, agility) -> null.
// ---------------------------------------------------------------------------
export function hoursAt(c: Any, audit: Any, skill: string, level: number): number | null {
  const t = audit.timeToLevel.skills[skill];
  if (!t || !t.modelled) return null;
  const xp: number[] = c.xpForLevel;
  const pts: [number, number][] = [[0, 0], [xp[25]!, t.hoursToL25], [xp[50]!, t.hoursToL50], [xp[75]!, t.hoursToL75], [xp[90]!, t.hoursToL90], [xp[100]!, t.hoursToL100]];
  const x = xp[Math.min(100, Math.max(1, level))]!;
  for (let i = 1; i < pts.length; i++) {
    if (x <= pts[i]![0]) {
      const [x0, y0] = pts[i - 1]!, [x1, y1] = pts[i]!;
      return Math.round((y0 + ((x - x0) / Math.max(1, x1 - x0)) * (y1 - y0)) * 100) / 100;
    }
  }
  return t.hoursToL100;
}

// ---------------------------------------------------------------------------
// PROPOSALS (authored). dataOnly = expressible as registry rows with no engine change.
// ownedBy = the row belongs to another Design Bible chapter and is listed here only
// because it is what closes a dead run (counted "conditionally").
// ---------------------------------------------------------------------------
export interface Proposal {
  id: string; skill: string; level: number; newId: string; label: string;
  role: "yield" | "xp" | "profit" | "convenience" | "specialisation" | "access" | "discovery" | "prestige";
  dataOnly: boolean; feeds: string[]; why: string; ownedBy?: string;
}
const P = (id: string, skill: string, level: number, newId: string, label: string, role: Proposal["role"], dataOnly: boolean, feeds: string[], why: string, ownedBy?: string): Proposal =>
  ({ id, skill, level, newId, label, role, dataOnly, feeds, why, ...(ownedBy ? { ownedBy } : {}) });

export const PROPOSALS: Proposal[] = [
  // mining: runs 61-74 and 76-87
  P("LS-01", "mining", 66, "mine_gold_deep", "Deep gold seam (2 ore per success)", "profit", true, ["crafting", "construction"], "Gold is first minable at 42 and never improves; jewellery (Crafting 55-92) is the gold sink. produceQty 2 is an existing field."),
  P("LS-02", "mining", 70, "mine_geode_pocket", "Geode pocket (rough gems, rare cut gem)", "specialisation", true, ["crafting"], "A gem-first route instead of an ore-first route: a different way to spend the same Mining level; gems feed Crafting 30-92."),
  P("LS-03", "mining", 82, "mine_ember_core", "Embercite core (flux-grade ore)", "convenience", true, ["smithing"], "Embercite is the smelting flux (quest text, Ashfen Flats) but is only minable to 50; a late flux source removes a bottleneck for Smithing 88-97 batches."),
  // smithing: runs 9-19 and 77-87 (rows owned by the equipment ladder chapter)
  P("LS-04", "smithing", 14, "smelt_embercite", "Tier-2 (Embercite) smelt and first pieces", "xp", true, ["combat"], "Tier 2 does not exist (audit); it closes Smithing 9-19, the longest early dead run.", "10-equipment-ladder"),
  P("LS-05", "smithing", 80, "smelt_tier7", "Tier-7 bar and pieces", "xp", true, ["combat"], "Tier 7 does not exist; Smithing 77-87 has no unlock.", "10-equipment-ladder"),
  P("LS-06", "smithing", 84, "smelt_tier8", "Tier-8 bar and pieces", "xp", true, ["combat"], "Tier 8 does not exist; halves the 77-87 run.", "10-equipment-ladder"),
  // woodcraft: 76-87
  P("LS-07", "woodcraft", 82, "wc_heartoak_specialist", "Heartoak specialist bow/staff variants", "specialisation", true, ["combat", "forestry"], "Heartoak logs (Forestry 80) have no Woodcraft use; one strung variant per style with a tradeoff closes 76-87.", "11-bis-and-horizontal-progression"),
  // hunter: 76-89
  P("LS-08", "hunter", 82, "hunt_alpha_stag", "Alpha quarry (greater pelt, long wait)", "specialisation", true, ["crafting"], "Pelts feed master leather (Crafting 65-70); a rarer, slower quarry gives Hunter a high-end specialist route.") ,
  P("LS-09", "hunter", 86, "hunt_lure_bait", "Cooked-bait lure (raises rare-pelt chance)", "convenience", false, ["cooking", "survivalist"], "Gives Cooking and Survivalist output a Hunter use; needs one new modifier in the trap roll (engine change)."),
  // farming: 63-75
  P("LS-10", "farming", 68, "tree_ironbark", "Ironbark tree patch", "yield", true, ["forestry", "woodcraft", "construction"], "Ironbark is gatherable from 55 but not farmable; a tree row (crops.ts shape) fills the 63-75 run."),
  P("LS-11", "farming", 80, "tree_heartoak", "Heartoak tree patch", "yield", true, ["construction", "woodcraft"], "Same, for Heartoak (Forestry 80)."),
  // herblore: 63-75 and 77-89
  P("LS-12", "herblore", 68, "brew_strong_set", "Strong variants (longer duration, rare secondary)", "specialisation", true, ["combat"], "Needs a rare secondary from a boss or Hunter drop, which also gives those drops a use (economy chapter)."),
  P("LS-13", "herblore", 83, "brew_prep_elixir", "Boss-preparation elixirs (existing 'mitigate'/'defence' buffs)", "specialisation", true, ["combat"], "Preparation potions are the Herblore-to-boss link the directive asks for; reuse existing buff kinds."),
  P("LS-14", "herblore", 96, "brew_master_draught", "Master draught (late, prestige-adjacent)", "prestige", true, ["combat"], "Last unlock is 90; gives 91-100 a destination."),
  // survivalist: 11-24
  P("LS-15", "survivalist", 14, "surv_burn_birch", "Birch burn (fine ash)", "xp", true, ["farming"], "Fills 11-24 with the first fertilizer upgrade path."),
  P("LS-16", "survivalist", 18, "surv_craft_fert_mid", "Mid fertilizer (between basic L5 and rich L30)", "convenience", true, ["farming"], "Survivalist feeds Farming only at 5 and 30 today."),
  P("LS-17", "survivalist", 21, "surv_forage_wildgarlic", "Wild garlic (secondary for a Herblore potion)", "specialisation", true, ["herblore", "cooking"], "A forage item with a real consumer."),
  // crafting: 79-91 (ranged/magic tier 5 owned by the ladder chapter)
  P("LS-18", "crafting", 85, "cr_rng_mag_tier5", "Tier-5 ranged and magic armour (step pattern 5/25/45/65/85)", "xp", true, ["combat"], "Existing tiers are at 5, 25, 45, 65; the next rung at 85 fits the pattern and closes 79-91.", "10-equipment-ladder"),
  P("LS-19", "crafting", 88, "craft_crest_greater", "Greater heraldic crest/cape", "prestige", true, ["bounty"], "Heraldry stops at 70; cosmetics with faction rep tie."),
  // thieving: 61-100 dead (40 levels)
  P("LS-20", "thieving", 66, "pocket_frostgate_trader", "Regional trader pockets (Frostgate)", "access", true, ["crafting", "cooking"], "Regional marks tie Thieving to regional play; loot from that region's shop list."),
  P("LS-21", "thieving", 72, "stall_relic", "Relic stall (rough/cut gems, lore fragment)", "discovery", true, ["crafting"], "Stalls are the safe half of the skill (thieving.ts comment); this is the late safe tier."),
  P("LS-22", "thieving", 78, "chest_lockpick_1", "Strongbox lock-picking (Thieving gate on clue/world strongboxes)", "specialisation", false, ["bounty"], "The skill blurb already promises lock-picking; no Thieving gate exists on strongboxes (verified). Needs a gate in OPEN_CONTAINER or a copy fix."),
  P("LS-23", "thieving", 84, "pocket_deeplight_trader", "Regional trader pockets (Deeplight)", "access", true, ["crafting"], "Second regional mark."),
  P("LS-24", "thieving", 90, "pocket_mirehold_trader", "Regional trader pockets (Mirehold)", "access", true, ["crafting"], "Third regional mark."),
  P("LS-25", "thieving", 95, "stall_vault", "Vault stall (top purse)", "profit", true, ["construction"], "Late gold target; gold is a Construction input (186 edges, audit)."),
  P("LS-26", "thieving", 100, "cape_thieving", "Cape of Thieving (stun time reduced)", "prestige", false, [], "No Thieving cape exists (20 of 21 skills have one, verified); perk needs a hook like miningCapeWorn."),
  // agility: shortcuts and courses (obstacle objects with `exit`; log_cross_* is the existing shortcut shape)
  P("LS-27", "agility", 6, "shortcut_knuckle_fence", "Knuckle Hills fence hop (shortcut)", "access", true, [], "First shortcut after the yard; saves a walk on the Aldric-Rook-Gallows loop."),
  P("LS-28", "agility", 10, "shortcut_gallows_ledge", "Gallows Oak ledge (shortcut)", "access", true, [], "Second early route."),
  P("LS-29", "agility", 25, "shortcut_ironvale_wall", "Ironvale wall climb (shortcut)", "access", true, [], "Gate-to-bank/market route."),
  P("LS-30", "agility", 30, "course_mid_1", "Mid course (laps with Agility Marks)", "xp", true, [], "Course levels today are 1, 20, 40, 70, 85; a 30 and a 60 course fix the 21-39 and 51-69 gaps."),
  P("LS-31", "agility", 35, "shortcut_greyoak_gap", "Greyoak gap (shortcut)", "access", true, [], "Wood-to-Lodgehold route."),
  P("LS-32", "agility", 45, "shortcut_spine_ridge", "Spine ridge traverse (shortcut)", "access", true, [], "Spine passes route."),
  P("LS-33", "agility", 56, "shortcut_heartmoor_stones", "Heartmoor stepping stones (shortcut)", "access", true, [], "Bog route."),
  P("LS-34", "agility", 60, "course_mid_2", "Late-mid course", "xp", true, [], "Second added course."),
  P("LS-35", "agility", 65, "shortcut_deeps_chasm", "Marrow Deeps chasm (shortcut)", "access", true, [], "Dungeon approach."),
  P("LS-36", "agility", 77, "shortcut_redrun_ford", "Redrun ford (shortcut)", "access", true, [], "Late river route."),
  P("LS-37", "agility", 92, "shortcut_old_places", "Old Places crossing (shortcut)", "access", true, [], "Far routes."),
  P("LS-38", "agility", 96, "course_prestige", "Prestige lap (mastery lap)", "prestige", true, [], "Gives 86-100 a destination."),
];

// ---------------------------------------------------------------------------
// Analysis
// ---------------------------------------------------------------------------
export interface Analysis {
  perSkill: Record<string, Any>;
  crossCheck: { matches: number; total: number; mismatches: string[] };
  problems: string[];
}

export function analyse(c: Any, audit: Any, proposals: Proposal[]): Analysis {
  const U = unlockEvents(c);
  const problems: string[] = [];
  const universe = new Set<string>([
    ...Object.keys(c.items), ...c.actions.map((a: Any) => a.id), ...c.objects.map((o: Any) => o.id), ...c.quests.map((q: Any) => q.id),
    ...Object.keys(c.crops), ...Object.keys(c.furniture), ...Object.keys(c.monsters), ...c.shops.map((s: Any) => s.id),
  ]);
  const skillIds = new Set(Object.keys(c.skills));
  const seenNew = new Set<string>();
  for (const p of proposals) {
    if (!skillIds.has(p.skill)) problems.push(`${p.id}: unknown skill "${p.skill}" (D-003: no new skills)`);
    if (p.level < 1 || p.level > 100) problems.push(`${p.id}: level ${p.level} outside 1-100`);
    if (universe.has(p.newId)) problems.push(`${p.id}: suggested id "${p.newId}" collides with an existing registry id`);
    if (seenNew.has(p.newId)) problems.push(`${p.id}: duplicate suggested id "${p.newId}"`);
    seenNew.add(p.newId);
  }
  const perSkill: Record<string, Any> = {};
  let matches = 0; const mismatches: string[] = [];
  for (const sk of LIFE) {
    const m = U[sk] ?? new Map<number, string[]>();
    const levels = [...m.keys()].filter((l) => l >= 1 && l <= 100).sort((a, b) => a - b);
    const runsNow = deadRuns(levels, MAX_DEAD_RUN);
    const mine = proposals.filter((p) => p.skill === sk);
    const uncond = mine.filter((p) => !p.ownedBy).map((p) => p.level);
    const all = mine.map((p) => p.level);
    const runsUncond = deadRuns([...levels, ...uncond], MAX_DEAD_RUN);
    const runsAll = deadRuns([...levels, ...all], MAX_DEAD_RUN);
    const lr = longest(deadRuns(levels, 0));
    const au = audit.deadLevels?.[sk];
    if (au && au.longestDeadRun === lr.len && au.longestDeadRunFrom === lr.from) matches++;
    else mismatches.push(`${sk}: tool ${lr.len}@${lr.from} vs audit ${au?.longestDeadRun}@${au?.longestDeadRunFrom}`);
    if (runsAll.length) problems.push(`${sk}: dead runs > ${MAX_DEAD_RUN} remain with all proposals: ${runsAll.map((r) => `${r.from}-${r.to}`).join(",")}`);
    const band = (lo: number, hi: number): Any => {
      const lv = levels.filter((l) => l >= lo && l <= hi);
      return { levels: `${lo}-${hi}`, unlockLevels: lv.length, unlockEvents: lv.reduce((n, l) => n + m.get(l)!.length, 0), longestRun: longest(deadRuns(levels.filter((l) => l >= lo - 1 || true), 0).filter((r) => r.from >= lo && r.to <= hi)).len };
    };
    perSkill[sk] = {
      unlockLevels: levels, unlockEvents: levels.reduce((n, l) => n + m.get(l)!.length, 0),
      longestDeadRun: lr, runsOverStandardNow: runsNow, runsOverStandardWithUnconditionalProposals: runsUncond, runsOverStandardWithAllProposals: runsAll,
      bands: [band(1, 19), band(20, 39), band(40, 59), band(60, 79), band(80, 100)],
      hoursEstimate: { label: "ESTIMATE, upper-bound speed (audit model); null = unmodelled", L25: hoursAt(c, audit, sk, 25), L50: hoursAt(c, audit, sk, 50), L75: hoursAt(c, audit, sk, 75), L90: hoursAt(c, audit, sk, 90), L100: hoursAt(c, audit, sk, 100) },
      proposals: mine.map((p) => ({ ...p, hoursToUnlockEstimate: hoursAt(c, audit, sk, p.level) })),
    };
  }
  return { perSkill, crossCheck: { matches, total: LIFE.length, mismatches }, problems };
}

// ---------------------------------------------------------------------------
// Other verified facts feeding the chapters
// ---------------------------------------------------------------------------
function parseNumArray(name: string): number[] {
  const m = new RegExp(`const ${name}[^=]*=\\s*\\[([^\\]]*)\\]`).exec(CORE_SRC);
  return m ? m[1]!.split(",").map((s) => Number(s.trim())) : [];
}
function parseGather(name: string): { interval: number; success: number; deplete?: number | undefined; respawn?: number | undefined } | null {
  const m = new RegExp(`const ${name} = \\{([^}]*)\\}`).exec(CORE_SRC);
  if (!m) return null;
  const g = (k: string): number | undefined => { const mm = new RegExp(`${k}:\\s*([\\d.]+)`).exec(m[1]!); return mm ? Number(mm[1]) : undefined; };
  return { interval: g("interval")!, success: g("success")!, deplete: g("deplete"), respawn: g("respawn") };
}
/** Does any source text (other than the item table) read this meta key? */
export function metaKeyRead(texts: Record<string, string>, key: string): string[] {
  return Object.entries(texts).filter(([, t]) => t.includes(key)).map(([f]) => f);
}
function listSrc(dir: string, out: string[] = []): string[] {
  for (const f of readdirSync(dir)) {
    const p = dir + "/" + f;
    if (statSync(p).isDirectory()) listSrc(p, out); else if (p.endsWith(".ts")) out.push(p);
  }
  return out;
}

function gatherFacts(c: Any, audit: Any): Any {
  const TIER_REQS = parseNumArray("TOOL_TIER_REQS"), TIER_SPEED = parseNumArray("TOOL_TIER_SPEED");
  const toolKinds = ["pickaxe", "hatchet", "rod"] as const;
  const skillOf = { pickaxe: "mining", hatchet: "forestry", rod: "fishing" } as const;
  const cheapestShop = (id: string): number | null => {
    let best: number | null = null;
    for (const s of c.shops) for (const l of s.stock) if (l.item === id && !l.costItem && !l.requiresFlag) { const p = l.price / Math.max(1, l.qty ?? 1); if (best === null || p < best) best = p; }
    return best;
  };
  const recipeFor = (id: string): Any => { const a = c.actions.find((x: Any) => x.produces === id); return a ? { action: a.id, skill: a.skill, level: a.levelReq, requires: a.requires ?? null } : null; };
  const tools: Any = {};
  for (const k of toolKinds) {
    tools[k] = Object.entries<Any>(c.items).filter(([, d]) => d.tool === k).map(([id, d]) => ({
      id, name: d.name, tier: d.tier ?? 1, wieldSkill: skillOf[k], wieldLevel: TIER_REQS[d.tier ?? 1] ?? 1,
      swingMultiplier: TIER_SPEED[d.tier ?? 1] ?? 1, shopPrice: cheapestShop(id), recipe: recipeFor(id), sell: d.sell ?? null,
    })).sort((a, b) => a.tier - b.tier);
  }
  // Closed-form single-node model (ESTIMATE): expected successes before depletion = 1/p;
  // time per success = interval/success; one respawn wait per node cycle.
  const model: Any = {};
  for (const [name, key] of [["mining", "MINING"], ["forestry", "WOODCUTTING"]] as const) {
    const g = parseGather(key);
    if (!g) continue;
    const rows: Any[] = [];
    for (const s of [0.52, 0.75, 0.95]) {
      const cyc = (tierIdx: number): number => (1 / g.deplete!) * ((g.interval * TIER_SPEED[tierIdx]!) / s) / 1000 + g.respawn! / 1000;
      const perMin = (tierIdx: number): number => ((1 / g.deplete!) / cyc(tierIdx)) * 60;
      rows.push({ success: s, tier1PerMin: +perMin(1).toFixed(2), tier10PerMin: +perMin(10).toFixed(2), tier10OverTier1: +(perMin(10) / perMin(1)).toFixed(2), respawnShareOfCycleAtTier10: +((g.respawn! / 1000) / cyc(10)).toFixed(2), swingSpeedRatio: +(TIER_SPEED[1]! / TIER_SPEED[10]!).toFixed(2) });
    }
    model[name] = { constants: g, rows };
  }
  const rates = readJson("../sims/baseline.rates.json").rows as Any[];
  const ratio = (skill: string, lvl: number): number | null => {
    const lo = rates.find((r) => r.skill === skill && r.tier === 1 && r.level === lvl), hi = rates.find((r) => r.skill === skill && r.tier === 10 && r.level === lvl);
    return lo && hi ? +(hi.perMin / lo.perMin).toFixed(2) : null;
  };
  const fixtureRatios = { label: "reported: sims/baseline.rates.json, single node, about +/-10% noise", mining: { L50: ratio("mining", 50), L100: ratio("mining", 100) }, forestry: { L50: ratio("forestry", 50), L100: ratio("forestry", 100) } };

  // Rare discoveries: consumers and dead ends
  const noSink = new Set<string>(audit.inventory.noSinkIds ?? []);
  const consumers = (id: string): string[] => c.actions.filter((a: Any) => (a.requires && id in a.requires) || (a.requiresAny ?? []).includes(id)).map((a: Any) => a.id);
  // Any non-recipe consumer: a shop barter line paying with it, or a quest step that asks for it.
  const otherUse = (id: string): string[] => [
    ...c.shops.flatMap((s: Any) => s.stock.filter((l: Any) => l.costItem === id).map(() => "shop_barter:" + s.id)),
    ...c.quests.filter((q: Any) => (q.steps ?? []).some((st: Any) => st.item === id)).map((q: Any) => "quest:" + q.id),
    ...(id === "bird_nest" ? ["OPEN_NEST intent"] : []),
  ];
  const rare: Any[] = [];
  for (const a of c.actions) if (a.rareDrop) rare.push({ skill: a.skill, action: a.id, item: a.rareDrop.item, chance: a.rareDrop.chance, expectedActions: Math.round(1 / a.rareDrop.chance), recipeConsumers: consumers(a.rareDrop.item).length, otherUses: otherUse(a.rareDrop.item), inAuditNoSink: noSink.has(a.rareDrop.item), sell: c.items[a.rareDrop.item]?.sell ?? null });
  const deadRare = [...new Set(rare.filter((r) => r.recipeConsumers === 0 && r.otherUses.length === 0).map((r) => r.item))];

  // Outfits, pets, capes
  const srcFiles = listSrc(new URL("../src", import.meta.url).pathname);
  const texts: Record<string, string> = {};
  for (const f of srcFiles) if (!f.endsWith("/content/items.ts")) texts[f.replace(/^.*\/src\//, "src/")] = readFileSync(f, "utf8");
  const outfits: Record<string, string[]> = {};
  for (const [id, d] of Object.entries<Any>(c.items)) if (d.meta?.skillBonus && d.slot !== "companion") (outfits[d.meta.skillBonus] ??= []).push(id);
  const xpPctReaders = metaKeyRead(texts, "xpPct");
  const pets = Object.entries<Any>(c.items).filter(([, d]) => d.meta?.petSkill).map(([id, d]) => ({ id, skill: d.meta.petSkill, bonus: d.meta.bonusAmt }));
  const capes = Object.entries<Any>(c.items).filter(([, d]) => d.cat === "Capes" && d.meta?.skill).map(([id, d]) => ({ id, skill: d.meta.skill }));
  const capeFns = [...CORE_SRC.matchAll(/function (\w+)CapeWorn\(/g)].map((m) => m[1]!);
  const capeSkills = new Set(capes.map((x) => x.skill));
  const skillsWithoutCape = Object.keys(c.skills).filter((s) => !capeSkills.has(s));

  // Mastery: embers
  const ember = c.actions.filter((a: Any) => a.group === "ascendant").reduce((n: number, a: Any) => n + (a.requires?.ascendant_ember ?? 0), 0);

  // Thieving blurb vs mechanics
  const kinds = [...new Set(c.thieveTargets.map((t: Any) => t.kind))];
  const blurb: string = c.skills.thieving.blurb;
  const strongboxClaim = /strongbox/i.test(blurb) && !kinds.includes("lock");

  // Gathering outfit / skilling-tool kinds in the core
  const gatherSites = (CORE_SRC.match(/wieldGatherTool\(/g) ?? []).length;
  const mainhandRefsCore = (CORE_SRC.match(/equipment\.mainhand/g) ?? []).length;
  const mainhandRefsClient = srcFiles.filter((f) => f.includes("/client/")).reduce((n, f) => n + (readFileSync(f, "utf8").match(/equipment\??\.mainhand/g) ?? []).length, 0);
  const startKit = { mainhand: (/equipment:\s*\{\s*mainhand:\s*"(\w+)"/.exec(CORE_SRC) ?? [])[1] ?? null, packTools: ["pickaxe_1", "rod_1"].filter((i) => new RegExp(`inventory\\[\\d\\] = \\{ item: "${i}"`).test(CORE_SRC)), startingGold: Number(/const STARTING_GOLD = (\d+)/.exec(CORE_SRC)?.[1]) };

  // Hunter-to-armour and other cross-skill edges the directive names (verified recipe inputs)
  const edge = (from: string[], toSkill: string): number => c.actions.filter((a: Any) => a.skill === toSkill && Object.keys(a.requires ?? {}).some((i) => from.includes(i))).length;
  const hunterOut = ["raw_hide", "boar_hide", "wolf_pelt", "bear_pelt", "thick_hide", "sinew", "tanned_leather", "cured_leather", "hardened_leather", "master_leather"];
  const interconnections = {
    hunterMaterialsIntoCraftingRecipes: edge(hunterOut, "crafting"),
    bossOnlyInputsInAnyRecipe: ["uncut_emerald", "redrun_pearl"].map((i) => ({ item: i, consumers: consumers(i).length })),
    jewelleryRecipes: c.actions.filter((a: Any) => a.group === "jewelry").length,
    foodRecipes: c.actions.filter((a: Any) => a.skill === "cooking").length,
    potionRecipes: c.actions.filter((a: Any) => a.skill === "herblore" && /^brew_/.test(a.id)).length,
    ascendantRecipesUsingBossOrRareInput: 0,
  };
  return { tools, tierReqs: TIER_REQS, tierSpeed: TIER_SPEED, throughputModel: model, fixtureRatios, rare, deadRareItems: deadRare, outfits, outfitXpBonusReadByCode: xpPctReaders.length > 0, xpPctReaders,
    pets, capes: { count: capes.length, withCodePerk: capeFns, skillsWithoutCape }, embers: { neededForWholeAscendantTier: ember, mintableIfEverySkillThreeStars: Object.keys(c.skills).length * 3 },
    thieving: { targetKinds: kinds, blurbPromisesStrongboxes: strongboxClaim }, toolDefectBlastRadius: { wieldGatherToolCallSites: gatherSites, mainhandReferencesCore: mainhandRefsCore, mainhandReferencesClient: mainhandRefsClient }, startKit, interconnections };
}

// ---------------------------------------------------------------------------
// Self-test (negative controls)
// ---------------------------------------------------------------------------
function selfTest(): boolean {
  const audit = readJson("../docs/v2/generated/progression-audit.json");
  const checks: { name: string; ok: boolean }[] = [];
  const chk = (name: string, ok: boolean): void => { checks.push({ name, ok }); };
  // 1 run detector
  const r = deadRuns([1, 50], MAX_DEAD_RUN);
  chk("synthetic skill with levels [1,50] has a 2-49 dead run (and a 51-100 tail)", r.length === 2 && r[0]!.from === 2 && r[0]!.to === 49 && r[1]!.from === 51);
  chk("a skill unlocking every 10 levels has no run over the standard", deadRuns([1, 10, 20, 30, 40, 50, 60, 70, 80, 90, 100], MAX_DEAD_RUN).length === 0);
  // 2 id collision
  const collide = analyse(realContent, audit, [P("ZZ-1", "mining", 66, "mine_gold", "x", "yield", true, [], "x")]);
  chk("proposal id colliding with an existing action (mine_gold) is flagged", collide.problems.some((p) => /collides/.test(p)));
  // 3 new skill
  const newSkill = analyse(realContent, audit, [...PROPOSALS, P("ZZ-2", "sailing", 50, "sail_x", "x", "xp", true, [], "x")]);
  chk("a proposal for a new skill is rejected (D-003)", newSkill.problems.some((p) => /no new skills/.test(p)));
  // 4 unclosed run
  const noThieving = analyse(realContent, audit, PROPOSALS.filter((p) => p.skill !== "thieving"));
  chk("removing the thieving proposals leaves the 61-100 run flagged", noThieving.problems.some((p) => /^thieving:.*61-/.test(p)));
  // 5 duplicate
  const dup = analyse(realContent, audit, [...PROPOSALS, { ...PROPOSALS[0]!, id: "ZZ-3" }]);
  chk("duplicate suggested id is flagged", dup.problems.some((p) => /duplicate/.test(p)));
  // 6 audit cross-check mismatch
  const bad = JSON.parse(JSON.stringify(audit)); bad.deadLevels.thieving.longestDeadRun = 12;
  chk("a perturbed audit value is reported as a cross-check mismatch", analyse(realContent, bad, PROPOSALS).crossCheck.mismatches.some((m) => m.startsWith("thieving")));
  // 7 injected content: a registry with a new thieving target closes the run in the unlock table
  const inj = { ...realContent, thieveTargets: [...realContent.thieveTargets, { id: "zz_neg_mark", name: "x", levelReq: 80, xp: 1, success: 0.5, successCap: 0.9, respawnMs: 1, kind: "pocket" }] } as Any;
  const injA = analyse(inj, audit, []);
  chk("injected thieving target at 80 splits the 61-100 run", injA.perSkill.thieving.longestDeadRun.len < analyse(realContent, audit, []).perSkill.thieving.longestDeadRun.len);
  // 8 metaKeyRead
  chk("metaKeyRead finds a key present in a source text", metaKeyRead({ "a.ts": "x = def.meta.xpPct" }, "xpPct").length === 1);
  chk("metaKeyRead returns none when absent", metaKeyRead({ "a.ts": "nothing" }, "xpPct").length === 0);
  // 9 hoursAt monotone
  const h = [10, 40, 70, 95].map((l) => hoursAt(realContent, audit, "mining", l)!);
  chk("hoursAt is monotone in level (mining)", h.every((v, i) => i === 0 || v > h[i - 1]!));
  chk("hoursAt is null for an unmodelled skill (thieving)", hoursAt(realContent, audit, "thieving", 50) === null);
  // 10 no false trigger on the real registry
  const real = analyse(realContent, audit, PROPOSALS);
  chk("live registry + proposals: no problems", real.problems.length === 0);
  chk("live registry produces no zz_neg_ id", !Object.keys(realContent.items).some((i) => i.startsWith("zz_neg_")));
  chk("cross-check against the audit matches 15/15", real.crossCheck.matches === 15);
  for (const x of checks) console.log(`${x.ok ? "DETECTED/OK " : "FAILED      "} ${x.name}`);
  const ok = checks.every((x) => x.ok);
  console.log(`negative control ${ok ? "PASSED" : "FAILED"} (${checks.filter((x) => x.ok).length}/${checks.length})`);
  return ok;
}

// ---------------------------------------------------------------------------
function main(): void {
  if (SELF_TEST) { process.exit(selfTest() ? 0 : 1); }
  const audit = readJson("../docs/v2/generated/progression-audit.json");
  const A = analyse(realContent, audit, PROPOSALS);
  const facts = gatherFacts(realContent, audit);
  const onlyOwned = PROPOSALS.filter((p) => p.ownedBy).length;
  const out = {
    meta: {
      generator: "tools/design-skills.ts", evidence: "verified (registry) / estimate (hours, throughput model) / reported (rates fixture) / proposal (PROPOSALS)", standard: { maxDeadRun: MAX_DEAD_RUN, note: "PROPOSED standard, not an existing rule" },
      proposals: { total: PROPOSALS.length, ownedByOtherChapters: onlyOwned, noNewSkills: true },
    },
    crossCheck: A.crossCheck, problems: A.problems,
    summary: Object.fromEntries(LIFE.map((s) => [s, { longestDeadRunNow: A.perSkill[s].longestDeadRun, runsOverStandardNow: A.perSkill[s].runsOverStandardNow.length, remainingWithUnconditional: A.perSkill[s].runsOverStandardWithUnconditionalProposals.length, remainingWithAll: A.perSkill[s].runsOverStandardWithAllProposals.length, proposals: A.perSkill[s].proposals.length }])),
    skills: A.perSkill, facts,
    otherSkillsVerifiedFromAudit: { draw: audit.deadLevels.draw, faith: audit.deadLevels.faith, note: "combat-skill dead levels (21 from L79) are verified in the audit; their fix belongs to the combat/equipment chapters, not this tool" },
  };
  mkdirSync(new URL("../docs/v2/generated/design/", import.meta.url), { recursive: true });
  writeFileSync(new URL("../docs/v2/generated/design/life-skills.json", import.meta.url), JSON.stringify(out, null, 2) + "\n");
  console.log(`life skills: ${LIFE.length} | proposals ${PROPOSALS.length} (${onlyOwned} owned by other chapters) | cross-check ${A.crossCheck.matches}/${A.crossCheck.total} | problems ${A.problems.length}`);
  for (const s of LIFE) { const x = out.summary[s]!; console.log(`  ${s.padEnd(12)} longest run now ${String(x.longestDeadRunNow.len).padStart(2)} (@${x.longestDeadRunNow.from}) | runs>10: ${x.runsOverStandardNow} -> ${x.remainingWithUnconditional} (own rows) -> ${x.remainingWithAll} (all)`); }
  for (const p of A.problems) console.log("PROBLEM " + p);
  if (A.problems.length || A.crossCheck.matches !== A.crossCheck.total) process.exit(1);
}
main();
