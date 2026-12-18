/**
 * tools/design-slice-encounter.ts  ->  docs/v2/generated/design/slice-encounter.json
 * ---------------------------------------------------------------------------------
 * DESIGN + SIMULATION ONLY (owner direction 3). Selects an EXISTING introductory encounter and a
 * NAMED reward for the vertical slice (Ironvale + Knuckle Hills, D-006), with no new boss.
 *
 *   npx tsx tools/design-slice-encounter.ts              # self-test, then generate (about 1-2 min)
 *   npx tsx tools/design-slice-encounter.ts --self-test
 *
 * Everything combat-related runs through the real core via tools/design-lib.ts `fightX` (seeded, never
 * human play). Candidate enumeration is static (content registry). Rubric scores are COMPUTED from data
 * where a rule exists and are labelled `inferred` where they need judgement (canon fit). Any item stat
 * patch is in-memory only and restored (checked); nothing under src/ is changed.
 *
 * Evidence tags: verified (static content) | sim (real core, seeded) | model (hours arithmetic from the audit)
 *                | inferred | assumed | outstanding.
 */
import {
  Any, content, fightX, bestOption, ordinaryFood, writeOut, flag, r1, r2, mean, median, hoursToLevel,
} from "./design-lib.ts";
import { makeWorld, SimClock, setLevel, levelOf } from "../sims/harness.ts";
import { applyIntent, tick } from "../src/core/worldCore.ts";
import { deriveEquipBonus } from "../src/content/equipBonus.ts";
import type { ItemId, SkillId, WorldState } from "../src/core/types.ts";

const C: Any = content;
export const RECT = { x0: 142, x1: 217, y0: 152, y1: 214 };
export const SPAWN = { x: 160, y: 163 };
const MARGIN = 25; // tiles around the rectangle that count as "adjacent to the slice"
const SEEDS = [7, 19, 43, 61, 97, 131, 151, 173];

const inRect = (o: Any): boolean => o.x >= RECT.x0 && o.x <= RECT.x1 && o.y >= RECT.y0 && o.y <= RECT.y1;
const nearRect = (o: Any): boolean => o.x >= RECT.x0 - MARGIN && o.x <= RECT.x1 + MARGIN && o.y >= RECT.y0 - MARGIN && o.y <= RECT.y1 + MARGIN;
const distSpawn = (o: Any): number => Math.round(Math.hypot(o.x - SPAWN.x, o.y - SPAWN.y));

// ---------------------------------------------------------------------------------------------
// 1. Real starting state (verified from createWorld)
// ---------------------------------------------------------------------------------------------
function startState(): Any {
  const st: WorldState = makeWorld(new SimClock(1));
  const p = st.player as Any;
  return {
    gold: p.gold, equipment: { ...p.equipment }, inventory: (p.inventory as Any[]).filter(Boolean).map((i) => `${i.item} x${i.qty}`),
    maxHp: p.maxHp, combatLevels: Object.fromEntries(["vitality", "edge", "vigour", "ward", "draw", "faith"].map((s) => [s, levelOf(p, s as SkillId)])),
    pos: p.pos, evidence: "verified (createWorld through sims/harness; the same call the client boot makes before hydratePlayer)",
  };
}

// ---------------------------------------------------------------------------------------------
// 2. Candidate enumeration (static)
// ---------------------------------------------------------------------------------------------
interface Cand {
  id: string; kind: "monster" | "boss"; level: number; hp: number; maxHit: number; speedMs: number; weakness: string[]; attackStyle: string;
  mechanics: string[]; hasAttackRange: boolean; spawnsInRect: number; spawnsNear: number; nearestFromSpawnTiles: number | null; requiresFlag: string | null;
  questsKillingIt: string[]; gearDrops: { item: string; chance: number; slot: string }[]; bountyTasks: number;
}
function enumerate(c: Any = C, extraMonsters: Record<string, Any> = {}): Cand[] {
  const objs: Any[] = c.objects;
  const ids = new Set<string>();
  for (const o of objs) if (o.kind === "monster" && o.monster && (nearRect(o) || o.monster === "quartermaster_brann")) ids.add(o.monster);
  for (const k of Object.keys(extraMonsters)) ids.add(k);
  const out: Cand[] = [];
  const bt: Any = c.bountyTasks;
  for (const id of ids) {
    const d = extraMonsters[id] ?? c.monsters[id]; if (!d) continue;
    const spawns = objs.filter((o) => o.monster === id);
    const near = spawns.filter(nearRect);
    const quests = (c.quests as Any[]).filter((q) => (q.steps ?? []).some((s: Any) => s.monster === id) && objs.some((o) => o.id === q.giver && nearRect(o))).map((q) => q.id);
    const bounty = Object.values(bt).flat().filter((t: Any) => t.monster === id).length;
    out.push({
      id, kind: d.boss ? "boss" : "monster", level: d.level, hp: d.hp, maxHit: d.maxHit, speedMs: d.speed, weakness: d.weakness ?? [], attackStyle: d.attackStyle ?? "?",
      mechanics: ((d.mechanics ?? []) as Any[]).map((m) => m.type), hasAttackRange: d.attackRange !== undefined, spawnsInRect: spawns.filter(inRect).length, spawnsNear: near.length,
      nearestFromSpawnTiles: near.length ? Math.min(...near.map(distSpawn)) : (spawns.length ? Math.min(...spawns.map(distSpawn)) : null),
      requiresFlag: spawns.find((o) => o.requiresFlag)?.requiresFlag ?? null, questsKillingIt: quests,
      gearDrops: ((d.drops ?? []) as Any[]).filter((x) => c.items[x.item]?.slot).map((x) => ({ item: x.item, chance: x.chance, slot: c.items[x.item].slot })), bountyTasks: bounty,
    });
  }
  return out.sort((a, b) => a.level - b.level);
}

// ---------------------------------------------------------------------------------------------
// 3. Sim helpers
// ---------------------------------------------------------------------------------------------
interface KitSpec { name: string; equipment: Record<string, string>; }
const K0: KitSpec = { name: "K0 dagger_1 only", equipment: { mainhand: "dagger_1" } };
/** Ordinary-route kit by level (existing ids, shop/craft only; mirrors doc 10 milestone kits at these levels). */
function kitAt(level: number): KitSpec {
  if (level < 10) return { name: "K1 spear_1+knucklestone set", equipment: { mainhand: "spear_1", armor: "armor_1", helmet: "helm_1", legs: "legs_1", boots: "boot_1" } };
  if (level < 20) return { name: "K1 spear_3+ashiron set", equipment: { mainhand: "spear_3", armor: "armor_3", helmet: "helm_3", legs: "legs_3", boots: "boot_3" } };
  return { name: "K1 spear_4+ribstone set", equipment: { mainhand: "spear_4", armor: "armor_4", helmet: "helm_4", legs: "legs_4", boots: "boot_4", offhand: "" } };
}
const clean = (e: Record<string, string>): Record<string, string> => Object.fromEntries(Object.entries(e).filter(([, v]) => v));

interface FightAgg { win: number; n: number; ttkMedianS: number | null; hpLostMean: number; deaths: number }
function agg(monster: string, level: number, equipment: Record<string, string>, opts: { levels?: Partial<Record<SkillId, number>>; food?: number; foodItem?: string; option?: number } = {}, seeds = SEEDS): FightAgg {
  let win = 0, deaths = 0; const ttk: number[] = [], lost: number[] = [];
  for (const s of seeds) {
    const spec: Any = { monster, level, equipment: clean(equipment), seed: s, mode: "kill", food: opts.food ?? 0, limitMs: 300_000 };
    if (opts.levels) spec.levels = opts.levels;
    if (opts.foodItem) spec.foodItem = opts.foodItem;
    if (opts.option !== undefined) spec.attackOption = opts.option;
    const r = fightX(spec);
    if (r.died) deaths++;
    if (r.ttkMs !== null && !r.died) { win++; ttk.push(r.ttkMs / 1000); }
    lost.push(r.damageTaken);
  }
  return { win, n: seeds.length, ttkMedianS: ttk.length ? r1(median(ttk)!) : null, hpLostMean: r1(mean(lost)), deaths };
}
/** Steady dps (immortal target) of a weapon at a level against a monster; best attack option picked per weapon. */
function dpsOf(monster: string, level: number, weapon: string, ammo?: string, seeds = [7, 19, 43]): number {
  const eq: Record<string, string> = { mainhand: weapon }; if (ammo) eq["ammo"] = ammo;
  const nOpt = ((C.items[weapon]?.wepType === "spear") ? 3 : 1);
  const opt = nOpt > 1 ? bestOption(monster, level, eq, nOpt) : 0;
  return r2(mean(seeds.map((s) => fightX({ monster, level, equipment: eq, seed: s, mode: "dps", window: 20_000, attackOption: opt }).damageDealt / 20)));
}

// ---------------------------------------------------------------------------------------------
// 4. Entry level (measured): lowest grid level at which a kit wins >= 7/8 seeds with <= 1 death, ordinary food
// ---------------------------------------------------------------------------------------------
const GRID = [1, 3, 5, 8, 10, 15, 20, 25, 30, 40, 50];
function entryLevel(monster: string): { k0: number | null; k1: number | null; basis: string } {
  const find = (useK0: boolean): number | null => {
    for (const L of GRID) {
      const kit = useK0 ? K0 : kitAt(L);
      const food = ordinaryFood(L);
      const a = agg(monster, L, kit.equipment, { food: L >= 5 ? 20 : 0, foodItem: food.id }, SEEDS.slice(0, 6));
      if (a.win >= 5 && a.deaths <= 1) return L;
    }
    return null;
  };
  return { k0: find(true), k1: find(false), basis: "sim: all combat skills = L; win >= 5/6 seeds and deaths <= 1; food (20 ordinary) only from L5; K0 = dagger_1 alone, K1 = ordinary kit by level; boss slam stepped out of (dodge off here = harsher)" };
}

// ---------------------------------------------------------------------------------------------
// 5. Weakness effect at slice level (sim, in-memory edit of one monster, restored)
// ---------------------------------------------------------------------------------------------
function weaknessEffect(): Any {
  const m = C.monsters.hill_wolf; const saved = m.weakness;
  const rows: Any[] = [];
  const measure = (w: string): number => dpsOf("hill_wolf", 1, w);
  const withW: Record<string, number> = {}, without: Record<string, number> = {};
  const ws = ["dagger_1", "sword_1", "hammer_1"];
  for (const w of ws) withW[w] = measure(w);
  m.weakness = [];
  for (const w of ws) without[w] = measure(w);
  m.weakness = saved;
  const restored = JSON.stringify(C.monsters.hill_wolf.weakness) === JSON.stringify(saved) && ws.every((w) => measure(w) === withW[w]);
  for (const w of ws) rows.push({ weapon: w, type: C.items[w].attackStyle, dpsWithWeakness: withW[w], dpsWithoutWeakness: without[w], ratio: r2(withW[w]! / Math.max(0.001, without[w]!)) });
  return { target: "hill_wolf (weak: stab) wearer L1", rows, restoredOk: restored, evidence: "sim (in-memory weakness removal, restored and re-measured identical). Code: exploits => acc x1.5, dmg x1.4 (COMBAT.weaknessAcc/weaknessDmg), no level gate; the off-style PENALTY only applies from ELITE_LEVEL 40 (worldCore.ts:190, 8010)" };
}

// ---------------------------------------------------------------------------------------------
// 6. Weapon-choice matrix at the first-hour profile (sim)
// ---------------------------------------------------------------------------------------------
const STARTERS: { id: string; ammo?: string }[] = [{ id: "hatchet_1" }, { id: "dagger_1" }, { id: "sword_1" }, { id: "spear_1" }, { id: "hammer_1" }, { id: "crude_shortbow", ammo: "arrow_knucklestone" }];
const LOW_TARGETS = ["hill_wolf", "footpad", "cutpurse", "red_deer", "bandit"];
function xpLevel(xp: number): number { let l = 1; for (let i = 1; i < C.xpForLevel.length; i++) if (C.xpForLevel[i] <= xp) l = i; return l; }
function matrix(profile: { name: string; level: number; levels?: Partial<Record<SkillId, number>>; food: number; foodItem: string }): Any {
  const rows: Any[] = [];
  for (const t of LOW_TARGETS) {
    const per: Any[] = [];
    for (const w of STARTERS) {
      const eq: Record<string, string> = { mainhand: w.id }; if (w.ammo) eq["ammo"] = w.ammo;
      const nOpt = C.items[w.id]?.wepType === "spear" ? 3 : 1;
      const opt = nOpt > 1 ? bestOption(t, profile.level, eq, nOpt) : 0;
      const a = agg(t, profile.level, eq, { ...(profile.levels ? { levels: profile.levels } : {}), food: profile.food, foodItem: profile.foodItem, option: opt });
      per.push({ weapon: w.id, win: `${a.win}/${a.n}`, winRate: r2(a.win / a.n), ttkMedianS: a.ttkMedianS, hpLostMean: a.hpLostMean, deaths: a.deaths, dps: dpsOf(t, profile.level, w.id, w.ammo) });
    }
    const ranked = per.filter((x) => x.ttkMedianS !== null && x.winRate >= 0.75).sort((a, b) => a.ttkMedianS - b.ttkMedianS);
    const best = ranked[0]?.weapon ?? null;
    const dpsVals = per.filter((x) => ["dagger_1", "sword_1", "hammer_1"].includes(x.weapon)).map((x) => x.dps);
    rows.push({ target: t, level: C.monsters[t].level, weakness: C.monsters[t].weakness, attackStyle: C.monsters[t].attackStyle, bestByTtk: best, singleTypeDpsSpread: r2(Math.max(...dpsVals) / Math.max(0.001, Math.min(...dpsVals))), per });
  }
  const winners = new Set(rows.map((r) => r.bestByTtk).filter(Boolean));
  return { profile: profile.name, wearerCombatLevel: profile.level, levelsOverride: profile.levels ?? null, rows, distinctWinners: [...winners], nDistinctWinners: winners.size };
}

// ---------------------------------------------------------------------------------------------
// 7. The wolf hunt as a chain of kills with HP carried (sim): q_rooks_wolf = kill 5 hill_wolf
// ---------------------------------------------------------------------------------------------
function chain(weapon: string, kills: number, seed: number, foodN: number, level: number, levels?: Partial<Record<SkillId, number>>): { done: boolean; died: boolean; seconds: number; hpLow: number; ate: number; maxHp: number } {
  const clock = new SimClock(seed); const state: WorldState = makeWorld(clock); const p = state.player as Any;
  for (const s of ["vitality", "edge", "vigour", "ward", "draw", "faith"] as SkillId[]) setLevel(p, s, levels?.[s] ?? level);
  p.maxHp = 10 + levelOf(p, "vitality"); p.hp = p.maxHp;
  p.equipment = { mainhand: weapon };
  const foodId = "ashfin_cooked" as ItemId;
  p.inventory = []; for (let i = 0; i < foodN; i++) p.inventory[i] = { item: foodId, qty: 1 };
  const wolves = (C.objects as Any[]).filter((o) => o.monster === "hill_wolf").sort((a, b) => distSpawn(a) - distSpawn(b));
  let killed = 0, ate = 0, hpLow = p.hp; const t0 = clock.now;
  let target = 0;
  const engage = (): boolean => {
    for (let k = 0; k < wolves.length; k++) {
      const def = wolves[(target + k) % wolves.length]!; const o = state.objects[def.id] as Any;
      if (o && o.available !== false && (o.hp ?? 1) > 0) { target = (target + k) % wolves.length; const live = o.pos ?? { x: def.x, y: def.y }; p.pos = { x: live.x + 1, y: live.y }; p.prevPos = { ...p.pos }; p.path = []; applyIntent(state, content, { type: "INTERACT", objId: def.id, path: [] }, clock.ctx()); return true; }
    }
    return false;
  };
  engage();
  let died = false;
  while (killed < kills && clock.now - t0 < 600_000 && !died) {
    clock.now += 100;
    if (p.hp < p.maxHp * 0.55) { const slot = p.inventory.findIndex((i: Any) => i?.item === foodId); if (slot >= 0) for (const e of applyIntent(state, content, { type: "EAT", slot }, clock.ctx())) if (e.type === "HEALED" && e.amount > 0) ate++; }
    for (const e of tick(state, content, clock.ctx())) {
      if (e.type === "MONSTER_KILLED") { killed++; if (killed < kills) { target++; engage(); } }
      else if (e.type === "PLAYER_DIED") died = true;
    }
    hpLow = Math.min(hpLow, p.hp);
    if (!died && killed < kills && !(state.objects[wolves[target % wolves.length]!.id] as Any)?.available === false) { /* still fighting */ }
  }
  return { done: killed >= kills, died, seconds: r1((clock.now - t0) / 1000), hpLow, ate, maxHp: p.maxHp };
}
function chainTable(): Any {
  const rows: Any[] = [];
  const postXpVig = 2800 + 5 * 18, postXpVit = 1200 + 5 * 18 * 0.33;
  const postQuest: Partial<Record<SkillId, number>> = { vigour: xpLevel(postXpVig), vitality: xpLevel(postXpVit), edge: 1, ward: 1, draw: 1, faith: 1 };
  for (const [prof, level, levels] of [["fresh L1 (11 hp)", 1, undefined], ["after quest reward (xp levels)", 1, postQuest]] as const) {
    for (const w of ["hatchet_1", "dagger_1", "sword_1", "spear_1", "hammer_1"]) for (const food of [0, 2]) {
      const rs = SEEDS.map((s) => chain(w, 5, s, food, level, levels as Any));
      rows.push({ profile: prof, weapon: w, ashfinCooked: food, completed: rs.filter((r) => r.done && !r.died).length + "/" + rs.length, deaths: rs.filter((r) => r.died).length, medianSeconds: median(rs.filter((r) => r.done).map((r) => r.seconds)), meanLowestHp: r1(mean(rs.map((r) => r.hpLow))), maxHp: rs[0]!.maxHp });
    }
  }
  return { rows, note: "5 kills of hill_wolf with HP carried between kills, no regeneration modelled beyond food (the sim does not heal otherwise), walking not modelled. `ashfin_cooked` = the 10g food sold next to the quest giver. Kill XP is not fed back into the run." };
}

// ---------------------------------------------------------------------------------------------
// 8. Rubric scoring (computed)
// ---------------------------------------------------------------------------------------------
export interface Score { exists: number; canon: number; early: number; mechanic: number; anim: number; horizontal: number; reliability: number }
export const WEIGHTS: Record<string, Record<keyof Score, number>> = {
  equal: { exists: 1, canon: 1, early: 1, mechanic: 1, anim: 1, horizontal: 1, reliability: 1 },
  firstHourFirst: { exists: 1, canon: 1, early: 2, mechanic: 1, anim: 1, horizontal: 1, reliability: 2 },
  horizontalFirst: { exists: 1, canon: 1, early: 1, mechanic: 1, anim: 0.5, horizontal: 2.5, reliability: 1 },
};
export function scoreOf(s: Score, w: Record<keyof Score, number>): number { return r2((Object.keys(s) as (keyof Score)[]).reduce((a, k) => a + s[k] * w[k], 0)); }
/** Each criterion is 0-2. Rules are in the doc; `canon` is judgement and is flagged inferred. */
export function ruleScores(c: Cand, entryK1: number | null, spreadHorizontal: number | null, reliability: number, bossFlagAndFar: boolean): Score {
  const early = entryK1 === null ? 0 : entryK1 <= 5 ? 2 : entryK1 <= 15 ? 1 : 0;
  const mechanic = c.mechanics.length ? 2 : c.weakness.length ? 1 : 0;
  const anim = c.mechanics.length ? 0 : c.hasAttackRange ? 1 : 2;
  const canon = c.questsKillingIt.length ? 2 : c.bountyTasks ? 1 : c.kind === "boss" ? 1 : 0;
  const horizontal = spreadHorizontal === null ? 0 : spreadHorizontal >= 1.5 ? 2 : spreadHorizontal >= 1.15 ? 1 : 0;
  return { exists: bossFlagAndFar ? 1 : 2, canon, early: bossFlagAndFar ? Math.max(0, early - 1) : early, mechanic, anim, horizontal, reliability };
}

// ---------------------------------------------------------------------------------------------
// 9. Named-reward candidates (existing items first); time arithmetic from the audit model
// ---------------------------------------------------------------------------------------------
const questObj = (id: string): Any => (C.quests as Any[]).find((q) => q.id === id);

/** In-memory patch of an item (stats + derived bonus), restored after fn(); returns fn result and a restore check. */
function withPatchedItem<T>(id: string, patch: Any, fn: () => T): { result: T; restoredOk: boolean } {
  const items = C.items; const eb = C.equipBonus;
  const savedItem = items[id]; const savedEb = eb[id];
  items[id] = { ...savedItem, ...patch }; eb[id] = deriveEquipBonus(items[id]);
  let result!: T;
  try { result = fn(); } finally { items[id] = savedItem; if (savedEb === undefined) delete eb[id]; else eb[id] = savedEb; }
  const restoredOk = items[id] === savedItem && eb[id] === savedEb;
  return { result, restoredOk };
}

/** Where would a Mark-blade-class weapon (one-handed, ribstone-tier) win against existing slice targets, vs the existing tier-4 weapons? */
function bladeNiche(): Any {
  const targets = ["footpad", "cutpurse", "bandit", "highwayman", "forest_bear", "mountain_lion", "town_guard", "cutthroat"];
  const lvl = 25; // Ward/Edge 20-30 band: the Smithing 30 quest tier
  const rivals = ["sword_4", "dagger_4", "spear_4", "hammer_4", "claymore_4"];
  const sword4 = C.items["sword_4"];
  // PROPOSALS (stat intent): slash, one-handed, 1700 ms (between dagger 1600 and sword 1800), acc/dmg about +10% of sword_4 per S-1 (<= +25% general band)
  const variants: Record<string, Any> = {
    "A: sword_4 +10% (slash, 1H)": { slot: "mainhand", attackStyle: "slash", wepType: "sword", speed: sword4.speed, acc: Math.round(sword4.acc * 1.1), dmg: Math.round(sword4.dmg * 1.1), equipLevel: 20, tier: 4, cat: "Weapons" },
    "B: sword_4 speed 1600 (slash, 1H, quick)": { slot: "mainhand", attackStyle: "slash", wepType: "sword", speed: 1600, acc: sword4.acc, dmg: sword4.dmg, equipLevel: 20, tier: 4, cat: "Weapons" },
  };
  const out: Any = { wearerLevel: lvl, targets, rivals: rivals.map((r) => ({ id: r, acc: C.items[r]?.acc, dmg: C.items[r]?.dmg, speed: C.items[r]?.speed, type: C.items[r]?.attackStyle })), variants: [] };
  const base: Record<string, Record<string, number>> = {};
  for (const t of targets) { base[t] = {}; for (const r of rivals) base[t]![r] = dpsOf(t, lvl, r); }
  out.rivalDps = base;
  for (const [vn, patch] of Object.entries(variants)) {
    const { result, restoredOk } = withPatchedItem("apprentice_mark_blade", patch, () => {
      const row: Record<string, number> = {}; for (const t of targets) row[t] = dpsOf(t, lvl, "apprentice_mark_blade"); return row;
    });
    const winsOver = targets.map((t) => ({ target: t, blade: result[t], bestRival: Math.max(...rivals.map((r) => base[t]![r]!)), bestRivalId: rivals.slice().sort((a, b) => base[t]![b]! - base[t]![a]!)[0], vsSword4: r2(result[t]! / base[t]!["sword_4"]!), vsBestRival: r2(result[t]! / Math.max(...rivals.map((r) => base[t]![r]!))) }));
    out.variants.push({ variant: vn, patch, restoredOk, perTarget: winsOver, targetsWonVsAllRivals: winsOver.filter((w) => w.vsBestRival >= 1).map((w) => w.target) });
  }
  return out;
}

/** Real-HP kit-level choice at the quest tier: one-handed + shield vs two-handed spear (is the horizontal axis real?). */
function shieldChoice(): Any {
  const lvl = 25; const rows: Any[] = [];
  const common = { armor: "armor_4", helmet: "helm_4", legs: "legs_4", boots: "boot_4" };
  const kits: Record<string, Record<string, string>> = {
    "spear_4 (2H, no shield)": { mainhand: "spear_4", ...common },
    "sword_4 + shield_4": { mainhand: "sword_4", offhand: "shield_4", ...common },
    "dagger_4 + shield_4": { mainhand: "dagger_4", offhand: "shield_4", ...common },
    "hammer_4 + shield_4": { mainhand: "hammer_4", offhand: "shield_4", ...common },
  };
  for (const t of ["footpad", "bandit", "highwayman", "forest_bear", "cutthroat", "marauder"]) for (const [kn, eq] of Object.entries(kits)) {
    const nOpt = eq["mainhand"] === "spear_4" ? 3 : 1;
    const opt = nOpt > 1 ? bestOption(t, lvl, eq, nOpt) : 0;
    const a = agg(t, lvl, eq, { food: 20, foodItem: ordinaryFood(lvl).id, option: opt }, SEEDS.slice(0, 6));
    rows.push({ target: t, kit: kn, win: `${a.win}/${a.n}`, ttkMedianS: a.ttkMedianS, hpLostMean: a.hpLostMean, deaths: a.deaths });
  }
  return { wearerLevel: lvl, rows, evidence: "sim: real HP, 20 ordinary food, 6 seeds" };
}

/** Time to obtain each reward candidate (model hours; floors, not player data). */
function rewardTimes(): Any {
  const markNeeded = 450; // Bounty Helm cost in Hunt Marks
  const marksPerTask = C.bountyTasks.knuckle_hills.find((t: Any) => t.monster === "hill_wolf" && t.required === 15);
  const tasks = Math.ceil(markNeeded / marksPerTask.marks);
  const wolfKillSeconds = 9 + 4 + 8; // sim TTK (dagger 9 s) + respawn/loot overhead (design-acquisition: 4 s) + travel assumed 8 s
  return {
    bountyHelm: {
      cost: `${markNeeded} Hunt Marks`, wield: "Ward 30", hillWolfTask: marksPerTask, tasksOfThisKind: tasks, killsIfOnlyThisTask: tasks * marksPerTask.required,
      killHoursIfOnlyThisTask: r2((tasks * marksPerTask.required * wolfKillSeconds) / 3600), wardHoursToL30Model: hoursToLevel("ward", 30),
      note: "model: kill seconds = 9 (sim TTK) + 4 (loot) + 8 (travel, assumed); higher-tier wolf task pays 45 marks per 35 kills, so the real path is shorter; Ward 30 is the binding step. Bounty skill unmodelled.",
    },
    markBlade: { requires: "q_hammer_and_name (Smithing 20) then q_forge_apprentice (Smithing 30, ribstone bars)", smithingToL30Model: hoursToLevel("smithing", 30), miningToL30ForRibstoneModel: hoursToLevel("mining", 30), sequentialModelHours: r2((hoursToLevel("smithing", 30) ?? 0) + (hoursToLevel("mining", 30) ?? 0)), note: "upper-bound training speed with inputs on hand (design-lib hoursToLevel); a real first session is 2x to 4x slower (assumed range, no player data)" },
    sword4Roost: { requires: "q_sq_roost: kill cutthroat (L32) and outlaw_captain (L48)", note: "entry levels are measured in `entryLevels`" },
  };
}

// ---------------------------------------------------------------------------------------------
// Self-test (negative controls)
// ---------------------------------------------------------------------------------------------
function selfTest(): boolean {
  const checks: [string, boolean][] = [];
  const s = startState();
  checks.push(["real start state: gold is 30 (code constant, validation doc section 7)", s.gold === 30]);
  checks.push(["real start state: hatchet_1 wielded, pickaxe_1 and rod_1 in the pack, no weapon", s.equipment.mainhand === "hatchet_1" && s.inventory.includes("pickaxe_1 x1") && s.inventory.includes("rod_1 x1")]);
  checks.push(["real start state: 11 max HP (vitality 1)", s.maxHp === 11]);
  // negative control 1: an injected far-away flag-gated high-level boss must score low on reach/exists
  const fake: Cand = { id: "zz_neg_boss", kind: "boss", level: 60, hp: 900, maxHit: 40, speedMs: 3000, weakness: [], attackStyle: "slash", mechanics: ["slam"], hasAttackRange: false, spawnsInRect: 0, spawnsNear: 0, nearestFromSpawnTiles: 400, requiresFlag: "zz", questsKillingIt: [], gearDrops: [], bountyTasks: 0 };
  const fs = ruleScores(fake, null, 1, 0, true);
  checks.push(["negative: unreachable flagged far boss scores early=0 and exists<=1 and reliability 0", fs.early === 0 && fs.exists <= 1 && fs.reliability === 0]);
  // negative control 2: the rubric prefers a guaranteed reward over a rare one for the same encounter
  const wolf: Cand = { ...fake, id: "zz_neg_wolf", kind: "monster", level: 5, mechanics: [], weakness: ["stab"], questsKillingIt: ["q"], requiresFlag: null };
  const a = scoreOf(ruleScores(wolf, 1, 2, 2, false), WEIGHTS["equal"]!), b = scoreOf(ruleScores(wolf, 1, 2, 0, false), WEIGHTS["equal"]!);
  checks.push(["negative: guaranteed reward outranks rare-drop reward, all else equal", a > b]);
  // negative control 3: the weakness measurement detects a real effect and the in-memory edit is restored
  const w = weaknessEffect();
  checks.push(["weakness measurement: a stab weapon gains >= 1.3x dps from the weakness at L1", w.rows.find((r: Any) => r.weapon === "dagger_1").ratio >= 1.3]);
  checks.push(["weakness measurement: negative control (the same edit on a non-weak type) shows no gain: sword within 0.9-1.1x", (() => { const r = w.rows.find((x: Any) => x.weapon === "sword_1"); return r.ratio >= 0.9 && r.ratio <= 1.1; })()]);
  checks.push(["weakness edit restored to the registry", w.restoredOk]);
  // negative control 4: patched item restored exactly; a stat-less item reads as no weapon, patched reads as a weapon
  const before = C.items["apprentice_mark_blade"];
  const { result, restoredOk } = withPatchedItem("apprentice_mark_blade", { slot: "mainhand", attackStyle: "slash", wepType: "sword", speed: 1800, acc: 15, dmg: 7, equipLevel: 20, tier: 4, cat: "Weapons" }, () => dpsOf("footpad", 25, "apprentice_mark_blade"));
  checks.push(["negative: unpatched apprentice_mark_blade has no slot (stat-less quest prop), registry restored after patch", before.slot === undefined && restoredOk && C.items["apprentice_mark_blade"].slot === undefined]);
  checks.push(["patched blade produces real damage in the core (dps > 0)", result > 0]);
  // static: all ids named by the recommendation exist, no new id introduced
  const need = ["hill_wolf", "q_rooks_wolf", "apprentice_mark_blade", "bounty_helm", "dagger_1", "sword_1", "spear_1", "hammer_1", "crude_shortbow", "ashfin_cooked", "wolf_fang", "silver_wolf_pelt", "footpad", "red_deer"];
  checks.push(["every id the recommendation names exists (no new id)", need.every((id) => C.items[id] || C.monsters[id] || questObj(id))]);
  checks.push(["no zz_neg_ id in the real registry", !JSON.stringify(Object.keys(C.items)).includes("zz_neg_") && !JSON.stringify(Object.keys(C.monsters)).includes("zz_neg_")]);
  for (const [n, ok] of checks) console.log(`${ok ? "PASS" : "FAIL"}  ${n}`);
  return checks.every(([, ok]) => ok);
}

// ---------------------------------------------------------------------------------------------
function main(): void {
  if (!selfTest()) { console.error("self-test failed"); process.exit(1); }
  if (flag("self-test")) return;
  const cands = enumerate();
  const entry: Record<string, Any> = {};
  for (const c of cands) entry[c.id] = entryLevel(c.id);
  const first = { name: "fresh L1, 11 hp, no food", level: 1, food: 0, foodItem: "ashfin_cooked" };
  const mat1 = matrix(first);
  const post = { name: "after Rook's reward (vigour/vitality levels from the quest XP)", level: 1, levels: { vigour: xpLevel(2800 + 90), vitality: xpLevel(1200 + 30), edge: 1, ward: 1, draw: 1, faith: 1 } as Partial<Record<SkillId, number>>, food: 2, foodItem: "ashfin_cooked" };
  const mat2 = matrix(post);
  // horizontal spread per candidate = single-type dps spread (dagger/sword/hammer) at the candidate's own entry level
  const spread: Record<string, number> = {};
  for (const c of cands) {
    const L = Math.max(1, Math.min(60, entry[c.id].k1 ?? 30));
    const v = ["dagger_1", "sword_1", "hammer_1"].map((w) => dpsOf(c.id, L, w));
    spread[c.id] = r2(Math.max(...v) / Math.max(0.001, Math.min(...v)));
  }
  const scored = cands.map((c) => {
    const farBoss = c.kind === "boss" && ((c.nearestFromSpawnTiles ?? 999) > 60 || c.requiresFlag !== null);
    // reliability: the reward the encounter can deliver on a first attempt. Quest-linked deterministic reward = 2; best gear drop >= 20% = 1; else 0 (rare gear / none).
    const quest = c.questsKillingIt.map(questObj).filter(Boolean);
    const detReward = quest.some((q: Any) => (q.reward?.items ?? []).length > 0);
    const best = Math.max(0, ...c.gearDrops.map((d) => d.chance));
    const reliability = detReward ? 2 : best >= 0.2 ? 1 : 0;
    const s = ruleScores(c, entry[c.id].k1, spread[c.id] ?? null, reliability, farBoss);
    return { id: c.id, kind: c.kind, level: c.level, entryK0: entry[c.id].k0, entryK1: entry[c.id].k1, spreadSingleType: spread[c.id], scores: s, totals: Object.fromEntries(Object.entries(WEIGHTS).map(([k, w]) => [k, scoreOf(s, w)])) };
  }).sort((a, b) => (b.totals["equal"] as number) - (a.totals["equal"] as number));
  const topByScheme: Record<string, string[]> = {};
  for (const k of Object.keys(WEIGHTS)) topByScheme[k] = scored.slice().sort((a, b) => (b.totals[k] as number) - (a.totals[k] as number)).slice(0, 3).map((x) => x.id);
  const out = {
    meta: { generator: "tools/design-slice-encounter.ts", seeds: SEEDS, rectangle: RECT, spawn: SPAWN, marginTiles: MARGIN, evidence: "see per-section tags; sim = real core, seeded, scripted bot (NOT human play)", scoring: "0-2 per criterion; weights in `weights`; canon fit is judgement (inferred) driven by quest/bounty linkage" },
    startState: startState(),
    candidates: cands, entryLevels: entry, weights: WEIGHTS, scored, topByScheme,
    weaknessAtSliceLevel: weaknessEffect(),
    weaponChoiceMatrix: { firstHour: mat1, afterQuestReward: mat2 },
    wolfHuntChain: chainTable(),
    namedRewardCandidates: {
      times: rewardTimes(),
      questsInSlice: (C.quests as Any[]).filter((q) => (C.objects as Any[]).some((o) => o.id === q.giver && nearRect(o))).map((q) => ({ id: q.id, giver: q.giver, items: q.reward?.items ?? [], gold: q.reward?.gold ?? 0, requiresLevel: q.requiresLevel ?? null })),
      markBladeNiche: bladeNiche(),
      shieldChoice: shieldChoice(),
    },
    outstanding: ["human playtest of the wolf hunt (no player data exists)", "whether players read the weakness marker without GD-5 UI", "combat XP feedback loop during the 5 kills is not fed back", "walking time between spawns is not modelled", "Bounty skill is unmodelled in every sim"],
  };
  writeOut("slice-encounter.json", out);
  console.log(`wrote slice-encounter.json; ${cands.length} candidates; top (equal): ${topByScheme["equal"]!.join(", ")}`);
}
main();
