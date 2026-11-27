/**
 * Every model in the game is built here from primitives at boot — flat-shaded,
 * low-poly, vertex-coloured. No asset pipeline, nothing to download, and the
 * whole roster costs a few kilobytes of code. Characters are rigs of pivot
 * groups so the actor code can animate them procedurally.
 */
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { Tex } from "./textures.ts";
import { TIER_COLOR, type WeaponKind } from "../canon.ts";
import { mulberry32 } from "../util.ts";

// --- materials --------------------------------------------------------------
const matCache = new Map<string, THREE.Material>();
export function mat(color: number, opts: { map?: THREE.Texture; emissive?: number; flat?: boolean; vc?: boolean } = {}): THREE.MeshLambertMaterial {
  const k = `${color}|${opts.map?.uuid ?? ""}|${opts.emissive ?? 0}|${opts.flat ?? true}|${opts.vc ?? false}`;
  let m = matCache.get(k) as THREE.MeshLambertMaterial | undefined;
  if (!m) {
    m = new THREE.MeshLambertMaterial({ color, flatShading: opts.flat ?? true, vertexColors: opts.vc ?? false });
    if (opts.map) m.map = opts.map;
    if (opts.emissive) m.emissive = new THREE.Color(opts.emissive);
    matCache.set(k, m);
  }
  return m;
}

/** Paint a geometry one colour (for merged, vertex-coloured meshes). */
export function paint(g: THREE.BufferGeometry, color: number, jitter = 0, seed = 1): THREE.BufferGeometry {
  const geo = g.index ? g.toNonIndexed() : g;
  const n = geo.attributes.position!.count;
  const c = new THREE.Color(color);
  const arr = new Float32Array(n * 3);
  const r = mulberry32(seed);
  for (let i = 0; i < n; i += 3) {
    const j = 1 + (r() - 0.5) * jitter;
    for (let k = 0; k < 3 && i + k < n; k++) {
      arr[(i + k) * 3] = c.r * j; arr[(i + k) * 3 + 1] = c.g * j; arr[(i + k) * 3 + 2] = c.b * j;
    }
  }
  geo.setAttribute("color", new THREE.BufferAttribute(arr, 3));
  if (!geo.attributes.uv) geo.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(n * 2), 2));
  return geo;
}
export function merge(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const g = mergeGeometries(parts.map((p) => (p.index ? p.toNonIndexed() : p)), false);
  g.computeVertexNormals();
  return g;
}
const tr = (g: THREE.BufferGeometry, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0, s = 1) => {
  const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(s, s, s));
  g.applyMatrix4(m);
  return g;
};
/** A box whose UVs tile at 1 repeat per `unit` metres — textured walls look right at any size. */
export function boxGeo(w: number, h: number, d: number, unit = 2): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(w, h, d);
  const uv = g.attributes.uv as THREE.BufferAttribute;
  // BoxGeometry face order: +x, -x, +y, -y, +z, -z ; 4 verts each
  const dims: [number, number][] = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let f = 0; f < 6; f++) for (let v = 0; v < 4; v++) {
    const i = f * 4 + v;
    uv.setXY(i, uv.getX(i) * dims[f]![0] / unit, uv.getY(i) * dims[f]![1] / unit);
  }
  return g;
}

// --- vegetation & rocks ------------------------------------------------------
export function pineGeo(seed: number): THREE.BufferGeometry {
  const r = mulberry32(seed);
  const parts: THREE.BufferGeometry[] = [paint(tr(new THREE.CylinderGeometry(0.22, 0.35, 3, 5), 0, 1.5, 0), 0x5a4030, 0.2, seed)];
  const tiers = 3 + Math.floor(r() * 2);
  for (let i = 0; i < tiers; i++) {
    const rad = 2.6 - i * 0.55, h = 3.2 - i * 0.4;
    parts.push(paint(tr(new THREE.ConeGeometry(rad, h, 7), 0, 2.4 + i * 1.7, 0, 0, r() * 3), i % 2 ? 0x2f5a32 : 0x2a5230, 0.25, seed + i));
  }
  return merge(parts);
}
export function oakGeo(seed: number): THREE.BufferGeometry {
  const r = mulberry32(seed);
  const parts: THREE.BufferGeometry[] = [paint(tr(new THREE.CylinderGeometry(0.3, 0.5, 4, 6), 0, 2, 0), 0x6a5844, 0.2, seed)];
  parts.push(paint(tr(new THREE.CylinderGeometry(0.12, 0.2, 2.4, 4), 0.8, 3.6, 0, 0, 0, -0.8), 0x6a5844, 0.2, seed));
  for (let i = 0; i < 5; i++) {
    const a = r() * Math.PI * 2, d = i === 0 ? 0 : 1.3 + r() * 0.8;
    parts.push(paint(tr(new THREE.IcosahedronGeometry(1.7 + r() * 0.9, 0), Math.cos(a) * d, 5 + r() * 1.4, Math.sin(a) * d, r(), r(), r()), [0x4f6a2c, 0x5a7432, 0x46602a][i % 3]!, 0.3, seed + i));
  }
  return merge(parts);
}
export function deadTreeGeo(seed: number): THREE.BufferGeometry {
  const r = mulberry32(seed);
  const parts: THREE.BufferGeometry[] = [paint(tr(new THREE.CylinderGeometry(0.18, 0.4, 5, 5), 0, 2.5, 0), 0x4a4038, 0.2, seed)];
  for (let i = 0; i < 4; i++) {
    const a = r() * Math.PI * 2;
    parts.push(paint(tr(new THREE.CylinderGeometry(0.05, 0.14, 2.2, 4), Math.cos(a) * 0.6, 3 + i * 0.6, Math.sin(a) * 0.6, Math.sin(a) * 0.9, 0, -Math.cos(a) * 0.9), 0x4a4038, 0.2, seed));
  }
  return merge(parts);
}
export function rockGeo(seed: number, size = 1): THREE.BufferGeometry {
  const g = new THREE.IcosahedronGeometry(size, 1);
  const p = g.attributes.position as THREE.BufferAttribute;
  // The icosahedron is non-indexed, so displace by a hash of each vertex's
  // position: shared corners move together and the rock stays watertight.
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const h = Math.sin(x * 12.9898 * (seed % 7 + 1) + y * 78.233 + z * 37.719 + seed) * 43758.5453;
    const k = 0.75 + (h - Math.floor(h)) * 0.45;
    p.setXYZ(i, x * k * 1.2, y * k * 0.75, z * k);
  }
  return paint(g, 0x8a8478, 0.18, seed);
}
export function bushGeo(seed: number): THREE.BufferGeometry {
  const r = mulberry32(seed);
  const parts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 3; i++) parts.push(paint(tr(new THREE.IcosahedronGeometry(0.6 + r() * 0.4, 0), (r() - 0.5) * 1, 0.5, (r() - 0.5) * 1), 0x4a6a2a, 0.3, seed + i));
  return merge(parts);
}
export function grassTuftGeo(): THREE.BufferGeometry {
  const a = new THREE.PlaneGeometry(1.1, 0.7); a.translate(0, 0.35, 0);
  const b = a.clone(); b.rotateY(Math.PI / 2);
  const c = a.clone(); c.rotateY(Math.PI / 4);
  return mergeGeometries([a, b, c])!;
}

// --- characters --------------------------------------------------------------
export interface HumanLook {
  skin: number; shirt: number; pants: number; hair?: number; hood?: number;
  helmet?: number; armor?: number; cape?: number; scale?: number; bulk?: number;
  bone?: boolean; eyes?: number; crown?: boolean; robe?: number;
}
export interface Rig {
  root: THREE.Group; body: THREE.Group; head: THREE.Group; armL: THREE.Group; armR: THREE.Group;
  foreL: THREE.Group; foreR: THREE.Group; legL: THREE.Group; legR: THREE.Group; hand: THREE.Group;
  height: number; kind: "human" | "beast";
}

function part(geo: THREE.BufferGeometry, color: number, x = 0, y = 0, z = 0, emissive?: number) {
  const m = new THREE.Mesh(geo, mat(color, emissive ? { emissive } : {}));
  m.position.set(x, y, z);
  m.castShadow = true;
  return m;
}

export function humanoid(l: HumanLook): Rig {
  const s = l.scale ?? 1, bulk = l.bulk ?? 1;
  const root = new THREE.Group();
  const body = new THREE.Group(); body.position.y = 0.95; root.add(body);
  const limb = l.bone ? 0.06 : 0.1;
  const torsoCol = l.bone ? 0xd8d0bc : l.shirt;
  const torso = part(boxGeo(0.46 * bulk, 0.62, 0.26 * bulk), torsoCol, 0, 0.34, 0);
  body.add(torso);
  if (l.bone) {
    for (let i = 0; i < 4; i++) body.add(part(boxGeo(0.5, 0.04, 0.3), 0xc8bfa8, 0, 0.18 + i * 0.12, 0));
  }
  if (l.armor !== undefined) body.add(part(boxGeo(0.5 * bulk, 0.42, 0.3 * bulk), l.armor, 0, 0.42, 0));
  if (l.robe !== undefined) {
    const skirt = part(new THREE.CylinderGeometry(0.22 * bulk, 0.36 * bulk, 0.75, 7), l.robe, 0, -0.32, 0);
    body.add(skirt);
  }
  if (l.cape !== undefined) {
    const cape = part(boxGeo(0.44 * bulk, 0.95, 0.04), l.cape, 0, 0.2, -0.16 * bulk);
    cape.rotation.x = 0.08;
    body.add(cape);
  }
  const head = new THREE.Group(); head.position.y = 0.78; body.add(head);
  head.add(part(boxGeo(0.24, 0.27, 0.25), l.bone ? 0xe0d8c4 : l.skin, 0, 0.12, 0));
  const eyeCol = l.eyes ?? 0x1a1a1a;
  head.add(part(boxGeo(0.05, 0.03, 0.02), eyeCol, -0.055, 0.14, 0.126, l.eyes));
  head.add(part(boxGeo(0.05, 0.03, 0.02), eyeCol, 0.055, 0.14, 0.126, l.eyes));
  if (l.hair !== undefined && l.helmet === undefined && l.hood === undefined) head.add(part(boxGeo(0.26, 0.09, 0.27), l.hair, 0, 0.27, -0.01));
  if (l.hood !== undefined) {
    head.add(part(boxGeo(0.3, 0.33, 0.3), l.hood, 0, 0.14, -0.03));
    head.add(part(new THREE.ConeGeometry(0.14, 0.22, 4), l.hood, 0, 0.36, -0.08));
  }
  if (l.helmet !== undefined) {
    head.add(part(boxGeo(0.29, 0.17, 0.29), l.helmet, 0, 0.24, 0));
    head.add(part(boxGeo(0.04, 0.17, 0.05), l.helmet, 0, 0.13, 0.14));
  }
  if (l.crown) {
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      head.add(part(new THREE.ConeGeometry(0.035, 0.14, 4), 0xc8a040, Math.cos(a) * 0.13, 0.4, Math.sin(a) * 0.13, 0x302008));
    }
    head.add(part(new THREE.CylinderGeometry(0.16, 0.16, 0.06, 8), 0xc8a040, 0, 0.32, 0, 0x302008));
  }
  const mkArm = (side: number) => {
    const sh = new THREE.Group(); sh.position.set(side * (0.29 * bulk), 0.6, 0); body.add(sh);
    sh.add(part(boxGeo(limb * 1.3 * bulk, 0.34, limb * 1.3 * bulk), l.bone ? 0xd8d0bc : (l.armor ?? l.shirt), 0, -0.16, 0));
    const fore = new THREE.Group(); fore.position.y = -0.33; sh.add(fore);
    fore.add(part(boxGeo(limb * 1.1 * bulk, 0.32, limb * 1.1 * bulk), l.bone ? 0xd8d0bc : l.skin, 0, -0.15, 0));
    return { sh, fore };
  };
  const L = mkArm(-1), R = mkArm(1);
  const hand = new THREE.Group(); hand.position.set(0, -0.3, 0.04); R.fore.add(hand);
  const mkLeg = (side: number) => {
    const hip = new THREE.Group(); hip.position.set(side * 0.12 * bulk, 0.95, 0); root.add(hip);
    hip.add(part(boxGeo(limb * 1.5 * bulk, 0.5, limb * 1.6 * bulk), l.bone ? 0xd8d0bc : l.pants, 0, -0.25, 0));
    hip.add(part(boxGeo(limb * 1.4 * bulk, 0.46, limb * 1.5 * bulk), l.bone ? 0xd0c8b4 : l.pants, 0, -0.68, 0));
    hip.add(part(boxGeo(0.14 * bulk, 0.1, 0.24), l.bone ? 0xc8bfa8 : 0x3a2c20, 0, -0.9, 0.04));
    return hip;
  };
  const legL = mkLeg(-1), legR = mkLeg(1);
  root.scale.setScalar(s);
  return { root, body, head, armL: L.sh, armR: R.sh, foreL: L.fore, foreR: R.fore, legL, legR, hand, height: 1.8 * s, kind: "human" };
}

export interface BeastLook { color: number; belly?: number; len: number; height: number; head?: "wolf" | "boar" | "rat" | "bear"; tusks?: boolean; eyes?: number }
export function quadruped(l: BeastLook): Rig {
  const root = new THREE.Group();
  const body = new THREE.Group(); body.position.y = l.height; root.add(body);
  const w = l.len * 0.38;
  body.add(part(boxGeo(w, l.height * 0.55, l.len), l.color, 0, 0, 0));
  if (l.belly) body.add(part(boxGeo(w * 0.8, l.height * 0.15, l.len * 0.8), l.belly, 0, -l.height * 0.27, 0));
  const head = new THREE.Group(); head.position.set(0, l.height * 0.15, l.len * 0.5); body.add(head);
  const hs = l.len * 0.32;
  head.add(part(boxGeo(hs, hs * 0.85, hs), l.color, 0, 0, hs * 0.35));
  const snout = l.head === "boar" ? hs * 0.6 : l.head === "rat" ? hs * 0.9 : hs * 0.7;
  head.add(part(boxGeo(hs * 0.55, hs * 0.45, snout), l.head === "boar" ? 0x8a6a5a : l.color, 0, -hs * 0.15, hs * 0.85 + snout * 0.3));
  if (l.head !== "boar" && l.head !== "bear") {
    head.add(part(new THREE.ConeGeometry(hs * 0.16, hs * 0.4, 4), l.color, -hs * 0.3, hs * 0.55, hs * 0.2));
    head.add(part(new THREE.ConeGeometry(hs * 0.16, hs * 0.4, 4), l.color, hs * 0.3, hs * 0.55, hs * 0.2));
  } else {
    head.add(part(boxGeo(hs * 0.2, hs * 0.2, hs * 0.1), l.color, -hs * 0.35, hs * 0.48, hs * 0.1));
    head.add(part(boxGeo(hs * 0.2, hs * 0.2, hs * 0.1), l.color, hs * 0.35, hs * 0.48, hs * 0.1));
  }
  if (l.tusks) {
    head.add(part(new THREE.ConeGeometry(hs * 0.06, hs * 0.4, 4), 0xeee8d8, -hs * 0.2, -hs * 0.1, hs * 1.2, -1.2));
    head.add(part(new THREE.ConeGeometry(hs * 0.06, hs * 0.4, 4), 0xeee8d8, hs * 0.2, -hs * 0.1, hs * 1.2, -1.2));
  }
  const ec = l.eyes ?? 0x111111;
  head.add(part(boxGeo(hs * 0.12, hs * 0.1, 0.02), ec, -hs * 0.22, hs * 0.15, hs * 0.86, l.eyes));
  head.add(part(boxGeo(hs * 0.12, hs * 0.1, 0.02), ec, hs * 0.22, hs * 0.15, hs * 0.86, l.eyes));
  const tail = part(boxGeo(hs * 0.15, hs * 0.15, l.len * (l.head === "rat" ? 0.9 : 0.4)), l.color, 0, l.height * 0.12, -l.len * (l.head === "rat" ? 0.9 : 0.65));
  tail.rotation.x = l.head === "wolf" ? 0.5 : 0.1;
  body.add(tail);
  const leg = (x: number, z: number) => {
    const g = new THREE.Group(); g.position.set(x, l.height, z); root.add(g);
    g.add(part(boxGeo(w * 0.28, l.height, w * 0.3), l.color, 0, -l.height / 2, 0));
    return g;
  };
  const lf = leg(-w * 0.35, l.len * 0.36), rf = leg(w * 0.35, l.len * 0.36);
  const lb = leg(-w * 0.35, -l.len * 0.36), rb = leg(w * 0.35, -l.len * 0.36);
  return { root, body, head, armL: lf, armR: rf, foreL: lb, foreR: rb, legL: lb, legR: rb, hand: head, height: l.height * 1.6, kind: "beast" };
}

// --- weapons -------------------------------------------------------------------
/** A weapon model, grip at the origin, pointing up +Y. Used by the viewmodel and by NPC hands. */
export function weaponMesh(kind: WeaponKind | "fists" | "torch", tier: number, rarity = "common"): THREE.Group {
  const g = new THREE.Group();
  const metal = TIER_COLOR[tier] ?? 0x9a9a9a;
  const glow = rarity === "legendary" ? 0x401a08 : rarity === "rare" ? 0x101830 : undefined;
  const grip = 0x4a3426, guard = 0x6a5a40;
  const add = (geo: THREE.BufferGeometry, c: number, x: number, y: number, z: number, e?: number) => { const m = part(geo, c, x, y, z, e); m.castShadow = false; g.add(m); return m; };
  switch (kind) {
    case "sword": add(boxGeo(0.035, 0.2, 0.035), grip, 0, 0, 0); add(boxGeo(0.2, 0.035, 0.05), guard, 0, 0.11, 0); add(boxGeo(0.06, 0.78, 0.014), metal, 0, 0.52, 0, glow); add(new THREE.ConeGeometry(0.03, 0.1, 4), metal, 0, 0.96, 0, glow); break;
    case "dagger": add(boxGeo(0.03, 0.12, 0.03), grip, 0, 0, 0); add(boxGeo(0.11, 0.025, 0.04), guard, 0, 0.07, 0); add(boxGeo(0.045, 0.3, 0.012), metal, 0, 0.23, 0, glow); add(new THREE.ConeGeometry(0.023, 0.07, 4), metal, 0, 0.41, 0, glow); break;
    case "claymore": add(boxGeo(0.04, 0.42, 0.04), grip, 0, 0.05, 0); add(boxGeo(0.34, 0.05, 0.06), guard, 0, 0.28, 0); add(boxGeo(0.085, 1.2, 0.018), metal, 0, 0.9, 0, glow); add(new THREE.ConeGeometry(0.043, 0.13, 4), metal, 0, 1.56, 0, glow); break;
    case "hammer": add(boxGeo(0.04, 0.7, 0.04), grip, 0, 0.25, 0); add(boxGeo(0.14, 0.16, 0.14), metal, 0, 0.62, 0, glow); for (let i = 0; i < 4; i++) add(new THREE.ConeGeometry(0.03, 0.08, 4), metal, Math.cos(i * 1.57) * 0.08, 0.62, Math.sin(i * 1.57) * 0.08, glow); break;
    case "spear": add(new THREE.CylinderGeometry(0.02, 0.022, 1.8, 5), 0x6a5038, 0, 0.5, 0); add(new THREE.ConeGeometry(0.045, 0.26, 4), metal, 0, 1.52, 0, glow); break;
    case "staff": add(new THREE.CylinderGeometry(0.022, 0.03, 1.6, 5), 0x5a4430, 0, 0.45, 0); add(new THREE.IcosahedronGeometry(0.07, 0), rarity === "legendary" ? 0xffa050 : 0x9ad0ff, 0, 1.3, 0, rarity === "legendary" ? 0x803010 : 0x2050a0); break;
    case "bow": {
      const curve = new THREE.TorusGeometry(0.55, 0.018, 4, 10, Math.PI * 0.75);
      const m = add(curve, 0x6a4a2a, -0.5, 0, 0); m.rotation.z = -Math.PI * 0.375 + Math.PI / 2 - Math.PI / 2; m.position.set(-0.42, 0, 0);
      m.rotation.z = Math.PI * 0.625 - Math.PI / 2;
      add(boxGeo(0.004, 0.98, 0.004), 0xdddddd, -0.05, 0, 0);
      add(boxGeo(0.04, 0.14, 0.04), grip, -0.1, 0, 0);
      break;
    }
    case "tool": add(boxGeo(0.035, 0.6, 0.035), grip, 0, 0.2, 0); add(boxGeo(0.34, 0.06, 0.05), metal, 0, 0.5, 0); break;
    case "torch": add(new THREE.CylinderGeometry(0.025, 0.03, 0.5, 5), 0x5a4030, 0, 0.1, 0); add(new THREE.IcosahedronGeometry(0.06, 0), 0xffa040, 0, 0.4, 0, 0xff8020); break;
    case "fists": break;
  }
  return g;
}

export function shieldMesh(tier: number): THREE.Group {
  const g = new THREE.Group();
  const m = part(boxGeo(0.46, 0.56, 0.05), 0x6a4a2a, 0, 0, 0); m.castShadow = false; g.add(m);
  const rim = part(boxGeo(0.5, 0.06, 0.06), TIER_COLOR[tier] ?? 0x888888, 0, 0.27, 0); rim.castShadow = false; g.add(rim);
  const rim2 = rim.clone(); rim2.position.y = -0.27; g.add(rim2);
  const boss = part(new THREE.IcosahedronGeometry(0.07, 0), TIER_COLOR[tier] ?? 0x888888, 0, 0, 0.04); boss.castShadow = false; g.add(boss);
  return g;
}

// --- props -----------------------------------------------------------------------
export function chestMesh(): THREE.Group {
  const g = new THREE.Group();
  g.add(part(boxGeo(0.9, 0.5, 0.55, 1), 0x6a4a2a, 0, 0.25, 0));
  const lid = new THREE.Group(); lid.position.set(0, 0.5, -0.27); g.add(lid);
  lid.add(part(boxGeo(0.92, 0.16, 0.57, 1), 0x7a5634, 0, 0.08, 0.27));
  g.add(part(boxGeo(0.95, 0.06, 0.6), 0x4a4a4a, 0, 0.12, 0));
  g.add(part(boxGeo(0.1, 0.12, 0.04), 0xc0a040, 0, 0.45, 0.29));
  g.userData.lid = lid;
  return g;
}
export function barrelMesh(): THREE.Mesh {
  const m = part(new THREE.CylinderGeometry(0.4, 0.4, 1, 8), 0x7a5634, 0, 0.5, 0);
  (m.material as THREE.MeshLambertMaterial).map = null;
  return m;
}
export function lootSack(): THREE.Mesh {
  return part(new THREE.IcosahedronGeometry(0.3, 0), 0x8a7a5a, 0, 0.2, 0);
}
export function signpost(): THREE.Group {
  const g = new THREE.Group();
  g.add(part(boxGeo(0.12, 2.2, 0.12), 0x5a4430, 0, 1.1, 0));
  g.add(part(boxGeo(0.9, 0.24, 0.05), 0x7a6040, 0.35, 1.85, 0));
  g.add(part(boxGeo(0.9, 0.24, 0.05), 0x7a6040, -0.3, 1.5, 0.02));
  return g;
}
/** An Orun wayshrine: a warm black stone on a plinth, with an ember that never quite goes out. */
export function shrineMesh(): THREE.Group {
  const g = new THREE.Group();
  g.add(part(boxGeo(1.6, 0.4, 1.6), 0x8a8478, 0, 0.2, 0));
  g.add(part(boxGeo(0.8, 1.2, 0.8), 0x7a746a, 0, 1.0, 0));
  g.add(part(new THREE.IcosahedronGeometry(0.42, 0), 0x2a2220, 0, 1.9, 0, 0x401808));
  const flame = new THREE.Sprite(new THREE.SpriteMaterial({ map: Tex.glow(), color: 0xff8a40, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  flame.scale.setScalar(1.6); flame.position.y = 1.95; g.add(flame);
  g.userData.flame = flame;
  return g;
}
export function leverMesh(): THREE.Group {
  const g = new THREE.Group();
  g.add(part(boxGeo(0.5, 0.5, 0.25), 0x6a665e, 0, 0.9, 0));
  const arm = new THREE.Group(); arm.position.set(0, 0.9, 0.14); g.add(arm);
  arm.add(part(boxGeo(0.06, 0.6, 0.06), 0x5a5048, 0, 0.3, 0));
  arm.add(part(new THREE.IcosahedronGeometry(0.07, 0), 0x8a3a2a, 0, 0.6, 0));
  arm.rotation.x = -0.6;
  g.userData.arm = arm;
  return g;
}
export function bookMesh(): THREE.Mesh {
  return part(boxGeo(0.28, 0.06, 0.36, 1), 0x6a2a24, 0, 0.03, 0);
}
export function relicStone(): THREE.Group {
  const g = new THREE.Group();
  const m = part(boxGeo(0.7, 1.3, 0.3), 0x9a948a, 0, 0.65, 0);
  m.material = mat(0x9a948a, { map: Tex.rock() });
  g.add(m);
  g.add(part(boxGeo(0.5, 0.05, 0.02), 0x3a3630, 0, 0.9, 0.16));
  g.add(part(boxGeo(0.4, 0.05, 0.02), 0x3a3630, 0, 0.75, 0.16));
  g.add(part(boxGeo(0.45, 0.05, 0.02), 0x3a3630, 0, 0.6, 0.16));
  return g;
}
export function campfire(): THREE.Group {
  const g = new THREE.Group();
  for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; g.add(part(new THREE.IcosahedronGeometry(0.16, 0), 0x6a665e, Math.cos(a) * 0.55, 0.08, Math.sin(a) * 0.55)); }
  for (let i = 0; i < 3; i++) { const l = part(new THREE.CylinderGeometry(0.06, 0.06, 0.8, 5), 0x4a3020, 0, 0.1, 0); l.rotation.set(Math.PI / 2, i * 1.05, 0); g.add(l); }
  const flame = new THREE.Sprite(new THREE.SpriteMaterial({ map: Tex.glow(), color: 0xff9040, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  flame.scale.set(1.4, 1.8, 1); flame.position.y = 0.6; g.add(flame);
  g.userData.flame = flame;
  return g;
}
export function tentMesh(color: number): THREE.Mesh {
  const geo = new THREE.CylinderGeometry(0, 1.8, 2.2, 4, 1, true);
  const m = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ color, side: THREE.DoubleSide, flatShading: true }));
  m.position.y = 1.1; m.rotation.y = Math.PI / 4; m.castShadow = true;
  return m;
}
