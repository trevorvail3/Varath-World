/**
 * tools/design-pacing.ts  ->  docs/v2/generated/design/pacing.json
 * -----------------------------------------------------------------
 * DESIGN + SIMULATION ONLY (owner direction 2). Reviews the dead-level runs and unlock gaps (LS-01..38 already
 * proposed in docs/v2/design-bible/20-life-skills.md; this tool REVIEWS them, it does not re-propose them),
 * converts them from LEVELS to HOURS, and simulates pacing for 7 progression categories at short mobile
 * sessions (5/10/15 min) and long horizons (weeks). It does NOT finalise numeric targets: it prints measured
 * current values, candidate RANGES, justification, uncertainty and the playtest data that would settle each one.
 *
 *   npx tsx tools/design-pacing.ts              # self-test, then generate (needs design/ladder2.json for the equipment rows; ~1 min)
 *   npx tsx tools/design-pacing.ts --self-test
 *
 * Also exports a per-skill XP/hour model (`buildModel`, `hoursTo`) that tools/design-ladder2.ts imports to price
 * ease-only re-tiering of existing actions. The model mirrors tools/progression-audit.ts (craft: xp*XP_RATE*3.6e6/interval;
 * gather: xp*XP_RATE*perMin*60) with a CONSTANT gather rate (assumed 17/min, inside the 15.8-19.7 fixture range of
 * sims/baseline.rates.json), and is only ever used as a RATIO against its own baseline, scaled onto the audit's anchors.
 *
 * Evidence tags: verified | sim (real core, seeded) | model (this arithmetic) | assumed | inferred | outstanding.
 * NO PLAYER DATA EXISTS. Every hour below is an upper-bound or model figure.
 */
import { readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { Any, content, audit, readJson, writeOut, flag, r1, r2, r3, mean, median, GEN_DIR, ROOT } from "./design-lib.ts";
import { makeWorld, SimClock, setLevel } from "../sims/harness.ts";
import { applyIntent, tick } from "../src/core/worldCore.ts";

const C: Any = content;
const SKILLS = ["mining", "smithing", "forestry", "woodcraft", "hunter", "fishing", "cooking", "farming", "survivalist", "herblore", "construction", "crafting"] as const;
export const GATHER_PER_MIN = 17;
const CRAFT_CAP_MS = 9000;
const xpT: number[] = C.xpForLevel;

function parseXpRate(): Record<string, number> {
  const src = readFileSync(join(ROOT, "src/core/worldCore.ts"), "utf8");
  const blk = /const XP_RATE[^{]*\{([^}]*)\}/.exec(src)?.[1] ?? "";
  const out: Record<string, number> = {};
  for (const m of blk.matchAll(/(\w+)\s*:\s*([\d.]+)/g)) out[m[1]!] = Number(m[2]);
  return out;
}
export const XP_RATE = parseXpRate();

// ---------------------------------------------------------------------------------------------
// Per-skill XP/h model with an optional in-memory patch (ease-only re-tiering experiments)
// ---------------------------------------------------------------------------------------------
export interface Patch { actions?: Record<string, { levelReq?: number; xp?: number }>; add?: { id: string; skill: string; levelReq: number; xp: number; baseTime?: number; craft: boolean }[] }
interface Method { id: string; lvl: number; xph: number }
export function buildModel(patch: Patch = {}): Record<string, Method[]> {
  const out: Record<string, Method[]> = {};
  const push = (sk: string, m: Method): void => { (out[sk] ??= []).push(m); };
  for (const a of C.actions as Any[]) {
    if (!(a.xp > 0)) continue;
    const p = patch.actions?.[a.id];
    const lvl = p?.levelReq ?? a.levelReq, xp = p?.xp ?? a.xp;
    const rate = XP_RATE[a.skill] ?? 1;
    if (a.requires || a.requiresAny) push(a.skill, { id: a.id, lvl, xph: (xp * rate * 3_600_000) / Math.min(a.baseTime ?? 1800 + a.levelReq * 25, CRAFT_CAP_MS) });
    else push(a.skill, { id: a.id, lvl, xph: xp * rate * GATHER_PER_MIN * 60 });
  }
  for (const a of patch.add ?? []) {
    const rate = XP_RATE[a.skill] ?? 1;
    push(a.skill, { id: a.id, lvl: a.levelReq, xph: a.craft ? (a.xp * rate * 3_600_000) / Math.min(a.baseTime ?? 1800 + a.levelReq * 25, CRAFT_CAP_MS) : a.xp * rate * GATHER_PER_MIN * 60 });
  }
  const plantPatches = (C.objects as Any[]).filter((o) => o.kind === "plant_patch").length, treePatches = (C.objects as Any[]).filter((o) => o.kind === "tree_patch").length;
  for (const cr of Object.values(C.crops) as Any[]) push("farming", { id: `crop:${cr.id}`, lvl: cr.levelReq, xph: ((cr.type === "tree" ? treePatches : plantPatches) * (cr.xpPlant + cr.baseChance * cr.xpHarvest) * (XP_RATE["farming"] ?? 1)) / (cr.growthMs / 3_600_000) });
  return out;
}
/** XP per hour of the best method available at level L (null if none). */
export function xphAt(model: Record<string, Method[]>, skill: string, L: number): number | null {
  const ms = model[skill]; if (!ms) return null;
  let best = 0; for (const m of ms) if (m.lvl <= L && m.xph > best) best = m.xph;
  return best > 0 ? best : null;
}
/** Cumulative model hours to reach `target` from level 1 (null if unmodelled/unreachable). */
export function hoursTo(model: Record<string, Method[]>, skill: string, target: number): number | null {
  let h = 0;
  for (let L = 1; L < target; L++) { const x = xphAt(model, skill, L); if (x === null) return null; h += ((xpT[L + 1] ?? 0) - (xpT[L] ?? 0)) / x; }
  return h;
}
const auditHours = (skill: string, L: number): number | null => {
  const t = audit.timeToLevel.skills[skill]; if (!t?.modelled) return null;
  const pts: [number, number][] = [[1, 0], [25, t.hoursToL25], [50, t.hoursToL50], [75, t.hoursToL75], [90, t.hoursToL90], [100, t.hoursToL100]];
  if (L <= 1) return 0;
  for (let i = 1; i < pts.length; i++) { const [l0, h0] = pts[i - 1]!, [l1, h1] = pts[i]!; if (L <= l1) return h0 + ((L - l0) / (l1 - l0)) * (h1 - h0); }
  return t.hoursToL100;
};

function modelValidation(): Any {
  const base = buildModel(); const rows: Any[] = [];
  for (const sk of SKILLS) {
    const row: Any = { skill: sk };
    for (const L of [25, 50, 75, 90, 100]) { const m = hoursTo(base, sk, L), a = auditHours(sk, L); row[`L${L}`] = { model: m === null ? null : r2(m), audit: a === null ? null : r2(a), ratio: m !== null && a ? r2(m / a) : null }; }
    rows.push(row);
  }
  const ratios = rows.flatMap((r) => [r["L50"].ratio, r["L100"].ratio]).filter((x: number | null): x is number => x !== null && x > 0);
  return { rows, ratioMin: r2(Math.min(...ratios)), ratioMax: r2(Math.max(...ratios)), note: "ratio = this model / the audit anchor. The audit uses per-tool fixture rates for mining/forestry; this model uses a flat 17/min. Used only as a RATIO of scenario to baseline, scaled onto the audit anchor." };
}

// ---------------------------------------------------------------------------------------------
// Real-core calibration at the START of the game (resolves doc 25 s3.1 'bot artefact or defect?')
// ---------------------------------------------------------------------------------------------
function startCalibration(): Any {
  const out: Any = { rows: [] };
  const plans: { skill: string; want: string; obj: string; tool: string; xpSkill: string }[] = [
    { skill: "mining", want: "mining", obj: "", tool: "pickaxe_1", xpSkill: "mining" },
    { skill: "forestry", want: "woodcutting", obj: "", tool: "hatchet_1", xpSkill: "forestry" },
  ];
  const rockAction = (C.actions as Any[]).find((a) => a.id === "mine_knucklestone");
  const treeAction = (C.actions as Any[]).find((a) => a.id === "fell_ashwood");
  const nodeFor = (act: string): Any => (C.objects as Any[]).filter((o) => o.resource === act).sort((a, b) => Math.hypot(a.x - 160, a.y - 163) - Math.hypot(b.x - 160, b.y - 163))[0];
  plans[0]!.obj = nodeFor("mine_knucklestone")?.id ?? ""; plans[1]!.obj = nodeFor("fell_ashwood")?.id ?? "";
  for (const pl of plans) {
    if (!pl.obj) { out.rows.push({ skill: pl.skill, error: "no node found" }); continue; }
    const perSeed: { items: number; xp: number; restarts: number }[] = [];
    for (const seed of [7, 19, 43]) {
      const clock = new SimClock(seed); const state = makeWorld(clock); const p = state.player as Any;
      p.equipment = { mainhand: pl.tool }; p.inventory = p.inventory.map(() => null);
      const def = (C.objects as Any[]).find((o) => o.id === pl.obj)!;
      const go = (): void => { p.pos = { x: def.x + 1, y: def.y }; p.prevPos = { ...p.pos }; p.path = []; applyIntent(state, content, { type: "INTERACT", objId: pl.obj, path: [] }, clock.ctx()); };
      let items = 0, restarts = 0; const xp0 = p.skills[pl.xpSkill].xp; go();
      while (clock.now < 6 * 60_000) {
        clock.now += 16;
        for (const e of tick(state, content, clock.ctx())) if (e.type === "ITEM_GAINED") items += e.qty;
        for (let i = 1; i < p.inventory.length; i++) p.inventory[i] = null;
        if (p.activity.kind !== pl.want) { go(); restarts++; }
      }
      perSeed.push({ items, xp: p.skills[pl.xpSkill].xp - xp0, restarts });
    }
    const act = pl.skill === "mining" ? rockAction : treeAction;
    out.rows.push({ skill: pl.skill, node: pl.obj, actionXpRaw: act.xp, xpRate: XP_RATE[pl.skill], itemsPer6minMean: r1(mean(perSeed.map((x) => x.items))), itemsPerMinMean: r1(mean(perSeed.map((x) => x.items)) / 6), xpPer6minMean: r1(mean(perSeed.map((x) => x.xp))), xpPerMinMean: r1(mean(perSeed.map((x) => x.xp)) / 6), restartsMean: r1(mean(perSeed.map((x) => x.restarts))), perSeed, modelItemsPerMin: GATHER_PER_MIN, modelXpPerMin: r1(act.xp * (XP_RATE[pl.skill] ?? 1) * GATHER_PER_MIN) });
  }
  // level reached by XP: levels gained in the 6 minutes
  out.evidence = "sim (real core, 3 seeds, L1 character, nearest Knuckle Hills node, pack emptied every tick, gather restarted when the node depletes). Tests whether the first-hour bot's +19 Mining XP in 6 minutes is a defect or a bot artefact.";
  void setLevel;
  return out;
}

// ---------------------------------------------------------------------------------------------
// Dead-level runs and unlock gaps, in levels AND hours
// ---------------------------------------------------------------------------------------------
interface Skill15 { unlockLevels: number[]; proposals: { id: string; level: number; role?: string; dataOnly?: boolean; ownedBy?: string }[] }
const life: Record<string, Skill15> = readJson("docs/v2/generated/design/life-skills.json").skills;

function runsOf(levels: number[], minRun: number): { from: number; to: number; len: number }[] {
  const set = new Set(levels); const out: { from: number; to: number; len: number }[] = [];
  let start = 0;
  for (let L = 1; L <= 100; L++) {
    if (set.has(L)) { if (start && L - start >= minRun) out.push({ from: start, to: L - 1, len: L - start }); start = 0; }
    else if (!start) start = L;
  }
  if (start && 101 - start >= minRun) out.push({ from: start, to: 100, len: 101 - start });
  return out;
}
/** Diary tasks keyed to a skill level are accomplishment events the unlock audit does not count (verified: content.diaries). */
function diaryLevels(skill: string): number[] {
  const out: number[] = [];
  for (const d of Object.values(C.diaries) as Any[]) for (const t of d.tasks as Any[]) if (t.cond?.type === "skillLevel" && t.cond.skill === skill) out.push(t.cond.level);
  return out;
}
const hrs = (sk: string, L: number): number | null => auditHours(sk, L);

function deadRuns(): Any {
  const skills: Any = {}; const flat: Any[] = [];
  const allRowsOver10: Any[] = [];
  for (const sk of Object.keys(life)) {
    const s = life[sk]!;
    const uncond = s.proposals.filter((p) => p.dataOnly !== false).map((p) => p.level);
    const all = s.proposals.map((p) => p.level);
    const base = s.unlockLevels, diary = diaryLevels(sk);
    const variants: Record<string, number[]> = { now: base, nowPlusDiaryTasks: [...base, ...diary], withDataOnlyProposals: [...base, ...uncond], withAllProposals: [...base, ...all], withAllProposalsPlusDiary: [...base, ...all, ...diary] };
    const row: Any = { modelled: auditHours(sk, 50) !== null, diaryTaskLevels: [...new Set(diary)].sort((a, b) => a - b) };
    for (const [vn, lv] of Object.entries(variants)) {
      const runs = runsOf(lv, 1);
      const over10 = runs.filter((r) => r.len > 10);
      // Time inside a run = hours from the last event level to the next event level (what the player feels as 'nothing new').
      const timed = runs.map((r) => { const h = hrs(sk, r.to + 1), h0 = hrs(sk, r.from - 1); return { ...r, hoursInside: h === null || h0 === null ? null : r2(h - h0) }; });
      const maxHours = timed.reduce((m, t) => Math.max(m, t.hoursInside ?? 0), 0);
      const worst = timed.slice().sort((a, b) => (b.hoursInside ?? 0) - (a.hoursInside ?? 0))[0] ?? null;
      row[vn] = { runsOverTenLevels: over10.length, longestRunLevels: runs.reduce((m, r) => Math.max(m, r.len), 0), maxHoursBetweenEvents: r2(maxHours), worstGapByHours: worst };
      if (vn === "now") for (const t of timed.filter((x) => x.len > 10)) allRowsOver10.push({ skill: sk, ...t });
    }
    skills[sk] = row; flat.push(row);
  }
  const hoursOfRuns = allRowsOver10.map((r) => r.hoursInside).filter((x: number | null) => x !== null) as number[];
  return {
    skills, runsOverTenNow: allRowsOver10.sort((a, b) => (b.hoursInside ?? -1) - (a.hoursInside ?? -1)),
    summary: { runsOverTenNow: allRowsOver10.length, skillsAffected: new Set(allRowsOver10.map((r) => r.skill)).size, hoursInsideRuns: { min: r2(Math.min(...hoursOfRuns)), median: r2(median(hoursOfRuns)!), max: r2(Math.max(...hoursOfRuns)) } },
    evidence: "model: unlock levels and proposals from life-skills.json (verified there); hours from the audit anchors (upper-bound speed, inputs on hand); diary tasks verified from content.diaries",
  };
}

/** The standard the existing chapter uses is 'no more than 10 consecutive levels'. In hours the last levels dominate: the biggest gap by hours, per skill. */
function hourGaps(): Any {
  const rows: Any[] = [];
  for (const sk of Object.keys(life)) {
    if (auditHours(sk, 50) === null) continue;
    const s = life[sk]!;
    const variants: Record<string, number[]> = { now: s.unlockLevels, withAllProposals: [...s.unlockLevels, ...s.proposals.map((p) => p.level)], withAllProposalsPlusDiary: [...s.unlockLevels, ...s.proposals.map((p) => p.level), ...diaryLevels(sk)] };
    const row: Any = { skill: sk };
    for (const [vn, lv] of Object.entries(variants)) {
      const ev = [...new Set([1, ...lv.filter((l) => l >= 1 && l <= 100), 100])].sort((a, b) => a - b);
      let worst = { from: 0, to: 0, hours: -1 };
      for (let i = 1; i < ev.length; i++) { const h = (hrs(sk, ev[i]!) ?? 0) - (hrs(sk, ev[i - 1]!) ?? 0); if (h > worst.hours) worst = { from: ev[i - 1]!, to: ev[i]!, hours: r2(h) }; }
      row[vn] = worst;
    }
    rows.push(row);
  }
  return { rows: rows.sort((a, b) => b.withAllProposalsPlusDiary.hours - a.withAllProposalsPlusDiary.hours), note: "Largest model-hours between consecutive accomplishment events (unlocks, optionally proposals and diary tasks), L1 to L100 inclusive. In every skill the final stretch (L90+) dominates: a 10-level standard in LEVELS is not a time standard." };
}

/** Price each existing proposal in model hours-to-unlock (reads the audit anchors) and flag cross-chapter conflicts. */
function reviewProposals(): Any {
  const rows: Any[] = [];
  for (const sk of Object.keys(life)) for (const p of life[sk]!.proposals) rows.push({ id: p.id, skill: sk, level: p.level, hoursToUnlock: hrs(sk, p.level) === null ? null : r2(hrs(sk, p.level)!), dataOnly: p.dataOnly !== false, ownedBy: p.ownedBy ?? null, role: p.role ?? null });
  const byHours = rows.filter((r) => r.hoursToUnlock !== null).sort((a, b) => a.hoursToUnlock - b.hoursToUnlock);
  const review: Any[] = [
    { id: "LS-04..06 (Smithing 14/80/84: tiers 2, 7, 8)", finding: "Smithing 9-19 is 0.0-0.1 h at upper-bound speed (a few minutes of play): a 'dead run' in levels but not in time. LS-04 is low priority on pacing grounds. LS-05/06 (80/84) sit in a 4-9 h stretch and matter only if the ore/bar chain exists at that level (see ladder2: mine_voidstone 88, smelt_voidstone 88, mine_hearthite 93, smelt_hearthite 95).", tag: "model" },
    { id: "LS-04 naming", finding: "Embercite is the existing FLUX ore (smelt recipes consume 2-5 embercite_ore per bar), not a metal tier. A 'tier-2 Embercite' smelt at Smithing 14 would collide with its role. Prefer filling Smithing 9-19 with an existing-item re-tier or accept it as a minutes-long gap.", tag: "verified (actions.ts smelt recipes)" },
    { id: "LS-27..29, LS-31..33, LS-35..37 (Agility shortcuts)", finding: "Agility is unmodelled in hours (no action table); 9 of the 12 Agility proposals are access shortcuts. They fill level gaps but their time value cannot be priced; keep as low-risk data rows, rank by walking-time saved once measured.", tag: "outstanding" },
    { id: "LS-20..26 (Thieving 66-100)", finding: "Thieving is unmodelled in hours too (no action table). Seven proposals at 66/72/78/84/90/95/100 are the only content for 40 dead levels; three need engine work (LS-22, LS-26) and one is a copy fix alternative.", tag: "outstanding" },
    { id: "Time standard", finding: "Replace/augment the 10-level standard with a time standard: no more than about 1-1.5 model hours between accomplishment events through L75, and no more than ~4 hours at L90+ unless the gap carries a non-level marker (mastery star, kill-count milestone, collection-log slot). See `hourGaps`.", tag: "proposal" },
  ];
  return { rows: byHours, review };
}

// ---------------------------------------------------------------------------------------------
// Session simulation: what happens in 5/10/15 minutes at a given level (model; effective-time factor f)
// ---------------------------------------------------------------------------------------------
const F_FACTORS = [1.0, 0.6, 0.35]; // fraction of wall-clock time actually spent on the action vs the audit's upper bound (ASSUMED; no player data)
function sessionGain(skill: string, startLevel: number, minutes: number, f: number, model: Record<string, Method[]>, calib: number): { levels: number; endLevel: number; xp: number } {
  let L = startLevel, xp = xpT[startLevel]!, left = (minutes / 60) * f; let gained = 0;
  while (left > 0 && L < 100) {
    const x = (xphAt(model, skill, L) ?? 0) * calib; if (x <= 0) break;
    const need = xpT[L + 1]! - xp, t = need / x;
    if (t <= left) { left -= t; xp = xpT[L + 1]!; L++; gained++; } else { xp += left * x; left = 0; }
  }
  return { levels: gained, endLevel: L, xp: Math.round(xp - xpT[startLevel]!) };
}
function sessions(): Any {
  const base = buildModel(); const rows: Any[] = [];
  const calib: Record<string, number> = {};
  for (const sk of SKILLS) { const m = hoursTo(base, sk, 100), a = auditHours(sk, 100); calib[sk] = m && a ? m / a : 1; }
  for (const sk of ["mining", "smithing", "woodcraft", "herblore", "farming"] as const) for (const L of [5, 15, 30, 50, 70, 90]) {
    const row: Any = { skill: sk, startLevel: L };
    for (const mins of [5, 10, 15]) for (const f of F_FACTORS) { const g = sessionGain(sk, L, mins, f, base, calib[sk]!); row[`m${mins}_f${f}`] = g.levels; }
    // minutes of upper-bound time to the next level and to the next unlock event
    const next = (life[sk]?.unlockLevels ?? []).filter((l) => l > L).sort((a, b) => a - b)[0] ?? null;
    row["minutesToNextLevelUpperBound"] = r1(60 * (((xpT[L + 1]! - xpT[L]!) / ((xphAt(base, sk, L) ?? 1) * calib[sk]!))));
    row["minutesToNextUnlockUpperBound"] = next === null ? null : r1(60 * ((hrs(sk, next) ?? 0) - (hrs(sk, L) ?? 0)));
    row["nextUnlockLevel"] = next;
    rows.push(row);
  }
  return { fFactors: F_FACTORS, fMeaning: "ASSUMED fraction of session time spent on the action (walking, banking, inventory, interruptions); 1.0 = the audit's upper bound. No player data.", rows, calibrationRatio: Object.fromEntries(Object.entries(calib).map(([k, v]) => [k, r2(v)])) };
}

// ---------------------------------------------------------------------------------------------
// Boss and drop sessions
// ---------------------------------------------------------------------------------------------
function dropSessions(): Any {
  const acq: Any = readJson("docs/v2/generated/design/acquisition-times.json");
  const rows: Any[] = [];
  for (const b of acq.bossSets as Any[]) {
    const pAny = 1 - (b.gearDrops as Any[]).reduce((a, d) => a * (1 - d.p), 1);
    const kph = b.hoursEntry?.killsPerHour ?? 0, kphTop = b.hoursL100?.killsPerHour ?? 0;
    const row: Any = { boss: b.boss, level: b.level, pAnyGearPerKill: r3(pAny), killsPerHourEntry: kph, killsPerHourL100: kphTop, medianHoursFirstPieceEntry: b.hoursEntry?.firstPiece ?? null, medianHoursFullSetEntry: b.hoursEntry?.fullSetMedian ?? null, p90HoursFullSetEntry: b.hoursEntry?.fullSetP90 ?? null };
    for (const mins of [5, 10, 15]) { const k = (kph * mins) / 60; row[`killsIn${mins}min`] = r1(k); row[`pAnyGearIn${mins}min`] = r2(1 - Math.pow(1 - pAny, k)); }
    rows.push(row);
  }
  const items = (acq.items as Any[]).filter((i) => ["optional upgrade (general)", "specialist", "chase", "prestige"].includes(i.class)).map((i) => ({ id: i.id, class: i.class, fastestExpectedHours: i.fastestExpectedHours, band: i.timeBand }));
  return { bosses: rows, itemsByClass: items, evidence: "model (acquisition-times.json: kill durations sim; overheads assumed; Monte Carlo seed 20261218). Upper-bound kill rate: no travel, no contention, no mistakes." };
}

// ---------------------------------------------------------------------------------------------
// Weeks view
// ---------------------------------------------------------------------------------------------
function weeks(ladder2: Any | null): Any {
  const hpw = [3.5, 7, 14, 28]; const out: Any[] = [];
  const milestones: { name: string; hours: number | null; basis: string }[] = [
    { name: "Mining L50", hours: auditHours("mining", 50), basis: "audit anchor" },
    { name: "Smithing L75", hours: auditHours("smithing", 75), basis: "audit anchor" },
    { name: "Smithing L99 approx (L100 anchor)", hours: auditHours("smithing", 100), basis: "audit anchor" },
    { name: "Farming L100", hours: auditHours("farming", 100), basis: "audit anchor" },
    { name: "Edge L50 (wield for every W50 melee item)", hours: auditHours("edge", 50), basis: "audit anchor" },
    { name: "Vitality L99 approx", hours: auditHours("vitality", 100), basis: "audit anchor" },
  ];
  if (ladder2) { for (const k of ladder2.timeToUnlock?.milestones ?? []) milestones.push({ name: `Melee kit unlock: ${k.label}`, hours: k.hours, basis: "ladder2 model (full chain)" }); }
  for (const m of milestones) {
    if (m.hours === null) continue;
    const row: Any = { milestone: m.name, modelHours: r1(m.hours), basis: m.basis };
    for (const h of hpw) for (const f of F_FACTORS) row[`weeks_${h}h_f${f}`] = r1(m.hours / (h * f));
    out.push(row);
  }
  return { hoursPerWeekScenarios: hpw, fFactors: F_FACTORS, rows: out, note: "weeks = model hours / (play hours per week x effective-time factor f). Hours per week and f are ASSUMED scenarios (no telemetry exists); they bracket a casual mobile player (3.5 h) to a heavy one (28 h)." };
}

// ---------------------------------------------------------------------------------------------
// Category pacing table (measured, candidate range, justification, uncertainty, playtest need)
// ---------------------------------------------------------------------------------------------
function categories(ladder2: Any | null, drops: Any, dead: Any): Any {
  const baseKits = ladder2?.timeToUnlock?.milestones ?? [];
  const get = (label: string, scn: string): number | null => baseKits.find((k: Any) => k.label === label)?.scenarios?.[scn] ?? null;
  const acq: Any = readJson("docs/v2/generated/design/acquisition-times.json");
  const wyrm = (acq.items as Any[]).find((i) => i.id === "pet_ashen_wyrm");
  const skillPet = (acq.items as Any[]).find((i) => i.class === "prestige");
  const brann = drops.bosses.find((b: Any) => b.boss === "quartermaster_brann"), baron = drops.bosses.find((b: Any) => b.boss === "green_baron"), vorlag = drops.bosses.find((b: Any) => b.boss === "vorlag");
  const cal = startCalibration();
  const mining = cal.rows.find((r: Any) => r.skill === "mining");
  return {
    calibration: cal,
    rows: [
      { category: "early progression (L1-30, first sessions)", measured: [
          { v: "first quest 0.4 min, first fight won in 23 s, +594 fishing XP in 6 min (bot)", tag: "sim (docs/v2/generated/first-hour.md)" },
          { v: mining ? `mining at L1 in the real core: ${mining.itemsPerMinMean} ores/min, ${mining.xpPerMinMean} XP/min (model ${mining.modelItemsPerMin}/min, ${mining.modelXpPerMin} XP/min)` : "n/a", tag: "sim (6 min, 3 seeds)" },
          { v: `L1->L10 in a gathering skill at upper bound: ${r1(60 * (auditHours("mining", 10) ?? 0))} min mining, ${r1(60 * (auditHours("smithing", 10) ?? 0))} min smithing`, tag: "model" },
          { v: `Smithing worst dead run (L${dead.skills.smithing.now.worstGapByHours?.from ?? "?"}-${dead.skills.smithing.now.worstGapByHours?.to ?? "?"}) costs ${dead.skills.smithing.now.worstGapByHours?.hoursInside ?? "n/a"} h at upper bound; Smithing 9-19 is only minutes`, tag: "model" } ],
        candidateRange: { firstLevelUp: "<= 2 min", unlockEventEvery: "3-8 min of play per active skill through L30", firstNamedGear: "within first 30-120 min", firstBossSkirmishOptional: "after 60+ min" },
        justification: "A mobile session of 5-15 min should usually contain at least one level-up AND one visible new thing; at upper bound L1-L30 is 10-60 min per skill, so a real player (f 0.35-0.6) meets an event every ~3-8 min only if events are dense, which they are (Smithing/Mining/Woodcraft unlock levels 1-8, 20-27, 30-37).",
        uncertainty: "high: f, walking time, onboarding friction and reading time are unmeasured; the L1 calibration above shows what the core does when a bot re-targets, not what a human does", playtest: "timed first hour on a phone with a stopwatch of 'time to first thing that felt like progress'; screen-record 10 players" },
      { category: "midgame equipment (wield 30-70)", measured: [
          { v: `melee kit unlock (full chain, sequential model): W30 ${get("W30", "S0")} h, W40 ${get("W40", "S0")} h, W50 ${get("W50", "S0")} h`, tag: "model (ladder2)" },
          { v: `same under the recommended ease-only plan (R2): W50 ${get("W50", "R2")} h; deeper R4: ${get("W50", "R4")} h`, tag: "model (ladder2)" } ],
        candidateRange: { stepBetweenOrdinaryKitBands: "x1.4-x2.5 hours (never > x3)", hoursPerNewOrdinaryKitBand_f1: "2-8 h at upper bound => 6-20 real hours at f 0.35", upgradeCadence: "a meaningful ordinary upgrade every ~4-10 h of play (about every 1-2 weeks at 3.5-7 h/week)" },
        justification: "Existing doc 15 T-7 uses <= 3x; ladder2 shows the x4.3 step at W50 is mostly a Smithing 93-97 recipe gate plus Mining 93/Smithing 95 bar chain, so the cure is re-timing existing recipes rather than adding items",
        uncertainty: "medium-high: sequential-skill hours are an upper bound on training speed but ignore gathering time for materials in the base model (ladder2 adds a materials estimate)", playtest: "players building the W30 and W50 kits unaided; log hours per skill and whether they switched to buying" },
      { category: "profession milestones (skills L25/50/75/99, capes)", measured: SKILLS.filter((s) => s !== "farming").map((s) => ({ v: `${s}: L50 ${auditHours(s, 50) !== null ? r1(auditHours(s, 50)!) : "n/a"} h, L75 ${r1(auditHours(s, 75) ?? 0)} h, L100 ${r1(auditHours(s, 100) ?? 0)} h`, tag: "model (audit anchors)" })).concat([{ v: `farming: L50 ${r1(auditHours("farming", 50) ?? 0)} h, L100 ${r1(auditHours("farming", 100) ?? 0)} h (real-time growth bound, passive)`, tag: "model" }]),
        candidateRange: { L50: "0.4-1.5 h upper bound (a few sessions)", L75: "2-6 h upper bound", L99_cape: "13-26 h upper bound for active skills; Farming is deliberately longer (passive) but a second milestone path is advisable", milestoneEventGapAfterL90: "<= 4 h model between accomplishment events" },
        justification: "OSRS-inspired feel: the first 50 levels fly, the last 25 take most of the time (cumulative XP at L50 is 0.98% of L100, verified). The finding is the LAST 10 levels: 22-46% of total hours with no unlock events in several skills, so they need non-level markers rather than faster XP",
        uncertainty: "high: upper-bound speed. If real f is 0.35, a 26 h skill is ~75 real hours (about 10-20 weeks at 3.5-7 h/week)", playtest: "retention of the first 5 players to L50 in any one skill; time spent per level band" },
      { category: "ordinary boss farming (repeatable boss with ordinary-route kit)", measured: [
          { v: `Brann (entry): ${brann?.killsPerHourEntry ?? "n/a"} kills/h, P(any gear piece) per 10-min session ${brann?.pAnyGearIn10min ?? "n/a"}`, tag: "model" },
          { v: `Green Baron (entry): ${baron?.killsPerHourEntry ?? "n/a"} kills/h, P(any gear piece in 10 min) ${baron?.pAnyGearIn10min ?? "n/a"}`, tag: "model" },
          { v: `Vorlag: ${vorlag?.killsPerHourEntry ?? "n/a"} kills/h, P(any gear piece in 15 min) ${vorlag?.pAnyGearIn15min ?? "n/a"}`, tag: "model" } ],
        candidateRange: { killCycle: "30-120 s per kill incl. loot (existing 18-110 s)", sessionOutcome: "a 10-15 min session should contain 3-12 attempts and a visible reward line (coin stack always drops) on every kill", firstSignatureDropMedian: "within 1-4 sessions (1-4 h at f 0.35)", p90: "<= 5 h model (existing T-8)" },
        justification: "Existing T-8 sets p90 <= 5 h for non-chase gear; measured p90 full-set 1-6.7 h. Kill rates 20-200/h are upper bound (no travel, no contention)",
        uncertainty: "high for rate (travel, queue and mistakes), low for the drop maths (Bernoulli, verified)", playtest: "kills/hour and deaths on 3 bosses by 10 players; compare with the model" },
      { category: "optional rare gear (optional upgrade / specialist)", measured: [
          { v: "baron_longbow +39.8% max (exp 25 kills, p90 57), prophet_staff +18.5%, widow_staff +46% (magic L40), spear_9 +57%", tag: "sim+model (docs 11, 14)" },
          { v: `class counts: optional 2, specialist 16 (acquisition-times.json summary)`, tag: "verified" } ],
        candidateRange: { expectedKills: "10-60", p90Hours: "<= 5 h", mandatory: "none: the ordinary route must clear every fight except designated gear checks", deterministicBound: "optional shard route priced at p90 kills (doc 14 option A); never for pets/mounts" },
        justification: "No mandatory rare dependence (owner rule). Measured ordinary share of best >= 0.69 in every sampled cell; ladder2 re-timing lifts the ordinary share at L60-80 (spear_9 becomes craftable)",
        uncertainty: "medium", playtest: "players asked whether any item felt required; drop streak sentiment" },
      { category: "specialised best-in-slot", measured: [
          { v: "BiS by category is thin for ranged/magic (one winner per stage), richer for armour by incoming type (3-6 winners per stage)", tag: "sim (doc 11)" },
          { v: `ladder2 family-niche matrix: see ladder2.json niche and breakEven`, tag: "sim" } ],
        candidateRange: { timeToFullSpecialistKit: "6-30 model hours across 3-5 sources", distinctWinnersPerStage: ">= 2 (T-4)", nicheGain: "+10-50% in niche, -20% or worse outside (S-2)" },
        justification: "Horizontal progression needs niches that win somewhere and lose somewhere; existing spear dominance means niches must come from offhand/armour/purpose rather than the weapon family alone",
        uncertainty: "high: the sim bot dodges perfectly and never swaps gear mid-fight", playtest: "gear-swap behaviour logs; do players keep more than one weapon?" },
      { category: "pinnacle prestige (pets, mastery gear, capes)", measured: [
          { v: `Ashen Wyrm pet: ${wyrm?.fastestExpectedHours ?? "n/a"} h expected, p99 ~150 h (acquisition-times.json)`, tag: "model" },
          { v: `skill pets: ${skillPet?.fastestExpectedHours ?? "n/a"} h expected per pet (1/150,000 actions)`, tag: "model" },
          { v: "Ascendant gear +7.5%/+9.6% over best ordinary (within the +10% prestige band)", tag: "sim (doc 11)" } ],
        candidateRange: { expectedHours: "30-150 h for a chase; no gear requirement", visibility: "an account-visible log or title so a long chase has a milestone every 1-2 weeks even with no drop", bound: "an optional pity only at >= p99 to trim the extreme tail (doc 14)" },
        justification: "Prestige is a collection chase; only the extreme tail needs a bound, and only cosmetically",
        uncertainty: "high", playtest: "survey after 4+ weeks: did the chase feel rewarding or punishing?" },
    ],
  };
}

// ---------------------------------------------------------------------------------------------
function selfTest(): boolean {
  const checks: [string, boolean][] = [];
  const v = modelValidation();
  checks.push(["model reproduces the audit anchors within a factor of 3 (ratio range printed)", v.ratioMin > 0.33 && v.ratioMax < 3]);
  const base = buildModel();
  checks.push(["model: hours to level monotone in the target level", [10, 25, 50, 75, 100].map((l) => hoursTo(base, "smithing", l)!).every((h, i, a) => i === 0 || h >= a[i - 1]!)]);
  // negative control: a patch that makes the best method strictly faster must LOWER hours (direction check)
  const fast = buildModel({ actions: { smelt_hearthite: { levelReq: 1, xp: 330 * 10 } } });
  checks.push(["negative control: a 10x XP method available from L1 lowers Smithing hours", hoursTo(fast, "smithing", 60)! < hoursTo(base, "smithing", 60)!]);
  // negative control: the run finder sees an injected 14-level dead run and ignores a 3-level one
  const r = runsOf([1, 2, 3, 20, 24], 4);
  checks.push(["negative control: runsOf finds 4-19 (16) and 25-100 (76), not 21-23", r.length === 2 && r[0]!.len === 16 && r[1]!.len === 76]);
  const none = runsOf(Array.from({ length: 100 }, (_, i) => i + 1), 1);
  checks.push(["negative control: no runs when every level has an event", none.length === 0]);
  checks.push(["unmodelled skill (thieving) has no hours", auditHours("thieving", 50) === null]);
  checks.push(["session sim: more minutes never gives fewer levels", sessionGain("mining", 30, 15, 1, base, 1).levels >= sessionGain("mining", 30, 5, 1, base, 1).levels]);
  checks.push(["session sim: f=0.35 never gives more levels than f=1", sessionGain("mining", 30, 15, 0.35, base, 1).levels <= sessionGain("mining", 30, 15, 1, base, 1).levels]);
  for (const [n, ok] of checks) console.log(`${ok ? "PASS" : "FAIL"}  ${n}`);
  console.log(`      model/audit ratio range ${v.ratioMin} - ${v.ratioMax}`);
  return checks.every(([, ok]) => ok);
}

function main(): void {
  if (!selfTest()) { console.error("self-test failed"); process.exit(1); }
  if (flag("self-test")) return;
  const ladderPath = join(GEN_DIR, "design/ladder2.json");
  const ladder2: Any | null = existsSync(ladderPath) ? readJson("docs/v2/generated/design/ladder2.json") : null;
  const dead = deadRuns();
  const drops = dropSessions();
  const out = {
    meta: { generator: "tools/design-pacing.ts", evidence: "model/sim; NO PLAYER DATA EXISTS; all hours are upper-bound or model figures", assumptions: { gatherPerMin: GATHER_PER_MIN, fFactors: F_FACTORS, hoursPerWeek: [3.5, 7, 14, 28] }, ladder2Present: ladder2 !== null },
    modelValidation: modelValidation(),
    deadLevelRuns: dead,
    hourGaps: hourGaps(),
    proposalReview: reviewProposals(),
    sessions: sessions(),
    dropSessions: drops,
    weeks: weeks(ladder2),
    categories: categories(ladder2, drops, dead),
  };
  writeOut("pacing.json", out);
  console.log(`wrote pacing.json; runs over 10 now: ${dead.summary.runsOverTenNow}; ladder2 present: ${ladder2 !== null}`);
}
if (process.argv[1] && /design-pacing\.ts$/.test(process.argv[1])) main();
