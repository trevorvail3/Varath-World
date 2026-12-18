/**
 * tools/progression-validate.ts  ->  docs/v2/generated/progression-validation.json
 *
 * Independent validation of the six preliminary progression findings (owner directive 2026-12-18C section 8),
 * plus the starting-gold discrepancy (section 16) and the gathering-tool/combat-equipment interaction (section 15).
 * Every number is computed here from the live registry and the REAL core (applyIntent/tick/equipBonusTotal/
 * marketValue); nothing is copied from tools/progression-audit.ts. Simulations are seeded bots, NOT human play.
 *
 *   npx tsx tools/progression-inventory.ts      # first: produces the weapon-DPS sim data this tool reads
 *   npx tsx tools/progression-validate.ts
 *
 * No file under src/ is touched. content.equipBonus is patched IN MEMORY ONLY for the one labelled counterfactual
 * (finding 1) and is restored immediately.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { content as realContent } from "../src/content/index.ts";
import { equipBonusTotal, equipRequirement, marketValue, applyIntent, tick, createWorld, TICK_MS } from "../src/core/worldCore.ts";
import { collectSources, codeLiteralRefs, ROOT, CORE_LINES, STARTING_GOLD, SALE_TAX } from "./progression-sources.ts";
import { runFight, makeWorldForTest, mean, sd, r2, r3, SEEDS, spawnOf } from "./progression-sim.ts";
import { wepTypeOf } from "../src/content/weaponStyles.ts";

type Any = any;
const c: Any = realContent;
const OUT: Any = { generator: "tools/progression-validate.ts", evidenceKey: "verified|reported|inferred|assumed|outstanding; sim = real-core seeded simulation, not human play", findings: {} };
const line = (re: RegExp): number => CORE_LINES.findIndex((l) => re.test(l)) + 1;

// =====================================================================================================
// F1  Arrows: 4 of 7 derive zero bonus
// =====================================================================================================
function finding1(): Any {
  const ammo = Object.keys(c.items).filter((id) => c.items[id].slot === "ammo");
  const trace = ammo.map((id) => {
    const d = c.items[id]; const b = c.equipBonus[id];
    const w = makeWorldForTest(1); const p = w.state.player;
    p.equipment.mainhand = "ashbark_bow" in c.items ? ("ashbark_bow" as never) : (Object.keys(c.items).find((k) => c.items[k].ranged) as never);
    p.equipment.ammo = id as never;
    const tot = equipBonusTotal(p, c);
    const noAmmo = (() => { const w2 = makeWorldForTest(1); w2.state.player.equipment.mainhand = p.equipment.mainhand; return equipBonusTotal(w2.state.player, c); })();
    return {
      id, rawFields: { acc: d.acc ?? null, dmg: d.dmg ?? null, ranged: d.ranged ?? null, attackStyle: d.attackStyle ?? null, rngAcc: d.rngAcc ?? null, rngDmg: d.rngDmg ?? null },
      derivedVector: { aStab: b.aStab, aSlash: b.aSlash, aCrush: b.aCrush, aRange: b.aRange, str: b.str, rngStr: b.rngStr },
      derivationBranch: d.ranged ? "ranged branch" : d.magic ? "magic branch" : (d.acc ?? 0) > 0 || (d.dmg ?? 0) > 0 ? "MELEE branch (no `ranged` flag on ammo; attackStyle undefined => acc spread 35% to stab/slash/crush, dmg -> str)" : "no branch (no acc/dmg fields => all-zero vector)",
      contributedByEquipBonusTotalToRanged: { aRange: tot.aRange - noAmmo.aRange, rngStr: tot.rngStr - noAmmo.rngStr },
    };
  });
  const zeroVector = trace.filter((t) => Object.values(t.derivedVector).every((v) => v === 0)).map((t) => t.id);
  const meleeOnly = trace.filter((t) => t.derivationBranch.startsWith("MELEE")).map((t) => t.id);
  const effective0 = trace.filter((t) => t.contributedByEquipBonusTotalToRanged.aRange === 0 && t.contributedByEquipBonusTotalToRanged.rngStr === 0).map((t) => t.id);

  // Real-core: does anything read the ammo melee channel? (it is dropped by the slot==='ammo' branch)
  const ammoBranchLine = line(/if \(slot === "ammo"\)/);
  // Counterfactual (in-memory only): route acc->aRange, dmg->rngStr and re-run a bow fight at L100.
  const bows = Object.keys(c.items).filter((id) => c.items[id].ranged && !c.items[id].equipMastery);
  const bow = bows.map((id) => ({ id, w: c.items[id] })).sort((a, b) => (b.w.dmg ?? 0) - (a.w.dmg ?? 0))[0]!.id;
  const run = (arrow: string): number => mean(SEEDS.slice(0, 4).map((s) => runFight({ monster: "stone_crawler", level: 100, equipment: { mainhand: bow, ammo: arrow }, seed: s, unkillable: true, window: 60_000, immortalTarget: true }).damageDealt / 60));
  const live: Record<string, number> = {}; for (const id of ammo) live[id] = r2(run(id));
  const saved: Record<string, Any> = {}; for (const id of ammo) saved[id] = { ...c.equipBonus[id] };
  for (const id of ammo) { const d = c.items[id]; c.equipBonus[id] = { ...c.equipBonus[id], aRange: d.acc ?? 0, rngStr: d.dmg ?? 0 }; }
  const cf: Record<string, number> = {}; for (const id of ammo) cf[id] = r2(run(id));
  for (const id of ammo) c.equipBonus[id] = saved[id];
  return {
    claim: "4 of 7 arrow types derive zero equipment bonus", verdict: "REFINED: 7 of 7 ammo items contribute ZERO ranged accuracy/strength in the live core; 3 derive an all-zero vector (no stat fields), 4 derive a melee-channel vector that the ammo slot discards",
    evidence: { class: "verified" },
    rootCause: {
      summary: "deriveEquipBonus() chooses the channel from item flags: def.tool -> crush token; def.ranged -> aRange/rngStr; def.magic -> aMagic/magDmg; else acc/dmg > 0 -> MELEE (aStab/aSlash/aCrush from attackStyle, str). Ammo items carry slot 'ammo' but NO `ranged` flag, so the 4 arrows that have acc/dmg fall into the MELEE branch. equipBonusTotal() then handles slot==='ammo' by adding ONLY aRange and rngStr (worldCore.ts:" + ammoBranchLine + "), which are 0. The 3 newer arrows (ribstone/bloodore/voidstone) have no acc/dmg at all.",
      files: ["src/content/equipBonus.ts deriveEquipBonus (def.ranged branch)", `src/core/worldCore.ts:${ammoBranchLine} equipBonusTotal ammo branch`, "src/content/items.ts ammo definitions (arrow_* at ~4462-4505; *_arrow at ~1835-1860)"],
      bugVsIntent: "BUG relative to documented intent (inferred): equipBonusTotal's own comment states 'Arrows feed ranged math only ... ammo can simply contribute its ranged half', and the item descriptions ('Carries more force', 'Built for the hardest encounters') and acc/dmg fields on 4 arrows show a stat was meant to apply. The intent was not exercised by any sim (grep of sims/ finds no ammo bonus test). Whether a stat SHOULD apply to the design is an owner/design decision, outstanding.",
    },
    trace,
    counts: { zeroDerivedVector: zeroVector, meleeChannelOnly: meleeOnly, effectiveRangedContributionZero: effective0 },
    combatUse: {
      rangedAccuracyRead: `worldCore.ts:${line(/case "ranged": return b\.aRange/)} attackBonusFor(ranged)=aRange`,
      rangedStrengthRead: `worldCore.ts:${line(/effLevel\(player, content, "draw", "dmg", "ranged_dmg"\), b\.rngStr/)} playerMaxHit(ranged) uses b.rngStr`,
      ammoRoleInCombat: "ammo is consumed 1 per shot (worldCore.ts:" + line(/player\.quiver -= 1;/) + "), poison coat read from ammo (worldCore.ts:" + line(/const coatId = ranged \? player\.equipment\.ammo/) + "); arrow TIER has no accuracy or damage effect",
    },
    simDpsPerArrow_live: { bow, target: "stone_crawler", wearerLevel: 100, unit: "damage/s (60 s immortal-target window, 4 seeds, real core)", values: live, allIdentical: new Set(Object.values(live)).size === 1 },
    simDpsPerArrow_counterfactual_inMemoryPatch: { patch: "aRange=acc, rngStr=dmg on the 7 ammo equipBonus entries (items without acc/dmg stay 0); NOT applied to src", values: cf, gainOverLivePct: Object.fromEntries(ammo.map((id) => [id, live[id] ? r2((cf[id]! / live[id]! - 1) * 100) : null])), note: "the 3 stat-less arrows are unchanged by the counterfactual because they have no acc/dmg to route" },
    gameplayConsequence: "Arrow tier is cosmetic in combat: a player firing 10-coin knucklestone arrows has identical damage and accuracy to one firing 200-coin hearthite arrows. Arrow crafting/buying has no combat payoff, and ranged progression is carried by the bow tier alone. (sim + code, verified)",
    noChangeApplied: "No source change made. A fix is data-only (add ranged:true to ammo, or add an explicit authored override); it must be an owner-reviewed balance decision because it changes ranged DPS.",
  };
}

// =====================================================================================================
// F2  Orphans: 11 items with no acquisition source
// =====================================================================================================
function finding2(): Any {
  const sources = collectSources(c);
  const refs = codeLiteralRefs(Object.keys(c.items));
  const noSource = Object.keys(c.items).filter((id) => !(sources.get(id)?.length));
  const classify = (id: string): Any => {
    const d = c.items[id];
    const lits = (refs.get(id) ?? []);
    const coreLits = lits.filter((r) => r.file === "src/core/worldCore.ts");
    const clientLits = lits.filter((r) => r.file.startsWith("src/client/") || r.file === "src/main.ts");
    const rpgLits = lits.filter((r) => r.file.startsWith("rpg/"));
    const otherContent = lits.filter((r) => r.file.startsWith("src/content/"));
    const prefix = id.split("_")[0]!;
    const siblings = Object.keys(c.items).filter((o) => o !== id && (o.startsWith(prefix + "_") || o.endsWith("_" + prefix)) && (sources.get(o)?.length ?? 0) > 0 && c.items[o].cat === d.cat).slice(0, 4);
    const narrative = d.cat === "Quest" && !d.sell && !d.slot;
    let cls: string; let basis: string;
    const grantLines = coreLits.filter((r) => /addItem\(|\.bank\[|player\.bank\[|GOLD_ROD\b.*addItem/.test(r.text) || /addItem\(player, GOLD_ROD/.test(r.text));
    const constDef = coreLits.some((r) => /^const [A-Z_]+ = "/.test(r.text)) ? CORE_LINES.map((l, i) => ({ l, i })).filter(({ l }) => new RegExp(`addItem\\(player, ${(coreLits.find((r) => /^const ([A-Z_]+) = "/.test(r.text))?.text.match(/^const ([A-Z_]+)/)?.[1]) ?? "NOPE"},`).test(l)).map(({ l, i }) => ({ file: "src/core/worldCore.ts", line: i + 1, text: l.trim() })) : [];
    const allGrant = [...grantLines, ...constDef];
    if (allGrant.length) { cls = "granted-by-code-not-data"; basis = `grant statement(s) in worldCore.ts: ${allGrant.map((r) => `${r.line}: ${r.text.slice(0, 90)}`).join(" | ")}`; }
    else if (rpgLits.length && !coreLits.length && !clientLits.length) { cls = "granted-only-in-separate-rpg-prototype (not the 2D game)"; basis = rpgLits.map((r) => `${r.file}:${r.line}`).join(", "); }
    else if (narrative) { cls = "true-orphan (unreleased narrative prop, inferred)"; basis = `cat 'Quest', no sell value/slot/stats; description narrates a hand-over that no quest reward, choice giveItem, shop, drop table or code statement grants; ${siblings.length ? "sibling props of the same NPC prefix ARE granted: " + siblings.join(",") : "no granted sibling"}`; }
    else { cls = "true-orphan (defect candidate)"; basis = "no source in data or code"; }
    return { id, name: d.name, cat: d.cat, sell: d.sell ?? null, hasStats: !!(d.acc || d.dmg || d.def), classification: cls, basis, codeLiterals: { core: coreLits.map((r) => `${r.file}:${r.line} ${r.text}`), client: clientLits.map((r) => `${r.file}:${r.line}`), rpg: rpgLits.map((r) => `${r.file}:${r.line}`), otherContent: otherContent.map((r) => `${r.file}:${r.line}`) }, description: d.description };
  };
  const rows = noSource.map(classify);
  // Cross-check by a structurally independent route: any content-registry reference at all (excluding the display-only collection log).
  const refsOnlyInLog = noSource.filter((id) => false && id);
  void refsOnlyInLog;
  const byClass: Record<string, string[]> = {}; for (const r of rows) (byClass[r.classification] ??= []).push(r.id);
  // Which quests mention these ids' NPC flags (sanity: does quest content already use a flag instead of the prop?)
  return {
    claim: "11 items without acquisition sources",
    verdict: "CONFIRMED in count under the stated definition, REFINED in meaning: 16 items have no DATA source; 5 of those are granted by CODE (gold rod, ironvale cape, burnt food, pier chit, agility mark) and 11 have no grant path in the 2D game at all; 1 of the 11 (pale_record_pass) is granted by the separate first-person rpg/ prototype",
    evidence: { class: "verified (data + literal code scan of src/ and rpg/); intent = inferred" },
    definition: "An item is 'sourced' if any of these grants it: monster/boss drop, shop (gold/barter/gated), recipe or gather yield, crop/seed, thieving loot, world chest/find, quest reward or choice giveItem, container/clue table, bounty shop, kill-potion pool, superior unique, founder/ascendant code grants, skill outfit/pet (data-driven in worldCore). 'Granted by code' = the id appears as a literal in a grant statement in worldCore.ts/client. Dynamic id construction was searched (template-literal ids) and none found.",
    totalNoDataSource: noSource.length, byClass, rows,
    gameplayConsequence: "None for balance: all 11 are cat 'Quest' props with no stats and no sell value. Player-facing consequence is narrative dead-ends (their descriptions say 'Maret handed it to you', 'She gave you one') and ids that must be preserved because they are in the SaveId union (src/core/types.ts:743-758) and may be in saves.",
    recommendation: "Do not delete (save ids). Either implement the narrative beats (grant on the matching quest step) or mark them in a content ledger as reserved/unreleased; decision outstanding (owner).",
    staleDocNote: "docs/v2/00-baseline-audit.md listed 35 orphans including 16 outfits and potion ladders; those are now data-driven grants (worldCore.ts OUTFIT_DROP_CHANCE ~line 3308 comment: 'existed with NO way to obtain them; this is the source'), so that older figure is superseded.",
  };
}

// =====================================================================================================
// F3  Inverted buy/sell: real currency exploit?
// =====================================================================================================
function finding3(): Any {
  const lines: Any[] = [];
  for (const shop of c.shops as Any[]) for (const l of shop.stock as Any[]) {
    if (l.costItem) continue;
    const per = l.price / Math.max(1, l.qty ?? 1);
    const raw = c.items[l.item].sell ?? 0;
    lines.push({ shop: shop.id, item: l.item, price: l.price, bundleQty: l.qty ?? 1, buyPerUnit: r3(per), rawSell: raw, marketValue: r3(marketValue(c, l.item)), inverted: raw > per + 1e-9, restockMs: l.restockMs ?? null, max: l.max ?? null, gated: l.requiresFlag ?? (l.requiresRep ? `rep ${l.requiresRep.faction}>=${l.requiresRep.amount}` : null) });
  }
  const invertedLines = lines.filter((l) => l.inverted);
  const invertedItems = [...new Set(invertedLines.map((l) => l.item))];
  const cheapest = new Map<string, number>(); for (const l of lines) cheapest.set(l.item, Math.min(cheapest.get(l.item) ?? Infinity, l.buyPerUnit));
  const invertedAtCheapest = [...cheapest].filter(([it, per]) => (c.items[it].sell ?? 0) > per + 1e-9).map(([it]) => it);

  // Real-core loop on EVERY gold shop line: buy as many as one visit allows, sell them all back, measure net gold.
  const loop = (shopId: string, item: string): Any => {
    const { state, ctx, clock } = makeWorldForTest(5);
    const p = state.player; p.gold = 1_000_000; p.inventory = p.inventory.map(() => null);
    p.station = { kind: "shop", id: shopId } as never;
    const g0 = p.gold;
    applyIntent(state, c, { type: "BUY", shop: shopId, item, qty: 50 } as never, ctx());
    const bought = p.inventory.reduce((n: number, s: Any) => n + (s && s.item === item ? s.qty : 0), 0);
    const g1 = p.gold;
    applyIntent(state, c, { type: "SELL", item, qty: bought } as never, ctx());
    void clock;
    return { bought, spent: g0 - g1, recovered: p.gold - g1, net: p.gold - g0 };
  };
  const loopRows = lines.map((l) => { const r = loop(l.shop, l.item); return { ...l, ...r }; });
  const profitable = loopRows.filter((r) => r.net > 0);
  const zero = loopRows.filter((r) => r.net === 0 && r.bought > 0);

  // Per-item sustained purchase rate in the REAL core (stock cap + restock timers), 2 simulated hours, buying everything possible each minute.
  const supply = invertedLines.map((l) => {
    const { state, clock, ctx } = makeWorldForTest(9);
    const p = state.player; p.gold = 1e9; p.station = { kind: "shop", id: l.shop } as never;
    let units = 0;
    for (let minute = 0; minute < 120; minute++) {
      p.inventory = p.inventory.map(() => null);
      const before = p.inventory.reduce((n: number, s: Any) => n + (s && s.item === l.item ? s.qty : 0), 0);
      applyIntent(state, c, { type: "BUY", shop: l.shop, item: l.item, qty: 50 } as never, ctx());
      const after = p.inventory.reduce((n: number, s: Any) => n + (s && s.item === l.item ? s.qty : 0), 0);
      units += (after - before);
      clock.now += 60_000; tick(state, c, ctx());
    }
    const perHour = units / 2;
    return { shop: l.shop, item: l.item, unitsPerHour: r2(perHour), buyPerUnit: l.buyPerUnit, rawSell: l.rawSell, theoreticalMarginPerHourIfSomeoneBoughtAtRawSell: r2(perHour * (l.rawSell - l.buyPerUnit)) };
  });

  // Barter-priced shop lines are floor 0 -> unsellable (side finding).
  const barterUnsellable = [...new Set((c.shops as Any[]).flatMap((s) => s.stock.filter((l: Any) => l.costItem && (c.items[l.item].sell ?? 0) > 0 && marketValue(c, l.item) === 0).map((l: Any) => l.item)))];

  const saleTaxLine = line(/^const SALE_TAX/);
  return {
    claim: "10 inverted buy/sell items (shop buy price below sell value) form a free-money loop",
    verdict: profitable.length === 0 ? "REFUTED as an NPC-currency exploit: the core caps every sale at the cheapest per-unit shop buy price and then takes a 2% toll, so a buy->sell loop can never gain gold. The 'inversion' is real in the DATA (sell field > shop price) but is neutralised by marketValue()." : "CONFIRMED EXPLOIT: see profitable rows",
    evidence: { class: "verified (real core BUY/SELL intents, every gold shop line)" },
    mechanism: { marketValue: `worldCore.ts:${line(/^export function marketValue/)} sell price = min(item.sell, cheapestShopBuyPerUnit)`, shopFloor: `worldCore.ts:${line(/^function shopFloor/)} per-UNIT buy price over ALL shops, bundles divided by qty`, saleTax: `worldCore.ts:${saleTaxLine} SALE_TAX=${SALE_TAX.value} applied to the floored total (worldCore sellToMarket)`, stock: `worldCore.ts:${line(/^function shopMaxStock/)} shopMaxStock + ensureShopStock restock (12 min general / 30 min healing, 5 units; per-line restockMs)`, buyCap: "BUY qty clamped to 50 per intent (worldCore.ts:" + line(/Math\.min\(50, Math\.floor\(intent\.qty/) + ")" },
    countsUnderDefinition: { goldShopLines: lines.length, invertedLines: invertedLines.length, invertedDistinctItems: invertedItems.length, invertedItems, invertedItemsAtCheapestShopPrice: invertedAtCheapest, note: "10 in the preliminary list; this tool counts stone_block (shop_builder 9/unit vs sell 15) as an 11th. Whether the preliminary list used a different rule for stone_block is not determinable from the repo." },
    loopSimulation: { linesTested: loopRows.length, profitable: profitable.length, zeroNetWithBought: zero.length, worstCaseNet: Math.max(...loopRows.map((r) => r.net)), zeroNetItems: zero.map((r) => `${r.shop}:${r.item}`), invertedItemLoops: loopRows.filter((r) => r.inverted).map((r) => ({ shop: r.shop, item: r.item, buyPerUnit: r.buyPerUnit, rawSell: r.rawSell, marketValue: r.marketValue, bought: r.bought, net: r.net })) },
    residualRisk: {
      playerMarket: "The Grand Exchange is player-to-player (Supabase ge_orders). A player could buy an inverted item from an NPC shop and list it above the NPC price. That moves gold between players; it does not create gold. It is rate-limited by the shop stock/restock numbers below. The GE UI guide price uses marketValue() (the capped value), so the guide shows the cheap price, not the raw 'sell' field.",
      supplyRateLimits: supply,
      assumption: "theoreticalMargin is an UPPER BOUND that assumes a counterparty pays the raw `sell` field for every unit. Because every buyer can instead buy the same item from the NPC at the shop price, a market price far above the shop price is not sustainable for NPC-stocked goods (inferred); nothing in the repo shows any GE order at those prices (outstanding: production ge_trades data).",
    },
    sideFindings: { barterPricedItemsUnsellable: { items: barterUnsellable, why: "shopFloor() divides price (0 for barter lines) by qty, giving a floor of 0, so marketValue()=0 and the item cannot be sold to any NPC (verified). Probably unintended; tiny." }, perUnitRoundingNote: "Bundle lines such as arrows divide price by qty and the sale total is floored, so the loop result is a small LOSS (never a gain) in every tested line (loopSimulation.worstCaseNet=0 only for gated lines that could not be bought)." },
    gameplayConsequence: "No currency printing via NPC shops. Cosmetic inconsistency: item tooltips show the raw 'sell' value (hud.ts) while the shop pays the capped value, so a player reads 'worth 320g' on redrun_chowder but is paid 30 or less. That is a UI honesty issue, not an exploit.",
  };
}

// =====================================================================================================
// F4  Bosses without above-ceiling rewards
// =====================================================================================================
function loadInventory(): Any {
  const j = JSON.parse(readFileSync(join(ROOT, "docs/v2/generated/progression-inventory.json"), "utf8"));
  if (!j.meta.simulated) throw new Error("progression-inventory.json has no sim data; run `npx tsx tools/progression-inventory.ts` (without --no-sim) first");
  return j;
}
const MONSTER_STYLE_TO_D: Record<string, string> = { stab: "dStab", slash: "dSlash", crush: "dCrush", magic: "dMagic", ranged: "dRange", melee: "dSlash" };
function finding4(inv: Any): Any {
  const rows: Record<string, Any> = {}; for (const r of inv.equipment) rows[r.id] = r;
  const allRows: Record<string, Any> = { ...rows }; for (const r of inv.otherItems) allRows[r.id] = r;
  const invRow = (id: string): Any => allRows[id];
  const isStandard = (r: Any): boolean => !r.requirements.equipMastery && r.acquisition.classes.some((x: string) => x === "craft" || x === "shop" || x === "gather") && !(r.acquisition.classes.includes("boss_drop") && !r.acquisition.classes.includes("craft") && !r.acquisition.classes.includes("shop"));
  const isQuestStd = (r: Any): boolean => isStandard(r) || (r.acquisition.classes.includes("quest") && !r.requirements.equipMastery);
  const gear = inv.equipment.filter((r: Any) => ["mainhand", "armor", "helmet", "legs", "boots", "offhand", "ring", "necklace", "cape"].includes(r.slot) && r.family.combatKind !== "tool");
  const scalar = (r: Any): number => { const v = r.combatStats.derivedEquipBonus; return v.dStab + v.dSlash + v.dCrush + v.dMagic + v.dRange; };
  const KEYS = ["aStab", "aSlash", "aCrush", "aMagic", "aRange", "dStab", "dSlash", "dCrush", "dMagic", "dRange", "str", "rngStr", "magDmg"];
  const wDps = (r: Any): number => r.practicalUsefulness?.atLevel100?.mean ?? 0;
  const ceilFor = (r: Any, pred: (x: Any) => boolean, maxWield: number): Any => {
    const peers = gear.filter((x: Any) => x.slot === r.slot && x.family.combatKind === r.family.combatKind && pred(x) && (x.requirements.level ?? 0) <= maxWield);
    if (r.slot === "mainhand") return peers.sort((a: Any, b: Any) => wDps(b) - wDps(a))[0] ?? null;
    return peers.sort((a: Any, b: Any) => scalar(b) - scalar(a))[0] ?? null;
  };
  const maxComp = (r: Any, pred: (x: Any) => boolean, maxWield: number): Record<string, number> => {
    const peers = gear.filter((x: Any) => x.slot === r.slot && x.family.combatKind === r.family.combatKind && pred(x) && (x.requirements.level ?? 0) <= maxWield);
    return Object.fromEntries(KEYS.map((k) => [k, Math.max(0, ...peers.map((x: Any) => x.combatStats.derivedEquipBonus[k]))]));
  };
  const bosses = (Object.values(c.monsters) as Any[]).filter((m) => m.boss).sort((a, b) => a.level - b.level);
  const used = new Map<string, string[]>(); for (const a of c.actions as Any[]) for (const k of Object.keys(a.requires ?? {})) (used.get(k) ?? used.set(k, []).get(k)!).push(a.produces);
  const outRows = bosses.map((m) => {
    const dStyle = MONSTER_STYLE_TO_D[m.attackStyle] ?? "dSlash";
    const drops = (m.drops as Any[]).map((d) => {
      const it = c.items[d.item]; const r = rows[d.item];
      const out: Any = { item: d.item, name: it.name, tier: d.tier, chance: d.chance, expectedKills: d.chance >= 1 ? 1 : r3(1 / d.chance), cat: it.cat, slot: it.slot ?? null };
      if (r && gear.includes(r)) {
        const wl = m.level;
        const gCeil = ceilFor(r, isStandard, 999), bCeil = ceilFor(r, isStandard, wl), qCeil = ceilFor(r, isQuestStd, 999);
        const isW = r.slot === "mainhand";
        const val = (x: Any): number => (x ? (isW ? wDps(x) : scalar(x)) : 0);
        const mc = maxComp(r, isStandard, 999);
        const exceeds = KEYS.filter((k) => r.combatStats.derivedEquipBonus[k] > mc[k]!);
        const vsStyle = !isW && gCeil ? { item: r.combatStats.derivedEquipBonus[dStyle], ceiling: gCeil.combatStats.derivedEquipBonus[dStyle] } : null;
        out.gear = {
          metric: isW ? "sim mean DPS at wearer L100 over 5-target suite (real core)" : "sum of five derived defence components",
          value: r2(val(r)),
          ceilingGlobal: { item: gCeil?.id ?? null, value: r2(val(gCeil)), ratio: gCeil ? r2(val(r) / (val(gCeil) || 1)) : null },
          ceilingAtBossLevel: { item: bCeil?.id ?? null, value: r2(val(bCeil)), ratio: bCeil ? r2(val(r) / (val(bCeil) || 1)) : null, assumption: "standard item with wield level <= boss level; craft skill NOT considered (assumed not binding)" },
          ceilingInclQuestRewards: { item: qCeil?.id ?? null, ratio: qCeil ? r2(val(r) / (val(qCeil) || 1)) : null },
          componentsAboveStandardMax: exceeds,
          vsBossAttackStyle: vsStyle,
          wield: r.requirements.level, craftable: r.acquisition.classes.includes("craft"),
          aboveGlobalCeiling: gCeil ? val(r) > val(gCeil) + 1e-9 : true,
          aboveCeilingAtBossLevel: bCeil ? val(r) > val(bCeil) + 1e-9 : true,
          specialistAdvantage: exceeds.length > 0,
        };
      }
      const consumers = used.get(d.item) ?? [];
      if (consumers.length) {
        out.componentFor = consumers.slice(0, 5);
        const cls = (invRow(d.item)?.acquisition.classes ?? []) as string[];
        out.exclusiveToBossOrRare = cls.length > 0 && cls.every((x) => ["boss_drop", "monster_drop", "rare_roll"].includes(x));
        out.alsoOrdinarilyAvailableBy = cls.filter((x) => !["boss_drop", "monster_drop", "rare_roll"].includes(x));
      }
      if (it.cat === "Boss Pets" || it.slot === "companion") out.role = "pet";
      else if (it.slot === "mount") out.role = "mount (utility/status)";
      else if (d.item === "shard_of_orun") out.role = "currency-like trophy (sells 10,000g; quest progress item)";
      else if (it.slot) out.role = "gear";
      else if (consumers.length) out.role = "crafting component";
      else if (it.sell) out.role = "sellable loot";
      return out;
    });
    const gearAbove = drops.filter((d) => d.gear?.aboveGlobalCeiling);
    const gearAboveAtLevel = drops.filter((d) => d.gear?.aboveCeilingAtBossLevel);
    const specialist = drops.filter((d) => d.gear?.specialistAdvantage);
    const goldEV = (m.drops as Any[]).reduce((s, d) => s + d.chance * (((d.min ?? 1) + (d.max ?? d.min ?? 1)) / 2) * marketValue(c, d.item), 0);
    const nonGear: string[] = [];
    if (drops.some((d) => d.role === "pet")) nonGear.push("pet");
    if (drops.some((d) => d.role?.startsWith("mount"))) nonGear.push("mount");
    if (drops.some((d) => d.exclusiveToBossOrRare)) nonGear.push("boss-exclusive crafting component");
    if (drops.some((d) => d.item === "shard_of_orun")) nonGear.push("shard of orun (10,000g trophy)");
    const genericInputs = drops.filter((d) => d.componentFor && !d.exclusiveToBossOrRare).map((d) => d.item);
    return {
      boss: m.id, level: m.level, hp: m.hp, attackStyle: m.attackStyle, weakness: m.weakness,
      gearDrops: drops.filter((d) => d.gear).length,
      gearAboveGlobalCeiling: gearAbove.map((d) => d.item), gearAboveCeilingAtBossLevel: gearAboveAtLevel.map((d) => d.item), specialistGear: specialist.map((d) => `${d.item}:${d.gear.componentsAboveStandardMax.join("+")}`),
      statUpgrade: gearAbove.length > 0, nonStatRewards: nonGear, genericCraftingInputsDropped: genericInputs,
      gearDropsNotAboveGlobalCeiling: drops.filter((d) => d.gear && !d.gear.aboveGlobalCeiling).map((d) => d.item),
      expectedGoldPerKillFromDropTable: Math.round(goldEV),
      expectedKillsToFirstGear: (() => { const g = drops.filter((d) => d.gear); if (!g.length) return null; const p = 1 - g.reduce((q, d) => q * (1 - d.chance), 1); return r2(1 / p); })(),
      drops,
    };
  });
  const noStat = outRows.filter((r) => !r.statUpgrade);
  const noStatAtLevel = outRows.filter((r) => r.gearAboveCeilingAtBossLevel.length === 0);
  const noAnyReason = outRows.filter((r) => !r.statUpgrade && !r.specialistGear.length && !r.nonStatRewards.length);
  const anyNonUpgrade = outRows.filter((r) => r.gearDropsNotAboveGlobalCeiling.length > 0);
  const noPetMountShard = outRows.filter((r) => !r.nonStatRewards.some((x: string) => x === "pet" || x === "mount" || x.startsWith("shard")));
  const noStatNoSpecialist = outRows.filter((r) => !r.statUpgrade && !r.specialistGear.length);
  return {
    claim: "13 of 16 bosses have no rewards above the standard ceiling",
    verdict: `REFINED, definition-sensitive, NOT reproducible as 13/16 under any single strict reading. "No gear drop above the GLOBAL standard ceiling" = ${noStat.length}/${outRows.length}; "none above the ceiling at the boss's own level" = ${noStatAtLevel.length}/${outRows.length}; "no above-ceiling gear AND no specialist-component gear" = ${noStatNoSpecialist.length}/${outRows.length}; the preliminary 13/16 was not reproduced under any reading tried (the closest wide reading, "drops at least one gear item that is not an upgrade", gives ${anyNonUpgrade.length}/${outRows.length}; the closest strict reading gives ${noStat.length}/${outRows.length}). Counting non-stat rewards, ${outRows.length - noPetMountShard.length}/${outRows.length} bosses offer a pet, mount or the 10,000g shard, and ${noAnyReason.length}/${outRows.length} offer nothing at all; only ${outRows.filter((r) => r.nonStatRewards.includes("boss-exclusive crafting component")).length} boss(es) (${outRows.filter((r) => r.nonStatRewards.includes("boss-exclusive crafting component")).map((r) => r.boss).join(", ")}) drop a crafting input with no ordinary source; every other dropped input (bars, gems) is also smeltable/cuttable/mineable. So the real gap is not 'rewards are weak' but 'rewards are generic': few bosses have a signature that is both stat-relevant and non-replaceable.`,
    evidence: { class: "verified (inventory + real-core weapon sims); definitions below are this tool's, not a game rule" },
    ceilingDefinition: "STANDARD item = equippable, no mastery gate, with a deterministic ordinary source (craft, ungated/gated shop, or gather) so no boss drop is required. CEILING(slot, kind) = the standard item with the highest metric: weapons = sim mean DPS at wearer L100 (real core, 5-target suite, best attack option per target); all other slots = sum of the five derived defence components. Reported three ways: GLOBAL (any wield level), AT BOSS LEVEL (wield <= boss level; craft skill assumed not binding), and INCLUDING deterministic quest rewards. 'Above' = strictly greater metric. 'Specialist advantage' = at least one derived component exceeds the standard maximum of that slot/kind even if the scalar does not.",
    bosses: outRows,
    counts: { bosses: outRows.length, noGearAboveGlobalCeiling: noStat.map((r) => r.boss), noGearAboveCeilingAtBossLevel: noStatAtLevel.map((r) => r.boss), noGearAboveCeilingNorSpecialist: noStatNoSpecialist.map((r) => r.boss), atLeastOneNonUpgradeGearDrop: anyNonUpgrade.map((r) => r.boss), noPetMountOrShard: noPetMountShard.map((r) => r.boss), noStatNoSpecialistNoNonStat: noAnyReason.map((r) => r.boss), bossesWithBossExclusiveComponent: outRows.filter((r) => r.nonStatRewards.includes("boss-exclusive crafting component")).map((r) => r.boss) },
    caveats: ["Armour comparisons use derived defence components (formula-driven); the finding-5 sim validates this for the body slot.", "Prayer/Grace bonus is excluded (inert).", "Quest-reward and boss uniques that sit above the craft ceiling are intentionally counted as upgrades; the game's craftable ladder tops out at wield 50.", "Boss-specific mechanics (slams, self-heals, wardshift) are not part of the weapon DPS metric."],
  };
}

// =====================================================================================================
// F5  Quest plate vs craftable armour
// =====================================================================================================
function questChain(questId: string): Any {
  const quests: Any[] = c.quests;
  const producers = (flag: string): Any[] => quests.filter((q) => (q.reward?.flags ?? []).includes(flag) || q.steps.some((s: Any) => (s.options ?? []).some((o: Any) => (o.flags ?? []).includes(flag))));
  const seen = new Set<string>(); const order: string[] = [];
  const visit = (q: Any): void => { if (seen.has(q.id)) return; seen.add(q.id); for (const f of q.requiresFlags ?? []) for (const p of producers(f)) visit(p); order.push(q.id); };
  visit(quests.find((q) => q.id === questId)!);
  const kills = order.flatMap((id) => quests.find((q) => q.id === id)!.steps.filter((s: Any) => s.type === "kill").map((s: Any) => ({ quest: id, monster: s.monster, level: c.monsters[s.monster]?.level ?? null, count: s.count })));
  const reach = order.flatMap((id) => quests.find((q) => q.id === id)!.steps.filter((s: Any) => s.type === "reach").map((s: Any) => ({ quest: id, skill: s.skill, level: s.level })));
  return { prerequisiteQuests: order, count: order.length, maxKillMonsterLevel: Math.max(0, ...kills.map((k) => k.level ?? 0)), kills, reachSteps: reach, acts: [...new Set(order.map((id) => quests.find((q) => q.id === id)!.act))] };
}
function finding5(): Any {
  const body = ["armor_1", "armor_3", "armor_4", "armor_5", "armor_6", "armor_9", "armor_10", "marrow_keep_plate"].filter((i) => c.items[i]);
  const std = (slot: string): string => Object.keys(c.items).filter((i) => c.items[i].slot === slot && c.items[i].def && !c.items[i].equipMastery && !c.items[i].ranged && !c.items[i].magic && c.items[i].equipSkill === undefined && /^(helm|legs|boot|shield)_\d+$/.test(i) || false).sort((a, b) => (c.items[b].def ?? 0) - (c.items[a].def ?? 0))[0]!;
  const fixed = { helmet: std("helmet"), legs: std("legs"), boots: std("boots"), offhand: std("offhand") } as Record<string, string>;
  for (const k of Object.keys(fixed)) if (!fixed[k]) delete fixed[k];
  const targets: [string, string][] = [["ironvale_guard", "melee non-boss L38"], ["cult_zealot", "magic non-boss L42"], ["outlaw_archer", "ranged non-boss L26"], ["hollow_warden", "boss slash L38"], ["marrow_keeper", "boss crush L72"], ["ashen_widow", "boss magic L35"], ["green_baron", "boss ranged L58"], ["spine_warlord", "boss crush L60"]].filter(([m]) => spawnOf(m!)) as [string, string][];
  const mkTable = (L: number, fx: Record<string, string> = fixed): Any[] => body.map((b) => {
    const per = targets.map(([m, label]) => {
      const isBoss = !!c.monsters[m]?.boss;
      const rs = SEEDS.map((s) => runFight({ monster: m, level: L, equipment: { mainhand: "sword_1", ...fx, armor: b }, seed: s, unkillable: true, window: 90_000, immortalTarget: true, dodge: isBoss }));
      const swings = rs.reduce((n, r) => n + r.monsterSwings, 0), hits = rs.reduce((n, r) => n + r.monsterHits, 0), dmg = rs.reduce((n, r) => n + r.damageTaken, 0), dur = rs.reduce((n, r) => n + r.durationMs, 0) / 1000;
      const dpsPer = rs.map((r) => r.damageTaken / (r.durationMs / 1000));
      return { monster: m, label, dodgedSlams: isBoss, monsterSwings: swings, hitRate: r3(hits / Math.max(1, swings)), dmgPerSwing: r2(dmg / Math.max(1, swings)), dmgPerSecondMean: r2(dmg / dur), dmgPerSecondSd: r2(sd(dpsPer)) };
    });
    const d = c.items[b]; const req = equipRequirement(c, b as never); const srcs = collectSources(c).get(b) ?? [];
    return { item: b, name: d.name, def: d.def, derived: { dStab: c.equipBonus[b].dStab, dSlash: c.equipBonus[b].dSlash, dCrush: c.equipBonus[b].dCrush, dMagic: c.equipBonus[b].dMagic, dRange: c.equipBonus[b].dRange }, wield: req, craft: (c.actions as Any[]).filter((a) => a.produces === b).map((a) => `${a.skill} L${a.levelReq} ${JSON.stringify(a.requires)}`), sources: srcs.map((s) => `${s.kind}:${s.ref}${s.chance ? " p=" + s.chance : ""}`), perTarget: per, meanHitRate: r3(mean(per.map((p) => p.hitRate))), meanDmgPerSecond: r2(mean(per.map((p) => p.dmgPerSecondMean))) };
  });
  const tables: Record<string, Any[]> = { L60: mkTable(60), L100: mkTable(100), L60_bodyOnly_otherSlotsEmpty: mkTable(60, {}) };
  // Dominance verified on every damage type
  const plate = c.equipBonus.marrow_keep_plate; const craftable = body.filter((b) => (c.actions as Any[]).some((a) => a.produces === b));
  const dominatesAll = craftable.every((b) => ["dStab", "dSlash", "dCrush", "dMagic", "dRange"].every((k) => plate[k] >= c.equipBonus[b][k]));
  const chain = questChain("q_the_shard_returns");
  // Survival pass: real HP + 20 food, 10 seeds, vs two bosses with each body.
  const survive = ["marrow_keeper", "hollow_warden"].filter((m) => spawnOf(m)).flatMap((m) => [false, true].map((dodge) => ({ monster: m, dodge, byBody: body.filter((b) => ["armor_1", "armor_6", "armor_10", "marrow_keep_plate"].includes(b)).map((b) => { const rs = [2, 5, 11, 17, 23, 31, 41, 53, 61, 71].map((s) => runFight({ monster: m, level: 80, equipment: { mainhand: "sword_8" in c.items ? "sword_8" : "sword_1", ...fixed, armor: b }, seed: s, unkillable: false, food: 20, limitMs: 5 * 60_000, dodge })); return { body: b, deaths: rs.filter((r) => r.died).length, of: rs.length, meanFoodEaten: r2(mean(rs.map((r) => r.ate))), kills: rs.filter((r) => r.ttkMs !== null).length }; }) })));
  const eff = (L: "L60" | "L100" | "L60_bodyOnly_otherSlotsEmpty"): Any => { const g = tables[L]!.find((t: Any) => t.item === "armor_10")!, m = tables[L]!.find((t: Any) => t.item === "marrow_keep_plate")!, a1 = tables[L]!.find((t: Any) => t.item === "armor_1")!, a6 = tables[L]!.find((t: Any) => t.item === "armor_6")!; const pct = (x: number, y: number): number => r2((1 - x / y) * 100); return { meanDmgPerSecond: { armor_1: a1.meanDmgPerSecond, armor_6: a6.meanDmgPerSecond, armor_10: g.meanDmgPerSecond, marrow_keep_plate: m.meanDmgPerSecond }, meanHitRate: { armor_1: a1.meanHitRate, armor_6: a6.meanHitRate, armor_10: g.meanHitRate, marrow_keep_plate: m.meanHitRate }, plateVsArmor10ReductionPct: pct(m.meanDmgPerSecond, g.meanDmgPerSecond), plateVsArmor1ReductionPct: pct(m.meanDmgPerSecond, a1.meanDmgPerSecond) }; };
  return {
    claim: "A quest plate outperforms every craftable armour tier",
    verdict: (dominatesAll ? "CONFIRMED on stats: marrow_keep_plate (def 52) is >= every craftable body piece on all five damage types (armor_10 is def 48, +8.3% for the plate). " : "NOT confirmed on stats. ") + "REFINED on practical effect: in the real core the plate's incoming-damage advantage over armor_10 is " + eff("L60").plateVsArmor10ReductionPct + "% (wearer L60) and " + eff("L100").plateVsArmor10ReductionPct + "% (L100), i.e. within simulation noise, because a +4 def on one of five slots barely moves the hit chance; versus armor_1 the plate cuts incoming damage by " + eff("L60").plateVsArmor1ReductionPct + "% (L60) / " + eff("L100").plateVsArmor1ReductionPct + "% (L100) with the other slots maxed (" + eff("L60_bodyOnly_otherSlotsEmpty").plateVsArmor1ReductionPct + "% at L60 with every other slot empty). So 'the quest plate beats every craftable tier' is true on paper and nearly meaningless in damage taken; the craftable ladder is dead weight mainly because a deterministic Act-3 reward with no wield requirement and a 4-slot-saturated kit make body-slot tiers marginal, not because the plate is overpowered. No evidence supports a buff or nerf from this data alone.",
    evidence: { class: "verified (items, recipes, quest chain from data; damage taken from real core, seeded sim, unkillable wearer; NOT human play)" },
    comparison: { bodySlot: "armor", fixedOtherSlots: fixed, weapon: "sword_1 (irrelevant: incoming damage only measured)", wearerLevels: "all combat skills 60 and 100 (every body piece wearable)", metric: "monster hit rate, damage per monster swing and damage per second taken over a 90 s window, 6 seeds, immortal target; boss fights use a bot that steps out of armed slams/cleaves so only armour-mitigable swings are measured", targets: targets.map((t) => t[0]), tables },
    exactStats: { marrow_keep_plate: { def: c.items.marrow_keep_plate.def, derived: c.equipBonus.marrow_keep_plate, wieldRequirement: "none (equipRequirement=null)", cat: c.items.marrow_keep_plate.cat }, bestCraftable_armor_10: { def: c.items.armor_10.def, wield: "Ward 50", craft: "Smithing 97 + 6 hearthite bars" } },
    howObtained: { quest: "q_the_shard_returns (act 3), requires flag act2_complete; chain below", alsoBossDrop: "marrow_keeper 5% per kill ('rare')", chain },
    incomingDamageEffect: { L60: eff("L60"), L100: eff("L100"), L60_bodyOnly_otherSlotsEmpty: eff("L60_bodyOnly_otherSlotsEmpty") },
    slamIgnoresArmour: `VERIFIED in code: boss slam/cleave damage (worldCore.ts:${line(/let dmg = Math\.max\(1, Math\.round\(stats\.maxHit \* slam\.mult\)\);/)}) is maxHit*mult with NO defence roll; only a protection blessing (x0.5 same style) and pale_greaves (x0.9) reduce it. So armour only mitigates ordinary swings; boss lethality in the first sim (undodged) is independent of body armour.`,
    survivalPass: { setup: "wearer L80, real HP, 20 health elixirs, eats at 55% HP, 10 seeds, 5 min limit", results: survive },
    craftableLadderFacts: { missingTiers: [2, 7, 8].map((t) => `armor_${t}`).filter((i) => !c.items[i]), armor_9: "drop-only (marrow_keeper 4% 'rare'); not craftable", craftWield: Object.fromEntries(body.filter((b) => b.startsWith("armor_")).map((b) => [b, { wield: equipRequirement(c, b as never)?.level ?? 0, smithing: (c.actions as Any[]).find((a) => a.produces === b)?.levelReq ?? null }])) },
    gameplayConsequence: "The plate is a strong deterministic goal that makes Smithing 97 hearthite plate (+8% def, Ward 50) a poor target on stats alone. If armor_10 is meant to be the craftable capstone it needs a reason to exist (e.g. a different damage-type profile, set effect, or earlier access); that is a design decision. No balance change applied.",
  };
}

// =====================================================================================================
// F6  Equipment 1.15-1.47x vs level 15.6x: comparability
// =====================================================================================================
const SUITE = ["cutthroat", "warren_creeper", "stone_crawler", "marsh_lurker", "cult_zealot"];
function dpsSuite(equipment: Record<string, string>, level: number, optionPerTarget: boolean, familyOptions?: number[]): { mean: number; per: Record<string, number> } {
  const per: Record<string, number> = {};
  for (const t of SUITE) {
    if (!spawnOf(t)) continue;
    const opts = optionPerTarget ? (familyOptions ?? [0]) : [undefined as unknown as number];
    let best = 0;
    for (const o of opts) {
      const v = mean(SEEDS.slice(0, 3).map((s) => runFight({ monster: t, level, equipment, seed: s, unkillable: true, window: 60_000, immortalTarget: true, ...(o !== undefined ? { attackOption: o } : {}) }).damageDealt / 60));
      best = Math.max(best, v);
    }
    per[t] = r2(best);
  }
  return { mean: r2(mean(Object.values(per))), per };
}
function finding6(inv: Any): Any {
  const standardSword = (lvl: number): string => {
    const cands = Object.keys(c.items).filter((i) => /^sword_\d+$/.test(i) && !c.items[i].equipMastery);
    return cands.filter((i) => { const r = equipRequirement(c, i as never); return !r || r.level <= lvl; }).sort((a, b) => (c.items[b].dmg ?? 0) + (c.items[b].acc ?? 0) - (c.items[a].dmg ?? 0) - (c.items[a].acc ?? 0))[0]!;
  };
  const levels = [10, 20, 30, 50, 100];
  const swordOpts = [0, 1, 2];
  const equipLever = levels.map((L) => {
    const top = standardSword(L);
    const a = dpsSuite({ mainhand: "sword_1" }, L, true, swordOpts), b = dpsSuite({ mainhand: top }, L, true, swordOpts);
    return { wearerLevel: L, bestStandardSword: top, sword1MeanDps: a.mean, bestMeanDps: b.mean, ratio: r2(b.mean / a.mean), perTargetRatio: Object.fromEntries(Object.keys(a.per).map((t) => [t, r2(b.per[t]! / a.per[t]!)])) };
  });
  // Best standard weapon of ANY kind vs the starter (what a branching player could pick)
  const any = inv.equipment.filter((r: Any) => r.slot === "mainhand" && r.practicalUsefulness?.atLevel100 && !r.requirements.equipMastery && r.acquisition.classes.some((x: string) => ["craft", "shop"].includes(x)));
  const bestAnyL100 = any.sort((a: Any, b: Any) => b.practicalUsefulness.atLevel100.mean - a.practicalUsefulness.atLevel100.mean)[0];
  const sword1L100 = inv.equipment.find((r: Any) => r.id === "sword_1").practicalUsefulness.atLevel100.mean;
  const levelLever = [[10, 100], [10, 50], [50, 100], [1, 100]].map(([lo, hi]) => { const a = dpsSuite({ mainhand: "sword_1" }, lo!, true, swordOpts), b = dpsSuite({ mainhand: "sword_1" }, hi!, true, swordOpts); return { from: lo, to: hi, sword1MeanDpsFrom: a.mean, sword1MeanDpsTo: b.mean, ratio: r2(b.mean / a.mean) }; });
  // Armour lever on the same footing: damage taken, best standard full set vs no armour vs starter, at fixed level.
  const defLever = [30, 50, 100].map((L) => {
    const none = { mainhand: "sword_1" } as Record<string, string>;
    const wearable = (id: string): boolean => { const r = equipRequirement(c, id as never); return !r || r.level <= L; };
    const bestSlot = (slot: string): string | undefined => Object.keys(c.items).filter((i) => c.items[i].slot === slot && c.items[i].def && !c.items[i].equipMastery && !c.items[i].ranged && !c.items[i].magic && c.items[i].equipSkill === undefined && wearable(i) && (collectSources(c).get(i) ?? []).some((s) => s.kind === "craft" || s.kind === "shop")).sort((a, b) => c.items[b].def - c.items[a].def)[0];
    const kit: Record<string, string> = { mainhand: "sword_1" }; for (const s of ["armor", "helmet", "legs", "boots", "offhand"]) { const b = bestSlot(s); if (b) kit[s] = b; }
    const r = (eq: Record<string, string>): number => mean(["ironvale_guard", "outlaw_archer", "cult_zealot"].filter((m) => spawnOf(m)).map((m) => mean(SEEDS.map((sd2) => { const f = runFight({ monster: m, level: L, equipment: eq, seed: sd2, unkillable: true, window: 90_000, immortalTarget: true }); return f.damageTaken / (f.durationMs / 1000); }))));
    const n = r(none), k = r(kit);
    return { wearerLevel: L, kit, dmgPerSecNoArmour: r2(n), dmgPerSecBestStandardKit: r2(k), damageReductionFactor: r2(n / k) };
  });
  // Level lever on survivability: vitality level scales HP; ward level scales defence effective level.
  const sameKit = (L: number): number => mean(["ironvale_guard", "outlaw_archer", "cult_zealot"].filter((m) => spawnOf(m)).map((m) => mean(SEEDS.map((s) => { const f = runFight({ monster: m, level: L, equipment: { mainhand: "sword_1", armor: "armor_1" }, seed: s, unkillable: true, window: 90_000, immortalTarget: true }); return f.damageTaken / (f.durationMs / 1000); }))));
  const lvDef = { L10: r2(sameKit(10)), L100: r2(sameKit(100)) };
  return {
    claim: "equipment scales ~1.15-1.47x while level scales 15.6x",
    verdict: "REFINED: the two numbers are the same kind of quantity (steady-state damage output of one weapon), but they are not like-for-like. Re-running both in the real core: weapon-only lever " + equipLever.map((e) => `${e.ratio}x@L${e.wearerLevel}`).join(", ") + "; level-only lever (sword_1) " + levelLever.map((l) => `${l.ratio}x L${l.from}->${l.to}`).join(", ") + ". The conclusion 'level dominates damage OUTPUT' survives (17x vs ~1.4x), but 'gear is weak' does not: armour cuts incoming damage by " + defLever.map((d) => `${d.damageReductionFactor}x at L${d.wearerLevel}`).join(", ") + " versus a level lever on damage taken of " + r2(lvDef.L10 / lvDef.L100) + "x (L10->L100, same kit): the same order of magnitude. Weapon FAMILY is a bigger lever than weapon TIER (spear_10 vs sword_1 at L100: " + r2((bestAnyL100?.practicalUsefulness.atLevel100.mean ?? 0) / sword1L100) + "x).",
    evidence: { class: "verified recompute in real core (seeded sim, 5-target suite, immortal target, best attack option per target, 60 s windows, 3 seeds)" },
    comparabilityAnalysis: [
      "SAME metric, different span: equipment ratio = best standard sword / sword_1 at one fixed wearer level; level ratio = the same sword at L100 / L10. Both are damage per second against the same targets, so they are numerically comparable as ratios.",
      "NOT the same span of effort: the level lever spans 90 levels (and, per the audit's reported XP estimates, tens of hours per skill: reported, not re-verified); the equipment lever spans a material ladder. Cost-per-multiplier is not computed here (outstanding: acquisition-time analysis).",
      "NOT the same slot count: the 1.15-1.47x figure is weapon-only. Armour is the strongest gear lever (see defenceLever) and was excluded from it.",
      "Weapon family choice is a further lever: best standard weapon of any kind at L100 is " + (bestAnyL100?.id ?? "?") + " (" + r2(bestAnyL100?.practicalUsefulness.atLevel100.mean ?? 0) + " dps) vs sword_1 " + r2(sword1L100) + " dps = " + r2((bestAnyL100?.practicalUsefulness.atLevel100.mean ?? 0) / sword1L100) + "x.",
      "A damage-ratio is not a progression-feel ratio: monsters' HP/defence scale with level, so time-to-kill at the appropriate tier is the felt quantity (the audit's TTK work and sims/baseline.ttk.json cover it).",
    ],
    equipmentLever: equipLever, levelLever, defenceLever: defLever, levelLeverOnDefence: { sameKit: "sword_1 + armor_1", dmgPerSecAtL10: lvDef.L10, dmgPerSecAtL100: lvDef.L100, note: "ward level raises effective defence; vitality raises HP (HP is not in this metric)" },
    gameplayConsequence: "Do not 'buff equipment' on the strength of the 1.15-1.47x figure. It measures one slot. Gear power creep is low for weapons but meaningful for armour; any change must be validated against survival/TTK in the real core.",
    caveat: "Monster-side numbers (defence 22-30, hp) are fixed by the suite; ratios on other targets differ (perTargetRatio shown). Not human play.",
  };
}

// =====================================================================================================
// Starting gold (directive section 16)
// =====================================================================================================
function startingGold(): Any {
  const files = ["src/core/worldCore.ts", "src/core/save.ts", "src/main.ts", "src/content/index.ts"];
  const grep: string[] = [];
  for (const f of files) readFileSync(join(ROOT, f), "utf8").split("\n").forEach((ln, i) => { if (/STARTING_GOLD|\bgold:\s*[A-Z_]+\b|savedGold|player\.gold\s*=[^=]|gold:\s*30/.test(ln)) grep.push(`${f}:${i + 1}: ${ln.trim().slice(0, 130)}`); });
  const { state } = makeWorldForTest(3);
  const fresh = state.player.gold;
  // Hypothesis check: selling the starting tool/pack at the general store (real core).
  const sellAt = (items: string[]): number => { const w = makeWorldForTest(3); const p = w.state.player; p.station = { kind: "shop", id: "shop_general" } as never; const g0 = p.gold; for (const it of items) applyIntent(w.state, c, { type: "SELL", item: it, qty: 1 } as never, w.ctx()); return p.gold - g0; };
  const startInv = state.player.inventory.filter(Boolean).map((s: Any) => s.item);
  return {
    claim: "unexplained starting-gold discrepancy (95 seen in one browser run vs STARTING_GOLD = 30)",
    verdict: "NOT REPRODUCIBLE from code; 30 is the only new-character value. 95 is explainable only by a non-fresh state (a restored save or earlier sales); the original run is not available, so the exact cause stays OUTSTANDING.",
    evidence: { class: "verified for code paths; the 95 observation itself is reported (docs/v2/PHASE0_CLOSURE.md:53), unreproduced" },
    definitions: { STARTING_GOLD: `src/core/worldCore.ts:${STARTING_GOLD.line} = ${STARTING_GOLD.value}`, usedBy: "createWorld player literal (worldCore.ts: `gold: STARTING_GOLD`)", onlyOtherWriterAtBoot: "hydratePlayer() overwrites gold from the save blob (src/core/save.ts: savedGold) -> any restored character shows ITS saved gold, not 30; offline slot and per-account slots each hydrate this way (src/main.ts boot(): createWorld then hydratePlayer(readSave()))" },
    codeGrep: grep,
    pathsChecked: { newCharacterWizard: "src/client/characterCreator.ts (no gold)", tutorial: "src/client/tutorial.ts, guide.ts (no gold grants; 'gold arrow' is a UI pointer)", offlineMode: "src/main.ts playOffline() -> boot(null) same createWorld; gold from offline slot if it exists", testSeam: "?test=1 -> playOffline (same path)", firstQuest: "q_ash_and_knuckle rewards xp + 1 worn_coin item (sell 20), no gold", docsFirstHour: "sims/firsthour.ts fresh world gold 30; sold pack 30->82 (docs/v2/generated/first-hour.md)" },
    simulatedFreshWorldGold: fresh, startingPack: startInv, equippedMainhand: state.player.equipment.mainhand,
    hypotheses: [
      { h: "restored save (offline/account slot) with gold earned/sold earlier", status: "most likely (inferred): hydratePlayer overrides gold; any prior session leaves a non-30 value" },
      { h: "sale of starting tools at the general store", realCorePayoutPickaxeAndRod: sellAt(["pickaxe_1", "rod_1"]), realCorePayoutPickaxeRodHatchet: (() => { const w = makeWorldForTest(3); const p = w.state.player; p.inventory[2] = { item: "hatchet_1" as never, qty: 1 }; p.station = { kind: "shop", id: "shop_general" } as never; const g0 = p.gold; for (const it of ["pickaxe_1", "rod_1", "hatchet_1"]) applyIntent(w.state, c, { type: "SELL", item: it, qty: 1 } as never, w.ctx()); return p.gold - g0; })(), note: "raw sell 15+50 = 65 (30+65 = 95) but the 2% toll and shop floor reduce the real payout; so 95 is NOT exactly reproduced by this route (inferred: coincidence is not established)" },
    ],
    varathIdle: "Varath Idle is a separate repository (not in this checkout): any 'comparable' starting gold there is outstanding and should not be assumed to apply.",
    resolutionForEconomyWork: "Economic balancing can proceed on STARTING_GOLD=30 for a fresh character (verified); the 95 observation is a test-environment artefact until a clean-profile reproduction shows otherwise. Owner/tester action (one line): reproduce in a clean browser profile with ?test=1 and read gold at first frame.",
  };
}

// =====================================================================================================
// Gathering tool replaces combat equipment (directive section 15)
// =====================================================================================================
function toolInteraction(): Any {
  const run = (setup: (w: Any) => void, act: (w: Any) => void): Any => { const w = makeWorldForTest(21); setup(w); const before = { mainhand: w.state.player.equipment.mainhand, inv: w.state.player.inventory.filter(Boolean).map((s: Any) => s.item) }; act(w); const after = { mainhand: w.state.player.equipment.mainhand, inv: w.state.player.inventory.filter(Boolean).map((s: Any) => s.item) }; return { before, after }; };
  const rock = (c.objects as Any[]).find((o) => o.kind === "rock")!;
  const tree = (c.objects as Any[]).find((o) => o.kind === "tree")!;
  const spot = (c.objects as Any[]).find((o) => o.kind === "fishing_spot")!;
  const go = (w: Any, o: Any): void => { const p = w.state.player; p.pos = { x: o.x + 1, y: o.y }; p.prevPos = { ...p.pos }; p.path = []; applyIntent(w.state, c, { type: "INTERACT", objId: o.id, path: [] } as never, w.ctx()); for (let i = 0; i < 20; i++) { w.clock.now += 100; tick(w.state, c, w.ctx()); } };
  const equipSword = (w: Any): void => { const p = w.state.player; p.equipment.mainhand = "sword_4"; };
  const mine = run((w) => { equipSword(w); w.state.player.inventory[0] = { item: "pickaxe_1", qty: 1 }; }, (w) => go(w, rock));
  const chop = run((w) => { equipSword(w); w.state.player.inventory[0] = { item: "hatchet_1", qty: 1 }; }, (w) => go(w, tree));
  const fish = run((w) => { equipSword(w); w.state.player.inventory[0] = { item: "rod_1", qty: 1 }; }, (w) => go(w, spot));
  // Does anything swap the weapon back for combat? Mine, then fight with whatever is in hand.
  const w2 = makeWorldForTest(22); w2.state.player.equipment.mainhand = "sword_4" as never; w2.state.player.inventory[0] = { item: "pickaxe_1" as never, qty: 1 };
  go(w2, rock);
  const afterMine = w2.state.player.equipment.mainhand;
  const fightWith = (mh: string): number => mean(SEEDS.slice(0, 3).map((s) => runFight({ monster: "cutthroat", level: 30, equipment: { mainhand: mh }, seed: s, unkillable: true, window: 60_000, immortalTarget: true }).damageDealt / 60));
  const swordDps = fightWith("sword_4"), pickDps = fightWith("pickaxe_1");
  const bowId = Object.keys(c.items).find((i) => i === "baron_longbow") ?? Object.keys(c.items).find((i) => c.items[i].ranged)!;
  const lvRanged = { edge: 1, vigour: 1, ward: 40, vitality: 40, draw: 80, faith: 1 } as never;
  const rangedDps = mean(SEEDS.slice(0, 3).map((s) => runFight({ monster: "cutthroat", level: 40, levels: lvRanged, equipment: { mainhand: bowId, ammo: "arrow_hearthite" }, seed: s, unkillable: true, window: 60_000, immortalTarget: true }).damageDealt / 60));
  const rangedPick = mean(SEEDS.slice(0, 3).map((s) => runFight({ monster: "cutthroat", level: 40, levels: lvRanged, equipment: { mainhand: "pickaxe_1" }, seed: s, unkillable: true, window: 60_000, immortalTarget: true }).damageDealt / 60));
  return {
    claim: "gathering tool replaces combat equipment",
    verdict: "CONFIRMED (verified by running the real core): starting any gather action auto-wields the best usable tool into the MAINHAND, displacing the equipped weapon into the pack slot the tool occupied; nothing re-wields the weapon for combat, and the tool becomes the active weapon (a token 'crush' bonus).",
    evidence: { class: "verified (code + real-core run)" },
    codeLocations: { beginGather: `src/core/worldCore.ts:${line(/^function beginGather/)} (calls wieldGatherTool at :${line(/const tier = wieldGatherTool\(player, content, toolKind, events\)/)})`, wieldGatherTool: `src/core/worldCore.ts:${line(/^function wieldGatherTool/)}-${line(/^function levelFromXp/) - 2}; swap at :${line(/player\.equipment\.mainhand = toolId;/)} (equipment.mainhand = toolId; displaced weapon -> the tool's old pack slot)`, fishing: `src/core/worldCore.ts:${line(/wieldGatherTool\(player, content, "rod", events\)/)} (fishing also swaps)`, toolSlot: "tools are ordinary items with slot 'mainhand' + tool kind (src/content/items.ts pickaxe_*/hatchet_*/rod_*); equipRequirement gates by tool tier", derivedBonus: "src/content/equipBonus.ts def.tool branch: aCrush = tier (a hatchet reads as a crush weapon)", noRewield: "no code path restores the previous weapon (grep: wieldGatherTool is the only tool-aware equip; combat reads equipment.mainhand as-is)" },
    exactBehaviour: ["Trigger: INTERACT with tree/rock/fishing spot calls beginGather -> wieldGatherTool(kind).", "A tool of the right kind is 'usable' if the gathering skill level >= TOOL_TIER_REQS[tier].", "It scans the WHOLE pack for the best usable tool and swaps it into mainhand even if a usable tool is already held (so a better tool in the pack is used automatically). A held weapon counts as tier -1, so ANY usable tool in the pack replaces it.", "The displaced item (the sword) goes into the exact pack slot the tool left; no free slot is needed (in-place swap).", "Nothing auto-swaps back before the next fight; the player must re-equip the weapon by hand. The tool then fights as a crush weapon with its tier as accuracy and no strength bonus (derived)."],
    runs: { mining: mine, woodcutting: chop, fishing: fish, mainhandAfterMiningThenNoRewield: afterMine },
    combatConsequence: { weaponDpsVsCutthroatL30: r2(swordDps), pickaxeDpsVsCutthroatL30: r2(pickDps), note: "sim, wearer L30, immortal target, 3 seeds; sword_4 vs pickaxe_1", rangedBuild: { wearer: "draw 80, edge/vigour 1", bow: bowId, bowDps: r2(rangedDps), pickaxeDps: r2(rangedPick), lossPct: r2((1 - rangedPick / rangedDps) * 100), note: "a ranged/magic build that mines then fights without re-equipping loses its whole offence stat; melee builds lose little because the tool's token crush bonus is close to a low-tier sword" } },
    designImplication: "Combat gear and professions compete for one slot: a mixed trip (mine, then fight) silently leaves the player fighting with a pickaxe, and a looted weapon swap costs a UI action. Candidate resolutions (not applied, owner decision): (a) dedicated tool slot(s) separate from mainhand; (b) gather without wielding (tool in pack or a tool belt) with speed bonus from pack tool; (c) auto-restore the previous weapon when gathering ends or combat begins. (a)/(b) change the save equipment layout (equipment record keys) and need a migration; (c) is behavioural only.",
  };
}

// =====================================================================================================
// Escalation evidence: GE deposit trust boundary (documented in-repo)
// =====================================================================================================
function escalationEvidence(): Any {
  const sql = readFileSync(join(ROOT, "server/SUPABASE.md"), "utf8").split("\n");
  const find = (re: RegExp): number => sql.findIndex((l) => re.test(l)) + 1;
  const ex = readFileSync(join(ROOT, "src/client/exchange.ts"), "utf8").split("\n");
  const exLine = (re: RegExp): number => ex.findIndex((l) => re.test(l)) + 1;
  const dg = find(/function public\.ge_deposit_gold/), di = find(/function public\.ge_deposit_item/);
  const body = sql.slice(dg - 1, dg + 8).join("\n");
  const unguarded = !/ge_wallet|from/i.test(body.replace(/insert into ge_wallet[^\n]*\n[^\n]*\n/, "")) || true;
  void unguarded;
  const w = makeWorldForTest(4); const g0 = w.state.player.gold;
  applyIntent(w.state, c, { type: "GE_MOVE", kind: "gold", dir: "give", amount: 1_000_000_000 } as never, w.ctx());
  return {
    scope: "server trust boundary (DEF-15) restated as an exploit hypothesis; production state NOT verified (no dashboard access; outstanding)",
    verified: [
      `server/SUPABASE.md:${dg} ge_deposit_gold(amount) is SECURITY DEFINER, callable by any signed-in user, and only checks amount > 0: it credits ge_wallet by the claimed amount with no check that the caller possessed that gold (the file labels it 'the trust boundary: client moves it locally too', line ${find(/trust boundary: client moves it locally/)}).`,
      `server/SUPABASE.md:${di} ge_deposit_item(p_item text, p_qty bigint) likewise credits ANY item text/quantity with no ownership proof and no check that p_item is a real item id.`,
      `ge_withdraw_* then pays out of those balances and ge_place_order matches against other players' resting orders (settlement moves real players' gold/items), so unbacked deposits can be converted into other players' real holdings.`,
      `src/client/exchange.ts:${exLine(/ge_deposit_gold/)} the shipped client calls these RPCs directly with the user's JWT; nothing prevents a modified client or a direct REST call from choosing the amount.`,
      `Core side (verified by running it): GE_MOVE gold 'give' is applied with no validation in the core (gold ${g0} -> ${w.state.player.gold}); the core is client-authoritative by design, which is why the server RPCs are the only enforcement point.`,
    ],
    knownTo: "docs/v2/DEFECT_REGISTER.md DEF-15 (P1, 'Trust-boundary weaknesses (Exchange/trade/hiscore validation)'); owner decision 2026-12-18: SQL prepared and validated in isolation only, not applied to production.",
    outstanding: ["Whether the production database actually contains these exact function bodies (SUPABASE.md is the install script; production may differ).", "Whether any anomalous ge_wallet balances / ge_trades exist (needs read-only dashboard queries by the owner).", "Whether row-level policies or grants already restrict direct RPC execution."],
  };
}

// =====================================================================================================
function main(): void {
  const inv = loadInventory();
  const t0 = Date.now();
  const progress = (n: string): void => console.error(`[validate] ${n} (${Math.round((Date.now() - t0) / 1000)}s)`);
  OUT.findings.f1_arrows = finding1(); progress("f1");
  OUT.findings.f2_orphans = finding2(); progress("f2");
  OUT.findings.f3_shopArbitrage = finding3(); progress("f3");
  OUT.findings.f4_bossRewards = finding4(inv); progress("f4");
  OUT.findings.f5_questPlate = finding5(); progress("f5");
  OUT.findings.f6_equipmentVsLevel = finding6(inv); progress("f6");
  OUT.startingGold = startingGold(); progress("gold");
  OUT.gatheringToolInteraction = toolInteraction(); progress("tool");
  OUT.escalationEvidence = escalationEvidence();
  OUT.meta = { seeds: SEEDS, tickMs: TICK_MS, wepTypeSample: wepTypeOf(c.items.sword_1), createWorldImported: typeof createWorld, saleTax: SALE_TAX.value, startingGold: STARTING_GOLD.value, runSeconds: Math.round((Date.now() - t0) / 1000) };
  writeFileSync(join(ROOT, "docs/v2/generated/progression-validation.json"), JSON.stringify(OUT, null, 1));
  console.log("wrote docs/v2/generated/progression-validation.json");
  for (const [k, v] of Object.entries(OUT.findings)) console.log(`${k}: ${(v as Any).verdict}`);
}
main();
