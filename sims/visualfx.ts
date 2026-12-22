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
  for (let i = 0; i < 4000 && out.length < 4; i++) {
    clock.now += 16;
    const ev = tick(state, content, clock.ctx());
    const u = val();
    if (ev.some((e) => e.type === "DAMAGE" && e.targetId === def.id)) {
      const last = hist.slice(-Math.ceil(460 / 16));
      out.push({
        windup: last.some((v) => v >= 380 && v <= 470) && last.every((v, k) => k === 0 || v <= last[k - 1]! + 1),
        contact: last.length > 0 && last[last.length - 1]! >= 0 && last[last.length - 1]! <= 17,
        reset: u > 460, // the frame the DAMAGE lands the swing has recycled to rest
      });
      hist.length = 0;
    } else hist.push(u);
  }
  return out;
}
for (const stall of [0, 20_000]) {
  const good = trace(stall, false).slice(1); // skip the first (intent-timer) swing
  const bad = trace(stall, true).slice(1);
  const ok = (r: { windup: boolean; contact: boolean; reset: boolean }) => r.windup && r.contact && r.reset;
  console.log(`stall ${stall} ms: tick-derived swings aligned ${good.filter(ok).length}/${good.length}; old wall-clock formula aligned ${bad.filter(ok).length}/${bad.length}`);
  check(good.length >= 2 && good.every(ok), `stall ${stall}: every swing winds up, reaches contact on the frame before DAMAGE and resets on it`);
  if (stall >= 20_000) check(bad.some((r) => !ok(r)) || bad.length === 0, "negative control: old formula misaligns after a stall");
}

if (fails.length) { console.error("FAIL\n" + fails.map((f) => " - " + f).join("\n")); process.exit(1); }
console.log("visualfx: OK");
