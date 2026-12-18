/** Style B — shared palette + tiny shading helpers. ONE global palette (27 colours); everything in the world picks from it. */
import { Px, hash } from "../kit.ts";

export const C = {
  // deep teal-blue shadows
  k0: "#0a1015", k1: "#111d24", k2: "#1a2c33", k3: "#264048",
  // desaturated moss
  g0: "#1c3731", g1: "#2b4d41", g2: "#44684f", g3: "#6a8a5c",
  // cold stone
  s0: "#2a3841", s1: "#3f525c", s2: "#5e7478", s3: "#879a95", s4: "#b5c2b4",
  // earth, wood, skin
  e0: "#3a2f2c", e1: "#5b4a40", e2: "#84694f", e3: "#b08d68", e4: "#dcb990",
  // water
  w0: "#0d2733", w1: "#174050", w2: "#357886", w3: "#8bbdb6",
  // warm accents (reserved: light sources, doorways, fire, the player)
  a0: "#a8401f", a1: "#e2792b", a2: "#f7c660",
  // dusk violet cloth
  v0: "#4a4468",
} as const;
export const PALETTE: string[] = Object.values(C);

const RAMPS: string[][] = [[C.k0, C.k1, C.k2, C.k3], [C.g0, C.g1, C.g2, C.g3], [C.s0, C.s1, C.s2, C.s3, C.s4], [C.e0, C.e1, C.e2, C.e3, C.e4], [C.w0, C.w1, C.w2, C.w3], [C.a0, C.a1, C.a2]];
export function darker(c: string, n = 1): string { for (const r of RAMPS) { const i = r.indexOf(c); if (i >= 0) return r[Math.max(0, i - n)]!; } return c; }
export function lighter(c: string, n = 1): string { for (const r of RAMPS) { const i = r.indexOf(c); if (i >= 0) return r[Math.min(r.length - 1, i + n)]!; } return c; }

/** Smooth periodic value noise on a 16x16 tile (period 16) in 0..1. Two octaves. */
export function pn(x: number, y: number, seed: number): number {
  const oct = (cells: number, sd: number): number => {
    const s = 16 / cells; const fx = x / s, fy = y / s; const ix = Math.floor(fx), iy = Math.floor(fy); const tx = fx - ix, ty = fy - iy;
    const v = (i: number, j: number): number => (hash(((i % cells) + cells) % cells, ((j % cells) + cells) % cells, sd) % 1000) / 1000;
    const sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
    return (v(ix, iy) * (1 - sx) + v(ix + 1, iy) * sx) * (1 - sy) + (v(ix, iy + 1) * (1 - sx) + v(ix + 1, iy + 1) * sx) * sy;
  };
  return oct(4, seed) * 0.62 + oct(8, seed + 91) * 0.38;
}

/** Translucent shadow pixel(s); the world's only blended colour (a dark teal at low alpha). */
export function sh(p: Px, x: number, y: number, w: number, h: number, a = 0.4): void { const g = p.g; g.save(); g.globalAlpha = a; g.fillStyle = C.k0; g.fillRect(x | 0, y | 0, w | 0, h | 0); g.restore(); }
/** Long dithered cast shadow: a skewed band going right. rows h, starts at x, length w, skew = px shift per row (positive = lean right). */
export function cast(p: Px, x: number, y: number, w: number, h: number, skew = 0.5, a = 0.42): void {
  const g = p.g; g.save(); g.globalAlpha = a; g.fillStyle = C.k0;
  for (let j = 0; j < h; j++) {
    const off = Math.round(j * skew); const len = w - Math.round(j * 0.35);
    for (let i = 0; i < len; i++) { const edge = i >= len - 3 ? 1 : i >= len - 6 ? 2 : 0; if (edge === 1 && (i + j) % 2 === 0) continue; if (edge === 2 && (i + j) % 4 === 0) continue; if (j === 0 && i % 2) continue; g.fillRect(x + off + i, y + j, 1, 1); }
  }
  g.restore();
}

/** Sphere-ish lump with 3 tonal values, light from upper-left, dithered band boundaries. cols = [dark, mid, light]. */
export function lump(p: Px, cx: number, cy: number, rx: number, ry: number, cols: [string, string, string], seed = 0, bias = 0): void {
  for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
    const nx = (x + 0.5 - cx) / rx, ny = (y + 0.5 - cy) / ry; if (nx * nx + ny * ny > 1) continue;
    const n = ((hash(x, y, seed) % 100) / 100 - 0.5) * 0.28; const t = -(nx * 0.55 + ny * 0.8) + n + bias;
    const chk = (x + y) % 2 === 0; let c = cols[1];
    if (t > 0.34) c = cols[2]; else if (t > 0.27) c = chk ? cols[2] : cols[1]; else if (t < -0.34) c = cols[0]; else if (t < -0.27) c = chk ? cols[0] : cols[1];
    p.set(x, y, c);
  }
}
/** Vertical-face shading: rect with a lit left column, shaded right column (no outlines). */
export function slab(p: Px, x: number, y: number, w: number, h: number, mid: string, lit: string, dark: string): void {
  p.rect(x, y, w, h, mid); if (w > 2) { p.vline(x, y, h, lit); p.vline(x + w - 1, y, h, dark); }
}
export function jitter(seed: number, i: number, n: number): number { return hash(seed, i) % n; }
