/**
 * tools/check-installable.ts  (registry C1.16)
 * Browser installability of the BUILT app in the guarded harness: Chromium's own check
 * (CDP Page.getInstallabilityErrors) must report 0 errors, the manifest must carry the required
 * members, every manifest icon must exist and decode at its declared size, and the 192 and 512 icons
 * are rendered into a PNG for a human to look at.
 *   npx tsx tools/check-installable.ts [outPng]
 */
import { readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { launchOfflineBrowser } from "./sw-harness.ts";
import { startStatic } from "./offline/static-server.ts";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const OUT = resolve(process.argv[2] ?? join(ROOT, "shots", "installable-icons.png"));
const fails: string[] = [];
const check = (ok: boolean, msg: string): void => { console.log(`${ok ? "ok  " : "FAIL"} ${msg}`); if (!ok) fails.push(msg); };

const m = JSON.parse(readFileSync(join(ROOT, "dist", "manifest.webmanifest"), "utf8")) as Record<string, unknown> & { icons: { src: string; sizes: string; type: string; purpose: string }[] };
for (const k of ["id", "name", "short_name", "start_url", "scope", "display", "theme_color", "background_color"]) check(typeof m[k] === "string" && (m[k] as string) !== "", `manifest has ${k}`);
check(m["display"] === "standalone", "display is standalone");
const has = (size: string, purpose: string): boolean => m.icons.some((i) => i.sizes === size && i.type === "image/png" && i.purpose === purpose);
check(has("192x192", "any") && has("512x512", "any"), "PNG 192 and 512 (any) icons declared");
check(has("192x192", "maskable") && has("512x512", "maskable"), "PNG 192 and 512 maskable icons declared");
check(m.icons.some((i) => i.type === "image/svg+xml"), "the existing SVG icon is kept");

const server = await startStatic(join(ROOT, "dist"));
const { browser, context } = await launchOfflineBrowser({ width: 700, height: 420 });
try {
  const page = await context.newPage();
  await page.goto(server.url + "/");
  await page.waitForTimeout(1500);
  const cdp = await context.newCDPSession(page);
  const r = await cdp.send("Page.getInstallabilityErrors") as { installabilityErrors: { errorId: string }[] };
  // "in-incognito" is an artefact of the automated browser (a fresh, non-persistent context is always reported as incognito); it says nothing about the manifest. Everything else must be absent.
  r.installabilityErrors = r.installabilityErrors.filter((e) => e.errorId !== "in-incognito");
  check(r.installabilityErrors.length === 0, `Page.getInstallabilityErrors reports ${r.installabilityErrors.length} error(s)${r.installabilityErrors.length ? ": " + r.installabilityErrors.map((e) => e.errorId).join(",") : ""}`);
  const apple = await page.evaluate(() => document.querySelector('link[rel="apple-touch-icon"]')?.getAttribute("href"));
  check(apple === "./apple-touch-icon.png", `apple-touch-icon points at a PNG (${apple})`);
  // every icon decodes at its declared size; render 192 and 512 side by side
  const sizes = await page.evaluate(async (icons) => {
    const out: Record<string, [number, number]> = {};
    for (const i of icons) { const img = new Image(); img.src = i.src; await img.decode(); out[i.src] = [img.naturalWidth, img.naturalHeight]; }
    return out;
  }, m.icons.filter((i) => i.type === "image/png").map((i) => ({ src: i.src })));
  for (const i of m.icons.filter((x) => x.type === "image/png")) { const [w, h] = sizes[i.src]!; check(`${w}x${h}` === i.sizes, `${i.src} decodes at ${w}x${h} (declared ${i.sizes})`); }
  await page.setContent(`<body style="margin:0;background:#2a2218;display:flex;gap:16px;align-items:center;padding:16px"><img src="${server.url}/icon-192.png"><img src="${server.url}/icon-512.png" style="width:384px"><img src="${server.url}/icon-maskable-192.png"></body>`);
  await page.waitForTimeout(500);
  await page.screenshot({ path: OUT });
  console.log("icons rendered to " + OUT);
} finally { await browser.close(); await server.close(); }
if (fails.length) { console.error(`FAIL (${fails.length})`); process.exit(1); }
console.log("OK");
