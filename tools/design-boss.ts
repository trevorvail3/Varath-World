/**
 * tools/design-boss.ts
 * --------------------
 * Boss ladder, per-boss viability by wearer level and style (real core), reward-role matrix and the
 * boss-to-boss reward/access dependency graph. Writes docs/v2/generated/design/boss-graph.json.
 * Requires docs/v2/generated/design/bis-matrix.json (standard kits per stage are read from its
 * composite runs so no kit logic is duplicated).
 *
 *   npx tsx tools/design-boss.ts              # self-test, 4 workers (about 3-6 min), write boss-graph.json
 *   npx tsx tools/design-boss.ts --self-test
 *
 * SIMULATION, NOT HUMAN PLAY: seeded bot, stands and trades blows, steps out of armed slams, eats
 * stage-appropriate ordinary food at 55% HP. "Viable" = kills in every seed with at most one death in four.
 * Deaths and food are sim outcomes for the STANDARD (ordinary-route) kit of the stage, so they show
 * what ordinary gear can do, not what rare drops add (the BiS matrix covers that).
 */
import { spawn } from "node:child_process";
import { readFileSync, writeFileSync, mkdirSync, rmSync } from "node:fs";
import { join } from "node:path";
import {
  Any, content, equipment, byId, inventory, validation, fightX, ordinaryFood, spawnOf, bestOption, optionCount, mean, median, r1, r2, writeOut, arg, flag, STAGES, OUT_DIR, readJson, styleOf,
} from "./design-lib.ts";

export const ROSTER: { id: string; group: "boss" | "act2-site" }[] = [
  ...["quartermaster_brann", "ashen_widow", "hollow_warden", "bog_warden", "green_baron", "spine_warlord", "hollow_prophet", "boneman", "marrow_keeper", "greyback", "ashen_wyrm", "pale_warden", "delve_horror", "dread_ferryman", "gaunt_below", "vorlag"].map((id) => ({ id, group: "boss" as const })),
  ...["barrow_king", "vault_warden", "drowned_magistrate", "storm_herald", "pale_gatekeeper", "pale_herald"].map((id) => ({ id, group: "act2-site" as const })),
];
const SEEDS = [7, 19, 43, 61, 97, 131, 151, 173];
const LIMIT = 8 * 60_000;
type Style = "melee" | "ranged" | "magic";

function stdKits(): Record<string, Record<string, { equip: Record<string, string>; autocast: boolean }>> {
  const bis = readJson("docs/v2/generated/design/bis-matrix.json");
  const out: Any = {};
  for (const s of bis.stages) {
    out[s.level] = {};
    for (const style of ["melee", "ranged", "magic"] as Style[]) {
      const c = s.composite.find((x: Any) => x.style === style && x.kit === "standard-ordinary-route");
      if (c) out[s.level][style] = { equip: c.equipment, autocast: style === "magic" };
    }
  }
  return out;
}

// ---------------------------------------------------------------------------------------------
// Worker: viability grid for a chunk of bosses
// ---------------------------------------------------------------------------------------------
function runChunk(ids: string[]): Any[] {
  const kits = stdKits(); const rows: Any[] = [];
  for (const id of ids) {
    if (!spawnOf(id)) { rows.push({ boss: id, error: "no spawn object" }); continue; }
    for (const lvl of STAGES) for (const style of ["melee", "ranged", "magic"] as Style[]) {
      const k = kits[lvl]?.[style]; if (!k) continue;
      const w = byId.get(k.equip["mainhand"]!)!;
      const opt = bestOption(id, lvl, k.equip, optionCount(w), k.autocast);
      const rs = SEEDS.map((s0) => fightX({ monster: id, level: lvl, equipment: k.equip, seed: s0, mode: "kill", dodge: true, food: 20, foodItem: ordinaryFood(lvl).id, attackOption: opt, autocast: k.autocast, limitMs: LIMIT }));
      const kills = rs.filter((r) => r.ttkMs !== null);
      rows.push({ boss: id, level: lvl, style, weapon: k.equip["mainhand"], kills: kills.length, deaths: rs.filter((r) => r.died).length, seeds: rs.length, ttkMedianS: kills.length ? r1(median(kills.map((r) => r.ttkMs! / 1000))!) : null, ateMedian: median(rs.map((r) => r.ate)), hpLostMedian: median(rs.map((r) => r.damageTaken)), arrowsMedian: median(rs.map((r) => r.quiverUsed)), graceMedian: median(rs.map((r) => r.graceUsed)), timeouts: rs.filter((r) => r.ttkMs === null && !r.died).length });
    }
  }
  return rows;
}

// ---------------------------------------------------------------------------------------------
// Static boss facts, drops, reward roles
// ---------------------------------------------------------------------------------------------
const coin = (inventory.otherItems as Any[]).find((i) => i.id === "worn_coin")?.economicValue?.marketValue ?? 20;
const mv = (id: string): number => { const e = byId.get(id) ?? (inventory.otherItems as Any[]).find((i) => i.id === id); return e?.economicValue?.marketValue ?? 0; };
const isPet = (id: string): boolean => id.startsWith("pet_");
const isMount = (id: string): boolean => id.startsWith("mount_");
function classify(item: string): string {
  const d = content.items[item as never] as Any; if (!d) return "unknown";
  if (isPet(item)) return "pet"; if (isMount(item)) return "mount";
  if (item === "shard_of_orun") return "shard";
  if (d.cat === "Quest") return "key/quest";
  if (d.slot && !isPet(item)) return "gear";
  if (["Bars", "Gems", "Materials", "Seeds", "Foraged", "Finds"].includes(d.cat)) return "component";
  if (["Combat Items", "Food"].includes(d.cat)) return "consumable";
  return "loot";
}
const flagSetters = (flagName: string): string[] => (content.quests as Any[]).filter((q) => JSON.stringify(q).includes(`"${flagName}"`) && JSON.stringify(q.steps ?? []).includes(`"${flagName}"`) || (q.reward?.flags ?? []).includes?.(flagName)).map((q) => q.id);
function questsFor(boss: string): string[] { return (content.quests as Any[]).filter((q) => JSON.stringify(q.steps ?? []).includes(`"${boss}"`)).map((q) => q.id); }

function staticFacts(id: string, group: string): Any {
  const m = content.monsters[id] as Any; const obj = (content.objects as Any[]).find((o) => o.kind === "monster" && o.monster === id) as Any;
  const drops = ((m.drops ?? []) as Any[]).map((d) => {
    const avg = ((d.min ?? 1) + (d.max ?? d.min ?? 1)) / 2; const cls = classify(d.item);
    const val = d.item === "worn_coin" ? coin : mv(d.item);
    const e = byId.get(d.item);
    const excl = e ? (e.acquisition.sources as Any[]).every((s) => (s.ref === id) || ["boss_pet", "quest_reward", "world_chest", "world_find"].includes(s.kind)) : false;
    return { item: d.item, name: (content.items as Any)[d.item]?.name ?? d.item, tier: d.tier, chance: d.chance, avgQty: avg, class: cls, expectedGoldPerKill: Math.round(d.chance * avg * val), bossExclusive: excl };
  });
  const gold = drops.reduce((a, d) => a + d.expectedGoldPerKill, 0);
  const mech = ((m.mechanics ?? []) as Any[]).map((x) => ({ type: x.type, every: x.every, mult: x.mult, below: x.below, frac: x.frac, reduce: x.reduce, tell: x.tell }));
  const flagId = obj?.requiresFlag as string | undefined;
  const access: string[] = [];
  if (flagId) access.push(`flag ${flagId}${flagSetters(flagId).length ? " (set by " + flagSetters(flagId).join(", ") + ")" : ""}`);
  if (m.bountyReq) access.push(`Bounty ${m.bountyReq}`);
  if (id === "delve_horror") access.push("wave 4 of the Delve (waves clear in order; boss never respawns on its own)");
  if (id === "greyback") access.push("wanders a patrol route (crier announces); no flag");
  if (!access.length) access.push("open world (no flag)");
  return { id, group, name: m.name, level: m.level, hp: m.hp, acc: m.acc, def: m.def, maxHit: m.maxHit, speedMs: m.speed, attackStyle: m.attackStyle, weakness: m.weakness, xp: m.xp, mechanics: mech, hint: m.bossHint ?? null, desc: m.desc ?? null, spawn: obj ? { id: obj.id, x: obj.x, y: obj.y, patrol: !!obj.patrol } : null, access, quests: questsFor(id), repeatable: id === "delve_horror" ? "per Delve run" : id === "pale_gatekeeper" || id === "pale_herald" ? "repeatable (keys drop every kill; doors flag-latched)" : "yes (9 s respawn, COMBAT.respawn)", drops, expectedGoldPerKill: gold, goldCoinShare: Math.round(((drops.find((d) => d.item === "worn_coin")?.expectedGoldPerKill ?? 0) / Math.max(1, gold)) * 100) };
}

function roleMatrix(f: Any): Any {
  const has = (cls: string, pred?: (d: Any) => boolean): string[] => f.drops.filter((d: Any) => d.class === cls && (!pred || pred(d))).map((d: Any) => d.item);
  const gear = f.drops.filter((d: Any) => d.class === "gear");
  const signature = gear.filter((d: Any) => d.bossExclusive && ["rare", "legendary"].includes(d.tier)).map((d: Any) => d.item);
  const secondary = gear.filter((d: Any) => !signature.includes(d.item)).map((d: Any) => d.item);
  const worldChest = (content.objects as Any[]).filter((o) => o.id?.startsWith && false).length; void worldChest;
  const milestoneXp = [1000, 2500, 5000, 10000, 25000];
  return { signature, secondary, component: has("component").filter((i) => { const e = byId.get(i); void e; return true; }), pet: has("pet"), mount: has("mount"), shard: has("shard"), keyOrQuest: has("key/quest"), cosmetic: [], lore: f.quests, achievement: f.group === "boss" ? [`kill milestones 10/25/50/100/250 pay XP lamps ${milestoneXp.join("/")}`] : [], notes: [] };
}

// ---------------------------------------------------------------------------------------------
// Graph
// ---------------------------------------------------------------------------------------------
function buildGraph(facts: Any[], _viability: Any[]): Any {
  const edges: Any[] = [];
  const add = (from: string, to: string, type: string, evidence: string, detail: string): void => { edges.push({ from, to, type, evidence, detail }); };
  // Story gates (verified: quest `requires` chain, quests.ts 1959-2043)
  const chain = ["barrow_king", "vault_warden", "drowned_magistrate", "storm_herald"];
  for (let i = 1; i < chain.length; i++) add(chain[i - 1]!, chain[i]!, "story", "verified", `${(content.quests as Any[]).find((q) => (q as Any).requires && questsFor(chain[i]!).includes(q.id))?.id ?? "quest chain"} requires the previous Act IV quest`);
  add("storm_herald", "pale_gatekeeper", "story", "verified", "q_undergate requires q_last_watch");
  add("pale_gatekeeper", "pale_herald", "key", "verified", "undergate_key_1 (always dropped) opens gate_under_2 (spawns.ts:2400) toward the Herald");
  add("pale_herald", "pale_warden", "key", "verified", "undergate_key_2 (always dropped) opens gate_under_4 (spawns.ts:2427) toward the Warden");
  add("pale_warden", "gaunt_below", "story", "inferred", "lore: the Hollow Below opened 'the day the pass did' (act2_pass_open flag set by q_undergate)");
  add("gaunt_below", "vorlag", "ladder", "inferred", "gaunt_below hint: 'the last real step before the apex'");
  for (const [a, b, q] of [["quartermaster_brann", "boneman", "sq_roost_done"], ["quartermaster_brann", "green_baron", "sq_roost_done"]] as [string, string, string][]) void a, void b, void q;
  // Delve ladder (verified: delve_horror is wave 4 of the Delve, flag delve_wave_4)
  add("delve_horror", "dread_ferryman", "ladder", "inferred", "adjacent endgame levels 95 -> 98; no hard gate in data");
  // Reward -> encounter utility edges from the BiS matrix (sim)
  const bis = readJson("docs/v2/generated/design/bis-matrix.json");
  const drop = new Map<string, string[]>();
  for (const f of facts) for (const d of f.drops) if (d.class === "gear") (drop.get(d.item) ?? drop.set(d.item, []).get(d.item)!).push(f.id);
  const seen = new Set<string>();
  for (const s of bis.stages) for (const [enc, v] of Object.entries(s.perEncounter) as [string, Any][]) {
    const ids = new Set<string>();
    for (const style of Object.keys(v.weapon)) for (const n of v.weapon[style].near as string[]) ids.add(n.replace(/\[.*\]/, ""));
    for (const slot of Object.keys(v.armour)) for (const n of v.armour[slot].near as string[]) ids.add(n);
    for (const it of ids) for (const src of drop.get(it) ?? []) { const k = `${src}|${enc}|${it}`; if (src === enc || seen.has(k)) continue; seen.add(k); add(src, enc, "reward-utility", "sim", `${it} is best or within 5% for the sim at wearer L${s.level}`); }
  }
  // Shared currency-like reward (shard_of_orun): every boss that drops it feeds the same sink; list as a hub node, not pairwise
  const shardBosses = facts.filter((f) => f.drops.some((d: Any) => d.item === "shard_of_orun")).map((f) => f.id);
  return { nodes: facts.map((f) => ({ id: f.id, name: f.name, level: f.level, group: f.group })), edges, hubs: [{ id: "shard_of_orun", kind: "currency-like (10,000 g market value; also quest item)", droppedBy: shardBosses, evidence: "verified (drop tables); pity: SHARD_PITY=250 kills of anything, worldCore.ts:178" }], note: "reward-utility edges mean: a drop from `from` is the best or near-best (within 5%) sim choice for some slot/weapon against `to` at some stage. Most reward-utility edges are with ordinary-route alternatives equally close; see bis-matrix." };
}

function mermaid(g: Any): string {
  const lines = ["graph LR"]; const nm = (id: string): string => id.replace(/[^a-z0-9_]/g, "_");
  for (const n of g.nodes) lines.push(`  ${nm(n.id)}["${n.name} L${n.level}"]`);
  const keep = g.edges.filter((e: Any) => e.type !== "reward-utility");
  for (const e of keep) lines.push(`  ${nm(e.from)} -->|${e.type}| ${nm(e.to)}`);
  return lines.join("\n");
}

// ---------------------------------------------------------------------------------------------
function selfTest(): boolean {
  const checks: [string, boolean][] = [];
  checks.push(["22 roster entries, all with a spawn object", ROSTER.length === 22 && ROSTER.every((r) => !!spawnOf(r.id))]);
  checks.push(["16 monsters flagged boss in content", Object.values(content.monsters as Any).filter((m: Any) => m.boss).length === 16]);
  checks.push(["classify: pet/mount/shard/gear/component", classify("pet_brann") === "pet" && classify("mount_runemarked") === "mount" && classify("shard_of_orun") === "shard" && classify("watchmans_buckler") === "gear" && classify("cut_gem") === "component"]);
  // negative control: a synthetic cyclic story gate must be reported (graph consumers use no_cycle())
  const edges = [{ from: "a", to: "b" }, { from: "b", to: "a" }];
  const hasCycle = (es: { from: string; to: string }[]): boolean => { const adj = new Map<string, string[]>(); for (const e of es) (adj.get(e.from) ?? adj.set(e.from, []).get(e.from)!).push(e.to); const st = new Map<string, number>(); const dfs = (n: string): boolean => { st.set(n, 1); for (const m of adj.get(n) ?? []) { if (st.get(m) === 1) return true; if (!st.get(m) && dfs(m)) return true; } st.set(n, 2); return false; }; return [...adj.keys()].some((k) => !st.get(k) && dfs(k)); };
  checks.push(["cycle detector flags a synthetic cycle", hasCycle(edges)]);
  const mat = ROSTER.map((r) => staticFacts(r.id, r.group));
  const g = buildGraph(mat, []);
  checks.push(["live story/key/ladder graph is acyclic", !hasCycle(g.edges.filter((e: Any) => ["story", "key", "ladder"].includes(e.type)))]);
  checks.push(["validation says 16/16 bosses have a pet, mount or shard", (validation.findings.f4_bossRewards.counts.noPetMountOrShard as string[]).length === 0]);
  for (const [n, ok] of checks) console.log(`${ok ? "PASS" : "FAIL"}  ${n}`);
  return checks.every((c) => c[1]);
}

async function main(): Promise<void> {
  if (flag("self-test")) process.exit(selfTest() ? 0 : 1);
  const w = arg("worker");
  if (w) { writeFileSync(arg("out")!, JSON.stringify(runChunk(w.split(",")))); return; }
  if (!selfTest()) { console.error("self-test failed"); process.exit(1); }
  const tmp = join(OUT_DIR, "_tmpboss"); mkdirSync(tmp, { recursive: true });
  const ids = ROSTER.map((r) => r.id); const nW = 4; const chunks: string[][] = Array.from({ length: nW }, () => []);
  // interleave by level so long fights spread across workers
  ids.sort((a, b) => (content.monsters[b as never] as Any).level - (content.monsters[a as never] as Any).level).forEach((id, i) => chunks[i % nW]!.push(id));
  const rows: Any[] = [];
  await Promise.all(chunks.map((c, i) => new Promise<void>((res, rej) => { const out = join(tmp, `c${i}.json`); const p = spawn(process.execPath, ["--import", "tsx", process.argv[1]!, "--worker", c.join(","), "--out", out], { stdio: ["ignore", "inherit", "inherit"] }); p.on("exit", (code) => { if (code === 0) { rows.push(...JSON.parse(readFileSync(out, "utf8"))); res(); } else rej(new Error(`worker ${i} exit ${code}`)); }); })));
  rmSync(tmp, { recursive: true, force: true });
  const facts = ROSTER.map((r) => staticFacts(r.id, r.group));
  const out: Any[] = [];
  for (const f of facts) {
    const v = rows.filter((x) => x.boss === f.id);
    const viable = (x: Any): boolean => x.kills === x.seeds && x.deaths <= Math.floor(x.seeds * 0.25);
    const clean = (x: Any): boolean => x.kills === x.seeds && x.deaths === 0;
    const per: Any = {};
    for (const style of ["melee", "ranged", "magic"]) {
      const vs = v.filter((x) => x.style === style).sort((a, b) => a.level - b.level);
      per[style] = { minViableLevel: vs.find(viable)?.level ?? null, cleanLevel: vs.find(clean)?.level ?? null, byLevel: vs.map((x) => ({ level: x.level, weapon: x.weapon, kills: x.kills, deaths: x.deaths, ttkS: x.ttkMedianS, ate: x.ateMedian, hpLost: x.hpLostMedian, arrows: x.arrowsMedian, grace: x.graceMedian, timeouts: x.timeouts })) };
    }
    const mins = Object.values(per).map((p: Any) => p.minViableLevel).filter((n): n is number => n !== null);
    const minViable = mins.length ? Math.min(...mins) : null;
    const entryRow = minViable === null ? null : v.filter((x) => x.level === minViable && viable(x)).sort((a, b) => (a.ttkMedianS ?? 1e9) - (b.ttkMedianS ?? 1e9))[0] ?? null;
    const l100 = v.filter((x) => x.level === 100 && clean(x)).sort((a, b) => (a.ttkMedianS ?? 1e9) - (b.ttkMedianS ?? 1e9))[0] ?? v.filter((x) => x.level === 100).sort((a, b) => a.deaths - b.deaths || (a.ttkMedianS ?? 1e9) - (b.ttkMedianS ?? 1e9))[0] ?? null;
    out.push({ ...f, viability: per, minViableLevel: minViable, entryProfile: entryRow ? { level: entryRow.level, style: entryRow.style, weapon: entryRow.weapon, ttkS: entryRow.ttkMedianS, failRate: r2(entryRow.deaths / entryRow.seeds), foodHealthPotions: entryRow.ateMedian, hpLost: entryRow.hpLostMedian } : null, l100Profile: l100 ? { style: l100.style, weapon: l100.weapon, ttkS: l100.ttkMedianS, failRate: r2(l100.deaths / l100.seeds), foodHealthPotions: l100.ateMedian, hpLost: l100.hpLostMedian } : null, roles: roleMatrix(f) });
  }
  // ladder order by (min viable level, nominal level)
  const order = [...out].sort((a, b) => (a.minViableLevel ?? 999) - (b.minViableLevel ?? 999) || a.level - b.level).map((b) => b.id);
  const g = buildGraph(facts, rows);
  writeOut("boss-graph.json", { meta: { generator: "tools/design-boss.ts", evidence: "sim (real core, seeded, standard ordinary-route kit per stage, dodge on, 4 seeds, ordinary food (stage-appropriate)) + verified static data; NOT human play", stages: STAGES, viabilityRule: "kills in every seed and at most 25% deaths (2 of 8)", seeds: SEEDS, limitMs: LIMIT }, ladderOrderByMinViableLevel: order, bosses: out, graph: g, mermaid: mermaid(g) });
  console.log(`wrote boss-graph.json (${out.length} encounters, ${g.edges.length} edges)`);
}
main().catch((e) => { console.error(e); process.exit(1); });
void equipment; void mean; void styleOf; void content;
