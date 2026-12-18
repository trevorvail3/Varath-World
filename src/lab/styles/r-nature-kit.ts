/** Shared helpers for the R nature painters: authored leaf clumps, limbs, faceted boulders. All colour comes from the ramps passed in. */
import { Buf, capsule, pick, h2, vn, mixC, lamb, lt, poly, type RL } from "./d-kit.ts";
import type { Sprite } from "../kit.ts";

export const T = 24;
export function sprite(w: number, h: number, f: (b: Buf) => void): Sprite { const b = new Buf(w, h); f(b); return { c: b.toCanvas(), ax: w >> 1, ay: h }; }
export const mixR = (a: RL, b: RL, t: number): RL => a.map((c, i) => mixC(c, b[Math.min(i, b.length - 1)]!, t));
export const clampN = (v: number, a: number, b: number): number => Math.max(a, Math.min(b, v));

export interface ClumpOpts { bias?: number; sw?: number; f?: number; dens?: number; fill?: number }
/** A lobed leaf cluster: scalloped silhouette (low-frequency lobes, never per-pixel jitter), lit top-left, dark underside, bright rim, authored leaf sprigs. */
export function clump(b: Buf, cx: number, cy: number, rx: number, ry: number, Rm: RL, seed: number, o: ClumpOpts = {}): void {
  const n = Rm.length, bias = o.bias ?? 0, f = o.f ?? 0, dens = o.dens ?? 0.7; const sa = h2(seed, 1, 7) * 6.28, sb = h2(seed, 2, 7) * 6.28, sc = h2(seed, 3, 7) * 6.28;
  const rr = (dx: number, dy: number): number => { const th = Math.atan2(dy, dx); return Math.hypot(dx, dy) / (1 + 0.12 * Math.sin(3 * th + sa) + 0.08 * Math.sin(5 * th + sb) + 0.05 * Math.sin(8 * th + sc)); };
  const ccx = cx + (o.sw ? f * o.sw : 0);
  for (let y = Math.floor(cy - ry - 2); y <= Math.ceil(cy + ry + 2); y++) for (let x = Math.floor(ccx - rx - 2); x <= Math.ceil(ccx + rx + 2); x++) {
    const dx = (x - ccx) / rx, dy = (y - cy) / ry; const r = rr(dx, dy); if (r > 1) continue; const nx = clampN(dx, -1, 1), ny = clampN(dy, -1, 1);
    let t = lt(lamb(nx * 0.85, ny * 0.85), n, bias); if (ny > 0.42 && r > 0.66) t = Math.min(t, 0.5 + (1 - r) * 2); if (r > 0.86 && dx + dy < -0.55) t = Math.max(t, n - 1.5); if (r > 0.9 && dx + dy > 0.5) t = Math.min(t, 0.2);
    b.set(x, y, pick(Rm, t, x, y, 0.3));
  }
  // leaf sprigs on a jittered grid: bright 3-px arcs in the lit half, dark pairs in the shade
  for (let gy = Math.floor(cy - ry + 1); gy < cy + ry - 1; gy += 3) for (let gx = Math.floor(ccx - rx + 1); gx < ccx + rx - 1; gx += 3) {
    const jx = gx + Math.floor(h2(gx, gy, seed) * 3) - 1, jy = gy + Math.floor(h2(gy, gx, seed + 1) * 3) - 1; const dx = (jx - ccx) / rx, dy = (jy - cy) / ry; if (rr(dx, dy) > 0.82) continue;
    if (h2(gx, gy, seed + 5) > dens) continue; const shift = h2(gx, gy, seed + 9) > 0.4 ? f : 0; const x = jx + shift, y = jy; if (!b.has(x, y)) continue;
    if (dx + dy < 0.1) { const hi = f && h2(gx, gy, seed + 11) > 0.6 ? n - 2 : n - 1; b.set(x, y, Rm[hi]!); b.set(x + 1, y, Rm[n - 2]!); if (b.has(x, y + 1)) b.set(x, y + 1, Rm[n - 3]!); }
    else if (dx + dy > 0.3) { b.set(x, y, Rm[0]!); b.set(x + 1, y, Rm[1]!); }
  }
}
/** Bark limb: tapered capsule with vertical streak grain (authored, not noise). */
export function limb(b: Buf, x0: number, y0: number, x1: number, y1: number, r0: number, r1: number, Rm: RL, seed: number, bias = 0): void {
  capsule(b, x0, y0, x1, y1, r0, Rm, { r1, bias, edge: true, tex: (x, y) => (h2(x, y >> 2, seed) > 0.76 ? -0.9 : 0) + (h2(x >> 1, y, seed + 2) > 0.93 ? 0.5 : 0) });
}
/** Moss patch painted only onto existing pixels, clustered by value noise. */
export function mossPatch(b: Buf, x: number, y: number, w: number, h: number, M: RL, seed: number, thr = 0.5): void {
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const xx = x + i, yy = y + j; if (!b.has(xx, yy)) continue; const q = vn(xx / 2.2, yy / 2.2, seed); if (q > thr) b.set(xx, yy, q > thr + 0.2 ? M[3]! : M[2]!); else if (q > thr - 0.08) b.set(xx, yy, M[1]!); }
}
/** Faceted stone block: lit top plane, lit front-left plane, shaded right plane, deep base row, stratified lines, 1-px rim. verts = chunky polygon. */
export function stoneBlock(b: Buf, pts: [number, number][], Rm: RL, seed: number, o: { ridge?: number; topY?: number; strata?: number } = {}): void {
  let mnx = 1e9, mxx = -1e9, mny = 1e9, mxy = -1e9; for (const [x, y] of pts) { mnx = Math.min(mnx, x); mxx = Math.max(mxx, x); mny = Math.min(mny, y); mxy = Math.max(mxy, y); }
  const ridge = mnx + (mxx - mnx) * (o.ridge ?? 0.58), topY = mny + (mxy - mny) * (o.topY ?? 0.3), st = o.strata ?? 4; const n = Rm.length;
  poly(b, pts, (x, y) => {
    if (y < topY) return (x + y) % 5 === 0 && h2(x, y, seed) > 0.4 ? Rm[n - 2]! : (x < ridge ? Rm[n - 2]! : Rm[n - 3]!);
    if (y >= mxy - 1) return Rm[0]!;
    const line = (y - topY) % st === st - 1 && h2((y / st) | 0, seed, 3) > 0.25 && ((x + (y / st | 0) * 3) % 9 > 1);
    if (x < ridge) return line ? Rm[2]! : (x < mnx + 2 ? Rm[n - 2]! : Rm[3]!);
    return line ? Rm[0]! : (x > mxx - 2 ? Rm[0]! : Rm[1]!);
  });
  // shadow-side rim and lit left rim
  for (let y = Math.floor(mny); y <= Math.ceil(mxy); y++) for (let x = Math.floor(mnx); x <= Math.ceil(mxx); x++) { if (!b.has(x, y)) continue; if (!b.has(x - 1, y) && y >= topY - 1) b.set(x, y, Rm[n - 2]!); if (!b.has(x, y - 1)) b.set(x, y, Rm[n - 1]!); }
}
/** Rounded boulder from a chunky 8-vertex polygon (vertex radii authored by seed). */
export function boulder(b: Buf, cx: number, cy: number, rx: number, ry: number, Rm: RL, seed: number, o: { ridge?: number; topY?: number; strata?: number } = {}): void {
  const pts: [number, number][] = []; for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2 + 0.3; const k = 0.86 + h2(i, seed, 4) * 0.2; pts.push([cx + Math.cos(a) * rx * k, cy + Math.sin(a) * ry * k]); }
  stoneBlock(b, pts, Rm, seed, o);
}

/** Ramps the nature painters use, typed as present (the palette record is string-keyed). */
export type NatRampName = "leaf" | "meadow" | "grass" | "pine" | "forest" | "moss" | "bark" | "weathered" | "hillrock" | "knuckle" | "stone" | "mossStone" | "wood" | "thatch" | "bone" | "slate" | "leafWarm" | "bloomRed" | "bloomGold" | "bloomBlue" | "bloomWhite" | "cobble" | "clay" | "brass" | "fire" | "iron" | "leather" | "sand" | "roof" | "water" | "deepwater";
export const natRamps = (r: unknown): Record<NatRampName, RL> => r as Record<NatRampName, RL>;
