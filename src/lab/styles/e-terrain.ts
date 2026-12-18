/** Style E terrain: 32px ground tiles with paper grain, hatched shade, ragged soft transitions and inked hard kerbs. */
import { Px, hash, rng, mix, rgb, type Canvas } from "../kit.ts";
import type { TerrainCtx, TerrainKind } from "../types.ts";
import { C, vnoise, pick, clamp } from "./e-kit.ts";

const N = 32;
const PRI: Record<TerrainKind, number> = { water: 0, sand: 1, dirt: 2, field: 2, grass: 4, forest: 5, planks: 9, cobble: 8, flag: 8 };
const HARD = new Set<TerrainKind>(["cobble", "flag", "planks"]);
const SOFT_SPILL = new Set<TerrainKind>(["grass", "forest", "dirt"]);

function gnoise(x: number, y: number, seed: number): number { return vnoise(x, y, 8, N, seed) * 0.62 + vnoise(x, y, 4, N, seed + 7) * 0.38; }
function tone(p: Px, seed: number, lo: string, mid: string, hi: string, tLo = 0.3, tHi = 0.66, dith = 0.06): void {
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const n = gnoise(x, y, seed); const ch = (x + y) % 2 === 0; let c = mid;
    if (n > tHi || (n > tHi - dith && ch)) c = hi; else if (n < tLo || (n < tLo + dith && ch)) c = lo; p.set(x, y, c);
  }
}
function flecks(p: Px, r: () => number, n: number, cols: string[]): void { for (let i = 0; i < n; i++) p.set(Math.floor(r() * N), Math.floor(r() * N), pick(r, cols)); }

const baseCache = new Map<string, Px>();
function base(kind: TerrainKind, v: number): Px {
  const key = kind + v; const hit = baseCache.get(key); if (hit) return hit;
  const p = new Px(N, N); const seed = hash(kind.length, kind.charCodeAt(1), v + 11); const r = rng(seed);
  switch (kind) {
    case "grass": {
      tone(p, seed, C.m1, C.m2, C.m3, 0.3, 0.66);
      for (let i = 0; i < 9; i++) { const x = 1 + Math.floor(r() * 30), y = 3 + Math.floor(r() * 27); const dk = vnoise(x, y, 8, N, seed) < 0.45; p.vline(x, y - 2, 3, dk ? C.m0 : C.m1); p.set(x - 1, y - 1, dk ? C.m1 : C.m3); p.set(x + 1, y - 2, dk ? C.m1 : C.m4); }
      for (let i = 0; i < 5; i++) { const x = Math.floor(r() * 26), y = Math.floor(r() * 28); if (vnoise(x, y, 8, N, seed) < 0.42) for (let k = 0; k < 4; k++) p.set(x + k, y + k, C.m1); }
      if (v >= 2) { const hx = 4 + Math.floor(r() * 22), hy = 6 + Math.floor(r() * 20); for (let i = 0; i < 4; i++) p.set(hx + Math.floor(r() * 5), hy + Math.floor(r() * 4), i % 2 ? C.h1 : C.h0); }
      if (v === 1) { const sx = 6 + Math.floor(r() * 18), sy = 8 + Math.floor(r() * 16); p.rect(sx, sy, 3, 2, C.s2); p.hline(sx, sy, 3, C.s3); p.hline(sx, sy + 2, 3, C.ink); p.set(sx + 3, sy + 1, C.inkM); }
      flecks(p, r, 22, [C.m4, C.m0, C.o1]);
      break;
    }
    case "forest": {
      tone(p, seed, "#212b1a", C.m0, C.m1, 0.32, 0.7);
      for (let i = 0; i < 18; i++) { const x = Math.floor(r() * 30), y = Math.floor(r() * 30); p.set(x, y, pick(r, [C.o0, C.t1, C.o0])); if (r() < 0.5) p.set(x + 1, y + 1, C.t0); }
      for (let i = 0; i < 4; i++) { const x = 2 + Math.floor(r() * 24), y = 2 + Math.floor(r() * 26); p.line(x, y, x + 3 + Math.floor(r() * 3), y + Math.floor(r() * 5) - 2, C.t0); p.set(x + 1, y + 1, C.t1); }
      for (let i = 0; i < 2; i++) { const x = 3 + Math.floor(r() * 24), y = 5 + Math.floor(r() * 22); p.line(x, y, x + 3, y - 3, C.m2); p.line(x + 1, y - 1, x + 3, y, C.m2); p.line(x, y, x - 2, y - 3, C.m2); }
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (vnoise(x, y, 6, N, seed + 3) > 0.76 && (x + y) % 3 === 0) p.set(x, y, C.m2); // dappled light
      flecks(p, r, 14, ["#1a2214", C.m2]);
      break;
    }
    case "dirt": {
      tone(p, seed, C.dirt0, C.dirt1, C.dirt2, 0.28, 0.68);
      for (let i = 0; i < 7; i++) { const x = 1 + Math.floor(r() * 28), y = 1 + Math.floor(r() * 28); const big = r() < 0.4; p.rect(x, y, big ? 3 : 2, big ? 2 : 1, C.dirt3); p.hline(x, y + (big ? 2 : 1), big ? 3 : 2, C.dirt0); }
      for (let i = 0; i < 6; i++) { const x = Math.floor(r() * 26), y = Math.floor(r() * 30); p.hline(x, y, 3 + Math.floor(r() * 4), C.dirt0); }
      for (let i = 0; i < 3; i++) { const x = Math.floor(r() * 28), y = Math.floor(r() * 26); for (let k = 0; k < 3; k++) p.set(x + k, y + k, C.dirt0); }
      flecks(p, r, 26, [C.dirt3, C.dirt0, C.t1]);
      break;
    }
    case "cobble": {
      p.rect(0, 0, N, N, "#2c2118");
      const rows = [[0, 10], [10, 11], [21, 11]] as const;
      rows.forEach(([y0, hh], ri) => {
        const cuts: number[] = []; let s = 0; const k = 3 + (r() < 0.5 ? 1 : 0); const parts = [] as number[]; for (let i = 0; i < k; i++) parts.push(0.6 + r()); const sum = parts.reduce((a, b) => a + b, 0);
        for (let i = 0; i < k; i++) { s += (parts[i]! / sum) * N; cuts.push(Math.round(s)); } cuts[k - 1] = N; let x0 = 0;
        for (const x1 of cuts) {
          const w = x1 - x0; if (w > 1) {
            const warm = r() < 0.3; const b = warm ? "#797266" : pick(r, ["#716f66", "#77766c", "#6c6c63"]); const X = x0 + 1, Y = y0 + 1, W = w - 1, Hh = hh - 1;
            p.rect(X, Y, W, Hh, b); p.hline(X, Y, W, mix(b, C.s4, 0.22)); p.vline(X, Y, Hh, mix(b, C.s4, 0.12)); p.hline(X, Y + Hh - 1, W, mix(b, "#1e1812", 0.35)); p.vline(X + W - 1, Y, Hh, mix(b, "#1e1812", 0.25));
            p.set(X, Y, "#2c2118"); p.set(X + W - 1, Y + Hh - 1, "#2c2118");
            for (let i = 0; i < 3; i++) p.set(X + 1 + Math.floor(r() * Math.max(1, W - 2)), Y + 1 + Math.floor(r() * Math.max(1, Hh - 2)), r() < 0.5 ? mix(b, "#000", 0.14) : mix(b, "#fff", 0.14));
            if (r() < 0.07) p.line(X + 2, Y + 2, X + Math.min(W - 2, 5), Y + Hh - 3, "#4a443a");
          }
          x0 = x1;
        }
        if (ri === 1 && r() < 0.8) for (let i = 0; i < 5; i++) p.set(Math.floor(r() * N), y0 + Math.floor(r() * 2), pick(r, [C.m2, C.m3])); // moss in mortar
      });
      flecks(p, r, 8, ["#1e1812"]);
      break;
    }
    case "flag": {
      p.rect(0, 0, N, N, "#3a3b34");
      const slab = (x: number, y: number, w: number, h: number): void => {
        const b = pick(r, ["#6a6e64", "#767a6c", "#60655b", "#7a7868", "#5e665a"]); p.rect(x, y, w, h, b); p.hline(x, y, w, mix(b, C.s4, 0.4)); p.vline(x, y, h, mix(b, C.s4, 0.25)); p.hline(x, y + h - 1, w, mix(b, "#000", 0.3)); p.vline(x + w - 1, y, h, mix(b, "#000", 0.25));
        for (let i = 0; i < 6; i++) p.set(x + 1 + Math.floor(r() * (w - 2)), y + 1 + Math.floor(r() * (h - 2)), r() < 0.5 ? mix(b, "#000", 0.18) : mix(b, "#fff", 0.18));
        if (r() < 0.4) { const cx = x + 3 + Math.floor(r() * (w - 8)); p.line(cx, y + 2, cx + 5, y + h - 3, "#3a3e38"); p.line(cx + 5, y + h - 3, cx + 7, y + h - 4, "#3a3e38"); }
        if (r() < 0.4) { const mx = x + Math.floor(r() * (w - 5)); for (let i = 0; i < 5; i++) p.set(mx + i, y + h - 2 - (i % 2), i % 2 ? C.m2 : C.m3); }
        p.set(x, y, "#3a3b34");
      };
      const sp = 14 + Math.floor(r() * 5); slab(1, 1, sp - 1, 14); slab(sp + 1, 1, N - sp - 2, 14); const sp2 = 8 + Math.floor(r() * 10); slab(1, 17, sp2 - 1, 14); slab(sp2 + 1, 17, N - sp2 - 2, 14);
      if (v === 3) { p.set(14, 8, C.br1); p.set(15, 8, C.br0); } flecks(p, r, 6, ["#1e1e1a"]);
      break;
    }
    case "water": {
      tone(p, seed, C.w0, C.w1, C.w2, 0.34, 0.72, 0.05);
      flecks(p, r, 10, [C.w0]);
      break;
    }
    case "sand": {
      tone(p, seed, C.sand0, C.sand1, C.sand2, 0.3, 0.68);
      for (let i = 0; i < 5; i++) { const x = Math.floor(r() * 22), y = 2 + Math.floor(r() * 28); for (let k = 0; k < 8; k++) p.set(x + k, y + Math.round(Math.sin(k * 0.8 + i) * 1), k % 2 ? C.sand0 : C.sand2); }
      for (let i = 0; i < 3; i++) { const x = 2 + Math.floor(r() * 28), y = 2 + Math.floor(r() * 28); p.rect(x, y, 2, 1, C.s3); p.set(x, y + 1, C.dirt0); }
      flecks(p, r, 28, [C.sand2, C.sand0, C.dirt2]);
      break;
    }
    case "planks": {
      p.rect(0, 0, N, N, C.ink); for (let i = 0; i < 4; i++) {
        const y = i * 8; const b = pick(r, [C.t2, C.t2, C.t3, C.t1]); p.rect(0, y, N, 7, b); p.hline(0, y, N, mix(b, C.t4, 0.5)); p.hline(0, y + 6, N, mix(b, C.t0, 0.5));
        const off = Math.floor(r() * 24) + 4; p.vline(off, y, 7, C.ink); // butt joint
        for (let g = 0; g < 3; g++) p.hline(Math.floor(r() * 18), y + 2 + Math.floor(r() * 3), 5 + Math.floor(r() * 9), mix(b, C.t0, 0.45));
        p.set(off - 2, y + 3, C.s1); p.set(off + 2, y + 3, C.s1); p.set(1, y + 3, C.s1); p.set(30, y + 3, C.s1);
        if (r() < 0.3) { const kx = 4 + Math.floor(r() * 22); p.set(kx, y + 3, C.t0); p.set(kx + 1, y + 3, C.ink); }
      }
      break;
    }
    case "field": {
      p.rect(0, 0, N, N, C.dirt1);
      for (let i = 0; i < 4; i++) {
        const y = i * 8; p.rect(0, y, N, 3, C.dirt0); p.hline(0, y + 3, N, C.dirt3); p.rect(0, y + 4, N, 2, C.dirt2); p.rect(0, y + 6, N, 2, C.dirt1);
        for (let x = 0; x < N; x++) if ((x + i * 3) % 4 === 0) p.set(x, y + 1, C.t0);
        for (let k = 0; k < 4; k++) { const x = 3 + k * 8 + Math.floor(r() * 3); const hh = 2 + Math.floor(r() * 3); p.vline(x, y + 3 - hh, hh, C.m3); p.set(x - 1, y + 2 - hh, C.m4); p.set(x + 1, y + 2 - hh + 1, C.m2); p.set(x, y + 3, C.ink); }
      }
      flecks(p, r, 14, [C.dirt0, C.dirt3]);
      break;
    }
  }
  // paper grain
  if (kind !== "water") { const rr = rng(seed + 99); for (let i = 0; i < 26; i++) { const x = Math.floor(rr() * N), y = Math.floor(rr() * N); p.set(x, y, rr() < 0.5 ? "rgba(255,240,200,0.10)" : "rgba(20,10,0,0.10)"); } }
  baseCache.set(key, p); return p;
}

const imgCache = new Map<string, ImageData>();
function img(kind: TerrainKind, v: number): ImageData { const k = kind + v; let d = imgCache.get(k); if (!d) { d = base(kind, v).g.getImageData(0, 0, N, N); imgCache.set(k, d); } return d; }

function profile(side: string, nbKind: string, v: number, lo: number, hi: number): number[] {
  const seed = hash(side.charCodeAt(0), nbKind.length, nbKind.charCodeAt(0), v & 1); const out: number[] = [];
  for (let i = 0; i < N; i++) { const t = vnoise(i, 3, 6, N, seed) * 0.7 + vnoise(i, 9, 3, N, seed + 5) * 0.3; const taper = Math.min(1, Math.min(i, N - 1 - i) / 3); const m = (lo + hi) / 2; out.push(Math.round(m + (lo + (hi - lo) * t - m) * taper)); }
  return out;
}

type D = ImageData;
function px(d: D, x: number, y: number, c: [number, number, number]): void { if (x < 0 || y < 0 || x >= N || y >= N) return; const i = (y * N + x) * 4; d.data[i] = c[0]; d.data[i + 1] = c[1]; d.data[i + 2] = c[2]; d.data[i + 3] = 255; }
const SIDES = [["n", 0, -1], ["e", 1, 0], ["s", 0, 1], ["w", -1, 0]] as const;
function at(side: string, i: number, j: number): [number, number] { return side === "n" ? [i, j] : side === "s" ? [i, N - 1 - j] : side === "w" ? [j, i] : [N - 1 - j, i]; }

function spill(d: D, side: string, nbKind: TerrainKind, v: number, hardNb: boolean): void {
  const src = img(nbKind, v); const dep = profile(side, nbKind, v, nbKind === "forest" ? 5 : 3, nbKind === "forest" ? 11 : 8);
  for (let i = 0; i < N; i++) for (let j = 0; j <= dep[i]!; j++) {
    const [x, y] = at(side, i, j); const k = (y * N + x) * 4; let c: [number, number, number] = [src.data[k]!, src.data[k + 1]!, src.data[k + 2]!];
    if (j === dep[i]) c = rgb(mix(`#${[...c].map((q) => q.toString(16).padStart(2, "0")).join("")}`, nbKind === "forest" ? "#10140c" : "#1c2414", 0.55));
    else if (j === dep[i]! - 1 && (i + j) % 2 === 0) c = rgb(mix(`#${[...c].map((q) => q.toString(16).padStart(2, "0")).join("")}`, "#10140c", 0.3));
    px(d, x, y, c);
  }
  // blade tufts poking past the edge
  for (let i = 1; i < N - 1; i += 1) if (hash(i, side.charCodeAt(0), v) % 7 === 0) { const j0 = dep[i]! + 1; const len = 1 + (hash(i, 5, v) % 3); for (let k = 0; k < len; k++) { const [x, y] = at(side, i + (k > 1 ? 1 : 0), j0 + k); px(d, x, y, rgb(nbKind === "forest" ? C.m0 : k === len - 1 ? C.m3 : C.m1)); } }
  void hardNb;
}

export function paintTerrain(kind: TerrainKind, v: number, ctx: TerrainCtx): Canvas {
  const out = new Px(N, N); out.blit(base(kind, v), 0, 0); const nb = ctx.nb;
  const hasEdge = Object.values(nb).some((k) => k !== kind);
  if (kind === "water") {
    const r = rng(hash(v, 4)); const f = ctx.frame;
    for (let i = 0; i < 7; i++) { const x0 = Math.floor(r() * 24), y = 2 + Math.floor(r() * 28), len = 4 + Math.floor(r() * 6); const ph = (x0 + f * 3) % 30; const ww = ((ph + len) > 31) ? 31 - ph : len; out.hline(ph, y, ww, i % 3 === 0 ? C.w0 : C.w3); if (i % 2 === 0) out.hline(ph + 1, y + 1, Math.max(1, ww - 2), C.w0); }
    for (let i = 0; i < 4; i++) { const x = Math.floor(r() * 28), y = Math.floor(r() * 30); for (let k = 0; k < 3; k++) out.set((x + k + f * 2) % 32, y + k, C.w0); } // hatch
  }
  if (!hasEdge) return out.c;
  const d = out.g.getImageData(0, 0, N, N);
  // cardinal edges
  for (const [side, dx, dy] of SIDES) {
    const k = nb[side]; if (k === kind) continue; void dx; void dy;
    if (kind === "water") {
      if (k === "planks") { for (let i = 0; i < N; i++) for (let j = 0; j < 5; j++) if ((i + j) % 2 === 0 || j < 2) { const [x, y] = at(side, i, j); px(d, x, y, rgb(C.w0)); } }
      else for (let i = 0; i < N; i++) { const dep = 2 + (hash(i, side.charCodeAt(0)) % 2); for (let j = 0; j < dep; j++) { const [x, y] = at(side, i, j); px(d, x, y, rgb(j === 0 ? C.ink : j === 1 ? C.w0 : (i % 2 ? C.w1 : C.w3))); } }
    } else if (kind === "sand" && k === "water") {
      const dep = profile(side, "wet", v, 3, 6); for (let i = 0; i < N; i++) for (let j = 0; j < dep[i]!; j++) { const [x, y] = at(side, i, j); px(d, x, y, rgb(j === dep[i]! - 1 ? C.dirt1 : (i + j) % 2 === 0 ? C.sand0 : C.dirt2)); }
    } else if (HARD.has(kind)) {
      if (!HARD.has(k)) for (let i = 0; i < N; i++) { const [x, y] = at(side, i, 0); px(d, x, y, rgb(C.ink)); const [x2, y2] = at(side, i, 1); px(d, x2, y2, rgb(i % 3 === 0 ? C.s4 : C.s3)); }
    } else if (HARD.has(k)) {
      if (k !== "planks") for (let i = 0; i < N; i++) for (let j = 0; j < 3; j++) { if (j === 2 && i % 2) continue; const [x, y] = at(side, i, j); const q = (y * N + x) * 4; d.data[q] = d.data[q]! * (j === 0 ? 0.5 : 0.7); d.data[q + 1] = d.data[q + 1]! * (j === 0 ? 0.5 : 0.7); d.data[q + 2] = d.data[q + 2]! * (j === 0 ? 0.5 : 0.7); }
    } else if (PRI[k] > PRI[kind] && SOFT_SPILL.has(k)) spill(d, side, k, v, false);
  }
  // corner blobs where only the diagonal differs
  const corners = [["nw", "n", "w", 0, 0], ["ne", "n", "e", N - 1, 0], ["sw", "s", "w", 0, N - 1], ["se", "s", "e", N - 1, N - 1]] as const;
  for (const [dg, a, b, cx, cy] of corners) {
    const k = nb[dg]; if (k === kind || nb[a] !== kind || nb[b] !== kind || !(PRI[k] > PRI[kind] && SOFT_SPILL.has(k)) || kind === "water" || HARD.has(kind)) continue;
    const src = img(k, v); const rr = 5 + (hash(cx, cy, v) % 3);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const dd = Math.hypot(x - cx, y - cy); if (dd < rr) { const q = (y * N + x) * 4; px(d, x, y, dd > rr - 1.2 ? rgb("#1c2414") : [src.data[q]!, src.data[q + 1]!, src.data[q + 2]!]); } }
  }
  out.g.putImageData(d, 0, 0); void clamp;
  return out.c;
}
