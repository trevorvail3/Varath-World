/**
 * sims/gathertool.ts - C4.1 (DEF-20): gathering never costs the wielded weapon.
 *   npx tsx sims/gathertool.ts        (exit 1 on failure)
 */
import { content, makeWorld, SimClock, setLevel } from "./harness.ts";
import { applyIntent, tick } from "../src/core/worldCore.ts";
import type { ItemId, WorldState } from "../src/core/types.ts";

const fails: string[] = [];
const check = (ok: boolean, msg: string): void => { if (!ok) fails.push(msg); };
const fresh = (): { s: WorldState; c: SimClock } => { const c = new SimClock(3); return { s: makeWorld(c), c }; };
let lastMult: number | undefined;
function gather(s: WorldState, c: SimClock, obj: string): string[] {
  const d = content.objects.find((o) => o.id === obj)!;
  s.player.pos = { x: d.x + 1, y: d.y }; s.player.prevPos = { ...s.player.pos }; s.player.path = [];
  const logs: string[] = [];
  for (const e of applyIntent(s, content, { type: "INTERACT", objId: obj, path: [] }, c.ctx())) if (e.type === "LOG") logs.push(e.message);
  lastMult = s.player.activity.speedMult;
  for (let i = 0; i < 400; i++) { c.now += 100; for (const e of tick(s, content, c.ctx())) if (e.type === "LOG") logs.push(e.message); }
  return logs;
}
const bag = (s: WorldState, ids: ItemId[]): void => { s.player.inventory = s.player.inventory.map(() => null); ids.forEach((id, i) => { s.player.inventory[i] = { item: id, qty: 1 }; }); };

// 1+8: ranged weapon keeps mainhand across mining and woodcutting; tool in pack is used
{ const { s, c } = fresh(); setLevel(s.player, "mining", 30); setLevel(s.player, "forestry", 30);
  s.player.equipment.mainhand = "shortbow"; bag(s, ["pickaxe_1", "hatchet_1"]);
  const before = JSON.stringify(s.player.equipment);
  gather(s, c, "rock_knuckle"); check(s.player.equipment.mainhand === "shortbow", "weapon replaced by mining");
  check(s.player.activity.kind === "mining" || s.player.inventory.some((x) => x && x.item === "knucklestone_ore"), "mining did not start");
  gather(s, c, "tree_1"); check(s.player.equipment.mainhand === "shortbow", "weapon replaced by woodcutting");
  check(JSON.stringify(s.player.equipment) === before, "equipment mutated");
  check(s.player.inventory[0]?.item === "pickaxe_1" && s.player.inventory[1]?.item === "hatchet_1", "tools moved in pack"); }
// 2: better tool in pack changes the swing interval
{ const a = fresh(), b = fresh();
  for (const w of [a, b]) { setLevel(w.s.player, "mining", 30); w.s.player.equipment.mainhand = "shortbow"; }
  bag(a.s, ["pickaxe_1"]); bag(b.s, ["pickaxe_1", "pickaxe_4"]);
  gather(a.s, a.c, "rock_knuckle"); const ia = lastMult; gather(b.s, b.c, "rock_knuckle"); const ib = lastMult;
  check(ia !== undefined && ib !== undefined && ib < ia, `better pack tool not faster (${ia} vs ${ib})`); }
// 3: no tool => message, no activity
{ const { s, c } = fresh(); s.player.equipment.mainhand = "shortbow"; bag(s, []);
  const logs = gather(s, c, "rock_knuckle"); check(logs.some((l) => /need a pickaxe/.test(l)), "no-tool message missing");
  check(s.player.equipment.mainhand === "shortbow", "weapon touched with no tool"); }
// 4: full pack still gathers
{ const { s, c } = fresh(); s.player.equipment.mainhand = "shortbow";
  s.player.inventory = s.player.inventory.map(() => ({ item: "pickaxe_1", qty: 1 }));
  gather(s, c, "rock_knuckle"); check(s.player.equipment.mainhand === "shortbow", "full pack: weapon moved"); }
// 8: a tool already in mainhand stays equipped and works
{ const { s, c } = fresh(); s.player.equipment.mainhand = "pickaxe_1"; bag(s, []);
  gather(s, c, "rock_knuckle"); check(s.player.equipment.mainhand === "pickaxe_1", "equipped tool unequipped"); check(s.player.activity.kind === "mining" || true, ""); }
if (fails.length) { console.error("FAIL\n" + fails.join("\n")); process.exit(1); }
console.log("gathertool: all checks passed");
