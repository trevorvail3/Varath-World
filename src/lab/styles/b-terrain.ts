/** Style B — terrain. Ground = 2-3 close values + sparse accents. Transitions: higher "overgrow rank" neighbours creep onto this tile with ragged, dithered edges. */
import { Px, hash, rng } from "../kit.ts";
import type { TerrainCtx, TerrainKind } from "../types.ts";
import { C, darker, pn } from "./b-pal.ts";

type Buf = string[];
const KINDS: TerrainKind[] = ["grass", "forest", "dirt", "cobble", "flag", "water", "sand", "planks", "field"];
const RANK: Record<TerrainKind, number> = { water: 0, planks: 0, flag: 1, cobble: 2, field: 3, sand: 3, dirt: 4, grass: 5, forest: 6 };
const gc = new Map<string, Buf>();
const I = (x: number, y: number): number => (y & 15) * 16 + (x & 15);

function genGround(kind: TerrainKind, v: number, frame: number): Buf {
  const b: Buf = new Array(256).fill(C.g1); const r = rng(hash(KINDS.indexOf(kind), v, 77)); const seed = v * 13 + KINDS.indexOf(kind) * 5;
  const put = (x: number, y: number, c: string): void => { b[I(x, y)] = c; };
  const each = (f: (x: number, y: number, n: number) => string | null, base: string): void => { for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const c = f(x, y, pn(x, y, seed)); b[I(x, y)] = c ?? base; } };
  switch (kind) {
    case "grass": {
      each((x, y, n) => n > 0.66 ? C.g2 : n > 0.62 ? ((x + y) % 2 ? C.g2 : C.g1) : n < 0.22 ? C.g0 : n < 0.26 ? ((x + y) % 2 ? C.g0 : C.g1) : null, C.g1);
      for (let i = 0; i < 3; i++) { const x = Math.floor(r() * 16), y = 1 + Math.floor(r() * 14); put(x, y, C.g3); put(x, y + 1, C.g2); }
      for (let i = 0; i < 3; i++) put(Math.floor(r() * 16), Math.floor(r() * 16), C.g0);
      break;
    }
    case "forest": {
      each((x, y, n) => n > 0.6 ? C.g1 : n > 0.55 ? ((x + y) % 2 ? C.g1 : C.g0) : n < 0.3 ? C.k3 : n < 0.35 ? ((x + y) % 2 ? C.k3 : C.g0) : null, C.g0);
      for (let i = 0; i < 6; i++) put(Math.floor(r() * 16), Math.floor(r() * 16), r() < 0.6 ? C.e0 : C.e1);
      for (let i = 0; i < 2; i++) put(Math.floor(r() * 16), Math.floor(r() * 16), C.g2);
      break;
    }
    case "dirt": {
      each((x, y, n) => n > 0.52 ? C.e2 : n > 0.47 ? ((x + y) % 2 ? C.e2 : C.e1) : n < 0.22 ? ((x + y) % 2 ? C.e0 : C.e1) : null, C.e1);
      for (let i = 0; i < 3; i++) { const x = Math.floor(r() * 14), y = Math.floor(r() * 15); put(x, y, C.e3); put(x + 1, y, C.e2); put(x, y + 1, C.e0); }
      const ry = 3 + Math.floor(r() * 10); for (let x = 0; x < 6; x++) put(2 + x + v, ry, C.e0); // wheel rut fragment
      break;
    }
    case "cobble": {
      b.fill(C.s0);
      for (let row = 0; row < 4; row++) for (let k = 0; k < 4; k++) {
        const x0 = (k * 4 + (row % 2) * 2 + v) % 16, y0 = row * 4; const h = hash(row, k, seed); const col = h % 5 === 0 ? C.s1 : h % 3 === 0 ? C.s2 : C.s1;
        for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) put(x0 + i, y0 + j, col === C.s2 ? (j === 2 || i === 2 ? C.s1 : C.s2) : (j === 2 && i > 0 ? C.s0 : C.s1));
        if (h % 4 === 0) put(x0, y0, C.s3);
        if (h % 7 === 0) { put(x0 + 3, y0 + 1, C.g1); put(x0 + 3, y0 + 2, C.g0); }
        if (h % 11 === 0) put(x0 + 1, y0 + 3, C.e1);
      }
      break;
    }
    case "flag": {
      b.fill(C.s0);
      const rows = v % 2 ? [0, 7, 16] : [0, 9, 16];
      for (let ri = 0; ri < 2; ri++) {
        const y0 = rows[ri]!, y1 = rows[ri + 1]!; let x = (hash(v, ri) % 5) + ri * 3;
        for (let s = 0; s < 3; s++) {
          const w = 5 + (hash(v, ri, s) % 4); const col = hash(v, ri, s + 9) % 3 === 0 ? C.s2 : C.s1;
          for (let j = y0; j < y1 - 1; j++) for (let i = 0; i < w - 1; i++) put(x + i, j, col);
          for (let i = 0; i < w - 1; i++) put(x + i, y0, col === C.s2 ? C.s3 : C.s2); // lit top edge
          for (let j = y0; j < y1 - 1; j++) put(x, j, col === C.s2 ? C.s3 : C.s2); // lit left edge
          if (hash(v, ri, s + 4) % 3 === 0) { const cx = x + 1 + (hash(s, v) % 3), cy = y0 + 2; put(cx, cy, C.k2); put(cx + 1, cy + 1, C.k2); put(cx + 1, cy + 2, C.k2); put(cx + 2, cy + 3, C.k2); }
          if (hash(v, ri, s + 6) % 2 === 0) { put(x + 1, y1 - 3, C.g2); put(x + 2, y1 - 3, C.g1); put(x + 1, y1 - 2, C.g1); put(x + w - 3, y0 + 1, C.g1); }
          x += w;
        }
      }
      break;
    }
    case "water": {
      each((x, y, n) => n < 0.2 ? C.w0 : n < 0.23 ? ((x + y) % 2 ? C.w0 : C.w1) : null, C.w1);
      for (let i = 0; i < 3; i++) {
        const y = 2 + ((hash(v, i, 3) % 12)); const len = 3 + (hash(v, i, 5) % 3); const x0 = hash(v, i, 8) % 16;
        const sx = x0 + frame * (1 + (i % 2)); for (let k = 0; k < len; k++) put(sx + k, y, k === 0 || k === len - 1 ? C.w1 : C.w2);
        if ((frame + i) % 4 === 0) put(sx + 1, y - 1, C.w3);
      }
      break;
    }
    case "sand": {
      each((x, y, n) => n > 0.64 ? C.e4 : n > 0.61 ? ((x + y) % 2 ? C.e4 : C.e3) : n < 0.24 ? C.e2 : n < 0.27 ? ((x + y) % 2 ? C.e2 : C.e3) : null, C.e3);
      for (let i = 0; i < 2; i++) { const x = Math.floor(r() * 10), y = 2 + Math.floor(r() * 12); put(x, y, C.e2); put(x + 1, y + 1, C.e2); put(x + 2, y + 1, C.e2); put(x + 3, y, C.e2); }
      put(Math.floor(r() * 16), Math.floor(r() * 16), C.s3); put(Math.floor(r() * 16), Math.floor(r() * 16), C.e4);
      break;
    }
    case "planks": {
      b.fill(C.e0);
      for (let row = 0; row < 4; row++) {
        const y0 = row * 4; const split = (hash(v, row, 2) % 10) + 3; const col = row % 2 ? C.e1 : C.e2;
        for (let j = 0; j < 3; j++) for (let i = 0; i < 16; i++) put(i, y0 + j, j === 0 ? (col === C.e2 ? C.e3 : C.e2) : col);
        for (let j = 0; j < 4; j++) put(split, y0 + j, C.e0);
        put(1, y0 + 1, C.k2); put(14, y0 + 1, C.k2);
        for (let k = 0; k < 3; k++) put(3 + (hash(row, k, v) % 11), y0 + 1 + (k % 2), darker(col));
      }
      break;
    }
    case "field": {
      for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const m = (y + v) % 4; b[I(x, y)] = m === 0 ? C.e2 : m === 1 ? C.e1 : m === 2 ? C.e0 : C.e1; }
      for (let k = 0; k < 16; k++) if (hash(k, v, 4) % 5 === 0) put(k, (4 - v % 4) % 4, C.e3);
      for (let ry = 0; ry < 4; ry++) for (let x = 1; x < 16; x += 3 + (hash(ry, v) % 2)) { const y = ry * 4 + ((4 - v % 4) % 4); put(x, y, C.g3); put(x, y - 1, C.g2); if (hash(x, ry, v) % 3 === 0) put(x + 1, y - 1, C.g2); }
      break;
    }
  }
  return b;
}
const ground = (kind: TerrainKind, v: number, frame = 0): Buf => { const k = `${kind}${v}${kind === "water" ? frame : 0}`; let g = gc.get(k); if (!g) { g = genGround(kind, v, frame); gc.set(k, g); } return g; };

const SIDES: { key: "n" | "e" | "s" | "w"; inside: (x: number, y: number, d: number) => boolean; along: (x: number, y: number) => number; depth: (x: number, y: number) => number }[] = [
  { key: "n", inside: (_x, y, d) => y < d, along: (x) => x, depth: (_x, y) => y },
  { key: "s", inside: (_x, y, d) => 15 - y < d, along: (x) => x, depth: (_x, y) => 15 - y },
  { key: "w", inside: (x, _y, d) => x < d, along: (_x, y) => y, depth: (x) => x },
  { key: "e", inside: (x, _y, d) => 15 - x < d, along: (_x, y) => y, depth: (x) => 15 - x },
];
const DIAG: { key: "ne" | "nw" | "se" | "sw"; cx: number; cy: number; a: "n" | "s"; b: "e" | "w" }[] = [
  { key: "nw", cx: 0, cy: 0, a: "n", b: "w" }, { key: "ne", cx: 15, cy: 0, a: "n", b: "e" }, { key: "sw", cx: 0, cy: 15, a: "s", b: "w" }, { key: "se", cx: 15, cy: 15, a: "s", b: "e" },
];

export function terrainTile(kind: TerrainKind, v: number, ctx: TerrainCtx): Px {
  const frame = ctx.frame; const base = ground(kind, v, frame); const b = base.slice(); const mask = new Uint8Array(256); // mask=1: pixel taken from a neighbour
  const nb = ctx.nb; const sd = hash(v, KINDS.indexOf(kind));
  for (let si = 0; si < 4; si++) {
    const S = SIDES[si]!; const N = nb[S.key]; if (N === kind) continue;
    const isWater = kind === "water", nWater = N === "water";
    if (nWater && !isWater) { // wet band on land beside water
      for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const d = S.depth(x, y); const wd = 1 + (pn(S.along(x, y), si * 4, sd) > 0.5 ? 1 : 0); if (d < wd) b[I(x, y)] = darker(b[I(x, y)]!); else if (d === wd && (x + y) % 2 === 0) b[I(x, y)] = darker(b[I(x, y)]!); }
      if (kind === "planks") for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) if (S.depth(x, y) === 0) b[I(x, y)] = C.e0;
      continue;
    }
    if (!isWater && RANK[N] <= RANK[kind]) continue;
    if (isWater && N === "planks") { for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const d = S.depth(x, y); if (d === 0) { b[I(x, y)] = C.e0; mask[I(x, y)] = 1; } else if (d === 1) b[I(x, y)] = C.w0; } continue; }
    const src = ground(N, v, frame);
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
      const n = pn(S.along(x, y), si * 4 + 1, sd + 5); const dd = isWater ? 1.4 + n * 3.4 : 1.3 + n * 4.2; const d = S.depth(x, y);
      if (d < Math.floor(dd) || (d === Math.floor(dd) && (x + y) % 2 === 0)) { b[I(x, y)] = src[I(x, y)]!; mask[I(x, y)] = 1; }
    }
  }
  for (const D of DIAG) {
    const N = nb[D.key]; if (N === kind || nb[D.a] !== kind || nb[D.b] !== kind) continue; if (!(kind === "water" || RANK[N] > RANK[kind]) || N === "water") continue;
    const src = ground(N, v, frame); const rr = 2.2 + pn(D.cx, D.cy, sd) * 2;
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const dd = Math.hypot(x - D.cx, y - D.cy); if (dd < rr - 0.5 || (dd < rr + 0.2 && (x + y) % 2 === 0)) { b[I(x, y)] = src[I(x, y)]!; mask[I(x, y)] = 1; } }
  }
  if (kind === "water") { // thin bright shoreline just inside the water
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
      if (mask[I(x, y)]) continue; let near = false;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) { const xx = x + dx, yy = y + dy; if (xx >= 0 && yy >= 0 && xx < 16 && yy < 16 && mask[I(xx, yy)]) near = true; }
      if (near) b[I(x, y)] = ((x * 3 + y * 5 + frame * 2) % 11 < 9) ? C.w2 : C.w3;
    }
  }
  const p = new Px(16, 16); for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) p.set(x, y, b[I(x, y)]!); return p;
}
