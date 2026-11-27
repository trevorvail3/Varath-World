/**
 * The Hollow Barrows, walked in first person.
 *
 * The floor plan is canon: it is Varath World's own ASCII layout
 * (`DUNGEON_LAYOUTS.hollow_barrows`), read straight from src/content and
 * extruded at three metres a tile. The puzzle is canon too — wolf, moon and
 * crown levers thrown in the order the funeral plaques recite open the sealed
 * slab; the Grave-Sentinel carries the key to the King's door.
 */
import * as THREE from "three";
import { DUNGEON_LAYOUTS } from "../../../src/content/dungeons.ts";
import { Collision } from "./collision.ts";
import * as M from "../render/models.ts";
import { Tex } from "../render/textures.ts";
import type { Placement } from "./build.ts";

export const TILE = 3;
export const DUNGEON_ORIGIN = new THREE.Vector3(3000, 0, 0);
const CEIL = 5;

export interface Gate { id: string; mesh: THREE.Mesh; box: ReturnType<Collision["addBox"]>; open: boolean }
export interface BuiltDungeon {
  root: THREE.Group;
  placements: Placement[];
  torches: THREE.Vector3[];
  gates: Map<string, Gate>;
  entry: THREE.Vector3;
  floorAt: (x: number, z: number) => number;
  /** Spawn spots, by role, in world coordinates. */
  spawns: { id: string; monster: string; pos: THREE.Vector3; boss?: boolean; carries?: string }[];
  animated: THREE.Object3D[];
}

export function buildBarrows(scene: THREE.Scene, col: Collision): BuiltDungeon {
  const layout = DUNGEON_LAYOUTS.find((d) => d.id === "hollow_barrows")!;
  const rows = layout.rows;
  const H = rows.length, W = Math.max(...rows.map((r) => r.length));
  const cell = (x: number, y: number) => (y < 0 || y >= H ? " " : rows[y]![x] ?? " ");
  const open = (x: number, y: number) => { const c = cell(x, y); return c === "." || c === ","; };
  const wet = (x: number, y: number) => cell(x, y) === "~";
  const O = DUNGEON_ORIGIN;
  const wx = (tx: number) => O.x + tx * TILE + TILE / 2;
  const wz = (ty: number) => O.z + ty * TILE + TILE / 2;

  const root = new THREE.Group(); root.name = "barrows"; root.visible = false; scene.add(root);
  const floorParts: THREE.BufferGeometry[] = [], dirtParts: THREE.BufferGeometry[] = [], wallParts: THREE.BufferGeometry[] = [], ceilParts: THREE.BufferGeometry[] = [];
  const waterParts: THREE.BufferGeometry[] = [];
  const quad = (w: number, h: number) => new THREE.PlaneGeometry(w, h);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (wet(x, y)) {
      const g = quad(TILE, TILE); g.rotateX(-Math.PI / 2); g.translate(wx(x), -0.4, wz(y)); waterParts.push(g);
      col.addBox(wx(x), wz(y), TILE / 2, TILE / 2, 0, -5, 10);
      continue;
    }
    if (!open(x, y)) continue;
    const f = quad(TILE, TILE); f.rotateX(-Math.PI / 2); f.translate(wx(x), 0, wz(y));
    (cell(x, y) === "," ? dirtParts : floorParts).push(f);
    const c = quad(TILE, TILE); c.rotateX(Math.PI / 2); c.translate(wx(x), CEIL, wz(y)); ceilParts.push(c);
    // walls on every edge that faces rock
    const edges: [number, number, number][] = [[0, -1, 0], [0, 1, Math.PI], [-1, 0, Math.PI / 2], [1, 0, -Math.PI / 2]];
    for (const [dx, dy, rot] of edges) {
      const nx = x + dx, ny = y + dy;
      if (open(nx, ny) || wet(nx, ny)) continue;
      const w = quad(TILE, CEIL);
      w.rotateY(rot);
      w.translate(wx(x) + dx * TILE / 2, CEIL / 2, wz(y) + dy * TILE / 2);
      wallParts.push(w);
    }
  }
  // Colliders: one box per rock tile that borders the floor.
  for (let y = -1; y <= H; y++) for (let x = -1; x <= W; x++) {
    if (open(x, y) || wet(x, y)) continue;
    let border = false;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (open(x + dx, y + dy)) border = true;
    if (border) col.addBox(wx(x), wz(y), TILE / 2, TILE / 2, 0, -5, 10);
  }
  const mk = (parts: THREE.BufferGeometry[], m: THREE.Material) => {
    if (!parts.length) return;
    const g = M.merge(parts.map((p) => { p.deleteAttribute("normal"); return p; }));
    const mesh = new THREE.Mesh(g, m); mesh.receiveShadow = true; root.add(mesh);
  };
  const stoneFloor = new THREE.MeshLambertMaterial({ color: 0x7a7468, map: Tex.stone() });
  const dirt = new THREE.MeshLambertMaterial({ color: 0x5a4a38, map: Tex.ground() });
  const walls = new THREE.MeshLambertMaterial({ color: 0x8a8070, map: Tex.stone() });
  const ceil = new THREE.MeshLambertMaterial({ color: 0x4a4640, map: Tex.rock() });
  mk(floorParts, stoneFloor); mk(dirtParts, dirt); mk(wallParts, walls); mk(ceilParts, ceil);
  mk(waterParts, new THREE.MeshLambertMaterial({ color: 0x0a0c10, emissive: 0x020304 }));

  const placements: Placement[] = [];
  const torches: THREE.Vector3[] = [];
  const animated: THREE.Object3D[] = [];
  const at = (tx: number, ty: number, y = 0) => new THREE.Vector3(wx(tx), y, wz(ty));

  // Torches on the walls, every few tiles along the open floor.
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (!open(x, y) || (x * 7 + y * 13) % 9 !== 0) continue;
    const dirs: [number, number][] = [[0, -1], [0, 1], [-1, 0], [1, 0]];
    const d = dirs.find(([dx, dy]) => !open(x + dx, y + dy) && !wet(x + dx, y + dy));
    if (!d) continue;
    const p = at(x, y, 2.6).add(new THREE.Vector3(d[0] * (TILE / 2 - 0.15), 0, d[1] * (TILE / 2 - 0.15)));
    const t = M.weaponMesh("torch", 0); t.position.copy(p).add(new THREE.Vector3(0, -0.3, 0)); t.rotation.set(d[1] * 0.4, 0, -d[0] * 0.4); root.add(t);
    const fl = new THREE.Sprite(new THREE.SpriteMaterial({ map: Tex.glow(), color: 0xffa050, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    fl.scale.setScalar(0.9); fl.position.copy(p).add(new THREE.Vector3(0, 0.15, 0)); root.add(fl); animated.push(fl);
    torches.push(p);
  }

  // Bones and urns for dressing.
  const boneMat = M.mat(0xd0c8b0);
  for (let i = 0; i < 90; i++) {
    const x = (i * 37) % W, y = (i * 53) % H;
    if (!open(x, y)) continue;
    const b = new THREE.Mesh(M.boxGeo(0.1, 0.1, 0.6), boneMat);
    b.position.copy(at(x, y, 0.05)).add(new THREE.Vector3((i % 5) * 0.3 - 0.6, 0, (i % 3) * 0.4 - 0.4)); b.rotation.y = i; root.add(b);
  }

  // --- Puzzle and gates (canon) ---------------------------------------------
  // The entry room is the west room; the plaques sit in the central hall, the
  // crown lever down in the flooded nook, the moon lever at the far end of the
  // upper hall, the wolf lever in the long gallery.
  const entry = at(layout.entry.x, layout.entry.y, 0);
  placements.push({ type: "barrow_door", id: "barrow_exit", name: "Climb out to daylight", pos: at(layout.exit.x, layout.exit.y, 1.4), rotY: 0, data: { exit: true } });
  const plaques: [number, number, string][] = [
    [29, 10, "'FIRST ran the WOLF, ahead of all the host, and the dark parted before her.'"],
    [34, 10, "'SECOND rose the MOON, that followed the wolf across the ice, and kept her.'"],
    [39, 10, "'And LAST of all came the CROWN, borne behind wolf and moon, to the gate that waits under the mountains.'"],
  ];
  for (const [tx, ty, text] of plaques) {
    const p = M.relicStone(); p.position.copy(at(tx, ty)); p.position.z -= TILE / 2 - 0.3; root.add(p);
    placements.push({ type: "sign", id: `plaque_${tx}`, name: "Funeral Plaque", pos: at(tx, ty, 1.2), rotY: 0, data: { text } });
  }
  const levers: [string, string, number, number, number][] = [
    ["wolf", "Wolf-Carved Lever", 22, 11, 0],
    ["moon", "Moon-Carved Lever", 46, 4, 1],
    ["crown", "Crown-Carved Lever", 31, 18, 2],
  ];
  for (const [id, name, tx, ty, order] of levers) {
    const l = M.leverMesh(); l.position.copy(at(tx, ty));
    // push against the nearest wall
    l.position.z -= open(tx, ty - 1) ? 0 : TILE / 2 - 0.2;
    root.add(l);
    placements.push({ type: "sign", id: `lever_${id}`, name, pos: at(tx, ty, 1.0), rotY: 0, obj: l, data: { lever: id, order } });
  }
  const gates = new Map<string, Gate>();
  const gate = (id: string, tx: number, ty: number, vertical: boolean, color: number, span = 1) => {
    const len = TILE * span;
    const m = new THREE.Mesh(M.boxGeo(vertical ? 0.6 : len, CEIL, vertical ? len : 0.6), M.mat(color, { map: Tex.stone() }));
    m.position.copy(at(tx, ty, CEIL / 2));
    if (vertical) m.position.z += (span - 1) * TILE / 2; else m.position.x += (span - 1) * TILE / 2;
    m.castShadow = true; root.add(m);
    const box = col.addBox(m.position.x, m.position.z, vertical ? 0.3 : len / 2, vertical ? len / 2 : 0.3, 0, -5, 10);
    gates.set(id, { id, mesh: m, box, open: false });
  };
  // Sealed slab across the gallery where it turns north toward the switchbacks.
  gate("slab", 47, 12, true, 0x6a6458);
  // The King's door, at the top of the stair down into the resting hall.
  gate("kings_door", 59, 13, false, 0x3a3634, 2);
  placements.push({ type: "sign", id: "slab_note", name: "Sealed Slab", pos: at(46, 12, 1.5), rotY: 0, data: { text: "A slab of grave-stone, fitted so close a knife wouldn't pass. Three carved lever-mounts run back along the halls — the burial plaques will know their order.", gate: "slab" } });
  placements.push({ type: "sign", id: "kings_door_note", name: "The King's Door", pos: at(59, 12, 1.5), rotY: 0, data: { text: "A door of grave-iron, triple-locked. The sentinels of these halls would carry its key.", gate: "kings_door", key: "barrow_key" } });

  // The King's chest, and a few lesser ones.
  const chests: [string, number, number, string, number][] = [
    ["chest_barrow_king", 69, 19, "Barrow-King's Chest", 3],
    ["chest_barrow_nook", 33, 17, "Waterlogged Coffer", 1],
    ["chest_barrow_upper", 44, 5, "Grave-Goods Chest", 2],
    ["chest_barrow_entry", 3, 2, "Old Strongbox", 0],
  ];
  for (const [id, tx, ty, name, lock] of chests) {
    const c = M.chestMesh(); c.position.copy(at(tx, ty)); root.add(c);
    col.addBox(c.position.x, c.position.z, 0.45, 0.28, 0, -1, 0.7);
    placements.push({ type: "chest", id, name, pos: at(tx, ty, 0.6), rotY: 0, obj: c, data: { lock, tier: id === "chest_barrow_king" ? 6 : 3 } });
  }
  // Lore in the dark.
  placements.push({ type: "relic", id: "lore_underloft_rite", name: "A Torn Page", pos: at(8, 6, 0.9), rotY: 0 });
  placements.push({ type: "relic", id: "lore_varath_masons", name: "Tool-Dressed Wall", pos: at(64, 15, 1.2), rotY: 0 });
  for (const p of placements.filter((p) => p.type === "relic")) { const b = M.bookMesh(); b.position.copy(p.pos).setY(0.02); root.add(b); }

  // The dead of the barrow (canon roster), and the King with his honour-guard.
  const spawns: BuiltDungeon["spawns"] = [
    { id: "bw_bat_1", monster: "deep_bat", pos: at(17, 9) },
    { id: "bw_bat_2", monster: "deep_bat", pos: at(24, 12) },
    { id: "bw_wraith_1", monster: "marrow_wraith", pos: at(34, 13) },
    { id: "bw_wraith_2", monster: "marrow_wraith", pos: at(40, 5) },
    { id: "bw_wraith_3", monster: "marrow_wraith", pos: at(31, 16) },
    { id: "bw_sentinel", monster: "barrow_sentinel", pos: at(54, 9), carries: "barrow_key" },
    { id: "bw_sentinel_2", monster: "barrow_sentinel", pos: at(59, 7) },
    { id: "bw_king", monster: "barrow_king", pos: at(65, 17), boss: true },
    { id: "bw_guard", monster: "marrow_wraith", pos: at(68, 15) },
    { id: "bw_guard_2", monster: "marrow_wraith", pos: at(62, 18) },
  ];

  const floorAt = (x: number, z: number) => {
    const tx = Math.floor((x - O.x) / TILE), ty = Math.floor((z - O.z) / TILE);
    return open(tx, ty) ? 0 : -0.4;
  };
  return { root, placements, torches, gates, entry, floorAt, spawns, animated };
}
