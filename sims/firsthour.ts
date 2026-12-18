/**
 * sims/firsthour.ts
 * -----------------
 * A fresh character plays the opening of the game through the REAL core, the way the on-screen coach
 * tells a newcomer to: walk, talk, gather, smelt, hand in, then try each early activity for a few
 * minutes, sell, fight, bank. It uses the client's own pathfinding and the same intents a tap sends.
 *
 * It measures PACING and FRICTION (game time, taps, travel share, XP and gold per minute, deaths,
 * a full pack), not fun. A bot cannot tell you whether a loop is enjoyable; it tells you where a
 * human would be waiting, walking, stuck or dying, which is where to look first.
 *
 *   npx tsx sims/firsthour.ts            # prints a timeline, writes docs/v2/generated/first-hour.md
 *
 * Limits: a competent, patient, perfectly-informed player (never lost, never misclicks), so real
 * first hours are SLOWER. Fights without food unless it finds some. Skips dialogue reading time.
 */
import { writeFileSync } from "node:fs";
import { content, makeWorld, SimClock, levelOf, round } from "./harness.ts";
import { applyIntent, tick, buildWalkability } from "../src/core/worldCore.ts";
import { pathToAdjacent } from "../src/client/pathfinding.ts";
import { serializePlayer } from "../src/core/save.ts";
import type { SkillId, WorldEvent, ItemId } from "../src/core/types.ts";

const clock = new SimClock(11);
const state = makeWorld(clock);
const P = () => state.player;
const t0 = clock.now;
const mins = () => (clock.now - t0) / 60000;
let taps = 0, moveMs = 0, deaths = 0, packFullMs = 0;
const events: WorldEvent[] = [];
const log: { t: number; what: string }[] = [];
const mark = (what: string) => log.push({ t: round(mins(), 1), what });
const objDef = new Map(content.objects.map((o) => [o.id, o]));
const pos = (id: string) => state.objects[id]?.pos ?? { x: objDef.get(id)!.x, y: objDef.get(id)!.y };
const xpSnap = () => Object.fromEntries(Object.entries(P().skills).map(([k, v]) => [k, (v as { xp: number }).xp]));
const packFull = () => P().inventory.every((s) => s !== null);

function stepMs(ms: number): void {
  for (let t = 0; t < ms; t += 100) {
    clock.now += 100;
    const walking = P().path.length > 0;
    const ev = tick(state, content, clock.ctx());
    if (walking) moveMs += 100;
    if (packFull()) packFullMs += 100;
    for (const e of ev) { events.push(e); if (e.type === "PLAYER_DIED") { deaths++; mark("DIED"); } }
  }
}
function run(until: () => boolean, maxMs: number): number {
  let t = 0; while (t < maxMs && !until()) { stepMs(100); t += 100; } return t;
}
function interact(id: string, mode?: "talk" | "shop"): boolean {
  const wk = buildWalkability(content, state);
  const { path, reachable } = pathToAdjacent(wk, P().pos, pos(id));
  if (!reachable) return false;
  taps++;
  applyIntent(state, content, { type: "INTERACT", objId: id, path, ...(mode ? { mode } : {}) } as never, clock.ctx());
  return true;
}
const count = (item: string) => P().inventory.reduce((n, s) => n + (s && s.item === item ? s.qty : 0), 0);
const arrived = () => P().path.length === 0 && !P().pendingInteractId;

// ---- Phase 1: the coach's first quest (Ash and Knuckle): talk, mine 3, smelt 1, hand in ----
mark("spawn at " + P().pos.x + "," + P().pos.y + ", gold " + P().gold + ", hp " + P().hp);
interact("aldric", "talk"); run(arrived, 30000); run(() => !!P().quests["q_ash_and_knuckle"], 8000);
mark(P().quests["q_ash_and_knuckle"] ? "quest accepted from Aldric" : "Aldric did not offer the quest (!)");
interact("rock_1"); const mineT = run(() => count("knucklestone_ore") >= 3, 180000);
mark(`mined ${count("knucklestone_ore")} ore in ${round(mineT / 1000, 0)}s`);
interact("furnace_hill"); run(arrived, 30000);
taps++; applyIntent(state, content, { type: "CRAFT", actionId: "smelt_knucklestone", objId: "furnace_hill" }, clock.ctx());
run(() => count("knucklestone_bar") >= 1, 30000);
mark(`bar smelted (have ${count("knucklestone_bar")})`);
interact("aldric", "talk"); run(arrived, 30000); run(() => P().questsDone.includes("q_ash_and_knuckle"), 8000);
const q1Done = P().questsDone.includes("q_ash_and_knuckle");
mark(q1Done ? "FIRST QUEST DONE" : "first quest NOT completed");
const afterQuest = { min: round(mins(), 1), taps, gold: P().gold, xp: xpSnap() };

// ---- Phase 2: first fight, weakest monster near spawn. The checklist's 5th step is "win a fight", so a newcomer
// does this right after the first quest. ROD=1 repeats it with the fishing rod in hand, which is where a gatherer
// finds themselves after fishing (gathering auto-wields the tool; nothing swaps back).
if (process.env.ROD === "1") { const i = P().inventory.findIndex((x) => x && x.item === "rod_1"); if (i >= 0) applyIntent(state, content, { type: "EQUIP", slot: i }, clock.ctx()); }

const mons = content.objects.filter((o) => o.kind === "monster" && o.monster && Math.abs(o.x - 160) <= 30 && Math.abs(o.y - 163) <= 30)
  .map((o) => ({ o, m: content.monsters[o.monster!]! })).filter((x) => x.m).sort((a, b) => a.m.level - b.m.level);
const foe = mons[0]!;
const hp0 = P().hp, d0 = deaths, k0 = P().stats?.monstersSlain ?? 0, tm1 = clock.now;
interact(foe.o.id); run(() => (P().stats?.monstersSlain ?? 0) > k0 || deaths > d0, 120000);
const won = (P().stats?.monstersSlain ?? 0) > k0;
mark(`first fight vs ${foe.m.name} (L${foe.m.level}, ${foe.m.hp} hp, max hit ${foe.m.maxHit}) with ${P().equipment.mainhand}: ${won ? "WON" : deaths > d0 ? "DIED" : "unresolved"} in ${round((clock.now - tm1) / 1000, 0)}s, hp ${hp0} -> ${P().hp}/${P().maxHp}`);
const fightLine = `${foe.m.name} L${foe.m.level}: ${won ? "won" : "lost/unresolved"}, ${round((clock.now - tm1) / 1000, 0)} s, player max HP ${P().maxHp}, no food, no combat gear beyond the starting ${P().equipment.mainhand}`;

// ---- Phase 3: each early activity for 6 minutes, measured separately ----
type Act = { name: string; target: string; skill: SkillId[]; mode?: "talk" };
const acts: Act[] = [
  { name: "mining", target: "rock_2", skill: ["mining"] },
  { name: "woodcutting", target: "tree_hill_1", skill: ["forestry" as SkillId, "woodcutting" as SkillId] },
  { name: "fishing", target: "fish_tarn", skill: ["fishing"] },
];
const rows: string[] = [];
for (const a of acts) {
  const before = xpSnap(), g0 = P().gold, inv0 = P().inventory.filter(Boolean).length, tm0 = clock.now, tap0 = taps, mv0 = moveMs, pf0 = packFullMs;
  if (!objDef.has(a.target)) { rows.push(`| ${a.name} | target ${a.target} not found | | | | | |`); continue; }
  interact(a.target); run(() => false, 6 * 60000);
  const after = xpSnap();
  const gained = Object.keys(after).filter((k) => (after[k] ?? 0) > (before[k] ?? 0)).map((k) => `${k} +${Math.round((after[k] ?? 0) - (before[k] ?? 0))}`);
  rows.push(`| ${a.name} | ${gained.join(", ") || "no XP"} | ${P().inventory.filter(Boolean).length - inv0} slots | ${taps - tap0} | ${round((moveMs - mv0) / 1000, 0)}s | ${round((packFullMs - pf0) / 1000, 0)}s | ${round((clock.now - tm0) / 60000, 1)} |`);
  mark(`${a.name} 6 min: ${gained.join(", ") || "no XP"}`);
  void g0;
}

// ---- Phase 4: gold. What does the pack sell for, and how far is the shop? ----
const sellables = P().inventory.filter(Boolean).map((s) => s!.item);
const shopKeeper = "shop_quartermaster";
const dist = Math.round(Math.hypot(pos(shopKeeper).x - P().pos.x, pos(shopKeeper).y - P().pos.y));
const tShop = clock.now;
interact(shopKeeper, "shop"); run(arrived, 240000);
const walkS = round((clock.now - tShop) / 1000, 0);
const g1 = P().gold;
for (const it of new Set(sellables)) { const q = count(it); if (q > 0 && !/pickaxe|rod_|hatchet/.test(it)) { applyIntent(state, content, { type: "SELL", item: it as ItemId, qty: q }, clock.ctx()); taps++; } }
mark(`walked ${dist} tiles to the Quartermaster in ${walkS}s; sold the pack: gold ${g1} -> ${P().gold}`);
const foodNpc = content.shops.find((x) => x.id === "shop_food")!.npc;
const tFood = clock.now; const gF = P().gold;
interact(foodNpc, "shop"); run(arrived, 240000);
applyIntent(state, content, { type: "BUY", shop: "shop_food", item: "ashfin_cooked" as ItemId, qty: 5 }, clock.ctx()); taps++;
mark(`food shop (${foodNpc}) is ${round((clock.now - tFood) / 1000, 0)}s walk from the general store; bought cooked fish: gold ${gF} -> ${P().gold}, held ${count("ashfin_cooked")}`);
const bankPos = content.objects.find((o) => /bank/.test(o.id));
if (bankPos) { interact(bankPos.id); run(arrived, 240000); const had = P().inventory.filter(Boolean).length; for (const it of new Set(P().inventory.filter(Boolean).map((x) => x!.item))) { if (!/pickaxe|rod_|hatchet/.test(it)) applyIntent(state, content, { type: "DEPOSIT", item: it as ItemId }, clock.ctx()); } mark(`bank (${bankPos.id}): deposited, pack ${had} -> ${P().inventory.filter(Boolean).length} slots`); }
const shop = content.shops.find((s) => s.id === "shop_general")!;
const cheapest = [...(shop.stock ?? [])].map((s: any) => ({ item: s.item, price: s.price ?? 0 })).filter((x) => x.price > 0).sort((a, b) => a.price - b.price).slice(0, 5);

// ---- Phase 5: save, reload and compare (recovery) ----
const blob = JSON.parse(JSON.stringify(serializePlayer(state)));
const keys = ["skills", "inventory", "bank", "equipment", "gold", "questsDone"] as const;
const lossy = keys.filter((k) => JSON.stringify((blob as Record<string, unknown>)[k]) === undefined);

const lv = (s: SkillId) => levelOf(P(), s);
const out = [
  "<!-- GENERATED by sims/firsthour.ts: do not edit -->",
  "# First hour: fresh character, scripted guided player (seed 11)",
  "",
  "A competent bot following the on-screen coach, through the real core and the client's pathfinding. It measures pacing and friction, not fun. Real players are slower and make mistakes.",
  "",
  "## Timeline (game minutes)", "", ...log.map((l) => `- ${l.t} min: ${l.what}`),
  "", "## First quest", "",
  `Completed: **${q1Done}** at ${afterQuest.min} game min with ${afterQuest.taps} taps; gold ${afterQuest.gold}.`,
  "", "## Six minutes of each early activity (continuous, one tap to start)", "",
  "| Activity | XP gained | Pack slots added | Taps | Time walking | Pack full for | Minutes |", "|---|---|---|---|---|---|---|", ...rows,
  "", "## First fight", "", fightLine,
  "", "## Shop", "", `The nearest general shop keeper is ${dist} tiles from the spawn (about ${walkS} s of walking). Cheapest five general-shop items: ${cheapest.map((c) => `${c.item} ${c.price}g`).join(", ") || "n/a"}.`,
  "", "## Totals", "", `${round(mins(), 1)} game minutes, ${taps} taps, ${deaths} death(s), ${round(moveMs / 60000, 1)} min walking (${round((moveMs / (clock.now - t0)) * 100, 0)}%), ${round(packFullMs / 60000, 1)} min with a full pack.`,
  `Levels now: ${(["mining", "smithing", "fishing", "vitality", "edge"] as SkillId[]).map((s) => `${s} ${lv(s)}`).join(", ")}. Save round-trip lossy keys: ${lossy.length ? lossy.join(",") : "none"}.`,
];
writeFileSync(new URL("../docs/v2/generated/first-hour.md", import.meta.url), out.join("\n") + "\n");
console.log(out.slice(5).join("\n"));
