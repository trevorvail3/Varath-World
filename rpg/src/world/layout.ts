/**
 * The shape of the country — pure data plus the height function.
 *
 * The slice is the Knuckle Hills south-east of Ironvale: rolling knucklestone
 * hills, the edge of Greyoak to the west, the Redrun running north-south with
 * the fisher hamlet of Redmouth on its east bank, and a scorch of warm ash in
 * the south-east where the Heartmoor faithful tend a seam. Ironvale itself
 * stands on the northern horizon, out of reach — a wall you can see but not
 * walk to, yet.
 *
 * Coordinates are metres. +X is east, +Z is south (three.js), so north is -Z.
 */

import { Noise2D, smoothstep, lerp, clamp } from "../util.ts";

export const WORLD_SIZE = 1024;
export const HALF = WORLD_SIZE / 2;
export const WATER_Y = 0;

export type SiteKind = "hamlet" | "barrow" | "camp_outlaw" | "camp_cult" | "ruin" | "shrine" | "den" | "landmark" | "farm";
export interface Site {
  id: string;
  name: string;
  kind: SiteKind;
  x: number;
  z: number;
  /** Radius the ground is levelled over. 0 = leave the ground alone. */
  flat: number;
  /** Shown on discovery. */
  blurb: string;
  /** Fast-travel target once discovered. */
  travel?: boolean;
}

export const SITES: Site[] = [
  { id: "redmouth", name: "Redmouth", kind: "hamlet", x: 186, z: 40, flat: 40, travel: true,
    blurb: "A fisherfolk hamlet on the Redrun's east bank. The river runs red here, and nobody will tell you why in front of the children." },
  { id: "crossroads", name: "Knuckle Crossroads", kind: "shrine", x: 0, z: 0, flat: 18, travel: true,
    blurb: "Where the Ironvale road meets the hill tracks. Someone keeps the wayshrine swept." },
  { id: "barrows", name: "The Hollow Barrows", kind: "barrow", x: -268, z: -262, flat: 30, travel: true,
    blurb: "A burial warren of the old north-folk, grassed over. The door has a lock on the wrong side." },
  { id: "cutpurse", name: "Cutpurse Hollow", kind: "camp_outlaw", x: -150, z: 230, flat: 34,
    blurb: "A sunken camp off the south track. Whatever camps down here does not want to be seen from the road." },
  { id: "seam", name: "The Warm Seam", kind: "camp_cult", x: 300, z: 300, flat: 30,
    blurb: "Ash to the treeline, warm underfoot. Things kneel out here, facing a fire that went out a long time ago." },
  { id: "watchtower", name: "The Unfinished Watchtower", kind: "ruin", x: 70, z: -190, flat: 14, travel: true,
    blurb: "A tower frame on a bald hilltop, begun in a hurry and left in a worse one." },
  { id: "kill_cairn", name: "The Kill-Cairn", kind: "den", x: -40, z: -360, flat: 16,
    blurb: "A heap of bones stacked rather than scattered. Something here keeps a tally." },
  { id: "ferry_stone", name: "The Ferry Stone", kind: "landmark", x: 0, z: 268, flat: 0,
    blurb: "A dressed Underloft stone at the water's edge. They paid the dead's coins to the river here, once." },
  { id: "greyoak_edge", name: "Greyoak Edge", kind: "shrine", x: -330, z: 40, flat: 16, travel: true,
    blurb: "Where the hills give out and Greyoak begins. The Lodge marks its trees; the trees do not seem to mind." },
  { id: "ashen_shrine", name: "Ashfen Wayshrine", kind: "shrine", x: 230, z: 210, flat: 12, travel: true,
    blurb: "An Orun shrine at the edge of the ash. The stone is warm even at night." },
  { id: "hollin_farm", name: "Hollin's Farm", kind: "farm", x: 60, z: 120, flat: 34,
    blurb: "A hill farm with more stone in its fields than barley. The Hollins have worked it four generations." },
];
export const site = (id: string) => SITES.find((s) => s.id === id)!;

/** Road polylines: the dirt tracks between the places. */
export const ROADS: [number, number][][] = [
  // The Ironvale road, from the northern horizon south to the crossroads and on.
  [[0, -520], [10, -400], [-6, -280], [20, -160], [0, -60], [0, 0], [-20, 90], [-60, 170], [-120, 210], [-150, 230]],
  // East to Redmouth, over the ford.
  [[0, 0], [60, 14], [100, 30], [140, 36], [186, 40]],
  // North-west to the barrows.
  [[0, -60], [-80, -110], [-160, -170], [-230, -230], [-268, -262]],
  // West to Greyoak.
  [[0, 0], [-90, 10], [-200, 30], [-330, 40]],
  // Redmouth south along the bank to the ash.
  [[186, 40], [190, 110], [210, 170], [230, 210], [270, 260], [300, 300]],
  // Farm lane.
  [[60, 14], [62, 70], [60, 120]],
  // Up to the watchtower.
  [[20, -160], [50, -180], [70, -190]],
];

const n1 = new Noise2D(9137);
const n2 = new Noise2D(271);
const n3 = new Noise2D(5521);

/** The Redrun's centreline x at a given z. */
export function riverX(z: number): number {
  return 128 + 34 * Math.sin(z / 140) + 14 * Math.sin(z / 47 + 1.3);
}
export function riverHalfWidth(z: number): number {
  return 11 + 4 * Math.sin(z / 90 + 2);
}
{
  const fs = SITES.find((s) => s.id === "ferry_stone")!;
  fs.x = riverX(fs.z) - riverHalfWidth(fs.z) - 5;
}

function segDist(px: number, pz: number, ax: number, az: number, bx: number, bz: number): number {
  const dx = bx - ax, dz = bz - az;
  const t = clamp(((px - ax) * dx + (pz - az) * dz) / (dx * dx + dz * dz || 1), 0, 1);
  const qx = ax + dx * t - px, qz = az + dz * t - pz;
  return Math.sqrt(qx * qx + qz * qz);
}
export function roadDist(x: number, z: number): number {
  let best = 1e9;
  for (const r of ROADS) for (let i = 0; i < r.length - 1; i++) {
    const a = r[i]!, b = r[i + 1]!;
    const d = segDist(x, z, a[0], a[1], b[0], b[1]);
    if (d < best) best = d;
  }
  return best;
}

/** Raw hills before any levelling. */
function rawHeight(x: number, z: number): number {
  const big = n1.fbm(x / 340, z / 340, 3) * 30;
  // Knobbly knuckles: ridged noise, strongest in the middle hills.
  const r = 1 - Math.abs(n2.fbm(x / 110, z / 110, 3));
  const knuckles = r * r * 22;
  const fine = n3.fbm(x / 28, z / 28, 2) * 1.6;
  // Greyoak (west) is lower, gentler ground; the ash (south-east) is flat.
  const west = smoothstep(-150, -330, x);
  const ash = smoothstep(180, 300, x) * smoothstep(160, 290, z);
  let h = 10 + big + knuckles * (1 - west * 0.6) * (1 - ash * 0.8) + fine;
  // The rim: the world's edge rises into hills you cannot cross.
  const edge = Math.max(Math.abs(x), Math.abs(z));
  h += smoothstep(HALF - 70, HALF - 5, edge) * 55;
  return h;
}

/** The finished ground height: hills, levelled sites, carved river, cut roads. */
export function terrainHeight(x: number, z: number): number {
  let h = rawHeight(x, z);
  // Sites are levelled to their own centre height.
  for (const s of SITES) {
    if (!s.flat) continue;
    const d = Math.hypot(x - s.x, z - s.z);
    if (d < s.flat * 1.6) {
      const c = siteHeight(s);
      h = lerp(h, c, smoothstep(s.flat * 1.6, s.flat, d));
    }
  }
  // River valley (after the sites, so a riverside hamlet keeps its river).
  const rd = Math.abs(x - riverX(z));
  const hw = riverHalfWidth(z);
  const bank = smoothstep(hw - 2, hw + 26, rd);
  const bed = -3.2 + smoothstep(0, hw, rd) * 2.4;
  h = lerp(bed, Math.max(h, 2.5), bank);
  // Roads ease the ground flat across their width; over the river they become a ford.
  const rdist = roadDist(x, z);
  if (rdist < 9) {
    const t = smoothstep(9, 3, rdist);
    const avg = (rawHeight(x + 6, z) + rawHeight(x - 6, z) + rawHeight(x, z + 6) + rawHeight(x, z - 6)) * 0.25;
    let target = Math.max(avg, 1.5);
    for (const s of SITES) if (s.flat && Math.hypot(x - s.x, z - s.z) < s.flat * 1.3) target = siteHeight(s);
    if (rd < hw + 12) target = Math.max(h, 0.45);
    h = lerp(h, target, t * 0.8);
  }
  return h;
}

/** Per-site levelled height, for placing buildings and props. */
export function siteHeight(s: Site): number {
  let v = siteH.get(s.id);
  if (v === undefined) { v = Math.max(rawHeight(s.x, s.z), 3); siteH.set(s.id, v); }
  return v;
}
const siteH = new Map<string, number>();

export type Biome = "hills" | "forest" | "ash" | "river" | "road";
export function biomeAt(x: number, z: number): { forest: number; ash: number; road: number; river: number } {
  const forest = clamp(smoothstep(-130, -300, x) + n2.fbm(x / 160 + 9, z / 160) * 0.35 - 0.05, 0, 1);
  const ash = smoothstep(180, 300, x) * smoothstep(160, 290, z);
  const road = smoothstep(5.5, 2.5, roadDist(x, z));
  const river = smoothstep(riverHalfWidth(z) + 10, riverHalfWidth(z) + 1, Math.abs(x - riverX(z)));
  return { forest, ash, road, river };
}

export const noiseA = n1;
export const noiseB = n2;
