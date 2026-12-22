/**
 * tools/audit-consistency.ts  (C4.6, DEF-28)
 * ------------------------------------------
 * Registry/renderer consistency check. Read-only. Lists every mismatch between content data and
 * the places that must agree with it, and exits 1 when any exist.
 *   npx tsx tools/audit-consistency.ts           # report, exit 1 on mismatch
 *   npx tsx tools/audit-consistency.ts --inject  # negative control: one injected mismatch per check must be caught
 *
 * Checks: (1) every monster drawn through the humanoid figure is in HUMANOID_MONSTERS (otherwise it lunges
 * like an animal); (2) every ordinary melee mainhand weapon has an explicit wepType, and the type agrees with
 * its attack style; (3) every critter species placed in the world has a draw case; (4) DAY_CYCLE_MS has a
 * single definition.
 */
import { readFileSync, readdirSync } from "node:fs";
import { content } from "../src/content/index.ts";

type Any = any; // eslint-disable-line @typescript-eslint/no-explicit-any
const read = (p: string): string => readFileSync(new URL("../" + p, import.meta.url), "utf8");

export function humanoidDrawn(render: string): string[] {
  const i = render.indexOf("function drawMonsterBody"); const j = render.indexOf("\n}\n", i);
  const out: string[] = [];
  for (const m of render.slice(i, j).matchAll(/((?:\s*case "[a-z_0-9]+":)+)\s*([^\n]*)/g)) {
    if (/\bH\(|drawHumanoid/.test(m[2] ?? "")) for (const c of (m[1] ?? "").matchAll(/case "([a-z_0-9]+)"/g)) out.push(c[1]!);
  }
  return out;
}
export function humanoidSet(render: string): Set<string> {
  const m = /const HUMANOID_MONSTERS = new Set\(\[([\s\S]*?)\]\)/.exec(render);
  return new Set([...(m?.[1] ?? "").matchAll(/"([a-z_0-9]+)"/g)].map((x) => x[1]!));
}
export function critterCases(render: string): Set<string> {
  const i = render.indexOf("function drawCritter"); const j = render.indexOf("\n}\n", i);
  const body = render.slice(i, j);
  const s = new Set([...body.matchAll(/case "([a-z_0-9]+)":/g)].map((x) => x[1]!));
  for (const m of body.matchAll(/species === "([a-z_0-9]+)"/g)) s.add(m[1]!);
  const dflt = /default: \{ \/\/ ([a-z]+)/.exec(body); if (dflt) s.add(dflt[1]!); // the default branch is documented as the rabbit
  return s;
}
const STYLE_OK: Record<string, string[]> = { sword: ["slash"], claymore: ["slash"], dagger: ["stab", "slash"], spear: ["stab"], hammer: ["crush"] };

export function check(items: Record<string, Any>, objects: Any[], render: string, dayCycleDefs: string[]): string[] {
  const bad: string[] = [];
  const hs = humanoidSet(render);
  for (const m of new Set(humanoidDrawn(render))) if (!hs.has(m)) bad.push(`humanoid-set: ${m} is drawn as a humanoid but missing from HUMANOID_MONSTERS (lunges like an animal)`);
  for (const d of Object.values(items)) {
    if (d.slot !== "mainhand" || d.tool || d.ranged || d.magic) continue;
    if (!d.wepType) { bad.push(`wepType: ${d.id} has no explicit wepType`); continue; }
    const ok = STYLE_OK[d.wepType];
    if (ok && d.attackStyle && !ok.includes(d.attackStyle)) bad.push(`wepType: ${d.id} wepType ${d.wepType} disagrees with attackStyle ${d.attackStyle}`);
  }
  const cc = critterCases(render);
  for (const o of objects) if (o.kind === "critter" && o.species && !cc.has(o.species)) bad.push(`critter: ${o.id} species ${o.species} has no draw case`);
  if (dayCycleDefs.length > 1) bad.push(`day-cycle: DAY_CYCLE_MS defined in ${dayCycleDefs.length} files (${dayCycleDefs.join(", ")})`);
  return bad;
}
function dayCycleDefs(): string[] {
  const out: string[] = [];
  const walk = (dir: string): void => { for (const e of readdirSync(new URL("../" + dir, import.meta.url), { withFileTypes: true })) { if (e.isDirectory()) walk(dir + "/" + e.name); else if (e.name.endsWith(".ts") && /(?:const|let)\s+DAY_CYCLE_MS\s*=/.test(read(dir + "/" + e.name))) out.push(dir + "/" + e.name); } };
  walk("src");
  return out;
}

const render = read("src/client/render.ts");
const defs = dayCycleDefs();
if (process.argv.includes("--inject")) {
  const clone = JSON.parse(JSON.stringify(content.items)) as Record<string, Any>;
  const cases: Array<[string, string[]]> = [];
  const base = check(clone, content.objects as Any[], render, ["a"]);
  const run = (name: string, mut: () => string[]): void => { const r = mut(); const hit = r.some((x) => x.startsWith(name)); cases.push([name, hit ? [] : ["MISSED"]]); };
  run("humanoid-set", () => check(clone, content.objects as Any[], render.replace(/"cult_magus",/, ""), ["a"]).filter((x) => !base.includes(x)));
  run("wepType", () => { const c = JSON.parse(JSON.stringify(clone)); delete c["sword_1"].wepType; return check(c, content.objects as Any[], render, ["a"]); });
  run("critter", () => check(clone, [{ id: "zz", kind: "critter", species: "heron" }], render, ["a"]));
  run("day-cycle", () => check(clone, content.objects as Any[], render, ["a", "b"]));
  let miss = 0; for (const [n, r] of cases) { console.log(`${r.length ? "MISSED" : "CAUGHT"}  ${n}`); if (r.length) miss++; }
  process.exit(miss ? 1 : 0);
}
const bad = check(content.items as Record<string, Any>, content.objects as Any[], render, defs);
for (const b of bad) console.log(b);
console.log(`\n${bad.length} mismatch(es)`);
process.exit(bad.length ? 1 : 0);
