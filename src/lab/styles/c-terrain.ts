/** Style C terrain: clean flat-textured 24px tiles, sparse marks, deliberate 1-2px edge treatments. */
import { Px, hash, rng } from "../kit.ts";
import type { TerrainCtx, TerrainKind } from "../types.ts";
import { K } from "./c-pal.ts";

const T = 24;
type Side = "n" | "e" | "s" | "w";
const HARD: TerrainKind[] = ["cobble", "flag", "planks"];
const SOFT: TerrainKind[] = ["grass", "forest", "sand", "field"];
const isHard = (k: TerrainKind): boolean => HARD.includes(k);
const isSoft = (k: TerrainKind): boolean => SOFT.includes(k);

/** put pixel at (i along the edge, d depth from the edge) for the given side */
function put(p: Px, s: Side, i: number, d: number, col: string): void {
  if (i < 0 || i >= T) return;
  if (s === "n") p.set(i, d, col); else if (s === "s") p.set(i, T - 1 - d, col); else if (s === "w") p.set(d, i, col); else p.set(T - 1 - d, i, col);
}
function run(p: Px, s: Side, d: number, col: string, from = 0, to = T): void { for (let i = from; i < to; i++) put(p, s, i, d, col); }

function base(kind: TerrainKind, v: number, frame: number): Px {
  const p = new Px(T, T); const r = rng(hash(v + 1, kind.length * 31 + kind.charCodeAt(0)));
  const spot = (n: number, m = 3): [number, number][] => Array.from({ length: n }, () => [m + Math.floor(r() * (T - 2 * m - 3)), m + Math.floor(r() * (T - 2 * m - 3))] as [number, number]);
  switch (kind) {
    case "grass": {
      p.rect(0, 0, T, T, K.g1);
      for (const [x, y] of spot(5)) { p.set(x, y + 1, K.g2); p.set(x + 1, y, K.g2); p.set(x + 2, y + 1, K.g2); p.set(x + 1, y - 1 >= 0 ? y - 1 : y, K.gh); }
      for (const [x, y] of spot(3, 2)) p.set(x, y, K.gh);
      for (const [x, y] of spot(2, 2)) p.hline(x, y, 2, K.g2);
      break;
    }
    case "forest": {
      p.rect(0, 0, T, T, K.f1);
      for (const [x, y] of spot(4, 2)) { p.rect(x, y, 4, 3, K.f2); p.hline(x + 1, y + 3, 2, K.f2); }
      for (const [x, y] of spot(4)) { p.set(x, y, K.fleaf); p.set(x + 1, y + 1, K.fleaf); }
      for (const [x, y] of spot(2)) p.set(x, y, K.f3);
      break;
    }
    case "dirt": {
      p.rect(0, 0, T, T, K.d1);
      for (const [x, y] of spot(6)) p.hline(x, y, 2 + (x & 1), K.d2);
      for (const [x, y] of spot(4)) p.set(x, y, K.dh);
      for (const [x, y] of spot(2)) { p.hline(x, y, 3, K.d3); p.hline(x + 1, y + 1, 2, K.d3); }
      break;
    }
    case "cobble": {
      p.rect(0, 0, T, T, "#7e7a76");
      const rows = [0, 6, 12, 18]; // 4 rows of 6px
      rows.forEach((y0, ri) => {
        const off = ri % 2 ? 4 : 0; const widths = ri % 2 ? [8, 8, 8] : [8, 8, 8];
        let x0 = -off;
        for (const w of widths) { const rx = Math.max(0, x0), rw = Math.min(T, x0 + w) - rx; if (rw > 1) { const tone = (hash(v, ri, x0) % 3) === 0; p.rect(rx, y0, rw - 1, 5, tone ? "#a6a29a" : K.c1); p.hline(rx, y0 + 4, rw - 1, tone ? "#8c8882" : "#9c9890"); } x0 += w; }
        if (off) { p.rect(T - 4, y0, 3, 5, K.c1); p.hline(T - 4, y0 + 4, 3, K.c2); }
      });
      break;
    }
    case "flag": {
      p.rect(0, 0, T, T, K.fl3);
      p.rect(0, 0, 11, 11, K.fl1); p.rect(12, 0, 12, 11, v % 2 ? K.fl1 : K.fl2); p.rect(0, 12, 11, 12, v % 2 ? K.fl2 : K.fl1); p.rect(12, 12, 12, 12, K.fl1);
      for (const [x0, y0] of [[0, 0], [12, 0], [0, 12], [12, 12]] as const) { p.hline(x0, y0 + (y0 ? 11 : 10), 11, K.fl2); p.vline(x0 + (x0 ? 11 : 10), y0, 11, K.fl2); p.set(x0 + 1, y0 + 1, "#b4b8d4"); }
      const cx = 3 + (v * 5) % 14, cy = 3 + (v * 7) % 12; p.line(cx, cy, cx + 3, cy + 2, K.fl3); p.line(cx + 3, cy + 2, cx + 4, cy + 5, K.fl3);
      if (v % 2 === 0) { p.set(cx + 8 > 20 ? 5 : cx + 8, 17, K.moss); p.set(cx + 8 > 20 ? 6 : cx + 9, 17, K.moss); p.set(cx + 8 > 20 ? 5 : cx + 8, 18, K.l3); }
      break;
    }
    case "water": {
      p.rect(0, 0, T, T, K.w1);
      const f = frame % 4; const dash = (x: number, y: number, w: number, col: string): void => { p.hline(((x + f * 2) % T), y, w, col); if (((x + f * 2) % T) + w > T) p.hline(0, y, ((x + f * 2) % T) + w - T, col); };
      const ys = [3, 8, 13, 18, 22]; ys.forEach((y, i) => { dash((i * 7 + v * 5) % T, y + (v % 2), 4, K.wl); dash((i * 11 + v * 3 + 9) % T, y + 2, 3, K.w2); });
      break;
    }
    case "sand": {
      p.rect(0, 0, T, T, K.sa1);
      for (const [x, y] of spot(6)) p.set(x, y, K.sa2);
      for (const [x, y] of spot(2)) { p.hline(x, y, 3, K.sa2); p.set(x + 3, y + 1, K.sa2); }
      for (const [x, y] of spot(1, 4)) { p.set(x, y, K.white); p.set(x + 1, y, K.cream2); }
      break;
    }
    case "planks": {
      p.rect(0, 0, T, T, K.p3);
      for (let i = 0; i < 4; i++) { const x0 = i * 6; p.rect(x0, 0, 5, T, K.p1); p.vline(x0 + 4, 0, T, K.p2); p.vline(x0, 0, T, "#d7a35e"); const y0 = (hash(v, i) % 3) * 8 + 2; p.set(x0 + 2, y0, K.p3); p.set(x0 + 2, y0 + 1, K.p2); p.set(x0 + 1, T - 3, K.wd3); p.set(x0 + 3, 2, K.wd3); }
      break;
    }
    case "field": {
      p.rect(0, 0, T, T, K.fi1);
      for (let y = 0; y < T; y += 6) { p.rect(0, y + 3, T, 3, K.fi2); for (let x = 2 + (v * 3 + y) % 5; x < T - 2; x += 6) { p.set(x, y + 2, K.crop); p.set(x - 1, y + 1, K.crop); p.set(x + 1, y + 1, K.crop); p.set(x, y + 1, K.crop2); } }
      break;
    }
  }
  return p;
}

function edges(p: Px, kind: TerrainKind, v: number, ctx: TerrainCtx): void {
  const nb = ctx.nb; const r = rng(hash(v + 7, kind.length * 13));
  const sides: [Side, TerrainKind][] = [["n", nb.n], ["e", nb.e], ["s", nb.s], ["w", nb.w]];
  for (const [s, n] of sides) {
    if (n === kind) continue;
    switch (kind) {
      case "dirt":
        if (isSoft(n) || n === "water") {
          run(p, s, 0, K.d3); run(p, s, 1, K.d2, 0, T);
          if (n !== "water") for (let i = 2; i < T - 3; i += 5 + Math.floor(r() * 3)) { if (r() < 0.7) { for (let a = 0; a < 3; a++) put(p, s, i + a, 1, K.s1); for (let a = 0; a < 3; a++) put(p, s, i + a, 2, K.s3); put(p, s, i, 2, K.s2); } }
        } else if (isHard(n)) { run(p, s, 0, K.d2); }
        break;
      case "cobble": case "flag": {
        const dark = kind === "cobble" ? K.mort : K.fl3; const mid = kind === "cobble" ? K.c3 : K.fl2;
        if (n === "dirt" || isSoft(n) || n === "water") { run(p, s, 0, dark); run(p, s, 1, mid); if (n !== "dirt") { for (let i = 3; i < T - 3; i += 6) { put(p, s, i, 2, mid); put(p, s, i + 1, 2, mid); } } }
        else run(p, s, 0, dark);
        break;
      }
      case "planks": run(p, s, 0, K.p3); run(p, s, 1, K.p2); break;
      case "field": run(p, s, 0, K.fi2); run(p, s, 1, K.fi2, 0, T); break;
      case "grass":
        if (n === "water") { for (let i = 0; i < T; i++) { const d = 1 + ((i + v) % 5 === 0 ? 1 : 0); for (let a = 0; a < d; a++) put(p, s, i, a, K.d3); put(p, s, i, d, K.d2); } }
        else if (n === "sand") { for (let i = 0; i < T; i++) if ((i * 7 + v) % 5 < 2) put(p, s, i, 0, K.g2); }
        break;
      case "forest":
        if (n === "grass") { let i = 0; while (i < T) { const w = 2 + Math.floor(r() * 3), d = 1 + Math.floor(r() * 3); for (let a = 0; a < w; a++) for (let b = 0; b < d; b++) put(p, s, i + a, b, b === d - 1 ? K.g2 : K.g1); i += w + Math.floor(r() * 3); } }
        else { run(p, s, 0, K.f3); }
        break;
      case "sand":
        if (n === "water") { run(p, s, 0, K.sa3); run(p, s, 1, K.sa2, 0, T); }
        else { for (let i = 0; i < T; i++) { if ((i + v * 3) % 4 !== 3) put(p, s, i, 0, K.sa2); if ((i * 5 + v) % 7 === 0) put(p, s, i, 1, K.sa2); } }
        break;
      case "water": {
        const f = ctx.frame % 4; const d1 = f === 1 || f === 2 ? 2 : 1;
        run(p, s, 0, K.foam); for (let i = 0; i < T; i++) { if ((i + f * 2) % 6 < 4) put(p, s, i, 1, K.foam); if (d1 === 2 && (i + f) % 3 === 0) put(p, s, i, 2, K.wl); else if ((i + f * 3) % 4 === 0) put(p, s, i, 2, K.wl); }
        break;
      }
    }
  }
  // convex/concave corner notches where only the diagonal differs
  const diag: [Side, Side, TerrainKind, number, number][] = [["n", "e", nb.ne, T - 1, 0], ["s", "e", nb.se, T - 1, T - 1], ["s", "w", nb.sw, 0, T - 1], ["n", "w", nb.nw, 0, 0]];
  for (const [a, b, dn, cx, cy] of diag) {
    if (dn === kind) continue;
    const na = a === "n" ? nb.n : nb.s, nbb = b === "e" ? nb.e : nb.w; if (na !== kind || nbb !== kind) continue;
    const sx = cx === 0 ? 1 : -1, sy = cy === 0 ? 1 : -1;
    if (kind === "water") { p.set(cx, cy, K.foam); p.set(cx + sx, cy, K.foam); p.set(cx, cy + sy, K.foam); p.set(cx + sx, cy + sy, K.wl); }
    else if (kind === "dirt" && (isSoft(dn) || dn === "water")) { p.set(cx, cy, K.g1); p.set(cx + sx, cy, K.d3); p.set(cx, cy + sy, K.d3); p.set(cx + sx, cy + sy, K.d2); }
    else if (kind === "cobble") { p.set(cx, cy, K.mort); p.set(cx + sx, cy, K.mort); p.set(cx, cy + sy, K.mort); }
    else if (kind === "flag") { p.set(cx, cy, K.fl3); p.set(cx + sx, cy, K.fl3); p.set(cx, cy + sy, K.fl3); }
  }
}

export function paintTerrain(kind: TerrainKind, variant: number, ctx: TerrainCtx): HTMLCanvasElement {
  const p = base(kind, variant, ctx.frame); edges(p, kind, variant, ctx); return p.c;
}
