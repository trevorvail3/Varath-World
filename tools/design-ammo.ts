/**
 * tools/design-ammo.ts
 * --------------------
 * Ammunition correction design: exact DATA patch for the seven arrow types, validated against the
 * real combat core (src/core/worldCore.ts via sims/harness.ts through tools/design-lib.ts).
 * Writes docs/v2/generated/design/ammo-correction.json and ammo-data-patch.json (+ .diff).
 *
 *   npx tsx tools/design-ammo.ts               # self-test, then full run (a few minutes)
 *   npx tsx tools/design-ammo.ts --self-test   # negative controls only (seconds)
 *
 * NOTHING under src/ is changed. The "patch" is applied only IN MEMORY (content.items /
 * content.equipBonus, restored after each experiment) and written out as a design artifact.
 * SIMULATION, NOT HUMAN PLAY: seeded bot, stands still, trades blows. Evidence tags:
 * verified | sim | inferred | assumed | outstanding.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { deriveEquipBonus } from "../src/content/equipBonus.ts";
import { equipBonusTotal } from "../src/core/worldCore.ts";
import {
  Any, content, fightX, mean, r1, r2, r3, writeOut, flag, ordinaryFood, wearableAt, OUT_DIR, spawnOf,
} from "./design-lib.ts";

const items = content.items as Any;
const eb = content.equipBonus as Any;
const SEEDS = [7, 19, 43, 61, 97, 131];
const WINDOW_MS = 60_000;

/** The seven arrow ids, ordered by the woodcraft level that crafts them (data order, verified). */
export const ARROWS = ["arrow_knucklestone", "arrow_ashiron", "arrow_ashiron_resin", "ribstone_arrow", "bloodore_arrow", "voidstone_arrow", "arrow_hearthite"] as const;
const CRAFT: Record<string, { recipe: string; level: number; shaft: string; tip: string; smithTip: number }> = {
  arrow_knucklestone: { recipe: "arr_knucklestone", level: 1, shaft: "ashwood_shaft", tip: "tip_knucklestone", smithTip: 1 },
  arrow_ashiron: { recipe: "arr_ashiron", level: 20, shaft: "coldpine_shaft", tip: "tip_ashiron", smithTip: 20 },
  arrow_ashiron_resin: { recipe: "arr_resin_ashiron", level: 28, shaft: "resin_shaft", tip: "tip_ashiron", smithTip: 20 },
  ribstone_arrow: { recipe: "arr_ribstone", level: 30, shaft: "greyoak_shaft", tip: "tip_ribstone", smithTip: 30 },
  bloodore_arrow: { recipe: "arr_bloodore", level: 60, shaft: "ruewood_shaft", tip: "tip_bloodore", smithTip: 60 },
  voidstone_arrow: { recipe: "arr_voidstone", level: 88, shaft: "deeproot_shaft", tip: "tip_voidstone", smithTip: 88 },
  arrow_hearthite: { recipe: "arr_hearthite", level: 90, shaft: "deeproot_shaft", tip: "tip_hearthite", smithTip: 90 },
};

type Prof = Record<string, { rngAcc: number; rngDmg: number; poison?: number }>;
/**
 * PROFILES. "authored" keeps the four values the data already carries (acc/dmg moved to the ranged
 * channel unchanged) and fills the three stat-less arrows by interpolation between neighbours.
 * "flat" and "steep" are sensitivity variants used to show the chosen one is not knife-edge.
 */
export const PROFILES: Record<string, Prof> = {
  authored: {
    // Four rows are the values the data already carries (acc->rngAcc, dmg->rngDmg). The three stat-less arrows (ribstone, bloodore, voidstone) are filled by linear interpolation
    // between resin (10/10) and hearthite (28/16) in craft order (ASSUMED shape; the sim below tests it).
    arrow_knucklestone: { rngAcc: 3, rngDmg: 5 }, arrow_ashiron: { rngAcc: 8, rngDmg: 10 }, arrow_ashiron_resin: { rngAcc: 10, rngDmg: 10 },
    ribstone_arrow: { rngAcc: 14, rngDmg: 12 }, bloodore_arrow: { rngAcc: 18, rngDmg: 13 }, voidstone_arrow: { rngAcc: 23, rngDmg: 14 }, arrow_hearthite: { rngAcc: 28, rngDmg: 16 },
  },
  /** Variant that makes the heavy arrows damage-led (the descriptions of ribstone/voidstone). Expected to FAIL the "hearthite is top" criterion: damage is worth ~3x accuracy per point. */
  dmglean: {
    arrow_knucklestone: { rngAcc: 3, rngDmg: 5 }, arrow_ashiron: { rngAcc: 8, rngDmg: 10 }, arrow_ashiron_resin: { rngAcc: 10, rngDmg: 10 },
    ribstone_arrow: { rngAcc: 12, rngDmg: 14 }, bloodore_arrow: { rngAcc: 18, rngDmg: 16 }, voidstone_arrow: { rngAcc: 24, rngDmg: 22 }, arrow_hearthite: { rngAcc: 28, rngDmg: 16 },
  },
  // Sensitivity: the same shape scaled (flat = x0.6, steep = x1.6; rounded, min 1). Filled below.
};
const scaled = (k: number): Prof => Object.fromEntries(Object.entries(PROFILES["authored"]!).map(([id, v]) => [id, { rngAcc: Math.max(1, Math.round(v.rngAcc * k)), rngDmg: Math.max(1, Math.round(v.rngDmg * k)) }]));
PROFILES["flat"] = scaled(0.6);
PROFILES["steep"] = scaled(1.6);
export const CHOSEN = "authored";

// ---------------------------------------------------------------------------------------------
// In-memory patch + restore (never touches src/)
// ---------------------------------------------------------------------------------------------
const snapshot = new Map<string, { item: Any; bonus: Any }>();
function snap(): void { for (const id of ARROWS) snapshot.set(id, { item: JSON.parse(JSON.stringify(items[id])), bonus: JSON.parse(JSON.stringify(eb[id])) }); }
function restore(): void { for (const [id, s] of snapshot) { items[id] = JSON.parse(JSON.stringify(s.item)); eb[id] = JSON.parse(JSON.stringify(s.bonus)); } }
/** The patch operation: remove acc/dmg (melee channel the ammo slot discards), add rngAcc/rngDmg (+poison). */
export function patchedDef(def: Any, p: { rngAcc: number; rngDmg: number; poison?: number }): Any {
  const out: Any = { ...def, rngAcc: p.rngAcc, rngDmg: p.rngDmg };
  delete out.acc; delete out.dmg;
  if (p.poison) out.poison = p.poison; else delete out.poison;
  return out;
}
function applyProfile(prof: Prof | null): void {
  restore();
  if (!prof) return;
  for (const id of ARROWS) { const pd = patchedDef(items[id], prof[id]!); items[id] = pd; eb[id] = deriveEquipBonus(pd); }
}

// ---------------------------------------------------------------------------------------------
// Measurement helpers (real-core fights)
// ---------------------------------------------------------------------------------------------
function dpsHit(monster: string, level: number, equip: Record<string, string>): { dps: number; hit: number } {
  const rs = SEEDS.map((s) => fightX({ monster, level, equipment: equip, seed: s, mode: "dps", window: WINDOW_MS }));
  const sw = mean(rs.map((r) => r.swings)), h = mean(rs.map((r) => r.hits));
  return { dps: mean(rs.map((r) => r.damageDealt)) / (WINDOW_MS / 1000), hit: sw ? h / sw : 0 };
}
const dps = (monster: string, level: number, equip: Record<string, string>): number => dpsHit(monster, level, equip).dps;
const median3 = (a: number[]): number => { const s = [...a].sort((x, y) => x - y); return s[Math.floor((s.length - 1) / 2)]!; };
function killStats(monster: string, level: number, equip: Record<string, string>): { ttk: number | null; arrows: number; ate: number; ok: number } {
  const rs = SEEDS.concat([61, 97, 131]).map((s) => fightX({ monster, level, equipment: equip, seed: s, mode: "kill", food: 40, foodItem: ordinaryFood(level).id, limitMs: 6 * 60_000 }));
  const k = rs.filter((r) => r.ttkMs !== null);
  return { ttk: k.length ? mean(k.map((r) => r.ttkMs! / 1000)) : null, arrows: k.length ? mean(k.map((r) => r.quiverUsed)) : NaN, ate: mean(rs.map((r) => r.ate)), ok: k.length };
}

const BOWS = ["crude_shortbow", "shortbow", "longbow", "greyoak_longbow", "ruewood_shortbow", "duskwood_warbow", "deeproot_warbow", "baron_longbow", "coldbone_bow", "ascendant_bow"];
/** Best ordinary (craft/shop) bow wieldable per stage; the two non-ordinary top bows are reported as separate rows. */
const STAGE_BOW: Record<number, string> = { 10: "shortbow", 20: "longbow", 40: "ruewood_shortbow", 60: "deeproot_warbow", 80: "deeproot_warbow", 100: "deeproot_warbow" };
/** Target classes per stage (verified from content: def/hp/boss/weakness read in the tables). soft = lowest def near the band; guarded = high def for the band; boss = a named boss near the band. */
const TARGETS: Record<number, { soft: string; guarded: string; boss: string; rangedWeak: string }> = {
  10: { soft: "cutpurse", guarded: "sewer_kobold", boss: "quartermaster_brann", rangedWeak: "footpad" },
  20: { soft: "forest_bear", guarded: "town_guard", boss: "quartermaster_brann", rangedWeak: "highwayman" },
  40: { soft: "mountain_troll", guarded: "ironvale_guard", boss: "bog_warden", rangedWeak: "marauder" },
  60: { soft: "barrow_king", guarded: "deep_golem", boss: "spine_warlord", rangedWeak: "marrow_wraith" },
  80: { soft: "storm_herald", guarded: "warren_shade", boss: "greyback", rangedWeak: "pale_gatekeeper" },
  100: { soft: "pale_wight", guarded: "iron_maw", boss: "gaunt_below", rangedWeak: "ancient_orc" },
};

// ---------------------------------------------------------------------------------------------
// Static analysis of the defect (verified)
// ---------------------------------------------------------------------------------------------
function inertness(label: string): Any[] {
  return ARROWS.map((id) => {
    const d = items[id]; const b = eb[id];
    // Contribution the combat core actually reads from the ammo slot.
    const tot = equipBonusTotal({ equipment: { ammo: id } } as Any, content);
    return { id, rawAcc: d.acc ?? null, rawDmg: d.dmg ?? null, rawRngAcc: d.rngAcc ?? null, rawRngDmg: d.rngDmg ?? null, poison: d.poison ?? null, ranged: !!d.ranged, derivedARange: b.aRange, derivedRngStr: b.rngStr, derivedMeleeStr: b.str, coreReadsARange: tot.aRange, coreReadsRngStr: tot.rngStr, inert: tot.aRange === 0 && tot.rngStr === 0, state: label };
  });
}

/** Validator: an arrow is "intended" iff the core reads a positive ranged contribution from it. Used by the self-test negative controls and the report. */
export function arrowIsLive(id: string): boolean {
  const t = equipBonusTotal({ equipment: { ammo: id } } as Any, content);
  return t.aRange > 0 && t.rngStr > 0;
}

function econ(id: string, p: { rngAcc: number; rngDmg: number }): Any {
  const c = CRAFT[id]!; const sell = (x: string): number => items[x]?.sell ?? 0;
  const mat = sell(c.shaft) + sell(c.tip);
  const shopLines: Any[] = [];
  for (const s of content.shops as Any[]) for (const l of s.stock as Any[]) if (l.item === id) shopLines.push({ shop: s.id, price: l.price, stock: l.qty, gated: !!(l.requiresFlag || l.requiresRep || l.costItem) });
  const bounty = ((content as Any).bountyShop ?? []).filter((l: Any) => l.item === id).map((l: Any) => ({ marks: l.cost, qty: l.qty, perArrow: r2(l.cost / l.qty) }));
  const dropSources: Any[] = [];
  for (const [mid, m] of Object.entries<Any>(content.monsters)) for (const d of (m.drops ?? []) as Any[]) if (d.item === id) dropSources.push({ monster: mid, chance: d.chance, avgQty: ((d.min ?? 1) + (d.max ?? d.min ?? 1)) / 2 });
  return { id, name: items[id].name, craftWoodcraft: c.level, craftSmithingTip: c.smithTip, shaft: c.shaft, tip: c.tip, materialSellProxyGold: mat, itemSell: items[id].sell, shopLines, bountyLines: bounty, dropSources, goldPerAcc: p.rngAcc ? r2((shopLines[0]?.perArrow ?? mat) / (p.rngAcc + p.rngDmg)) : null };
}

// ---------------------------------------------------------------------------------------------
// Self-test: negative controls
// ---------------------------------------------------------------------------------------------
function selfTest(): boolean {
  snap(); let pass = 0; const fail: string[] = [];
  const chk = (name: string, ok: boolean): void => { if (ok) pass++; else fail.push(name); };
  // NC1: live content must be detected as 7/7 inert BEFORE the patch (this is the defect).
  restore();
  chk("NC1 live arrows are 7/7 inert", ARROWS.every((id) => !arrowIsLive(id)));
  // NC2: control = the patched profile makes 7/7 live.
  applyProfile(PROFILES[CHOSEN]!);
  chk("NC2 patched arrows are 7/7 live", ARROWS.every((id) => arrowIsLive(id)));
  // NC3: a patch that only keeps acc/dmg (the original defect shape) must NOT validate as live.
  restore();
  const bad = { ...items["arrow_hearthite"], acc: 28, dmg: 16 }; delete bad.rngAcc; delete bad.rngDmg;
  eb["arrow_hearthite"] = deriveEquipBonus(bad);
  chk("NC3 acc/dmg-only arrow is detected as inert", !arrowIsLive("arrow_hearthite"));
  // NC4: a bow with no ammo does zero damage (quiver rule), so a result > 0 means ammo really is read.
  restore();
  const noAmmo = fightX({ monster: "stone_crawler", level: 100, equipment: { mainhand: "baron_longbow" }, seed: 7, mode: "dps", window: 20_000 });
  chk("NC4 no-ammo bow deals 0", noAmmo.damageDealt === 0);
  // NC5: identical seeds reproduce identically (determinism).
  const a = fightX({ monster: "stone_crawler", level: 100, equipment: { mainhand: "baron_longbow", ammo: "arrow_hearthite" }, seed: 7, mode: "dps", window: 20_000 });
  const b = fightX({ monster: "stone_crawler", level: 100, equipment: { mainhand: "baron_longbow", ammo: "arrow_hearthite" }, seed: 7, mode: "dps", window: 20_000 });
  chk("NC5 deterministic", a.damageDealt === b.damageDealt && a.swings === b.swings);
  // NC6: a ranged-only patch must not change melee: sword dps identical with and without the patch + arrows in the quiver.
  restore();
  const m0 = fightX({ monster: "stone_crawler", level: 60, equipment: { mainhand: "sword_6", ammo: "arrow_hearthite" }, seed: 7, mode: "dps", window: 20_000 });
  applyProfile(PROFILES[CHOSEN]!);
  const m1 = fightX({ monster: "stone_crawler", level: 60, equipment: { mainhand: "sword_6", ammo: "arrow_hearthite" }, seed: 7, mode: "dps", window: 20_000 });
  chk("NC6 melee unchanged by arrow patch", m0.damageDealt === m1.damageDealt);
  // NC7: the patch must visibly change ranged output (positive control that the sim is sensitive).
  restore();
  const r0 = fightX({ monster: "stone_crawler", level: 100, equipment: { mainhand: "baron_longbow", ammo: "arrow_hearthite" }, seed: 7, mode: "dps", window: 30_000 });
  applyProfile(PROFILES[CHOSEN]!);
  const r1_ = fightX({ monster: "stone_crawler", level: 100, equipment: { mainhand: "baron_longbow", ammo: "arrow_hearthite" }, seed: 7, mode: "dps", window: 30_000 });
  chk("NC7 sim sensitive: ranged dmg rises", r1_.damageDealt > r0.damageDealt);
  restore();
  console.error(`self-test: ${pass}/${pass + fail.length} PASS${fail.length ? " FAIL: " + fail.join("; ") : ""}`);
  return fail.length === 0;
}

// ---------------------------------------------------------------------------------------------
// Main run
// ---------------------------------------------------------------------------------------------
interface Crit { id: string; text: string; pass: boolean; detail: Any }

/** Criteria evaluated for a profile from its per-stage dps grid. `grid[stageIdx][class][arrow]`. before[stageIdx][class] = inert baseline. */
function evaluate(prof: Prof, grid: Any, before: Any): Crit[] {
  const out: Crit[] = [];
  const stages = [10, 20, 40, 60, 80, 100];
  const classes = ["soft", "guarded", "boss", "rangedWeak"];
  // K1 all seven live (static)
  const live = ARROWS.every((id) => prof[id]!.rngAcc > 0 && prof[id]!.rngDmg > 0);
  out.push({ id: "K1", text: "all 7 arrows carry both a ranged accuracy and a ranged damage term", pass: live, detail: null });
  // K2 monotone total in craft order (resin may tie ashiron on damage but must exceed on accuracy; every later arrow must exceed on at least one term and never drop on the other by >2)
  const order = [...ARROWS]; let mono = true; const bad: string[] = [];
  for (let i = 1; i < order.length; i++) { const a = prof[order[i - 1]!]!, b = prof[order[i]!]!; if (!(b.rngAcc + b.rngDmg > a.rngAcc + a.rngDmg)) { mono = false; bad.push(order[i]!); } }
  out.push({ id: "K2", text: "acc+dmg total strictly rises along craft order", pass: mono, detail: bad });
  // K3 hearthite (top tier, craft 90) is >= every other arrow by median-over-classes dps at S6 and S5, within noise 1.0%
  const topFail: string[] = [];
  for (const si of [4, 5]) for (const id of ARROWS) { if (id === "arrow_hearthite") continue; const h = median3(classes.map((c) => grid[si][c]["arrow_hearthite"] / grid[si][c][id])); if (h < 0.99) topFail.push(`L${stages[si]}:${id} beats hearthite by ${r1((1 / h - 1) * 100)}%`); }
  out.push({ id: "K3", text: "hearthite (top tier) is not out-damaged by any lower arrow at L80/L100 (median over 4 target classes, 1% noise band)", pass: topFail.length === 0, detail: topFail });
  // K4 each arrow tier beats the previous by >= 1% in median over classes at the stage where the arrow is first craftable AND its predecessor has been available (stage >= craft level of the arrow)
  const stepFail: string[] = []; const steps: Any[] = [];
  for (let i = 1; i < order.length; i++) {
    const id = order[i]!, prev = order[i - 1]!; const si = stages.findIndex((l) => l >= CRAFT[id]!.level); const sj = si < 0 ? 5 : si;
    const m = median3(classes.map((c) => grid[sj][c][id] / grid[sj][c][prev]));
    steps.push({ arrow: id, over: prev, stage: stages[sj], medianRatio: r3(m) });
    if (id !== "arrow_ashiron_resin" && m < 1.01) stepFail.push(`${id} over ${prev} at L${stages[sj]} = ${r3(m)}`);
  }
  out.push({ id: "K4", text: "each tier beats its predecessor by >= 1% (median of 4 classes) at the first stage it can be crafted (resin exempt: its authored edge is +2 accuracy only)", pass: stepFail.length === 0, detail: { steps, stepFail } });
  // K5 power bound. "Available" at a stage = craftable by an ordinary route at that level (woodcraft + smithing tip) or sold by an ungated shop. Best available arrow vs inert quiver <= +30% every stage; hearthite >= +8% at L100.
  const available = (id: string, lvl: number): boolean => (CRAFT[id]!.level <= lvl && CRAFT[id]!.smithTip <= lvl) || id === "arrow_knucklestone" || id === "arrow_ashiron";
  const up = stages.map((l, si) => {
    const av = ARROWS.filter((id) => available(id, l));
    const best = av.map((id) => ({ id, u: median3(classes.map((c) => grid[si][c][id] / before[si][c])) })).sort((x, y) => y.u - x.u)[0]!;
    return { l, id: best.id, up: best.u };
  });
  const maxUp = Math.max(...up.map((u) => u.up)), s6 = up[5]!.up;
  out.push({ id: "K5", text: "best AVAILABLE arrow (ordinary craft/ungated shop) uplift over an inert quiver is <= +30% at every stage and >= +8% at L100 (median of 4 classes)", pass: maxUp <= 1.3 && s6 >= 1.08, detail: up.map((u) => ({ level: u.l, arrow: u.id, uplift: r3(u.up) })) });
  return out;
}

/** Power-skip probe: how far a top arrow lifts a low bow, on ONE target and ONE wearer level so the bows are comparable (run alone with --power-skip; merges into ammo-correction.json). */
function powerSkip(): void {
  snap(); const lvl = 50; const mon = "ironvale_guard"; const rows: Any[] = [];
  const bows = ["crude_shortbow", "shortbow", "longbow", "greyoak_longbow", "ruewood_shortbow", "duskwood_warbow", "deeproot_warbow"];
  for (const bow of bows) {
    restore(); const before = r2(dps(mon, lvl, { mainhand: bow, ammo: "arrow_knucklestone" }));
    applyProfile(PROFILES[CHOSEN]!);
    rows.push({ bow, wield: items[bow].equipLevel ?? 1, before, after: Object.fromEntries(ARROWS.map((id) => [id, r2(dps(mon, lvl, { mainhand: bow, ammo: id }))])) });
  }
  restore();
  const j = JSON.parse(readFileSync(join(OUT_DIR, "ammo-correction.json"), "utf8"));
  j.powerSkip = { wearerLevel: lvl, monster: mon, rows, reading: "compare a low bow with the top arrow against the next bows with an inert quiver (before)" };
  writeFileSync(join(OUT_DIR, "ammo-correction.json"), JSON.stringify(j, null, 1) + "\n");
  console.error("power-skip merged");
}

function main(): void {
  if (flag("power-skip")) { powerSkip(); return; }
  if (!selfTest()) { console.error("self-test failed; refusing to generate"); process.exit(1); }
  if (flag("self-test")) return;
  snap();
  const out: Any = { generated: "tools/design-ammo.ts", seeds: SEEDS, windowMs: WINDOW_MS, chosenProfile: CHOSEN, evidence: "sim over the real core; patch applied in memory only" };

  // 1. BEFORE state (verified)
  restore();
  out.before = { inertness: inertness("live"), consumption: "verified worldCore.ts:7922-7928: one arrow per shot, quiver is player.quiver, ammo id in equipment.ammo, slot cleared at 0; no code path adds arrows back after a shot (no recovery)", equipGate: "verified equipAmmo (worldCore.ts:3495-3498, 3596-3611) returns before equipRequirement: arrows have no wield level; only craft gates exist" };

  // 2. Profiles x stages x target classes (dps + hit%)
  const profNames = Object.keys(PROFILES);
  const stagesL = [10, 20, 40, 60, 80, 100]; const classes = ["soft", "guarded", "boss", "rangedWeak"] as const;
  const perStage: Any[] = []; const gridBy: Record<string, Any[]> = {}; const beforeGrid: Any[] = [];
  for (const pn of profNames) gridBy[pn] = [];
  for (const lvl of stagesL) {
    const bow = STAGE_BOW[lvl]!; const T = TARGETS[lvl]!;
    const row: Any = { level: lvl, bow, bowAcc: items[bow].acc, bowDmg: items[bow].dmg, cells: [] as Any[] };
    const bGrid: Any = {}; const pGrid: Record<string, Any> = {}; for (const pn of profNames) pGrid[pn] = {};
    for (const cls of classes) {
      const mon = T[cls]; const mdef = content.monsters[mon]!;
      restore();
      const b = dpsHit(mon, lvl, { mainhand: bow, ammo: "arrow_knucklestone" });
      bGrid[cls] = b.dps;
      const cell: Any = { class: cls, monster: mon, mDef: mdef.def, mHp: mdef.hp, boss: !!mdef.boss, weak: mdef.weakness ?? [], before: { dps: r2(b.dps), hitPct: r1(b.hit * 100) }, afterByProfile: {} as Any };
      for (const pn of profNames) {
        applyProfile(PROFILES[pn]!);
        const rowP: Any = {}; pGrid[pn]![cls] = {};
        for (const id of ARROWS) { const m = dpsHit(mon, lvl, { mainhand: bow, ammo: id }); rowP[id] = { dps: r2(m.dps), hitPct: r1(m.hit * 100) }; pGrid[pn]![cls][id] = m.dps; }
        cell.afterByProfile[pn] = rowP;
      }
      row.cells.push(cell);
    }
    beforeGrid.push(bGrid); for (const pn of profNames) gridBy[pn]!.push(pGrid[pn]);
    perStage.push(row); console.error(`stage ${lvl} done`);
  }
  out.perStageTargetClass = perStage;
  out.targets = TARGETS;

  // 2b. Criteria per profile
  out.criteria = Object.fromEntries(profNames.map((pn) => [pn, evaluate(PROFILES[pn]!, gridBy[pn], beforeGrid)]));

  // 2c. Elasticity probes (what one point of accuracy / damage / poison is worth, hearthite slot as the carrier)
  const probe = (acc: number, dmg: number, poison: number, bow: string, mon: string, lvl: number): Any => {
    restore(); const d = { ...items["arrow_hearthite"], rngAcc: acc, rngDmg: dmg }; delete d.acc; delete d.dmg; if (poison) d.poison = poison; else delete d.poison;
    items["arrow_hearthite"] = d; eb["arrow_hearthite"] = deriveEquipBonus(d);
    return dpsHit(mon, lvl, { mainhand: bow, ammo: "arrow_hearthite" });
  };
  const elas: Any[] = [];
  for (const [lvl, mon] of [[20, "town_guard"], [40, "ironvale_guard"], [60, "deep_golem"], [100, "iron_maw"]] as [number, string][]) {
    const bow = STAGE_BOW[lvl]!; const base = probe(1, 1, 0, bow, mon, lvl), a = probe(21, 1, 0, bow, mon, lvl), d = probe(1, 21, 0, bow, mon, lvl), p4 = probe(1, 1, 4, bow, mon, lvl), p8 = probe(1, 1, 8, bow, mon, lvl);
    elas.push({ level: lvl, monster: mon, baseDps: r2(base.dps), plus20Acc: { dps: r2(a.dps), pct: r1((a.dps / base.dps - 1) * 100), hitPct: r1(a.hit * 100), baseHitPct: r1(base.hit * 100) }, plus20Dmg: { dps: r2(d.dps), pct: r1((d.dps / base.dps - 1) * 100) }, poison4: { pct: r1((p4.dps / base.dps - 1) * 100) }, poison8: { pct: r1((p8.dps / base.dps - 1) * 100) } });
  }
  restore();
  out.elasticity = elas;
  console.error("elasticity done");

  // 3. Per ranged weapon (chosen profile vs inert), wearer at the weapon's wield level (min 10) vs one guarded target
  const perBow: Any[] = [];
  for (const bow of BOWS) {
    const w = items[bow]; const wl = w.equipLevel ?? 1;
    const lvl = Math.max(wl, 10); const mon = lvl >= 60 ? "deep_golem" : lvl >= 40 ? "ironvale_guard" : lvl >= 20 ? "town_guard" : "sewer_kobold";
    const row: Any = { bow, wieldLevel: wl, bowAcc: w.acc, bowDmg: w.dmg, ordinaryRoute: !["baron_longbow", "coldbone_bow", "ascendant_bow"].includes(bow), wearerLevel: lvl, monster: mon, mDef: content.monsters[mon]!.def };
    restore(); row.before = r2(dps(mon, lvl, { mainhand: bow, ammo: "arrow_knucklestone" }));
    applyProfile(PROFILES[CHOSEN]!); row.after = Object.fromEntries(ARROWS.map((id) => [id, r2(dps(mon, lvl, { mainhand: bow, ammo: id }))]));
    row.topUplift = r3((row.after["arrow_hearthite"] as number) / row.before);
    perBow.push(row);
  }
  restore();
  out.perBow = perBow;
  console.error("per bow done");

  // 4. Cost-per-kill economics (kill mode, real HP + ordinary food), chosen profile.
  applyProfile(PROFILES[CHOSEN]!);
  const econRows: Any[] = [];
  const unit = (id: string): Any => {
    const e = econ(id, PROFILES[CHOSEN]![id]!);
    // shop `price` is per unit (verified: shops.ts `price` + `qty` = stock count; bounty `qty` = bundle size).
    const shop = e.shopLines.filter((l: Any) => !l.gated).sort((a: Any, b: Any) => a.price - b.price)[0];
    return { shopGold: shop ? shop.price : null, craftProxyGold: e.materialSellProxyGold, bountyMarks: e.bountyLines[0]?.perArrow ?? null, dropped: e.dropSources.length > 0 };
  };
  const SKILLED: Record<number, number> = { 20: 20, 40: 40, 60: 60, 100: 100 };
  for (const [lvl, mon] of [[20, "town_guard"], [40, "ironvale_guard"], [60, "deep_golem"], [100, "iron_maw"]] as [number, string][]) {
    const bow = STAGE_BOW[lvl]!; const m: Any = content.monsters[mon]!;
    const lootGold = ((m.drops ?? []) as Any[]).reduce((s, d) => s + (d.chance ?? 0) * (((d.min ?? 1) + (d.max ?? d.min ?? 1)) / 2) * (items[d.item]?.sell ?? 0), 0);
    for (const id of ARROWS) {
      const ks = killStats(mon, lvl, { mainhand: bow, ammo: id }); const u = unit(id);
      const apk = Number.isNaN(ks.arrows) ? null : ks.arrows;
      const craftable = CRAFT[id]!.level <= SKILLED[lvl]! && CRAFT[id]!.smithTip <= SKILLED[lvl]!;
      econRows.push({ level: lvl, monster: mon, bow, arrow: id, craftableAtLevel: craftable, kills: ks.ok, ttkS: ks.ttk === null ? null : r1(ks.ttk), arrowsPerKill: apk === null ? null : r1(apk), shopGoldPerArrow: u.shopGold, craftProxyGoldPerArrow: u.craftProxyGold, bountyMarksPerArrow: u.bountyMarks, droppedByMonsters: u.dropped, costPerKillShopGold: apk === null || u.shopGold === null ? null : r1(apk * u.shopGold), costPerKillCraftProxyGold: apk === null ? null : r1(apk * u.craftProxyGold), costPerKillBountyMarks: apk === null || u.bountyMarks === null ? null : r1(apk * u.bountyMarks), lootValueGoldPerKill: r1(lootGold) });
    }
    console.error(`econ ${lvl} done`);
  }
  out.economics = econRows;
  out.economicsNote = "arrowsPerKill = mean quiver spent over kills (real core, 6 seeds, real HP + stage food). shopGold = cheapest UNGATED shop line, per unit. craftProxy = shaft + tip `sell` fields (opportunity cost of own-gathered inputs; a tip is 1/10 of a bar batch so tip cost may be overstated; ASSUMED). lootValueGoldPerKill = sum(chance x mean qty x item.sell) of the drop table, an upper bound on NPC value. Gold-per-kill vs loot is an economy signal only, not a balance target.";

  // 5. Regression: melee and magic dps with arrows equipped, before vs after (exact equality expected)
  const reg: Any[] = [];
  for (const [lvl, wp, mon, ac] of [[60, "sword_6", "deep_golem", false], [100, "sword_10", "iron_maw", false], [60, "spear_6", "deep_golem", false], [60, "staff_greyoak", "deep_golem", true], [100, "staff_deeproot", "iron_maw", true], [100, "hammer_10", "iron_maw", false]] as [number, string, string, boolean][]) {
    if (!items[wp]) continue;
    restore(); const b0 = fightX({ monster: mon, level: lvl, equipment: { mainhand: wp, ammo: "arrow_hearthite" }, seed: 7, mode: "dps", window: 30_000, autocast: ac }).damageDealt;
    applyProfile(PROFILES[CHOSEN]!); const b1 = fightX({ monster: mon, level: lvl, equipment: { mainhand: wp, ammo: "arrow_hearthite" }, seed: 7, mode: "dps", window: 30_000, autocast: ac }).damageDealt;
    reg.push({ weapon: wp, monster: mon, level: lvl, before: b0, after: b1, identical: b0 === b1 });
  }
  restore();
  out.regressionMeleeMagic = reg;
  // Static: derived vectors and item defs of every non-ammo id are byte-identical before and after the patch.
  restore(); const preSnap = JSON.stringify(Object.entries(eb).filter(([id]) => !(ARROWS as readonly string[]).includes(id)));
  const preItems = JSON.stringify(Object.entries(items).filter(([id]) => !(ARROWS as readonly string[]).includes(id)));
  applyProfile(PROFILES[CHOSEN]!); const postSnap = JSON.stringify(Object.entries(eb).filter(([id]) => !(ARROWS as readonly string[]).includes(id)));
  const postItems = JSON.stringify(Object.entries(items).filter(([id]) => !(ARROWS as readonly string[]).includes(id)));
  restore();
  out.otherItemsUntouched = { nonAmmoEquipBonusIdentical: preSnap === postSnap, nonAmmoItemDefsIdentical: preItems === postItems, itemCount: Object.keys(items).length, idsPreserved: ARROWS.every((id) => !!items[id]) };

  // 6. Static data tables
  out.economyStatic = ARROWS.map((id) => econ(id, PROFILES[CHOSEN]![id]!));
  out.profiles = PROFILES;
  writeOut("ammo-correction.json", out);
  console.error("wrote ammo-correction.json");

  // 7. Patch artifact (JSON + unified diff, NOT applied)
  const patch = ARROWS.map((id) => {
    const cur = JSON.parse(JSON.stringify(items[id])); const next = patchedDef(items[id], PROFILES[CHOSEN]![id]!);
    return { file: "src/content/items.ts", item: id, remove: ["acc", "dmg"].filter((k) => k in cur).map((k) => ({ field: k, was: cur[k] })), set: { rngAcc: next.rngAcc, rngDmg: next.rngDmg, ...(next.poison ? { poison: next.poison } : {}) } };
  });
  writeOut("ammo-data-patch.json", { status: "DESIGN ARTIFACT - NOT APPLIED", ids: "all seven item ids preserved; no recipe, shop, drop or save field changes", patch });
  writeFileSync(join(OUT_DIR, "ammo-data-patch.diff"), unifiedDiff(patch));
  console.error("wrote ammo-data-patch.json/.diff");
  void r3; void wearableAt; void spawnOf;
}

function unifiedDiff(patch: Any[]): string {
  const lines: string[] = ["# DESIGN ARTIFACT - NOT APPLIED. Intended edit to src/content/items.ts (field-level; line numbers depend on the file at apply time).", "--- a/src/content/items.ts", "+++ b/src/content/items.ts"];
  for (const p of patch) {
    lines.push(`@@ item "${p.item}" @@`);
    for (const r of p.remove) lines.push(`-    "${r.field}": ${r.was},`);
    for (const [k, v] of Object.entries(p.set)) lines.push(`+    "${k}": ${v},`);
  }
  return lines.join("\n") + "\n";
}

main();
