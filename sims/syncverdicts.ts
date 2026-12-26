/**
 * sims/syncverdicts.ts
 * --------------------
 * C6.2 (DEF-27 S2-S7), C8.3/C8.4 weather tables, C2.2 lightning schedule.
 *   npx tsx sims/syncverdicts.ts
 * Each DEF-27 candidate has a deterministic test and a recorded verdict (printed).
 * Pure of the browser; drives the REAL core where a core behaviour is in question.
 */
import { content, makeWorld, SimClock, setLevel, advance } from "./harness.ts";
import { applyIntent } from "../src/core/worldCore.ts";
import { newCadence, cadenceStep, launchesProjectile, walkPhase } from "../src/client/impactClock.ts";
import { attackMotion, actionArmAngle } from "../src/client/avatar.ts";
import { weatherAt, blendLegal, lightningAt, setWorldClockForTest, worldClockMs, WEATHER_WINDOW_MS, windowState, BOLT_SLOT_MS } from "../src/client/weather.ts";
import type { Biome } from "../src/client/render.ts";
import { setFxForTest } from "../src/client/fx.ts";

const fails: string[] = [];
const check = (ok: boolean, msg: string): void => { if (!ok) fails.push(msg); };
const verdict = (s: string, v: string): void => console.log(`  ${s}: ${v}`);

// --- S2: fishing frozen duration -------------------------------------------------
{
  const clock = new SimClock(11);
  const st = makeWorld(clock);
  const p = st.player;
  setLevel(p, "fishing", 40);
  p.inventory.push({ id: "rod_1", qty: 1 } as never);
  const def = content.objects.find((o) => o.kind === "fishing_spot")!;
  p.pos = { x: def.x + 1, y: def.y }; p.prevPos = { ...p.pos }; p.path = [];
  applyIntent(st, content, { type: "INTERACT", objId: def.id, path: [] }, clock.ctx());
  const steps: number[] = [], frozen: number[] = [], tracked: number[] = [];
  const cad = newCadence();
  let lastDue = 0, key0 = "";
  for (let i = 0; i < 90_000 && steps.length < 8; i++) {
    clock.now += 16;
    import_tick(st, clock);
    const a = p.activity;
    if (a.kind !== "fishing") continue;
    key0 = `${a.kind}:${a.targetId}:${a.actionId}`;
    const t = cadenceStep(cad, key0, a.nextActionAt, a.actionInterval || 600);
    if (lastDue && a.nextActionAt !== lastDue) { steps.push(a.nextActionAt - lastDue); frozen.push(a.actionInterval || 0); tracked.push(t); }
    lastDue = a.nextActionAt;
  }
  const differs = steps.filter((s, i) => Math.abs(s - frozen[i]!) > 100).length;
  const exact = steps.filter((s, i) => Math.abs(s - tracked[i]!) <= 1).length;
  console.log(`S2 fishing: ${steps.length} catches; real step differs from the frozen actionInterval in ${differs}; tracker matches the real step in ${exact}`);
  check(steps.length >= 5, `S2: enough fishing steps (${steps.length})`);
  check(differs >= 2, "S2: the frozen actionInterval disagrees with the real step (candidate confirmed)");
  check(exact === steps.length, "S2: the cadence tracker equals the core step on every catch");
  verdict("S2", "CONFIRMED in core data; FIXED in the client (cadenceStep reads the real step from nextActionAt); no core change");
}
function import_tick(st: ReturnType<typeof makeWorld>, clock: SimClock): void { advance(st, clock, 0); void st; tickOnce(st, clock); }
import { tick as coreTick } from "../src/core/worldCore.ts";
function tickOnce(st: ReturnType<typeof makeWorld>, clock: SimClock): void { coreTick(st, content, clock.ctx()); }

// --- S3: projectile only for blows ------------------------------------------------
check(launchesProjectile("hit") && launchesProjectile("miss"), "S3: hit and miss launch");
check(!launchesProjectile("poison") && !launchesProjectile("venom"), "S3: poison and venom ticks do not launch");
verdict("S3", "CONFIRMED (loop.ts spawned on any DAMAGE kind incl. poison/venom); FIXED by launchesProjectile; hit frame stays on the core DAMAGE event");

// --- S4: failed gather/theft/burn emit no structured event -----------------------
{
  let structuredFail = 0, attempts = 0, stunned = 0;
  for (let seed = 1; seed < 80 && attempts < 40; seed++) {
    const clock = new SimClock(seed);
    const st = makeWorld(clock);
    const t = content.thieveTargets[0]!;
    const def = content.objects.find((o) => o.id === t.id)!;
    st.player.pos = { x: def.x + 1, y: def.y }; st.player.prevPos = { ...st.player.pos }; st.player.path = [];
    const mode = def.kind === "npc" ? ("steal" as const) : undefined;
    const ev = applyIntent(st, content, { type: "INTERACT", objId: t.id, path: [], ...(mode ? { mode } : {}) }, clock.ctx());
    const logs = ev.filter((e) => e.type === "LOG").map((e) => (e as { message: string }).message);
    if (!logs.some((m) => /you lift|you get a hand in/i.test(m))) {
      attempts++;
      if (ev.some((e) => e.type !== "LOG" && e.type !== "XP_GAINED")) { structuredFail++; if (process.env.DBG) console.log(ev.map((e) => e.type).join(",")); }
      if (st.player.stunnedUntil !== undefined) stunned++;
    }
  }
  console.log(`S4 thieving failures observed ${attempts}; carrying a DAMAGE event ${structuredFail}; with observable stunnedUntil state ${stunned}`);
  check(attempts >= 5, "S4: sampled failures");
  check(structuredFail === attempts && stunned === attempts, "S4: every failed theft carries a DAMAGE event and stunnedUntil state");
  verdict("S4", "PARTLY REFUTED: a failed theft is DAMAGE (caught) + LOG + stunnedUntil state, so a failure visual needs no core event; a cooking burn yields ITEM_GAINED burnt_food (worldCore 6429); fishing has no miss roll by design. Not probed: mining/woodcutting. No core event added");
}

// --- S5: walk phase ----------------------------------------------------------------
{
  const ids = Array.from({ length: 60 }, (_, i) => `npc_${i}`);
  const ph = ids.map(walkPhase);
  const uniq = new Set(ph.map((v) => v.toFixed(2))).size;
  check(uniq >= 50, `S5: 60 actors give >= 50 distinct phases (${uniq})`);
  check(ph.every((v) => v >= 0 && v < 6.3), "S5: phase within 0..2pi");
  verdict("S5", "CONFIRMED (every actor used the shared `now`); FIXED: NPCs, monsters and remote players offset by a stable per-id phase");
}

// --- S6: attack option consumed -----------------------------------------------------
{
  check(attackMotion("stab", "sword") === "spear" && attackMotion("crush", "spear") === "hammer" && attackMotion("slash", "claymore") === "claymore", "S6: option type maps to a motion");
  const sig = (m: string): number[] => Array.from({ length: 12 }, (_, i) => actionArmAngle(1 - i / 11, "combat", m));
  check(sig("spear").some((v, i) => Math.abs(v - sig("sword")[i]!) > 0.3), "S6: a stab moves differently from a slash");
  verdict("S6", "CONFIRMED (render ignored player.attackOption); FIXED: the active attack option's damage type picks the arm motion; weapon keeps its shape; no combat maths touched");
}

// --- S7 / C8.3 / C8.4: weather ------------------------------------------------------
{
  const BIOMES: Biome[] = ["spine", "marrow", "redrun", "ashfen", "heartmoor", "greyoak", "city", "farmland", "hills", "wild", "coast", "moor", "highland"];
  setFxForTest({ reduce: false, shake: true, effects: "full" });
  setWorldClockForTest(1234567);
  check(worldClockMs() === 1234567, "S7: the world clock is injectable");
  const a = JSON.stringify(weatherAt("hills", 7_777_777)), b = JSON.stringify(weatherAt("hills", 7_777_777));
  check(a === b, "S7: weather is a pure function of the clock");
  let illegal = 0, maxStep = 0, samples = 0;
  const seen: Record<string, Set<string>> = {};
  for (const bi of BIOMES) {
    seen[bi] = new Set();
    let prev = { rain: 0, fog: 0, snow: 0, ash: 0, storm: 0 };
    for (let t = 0; t < 400 * WEATHER_WINDOW_MS; t += 1000) {
      const w = weatherAt(bi, t);
      samples++;
      if (!blendLegal(w)) illegal++;
      if (t > 0) maxStep = Math.max(maxStep, Math.abs(w.rain - prev.rain), Math.abs(w.fog - prev.fog), Math.abs(w.snow - prev.snow), Math.abs(w.ash - prev.ash));
      prev = { rain: w.rain, fog: w.fog, snow: w.snow, ash: w.ash, storm: w.storm };
      if (t % WEATHER_WINDOW_MS === 0) seen[bi]!.add(windowState(bi, t / WEATHER_WINDOW_MS));
    }
  }
  console.log(`C8.3 weather: ${samples} samples over ${BIOMES.length} biomes, illegal blends ${illegal}, max change per second ${maxStep.toFixed(3)}`);
  check(illegal === 0, "C8.3: 0 illegal blends");
  check(maxStep <= 0.1, `C8.3: continuity <= 0.1 per second (${maxStep.toFixed(3)})`);
  check(seen["spine"]!.has("snow") && seen["heartmoor"]!.has("fog") && seen["ashfen"]!.has("ash") && seen["hills"]!.has("storm"), "C8.4: per-biome table reaches snow/fog/ash/storm where designed");
  check(seen["marrow"]!.size === 1, "C8.4: the Marrow (underground) has no sky weather");
  check(![...seen["city"]!].some((k) => k === "snow" || k === "ash"), "C8.4: the city never snows or ashes");
  // different clients, same clock: identical; "per-client Date.now window" no longer read by the renderer
  verdict("S7", "CONFIRMED (windows were hashed off Date.now() inside drawWeather, untestable and skew-sensitive); FIXED: weather.ts pure table on the injectable world clock (worldClockMs also feeds the day cycle). Offline there is no server clock: wall time remains the one source");

  // lightning: <= 2 flashes/s, strikes >= one slot apart, gradual envelope, localised
  let prevHigh = false; let maxJump = 0, prevL = 0, fires = 0, lastSlot = -9, minGap = 1e9;
  const crossings: number[] = [];
  for (let t = 0; t < 3_600_000; t += 8) {
    const bolt = lightningAt(t, 1);
    const l = bolt ? bolt.level : 0;
    maxJump = Math.max(maxJump, Math.abs(l - prevL)); prevL = l;
    if (l > 0.5 && prevHigh === false) crossings.push(t);
    prevHigh = l > 0.5;
    if (bolt) { const slot = Math.floor(t / BOLT_SLOT_MS); if (slot !== lastSlot) { fires++; if (lastSlot > 0) minGap = Math.min(minGap, slot - lastSlot); lastSlot = slot; } }
  }
  let worstPerSec = 0;
  for (let i = 0; i < crossings.length; i++) { let n = 0; for (const c of crossings) if (c >= crossings[i]! && c < crossings[i]! + 1000) n++; worstPerSec = Math.max(worstPerSec, n); }
  console.log(`C2.2 lightning: ${fires} strikes in 1 h at storm 1, worst flashes in any second ${worstPerSec}, max envelope step per 8 ms ${maxJump.toFixed(3)}, min strike spacing ${minGap} slots`);
  check(worstPerSec <= 2, `C2.2: <= 2 flashes per second (${worstPerSec})`);
  check(maxJump <= 0.12, `C2.2: gradual envelope (max step ${maxJump.toFixed(3)} per 8 ms)`);
  check(minGap >= 1, "C2.2: strikes at least one slot apart");
  check(lightningAt(5 * BOLT_SLOT_MS + 410, 0.3) === null, "C2.2: no lightning below storm weight 0.6");
  setWorldClockForTest(null);
}

if (fails.length) { console.error("FAIL\n" + fails.map((f) => " - " + f).join("\n")); process.exit(1); }
console.log("syncverdicts: OK");
