/**
 * tools/interaction-check.ts
 * --------------------------
 * Automated browser check of the point-and-click interaction layer, through the
 * `?test=1` seam, in a guarded browser (net-guard). Desktop mouse + emulated
 * phone touch. This is AUTOMATED emulation, not human play or a physical device.
 *
 *   npm run build && npx tsx tools/interaction-check.ts [outDir]
 */
import { launchGuarded } from "./net-guard.ts";
import { stopServer } from "./proc-lib.ts";
import { spawn, type ChildProcess } from "node:child_process";
import { mkdirSync } from "node:fs";
import { chromium, type Page } from "playwright";

const CHROME = process.env["PW_CHROME"] ?? "/opt/pw-browsers/chromium";
const PORT = 4177;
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

/* eslint-disable @typescript-eslint/no-explicit-any */
const V = "window.__varath";
async function setup(page: Page, dist = 9): Promise<{ mon: string; mt: { x: number; y: number }; open: { x: number; y: number } }> {
  return page.evaluate(`(() => {
    const v = ${V}; const { bridge, content, game } = v;
    const objs = content.objects.filter((o) => o.kind === "monster" && o.monster === "rat");
    const list = objs.length ? objs : content.objects.filter((o) => o.kind === "monster");
    for (const m of list) {
      const st = bridge.state.objects[m.id];
      const mx = Math.round(st && st.pos ? st.pos.x : m.x), my = Math.round(st && st.pos ? st.pos.y : m.y);
      for (const dx of [${dist}, -${dist}]) {
        let clear = true;
        for (let i = 1; i <= ${dist}; i++) if (!bridge.walkable(mx + Math.sign(dx) * i, my)) { clear = false; break; }
        if (clear) {
          const sx = mx + Math.sign(dx) * ${dist}, sy = my, ox = mx + Math.sign(dx) * 4;
          v.teleport(sx, sy);
          return { mon: m.id, mt: { x: mx, y: my }, open: { x: ox, y: sy } };
        }
      }
    }
    throw new Error("no open monster site");
  })()`) as Promise<any>;
}
const probe = (page: Page): Promise<any> => page.evaluate(`(() => { const p = ${V}.game.interactionProbe(); const s = ${V}.bridge.state.player; return { marker: p.marker, hover: p.hover, holdRing: p.holdRing, questArrow: p.questArrow, act: s.activity.kind, path: s.path.length, pos: s.pos }; })()`);
const clientOf = (page: Page, x: number, y: number): Promise<{ x: number; y: number }> => page.evaluate(`${V}.game.interactionProbe().tileToClient(${x}, ${y})`) as Promise<any>;
const monClient = (page: Page, id: string): Promise<{ x: number; y: number }> => page.evaluate(`(() => { const v = ${V}; const d = v.content.objects.find((o) => o.id === "${id}"); const st = v.bridge.state.objects["${id}"]; const p = st && st.pos ? st.pos : d; return v.game.interactionProbe().tileToClient(Math.round(p.x), Math.round(p.y)); })()`) as Promise<any>;
const stopShown = (page: Page): Promise<boolean> => page.locator(".stop-pill:not(.hidden)").count().then((n) => n > 0);

async function main(): Promise<void> {
  const srv = await server();
  const browser = await launchGuarded(chromium, { executablePath: CHROME });
  try {
    // ---------------- desktop (mouse) ----------------
    const dctx = await browser.newContext({ viewport: { width: 1100, height: 700 }, deviceScaleFactor: 1 });
    const d = await dctx.newPage();
    const errs: string[] = [];
    d.on("pageerror", (e) => errs.push(e.message));
    await d.goto(`${BASE}/?test=1`, { waitUntil: "load" });
    await d.waitForFunction("!!window.__varath", null, { timeout: 30_000 });
    await d.waitForTimeout(1200);
    const site = await setup(d);
    await d.waitForTimeout(1500);

    // hover label + outline
    const mc = await monClient(d, site.mon);
    await d.mouse.move(mc.x, mc.y);
    await d.waitForTimeout(250);
    const hv = await probe(d);
    ok(typeof hv.hover === "string" && hv.hover.startsWith("Attack"), `desktop hover shows verb + target ("${hv.hover}")`);
    await d.screenshot({ path: `${OUT}/interaction-hover.png` });
    { const oc = await clientOf(d, site.open.x, site.open.y); await d.mouse.move(oc.x, oc.y); }
    await d.waitForTimeout(150);
    const hv2 = await probe(d); console.log("hover after leave:", hv2.hover);
    ok(hv2.hover === null, "hover clears when the pointer leaves the object");

    // click-to-move: marker persists while walking, then fades after arrival
    const gc = await clientOf(d, site.open.x, site.open.y);
    await d.mouse.click(gc.x, gc.y);
    await d.waitForTimeout(1300); // longer than the old 600 ms marker life
    const walking = await probe(d);
    ok(walking.path > 0 ? walking.marker : true, `marker persists while still walking (path left ${walking.path}, marker ${walking.marker})`);
    await d.screenshot({ path: `${OUT}/interaction-marker-walking.png` });
    await d.waitForFunction(`${V}.bridge.state.player.path.length === 0`, null, { timeout: 15_000 });
    await d.waitForTimeout(1000);
    ok((await probe(d)).marker === false, "marker fades after arrival");

    // click monster: auto-approach + engage, Stop pill, Stop button disengages
    const mc2 = await monClient(d, site.mon);
    await d.mouse.click(mc2.x, mc2.y);
    await d.waitForFunction(`${V}.bridge.state.player.activity.kind === "combat"`, null, { timeout: 15_000 }).catch(() => {});
    const fight = await probe(d);
    ok(fight.act === "combat", `click on a monster walks into range and engages (activity=${fight.act})`);
    await d.waitForTimeout(300);
    ok(await stopShown(d), "Stop pill shows during combat");
    const box = await d.locator(".stop-pill").boundingBox();
    ok(!!box && box.height >= 44, `Stop pill target >= 44px (${box?.width}x${box?.height})`);
    await d.screenshot({ path: `${OUT}/interaction-combat-stop.png` });
    await d.locator(".stop-pill").click();
    await d.waitForTimeout(300);
    ok((await probe(d)).act === "idle" && !(await stopShown(d)), "Stop button disengages and hides");

    // Escape disengages
    await d.mouse.click((await monClient(d, site.mon)).x, (await monClient(d, site.mon)).y);
    await d.waitForFunction(`${V}.bridge.state.player.activity.kind === "combat"`, null, { timeout: 15_000 }).catch(() => {});
    await d.keyboard.press("Escape");
    await d.waitForTimeout(300);
    ok((await probe(d)).act === "idle", "Escape disengages");
    ok(errs.length === 0, `no page errors on desktop (${errs.length})`);
    await dctx.close();

    // ---------------- phone (touch) ----------------
    const tctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true });
    const t = await tctx.newPage();
    const terrs: string[] = [];
    t.on("pageerror", (e) => terrs.push(e.message));
    await t.goto(`${BASE}/?test=1`, { waitUntil: "load" });
    await t.waitForFunction("!!window.__varath", null, { timeout: 30_000 });
    await t.waitForTimeout(1200);
    const ts = await setup(t, 3);
    await t.waitForTimeout(1500);
    const tm = await monClient(t, ts.mon);
    // synthetic touch hold (Playwright's touchscreen can only tap)
    const fire = (type: string, x: number, y: number): Promise<unknown> => t.evaluate(`document.getElementById("game").dispatchEvent(new PointerEvent("${type}", { pointerId: 7, pointerType: "touch", isPrimary: true, clientX: ${x}, clientY: ${y}, button: 0, bubbles: true }))`);
    await fire("pointerdown", tm.x, tm.y);
    await t.waitForTimeout(200);
    ok((await probe(t)).holdRing === true, "touch hold shows the progress ring before the menu");
    await t.screenshot({ path: `${OUT}/interaction-hold-ring.png` });
    await t.waitForTimeout(350);
    await fire("pointerup", tm.x, tm.y);
    await t.waitForTimeout(250);
    const menuOpen = await t.locator(".ctx-menu").isVisible();
    ok(menuOpen, "long-press opens the context menu");
    const heights = await t.locator(".ctx-item").evaluateAll((els) => els.map((e) => Math.round(e.getBoundingClientRect().height)));
    ok(heights.length > 0 && heights.every((h) => h >= 44), `menu rows >= 44px on touch (${heights.join(",")})`);
    const cb = await t.locator(".ctx-close").boundingBox();
    ok(!!cb && cb.width >= 44 && cb.height >= 44, `menu close >= 44px (${cb?.width}x${cb?.height})`);
    await t.screenshot({ path: `${OUT}/interaction-touch-menu.png` });
    await t.locator(".ctx-close").dispatchEvent("pointerdown");
    await t.waitForTimeout(200);

    // tap = default action: engages the monster
    const tm2 = await monClient(t, ts.mon);
    await t.touchscreen.tap(tm2.x, tm2.y);
    await t.waitForFunction(`${V}.bridge.state.player.activity.kind === "combat"`, null, { timeout: 15_000 }).catch(() => {});
    const tp = await probe(t);
    console.log("touch tap probe", JSON.stringify(tp), "menuVisible", await t.locator(".ctx-menu").isVisible());
    ok(tp.act === "combat", "tap on a monster auto-approaches and engages");
    ok(await stopShown(t), "Stop pill shows on phone during combat");
    await t.screenshot({ path: `${OUT}/interaction-touch-combat.png` });
    await t.locator(".stop-pill").tap();
    await t.waitForTimeout(300);
    ok((await probe(t)).act === "idle", "tapping Stop disengages on phone");
    // quest arrow: objective off-screen -> pinned edge arrow; tapping it travels
    const qa = await t.evaluate(`(() => { const v = ${V}; const al = v.content.objects.find((o) => o.id === "aldric");
      v.bridge.state.player.quests["q_ash_and_knuckle"] = { step: 2, killCount: 0 };
      localStorage.setItem("varath-tracked-quest", "q_ash_and_knuckle");
      for (const d of [22, -22, 26, -26]) { if (v.bridge.walkable(al.x + d, al.y)) { v.teleport(al.x + d, al.y); return true; } }
      return false; })()`);
    await t.waitForTimeout(1500);
    const qp = await probe(t);
    ok(qa === true && !!qp.questArrow, `off-screen quest objective pins an edge arrow (${JSON.stringify(qp.questArrow)})`);
    if (qp.questArrow) {
      await t.screenshot({ path: `${OUT}/interaction-quest-arrow.png` });
      await t.touchscreen.tap(qp.questArrow.x, qp.questArrow.y);
      await t.waitForTimeout(500);
      ok((await probe(t)).path > 0, "tapping the quest arrow starts travel toward the objective");
    }
    ok(terrs.length === 0, `no page errors on phone (${terrs.length})`);
    await tctx.close();
  } finally {
    await browser.close();
    stopServer(srv);
  }
  console.log(fails === 0 ? "\ninteraction-check: all passed (automated emulation only)" : `\ninteraction-check: ${fails} FAILED`);
  process.exit(fails === 0 ? 0 : 1);
}
main().catch((e) => { console.error(e); process.exit(1); });
