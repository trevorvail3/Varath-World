/**
 * tools/phase1-flag-check.ts
 * --------------------------
 * Independent-review check of the Phase 1 art-seam flag lifecycle in a REAL browser against a built dist:
 * default, ?art=seam, localStorage persistence across reload, removal + reload (rollback), ?art=legacy escape
 * hatch over stored seam, junk values fail closed, blocked storage, runtime switch, and that the test handle
 * (window.__varath) does not exist without ?test=1.
 *   npx tsx tools/phase1-flag-check.ts <seamDist>      exit 1 on any failure
 */
import { launchGuarded } from "./net-guard.ts";
import { chromium, type Page } from "playwright";
import { CHROME, serveDist } from "./phase1-lib.ts";

const [DIST = ""] = process.argv.slice(2);
if (!DIST) { console.error("usage: phase1-flag-check.ts <seamDist>"); process.exit(2); }
let n = 0; const fails: string[] = [];
const check = (ok: boolean, m: string): void => { n++; console.log(`${ok ? "ok  " : "FAIL"} ${m}`); if (!ok) fails.push(m); };
type W = { __varath?: { art: { get(): string; set(m: string): void; stats: Record<string, number> } } };

async function main(): Promise<void> {
  const { server, base } = await serveDist(DIST);
  const browser = await launchGuarded(chromium, { executablePath: CHROME });
  const ctx = await browser.newContext({ viewport: { width: 1000, height: 700 } });
  await ctx.route((u) => !u.href.startsWith(base), (r) => r.abort());
  const page = await ctx.newPage(); const errs: string[] = []; page.on("pageerror", (e) => errs.push(e.message));
  const mode = async (p: Page): Promise<string> => { await p.waitForFunction("!!window.__varath"); await p.waitForTimeout(400); return p.evaluate(() => (window as never as W).__varath!.art.get()); };
  const go = async (q: string): Promise<void> => { await page.goto(`${base}/?test=1${q}`, { waitUntil: "load" }); };

  await go(""); check(await mode(page) === "legacy", "default: legacy");
  check(await page.evaluate(() => localStorage.getItem("varath-art")) === null, "default: nothing persisted");
  await go("&art=seam"); check(await mode(page) === "seam", "?art=seam: seam");
  check(await page.evaluate(() => localStorage.getItem("varath-art")) === null, "?art=seam does not persist by itself");
  const s1 = await page.evaluate(() => ({ ...(window as never as W).__varath!.art.stats }));
  await page.evaluate(() => (window as never as W).__varath!.art.set("legacy"));
  await page.waitForTimeout(500);
  const s2 = await page.evaluate(() => ({ ...(window as never as W).__varath!.art.stats }));
  const s3 = (await page.waitForTimeout(500), await page.evaluate(() => ({ ...(window as never as W).__varath!.art.stats })));
  check(s1.object! > 0 && s1.player! > 0 && s1.terrain! > 0, "seam on: hooks counted");
  check(JSON.stringify(s2) === JSON.stringify(s3), "runtime rollback: counters frozen after switch");
  await page.evaluate(() => localStorage.setItem("varath-art", "seam")); await go("");
  check(await mode(page) === "seam", "stored seam survives reload");
  await go("&art=legacy"); check(await mode(page) === "legacy", "?art=legacy overrides stored seam");
  await go("&art=bogus"); check(await mode(page) === "legacy", "?art=bogus overrides stored seam, fails closed");
  await go("&art="); check(await mode(page) === "legacy", "?art= (empty) overrides stored seam");
  await go("&art=SEAM"); check(await mode(page) === "seam", "?art=SEAM case-insensitive");
  await page.evaluate(() => localStorage.setItem("varath-art", "garbage")); await go(""); check(await mode(page) === "legacy", "stored garbage fails closed");
  await page.evaluate(() => localStorage.setItem("varath-art", "seam")); await page.evaluate(() => localStorage.removeItem("varath-art")); await go("");
  check(await mode(page) === "legacy", "remove stored key + reload: rolled back to legacy");
  // storage blocked: getItem throws
  const ctx2 = await browser.newContext(); await ctx2.route((u) => !u.href.startsWith(base), (r) => r.abort());
  await ctx2.addInitScript("Object.defineProperty(window,'localStorage',{get(){throw new Error('blocked')}})");
  const p2 = await ctx2.newPage(); const e2: string[] = []; p2.on("pageerror", (e) => e2.push(e.message));
  await p2.goto(`${base}/?test=1&art=seam`, { waitUntil: "load" });
  check(await mode(p2) === "seam", "storage blocked + ?art=seam: still seam, no crash");
  await p2.goto(`${base}/?test=1`, { waitUntil: "load" });
  check(await mode(p2) === "legacy", "storage blocked, no query: legacy");
  // production exposure: without ?test the handle must not exist
  await page.goto(`${base}/?art=seam`, { waitUntil: "load" }); await page.waitForTimeout(1500);
  check(await page.evaluate(() => (window as never as W).__varath === undefined), "no ?test=1: window.__varath is undefined (art handle not exposed)");
  check(errs.length === 0 && e2.length === 0, `no page errors (${errs.length + e2.length})`);
  await browser.close(); server.close();
  console.log(`\n${n} checks, ${fails.length} failed`); process.exit(fails.length ? 1 : 0);
}
main().catch((e) => { console.error(e); process.exit(1); });
