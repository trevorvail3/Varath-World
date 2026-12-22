/**
 * tools/onboarding-smoke.ts
 * ------------------
 * The REAL first-run path (sign-in gate, character creator, intro, primer, coach, tutorial)
 * on a phone-sized touch viewport — the path `?test=1` deliberately skips.
 * Supabase is MOCKED at the network layer with a fake local session, so no real account is
 * touched and nothing leaves the machine. It therefore tests the client's onboarding, not
 * cloud behaviour.
 *
 * SCOPE: this is an onboarding SMOKE test (does the first-run path reach a playable, unobscured
 * state?). It is not a progression assessment; that is sims/firsthour.ts plus
 * docs/v2/FIRST_HOUR_ASSESSMENT.md. (Renamed from firsthour.ts on 2026-12-18 for honesty.)
 *
 *   npx tsx tools/onboarding-smoke.ts [outDir] [--landscape]
 */
import { launchGuarded } from "./net-guard.ts";
import { stopServer } from "./proc-lib.ts";
import { spawn, type ChildProcess } from "node:child_process";
import { mkdirSync } from "node:fs";
import { chromium } from "playwright";

const CHROME = process.env["PW_CHROME"] ?? "/opt/pw-browsers/chromium";
const PORT = 4175;
const BASE = `http://127.0.0.1:${PORT}`;
const OUT = process.argv[2] && !process.argv[2].startsWith("--") ? process.argv[2] : "shots/onboarding-smoke";
const LAND = process.argv.includes("--landscape");
mkdirSync(OUT, { recursive: true });

async function server(): Promise<ChildProcess> {
  const srv = spawn("npx", ["vite", "preview", "--port", String(PORT), "--strictPort"], { stdio: "ignore", detached: true });
  const end = Date.now() + 60_000;
  for (;;) {
    if (Date.now() > end) throw new Error("preview never came up");
    try { if ((await fetch(BASE, { signal: AbortSignal.timeout(1000) })).ok) return srv; } catch { /* wait */ }
    await new Promise((r) => setTimeout(r, 300));
  }
}

const log: string[] = [];
const note = (s: string): void => { log.push(s); console.log(s); };

async function main(): Promise<void> {
  const srv = await server();
  const browser = await launchGuarded(chromium, { executablePath: CHROME });
  const vp = LAND ? { width: 844, height: 390 } : { width: 390, height: 844 };
  const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: 1, hasTouch: true, isMobile: true });
  const REF = "iutyspbplhhamedhmvzu";
  await ctx.addInitScript(`(() => { window.__name = function (f) { return f; }; try {
    window.__name = function (f) { return f; }; if (!localStorage.getItem("varath.sb.session")) localStorage.setItem("varath.sb.session", JSON.stringify({
      access_token: "mock", refresh_token: "mock", expires_at: Math.floor(Date.now()/1000) + 86400,
      user: { id: "00000000-0000-4000-8000-000000000001", email: "mock@example.invalid" }, ref: "${REF}" }));
    localStorage.setItem("varath-frame-meter", "1");
  } catch (e) {} })();`);
  // Mock every Supabase call: reads are empty, writes succeed. Counted so we can say what the client tried.
  const calls: Record<string, number> = {};
  await ctx.route("**/*.supabase.co/**", (route) => {
    const u = new URL(route.request().url()); const k = `${route.request().method()} ${u.pathname.replace(/\/[0-9a-f-]{8,}/g, "/:id")}`;
    calls[k] = (calls[k] ?? 0) + 1;
    const m = route.request().method();
    if (u.pathname.includes("/rest/v1/rpc/")) return route.fulfill({ status: 200, contentType: "application/json", body: "null" });
    if (m === "GET") return route.fulfill({ status: 200, contentType: "application/json", body: "[]" });
    return route.fulfill({ status: 201, contentType: "application/json", body: "[]" });
  });
  const page = await ctx.newPage();
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push("pageerror: " + e.message));
  page.on("console", (m) => { if (m.type() === "error") errors.push("console: " + m.text().slice(0, 160)); });
  const t0 = Date.now();
  const shot = async (n: string): Promise<void> => { await page.screenshot({ path: `${OUT}/${n}.png` }); };
  const vis = async (sel: string): Promise<boolean> => page.locator(sel).first().isVisible().catch(() => false);

  await page.goto(BASE + "/", { waitUntil: "load" });
  await page.waitForTimeout(2500); await shot("01-after-load");
  note(`load→first screen: ${Date.now() - t0} ms`);

  // Creator
  if (await vis(".creator-name")) {
    note("creator shown");
    await page.fill(".creator-name", "Tester");
    await page.waitForTimeout(1500); await shot("02-creator");
    note(`creator Go enabled: ${await page.locator(".creator-go").isEnabled()}`);
    await page.locator(".creator-go").tap().catch(async () => page.locator(".creator-go").click({ force: true }));
  } else note("NO creator shown (state: " + (await page.locator("body").innerText()).slice(0, 120).replace(/\n/g, " ") + ")");
  await page.waitForTimeout(1500); await shot("03-after-creator");

  // Intro
  if (await vis(".intro-screen")) {
    note("intro shown");
    for (let i = 0; i < 3 && (await vis(".intro-screen")); i++) { await page.locator(".intro-screen").tap().catch(() => {}); await page.waitForTimeout(1800); }
    await shot("04-intro");
    if (await vis(".intro-skip")) await page.locator(".intro-skip").tap().catch(() => {});
    await page.waitForTimeout(1500);
  }
  if (await vis(".primer-go")) { await shot("05-primer"); note("primer shown"); await page.locator(".primer-go").tap().catch(() => {}); await page.waitForTimeout(1500); }
  await shot("06-world-start");
  note(`in world after: ${Date.now() - t0} ms`);

  const hud = await page.evaluate(() => {
    const r = (s: string) => { const e = document.querySelector(s) as HTMLElement | null; if (!e) return null; const b = e.getBoundingClientRect(); return { x: Math.round(b.x), y: Math.round(b.y), w: Math.round(b.width), h: Math.round(b.height) }; };
    const c = document.querySelector("canvas#game") as HTMLCanvasElement;
    return { canvas: r("canvas#game"), log: r("#hud .log, .log-box, .hud-log"), body: document.body.innerText.slice(0, 400), classes: [...document.querySelectorAll("#hud > *")].map((e) => (e as HTMLElement).className + " " + JSON.stringify(r("#hud ." + ((e as HTMLElement).className.split(" ")[0] ?? "")))).slice(0, 25), cw: c.width, ch: c.height };
  });
  note("HUD: " + JSON.stringify(hud));

  // Is the player's avatar hidden by a panel? Minimise the chat and look again.
  await page.locator(".log-min, .hud-log button").first().tap().catch(() => note("could not find chat minimise button"));
  await page.waitForTimeout(800); await shot("06b-chat-minimised");
  // Idle 20 s so the coach/tutorial surfaces; capture.
  await page.waitForTimeout(20000); await shot("07-after-20s");
  // Tap around the centre to see what the touch walk does.
  const cx = vp.width / 2, cy = vp.height / 2;
  for (const [dx, dy, n] of [[0, -120, "tap-up"], [100, 0, "tap-right"]] as [number, number, string][]) {
    await page.touchscreen.tap(cx + dx, cy + dy); await page.waitForTimeout(3000); await shot("08-" + n);
  }
  const txt = await page.evaluate(() => document.body.innerText.replace(/\s+/g, " ").slice(0, 900));
  note("VISIBLE TEXT: " + txt);
  note(`errors (${errors.length}): ` + errors.slice(0, 8).join(" || "));
  note("supabase calls: " + JSON.stringify(calls));
  await browser.close(); stopServer(srv);
}
main().then(() => process.exit(0), (e) => { console.error(e); process.exit(1); });
