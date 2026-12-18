/**
 * tools/design-economy.ts  ->  docs/v2/generated/design/economy.json
 *
 * READ-ONLY, DETERMINISTIC economy evidence for docs/v2/design-bible/22-economy-integration.md.
 * Imports the live registries and parses a few constants out of src/core/worldCore.ts.
 * Reads sims/baseline.ttk.json (recorded kill times, "reported") and the validation JSON
 * (cross-check). It never writes under src/. No network, no clock, no RNG.
 *
 *   npx tsx tools/design-economy.ts              # compute, write JSON, print summary
 *   npx tsx tools/design-economy.ts --self-test  # NEGATIVE CONTROLS
 *
 * SCOPE AND LIMITS. This is the LOCAL, single-player economy: gold enters by selling
 * items to shops at marketValue (sell value capped at the cheapest per-unit shop price, minus a
 * 2% toll), by quests/thieving/containers, and leaves through shops, tithes, house and death.
 * Every gold/hour figure is an ESTIMATE under stated assumptions (ASSUME below), never
 * measured play. The Grand Exchange is a server table the client can currently credit
 * itself (DEF-15); nothing here is a statement about the production Exchange.
 */
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { content as realContent } from "../src/content/index.ts";
import { CONTAINER_TABLES } from "../src/core/worldCore.ts";

type Any = any;
const SELF_TEST = process.argv.includes("--self-test");
const rd = (rel: string): string => readFileSync(new URL(rel, import.meta.url), "utf8");
const CORE_SRC = rd("../src/core/worldCore.ts");
const readJson = (rel: string): Any => JSON.parse(rd(rel));

/** Stated assumptions. Change one and every dependent number moves; they are written into the JSON. */
export const ASSUME = {
  gathersPerMinute: 15,           // low end of sims/baseline.rates.json (13-25/min on one node)
  killOverheadSeconds: 30,        // travel, loot, respawn, food between kills (assumed, not measured)
  bossGoldPerHourToGathererMax: 5,      // PROPOSED standard: boss gold/hr <= 5x best same-level gatherer (OSRS-style bossing out-earns skilling; 5x flags only the extremes)
  thievingGoldPerHourToGathererMax: 1.5,// PROPOSED standard
  killDisplacesGatheringMinutesMax: 5,  // PROPOSED standard: one kill's expected material drop never replaces more than 5 minutes of the matching gathering
};

function parseConst(name: string): number { const m = new RegExp(`const ${name}\\s*(?::[^=]+)?=\\s*([\\d_.]+)`).exec(CORE_SRC); return m ? Number(m[1]!.replace(/_/g, "")) : NaN; }
const lineOf = (re: RegExp): number => CORE_SRC.split("\n").findIndex((l) => re.test(l)) + 1;

export function shopFloor(c: Any): Map<string, number> {
  const m = new Map<string, number>();
  for (const s of c.shops) for (const l of s.stock) {
    const per = l.price / Math.max(1, l.qty);
    const prev = m.get(l.item);
    if (prev === undefined || per < prev) m.set(l.item, per);
  }
  return m;
}
export const mvOf = (c: Any, floor: Map<string, number>) => (id: string): number => {
  const base = c.items[id]?.sell ?? 0; const f = floor.get(id);
  return f !== undefined ? Math.min(base, f) : base;
};
const avg = (d: Any): number => d.chance * (((d.min ?? 1) + (d.max ?? d.min ?? 1)) / 2);
const r0 = (n: number): number => Math.round(n);

export interface Flag { code: string; subject: string; detail: string }

export function analyse(c: Any): Any {
  const floor = shopFloor(c);
  const mv = mvOf(c, floor);
  const TAX = parseConst("SALE_TAX");
  const net = (g: number): number => g * (1 - TAX);
  const flags: Flag[] = [];

  // --- Gatherer income by level (ESTIMATE) -------------------------------
  const gatherSkills = ["mining", "forestry", "fishing", "hunter"];
  const gatherRows = c.actions.filter((a: Any) => gatherSkills.includes(a.skill) && a.produces);
  const perHour = (a: Any): number => net(mv(a.produces) * (a.produceQty ?? 1)) * ASSUME.gathersPerMinute * 60;
  const bestAt = (skill: string | null, lvl: number): { action: string; goldPerHour: number } | null => {
    const rows = gatherRows.filter((a: Any) => (skill ? a.skill === skill : true) && a.levelReq <= lvl);
    if (!rows.length) return null;
    const b = rows.reduce((x: Any, y: Any) => (perHour(y) > perHour(x) ? y : x));
    return { action: b.id, goldPerHour: r0(perHour(b)) };
  };
  const gatherer: Any = {};
  for (const s of [...gatherSkills, null]) gatherer[s ?? "any"] = Object.fromEntries([20, 50, 80, 100].map((l) => [`L${l}`, bestAt(s, l)]));

  // --- Boss / monster gold per kill and per hour (ESTIMATE, reported TTK) -----
  const ttk = new Map<string, number>(readJson("../sims/baseline.ttk.json").rows.map((r: Any) => [r.monster, r.ttkMs]));
  const monsters: Any[] = Object.entries<Any>(c.monsters).map(([id, m]) => ({ id, ...m }));
  const bossRows: Any[] = [];
  for (const m of monsters) {
    const ev = (m.drops ?? []).reduce((n: number, d: Any) => n + avg(d) * mv(d.item), 0);
    const shard = (m.drops ?? []).filter((d: Any) => d.item === "shard_of_orun").reduce((n: number, d: Any) => n + avg(d) * mv(d.item), 0);
    const coins = (m.drops ?? []).filter((d: Any) => d.item === "worn_coin").reduce((n: number, d: Any) => n + avg(d) * mv(d.item), 0);
    const t = ttk.get(m.id);
    const killsPerHour = t ? 3600 / (t / 1000 + ASSUME.killOverheadSeconds) : null;
    const gph = killsPerHour ? net(ev) * killsPerHour : null;
    const best = bestAt(null, Math.min(100, m.level))?.goldPerHour ?? 0;
    bossRows.push({ id: m.id, level: m.level, boss: !!m.boss, goldPerKill: r0(net(ev)), coinShare: ev > 0 ? +(coins / ev).toFixed(2) : 0, shardShare: ev > 0 ? +(shard / ev).toFixed(2) : 0, nonCoinGoldPerKill: r0(net(ev - coins)), ratioAt60sOverhead: t && best ? +((net(ev) * (3600 / (t / 1000 + 60))) / best).toFixed(2) : null, ttkSecondsReported: t ? +(t / 1000).toFixed(1) : null, goldPerHourEstimate: gph ? r0(gph) : null, bestSameLevelGathererGoldPerHour: best, ratioToGatherer: gph && best ? +(gph / best).toFixed(2) : null });
  }
  const bosses = bossRows.filter((b) => b.boss).sort((a, b) => a.level - b.level);
  for (const b of bossRows) if (b.ratioToGatherer !== null && b.ratioToGatherer > ASSUME.bossGoldPerHourToGathererMax && b.boss) flags.push({ code: "BOSS_GOLD_DOMINATES_GATHERING", subject: b.id, detail: `${b.ratioToGatherer}x best same-level gatherer (limit ${ASSUME.bossGoldPerHourToGathererMax}x)` });

  // --- Material displacement: raw/processed materials dropped by monsters ------
  const gatherOut = new Map<string, number>(); // item -> raw-equivalent units per unit
  for (const a of c.actions) if (gatherSkills.includes(a.skill) && a.produces) gatherOut.set(a.produces, a.produceQty ?? 1);
  const smelt = new Map<string, number>(); // bar -> ore units
  for (const a of c.actions) if (a.skill === "smithing" && /^smelt_/.test(a.id) && a.produces) smelt.set(a.produces, Object.entries<number>(a.requires ?? {}).reduce((n, [i, q]) => n + (gatherOut.has(i) ? q : 0), 0) || 1);
  const displacement: Any[] = [];
  for (const m of monsters) for (const d of m.drops ?? []) {
    const raw = gatherOut.has(d.item) ? 1 : smelt.get(d.item);
    if (!raw) continue;
    const units = avg(d) * raw;
    const minutes = units / ASSUME.gathersPerMinute;
    displacement.push({ monster: m.id, boss: !!m.boss, item: d.item, expectedUnitsPerKill: +avg(d).toFixed(3), rawEquivalentUnits: +units.toFixed(3), gatheringMinutesDisplacedPerKill: +minutes.toFixed(2) });
  }
  displacement.sort((a, b) => b.gatheringMinutesDisplacedPerKill - a.gatheringMinutesDisplacedPerKill);
  for (const d of displacement) if (d.gatheringMinutesDisplacedPerKill > ASSUME.killDisplacesGatheringMinutesMax) flags.push({ code: "DROP_DISPLACES_GATHERING", subject: `${d.monster}:${d.item}`, detail: `${d.gatheringMinutesDisplacedPerKill} min of gathering per kill (limit ${ASSUME.killDisplacesGatheringMinutesMax})` });

  // --- Thieving: the only skill that mints gold directly (no sale, no toll) -----
  const thieving = c.thieveTargets.map((t: Any) => {
    const gold = t.gold ? (t.gold[0] + t.gold[1]) / 2 : 0;
    const lootVal = (t.loot ?? []).reduce((n: number, l: Any) => n + l.chance * (((l.min ?? 1) + (l.max ?? 1)) / 2) * mv(l.item), 0);
    const perHr = (3_600_000 / t.respawnMs) * t.successCap * (gold + net(lootVal));
    return { id: t.id, kind: t.kind, level: t.levelReq, respawnSeconds: t.respawnMs / 1000, avgGold: gold, lootValueEv: r0(lootVal), goldPerHourAtSuccessCap: r0(perHr), bestSameLevelGatherer: bestAt(null, t.levelReq)?.goldPerHour ?? 0 };
  });
  for (const t of thieving) if (t.bestSameLevelGatherer && t.goldPerHourAtSuccessCap > ASSUME.thievingGoldPerHourToGathererMax * t.bestSameLevelGatherer) flags.push({ code: "THIEVING_GOLD_DOMINATES", subject: t.id, detail: `${t.goldPerHourAtSuccessCap}/h vs gatherer ${t.bestSameLevelGatherer}/h` });

  // --- Shops: inversions (cross-check against the validation) and gathered goods on sale ---
  const inverted: Any[] = [];
  for (const s of c.shops) for (const l of s.stock) {
    const per = l.price / Math.max(1, l.qty);
    const sell = c.items[l.item]?.sell ?? 0;
    if (sell > per && per > 0) inverted.push({ shop: s.id, item: l.item, buyPerUnit: +per.toFixed(2), sell });
  }
  const invItems = [...new Set(inverted.map((i) => i.item))];
  const profitable = invItems.filter((i) => net(Math.min(c.items[i].sell, floor.get(i)!)) > floor.get(i)!);
  for (const i of profitable) flags.push({ code: "SHOP_LOOP_PROFITABLE", subject: i, detail: "marketValue after toll exceeds the cheapest per-unit buy price" });

  const onSale: Any[] = [];
  for (const s of c.shops) for (const l of s.stock) {
    if (!gatherOut.has(l.item) && !smelt.has(l.item) && !/^(plank_|stone_block|cut_|timber_|mortar_|.*_bar$)/.test(l.item)) continue;
    const per = l.price / Math.max(1, l.qty);
    const sell = mv(l.item);
    onSale.push({ shop: s.id, item: l.item, buyPerUnit: +per.toFixed(1), sellToNpcPerUnit: +sell.toFixed(1), spreadMultiple: sell > 0 ? +(per / sell).toFixed(2) : null, gatherSecondsPerUnitAtAssumedRate: gatherOut.has(l.item) ? +(60 / ASSUME.gathersPerMinute).toFixed(1) : null, restockMs: l.restockMs ?? null, max: l.max ?? null });
  }

  // --- Faucets and sinks (constants read from source; line numbers computed) -----
  const quests = c.quests as Any[];
  const questGold = quests.reduce((n, q) => n + (q.reward?.gold ?? 0), 0);
  const choiceGold = quests.reduce((n, q) => n + (q.steps ?? []).reduce((m: number, st: Any) => m + Math.max(0, ...(st.options ?? []).map((o: Any) => o.gold ?? 0)), 0), 0);
  const furnGold = Object.values<Any>(c.furniture).filter((f) => f.gold).map((f) => f.gold as number);
  const containers = Object.entries(CONTAINER_TABLES).map(([id, t]: [string, Any]) => ({ id, coins: t.coins }));
  const BARBER = Number(/export const BARBER_FEE = (\d+)/.exec(CORE_SRC)?.[1]);
  const consts = { SALE_TAX: TAX, DEATH_GOLD_FRACTION: parseConst("DEATH_GOLD_FRACTION"), DEATH_SPILL_MIN_VALUE: parseConst("DEATH_SPILL_MIN_VALUE"), RECALL_TITHE_BASE: parseConst("RECALL_TITHE_BASE"), RECALL_TITHE_PER_LVL: parseConst("RECALL_TITHE_PER_LVL"), WAYFARE_TITHE_BASE: parseConst("WAYFARE_TITHE_BASE"), WAYFARE_TITHE_PER_LVL: parseConst("WAYFARE_TITHE_PER_LVL"), BARBER_FEE: BARBER, STARTING_GOLD: parseConst("STARTING_GOLD") };
  const faucets = [
    { source: "sell to shop (marketValue less 2% toll)", rule: "gold only enters by sale, so every faucet is priced at marketValue", cite: `worldCore.ts:${lineOf(/function sellToMarket/)}` },
    { source: "quest rewards", oneTimeGold: questGold, choiceBranchGoldMax: choiceGold, cite: `worldCore.ts:${lineOf(/def\.reward\.gold/)}` },
    { source: "thieving purses (not taxed, not market-capped)", perHour: "see thieving[]", cite: `worldCore.ts:${lineOf(/player\.gold \+= coin/)}` },
    { source: "clue containers (coins)", tables: containers, cite: `worldCore.ts:${lineOf(/function openContainer|const table = CONTAINER_TABLES\[held\.item\]/)}` },
    { source: "Delve cache (coins, 90-minute full-payout lockout)", full: "4000-7000", partial: "800-1500", cite: `worldCore.ts:${lineOf(/function grantDelveCache/)}` },
    { source: "fishing pier catches, lore archive, finds", cite: `worldCore.ts:${lineOf(/f\.gold > 0/)}` },
  ];
  const sinks = [
    { sink: "market toll", value: "2% of every sale, destroyed", cite: `worldCore.ts:${lineOf(/const SALE_TAX/)}` },
    { sink: "shop purchases", note: "gold price lines; stock-limited with restock timers", cite: "shops.ts" },
    { sink: "death", value: `${consts.DEATH_GOLD_FRACTION * 100}% of carried gold`, cite: `worldCore.ts:${lineOf(/DEATH_GOLD_FRACTION/)}` },
    { sink: "recall tithe (waived if broke)", formula: `${consts.RECALL_TITHE_BASE} + ${consts.RECALL_TITHE_PER_LVL} x combat level`, atCombat50: consts.RECALL_TITHE_BASE + consts.RECALL_TITHE_PER_LVL * 50 },
    { sink: "wayfare tithe (never waived)", formula: `${consts.WAYFARE_TITHE_BASE} + ${consts.WAYFARE_TITHE_PER_LVL} x level`, atLevel50: consts.WAYFARE_TITHE_BASE + consts.WAYFARE_TITHE_PER_LVL * 50 },
    { sink: "barber", value: consts.BARBER_FEE },
    { sink: "house tier upgrades", note: "Homestead 2,000 / Manor 8,000 / Estate 25,000 gold plus materials", total: 35000 },
    { sink: "furniture with a gold price", pieces: furnGold.length, totalGold: furnGold.reduce((a, b) => a + b, 0) },
    { sink: "upkeep, repair, decay", value: "none exists (verified: no repair/decay/upkeep code path)" },
    { sink: "Grand Exchange fee", value: "none in server/SUPABASE.md (verified: no fee, tax or price band in ge_place_order)" },
  ];

  return { assumptions: ASSUME, constants: consts, gatherer, bosses, allMonsterRows: bossRows.length, displacementTop: displacement.slice(0, 20), displacementCount: displacement.length, thieving, shops: { invertedLines: inverted.length, invertedItems: invItems, profitableAfterToll: profitable, gatheredGoodsOnSale: onSale }, faucets, sinks, flags };
}

// ---------------------------------------------------------------------------
function selfTest(): boolean {
  const checks: { name: string; ok: boolean }[] = [];
  const chk = (name: string, ok: boolean): void => { checks.push({ name, ok }); };
  const base = analyse(realContent);
  const val = readJson("../docs/v2/generated/progression-validation.json");
  const valInv: string[] | undefined = val?.findings?.f3_shopArbitrage?.countsUnderDefinition?.invertedItems;
  chk("live content: shop inverted items = 11 (matches PROGRESSION_VALIDATION)", base.shops.invertedItems.length === 11);
  chk("inverted item set equals the validation JSON set (independent derivation)", !!valInv && [...valInv].sort().join() === [...base.shops.invertedItems].sort().join());
  chk("live content: no shop loop is profitable after the toll", base.shops.profitableAfterToll.length === 0);
  chk("live content: no zz_neg_ flag", !base.flags.some((f: Flag) => f.subject.includes("zz_neg_")));
  // 1 injected arbitrage: sell above a bundle buy price and below the toll
  const arb: Any = { ...realContent, items: { ...realContent.items, zz_neg_gem: { id: "zz_neg_gem", name: "x", sell: 100, cat: "Misc" } }, shops: [...realContent.shops, { id: "zz_neg_shop", npc: "x", name: "x", greeting: "", stock: [{ item: "zz_neg_gem", price: 10, qty: 1 }] }] };
  const arbA = analyse(arb);
  chk("a shop selling an item for 10 that is worth 100 is flagged for inversion", arbA.shops.invertedItems.includes("zz_neg_gem"));
  chk("... but marketValue caps the sale so the loop is not profitable (exploit refuted, as in validation)", !arbA.shops.profitableAfterToll.includes("zz_neg_gem"));
  // 2 injected boss that drops 50 hearthite bars every kill
  const mons: Any = { ...realContent.monsters, zz_neg_boss: { id: "zz_neg_boss", name: "x", level: 60, hp: 100, boss: true, drops: [{ item: "hearthite_bar", chance: 1, min: 50, max: 50, tier: "always" }] } };
  const bossA = analyse({ ...realContent, monsters: mons });
  chk("a boss dropping 50 hearthite bars per kill is flagged as displacing gathering", bossA.flags.some((f: Flag) => f.code === "DROP_DISPLACES_GATHERING" && f.subject.startsWith("zz_neg_boss")));
  // 3 injected thieving target
  const th: Any = { ...realContent, thieveTargets: [...realContent.thieveTargets, { id: "zz_neg_mark", name: "x", kind: "pocket", levelReq: 20, xp: 1, success: 0.9, successCap: 0.95, gold: [100000, 100000], respawnMs: 1000 }] };
  chk("a thieving mark paying 100,000 every second is flagged", analyse(th).flags.some((f: Flag) => f.code === "THIEVING_GOLD_DOMINATES" && f.subject === "zz_neg_mark"));
  // 4 injected boss with huge gold EV and a quick kill
  const gold: Any = { ...realContent, items: { ...realContent.items, zz_neg_ingot: { id: "zz_neg_ingot", name: "x", sell: 1_000_000, cat: "Misc" } }, monsters: { ...realContent.monsters, rat_zz: { id: "rat_zz", name: "x", level: 5, hp: 1, boss: true, drops: [{ item: "zz_neg_ingot", chance: 1, tier: "always" }] } } };
  const goldA = analyse(gold);
  chk("a boss paying 1,000,000 per kill is priced (gold/kill > 900,000)", goldA.bosses.some((b: Any) => b.id === "rat_zz" && b.goldPerKill > 900000));
  for (const x of checks) console.log(`${x.ok ? "DETECTED/OK " : "FAILED      "} ${x.name}`);
  const ok = checks.every((x) => x.ok);
  console.log(`negative control ${ok ? "PASSED" : "FAILED"} (${checks.filter((x) => x.ok).length}/${checks.length})`);
  return ok;
}

function main(): void {
  if (SELF_TEST) process.exit(selfTest() ? 0 : 1);
  const a = analyse(realContent);
  const start = {
    code: parseConst("STARTING_GOLD"), cite: `worldCore.ts:${lineOf(/const STARTING_GOLD/)}`,
    starterSellBack: (() => { const fl = shopFloor(realContent); const mv = mvOf(realContent, fl); const raw = mv("pickaxe_1") + mv("rod_1"); return { pickaxe_1: mv("pickaxe_1"), rod_1: mv("rod_1"), rawTotal: raw, afterToll: raw - Math.floor(raw * parseConst("SALE_TAX")) }; })(),
    cookhouseFishPrice: realContent.shops.find((s: Any) => s.id === "shop_food")?.stock.find((l: Any) => l.item === "ashfin_cooked")?.price ?? null,
    status: "code says 30; 95 appears only in docs; not reproducible in a fresh profile; clean-profile reproduction outstanding (PROGRESSION_VALIDATION section 7)",
  };
  const out = { meta: { generator: "tools/design-economy.ts", evidence: "verified (registry, source constants) / estimate (all gold per hour, ASSUME) / reported (kill times, sims/baseline.ttk.json)", localEconomyOnly: true }, startingGold: start, ...a };
  mkdirSync(new URL("../docs/v2/generated/design/", import.meta.url), { recursive: true });
  writeFileSync(new URL("../docs/v2/generated/design/economy.json", import.meta.url), JSON.stringify(out, null, 2) + "\n");
  console.log(`economy: bosses ${a.bosses.length} | monsters priced ${a.allMonsterRows} | flags ${a.flags.length} | inverted items ${a.shops.invertedItems.length} (profitable after toll: ${a.shops.profitableAfterToll.length}) | start gold ${start.code}`);
  for (const f of a.flags.slice(0, 40)) console.log(`  FLAG ${f.code} ${f.subject}: ${f.detail}`);
}
main();
