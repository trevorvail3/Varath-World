/**
 * tools/sync-browser.ts
 * ---------------------
 * DEF-27 synchronisation investigation, BROWSER half: the production client in headless Chromium through the
 * existing ?test=1 seam (`__varath`), on a MANUAL clock (rAF stepper, performance.now/Date.now faked, `__jump`
 * for a stall). Investigation only: reads/wraps live objects in the page, never edits src/ (IVPF C14).
 *
 *   npm run build -- --outDir <dir>      # or: npx vite build --outDir <dir>
 *   npx tsx tools/sync-browser.ts <distDir> [out.json]
 *
 * Tests (hypotheses/predicates are declared in each function header, before data is collected):
 *   B1  S1 real client: after a stall the real renderer's strike pose input never enters the strike window and the
 *       player sprite stops animating (pixel motion energy), vs a healthy control and a negative control.
 *   B2  S3 real client: spawnProjectile fires on poison ticks (no attack swing) for both a poisoned monster (bow in hand)
 *       and a poisoned player fighting an archer; melee control fires none; ranged hit control fires one.
 *   B3  S3 timing: projectile arrival vs hitsplat/hit-pop/sound spawn instant in the real client.
 *   B4  S7 real renderer: rain pixels follow the Date.now() window (skew), timezone has no effect, and lightning/drop phase
 *       follow the page clock, not a shared one.
 * Not claimed: physical-device behaviour, real (non-manual) rAF pacing, audio output.
 */
import { launchGuarded } from "./net-guard.ts";
import { readFileSync, writeFileSync, mkdirSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { chromium } from "playwright";
import { serveDist, bootPage, CHROME } from "./sync-lib.ts";

const DIST: string = process.argv[2] ?? ""; const OUT = join(process.cwd(), "docs/v2/generated/sync");
if (DIST === "") { console.error("usage: sync-browser.ts <distDir> [out.json]"); process.exit(2); }
const OUTFILE = process.argv[3] ?? join(OUT, "browser.json");
const EPOCH = 1_800_000_000_000;
const STRIKE_MS = 460; // render.ts:130 (anchor-checked in sync-core.ts)
const RENDER = readFileSync("src/client/render.ts", "utf8");
if (!/^const STRIKE_MS = 460;/m.test(RENDER)) throw new Error("STRIKE_MS anchor drifted");
const r1 = (n: number, dp = 1): number => Math.round(n * 10 ** dp) / 10 ** dp;
const med = (a: number[]): number => { if (!a.length) return NaN; const s = [...a].sort((x, y) => x - y); return s[Math.floor(s.length / 2)]!; };
const mean = (a: number[]): number => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : NaN);

interface Frame { T: number; until: number; kind: string; tickNow: number; lastTickAt: number; evs: string[]; dmgMon: number; xp: number; energy: number }

/** Drive `frames` frames; record the renderer's pose input (until = nextActionAt - performance.now()), sprite pixel energy, events. */
async function runActivity(page: import("playwright").Page, opt: { activity: "mining" | "combat"; stallBefore: number; stallMid?: { atFrame: number; ms: number }; frames: number; seedHp?: boolean }): Promise<Frame[]> {
  await page.evaluate(() => (window as never as { __advance(n: number): void }).__advance(60));
  if (opt.stallBefore) await page.evaluate((s) => (window as never as { __jump(ms: number): void }).__jump(s), opt.stallBefore);
  await page.evaluate(() => (window as never as { __advance(n: number): void }).__advance(6));
  return page.evaluate((o) => {
    const w = window as never as Record<string, any>; const v = w["__varath"]; const st = v.bridge.state; const p = st.player;
    const mon = v.content.objects.find((x: any) => x.kind === "monster" && v.content.monsters[x.monster]?.level === 1 && !v.content.monsters[x.monster]?.attackRange);
    const rock = v.content.objects.find((x: any) => x.id === "rock_15");
    p.skills.vitality = { xp: 1e7, level: 99 }; p.maxHp = 109; p.hp = 109;
    let target: any;
    if (o.activity === "combat") { target = mon; p.equipment.mainhand = "sword_1"; v.teleport(mon.x + 1, mon.y); }
    else { target = rock; p.inventory[0] = { item: "pickaxe_1", qty: 1 }; v.teleport(rock.x + 1, rock.y); }
    w["__advance"](40);
    const rec: any[] = []; const origTick = v.bridge.tick.bind(v.bridge); let last: string[] = [];
    v.bridge.tick = (now: number) => { const ev = origTick(now); last = ev.map((e: any) => e.type + (e.targetId !== undefined ? ":" + e.targetId : "") + (e.skill ? ":" + e.skill : "")); return ev; };
    v.bridge.send({ type: "INTERACT", objId: target.id, path: [] });
    if (o.activity === "combat") { st.objects[target.id].hp = 1e9; }
    const cv = document.querySelector("canvas") as HTMLCanvasElement; const g = cv.getContext("2d")!;
    const sp = w["__varathProbe"].playerScreenPos(); const rx = Math.round(sp.x - 14), ry = Math.round(sp.y - 34), rw = 28, rh = 44;
    let prev: Uint8ClampedArray | null = null;
    for (let f = 0; f < o.frames; f++) {
      if (o.stallMid && f === o.stallMid.atFrame) w["__jump"](o.stallMid.ms);
      w["__advance"](1);
      const act = p.activity; const T = performance.now();
      const img = g.getImageData(rx, ry, rw, rh).data; let energy = 0;
      if (prev) for (let i = 0; i < img.length; i += 4) { const d = Math.abs(img[i]! - prev[i]!) + Math.abs(img[i + 1]! - prev[i + 1]!) + Math.abs(img[i + 2]! - prev[i + 2]!); if (d > 60) energy++; }
      prev = img;
      rec.push({ T, until: act.nextActionAt - T, kind: act.kind, tickNow: st.tickNow, lastTickAt: st.lastTickAt, evs: last, dmgMon: last.filter((e) => e === "DAMAGE:" + target.id).length, xp: last.filter((e) => e === "XP_GAINED:mining").length, energy });
      last = [];
    }
    return rec;
  }, opt);
}

function summarise(frames: Frame[], activity: "mining" | "combat") {
  const inWin = (f: Frame): boolean => (f.kind === activity || (activity === "mining" && f.kind === "mining")) && f.until > 0 && f.until <= STRIKE_MS;
  let windows = 0; let prev = false; for (const f of frames) { const w = inWin(f); if (w && !prev) windows++; prev = w; }
  const events = frames.filter((f) => (activity === "combat" ? f.dmgMon > 0 : f.xp > 0));
  const eventTimes = events.map((f) => f.T);
  // for each event: ms between the frame the pose input crossed to <=0 (release) and the event frame
  const offsets: number[] = [];
  for (const e of events) { const i = frames.indexOf(e); let j = i; while (j > 0 && frames[j - 1]!.until <= 0 && frames[j - 1]!.kind === activity) j--; offsets.push(e.T - frames[Math.max(0, j - 1)]!.T); }
  const energies = frames.map((f) => f.energy); const base = med(energies); const thr = Math.max(8, base * 4);
  const bursts = energies.filter((e) => e > thr).length; const burstsSecondHalf = energies.slice(Math.floor(energies.length / 2)).filter((e) => e > thr).length;
  const untilMin = Math.min(...frames.filter((f) => f.kind === activity).map((f) => f.until)); const untilMax = Math.max(...frames.filter((f) => f.kind === activity).map((f) => f.until));
  return { frames: frames.length, activeFrames: frames.filter((f) => f.kind === activity).length, strikeWindowsEntered: windows, framesInStrikeWindow: frames.filter(inWin).length, resolvedEvents: events.length, eventTimesMs: eventTimes.slice(0, 6).map((t) => r1(t, 0)), pixelMotionEnergy: { median: base, threshold: thr, burstFrames: bursts, burstFramesSecondHalf: burstsSecondHalf, maxEnergy: Math.max(...energies) }, untilRangeMs: [r1(untilMin, 0), r1(untilMax, 0)], tickLagMs: r1(frames[frames.length - 1]!.lastTickAt - frames[frames.length - 1]!.tickNow, 0), resolveVsReleaseOffsetsMs: offsets.slice(0, 6).map((x) => r1(x, 0)) };
}

async function main(): Promise<void> {
  const { server, base } = await serveDist(DIST);
  const browser = await launchGuarded(chromium, { executablePath: CHROME });
  const out: Record<string, unknown> = { generator: "tools/sync-browser.ts", dist: DIST, engine: "headless Chromium (software GL), manual clock", caveat: "not a physical device; frame pacing is a 16.67 ms manual stepper" };
  const verdicts: Record<string, string> = {};
  try {
    const ONLY = (process.env["ONLY"] ?? "B1,B2,B4").split(",");
    // ---------------- B1 ----------------
    const b1: Record<string, unknown> = {};
    if (ONLY.includes("B1")) for (const activity of ["mining", "combat"] as const) {
      for (const [label, stallBefore, mid] of [["healthy", 0, undefined], ["stall5s-before", 5000, undefined], ["stall20s-before", 20_000, undefined], ["stall20s-mid", 0, { atFrame: 300, ms: 20_000 }]] as [string, number, { atFrame: number; ms: number } | undefined][]) {
        const bp = await bootPage(base, EPOCH, { browser });
        const frames = await runActivity(bp.page, { activity, stallBefore, ...(mid ? { stallMid: mid } : {}), frames: 900 });
        (b1[`${activity}/${label}`] = summarise(frames, activity));
        await bp.ctx.close();
      }
    }
    out["B1_realClientStall"] = b1;
    // ---------------- B2/B3 ----------------
    if (ONLY.includes("B2")) out["B2B3_projectiles"] = await projectiles(browser, base);
    // ---------------- B4 ----------------
    if (ONLY.includes("B4")) out["B4_weather"] = await weather(browser, base);
  } finally { await browser.close(); server.close(); }
  // ---- verdicts (predicates declared in the section headers; evaluated here, after the data exists) ----
  const b1 = out["B1_realClientStall"] as Record<string, any> | undefined;
  if (b1 && b1["combat/healthy"]) {
    const h = b1["combat/healthy"], s5 = b1["combat/stall5s-before"], s20 = b1["combat/stall20s-before"], sm = b1["combat/stall20s-mid"], m20 = b1["mining/stall20s-before"], mh = b1["mining/healthy"];
    verdicts["B1 combat strike windows: healthy has one per resolved swing, lagged client has none after the lag exceeds the interval"] = h.strikeWindowsEntered >= h.resolvedEvents - 1 && s5.resolvedEvents >= 3 && s5.strikeWindowsEntered <= 1 && s20.strikeWindowsEntered <= 1 && sm.resolvedEvents >= 4 && sm.strikeWindowsEntered <= 2 ? "REPRODUCED" : "NOT REPRODUCED";
    verdicts["B1 first gather XP after a 20 s stall is still missing 15 s after the intent (healthy: first XP within 5 s)"] = m20.resolvedEvents === 0 && mh.resolvedEvents >= 1 ? "REPRODUCED" : "NOT REPRODUCED";
    verdicts["B1 negative control: healthy run has zero tick lag"] = h.tickLagMs === 0 ? "PASS" : "FAIL";
  }
  const pj = out["B2B3_projectiles"] as Record<string, any> | undefined;
  if (pj) {
    verdicts["B2 positive control: every player bow DAMAGE on the monster spawns a projectile"] = pj["bowHit"].projectilesPushed >= 3 && pj["bowHit"].projectilesFromNonAttackDamage === 0 ? "PASS" : "FAIL";
    verdicts["B2 negative control: melee fight spawns none"] = pj["meleeHit"].projectilesPushed === 0 ? "PASS" : "FAIL";
    verdicts["B2 poisoned monster + idle bow player spawns an arrow"] = pj["poisonedMonsterBow"].projectilesFromNonAttackDamage >= 1 ? "REPRODUCED" : "NOT REPRODUCED";
    verdicts["B2 poisoned player + archer that never fires spawns an arrow from the archer"] = pj["poisonedPlayerVsArcher"].projectilesFromNonAttackDamage >= 1 ? "REPRODUCED" : "NOT REPRODUCED";
    verdicts["B3 hit-splat text is born at the same instant as the projectile; projectile stays 170-200 ms"] = pj["bowHit"].floatsBornAtSameInstantAsProjectile >= 3 && pj["bowHit"].projectileLifeMs.median >= 170 && pj["bowHit"].projectileLifeMs.median <= 200 ? "REPRODUCED" : "NOT REPRODUCED";
  }
  const wx = out["B4_weather"] as Record<string, any> | undefined;
  if (wx) {
    const d = wx.pixelDiffCountsOfSampled;
    verdicts["B4 controls: same-state windows render identically (heavy/heavy, dry/dry = 0 differing sampled pixels)"] = d.heavyVsHeavy === 0 && d.dryVsDry === 0 ? "PASS" : "FAIL";
    verdicts["B4 rain pixels follow the Date.now() window (heavy vs dry differ)"] = d.heavyVsDry > 0 && d.heavyVsDry2 > 0 ? "REPRODUCED" : "NOT REPRODUCED";
    verdicts["B4 timezone has no effect"] = wx.timezoneDiff === 0 ? "REPRODUCED (no effect)" : "NOT REPRODUCED (timezone matters)";
    verdicts["B4 clock skew across a window boundary changes the sky; 1 s skew inside a window does not"] = wx.skew.trueInstantVsNextWindowCrossing20sFast > 0 && wx.skew.trueInstantVs1sFast === 0 ? "REPRODUCED" : "NOT REPRODUCED";
    verdicts["B4 same epoch, different page-clock origin: different drop phase"] = wx.pageClockOriginDiff_sameEpoch > 0 ? "REPRODUCED" : "NOT REPRODUCED";
    const l = wx.lightning;
    verdicts["B4 lightning: formula predicts renderer flash frames exactly for client A; client B (shifted origin) flashes at different frames"] = l.clientA && l.clientA.flashFramesDetected > 0 && l.clientA.detectedAndPredicted === l.clientA.flashFramesDetected && l.clientA.flashFramesDetected === l.clientA.flashFramesPredictedByFormula && l.sameFrameCoincidenceAB < l.clientA.flashFramesDetected ? "REPRODUCED" : "NOT REPRODUCED";
  }
  const bundle = readdirSync(join(DIST, "assets")).filter((f) => /^main-.*\.js$/.test(f));
  mkdirSync(OUT, { recursive: true });
  writeFileSync(OUTFILE, JSON.stringify({ ...out, distMainBundle: bundle, verdicts }, null, 1) + "\n");
  console.log(Object.entries(verdicts).map(([k, v]) => `${v.padEnd(22)} ${k}`).join("\n"));
  console.log(`wrote ${OUTFILE}`);
}

// ---------------------------------------------------------------------------------------------------------------
// B2/B3  S3: projectile creation on inappropriate DAMAGE events, and arrow-arrival timing
// Hypothesis (declared first): loop.ts handleEvents calls spawnProjectile for EVERY DAMAGE event. Predicate: a projectile
// is pushed only when the DAMAGE event is an attack swing (kind hit|miss). Controls: bow hit pushes one (positive),
// melee-vs-melee pushes none (negative), and the gating predicate applied to the log must flag the poison spawns.
async function projectiles(browser: import("playwright").Browser, base: string): Promise<unknown> {
  const run = async (scn: "bowHit" | "meleeHit" | "poisonedMonsterBow" | "poisonedPlayerVsArcher"): Promise<{ log: any[]; frames: number }> => {
    const bp = await bootPage(base, EPOCH, { browser });
    await bp.page.evaluate(() => (window as never as { __advance(n: number): void }).__advance(60));
    const res = await bp.page.evaluate((sc) => {
      const w = window as never as Record<string, any>; const v = w["__varath"]; const game = v.game; const st = v.bridge.state; const p = st.player;
      const lowMon = v.content.objects.find((x: any) => x.kind === "monster" && v.content.monsters[x.monster]?.level === 1 && !v.content.monsters[x.monster]?.attackRange);
      const archer = v.content.objects.find((x: any) => x.monster === "outlaw_archer");
      p.skills.vitality = { xp: 1e7, level: 99 }; p.maxHp = 109; p.hp = 109;
      const log: any[] = []; let frame = 0;
      const origSpawn = game.spawnProjectile.bind(game);
      game.spawnProjectile = (victim: string, now: number) => { const b = game.projectiles.length; origSpawn(victim, now); log.push({ kind: "spawnCall", frame, victim, now, pushed: game.projectiles.length - b, projBorn: game.projectiles.length ? game.projectiles[game.projectiles.length - 1].born : null }); };
      const origTick = v.bridge.tick.bind(v.bridge);
      v.bridge.tick = (now: number) => { const ev = origTick(now); for (const e of ev) if (e.type === "DAMAGE") log.push({ kind: "DAMAGE", frame, now, targetId: e.targetId, dkind: e.kind, amount: e.amount, floatsLen: game.floats.length }); return ev; };
      let target: any;
      if (sc === "bowHit" || sc === "meleeHit") {
        target = lowMon; p.equipment.mainhand = sc === "bowHit" ? "crude_shortbow" : "sword_1"; p.equipment.ammo = "arrow_knucklestone"; p.quiver = 900;
        v.teleport(lowMon.x + 1, lowMon.y); w["__advance"](40); v.bridge.send({ type: "INTERACT", objId: lowMon.id, path: [] }); st.objects[lowMon.id].hp = 1e9;
      } else if (sc === "poisonedMonsterBow") {
        target = lowMon; p.equipment.mainhand = "crude_shortbow"; p.equipment.ammo = "arrow_knucklestone"; p.quiver = 900;
        v.teleport(lowMon.x + 3, lowMon.y); w["__advance"](40);
        const o = st.objects[lowMon.id]; o.hp = 1e9; o.poison = { dmg: 3, nextAt: st.tickNow + 600, hitsLeft: 6 }; // player is idle: no attack in progress
      } else {
        target = archer; p.equipment.mainhand = "sword_1"; v.teleport(archer.x + 1, archer.y); w["__advance"](40);
        v.bridge.send({ type: "INTERACT", objId: archer.id, path: [] }); const o = st.objects[archer.id]; o.hp = 1e9; o.nextAttackAt = 1e12; // the archer never fires
        p.poison = { dmg: 2, nextAt: st.tickNow + 600, hitsLeft: 6 };
      }
      void target;
      // Track projectile lifetime in frames: when does each pushed projectile disappear?
      const seen = new Map<any, { born: number; goneT?: number; floatsSameBorn: number }>();
      for (let f = 0; f < 600; f++) {
        frame = f; w["__advance"](1); const T = performance.now();
        for (const pr of game.projectiles) if (!seen.has(pr)) seen.set(pr, { born: pr.born, floatsSameBorn: game.floats.filter((fl: any) => fl.born === pr.born).length });
        for (const [pr, rec] of seen) if (rec.goneT === undefined && !game.projectiles.includes(pr)) rec.goneT = T;
      }
      for (const rec of seen.values()) log.push({ kind: "projectileLife", born: rec.born, goneT: rec.goneT ?? null, lifeMs: rec.goneT === undefined ? null : rec.goneT - rec.born, floatsSameBorn: rec.floatsSameBorn });
      return log;
    }, scn);
    await bp.ctx.close();
    return { log: res, frames: 600 };
  };
  const out: Record<string, unknown> = {};
  // predicate declared up front: which spawn calls would a correct handler allow?
  const legitimate = (damage: { dkind: string } | undefined): boolean => !!damage && (damage.dkind === "hit" || damage.dkind === "miss");
  for (const scn of ["bowHit", "meleeHit", "poisonedMonsterBow", "poisonedPlayerVsArcher"] as const) {
    const { log } = await run(scn);
    const spawns = log.filter((l) => l.kind === "spawnCall"); const damages = log.filter((l) => l.kind === "DAMAGE");
    // pair each spawn call with the DAMAGE event of the same frame and victim
    const pairs = spawns.map((sp) => ({ ...sp, damage: damages.find((d) => d.frame === sp.frame && d.targetId === sp.victim) }));
    const pushed = pairs.filter((x) => x.pushed > 0);
    const illegit = pushed.filter((x) => !legitimate(x.damage));
    const byKind: Record<string, number> = {}; for (const d of damages) byKind[`${d.targetId === "player" ? "player" : "monster"}/${d.dkind}`] = (byKind[`${d.targetId === "player" ? "player" : "monster"}/${d.dkind}`] ?? 0) + 1;
    const lifes = log.filter((l) => l.kind === "projectileLife" && l.lifeMs !== null).map((l) => l.lifeMs as number);
    out[scn] = { damageEventsByKind: byKind, spawnCalls: spawns.length, projectilesPushed: pushed.length, projectilesFromNonAttackDamage: illegit.length, illegitimateKinds: [...new Set(illegit.map((x) => x.damage?.dkind ?? "none"))], floatsBornAtSameInstantAsProjectile: log.filter((l) => l.kind === "projectileLife" && l.floatsSameBorn > 0).length, projectileLifeMs: { n: lifes.length, median: med(lifes), min: Math.min(...lifes), max: Math.max(...lifes) }, firstPushed: pushed.slice(0, 3).map((x) => ({ frame: x.frame, victim: x.victim, dkind: x.damage?.dkind, floatsAtEvent: x.damage?.floatsLen })) };
  }
  // predicate negative control: a synthetic spawn log containing a poison spawn must be flagged
  const synthetic = [{ damage: { dkind: "hit" } }, { damage: { dkind: "poison" } }].filter((x) => !legitimate(x.damage)).length;
  out["predicateNegativeControl"] = { syntheticIllegitimateFlagged: synthetic, expected: 1, ok: synthetic === 1 };
  return out;
}

// ---------------------------------------------------------------------------------------------------------------
// B4  S7: the real renderer's rain state vs Date.now() window, timezone, clock skew, and per-client lightning
// Hypotheses (declared first): (1) rain pixels follow floor(Date.now()/300000); (2) timezone does not matter;
// (3) a client whose clock is skewed across a window boundary renders a different sky; (4) two clients at the SAME epoch but
// different page-clock origins draw different drop phase and flash lightning at different instants.
const WIN = 300_000;
const frac = (n: number): number => { const v = Math.sin(n) * 43758.5453; return v - Math.floor(v); };
const wetOf = (win: number, seed: number): number => frac(win * 17.31 + seed);
const HILLS = 0.41; // RAIN_SEED.hills
async function weather(browser: import("playwright").Browser, base: string): Promise<unknown> {
  // pick windows with the same day phase: windows w and w+7k share (epoch mod 420000) for equal offsets within the window
  const w0 = Math.floor(EPOCH / WIN); const cand: { w: number; wet: number }[] = []; for (let k = 0; k < 7 * 80; k += 7) cand.push({ w: w0 + k, wet: wetOf(w0 + k, HILLS) });
  const heavy = cand.filter((c) => c.wet > 0.85).slice(0, 2), dry = cand.filter((c) => c.wet < 0.5).slice(0, 2), light = cand.find((c) => c.wet > 0.62 && c.wet <= 0.85);
  if (heavy.length < 2 || dry.length < 2) throw new Error("no suitable windows");
  const OFFSET_IN_WIN = 90_000; // mid-window
  const CAPTURE_FRAMES = 180; // T = perfOrigin + 3000 at capture
  const capture = async (dateNowAtCapture: number, opts: { perfOrigin?: number; tz?: string } = {}): Promise<{ img: number[]; mean: number }> => {
    const perfOrigin = opts.perfOrigin ?? 1000; const epochBase = dateNowAtCapture - (CAPTURE_FRAMES * (1000 / 60));
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1, ...(opts.tz ? { timezoneId: opts.tz } : {}) });
    const { clockInit } = await import("./sync-lib.ts");
    await ctx.addInitScript(clockInit(epochBase, 12345, perfOrigin)); await ctx.route((u) => !u.href.startsWith(base), (r) => r.abort());
    const page = await ctx.newPage(); await page.goto(`${base}/?test=1&probe=1`, { waitUntil: "load" }); await page.waitForFunction("!!window.__varath");
    const res = await page.evaluate((n) => { const w = window as never as Record<string, any>; w["__varath"].teleport(157, 160); w["__advance"](n); const cv = document.querySelector("canvas") as HTMLCanvasElement; const d = cv.getContext("2d")!.getImageData(0, 0, cv.width, cv.height).data; const out: number[] = []; let sum = 0; for (let i = 0; i < d.length; i += 16 * 4) { out.push(d[i]!, d[i + 1]!, d[i + 2]!); sum += d[i]! + d[i + 1]! + d[i + 2]!; } return { img: out, mean: sum / (d.length / 16 / 4 * 3) }; }, CAPTURE_FRAMES);
    await ctx.close(); return res;
  };
  const diff = (a: number[], b: number[]): number => { let n = 0; for (let i = 0; i < a.length; i += 3) { if (Math.abs(a[i]! - b[i]!) + Math.abs(a[i + 1]! - b[i + 1]!) + Math.abs(a[i + 2]! - b[i + 2]!) > 24) n++; } return n; };
  const at = (w: number, off = OFFSET_IN_WIN): number => w * WIN + off;
  const H1 = await capture(at(heavy[0]!.w)), H2 = await capture(at(heavy[1]!.w)), D1 = await capture(at(dry[0]!.w)), D2 = await capture(at(dry[1]!.w));
  const sameStateDiffs = { heavyVsHeavy: diff(H1.img, H2.img), dryVsDry: diff(D1.img, D2.img) };
  const diffStateDiffs = { heavyVsDry: diff(H1.img, D1.img), heavyVsDry2: diff(H2.img, D2.img) };
  // timezone: same epoch, two timezones
  const Tz1 = await capture(at(heavy[0]!.w), { tz: "Pacific/Auckland" }), Tz2 = await capture(at(heavy[0]!.w), { tz: "America/Los_Angeles" });
  // skew: same true instant 10 s before the end of the heavy window; client B 20 s fast -> next window (if dry/different)
  const nextWet = wetOf(heavy[0]!.w + 1, HILLS);
  const edge = (heavy[0]!.w + 1) * WIN - 10_000;
  const SkA = await capture(edge), SkB = await capture(edge + 20_000), SkC = await capture(edge + 1_000);
  // different page-clock origin, same epoch
  const O1 = await capture(at(heavy[0]!.w), { perfOrigin: 1000 }), O2 = await capture(at(heavy[0]!.w), { perfOrigin: 1000 + 137_000 });
  const rainyBase = { heavyWindowWet: heavy.map((h) => r1(h.wet, 3)), dryWindowWet: dry.map((d) => r1(d.wet, 3)), nextWindowWetAfterHeavy0: r1(nextWet, 3), lightWindow: light ? r1(light.wet, 3) : null };
  // lightning: validate the transcribed gate against real pixels and compare two clients
  const lightning = (now: number): boolean => Math.sin(now / 90) > 0 && frac(Math.floor(now / 4200) * 3.3) > 0.86;
  const FR = 1200; // 20 s of frames
  const detect = async (perfOrigin: number, epochAt: number): Promise<{ flashFrames: number[]; predicted: number[] }> => {
    const epochBase = epochAt; const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });
    const { clockInit } = await import("./sync-lib.ts");
    await ctx.addInitScript(clockInit(epochBase, 12345, perfOrigin)); await ctx.route((u) => !u.href.startsWith(base), (r) => r.abort());
    const page = await ctx.newPage(); await page.goto(`${base}/?test=1&probe=1`, { waitUntil: "load" }); await page.waitForFunction("!!window.__varath");
    const r = await page.evaluate((n) => { const w = window as never as Record<string, any>; w["__varath"].teleport(157, 160); w["__advance"](30); const cv = document.querySelector("canvas") as HTMLCanvasElement; const g = cv.getContext("2d")!; const means: number[] = []; const Ts: number[] = [];
      for (let f = 0; f < n; f++) { w["__advance"](1); Ts.push(performance.now()); const d = g.getImageData(8, 8, 48, 48).data; let s = 0; for (let i = 0; i < d.length; i += 4) s += d[i]! + d[i + 1]! + d[i + 2]!; means.push(s / (d.length / 4 * 3)); } return { means, Ts }; }, FR);
    await ctx.close();
    const base0 = med(r.means); const flash = r.means.map((m, i) => (m - base0 > 8 ? i : -1)).filter((i) => i >= 0);
    const pred = r.Ts.map((t, i) => (lightning(t) ? i : -1)).filter((i) => i >= 0);
    return { flashFrames: flash, predicted: pred };
  };
  // find a heavy window whose first 20 s contain at least one lightning block for client A (page times from perfOrigin)
  let lA: { flashFrames: number[]; predicted: number[] } | null = null, lB: { flashFrames: number[]; predicted: number[] } | null = null; let chosen: { w: number; originA: number } | null = null;
  for (const c of cand.filter((c2) => c2.wet > 0.85).slice(0, 6)) {
    for (const originA of [1000, 1000 + 21_000, 1000 + 42_000, 1000 + 63_000]) {
      const T0 = originA + 30 * (1000 / 60); let any = false; for (let f = 0; f < FR; f++) if (lightning(T0 + f * (1000 / 60))) { any = true; break; }
      if (any) { chosen = { w: c.w, originA }; break; }
    }
    if (chosen) break;
  }
  if (chosen) {
    const epochAt = chosen.w * WIN + 60_000;
    lA = await detect(chosen.originA, epochAt); lB = await detect(chosen.originA + 137_000, epochAt);
  }
  const overlap = (a: number[], b: number[]): number => { const sb = new Set(b); return a.filter((x) => sb.has(x)).length; };
  const lightningOut = lA && lB ? {
    clientA: { pageClockOriginMs: chosen!.originA, flashFramesDetected: lA.flashFrames.length, flashFramesPredictedByFormula: lA.predicted.length, detectedAndPredicted: overlap(lA.flashFrames, lA.predicted) },
    clientB: { pageClockOriginMs: chosen!.originA + 137_000, flashFramesDetected: lB.flashFrames.length, flashFramesPredictedByFormula: lB.predicted.length, detectedAndPredicted: overlap(lB.flashFrames, lB.predicted) },
    sameFrameCoincidenceAB: overlap(lA.flashFrames, lB.flashFrames), note: "same epoch, same true instant; only the page clock origin differs",
  } : { note: "no lightning block found in the scanned windows" };
  return {
    windows: rainyBase,
    pixelDiffCountsOfSampled: { ...sameStateDiffs, ...diffStateDiffs, sampledPixelsTotal: Math.floor(H1.img.length / 3) },
    timezoneDiff: diff(Tz1.img, Tz2.img),
    skew: { edgeWindowWetNext: r1(nextWet, 3), trueInstantVsNextWindowCrossing20sFast: diff(SkA.img, SkB.img), trueInstantVs1sFast: diff(SkA.img, SkC.img) },
    pageClockOriginDiff_sameEpoch: diff(O1.img, O2.img),
    lightning: lightningOut,
  };
}
void mean;
main().catch((e) => { console.error(e); process.exit(1); });
