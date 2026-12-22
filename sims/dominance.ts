/**
 * sims/dominance.ts - C4.3 acceptance: no weapon family wins more than 60 % of (band x target) cells
 * of the combat matrix (ESTIMATE threshold, registry C4.3). Reads docs/v2/generated/combat-matrix.md
 * (regenerate with `npm run sim:matrix`). Ties split the cell. Exit 1 over threshold.
 *   npx tsx sims/dominance.ts [--limit 0.6]
 */
import { readFileSync } from "node:fs";
const md = readFileSync(new URL("../docs/v2/generated/combat-matrix.md", import.meta.url), "utf8");
const lim = Number(process.argv[process.argv.indexOf("--limit") + 1]) || 0.6;
const cells = new Map<string, Map<string, number>>();
let band = "";
for (const line of md.split("\n")) {
  const b = /^## Band (L\d+)/.exec(line); if (b) { band = b[1]!; continue; }
  const m = /^\| ([^|]+) \| ([^|]+) \| ([^|]+) \| ([\d.]+|-|n\/a) \|/.exec(line);
  if (!m || m[1] === "Monster" || /^L\d+$/.test(m[1]!.trim()) || !band) continue;
  const ttk = Number(m[4]); if (!isFinite(ttk)) continue;
  const key = `${band}|${m[1]!.trim()}`; const fam = m[2]!.trim();
  if (!cells.has(key)) cells.set(key, new Map());
  cells.get(key)!.set(fam, ttk);
}
function share(filter: (f: string) => boolean): Map<string, number> {
  const wins = new Map<string, number>(); let n = 0;
  for (const c of cells.values()) {
    const entries = [...c].filter(([f]) => filter(f)); if (!entries.length) continue;
    const best = Math.min(...entries.map(([, t]) => Math.round(t * 10)));
    const w = entries.filter(([, t]) => Math.round(t * 10) === best);
    n++; for (const [f] of w) wins.set(f, (wins.get(f) ?? 0) + 1 / w.length);
  }
  for (const [f, v] of wins) wins.set(f, v / n);
  return wins;
}
let bad = 0;
for (const [label, flt] of [["all families", () => true], ["melee only", (f: string) => !/^(bow|staff)/.test(f)]] as Array<[string, (f: string) => boolean]>) {
  const s = [...share(flt)].sort((a, b) => b[1] - a[1]);
  console.log(`${label} (${cells.size} cells): ` + s.map(([f, v]) => `${f} ${(v * 100).toFixed(0)}%`).join(", "));
  if (s[0] && s[0][1] > lim) { console.log(`  FAIL: ${s[0][0]} wins ${(s[0][1] * 100).toFixed(0)}% > ${lim * 100}%`); bad++; }
}
process.exit(bad ? 1 : 0);
