/**
 * sims/visualfx.ts
 * ----------------
 * C2.1 (DEF-26) and C6.1 (DEF-27 S1) checks for the canvas systems.
 *
 *   npx tsx sims/visualfx.ts
 *
 * 1. Settings: with reduce-motion (or shake off) the shake magnitude is 0, the
 *    particle count is capped, the decorative clock is frozen and lightning is
 *    refused; the "minimal" level drops particles entirely.
 * 2. Impact alignment: drive the REAL core through a fight with a normal run and
 *    a 20 s stall. The visual strike contact (untilImpact crossing 0) must land
 *    within one frame of the core DAMAGE event. The negative control is the old
 *    wall-clock formula (nextActionAt - now), which runs far ahead after a stall.
 * 3. No core change: TICK_MS_VISUAL equals the core TICK_MS.
 */
import { content, makeWorld, SimClock, TICK_MS, levelMatchedPlayer } from "./harness.ts";
import { applyIntent, tick } from "../src/core/worldCore.ts";
import { untilImpact, TICK_MS_VISUAL } from "../src/client/impactClock.ts";
import { windAt, windLean } from "../src/client/wind.ts";
import { actionArmAngle, actionReach } from "../src/client/avatar.ts";
import { bodyClassOf, deathPose, attackPose, DEATH_STEPS, deathDuration, type BodyClass } from "../src/client/bodyClass.ts";
import {
  setFxForTest, shakeMag, scaleCount, particleScale, effectsClock, lightningAllowed, motionReduced,
} from "../src/client/fx.ts";

const fails: string[] = [];
const check = (ok: boolean, msg: string): void => { if (!ok) fails.push(msg); };

// --- 1. settings ---------------------------------------------------------
setFxForTest({ reduce: false, shake: true, effects: "full" });
check(shakeMag(9) === 9, "full: shake passes through");
check(scaleCount(18) === 18, "full: particle count unchanged");
check(effectsClock(1234) === 1234, "full: effects clock live");
check(lightningAllowed(), "full: lightning allowed");

setFxForTest({ reduce: true });
check(motionReduced(), "reduce flag read");
check(shakeMag(9) === 0, "reduce-motion: shake = 0");
check(particleScale() < 1 && scaleCount(18) <= 8 && scaleCount(18) >= 1, `reduce-motion: particles capped (${scaleCount(18)})`);
check(effectsClock(1234) === 0, "reduce-motion: decorative clock frozen");
check(!lightningAllowed(), "reduce-motion: no lightning");

setFxForTest({ reduce: false, shake: false });
check(shakeMag(9) === 0, "shake off: shake = 0");
setFxForTest({ shake: true, effects: "reduced" });
check(scaleCount(10) === 4 && !lightningAllowed() && effectsClock(99) === 0, "reduced level caps and freezes");
setFxForTest({ effects: "minimal" });
check(scaleCount(10) === 0, "minimal: zero particles");
setFxForTest({ reduce: false, shake: true, effects: "full" });

// --- 2. impact alignment -------------------------------------------------
check(TICK_MS_VISUAL === TICK_MS, "visual tick constant equals core TICK_MS");

/** Frames (16 ms) around the first K DAMAGE events: the visual's untilImpact each frame. */
function trace(stallMs: number, useOld: boolean): { windup: boolean; contact: boolean; reset: boolean }[] {
  const clock = new SimClock(5);
  const state = makeWorld(clock);
  levelMatchedPlayer(state, 20);
  const def = content.objects.find((o) => o.kind === "monster" && o.monster === "hill_wolf")
    ?? content.objects.find((o) => o.kind === "monster")!;
  const p = state.player;
  p.pos = { x: def.x + 1, y: def.y }; p.prevPos = { ...p.pos }; p.path = [];
  applyIntent(state, content, { type: "INTERACT", objId: def.id, path: [] }, clock.ctx());
  for (let i = 0; i < 4; i++) { clock.now += 16; tick(state, content, clock.ctx()); } // anchor the tick clock
  clock.now += stallMs; // a backgrounded tab: wall time jumps, the sim clock lags
  const val = (): number => {
    const a = p.activity;
    return a.kind === "combat" ? (useOld ? a.nextActionAt - clock.now : untilImpact(state, clock.now, a.nextActionAt)) : 1e9;
  };
  const hist: number[] = [];
  const out: { windup: boolean; contact: boolean; reset: boolean }[] = [];
  for (let i = 0; i < 20000 && out.length < 5; i++) {
    clock.now += 16;
    const ev = tick(state, content, clock.ctx());
    const u = val();
    if (ev.some((e) => e.type === "DAMAGE" && e.targetId === def.id)) {
      const last = hist.slice(); // the whole swing since the previous DAMAGE (it can hold at contact for many frames)
      out.push({
        windup: last.some((v) => v >= 380 && v <= 470) && last.every((v, k) => k === 0 || v <= last[k - 1]! + 1),
        contact: last.length > 0 && last[last.length - 1]! >= 0 && last[last.length - 1]! <= 17,
        reset: u > 460, // the frame the DAMAGE lands the swing has recycled to rest
      });
      hist.length = 0;
    } else { if (hist.length && u > hist[hist.length - 1]! + 1) hist.length = 0; hist.push(u); } // a rising value is a new swing (re-engage after a kill)
  }
  return out;
}
for (const stall of [0, 20_000]) {
  const good = trace(stall, false).slice(1); // skip the first (intent-timer) swing
  const bad = trace(stall, true).slice(1);
  const ok = (r: { windup: boolean; contact: boolean; reset: boolean }) => r.windup && r.contact && r.reset;
  console.log(`stall ${stall} ms: tick-derived swings aligned ${good.filter(ok).length}/${good.length}; old wall-clock formula aligned ${bad.filter(ok).length}/${bad.length}`);
  check(good.length >= (stall ? 1 : 2) && good.every(ok), `stall ${stall}: every swing winds up, reaches contact on the frame before DAMAGE and resets on it`);
  if (stall >= 20_000) check(bad.some((r) => !ok(r)) || bad.length === 0, "negative control: old formula misaligns after a stall");
}

// --- 3. weapon-family and activity pose identity (C6.11, C6.5, C6.7, C6.8) ---
const sig = (kind: string, tool: string): number[] =>
  Array.from({ length: 24 }, (_, i) => actionArmAngle(1 - i / 23, kind, tool));
const FAMILIES: [string, string][] = [
  ["combat", "sword"], ["combat", "spear"], ["combat", "dagger"], ["combat", "hammer"], ["combat", "claymore"],
  ["mining", "pickaxe"], ["woodcutting", "axe"], ["crafting", "hammer"], ["crafting", "saw"], ["crafting", ""],
  ["foraging", ""], ["fishing", "rod"],
];
const rms = (a: number[], b: number[]): number => Math.sqrt(a.reduce((m, v, i) => m + (v - b[i]!) ** 2, 0) / a.length);
let minPair = 9;
for (let i = 0; i < FAMILIES.length; i++) for (let j = i + 1; j < FAMILIES.length; j++) {
  const [ka, ta] = FAMILIES[i]!, [kb, tb] = FAMILIES[j]!;
  const d = rms(sig(ka, ta), sig(kb, tb));
  // the same motion under two names is allowed only where the design says so (pickaxe = hammer curve, mining vs smith differ)
  if (ta === tb && ka === kb) continue;
  if (ta === "hammer" && tb === "pickaxe") continue; // a hammer weapon and a pick share the heavy-slam curve by design (their tools differ)
  if (d < 0.05) check(false, `${ka}/${ta} and ${kb}/${tb} are indistinguishable (rms ${d.toFixed(3)})`);
  minPair = Math.min(minPair, d);
}
console.log(`pose families: ${FAMILIES.length}, smallest pairwise rms difference ${minPair.toFixed(3)} rad`);
for (const [k, t] of FAMILIES) for (const v of sig(k, t)) check(Number.isFinite(v) && Math.abs(v) < 3.2, `${k}/${t} angle in range`);
// contact pose: combat/gather families end their swing at the strike (frac 0), not before
for (const [k, t] of FAMILIES.filter(([k]) => k === "combat" || k === "mining" || k === "woodcutting")) {
  const lead = Math.abs(actionArmAngle(0, k, t) - actionArmAngle(0.08, k, t));
  check(lead > 0.15, `${k}/${t}: still moving into contact on the last 8% of the swing (delta ${lead.toFixed(2)})`);
}

// --- 4. shared wind (C8.1) ---
setFxForTest({ reduce: false });
const w1 = { ...windAt(123_456) }, w2 = { ...windAt(123_456) };
check(w1.dir === w2.dir && w1.gust === w2.gust, "wind is deterministic in time");
let maxLean = 0, moved = false;
for (let t = 0; t < 120_000; t += 250) { maxLean = Math.max(maxLean, Math.abs(windLean(t, 23, 0.3))); if (Math.abs(windAt(t).dir) > 0.2) moved = true; }
check(moved && maxLean > 0.2, `wind moves foliage (max lean ${maxLean.toFixed(2)} px)`);
check(maxLean <= 3, `lean stays small (${maxLean.toFixed(2)} px on a 23 px reed)`);
setFxForTest({ reduce: true });
check(windLean(5000, 23, 0.3) === 0 && windAt(5000).gust === 0, "reduce-motion: wind calm, foliage still");
setFxForTest({ reduce: false });

// --- 5. reach, release, one-shot poses (C6.9, C6.11, C6.12) ---
const TILE_PX = 40, SPEAR_POINT = 19.5;
check(SPEAR_POINT + actionReach(0, "combat", "spear") >= TILE_PX, `spear tip reaches >= 1 tile at contact (${(SPEAR_POINT + actionReach(0, "combat", "spear")).toFixed(1)} px)`);
check(actionReach(1, "combat", "spear") === 0 && actionReach(0.5, "combat", "sword") === 0, "reach only on the thrust, only for spear/dagger");
const bow = (f: number): number => actionArmAngle(f, "ranged", "bow");
check(bow(0.05) < bow(0.2) - 0.0 && bow(0.06) < 0.6 && bow(0) > 0.9, "ranged: drawn before the last 6%, released to rest on the contact frame");
check(bow(0.08) < bow(0.5) + 0.01 || bow(0.08) <= 0.6, "ranged: the string is drawn back until just before release");
const oneShots: [string, string][] = [["thieving", "pouch"], ["agility", ""], ["farming", "hoe"], ["scouting", ""], ["crafting", "hammer"]];
let minOne = 9;
for (let i = 0; i < oneShots.length; i++) for (let j = i + 1; j < oneShots.length; j++) {
  const d = rms(sig(oneShots[i]![0], oneShots[i]![1]), sig(oneShots[j]![0], oneShots[j]![1]));
  minOne = Math.min(minOne, d); check(d > 0.1, `${oneShots[i]![0]} and ${oneShots[j]![0]} poses are distinct (rms ${d.toFixed(2)})`);
}
console.log(`one-shot pose families: ${oneShots.length}, smallest pairwise rms ${minOne.toFixed(2)} rad`);

// --- 6. creature body classes, death and attack (C6.14, C6.15, C6.16) ---
const HUM = new Set<string>(); // the renderer's humanoid set is private: bodyClassOf only needs membership for unlisted ids
const classes = new Map<BodyClass, number>();
for (const id of Object.keys(content.monsters)) {
  const stats = content.monsters[id]!;
  const humanoid = ["slash", "stab", "crush", "magic", "ranged"].includes(String(stats.attackStyle)) && !HUM.has(id);
  const c = bodyClassOf(id, humanoid);
  classes.set(c, (classes.get(c) ?? 0) + 1);
  for (const boss of [false, true]) {
    const steps = new Set<number>();
    for (let t = 0; t < deathDuration(boss); t += 10) { const p = deathPose(c, t, boss, false); if (p) { steps.add(p.step); check(Number.isFinite(p.rot + p.sx + p.sy + p.dy + p.alpha), `${id}: finite death pose`); } }
    check(steps.size === DEATH_STEPS, `${id}: death has exactly ${DEATH_STEPS} steps (${steps.size})`);
    check(deathPose(c, deathDuration(boss), boss, false) === null, `${id}: death ends`);
  }
  for (let t = 0; t <= 1; t += 0.05) { const a = attackPose(c, t); check(Number.isFinite(a.push + a.sx + a.sy + a.rise), `${id}: finite attack pose`); }
}
console.log(`monsters on an animation class: ${[...classes.entries()].map(([k, v]) => `${k} ${v}`).join(", ")} (total ${[...classes.values()].reduce((a, b) => a + b, 0)} of ${Object.keys(content.monsters).length})`);
check([...classes.values()].reduce((a, b) => a + b, 0) === Object.keys(content.monsters).length, "every monster id is on an animation class");
const classDeath = (c: BodyClass): string => JSON.stringify(Array.from({ length: 5 }, (_, i) => { const p = deathPose(c, (i + 0.5) * 104, false, false)!; return [p.rot, p.sx, p.sy, p.dy].map((v) => +v.toFixed(2)); }));
const classAtk = (c: BodyClass): string => JSON.stringify(Array.from({ length: 11 }, (_, i) => { const a = attackPose(c, i / 10); return [a.push, a.sx, a.sy, a.rise].map((v) => +v.toFixed(2)); }));
const ALL: BodyClass[] = ["biped", "quadruped", "serpent", "arthropod", "winged", "ethereal", "slime", "golem"];
check(new Set(ALL.map(classDeath)).size === ALL.length, "each class has its own death motion");
check(new Set(ALL.filter((c) => c !== "biped").map(classAtk)).size === ALL.length - 1, "each animal class has its own strike");
check(deathPose("biped", 0, false, true)!.flash === 0 && deathPose("biped", 300, false, true)!.rot === 0, "reduce-motion: death is a fade only (no tilt, no flash)");
check(deathDuration(true) > deathDuration(false), "bosses die slower");

if (fails.length) { console.error("FAIL\n" + fails.map((f) => " - " + f).join("\n")); process.exit(1); }
console.log("visualfx: OK");
