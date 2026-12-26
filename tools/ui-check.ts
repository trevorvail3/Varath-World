/**
 * tools/ui-check.ts
 * -----------------
 * Automated browser check of the UI overhaul items (docs/v2/evidence/ui-audit.md), through the
 * `?test=1` seam in a guarded browser. Emulated phone touch + desktop. NOT human play, not a device.
 *
 *   npm run build && npx tsx tools/ui-check.ts [outDir]
 */
import { launchGuarded } from "./net-guard.ts";
import { stopServer } from "./proc-lib.ts";
import { spawn, type ChildProcess } from "node:child_process";
import { mkdirSync } from "node:fs";
import { chromium, type Page } from "playwright";

const CHROME = process.env["PW_CHROME"] ?? "/opt/pw-browsers/chromium";
const PORT = 4179;
const BASE = `http://127.0.0.1:${PORT}`;
const OUT = process.argv[2] ?? "docs/v2/evidence/shots";
mkdirSync(OUT, { recursive: true });
let fails = 0;
const ok = (c: boolean, m: string): void => { console.log(`${c ? "PASS" : "FAIL"}  ${m}`); if (!c) fails++; };

async function server(): Promise<ChildProcess> {
  const srv = spawn("npx", ["vite", "preview", "--port", String(PORT), "--strictPort"], { stdio: "ignore", detached: true });
  const end = Date.now() + 60_000;
  for (;;) {
    if (Date.now() > end) throw new Error("preview never came up");
    try { if ((await fetch(BASE, { signal: AbortSignal.timeout(1000) })).ok) return srv; } catch { /* wait */ }
    await new Promise((r) => setTimeout(r, 300));
  }
}
const V = "window.__varath";
async function open(page: Page): Promise<void> {
  await page.goto(`${BASE}/?test=1`, { waitUntil: "load" });
  await page.waitForFunction("!!window.__varath", null, { timeout: 30_000 });
  await page.waitForTimeout(1500);
}

async function main(): Promise<void> {
  const srv = await server();
  const browser = await launchGuarded(chromium, { executablePath: CHROME });
  try {
    // ---------- phone: quick rail, pack slots, text floor ----------
    const pctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
    const p = await pctx.newPage();
    const errs: string[] = [];
    p.on("pageerror", (e) => errs.push(e.message));
    await open(p);
    const rail = await p.evaluate(`[...document.querySelectorAll(".qb-btn")].map((b) => { const r = b.getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height), Math.round(r.left), Math.round(r.right), Math.round(r.top), Math.round(r.bottom)]; })`) as number[][];
    ok(rail.length === 4 && rail.every((r) => r[0]! >= 44 && r[1]! >= 44), `quick bar: 4 buttons, each >= 44x44 (${JSON.stringify(rail.map((r) => r.slice(0, 2)))})`);
    ok(rail.every((r) => r[2]! >= 0 && r[3]! <= 390 && r[4]! >= 0 && r[5]! <= 844), "quick bar: fully on screen, none clipped");
    await p.locator(".dock-tab").first().click({ force: true });
    await p.waitForTimeout(600);
    const slots = await p.evaluate(`[...document.querySelectorAll(".inv-slot")].map((b) => { const r = b.getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height)]; })`) as number[][];
    ok(slots.length >= 28 && slots.every((s) => s[0]! >= 44 && s[1]! >= 44), `pack: ${slots.length} slots, each >= 44x44`);
    const fit = await p.evaluate(`(() => { const g = document.querySelector(".inv-grid"); const b = document.querySelector(".dock-body"); return g.scrollWidth <= b.clientWidth && b.scrollWidth <= b.clientWidth; })()`);
    ok(fit === true, "pack: grid fits the dock body with no sideways scroll");
    await p.screenshot({ path: `${OUT}/ui-phone-pack.png` });
    // text floor: no visible text node under 12px (computed)
    const tiny = await p.evaluate(`(() => { const bad = new Set(); const w = document.createTreeWalker(document.getElementById("hud"), NodeFilter.SHOW_TEXT); let n; while ((n = w.nextNode())) { if (!n.textContent.trim()) continue; const el = n.parentElement; const s = getComputedStyle(el); if (s.display === "none" || s.visibility === "hidden") continue; const r = el.getBoundingClientRect(); if (r.width === 0) continue; if (parseFloat(s.fontSize) < 11.99) bad.add(el.className + ":" + s.fontSize); } return [...bad]; })()`) as string[];
    ok(tiny.length === 0, `text floor 12px on the open HUD${tiny.length ? " " + JSON.stringify(tiny.slice(0, 8)) : ""}`);

    // ---------- Escape closes a skill detail modal ----------
    await p.locator(".dock-tab").nth(1).click({ force: true });
    await p.waitForTimeout(500);
    await p.locator(".skill-cell").first().click({ force: true });
    await p.waitForTimeout(500);
    const shown = await p.locator(".skilldetail-backdrop:not(.hidden)").count();
    await p.keyboard.press("Escape");
    await p.waitForTimeout(300);
    const after = await p.locator(".skilldetail-backdrop:not(.hidden)").count();
    ok(shown === 1 && after === 0, `Escape closes the skill detail modal (open=${shown}, after=${after})`);

    // ---------- quest banner: a tap collapses, never un-tracks ----------
    await p.evaluate(`localStorage.removeItem("varath-tracked-quest")`);
    await p.waitForTimeout(1200);
    const bannerVisible = await p.locator(".guide-banner:not(.hidden)").count();
    if (bannerVisible) {
      const before = await p.evaluate(`localStorage.getItem("varath-tracked-quest")`);
      await p.locator(".guide-banner").click({ force: true });
      await p.waitForTimeout(400);
      const collapsed = await p.locator(".guide-banner.collapsed").count();
      const tracked = await p.evaluate(`localStorage.getItem("varath-tracked-quest")`);
      ok(tracked !== "__none__" && tracked === before, `banner tap keeps tracking (value ${before} -> ${tracked})`);
      ok(collapsed === 1, "banner tap collapses to a chip");
      await p.locator(".guide-banner").click({ force: true });
      await p.waitForTimeout(300);
      ok((await p.locator(".guide-banner.collapsed").count()) === 0 && (await p.locator(".guide-banner:not(.hidden)").count()) === 1, "second tap expands it again");
    } else console.log("SKIP  quest banner not shown in the test seam");
    await pctx.close();

    // ---------- desktop: make-N chips at the anvil, keyboard movement ----------
    const dctx = await browser.newContext({ viewport: { width: 1100, height: 700 } });
    const d = await dctx.newPage();
    d.on("pageerror", (e) => errs.push(e.message));
    await open(d);
    const set = await d.evaluate(`(() => {
      const v = ${V}; const st = v.bridge.stationRecipes("anvil");
      const a = st.find((r) => r.requires && r.produces);
      if (!a) return null;
      const pl = v.bridge.state.player;
      pl.skills[a.skill].level = Math.max(pl.skills[a.skill].level, a.levelReq);
      const first = Object.entries(a.requires)[0];
      pl.inventory[0] = { item: first[0], qty: first[1] * 10 };
      for (const [it, q] of Object.entries(a.requires)) if (it !== first[0]) pl.inventory[1] = { item: it, qty: q * 10 };
      const o = v.content.objects.find((x) => x.id === "anvil_1");
      v.teleport(o.x, o.y + 1);
      return { id: a.id, raw: first[0], per: first[1] };
    })()`) as { id: string; raw: string; per: number } | null;
    if (!set) console.log("SKIP  no anvil recipe with requirements");
    else {
      await d.waitForTimeout(1500);
      const pos = await d.evaluate(`${V}.game.interactionProbe().tileToClient(${await d.evaluate(`${V}.content.objects.find((x) => x.id === "anvil_1").x`)}, ${await d.evaluate(`${V}.content.objects.find((x) => x.id === "anvil_1").y`)})`) as { x: number; y: number };
      await d.mouse.click(pos.x, pos.y);
      await d.waitForTimeout(1500);
      const chips = await d.locator(".ctx-chip").allTextContents();
      ok(chips.join(",") === "1,5,10,All", `station menu offers Make 1 / 5 / 10 / All (${chips.join(",")})`);
      await d.screenshot({ path: `${OUT}/ui-make-chips.png` });
      await d.locator(".ctx-chip", { hasText: /^5$/ }).click();
      const on = await d.locator(".ctx-chip.on").textContent();
      ok(on === "5" && (await d.locator(".ctx-backdrop:not(.hidden)").count()) === 1, "choosing a quantity keeps the menu open and marks it");
      await d.evaluate(`document.querySelector(".ctx-chips").scrollIntoView()`);
      const before = await d.evaluate(`${V}.bridge.state.player.inventory.reduce((n, s) => n + (s && s.item === "${set.raw}" ? s.qty : 0), 0)`) as number;
      // pick the recipe by its output name
      const outName = await d.evaluate(`${V}.content.items[${V}.content.actions ? "" : ""]?.name ?? ""`).catch(() => "");
      void outName;
      const btn = d.locator(".ctx-item:not(.ctx-locked)").first();
      await btn.click();
      await d.waitForTimeout(9000);
      const afterQ = await d.evaluate(`${V}.bridge.state.player.inventory.reduce((n, s) => n + (s && s.item === "${set.raw}" ? s.qty : 0), 0)`) as number;
      const used = before - afterQ;
      console.log(`INFO  made with Make 5: used ${used} of ${set.raw} (per craft varies by recipe)`);
      ok(used > 0 && used <= 5 * 12, "a bounded run consumed materials and stopped (did not use the whole stack)");
      ok(afterQ > 0, "Make 5 left materials in the pack (not an All run)");
    }

    // keyboard movement
    await d.evaluate(`${V}.teleport(${V}.bridge.state.player.pos.x + 3, ${V}.bridge.state.player.pos.y)`);
    await d.waitForTimeout(800);
    await d.keyboard.press("Escape");
    const x0 = await d.evaluate(`${V}.bridge.state.player.pos.x`) as number;
    const y0 = await d.evaluate(`${V}.bridge.state.player.pos.y`) as number;
    await d.mouse.move(5, 5);
    for (const k of ["ArrowRight", "ArrowLeft", "ArrowUp", "ArrowDown", "d", "a", "w", "s"]) {
      await d.keyboard.press(k);
      await d.waitForTimeout(900);
    }
    const x1 = await d.evaluate(`${V}.bridge.state.player.pos.x`) as number;
    const y1 = await d.evaluate(`${V}.bridge.state.player.pos.y`) as number;
    console.log(`INFO  keyboard walk: (${x0},${y0}) -> (${x1},${y1})`);
    await d.keyboard.press("ArrowRight"); await d.waitForTimeout(1200);
    const x2 = await d.evaluate(`${V}.bridge.state.player.pos.x`) as number;
    ok(x2 !== x1 || (await d.evaluate(`${V}.bridge.state.player.pos.y`)) !== y1, "an arrow key moves the player");
    ok(errs.length === 0, `no page errors (${errs.slice(0, 2).join("; ")})`);
    await dctx.close();
  } finally {
    await browser.close();
    stopServer(srv);
  }
  console.log(fails ? `${fails} FAILED` : "ALL PASSED");
  process.exit(fails ? 1 : 0);
}
void main();
