/** Style D props: lit from the top-left, soft dithered cast shadows to the lower right, two-frame sway where it matters. */
import type { PropKind } from "../types.ts";
import { PROP_SHAPES } from "../types.ts";
import type { Sprite } from "../kit.ts";
import { Buf, type RL, ball, capsule, slab, lamb, lt, pick, h2, C, poly, type Ramp, mixC } from "./d-kit.ts";
import { R, CLOTH, LINEN } from "./d-pal.ts";

const T = 24;
const wood = R.wood, leaf = R.leaf, bark = R.bark, steel = R.steel, brass = R.brass;

/** Vertical shaded column (trunk, post, pillar). */
export function column(b: Buf, cx: number, y0: number, y1: number, hw: number, Rm: RL, tex?: (x: number, y: number) => number, flare = 0, taper = 0): void {
  for (let y = y0; y <= y1; y++) {
    const fl = flare && y > y1 - 8 ? ((y - (y1 - 8)) / 8) * flare : 0; const tp = taper ? ((y - y0) / Math.max(1, y1 - y0)) * taper : 0; const w = hw + fl + tp;
    for (let x = Math.floor(cx - w); x <= Math.ceil(cx + w); x++) {
      const nx = (x + 0.5 - cx) / (w + 0.3); if (Math.abs(nx) > 1) continue; const l = lamb(Math.max(-1, Math.min(1, nx)), -0.15); let c = pick(Rm, lt(l, Rm.length) + (tex ? tex(x, y) : 0), x, y);
      if (nx <= -0.75) c = Rm[Rm.length - 2]!; else if (nx >= 0.78) c = Rm[0]!; b.set(x, y, c);
    }
  }
}
const grain = (v: number) => (x: number, y: number): number => (h2(x, y >> 2, v) - 0.5) * 1.3 + (h2(x >> 1, y >> 1, v + 3) - 0.5) * 0.4;
function sprite(w: number, h: number, f: (b: Buf) => void): Sprite { const b = new Buf(w, h); f(b); return { c: b.toCanvas(), ax: w >> 1, ay: h }; }
function tuftAt(b: Buf, x: number, y: number, Rm: RL, v: number, big = false): void {
  b.set(x, y, Rm[4]!); b.set(x - 1, y + 1, Rm[3]!); b.set(x + 1, y + 1, Rm[3]!); b.set(x, y + 1, Rm[2]!); b.set(x, y + 2, Rm[1]!); b.set(x - 1, y + 2, Rm[1]!); b.set(x + 1, y + 2, Rm[1]!);
  if (big) { b.set(x, y - 1, Rm[4]!); b.set(x - 2, y, Rm[3]!); b.set(x + 2, y, Rm[3]!); }
  void v;
}
function flame(b: Buf, cx: number, by: number, h: number, f: number, v = 0): void {
  const sway = f ? 1 : -1; const F = R.fire;
  for (let j = 0; j < h; j++) {
    const t = j / (h - 1); const w = Math.max(0.5, (1 - t) * (h * 0.38) + (t < 0.2 ? -0.5 : 0)); const off = Math.round(Math.sin(t * 2.2 + f * 2 + v) * 0.9 + sway * t * 0.8);
    for (let x = Math.floor(cx - w + off); x <= Math.ceil(cx + w + off); x++) {
      const d = Math.abs(x - (cx + off)) / (w + 0.01); let c = F[2]!; if (d < 0.65 && t < 0.75) c = F[3]!; if (d < 0.35 && t < 0.5) c = F[4]!; if (t < 0.12 && d > 0.55) c = F[1]!; if (t > 0.8) c = F[1]!; b.set(x, by - j, c);
    }
  }
}
function ember(b: Buf, x: number, y: number): void { b.set(x, y, R.fire[3]!); b.set(x + 1, y, R.fire[2]!); }
/** Foliage cluster with ragged edge, clumped leaf texture and a light dab. */
function leafy(b: Buf, cx: number, cy: number, rx: number, ry: number, Rm: RL, seed: number, dx = 0): void {
  ball(b, cx + dx, cy, rx, ry, Rm, { rough: 0.16, seed, bias: -0.35, tex: (x, y) => (h2(x >> 1, y >> 1, seed) - 0.5) * 1.5 + (h2(x, y, seed + 1) > 0.9 ? 0.6 : 0) });
}
function ivy(b: Buf, x: number, y0: number, len: number, v: number, f = 0): void { for (let j = 0; j < len; j++) { const xx = x + Math.round(Math.sin(j * 0.8 + v + f) * 1.2); b.set(xx, y0 + j, j % 3 === 0 ? R.moss[1]! : R.moss[2]!); if (j % 3 === 1) b.set(xx + 1, y0 + j, R.moss[3]!); if (j % 4 === 2) b.set(xx - 1, y0 + j, R.moss[4]!); } }

export function prop(kind: PropKind, v: number, f: number): Sprite {
  const sh = PROP_SHAPES[kind]; const W = sh.w * T, H = (sh.h + sh.up) * T; const gy = H - 4;
  return sprite(W, H, (b) => paint(b, kind, v, f, W, H, gy));
}

function paint(b: Buf, kind: PropKind, v: number, f: number, W: number, H: number, gy: number): void {
  const cx = W >> 1;
  switch (kind) {
    case "tree_oak": {
      b.shadow(cx + 5, gy + 1, 19, 4.5, 0.4); const tcx = cx + (v % 2 ? 1 : -1);
      column(b, tcx, 42, gy, 4.6, bark, grain(v), 3.4, 0.5);
      for (let y = 56; y < 64; y++) if (h2(y, v) > 0.35) b.set(tcx - 4 + (y % 2), y, R.moss[y % 3 ? 2 : 3]!); ball(b, tcx + 1, 52, 1.6, 2.4, [bark[0]!, bark[0]!, bark[1]!], { rim: false });
      b.ao(tcx - 8, gy - 1, 18, 4, 0.4); for (const sx of [-1, 1]) { capsule(b, tcx + sx * 4, gy - 6, tcx + sx * 9, gy, 1.9, bark, { bias: sx > 0 ? -0.4 : 0.2 }); }
      const dx = f ? 1 : 0; const cl: [number, number, number, number, number][] = [[24, 15, 12, 10, 0], [34, 20, 10, 9, 1], [14, 22, 10, 9, 1], [25, 29, 16, 12, 0], [38, 32, 9, 8, 1], [11, 36, 9, 8, 0], [23, 43, 11, 8, 0], [33, 42, 8, 6, 0]];
      cl.forEach(([x, y, rx, ry, s], i) => leafy(b, x, y, rx, ry, leaf, v * 7 + i, s ? dx : f && y < 25 ? 1 : 0));
      for (let i = 0; i < 7; i++) { const x = 8 + Math.floor(h2(i, v, 3) * 32), y = 8 + Math.floor(h2(v, i, 4) * 36); if (b.has(x, y) && b.has(x, y + 1)) { b.set(x, y, leaf[4]!); b.set(x + 1, y, leaf[3]!); } }
      for (let i = 0; i < 4; i++) { const x = 14 + Math.floor(h2(i, v, 9) * 22), y = 24 + Math.floor(h2(v, i, 8) * 20); if (b.has(x, y)) { b.set(x, y, leaf[0]!); b.set(x + 1, y, leaf[0]!); } }
      break;
    }
    case "tree_pine": {
      b.shadow(cx + 4, gy + 1, 11, 3.5, 0.4); column(b, cx, 56, gy, 2.6, bark, grain(v), 2.2); b.ao(cx - 6, gy - 1, 14, 3, 0.35);
      const tiers: [number, number, number][] = [[4, 14, 5], [14, 26, 7], [24, 38, 9], [34, 50, 11], [44, 60, 12]]; const sw = f ? 1 : 0;
      tiers.forEach(([y0, y1, hw], i) => {
        const off = i < 3 ? sw : 0; const cxx = cx + off * (i < 2 ? 1 : 0);
        for (let y = y0; y <= y1; y++) {
          const t = (y - y0) / (y1 - y0); const w = 1 + t * hw; const jag = (y - y0) % 4 === 3 ? -1 : 0; const hwEdge = w + jag + (h2(y, i, v) > 0.7 ? 1 : 0);
          for (let x = Math.floor(cxx - hwEdge); x <= Math.ceil(cxx + hwEdge); x++) {
            const nx = (x - cxx) / (hwEdge + 0.4); let tone = nx < -0.15 ? 3 : nx < 0.25 ? 2 : 1; tone += (h2(x >> 1, y >> 1, v + i) - 0.5) * 1.4 + (1 - t) * 0.4;
            let c = pick(R.pine, Math.max(0, Math.min(4, tone)), x, y); if (y === y1 || (y1 - y) < 1) c = R.pine[0]!; if (x === Math.floor(cxx - hwEdge) && y > y0 + 1) c = R.pine[4]!; if (x === Math.ceil(cxx + hwEdge)) c = R.pine[0]!; b.set(x, y, c);
          }
        }
        for (let k = 0; k < 4; k++) { const x = cxx - hw + Math.floor(h2(k, i, v) * hw * 2), y = y0 + 4 + Math.floor(h2(i, k, v + 1) * (y1 - y0 - 5)); if (b.has(x, y)) { b.set(x, y, R.pine[4]!); b.set(x + 1, y + 1, R.pine[0]!); } }
      });
      break;
    }
    case "tree_dead": {
      b.shadow(cx + 4, gy + 1, 11, 3, 0.35);
      const pts: [number, number][] = [[cx - 1, gy], [cx + 1, gy - 14], [cx - 2, gy - 28], [cx, gy - 40], [cx - 1, gy - 52]];
      for (let i = 0; i < pts.length - 1; i++) capsule(b, pts[i]![0], pts[i]![1], pts[i + 1]![0], pts[i + 1]![1], 4.2 - i * 0.8, bark, { r1: 4.2 - (i + 1) * 0.8, edge: false, tex: grain(v) });
      for (const [x0, y0, x1, y1, r] of [[cx + 1, gy - 36, cx + 9, gy - 50, 1.6], [cx - 2, gy - 30, cx - 10, gy - 44, 1.7], [cx, gy - 48, cx + 4, gy - 62, 1.3], [cx + 8, gy - 47, cx + 13, gy - 54, 1]] as number[][]) capsule(b, x0!, y0!, x1!, y1!, r!, bark, { r1: 0.7 });
      ball(b, cx + 1, gy - 22, 1.8, 2.8, [bark[0]!, bark[0]!, bark[1]!], { rim: false });
      capsule(b, cx - 4, gy - 3, cx - 9, gy, 1.7, bark); capsule(b, cx + 4, gy - 3, cx + 8, gy, 1.7, bark); b.ao(cx - 8, gy - 1, 17, 3, 0.35);
      ivy(b, cx - 4, gy - 20, 12, v); if (f) { b.set(cx + 10, gy - 49, bark[4]!); }
      break;
    }
    case "stump": { b.shadow(cx + 3, 20, 9, 3, 0.35); column(b, cx, 14, 20, 7, bark, grain(v), 1.5); ball(b, cx, 13, 7.4, 3.8, [wood[1]!, wood[2]!, wood[3]!, wood[4]!, C("#d8a860")], { hard: true, rim: false }); for (const r of [5.6, 3.4, 1.4]) for (let a = 0; a < 6.3; a += 0.18) b.set(cx + Math.cos(a) * r * 1.0, 13 + Math.sin(a) * r * 0.5, wood[1]!); b.set(cx - 4, 11, bark[4]!); for (let i = 0; i < 3; i++) b.set(cx - 7 + i, 17 + i, R.moss[2 + (i % 2)]!); b.ao(cx - 9, 19, 19, 3, 0.35); break; }
    case "log": {
      b.shadow(cx + 3, 19, 20, 3.4, 0.35); capsule(b, 10, 14, 38, 14, 5, bark, { tex: grain(v), edge: true });
      ball(b, 9, 14, 4.2, 5.2, [wood[1]!, wood[2]!, wood[3]!, wood[4]!, C("#d8a860")], { hard: true, rim: false }); for (const r of [3, 1.4]) for (let a = 0; a < 6.3; a += 0.2) b.set(9 + Math.cos(a) * r * 0.8, 14 + Math.sin(a) * r, wood[1]!);
      for (let i = 0; i < 9; i++) b.set(14 + i * 2 + (i % 2), 9 + (i % 2), R.moss[2 + (i % 3 === 0 ? 1 : 0)]!); b.set(30, 9, bark[4]!); b.set(31, 9, bark[4]!); b.ao(6, 19, 34, 3, 0.3); break;
    }
    case "bush": case "bush_berry": {
      b.shadow(cx + 3, 20, 10, 3, 0.35); const dx = f ? 1 : 0;
      leafy(b, 8, 13, 7, 6, leaf, v + 1); leafy(b, 16, 12, 7, 6, leaf, v + 2, dx); leafy(b, 12, 9, 7, 6, leaf, v + 3, dx); leafy(b, 12, 15, 9, 5, leaf, v + 4);
      if (kind === "bush_berry") for (let i = 0; i < 8; i++) { const x = 5 + Math.floor(h2(i, v, 2) * 14), y = 8 + Math.floor(h2(v, i, 3) * 9); if (b.has(x, y)) { b.set(x, y, R.roof[3]!); b.set(x + 1, y + 1, R.roof[1]!); b.set(x, y - 1 < 0 ? 0 : y, R.roof[3]!); b.set(x - 1, y - 1, R.roof[4]!); } }
      b.ao(3, 19, 18, 3, 0.4); break;
    }
    case "flowers": {
      const cols = [[C("#f4ecd0"), C("#d8c8a0")], [C("#c8a0e8"), C("#8a60b8")], [C("#f0d060"), C("#c08828")], [C("#f08aa0"), C("#b84868")]]; const sw = f ? 1 : 0;
      for (let i = 0; i < 4; i++) { const x = 4 + i * 5 + (h2(i, v, 1) > 0.5 ? 1 : 0), top = 8 + Math.floor(h2(i, v, 2) * 5); const [hi, lo] = cols[(v + i) % 4]! as [number, number]; const sx = x + (i % 2 ? sw : -sw) * 0;
        for (let y = top + 2; y < 20; y++) b.set(x + (y < top + 5 ? (i % 2 ? sw : 0) : 0), y, y % 3 ? R.grass[2]! : R.grass[1]!); b.set(x - 1, 15 + (i % 2), R.grass[3]!); b.set(x + 1, 14 - (i % 2), R.grass[3]!);
        const hx = sx + (i % 2 ? sw : 0); b.set(hx, top, hi); b.set(hx - 1, top + 1, hi); b.set(hx + 1, top + 1, lo); b.set(hx, top + 1, R.thatch[4]!); b.set(hx, top + 2, lo); b.set(hx + 1, top, lo); }
      tuftAt(b, 5, 18, R.grass, v); tuftAt(b, 17, 17, R.grass, v); break;
    }
    case "tuft": { const s = f ? 1 : 0; for (let i = 0; i < 3; i++) { const x = 6 + i * 6 + (v + i) % 3; const y = 11 + (i % 2) * 2 - (v % 2); for (let j = 0; j < 8; j++) b.set(x + Math.round((j / 8) * (i - 1) * 2 * (s ? 1.3 : 0.7)), y + j, j < 2 ? R.grass[4]! : j < 5 ? R.grass[3]! : j < 7 ? R.grass[2]! : R.grass[0]!); b.set(x - 1, y + 4, R.grass[3]!); b.set(x + 1, y + 3, R.grass[2]!); } break; }
    case "pebbles": { for (const [x, y, rx, ry] of [[7, 15, 3.2, 2.2], [14, 13, 2.4, 1.8], [16, 17, 3, 2.1], [10, 18, 1.6, 1.2]] as number[][]) { b.shadow(x! + 1.5, y! + 1.5, rx! + 1, ry!, 0.3); ball(b, x!, y!, rx!, ry!, R.cobble, { rim: true, bias: (v % 2) * 0.3 }); } break; }
    case "mushrooms": { b.shadow(13, 19, 8, 2.5, 0.3); const caps = [R.roof, [bark[1]!, bark[2]!, bark[3]!, bark[4]!, C("#d8b080")]] as Ramp[]; const ms: [number, number, number, number, number][] = [[8, 14, 4, 2.6, 8], [15, 12, 3.4, 2.4, 11], [12, 17, 2.4, 1.8, 14]]; ms.forEach(([x, y, rx, ry, sy], i) => { capsule(b, x, sy, x, y + 4, 1.2, LINEN); ball(b, x, y, rx, ry, caps[(v + i) % 2 === 0 ? 0 : 1]!, { rim: true }); b.set(x - 1, y - 1, R.plaster[4]!); if (rx > 3) b.set(x + 1, y, R.plaster[3]!); }); break; }
    case "reeds": {
      b.shadow(13, 44, 8, 2, 0.3); const s = f ? 1 : 0; for (let i = 0; i < 6; i++) { const x = 5 + i * 3 + (h2(i, v, 1) > 0.5 ? 1 : 0), top = 8 + Math.floor(h2(i, v, 2) * 14); const lean = (i % 2 ? 1 : -1) * 0.8; for (let y = 46; y > top; y--) { const t = (46 - y) / (46 - top); const xx = x + Math.round(lean * t * t * 3 + (y < top + 14 ? s * t * 1.2 : 0)); b.set(xx, y, t < 0.25 ? R.moss[1]! : y % 5 === 0 ? R.moss[4]! : R.moss[2 + (i % 2)]!); if (t > 0.1 && t < 0.4) b.set(xx + 1, y, R.moss[3]!); }
        if (i % 2 === 0) { const hx = x + Math.round(lean * 3 + s * 1.2); capsule(b, hx, top - 1, hx, top + 5, 1.2, bark, { edge: false }); b.set(hx, top - 3, bark[3]!); b.set(hx, top - 2, bark[2]!); } }
      break;
    }
    case "rock": { b.shadow(14, 20, 11, 3, 0.4); ball(b, 14, 15, 8, 6, R.stone, { rough: 0.12, seed: v, tex: (x, y) => (h2(x >> 1, y >> 1, v) - 0.5) * 1.1 }); ball(b, 8, 17, 5, 4, R.stone, { rough: 0.1, seed: v + 1 }); b.line(11, 12, 14, 16, R.stone[0]!); b.set(11, 11, R.stone[4]!); for (let i = 0; i < 5; i++) b.set(8 + i, 9 + (i % 2), R.moss[2 + (i % 2)]!); b.set(7, 10, R.moss[3]!); b.ao(3, 20, 20, 3, 0.4); break; }
    case "ore_node": {
      b.shadow(14, 20, 11, 3, 0.4); ball(b, 13, 15, 8, 6, R.stone, { rough: 0.12, seed: v + 5, tex: (x, y) => (h2(x >> 1, y >> 1, v) - 0.5) * 1.0 }); ball(b, 18, 17, 4, 3.5, R.stone, { rough: 0.1, seed: v + 6 });
      for (const [x0, y0, x1, y1] of [[8, 10, 12, 15], [14, 11, 17, 17], [10, 17, 15, 19]] as number[][]) { b.line(x0!, y0!, x1!, y1!, R.ember[3]!); b.line(x0! + 1, y0!, x1! + 1, y1!, R.ember[2]!); b.set(x0!, y0! - 1, R.ember[4]!); }
      b.set(9, 12, C("#fff4d0")); b.set(15, 13, C("#fff4d0")); b.set(14, 18, C("#fff4d0")); if (f) b.set(12, 10, C("#fff4d0")); b.ao(3, 20, 21, 3, 0.4); break;
    }
    case "fishing_spot": {
      const r1 = 3 + (f ? 2 : 0), r2 = 6 + (f ? 2 : 0); for (const [r, c, a] of [[r1, R.water[5]!, 1], [r2, R.water[4]!, 1], [r2 + 4, R.water[3]!, 0.5]] as [number, number, number][]) for (let t = 0; t < 6.3; t += 0.1) { if (h2(Math.round(t * 20), r, v) > a) continue; b.set(12 + Math.cos(t) * r * 1.5, 14 + Math.sin(t) * r * 0.75, c); }
      const fy = f ? 9 : 11; capsule(b, 11, fy + 2, 14, fy, 1.6, R.steel, { r1: 1 }); b.set(10, fy + 3, R.steel[2]!); b.set(15, fy - 1, R.steel[4]!); b.set(12, fy - 1, R.water[5]!); b.set(16, fy + 1, R.water[5]!); break;
    }
    case "fence": {
      b.shadow(14, 22, 12, 2.4, 0.3); for (const y of [10, 16]) { for (let x = 0; x < 24; x++) { const c = [wood[4]!, wood[3]!, wood[2]!][0]!; b.set(x, y, c); b.set(x, y + 1, pick(wood, 2.6 + (h2(x >> 2, y, v) - 0.5) * 0.9, x, y)); b.set(x, y + 2, wood[1]!); } b.set(1 + (v % 3) * 8, y + 1, wood[0]!); }
      column(b, 11, 5, 20, 2.2, wood, grain(v)); b.rect(9, 4, 5, 2, wood[4]!); b.set(9, 4, wood[4]!); b.hline(9, 5, 5, wood[1]!); b.set(12, 5, wood[0]!); b.ao(5, 20, 13, 3, 0.35); break;
    }
    case "fence_post": { b.shadow(13, 21, 6, 2, 0.3); column(b, 11, 4, 20, 2.6, wood, grain(v)); b.rect(8, 3, 7, 2, wood[4]!); b.hline(8, 5, 7, wood[1]!); b.set(15, 3, wood[0]!); b.ao(5, 20, 13, 3, 0.35); break; }
    case "gate": {
      b.shadow(13, 22, 12, 2.4, 0.3); for (const px of [2, 20]) { column(b, px, 3, 21, 2.2, wood, grain(v)); b.rect(px - 3, 2, 7, 2, wood[4]!); b.hline(px - 3, 4, 7, wood[1]!); }
      for (const y of [8, 15]) for (let x = 4; x < 19; x++) { b.set(x, y, wood[4]!); b.set(x, y + 1, pick(wood, 2.6, x, y)); b.set(x, y + 2, wood[1]!); } b.line(4, 17, 18, 8, wood[3]!); b.line(4, 18, 18, 9, wood[1]!); b.set(18, 12, brass[3]!); b.set(18, 13, brass[1]!); b.ao(1, 21, 21, 2, 0.3); break;
    }
    case "crate": { b.shadow(15, 21, 11, 3, 0.4); crateBox(b, 3, 5, 18, 16, v); b.ao(2, 20, 20, 3, 0.4); break; }
    case "barrel": {
      b.shadow(15, 21, 9, 3, 0.4); const cxx = 12; for (let y = 7; y <= 20; y++) { const bulge = Math.sin(((y - 7) / 13) * Math.PI) * 1.3; const w = 6 + bulge; for (let x = Math.floor(cxx - w); x <= Math.ceil(cxx + w); x++) { const nx = (x + 0.5 - cxx) / (w + 0.3); if (Math.abs(nx) > 1) continue; let c = pick(wood, lt(lamb(nx, -0.1), 5) + ((x + (y > 13 ? 1 : 0)) % 3 === 0 ? -0.5 : 0), x, y); if (nx < -0.78) c = wood[4]!; if (nx > 0.78) c = wood[0]!; b.set(x, y, c); } }
      for (const y of [9, 18]) for (let x = 5; x < 20; x++) if (b.has(x, y)) { const nx = (x - 12) / 7; b.set(x, y, nx < -0.3 ? steel[3]! : nx < 0.4 ? steel[2]! : steel[1]!); b.set(x, y + 1, steel[0]!); }
      ball(b, 12, 7, 6.4, 2.7, wood, { hard: true, rim: false, bias: 0.6 }); for (let a = 0; a < 6.3; a += 0.25) b.set(12 + Math.cos(a) * 3.8, 7 + Math.sin(a) * 1.4, wood[1]!); b.set(12, 7, wood[0]!); b.ao(4, 20, 17, 3, 0.4); break;
    }
    case "sack": { b.shadow(15, 21, 9, 2.6, 0.35); ball(b, 12, 15, 7, 6, LINEN, { rough: 0.05, tex: (x, y) => ((x + y) % 5 === 0 ? -0.5 : 0) }); ball(b, 12, 9, 3, 2.4, LINEN, {}); b.hline(10, 10, 5, C("#8a5a3a")); b.set(10, 11, C("#8a5a3a")); b.set(14, 11, C("#6a4028")); b.line(8, 14, 10, 18, LINEN[0]!); b.ao(4, 20, 18, 3, 0.35); break; }
    case "hay": {
      b.shadow(15, 21, 11, 3, 0.4); const Th = R.thatch; for (let y = 6; y < 21; y++) for (let x = 3; x < 22; x++) { let c = pick(Th, 2.2 + (h2(x, y >> 1, v) - 0.5) * 1.8 + (y < 10 ? 0.8 : 0), x, y); if (x === 3) c = Th[4]!; if (x === 21) c = Th[0]!; if (y === 20) c = Th[0]!; if ((x + y * 2) % 7 === 0 && h2(x, y) > 0.4) c = Th[4]!; b.set(x, y, c); }
      b.rect(3, 5, 19, 1, Th[3]!); for (const x of [8, 16]) for (let y = 6; y < 21; y++) b.set(x, y, y % 4 === 0 ? C("#a07a40") : C("#6a4a30")); for (let i = 0; i < 6; i++) b.set(3 + Math.floor(h2(i, v) * 18), 3 + (i % 3), Th[3]!); b.ao(2, 20, 21, 3, 0.35); break;
    }
    case "sign": {
      b.shadow(15, 44, 8, 2.4, 0.35); column(b, 11, 14, 44, 2, wood, grain(v)); slab(b, 2, 5, 20, 12, wood, grain(v + 2)); b.line(4, 16, 4, 16, wood[0]!); for (const [x, y] of [[4, 7], [19, 7], [4, 14], [19, 14]] as [number, number][]) b.set(x, y, brass[3]!);
      for (let i = 0; i < 10; i++) b.set(5 + i + (i > 5 ? 0 : 0), 11, LINEN[3]!); b.line(14, 8, 18, 11, LINEN[3]!); b.line(14, 14, 18, 11, LINEN[3]!); b.line(14, 9, 17, 11, LINEN[3]!); b.hline(6, 9, 4, LINEN[2]!); b.hline(6, 13, 6, LINEN[2]!); b.ao(7, 44, 9, 3, 0.3); break;
    }
    case "bench": { b.shadow(26, 21, 19, 3, 0.35); slab(b, 4, 8, 40, 5, wood, grain(v)); slab(b, 4, 13, 40, 3, wood, grain(v + 1)); for (const x of [8, 38]) { column(b, x, 13, 21, 1.8, wood, grain(v)); } b.ao(4, 20, 40, 3, 0.35); break; }
    case "anvil": {
      b.shadow(16, 21, 9, 2.6, 0.4); column(b, 11, 15, 21, 6, bark, grain(v), 1); ball(b, 11, 15, 6.4, 2.6, [wood[1]!, wood[2]!, wood[3]!, wood[4]!], { hard: true, rim: false });
      slab(b, 4, 8, 15, 5, steel); poly(b, [[3, 8], [-0.5, 9], [3, 12]], () => steel[3]!); b.rect(8, 13, 7, 2, steel[1]!); b.hline(5, 8, 12, steel[4]!); b.set(7, 9, steel[4]!); b.set(16, 11, steel[0]!); b.hline(4, 12, 15, steel[0]!);
      b.set(9, 5, R.fire[3]!); b.set(10, 4, R.fire[4]!); b.set(14, 6, R.fire[3]!); b.ao(4, 20, 16, 3, 0.4); break;
    }
    case "forge": {
      b.shadow(30, 44, 20, 3.4, 0.4); for (let y = 16; y < 44; y++) for (let x = 4; x < 42; x++) { const lx = x - 4, ly = y - 16; let c = pick(R.cobble, 2.1 + (h2(x >> 2, y >> 2, v) - 0.5) * 1.2, x, y); if (ly % 6 === 0 || (lx + (Math.floor(ly / 6) % 2) * 4) % 8 === 0) c = R.cobble[0]!; else if (ly % 6 === 1) c = R.cobble[3]!; if (x === 4) c = R.cobble[3]!; if (x === 41) c = R.cobble[0]!; b.set(x, y, c); }
      for (let y = 4; y < 18; y++) for (let x = 32; x < 41; x++) { let c = pick(R.cobble, 2 + (h2(x >> 1, y >> 1, 9) - 0.5), x, y); if (x === 32) c = R.cobble[4]!; if (x >= 39) c = R.cobble[0]!; if (y % 4 === 0) c = R.cobble[0]!; b.set(x, y, c); } b.rect(31, 3, 11, 2, R.cobble[4]!); b.rect(31, 5, 11, 1, R.cobble[0]!);
      ball(b, 18, 34, 10, 8, [R.fire[0]!, R.fire[0]!, R.fire[1]!], { rim: false }); ball(b, 18, 38, 8, 5, R.fire, { hard: false, rim: false, bias: 1.4 }); flame(b, 14 + (f ? 1 : 0), 39, 10, f, 1); flame(b, 21, 40, 8, 1 - f, 3); ember(b, 12, 40); ember(b, 24, 39);
      for (let x = 7; x < 30; x++) { b.set(x, 25, R.cobble[4]!); b.set(x, 26, R.cobble[0]!); } slab(b, 6, 24, 4, 2, steel); b.rect(4, 28, 2, 12, R.cobble[0]!); b.ao(3, 42, 40, 3, 0.4);
      slab(b, 33, 28, 8, 6, wood, grain(v)); b.set(36, 31, steel[3]!); capsule(b, 41, 30, 45, 33, 1.6, bark); if (f) { b.set(36, 1, R.plaster[2]!); b.set(37, 0, R.plaster[1]!); } else { b.set(37, 1, R.plaster[2]!); b.set(36, 0, R.plaster[1]!); } break;
    }
    case "cookfire": {
      b.shadow(14, 21, 10, 3, 0.4); for (let a = 0; a < 6.3; a += 0.55) ball(b, 12 + Math.cos(a) * 7, 17 + Math.sin(a) * 3.4, 2.4, 2, R.cobble, { rim: true }); ball(b, 12, 17, 5, 2.5, [R.fire[0]!, R.fire[0]!, R.fire[1]!], { rim: false });
      capsule(b, 8, 18, 15, 16, 1.4, bark, { edge: false }); capsule(b, 9, 16, 16, 18, 1.4, bark, { edge: false }); flame(b, 12, 17, 9, f); ember(b, 10 + (f ? 2 : 0), 8 - (f ? 1 : 0));
      capsule(b, 5, 21, 12, 8, 0.8, bark); capsule(b, 19, 21, 12, 8, 0.8, bark); b.line(12, 8, 12, 11, steel[2]!); ball(b, 12, 13, 3.4, 2.6, steel, {}); b.hline(9, 11, 7, steel[4]!); break;
    }
    case "campfire": {
      b.shadow(14, 21, 11, 3.2, 0.4); for (let a = 0; a < 6.3; a += 0.62) ball(b, 12 + Math.cos(a) * 8, 17 + Math.sin(a) * 3.6, 2.5, 2.1, R.cobble, { rim: true }); ball(b, 12, 17, 6, 2.8, [R.fire[0]!, R.fire[0]!, R.fire[1]!], { rim: false });
      capsule(b, 6, 19, 17, 15, 1.7, bark, { edge: false }); capsule(b, 7, 15, 18, 19, 1.7, bark, { edge: false }); b.set(8, 18, R.fire[3]!); b.set(15, 17, R.fire[2]!); flame(b, 12, 17, 12, f, 2); flame(b, 9, 17, 6, 1 - f, 4); ember(b, 12 + (f ? 3 : -3), 5); ember(b, 8, 7 + f * 2); break;
    }
    case "torch": {
      b.shadow(14, 44, 6, 2, 0.3); column(b, 11, 18, 44, 1.8, wood, grain(v)); slab(b, 8, 16, 7, 5, steel); b.rect(9, 14, 5, 2, bark[1]!); b.set(10, 14, bark[2]!); flame(b, 11, 15, 11, f, 5); ember(b, 8 + (f ? 4 : 0), 3); b.ao(7, 43, 9, 3, 0.3); break;
    }
    case "banner": {
      b.shadow(15, 68, 7, 2.5, 0.35); column(b, 11, 8, 68, 1.7, wood, grain(v)); ball(b, 11, 6, 2.4, 2.4, brass, {}); b.rect(3, 9, 17, 2, wood[3]!); b.hline(3, 11, 17, wood[0]!); const fl = f ? 1 : 0;
      const Cl = CLOTH[5]!; for (let y = 11; y < 50; y++) { const t = (y - 11) / 39; const sw = Math.round(Math.sin(t * 3 + fl * 2.2) * (1 + t * 1.6)); const half = 8 - Math.floor(Math.max(0, (t - 0.8)) * 10); for (let x = 4; x <= 19; x++) { const dx = x - 11.5; if (Math.abs(dx) > half) continue; const nx = dx / 8; let c = pick(Cl, 1.8 + lamb(nx, 0) * 1.0 + (x % 5 === 0 ? -0.4 : 0) + Math.sin(t * 5 + fl * 3) * 0.2, x, y); if (Math.abs(dx) > half - 1) c = Cl[0]!; if (y >= 46) c = (x + y) % 2 ? Cl[0]! : c; b.set(x + sw, y, c); } }
      b.rect(0, 0, 0, 0, 0); const sw2 = Math.round(Math.sin(0.3 * 3 + fl * 2.2) * 1.5); for (const [dx, dy] of [[0, -4], [-3, -1], [3, -1], [0, 2], [0, 6]] as [number, number][]) b.set(11 + dx + sw2, 26 + dy, brass[3]!); b.set(11 + sw2, 24, brass[4]!); b.hline(10 + sw2, 27, 3, brass[2]!); b.set(11 + sw2, 30, brass[4]!); b.ao(7, 67, 9, 3, 0.3); break;
    }
    case "lamp_post": {
      b.shadow(15, 68, 7, 2.4, 0.35); column(b, 11, 20, 68, 1.6, steel, undefined, 2); b.rect(8, 64, 7, 3, steel[1]!); b.hline(8, 64, 7, steel[3]!); b.rect(7, 12, 9, 2, steel[1]!); b.hline(7, 12, 9, steel[3]!);
      const gl = f ? R.fire[3]! : R.fire[4]!; b.rect(8, 14, 7, 9, steel[0]!); b.rect(9, 15, 5, 7, R.fire[2]!); b.rect(10, 16, 3, 5, gl); b.set(11, 18, C("#fff8d0")); b.line(7, 11, 11, 7, steel[2]!); b.line(15, 11, 11, 7, steel[1]!); b.set(11, 6, brass[3]!); b.rect(8, 23, 7, 2, steel[1]!); b.hline(8, 23, 7, steel[3]!); b.ao(7, 67, 9, 3, 0.3); break;
    }
    case "stall_food": case "stall_goods": stall(b, kind === "stall_food", v, W, H); break;
    case "well": {
      b.shadow(32, 66, 22, 5, 0.4); const x0 = 6, x1 = 41;
      for (let y = 40; y < 68; y++) { const t = (y - 40) / 27; const hw = 18 + Math.sin(t * Math.PI * 0.5) * 3; for (let x = Math.floor(24 - hw); x <= Math.ceil(24 + hw); x++) { const nx = (x - 24) / hw; let c = pick(R.stone, 2.3 + lamb(nx, 0) * 1.1 + (h2(x >> 2, y >> 1, v) - 0.5) * 0.8, x, y); const row = (y - 40) % 6; if (row === 0) c = R.stone[0]!; if ((x + (Math.floor((y - 40) / 6) % 2) * 5) % 10 === 0) c = R.stone[0]!; if (nx < -0.92) c = R.stone[4]!; if (nx > 0.92) c = R.stone[0]!; b.set(x, y, c); } }
      ball(b, 24, 41, 20, 8, [R.stone[1]!, R.stone[3]!, R.stone[4]!], { hard: true, rim: false, bias: 0.9 }); ball(b, 24, 42, 16, 6, [R.water[0]!, R.water[1]!, R.water[2]!], { hard: false, rim: false, bias: 0.7 }); for (let i = 0; i < 6; i++) b.set(14 + i * 4, 41 + (i % 2), R.water[3]!);
      for (let i = 0; i < 10; i++) b.set(8 + Math.floor(h2(i, v) * 30), 50 + Math.floor(h2(v, i) * 14), R.moss[2]!); void x0; void x1;
      for (const px of [9, 38]) column(b, px, 8, 42, 2.2, wood, grain(v)); slab(b, 6, 6, 36, 3, wood); b.line(24, 9, 24, 24, LINEN[2]!); slab(b, 21, 24, 6, 5, wood); b.hline(21, 24, 6, wood[4]!);
      poly(b, [[3, 8], [24, -1], [45, 8]], (x, y) => { const t = (y + 1) / 9; return pick(R.roof, 2.4 + (x < 24 ? 0.8 : -0.6) - t * 0.4 + ((x + y) % 4 === 0 ? -0.5 : 0), x, y); }); b.hline(3, 8, 43, R.roof[0]!); b.hline(4, 7, 40, R.roof[4]!); b.ao(5, 66, 40, 4, 0.4); break;
    }
    case "pillar": case "pillar_broken": {
      const broken = kind === "pillar_broken"; const top = broken ? 18 : 12; b.shadow(16, H - 4, 10, 3, 0.4); column(b, 12, top, H - 8, 6, R.stone, (x, y) => (h2(x >> 1, y >> 1, v) - 0.5) * 0.7 + (y % 7 === 0 ? -0.8 : 0)); slab(b, 3, H - 9, 18, 6, R.stone, (x, y) => (h2(x >> 1, y >> 1, v) - 0.5));
      if (!broken) { slab(b, 4, 6, 16, 5, R.stone); slab(b, 3, 4, 18, 3, R.stone); b.hline(5, 12, 14, R.stone[0]!); } else { for (let x = 6; x < 19; x++) { const j = Math.floor(h2(x, v) * 5); for (let y = top - 3; y < top + j - 2; y++) b.set(x, y, 0); } for (let i = 0; i < 4; i++) { ball(b, 19 + i * 0, H - 3, 0, 0, R.stone, {}); } ball(b, 20, H - 6, 3, 2, R.stone, {}); }
      for (let i = 0; i < 12; i++) { const y = top + 6 + Math.floor(h2(i, v, 6) * (H - top - 18)); const x = 6 + Math.floor(h2(v, i, 8) * 7); if (b.has(x, y)) b.set(x, y, R.moss[2 + (i % 2)]!); } ivy(b, 7, top + 8, 14, v); for (let x = 4; x < 20; x++) if (h2(x, v, 3) > 0.5) b.set(x, H - 9, R.moss[2]!); b.ao(2, H - 5, 20, 3, 0.4); break;
    }
    case "arch": {
      b.shadow(40, H - 4, 28, 4, 0.35); for (const px of [8, 64]) { column(b, px, 26, H - 8, 5.5, R.stone, (x, y) => (h2(x >> 1, y >> 1, v) - 0.5) * 0.7 + (y % 8 === 0 ? -0.8 : 0)); slab(b, px - 8, H - 9, 17, 6, R.stone); slab(b, px - 7, 22, 15, 5, R.stone); }
      for (let y = 6; y < 34; y++) for (let x = 6; x < 67; x++) { const dx = (x - 36) / 30, dy = (y - 36) / 30; const d = Math.hypot(dx, dy * 1.05); if (d > 0.77 && d < 1.0 && y < 34) { const k = (Math.atan2(dy, dx) * 8) | 0; let c = pick(R.stone, 2.2 + lamb(dx * 0.8, dy * 0.8) * 0.8 + (h2(k, y >> 3, v) - 0.5) * 0.7, x, y); if (d < 0.8) c = R.stone[0]!; if (d > 0.97) c = dx < 0 ? R.stone[3]! : R.stone[1]!; if (Math.abs(((Math.atan2(dy, dx) * 8) % 1)) < 0.06) c = R.stone[0]!; b.set(x, y, c); } }
      slab(b, 32, 4, 9, 8, R.stone); b.set(36, 7, brass[3]!); for (let i = 0; i < 24; i++) { const x = 8 + Math.floor(h2(i, v, 1) * 56), y = 8 + Math.floor(h2(v, i, 2) * 30); if (b.has(x, y) && h2(x, y) > 0.3) b.set(x, y, R.moss[2 + (i % 2)]!); } ivy(b, 12, 24, 20, v); ivy(b, 58, 24, 14, v + 3); ivy(b, 36, 14, 10, v + 5); for (let x = 3; x < 70; x++) if (h2(x, v, 4) > 0.6 && b.has(x, H - 9)) b.set(x, H - 9, R.moss[2]!); b.ao(1, H - 5, 22, 3, 0.4); b.ao(55, H - 5, 20, 3, 0.4); break;
    }
    case "wall_ruin": {
      b.shadow(28, 44, 21, 3.5, 0.4); const top = (x: number): number => 14 + Math.floor(h2(x >> 2, v, 5) * 14) + (x > 30 ? 6 : 0);
      for (let x = 1; x < 47; x++) for (let y = top(x); y < 46; y++) { const row = Math.floor((y - 12) / 6), off = (row % 2) * 5; let c = pick(R.stone, 2.2 + (h2((x + off) >> 3, row, v) - 0.5) * 1.0 + lamb(0, -0.3) * 0.2, x, y); if ((y - 12) % 6 === 0) c = R.stone[0]!; else if ((y - 12) % 6 === 1) c = R.stone[3]!; if ((x + off) % 9 === 0) c = R.stone[0]!; if (x === 1) c = R.stone[4]!; if (y === top(x)) c = R.stone[4]!; if (y >= 44) c = R.stone[0]!; b.set(x, y, c); }
      for (let x = 1; x < 47; x++) if (h2(x, v, 7) > 0.45) { const y = top(x); b.set(x, y, R.moss[3]!); b.set(x, y + 1, R.moss[2]!); if (h2(x, v, 9) > 0.6) b.set(x, y + 2, R.moss[1]!); } ivy(b, 20, top(20) + 2, 22, v); ivy(b, 38, top(38) + 2, 14, v + 2); b.ao(0, 43, 48, 3, 0.4); break;
    }
    case "statue": {
      b.shadow(16, 68, 10, 3, 0.4); slab(b, 4, 56, 16, 12, R.stone, (x, y) => (h2(x >> 1, y >> 1, v) - 0.5)); slab(b, 6, 50, 12, 6, R.stone); b.hline(5, 62, 14, R.stone[0]!);
      const S = R.stone; column(b, 12, 38, 50, 3.4, S); capsule(b, 12, 22, 12, 38, 4, S, { r1: 3.4 }); ball(b, 12, 17, 3.2, 3.6, S, {}); b.set(11, 16, S[0]!); b.set(13, 16, S[0]!); b.rect(9, 12, 6, 2, S[1]!); capsule(b, 7, 24, 5, 38, 1.8, S); capsule(b, 17, 24, 19, 36, 1.8, S); capsule(b, 5, 38, 5, 14, 0.9, steel, { r1: 0.9 }); ball(b, 19, 31, 3, 5, S, {}); b.hline(4, 12, 3, S[3]!);
      for (let i = 0; i < 20; i++) { const x = 5 + Math.floor(h2(i, v, 1) * 14), y = 12 + Math.floor(h2(v, i, 2) * 52); if (b.has(x, y) && h2(x, y) > 0.3) b.set(x, y, R.moss[2 + (i % 2)]!); } ivy(b, 8, 50, 8, v); b.ao(3, 67, 18, 3, 0.4); break;
    }
    case "gravestone": {
      b.shadow(15, 44, 8, 2.4, 0.4); const Sg = R.stone; ball(b, 12, 32, 7, 7, Sg, { rough: 0.04 }); for (let y = 32; y < 43; y++) for (let x = 5; x < 20; x++) { const nx = (x - 12) / 7.5; let c = pick(Sg, lt(lamb(nx, 0.1), 5) + (h2(x >> 1, y >> 1, v) - 0.5) * 0.8, x, y); if (nx < -0.85) c = Sg[4]!; if (nx > 0.85) c = Sg[0]!; b.set(x, y, c); } b.rect(11, 29, 3, 10, Sg[1]!); b.rect(8, 32, 9, 2, Sg[1]!); b.set(11, 29, Sg[0]!); b.set(10, 32, Sg[3]!);
      for (let i = 0; i < 8; i++) { b.set(5 + i, 43, R.moss[2 + (i % 2)]!); } for (let i = 0; i < 5; i++) b.set(6, 28 + i * 2, R.moss[2]!); tuftAt(b, 20, 42, R.grass, v); tuftAt(b, 4, 41, R.grass, v); b.ao(3, 43, 19, 3, 0.4); break;
    }
    case "cart": {
      b.shadow(28, 44, 20, 3.4, 0.4); slab(b, 6, 24, 36, 14, wood, grain(v)); for (let x = 7; x < 41; x += 6) b.vline(x, 25, 12, wood[0]!); b.hline(6, 24, 36, wood[4]!); b.rect(8, 16, 30, 8, R.thatch[3]!);
      for (let x = 8; x < 38; x++) { const t = 16 + Math.floor(h2(x >> 1, v) * 3); for (let y = t; y < 24; y++) b.set(x, y, pick(R.thatch, 2.4 + (h2(x, y, v) - 0.5) * 1.6 + (y < 19 ? 0.9 : 0), x, y)); }
      ball(b, 14, 40, 6, 6, wood, { hard: true }); ball(b, 14, 40, 3.6, 3.6, steel, { hard: false, rim: false }); b.set(14, 40, brass[3]!); for (let a = 0; a < 6.3; a += 0.8) b.line(14, 40, 14 + Math.cos(a) * 5.4, 40 + Math.sin(a) * 5.4, wood[1]!);
      capsule(b, 42, 30, 47, 36, 1.5, wood); capsule(b, 6, 31, 1, 26, 1.5, wood, { edge: false }); b.ao(8, 44, 32, 3, 0.4); break;
    }
    case "bridge": { for (let k = 0; k < 4; k++) { slab(b, 0, k * 6, 24, 5, wood, grain(v + k)); b.set(2, k * 6 + 2, wood[0]!); b.set(21, k * 6 + 2, wood[0]!); } break; }
    default: { b.rect(4, 4, 16, 16, steel[2]!); }
  }
}

function crateBox(b: Buf, x: number, y: number, w: number, h: number, v: number): void {
  const topH = 5; slab(b, x, y + topH, w, h - topH, wood, grain(v));
  for (let i = x + 4; i < x + w - 3; i += 5) b.vline(i, y + topH + 1, h - topH - 2, wood[1]!);
  for (let i = 0; i < w; i++) { const c = pick(wood, 3.2 + (h2(i >> 1, 1, v) - 0.5) * 0.8, x + i, y); b.set(x + i, y, wood[4]!); for (let j = 1; j < topH; j++) b.set(x + i, y + j, pick(wood, 3.3 + (h2(i >> 2, j, v) - 0.5), x + i, y + j)); void c; }
  b.hline(x, y + topH - 1, w, wood[1]!); b.set(x, y + topH, wood[4]!);
  b.line(x + 2, y + topH + 2, x + w - 4, y + h - 3, wood[1]!); b.line(x + 2, y + h - 3, x + w - 4, y + topH + 2, wood[2]!);
  for (const [cx_, cy_] of [[x + 1, y + topH + 1], [x + w - 2, y + topH + 1], [x + 1, y + h - 2], [x + w - 2, y + h - 2]] as number[][]) { b.set(cx_!, cy_!, steel[3]!); b.set(cx_! + (cx_! > x + 3 ? -1 : 1), cy_!, steel[1]!); }
}

function stall(b: Buf, food: boolean, v: number, W: number, H: number): void {
  b.shadow(40, H - 4, 30, 4, 0.4); const Cs = CLOTH; const A = food ? Cs[1]! : Cs[0]!; const gy = H - 6;
  for (const px of [5, 66]) { column(b, px, 24, gy, 2.4, wood, grain(v)); }
  // counter
  slab(b, 8, gy - 22, 56, 5, wood, grain(v + 2)); for (let y = gy - 17; y < gy; y++) for (let x = 8; x < 64; x++) { let c = pick(wood, 2.0 + (h2(x >> 1, y >> 2, v) - 0.5) * 0.9 + (y < gy - 14 ? 0.2 : 0), x, y); if (x % 8 === 0) c = wood[0]!; if (x === 8) c = wood[3]!; if (y === gy - 1) c = wood[0]!; b.set(x, y, c); }
  for (let x = 10; x < 62; x++) b.set(x, gy - 17, wood[4]!); b.hline(8, gy - 18, 56, wood[3]!);
  if (food) { for (let i = 0; i < 4; i++) { const x = 14 + i * 7; ball(b, x, gy - 22, 3.4, 2.4, R.thatch, { rim: true }); b.set(x - 1, gy - 23, R.plaster[4]!); b.line(x - 1, gy - 24, x, gy - 23, R.thatch[1]!); }
    for (let i = 0; i < 3; i++) { capsule(b, 44 + i * 5, gy - 21, 47 + i * 5, gy - 22, 1.6, R.slate, { r1: 1 }); b.set(43 + i * 5, gy - 22, steel[4]!); }
    ball(b, 56, gy - 24, 6, 3, wood, { hard: true }); for (let i = 0; i < 6; i++) ball(b, 52 + i * 2, gy - 27 + (i % 2), 1.6, 1.6, i % 2 ? R.roof : R.moss, { rim: false }); capsule(b, 28, 41, 28, 49, 0.6, LINEN); for (let i = 0; i < 3; i++) { capsule(b, 15 + i * 12, 40, 15 + i * 12, 44, 0.6, LINEN); ball(b, 15 + i * 12, 46, 2.4, 2, i % 2 ? R.thatch : R.roof, { rim: false }); } }
  else { for (let i = 0; i < 3; i++) { const x = 15 + i * 8; ball(b, x, gy - 26, 3.4, 3.6, R.roof, { rim: true }); ball(b, x, gy - 30, 1.6, 1, R.roof, { rim: true }); b.set(x - 1, gy - 27, R.plaster[3]!); }
    for (let i = 0; i < 3; i++) { slab(b, 40 + i * 7, gy - 28, 6, 6, Cs[(i + 2) % 6]!); b.hline(40 + i * 7, gy - 26, 6, Cs[(i + 2) % 6]![0]!); } ball(b, 62, gy - 22, 3, 3, LINEN, {}); b.set(62, gy - 25, C("#8a5a3a")); for (let i = 0; i < 2; i++) { capsule(b, 26 + i * 18, 36, 26 + i * 18, 42, 0.6, steel); slab(b, 24 + i * 18, 42, 5, 3, steel); } }
  // awning with scalloped hem and stripes, with two-frame-free static folds
  for (let y = 8; y < 28; y++) { const t = (y - 8) / 20; const inset = (1 - t) * 8; for (let x = Math.floor(2 + inset * 0); x < W - 2; x++) { const stripe = (Math.floor((x - 2) / 6)) % 2; const Rm = stripe ? A : LINEN; const nx = (x - 36) / 36; let c = pick(Rm, 1.8 + lamb(nx * 0.4, -0.5 + t * 0.6) * 1.1 + (t > 0.85 ? -0.8 : 0), x, y); if (y === 8) c = Rm[3]!; if ((x - 2) % 6 === 0) c = Rm[0]!; b.set(x, y, c); } }
  for (let x = 2; x < W - 2; x++) { const sc = Math.floor((x - 2) / 6); const phase = (x - 2) % 6; const dip = Math.round(Math.sin((phase / 6) * Math.PI) * 3); const Rm = sc % 2 ? A : LINEN; for (let j = 0; j < dip; j++) b.set(x, 28 + j, pick(Rm, 1.2 - j * 0.3, x, 28 + j)); b.set(x, 28 + dip, Rm[0]!); }
  b.ao(4, H - 4, 66, 3, 0.35);
}
export { mixC };
