/**
 * tools/lab-region-export.ts — exports a window of the REAL Varath map (tiles, resource nodes, NPCs, monsters, landmarks, buildings)
 * to src/lab/region-varath.json so the visual lab can draw the actual starting region without importing game code.
 * Read-only against content; deterministic; rerun after content changes:  npx tsx tools/lab-region-export.ts
 */
import { writeFileSync } from "node:fs";
import { map, BUILDINGS } from "../src/content/map.ts";
import { objects, playerSpawn } from "../src/content/spawns.ts";

const X0 = 142, Y0 = 152, W = 57, H = 39;
const ch: Record<string, string> = { grass: "g", moss: "m", dirt: "d", path: "p", stone: "s", water: "w", wall: "#", sand: "a" };
const rows: string[] = [];
for (let y = Y0; y < Y0 + H; y++) { let r = ""; for (let x = X0; x < X0 + W; x++) r += ch[map.tiles[y * map.width + x]!] ?? "g"; rows.push(r); }
const KEEP = new Set(["tree", "rock", "npc", "monster", "shrine", "furnace", "bank", "signpost", "agility_obstacle", "relic", "fishing_spot", "reeds", "anvil", "lamppost", "waystone", "bone_cairn", "forage_spot"]);
const objs = objects.filter((o) => o.x >= X0 && o.x < X0 + W && o.y >= Y0 && o.y < Y0 + H && KEEP.has(o.kind))
  .map((o) => ({ k: o.kind, x: o.x - X0, y: o.y - Y0, name: o.name, res: o.resource ?? "", mon: o.monster ?? "" }));
const blds = BUILDINGS.filter((b) => b.x0 >= X0 && b.x1 < X0 + W && b.y0 >= Y0 && b.y1 < Y0 + H)
  .map((b) => ({ x0: b.x0 - X0, y0: b.y0 - Y0, x1: b.x1 - X0, y1: b.y1 - Y0, roof: b.roof, door: b.door ? { x: b.door.x - X0, y: b.door.y - Y0 } : null, palette: b.palette ?? "" }));
const out = { source: "src/content/map.ts + spawns.ts (read-only export)", origin: { x: X0, y: Y0 }, w: W, h: H, spawn: { x: playerSpawn.x - X0, y: playerSpawn.y - Y0 }, rows, objs, blds };
writeFileSync(new URL("../src/lab/region-varath.json", import.meta.url), JSON.stringify(out));
const c: Record<string, number> = {}; for (const o of objs) c[o.k] = (c[o.k] ?? 0) + 1;
console.log("exported", W, "x", H, JSON.stringify(c), blds.length, "buildings");
console.log(objs.filter((o) => ["npc", "shrine", "furnace", "bank", "relic", "agility_obstacle", "waystone", "lamppost", "bone_cairn"].includes(o.k)).map((o) => `${o.k}:${o.name}@${o.x},${o.y}`).join(" | "));
console.log([...new Set(objs.filter((o) => o.k === "tree" || o.k === "rock").map((o) => o.k + ":" + o.res))].join(" "));
console.log(JSON.stringify(blds));
