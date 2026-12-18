/**
 * tools/design-acquisition.ts
 * ---------------------------
 * Acquisition-time analysis for every boss-dropped, monster-dropped or otherwise rare item:
 * expected / median / p90 / p99 KILLS (closed form, with the core's legendary-familiarity boost) and
 * HOURS (kills x a cycle time built from sim kill durations plus stated overhead assumptions).
 * Also the "full signature set" distribution (Monte Carlo, fixed seed) and deterministic component
 * alternatives using the EXISTING `marrow_shard` (no new currency). Writes
 * docs/v2/generated/design/acquisition-times.json. Needs boss-graph.json and bis-matrix.json.
 *
 *   npx tsx tools/design-acquisition.ts            # self-test, then generate (about 1-2 min)
 *   npx tsx tools/design-acquisition.ts --self-test
 *
 * EVIDENCE: drop probabilities verified (content); kill durations sim (real core); everything in
 * `assumptions` is ASSUMED and labelled; hours are model estimates, not human play. Rare-event
 * sources whose event rate is not simulated (caskets, skill pets) report EVENTS only, with an
 * hours figure only where the per-hour event rate comes from sims/baseline.rates.json.
 */
import {
  Any, content, equipment, byId, inventory, fightX, bestOption, optionCount, ordinaryFood, spawnOf, dropDistribution, readJson, writeOut, flag, r1, r2, median, mean, STAGES, ordinaryRoute,
} from "./design-lib.ts";
import { mulberry32 } from "../src/core/duelCore.ts";

// ------------------------------------------------------------------------------------------------
// Assumptions (all ASSUMED; changing one is a one-line edit and a regenerate)
// ------------------------------------------------------------------------------------------------
export const ASSUMPTIONS = {
  respawnS: 9, respawnSource: "verified: COMBAT.respawn = 9000 ms (worldCore.ts:443)",
  lootAndRepositionS: 4, lootSource: "assumed: walk to the pile, pick up, step back",
  tripOverheadS: 150, tripSource: "assumed: run to bank, restock food, return (one trip per full food load or 150 kills)",
  maxKillsPerTrip: 150, maxKillsSource: "assumed: loot/pack pressure",
  foodSlots: 20, foodSlotsSource: "same 20-item load as sims/ttk.ts",
  failurePenaltyS: 300, failureSource: "assumed: respawn, grave run, re-prep after a death",
  legendaryBoost: "verified: +5% relative per prior clear of that boss, capped +60% (worldCore.ts:8983)",
  steadyStartClears: 12, steadySource: "boost is at its cap from the 12th prior clear",
  monteCarlo: { trials: 20000, seed: 20261218 },
  gatherActionsPerHour: 1000, gatherSource: "assumed from sims/baseline.rates.json: ~15-20 successful actions per minute at tier tools (mining/forestry)",
};
type Prof = { level: number; style: string; ttkS: number; failRate: number; hpLost: number };

// ------------------------------------------------------------------------------------------------
function stdKitFor(level: number, style: string): { equip: Record<string, string>; autocast: boolean } | null {
  const bis = readJson("docs/v2/generated/design/bis-matrix.json");
  const st = bis.stages.find((s: Any) => s.level === level); if (!st) return null;
  const c = st.composite.find((x: Any) => x.style === style && x.kit === "standard-ordinary-route");
  return c ? { equip: c.equipment, autocast: style === "magic" } : null;
}
const kits = new Map<string, ReturnType<typeof stdKitFor>>();
const kit = (lvl: number, style: string): ReturnType<typeof stdKitFor> => { const k = `${lvl}|${style}`; if (!kits.has(k)) kits.set(k, stdKitFor(lvl, style)); return kits.get(k)!; };

/** Kill-cycle seconds and sustainable kills per hour for one profile (explicit formula, every term an assumption or a sim output). */
export function cycle(p: Prof, heals: number, A = ASSUMPTIONS): { cycleS: number; killsPerHour: number; killsPerTrip: number } {
  const hpPerKill = p.hpLost;
  const kpt = hpPerKill > 0 ? Math.max(1, Math.min(A.maxKillsPerTrip, Math.floor((A.foodSlots * heals) / hpPerKill))) : A.maxKillsPerTrip;
  const cycleS = p.ttkS + A.respawnS + A.lootAndRepositionS + A.tripOverheadS / kpt + p.failRate * A.failurePenaltyS;
  return { cycleS: r1(cycleS), killsPerHour: r1(3600 / cycleS), killsPerTrip: kpt };
}

/** Ordinary (non-boss) monster profile: standard melee kit at the stage covering its level; 8 seeds. */
const monProf = new Map<string, Prof | null>();
function monsterProfile(id: string): Prof | null {
  if (monProf.has(id)) return monProf.get(id)!;
  const m = content.monsters[id] as Any; if (!m || !spawnOf(id)) { monProf.set(id, null); return null; }
  const stage = (STAGES as readonly number[]).find((s) => s >= Math.max(10, m.level)) ?? 100;
  const k = kit(stage, "melee"); if (!k) { monProf.set(id, null); return null; }
  const opt = bestOption(id, stage, k.equip, optionCount(byId.get(k.equip["mainhand"]!)!), false);
  const rs = [7, 19, 43, 61, 97, 131, 151, 173].map((s0) => fightX({ monster: id, level: stage, equipment: k.equip, seed: s0, mode: "kill", dodge: !!m.boss, food: 20, foodItem: ordinaryFood(stage).id, attackOption: opt, limitMs: 8 * 60_000 }));
  const ok = rs.filter((r) => r.ttkMs !== null);
  const p: Prof | null = ok.length ? { level: stage, style: "melee", ttkS: r1(median(ok.map((r) => r.ttkMs! / 1000))!), failRate: r2(rs.filter((r) => r.died).length / rs.length), hpLost: median(rs.map((r) => r.damageTaken)) ?? 0 } : null;
  monProf.set(id, p); return p;
}

// ------------------------------------------------------------------------------------------------
// Monte Carlo (fixed seed): kills until ALL listed drops have been seen for one boss
// ------------------------------------------------------------------------------------------------
export function setDistribution(ps: { p: number; legendary: boolean }[], startClears = 0, A = ASSUMPTIONS): { expected: number; median: number; p90: number; p99: number } {
  const rng = mulberry32(A.monteCarlo.seed + ps.length * 7919); const N = A.monteCarlo.trials; const out: number[] = [];
  for (let t = 0; t < N; t++) {
    const have = new Array(ps.length).fill(false); let left = ps.length; let k = 0;
    while (left > 0 && k < 5_000_000) { const boost = Math.min(0.6, (startClears + k) * 0.05); for (let i = 0; i < ps.length; i++) if (!have[i] && rng() < Math.min(1, ps[i]!.p * (ps[i]!.legendary ? 1 + boost : 1))) { have[i] = true; left--; } k++; }
    out.push(k);
  }
  out.sort((a, b) => a - b); const q = (f: number): number => out[Math.min(N - 1, Math.floor(f * N))]!;
  return { expected: r1(mean(out)), median: q(0.5), p90: q(0.9), p99: q(0.99) };
}
/** Negative-binomial-ish: kills to collect `n` shards at per-kill chance p (Monte Carlo, fixed seed). */
export function shardKills(n: number, p: number, A = ASSUMPTIONS): { expected: number; median: number; p90: number; p99: number } {
  const rng = mulberry32(A.monteCarlo.seed + n * 31 + Math.round(p * 1e4)); const N = A.monteCarlo.trials; const out: number[] = [];
  for (let t = 0; t < N; t++) { let got = 0, k = 0; while (got < n && k < 1_000_000) { if (rng() < p) got++; k++; } out.push(k); }
  out.sort((a, b) => a - b); const q = (f: number): number => out[Math.min(N - 1, Math.floor(f * N))]!;
  return { expected: r1(mean(out)), median: q(0.5), p90: q(0.9), p99: q(0.99) };
}

// ------------------------------------------------------------------------------------------------
// Power role of each gear item, read from the BiS matrix (sim)
// ------------------------------------------------------------------------------------------------
function powerRoles(): Map<string, { wins: number; slotEncounters: number; maxGainPct: number; stages: number[]; detail: string[] }> {
  const bis = readJson("docs/v2/generated/design/bis-matrix.json");
  const out = new Map<string, { wins: number; slotEncounters: number; maxGainPct: number; stages: number[]; detail: string[] }>();
  const bump = (id: string, stage: number, gain: number, d: string): void => { const o = out.get(id) ?? { wins: 0, slotEncounters: 0, maxGainPct: 0, stages: [], detail: [] }; o.wins++; o.maxGainPct = Math.max(o.maxGainPct, gain); if (!o.stages.includes(stage)) o.stages.push(stage); if (o.detail.length < 6) o.detail.push(d); out.set(id, o); };
  for (const s of bis.stages) {
    for (const style of ["melee", "ranged", "magic"]) {
      const rows = (s.weapons[style].rows as Any[]).filter((r) => r.variant !== "bolt");
      for (const enc of s.encounters.map((e: Any) => e.id)) {
        const scored = rows.map((r) => ({ r, d: r.perEnc[enc]?.dps ?? 0 })); const bestAny = [...scored].sort((a, b) => b.d - a.d)[0]; if (!bestAny) continue;
        const bestOrd = [...scored].filter((x) => ordinaryRoute(byId.get(x.r.id)!).ok).sort((a, b) => b.d - a.d)[0];
        const gain = bestOrd ? (bestAny.d / Math.max(0.01, bestOrd.d) - 1) * 100 : 100;
        if (!ordinaryRoute(byId.get(bestAny.r.id)!).ok && gain >= 5) bump(bestAny.r.id, s.level, gain, `${style} L${s.level} vs ${enc}: +${r1(gain)}% over best ordinary`);
      }
    }
    for (const slot of Object.keys(s.armour.slots)) {
      const rows = s.armour.slots[slot].rows as Any[];
      for (const enc of s.encounters.map((e: Any) => e.id)) {
        const sc = rows.map((r) => ({ r, d: r.tankPerSec[enc]?.rate })).filter((x) => x.d !== undefined);
        const bestAny = [...sc].sort((a, b) => a.d - b.d)[0]; if (!bestAny) continue;
        const bestOrd = [...sc].filter((x) => ordinaryRoute(byId.get(x.r.id)!).ok).sort((a, b) => a.d - b.d)[0];
        const gain = bestOrd ? (bestOrd.d / Math.max(0.001, bestAny.d) - 1) * 100 : 100;
        // Armour differences below ~8% are inside the 3-seed sim noise; count them only above that.
        if (!ordinaryRoute(byId.get(bestAny.r.id)!).ok && gain >= 8) bump(bestAny.r.id, s.level, gain, `${slot} L${s.level} vs ${enc}: -${r1(gain / (1 + gain / 100))}% damage taken vs best ordinary`);
      }
    }
  }
  return out;
}

// ------------------------------------------------------------------------------------------------
function band(h: number): string { return h < 5 ? "short (<5 h)" : h < 25 ? "medium (5-25 h)" : h < 100 ? "long (25-100 h)" : "extreme (>100 h)"; }

function selfTest(): boolean {
  const checks: [string, boolean][] = [];
  const g = dropDistribution(0.04, false);
  checks.push(["geometric p=0.04: expected 25, median 17", Math.abs(g.expected - 25) < 0.6 && g.median === 17]);
  checks.push(["legendary boost lowers expected kills", dropDistribution(0.04, true).expected < g.expected]);
  const mc = setDistribution([{ p: 0.04, legendary: false }]);
  checks.push(["Monte Carlo single-item set matches closed form within 5%", Math.abs(mc.expected - 25) / 25 < 0.05]);
  checks.push(["set of 5 is slower than 1 item (negative control for coupon-collector effect)", setDistribution(Array.from({ length: 5 }, () => ({ p: 0.04, legendary: false }))).expected > g.expected * 2]);
  checks.push(["cycle(): more damage per kill means more trips and a longer cycle", cycle({ level: 60, style: "melee", ttkS: 20, failRate: 0, hpLost: 400 }, 20).cycleS > cycle({ level: 60, style: "melee", ttkS: 20, failRate: 0, hpLost: 0 }, 20).cycleS]);
  // cross-check the analytic distribution against the REAL core's rollDrops for one boss drop
  // (brann watchmans_buckler 3%: 400 real kills' worth of Bernoulli draws would just re-test the RNG; instead assert the content probability the tool reads is the one the core rolls)
  const p = (content.monsters["quartermaster_brann" as never] as Any).drops.find((d: Any) => d.item === "watchmans_buckler").chance;
  checks.push(["tool reads the same chance the core rolls (brann buckler 0.03)", p === 0.03]);
  checks.push(["live registry has no zz_ items", !equipment.some((e) => e.id.startsWith("zz_"))]);
  for (const [n, ok] of checks) console.log(`${ok ? "PASS" : "FAIL"}  ${n}`);
  return checks.every((c) => c[1]);
}

function main(): void {
  if (!selfTest()) { console.error("self-test failed"); process.exit(1); }
  if (flag("self-test")) return;
  const boss = readJson("docs/v2/generated/design/boss-graph.json");
  const bossById = new Map<string, Any>(boss.bosses.map((b: Any) => [b.id, b]));
  const roles = powerRoles();
  const rows: Any[] = [];
  for (const e of equipment) {
    const probSources = (e.acquisition.sources as Any[]).filter((s) => ["boss_drop", "monster_drop", "container_rare", "superior_unique", "outfit_drop", "skill_pet", "rare_roll"].includes(s.kind) && typeof s.chance === "number" && s.reachable !== false);
    if (!probSources.length) continue;
    const per: Any[] = [];
    for (const s of probSources) {
      const mon = content.monsters[s.ref as never] as Any;
      const tier = mon?.drops?.find((d: Any) => d.item === e.id)?.tier;
      const legendary = tier === "legendary";
      if (["boss_drop", "monster_drop"].includes(s.kind) && mon) {
        const b = bossById.get(s.ref);
        const heals = (profLevel: number): number => ordinaryFood(profLevel).heals;
        const profiles: Record<string, Any> = {};
        const mk = (name: string, p: Prof | null): void => {
          if (!p) return; const cy = cycle(p, heals(p.level));
          const first = dropDistribution(s.chance, legendary, 0), steady = dropDistribution(s.chance, legendary, ASSUMPTIONS.steadyStartClears);
          const hours = (k: number): number => r1((k * cy.cycleS) / 3600);
          profiles[name] = { profile: p, ...cy, kills: { firstEver: first, steady }, hours: { firstEver: { expected: hours(first.expected), median: hours(first.median), p90: hours(first.p90), p99: hours(first.p99) }, steady: { expected: hours(steady.expected), median: hours(steady.median), p90: hours(steady.p90), p99: hours(steady.p99) } } };
        };
        if (b) { for (const [nm, pr] of [["entry", b.entryProfile], ["l100", b.l100Profile]] as [string, Any][]) if (pr) mk(nm, { level: pr.level ?? 100, style: pr.style, ttkS: pr.ttkS, failRate: pr.failRate, hpLost: pr.hpLost ?? 0 }); }
        else mk("standard", monsterProfile(s.ref));
        per.push({ kind: s.kind, ref: s.ref, monsterLevel: mon.level, chance: s.chance, tier: tier ?? null, legendaryBoost: legendary, profiles });
      } else if (s.kind === "outfit_drop" || s.kind === "skill_pet" || s.kind === "rare_roll") {
        const kph = ASSUMPTIONS.gatherActionsPerHour; const d = dropDistribution(s.chance, false, 0, 6_000_000);
        per.push({ kind: s.kind, ref: s.ref, chance: s.chance, eventsPerHourAssumed: kph, events: d, hours: { expected: r1(d.expected / kph), median: r1(d.median / kph), p90: r1(d.p90 / kph), p99: r1(d.p99 / kph) }, note: "per successful gather/craft action; outfit pieces are separate rolls, a full set multiplies the expected time (see setMultiplier)" });
      } else { // containers, superior uniques: events only
        const d = dropDistribution(s.chance, false); per.push({ kind: s.kind, ref: s.ref, chance: s.chance, events: d, note: "events only (casket/superior event rate not simulated; outstanding)" });
      }
    }
    // fastest expected hours (entry or standard profile, firstEver) for banding
    const exp: number[] = [];
    for (const p of per) { if (p.profiles) for (const v of Object.values(p.profiles) as Any[]) exp.push(v.hours.firstEver.expected); if (p.hours) exp.push(p.hours.expected); }
    const fastest = exp.length ? Math.min(...exp) : null;
    const pr = roles.get(e.id);
    const isCompanion = e.slot === "companion", isMount = e.slot === "mount";
    let cls: string;
    if (isCompanion || isMount) cls = (fastest ?? 0) > 100 ? (e.id.startsWith("pet_") && /skill/.test(per[0]?.kind) ? "prestige" : "chase (prestige-scale)") : "chase";
    else if (pr && pr.maxGainPct >= 5) cls = pr.stages.length >= 3 && pr.wins >= 8 ? "optional upgrade (general)" : "specialist";
    else cls = "identity-only (no sim power role)";
    if (fastest !== null && fastest > 250 && !isCompanion && !isMount) cls += " + extreme time";
    const raw: Any = { id: e.id, name: e.name, slot: e.slot, cat: e.cat, ordinaryRoute: ordinaryRoute(e).ok, class: cls, fastestExpectedHours: fastest, timeBand: fastest === null ? "events only" : band(fastest), power: pr ? { wins: pr.wins, maxGainPct: r1(pr.maxGainPct), stages: pr.stages.sort((a, b) => a - b), examples: pr.detail } : null, sources: per };
    rows.push(raw);
  }
  // Full signature set per boss (every gear item with a boss_drop source), Monte Carlo
  const sets: Any[] = [];
  for (const b of boss.bosses as Any[]) {
    const m = content.monsters[b.id as never] as Any;
    const gear = (m.drops as Any[]).filter((d) => (byId.get(d.item) && !["companion", "mount", "ammo"].includes(byId.get(d.item).slot)) );
    const items = gear.map((d) => ({ p: d.chance, legendary: d.tier === "legendary" }));
    if (!items.length) continue;
    const any = setDistribution([{ p: 1 - items.reduce((a, x) => a * (1 - x.p), 1), legendary: false }]); // first gear piece (independent draws merged)
    const all = setDistribution(items);
    const cyc = (b.entryProfile ? cycle({ level: b.entryProfile.level, style: b.entryProfile.style, ttkS: b.entryProfile.ttkS, failRate: b.entryProfile.failRate, hpLost: b.entryProfile.hpLost ?? 0 }, ordinaryFood(b.entryProfile.level).heals) : null);
    const cyc100 = (b.l100Profile ? cycle({ level: 100, style: b.l100Profile.style, ttkS: b.l100Profile.ttkS, failRate: b.l100Profile.failRate, hpLost: b.l100Profile.hpLost ?? 0 }, ordinaryFood(100).heals) : null);
    const hrs = (k: number, c: Any): number | null => (c ? r1((k * c.cycleS) / 3600) : null);
    sets.push({ boss: b.id, level: b.level, gearDrops: gear.map((d) => ({ item: d.item, p: d.chance, tier: d.tier })), firstGearPieceKills: any, fullSetKills: all, hoursEntry: { cycleS: cyc?.cycleS ?? null, killsPerHour: cyc?.killsPerHour ?? null, firstPiece: hrs(any.median, cyc), fullSetMedian: hrs(all.median, cyc), fullSetP90: hrs(all.p90, cyc) }, hoursL100: { cycleS: cyc100?.cycleS ?? null, killsPerHour: cyc100?.killsPerHour ?? null, firstPiece: hrs(any.median, cyc100), fullSetMedian: hrs(all.median, cyc100), fullSetP90: hrs(all.p90, cyc100), fullSetP99: hrs(all.p99, cyc100) } });
  }
  // Deterministic alternative: existing marrow_shard (Drops, sell 200, no sink)
  const det: Any[] = [];
  for (const b of boss.bosses as Any[]) {
    const m = content.monsters[b.id as never] as Any; const sh = (m.drops as Any[]).find((d) => d.item === "marrow_shard"); if (!sh) continue;
    const base = sets.find((s) => s.boss === b.id);
    const o: Any = { boss: b.id, shardChance: sh.chance, shardsPerKillExpected: sh.chance * (((sh.min ?? 1) + (sh.max ?? 1)) / 2), options: {} };
    for (const n of [10, 25, 50]) o.options[n] = { shards: n, kills: shardKills(n, sh.chance), hoursEntryExpected: b.entryProfile && base?.hoursEntry.killsPerHour ? r1(shardKills(n, sh.chance).expected / base.hoursEntry.killsPerHour) : null, hoursL100Expected: base?.hoursL100.killsPerHour ? r1(shardKills(n, sh.chance).expected / base.hoursL100.killsPerHour) : null, sellValueOfShardsGold: n * 200 };
    det.push(o);
  }
  writeOut("acquisition-times.json", { meta: { generator: "tools/design-acquisition.ts", evidence: "drop chances verified (content); kill durations sim (real core, standard ordinary-route kit, ordinary food, dodge on, 8 seeds); hours = MODEL (assumptions below); NOT human play", assumptions: ASSUMPTIONS, bands: { short: "<5 h", medium: "5-25 h", long: "25-100 h", extreme: ">100 h" }, classRules: "pets/mounts = chase; gear with a sim win >= 5% over the best ordinary item (weapon dps) or >= 8% damage reduction (armour, sim noise floor) in >= 3 stages and >= 8 wins = optional upgrade (general), fewer = specialist, none = identity-only; thresholds are PROPOSALS" }, items: rows, bossSets: sets, deterministicShardAlternative: det, shardPity: { SHARD_PITY: 250, note: "killsSinceShard counts every monster kill; the shard is also dropped by 13 bosses at 1.5-5% (verified)" }, summary: { items: rows.length, byClass: Object.fromEntries([...new Set(rows.map((r) => r.class))].map((c) => [c, rows.filter((r) => r.class === c).length])), byBand: Object.fromEntries([...new Set(rows.map((r) => r.timeBand))].map((c) => [c, rows.filter((r) => r.timeBand === c).length])) } });
  console.log(`wrote acquisition-times.json (${rows.length} items, ${sets.length} boss sets, ${det.length} shard alternatives)`);
}
main();
void median; void inventory;
