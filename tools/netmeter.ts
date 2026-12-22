/**
 * tools/netmeter.ts
 * -----------------
 * Counts the requests a signed-in client sends to Supabase under four conditions, and checks that
 * incoming notifications still arrive. Supabase is MOCKED (fake local session, canned answers), so no
 * real account or server is touched; what is measured is the client's behaviour, not server load.
 *
 *   npx tsx tools/netmeter.ts <distDir> <label> [seconds]
 *
 * Scenarios (each after the character is standing in the world):
 *   idle        no input at all
 *   active      a tap-to-walk every 3 s
 *   social      active, with another player standing nearby in the mocked presence table
 *   background  the tab reports document.visibilityState = "hidden"
 * Latency checks (idle, foreground): a trade invitation and a chat line appear in the mock at t=+8 s;
 * we time how long until the player can see each.
 * Caveat: headless Chromium does not throttle hidden-tab timers the way a phone does, so the
 * background number reflects the app's own pacing only.
 */
import { launchGuarded } from "./net-guard.ts";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join } from "node:path";
import { chromium } from "playwright";

const DIST = process.argv[2] ?? "dist";
const LABEL = process.argv[3] ?? "run";
const SECS = Number(process.argv[4] ?? 60);
const CHROME = process.env["PW_CHROME"] ?? "/opt/pw-browsers/chromium";
const TYPES: Record<string, string> = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".json": "application/json", ".webmanifest": "application/json" };

const server = createServer(async (req, res) => {
  let p = new URL(req.url ?? "/", "http://x").pathname; if (p.endsWith("/")) p += "index.html";
  try { const b = await readFile(join(DIST, p)); res.writeHead(200, { "content-type": TYPES[extname(p)] ?? "application/octet-stream" }); res.end(b); }
  catch { res.writeHead(404); res.end(); }
});
await new Promise<void>((r) => server.listen(0, r));
const PORT = (server.address() as { port: number }).port;
const ME = "00000000-0000-4000-8000-000000000001";

type Scn = "idle" | "active" | "social" | "background";
const browser = await launchGuarded(chromium, { executablePath: CHROME });
const out: Record<string, unknown> = { label: LABEL, seconds: SECS };

async function run(scn: Scn, latency: boolean): Promise<Record<string, unknown>> {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  await ctx.addInitScript(`(() => { window.__name = function (f) { return f; }; try {
    localStorage.setItem("varath.sb.session", JSON.stringify({ access_token: "mock", refresh_token: "mock",
      expires_at: Math.floor(Date.now()/1000) + 86400, user: { id: "${ME}", email: "m@example.invalid" }, ref: "iutyspbplhhamedhmvzu" }));
  } catch (e) {} })();`);
  const counts: Record<string, number> = {}; let counting = false; let tStart = 0;
  let tradeOn = false, chatOn = false; let chatAt = 0, tradeAt = 0; let flipAt = 0;
  await ctx.route("**/*.supabase.co/**", (route) => {
    const rq = route.request(); const u = new URL(rq.url()); const m = rq.method();
    if (counting) { const k = `${m} ${u.pathname.replace("/rest/v1/", "").replace(/rpc\//, "rpc/")}`; counts[k] = (counts[k] ?? 0) + 1; }
    const json = (b: unknown, status = 200) => route.fulfill({ status, contentType: "application/json", body: JSON.stringify(b) });
    const path = u.pathname;
    if (m === "GET" && path.endsWith("/world_presence") && scn === "social")
      return json([{ user_id: "11111111-2222-4333-8444-555555555555", name: "Neighbour", x: 1, y: 1, look: { name: "Neighbour" } }]);
    if (m === "GET" && path.endsWith("/trades") && tradeOn) {
      if (!tradeAt) tradeAt = Date.now();
      return json([{ id: 7, status: "offered", rev: 1, a_user: "11111111-2222-4333-8444-555555555555", b_user: ME, a_name: "Haggler", b_name: "Me", a_items: [], b_items: [], a_gold: 0, b_gold: 0, a_ok: false, b_ok: false, updated_at: new Date().toISOString() }]);
    }
    if (m === "GET" && path.endsWith("/world_chat") && chatOn) {
      if (!chatAt) chatAt = Date.now();
      return json([{ id: 9001, name: "Stranger", body: "LATENCYPROBE hello", at: new Date().toISOString(), user_id: "x" }]);
    }
    if (m === "GET") return json([]);
    return route.fulfill({ status: 201, contentType: "application/json", body: "[]" });
  });
  const page = await ctx.newPage();
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(`http://127.0.0.1:${PORT}/`, { waitUntil: "load" });
  await page.waitForSelector(".creator-name", { timeout: 20000 });
  await page.fill(".creator-name", "Meter"); await page.waitForTimeout(1500);
  await page.locator(".creator-go").click({ force: true }); await page.waitForTimeout(1200);
  for (let i = 0; i < 4 && (await page.locator(".intro-screen").isVisible().catch(() => false)); i++) { await page.locator(".intro-skip").click({ force: true }).catch(() => {}); await page.waitForTimeout(900); }
  if (await page.locator(".primer-go").isVisible().catch(() => false)) await page.locator(".primer-go").click({ force: true });
  await page.waitForTimeout(6000); // boot settles; first polls fire
  if (scn === "background") await page.evaluate(() => { Object.defineProperty(document, "visibilityState", { configurable: true, get: () => "hidden" }); document.dispatchEvent(new Event("visibilitychange")); });
  counting = true; tStart = Date.now();
  const lat: Record<string, number | null> = {};
  const end = tStart + SECS * 1000; let nextTap = tStart; let flipped = false;
  while (Date.now() < end) {
    if (scn === "active" || scn === "social") { if (Date.now() >= nextTap) { await page.touchscreen.tap(195 + (Math.random() * 160 - 80), 250 + Math.random() * 120).catch(() => {}); nextTap += 3000; } }
    if (latency && !flipped && Date.now() - tStart > 8000) { flipped = true; tradeOn = true; chatOn = true; flipAt = Date.now(); }
    if (latency && flipped) {
      if (lat["trade"] === undefined && tradeAt && (await page.locator(".trade-backdrop:not(.hidden)").count().catch(() => 0)) > 0) lat["trade"] = Date.now() - flipAt;
      if (lat["chat"] === undefined && chatAt && (await page.locator("text=LATENCYPROBE").count().catch(() => 0)) > 0) lat["chat"] = Date.now() - flipAt;
    }
    await page.waitForTimeout(250);
  }
  counting = false;
  if (latency) { lat["trade"] = lat["trade"] ?? null; lat["chat"] = lat["chat"] ?? null; }
  const total = Object.values(counts).reduce((a, b) => a + b, 0);
  await ctx.close();
  return { total, perSec: +(total / SECS).toFixed(2), counts, errors: errors.length, ...(latency ? { latencyMs: lat } : {}) };
}

for (const scn of ["idle", "active", "social", "background"] as Scn[]) out[scn] = await run(scn, scn === "idle");
await browser.close(); server.close();
console.log(JSON.stringify(out, null, 1));
