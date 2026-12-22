/**
 * tools/anim-strip.ts
 * -------------------
 * Frame strips of the player's action poses (weapon families, gathering, station
 * work) drawn by the production avatar code, for blind recognition review (C6.5,
 * C6.7, C6.11). One row per family, one column per swing fraction (rest to
 * contact). Automated render; review by a person or a model is recorded as such.
 *
 *   npx tsx tools/anim-strip.ts [--out docs/v2/evidence/shots]
 */
import { launchGuarded } from "./net-guard.ts";
import { stopServer } from "./proc-lib.ts";
import { spawn } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { chromium } from "playwright";

const CHROME = process.env["PW_CHROME"] ?? "/opt/pw-browsers/chromium";
const PORT = 4178;
const BASE = `http://127.0.0.1:${PORT}`;
const oi = process.argv.indexOf("--out");
const OUT = oi >= 0 ? process.argv[oi + 1]! : "docs/v2/evidence/shots";

const ROWS: [string, string, string][] = [
  ["sword", "combat", "sword"], ["spear", "combat", "spear"], ["dagger", "combat", "dagger"],
  ["hammer", "combat", "hammer"], ["claymore", "combat", "claymore"], ["mining", "mining", "pickaxe"],
  ["forestry", "woodcutting", "axe"], ["smith", "crafting", "hammer"], ["sawmill", "crafting", "saw"],
  ["stir", "crafting", ""], ["forage", "foraging", ""], ["fishing", "fishing", "rod"],
];
const FRACS = [1, 0.85, 0.7, 0.55, 0.4, 0.25, 0.12, 0];

const DRAW = `(spec) => {
  const A = window.__varathArt;
  const C = 84, L = 70;
  const c = document.createElement("canvas");
  c.width = L + spec.fracs.length * C; c.height = spec.rows.length * C;
  const g = c.getContext("2d");
  g.fillStyle = "#2b2f2a"; g.fillRect(0, 0, c.width, c.height);
  spec.rows.forEach((r, ri) => {
    g.fillStyle = "#e6dfcc"; g.font = "12px system-ui"; g.fillText(r[0], 6, ri * C + C / 2 + 4);
    spec.fracs.forEach((f, fi) => {
      const cx = L + fi * C + C / 2, cy = ri * C + C / 2 + 8;
      A.drawAvatar(g, cx, cy, 2.2, A.withDefaults({}), { now: 0, moving: false, facing: "right",
        action: { kind: r[1], tool: r[2], frac: f } }, {});
    });
  });
  return c.toDataURL("image/png");
}`;

async function main(): Promise<void> {
  mkdirSync(OUT, { recursive: true });
  const srv = spawn("npx", ["vite", "preview", "--port", String(PORT), "--strictPort"], { stdio: "ignore", detached: true });
  try {
    for (let i = 0; i < 100; i++) {
      try { if ((await fetch(BASE, { signal: AbortSignal.timeout(1000) })).ok) break; } catch { /* wait */ }
      await new Promise((r) => setTimeout(r, 300));
    }
    const browser = await launchGuarded(chromium, { executablePath: CHROME });
    const page = await (await browser.newContext({ viewport: { width: 1000, height: 800 } })).newPage();
    await page.goto(`${BASE}/?test=1`, { waitUntil: "load" });
    await page.waitForFunction("!!window.__varathArt", null, { timeout: 30_000 });
    const url = await page.evaluate(`(${DRAW})(${JSON.stringify({ rows: ROWS, fracs: FRACS })})`) as string;
    writeFileSync(join(OUT, "action-poses.png"), Buffer.from(url.split(",")[1] ?? "", "base64"));
    console.log("wrote", join(OUT, "action-poses.png"));
    await browser.close();
  } finally { stopServer(srv); }
}
main().catch((e) => { console.error(e); process.exit(1); });
