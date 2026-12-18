/** Style A terrain: hand-pattern 16x16 materials + per-pixel ownership blending for organic land/water/sand/dirt transitions. */
import { rng } from "../kit.ts";
import type { TerrainCtx, TerrainKind } from "../types.ts";
import { Buf, C, H, R, mixC, type Col } from "./a-pal.ts";

const KINDS: TerrainKind[] = ["grass", "forest", "dirt", "cobble", "flag", "water", "sand", "planks", "field"];
const IDX = Object.fromEntries(KINDS.map((k, i) => [k, i])) as Record<TerrainKind, number>;
const PRIO: Record<TerrainKind, number> = { forest: 6, grass: 5, field: 4, dirt: 3, sand: 2, water: 0, cobble: -1, flag: -1, planks: -1 };
const built = (k: TerrainKind): boolean => k === "cobble" || k === "flag" || k === "planks";
const overlays = (n: TerrainKind, k: TerrainKind): boolean => !built(n) && !built(k) && PRIO[n] > PRIO[k];

const texCache = new Map<string, Buf>();
function tex(k: TerrainKind, v: number, f: number): Buf {
  const key = `${k}|${v}|${k === "water" ? f : 0}`; let b = texCache.get(key); if (b) return b;
  b = new Buf(16, 16); const r = rng(H(1 << 30, IDX[k], v, 77) + 1);
  switch (k) {
    case "grass": grass(b, v, r); break; case "forest": forest(b, v, r); break; case "dirt": dirt(b, v, r); break; case "cobble": cobble(b, v, r); break;
    case "flag": flag(b, v, r); break; case "water": water(b, v, f); break; case "sand": sand(b, v, r); break; case "planks": planks(b, v, r); break; case "field": field(b, v, r); break;
  }
  texCache.set(key, b); return b;
}

function grass(b: Buf, v: number, r: () => number): void {
  const g = R.grass; b.rect(0, 0, 16, 16, g[2]!);
  // soft darker / lighter mottling (clustered dither, not noise)
  for (let i = 0; i < 3; i++) { const x = Math.floor(r() * 13), y = Math.floor(r() * 13); b.set(x, y, g[3]!).set(x + 1, y + 1, g[3]!).set(x + 2, y, g[3]!); b.set(x + 1, y, g[1]!); }
  for (let i = 0; i < 5; i++) { const x = 1 + Math.floor(r() * 13), y = 1 + Math.floor(r() * 12); b.set(x, y, g[1]!).set(x - 1, y - 1, g[1]!).set(x + 1, y - 1, g[1]!); b.set(x, y - 1, g[3]!); }
  for (let i = 0; i < 4; i++) b.set(Math.floor(r() * 16), Math.floor(r() * 16), g[3]!);
  for (let i = 0; i < 2 + (v & 1); i++) b.set(Math.floor(r() * 16), Math.floor(r() * 16), g[4]!);
  for (let i = 0; i < 3; i++) b.set(Math.floor(r() * 16), Math.floor(r() * 16), g[1]!);
}
function forest(b: Buf, _v: number, r: () => number): void {
  const g = R.pine; b.rect(0, 0, 16, 16, "#244e3c");
  for (let i = 0; i < 16; i++) b.set(Math.floor(r() * 16), Math.floor(r() * 16), g[0]!);
  for (let i = 0; i < 10; i++) b.set(Math.floor(r() * 16), Math.floor(r() * 16), "#2f6a46");
  for (let i = 0; i < 4; i++) { const x = Math.floor(r() * 14), y = Math.floor(r() * 14); b.set(x, y, "#b4743a").set(x + 1, y, "#8a5030").set(x, y + 1, "#8a5030"); } // leaf litter
  for (let i = 0; i < 2; i++) { const x = 1 + Math.floor(r() * 13), y = 2 + Math.floor(r() * 12); b.set(x, y, g[3]!).set(x - 1, y + 1, g[2]!).set(x + 1, y + 1, g[2]!).set(x, y - 1, g[4]!); } // little ferns
  for (let i = 0; i < 3; i++) b.set(Math.floor(r() * 16), Math.floor(r() * 16), g[2]!);
}
function dirt(b: Buf, v: number, r: () => number): void {
  const d = R.dirt; b.rect(0, 0, 16, 16, d[2]!);
  for (let i = 0; i < 14; i++) b.set(Math.floor(r() * 16), Math.floor(r() * 16), d[1]!);
  for (let i = 0; i < 12; i++) b.set(Math.floor(r() * 16), Math.floor(r() * 16), d[3]!);
  for (let i = 0; i < 3; i++) { const x = Math.floor(r() * 14), y = Math.floor(r() * 13); b.set(x, y, d[3]!).set(x + 1, y, d[3]!).set(x + 1, y + 1, d[1]!).set(x + 2, y + 1, d[1]!); }
  for (let i = 0; i < 1 + (v & 1); i++) { const x = 1 + Math.floor(r() * 12), y = 1 + Math.floor(r() * 12); b.rect(x, y, 2, 1, R.stone[3]!).set(x, y + 1, R.stone[1]!).set(x + 1, y + 1, R.stone[1]!).set(x, y, R.stone[4]!); }
  if (v === 2) for (let x = 0; x < 16; x++) { b.set(x, 5 + ((x >> 2) & 1), d[1]!); }
}
function cobble(b: Buf, v: number, r: () => number): void {
  const s = R.stone; b.rect(0, 0, 16, 16, "#3a3860");
  const rows: [number, number][] = [[0, 5], [5, 5], [10, 6]];
  rows.forEach(([y0, h], ri) => {
    const cuts = [0]; let x = 0; const first = 3 + ((v + ri * 3) % 4); x = first; while (x < 14) { cuts.push(x); x += 4 + Math.floor(r() * 4); } cuts.push(16);
    for (let i = 0; i + 1 < cuts.length; i++) {
      const x0 = cuts[i]!, x1 = cuts[i + 1]!; if (x1 - x0 < 3) continue; const w = x1 - x0 - 1, hh = h - 1;
      const tone = H(3, x0, y0, v); const base = tone === 0 ? s[2]! : tone === 1 ? "#848099" : "#6f7490";
      b.rect(x0, y0, w, hh, base).hl(x0, y0, w, s[3]!).vl(x0, y0, hh, s[3]!).hl(x0 + 1, y0 + hh - 1, w - 1, s[1]!).vl(x0 + w - 1, y0 + 1, hh - 1, s[1]!);
      b.set(x0, y0, s[4]!); if (r() < 0.5) b.set(x0 + 1 + Math.floor(r() * Math.max(1, w - 2)), y0 + 1 + Math.floor(r() * Math.max(1, hh - 2)), s[1]!);
    }
  });
}
function flag(b: Buf, v: number, r: () => number): void {
  const s = R.stone; b.rect(0, 0, 16, 16, s[0]!); const sh = v & 1 ? 7 : 9;
  for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) {
    const rowOff = j ? ((v & 2) ? 3 : -2) : 0; let x0 = i ? sh + rowOff : 0, x1 = i ? 16 : sh + rowOff; x0 = Math.max(0, x0); x1 = Math.min(16, x1);
    const y0 = j * 8, w = x1 - x0 - 1, h = 7; if (w < 2) continue; const t = H(3, i, j, v);
    b.rect(x0, y0, w, h, t === 0 ? "#7a7898" : t === 1 ? "#6c6e90" : "#8a88a6").hl(x0, y0, w, s[3]!).vl(x0, y0, h, s[3]!).hl(x0 + 1, y0 + h - 1, w - 1, s[1]!).vl(x0 + w - 1, y0 + 1, h - 1, s[1]!);
    b.set(x0, y0, s[4]!); for (let q = 0; q < 3; q++) b.set(x0 + 1 + Math.floor(r() * (w - 2)), y0 + 1 + Math.floor(r() * (h - 2)), r() < 0.5 ? s[1]! : s[3]!);
    if (r() < 0.4) { const cx = x0 + 2 + Math.floor(r() * Math.max(1, w - 4)), cy = y0 + 2; b.set(cx, cy, s[0]!).set(cx + 1, cy + 1, s[0]!).set(cx + 1, cy + 2, s[0]!); } // crack
    if (r() < 0.45) b.set(x0 + w - 1, y0 + h - 1, "#4f8a3c").set(x0 + w - 2, y0 + h - 1, "#6aa845"); // moss
  }
}
function planks(b: Buf, v: number, r: () => number): void {
  const w = R.wood; for (let j = 0; j < 4; j++) {
    const y = j * 4, t = (j + v) & 1; b.rect(0, y, 16, 3, t ? w[2]! : "#98623c").hl(0, y, 16, w[3]!).hl(0, y + 2, 16, w[1]!).hl(0, y + 3, 16, w[0]!);
    const cut = 3 + H(10, j, v); b.vl(cut, y, 4, w[0]!); b.set(cut + 1, y, w[4]!); b.set(1, y + 1, w[0]!); b.set(14, y + 1, w[0]!);
    for (let q = 0; q < 2; q++) b.set(Math.floor(r() * 16), y + 1, w[1]!);
  }
}
function field(b: Buf, v: number, r: () => number): void {
  const s = R.soil; for (let j = 0; j < 4; j++) { const y = j * 4; b.rect(0, y, 16, 4, s[2]!).hl(0, y, 16, s[3]!).hl(0, y + 1, 16, s[4]!).hl(0, y + 3, 16, s[1]!); for (let q = 0; q < 3; q++) b.set(Math.floor(r() * 16), y + 2, s[1]!); }
  for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) {
    const x = i * 4 + 1 + ((j + v) & 1), y = j * 4 + 1;
    if (v === 0 || v === 1) { b.set(x, y, "#7ac043").set(x - 1, y - 1, "#4b9b3a").set(x + 1, y - 1, "#4b9b3a").set(x, y - 1, "#b6e25c"); }
    else if (v === 2) { b.vl(x, y - 2, 3, "#d9ac3a").set(x, y - 3, "#f2d060").set(x - 1, y - 1, "#b88428").set(x + 1, y - 2, "#b88428"); }
    else { b.ell(x, y, 1.4, 1, "#5aa83a").set(x - 1, y - 1, "#a6dc5a").set(x + 1, y, "#2f6a3a"); }
  }
}
function sand(b: Buf, v: number, r: () => number): void {
  const s = R.sand; b.rect(0, 0, 16, 16, s[2]!);
  for (let i = 0; i < 10; i++) b.set(Math.floor(r() * 16), Math.floor(r() * 16), s[3]!);
  for (let i = 0; i < 8; i++) b.set(Math.floor(r() * 16), Math.floor(r() * 16), s[1]!);
  for (let i = 0; i < 2; i++) { const x = Math.floor(r() * 10), y = 2 + Math.floor(r() * 12); b.hl(x, y, 4, s[3]!).set(x - 1, y + 1, s[3]!).set(x + 4, y + 1, s[3]!).hl(x, y + 1, 4, s[1]!); }
  if (v === 1) b.set(11, 4, "#fff8e8").set(12, 4, "#e8c8b0"); if (v === 3) b.set(4, 11, "#f2b0a0").set(5, 11, "#fff0e0");
}
function water(b: Buf, v: number, f: number): void {
  const w = R.water; b.rect(0, 0, 16, 16, w[2]!);
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) if (((x + y + (y >> 1) * 2 + v) & 7) === 0 && ((x >> 1) + (y >> 1) + v) % 3 !== 1) b.set(x, y, "#3a7cc6");
  for (let k = 0; k < 3; k++) {
    const y = (3 + k * 5 + v * 3) % 16, dir = k & 1 ? -1 : 1, x0 = (((v * 5 + k * 7 + dir * f * 4) % 16) + 16) % 16;
    for (let i = 0; i < 4; i++) { b.set((x0 + i) % 16, y, i === 1 || i === 2 ? w[4]! : w[3]!); b.set((x0 + i + 1) % 16, (y + 1) % 16, w[1]!); }
  }
  for (let j = 0; j < 2; j++) { const hh = H(1000, v, j, f); const sx = hh % 16, sy = (hh >> 4) % 16; b.set(sx, sy, w[4]!); if (j === 0) { b.set(sx - 1, sy, w[3]!).set(sx + 1, sy, w[3]!).set(sx, sy - 1, w[3]!).set(sx, sy + 1, w[3]!); } }
}

/** 16 depths (px) of the overlay band along one edge; ends pinned to 2 so neighbouring tiles line up. */
function profile(v: number, side: number, kindN: number): number[] {
  const cp = [2, 1 + H(4, v, side, kindN, 1), 1 + H(4, v, side, kindN, 2), 2]; const out: number[] = [];
  for (let i = 0; i < 16; i++) { const t = i / 5; const a = Math.min(2, Math.floor(t)); const f = t - a; out.push(Math.round(cp[a]! + (cp[a + 1]! - cp[a]!) * f)); }
  return out;
}

export function terrain(kind: TerrainKind, variant: number, ctx: TerrainCtx): HTMLCanvasElement {
  const v = variant & 3, nb = ctx.nb; const out = new Buf(16, 16); const own = new Uint8Array(256).fill(IDX[kind]);
  const edges: [TerrainKind, number][] = [[nb.n, 0], [nb.e, 1], [nb.s, 2], [nb.w, 3]];
  for (const [n, side] of edges) {
    if (!overlays(n, kind)) continue; const pr = profile(v, side, IDX[n]); const bleed = kind === "water" && n === "sand" ? 1 : 0;
    for (let i = 0; i < 16; i++) for (let j = 0; j < pr[i]! + bleed; j++) { const x = side === 0 || side === 2 ? i : side === 1 ? 15 - j : j; const y = side === 0 ? j : side === 2 ? 15 - j : i; own[y * 16 + x] = IDX[n]; }
  }
  const corners: [TerrainKind, number, number][] = [[nb.nw, 0, 0], [nb.ne, 15, 0], [nb.se, 15, 15], [nb.sw, 0, 15]];
  for (const [n, cx, cy] of corners) {
    if (!overlays(n, kind)) continue; const rad = 3.1 + H(3, v, cx, cy) * 0.5;
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) if (Math.hypot(x - cx, y - cy) < rad) own[y * 16 + x] = IDX[n];
  }
  const kindAt = (x: number, y: number): TerrainKind => {
    if (x >= 0 && y >= 0 && x < 16 && y < 16) return KINDS[own[y * 16 + x]!]!;
    const sx = x < 0 ? -1 : x > 15 ? 1 : 0, sy = y < 0 ? -1 : y > 15 ? 1 : 0;
    const key = (sy < 0 ? "n" : sy > 0 ? "s" : "") + (sx < 0 ? "w" : sx > 0 ? "e" : ""); return nb[key as keyof typeof nb];
  };
  const wv = ctx.frame & 3;
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
    const k = KINDS[own[y * 16 + x]!]!; const vv = k === kind ? v : (v + 1 + IDX[k]) & 3; out.d[y * 16 + x] = tex(k, vv, wv).d[y * 16 + x]!;
  }
  // rims / shore / shadows
  const N4: [number, number][] = [[0, -1], [1, 0], [0, 1], [-1, 0]];
  const base = out.clone();
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
    const k = KINDS[own[y * 16 + x]!]!; let diffN: TerrainKind | null = null; let dirIdx = -1;
    for (let q = 0; q < 4; q++) { const o = kindAt(x + N4[q]![0], y + N4[q]![1]); if (o !== k) { diffN = o; dirIdx = q; break; } }
    if (k === "water") {
      if (diffN && !built(diffN)) { const phase = (x + y * 2 + wv * 3) & 3; out.set(x, y, phase === 0 ? R.water[3]! : R.water[4]!); }
      else if (diffN && built(diffN)) out.set(x, y, R.water[1]!);
      else { for (const [dx, dy] of N4) if (kindAt(x + dx * 2, y + dy * 2) !== "water" && !built(kindAt(x + dx * 2, y + dy * 2)) && ((x * 3 + y + wv) & 3) === 0) out.set(x, y, R.water[3]!); }
    } else if (diffN !== null && !built(k)) {
      // lip of the overlaying / own material toward a different material
      const hi = PRIO[k] > PRIO[diffN] || built(diffN);
      if (hi) { const rim = k === "grass" ? R.grass[1]! : k === "forest" ? R.pine[0]! : k === "dirt" ? R.dirt[1]! : k === "sand" ? R.sand[1]! : R.soil[1]!; if (!(k === "sand" && diffN === "water")) out.set(x, y, rim); else out.set(x, y, "#b89a68"); }
      else if (dirIdx === 0 || dirIdx === 3) { /* lower material meeting overlay from the south/east side: slight shade */ out.set(x, y, mixC(base.d[y * 16 + x]!, R.stone[0]!, 0.28)); }
    } else if (built(k)) {
      for (let q = 0; q < 4; q++) { const o = kindAt(x + N4[q]![0], y + N4[q]![1]); if (!built(o) && o !== "water") { const lit = q === 0 || q === 3; out.set(x, y, lit ? (k === "planks" ? R.wood[4]! : R.stone[3]!) : (k === "planks" ? R.wood[0]! : R.stone[0]!)); break; } if (o === "water" && k === "planks") { out.set(x, y, R.wood[0]!); break; } }
    }
  }
  // cast shadows: built tiles shade the ground to their south and east
  for (const [nbk, rows, cols] of [[nb.n, 2, 0], [nb.w, 0, 1], [nb.nw, 0, 0]] as [TerrainKind, number, number][]) {
    if (!built(nbk) || built(kind)) continue;
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { if (!((y < rows) || (x < cols))) continue; if (kind === "water") out.d[y * 16 + x] = mixC(out.d[y * 16 + x]!, R.water[0]!, 0.35); else out.d[y * 16 + x] = mixC(out.d[y * 16 + x]!, R.stone[0]!, 0.3); }
  }
  return out.toCanvas();
}
export const _unused = (c: Col): number => C(c);
