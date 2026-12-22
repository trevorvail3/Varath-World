/**
 * tools/phase1-equivalence.ts
 * ---------------------------
 * Conversion Phase 1 rendering-equivalence evidence. Captures the PRODUCTION game canvas (#game) at fixed
 * positions, three viewports and two times of day, from deterministic pages (manual rAF stepper, fake
 * clock, seeded Math.random: see phase1-lib.ts), for:
 *   A  baseline   build of HEAD with the seam ABSENT              (dist-baseline)
 *   A2 baseline   a second, independent run (the NOISE FLOOR: must be 0 for the test to mean anything)
 *   B  seam build, flag OFF  (no query)
 *   C  seam build, flag ON   (?art=seam)
 *   D  seam build, flag ON at runtime then switched OFF (rollback), at the same spot
 * and pixel-diffs each against A. Boots through the game's own offline test seam (?test=1): no login,
 * no Supabase (nothing is mocked; the seam skips the network entirely).
 *
 *   npx tsx tools/phase1-equivalence.ts <baselineDist> <seamDist> [outDir=docs/v2/generated/phase1-seam]
 * Exit 1 if any diff is non-zero, or the noise floor is not zero (then the harness proves nothing).
 */
import { launchGuarded } from "./net-guard.ts";
import { mkdirSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { join } from "node:path";
import { chromium, type Browser, type Page } from "playwright";
import { CHROME, deterministicInit, serveDist } from "./phase1-lib.ts";

const [BASE_DIST = "", SEAM_DIST = "", OUT = "docs/v2/generated/phase1-seam"] = process.argv.slice(2);
if (!BASE_DIST || !SEAM_DIST) { console.error("usage: phase1-equivalence.ts <baselineDist> <seamDist> [outDir]"); process.exit(2); }
mkdirSync(OUT, { recursive: true });

const VIEWPORTS: { name: string; w: number; h: number; dpr: number; mobile: boolean }[] = [
  { name: "desktop-1280x800@1", w: 1280, h: 800, dpr: 1, mobile: false },
  { name: "phone-390x844@3", w: 390, h: 844, dpr: 3, mobile: true },
  { name: "landscape-844x390@2", w: 844, h: 390, dpr: 2, mobile: true },
];
// World tiles (see docs/v2/VERTICAL_SLICE_VISUAL_SPEC.md and tools/shots.ts): spawn / Aldric, the Knuckle ore
// plateau (rocks at x156-158,y156-166), Ironvale's market, and open wild country for the plain-terrain path.
const SPOTS: [string, number, number][] = [["spawn", 160, 163], ["knuckle-plateau", 157, 160], ["ironvale", 193, 199], ["wild-hills", 95, 245]];
const HOURS: [string, number][] = [["noon", 0.5], ["night", 0.02]];
const ONLY_VP = process.env["P1_VP"]; // e.g. P1_VP=0 for a quick single-viewport iteration
const SETTLE_FIRST = 240, SETTLE = 150; // 60 fps frames of fake time after boot / after each teleport

interface Frame { w: number; h: number; rgba: Buffer; png: Buffer; shotSha: string; errors: string[] }
const errors = new Map<Page, string[]>();

async function open(browser: Browser, base: string, query: string, vp: (typeof VIEWPORTS)[number], phase: number): Promise<Page> {
  const ctx = await browser.newContext({ viewport: { width: vp.w, height: vp.h }, deviceScaleFactor: vp.dpr, isMobile: vp.mobile, hasTouch: vp.mobile, reducedMotion: "reduce" });
  await ctx.addInitScript(deterministicInit(phase));
  // Nothing leaves the machine: every request outside the local server (Supabase, web fonts) is aborted at once,
  // so no network completion races the frame stepper. (The ?test=1 seam is offline anyway.)
  await ctx.route((u) => !u.href.startsWith(base), (r) => r.abort());
  const page = await ctx.newPage(); const errs: string[] = []; errors.set(page, errs);
  page.on("pageerror", (e) => errs.push(e.message));
  await page.goto(`${base}/?test=1${query}`, { waitUntil: "load" });
  await page.waitForFunction("!!window.__varath", null, { timeout: 30_000 });
  await page.evaluate((n) => (window as never as { __advance(n: number): void }).__advance(n), SETTLE_FIRST);
  return page;
}
async function settleAt(page: Page, x: number, y: number, frames: number): Promise<void> {
  await page.evaluate(([tx, ty, n]) => { const w = window as never as { __varath: { teleport(a: number, b: number): void }; __advance(n: number): void }; w.__varath.teleport(tx!, ty!); w.__advance(n!); }, [x, y, frames]);
}
async function grab(page: Page, withShot: boolean): Promise<Frame> {
  const r = await page.evaluate(() => {
    const c = document.getElementById("game") as HTMLCanvasElement; const d = c.getContext("2d")!.getImageData(0, 0, c.width, c.height).data;
    let s = ""; for (let i = 0; i < d.length; i += 0x8000) s += String.fromCharCode(...d.subarray(i, i + 0x8000));
    return { w: c.width, h: c.height, b64: btoa(s), png: c.toDataURL("image/png").split(",")[1]! };
  });
  const shot = withShot ? await page.screenshot({ animations: "disabled", caret: "hide" }) : Buffer.alloc(0);
  return { w: r.w, h: r.h, rgba: Buffer.from(r.b64, "base64"), png: Buffer.from(r.png, "base64"), shotSha: createHash("sha256").update(shot).digest("hex").slice(0, 16), errors: errors.get(page) ?? [] };
}
function diff(a: Frame, b: Frame): { sameSize: boolean; pixels: number; differing: number; maxDelta: number; sumAbs: number } {
  if (a.w !== b.w || a.h !== b.h) return { sameSize: false, pixels: a.w * a.h, differing: -1, maxDelta: -1, sumAbs: -1 };
  let differing = 0, maxDelta = 0, sumAbs = 0; const n = a.w * a.h;
  for (let i = 0; i < n * 4; i += 4) {
    let m = 0;
    for (let k = 0; k < 4; k++) { const d = Math.abs(a.rgba[i + k]! - b.rgba[i + k]!); sumAbs += d; if (d > m) m = d; }
    if (m > 0) { differing++; if (m > maxDelta) maxDelta = m; }
  }
  return { sameSize: true, pixels: n, differing, maxDelta, sumAbs };
}
const hashRgba = (f: Frame): string => createHash("sha256").update(f.rgba).digest("hex").slice(0, 16);

async function main(): Promise<void> {
  const A = await serveDist(BASE_DIST), S = await serveDist(SEAM_DIST);
  const browser = await launchGuarded(chromium, { executablePath: CHROME });
  const rows: Record<string, unknown>[] = []; const runtime: Record<string, unknown>[] = [];
  let bad = 0; let framesCompared = 0; const pageErrors: Record<string, number> = {};
  try {
    for (const vp of VIEWPORTS) for (const [hname, phase] of HOURS) {
      if (ONLY_VP !== undefined && VIEWPORTS[Number(ONLY_VP)] !== vp) continue;
      const pa = await open(browser, A.base, "", vp, phase), pa2 = await open(browser, A.base, "", vp, phase);
      const pb = await open(browser, S.base, "", vp, phase), pc = await open(browser, S.base, "&art=seam", vp, phase);
      const modes = await Promise.all([pb, pc].map((p) => p.evaluate(() => (window as never as { __varath: { art: { get(): string } } }).__varath.art.get())));
      console.log(`${vp.name} ${hname}: seam-build modes at boot: flag-off page=${modes[0]}, ?art=seam page=${modes[1]}`);
      if (modes[0] !== "legacy" || modes[1] !== "seam") { console.error("  FAIL: unexpected boot modes"); bad++; }
      for (const [sname, x, y] of SPOTS) {
        const shot = sname === "spawn" || sname === "ironvale";
        const frames: Record<string, Frame> = {};
        for (const [k, p] of [["A", pa], ["A2", pa2], ["B", pb], ["C", pc]] as const) { await settleAt(p, x, y, SETTLE); frames[k] = await grab(p, shot); }
        const stats = await pc.evaluate(() => (window as never as { __varath: { art: { stats: Record<string, number> } } }).__varath.art.stats);
        const base = frames["A"]!;
        const row: Record<string, unknown> = { viewport: vp.name, hour: hname, spot: sname, canvas: `${base.w}x${base.h}`, sha16: hashRgba(base), seamCallsFlagOn: { ...stats } };
        for (const k of ["A2", "B", "C"] as const) {
          const d = diff(base, frames[k]!); framesCompared++;
          row[`${k}_vs_A`] = d; row[`${k}_screenshotSameAsA`] = frames[k]!.shotSha === base.shotSha || !shot;
          if (!d.sameSize || d.differing !== 0) bad++;
        }
        // a non-trivial frame, not a blank canvas
        const colours = new Set<number>(); for (let i = 0; i < base.rgba.length; i += 4 * 97) colours.add(base.rgba.readUInt32LE(i));
        row["distinctColoursSampled"] = colours.size;
        if (colours.size < 50) { console.error(`  FAIL: ${vp.name} ${hname} ${sname} frame looks blank`); bad++; }
        rows.push(row);
        console.log(`  ${sname.padEnd(16)} ${base.w}x${base.h} A2:${(row["A2_vs_A"] as { differing: number }).differing} B:${(row["B_vs_A"] as { differing: number }).differing} C:${(row["C_vs_A"] as { differing: number }).differing} differing px; colours~${colours.size}`);
        if (hname === "noon" && (vp.name.startsWith("desktop") || vp.name.startsWith("phone")) && (sname === "spawn" || sname === "knuckle-plateau" || sname === "ironvale")) {
          writeFileSync(join(OUT, `${vp.name}-${sname}-${hname}.png`), base.png);
        }
      }
      // D: rollback at runtime on the flag-on page: it has been rendering through the seam; switch to legacy,
      // return to a spot, and compare with baseline at the same spot.
      {
        const [sname, x, y] = SPOTS[2]!;
        const art = (p: Page, m?: string) => p.evaluate((mm) => { const a = (window as never as { __varath: { art: { get(): string; set(m: string): void } } }).__varath.art; if (mm) a.set(mm); return a.get(); }, m);
        const stats = (p: Page) => p.evaluate(() => ({ ...(window as never as { __varath: { art: { stats: Record<string, number> } } }).__varath.art.stats }));
        const before = await art(pc);
        const calls0 = await stats(pc);
        await settleAt(pc, x, y, SETTLE);
        const calls1 = await stats(pc);
        const seamExercised = calls1["object"]! > calls0["object"]! && calls1["player"]! > calls0["player"]! && calls1["terrain"]! > calls0["terrain"]!;
        // Fresh flag-on page and a fresh baseline page, driven identically (same teleports, same frame counts); the
        // flag-on page is switched to legacy at runtime after its first stop and then moves on to the compared spot.
        const pa3 = await open(browser, A.base, "", vp, phase), pd = await open(browser, S.base, "&art=seam", vp, phase);
        await settleAt(pd, 160, 163, SETTLE);
        const atRollback = await stats(pd);
        const rolled = await art(pd, "legacy");
        await settleAt(pd, x, y, SETTLE); await settleAt(pa3, 160, 163, SETTLE); await settleAt(pa3, x, y, SETTLE);
        const dd = diff(await grab(pa3, false), await grab(pd, false));
        const afterRollback = await stats(pd);
        const stopped = JSON.stringify(atRollback) === JSON.stringify(afterRollback);
        runtime.push({ viewport: vp.name, hour: hname, spot: sname, modeBeforeSwitch: before, modeAfterSwitch: rolled, seamHooksExercisedWhileOn: seamExercised, seamCallsAtRollback: atRollback, seamCallsAfter150MoreFrames: afterRollback, seamCallsStoppedAfterRollback: stopped, rollbackDiffVsBaseline: dd });
        if (!seamExercised || !stopped || !dd.sameSize || dd.differing !== 0 || rolled !== "legacy") bad++;
        console.log(`  rollback(D): on->legacy, seam hooks exercised while on=${seamExercised}, seam calls stopped after rollback=${stopped}; legacy-after-seam vs baseline differing px = ${dd.differing}`);
        await pa3.context().close(); await pd.context().close();
      }
      for (const [k, p] of [["A", pa], ["A2", pa2], ["B", pb], ["C", pc]] as const) { pageErrors[`${vp.name}/${hname}/${k}`] = errors.get(p)?.length ?? 0; await p.context().close(); }
    }
  } finally { await browser.close(); A.server.close(); S.server.close(); }
  const noiseFloorZero = rows.every((r) => (r["A2_vs_A"] as { differing: number }).differing === 0);
  const summary = {
    generated: new Date().toISOString(), baselineDist: BASE_DIST, seamDist: SEAM_DIST,
    method: "game boots via its ?test=1 offline seam (no login, no Supabase); deterministic page: manual rAF, fake clock, seeded Math.random; canvas readback of #game; diff = pixels where any RGBA channel differs",
    framesCompared, rowsCaptured: rows.length, noiseFloorZero, failures: bad, pageErrors, rows, rollbackRuns: runtime,
  };
  writeFileSync(join(OUT, "equivalence.json"), JSON.stringify(summary, null, 1));
  console.log(`\ncaptured ${rows.length} scenarios, ${framesCompared} diffs; noise floor zero: ${noiseFloorZero}; failures: ${bad}`);
  process.exit(bad === 0 && noiseFloorZero ? 0 : 1);
}
main().catch((e) => { console.error(e); process.exit(1); });
