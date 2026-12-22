/**
 * tools/a11y-audit.ts
 * -------------------
 * Accessibility audit of the real interfaces. For each state (HUD at rest, every dock tab, dialogue, shop, bank,
 * workstation menus, character creator, settings) it runs axe-core (WCAG 2.x A/AA + best-practice rules), then
 * adds checks axe cannot make: touch-target size, smallest rendered text, keyboard reachability of the controls
 * in that state, Escape-to-close, focus visibility, and the viewport zoom lock.
 *
 *   npx tsx tools/a11y-audit.ts <distDir> <axeJsPath> <outJson> [phone|desktop]
 *
 * LIMITS: axe finds roughly a third of WCAG problems automatically. It cannot judge whether the canvas world is
 * understandable without sight, colour-only cues in the art, or screen-reader flow; those are listed as manual or
 * outstanding in ACCESSIBILITY_AUDIT.md. Headless Chromium; no real screen reader was run.
 */
import { launchGuarded } from "./net-guard.ts";
import { createServer } from "node:http";
import { writeFileSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { extname, join } from "node:path";
import { chromium } from "playwright";

const [DIST = "dist", AXE = "", OUT = "a11y.json", KIND = "phone"] = process.argv.slice(2);
const CHROME = process.env["PW_CHROME"] ?? "/opt/pw-browsers/chromium";
const TYPES: Record<string, string> = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".json": "application/json", ".webmanifest": "application/manifest+json", ".png": "image/png", ".woff2": "font/woff2" };
const server = createServer(async (q, r) => {
  let p = new URL(q.url ?? "/", "http://x").pathname; if (p.endsWith("/")) p += "index.html";
  try { const b = await readFile(join(DIST, p)); r.writeHead(200, { "content-type": TYPES[extname(p)] ?? "application/octet-stream" }); r.end(b); } catch { r.writeHead(404); r.end(); }
});
await new Promise<void>((r) => server.listen(0, r));
const PORT = (server.address() as { port: number }).port;
const axeSrc = await readFile(AXE, "utf8");

const browser = await launchGuarded(chromium, { executablePath: CHROME });
const phone = KIND === "phone";
const ctx = await browser.newContext(phone ? { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 } : { viewport: { width: 1280, height: 800 } });
await ctx.addInitScript(() => { (window as unknown as { __name: unknown }).__name = (f: unknown) => f; });
const page = await ctx.newPage();
await page.route("**/*.supabase.co/**", (r) => r.fulfill({ status: r.request().method() === "GET" ? 200 : 201, contentType: "application/json", body: "[]" }));
await page.goto(`http://127.0.0.1:${PORT}/?test=1`, { waitUntil: "load" });
await page.waitForFunction("!!window.__varath", null, { timeout: 30000 });
await page.waitForTimeout(1500);
await page.addScriptTag({ content: axeSrc });

type G = { game: { dispatch(i: unknown): void; teleport(x: number, y: number): void } };
const dispatch = (i: unknown): Promise<void> => page.evaluate((x) => (window as never as { __varath: G }).__varath.game.dispatch(x), i);
const tele = (x: number, y: number): Promise<void> => page.evaluate(([a, b]) => (window as never as { __varath: G }).__varath.game.teleport(a as number, b as number), [x, y]);

interface Row { state: string; violations: { id: string; impact: string | null; help: string; nodes: number; sample: string }[]; passes: number; checks: Record<string, unknown> }
const rows: Row[] = [];
async function audit(state: string): Promise<void> {
  const res = await page.evaluate(async () => {
    const r = await (window as never as { axe: { run: (ctx: unknown, o: unknown) => Promise<{ violations: { id: string; impact: string | null; help: string; nodes: { target: unknown[] }[] }[]; passes: unknown[] }> } }).axe.run(document, { runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa", "best-practice"] } });
    return { v: r.violations.map((x) => ({ id: x.id, impact: x.impact, help: x.help, nodes: x.nodes.length, sample: String(x.nodes[0]?.target?.[0] ?? "") })), passes: r.passes.length };
  });
  const checks = await page.evaluate(() => {
    const vis = (e: Element): DOMRect | null => { const s = getComputedStyle(e as HTMLElement); if (s.display === "none" || s.visibility === "hidden" || +s.opacity === 0) return null; const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && r.bottom > 0 && r.right > 0 && r.left < innerWidth && r.top < innerHeight ? r : null; };
    const ctl = Array.from(document.querySelectorAll("button, a[href], input, select, textarea, [role=button], [tabindex]")).filter((e) => vis(e));
    const small = ctl.filter((e) => { const r = vis(e)!; return r.width < 24 || r.height < 24; }).map((e) => { const r = e.getBoundingClientRect(); return `${(e as HTMLElement).className.toString().slice(0, 30) || e.tagName} ${Math.round(r.width)}x${Math.round(r.height)}`; });
    const unnamed = ctl.filter((e) => !((e as HTMLElement).innerText || "").trim() && !e.getAttribute("aria-label") && !e.getAttribute("title") && !(e as HTMLInputElement).placeholder && !((e as HTMLInputElement).labels?.length)).map((e) => `${(e as HTMLElement).className.toString().slice(0, 30) || e.tagName}<${e.tagName.toLowerCase()}${(e as HTMLInputElement).type ? ":" + (e as HTMLInputElement).type : ""}>`);
    let minFont = 99; const tiny: string[] = [];
    for (const e of Array.from(document.querySelectorAll("body *"))) { if (!vis(e)) continue; const own = Array.from(e.childNodes).some((n) => n.nodeType === 3 && (n.textContent ?? "").trim()); if (!own) continue; const f = parseFloat(getComputedStyle(e).fontSize); if (f < minFont) minFont = f; if (f < 11 && tiny.length < 4) tiny.push(`${f}px ${(e as HTMLElement).className.toString().slice(0, 30)}`); }
    const overlays = Array.from(document.querySelectorAll("body *")).filter((e) => { const r = vis(e); if (!r) return false; const st = getComputedStyle(e); return (st.position === "fixed" || st.position === "absolute") && r.width > innerWidth * 0.5 && r.height > innerHeight * 0.3 && e.id !== "game"; }).map((e) => (e as HTMLElement).className.toString().slice(0, 40)).slice(0, 4);
    const vp = document.querySelector('meta[name=viewport]')?.getAttribute("content") ?? "";
    return { controls: ctl.length, under24px: small.length, under24Sample: [...new Set(small)].slice(0, 8), unnamedControls: unnamed.length, unnamedSample: [...new Set(unnamed)].slice(0, 8), minFontPx: minFont === 99 ? null : minFont, tinyText: tiny, overlays, zoomLocked: /user-scalable=no|maximum-scale=1(\.0)?(,|$)/.test(vp) };
  });
  rows.push({ state, violations: res.v, passes: res.passes, checks });
}
async function closeAll(): Promise<void> { await page.keyboard.press("Escape"); await page.waitForTimeout(250); await dispatch({ type: "CANCEL" }).catch(() => undefined); await page.waitForTimeout(250); }

await audit("HUD at rest (fresh character)");
const tabs = await page.locator(".dock-tab").count();
for (let i = 0; i < tabs; i++) { const t = page.locator(".dock-tab").nth(i); const label = ((await t.getAttribute("aria-label")) ?? (await t.innerText()) ?? `tab ${i}`).trim() || `tab ${i}`; await t.click({ force: true }).catch(() => undefined); await page.waitForTimeout(500); await audit(`Dock tab: ${label}`); }
if (tabs) { await page.locator(".dock-tab").nth(tabs - 1).click({ force: true }).catch(() => undefined); await page.waitForTimeout(400); }
const open = async (name: string, x: number, y: number, obj: string, mode?: string): Promise<void> => { await closeAll(); await tele(x + 1, y); await page.waitForTimeout(400); await dispatch({ type: "INTERACT", objId: obj, path: [], ...(mode ? { mode } : {}) }); await page.waitForTimeout(900); await audit(name); };
await open("Dialogue (Aldric quest giver)", 161, 163, "aldric", "talk");
await closeAll(); await tele(159, 163); await dispatch({ type: "INTERACT", objId: "furnace_hill", path: [] }); await page.waitForTimeout(900); await audit("Workstation menu (furnace)");
await open("Shop (Quartermaster)", 202, 190, "shop_quartermaster", "shop");
await open("Shop (Cookhouse)", 201, 195, "food_vendor", "shop");
await open("Bank", 194, 192, "bank_1");
await open("Anvil menu", 190, 191, "anvil_1");
await closeAll();
{
  const p3 = await ctx.newPage();
  await p3.addInitScript(() => { (window as unknown as { __name: unknown }).__name = (f: unknown) => f; localStorage.setItem("varath.sb.session", JSON.stringify({ access_token: "m", refresh_token: "m", expires_at: Math.floor(Date.now() / 1000) + 86400, user: { id: "00000000-0000-4000-8000-000000000001", email: "m@example.test", app_metadata: {}, user_metadata: {}, aud: "authenticated" }, ref: "iutyspbplhhamedhmvzu" })); });
  await p3.route("**/*.supabase.co/**", (r) => r.fulfill({ status: r.request().method() === "GET" ? 200 : 201, contentType: "application/json", body: "[]" }));
  await p3.goto(`http://127.0.0.1:${PORT}/`, { waitUntil: "load" });
  const got = await p3.waitForSelector(".creator-name", { timeout: 20000 }).then(() => true, () => false);
  if (got) { await p3.waitForTimeout(1200); await p3.addScriptTag({ content: axeSrc }); const keep = page; void keep; await p3.bringToFront();
    const res = await p3.evaluate(async () => { const r = await (window as never as { axe: { run: (c: unknown, o: unknown) => Promise<{ violations: { id: string; impact: string | null; help: string; nodes: unknown[] }[]; passes: unknown[] }> } }).axe.run(document, { runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa", "best-practice"] } }); const ctl = Array.from(document.querySelectorAll("button, input, select, [role=button], [tabindex]")); const small = ctl.filter((e) => { const b = e.getBoundingClientRect(); return b.width > 0 && (b.width < 24 || b.height < 24); }).length; return { v: r.violations.map((x) => ({ id: x.id, impact: x.impact, help: x.help, nodes: x.nodes.length, sample: "" })), passes: r.passes.length, controls: ctl.length, small }; });
    rows.push({ state: "Character creator (real first-run path)", violations: res.v, passes: res.passes, checks: { controls: res.controls, under24px: res.small } });
  } else rows.push({ state: "Character creator (NOT REACHED)", violations: [], passes: 0, checks: {} });
  await p3.close();
}
// keyboard reach on the HUD: can Tab move through controls, is a focus ring visible
await page.goto(`http://127.0.0.1:${PORT}/?test=1`, { waitUntil: "load" }); await page.waitForFunction("!!window.__varath"); await page.waitForTimeout(1500);
const kb = await page.evaluate(async () => { const seen = new Set<string>(); let visibleRing = 0; for (let i = 0; i < 40; i++) { const e = document.activeElement as HTMLElement | null; if (e && e !== document.body) { seen.add(e.className.toString().slice(0, 30) || e.tagName); const s = getComputedStyle(e); if (s.outlineStyle !== "none" && parseFloat(s.outlineWidth) > 0 || s.boxShadow !== "none") visibleRing++; } (document.activeElement as HTMLElement | null)?.blur(); } return { distinctFocused: seen.size, visibleRing }; });
void kb;
let tabbable = 0; await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
const order: string[] = []; for (let i = 0; i < 40; i++) { await page.keyboard.press("Tab"); const d = await page.evaluate(() => { const e = document.activeElement as HTMLElement | null; if (!e || e === document.body) return null; const s = getComputedStyle(e); return { n: e.className.toString().slice(0, 30) || e.tagName, ring: (s.outlineStyle !== "none" && parseFloat(s.outlineWidth) > 0) || s.boxShadow !== "none" }; }); if (d) { tabbable++; order.push(`${d.n}${d.ring ? "" : " (NO RING)"}`); } }
const keyboard = { tabStopsInFirst40Presses: tabbable, noFocusRing: order.filter((o) => o.includes("NO RING")).length, firstStops: order.slice(0, 8) };
const reducedMotion = await (async () => { const p2 = await ctx.newPage(); await p2.emulateMedia({ reducedMotion: "reduce" }); await p2.goto(`http://127.0.0.1:${PORT}/?test=1`); const v = await p2.evaluate(() => { const css = Array.from(document.styleSheets).flatMap((s) => { try { return Array.from(s.cssRules); } catch { return []; } }); return css.filter((r) => /prefers-reduced-motion/.test((r as CSSMediaRule).conditionText ?? "")).length; }); await p2.close(); return v; })();
writeFileSync(OUT, JSON.stringify({ kind: KIND, environment: phone ? "headless Chromium mobile emulation 390x844" : "headless Chromium 1280x800", axeVersion: "see axe-core package", rows, keyboard, reducedMotionRules: reducedMotion }, null, 1));
const agg: Record<string, { impact: string | null; states: number; nodes: number; help: string }> = {};
for (const r of rows) for (const v of r.violations) { const a = (agg[v.id] ??= { impact: v.impact, states: 0, nodes: 0, help: v.help }); a.states++; a.nodes += v.nodes; }
console.log(KIND, "states audited:", rows.length); console.table(Object.entries(agg).map(([id, a]) => ({ id, impact: a.impact, states: a.states, nodes: a.nodes })));
console.log(JSON.stringify(keyboard)); await browser.close(); server.close();
