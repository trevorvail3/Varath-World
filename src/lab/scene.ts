/** The shared scenario: one composed 44x30 map used by every style. Pure data + deterministic generation. */
import type { BuildingKind, CharSpec, CreatureKind, PropKind, TerrainKind } from "./types.ts";
import { PROP_SHAPES, BUILDING_SHAPES } from "./types.ts";
import { rng } from "./kit.ts";

export const W = 44, H = 30;
export interface PropInst { kind: PropKind; x: number; y: number; v: number } // x,y = footprint top-left tile
export interface BuildingInst { kind: BuildingKind; x: number; y: number }
export interface NpcInst { id: string; name: string; x: number; y: number; spec: CharSpec; dir: "d" | "u" | "l" | "r"; line: string }
export interface EnemyInst { id: string; name: string; x: number; y: number; hp: number; max: number; kind: "footpad" | CreatureKind; spec?: CharSpec; aggro: number }

const spec = (o: Partial<CharSpec>): CharSpec => ({ sex: "m", skin: 1, hair: 1, hairStyle: 0, outfit: "civil", weapon: "none", shield: false, role: "villager", accent: 0, ...o });
export const PLAYER_START = { x: 17, y: 13 };

export function buildScene(): { terrain: TerrainKind[][]; props: PropInst[]; buildings: BuildingInst[]; npcs: NpcInst[]; enemies: EnemyInst[]; blocked: boolean[][]; names: Record<string, string> } {
  const T: TerrainKind[][] = Array.from({ length: H }, () => Array.from({ length: W }, () => "grass" as TerrainKind));
  const set = (x: number, y: number, k: TerrainKind): void => { if (x >= 0 && y >= 0 && x < W && y < H) T[y]![x] = k; };
  const fill = (x0: number, y0: number, w: number, h: number, k: TerrainKind): void => { for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) set(x, y, k); };
  const R = rng(20261218);

  // Forest belt east, dark floor
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const edge = 30 + Math.round(Math.sin(y * 0.7) * 1.5 + Math.sin(y * 0.23) * 2); if (x >= edge) set(x, y, "forest"); }
  // Pond south-west with sandy shore + planks dock
  for (let y = 19; y < 28; y++) for (let x = 3; x < 14; x++) { const dx = (x - 8.5) / 5.2, dy = (y - 23.5) / 4.2; const d = dx * dx + dy * dy; if (d < 1.35) set(x, y, d < 0.95 ? "water" : "sand"); }
  fill(9, 19, 1, 3, "planks"); fill(10, 20, 1, 1, "planks");
  // Village plaza (cobble) + building yards
  fill(12, 9, 14, 9, "dirt"); fill(14, 10, 10, 7, "cobble");
  // Main road: plaza south -> forest, and a lane to the ruin in the north-east
  fill(18, 17, 3, 7, "dirt"); fill(18, 24, 14, 2, "dirt"); fill(30, 20, 2, 6, "dirt");
  fill(25, 12, 10, 2, "dirt"); fill(33, 5, 2, 8, "dirt");
  // Farm field south-west of village
  fill(15, 20, 1, 1, "grass"); fill(22, 19, 5, 4, "field");
  // Ruin court (north-east, in the forest clearing)
  fill(33, 2, 9, 7, "flag");
  // Combat clearing (south-east, forest floor opened to dirt)
  fill(34, 18, 8, 7, "dirt");

  const props: PropInst[] = []; const buildings: BuildingInst[] = [];
  const P = (kind: PropKind, x: number, y: number, v = 0): void => { props.push({ kind, x, y, v: v || Math.floor(R() * 4) }); };
  const B = (kind: BuildingKind, x: number, y: number): void => { buildings.push({ kind, x, y }); };

  // Settlement: shop (north-centre), smithy (north-west), cookhouse (north-east of plaza), house & inn
  B("shop", 16, 4); B("smithy", 9, 5); B("cookhouse", 23, 5); B("house", 3, 8); B("inn", 4, 13);
  // plaza furniture
  P("well", 19, 11); P("stall_food", 14, 14); P("stall_goods", 22, 14); P("lamp_post", 14, 10); P("lamp_post", 24, 10); P("lamp_post", 14, 17); P("lamp_post", 24, 17);
  P("crate", 22, 16); P("barrel", 23, 16); P("sack", 15, 16); P("sign", 17, 9); P("bench", 20, 16); P("banner", 13, 9); P("banner", 25, 9);
  // smithy yard
  P("anvil", 12, 8); P("forge", 7, 8); P("barrel", 13, 7); P("crate", 6, 9);
  // cookhouse yard
  P("cookfire", 24, 9); P("barrel", 27, 8); P("hay", 28, 9);
  // fences: farm + village edge
  for (let x = 21; x <= 27; x++) { P("fence", x, 18); }
  for (let y = 19; y <= 22; y++) { P("fence", 21, y); P("fence", 27, y); }
  for (let x = 21; x <= 27; x++) { if (x !== 24) P("fence", x, 23); else P("gate", x, 23); }
  P("hay", 28, 21); P("cart", 28, 18);
  // pond dressing
  P("reeds", 4, 20, 1); P("reeds", 12, 22, 2); P("reeds", 6, 26, 1); P("fishing_spot", 7, 22); P("log", 14, 25); P("rock", 2, 22); P("rock", 14, 20);
  // grass dressing everywhere (non-blocking decals first so they sit under)
  for (let i = 0; i < 260; i++) { const x = Math.floor(R() * W), y = Math.floor(R() * H); const t = T[y]![x]; if (t === "grass") P(R() < 0.55 ? "tuft" : R() < 0.5 ? "flowers" : "pebbles", x, y); else if (t === "forest") P(R() < 0.6 ? "mushrooms" : "tuft", x, y); }
  // bushes + trees scattered on grass near village, dense in forest belt
  for (let i = 0; i < 26; i++) { const x = Math.floor(R() * 30), y = Math.floor(R() * H); if (T[y]![x] === "grass") P(R() < 0.3 ? "bush_berry" : "bush", x, y); }
  const forestEdge = (y: number): number => 30 + Math.round(Math.sin(y * 0.7) * 1.5 + Math.sin(y * 0.23) * 2);
  for (let y = 0; y < H; y += 1) for (let x = forestEdge(y) - 1; x < W; x += 2) {
    if (T[y]![x] === "dirt" || T[y]![x] === "flag") continue; if (R() < 0.55) P(R() < 0.55 ? "tree_pine" : R() < 0.85 ? "tree_oak" : "tree_dead", x + (R() < 0.4 ? 1 : 0), y);
  }
  // a few trees in the meadow for composition
  for (const [x, y] of [[2, 3], [6, 2], [11, 1], [1, 15], [8, 17], [28, 2], [29, 14], [27, 27]] as [number, number][]) P("tree_oak", x, y);
  P("stump", 27, 14); P("log", 11, 15);
  // resource nodes: ore beside the road, trees marked by woodcutting grove
  P("ore_node", 28, 16); P("ore_node", 29, 17); P("rock", 30, 16); P("ore_node", 6, 2);
  // Ruin court
  B("ruin_hall", 35, 2); P("pillar", 33, 7); P("pillar_broken", 40, 8); P("pillar", 41, 4); P("wall_ruin", 34, 9); P("statue", 38, 7); P("arch", 36, 9); P("gravestone", 41, 7); P("torch", 34, 3); P("torch", 40, 3);
  // Combat clearing dressing
  P("campfire", 38, 21); P("log", 36, 23); P("gravestone", 41, 19, 2); P("crate", 35, 19); P("tree_dead", 40, 24);
  // road signage
  P("sign", 20, 24); P("lamp_post", 17, 22); P("torch", 31, 19); P("torch", 31, 25);

  const names: Record<string, string> = { shop: "Hespa's General Store", smithy: "Ironvale Smithy", cookhouse: "Brenna's Cookhouse", house: "Cottage", inn: "The Kettle & Anvil", ruin_hall: "The Fallen Hall" };
  const npcs: NpcInst[] = [
    { id: "merchant", name: "Hespa, Quartermaster", x: 18, y: 8, dir: "d", spec: spec({ sex: "f", role: "merchant", outfit: "civil", skin: 2, hair: 3, hairStyle: 2, accent: 2 }), line: "Tools, seeds and sundries. Sell me your odds and ends, too." },
    { id: "smith", name: "Aldric the Smith", x: 11, y: 9, dir: "r", spec: spec({ sex: "m", role: "smith", outfit: "civil", weapon: "none", skin: 3, hair: 0, hairStyle: 1, accent: 4 }), line: "Knucklestone takes a patient hand. Bring me bars and I'll show you." },
    { id: "guard", name: "Gate Guard", x: 18, y: 23, dir: "d", spec: spec({ sex: "m", role: "guard", outfit: "heavy", weapon: "sword", shield: true, skin: 1, hair: 4, hairStyle: 0, accent: 1 }), line: "Keep to the road. Footpads work the Gallows Oak after dark." },
    { id: "cook", name: "Brenna", x: 26, y: 8, dir: "l", spec: spec({ sex: "f", role: "cook", outfit: "civil", skin: 0, hair: 5, hairStyle: 3, accent: 5 }), line: "Cooked fish is ten coins. Don't fight hungry." },
    { id: "villager", name: "Old Wick", x: 16, y: 15, dir: "l", spec: spec({ sex: "m", role: "villager", outfit: "robe", skin: 2, hair: 7, hairStyle: 1, accent: 3 }), line: "An old man waves from the clearing. He has work for you." },
  ];
  const enemies: EnemyInst[] = [
    { id: "footpad1", name: "Footpad", kind: "footpad", x: 37, y: 20, hp: 12, max: 12, aggro: 0, spec: spec({ sex: "m", role: "footpad", outfit: "light", weapon: "sword", skin: 2, hair: 0, hairStyle: 0, accent: 3 }) },
    { id: "hound1", name: "Moor Hound", kind: "hound", x: 39, y: 22, hp: 10, max: 10, aggro: 0 },
    { id: "golem1", name: "Stone Golem", kind: "golem", x: 38, y: 6, hp: 30, max: 30, aggro: 0 },
  ];

  // Walkability
  const blocked: boolean[][] = Array.from({ length: H }, (_, y) => Array.from({ length: W }, (_, x) => T[y]![x] === "water"));
  for (const p of props) { const s = PROP_SHAPES[p.kind]; if (!s.blocks) continue; for (let j = 0; j < s.h; j++) for (let i = 0; i < s.w; i++) { const bx = p.x + i, by = p.y + j; if (bx >= 0 && by >= 0 && bx < W && by < H) blocked[by]![bx] = true; } }
  for (const b of buildings) { const s = BUILDING_SHAPES[b.kind]; for (let j = 0; j < s.h; j++) for (let i = 0; i < s.w; i++) { if (j === s.h - 1 && i === s.door) continue; blocked[b.y + j]![b.x + i] = true; } }
  // keep the key walkways clear
  const clear = (x0: number, y0: number, w: number, h: number): void => { for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) blocked[y]![x] = T[y]![x] === "water"; };
  clear(16, 9, 8, 8); clear(18, 17, 3, 7); clear(33, 18, 8, 7);
  // move any prop that was dropped on a cleared tile? (dressing may overlap; the engine draws it anyway, but it won't block)
  return { terrain: T, props, buildings, npcs, enemies, blocked, names };
}
