/**
 * tools/layout-check.ts
 * ---------------------
 * Interface acceptance check (docs/v2/INTERFACE_STANDARD.md, UI-1..UI-11). Boots a FRESH character on the
 * real first-run path (Supabase mocked, fake local session) at each supported viewport, then measures:
 *   - where the player is actually drawn (read-only `?probe=1` hook; for a build without the hook, the
 *     canvas centre, which is where the old camera put them),
 *   - whether the DOM element topmost at the avatar's pixels is the game canvas (hit test, not camera
 *     maths) or a HUD panel,
 *   - pairwise overlap of every visible HUD panel,
 *   - dock/chat starting state and preference handling,
 *   - touch-target sizes of the HUD controls,
 *   - the same checks after opening each dock tab and after rotating the screen.
 *
 *   npx tsx tools/layout-check.ts <distDir> <label> <outDir>
 * Exit 1 if any hard requirement (UI-3, UI-5 at start) fails.
 */
import { launchGuarded } from "./net-guard.ts";
import { createServer } from "node:http";
import { mkdirSync, writeFileSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { extname, join } from "node:path";
import { chromium, type Page } from "playwright";

const DIST = process.argv[2] ?? "dist", LABEL = process.argv[3] ?? "run", OUT = process.argv[4] ?? `shots/layout-${LABEL}`;
mkdirSync(OUT, { recursive: true });
const CHROME = process.env["PW_CHROME"] ?? "/opt/pw-browsers/chromium";
const TYPES: Record<string, string> = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".json": "application/json", ".webmanifest": "application/json" };
const server = createServer(async (q, r) => {
  let p = new URL(q.url ?? "/", "http://x").pathname; if (p.endsWith("/")) p += "index.html";
  try { const b = await readFile(join(DIST, p)); r.writeHead(200, { "content-type": TYPES[extname(p)] ?? "application/octet-stream" }); r.end(b); } catch { r.writeHead(404); r.end(); }
});
await new Promise<void>((r) => server.listen(0, r));
const PORT = (server.address() as { port: number }).port;

const VIEWPORTS: [string, number, number][] = [
  ["small-phone-portrait", 360, 640], ["phone-portrait", 390, 844], ["large-phone-portrait", 430, 932],
  ["phone-landscape", 844, 390], ["small-phone-landscape", 640, 360], ["tablet-portrait", 768, 1024], ["desktop", 1280, 800],
];
const PANELS = [".hud-log", ".hud-dock", ".tutorial-panel", ".guide-banner", ".hud-minimap", ".hud-vitals", ".hud-quickrail"];

async function boot(page: Page, prefs: Record<string, string> = {}): Promise<boolean> {
  await page.addInitScript(([prefs]) => {
    (window as unknown as { __name: (f: unknown) => unknown }).__name = (f) => f;
    localStorage.setItem("varath.sb.session", JSON.stringify({ access_token: "m", refresh_token: "m", expires_at: Math.floor(Date.now() / 1000) + 86400, user: { id: "00000000-0000-4000-8000-000000000001", email: "m@example.invalid" }, ref: "iutyspbplhhamedhmvzu" }));
    for (const [k, v] of Object.entries(prefs as Record<string, string>)) localStorage.setItem(k, v);
  }, [prefs] as const);
  await page.route("**/*.supabase.co/**", (r) => r.fulfill({ status: r.request().method() === "GET" ? 200 : 201, contentType: "application/json", body: "[]" }));
  await page.goto(`http://127.0.0.1:${PORT}/?probe=1`, { waitUntil: "load" });
  try { await page.waitForSelector(".creator-name", { timeout: 20000 }); } catch { return false; }
  await page.fill(".creator-name", "Layout"); await page.waitForTimeout(1500);
  await page.locator(".creator-go").click({ force: true }); await page.waitForTimeout(1200);
  for (let i = 0; i < 4 && (await page.locator(".intro-screen").isVisible().catch(() => false)); i++) { await page.locator(".intro-skip").click({ force: true }).catch(() => {}); await page.waitForTimeout(900); }
  if (await page.locator(".primer-go").isVisible().catch(() => false)) await page.locator(".primer-go").click({ force: true });
  await page.waitForTimeout(3500); // the camera eases onto the player
  return true;
}

interface Meas { player: { x: number; y: number; source: string }; occluded: string[]; overlaps: string[]; rects: Record<string, number[]>; dockCollapsed: boolean | null; logCollapsed: boolean | null; smallTargets: string[]; under44: string[]; free: number }
async function measure(page: Page): Promise<Meas> {
  return page.evaluate(([panels]) => {
    const vis = (el: Element): DOMRect | null => { const s = getComputedStyle(el as HTMLElement); if (s.display === "none" || s.visibility === "hidden") return null; const r = el.getBoundingClientRect(); return r.width < 4 || r.height < 4 ? null : r; };
    const probe = (window as unknown as { __varathProbe?: { playerScreenPos(): { x: number; y: number; tile: number } } }).__varathProbe;
    const cv = (document.getElementById("game") as HTMLElement).getBoundingClientRect();
    let px = cv.left + cv.width / 2, py = cv.top + cv.height / 2, tile = 32, source = "canvas-centre (no probe in this build)";
    if (probe) { const p = probe.playerScreenPos(); px = p.x; py = p.y; tile = p.tile; source = "probe"; }
    const rects: Record<string, number[]> = {}; const list: [string, DOMRect][] = [];
    for (const sel of panels as string[]) for (const el of Array.from(document.querySelectorAll(sel))) { const r = vis(el); if (r) { rects[sel] = [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)]; list.push([sel, r]); break; } }
    const occluded: string[] = [];
    const pts: [number, number][] = [[0, 0], [-0.3, -0.3], [0.3, -0.3], [-0.3, 0.3], [0.3, 0.3], [0, -0.45]];
    for (const [dx, dy] of pts) {
      const x = px + dx * tile, y = py + dy * tile; if (x < 0 || y < 0 || x > innerWidth || y > innerHeight) { occluded.push(`offscreen(${Math.round(x)},${Math.round(y)})`); continue; }
      const top = document.elementFromPoint(x, y);
      if (top && top.id !== "game" && top.tagName !== "CANVAS" && !top.closest("[class*=backdrop],[class*=modal]")) occluded.push(`${(top as HTMLElement).className.toString().split(" ")[0] || top.tagName}@${dx},${dy}`);
    }
    const overlaps: string[] = [];
    for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
      const a = list[i]![1], b = list[j]![1]; const w = Math.min(a.right, b.right) - Math.max(a.left, b.left), h = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
      if (w > 4 && h > 4) overlaps.push(`${list[i]![0]} x ${list[j]![0]} (${Math.round(w)}x${Math.round(h)})`);
    }
    const small: string[] = [];
    for (const el of Array.from(document.querySelectorAll(".dock-tab, .log-filter-btn, .log-min-btn, .tutorial-skip, .tutorial-toggle, .qb-btn"))) { const r = vis(el); if (r && (r.width < 32 || r.height < 32)) small.push(`${(el as HTMLElement).className.toString().split(" ")[0]} ${Math.round(r.width)}x${Math.round(r.height)}`); }
    // C3.10: the controls a thumb uses under pressure are 44 px (quick bar, inventory slots).
    const under44: string[] = [];
    for (const el of Array.from(document.querySelectorAll(".qb-btn, .inv-slot"))) { const r = vis(el); if (r && (r.width < 43.5 || r.height < 43.5)) under44.push(`${(el as HTMLElement).className.toString().split(" ")[0]} ${Math.round(r.width)}x${Math.round(r.height)}`); }
    const dock = document.querySelector(".hud-dock"), log = document.querySelector(".hud-log");
    // free playfield = canvas area not under any panel (rough: panel rect union via grid sampling)
    let free = 0, tot = 0; for (let gx = 0; gx < 24; gx++) for (let gy = 0; gy < 24; gy++) { const x = cv.left + (gx + 0.5) / 24 * cv.width, y = cv.top + (gy + 0.5) / 24 * cv.height; tot++; const t = document.elementFromPoint(x, y); if (t && (t.id === "game" || t.tagName === "CANVAS")) free++; }
    return { player: { x: Math.round(px), y: Math.round(py), source }, occluded, overlaps, rects, dockCollapsed: dock ? dock.classList.contains("collapsed") : null, logCollapsed: log ? log.classList.contains("collapsed") : null, smallTargets: Array.from(new Set(small)), under44: Array.from(new Set(under44)), free: Math.round(free / tot * 100) };
  }, [PANELS] as const);
}

const browser = await launchGuarded(chromium, { executablePath: CHROME });
const results: Record<string, unknown>[] = []; let hardFail = 0;
for (const [name, w, h] of VIEWPORTS) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: w < 800, isMobile: w < 800, deviceScaleFactor: 1 });
  const page = await ctx.newPage(); const errs: string[] = []; page.on("pageerror", (e) => errs.push(e.message));
  if (!(await boot(page))) { results.push({ viewport: name, error: "creator never appeared" }); await ctx.close(); continue; }
  const start = await measure(page); await page.screenshot({ path: `${OUT}/${name}-start.png` });
  const row: Record<string, unknown> = { viewport: `${name} ${w}x${h}`, start };
  if (start.occluded.length) hardFail++;
  if (start.overlaps.length) hardFail++;
  if (w < 800 && start.under44.length) { hardFail++; console.log("UNDER 44px", name, start.under44); }
  // open every dock tab, re-measure, then close
  const tabs = await page.locator(".dock-tab").count(); const perTab: Record<string, string[]> = {};
  for (let i = 0; i < tabs; i++) {
    await page.locator(".dock-tab").nth(i).click({ force: true }).catch(() => {}); await page.waitForTimeout(900);
    const m = await measure(page); perTab[`tab${i}`] = m.occluded;
    if (i === 0 && w < 800 && m.under44.length) { hardFail++; console.log("UNDER 44px (pack open)", name, m.under44); } if (i === 0) await page.screenshot({ path: `${OUT}/${name}-tab0-open.png` });
  }
  row["tabs"] = perTab; row["tabOcclusions"] = Object.values(perTab).filter((o) => o.length).length;
  // rotate
  if (w !== 1280) {
    await page.setViewportSize({ width: h, height: w }); await page.waitForTimeout(2500);
    const rot = await measure(page); row["rotated"] = rot; await page.screenshot({ path: `${OUT}/${name}-rotated.png` });
  }
  row["errors"] = errs.length; results.push(row); await ctx.close();
}
// preference respected: a stored "log open" must win on a phone
{
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }); const page = await ctx.newPage();
  if (await boot(page, { "varath-log-min": "0" })) { const m = await measure(page); results.push({ pref_test: "stored log-open wins on phone", logCollapsed: m.logCollapsed, pass: m.logCollapsed === false }); }
  await ctx.close();
}
await browser.close(); server.close();
writeFileSync(`${OUT}/result.json`, JSON.stringify(results, null, 1));
for (const r of results) {
  const s = (r["start"] ?? null) as Meas | null;
  console.log(String(r["viewport"] ?? r["pref_test"]).padEnd(34), s ? `player(${s.player.x},${s.player.y}) occluded=${s.occluded.length} overlaps=${s.overlaps.length} dockCollapsed=${s.dockCollapsed} logCollapsed=${s.logCollapsed} free=${s.free}% tabOcclusions=${r["tabOcclusions"]} rotatedOcc=${(r["rotated"] as Meas | undefined)?.occluded.length ?? "-"}` : JSON.stringify(r));
}
console.log(hardFail ? `HARD FAILURES: ${hardFail}` : "no hard failures");
process.exit(hardFail ? 1 : 0);
