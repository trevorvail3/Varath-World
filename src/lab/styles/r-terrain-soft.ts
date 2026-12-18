/** R terrain: soft ground bases (grass, moss, forest floor, dirt, road, sand, field). Flat tones in authored clusters, never per-pixel noise. */
import { rng } from "../kit.ts";
import { Buf, h2, pick } from "./d-kit.ts";
import type { RCfg } from "./r-cfg.ts";
import { mixC } from "./d-kit.ts";
import { T, at, blobMask, clamp, clover, crack, dim, flower, island, pebble, tuft, vnp } from "./r-terrain-util.ts";

const mid = (a: number, b: number, t = 0.5): number => mixC(a, b, t);
const bloom = (cfg: RCfg, i: number) => [cfg.pal.R.bloomWhite!, cfg.pal.R.bloomGold!, cfg.pal.R.bloomBlue!, cfg.pal.R.bloomRed!][i & 3]!;

export function paintGrass(b: Buf, cfg: RCfg, shape: number, tone: number): void {
  const G = cfg.pal.R.grass!, M = cfg.pal.R.moss!, r = rng(1013 + shape * 7919); const lush = cfg.mood.lush;
  b.rect(0, 0, T, T, G[2]!);
  // broad value drift: flat lighter / darker drifts of meadow with a dithered skirt
  const light = blobMask(r, [1, 2, 3][tone]!, 4, 7.5, 31 + shape); const dark = blobMask(r, [2, 1, 1][tone]!, 3.5, 6.5, 71 + shape);
  const gl = mid(G[2]!, G[3]!, 0.55), gd = mid(G[1]!, G[2]!, 0.55);
  island(b, dark, gd, gd, gd, 11 + shape, 0, 0);
  island(b, light, gl, G[3]!, gl, 21 + shape, 0.28, 0);
  // tufts in clusters of 2-3 with open ground between
  const nC = 2 + (lush > 0.6 ? 1 : 0);
  for (let c = 0; c < nC; c++) {
    const cx = 4 + Math.floor(r() * 16), cy = 4 + Math.floor(r() * 15); const n = 2 + (r() < 0.5 ? 1 : 0);
    for (let i = 0; i < n; i++) { const x = clamp(cx + Math.floor((r() - 0.5) * 8), 2, 21), y = clamp(cy + Math.floor((r() - 0.5) * 6), 2, 20); const onLight = at(light, x, y) && !at(dark, x, y); tuft(b, x, y, onLight ? G[4]! : G[3]!, onLight ? G[2]! : G[2]!, G[1]!); }
  }
  // short blade ticks (single dark dashes) low-density
  for (let i = 0; i < 3; i++) { const x = 2 + Math.floor(r() * 19), y = 2 + Math.floor(r() * 20); b.set(x, y, G[1]!); b.set(x + 1, y, G[1]!); }
  // authored accents, deliberately sparse
  const ax = 4 + Math.floor(r() * 15), ay = 5 + Math.floor(r() * 13);
  if (shape === 1 || shape === 5) clover(b, ax, ay, M);
  else if (shape === 2 && lush > 0.45) { flower(b, ax, ay, bloom(cfg, tone + 1), G); if (lush > 0.75) flower(b, ax + 5, ay + 3, bloom(cfg, 0), G); }
  else if (shape === 6 && lush > 0.6) { for (let i = 0; i < 3; i++) flower(b, clamp(ax + i * 3 - 3, 3, 20), clamp(ay + (i % 2) * 2, 3, 19), bloom(cfg, i * 2 + tone), G); }
  else if (shape === 3) { const L = cfg.pal.R.leafWarm!; b.set(ax, ay, L[3]!); b.set(ax + 1, ay, L[2]!); b.set(ax + 1, ay + 1, L[1]!); }
  else if (shape === 7) { pebble(b, ax, ay, cfg.pal.R.cobble!); }
}

export function paintMoss(b: Buf, cfg: RCfg, shape: number, tone: number): void {
  const M = dim(cfg.pal.R.moss!, cfg.mood.canopy * 0.22, cfg.id + "moss"), r = rng(2027 + shape * 6151);
  const S = cfg.pal.R.mossStone!, lush = cfg.mood.lush;
  b.rect(0, 0, T, T, M[2]!);
  const light = blobMask(r, [1, 2, 3][tone]!, 4, 7, 41 + shape), dark = blobMask(r, [2, 2, 1][tone]!, 4, 7, 83 + shape);
  const ml = mid(M[2]!, M[3]!, 0.55), md = mid(M[1]!, M[2]!, 0.55);
  island(b, dark, md, md, md, 5 + shape, 0, 0); island(b, light, ml, M[3]!, ml, 15 + shape, 0.28, 0);
  // mossy stones
  const ns = 1 + (shape % 2); for (let i = 0; i < ns; i++) pebble(b, 3 + Math.floor(r() * 17), 4 + Math.floor(r() * 15), S, true);
  // fern-like fronds: three-pixel fans
  for (let i = 0; i < 2; i++) { const x = 4 + Math.floor(r() * 15), y = 5 + Math.floor(r() * 14); b.set(x, y, M[4]!); b.set(x - 1, y + 1, M[3]!); b.set(x + 1, y + 1, M[3]!); b.set(x - 2, y + 2, M[2]!); b.set(x + 2, y + 2, M[2]!); b.set(x, y + 1, M[1]!); b.set(x, y + 2, M[0]!); }
  for (let i = 0; i < 4; i++) { const x = 2 + Math.floor(r() * 19), y = 2 + Math.floor(r() * 19); tuft(b, x, y, M[4]!, M[3]!, M[1]!); }
  if (shape === 5 && lush > 0.5) { const x = 5 + Math.floor(r() * 12), y = 6 + Math.floor(r() * 10); const C = cfg.pal.R.bloomRed!; b.set(x, y, C[2]!); b.set(x + 1, y, C[3]!); b.set(x, y + 1, C[1]!); b.set(x + 1, y + 1, C[0]!); b.set(x, y + 2, cfg.pal.R.bone![3]!); }
  if (shape === 2) { const x = 4 + Math.floor(r() * 14), y = 4 + Math.floor(r() * 14); clover(b, x, y, M); }
}

export function paintForest(b: Buf, cfg: RCfg, shape: number, tone: number): void {
  const can = cfg.mood.canopy; const F = dim(cfg.pal.R.forest!, can * 0.18, cfg.id + "for"), r = rng(3041 + shape * 4513); const B = cfg.pal.R.bark!, E = cfg.pal.R.ember!, L = cfg.pal.R.leafWarm!;
  b.rect(0, 0, T, T, F[2]!);
  const dark = blobMask(r, [3, 2, 1][tone]! + (can > 0.7 ? 1 : 0), 4, 7.5, 53 + shape);
  const fd = mid(F[1]!, F[2]!, 0.5); island(b, dark, fd, fd, fd, 3 + shape, 0, 0);
  // sun dapples: bright warm ellipses that thin out with canopy
  const nD = Math.max(0, Math.round((1 - can) * 2.4 + (tone === 2 ? 1 : 0) + (tone === 0 ? -1 : 0))); const dap = blobMask(r, nD, 2.4, 3.6, 91 + shape);
  for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) if (at(dap, x, y)) { b.d[y * T + x] = !at(dap, x - 1, y - 1) ? F[4]! : F[3]!; }
  // a root arcing out of the shade (some shapes)
  if (shape % 3 !== 2) {
    let x = 3 + Math.floor(r() * 5), y = 6 + Math.floor(r() * 10); const dir = r() < 0.5 ? 1 : -1; if (dir < 0) x = 21 - Math.floor(r() * 5); const len = 7 + Math.floor(r() * 5);
    for (let i = 0; i < len; i++) { b.set(x, y - 1, B[4]!); b.set(x, y, B[3]!); b.set(x, y + 1, B[1]!); x += dir; if (i % 3 === 1) y += 1; if (i % 5 === 3) y -= 1; }
  }
  // leaf litter in clusters
  const nL = 2 + (shape % 2); for (let c = 0; c < nL; c++) {
    const cx = 4 + Math.floor(r() * 15), cy = 4 + Math.floor(r() * 15); const pal = [E[2]!, L[2]!, B[3]!, E[1]!];
    for (let i = 0; i < 4; i++) { const x = clamp(cx + Math.floor((r() - 0.5) * 7), 2, 21), y = clamp(cy + Math.floor((r() - 0.5) * 5), 2, 21); const c1 = pal[Math.floor(r() * 4)]!; b.set(x, y, c1); if (r() < 0.5) b.set(x + 1, y, B[1]!); }
  }
  for (let i = 0; i < 3; i++) tuft(b, 2 + Math.floor(r() * 19), 3 + Math.floor(r() * 18), F[4]!, F[3]!, F[0]!);
  if (shape === 4) { const x = 5 + Math.floor(r() * 12), y = 6 + Math.floor(r() * 10); const C = cfg.pal.R.clay!; b.set(x, y, C[3]!); b.set(x + 1, y, C[2]!); b.set(x, y + 1, cfg.pal.R.bone![3]!); b.set(x + 1, y + 1, C[1]!); }
}

export function paintDirt(b: Buf, cfg: RCfg, shape: number, tone: number, road = false): void {
  const D = cfg.pal.R.dirt!, r = rng((road ? 7001 : 5003) + shape * 3257), P = cfg.pal.R.cobble!;
  const base = road ? 3 : 2;
  b.rect(0, 0, T, T, D[base]!);
  const light = blobMask(r, [1, 2, 3][tone]!, 3.5, 6, 61 + shape + (road ? 9 : 0)), dark = blobMask(r, [2, 1, 1][tone]! - (road ? 1 : 0), 3, 5.5, 97 + shape);
  const dd_ = mid(D[base - 1]!, D[base]!, 0.5), dl_ = mid(D[base]!, D[base + 1]!, 0.55);
  island(b, dark, dd_, dd_, dd_, 9 + shape, 0, 0);
  island(b, light, dl_, D[base + 1]!, dl_, 19 + shape, 0.3, 0);
  // dry cracks / pocks, then pebble scatter in a drift
  if (!road && shape % 2 === 0) crack(b, r, 3 + Math.floor(r() * 10), 4 + Math.floor(r() * 14), 5 + Math.floor(r() * 4), D[1]!);
  const cx = 4 + Math.floor(r() * 14), cy = 4 + Math.floor(r() * 14); const np = road ? 4 : 2 + (shape % 2);
  for (let i = 0; i < np; i++) pebble(b, clamp(cx + Math.floor((r() - 0.5) * 11), 2, 20), clamp(cy + Math.floor((r() - 0.5) * 8), 2, 20), P, !road && i === 0 && shape % 3 === 0);
  for (let i = 0; i < 3; i++) { const x = 2 + Math.floor(r() * 19), y = 2 + Math.floor(r() * 20); b.set(x, y, D[base + 1]!); b.set(x + 1, y + 1, D[base - 1]!); }
  if (!road && shape === 5) { const G = cfg.pal.R.grass!; const x = 5 + Math.floor(r() * 13), y = 6 + Math.floor(r() * 10); b.set(x, y, G[3]!); b.set(x - 1, y + 1, G[2]!); b.set(x + 1, y + 1, G[2]!); b.set(x, y + 1, G[1]!); }
}

export function paintSand(b: Buf, cfg: RCfg, shape: number, tone: number): void {
  const S = cfg.pal.R.sand!, r = rng(8009 + shape * 2699);
  b.rect(0, 0, T, T, S[3]!);
  const lo = blobMask(r, [3, 2, 1][tone]!, 4, 8, 29 + shape), hi = blobMask(r, [1, 2, 3][tone]!, 4, 7, 67 + shape);
  const sl = mid(S[2]!, S[3]!, 0.5), sh = mid(S[3]!, S[4]!, 0.5);
  island(b, lo, sl, sl, sl, 7 + shape, 0, 0); island(b, hi, sh, sh, sh, 13 + shape, 0, 0);
  // wind ripples: curved dashed crests, a lit lip under a shaded line
  const nR = 2 + (shape % 2);
  for (let c = 0; c < nR; c++) {
    const x0 = 2 + Math.floor(r() * 10), y0 = 4 + Math.floor(r() * 16), len = 6 + Math.floor(r() * 6); let y = y0;
    for (let i = 0; i < len; i++) { const x = x0 + i; if (x > 21) break; if (i % 7 === 6) continue; b.set(x, y, S[2]!); b.set(x, y + 1, S[4]!); if (i % 3 === 2) y += r() < 0.5 ? 1 : 0; }
  }
  if (shape === 4 || shape === 7) { const x = 4 + Math.floor(r() * 15), y = 5 + Math.floor(r() * 14); b.set(x, y, cfg.pal.R.bone![4]!); b.set(x + 1, y, cfg.pal.R.clay![4]!); b.set(x, y + 1, S[1]!); }
  if (shape === 2 || shape === 6) pebble(b, 4 + Math.floor(r() * 15), 5 + Math.floor(r() * 14), cfg.pal.R.cobble!);
  if (shape === 0 && cfg.mood.lush > 0.5) { const G = cfg.pal.R.grassDry!; const x = 4 + Math.floor(r() * 15), y = 6 + Math.floor(r() * 12); b.set(x, y - 1, G[4]!); b.set(x + 1, y - 1, G[3]!); b.set(x, y, G[3]!); b.set(x + 1, y, G[2]!); b.set(x, y + 1, G[1]!); }
}

/** Tilled furrows run east-west on a fixed 6 px period so neighbouring tiles continue each other; crop stage follows the tone patch. */
export function paintField(b: Buf, cfg: RCfg, shape: number, tone: number): void {
  const D = cfg.pal.R.dirt!, G = cfg.pal.R.leaf!, r = rng(9011 + shape * 1777);
  const prof = [D[4]!, D[3]!, D[3]!, D[2]!, D[1]!, D[1]!];
  for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) b.d[y * T + x] = prof[y % 6]!;
  // broken, hand-turned clods: lit crumbs on the ridge, dark crumbs in the furrow
  for (let i = 0; i < 9; i++) { const x = 1 + Math.floor(r() * 22), row = Math.floor(r() * 4); const y = row * 6 + (r() < 0.5 ? 1 : 4); if (y >= T) continue; b.set(x, y, y % 6 === 4 ? D[0]! : D[4]!); }
  for (let i = 0; i < 2; i++) { const x = 2 + Math.floor(r() * 17), y = 4 + 6 * Math.floor(r() * 4); if (y < T) b.hline(x, y, 2 + Math.floor(r() * 2), D[2]!); }
  // seedlings along the ridge crown (y % 6 === 2)
  const stage = tone; const phase = shape % 4;
  for (let row = 0; row < 4; row++) for (let x = 2 + ((phase + row) % 4); x < T - 1; x += 4) {
    const y = row * 6 + 2; if (h2(x, row, shape) < 0.12) continue;
    if (stage === 0) { b.set(x, y, G[3]!); b.set(x, y + 1, G[1]!); }
    else if (stage === 1) { b.set(x, y - 1, G[4]!); b.set(x - 1, y, G[3]!); b.set(x + 1, y, G[3]!); b.set(x, y, G[2]!); b.set(x, y + 1, G[1]!); }
    else { b.set(x, y - 2, G[4]!); b.set(x - 1, y - 1, G[3]!); b.set(x + 1, y - 1, G[4]!); b.set(x - 1, y, G[2]!); b.set(x + 1, y, G[3]!); b.set(x, y - 1, G[3]!); b.set(x, y, G[2]!); b.set(x, y + 1, G[0]!); b.set(x + 1, y + 1, G[0]!); }
  }
  void pick; void vnp;
}
