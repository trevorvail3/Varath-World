/**
 * Puts the overworld together: vegetation, buildings, camps, shrines, the
 * barrow mound, the watchtower frame and Ironvale on the horizon.
 *
 * Static geometry is created here; things you can *use* are returned as
 * placements for the game to wire up (doors, beds, chests, shrines, relics).
 */
import * as THREE from "three";
import { Terrain, isWater } from "./terrain.ts";
import { Collision } from "./collision.ts";
import { SITES, site, siteHeight, HALF, biomeAt, roadDist, riverX, riverHalfWidth, noiseB, type Site } from "./layout.ts";
import * as M from "../render/models.ts";
import { Tex } from "../render/textures.ts";
import { mulberry32, randRange } from "../util.ts";

export type PlacementType = "bed" | "chest" | "shrine" | "relic" | "sign" | "barrow_door" | "book" | "campfire" | "anvil" | "bounty_board";
export interface Placement {
  type: PlacementType;
  id: string;
  name: string;
  pos: THREE.Vector3;
  rotY: number;
  obj?: THREE.Object3D;
  data?: Record<string, unknown>;
}
export interface Quality { shadows: number; grass: number; trees: number; drawDist: number; pixelRatio: number }

export interface BuiltWorld {
  placements: Placement[];
  fires: THREE.Vector3[];
  grassChunks: { mesh: THREE.InstancedMesh; x: number; z: number }[];
  animated: THREE.Object3D[];
  root: THREE.Group;
}

const WALL_T = 0.3;

/**
 * A cottage with a real doorway and an interior you can walk into. Built from
 * wall segments so every wall is also a collider. Door faces local +Z.
 */
function cottage(root: THREE.Group, col: Collision, x: number, y: number, z: number, rot: number, w: number, d: number,
  style: { wall: "stone" | "plaster"; roof?: number; tall?: number }, placements: Placement[], tag: string, fires: THREE.Vector3[]) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = rot;
  const h = style.tall ?? 3;
  const wallMat = style.wall === "stone" ? M.mat(0xb0a898, { map: Tex.stone() }) : M.mat(0xe8e0cc, { map: Tex.plaster() });
  const woodMat = M.mat(0x7a5a3c, { map: Tex.wood() });
  const segs: [number, number, number, number][] = []; // cx, cz, hx, hz (local)
  const door = 1.3;
  // front wall: two pieces around the door, plus a lintel
  const fw = (w - door) / 2;
  segs.push([-(door / 2 + fw / 2), d / 2, fw / 2, WALL_T / 2], [door / 2 + fw / 2, d / 2, fw / 2, WALL_T / 2]);
  segs.push([0, -d / 2, w / 2, WALL_T / 2]); // back
  segs.push([-w / 2, 0, WALL_T / 2, d / 2], [w / 2, 0, WALL_T / 2, d / 2]); // sides
  for (const [cx, cz, hx, hz] of segs) {
    const m = new THREE.Mesh(M.boxGeo(hx * 2, h, hz * 2), wallMat);
    m.position.set(cx, h / 2, cz); m.castShadow = true; m.receiveShadow = true; g.add(m);
    // world-space collider
    const wx = x + cx * Math.cos(rot) + cz * Math.sin(rot);
    const wz = z - cx * Math.sin(rot) + cz * Math.cos(rot);
    col.addBox(wx, wz, hx, hz, -rot, y - 1, y + h);
  }
  const lintel = new THREE.Mesh(M.boxGeo(door + 0.1, h - 2.2, WALL_T), wallMat);
  lintel.position.set(0, 2.2 + (h - 2.2) / 2, d / 2); g.add(lintel);
  // timber frame accents on plaster
  if (style.wall === "plaster") {
    for (const sx of [-w / 2, w / 2]) for (const sz of [-d / 2, d / 2]) {
      const p = new THREE.Mesh(M.boxGeo(0.25, h, 0.25), woodMat); p.position.set(sx, h / 2, sz); g.add(p);
    }
    const beam = new THREE.Mesh(M.boxGeo(w + 0.2, 0.2, 0.34), woodMat); beam.position.set(0, h - 0.1, d / 2); g.add(beam);
    const beam2 = beam.clone(); beam2.position.z = -d / 2; g.add(beam2);
  }
  // floor
  const floor = new THREE.Mesh(M.boxGeo(w, 0.1, d), woodMat); floor.position.y = 0.05; floor.receiveShadow = true; g.add(floor);
  // gable roof: two slabs + gable triangles
  const roofMat = M.mat(style.roof ?? 0xa08a5a, { map: Tex.thatch() });
  const rise = w * 0.42, slope = Math.hypot(w / 2 + 0.5, rise);
  const ang = Math.atan2(rise, w / 2 + 0.5);
  for (const s of [-1, 1]) {
    const slab = new THREE.Mesh(M.boxGeo(slope, 0.22, d + 1), roofMat);
    slab.position.set(s * (w / 4 + 0.25), h + rise / 2, 0);
    slab.rotation.z = -s * ang;
    slab.castShadow = true; slab.receiveShadow = true;
    g.add(slab);
  }
  const tri = new THREE.Shape([new THREE.Vector2(-w / 2, 0), new THREE.Vector2(w / 2, 0), new THREE.Vector2(0, rise)]);
  for (const s of [-1, 1]) {
    const gm = new THREE.Mesh(new THREE.ShapeGeometry(tri), style.wall === "stone" ? wallMat : M.mat(0xe0d8c4, { map: Tex.plaster() }));
    (gm.material as THREE.Material).side = THREE.DoubleSide;
    gm.position.set(0, h, s * d / 2); g.add(gm);
  }
  // interior: bed, table, hearth with a fire
  const bed = new THREE.Group();
  bed.add(new THREE.Mesh(M.boxGeo(1, 0.45, 2), woodMat));
  const blanket = new THREE.Mesh(M.boxGeo(0.95, 0.12, 1.5), M.mat(0x7a3a30)); blanket.position.set(0, 0.28, 0.2); bed.add(blanket);
  const pillow = new THREE.Mesh(M.boxGeo(0.7, 0.12, 0.35), M.mat(0xd8d0c0)); pillow.position.set(0, 0.3, -0.75); bed.add(pillow);
  bed.position.set(-w / 2 + 0.8, 0.25, -d / 2 + 1.3); g.add(bed);
  const table = new THREE.Mesh(M.boxGeo(1.2, 0.08, 0.8), woodMat); table.position.set(w / 2 - 1.1, 0.8, 0); g.add(table);
  for (const [lx, lz] of [[-0.5, -0.3], [0.5, -0.3], [-0.5, 0.3], [0.5, 0.3]] as const) {
    const leg = new THREE.Mesh(M.boxGeo(0.08, 0.8, 0.08), woodMat); leg.position.set(w / 2 - 1.1 + lx, 0.4, lz); g.add(leg);
  }
  const hearth = new THREE.Mesh(M.boxGeo(1.4, 1.1, 0.6), M.mat(0x8a847a, { map: Tex.stone() })); hearth.position.set(w / 2 - 0.9, 0.55, -d / 2 + 0.45); g.add(hearth);
  const fire = new THREE.Sprite(new THREE.SpriteMaterial({ map: Tex.glow(), color: 0xff8030, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  fire.scale.set(0.9, 0.7, 1); fire.position.set(w / 2 - 0.9, 0.5, -d / 2 + 0.8); g.add(fire);
  root.add(g);
  g.updateMatrixWorld(true);
  const toWorld = (v: THREE.Vector3) => v.clone().applyMatrix4(g.matrixWorld);
  fires.push(toWorld(new THREE.Vector3(w / 2 - 0.9, 0.9, -d / 2 + 1.0)));
  const bedC = toWorld(new THREE.Vector3(-w / 2 + 0.8, 0.5, -d / 2 + 1.3));
  col.addBox(bedC.x, bedC.z, 0.5, 1, -rot, y - 1, y + 0.6);
  const tC = toWorld(new THREE.Vector3(w / 2 - 1.1, 0, 0)); col.addBox(tC.x, tC.z, 0.6, 0.4, -rot, y - 1, y + 0.9);
  const hC = toWorld(new THREE.Vector3(w / 2 - 0.9, 0, -d / 2 + 0.45)); col.addBox(hC.x, hC.z, 0.7, 0.3, -rot, y - 1, y + 1.1);
  placements.push({ type: "bed", id: `bed_${tag}`, name: "Bed", pos: bedC, rotY: rot, obj: bed });
  return g;
}

function addInstanced(root: THREE.Group, geo: THREE.BufferGeometry, material: THREE.Material, mats: THREE.Matrix4[], cast: boolean, tints?: THREE.Color[]) {
  if (!mats.length) return;
  const im = new THREE.InstancedMesh(geo, material, mats.length);
  mats.forEach((m, i) => { im.setMatrixAt(i, m); if (tints) im.setColorAt(i, tints[i]!); });
  im.castShadow = cast; im.receiveShadow = true;
  im.computeBoundingSphere();
  root.add(im);
}

export function buildOverworld(scene: THREE.Scene, terrain: Terrain, col: Collision, q: Quality): BuiltWorld {
  const root = new THREE.Group(); root.name = "overworld";
  scene.add(root);
  const placements: Placement[] = [];
  const fires: THREE.Vector3[] = [];
  const animated: THREE.Object3D[] = [];
  const r = mulberry32(4242);
  const gy = (x: number, z: number) => terrain.heightAt(x, z);
  const near = (x: number, z: number, pad: number) => SITES.some((s) => Math.hypot(x - s.x, z - s.z) < (s.flat || 10) + pad);

  // --- Vegetation, chunked so the GPU can cull it -----------------------------
  const CH = 128;
  const treeKinds = [M.pineGeo(1), M.pineGeo(2), M.oakGeo(3), M.oakGeo(4), M.deadTreeGeo(5)];
  const rockKinds = [M.rockGeo(11, 1), M.rockGeo(12, 1), M.rockGeo(13, 1)];
  const bush = M.bushGeo(21);
  const vegMat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, map: Tex.leaves() });
  const rockMat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, map: Tex.rock() });
  const chunks = new Map<string, { trees: THREE.Matrix4[][]; tints: THREE.Color[][]; rocks: THREE.Matrix4[][]; bushes: THREE.Matrix4[] }>();
  const chunk = (x: number, z: number) => {
    const k = `${Math.floor(x / CH)},${Math.floor(z / CH)}`;
    let c = chunks.get(k);
    if (!c) { c = { trees: treeKinds.map(() => []), tints: treeKinds.map(() => []), rocks: rockKinds.map(() => []), bushes: [] }; chunks.set(k, c); }
    return c;
  };
  const tmpM = new THREE.Matrix4(), tmpQ = new THREE.Quaternion(), tmpS = new THREE.Vector3(), tmpP = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  const attempts = Math.round(26000 * q.trees);
  for (let i = 0; i < attempts; i++) {
    const x = randRange(r, -HALF + 8, HALF - 8), z = randRange(r, -HALF + 8, HALF - 8);
    const b = biomeAt(x, z);
    if (b.road > 0.05 || b.river > 0.1 || isWater(x, z) || near(x, z, 6)) continue;
    const y = gy(x, z);
    const slope = terrain.slopeAt(x, z);
    const dens = 0.05 + b.forest * 0.9 + Math.max(0, noiseB.fbm(x / 90, z / 90, 2)) * 0.25 - b.ash * 0.5;
    const rv = r();
    if (rv < dens * 0.55 && slope < 0.35) {
      let kind = b.forest > 0.5 ? (r() < 0.6 ? Math.floor(r() * 2) : 2 + Math.floor(r() * 2)) : (r() < 0.5 ? 2 + Math.floor(r() * 2) : Math.floor(r() * 2));
      if (b.ash > 0.4 || (slope > 0.25 && r() < 0.3)) kind = 4;
      const s = randRange(r, 0.8, 1.45) * (kind === 4 ? 0.9 : 1);
      tmpM.compose(tmpP.set(x, y - 0.2, z), tmpQ.setFromAxisAngle(up, r() * 6.28), tmpS.set(s, s * randRange(r, 0.9, 1.2), s));
      const c = chunk(x, z);
      c.trees[kind]!.push(tmpM.clone());
      c.tints[kind]!.push(new THREE.Color().setHSL(0.25 + (r() - 0.5) * 0.06, 0.2 + r() * 0.15, 0.5 + r() * 0.15).multiplyScalar(1.6));
      col.addCircle(x, z, 0.45 * s, y - 2, y + 8);
    } else if (rv < dens * 0.55 + 0.05 + slope * 0.4) {
      const k = Math.floor(r() * 3), s = randRange(r, 0.5, 2.4) * (1 + slope);
      tmpM.compose(tmpP.set(x, y - s * 0.2, z), tmpQ.setFromEuler(new THREE.Euler(r(), r() * 6, r())), tmpS.set(s, s, s));
      chunk(x, z).rocks[k]!.push(tmpM.clone());
      if (s > 0.9) col.addCircle(x, z, s * 0.85, y - 2, y + s);
    } else if (rv < dens * 0.55 + 0.1 && b.ash < 0.5) {
      const s = randRange(r, 0.7, 1.3);
      tmpM.compose(tmpP.set(x, y, z), tmpQ.setFromAxisAngle(up, r() * 6.28), tmpS.set(s, s, s));
      chunk(x, z).bushes.push(tmpM.clone());
    }
  }
  for (const c of chunks.values()) {
    treeKinds.forEach((geo, k) => addInstanced(root, geo, vegMat, c.trees[k]!, true, c.tints[k]!));
    rockKinds.forEach((geo, k) => addInstanced(root, geo, rockMat, c.rocks[k]!, true));
    addInstanced(root, bush, vegMat, c.bushes, false);
  }

  // --- Grass: small chunks, shown only near the player -----------------------
  const grassChunks: BuiltWorld["grassChunks"] = [];
  if (q.grass > 0) {
    const gGeo = M.grassTuftGeo();
    const gMat = new THREE.MeshLambertMaterial({ map: Tex.grassBlade(), alphaTest: 0.5, side: THREE.DoubleSide, vertexColors: false, color: 0x9ab060 });
    const GC = 32, per = Math.round(140 * q.grass);
    for (let cx = -HALF; cx < HALF; cx += GC) for (let cz = -HALF; cz < HALF; cz += GC) {
      const mats: THREE.Matrix4[] = [], tints: THREE.Color[] = [];
      for (let i = 0; i < per; i++) {
        const x = cx + r() * GC, z = cz + r() * GC;
        const b = biomeAt(x, z);
        if (b.road > 0.3 || b.river > 0.3 || b.ash > 0.6 || isWater(x, z) || terrain.slopeAt(x, z) > 0.3) continue;
        const s = randRange(r, 0.7, 1.3);
        tmpM.compose(tmpP.set(x, gy(x, z) - 0.05, z), tmpQ.setFromAxisAngle(up, r() * 6.28), tmpS.set(s, s * randRange(r, 0.8, 1.3), s));
        mats.push(tmpM.clone());
        tints.push(new THREE.Color().setHSL(0.2 + b.forest * 0.05 + (r() - 0.5) * 0.05, 0.4, 0.55 - b.forest * 0.15));
      }
      if (!mats.length) continue;
      const im = new THREE.InstancedMesh(gGeo, gMat, mats.length);
      mats.forEach((m, i) => { im.setMatrixAt(i, m); im.setColorAt(i, tints[i]!); });
      im.computeBoundingSphere();
      im.visible = false;
      root.add(im);
      grassChunks.push({ mesh: im, x: cx + GC / 2, z: cz + GC / 2 });
    }
  }

  // --- Redmouth ---------------------------------------------------------------
  const rm = site("redmouth"), ry = siteHeight(rm);
  const houses: [number, number, number, number, number, "stone" | "plaster", string][] = [
    // dx, dz, rot, w, d, wall, tag
    [-6, -22, 0, 6, 5, "plaster", "hessa"],          // The Net & Barrel (inn) — bigger below
    [12, -16, -0.4, 5, 4.5, "plaster", "calder"],
    [20, 2, -Math.PI / 2, 5, 4.5, "stone", "maerwen"],
    [14, 20, -2.6, 5, 4, "plaster", "cottage_a"],
    [-2, 24, Math.PI, 5.5, 4.5, "stone", "player"],
    [-14, -6, 0.3, 4.5, 4, "plaster", "cottage_b"],
  ];
  for (const [dx, dz, rot, w, d, wall, tag] of houses) {
    const big = tag === "hessa";
    cottage(root, col, rm.x + dx, ry, rm.z + dz, rot, big ? 9 : w, big ? 7 : d, { wall, tall: big ? 3.6 : 3, roof: big ? 0x8a7450 : undefined }, placements, tag, fires);
  }
  // The smithy: an open forge under a lean-to roof.
  {
    const fx = rm.x - 20, fz = rm.z + 10;
    const g = new THREE.Group(); g.position.set(fx, ry, fz); root.add(g);
    const wood = M.mat(0x6a4a30, { map: Tex.wood() });
    for (const [px, pz] of [[-2.5, -2], [2.5, -2], [-2.5, 2], [2.5, 2]] as const) {
      const p = new THREE.Mesh(M.boxGeo(0.25, 3, 0.25), wood); p.position.set(px, 1.5, pz); g.add(p);
      col.addCircle(fx + px, fz + pz, 0.2, ry - 1, ry + 3);
    }
    const roof = new THREE.Mesh(M.boxGeo(6, 0.2, 5), M.mat(0x8a7450, { map: Tex.thatch() })); roof.position.y = 3.1; roof.rotation.x = 0.12; roof.castShadow = true; g.add(roof);
    const forge = new THREE.Mesh(M.boxGeo(1.6, 1, 1.4), M.mat(0x6a645a, { map: Tex.stone() })); forge.position.set(-1.2, 0.5, -1.2); g.add(forge);
    col.addBox(fx - 1.2, fz - 1.2, 0.8, 0.7, 0, ry - 1, ry + 1);
    const coals = new THREE.Sprite(new THREE.SpriteMaterial({ map: Tex.glow(), color: 0xff6020, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    coals.scale.set(1.4, 0.8, 1); coals.position.set(-1.2, 1.1, -1.2); g.add(coals);
    fires.push(new THREE.Vector3(fx - 1.2, ry + 1.4, fz - 1.2));
    const anvil = new THREE.Mesh(M.boxGeo(0.7, 0.35, 0.3), M.mat(0x3a3a3e)); anvil.position.set(1, 0.75, 0.6); g.add(anvil);
    const stump = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.35, 0.6, 7), wood); stump.position.set(1, 0.3, 0.6); g.add(stump);
    col.addCircle(fx + 1, fz + 0.6, 0.4, ry - 1, ry + 1);
    placements.push({ type: "anvil", id: "anvil_redmouth", name: "Anvil", pos: new THREE.Vector3(fx + 1, ry + 0.8, fz + 0.6), rotY: 0 });
  }
  // A jetty out onto the Redrun.
  {
    const jz = rm.z - 2, bank = riverX(jz) + riverHalfWidth(jz);
    const g = new THREE.Group(); root.add(g);
    const wood = M.mat(0x7a5a3c, { map: Tex.wood() });
    const len = 16;
    const deck = new THREE.Mesh(M.boxGeo(len, 0.2, 2.4), wood); deck.position.set(bank + 2 - len / 2, 0.9, jz); deck.receiveShadow = true; g.add(deck);
    for (let i = 0; i < 5; i++) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 4, 5), wood); p.position.set(bank + 2 - i * 3.6, -1, jz + (i % 2 ? 1.1 : -1.1)); g.add(p); }
    placements.push({ type: "sign", id: "jetty", name: "Redmouth Jetty", pos: new THREE.Vector3(bank - 10, 1, jz), rotY: 0, data: { platform: { x: bank + 2 - len / 2, z: jz, hx: len / 2, hz: 1.2, y: 1.0 }, silent: true } });
  }
  // Barrels, a well and a green.
  for (const [dx, dz] of [[-9, -16], [-8, -15], [6, -12], [-17, 12], [16, -9]] as const) {
    const b = M.barrelMesh(); b.position.set(rm.x + dx, ry, rm.z + dz); root.add(b); col.addCircle(rm.x + dx, rm.z + dz, 0.4, ry - 1, ry + 1);
  }
  {
    const well = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.2, 0.9, 10), M.mat(0x9a9488, { map: Tex.stone() }));
    well.position.set(rm.x + 2, ry + 0.45, rm.z + 4); well.castShadow = true; root.add(well);
    col.addCircle(rm.x + 2, rm.z + 4, 1.2, ry - 1, ry + 1);
  }
  placements.push({ type: "bounty_board", id: "board_redmouth", name: "Bounty Board", pos: new THREE.Vector3(rm.x - 4, ry + 1.4, rm.z - 10), rotY: 0 });
  {
    const bb = new THREE.Group(); bb.position.set(rm.x - 4, ry, rm.z - 10); root.add(bb);
    const wood = M.mat(0x6a4a30, { map: Tex.wood() });
    for (const sx of [-0.9, 0.9]) { const p = new THREE.Mesh(M.boxGeo(0.14, 2.2, 0.14), wood); p.position.set(sx, 1.1, 0); bb.add(p); }
    const board = new THREE.Mesh(M.boxGeo(2, 1.1, 0.08), wood); board.position.y = 1.5; bb.add(board);
    for (let i = 0; i < 4; i++) { const n = new THREE.Mesh(M.boxGeo(0.35, 0.45, 0.02), M.mat(0xe0d8c0)); n.position.set(-0.6 + i * 0.4, 1.5 + (i % 2) * 0.1, 0.05); bb.add(n); }
    col.addBox(rm.x - 4, rm.z - 10, 1, 0.15, 0, ry - 1, ry + 2.2);
  }

  // --- Hollin's Farm ------------------------------------------------------------
  {
    const f = site("hollin_farm"), fy = siteHeight(f);
    cottage(root, col, f.x, fy, f.z - 8, 0.2, 6, 5, { wall: "stone" }, placements, "hollin", fires);
    // fields: dry-stone walls and crop rows
    const stoneMat = M.mat(0x9a9488, { map: Tex.stone() });
    for (const [dx, dz, w, d] of [[-14, 10, 18, 0.6], [-14, 22, 18, 0.6], [-23, 16, 0.6, 12], [-5, 16, 0.6, 12]] as const) {
      const m = new THREE.Mesh(M.boxGeo(w, 0.9, d), stoneMat); m.position.set(f.x + dx, fy + 0.45, f.z + dz); m.castShadow = true; root.add(m);
      col.addBox(f.x + dx, f.z + dz, w / 2, d / 2, 0, fy - 1, fy + 0.9);
    }
    const crop = M.mat(0xb8a050);
    for (let i = 0; i < 8; i++) { const m = new THREE.Mesh(M.boxGeo(16, 0.5, 0.5), crop); m.position.set(f.x - 14, fy + 0.25, f.z + 11.5 + i * 1.3); root.add(m); }
  }

  // --- Wayshrines ----------------------------------------------------------------
  for (const s of SITES.filter((s) => s.kind === "shrine").concat([site("redmouth")])) {
    const off = s.id === "redmouth" ? { x: -12, z: 18 } : { x: 4, z: 4 };
    const x = s.x + off.x, z = s.z + off.z, y = gy(x, z);
    const m = M.shrineMesh(); m.position.set(x, y, z); root.add(m); animated.push(m.userData.flame as THREE.Object3D);
    col.addBox(x, z, 0.8, 0.8, 0, y - 1, y + 2);
    placements.push({ type: "shrine", id: `shrine_${s.id}`, name: "Wayshrine of Orun", pos: new THREE.Vector3(x, y + 1.6, z), rotY: 0, obj: m });
  }

  // --- Signposts at the junctions -------------------------------------------------
  const signs: [number, number, string][] = [
    [6, 6, "IRONVALE — north, by the long road (the Watch has closed the gate to travellers)\nREDMOUTH — east, over the ford\nGREYOAK — west\nTHE BARROWS — north-west"],
    [150, 46, "REDMOUTH — a fisher hamlet. Mind the river.\nTHE ASH — south, along the bank."],
    [-4, -66, "THE BARROWS — north-west. 'Leave the dead their coins.'"],
    [70, 18, "HOLLIN'S FARM — south. Trespassers will be put to work."],
  ];
  for (const [x, z, text] of signs) {
    const y = gy(x, z);
    const m = M.signpost(); m.position.set(x, y, z); m.rotation.y = r() * 6; root.add(m);
    col.addCircle(x, z, 0.15, y - 1, y + 2.2);
    placements.push({ type: "sign", id: `sign_${x}_${z}`, name: "Signpost", pos: new THREE.Vector3(x, y + 1.6, z), rotY: 0, data: { text } });
  }

  // --- The Hollow Barrows: a grassed mound with a dolmen door ----------------------
  {
    const b = site("barrows"), by = siteHeight(b);
    const mound = new THREE.Mesh(new THREE.SphereGeometry(16, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), M.mat(0x6a7a3a, { map: Tex.ground() }));
    mound.scale.y = 0.55; mound.position.set(b.x, by - 1, b.z - 10); mound.receiveShadow = true; mound.castShadow = true; root.add(mound);
    col.addCircle(b.x, b.z - 10, 15.5, by - 2, by + 8);
    const stone = M.mat(0x8a8478, { map: Tex.rock() });
    for (const sx of [-1.6, 1.6]) { const s = new THREE.Mesh(M.boxGeo(0.9, 3.2, 1.2), stone); s.position.set(b.x + sx, by + 1.6, b.z + 5.2); s.castShadow = true; root.add(s); col.addBox(b.x + sx, b.z + 5.2, 0.45, 0.6, 0, by - 1, by + 3.2); }
    const cap = new THREE.Mesh(M.boxGeo(4.6, 0.8, 1.6), stone); cap.position.set(b.x, by + 3.5, b.z + 5.2); cap.castShadow = true; root.add(cap);
    const dark = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 3.1), new THREE.MeshBasicMaterial({ color: 0x050505 }));
    dark.position.set(b.x, by + 1.55, b.z + 4.65); root.add(dark);
    placements.push({ type: "barrow_door", id: "barrow_door", name: "The Hollow Barrows", pos: new THREE.Vector3(b.x, by + 1.5, b.z + 5.5), rotY: 0 });
    // standing stones around
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2 + 0.3, x = b.x + Math.cos(a) * 24, z = b.z - 10 + Math.sin(a) * 24, y = gy(x, z);
      const s = new THREE.Mesh(M.boxGeo(0.9, 2.4 + r() * 1.4, 0.6), stone); s.position.set(x, y + 1, z); s.rotation.set((r() - 0.5) * 0.2, a, (r() - 0.5) * 0.2); s.castShadow = true; root.add(s);
      col.addCircle(x, z, 0.6, y - 1, y + 3);
    }
  }

  // --- The unfinished watchtower --------------------------------------------------
  {
    const w = site("watchtower"), wy = siteHeight(w);
    const wood = M.mat(0x6a5038, { map: Tex.wood() });
    for (const [px, pz] of [[-3, -3], [3, -3], [-3, 3], [3, 3]] as const) {
      const p = new THREE.Mesh(M.boxGeo(0.4, 9, 0.4), wood); p.position.set(w.x + px, wy + 4.5, w.z + pz); p.castShadow = true; root.add(p);
      col.addCircle(w.x + px, w.z + pz, 0.3, wy - 1, wy + 9);
    }
    for (const yy of [3, 6]) for (const [px, pz, rx, rz] of [[0, -3, 6.4, 0.3], [0, 3, 6.4, 0.3], [-3, 0, 0.3, 6.4], [3, 0, 0.3, 6.4]] as const) {
      const b = new THREE.Mesh(M.boxGeo(rx, 0.3, rz), wood); b.position.set(w.x + px, wy + yy, w.z + pz); root.add(b);
    }
    const stoneMat = M.mat(0xa09888, { map: Tex.stone() });
    const base = new THREE.Mesh(M.boxGeo(7, 1, 7), stoneMat); base.position.set(w.x, wy + 0.2, w.z); root.add(base);
    for (let i = 0; i < 6; i++) { const s = new THREE.Mesh(M.boxGeo(1.2, 0.6, 0.8), stoneMat); s.position.set(w.x + 5 + r() * 3, wy + 0.3, w.z - 4 + i * 1.3); s.rotation.y = r(); root.add(s); }
  }

  // --- Camps ---------------------------------------------------------------------
  const camp = (s: Site, tentCol: number, n: number, palisade: boolean) => {
    const y = siteHeight(s);
    const f = M.campfire(); f.position.set(s.x, y, s.z); root.add(f); animated.push(f.userData.flame as THREE.Object3D);
    fires.push(new THREE.Vector3(s.x, y + 1, s.z));
    placements.push({ type: "campfire", id: `fire_${s.id}`, name: "Campfire", pos: new THREE.Vector3(s.x, y + 0.5, s.z), rotY: 0 });
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + 0.4, x = s.x + Math.cos(a) * 9, z = s.z + Math.sin(a) * 9;
      const t = M.tentMesh(tentCol); t.position.set(x, gy(x, z) + 1.1, z); root.add(t);
      col.addCircle(x, z, 1.5, gy(x, z) - 1, gy(x, z) + 2);
    }
    if (palisade) {
      const wood = M.mat(0x5a4430, { map: Tex.bark() });
      for (let i = 0; i < 46; i++) {
        const a = (i / 46) * Math.PI * 2;
        if (Math.abs(Math.sin(a - 1.2)) < 0.12) continue; // gate gap
        const x = s.x + Math.cos(a) * 19, z = s.z + Math.sin(a) * 19, yy = gy(x, z);
        const p = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.25, 3.4, 5), wood); p.position.set(x, yy + 1.5, z); p.castShadow = true; root.add(p);
        col.addCircle(x, z, 0.3, yy - 1, yy + 3.4);
      }
    }
  };
  camp(site("cutpurse"), 0x7a6a4a, 4, true);
  camp(site("seam"), 0x5a3a3a, 3, false);
  {
    // The Cold Altar at the seam: black stone swept clean of ash.
    const s = site("seam"), y = siteHeight(s);
    const altar = new THREE.Mesh(M.boxGeo(2.6, 1, 1.4), M.mat(0x2a2624, { emissive: 0x1a0804 }));
    altar.position.set(s.x + 6, y + 0.5, s.z - 6); altar.castShadow = true; root.add(altar);
    col.addBox(s.x + 6, s.z - 6, 1.3, 0.7, 0, y - 1, y + 1);
    for (let i = 0; i < 5; i++) { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.3, 5), M.mat(0xe8dcc0, { emissive: 0x302010 })); c.position.set(s.x + 5 + i * 0.5, y + 1.15, s.z - 6.3); root.add(c); }
  }
  {
    // The Kill-Cairn: bones stacked into a cottage-sized heap.
    const s = site("kill_cairn"), y = siteHeight(s);
    const boneMat = M.mat(0xd8d0bc);
    for (let i = 0; i < 70; i++) {
      const a = r() * 6.28, d = r() * 3.2 * (1 - i / 90), hh = (i / 70) * 3.2;
      const b = new THREE.Mesh(M.boxGeo(0.14, 0.14, 0.9 + r() * 0.6), boneMat);
      b.position.set(s.x + Math.cos(a) * d, y + hh, s.z + Math.sin(a) * d); b.rotation.set(r() * 3, r() * 3, r() * 3); root.add(b);
    }
    col.addCircle(s.x, s.z, 3.2, y - 1, y + 3.5);
  }
  {
    // The Ferry Stone.
    const s = site("ferry_stone"); const y = gy(s.x, s.z);
    const st = M.relicStone(); st.position.set(s.x, y, s.z); st.rotation.y = Math.PI / 2; st.scale.setScalar(1.6); root.add(st);
    col.addBox(s.x, s.z, 0.3, 0.6, 0, y - 1, y + 2);
  }

  // --- Ironvale, on the northern horizon. Seen, not reached (yet). -----------------
  {
    const iv = new THREE.Group();
    const far = new THREE.MeshBasicMaterial({ color: 0x7a8494, fog: false });
    const farDark = new THREE.MeshBasicMaterial({ color: 0x626c7c, fog: false });
    const wall = new THREE.Mesh(new THREE.BoxGeometry(520, 34, 8), far); wall.position.set(0, 17, 0); iv.add(wall);
    for (let i = -6; i <= 6; i++) {
      const t = new THREE.Mesh(new THREE.CylinderGeometry(9, 10, 52, 8), farDark); t.position.set(i * 42, 26, 4); iv.add(t);
      const c = new THREE.Mesh(new THREE.ConeGeometry(11, 16, 8), farDark); c.position.set(i * 42, 60, 4); iv.add(c);
    }
    const keep = new THREE.Mesh(new THREE.BoxGeometry(70, 90, 50), farDark); keep.position.set(20, 45, -40); iv.add(keep);
    const spire = new THREE.Mesh(new THREE.ConeGeometry(16, 60, 6), far); spire.position.set(20, 120, -40); iv.add(spire);
    iv.position.set(0, 10, -HALF - 340);
    iv.name = "ironvale";
    scene.add(iv);
    root.userData.ironvale = iv;
  }

  // --- The world's edge: hills, and a word from the Watch ----------------------------
  void roadDist;
  return { placements, fires, grassChunks, animated, root };
}
