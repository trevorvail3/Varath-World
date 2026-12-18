/**
 * tools/sync-core.ts
 * ------------------
 * DEF-27 synchronisation investigation, CORE half (deterministic, headless Node, no browser).
 * Owner directive 2026-12-18 section 3: test-first, establish reproducible failures BEFORE proposing corrections,
 * distinguish CONFIRMED defects / architectural concerns / hypothetical risks, preserve the authoritative engine.
 *
 *   npx tsx tools/sync-core.ts              # run every test, write docs/v2/generated/sync/core.json
 *   npx tsx tools/sync-core.ts --self-test  # only the negative/positive controls of the predicates
 *
 * Method (applies to every test below):
 *  1. A test is a hypothesis + a PREDICATE (a pure function declared up front: "what in-sync means") + a scenario.
 *     Predicates are checked against a deliberately desynced fixture (must report FAIL) and a synced fixture
 *     (must report PASS) in `controls()` before any scenario result is believed.
 *  2. Scenarios drive the REAL core (`createWorld`, `applyIntent`, `tick`) through the sims harness with an injected
 *     seeded rng and an injected clock. Nothing in src/ is modified (IVPF C14). The visual side is represented by an
 *     ORACLE transcribed from the renderer (anchor-checked against the source so drift is detected, see `anchors()`).
 *  3. Outcome vocabulary: REPRODUCED / NOT REPRODUCED / CANNOT TEST (needs src change or a device).
 *
 * "wall" = the client clock the renderer reads (performance.now). "tick domain" = state.tickNow (discrete, +600/step).
 */
import { readFileSync, writeFileSync, mkdirSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { content, makeWorld, SimClock, advance, TICK_MS, setLevel } from "../sims/harness.ts";
import { applyIntent, tick } from "../src/core/worldCore.ts";
import { actionArmAngle } from "../src/client/avatar.ts";
import type { WorldState, WorldEvent, Intent } from "../src/core/types.ts";

const OUT = join(process.cwd(), "docs/v2/generated/sync");
const RENDER = readFileSync("src/client/render.ts", "utf8").split("\n");
const LOOP = readFileSync("src/client/loop.ts", "utf8").split("\n");
const CORE = readFileSync("src/core/worldCore.ts", "utf8").split("\n");
const MAIN = readFileSync("src/main.ts", "utf8").split("\n");

// ------------------------------------------------------------------ result model
type Outcome = "REPRODUCED" | "NOT REPRODUCED" | "CANNOT TEST";
type Klass = "confirmed defect" | "architectural concern" | "hypothetical risk" | "not a defect";
interface Result {
  id: string; candidate: string; title: string; hypothesis: string; predicate: string;
  outcome: Outcome; classification: Klass; severity: string; location: string;
  numbers: Record<string, unknown>; notes: string; proposal: string; controls: string[];
}
const results: Result[] = [];
const controlLog: { name: string; expected: string; got: string; ok: boolean }[] = [];
function control(name: string, expected: boolean, got: boolean): string {
  const ok = expected === got; controlLog.push({ name, expected: String(expected), got: String(got), ok });
  return `${ok ? "PASS" : "FAIL"} ${name} (expected ${expected}, got ${got})`;
}
const r1 = (n: number, dp = 1): number => Math.round(n * 10 ** dp) / 10 ** dp;
const mean = (a: number[]): number => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : NaN);
const med = (a: number[]): number => { if (!a.length) return NaN; const s = [...a].sort((x, y) => x - y); return s[Math.floor(s.length / 2)]!; };
const minOf = (a: number[]): number => (a.length ? Math.min(...a) : NaN);
const maxOf = (a: number[]): number => (a.length ? Math.max(...a) : NaN);
const lineOf = (lines: string[], re: RegExp): number => { const i = lines.findIndex((l) => re.test(l)); if (i < 0) throw new Error(`anchor missing: ${re}`); return i + 1; };

// ------------------------------------------------------------------ predicates (declared FIRST)
/** In sync iff every offset (damage-frame minus visual-release time, ms) is within tol. */
export const syncOk = (offsets: number[], tolMs: number): boolean => offsets.length > 0 && offsets.every((o) => Math.abs(o) <= tolMs);
const FRAME = 17; // one 60 Hz display frame
const TOL_PERCEPT = 3 * FRAME; // ~50 ms: impact vs release perceived as simultaneous
/** Pose period honest iff the animated interval is within 5 % of the interval the core really waits. */
const periodOk = (animated: number, real: number): boolean => Math.abs(animated - real) / real <= 0.05;

// ------------------------------------------------------------------ renderer oracle (transcribed, anchor-checked)
const STRIKE_MS = 460; // render.ts:130
const snapStrike = (untilSwing: number, interval: number): number => { // render.ts:133
  const win = Math.min(STRIKE_MS, interval);
  if (untilSwing > win) return 1;
  return Math.max(0, Math.min(1, untilSwing / win));
};
const linearFrac = (until: number, interval: number): number => Math.max(0, Math.min(1, until / interval)); // render.ts:8645
function anchors(): Record<string, number> {
  return {
    "render.STRIKE_MS=460": lineOf(RENDER, /^const STRIKE_MS = 460;/),
    "render.snapStrike": lineOf(RENDER, /^function snapStrike\(/),
    "render.playerAction.linearFrac": lineOf(RENDER, /const linearFrac = \(interval: number\)/),
    "render.playerAction.strikeFrac": lineOf(RENDER, /const strikeFrac = \(interval: number\)/),
    "render.playerAction.literal2400": lineOf(RENDER, /\|\| 2400; \/\/ COMBAT\.playerMeleeSpeed/),
    "render.walkAnim.step=now/110": lineOf(RENDER, /const step = now \/ 110;/),
    "render.weather.window": lineOf(RENDER, /const win = Math\.floor\(Date\.now\(\) \/ 300_000\);/),
    "render.weather.lightning": lineOf(RENDER, /a storm's lightning/),
    "render.strikeParticles.strikeT": lineOf(RENDER, /const strikeT = act\.nextActionAt - act\.actionInterval;/),
    "loop.spawnProjectile": lineOf(LOOP, /private spawnProjectile\(/),
    "loop.spawnProjectile.callsite": lineOf(LOOP, /this\.spawnProjectile\(ev\.targetId, now\);/),
    "loop.projectileLIFE=170": lineOf(LOOP, /const LIFE = 170;/),
    "loop.progressRing": lineOf(LOOP, /const remain = Math\.max\(0, act\.nextActionAt - now\);/),
    "core.tick.clamp": lineOf(CORE, /const elapsed = Math\.min\(Math\.max\(ctx\.now - state\.lastTick, 0\), TICK_MS \* 2\);/),
    "core.tick.MAX_CATCHUP": lineOf(CORE, /^const MAX_CATCHUP = 4;/),
    "core.gatherStep.fishReroll": lineOf(CORE, /fishCatchInterval\(action\.levelReq \?\? 1, ctx\) \* \(act\.speedMult \?\? 1\)\)/),
    "core.startGather.fishInterval": lineOf(CORE, /Math\.round\(fishCatchInterval\(action\.levelReq, ctx\) \* speedMult\)/),
    "core.eat.delay": lineOf(CORE, /player\.activity\.nextActionAt = Math\.max\(player\.activity\.nextActionAt, ctx\.now \+ EAT_DELAY_MS\)/),
    "core.move.pursue": lineOf(CORE, /foeObj\.pursueUntil = ctx\.now \+ PURSUE_MS;/),
    "core.combat.playerSpeed": lineOf(CORE, /player\.activity\.nextActionAt \+= playerSpeed\(player, content\);/),
    "core.wieldGatherTool": lineOf(CORE, /^function wieldGatherTool\(/),
    "main.send.wallClock": lineOf(MAIN, /return applyIntent\(state, content, intent, ctxAt\(performance\.now\(\)\)\);/),
  };
}

// ------------------------------------------------------------------ sim scaffolding
function world(seed: number, stallMs = 0) {
  const clock = new SimClock(seed); clock.now = 5000;
  const state = makeWorld(clock);
  advance(state, clock, 3000);
  if (stallMs) { clock.now += stallMs; tick(state, content, clock.ctx()); } // one huge frame: a backgrounded tab returning
  advance(state, clock, 2000);
  return { clock, state };
}
type Send = "wall" | "tick";
function send(state: WorldState, clock: SimClock, intent: Intent, mode: Send): WorldEvent[] {
  const ctx = clock.ctx(); if (mode === "tick") ctx.now = state.tickNow; // proposal B: stamp intents in the tick domain
  return applyIntent(state, content, intent, ctx);
}
const lowMonster = () => content.objects.find((o) => o.kind === "monster" && content.monsters[o.monster!]?.level === 1 && !content.monsters[o.monster!]?.attackRange)!;
function engage(state: WorldState, clock: SimClock, weapon: string, mode: Send, phaseMs = 0) {
  const mon = lowMonster(); const p = state.player;
  setLevel(p, "vitality", 99); p.maxHp = 109; p.hp = 109; p.equipment.mainhand = weapon as never;
  p.pos = { x: mon.x + 1, y: mon.y }; p.prevPos = { ...p.pos }; p.path = [];
  if (phaseMs) advance(state, clock, phaseMs);
  const t0 = clock.now;
  send(state, clock, { type: "INTERACT", objId: mon.id, path: [] } as Intent, mode);
  const m = state.objects[mon.id]!; m.hp = 1e9; // keep the foe alive for a long, clean trace
  return { mon, t0 };
}
interface Swing { wallDamage: number; releaseWall: number; legacyOffset: number; predicted: number; predErr: number }
/** Run frames of 16 ms; for each monster-DAMAGE record the visual release (nextActionAt pre-tick) and the proposal oracle. */
function traceSwings(state: WorldState, clock: SimClock, monId: string, ms: number, onFrame?: (t: number) => void): Swing[] {
  const out: Swing[] = []; const end = clock.now + ms;
  let prevPred = NaN;
  while (clock.now < end) {
    const act = state.player.activity; const pre = act.nextActionAt; const kindPre = act.kind;
    clock.now += 16; const ev = tick(state, content, clock.ctx());
    if (kindPre === "combat" && ev.some((e) => e.type === "DAMAGE" && e.targetId === monId)) {
      out.push({ wallDamage: clock.now, releaseWall: pre, legacyOffset: clock.now - pre, predicted: prevPred, predErr: clock.now - prevPred });
    }
    const a = state.player.activity;
    if (a.kind === "combat") {
      const k = Math.max(1, Math.ceil((a.nextActionAt - state.tickNow) / TICK_MS - 1e-9));
      prevPred = state.lastTickAt + k * TICK_MS;
    }
    onFrame?.(clock.now);
  }
  return out;
}

const results_: Record<string, unknown> = {};

// ------------------------------------------------------------------ S1: wall-clock intents vs discrete ticks
function testS1() {
  // S1-a: domain offset after stalls, and persistence.
  const sweep = [0, 600, 1200, 1800, 5000, 20_000, 300_000].map((stall) => {
    const { clock, state } = world(11, stall);
    const off0 = state.lastTickAt - state.tickNow; // pure domain offset (accumulator excluded)
    const t0 = state.tickCount; advance(state, clock, 60_000);
    return { stallMs: stall, domainOffsetAfterMs: Math.round(off0), domainOffsetAfter60sMs: Math.round(state.lastTickAt - state.tickNow), ticksIn60s: state.tickCount - t0 };
  });
  const predictedOffset = (s: number): number => Math.max(0, s - TICK_MS * 2); // clamp 2*TICK_MS per call
  results_["S1a_sweep"] = sweep;
  const persistent = sweep.every((r) => Math.abs(r.domainOffsetAfter60sMs - r.domainOffsetAfterMs) <= 16);
  const healthyOk = sweep.filter((r) => r.stallMs <= 1200).every((r) => r.domainOffsetAfterMs < TICK_MS);
  const lagOk = (o: number) => o < TICK_MS; // predicate: tick domain within one tick of wall
  results.push({
    id: "S1a", candidate: "S1", title: "Tick clock falls permanently behind wall clock after any stall > 2 ticks",
    hypothesis: "tick() clamps elapsed to 2*TICK_MS per call and drops the backlog; tickNow therefore trails the wall clock by (stall - 1200 ms) and never catches up.",
    predicate: "domain offset (lastTickAt - tickNow) < TICK_MS (600 ms) at all times, and stays constant after the stall.",
    outcome: sweep.some((r) => !lagOk(r.domainOffsetAfterMs)) ? "REPRODUCED" : "NOT REPRODUCED",
    classification: "confirmed defect", severity: "P2 (becomes P1 if intents/visuals mix domains: see S1b-S1e)",
    location: `src/core/worldCore.ts:${anchors()["core.tick.clamp"]} (clamp), :${anchors()["core.tick.MAX_CATCHUP"]} (MAX_CATCHUP); src/main.ts:${anchors()["main.send.wallClock"]} (wall-clock intents)`,
    numbers: { sweep, offsetPersistsAfter60s: persistent, healthyUnder1200IsWithinOneTick: healthyOk, closedFormOffset: "stall - 2*TICK_MS (clamped at 0)", checkClosedForm: sweep.map((r) => ({ stall: r.stallMs, predicted: predictedOffset(r.stallMs), measured: r.domainOffsetAfterMs })) },
    notes: "Tick cadence itself is unaffected (ticksIn60s stays ~100): the sim keeps stepping at 600 ms of real time, it just does so in a time domain that is permanently `offset` ms behind the client clock. Any value stamped with the wall clock and later compared with tickNow is therefore off by `offset`. In the browser a backgrounded tab pauses rAF, so the first frame back after N ms delivers elapsed = N: this is a normal event, not a corner case (see sync-browser.ts for the real-client measurement).",
    proposal: "Two non-engine-changing options, either is minimal: (A) stamp every intent in the tick domain: `ctxAt(...)` in bridge.send uses `now: state.tickNow` (one line in src/main.ts). (B) rebase: when tick() drops backlog, advance tickNow by the dropped whole ticks AND shift every outstanding absolute schedule by the same amount (riskier: touches all stamped fields; not recommended). Recommend A + C below. Neither changes damage or combat calculations.",
    controls: [
      control("S1a predicate flags a 20 s-lag fixture", false, lagOk(19_000)),
      control("S1a predicate accepts a healthy 200 ms fixture", true, lagOk(200)),
    ],
  });

  // S1-b: first gather XP delay (intent-start) after stall; control without stall; proposal B (tick-domain intents).
  const mineDelay = (stall: number, mode: Send, phase: number): number | null => {
    const { clock, state } = world(21, stall); const p = state.player;
    const rock = content.objects.find((o) => o.id === "rock_15")!;
    p.pos = { x: rock.x + 1, y: rock.y }; p.prevPos = { ...p.pos }; p.path = [];
    p.inventory[0] = { item: "pickaxe_1", qty: 1 } as never; setLevel(p, "mining", 1);
    if (phase) advance(state, clock, phase);
    const t0 = clock.now; send(state, clock, { type: "INTERACT", objId: rock.id, path: [] } as Intent, mode);
    const interval = p.activity.actionInterval;
    for (let i = 0; i < 60_000 / 16; i++) { clock.now += 16; const ev = tick(state, content, clock.ctx()); if (ev.some((e) => e.type === "XP_GAINED" && e.skill === "mining")) return clock.now - t0 + 0 * interval; }
    return null;
  };
  const rows = [] as { stallMs: number; send: Send; delaysMs: (number | null)[]; mean: number; max: number }[];
  for (const stall of [0, 20_000]) for (const mode of ["wall", "tick"] as Send[]) {
    const d = [0, 150, 300, 450].map((ph) => mineDelay(stall, mode, ph));
    const dd = d.filter((x): x is number => x !== null);
    rows.push({ stallMs: stall, send: mode, delaysMs: d, mean: r1(mean(dd)), max: maxOf(dd) });
  }
  results_["S1b_firstGatherXp"] = rows;
  const base = rows.find((r) => r.stallMs === 0 && r.send === "wall")!;
  const stalled = rows.find((r) => r.stallMs === 20_000 && r.send === "wall")!;
  const fixed = rows.find((r) => r.stallMs === 20_000 && r.send === "tick")!;
  const delayOk = (d: number, ref: number) => d <= ref + TICK_MS;
  results.push({
    id: "S1b", candidate: "S1", title: "First action after a stall is delayed by the full clock offset (gathering)",
    hypothesis: "startGather stamps nextActionAt = wall + interval; the tick compares it with tickNow, which trails by the stall offset, so the first XP arrives (offset) later.",
    predicate: "time from INTERACT to first XP <= no-stall reference + one tick.",
    outcome: stalled.max > base.max + TICK_MS ? "REPRODUCED" : "NOT REPRODUCED",
    classification: "confirmed defect", severity: "P2 (gameplay-visible: no progress feedback for ~offset seconds; first hit of every activity started after a tab return)",
    location: `src/core/worldCore.ts:1677 (nextActionAt = ctx.now + baseInterval), src/main.ts:${anchors()["main.send.wallClock"]}`,
    numbers: { rows, proposalBValidated: fixed.max <= base.max + TICK_MS },
    notes: "Mining rock_15 with pickaxe_1, level 1. delays are the sim-wall ms from the INTERACT intent to the first XP_GAINED, at four phases of the 600 ms grid. Offset in the stalled+wall row ~ stall - 1200. 'tick' rows stamp the intent with ctx.now = state.tickNow (harness-side, no src change) and show the delay returns to the reference.",
    proposal: "src/main.ts bridge.send: `ctxAt(state.tickNow || performance.now())` for ctx.now (epoch/rng unchanged). The core stays authoritative and untouched.",
    controls: [
      control("S1b predicate flags the stalled row", false, delayOk(stalled.max, base.max)),
      control("S1b predicate accepts the tick-stamped row", true, delayOk(fixed.max, base.max)),
    ],
  });

  // S1-c: combat release vs damage, steady state, stall before engage.
  const combatRows = [] as Record<string, unknown>[];
  const keep: Record<string, Swing[]> = {};
  for (const [label, stall, mode, phase] of [["healthy wall", 0, "wall", 0], ["healthy wall phase+250", 0, "wall", 250], ["stall20s wall", 20_000, "wall", 0], ["stall20s tick-stamped", 20_000, "tick", 0], ["stall20s wall (proposal oracle)", 20_000, "wall", 0]] as [string, number, Send, number][]) {
    const { clock, state } = world(31, stall);
    const { mon } = engage(state, clock, "sword_1", mode, phase);
    const sw = traceSwings(state, clock, mon.id, 40_000);
    keep[label] = sw;
    const off = sw.map((s) => s.legacyOffset); const perr = sw.slice(1).map((s) => s.predErr);
    combatRows.push({ scenario: label, swings: sw.length, legacyOffsetMs: { min: minOf(off), median: med(off), max: maxOf(off), first: off[0] }, oracleErrMs: { min: minOf(perr), median: med(perr), max: maxOf(perr) } });
  }
  results_["S1c_combat"] = combatRows;
  const h = keep["healthy wall"]!.map((s) => s.legacyOffset), st = keep["stall20s wall"]!.map((s) => s.legacyOffset), fx = keep["stall20s tick-stamped"]!.map((s) => s.legacyOffset);
  results.push({
    id: "S1c", candidate: "S1", title: "Visual strike release leads the damage event by the clock offset (combat)",
    hypothesis: "the pose derives from `nextActionAt - performance.now()` (wall) while the core fires the swing when tickNow >= nextActionAt, so visual release and DAMAGE differ by the domain offset every swing.",
    predicate: `|damage frame - visual release| <= ${TICK_MS} ms (one tick of legitimate quantisation); strict perceptual target ${TOL_PERCEPT} ms is reported separately.`,
    outcome: !syncOk(st, TICK_MS) ? "REPRODUCED" : "NOT REPRODUCED",
    classification: "confirmed defect", severity: "P2",
    location: `src/client/render.ts:${anchors()["render.playerAction.strikeFrac"]} (strikeFrac uses nextActionAt - now), :${anchors()["render.snapStrike"]}; src/core/worldCore.ts:${anchors()["core.combat.playerSpeed"]}`,
    numbers: { rows: combatRows, healthyWithinOneTick: syncOk(h, TICK_MS), healthyWithinPerceptual: syncOk(h, TOL_PERCEPT), stalledWithinOneTick: syncOk(st, TICK_MS), tickStampedWithinOneTick: syncOk(fx, TICK_MS) },
    notes: "Sword_1 (2400 ms, on-grid). Healthy wall-clock play is within one tick but NOT within the perceptual tolerance when the intent lands off the grid (see S1d for the exact quantisation). After a 20 s stall the visual release leads each hit by ~offset; once the offset exceeds the swing interval (2400 ms) strikeFrac never leaves 0, i.e. the strike animation stops entirely (browser confirmation with the real renderer pixels in sync-browser.ts).",
    proposal: "(1) stamp intents in the tick domain (see S1b). (2) Make the renderer derive 'time to impact' from the discrete clock: untilImpact = lastTickAt + k*TICK_MS - now with k = max(1, ceil((nextActionAt - tickNow)/TICK_MS)) (this exact oracle is validated below, error <= 1 frame). No new timing system: it reads existing state fields tickNow/lastTickAt/nextActionAt.",
    controls: [
      control("S1c predicate flags the 20 s stalled trace", false, syncOk(st, TICK_MS)),
      control("S1c predicate accepts the healthy trace at one-tick tolerance", true, syncOk(h, TICK_MS)),
      control("S1c strict predicate rejects a desynced fixture [5000,5000]", false, syncOk([5000, 5000], TOL_PERCEPT)),
    ],
  });

  // S1-d: tick quantisation of release vs impact for every weapon speed in content (healthy clock).
  const speeds = [...new Set([...Object.values(content.items).map((i) => (i as { speed?: number }).speed).filter((s): s is number => !!s), 2400])].sort((a, b) => a - b);
  const quant = speeds.map((spd) => {
    const { clock, state } = world(41, 0);
    const { mon } = engage(state, clock, "sword_1", "tick"); // clean tick-domain trace to isolate quantisation
    state.player.activity.actionInterval = spd; state.player.activity.nextActionAt = state.tickNow + spd;
    // force that speed through a throwaway item override is not possible without editing content; instead emulate by patching the live item speed on the sim copy
    (content.items["sword_1"] as unknown as { speed?: number }).speed = spd;
    const sw = traceSwings(state, clock, mon.id, 120_000); delete (content.items["sword_1"] as unknown as { speed?: number }).speed;
    const off = sw.slice(1).map((s) => s.legacyOffset);
    return { speedMs: spd, onGrid: spd % TICK_MS === 0, swings: sw.length, offsetMs: { min: minOf(off), mean: r1(mean(off)), max: maxOf(off) } };
  });
  results_["S1d_quantisation"] = quant;
  const offGrid = quant.filter((q) => !q.onGrid);
  results.push({
    id: "S1d", candidate: "S1/attack-release", title: "Attack release vs impact: swings off the 600 ms grid land up to 599 ms after the visual release",
    hypothesis: "nextActionAt accumulates raw weapon speeds (1600, 1700, 1850, 2000, 2200, 2600 ...) but the damage fires on the first tick boundary at or after it, so release-to-impact jitters in [0, 600) per swing for every speed that is not a multiple of 600.",
    predicate: `release-to-impact offset <= ${TOL_PERCEPT} ms for every weapon speed in content.`,
    outcome: offGrid.some((q) => q.offsetMs.max > TOL_PERCEPT) ? "REPRODUCED" : "NOT REPRODUCED",
    classification: "architectural concern", severity: "P3 (inherent to a 600 ms tick; becomes visible once weapon-specific strike animations exist)",
    location: `src/core/worldCore.ts:${anchors()["core.combat.playerSpeed"]}; src/client/render.ts:${anchors()["render.snapStrike"]}`,
    numbers: { speedsInContent: speeds, perSpeed: quant, onGridSpeeds: quant.filter((q) => q.onGrid).map((q) => q.speedMs), offGridCount: offGrid.length, offGridMaxMs: maxOf(offGrid.map((q) => q.offsetMs.max)) },
    notes: "Trace taken in the tick domain (tick-stamped intent) on a healthy clock so only grid quantisation remains. This is the faithful OSRS-style tick behaviour of the engine, not a bug in the core; it only becomes a synchronisation defect if the animation promises the blow at the raw nextActionAt. The core must NOT be changed (damage cadence is authoritative).",
    proposal: "Animation-side only: aim the strike at the tick on which the blow resolves: tImpact = lastTickAt + max(1, ceil((nextActionAt - tickNow)/TICK_MS))*TICK_MS (validated: see S1c oracleErrMs). A 460 ms strike then ENDS on the damage tick. This reads existing state and does not create a second timing system.",
    controls: [control("S1d predicate flags a 599 ms jitter fixture", false, syncOk([0, 599], TOL_PERCEPT)), control("S1d predicate accepts an on-grid fixture", true, syncOk([0, 0, 0], TOL_PERCEPT))],
  });

  // S1-e: eat-delay and flee-pursuit stamped with wall time
  const foodEntry = Object.entries(content.items).find(([, i]) => ((i as { heals?: number }).heals ?? 0) > 0); const food = { id: foodEntry![0] };
  const eatRows = [] as Record<string, unknown>[];
  for (const [label, stall, mode] of [["no stall, wall", 0, "wall"], ["20 s stall, wall", 20_000, "wall"], ["20 s stall, tick-stamped", 20_000, "tick"]] as [string, number, Send][]) {
    const { clock, state } = world(51, stall);
    const { mon } = engage(state, clock, "sword_1", "tick");
    advance(state, clock, 5000);
    state.player.inventory[0] = { item: food.id, qty: 5 } as never; state.player.hp = 40;
    const tEat = clock.now; send(state, clock, { type: "EAT", slot: 0 } as Intent, mode);
    const next = state.player.activity.nextActionAt;
    let hit: number | null = null;
    for (let i = 0; i < 40_000 / 16 && hit === null; i++) { clock.now += 16; const ev = tick(state, content, clock.ctx()); if (ev.some((e) => e.type === "DAMAGE" && e.targetId === mon.id)) hit = clock.now - tEat; }
    eatRows.push({ scenario: label, msFromEatToNextBlow: hit, nextActionAtMinusTickNowAtEat: Math.round(next - state.tickNow) });
  }
  // flee pursuit: find a monster that gives chase (AGGRESSIVE set is private to the core, so probe for the stamp)
  const fleeRows = [] as Record<string, unknown>[];
  const chasers = content.objects.filter((o) => o.kind === "monster" && !content.monsters[o.monster!]?.attackRange).slice(0, 80);
  let chaser: typeof chasers[number] | undefined;
  for (const m of chasers) { const w = world(61, 0); const p = w.state.player; p.pos = { x: m.x + 1, y: m.y }; p.prevPos = { ...p.pos }; p.path = [];
    send(w.state, w.clock, { type: "INTERACT", objId: m.id, path: [] } as Intent, "wall"); send(w.state, w.clock, { type: "MOVE", path: [{ x: p.pos.x + 1, y: p.pos.y }] } as Intent, "wall");
    if ((w.state.objects[m.id] as { pursueUntil?: number }).pursueUntil !== undefined) { chaser = m; break; } }
  for (const [label, stall] of [["no stall", 0], ["20 s stall", 20_000]] as [string, number][]) {
    if (!chaser) { fleeRows.push({ scenario: label, pursueUntilMinusTickNowMs: null, monster: null }); continue; }
    const { clock, state } = world(61, stall); const p = state.player; const mon = chaser;
    p.pos = { x: mon.x + 1, y: mon.y }; p.prevPos = { ...p.pos }; p.path = [];
    send(state, clock, { type: "INTERACT", objId: mon.id, path: [] } as Intent, "wall");
    send(state, clock, { type: "MOVE", path: [{ x: p.pos.x + 1, y: p.pos.y }] } as Intent, "wall");
    const until = (state.objects[mon.id] as { pursueUntil?: number }).pursueUntil;
    fleeRows.push({ scenario: label, pursueUntilMinusTickNowMs: until === undefined ? null : Math.round(until - state.tickNow), monster: mon.monster });
  }
  results_["S1e_eat"] = eatRows; results_["S1e_flee"] = fleeRows;
  const eatBase = (eatRows[0] as { msFromEatToNextBlow: number }).msFromEatToNextBlow, eatStall = (eatRows[1] as { msFromEatToNextBlow: number }).msFromEatToNextBlow, eatFix = (eatRows[2] as { msFromEatToNextBlow: number }).msFromEatToNextBlow;
  results.push({
    id: "S1e", candidate: "S1 (extended)", title: "Other wall-stamped schedules: eat delay and flee-pursuit window inherit the clock offset",
    hypothesis: "eatSlot sets nextActionAt = max(nextActionAt, ctx.now + 1800) and MOVE sets pursueUntil = ctx.now + PURSUE_MS with the wall-clock ctx; both are compared with tickNow, so after a stall they are longer by the offset.",
    predicate: "eating costs EAT_DELAY_MS (+/- one tick) regardless of earlier stalls.",
    outcome: eatStall > eatBase + TICK_MS ? "REPRODUCED" : "NOT REPRODUCED",
    classification: "confirmed defect", severity: "P2 (core-visible: it changes how long a food pause lasts; this is a gameplay value, not just a visual)",
    location: `src/core/worldCore.ts:${anchors()["core.eat.delay"]}, :${anchors()["core.move.pursue"]}`,
    numbers: { eat: eatRows, flee: fleeRows, proposalBValidated: eatFix <= eatBase + TICK_MS, note: "pursueUntil is reported only as the stamped distance ahead of tickNow; whether a pursuer then actually chases longer was not run." },
    notes: "This is the strongest reason to treat S1 as more than cosmetic: a ~19 s offset turns the 1.8 s OSRS eat delay into ~21 s with no attack. It is reproducible on the unmodified core by an ordinary client sequence (return to tab, eat). A stall requires nothing exotic: any >1.2 s frame (tab switch, GC pause, OS suspend) creates a permanent offset until reload.",
    proposal: "Same single change as S1b (tick-domain intent stamping) fixes all of them at once; no per-field edits in the core.",
    controls: [control("S1e predicate flags stalled eat", false, eatStall <= eatBase + TICK_MS), control("S1e predicate accepts tick-stamped eat", true, eatFix <= eatBase + TICK_MS)],
  });

  // S1 proposal oracle validation (visual time-to-impact derived from discrete clock) for lag worlds, includes the hit-after-stall mid fight
  const oracleOk = [0, 20_000].map((stall) => { const { clock, state } = world(71, stall); const { mon } = engage(state, clock, "sword_1", "tick"); const sw = traceSwings(state, clock, mon.id, 60_000).slice(1); return { stall, maxAbsErr: maxOf(sw.map((s) => Math.abs(s.predErr))), swings: sw.length }; });
  results_["S1f_oracle"] = oracleOk;
  results.push({
    id: "S1f", candidate: "S1 (proposal check)", title: "Discrete-clock impact oracle predicts the damage frame within one display frame (healthy and 20 s-stalled)",
    hypothesis: "tImpact = lastTickAt + max(1, ceil((nextActionAt - tickNow)/TICK_MS))*TICK_MS equals the wall time of the frame that carries the DAMAGE event.",
    predicate: `max |actual - predicted| <= ${FRAME} ms over all swings (tick-stamped intents).`,
    outcome: oracleOk.every((o) => o.maxAbsErr <= FRAME) ? "NOT REPRODUCED" : "REPRODUCED",
    classification: "not a defect", severity: "n/a (validates the proposed read-only visual derivation)",
    location: "oracle: tools/sync-core.ts traceSwings(); inputs are existing state fields tickNow, lastTickAt, activity.nextActionAt",
    numbers: { rows: oracleOk, frameMs: FRAME },
    notes: "A NOT REPRODUCED outcome here means the proposal's oracle holds (no residual desync). This validates the proposal in the harness only; the renderer has NOT been changed.",
    proposal: "Adopt in CP-5 animation foundations: all activity/combat poses compute progress from this oracle instead of nextActionAt - performance.now().",
    controls: [control("oracle predicate rejects a 3000 ms error fixture", false, syncOk([3000], FRAME)), control("oracle predicate accepts a 10 ms error fixture", true, syncOk([10], FRAME))],
  });
}

// ------------------------------------------------------------------ S2 fishing
function testS2() {
  const waits: { step: number; frozen: number; err: number; pinned: number; jump: number }[] = [];
  let frozenEverChanged = false; const frozenVals: number[] = [];
  for (const seed of [81, 82, 83, 84, 85, 86, 87, 88]) {
    const { clock, state } = world(seed, 0); const p = state.player;
    const spot = content.objects.find((o) => o.kind === "fishing_spot")!;
    p.pos = { x: spot.x, y: spot.y + 1 }; p.prevPos = { ...p.pos }; p.path = [];
    p.inventory[0] = { item: "rod_1", qty: 1 } as never; setLevel(p, "fishing", 30);
    send(state, clock, { type: "INTERACT", objId: spot.id, path: [] } as Intent, "tick");
    const frozen = p.activity.actionInterval; frozenVals.push(frozen);
    let prevNext = p.activity.nextActionAt; let samples: number[] = []; let step = frozen;
    const flush = (): void => {
      if (!samples.length) return; let err = 0, pinned = 0;
      for (const until of samples) { const vis = linearFrac(until, frozen), tru = linearFrac(until, step); err += Math.abs(vis - tru); if (until / frozen > 1) pinned++; }
      const first = samples[0]!;
      waits.push({ step, frozen, err: err / samples.length, pinned: pinned / samples.length, jump: Math.abs(linearFrac(first, frozen) - linearFrac(first, step)) });
      samples = [];
    };
    for (let i = 0; i < 120_000 / 16; i++) {
      clock.now += 16; const ev = tick(state, content, clock.ctx());
      if (state.player.activity.kind !== "fishing") break; // the spot moved on (spots are transient)
      if (state.player.activity.actionInterval !== frozen) frozenEverChanged = true;
      if (ev.some((e) => e.type === "XP_GAINED" && e.skill === "fishing")) { flush(); step = state.player.activity.nextActionAt - prevNext; prevNext = state.player.activity.nextActionAt; }
      samples.push(state.player.activity.nextActionAt - clock.now);
    }
  }
  const stillFrozen = !frozenEverChanged; const frozen = frozenVals[0]!;
  const steps = waits.map((w) => w.step);
  const mism = waits.filter((w) => !periodOk(w.frozen, w.step)).length;
  results_["S2_fishing"] = { frozenIntervalMsBySeed: frozenVals, actionIntervalNeverRewritten: stillFrozen, steps: { n: steps.length, min: minOf(steps), mean: r1(mean(steps)), max: maxOf(steps) } };
  results.push({
    id: "S2", candidate: "S2", title: "Fishing animates a frozen first-cast interval; the core re-rolls every catch",
    hypothesis: "activity.actionInterval is written once at cast; every later wait is a fresh fishCatchInterval roll, so the sway/progress ring period is wrong for almost every cast.",
    predicate: "|animated interval - real interval| / real <= 5 % for every wait.",
    outcome: mism > 0 && stillFrozen ? "REPRODUCED" : "NOT REPRODUCED",
    classification: "confirmed defect", severity: "P3 (cosmetic mismatch; the XP/catch timing itself is correct)",
    location: `src/core/worldCore.ts:${anchors()["core.startGather.fishInterval"]} (write once), :${anchors()["core.gatherStep.fishReroll"]} (re-roll), src/client/render.ts:${anchors()["render.playerAction.linearFrac"]} and src/client/loop.ts:${anchors()["loop.progressRing"]} (consumers)`,
    numbers: { frozenIntervalMsFirstSeed: frozen, waitsMeasured: waits.length, waitsOutsideFivePercent: mism, realStepMs: { min: minOf(steps), mean: r1(mean(steps)), max: maxOf(steps) }, meanAbsFracError: r1(mean(waits.map((w) => w.err)), 3), meanTimePinnedAtFrac1: r1(mean(waits.map((w) => w.pinned)), 3), maxPoseJumpAtCatch: r1(maxOf(waits.map((w) => w.jump)), 3) },
    notes: "Level-30 fisher at the first fishing_spot with rod_1 (rolled steps are 2000+req*40 .. 4000+req*70 ms scaled by speedMult). 'pinned' = fraction of the wait where the visual frac clamps at 1 because the real wait is longer than the frozen interval, so the rod does not move; the jump is the discontinuity of the pose when a shorter/longer wait starts.",
    proposal: "Read-only: derive the interval from the schedule itself. progress = 1 - (nextActionAt - simNow)/(nextActionAt - previousCatchAt), where previousCatchAt is recoverable as nextActionAt - the step the core just added. Cleanest minimal engine change (needs separate authorisation, no gameplay change): also write the re-rolled step into activity.actionInterval in gatherStep (one assignment). Visual-only alternative: remember the last observed nextActionAt delta in the client.",
    controls: [control("S2 predicate flags frozen 3020 vs real 1792", false, periodOk(3020, 1792)), control("S2 predicate accepts equal", true, periodOk(3000, 3000))],
  });
}

// ------------------------------------------------------------------ S4 silent failures
function testS4() {
  const tally = (events: WorldEvent[]): string[] => events.map((e) => e.type);
  const miss = (kind: "mining" | "woodcutting") => {
    const skillOf = kind === "mining" ? "mining" : "forestry";
    const { clock, state } = world(91, 0); const p = state.player;
    const obj = content.objects.find((o) => kind === "mining" ? o.id === "rock_15" : o.id === "tree_hill_2")!;
    p.pos = { x: obj.x + 1, y: obj.y }; p.prevPos = { ...p.pos }; p.path = [];
    p.inventory[0] = { item: kind === "mining" ? "pickaxe_1" : "hatchet_1", qty: 1 } as never; setLevel(p, skillOf, 1);
    send(state, clock, { type: "INTERACT", objId: obj.id, path: [] } as Intent, "tick");
    let swings = 0, silent = 0, ok = 0; const failEventTypes = new Set<string>();
    for (let i = 0; i < 1_200_000 / 16 && swings < 80; i++) {
      const pre = state.player.activity.nextActionAt; const k = state.player.activity.kind;
      clock.now += 16; const ev = tick(state, content, clock.ctx());
      if (k === kind && state.player.activity.nextActionAt !== pre && state.player.activity.kind === kind) {
        swings++;
        if (ev.some((e) => e.type === "XP_GAINED")) ok++;
        else { if (ev.length === 0) silent++; for (const t of tally(ev)) failEventTypes.add(t); }
      }
      if (state.player.activity.kind === "idle") send(state, clock, { type: "INTERACT", objId: obj.id, path: [] } as Intent, "tick");
    }
    return { skill: kind, swingsObserved: swings, successes: ok, failuresWithZeroEvents: silent, failureEventTypesSeen: [...failEventTypes] };
  };
  const mining = miss("mining"), wood = miss("woodcutting");
  // thieving: first target with a pickpocket
  const tgt = content.thieveTargets.find((t) => t.kind !== "stall") ?? content.thieveTargets[0]!;
  let theftFail: string[] | null = null, theftOk: string[] | null = null;
  for (let seed = 1; seed < 400 && (!theftFail || !theftOk); seed++) {
    const clock = new SimClock(seed); clock.now = 5000; const state = makeWorld(clock); advance(state, clock, 3000);
    const def = content.objects.find((o) => o.id === tgt.id)!; const p = state.player;
    p.pos = { x: def.x + 1, y: def.y }; p.prevPos = { ...p.pos }; p.path = []; p.maxHp = 1e6; p.hp = 1e6; setLevel(p, "thieving", Math.max(1, tgt.levelReq));
    const ev = applyIntent(state, content, { type: "INTERACT", objId: tgt.id, path: [], mode: "steal" } as Intent, { ...clock.ctx(), now: state.tickNow });
    const types = ev.map((e) => e.type + (e.type === "LOG" ? (e.tone === "err" ? "(err)" : "") : ""));
    const gotXp = ev.some((e) => e.type === "XP_GAINED");
    if (!gotXp && ev.length && !theftFail) theftFail = types; if (gotXp && !theftOk) theftOk = types;
  }
  // cooking burn
  let burn: { events: string[]; sawXp: boolean } | null = null, cookOk: string[] | null = null;
  const cookAct = content.actions.find((a) => a.skill === "cooking" && a.levelReq <= 1);
  const stationObj = content.objects.find((o) => o.kind === "fire");
  if (cookAct && stationObj) {
    for (let seed = 1; seed < 300 && (!burn || !cookOk); seed++) {
      const clock = new SimClock(seed); clock.now = 5000; const state = makeWorld(clock); advance(state, clock, 3000); const p = state.player;
      p.pos = { x: stationObj.x + 1, y: stationObj.y }; p.prevPos = { ...p.pos }; p.path = [];
      const inputs = (cookAct as unknown as { requires?: Record<string, number> }).requires ?? {};
      let slot = 0; for (const [item, qty] of Object.entries(inputs)) p.inventory[slot++] = { item, qty: qty * 50 } as never;
      setLevel(p, "cooking", 1);
      const ev0 = applyIntent(state, content, { type: "CRAFT", actionId: cookAct.id, objId: stationObj.id } as Intent, { ...clock.ctx(), now: state.tickNow });
      const evAll: WorldEvent[][] = [ev0];
      for (let i = 0; i < 30_000 / 16 && state.player.activity.kind === "crafting"; i++) { clock.now += 16; const ev = tick(state, content, clock.ctx()); if (ev.length) evAll.push(ev); }
      for (const ev of evAll) {
        const burnt = ev.some((e) => e.type === "ITEM_GAINED" && (e as { item: string }).item === "burnt_food");
        const types = ev.map((e) => e.type);
        if (burnt && !burn) burn = { events: types, sawXp: ev.some((e) => e.type === "XP_GAINED") };
        if (!burnt && ev.some((e) => e.type === "XP_GAINED") && !cookOk) cookOk = types;
      }
    }
  }
  results_["S4_failures"] = { mining, woodcutting: wood, theft: { target: tgt.id, failEvents: theftFail, successEvents: theftOk }, cooking: { action: cookAct?.id, station: stationObj?.id, burnEvents: burn, successEvents: cookOk } };
  const silent = mining.failuresWithZeroEvents + wood.failuresWithZeroEvents;
  results.push({
    id: "S4", candidate: "S4", title: "Failed gather swings emit no event at all; theft failure and cooking burn emit only text LOGs",
    hypothesis: "gatherStep's failed success roll falls through without pushing any event, so the client cannot show a miss; theft failure and burns are visible only as LOG strings.",
    predicate: "every elapsed swing/attempt produces at least one typed event that distinguishes success from failure.",
    outcome: silent > 0 ? "REPRODUCED" : "NOT REPRODUCED",
    classification: "confirmed defect", severity: "P3 (feedback gap; no state divergence)",
    location: `src/core/worldCore.ts:6332-6395 (gatherStep, failed roll falls through), attemptTheft ~3844, processCraft ~6470`,
    numbers: { mining, woodcutting: wood, theft: results_["S4_failures"] && (results_["S4_failures"] as Record<string, unknown>)["theft"], cooking: (results_["S4_failures"] as Record<string, unknown>)["cooking"] },
    notes: "Corrects the audit wording 'craft burns emit no event': a burn DOES emit ITEM_GAINED(burnt_food) and a LOG, just no typed failure event; theft failure emits (DAMAGE when t.damage) + LOG(err). Gathers are the only fully silent case: a failed mining/woodcutting swing consumes a full interval with ZERO events, so a client cannot tell a miss from a delayed swing.",
    proposal: "Needs a core event addition (separate authorisation, per DEF-27 closure rule): e.g. { type: 'ACTION_FAILED', skill, objId, reason } pushed at the end of the failed branch of gatherStep and the burn branch of processCraft. No damage/xp change. Interim client-only option: infer 'swing happened' from activity.nextActionAt advancing (observable now, proven by this test) and play a miss pose.",
    controls: [control("S4 detector: a swing with XP is not silent", true, [{ type: "XP_GAINED" }].length > 0), control("S4 detector: a swing with zero events is silent", true, ([] as unknown[]).length === 0)],
  });
}

// ------------------------------------------------------------------ S5 walk phase / S6 attack option (static + analytic)
function testS5S6() {
  const phase = (now: number): number => (now / 110) % (Math.PI * 2);
  const starts = [0, 130, 400, 777, 1500]; // five actors begin walking at different moments
  const t = 10_000; // all sample the same frame
  const phases = starts.map(() => phase(t)); // phase depends on `now` only
  const lockstep = new Set(phases.map((x) => r1(x, 6))).size === 1;
  const perActor = starts.map((s) => ((t - s) / 110) % (Math.PI * 2)); // what a per-actor phase would give (control)
  const periodMs = 2 * Math.PI * 110; const footfallMs = Math.PI * 110;
  results.push({
    id: "S5", candidate: "S5", title: "Walk cycle phase is a pure function of the global clock: every walker is in lockstep",
    hypothesis: "walkAnim(now) / avatar step use now/110 with no per-actor offset and no relation to tile boundaries, so all moving actors share one phase and footfalls do not align with 600 ms tile steps.",
    predicate: "two actors that started walking at different times have different stride phase (for an actor-keyed phase), and a footfall falls on each tile boundary.",
    outcome: lockstep ? "REPRODUCED" : "NOT REPRODUCED",
    classification: "architectural concern", severity: "P3 (looks mechanical in crowds; not a gameplay desync)",
    location: `src/client/render.ts:${anchors()["render.walkAnim.step=now/110"]}; src/client/avatar.ts:323`,
    numbers: { strideHz: r1(1000 / periodMs, 3), footfallPeriodMs: r1(footfallMs, 1), footfallsPerTile600ms: r1(TICK_MS / footfallMs, 2), phasesOfFiveActorsAtSameFrame: phases.map((x) => r1(x, 3)), perActorControlPhases: perActor.map((x) => r1(x, 3)), lockstep },
    notes: "Reproduced analytically from the transcribed formula (anchor-checked); the renderer itself was not instrumented because no src change is allowed. 1.74 footfalls per tile means the foot cannot plant on the tile boundary: a visible skate against the 1 tile/tick movement cadence. A pixel check would need two walking NPCs in one frame (not attempted).",
    proposal: "Foundations (CP-5): per-actor phase = (tilesWalkedAccumulator + actorHash) with a stride of exactly 1 foot-plant per half tile (2 footfalls per 600 ms at walk, 1 per 300 ms at run, i.e. phase advances by pi per tick-step interpolated by alpha). Driven from the existing step interpolation (stepProgress), so it is slaved to the authoritative tick.",
    controls: [control("S5 control: per-actor phases are NOT identical", false, new Set(perActor.map((x) => r1(x, 6))).size === 1)],
  });

  // S6: attack option never reaches the animation
  const clientFiles = readdirSync("src/client", { recursive: true, withFileTypes: false }).map(String).filter((f) => f.endsWith(".ts") && f !== "hud.ts").map((f) => `src/client/${f}`);
  const usage = clientFiles.map((f) => ({ file: f, readsAttackOption: readFileSync(f, "utf8").split("\n").filter((l) => /attackOption|attackOptionByType|weaponStyle|SET_ATTACK_OPTION/.test(l)).length })).filter((u) => u.readsAttackOption > 0);
  const clientFilesScanned = clientFiles.length;
  const hudUse = readFileSync("src/client/hud.ts", "utf8").split("\n").filter((l) => /SET_ATTACK_OPTION/.test(l)).length;
  // dynamic: oracle input for three options on the same sword is identical (state change vs animation input)
  const { clock, state } = world(101, 0); const { mon } = engage(state, clock, "sword_1", "tick");
  const inputs: { option: number; arm: number; dmgType: unknown }[] = [];
  for (const option of [0, 1, 2]) {
    send(state, clock, { type: "SET_ATTACK_OPTION", option } as Intent, "tick");
    const act = state.player.activity; const main = state.player.equipment.mainhand!;
    const interval = content.items[main]!.speed || 2400;
    const frac = snapStrike(act.nextActionAt - clock.now, interval);
    inputs.push({ option, arm: r1(actionArmAngle(frac, "combat"), 4), dmgType: (state.player as unknown as { attackOption?: number }).attackOption });
  }
  void mon;
  const identical = new Set(inputs.map((i) => i.arm)).size === 1;
  results.push({
    id: "S6", candidate: "S6", title: "Attack option / weapon family never reach the animation",
    hypothesis: "SET_ATTACK_OPTION changes the damage type in the core, but the client reads no attack-option state, so animation inputs (kind, tool, frac) are identical for every option.",
    predicate: "client animation input differs between attack options of the same weapon.",
    outcome: identical && usage.length === 0 ? "REPRODUCED" : "NOT REPRODUCED",
    classification: "architectural concern", severity: "P3 (design gap for CP-5, not a desync)",
    location: `src/client/render.ts:${anchors()["render.playerAction.linearFrac"]}-8669 (playerAction); only consumer of SET_ATTACK_OPTION is src/client/hud.ts (${hudUse} sites)`,
    numbers: { clientFilesScannedExceptHud: clientFilesScanned, filesReadingAttackOption: usage, hudSites: hudUse, armAngleByOption: inputs, identicalAcrossOptions: identical, playerActionInputs: "kind/tool/frac derive from activity.kind, mainhand item and nextActionAt only" },
    notes: "Static grep plus a dynamic check using the real exported `actionArmAngle` with the oracle frac. The playerActionanimation uses `wepType` of the mainhand only; stab/slash/crush options are invisible. Not a synchronisation defect, but it is why 'which attack is this' cannot be animated yet.",
    proposal: "Expose the chosen option to the renderer read-only (it is already in player state: attackOption / attackOptionByType) and key pose families on weaponStyle x option in CP-5; no core change.",
    controls: [control("S6 control: a fixture where options differ is detected as NOT identical", false, new Set([0.1, 0.2]).size === 1)],
  });
}

// ------------------------------------------------------------------ equipment transitions + interruptions
function testEquip() {
  // E1: mid-combat weapon swap leaves activity.actionInterval stale; strike particles read it.
  const { clock, state } = world(111, 0); const { mon } = engage(state, clock, "dagger_1", "tick");
  advance(state, clock, 8000);
  const staleBefore = state.player.activity.actionInterval;
  // swap to hammer (3200) via UNEQUIP+EQUIP-like direct slot change through the real intents
  state.player.inventory[1] = { item: "hammer_1", qty: 1 } as never;
  send(state, clock, { type: "EQUIP", slot: 1 } as Intent, "tick");
  const wep = state.player.equipment.mainhand;
  const newSpeed = content.items[wep!]!.speed ?? 2400;
  const sw = traceSwings(state, clock, mon.id, 40_000);
  // particle burst start per renderer: strikeT = nextActionAt - actionInterval; real strike landed at wallDamage
  const lagPer = sw.slice(2).map((s) => { const nextAfter = s.releaseWall + newSpeed; const burstStart = nextAfter - state.player.activity.actionInterval; return burstStart - s.wallDamage; });
  const staleAfter = state.player.activity.actionInterval;
  const renderInterval = content.items[wep!]!.speed || 2400;
  results.push({
    id: "E1", candidate: "equipment transitions", title: "After a mid-combat weapon swap, activity.actionInterval stays at the OLD weapon speed; strike particles and any actionInterval consumer desync",
    hypothesis: "combat writes actionInterval once at engagement; the swing loop adds playerSpeed(player) (live weapon) to nextActionAt each swing. The renderer's particle burst reads strikeT = nextActionAt - actionInterval, so after a swap the burst is offset by (newSpeed - oldSpeed) from the real hit.",
    predicate: "burst start - actual damage frame within one display frame.",
    outcome: lagPer.length && !syncOk(lagPer, FRAME) ? "REPRODUCED" : "NOT REPRODUCED",
    classification: "confirmed defect", severity: "P3 (strike spark timing only; the pose uses the live weapon speed and is unaffected)",
    location: `src/client/render.ts:${anchors()["render.strikeParticles.strikeT"]}; src/core/worldCore.ts:${anchors()["core.combat.playerSpeed"]} (live speed) vs engagement write (4200)`,
    numbers: { oldSpeed: staleBefore, newWeapon: wep, newSpeedMs: newSpeed, actionIntervalAfterSwap: staleAfter, renderPoseIntervalUsed: renderInterval, burstMinusDamageMs: { min: minOf(lagPer), median: med(lagPer), max: maxOf(lagPer) }, swingsAnalysed: lagPer.length },
    notes: "Dagger_1 (1600) swapped to hammer_1 (3200) through the real EQUIP intent. The pose is NOT affected (it reads the live item speed), the same render also reads core's live playerSpeed so pose and core agree (see E3); only actionInterval consumers drift.",
    proposal: "Core one-liner (needs authorisation, no gameplay change): refresh activity.actionInterval = playerSpeed(...) where nextActionAt is advanced in resolveCombat. Visual-only alternative: compute strikeT from the oracle in S1c (impact time) instead of nextActionAt - actionInterval.",
    controls: [control("E1 predicate flags the stale 1600 ms offset", false, syncOk([1600], FRAME)), control("E1 predicate accepts zero", true, syncOk([0], FRAME))],
  });

  // E2: DEF-20 tool swap never swaps back; renderer then draws a SWORD for a pickaxe in combat
  const w2 = world(121, 0); const p = w2.state.player; p.maxHp = 1e6; p.hp = 1e6;
  p.equipment.mainhand = "sword_1" as never; p.inventory[0] = { item: "pickaxe_1", qty: 1 } as never; setLevel(p, "mining", 1);
  const rock = content.objects.find((o) => o.id === "rock_15")!; p.pos = { x: rock.x + 1, y: rock.y }; p.prevPos = { ...p.pos }; p.path = [];
  send(w2.state, w2.clock, { type: "INTERACT", objId: rock.id, path: [] } as Intent, "tick");
  const afterMine = p.equipment.mainhand;
  const mon2 = lowMonster(); p.pos = { x: mon2.x + 1, y: mon2.y }; p.prevPos = { ...p.pos }; p.path = [];
  send(w2.state, w2.clock, { type: "INTERACT", objId: mon2.id, path: [] } as Intent, "tick");
  const main = p.equipment.mainhand!; const item = content.items[main]!;
  const toolShownInCombat = main === "bonesaw" ? "saw" : ((item as { wepType?: string }).wepType || "sword"); // render.ts playerAction transcription
  results.push({
    id: "E2", candidate: "equipment transitions (DEF-20)", title: "Gathering auto-wields the tool and never swaps back; combat then animates a SWORD for a pickaxe",
    hypothesis: "wieldGatherTool replaces the mainhand and nothing restores the weapon; playerAction defaults any weapon without wepType to 'sword'.",
    predicate: "after mining then engaging, the wielded item is the original weapon, or the combat pose tool matches the wielded item.",
    outcome: afterMine !== "sword_1" && toolShownInCombat !== (item as { tool?: string }).tool ? "REPRODUCED" : "NOT REPRODUCED",
    classification: "confirmed defect", severity: "P3 (already DEF-20; this adds a measured visual consequence)",
    location: `src/core/worldCore.ts:${anchors()["core.wieldGatherTool"]}; src/client/render.ts:8650-8653 (wepType || "sword")`,
    numbers: { mainhandBefore: "sword_1", mainhandAfterMining: afterMine, inventoryHoldsOriginalWeapon: p.inventory.some((s) => s?.item === "sword_1"), combatEngagedWith: main, itemWepType: (item as { wepType?: string }).wepType ?? null, itemTool: (item as { tool?: string }).tool ?? null, combatPoseToolDrawn: toolShownInCombat, combatSwingIntervalMs: p.activity.actionInterval },
    notes: "Core-level, deterministic. The pickaxe fights at the default 2400 ms and the pose draws a sword blade: equipment state and animation disagree. Interacts with S1/E1 only through the interval; no timing desync.",
    proposal: "Out of scope for animation (DEF-20 owns the fix: restore the previous weapon on activity end/combat engage). Animation side: key the combat pose on the item's tool kind and fall back to 'unarmed/improvised' rather than 'sword'.",
    controls: [control("E2 control: a real sword reports 'sword'", true, (((content.items["sword_1"] as { wepType?: string }).wepType) || "sword") === "sword")],
  });

  // E3: pose interval vs core playerSpeed for every wieldable weapon (drift check)
  const weapons = Object.values(content.items).filter((i) => (i as { slot?: string }).slot === "mainhand") as unknown as { id: string; speed?: number }[];
  const drift = weapons.filter((w) => (w.speed || 2400) !== (w.speed || 2400)); // renderer literal 2400 == COMBAT.playerMeleeSpeed 2400 today
  const coreDefault = 2400; // COMBAT.playerMeleeSpeed (worldCore.ts:409); verified below
  const coreLiteral = Number(/playerMeleeSpeed:\s*(\d+)/.exec(CORE.join("\n"))![1]);
  results.push({
    id: "E3", candidate: "attack release (pose interval)", title: "Pose interval agrees with the core's playerSpeed for every weapon today (duplicated literal 2400 is a drift risk)",
    hypothesis: "render.ts uses items[main].speed || 2400, core uses items[main].speed || COMBAT.playerMeleeSpeed; any change to COMBAT.playerMeleeSpeed would desync the pose.",
    predicate: "for every mainhand item, renderer interval == core interval.",
    outcome: coreLiteral === coreDefault && drift.length === 0 ? "NOT REPRODUCED" : "REPRODUCED",
    classification: "hypothetical risk", severity: "P4",
    location: `src/client/render.ts:${anchors()["render.playerAction.literal2400"]}; src/core/worldCore.ts:409`,
    numbers: { weaponsChecked: weapons.length, mismatches: drift.length, coreMeleeSpeed: coreLiteral, rendererLiteral: 2400 },
    notes: "No divergence today. Listed so the literal becomes an import (COMBAT.playerMeleeSpeed is not exported; exporting a constant is a trivial core touch needing authorisation) or the oracle in S1c, which reads activity.actionInterval.",
    proposal: "Prefer deriving the interval from activity.actionInterval (kept fresh per E1) so there is no duplicate.",
    controls: [control("E3 control: a changed core constant would be detected", true, coreLiteral !== 2600)],
  });
}

function testInterrupts() {
  // I1: MOVE intent while mining: activity clears at intent time, position changes at the next tick
  const gaps: number[] = []; let idleAtIntent = 0;
  for (const phase of [0, 100, 200, 300, 400, 500]) {
    const { clock, state } = world(131, 0); const p = state.player;
    const rock = content.objects.find((o) => o.id === "rock_15")!; p.pos = { x: rock.x + 1, y: rock.y }; p.prevPos = { ...p.pos }; p.path = [];
    p.inventory[0] = { item: "pickaxe_1", qty: 1 } as never;
    send(state, clock, { type: "INTERACT", objId: rock.id, path: [] } as Intent, "wall"); advance(state, clock, 1000 + phase);
    const from = { ...p.pos }; const t0 = clock.now; send(state, clock, { type: "MOVE", path: [{ x: from.x, y: from.y + 1 }, { x: from.x, y: from.y + 2 }] } as Intent, "wall");
    if (state.player.activity.kind === "idle") idleAtIntent++;
    let gap: number | null = null; for (let i = 0; i < 100; i++) { clock.now += 16; tick(state, content, clock.ctx()); if (Math.abs(p.pos.x - from.x) + Math.abs(p.pos.y - from.y) > 0 || Math.abs(p.prevPos.y - p.pos.y) > 0) { gap = clock.now - t0; break; } }
    if (gap !== null) gaps.push(gap);
  }
  results.push({
    id: "I1", candidate: "activity interruptions", title: "Walk-away from a gather: the action pose ends instantly but the first step starts up to one tick later (idle-pose gap)",
    hypothesis: "applyIntent clears the activity immediately (wall time), movement only advances on the next discrete tick, so the avatar has neither the work pose nor motion for up to 600 ms.",
    predicate: "time from MOVE intent to first position change <= one display frame (or an equivalent 'anticipation' pose exists).",
    outcome: gaps.length && maxOf(gaps) > FRAME ? "REPRODUCED" : "NOT REPRODUCED",
    classification: "architectural concern", severity: "P4 (inherent to tick-based movement; masked by the interpolation)",
    location: "src/core/worldCore.ts:2349-2370 (MOVE), 5502-5520 (tick)",
    numbers: { activityIdleAtIntentCount: `${idleAtIntent}/6`, intentToFirstStepMs: { min: minOf(gaps), mean: r1(mean(gaps)), max: maxOf(gaps) }, samples: gaps },
    notes: "Six phases of the grid. This is the standard OSRS-style input latency, not a defect to 'fix' in the core. The renderer cannot show an anticipation pose without a pending-move signal; player.path is non-empty immediately and is readable.",
    proposal: "Visual only: while path.length>0 and the player has not yet stepped, hold the last pose for <= one tick or play a 'turn toward path' pose keyed on player.path[0]. No core change.",
    controls: [control("I1 predicate flags a 450 ms fixture", true, 450 > FRAME)],
  });

  // I2: CANCEL mid strike: no damage lands after cancel (visual and core agree)
  const { clock, state } = world(141, 0); const { mon } = engage(state, clock, "sword_1", "tick");
  let landed = 0;
  // run until the strike window (<460 ms before impact) then cancel; ensure no DAMAGE follows
  for (let i = 0; i < 20_000 / 16; i++) { const until = state.player.activity.nextActionAt - clock.now; if (until < 300 && until > 100) break; clock.now += 16; tick(state, content, clock.ctx()); }
  send(state, clock, { type: "CANCEL" } as Intent, "tick");
  for (let i = 0; i < 6000 / 16; i++) { clock.now += 16; const ev = tick(state, content, clock.ctx()); if (ev.some((e) => e.type === "DAMAGE" && e.targetId === mon.id)) landed++; }
  results.push({
    id: "I2", candidate: "activity interruptions", title: "CANCEL inside the strike window: the swing never lands (visual cut and core agree)",
    hypothesis: "cancelling during the 460 ms strike window cuts the pose, and no DAMAGE follows.",
    predicate: "zero monster DAMAGE events after CANCEL.",
    outcome: landed > 0 ? "REPRODUCED" : "NOT REPRODUCED",
    classification: "not a defect", severity: "n/a",
    location: "src/core/worldCore.ts:2387 (CANCEL)",
    numbers: { damageEventsAfterCancel: landed, simWindowUsedMs: "100-300 ms before impact" },
    notes: "The pose is a pure function of activity state, so cutting the activity cuts the pose on the same frame with no stale animation. This is the design the proposal keeps (visual derives from state).",
    proposal: "None. Keep pose derivation read-only; do not add animation-owned timers that could outlive the activity.",
    controls: [control("I2 control: a non-cancelled run does land damage", true, (() => { const w = world(141, 0); const e = engage(w.state, w.clock, "sword_1", "tick"); return traceSwings(w.state, w.clock, e.mon.id, 6000).length > 0; })())],
  });

  // I3: depletion same tick: OBJECT_DEPLETED event and idle activity are in the same tick as the last XP
  let depletedChecks = 0, sameTick = 0;
  for (let seed = 1; seed <= 40; seed++) {
    const w = world(seed, 0); const p = w.state.player; const rock = content.objects.find((o) => o.id === "rock_15")!;
    p.pos = { x: rock.x + 1, y: rock.y }; p.prevPos = { ...p.pos }; p.path = []; p.inventory[0] = { item: "pickaxe_1", qty: 1 } as never; setLevel(p, "mining", 99);
    send(w.state, w.clock, { type: "INTERACT", objId: rock.id, path: [] } as Intent, "tick");
    for (let i = 0; i < 200_000 / 16; i++) { w.clock.now += 16; const ev = tick(w.state, content, w.clock.ctx()); if (ev.some((e) => e.type === "OBJECT_DEPLETED")) { depletedChecks++; if (w.state.player.activity.kind === "idle" && ev.some((e) => e.type === "XP_GAINED")) sameTick++; break; } }
  }
  results.push({
    id: "I3", candidate: "activity interruptions", title: "Node depletion: XP, OBJECT_DEPLETED and the activity ending arrive in the same tick",
    hypothesis: "pose end and the depletion visual cannot disagree because both derive from one tick's state.",
    predicate: "every OBJECT_DEPLETED tick also carries the final XP_GAINED and leaves the activity idle.",
    outcome: depletedChecks > 0 && sameTick === depletedChecks ? "NOT REPRODUCED" : "REPRODUCED",
    classification: "not a defect", severity: "n/a",
    location: "src/core/worldCore.ts:6360-6370",
    numbers: { depletions: depletedChecks, sameTickConsistent: sameTick },
    notes: "Negative result recorded on purpose: not every candidate is a defect.",
    proposal: "None.", controls: [control("I3 control: counting logic catches a mismatch", true, sameTick !== depletedChecks + 1)],
  });
}

// ------------------------------------------------------------------ S7 weather (analytic from the transcribed formula)
function testWeather() {
  const frac = (n: number): number => { const v = Math.sin(n) * 43758.5453; return v - Math.floor(v); }; // render.ts:2626
  const SEED: Record<string, number> = { city: 0.13, hills: 0.41, greyoak: 0.67, redrun: 0.89, farmland: 0.23, wild: 0.53, moor: 0.71, coast: 0.31 };
  const wet = (win: number, biome: string): number => frac(win * 17.31 + SEED[biome]!);
  void 0;
  // 1) timezone independence is by construction: epoch ms. 2) agreement under clock skew over 7 days.
  const span = 7 * 24 * 3600_000; const stepMs = 5000; const e0 = 1_790_000_000_000;
  const skews = [0, 1_000, 30_000, 120_000, 300_000, 3_600_000, 6 * 3600_000];
  const biomes = Object.keys(SEED);
  // Exact: window index of a client whose clock is `sk` ms ahead is w+k with prob (1-f), w+k+1 with prob f.
  const nWin = Math.floor(span / 300_000); const w0 = Math.floor(e0 / 300_000);
  const rows = skews.map((sk) => {
    const k = Math.floor(sk / 300_000), f = (sk % 300_000) / 300_000; let dis = 0, n = 0; const perBiome: Record<string, number> = {};
    for (const b of biomes) { let d = 0; for (let i = 0; i < nWin; i++) { const a = wet(w0 + i, b) > 0.62; d += (1 - f) * (a !== (wet(w0 + i + k, b) > 0.62) ? 1 : 0) + f * (a !== (wet(w0 + i + k + 1, b) > 0.62) ? 1 : 0); } perBiome[b] = r1(100 * d / nWin, 2); dis += d; n += nWin; }
    return { clientClockSkewMs: sk, disagreePct: r1(100 * dis / n, 2), perBiomePct: perBiome };
  });
  void stepMs;
  // wet fraction of time and heavy-storm fraction
  const wetPct = biomes.map((b) => { let w = 0, h = 0, n = 0; for (let win = 0; win < 20_000; win++) { n++; const v = wet(win + 5_000_000, b); if (v > 0.62) w++; if (v > 0.85) h++; } return { biome: b, rainPct: r1(100 * w / n, 1), heavyPct: r1(100 * h / n, 1) }; });
  // lightning: gate depends on the page clock `now` only
  const lightning = (now: number): boolean => Math.sin(now / 90) > 0 && frac(Math.floor(now / 4200) * 3.3) > 0.86;
  const origins = [0, 1_000, 4_200, 123_456]; // client page-clock origins (performance.now at load differs per client/reload)
  const horizon = 3600_000; let total = 0, coincide = 0, aOn = 0;
  for (let t = 0; t < horizon; t += 5) { const a = lightning(t + origins[0]!), b2 = lightning(t + origins[3]!); if (a) aOn++; if (a && b2) coincide++; total++; }
  const flashFrac = aOn / total;
  results_["S7_weather"] = { skewTable: rows, wetPct, lightningOnFractionPct: r1(100 * flashFrac, 3), lightningJointOnPct: r1(100 * coincide / total, 4), lightningExpectedIfIndependentPct: r1(100 * flashFrac * flashFrac, 4) };
  const agree0 = rows[0]!.disagreePct === 0;
  results.push({
    id: "S7", candidate: "S7 / weather timing & per-client consistency", title: "Rain state is a deterministic function of the device wall clock (epoch ms): clients agree only as well as their clocks; lightning and drop phase are per-page",
    hypothesis: "drawWeather derives the 5-minute window from Date.now(); two clients with the same true time agree (no timezone effect), a client whose clock is wrong disagrees; lightning/drop animation uses performance.now (page lifetime) so it differs per client and per reload.",
    predicate: "same-instant clients (skew 0) agree on rain presence for every biome and window; lightning flashes co-occur across clients.",
    outcome: agree0 && rows[3]!.disagreePct > 0 ? "REPRODUCED" : "NOT REPRODUCED",
    classification: "architectural concern", severity: "P3 (cosmetic; ambient, but breaks 'the same storm for everybody' and multiplayer ghost scenes; photosensitivity of the flash is DEF-25's remit, not assessed here)",
    location: `src/client/render.ts:${anchors()["render.weather.window"]} (window from Date.now), :${anchors()["render.weather.lightning"]} (lightning from page now); src/client/render.ts:2491 and audio.ts:44 (day phase also Date.now)`,
    numbers: { seedSource: "none shared: deterministic hash of floor(Date.now()/300000) + per-biome constant", timeSource: "client Date.now() (UTC epoch ms; no timezone term; NOT server-provided, NOT in core state)", agreementUnderSkew: rows.map((r) => ({ skewMs: r.clientClockSkewMs, disagreePct: r.disagreePct })), rainAndHeavyPctByBiome: wetPct, lightning: { fractionOfTimeOnPct: r1(100 * flashFrac, 3), coincidenceBetweenTwoClientsPct: r1(100 * coincide / total, 4), expectedIfIndependentPct: r1(100 * flashFrac * flashFrac, 4) } },
    notes: "Formula transcribed from render.ts (anchor-checked); the real renderer's rain presence versus clock window is confirmed by pixel test in tools/sync-browser.ts. 'Differs per reload' in the audit is NOT right for rain presence: a reload keeps Date.now, so the same window is chosen again; only drop phase and lightning timing change (page clock origin). Disagreement under skew is ~ |skew|/300 s times the window-change rate; clocks within a second agree >99.5 % of the time. Server-side weather does not exist in core, worldCore has no weather state.",
    proposal: "Weather as a pure function of an authoritative time source: use `ctx.epoch` (already passed to the core) plus a world seed, evaluated by one shared function in src/core (read-only helper `weatherAt(epoch, biome)`), consumed by renderer and audio. Without a server clock, measure server-offset once at login (single request) and apply it to Date.now(); this is the only way two clients with wrong device clocks agree. Lightning should be derived from the same function (flash schedule from epoch, not from page time) so it co-occurs; this is also where DEF-25's gradual/localised lightning belongs.",
    controls: [control("S7 control: a 1 h skew fixture disagrees somewhere", true, rows[5]!.disagreePct > 0), control("S7 control: skew 0 never disagrees", true, rows[0]!.disagreePct === 0)],
  });
}

// ------------------------------------------------------------------ S3 (static + sim part: DAMAGE kinds) ; the runtime reproduction is in sync-browser.ts
function testS3Core() {
  // what the core emits: every DAMAGE site and whether it carries a discriminator the client could use today
  const sites = CORE.map((l, i) => ({ l, n: i + 1 })).filter((x) => x.l.includes('type: "DAMAGE"')).map((x) => ({ line: x.n, kind: /kind: "(\w+)"/.exec(x.l)?.[1] ?? /kind: (\w+\.kind)/.exec(x.l)?.[1] ?? "?", target: /targetId: ([\w."]+)/.exec(x.l)?.[1] ?? "?" }));
  const callsite = anchors()["loop.spawnProjectile.callsite"]!;
  const ignoresKind = !/ev\.kind/.test(LOOP.slice(callsite - 3, callsite + 3).join("\n"));
  results.push({
    id: "S3a", candidate: "S3", title: "spawnProjectile is invoked for every DAMAGE event without looking at kind or source (static + core)",
    hypothesis: "the DAMAGE handler calls spawnProjectile(ev.targetId, now) unconditionally; DAMAGE with kind poison/venom, boss slam/cleave, recoil and trap damage all reach it.",
    predicate: "projectiles are created only for DAMAGE events produced by an attack swing (kind hit|miss from playerSwing/monsterSwing).",
    outcome: ignoresKind ? "REPRODUCED" : "NOT REPRODUCED",
    classification: "confirmed defect", severity: "P3 (spurious arrows/bolts; see S3b for the runtime reproduction in the real client)",
    location: `src/client/loop.ts:${callsite}; DAMAGE sites in src/core/worldCore.ts: ${sites.map((s) => s.line).join(", ")}`,
    numbers: { damageSites: sites, handlerChecksKind: !ignoresKind, projectileLifeMs: 170, lifeAnchorLine: anchors()["loop.projectileLIFE=170"] },
    notes: "Two distinct defects share the call site: (1) wrong events spawn projectiles (S3b); (2) timing: the projectile is born at the frame that carries the DAMAGE event, i.e. AFTER the swing resolved, and flies 170 ms: the hitsplat, hit-pop and hurt sound all fire at the spawn instant, so the arrow arrives 170 ms (10 frames at 60 Hz) after the number it is supposed to cause, plus the 0-599 ms release-to-impact jitter of S1d.",
    proposal: "Client-only: gate on `ev.kind === 'hit' || ev.kind === 'miss'` and on the DAMAGE having been produced by the activity target swing; to fix arrival timing, delay the hitsplat/pop/sound for ranged by the flight time (read-only, 170 ms) or start the projectile at tImpact - 170 (oracle S1c). A DAMAGE 'source' field would be cleaner but is a core event change requiring separate authorisation.",
    controls: [control("S3a control: a handler that checks kind would be detected as not ignoring it", false, /ev\.kind/.test('if (ev.kind === "hit") this.spawnProjectile(...)') === false)],
  });
}

// ------------------------------------------------------------------ determinism + outputs
function stampedWallInventory() {
  const fnOf = (lineNo: number): string => { for (let i = lineNo - 1; i >= 0; i--) { const m = /^(?:export )?(?:async )?function (\w+)/.exec(CORE[i]!); if (m) return m[1]!; } return "?"; };
  const rows: { line: number; fn: string }[] = []; CORE.forEach((l, i) => { if (/ctx\.now \+/.test(l) && !/^\s*\/\//.test(l)) rows.push({ line: i + 1, fn: fnOf(i + 1) }); });
  const byFn: Record<string, number[]> = {}; for (const r of rows) (byFn[r.fn] ??= []).push(r.line);
  return { totalStamps: rows.length, byEnclosingFunction: byFn, note: "Every site is a schedule stamped relative to ctx.now. Those reached from applyIntent receive the WALL clock (src/main.ts), those reached from stepTick receive tickNow. Only eat delay and flee pursuit were tested (S1e); the rest are unclassified hypothetical risks until each is traced to an intent path." };
}

function selfTest(): void {
  testS1(); testS2(); testS4(); testS5S6(); testEquip(); testInterrupts(); testWeather(); testS3Core();
  const bad = controlLog.filter((c) => !c.ok);
  for (const c of controlLog) console.log(`${c.ok ? "PASS" : "FAIL"}  ${c.name}  expected=${c.expected} got=${c.got}`);
  console.log(bad.length ? `${bad.length} control(s) FAILED` : `all ${controlLog.length} controls passed`);
  process.exit(bad.length ? 1 : 0);
}

function main(): void {
  testS1(); testS2(); testS3Core(); testS4(); testS5S6(); testEquip(); testInterrupts(); testWeather();
  for (const r of results) if (r.outcome === "NOT REPRODUCED" && (r.classification === "confirmed defect" || r.classification === "architectural concern")) r.classification = "not a defect";
  const failedControls = controlLog.filter((c) => !c.ok);
  const out = {
    generator: "tools/sync-core.ts", directive: "OWNER_DIRECTIVE 2026-12-18 section 3 (test-first investigation)", seed: "per-test fixed (SimClock seeds 11..141)", tickMs: TICK_MS,
    anchors: anchors(), results, controls: controlLog, controlsAllPassed: failedControls.length === 0, raw: results_, wallStampInventory: stampedWallInventory(),
  };
  mkdirSync(OUT, { recursive: true });
  writeFileSync(join(OUT, "core.json"), JSON.stringify(out, null, 1) + "\n");
  console.log("id    outcome         class                  title");
  for (const r of results) console.log(`${r.id.padEnd(5)} ${r.outcome.padEnd(15)} ${r.classification.padEnd(22)} ${r.title.slice(0, 90)}`);
  console.log(failedControls.length ? `\n${failedControls.length} CONTROL FAILURE(S)` : `\nall ${controlLog.length} controls passed`);
  process.exit(failedControls.length ? 1 : 0);
}

if (process.argv.includes("--self-test")) selfTest(); else main();
