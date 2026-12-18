/**
 * sims/artseam.ts
 * ---------------
 * Conversion Phase 1 checks for the art seam (src/client/art): flag parsing and default, provider
 * delegation (legacy = the original call, seam = counted pass-through), runtime rollback, storage-blocked
 * safety, the integer-scale scaffolding, and static guards on where the hooks live.
 *
 *   npx tsx sims/artseam.ts      (exit 1 on any failure)
 */
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { resolveArtMode, ART_KEY } from "../src/client/art/flag.ts";
import {
  activeArt, getArtMode, setArtMode, resetArtMode, seamStats,
  LegacyArtProvider, SeamArtProvider, type ObjectDrawReq, type PlayerDrawReq, type TerrainBlitReq,
} from "../src/client/art/provider.ts";
import { INT_SCALE_STEPS, pickIntScale, isDeviceAligned, snapToDevice } from "../src/client/art/intScale.ts";

const fails: string[] = [];
let n = 0;
const check = (ok: boolean, msg: string): void => { n++; if (!ok) fails.push(msg); };
function setStorage(get: () => unknown): void { Object.defineProperty(globalThis, "localStorage", { configurable: true, get }); }
function setLocation(search: string | null): void {
  if (search === null) { delete (globalThis as Record<string, unknown>)["location"]; return; }
  Object.defineProperty(globalThis, "location", { configurable: true, value: { search } });
}

// --- 1. Flag parsing: default off, explicit seam, escape hatch, fail closed. ---
check(resolveArtMode("", null) === "legacy", "default (no query, no storage) must be legacy");
check(resolveArtMode(undefined, undefined) === "legacy", "undefined inputs must be legacy");
check(resolveArtMode("?art=seam", null) === "seam", "?art=seam must enable the seam");
check(resolveArtMode("?x=1&art=SEAM", null) === "seam", "value is case-insensitive");
check(resolveArtMode("", "seam") === "seam", "stored seam must enable the seam");
check(resolveArtMode("?art=legacy", "seam") === "legacy", "?art=legacy must override stored seam (rollback hatch)");
check(resolveArtMode("?art=off", "seam") === "legacy", "?art=off must override stored seam");
check(resolveArtMode("?art=0", "seam") === "legacy", "?art=0 must override stored seam");
check(resolveArtMode("?art=bogus", "seam") === "legacy", "unknown query value fails closed to legacy");
check(resolveArtMode("", "bogus") === "legacy", "unknown stored value fails closed to legacy");
check(resolveArtMode("?test=1", null) === "legacy", "unrelated params leave the default");
check(resolveArtMode("%E0%A4%A", "seam") === "seam" || resolveArtMode("%E0%A4%A", "seam") === "legacy", "malformed query does not throw");

// --- 2. Provider delegation with a recording 2D context. ---
function fakeG(): { g: CanvasRenderingContext2D; calls: unknown[][] } {
  const calls: unknown[][] = [];
  const g = { drawImage: (...a: unknown[]) => { calls.push(a); } } as unknown as CanvasRenderingContext2D;
  return { g, calls };
}
{
  const { g } = fakeG();
  const oreq = { g, px: 1, py: 2, now: 3 } as unknown as ObjectDrawReq;
  const preq = { g, now: 4 } as unknown as PlayerDrawReq;
  let oSeen: ObjectDrawReq | null = null, pSeen: PlayerDrawReq | null = null, oN = 0, pN = 0;
  const legacyO = (r: ObjectDrawReq): void => { oSeen = r; oN++; };
  const legacyP = (r: PlayerDrawReq): void => { pSeen = r; pN++; };

  LegacyArtProvider.drawObject(oreq, legacyO); LegacyArtProvider.drawPlayer(preq, legacyP);
  check(oN === 1 && oSeen === oreq, "LegacyArtProvider.drawObject calls the original once with the same request");
  check(pN === 1 && pSeen === preq, "LegacyArtProvider.drawPlayer calls the original once with the same request");

  const before = { ...seamStats };
  SeamArtProvider.drawObject(oreq, legacyO); SeamArtProvider.drawPlayer(preq, legacyP);
  check(oN === 2 && pN === 2, "SeamArtProvider (Phase 1 pass-through) still calls the original exactly once");
  check(seamStats.object === before.object + 1 && seamStats.player === before.player + 1, "seam provider counts its hook calls");

  const mk = (): { req: TerrainBlitReq; calls: unknown[][] } => {
    const f = fakeG();
    const chunk = {} as HTMLCanvasElement;
    return { calls: f.calls, req: { g: f.g, chunk, sx: 80, sy: 80, sw: 640, sh: 640, dx: -3.5, dy: 7.25, dw: 320, dh: 320 } };
  };
  const a = mk(), b = mk();
  LegacyArtProvider.blitTerrainChunk(a.req); SeamArtProvider.blitTerrainChunk(b.req);
  const want = (r: TerrainBlitReq): unknown[] => [r.chunk, r.sx, r.sy, r.sw, r.sh, r.dx, r.dy, r.dw, r.dh];
  check(JSON.stringify(a.calls[0]) === JSON.stringify(want(a.req)) && a.calls[0]!.length === 9, "legacy terrain blit is the original 9-argument drawImage");
  check(JSON.stringify(b.calls[0]) === JSON.stringify(want(b.req)), "seam terrain blit passes the identical drawImage arguments (no snapping in Phase 1)");
}

// --- 3. Mode resolution, runtime toggle, rollback. ---
{
  setStorage(() => ({ getItem: () => null }));
  setLocation("");
  resetArtMode();
  check(getArtMode() === "legacy" && activeArt() === LegacyArtProvider, "boot default is the legacy provider");

  setLocation("?art=seam"); resetArtMode();
  check(getArtMode() === "seam" && activeArt() === SeamArtProvider, "?art=seam at boot selects the seam provider");
  setArtMode("legacy");
  check(activeArt() === LegacyArtProvider, "runtime switch back to legacy restores the original provider (rollback)");
  setArtMode("seam");
  check(activeArt() === SeamArtProvider, "runtime switch to seam works");

  // Reload with the flag removed: the next boot resolves to legacy again.
  setLocation(""); resetArtMode();
  check(activeArt() === LegacyArtProvider, "reload without the flag returns to legacy");

  // Stored flag, then cleared.
  setStorage(() => ({ getItem: (k: string) => (k === ART_KEY ? "seam" : null) })); resetArtMode();
  check(getArtMode() === "seam", "stored varath-art=seam enables the seam");
  setStorage(() => ({ getItem: () => null })); resetArtMode();
  check(getArtMode() === "legacy", "clearing the stored value restores legacy");

  // Storage blocked (SecurityError): must not throw, must be legacy.
  setStorage(() => { throw new Error("SecurityError"); }); resetArtMode();
  let threw = false, m = "";
  try { m = getArtMode(); } catch { threw = true; }
  check(!threw && m === "legacy", "blocked storage must not throw and defaults to legacy");

  setLocation(null); setStorage(() => ({ getItem: () => null })); resetArtMode();
  check(getArtMode() === "legacy", "no `location` global (node) defaults to legacy");
}

// --- 4. Integer-scale scaffolding (pure, unused by the renderer in Phase 1). ---
check(INT_SCALE_STEPS.join() === "1,2,3", "provisional steps are 1,2,3");
check(pickIntScale(0.6) === 1 && pickIntScale(1.99) === 1 && pickIntScale(2) === 2 && pickIntScale(2.4) === 2 && pickIntScale(3.7) === 3, "pickIntScale picks the largest step not above the request, min 1");
check(isDeviceAligned(2, 1) && isDeviceAligned(2, 1.5) && !isDeviceAligned(1, 1.25) && isDeviceAligned(3, 3), "isDeviceAligned: step*dpr must be whole");
check(snapToDevice(1.26, 2) === 1.5 && snapToDevice(1.24, 2) === 1 && snapToDevice(5, 0) === 5, "snapToDevice rounds to the device grid; zero scale is a no-op");

// --- 5. Static guards. ---
const read = (p: string): string => readFileSync(p, "utf8");
const render = read("src/client/render.ts");
check((render.match(/(?<![.\w])drawObject\(/g) ?? []).length === 2, "render.ts: drawObject appears only as its definition and the single legacy thunk call");
check((render.match(/(?<![.\w])drawPlayer\(/g) ?? []).length === 2, "render.ts: drawPlayer appears only as its definition and the single legacy thunk call");
check(/art\.drawObject\(r, legacyDrawObject\)/.test(render) && /art\.drawPlayer\(r, legacyDrawPlayer\)/.test(render) && /art\.blitTerrainChunk\(tb\)/.test(render), "render.ts routes the three hooks through the provider");
for (const dir of ["src/core", "server"]) {
  const walk = (d: string): string[] => readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(d, e.name)) : e.name.endsWith(".ts") ? [join(d, e.name)] : []));
  const bad = walk(dir).filter((f) => /client\/art|\/art\/(flag|provider|intScale)/.test(read(f)));
  check(bad.length === 0, `${dir} must not import the art seam (${bad.join(",")})`);
}
for (const f of readdirSync("src/client/art")) {
  const t = read(join("src/client/art", f));
  check(!/localStorage\.getItem/.test(t), `art/${f}: reads go through readPref (storage-blocked safe)`);
  check(!/Math\.random|Date\.now/.test(t.replace(/\/\*[\s\S]*?\*\//g, "")), `art/${f}: no Math.random / Date.now`);
  check(!/src\/lab|\.\.\/\.\.\/lab|\/lab\//.test(t.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "")), `art/${f}: imports nothing from src/lab`);
}

console.log(`artseam: ${n} checks, ${fails.length} failed`);
for (const f of fails) console.log("  FAIL:", f);
process.exit(fails.length ? 1 : 0);
