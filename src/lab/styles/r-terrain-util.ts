/** Shared helpers for the R-family terrain painters: periodic noise, blob masks, periodic Voronoi slabs, tiny shape stamps. */
import { Buf, bayer, h2, mixC, SHADOW, toHex, type RL } from "./d-kit.ts";
import { TV_N, TV_TONES, type RCfg } from "./r-cfg.ts";

export const T = 24;
const VN = TV_N * TV_TONES; // v = ex * VN + tone * TV_N + shape; `ex` carries the shared column/row shore hash (r.ts)
export const shapeOf = (v: number): number => ((v % VN) % TV_N + TV_N) % TV_N;
export const toneOf = (v: number): number => Math.min(TV_TONES - 1, Math.max(0, Math.floor(((v % VN) + VN) % VN / TV_N)));
/** Shore headland (a spit of bank that pokes into the water) for one shared column/row hash 0..7; null = a plain straight bank there. Both the water tile and the land tile across the edge call this with the same hash. */
export function bumpOf(h: number): { u0: number; hw: number; ht: number; kind: number } | null {
  if (h > 4) return null; return { u0: 5 + Math.floor(h2(h, 1, 811) * 14), hw: 3 + Math.floor(h2(h, 2, 811) * 4), ht: 3 + Math.floor(h2(h, 3, 811) * 3), kind: Math.floor(h2(h, 4, 811) * 3) };
}
export const clamp = (v: number, a: number, b: number): number => (v < a ? a : v > b ? b : v);

/** Periodic value noise: tiles seamlessly at T px. */
export function vnp(x: number, y: number, cell: number, s: number): number {
  const n = Math.max(1, Math.round(T / cell)); const fx = (x / T) * n, fy = (y / T) * n; const xi = Math.floor(fx), yi = Math.floor(fy); const u = fx - xi, v = fy - yi;
  const su = u * u * (3 - 2 * u), sv = v * v * (3 - 2 * v);
  const H = (a: number, b: number): number => h2(((a % n) + n) % n, ((b % n) + n) % n, s); const a = H(xi, yi), b = H(xi + 1, yi), c = H(xi, yi + 1), d = H(xi + 1, yi + 1);
  return a + (b - a) * su + (c - a) * sv + (a - b - c + d) * su * sv;
}

/** Colour ramps darkened toward the shadow violet (canopy shade etc.). Cached. */
const dimCache = new Map<string, RL>();
export function dim(R: RL, k: number, key: string): RL {
  const ck = key + "|" + k.toFixed(2); let r = dimCache.get(ck); if (!r) { r = R.map((c) => mixC(c, SHADOW, k)); dimCache.set(ck, r); } return r;
}

/** Organic blob mask: ellipses (wider than tall, 3/4 view) kept >=2 px inside the tile, edges warped by periodic noise. */
export function blobMask(r: () => number, n: number, rmin: number, rmax: number, seed: number, out?: Uint8Array): Uint8Array {
  const m = out ?? new Uint8Array(T * T);
  for (let i = 0; i < n; i++) {
    const rx = Math.min(8.5, rmin + r() * (rmax - rmin)), ry = Math.max(1.6, rx * (0.5 + r() * 0.25)); const cx = rx + 2.5 + r() * (T - 2 * rx - 5), cy = ry + 2.5 + r() * (T - 2 * ry - 5);
    for (let y = Math.floor(cy - ry - 1); y <= Math.ceil(cy + ry + 1); y++) for (let x = Math.floor(cx - rx - 1); x <= Math.ceil(cx + rx + 1); x++) {
      const dx = (x - cx) / rx, dy = (y - cy) / ry; if (x < 2 || y < 2 || x > T - 3 || y > T - 3) continue; const wx = x, wy = y; const w = (vnp(wx, wy, 6, seed) - 0.5) * 0.7; if (dx * dx + dy * dy < 1 + w) m[wy * T + wx] = 1;
    }
  }
  return m;
}
export const at = (m: Uint8Array, x: number, y: number): number => m[(((y % T) + T) % T) * T + (((x % T) + T) % T)]!;

/** Paint a raised island (lighter material) with a broken lit rim on top and a dark pixel trailing bottom-right. */
export function island(b: Buf, m: Uint8Array, fill: number, rim: number, shade: number, seed: number, rimP = 0.7, shadeP = 0.5): void {
  for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) {
    if (at(m, x, y)) { let c = fill; if (!at(m, x, y - 1) && h2(x, y, seed) < rimP) c = rim; b.d[y * T + x] = c; }
  }
  for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) if (!at(m, x, y) && at(m, x, y - 1) && !at(m, x + 1, y) && h2(x, y, seed + 5) < shadeP) b.d[y * T + x] = shade;
}
/** Soft 1 px dither skirt around a mask (pixels outside it next to it adopt `c` on a checker). */
export function skirt(b: Buf, m: Uint8Array, c: number): void {
  for (let y = 1; y < T - 1; y++) for (let x = 1; x < T - 1; x++) if (!at(m, x, y) && (at(m, x - 1, y) || at(m, x, y - 1) || at(m, x + 1, y) || at(m, x, y + 1)) && ((x + y) & 1) === 0) b.d[y * T + x] = c;
}

/** Periodic Voronoi: nearest two seed distances (wrap-around), id of nearest. */
export interface Vor { id: Uint8Array; d1: Float32Array; d2: Float32Array }
export function voronoi(seeds: [number, number][]): Vor {
  const id = new Uint8Array(T * T), d1 = new Float32Array(T * T), d2 = new Float32Array(T * T);
  for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) {
    let a = 1e9, bb = 1e9, ai = 0;
    for (let i = 0; i < seeds.length; i++) {
      let dx = Math.abs(x - seeds[i]![0]), dy = Math.abs(y - seeds[i]![1]); if (dx > T / 2) dx = T - dx; if (dy > T / 2) dy = T - dy; const d = Math.hypot(dx, dy * 1.12);
      if (d < a) { bb = a; a = d; ai = i; } else if (d < bb) bb = d;
    }
    id[y * T + x] = ai; d1[y * T + x] = a; d2[y * T + x] = bb;
  }
  return { id, d1, d2 };
}
export const vid = (v: Vor, x: number, y: number): number => v.id[(((y % T) + T) % T) * T + (((x % T) + T) % T)]!;

/** Stamps. All take explicit colours so painters stay palette-driven. */
export function tuft(b: Buf, x: number, y: number, hi: number, mid: number, lo: number): void {
  b.set(x, y - 1, hi); b.set(x - 1, y, mid); b.set(x, y, mid); b.set(x + 1, y, hi); b.set(x, y + 1, lo); b.set(x + 1, y + 1, lo);
}
/** Little stone: lit top-left pixel, body, shadow trailing bottom-right and a contact shade on the ground. */
export function pebble(b: Buf, x: number, y: number, R: RL, big = false): void {
  if (big) { b.set(x, y, R[3]!); b.set(x + 1, y, R[3]!); b.set(x, y + 1, R[2]!); b.set(x + 1, y + 1, R[1]!); b.set(x - 1, y, R[4]!); b.set(x + 2, y + 1, R[0]!); b.set(x + 1, y + 2, R[0]!); }
  else { b.set(x, y, R[4]!); b.set(x + 1, y, R[3]!); b.set(x, y + 1, R[2]!); b.set(x + 1, y + 1, R[1]!); }
}
export function flower(b: Buf, x: number, y: number, P: RL, leaf: RL): void {
  b.set(x, y + 1, leaf[2]!); b.set(x, y + 2, leaf[1]!); b.set(x, y, P[3]!); b.set(x - 1, y, P[2]!); b.set(x + 1, y, P[4]!); b.set(x, y - 1, P[3]!); b.set(x, y, P[4]!);
}
export function clover(b: Buf, x: number, y: number, M: RL): void {
  b.set(x, y, M[4]!); b.set(x + 1, y, M[3]!); b.set(x - 1, y + 1, M[3]!); b.set(x, y + 1, M[2]!); b.set(x + 1, y + 1, M[4]!); b.set(x, y + 2, M[1]!); b.set(x + 2, y + 1, M[2]!);
}
/** A short dirt-coloured stroke used for cracks and furrow breaks. */
export function crack(b: Buf, r: () => number, x: number, y: number, len: number, dark: number, lit?: number): void {
  let cx = x, cy = y; for (let i = 0; i < len; i++) { b.set(cx, cy, dark); if (lit !== undefined) b.set(cx, cy - 1, lit); cx += 1; if (r() < 0.4) cy += r() < 0.5 ? 1 : -1; }
}
/** Moss cluster on stone: 3-6 px blob, lit top-left. */
export function mossClump(b: Buf, x: number, y: number, M: RL, n: number): void {
  const px: [number, number][] = [[0, 0], [1, 0], [0, 1], [-1, 1], [2, 1], [1, 1], [0, 2]]; for (let i = 0; i < Math.min(n, px.length); i++) { const [dx, dy] = px[i]!; b.set(x + dx, y + dy, dy === 0 ? M[4]! : dy === 1 ? M[3]! : M[2]!); }
}
export { Buf, bayer, h2, mixC, SHADOW };
export type { RCfg };

/** Every intermediate colour the terrain painters derive with mixC/dim from palette ramps, as hex, so the palette report (`StyleDef.palette`) lists what the atlas really uses. Mirrors the mix sites in r-terrain*.ts. */
export function terrainDerivedHex(cfg: RCfg): string[] {
  const R = cfg.pal.R as Record<string, RL>; const out = new Set<number>(); const add = (a: number, b: number, t: number): void => { out.add(mixC(a, b, t)); };
  const G = R.grass!, M = R.moss!, F = R.forest!, D = R.dirt!, S = R.sand!, W = R.wood!, H = R.hillrock!, P = R.plaster!, Wa = R.water!;
  add(G[2]!, G[3]!, 0.55); add(G[1]!, G[2]!, 0.55); add(M[2]!, M[3]!, 0.55); add(M[1]!, M[2]!, 0.55); add(F[1]!, F[2]!, 0.5);
  for (const base of [2, 3]) { add(D[base - 1]!, D[base]!, 0.5); add(D[base]!, D[base + 1]!, 0.55); }
  add(S[2]!, S[3]!, 0.5); add(S[3]!, S[4]!, 0.5); add(W[2]!, W[3]!, 0.45); add(W[1]!, W[2]!, 0.55);
  add(H[2]!, H[3]!, 0.4); add(H[1]!, H[2]!, 0.6); add(H[2]!, H[3]!, 0.5); const hb = mixC(H[1]!, H[2]!, 0.4); out.add(hb); add(H[2]!, H[1]!, 0.5); add(hb, H[1]!, 0.5);
  add(P[1]!, P[2]!, 0.55); add(P[2]!, P[3]!, 0.3); add(Wa[2]!, Wa[3]!, 0.55);
  for (const c of dim(M, cfg.mood.canopy * 0.22, cfg.id + "moss")) out.add(c); for (const c of dim(F, cfg.mood.canopy * 0.18, cfg.id + "for")) out.add(c);
  return [...out].map(toHex);
}
