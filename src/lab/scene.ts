/** The shared scenario: one composed 44x30 map used by every style. Pure data + deterministic generation. */
import type { BuildingKindX, CharSpec, CreatureKind, PropKindX, TerrainKindX } from "./types.ts";
import region from "./region-varath.json";
import { PROP_SHAPES, BUILDING_SHAPES } from "./types.ts";
import { rng, hash } from "./kit.ts";

export const W = 44, H = 30; // showcase court size (other scenes carry their own w/h)
export interface PropInst { kind: PropKindX; x: number; y: number; v: number } // x,y = footprint top-left tile
export interface BuildingInst { kind: BuildingKindX; x: number; y: number }
export interface NpcInst { id: string; name: string; x: number; y: number; spec: CharSpec; dir: "d" | "u" | "l" | "r"; line: string }
export interface EnemyInst { id: string; name: string; x: number; y: number; hp: number; max: number; kind: "footpad" | CreatureKind; spec?: CharSpec; aggro: number }
export interface SceneData { id: string; label: string; blurb: string; w: number; h: number; start: { x: number; y: number }; indoor: boolean; terrain: TerrainKindX[][]; props: PropInst[]; buildings: BuildingInst[]; npcs: NpcInst[]; enemies: EnemyInst[]; blocked: boolean[][]; names: Record<string, string>;
  /** Named camera spots for the compare view / screenshots (tile coords of the player). */ spots: Record<string, { x: number; y: number; label: string }> }

const spec = (o: Partial<CharSpec>): CharSpec => ({ sex: "m", skin: 1, hair: 1, hairStyle: 0, outfit: "civil", weapon: "none", shield: false, role: "villager", accent: 0, ...o });
export const PLAYER_START = { x: 17, y: 13 };

export function buildDemo(): SceneData {
  const T: TerrainKindX[][] = Array.from({ length: H }, () => Array.from({ length: W }, () => "grass" as TerrainKindX));
  const set = (x: number, y: number, k: TerrainKindX): void => { if (x >= 0 && y >= 0 && x < W && y < H) T[y]![x] = k; };
  const fill = (x0: number, y0: number, w: number, h: number, k: TerrainKindX): void => { for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) set(x, y, k); };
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
  const P = (kind: PropKindX, x: number, y: number, v = 0): void => { props.push({ kind, x, y, v: v || Math.floor(R() * 4) }); };
  const B = (kind: BuildingKindX, x: number, y: number): void => { buildings.push({ kind, x, y }); };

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
  return { id: "court", label: "Showcase court", blurb: "Invented composition: market, smithy, ruin court and combat clearing — used for ruin / torchlight / mood tests.", w: W, h: H, start: PLAYER_START, indoor: false, terrain: T, props, buildings, npcs, enemies, blocked, names,
    spots: { market: { x: 18, y: 13, label: "Market" }, ruin: { x: 36, y: 11, label: "Ruin court" }, fight: { x: 35, y: 19, label: "Fight" }, pond: { x: 10, y: 17, label: "Pond" } } };
}

// ======================================================================================================
// The REAL starting region: a window of the production map (Knuckle Hills spawn -> Ironvale's north wall), exported by
// tools/lab-region-export.ts. Terrain, resource nodes, NPCs, monsters, landmarks and the two city buildings are real data;
// the dressing (flowers, tufts, bushes, shoreline reeds, backdrop trees on moss) is deterministic scenery and is NOT game data.
// ======================================================================================================
interface RegionObj { k: string; x: number; y: number; name: string; res: string; mon: string }
interface RegionBld { x0: number; y0: number; x1: number; y1: number; roof: string; door: { x: number; y: number } | null; palette: string }
const RG = region as unknown as { w: number; h: number; spawn: { x: number; y: number }; rows: string[]; objs: RegionObj[]; blds: RegionBld[] };
const TCH: Record<string, TerrainKindX> = { g: "grass", m: "moss", d: "dirt", p: "road", s: "rock", w: "water", "#": "wall", a: "sand" };
const SPECIES: Record<string, number> = { fell_ashwood: 0, fell_coldpine: 1, fell_stonewood: 2, fell_greyoak: 3, fell_ironbark_old: 4, fell_ironbark: 5, fell_ruewood: 6, fell_heartoak: 7, fell_deeproot: 8 };

export function buildVarath(): SceneData {
  const w = RG.w, h = RG.h; const T: TerrainKindX[][] = RG.rows.map((r) => [...r].map((c) => TCH[c] ?? "grass"));
  const props: PropInst[] = []; const buildings: BuildingInst[] = []; const npcs: NpcInst[] = []; const enemies: EnemyInst[] = [];
  const P = (kind: PropKindX, x: number, y: number, v = 0): void => { props.push({ kind, x, y, v }); };
  const occupied = new Set<string>(); const occ = (x: number, y: number, r = 0): void => { for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) occupied.add(`${x + i},${y + j}`); };
  const sp = (o: Partial<CharSpec>): CharSpec => spec(o);
  // --- real objects ---
  for (const o of RG.objs) {
    const { x, y } = o;
    switch (o.k) {
      case "tree": { const v = SPECIES[o.res] ?? 0; P(v === 1 || v === 2 ? "tree_pine" : v === 8 ? "tree_dead" : "tree_oak", x, y, v); occ(x, y); break; }
      case "rock": P("ore_node", x, y, 0); occ(x, y); break;
      case "fishing_spot": P("fishing_spot", x, y); occ(x, y); break;
      case "reeds": P("reeds", x, y, 1); occ(x, y); break;
      case "furnace": P("kiln", x, y); occ(x, y, 1); break;
      case "bank": P("chest", x, y); occ(x, y, 1); break;
      case "signpost": P("sign", x, y); occ(x, y); break;
      case "lamppost": P("lamp_post", x, y); occ(x, y); break;
      case "bone_cairn": P("cairn", x, y, 2); occ(x, y); break;
      case "relic": P("cairn", x, y, 1); occ(x, y); break;
      case "agility_obstacle": { const n = o.name.toLowerCase(); P(n.includes("log") ? "scramble_log" : n.includes("net") ? "scramble_net" : n.includes("rope") ? "scramble_rope" : n.includes("wall") ? "scramble_wall" : "stepping_stones", x, y); occ(x, y, 1); break; }
      case "shrine": {
        if (o.name.includes("Gallows")) { P("gallows_oak", x - 1, y, 0); occ(x, y, 2); }
        else if (o.name.includes("Knuckle")) { P("standing_stone", x, y, 0); occ(x, y, 1); }
        else if (o.name.includes("Altar")) { P("shrine_altar", x, y); occ(x, y, 1); }
        else if (o.name.includes("Toll")) { P("standing_stone", x, y, 1); P("standing_stone", x + 2, y + 1, 2); occ(x, y, 2); }
        else if (o.name.includes("Cache")) { P("chest", x, y); occ(x, y, 1); }
        else { P("cairn", x, y, 0); occ(x, y, 1); }
        break;
      }
      case "npc": {
        const mk = (id: string, nm: string, s: CharSpec, line: string, dir: NpcInst["dir"] = "d"): void => { npcs.push({ id, name: nm, x, y, dir, spec: s, line }); occ(x, y, 1); };
        if (o.name === "Aldric") mk("smith", "Aldric", sp({ sex: "m", role: "smith", outfit: "civil", skin: 3, hair: 4, hairStyle: 1, accent: 4, beard: 2, build: 2 }), "Knucklestone takes a patient hand. Bring me a bar and I'll show you.", "l");
        else if (o.name.startsWith("Rook")) mk("rook", "Rook, the Fieldwarden", sp({ sex: "f", role: "guard", outfit: "light", weapon: "bow", skin: 2, hair: 3, hairStyle: 3, accent: 2 }), "Keep to the road. Footpads work the Gallows Oak.", "d");
        else if (o.name.startsWith("Mirren")) mk("barber", "Mirren the Barber", sp({ sex: "f", role: "villager", outfit: "civil", skin: 1, hair: 6, hairStyle: 2, accent: 1 }), "A trim for a coin. Sit.", "l");
        else mk("shrinekeeper", "Yorwin, the Shrinekeeper", sp({ sex: "m", role: "villager", outfit: "robe", skin: 2, hair: 7, hairStyle: 1, accent: 3, beard: 3, build: 0 }), "The altar remembers everyone who tends it.", "d");
        break;
      }
      case "monster": {
        const m = o.mon;
        if (m === "town_guard") { npcs.push({ id: `guard${x}_${y}`, name: o.name, x, y, dir: "d", spec: sp({ sex: "m", role: "guard", outfit: "heavy", weapon: "sword", shield: true, skin: 1, hair: 0, hairStyle: 0, accent: 1, beard: x % 2, build: 2 }), line: "Move along, citizen." }); occ(x, y, 1); }
        else if (m === "field_farmer") { npcs.push({ id: `farmer${x}`, name: o.name, x, y, dir: "l", spec: sp({ sex: "m", role: "villager", outfit: "civil", skin: 2, hair: 3, hairStyle: 1, accent: 3, beard: 1, build: 1 }), line: "Good soil, bad hills." }); occ(x, y, 1); }
        else if (m === "hill_wolf") enemies.push({ id: `wolf${x}_${y}`, name: "Hill Wolf", kind: "hound", x, y, hp: 10, max: 10, aggro: 3.6 });
        else if (m === "footpad" || m === "cutpurse" || m === "bandit") enemies.push({ id: `${m}${x}_${y}`, name: m === "footpad" ? "Footpad" : m === "cutpurse" ? "Cutpurse" : "Roadside Bandit", kind: "footpad", x, y, hp: m === "bandit" ? 16 : 12, max: m === "bandit" ? 16 : 12, aggro: 2.8,
          spec: sp({ sex: "m", role: "footpad", outfit: m === "bandit" ? "heavy" : "light", weapon: m === "cutpurse" ? "none" : "sword", shield: m === "bandit", skin: 2 + (x % 2), hair: 0, hairStyle: m === "cutpurse" ? 2 : 0, accent: 3, beard: x % 3, build: m === "bandit" ? 2 : m === "cutpurse" ? 0 : 1 }) });
        // mountain_lion / red_deer: no creature sprite in the lab (documented limitation) — omitted.
        break;
      }
    }
  }
  // --- real buildings (Ironvale north row) ---
  for (const b of RG.blds) buildings.push({ kind: b.roof === "slate" ? "ashforge" : "vault", x: b.x0, y: b.y0 });
  // --- deterministic scenery (not game data): clustered, never uniform noise ---
  const R = rng(20261219);
  const vn = (x: number, y: number, s: number): number => { const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy); const hh = (a: number, b: number): number => (hash(a, b, s) % 10000) / 10000; return hh(xi, yi) * (1 - u) * (1 - v) + hh(xi + 1, yi) * u * (1 - v) + hh(xi, yi + 1) * (1 - u) * v + hh(xi + 1, yi + 1) * u * v; };
  const near = (x: number, y: number, kinds: TerrainKindX[], r = 1): boolean => { for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) { const t = T[y + j]?.[x + i]; if (t && kinds.includes(t)) return true; } return false; };
  for (const b of buildings) { const s = BUILDING_SHAPES[b.kind]; for (let j = -1; j <= s.h; j++) for (let i = -1; i <= s.w; i++) occupied.add(`${b.x + i},${b.y + j}`); }
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    const t = T[y]![x]!; if (occupied.has(`${x},${y}`)) continue; const meadow = vn(x / 4.5, y / 4.5, 11), wood = vn(x / 5.5, y / 5.5, 23);
    if ((t === "grass" || t === "moss") && meadow > 0.66 && R() < 0.5) P("flowers", x, y, Math.floor(meadow * 40) % 4);
    else if ((t === "grass" || t === "moss") && R() < 0.1) P("tuft", x, y, Math.floor(R() * 4));
    else if (t === "dirt" && R() < 0.05) P("pebbles", x, y);
    else if (t === "moss" && wood > 0.55 && R() < 0.06) P("mushrooms", x, y);
    else if (near(x, y, ["water"], 1) && t !== "water" && R() < 0.2) P("reeds", x, y, 1);
    else if ((t === "grass" || t === "moss") && near(x, y, ["moss"], 1) && wood > 0.62 && R() < 0.2) P(R() < 0.3 ? "bush_berry" : "bush", x, y);
  }
  // backdrop trees: only on moss tiles that sit inside a wood patch (the Old Wood reading), never near real objects or roads
  for (let y = 2; y < h - 2; y++) for (let x = 1; x < w - 1; x++) {
    if (T[y]![x] !== "moss" || occupied.has(`${x},${y}`) || near(x, y, ["road", "wall", "water"], 1)) continue; const wood = vn(x / 5.5, y / 5.5, 23);
    if (wood > 0.56 && R() < 0.34) { const pine = vn(x / 9, y / 9, 5) > 0.55; P(pine ? "tree_pine" : "tree_oak", x, y, pine ? 1 : 0); occ(x, y, 0); }
  }
  // --- walkability ---
  const blocked: boolean[][] = Array.from({ length: h }, (_, y) => Array.from({ length: w }, (_, x) => T[y]![x] === "water" || T[y]![x] === "wall"));
  for (const p of props) { const s = PROP_SHAPES[p.kind]; if (!s.blocks) continue; for (let j = 0; j < s.h; j++) for (let i = 0; i < s.w; i++) { const bx = p.x + i, by = p.y + j; if (bx >= 0 && by >= 0 && bx < w && by < h) blocked[by]![bx] = true; } }
  for (const b of buildings) { const s = BUILDING_SHAPES[b.kind]; for (let j = 0; j < s.h; j++) for (let i = 0; i < s.w; i++) { if (j === s.h - 1 && i === s.door) continue; blocked[b.y + j]![b.x + i] = true; } }
  const names: Record<string, string> = { ashforge: "The Ashforge", vault: "The Varath Vault" };
  return { id: "varath", label: "Varath: Knuckle Hills", blurb: "REAL data: a 57×39 window of the production map from the player's first spawn (Aldric, the Knuckle, Hill Kiln, the Gallows Oak footpads, the scramble course, the head-stream pool) to Ironvale's north wall.", w, h, start: { ...RG.spawn }, indoor: false,
    terrain: T, props, buildings, npcs, enemies, blocked, names, spots: { spawn: { x: RG.spawn.x, y: RG.spawn.y, label: "Spawn · Aldric" }, knuckle: { x: 18, y: 8, label: "The Knuckle" }, gallows: { x: 23, y: 15, label: "Gallows Oak" }, pool: { x: 31, y: 27, label: "Head-stream pool" }, gate: { x: 46, y: 37, label: "Ironvale north wall" }, oldwood: { x: 14, y: 30, label: "The Old Wood" } } };
}

// ======================================================================================================
// Interiors: two furnished rooms (smithy + hearth hall) for interior lighting, fireplaces and furnishings.
// ======================================================================================================
export function buildInteriors(): SceneData {
  const w = 30, h = 13; const T: TerrainKindX[][] = Array.from({ length: h }, (_, y) => Array.from({ length: w }, (_, x) => (x === 0 || x === w - 1 || x === 14 || x === 15 || y === 0 || y === 1 || y === h - 1 ? "wall" : "planks") as TerrainKindX));
  for (let x = 7; x <= 8; x++) T[h - 1]![x] = "planks"; for (let x = 22; x <= 23; x++) T[h - 1]![x] = "planks"; // doorways
  const props: PropInst[] = []; const P = (kind: PropKindX, x: number, y: number, v = 0): void => { props.push({ kind, x, y, v }); };
  // Smithy (left room, x 1..13)
  P("kiln", 2, 2); P("anvil", 5, 5); P("workbench", 9, 2); P("weapon_rack", 11, 2); P("weapon_rack", 4, 2, 1); P("barrel", 12, 4); P("crate", 12, 5); P("hanging_lamp", 6, 3); P("rug", 6, 7); P("counter", 2, 8); P("sack", 5, 9); P("anvil", 10, 6, 1);
  // Hearth hall (right room, x 16..28)
  P("fireplace", 21, 2); P("table", 18, 6); P("table", 24, 6); P("chair", 18, 5); P("chair", 19, 7); P("chair", 24, 5); P("chair", 25, 7); P("shelf", 17, 2); P("shelf", 26, 2); P("bed", 26, 9); P("rug", 21, 6); P("hanging_lamp", 17, 5); P("hanging_lamp", 25, 4); P("cauldron", 24, 2); P("barrel", 17, 9); P("counter", 17, 10);
  const blocked: boolean[][] = Array.from({ length: h }, (_, y) => Array.from({ length: w }, (_, x) => T[y]![x] === "wall"));
  for (const p of props) { const s = PROP_SHAPES[p.kind]; if (!s.blocks) continue; for (let j = 0; j < s.h; j++) for (let i = 0; i < s.w; i++) { const bx = p.x + i, by = p.y + j; if (bx >= 0 && by >= 0 && bx < w && by < h) blocked[by]![bx] = true; } }
  const npcs: NpcInst[] = [
    { id: "smith", name: "Aldric the Smith", x: 7, y: 6, dir: "d", spec: spec({ sex: "m", role: "smith", skin: 3, hair: 4, hairStyle: 1, accent: 4 }), line: "Bring me bars and I'll show you." },
    { id: "merchant", name: "Hespa, Quartermaster", x: 18, y: 10, dir: "r", spec: spec({ sex: "f", role: "merchant", skin: 2, hair: 3, hairStyle: 2, accent: 2 }), line: "Tools, seeds and sundries." },
    { id: "cook", name: "Brenna", x: 23, y: 3, dir: "d", spec: spec({ sex: "f", role: "cook", skin: 0, hair: 5, hairStyle: 3, accent: 5 }), line: "Don't fight hungry." },
  ];
  return { id: "interiors", label: "Interiors", blurb: "Invented rooms for interior lighting: the Ashforge workshop (left) and a hearth hall (right). Day/dusk/night here means the light coming through the windows.", w, h, start: { x: 10, y: 8 }, indoor: true, terrain: T, props, buildings: [], npcs, enemies: [], blocked, names: {},
    spots: { smithy: { x: 8, y: 7, label: "Workshop" }, hall: { x: 22, y: 8, label: "Hearth hall" } } };
}

export const SCENES: { id: string; label: string; build: () => SceneData }[] = [
  { id: "varath", label: "Varath: Knuckle Hills", build: buildVarath }, { id: "court", label: "Showcase court", build: buildDemo }, { id: "interiors", label: "Interiors", build: buildInteriors },
];
