/**
 * tools/design-bis.ts
 * -------------------
 * Best-in-slot and near-BiS matrix across stages x styles x slots x representative encounters,
 * from REAL-CORE simulation (tools/design-lib.ts fightX -> sims/harness -> src/core/worldCore.ts).
 * No competing combat engine: this file only chooses candidates, sets levels and totals events.
 *
 *   npx tsx tools/design-bis.ts              # full run, 4 worker processes, writes docs/v2/generated/design/bis-matrix.json
 *   npx tsx tools/design-bis.ts --stage 40   # one stage (worker mode, prints JSON to stdout)
 *   npx tsx tools/design-bis.ts --self-test  # negative control (no sim of the full matrix)
 *
 * SIMULATION, NOT HUMAN PLAY: a seeded bot that stands and trades blows (steps out of armed slams
 * where `dodge` is on); no kiting, buffs, specials, prayer flicking, or travel. Offence is measured
 * against an immortal target (steady dps) and defence against an unkillable wearer (damage taken
 * per second) - the two are separable in the real core (armour does not change what you deal,
 * a weapon does not change what you take), which is what lets one weapon sweep and one armour
 * sweep cover every combination. Composite real-HP kill runs then verify the assembled kits.
 *
 * Evidence: weapon dps / armour damage-taken / composite kills = sim. Candidate sets, routes,
 * dominance = verified (derived from the validated inventory). Hours = model estimate.
 */
import { spawn } from "node:child_process";
import {
  Any, content, equipment, byId, fightX, spawnOf, bestOption, wearableAt, ordinaryRoute, bonus, defSum, styleOf, reachOf,
  mean, sd, r1, r2, r3, ordinaryFood, writeOut, arg, flag, STAGES, STAGE_NAMES, median, optionCount, unlockHours, OUT_DIR,
} from "./design-lib.ts";
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";

type Style = "melee" | "ranged" | "magic";
const SEEDS_OFF = [7, 19, 43];
const SEEDS_DEF = [7, 19, 43];
const SEEDS_KILL = [7, 19, 43, 61, 97, 131, 151, 173];
const WIN_OFF = 20_000;   // per option per seed
const WIN_DEF = 45_000;
const SLOTS = ["helmet", "armor", "legs", "boots", "offhand", "cape"] as const;

/** Representative encounters per stage: ordinary foes covering each incoming style and weakness, plus the bosses of that band. */
const ENCOUNTERS: Record<number, string[]> = {
  10: ["bandit", "wild_boar", "poacher", "cult_acolyte"],
  20: ["forest_bear", "highwayman", "cult_acolyte", "outlaw_archer", "quartermaster_brann"],
  40: ["marauder", "cult_zealot", "spine_wraith", "outlaw_captain", "hollow_warden", "bog_warden"],
  60: ["deep_golem", "cult_magus", "river_serpent", "vault_sentinel", "spine_warlord", "hollow_prophet"],
  80: ["marrow_keeper", "drowned_magistrate", "storm_herald", "pale_gatekeeper", "greyback", "ashen_wyrm"],
  100: ["iron_maw", "pale_warden", "delve_horror", "dread_ferryman", "gaunt_below", "vorlag"],
};
const isBoss = (m: string): boolean => !!(content.monsters[m] as Any)?.boss;

// ------------------------------------------------------------------------------------------------
// Candidates
// ------------------------------------------------------------------------------------------------
const vec = (e: Any): number[] => { const b = bonus(e); return [b.aStab, b.aSlash, b.aCrush, b.aMagic, b.aRange, b.dStab, b.dSlash, b.dCrush, b.dMagic, b.dRange, b.str, b.rngStr, b.magDmg]; };
const interval = (e: Any): number => e.combatStats.attackSpeedMs ?? 2400;
const twoHanded = (e: Any): boolean => (e.specialEffects as string[]).some((s) => s.startsWith("two-handed"));

/** B statically dominates A: >= on all 13 derived components, no slower, reaches every type A reaches (weapons), wieldable no later. */
function dominates(b: Any, a: Any, _n: number): boolean {
  if (b.id === a.id) return false;
  if (!ordinaryRoute(b).ok && ordinaryRoute(a).ok) return false; // a drop-only item never retires an ordinary-route item (it may be unobtainable for the player)
  const va = vec(a), vb = vec(b);
  if (!vb.every((x, i) => x >= va[i]!)) return false;
  if (a.slot === "mainhand") {
    if (interval(b) > interval(a)) return false;
    const rb = reachOf(b); if (!reachOf(a).every((t) => rb.includes(t))) return false;
    if (twoHanded(b) && !twoHanded(a)) return false;
  }
  const strictly = vb.some((x, i) => x > va[i]!) || (a.slot === "mainhand" && interval(b) < interval(a));
  return strictly || b.id < a.id; // exact ties: keep the lexically first
}
function frontier(rows: Any[], n: number): { keep: Any[]; dominated: { id: string; by: string }[] } {
  const keep: Any[] = [], dominated: { id: string; by: string }[] = [];
  for (const a of rows) { const b = rows.find((x) => dominates(x, a, n)); if (b) dominated.push({ id: a.id, by: b.id }); else keep.push(a); }
  return { keep, dominated };
}
const routeOf = (e: Any): string => { const o = ordinaryRoute(e); if (o.ok) return o.kinds.includes("shop") ? "shop" : o.kinds.includes("craft") ? "craft" : o.kinds[0]!; const k = e.acquisition.classes as string[]; return k.length ? k.join("+") : "none"; };

/** Level at which a character can plausibly HAVE the item: ordinary shop = wield level; ordinary craft = max(wield, recipe level); anything else = max(wield, derived source level). */
export function accessLevel(e: Any): number {
  const w = e.requirements.level ?? 0; const o = ordinaryRoute(e);
  if (o.ok && o.questFloor !== undefined) return Math.max(w, o.questFloor);
  if (o.ok) { const shop = o.kinds.includes("shop") || o.kinds.includes("quest_reward"); return shop ? w : Math.max(w, (e.craftingRecipes as Any[])[0]?.level ?? 0); }
  // Drop sources: the player must be able to farm the source monster. ASSUMPTION (labelled in the output): a player can farm a monster up to DROP_SLACK levels above their own with the best ordinary kit.
  const srcLv = (e.acquisition.sources as Any[]).filter((x) => ["boss_drop", "monster_drop"].includes(x.kind) && x.reachable !== false).map((x) => +(/monster L(\d+)/.exec(x.detail ?? "")?.[1] ?? NaN)).filter((v) => Number.isFinite(v));
  const viaDrop = srcLv.length ? Math.min(...srcLv) - DROP_SLACK : Infinity;
  const other = (e.acquisition.sources as Any[]).some((x) => !["boss_drop", "monster_drop"].includes(x.kind));
  return Math.max(w, other ? (e.intendedStage?.level ?? 0) : 0, Number.isFinite(viaDrop) ? viaDrop : (e.intendedStage?.level ?? 0));
}
export const DROP_SLACK = 15;
const accessible = (n: number, e: Any): boolean => !e.requirements.equipMastery && accessLevel(e) <= n && wearableAt(n, e.id);

function weaponCands(n: number, style: Style): { keep: Any[]; dominated: { id: string; by: string }[]; all: number } {
  const all = equipment.filter((e) => styleOf(e) === style && e.family.combatKind !== "tool" && accessible(n, e));
  const f = frontier(all, n);
  return { ...f, all: all.length };
}
function armourCands(n: number, slot: string): { keep: Any[]; dominated: { id: string; by: string }[]; all: number } {
  const all = equipment.filter((e) => e.slot === slot && e.family.combatKind !== "tool" && !["Skilling Pets", "Boss Pets"].includes(e.cat) && accessible(n, e) && vec(e).some((x) => x > 0));
  const f = frontier(all, n);
  return { ...f, all: all.length };
}

// ------------------------------------------------------------------------------------------------
// Baseline kit: highest defence-sum wearable item per slot (any route)
// ------------------------------------------------------------------------------------------------
function baselineKit(n: number): Record<string, string> {
  const kit: Record<string, string> = {};
  for (const s of SLOTS) { const c = armourCands(n, s).keep.sort((a, b) => defSum(b) - defSum(a))[0]; if (c) kit[s] = c.id; }
  return kit;
}
function oneHander(n: number): string { return n >= 40 ? "sword_6" : n >= 20 ? "sword_4" : "sword_1"; }

// ------------------------------------------------------------------------------------------------
// Sweeps
// ------------------------------------------------------------------------------------------------
interface WRow { id: string; name: string; route: string; wield: number; twoHanded: boolean; speedMs: number; reach: string[]; hours: number | null; perEnc: Record<string, { dps: number; sd: number; option: string; optIdx: number; perOption: number[]; perHit: number; quiverPerSec: number; gracePerSec: number }>; mean: number; variant?: string; autocast?: boolean }

function sweepWeapons(n: number, style: Style, encs: string[]): { rows: WRow[]; dominated: { id: string; by: string }[]; nAll: number } {
  const { keep, dominated, all } = weaponCands(n, style);
  const rows: WRow[] = [];
  const variants: { e: Any; autocast: boolean; label?: string }[] = [];
  for (const e of keep) { if (style === "magic") { variants.push({ e, autocast: true, label: "autocast" }); variants.push({ e, autocast: false, label: "bolt" }); } else variants.push({ e, autocast: false }); }
  for (const v of variants) {
    const e = v.e; const nOpt = optionCount(e);
    const equip: Record<string, string> = { mainhand: e.id, ...(style === "ranged" ? { ammo: "arrow_hearthite" } : {}) };
    const perEnc: WRow["perEnc"] = {};
    for (const m of encs) {
      if (!spawnOf(m)) continue;
      const perOption: number[] = [];
      let best = { dps: -1, sd: 0, idx: 0, hit: 0, q: 0, g: 0 };
      for (let i = 0; i < nOpt; i++) {
        const rs = SEEDS_OFF.map((sd0) => fightX({ monster: m, level: n, equipment: equip, seed: sd0, mode: "dps", window: WIN_OFF, attackOption: i, autocast: v.autocast }));
        const dps = rs.map((r) => r.damageDealt / (WIN_OFF / 1000));
        perOption.push(r2(mean(dps)));
        if (mean(dps) > best.dps) best = { dps: mean(dps), sd: sd(dps), idx: i, hit: mean(rs.map((r) => (r.hits ? r.damageDealt / r.hits : 0))), q: mean(rs.map((r) => r.quiverUsed / (WIN_OFF / 1000))), g: mean(rs.map((r) => r.graceUsed / (WIN_OFF / 1000))) };
      }
      const optType = ((e.attackOptions as Any[])[best.idx] ?? {}).type ?? "";
      perEnc[m] = { dps: r2(best.dps), sd: r2(best.sd), option: `${((e.attackOptions as Any[])[best.idx] ?? {}).id}/${optType}`, optIdx: best.idx, perOption, perHit: r2(best.hit), quiverPerSec: r3(best.q), gracePerSec: r3(best.g) };
    }
    const w = e.requirements.level ?? 0;
    rows.push({ id: e.id, name: e.name, route: routeOf(e), wield: w, twoHanded: twoHanded(e), speedMs: interval(e), reach: reachOf(e), hours: unlockHours(e).hours, perEnc, mean: r2(mean(Object.values(perEnc).map((x) => x.dps))), ...(v.label ? { variant: v.label, autocast: v.autocast } : {}) });
  }
  return { rows, dominated, nAll: all };
}

interface ARow { id: string; name: string; slot: string; route: string; wield: number; def: number; hours: number | null; tankPerSec: Record<string, { rate: number; sd: number }>; mean: number }
function sweepArmour(n: number, encs: string[]): { slots: Record<string, { rows: ARow[]; dominated: { id: string; by: string }[]; nAll: number }>; baseline: Record<string, string> } {
  const base = baselineKit(n);
  const out: Record<string, { rows: ARow[]; dominated: { id: string; by: string }[]; nAll: number }> = {};
  for (const slot of SLOTS) {
    const { keep, dominated, all } = armourCands(n, slot);
    const rows: ARow[] = [];
    for (const e of keep) {
      const kit: Record<string, string> = { ...base, [slot]: e.id, mainhand: oneHander(n) };
      const tank: ARow["tankPerSec"] = {};
      for (const m of encs) {
        if (!spawnOf(m)) continue;
        const rs = SEEDS_DEF.map((s0) => fightX({ monster: m, level: n, equipment: kit, seed: s0, mode: "tank", window: WIN_DEF, dodge: isBoss(m) })).map((r) => r.damageTaken / (WIN_DEF / 1000));
        tank[m] = { rate: r3(mean(rs)), sd: r3(sd(rs)) };
      }
      rows.push({ id: e.id, name: e.name, slot, route: routeOf(e), wield: e.requirements.level ?? 0, def: defSum(e), hours: unlockHours(e).hours, tankPerSec: tank, mean: r3(mean(Object.values(tank).map((x) => x.rate))) });
    }
    out[slot] = { rows, dominated, nAll: all };
  }
  return { slots: out, baseline: base };
}

// ------------------------------------------------------------------------------------------------
// Selection helpers
// ------------------------------------------------------------------------------------------------
const NEAR = 0.05;
function pickBest<T>(rows: T[], score: (r: T) => number | undefined, higherBetter: boolean): { best: T | null; near: T[] } {
  const v = rows.map((r) => ({ r, s: score(r) })).filter((x): x is { r: T; s: number } => x.s !== undefined && Number.isFinite(x.s));
  if (!v.length) return { best: null, near: [] };
  v.sort((a, b) => (higherBetter ? b.s - a.s : a.s - b.s));
  const top = v[0]!.s;
  const near = v.filter((x) => (higherBetter ? x.s >= top * (1 - NEAR) : x.s <= top * (1 + NEAR) + 1e-9)).map((x) => x.r);
  return { best: v[0]!.r, near };
}

const isStd = (id: string): boolean => ordinaryRoute(byId.get(id)!).ok;
const isShop = (id: string): boolean => (byId.get(id)!.acquisition.sources as Any[]).some((s) => s.kind === "shop");
const isCraftOnly = (id: string): boolean => { const o = ordinaryRoute(byId.get(id)!); return o.ok && o.kinds.includes("craft"); };
/** Craft level of an item's recipe (or 0): used to tell whether an ordinary craft route is unlocked for a level-N character. */
const craftLevel = (id: string): number => ((byId.get(id)!.craftingRecipes as Any[])[0]?.level ?? 0);

function stdKitFor(n: number, _style: Style, weaponRows: WRow[], filter: (id: string) => boolean, encs: string[], armour: ReturnType<typeof sweepArmour>): { kit: Record<string, string>; weapon: string | null } {
  const kit: Record<string, string> = {};
  for (const s of SLOTS) {
    const cands = armourCands(n, s).keep.filter((e) => filter(e.id) && (!isCraftOnly(e.id) || isShop(e.id) || craftLevel(e.id) <= n));
    const alt = armourCands(n, s).all; void alt;
    const best = cands.sort((a, b) => defSum(b) - defSum(a))[0];
    if (best) kit[s] = best.id;
  }
  const wr = weaponRows.filter((w) => filter(w.id) && (!isCraftOnly(w.id) || isShop(w.id) || craftLevel(w.id) <= n) && (w.variant !== "bolt"));
  const wb = pickBest(wr, (w) => w.mean, true).best;
  void armour; void encs;
  return { kit, weapon: wb?.id ?? null };
}

// ------------------------------------------------------------------------------------------------
// One stage
// ------------------------------------------------------------------------------------------------
function runStage(n: number): Any {
  const encs = ENCOUNTERS[n]!.filter((m) => spawnOf(m));
  const t0 = Date.now();
  const stage: Any = { level: n, name: STAGE_NAMES[n], encounters: encs.map((m) => { const x = content.monsters[m] as Any; return { id: m, name: x.name, level: x.level, hp: x.hp, attackStyle: x.attackStyle, weakness: x.weakness, boss: !!x.boss, maxHit: x.maxHit, speedMs: x.speed }; }), weapons: {}, armour: {}, categories: {}, composite: [] };
  const arm = sweepArmour(n, encs);
  stage.armour = { baselineKit: arm.baseline, slots: arm.slots };
  for (const style of ["melee", "ranged", "magic"] as Style[]) {
    const sw = sweepWeapons(n, style, encs);
    stage.weapons[style] = { nWearable: sw.nAll, rows: sw.rows, dominated: sw.dominated };
  }
  note(`stage ${n}: sweeps ${(Date.now() - t0) / 1000}s`);

  // --- per-encounter winners (weapon: dps; armour: lowest damage taken)
  const per: Any = {};
  for (const m of encs) {
    per[m] = { weapon: {}, armour: {} };
    for (const style of ["melee", "ranged", "magic"] as Style[]) {
      const rows: WRow[] = stage.weapons[style].rows;
      const { best, near } = pickBest(rows, (w) => w.perEnc[m]?.dps, true);
      if (best) per[m].weapon[style] = { best: `${best.id}${best.variant ? "[" + best.variant + "]" : ""}`, dps: best.perEnc[m]!.dps, option: best.perEnc[m]!.option, near: near.map((r) => `${r.id}${r.variant ? "[" + r.variant + "]" : ""}`) };
    }
    for (const slot of SLOTS) {
      const rows: ARow[] = stage.armour.slots[slot].rows;
      const { best, near } = pickBest(rows, (a) => a.tankPerSec[m]?.rate, false);
      // `robust`: among the near-best (within 5%, inside sim noise) the highest defence sum; used to assemble composite kits so a noisy tie cannot pick a worse set.
      const robust = [...near].sort((a, b) => b.def - a.def)[0];
      if (best) per[m].armour[slot] = { best: best.id, robust: robust?.id ?? best.id, rate: best.tankPerSec[m]!.rate, near: near.map((r) => r.id) };
    }
  }
  stage.perEncounter = per;

  // --- categories (directive section 11), per style where meaningful
  const cat: Any = {};
  for (const style of ["melee", "ranged", "magic"] as Style[]) {
    const rows: WRow[] = stage.weapons[style].rows;
    if (!rows.length) continue;
    const c: Any = {};
    c.generalPurpose = pickBest(rows.filter((w) => w.variant !== "bolt"), (w) => w.mean, true).best?.id;
    if (style === "melee") {
      for (const t of ["stab", "slash", "crush"]) {
        const f = (w: WRow): number | undefined => { const idx = (byId.get(w.id)!.attackOptions as Any[]).map((o, i) => ({ o, i })).filter((x) => x.o.type === t).map((x) => x.i); if (!idx.length) return undefined; return mean(Object.values(w.perEnc).map((p) => Math.max(...idx.map((i) => p.perOption[i] ?? 0)))); };
        const b = pickBest(rows, f, true).best; c[`${t}Specialist`] = b ? { id: b.id, meanDps: r2(f(b)!) } : null;
      }
    }
    const gp = rows.filter((w) => w.variant !== "bolt");
    const topMean = Math.max(...gp.map((w) => w.mean));
    const burstPool = gp.filter((w) => w.mean >= 0.7 * topMean);
    c.burst = pickBest(burstPool, (w) => mean(Object.values(w.perEnc).map((p) => p.perHit)), true).best?.id;
    c.sustained = pickBest(gp, (w) => w.mean, true).best?.id; // dps over time, no supply term here (see supply per kill)
    if (style === "magic") {
      const withG = rows.filter((w) => w.autocast).map((w) => ({ w, g: mean(Object.values(w.perEnc).map((p) => p.gracePerSec)), d: w.mean }));
      c.graceEfficient = pickBest(withG, (x) => (x.g > 0 ? x.d / x.g : undefined), true).best?.w.id;
      const bolt = rows.filter((w) => w.variant === "bolt");
      c.graceFree = pickBest(bolt, (w) => w.mean, true).best?.id;
    }
    if (style === "ranged") c.arrowsPerKillNote = "quiver use is per swing, independent of arrow tier (ammo inert, validated)";
    c.budget = pickBest(rows.filter((w) => isShop(w.id)), (w) => w.mean, true).best?.id ?? null;
    c.crafted = pickBest(rows.filter((w) => isCraftOnly(w.id)), (w) => w.mean, true).best?.id ?? null;
    c.nonOrdinaryBest = pickBest(rows.filter((w) => !isStd(w.id)), (w) => w.mean, true).best?.id ?? null;
    cat[style] = c;
  }
  // defensive: per incoming attack style, best per slot (from encounter results)
  const defByStyle: Any = {};
  for (const m of encs) { const x = content.monsters[m] as Any; (defByStyle[x.attackStyle] ??= []).push(m); }
  const defensive: Any = {};
  for (const [as, ms] of Object.entries(defByStyle) as [string, string[]][]) {
    defensive[as] = {};
    for (const slot of SLOTS) {
      const rows: ARow[] = stage.armour.slots[slot].rows;
      const b = pickBest(rows, (a) => { const v = ms.map((m) => a.tankPerSec[m]?.rate).filter((q): q is number => q !== undefined); return v.length ? mean(v) : undefined; }, false);
      if (b.best) defensive[as][slot] = { best: b.best.id, near: b.near.map((r) => r.id), encounters: ms };
    }
  }
  cat.defensiveByIncomingStyle = defensive;
  stage.categories = cat;

  // --- supply per kill (model: HP lost per kill = damage rate x time-to-kill), best weapon x best armour per encounter
  const hpPerKill: Any = {};
  for (const m of encs) {
    const x = content.monsters[m] as Any;
    const armourRate = SLOTS.reduce((acc, s) => acc + (per[m].armour[s]?.rate ?? 0), 0); void armourRate;
    hpPerKill[m] = {} as Any;
    for (const style of ["melee", "ranged", "magic"] as Style[]) {
      const bw = per[m].weapon[style]; if (!bw) continue;
      const row = (stage.weapons[style].rows as WRow[]).find((w) => `${w.id}${w.variant ? "[" + w.variant + "]" : ""}` === bw.best)!;
      hpPerKill[m][style] = { ttkS: r1(x.hp / Math.max(0.01, bw.dps)), weapon: bw.best, graceUsed: r1(row.perEnc[m]!.gracePerSec * (x.hp / Math.max(0.01, bw.dps))), arrowsUsed: r1(row.perEnc[m]!.quiverPerSec * (x.hp / Math.max(0.01, bw.dps))) };
    }
  }
  stage.supplyModel = hpPerKill;

  // --- composite verification: assembled kits through real-HP kills
  const kitSpecs: { label: string; build: (style: Style, m: string) => { equip: Record<string, string>; autocast: boolean } | null }[] = [
    { label: "BiS-any-source", build: (style, m) => {
      const bw = per[m].weapon[style]; if (!bw) return null;
      const id = bw.best.replace(/\[.*\]/, ""); const e = byId.get(id)!;
      const equip: Record<string, string> = { mainhand: id };
      for (const s of SLOTS) { if (s === "offhand" && twoHanded(e)) continue; const b = per[m].armour[s]?.robust ?? per[m].armour[s]?.best; if (b) equip[s] = b; }
      if (style === "ranged") equip["ammo"] = "arrow_hearthite";
      return { equip, autocast: /autocast/.test(bw.best) };
    } },
    { label: "standard-ordinary-route", build: (style, _m) => {
      const rows: WRow[] = stage.weapons[style].rows;
      const { kit, weapon } = stdKitFor(n, style, rows, isStd, encs, arm); if (!weapon) return null;
      const e = byId.get(weapon)!; const equip: Record<string, string> = { ...kit, mainhand: weapon }; if (twoHanded(e)) delete equip["offhand"]; if (style === "ranged") equip["ammo"] = "arrow_hearthite";
      return { equip, autocast: style === "magic" };
    } },
    { label: "budget-shop-only", build: (style, _m) => {
      const rows: WRow[] = stage.weapons[style].rows;
      const { kit, weapon } = stdKitFor(n, style, rows, (id) => isShop(id), encs, arm); if (!weapon) return null;
      const e = byId.get(weapon)!; const equip: Record<string, string> = { ...kit, mainhand: weapon }; if (twoHanded(e)) delete equip["offhand"]; if (style === "ranged") equip["ammo"] = "arrow_hearthite";
      return { equip, autocast: style === "magic" };
    } },
  ];
  for (const m of encs) {
    for (const style of ["melee", "ranged", "magic"] as Style[]) {
      for (const ks of kitSpecs) {
        const b = ks.build(style, m); if (!b) continue;
        const bw = b.equip["mainhand"]!; const e = byId.get(bw)!;
        const opt = (() => { const rows: WRow[] = stage.weapons[style].rows; const r = rows.find((x) => x.id === bw && (style !== "magic" || x.autocast === b.autocast)); return r?.perEnc[m]?.optIdx ?? bestOption(m, n, b.equip, optionCount(e), b.autocast); })();
        const rs = SEEDS_KILL.map((s0) => fightX({ monster: m, level: n, equipment: b.equip, seed: s0, mode: "kill", dodge: isBoss(m), food: 20, foodItem: ordinaryFood(n).id, attackOption: opt, autocast: b.autocast, limitMs: 6 * 60_000 }));
        const kills = rs.filter((r) => r.ttkMs !== null);
        stage.composite.push({ encounter: m, style, kit: ks.label, weapon: bw, equipment: b.equip, kills: kills.length, deaths: rs.filter((r) => r.died).length, seeds: rs.length, ttkMedianS: kills.length ? r1(median(kills.map((r) => r.ttkMs! / 1000))!) : null, ateMedian: median(rs.map((r) => r.ate)), arrowsMedian: median(rs.map((r) => r.quiverUsed)), graceMedian: median(rs.map((r) => r.graceUsed)), hpLostMedian: median(rs.map((r) => r.damageTaken)) });
      }
    }
  }
  note(`stage ${n}: composite done ${(Date.now() - t0) / 1000}s`);
  stage.elapsedS = r1((Date.now() - t0) / 1000);
  return stage;
}
function noteFn(s: string): void { console.error(s); }
const note = noteFn;

// ------------------------------------------------------------------------------------------------
// Prestige check (L100, mastery-gated Ascendant gear measured as if mastery is owned; flagged assumption)
// ------------------------------------------------------------------------------------------------
function prestigeRows(encs: string[]): Any[] {
  const out: Any[] = [];
  for (const e of equipment.filter((x) => x.slot === "mainhand" && x.requirements.equipMastery)) {
    const style = styleOf(e)!; const nOpt = optionCount(e);
    const perEnc: Any = {};
    for (const m of encs) {
      let best = 0, bi = 0; for (let i = 0; i < nOpt; i++) { const d = mean(SEEDS_OFF.map((s0) => fightX({ monster: m, level: 100, equipment: { mainhand: e.id, ...(style === "ranged" ? { ammo: "arrow_hearthite" } : {}) }, seed: s0, mode: "dps", window: WIN_OFF, attackOption: i, autocast: style === "magic" }).damageDealt / (WIN_OFF / 1000))); if (d > best) { best = d; bi = i; } }
      perEnc[m] = { dps: r2(best), option: (e.attackOptions as Any[])[bi]?.id };
    }
    out.push({ id: e.id, style, masteryStars: e.requirements.equipMastery, perEnc, mean: r2(mean(Object.values(perEnc).map((x: Any) => x.dps))), assumption: "mastery gate not enforced by the sim (equipRequirement checks level only); stars must be owned in play" });
  }
  return out;
}

// ------------------------------------------------------------------------------------------------
// Main
// ------------------------------------------------------------------------------------------------
function selfTest(): boolean {
  // Negative control: a strictly dominated clone must be pruned, a specialist-only item must not be.
  const a = { id: "zz_a", slot: "helmet", combatStats: { derivedEquipBonus: { aStab: 0, aSlash: 0, aCrush: 0, aMagic: 0, aRange: 0, dStab: 5, dSlash: 5, dCrush: 5, dMagic: 5, dRange: 5, str: 0, rngStr: 0, magDmg: 0, prayer: 0 }, attackSpeedMs: null }, specialEffects: [], attackOptions: [], acquisition: { sources: [{ kind: "shop" }] }, craftingRecipes: [], requirements: { level: 1, equipMastery: null } };
  const dud = { ...a, id: "zz_dud", combatStats: { ...a.combatStats, derivedEquipBonus: { ...a.combatStats.derivedEquipBonus, dStab: 4 } } };
  const spec = { ...a, id: "zz_spec", combatStats: { ...a.combatStats, derivedEquipBonus: { ...a.combatStats.derivedEquipBonus, dStab: 0, dMagic: 9 } } };
  const f = frontier([a, dud, spec], 10);
  const checks = [
    ["dominated dud pruned", f.dominated.some((d) => d.id === "zz_dud" && d.by === "zz_a")],
    ["specialist retained", f.keep.some((k) => k.id === "zz_spec")],
    ["dominator retained", f.keep.some((k) => k.id === "zz_a")],
    ["pickBest ties within 5% are near-BiS", (() => { const r = pickBest([{ s: 100 }, { s: 96 }, { s: 80 }], (x) => x.s, true); return r.near.length === 2; })()],
    ["live registry: no zz_ id", !equipment.some((e) => e.id.startsWith("zz_"))],
  ] as [string, boolean][];
  for (const [n, ok] of checks) console.log(`${ok ? "PASS" : "FAIL"}  ${n}`);
  return checks.every((c) => c[1]);
}

function summarise(stages: Any[]): Any {
  const out: Any = { perStyle: [], retention: [], armourRetention: [], compositeViability: [], dominatedByStage: {} };
  const seenWinners: Record<string, Set<string>> = { melee: new Set(), ranged: new Set(), magic: new Set() };
  for (const s of stages) {
    out.dominatedByStage[s.level] = { weapons: Object.fromEntries(["melee", "ranged", "magic"].map((st) => [st, s.weapons[st].dominated])), armour: Object.fromEntries(SLOTS.map((sl) => [sl, s.armour.slots[sl].dominated])) };
    for (const style of ["melee", "ranged", "magic"] as Style[]) {
      const rows: WRow[] = s.weapons[style].rows.filter((r: WRow) => r.variant !== "bolt");
      if (!rows.length) continue;
      const any = pickBest(rows, (r) => r.mean, true).best!;
      const ord = pickBest(rows.filter((r) => isStd(r.id)), (r) => r.mean, true).best;
      out.perStyle.push({ stage: s.level, style, bestAny: any.id, bestAnyMean: any.mean, bestAnyRoute: any.route, bestOrdinary: ord?.id ?? null, bestOrdinaryMean: ord?.mean ?? null, ordinaryShareOfBest: ord ? r2(ord.mean / any.mean) : null, nCandidates: rows.length });
      for (const m of s.encounters.map((e: Any) => e.id)) {
        const b = per(s, style, m); if (!b) continue;
        const id = b.best.replace(/\[.*\]/, ""); const e = byId.get(id)!; const al = accessLevel(e);
        const earlier = al <= s.level * 0.5 || seenWinners[style]!.has(id);
        out.retention.push({ stage: s.level, style, encounter: m, winner: id, accessLevel: al, wield: e.requirements.level ?? 0, carriedFromEarlierStageOrHalfLevel: earlier, route: routeOf(e), dps: b.dps });
      }
      for (const m of s.encounters.map((e: Any) => e.id)) { const b = per(s, style, m); if (b) seenWinners[style]!.add(b.best.replace(/\[.*\]/, "")); }
    }
    for (const slot of SLOTS) for (const m of s.encounters.map((e: Any) => e.id)) { const b = s.perEncounter[m]?.armour?.[slot]; if (!b) continue; const e = byId.get(b.best)!; out.armourRetention.push({ stage: s.level, slot, encounter: m, winner: b.best, accessLevel: accessLevel(e), route: routeOf(e), near: b.near.length }); }
    for (const kit of ["BiS-any-source", "standard-ordinary-route", "budget-shop-only"]) {
      const cs = s.composite.filter((c: Any) => c.kit === kit);
      out.compositeViability.push({ stage: s.level, kit, fights: cs.length, viable: cs.filter((c: Any) => c.kills === c.seeds && c.deaths <= Math.floor(c.seeds * 0.25)).length, deathRuns: cs.reduce((a: number, c: Any) => a + c.deaths, 0), runs: cs.reduce((a: number, c: Any) => a + c.seeds, 0) });
    }
  }
  return out;
}
const per = (s: Any, style: string, m: string): Any => s.perEncounter[m]?.weapon?.[style];

async function main(): Promise<void> {
  if (flag("self-test")) { process.exit(selfTest() ? 0 : 1); }
  const st = arg("stage");
  if (st) { const out = runStage(+st); if (+st === 100) out.prestige = prestigeRows(ENCOUNTERS[100]!.filter((m) => spawnOf(m))); writeFileSync(arg("out")!, JSON.stringify(out)); return; }
  if (!selfTest()) { console.error("self-test failed; refusing to generate"); process.exit(1); }
  const tmp = join(OUT_DIR, "_tmp"); mkdirSync(tmp, { recursive: true });
  const order = [100, 80, 60, 40, 20, 10];
  let idx = 0; const results: Any[] = [];
  const workers = Math.min(4, order.length);
  await Promise.all(Array.from({ length: workers }, async () => {
    while (idx < order.length) {
      const n = order[idx++]!; const out = join(tmp, `s${n}.json`);
      await new Promise<void>((res, rej) => { const p = spawn(process.execPath, ["--import", "tsx", process.argv[1]!, "--stage", String(n), "--out", out], { stdio: ["ignore", "inherit", "inherit"] }); p.on("exit", (c) => (c === 0 ? res() : rej(new Error(`stage ${n} exit ${c}`)))); });
      results.push(JSON.parse(readFileSync(out, "utf8")));
    }
  }));
  rmSync(tmp, { recursive: true, force: true });
  results.sort((a, b) => a.level - b.level);
  const summary = summarise(results);
  writeOut("bis-matrix.json", {
    meta: { generator: "tools/design-bis.ts", evidence: "sim (real core, seeded); NOT human play", seedsOffence: SEEDS_OFF, seedsDefence: SEEDS_DEF, seedsKill: SEEDS_KILL, windowOffenceMs: WIN_OFF, windowDefenceMs: WIN_DEF, nearBestThreshold: NEAR, wearerModel: "every combat skill = stage level", notes: ["offence: immortal target, steady dps, best attack option per weapon per encounter (2 seeds x 20 s each option)", "defence: unkillable wearer, damage taken/s; dodge steps out of armed slam/cleave for bosses (slam ignores armour, validated)", "slot sweeps hold the other slots at the highest-defence-sum wearable item", "unmodelled: bounty, thieving, agility, specials, buffs, kiting, travel; food = best ORDINARY food for the stage (cooking recipe or ungated shop line), 20 items"], stages: STAGES },
    summary,
    stages: results,
  });
  console.log(`wrote bis-matrix.json: ${results.map((r) => `L${r.level} ${r.elapsedS}s`).join(", ")}`);
}
main().catch((e) => { console.error(e); process.exit(1); });
void r1;
