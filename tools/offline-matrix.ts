/**
 * tools/offline-matrix.ts  (registry C1.17, also exercises C1.15 a/c and C1.2/C1.3/C1.6 in a real browser)
 * Offline gameplay and recovery matrix against the BUILT game (dist/), served from a loopback static
 * server, driven by guarded Chromium (tools/sw-harness.ts). Automated browser runs are not human play
 * and not physical-device validation.
 *
 *   npm run build && npx tsx tools/offline-matrix.ts            # all cases, must all pass
 *   npx tsx tools/offline-matrix.ts --dist <pre-change dist> --negative          # online: d1 d2 e f MUST fail
 *   npx tsx tools/offline-matrix.ts --dist <pre-change dist> --negative-offline  # offline enforced: a b c MUST fail
 * Cases: a new profile cold start offline | b existing profile cold start offline | c kill mid-session,
 * reopen offline | d1 damaged primary recovers from backup, d2 both slots damaged => recovery screen
 * (never a new profile) + import restore, d3 start-new keeps the damaged bytes | e storage cleared but
 * cache present => "no save found" | f quota-full during play => "not saved" indicator, clears |
 * g1 offline progress then online => pushed, nothing lost | g2 diverged => asked, both kept.
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import type { BrowserContext, Page } from "playwright";
import { backendHost, guardReport } from "./net-guard.ts";
import { launchOfflineBrowser } from "./sw-harness.ts";
import { startStatic } from "./offline/static-server.ts";
import { buildExport, encodeSlot } from "../src/client/saveCore.ts";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const argv = process.argv.slice(2);
const NEG_ONLINE = argv.includes("--negative");          // pre-change build, online: d1 d2 e f must fail
const NEG_OFFLINE = argv.includes("--negative-offline");  // pre-change build, offline enforced: a b c must fail
const NEG = NEG_ONLINE || NEG_OFFLINE;
const di = argv.indexOf("--dist");
const DIST = resolve(di >= 0 ? argv[di + 1]! : join(ROOT, "dist"));
const HAS_SW = !NEG;
const ONLY = argv.includes("--only") ? argv[argv.indexOf("--only") + 1]! : "";
const ACC = "varath-world-save-v1::__offline__";
const BAK = "varath-world-aux::bak::__offline__";

const server = await startStatic(DIST);
const { browser } = await launchOfflineBrowser();
const results: { id: string; ok: boolean; note: string }[] = [];
const sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));

async function newCtx(): Promise<BrowserContext> {
  const c = await browser.newContext({ viewport: { width: 1000, height: 640 }, serviceWorkers: "allow" });
  c.on("page", (p) => p.on("dialog", (d) => void d.accept()));
  return c;
}
const GAME = (extra = ""): string => `${server.url}/?test=1&sw=1${extra}`;
const booted = (p: Page, t = 25_000): Promise<unknown> => p.waitForFunction(() => !!(window as unknown as { __varath?: unknown }).__varath, undefined, { timeout: t });
const gold = (p: Page): Promise<number> => p.evaluate(() => (window as unknown as { __varath: { bridge: { state: { player: { gold: number } } } } }).__varath.bridge.state.player.gold);
const setGold = (p: Page, n: number): Promise<void> => p.evaluate((v) => { (window as unknown as { __varath: { bridge: { state: { player: { gold: number } } } } }).__varath.bridge.state.player.gold = v; }, n);
const ls = (p: Page, k: string): Promise<string | null> => p.evaluate((key) => localStorage.getItem(key), k);
const savedGold = async (p: Page): Promise<number | null> => { const t = await ls(p, ACC); try { return t ? (JSON.parse(t).gold as number) : null; } catch { return null; } };
const waitSaved = (p: Page, n: number): Promise<unknown> => p.waitForFunction(([k, v]) => { try { return JSON.parse(localStorage.getItem(k as string) ?? "null")?.gold === v; } catch { return false; } }, [ACC, n], { timeout: 12_000 });
const waitBoth = (p: Page): Promise<unknown> => NEG ? Promise.resolve() : p.waitForFunction(([a, b]) => !!localStorage.getItem(a as string) && !!localStorage.getItem(b as string), [ACC, BAK], { timeout: 12_000 });

/** Install the worker online and wait until the whole shell is precached. Returns the playing page. */
async function installOnline(ctx: BrowserContext): Promise<Page> {
  const page = await ctx.newPage();
  await page.goto(GAME());
  await booted(page);
  if (HAS_SW) {
    const want = (await (await fetch(server.url + "/precache-manifest.json")).json() as { files: string[] }).files.length;
    const end = Date.now() + 60_000;
    for (;;) { // poll from node: waitForFunction does not await an async predicate
      const ok = await page.evaluate(async (n) => {
        const ks = (await caches.keys()).filter((k) => k.startsWith("vw-shell-"));
        if (ks.length !== 1) return false;
        const reg = await navigator.serviceWorker.getRegistration();
        return reg?.active?.state === "activated" && (await (await caches.open(ks[0]!)).keys()).length >= n;
      }, want);
      if (ok) break;
      if (Date.now() > end) throw new Error("service worker never finished precaching the shell");
      await sleep(400);
    }
  }
  return page;
}
const crash = async (ctx: BrowserContext, p: Page): Promise<void> => { const s = await ctx.newCDPSession(p); void s.send("Page.crash").catch(() => undefined); await sleep(1000); };
const goOffline = async (ctx: BrowserContext): Promise<void> => { if (!NEG_ONLINE) await ctx.setOffline(true); };
async function coldStart(ctx: BrowserContext, extra = ""): Promise<Page> {
  const p = await ctx.newPage();
  if (process.env["DEBUG_MATRIX"]) { p.on("pageerror", (e) => console.log("  pageerror:", e.message.slice(0, 200))); p.on("console", (m) => { if (m.type() === "error" || m.type() === "warning") console.log("  console:", m.text().slice(0, 200)); }); p.on("requestfailed", (r) => console.log("  reqfailed:", r.url().slice(0, 100))); }
  server.resetHits();
  await p.goto(GAME(extra), { timeout: 12_000 }).catch(() => undefined);
  return p;
}
const bodyText = (p: Page): Promise<string> => p.evaluate(() => document.body.innerText).catch(() => "");

async function run(id: string, fn: () => Promise<string>): Promise<void> {
  const t0 = Date.now();
  if (ONLY && !id.startsWith(ONLY)) return;
  try { const note = await Promise.race([fn(), new Promise<string>((_, rej) => setTimeout(() => rej(new Error("case timed out after 150 s")), 150_000))]); results.push({ id, ok: true, note }); console.log(`PASS ${id} (${Date.now() - t0} ms) ${note}`); }
  catch (e) { const m = String((e as Error)?.message ?? e).split("\n")[0]!.slice(0, 200); results.push({ id, ok: false, note: m }); console.log(`FAIL ${id} (${Date.now() - t0} ms) ${m}`); }
}
const must = (ok: boolean, msg: string): void => { if (!ok) throw new Error(msg); };

// ---------------------------------------------------------------------------------------------
await run("a new profile, cold start offline", async () => {
  const ctx = await newCtx();
  const warm = await installOnline(ctx); await sleep(Number(process.env["WARM_MS"] ?? 0)); await warm.close();
  await goOffline(ctx);
  const p = await coldStart(ctx);
  await booted(p, 15_000);
  must(server.hits.length === 0, `server was hit ${server.hits.length} time(s): ${server.hits.slice(0, 3).join(",")}`);
  const t1 = await p.evaluate(() => (window as unknown as { __varath: { bridge: { state: { tickCount: number } } } }).__varath.bridge.state.tickCount);
  await sleep(1500);
  const t2 = await p.evaluate(() => (window as unknown as { __varath: { bridge: { state: { tickCount: number } } } }).__varath.bridge.state.tickCount);
  must(t2 > t1, "world is not ticking");
  must(await p.evaluate(() => navigator.onLine === false), "context is not offline");
  await ctx.close();
  return `0 server hits, ticks ${t1}->${t2}`;
});

await run("b existing profile, cold start offline", async () => {
  const ctx = await newCtx();
  const p0 = await installOnline(ctx);
  await setGold(p0, 4242); await waitSaved(p0, 4242); await p0.close();
  await goOffline(ctx);
  const p = await coldStart(ctx);
  await booted(p, 15_000);
  must(server.hits.length === 0, `server hit ${server.hits.length}x`);
  must((await gold(p)) === 4242, `restored gold ${await gold(p)} != 4242`);
  await ctx.close();
  return "gold 4242 restored, 0 server hits";
});

await run("c kill mid-session, reopen offline", async () => {
  const ctx = await newCtx();
  const p0 = await installOnline(ctx);
  await setGold(p0, 1001); await waitSaved(p0, 1001);
  await setGold(p0, 1002); await goOffline(ctx); await crash(ctx, p0); // killed before the next autosave tick: no pagehide, no save
  const p = await coldStart(ctx);
  await booted(p, 15_000);
  const g = await gold(p);
  must(g === 1001 || g === 1002, `reopened with gold ${g}: lost more than one autosave interval`);
  await ctx.close();
  return `reopened with gold ${g} (last autosave 1001, unsaved 1002): within one interval`;
});

await run("d1 damaged primary recovers from the backup slot", async () => {
  const ctx = await newCtx();
  const p0 = await installOnline(ctx);
  await setGold(p0, 3131); await waitSaved(p0, 3131); await waitBoth(p0);
  await p0.evaluate((k) => localStorage.setItem(k, '{"version":1,"skills":{"mining":'), ACC);
  await goOffline(ctx);
  await crash(ctx, p0);
  const p = await coldStart(ctx);
  await booted(p, 15_000);
  must((await gold(p)) === 3131, `recovered gold ${await gold(p)}`);
  const kept = await p.evaluate(() => Object.keys(localStorage).filter((k) => k.includes("::quar")));
  must(kept.length >= 1, "damaged bytes were not kept under a quarantine key");
  must(/set aside/i.test(await bodyText(p)), "the player was not told a damaged copy was set aside");
  await ctx.close();
  return `played from backup (gold 3131), damaged copy kept in ${kept[0]}, player told`;
});

await run("d2 both slots damaged: recovery screen, never a new profile; import restores", async () => {
  const ctx = await newCtx();
  const p0 = await installOnline(ctx);
  await setGold(p0, 5151); await waitSaved(p0, 5151); await waitBoth(p0);
  const good = JSON.parse((await ls(p0, ACC))!) as Record<string, unknown>;
  delete good["_vw"];
  const exportText = buildExport(good, "Restored", 1_700_000_000_000);
  const garbage = "}{ not json";
  await p0.evaluate(([a, b, g]) => { localStorage.setItem(a as string, g as string); localStorage.setItem(b as string, (g as string) + "2"); }, [ACC, BAK, garbage]);
  await goOffline(ctx);
  await crash(ctx, p0);
  const p = await coldStart(ctx);
  await p.waitForSelector(".save-panel", { timeout: 15_000 });
  const txt = await bodyText(p);
  must(/could not be read/i.test(txt) && /NOT deleted/.test(txt), "recovery screen text missing");
  must(/Import a backup file/.test(txt) && /Start a NEW character/.test(txt), "recovery options missing");
  must((await p.locator(".creator-backdrop").count()) === 0, "a character creator (new profile) was offered over an unreadable save");
  must(!(await p.evaluate(() => !!(window as unknown as { __varath?: unknown }).__varath)), "the game booted over an unreadable save");
  await sleep(6000); // longer than one autosave interval
  must((await ls(p, ACC)) === garbage, "the unreadable primary slot was overwritten");
  // import path
  const chooser = p.waitForEvent("filechooser");
  await p.getByText("Import a backup file").first().click();
  const fc = await chooser;
  const tmp = join(ROOT, "shots"); mkdirSync(tmp, { recursive: true });
  const f = join(tmp, "matrix-import.json"); writeFileSync(f, exportText);
  await fc.setFiles(f);
  await p.getByText("Replace with this save and restart").waitFor({ timeout: 8000 });
  must(/Backup file/.test(await bodyText(p)), "import preview not shown");
  await p.getByText("Replace with this save and restart").click();
  await booted(p, 20_000);
  must((await gold(p)) === 5151, `imported gold ${await gold(p)}`);
  await ctx.close();
  return "recovery screen shown, primary untouched for 6 s, import restored gold 5151";
});

await run("d3 start-new keeps the damaged bytes", async () => {
  const ctx = await newCtx();
  const p0 = await installOnline(ctx);
  await setGold(p0, 6161); await waitSaved(p0, 6161); await waitBoth(p0);
  const garbage = "{{{broken-primary";
  await p0.evaluate(([a, b, g]) => { localStorage.setItem(a as string, g as string); localStorage.setItem(b as string, g as string); }, [ACC, BAK, garbage]);
  await goOffline(ctx);
  await crash(ctx, p0);
  const p = await coldStart(ctx);
  await p.waitForSelector(".save-panel", { timeout: 15_000 });
  await p.getByText("Start a NEW character").click();
  await booted(p, 20_000);
  must((await gold(p)) !== 6161, "start-new should be a new character");
  const q = await p.evaluate(() => Object.keys(localStorage).filter((k) => k.includes("::quar")).map((k) => localStorage.getItem(k)));
  must(q.some((v) => (v ?? "").includes("broken-primary")), "damaged bytes not kept after start-new");
  await ctx.close();
  return "new character started only on the player's choice; damaged bytes still kept";
});

await run("e storage cleared but cache present: explicit no-save-found screen", async () => {
  const ctx = await newCtx();
  const p0 = await installOnline(ctx);
  await setGold(p0, 7171); await waitSaved(p0, 7171);
  await goOffline(ctx);
  await crash(ctx, p0);
  const blank = await ctx.newPage(); await blank.goto(server.url + "/icon.svg");
  const cdp = await ctx.newCDPSession(blank);
  await cdp.send("Storage.clearDataForOrigin", { origin: server.url, storageTypes: "local_storage" });
  await blank.close();
  const p = await coldStart(ctx);
  await p.getByText("No saved character found").waitFor({ timeout: 15_000 });
  must((await p.locator(".creator-backdrop").count()) === 0, "a creator was offered silently");
  must(/Import a backup file/.test(await bodyText(p)), "import option missing");
  await sleep(5000);
  must((await ls(p, ACC)) === null, "something wrote a save while the screen was up");
  await ctx.close();
  // a profile that never played: straight into the game, no extra screen
  const fresh = await newCtx(); const fp = await installOnline(fresh);
  must(!/No saved character found/.test(await bodyText(fp)), "a first-ever launch must not show the no-save screen");
  await fresh.close();
  return "screen shown with import option, nothing written; first-ever launch unaffected";
});

await run("f quota full during play: not-saved indicator, clears", async () => {
  const ctx = await newCtx();
  const p = await installOnline(ctx);
  await setGold(p, 8181); await waitSaved(p, 8181);
  await p.evaluate(() => {
    const w = window as unknown as { __realSet?: typeof Storage.prototype.setItem };
    w.__realSet = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k: string, v: string): void {
      if (String(k).includes("varath-world")) throw Object.assign(new Error("QuotaExceededError"), { name: "QuotaExceededError" });
      return w.__realSet!.call(this, k, v);
    };
  });
  await setGold(p, 8182);
  await p.waitForFunction(() => /NOT SAVED/.test(document.body.innerText), undefined, { timeout: 12_000 });
  must((await savedGold(p)) === 8181, "stored save changed while writes were refused");
  await p.evaluate(() => { const w = window as unknown as { __realSet: typeof Storage.prototype.setItem }; Storage.prototype.setItem = w.__realSet; });
  await waitSaved(p, 8182);
  await p.waitForFunction(() => !/NOT SAVED/.test(document.body.innerText), undefined, { timeout: 8000 });
  await ctx.close();
  return "indicator appeared within one tick, retry succeeded and cleared it";
});

// ---- g: offline -> online reconcile with a mocked account backend ----------------------------
const host = backendHost();
const UID = "00000000-0000-4000-8000-0000000000aa";
async function accountCtx(cloud: { row: Record<string, unknown> | null; posts: number }): Promise<BrowserContext> {
  const ctx = await newCtx();
  const ref = (host ?? "x.y").split(".")[0]!;
  await ctx.addInitScript(`(() => { try { if (!localStorage.getItem("varath.sb.session")) localStorage.setItem("varath.sb.session", JSON.stringify({
    access_token: "mock", refresh_token: "mock", expires_at: Math.floor(Date.now()/1000) + 86400, user: { id: "${UID}", email: "mock@example.invalid" }, ref: "${ref}" })); } catch (e) {} })();`);
  await ctx.route(/^https:\/\/[^/]+\.supabase\.co\//, async (route) => {
    const u = new URL(route.request().url()); const m = route.request().method();
    if (u.pathname.includes("/rest/v1/world_saves")) {
      if (m === "GET") return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(cloud.row ? [{ data: cloud.row }] : []) });
      if (m === "POST") { cloud.row = (JSON.parse(route.request().postData() ?? "{}") as { data: Record<string, unknown> }).data; cloud.posts++; return route.fulfill({ status: 201, body: "" }); }
    }
    if (u.pathname.includes("/rpc/")) return route.fulfill({ status: 200, contentType: "application/json", body: "null" });
    return route.fulfill({ status: m === "GET" ? 200 : 201, contentType: "application/json", body: m === "GET" ? "[]" : "" });
  });
  return ctx;
}
const accKey = `varath-world-save-v1::${UID}`;
const seed = JSON.parse(readFileSync(join(ROOT, "sims/fixtures/save-current-9022292.json"), "utf8")) as Record<string, unknown>;
async function enterWorld(p: Page): Promise<void> { await p.waitForSelector("#char-enter", { timeout: 20_000 }); await p.click("#char-enter"); await p.waitForSelector("canvas", { timeout: 10_000 }); await sleep(1500); }
const stored = (p: Page): Promise<{ gold: number; rev: number } | null> => p.evaluate((k) => { try { const o = JSON.parse(localStorage.getItem(k) ?? "null"); return o ? { gold: o.gold, rev: o._vw?.rev ?? 0 } : null; } catch { return null; } }, accKey);

await run("g1 offline progress, then online: pushed, nothing lost", async () => {
  const cloud = { row: { ...seed, gold: 100 } as Record<string, unknown>, posts: 0 };
  const ctx = await accountCtx(cloud);
  let p = await ctx.newPage(); await p.goto(`${server.url}/?sw=1`); await enterWorld(p);
  await p.waitForFunction((k) => !!localStorage.getItem(k) && !!localStorage.getItem(`varath-world-aux::sync::${k.split("::")[1]}`), accKey, { timeout: 15_000 });
  const base = (await stored(p))!;
  await p.close();
  // offline progress persisted locally under the next revision
  const blank = await ctx.newPage(); await blank.goto(server.url + "/precache-manifest.json");
  const local = JSON.parse(await blank.evaluate((k) => localStorage.getItem(k)!, accKey)) as Record<string, unknown>; delete local["_vw"];
  const progressed = { ...local, gold: 5000 };
  await blank.evaluate(([k, b, t]) => { localStorage.setItem(k as string, t as string); localStorage.setItem(b as string, t as string); }, [accKey, `varath-world-aux::bak::${UID}`, encodeSlot(progressed, base.rev + 1, Date.now())]);
  await blank.close();
  const before = cloud.posts;
  p = await ctx.newPage(); await p.goto(`${server.url}/?sw=1`);
  await p.waitForSelector("#char-enter", { timeout: 20_000 });
  must((await p.locator(".save-panel").count()) === 0, "asked although only this device had moved");
  await p.click("#char-enter");
  await p.waitForFunction(() => true); await sleep(2500);
  must((cloud.row as { gold: number }).gold === 5000, `cloud gold ${(cloud.row as { gold: number }).gold}, expected the offline progress 5000`);
  must(cloud.posts > before, "no cloud write happened");
  must((await stored(p))!.gold === 5000, "local progress lost");
  await ctx.close();
  return `fast-forward push: cloud now 5000 (was 100), local 5000, ${cloud.posts - before} write(s)`;
});

await run("g2 diverged: asked, nothing replaced until chosen, loser kept", async () => {
  const cloud = { row: { ...seed, gold: 100 } as Record<string, unknown>, posts: 0 };
  const ctx = await accountCtx(cloud);
  let p = await ctx.newPage(); await p.goto(`${server.url}/?sw=1`); await enterWorld(p);
  await p.waitForFunction((k) => !!localStorage.getItem(`varath-world-aux::sync::${k.split("::")[1]}`), accKey, { timeout: 15_000 });
  const base = (await stored(p))!;
  await p.close();
  const blank = await ctx.newPage(); await blank.goto(server.url + "/precache-manifest.json");
  const local = JSON.parse(await blank.evaluate((k) => localStorage.getItem(k)!, accKey)) as Record<string, unknown>; delete local["_vw"];
  await blank.evaluate(([k, b, t]) => { localStorage.setItem(k as string, t as string); localStorage.setItem(b as string, t as string); }, [accKey, `varath-world-aux::bak::${UID}`, encodeSlot({ ...local, gold: 5000 }, base.rev + 1, Date.now())]);
  await blank.close();
  cloud.row = { ...local, gold: 9000, _vw: { rev: base.rev + 5, at: 1 } }; // another device moved the account copy
  const before = cloud.posts;
  p = await ctx.newPage(); await p.goto(`${server.url}/?sw=1`);
  await p.getByText("Two different saves of this character").waitFor({ timeout: 20_000 });
  const txt = await bodyText(p);
  must(/On this device/.test(txt) && /On your account/.test(txt), "both previews not shown");
  await sleep(5000);
  must(cloud.posts === before && (cloud.row as { gold: number }).gold === 9000, "the cloud copy changed before the player chose");
  must((await stored(p))!.gold === 5000, "the local copy changed before the player chose");
  await p.getByText("Keep this device's save").click();
  await p.waitForSelector("#char-enter", { timeout: 10_000 }); await p.click("#char-enter"); await sleep(2500);
  const losers = await p.evaluate(() => Object.keys(localStorage).filter((k) => k.includes("::loser")).map((k) => localStorage.getItem(k)));
  must(losers.some((v) => (v ?? "").includes('"gold":9000')), "the account copy that lost was not kept");
  must((cloud.row as { gold: number }).gold === 5000, "chosen local copy was not pushed");
  await ctx.close();
  return "ask screen shown, 5 s with no replacement, chose local: cloud 5000, losing copy (9000) kept";
});

await browser.close();
await server.close();

const failed = results.filter((r) => !r.ok);
const g = guardReport();
console.log(`\ncases: ${results.length}, passed ${results.length - failed.length}, failed ${failed.length}; net-guard violations ${g.violations.length}, mocked backend calls ${g.mocked.length}`);
if (NEG) {
  const mustFail = NEG_OFFLINE ? ["a ", "b ", "c "] : ["d1", "d2", "e ", "f "];
  const survived = results.filter((r) => mustFail.some((m) => r.id.startsWith(m)) && r.ok);
  if (survived.length) { console.error(`NEGATIVE CONTROL FAILED: these passed against the pre-change build: ${survived.map((r) => r.id).join("; ")}`); process.exit(1); }
  console.log(`negative control OK: cases ${mustFail.map((m) => m.trim()).join(",")} fail against the pre-change build`);
  process.exit(0);
}
process.exit(failed.length ? 1 : 0);
