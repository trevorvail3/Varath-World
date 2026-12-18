/** R terrain: hard surfaces (flagstone, cobble, planks, hill rock + cliff face, city / room walls) and water. */
import { rng } from "../kit.ts";
import { Buf, bayer, h2, mixC, SHADOW } from "./d-kit.ts";
import type { RCfg } from "./r-cfg.ts";
import { T, blobMask, clamp, island, mossClump, vnp, voronoi, vid } from "./r-terrain-util.ts";

/** Seeds: fixed border anchors (identical in every variant so slab joints line up across tiles) + interior seeds that vary. */
function seedsWith(anch: [number, number][], r: () => number, nInt: number, minD: number): [number, number][] {
  const s = anch.slice(); let tries = 0;
  while (s.length < anch.length + nInt && tries++ < 60) {
    const x = 5 + r() * 14, y = 5 + r() * 14; if (s.every(([a, b]) => { let dx = Math.abs(a - x), dy = Math.abs(b - y); if (dx > 12) dx = 24 - dx; if (dy > 12) dy = 24 - dy; return Math.hypot(dx, dy) > minD; })) s.push([x, y]);
  }
  return s;
}
const wrapD = (a: number): number => { let d = a; if (d > 12) d -= 24; if (d < -12) d += 24; return d; };

export function paintFlag(b: Buf, cfg: RCfg, shape: number, tone: number): void {
  const S = cfg.pal.R.stone!, M = cfg.pal.R.mossStone!, r = rng(11003 + shape * 3187), weather = cfg.mood.weather;
  const anch: [number, number][] = [[0, 4], [0, 12.5], [0, 20], [6, 0], [14.5, 0], [19.5, 0]]; const seeds = seedsWith(anch, r, 3, 6.5); const vor = voronoi(seeds);
  const sIdx = seeds.map((_, i) => (i < anch.length ? 2 : (r() < 0.3 + (tone === 2 ? 0.25 : 0) - (tone === 0 ? 0.2 : 0) ? 3 : 2)));
  for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) {
    const id = vor.id[y * T + x]!; const rt = vid(vor, x + 1, y), dn = vid(vor, x, y + 1), lf = vid(vor, x - 1, y), up = vid(vor, x, y - 1); let c: number;
    if (rt !== id || dn !== id) c = S[0]!; else if (lf !== id || up !== id) c = S[Math.min(4, sIdx[id]! + 1)]!;
    else { const sx = seeds[id]![0], sy = seeds[id]![1]; const q = wrapD(x - sx) * 0.6 + wrapD(y - sy) * 0.8; c = q < -3.2 ? S[Math.min(4, sIdx[id]! + 1)]! : q > 4.2 ? S[sIdx[id]! - 1]! : S[sIdx[id]!]!; }
    b.d[y * T + x] = c;
  }
  // a hairline crack in one slab, and moss creeping along the joints with weathering
  if (shape % 3 === 1) { let x = 8 + Math.floor(r() * 7), y = 8 + Math.floor(r() * 6); for (let i = 0; i < 5; i++) { b.set(x, y, S[1]!); x += 1; if (i % 2) y += 1; } }
  if (weather > 0.2) for (let y = 1; y < T - 1; y++) for (let x = 1; x < T - 1; x++) { if (b.d[y * T + x] === S[0]! && vnp(x, y, 8, 120 + shape) > 1 - weather * 0.5) { b.set(x, y, M[2]!); if (b.get(x, y - 1) !== S[0]! && h2(x, y, shape) < 0.5) b.set(x, y - 1, M[3]!); } }
}

export function paintCobble(b: Buf, cfg: RCfg, shape: number, tone: number): void {
  const C = cfg.pal.R.cobble!, M = cfg.pal.R.mossStone!, D = cfg.pal.R.dirt!, r = rng(13007 + shape * 2713), weather = cfg.mood.weather;
  b.rect(0, 0, T, T, C[0]!);
  const missing = shape === 3 && weather > 0.35;
  for (let row = 0; row < 4; row++) {
    const y0 = row * 6; const cross = row % 2 === 1;
    // partition widths: even rows start/end on the tile border; odd rows carry a half-stone across each border
    const total = cross ? 16 : 24; const ws: number[] = []; let rem = total;
    while (rem > 0) { let w = 5 + Math.floor(r() * 4); if (rem - w < 5) w = rem; ws.push(w); rem -= w; }
    const xs: { x0: number; x1: number; fixed: boolean }[] = []; let x = cross ? 4 : 0;
    if (cross) { xs.push({ x0: 0, x1: 4, fixed: true }); }
    for (const w of ws) { xs.push({ x0: x, x1: x + w, fixed: false }); x += w; }
    if (cross) xs.push({ x0: 20, x1: 24, fixed: true });
    xs.forEach((st, si) => {
      const base = st.fixed ? 2 : (r() < 0.22 + (tone === 2 ? 0.18 : 0) - (tone === 0 ? 0.15 : 0) ? 3 : r() < 0.18 ? 1 : 2);
      const hole = missing && !st.fixed && si === 2 && row === 1;
      for (let j = 0; j < 5; j++) for (let i = st.x0; i < st.x1; i++) {
        const lastX = i === st.x1 - 1, firstX = i === st.x0; let c = C[base]!;
        const cutL = firstX && !(st.fixed && st.x0 === 0), cutR = lastX && !(st.fixed && st.x1 === 24);
        if ((j === 0 || j === 4) && (cutL || cutR)) { continue; }
        if (j === 0) c = C[Math.min(4, base + 1)]!; else if (firstX && !(st.fixed && st.x0 === 0)) c = C[Math.min(4, base + 1)]!; else if (j === 4) c = C[Math.max(0, base - 1)]!; else if (lastX && !(st.fixed && st.x1 === 24)) c = C[Math.max(0, base - 1)]!;
        if (hole) c = j === 0 ? D[2]! : j >= 3 ? D[0]! : D[1]!;
        b.set(i, y0 + j, c);
      }
      if (!hole && !st.fixed && r() < 0.5) b.set(st.x0 + 2, y0 + 2, C[Math.min(4, base + 1)]!);
    });
  }
  if (weather > 0.2) for (let y = 1; y < T - 1; y++) for (let x = 1; x < T - 1; x++) if (b.d[y * T + x] === C[0]! && vnp(x, y, 8, 140 + shape) > 1 - weather * 0.55) { b.set(x, y, M[2]!); if (h2(x, y, 3) < 0.4) b.set(x, y - 1, M[3]!); }
  if (shape === 6) { const G = cfg.pal.R.grass!; const x = 5 + Math.floor(r() * 13), y = 6 + Math.floor(r() * 12); if (b.d[y * T + x] === C[0]!) { b.set(x, y, G[3]!); b.set(x, y - 1, G[4]!); b.set(x + 1, y, G[2]!); } }
}

/** Interior floor boards. Row tones are global per board row so tiles join; the interior joints and a mid-board tone swap are authored per variant. */
export function paintPlanks(b: Buf, cfg: RCfg, shape: number, tone: number): void {
  const W = cfg.pal.R.wood!, r = rng(15013 + shape * 1999); const wa = mixC(W[2]!, W[3]!, 0.45), wb = mixC(W[1]!, W[2]!, 0.55); const rowTone = [wa, W[2]!, wa, W[2]!];
  for (let k = 0; k < 4; k++) {
    const y0 = k * 6; const j1 = 4 + Math.floor(r() * 16); const alt = (shape + k + tone) % 3 === 0 ? wb : (shape + k) % 3 === 1 ? wa : W[2]!;
    for (let x = 0; x < T; x++) {
      const base = rowTone[k]!; const c0 = x >= j1 && x < j1 + 9 + ((shape + k) % 5) ? alt : base;
      for (let j = 0; j < 5; j++) b.set(x, y0 + j, j === 0 ? W[3]! : j === 4 ? W[1]! : c0);
      b.set(x, y0 + 5, W[0]!);
    }
    for (let j = 0; j < 5; j++) b.set(j1, y0 + j, W[1]!);
    // two grain strokes per board, low contrast, following the board
    for (let g = 0; g < 2; g++) { const gx = Math.floor(r() * 16), gy = y0 + 1 + Math.floor(r() * 3), gl = 4 + Math.floor(r() * 5); for (let i = 0; i < gl; i++) { const px = gx + i; if (px >= T || px === j1) break; b.set(px, gy, gy === y0 + 3 ? W[1]! : wb); } }
    if (r() < 0.18) { const kx = 3 + Math.floor(r() * 17); b.set(kx, y0 + 2, W[1]!); b.set(kx + 1, y0 + 2, W[0]!); b.set(kx, y0 + 1, wb); }
  }
}

/** Hill outcrop. Plateau: flat slabs with lit chamfers and cracks. With `cliff`, the lower 9 rows are a shaded south-facing stratified face. */
export const CLIFF_Y = 9; // face height = T - CLIFF_Y = 15 rows (was 9): a cliff reads as a wall of stone, not a ledge
export function paintRock(b: Buf, cfg: RCfg, shape: number, tone: number, cliff: boolean): void {
  const H = cfg.pal.R.hillrock!, M = cfg.pal.R.mossStone!, G = cfg.pal.R.moss!, r = rng(17011 + shape * 3541), weather = cfg.mood.weather;
  b.rect(0, 0, T, T, H[2]!);
  const hl = mixC(H[2]!, H[3]!, 0.4), hd = mixC(H[1]!, H[2]!, 0.6);
  if (tone !== 1) { const m = blobMask(r, 1, 5, 8, 17 + shape); island(b, m, tone === 2 ? hl : hd, tone === 2 ? hl : hd, tone === 2 ? hl : hd, 8 + shape, 0, 0); }
  // strata: dashed east-west joints on fixed rows (so they continue across tiles), a dark joint over a lit lower lip
  const rowsY = [4, 11, 18].map((ry, k) => clamp(ry + ((shape * 3 + k * 5 + tone * 2) % 7) - 3, 2, 20)); rowsY.forEach((ry, k) => { // per-variant row offsets: the plateau no longer reads as ruled lines every 24 px
    if (cliff && ry > 6) return; if ((shape + k) % 3 === 2) return; let x = Math.floor(r() * 6);
    while (x < T) { const len = 4 + Math.floor(r() * 8); for (let i = 0; i < len && x + i < T; i++) { b.set(x + i, ry, H[1]!); b.set(x + i, ry + 1, H[3]!); } x += len + 3 + Math.floor(r() * 7); }
  });
  // fracture lines: a dark crack with its lit lower lip, drifting east-west with the strata, one with a side branch
  const nCr = [0, 1, 1, 2, 0, 1, 1, 0][shape]!;
  for (let c = 0; c < nCr; c++) {
    let x = 2 + Math.floor(r() * 6), y = 3 + Math.floor(r() * (cliff ? 3 : 16)); const len = 9 + Math.floor(r() * 8); const dirY = r() < 0.5 ? 1 : -1;
    for (let i = 0; i < len && x < T - 2; i++) { b.set(x, y, H[0]!); b.set(x, y + 1, H[3]!); if (i === Math.floor(len / 2) && c === 0) { b.set(x, y - 1, H[0]!); b.set(x + 1, y - 2, H[0]!); } x++; if (r() < 0.38) y = clamp(y + dirY, 2, cliff ? CLIFF_Y - 3 : 20); }
  }
  if (shape === 6) { const y = 4 + Math.floor(r() * (cliff ? 3 : 14)), x0 = 3 + Math.floor(r() * 6); for (let i = 0; i < 12; i++) { b.set(x0 + i, y, H[1]!); b.set(x0 + i + 1, y + 1, H[3]!); } }
  if (shape === 7 || shape === 4) { const cx = 6 + Math.floor(r() * 10), cy = 4 + Math.floor(r() * (cliff ? 3 : 11)); for (let i = 0; i < 4; i++) { const px = cx + Math.floor((r() - 0.5) * 8), py = cy + Math.floor((r() - 0.5) * 5); b.set(px, py, H[4]!); b.set(px + 1, py, H[2]!); b.set(px, py + 1, H[1]!); b.set(px + 1, py + 1, SHADOW); } }
  // embedded boulders: domed, lit top-left, with contact shade
  const nB = cliff ? 0 : shape === 2 ? 1 : shape === 5 ? 1 : 0; for (let i = 0; i < nB; i++) {
    const bx = 5 + Math.floor(r() * 12), by = 4 + Math.floor(r() * (cliff ? 6 : 13));
    const rows = [[-1, 3], [0, 5], [1, 5], [2, 4]]; rows.forEach(([dy, w], k) => { for (let dx = 0; dx < w!; dx++) b.set(bx + dx - (k === 0 ? -1 : 0), by + dy!, k === 0 ? H[4]! : k === 3 ? H[1]! : dx === 0 ? H[3]! : dx >= w! - 1 ? H[1]! : H[2]!); });
    b.set(bx + 5, by + 2, SHADOW); b.set(bx + 4, by + 3, SHADOW); b.set(bx + 3, by + 3, SHADOW); b.set(bx + 1, by + 1, H[4]!);
  }
  // lichen / moss on the weathered top, clustered along cracks
  const nM = Math.round(weather * 1.4 + (shape % 4 === 1 ? 1 : 0)); for (let i = 0; i < nM; i++) { const x = 3 + Math.floor(r() * 17), y = 3 + Math.floor(r() * (cliff ? 4 : 16)); mossClump(b, x, y, M, 4 + Math.floor(r() * 3)); }
  if (shape === 5) { const x = 5 + Math.floor(r() * 12), y = 4 + Math.floor(r() * (cliff ? 3 : 12)); b.set(x, y, G[3]!); b.set(x - 1, y + 1, G[2]!); b.set(x + 1, y + 1, G[3]!); b.set(x, y + 1, G[1]!); }
  if (!cliff) return;
  // ---- cliff face (south-facing, in half shade): lit lip, two stratified bands staggered like ledgestone, dark foot ----
  const hb = mixC(H[1]!, H[2]!, 0.4), hl2 = mixC(H[2]!, H[3]!, 0.5);
  for (let x = 0; x < T; x++) { b.set(x, CLIFF_Y, H[4]!); b.set(x, CLIFF_Y + 1, H[3]!); }
  for (let i = 0; i < 4; i++) { const x = 3 + Math.floor(r() * 18); b.set(x, CLIFF_Y, H[3]!); if (r() < 0.5) b.set(x + 1, CLIFF_Y, H[3]!); }
  // stacked ledge bands (4 rows each, a dark joint over a lit lower lip), staggered block breaks per band, darker toward the foot
  const footY = T - 3; let y = CLIFF_Y + 2, band = 0;
  while (y < footY) {
    const hh = Math.min(4, footY - y), depth = y > CLIFF_Y + 9 ? 1 : 0; const tone = (band % 2 ? hb : H[2]!) as number;
    for (let j = 0; j < hh; j++) for (let x = 0; x < T; x++) b.set(x, y + j, j === 0 && !depth ? (band % 2 ? H[2]! : hl2) : depth ? mixC(tone, H[1]!, 0.5) : tone);
    if (y + hh < footY) { for (let x = 0; x < T; x++) b.set(x, y + hh, H[0]!); }
    const nA = 2 + ((shape + band) % 2); for (let k = 0; k < nA; k++) { const x = 3 + Math.floor(((k + 0.15 + r() * 0.6) * 18) / nA); for (let j = 0; j < hh; j++) { b.set(x, y + j, H[0]!); b.set(x + 1, y + j, j === 0 ? H[3]! : depth ? H[1]! : H[2]!); } }
    for (let k = 0; k < 2; k++) { const x = 2 + Math.floor(r() * 19), j = 1 + Math.floor(r() * (hh - 1)); b.set(x, y + j, H[3]!); if (r() < 0.5) b.set(x + 1, y + j, H[2]!); }
    y += hh + 1; band++;
  }
  for (let x = 0; x < T; x++) { b.set(x, footY, H[0]!); b.set(x, footY + 1, H[1]!); b.set(x, footY + 2, bayer(x, 7) < 0.6 ? H[0]! : H[1]!); }
  for (let k = 0; k < 2; k++) { const x = 5 + Math.floor(((k + 0.2 + r() * 0.5) * 14) / 2); b.set(x, footY + 1, H[0]!); b.set(x + 1, footY + 1, H[2]!); }
  // moss dribbling over the lip, hanging roots / drips
  if (weather > 0.25) { const n = 1 + Math.round(weather * 2); for (let i = 0; i < n; i++) { const x = 3 + Math.floor(r() * 17); b.set(x, CLIFF_Y, G[3]!); b.set(x + 1, CLIFF_Y, G[2]!); b.set(x, CLIFF_Y + 1, G[2]!); if (r() < 0.6) b.set(x, CLIFF_Y + 2, G[1]!); } }
}

/** City wall (outdoor): dressed stone, battlement merlons on a walkway cap and a masonry face where nothing stands to the south. Interior: plank-and-plaster room wall. */
export const WALL_FACE = 1, WALL_INT = 2, WALL_L = 4, WALL_R = 8;
export function paintWall(b: Buf, cfg: RCfg, shape: number, tone: number, flags: number): void {
  const face = (flags & WALL_FACE) !== 0, interior = (flags & WALL_INT) !== 0; const r = rng(19013 + shape * 1511); const weather = cfg.mood.weather;
  if (interior) return paintRoomWall(b, cfg, shape, tone, flags, r);
  const S = cfg.pal.R.stone!, M = cfg.pal.R.mossStone!, Cb = cfg.pal.R.cobble!;
  if (!face) {
    // walkway top: long flags in running bond, lit kerb on the north edge
    b.rect(0, 0, T, T, S[2]!);
    for (let k = 0; k < 4; k++) { const y = k * 6 + 5; for (let x = 0; x < T; x++) b.set(x, y, S[1]!); const off = (k % 2) * 6; for (let x = off; x < T; x += 12) { for (let j = 0; j < 5; j++) b.set(x, k * 6 + j, S[1]!); b.set(x + 1, k * 6, S[3]!); } for (let x = 0; x < T; x++) b.set(x, k * 6, S[3]!); }
    return;
  }
  // walkway between merlons (crenel gaps show the paved walk beyond), then the front parapet and masonry face
  for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) b.d[y * T + x] = S[2]!;
  for (let x = 0; x < T; x++) { b.set(x, 0, Cb[3]!); b.set(x, 1, Cb[2]!); b.set(x, 2, Cb[2]!); b.set(x, 3, Cb[1]!); b.set(x, 4, Cb[1]!); b.set(x, 5, Cb[2]!); b.set(x, 6, Cb[1]!); }
  for (let x = 0; x < T; x++) {
    const m = x % 12; const merlon = m <= 6;
    if (merlon) {
      for (let y = 0; y <= 6; y++) { let c = S[3]!; if (y === 0) c = S[4]!; else if (y === 1) c = S[3]!; else if (y >= 5) c = S[2]!; if (m === 0) c = y === 0 ? S[4]! : S[4]!; if (m === 6) c = S[1]!; if (y === 6) c = S[1]!; b.set(x, y, c); }
      if (m === 3 && y2(shape, x)) { b.set(x, 3, S[2]!); }
      b.set(x, 7, S[0]!); // merlon foot shadow on the parapet
    } else { if (m === 7) { for (let y = 0; y <= 6; y++) b.set(x, y, S[1]!); } b.set(x, 7, S[3]!); }
  }
  for (let x = 0; x < T; x++) { b.set(x, 8, S[4]!); }
  // masonry face: three 5 px courses of 12 px ashlar blocks, alternate courses offset by 6 px
  for (let c = 0; c < 3; c++) {
    const y0 = 9 + c * 5; const off = (c % 2) * 6;
    for (let x = 0; x < T; x++) {
      const bx = Math.floor((x + 12 - off) / 12); const lx = (x + 12 - off) % 12; const crossing = (off === 6) && (x < 6 || x >= 18);
      const bt = crossing ? 2 : (h2(bx, c, shape) < 0.25 + (tone === 2 ? 0.2 : 0) - (tone === 0 ? 0.15 : 0) ? 3 : h2(bx, c, shape + 9) < 0.2 ? 1 : 2);
      for (let j = 0; j < 5; j++) {
        let col = S[bt]!; if (j === 0) col = S[Math.min(4, bt + 1)]!; else if (j === 4) col = S[0]!; else if (lx === 0) col = S[Math.min(4, bt + 1)]!; else if (lx === 11) col = S[Math.max(0, bt - 1)]!;
        if (lx === 0 && j === 4) col = S[0]!; b.set(x, y0 + j, col);
      }
      if (lx === 0) for (let j = 0; j < 4; j++) b.set(x, y0 + j, S[0]!);
    }
  }
  for (let x = 0; x < T; x++) { b.set(x, T - 1, S[0]!); if (bayer(x, 5) < 0.5) b.set(x, T - 2, S[0]!); }
  // wind-chipped blocks, weather stains and moss at the foot
  for (let i = 0; i < 3; i++) { const x = 2 + Math.floor(r() * 20), y = 10 + Math.floor(r() * 12); b.set(x, y, S[1]!); b.set(x + 1, y + 1, S[1]!); }
  const nM = Math.round(weather * 3); for (let i = 0; i < nM; i++) { const x = 2 + Math.floor(r() * 19); b.set(x, T - 3, M[3]!); b.set(x + 1, T - 3, M[2]!); b.set(x, T - 2, M[2]!); b.set(x, T - 4, M[4]!); if (r() < 0.5) { b.set(x, T - 5, M[3]!); } }
  if ((flags & WALL_L) !== 0) for (let y = 9; y < T; y++) b.set(0, y, S[4]!);
  if ((flags & WALL_R) !== 0) for (let y = 9; y < T; y++) b.set(T - 1, y, S[0]!);
}
const y2 = (shape: number, x: number): boolean => (shape + (x >> 3)) % 2 === 0;

function paintRoomWall(b: Buf, cfg: RCfg, shape: number, _tone: number, flags: number, r: () => number): void {
  const P = cfg.pal.R.plaster!, W = cfg.pal.R.wood!, weather = cfg.mood.weather; const pm = mixC(P[1]!, P[2]!, 0.55), pl = mixC(P[2]!, P[3]!, 0.3); const face = (flags & WALL_FACE) !== 0;
  if (!face) { b.rect(0, 0, T, T, W[0]!); for (let x = 0; x < T; x++) { b.set(x, 0, W[1]!); } for (let k = 0; k < 4; k++) for (let x = (k % 2) * 7; x < T; x += 14) b.vline(x, k * 6, 6, W[1]!); return; }
  // ceiling beam cap (dark), then plaster between studs, then a plank wainscot
  for (let x = 0; x < T; x++) { b.set(x, 0, W[2]!); b.set(x, 1, W[3]!); b.set(x, 2, W[2]!); b.set(x, 3, W[1]!); b.set(x, 4, W[0]!); }
  for (let y = 5; y < 18; y++) for (let x = 0; x < T; x++) { let c = pm; const gl = vnp(x, y, 12, 200 + shape); if (gl > 0.7) c = pl; else if (gl < 0.24) c = P[1]!; if (y === 5) c = P[0]!; else if (y === 6) c = P[1]!; b.set(x, y, c); }
  for (let x = 0; x < T; x++) { b.set(x, 18, W[4]!); b.set(x, 19, W[2]!); }
  for (let y = 20; y < T; y++) for (let x = 0; x < T; x++) { const board = x % 4; let c = W[2]!; if (board === 0) c = W[3]!; else if (board === 3) c = W[1]!; if (y === 20) c = W[3]!; if (y >= T - 2) c = W[0]!; b.set(x, y, c); }
  // timber studs every 12 px
  for (let x = 0; x < T; x++) { const m = x % 12; if (m === 5 || m === 6) for (let y = 5; y < 20; y++) b.set(x, y, m === 5 ? W[2]! : W[1]!); }
  // hairline cracks and damp stains scale with weathering
  if (weather > 0.3 && shape % 2 === 0) { let x = 8 + Math.floor(r() * 3), y = 8; for (let i = 0; i < 6; i++) { b.set(x, y, P[0]!); y += 1; if (i % 2) x += r() < 0.5 ? 1 : -1; } }
  if (weather > 0.6) { for (let k = 0; k < 3; k++) { const x = 14 + k; b.set(x, 7, P[1]!); b.set(x, 8, P[1]!); if (k === 1) b.set(x, 9, P[0]!); } }
  if ((flags & WALL_L) !== 0) for (let y = 5; y < T; y++) b.set(0, y, W[4]!);
  if ((flags & WALL_R) !== 0) for (let y = 5; y < T; y++) b.set(T - 1, y, W[0]!);
}

/** Water: a seamless periodic ripple field (same in every tile so lakes join up) in three flat tones, plus variant glints that twinkle on a 4-frame cycle. */
export function paintWater(b: Buf, cfg: RCfg, shape: number, tone: number, f: number): void {
  const W = cfg.pal.R.water!, P2 = Math.PI * 2, ph = (f * Math.PI) / 2; const r = rng(21017 + shape * 2503);
  b.rect(0, 0, T, T, W[2]!);
  if (tone === 0) { const m = blobMask(r, 2, 4, 8, 301 + shape); island(b, m, mixC(W[1]!, W[2]!, 0.55), mixC(W[1]!, W[2]!, 0.55), mixC(W[1]!, W[2]!, 0.55), 3, 0, 0); }
  // ripple streaks: thin, mostly horizontal crests, broken into dashes by a travelling gate; lit crest over a dark trough
  const streak = new Uint8Array(T * T);
  for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) {
    const warp = (vnp(x, y, 8, 302) - 0.5) * 2.2; const t1 = Math.sin(P2 * ((y * 3 + x) / T) + warp + 0.6 * Math.sin(ph)); const gate = Math.sin(P2 * ((x * 2 + y) / T) - ph + warp);
    if (t1 > 0.8 && gate > -0.1) streak[y * T + x] = 1;
  }
  for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) {
    if (!streak[y * T + x]) continue; const above = y > 0 && streak[(y - 1) * T + x]; b.d[y * T + x] = above ? W[3]! : W[4]!;
    if (y + 1 < T && !streak[(y + 1) * T + x] && (x + y) % 3 !== 1) b.d[(y + 1) * T + x] = W[1]!;
  }
  // glints: 2-4 px dashes, each following its own 4-step life
  for (let i = 0; i < 4; i++) {
    const gx = 2 + Math.floor(r() * 18), gy = 2 + Math.floor(r() * 20), len = 2 + Math.floor(r() * 3), life = Math.floor(r() * 4); const k = (f + life) % 4;
    if (k === 0) continue; const l = k === 2 ? len : k === 1 ? Math.max(1, len - 1) : Math.max(1, len - 2); const c = k === 2 ? W[5]! : W[4]!;
    for (let j = 0; j < l; j++) b.set(gx + j, gy, c);
  }
}
