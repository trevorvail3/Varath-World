/**
 * tools/sw-fixture-test.ts  (registry C0.4)
 * Proves the guarded service-worker harness works with a trivial worker fixture:
 *   1. install the worker online, then go offline and COLD START a fresh page in the same profile:
 *      it loads from the worker's cache and the server is hit 0 times;
 *   2. a worker-ORIGINATED off-origin request is recorded as a net-guard violation (and refused);
 *      without --leak the test asserts that, then clears the expected violation so the run exits 0;
 *      with --leak the violation is left in place and the run MUST exit 3 (negative control).
 *   npx tsx tools/sw-fixture-test.ts [--leak]
 * Worker network events need PW_EXPERIMENTAL_SERVICE_WORKER_NETWORK_EVENTS=1 (set by the harness).
 */
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { guardReport, resetGuardReport } from "./net-guard.ts";
import { launchOfflineBrowser } from "./sw-harness.ts";
import { startStatic } from "./offline/static-server.ts";

const LEAK = process.argv.includes("--leak");
const fixtureDir = join(dirname(fileURLToPath(import.meta.url)), "offline", "fixture");
const fails: string[] = [];
const check = (ok: boolean, msg: string): void => { console.log(`${ok ? "ok  " : "FAIL"} ${msg}`); if (!ok) fails.push(msg); };

const server = await startStatic(fixtureDir);
const { browser, context } = await launchOfflineBrowser();
try {
  const page = await context.newPage();
  await page.goto(server.url + "/");
  await page.waitForFunction(() => document.title === "registered");
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload(); // now controlled
  check(await page.evaluate(() => !!navigator.serviceWorker.controller), "worker controls the page after install");
  await page.close();

  server.resetHits();
  await context.setOffline(true);
  const cold = await context.newPage(); // a fresh page = a cold start of the app in the same profile
  await cold.goto(server.url + "/?cold=1");
  check((await cold.textContent("#out")) === "fixture-v1" && (await cold.getAttribute("#out", "data-js")) === "ran", "cold start with no network renders from the worker cache");
  check(server.hits.length === 0, `server was hit ${server.hits.length} time(s) during the offline cold start (want 0)`);

  const before = guardReport().violations.length;
  await cold.evaluate(() => navigator.serviceWorker.ready.then((r) => r.active!.postMessage("leak")));
  await cold.waitForTimeout(1500);
  const leaked = guardReport().violations.filter((v) => v.host === "example.invalid");
  check(leaked.length > before - before && leaked.length >= 1, `worker-originated off-origin request recorded as a violation (${leaked.length})`);
  if (!LEAK && leaked.length >= 1) { resetGuardReport(); console.log("expected violation cleared (negative control observed); run continues"); }
} finally {
  await browser.close();
  await server.close();
}
if (fails.length) { console.error(`FAIL (${fails.length})`); process.exitCode = 1; }
else console.log(LEAK ? "leak left in place: net-guard must now force exit 3" : "OK");
