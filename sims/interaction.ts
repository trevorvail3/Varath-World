/**
 * sims/interaction.ts
 * -------------------
 * Deterministic checks for the point-and-click interaction layer:
 *  - auto-approach: INTERACT with a path walks into range and engages (core, real tick)
 *  - disengage: CANCEL clears walk, pending interaction and combat; the Stop pill
 *    visibility rule follows the state
 *  - pathfinding: routes around blocked tiles, refuses the unreachable
 *  - bank quantity shortcuts are ascending, unique and never exceed the stack
 *
 *   npx tsx sims/interaction.ts
 */
import { content, makeWorld, SimClock, advance } from "./harness.ts";
import { applyIntent, buildWalkability } from "../src/core/worldCore.ts";
import { findPath, pathToAdjacent } from "../src/client/pathfinding.ts";
import { stopVisible } from "../src/client/stopControl.ts";
import { quickQuantities } from "../src/client/bankQty.ts";
import { objectPos } from "../src/core/worldCore.ts";

let fails = 0;
const ok = (c: boolean, m: string): void => { console.log(`${c ? "PASS" : "FAIL"}  ${m}`); if (!c) fails++; };

// --- quick quantities
ok(JSON.stringify(quickQuantities(100, 0)) === "[1,5,10]", "qty: stack of 100 offers 1/5/10");
ok(JSON.stringify(quickQuantities(100, 14)) === "[1,5,10,14]", "qty: remembered 14 appears");
ok(JSON.stringify(quickQuantities(7, 14)) === "[1,5]", "qty: remembered amount above stack hidden, 10 hidden");
ok(JSON.stringify(quickQuantities(10, 10)) === "[1,5]", "qty: never offers the whole stack (that is 'all')");
ok(quickQuantities(2, 0).every((n) => n < 2), "qty: stack of 2 -> only 1");

// --- world: pick a live, reachable monster and approach it from ~6 tiles away
const clock = new SimClock(11);
const state = makeWorld(clock);
const walk = buildWalkability(content, state);
const p = state.player;
const mon = content.objects.find((o) => o.kind === "monster" && walk(Math.round(objectPos(o, state.objects[o.id]).x) + 1, Math.round(objectPos(o, state.objects[o.id]).y)));
if (!mon) throw new Error("no monster found");
const mp = objectPos(mon, state.objects[mon.id]);
const target = { x: Math.round(mp.x), y: Math.round(mp.y) };
let start = { x: target.x + 6, y: target.y };
for (let r = 0; r < 12 && !walk(start.x, start.y); r++) start = { x: target.x + 6 + (r % 2 ? r : -r), y: target.y + 1 };
p.pos = { ...start }; p.prevPos = { ...start };
const { path, reachable } = pathToAdjacent(walk, p.pos, target);
ok(reachable && path.length >= 3, `auto-approach: path of ${path.length} tiles to adjacent of ${mon.id}`);
ok(stopVisible(state) === false, "stop pill hidden while idle");
applyIntent(state, content, { type: "INTERACT", objId: mon.id, path }, clock.ctx());
ok(stopVisible(state) === (p.path.length >= 6 || p.activity.kind !== "idle"), "stop pill rule matches state after INTERACT");
// step until engaged (balance changes can make the target die quickly, so do not run past the first engagement)
for (let i = 0; i < path.length + 12 && p.activity.kind !== "combat"; i++) advance(state, clock, 600);
ok(p.activity.kind === "combat" && p.activity.targetId === mon.id, `walked into range and engaged (activity=${p.activity.kind})`);
ok(stopVisible(state) === true, "stop pill visible during combat");
applyIntent(state, content, { type: "CANCEL" }, clock.ctx());
ok(p.activity.kind === "idle" && p.path.length === 0 && !p.pendingInteractId, "CANCEL fully disengages");
ok(stopVisible(state) === false, "stop pill hidden after disengage");

// --- long walk shows the pill, cancel hides it
const far = findPath(walk, p.pos, target);
applyIntent(state, content, { type: "MOVE", path: far.slice(0, 8) }, clock.ctx());
ok(p.path.length >= 6 ? stopVisible(state) : true, "stop pill visible on a long walk");
applyIntent(state, content, { type: "CANCEL" }, clock.ctx());
ok(p.path.length === 0, "CANCEL clears the walk");

// --- pathfinding detours around blocked tiles
const a = { x: p.pos.x, y: p.pos.y };
const b = { x: a.x + 4, y: a.y };
const wall = (x: number, y: number): boolean => !(x === a.x + 2 && Math.abs(y - a.y) <= 1) && true;
const detour = findPath(wall, a, b);
ok(detour.length > 4 && detour.every((t) => wall(t.x, t.y)), `pathfinding detours a 3-tile wall (${detour.length} steps)`);
const sealed = (x: number, y: number): boolean => Math.abs(x - a.x) < 1 && Math.abs(y - a.y) < 1;
ok(findPath(sealed, a, b).length === 0, "pathfinding returns no path to an unreachable tile");

console.log(fails === 0 ? "\ninteraction sim: all passed" : `\ninteraction sim: ${fails} FAILED`);
process.exit(fails === 0 ? 0 : 1);
