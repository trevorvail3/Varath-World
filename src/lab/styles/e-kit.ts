/** Style E — Dark Medieval Storybook: palette + ink-and-wash helpers (variable ink line, hatching, paper grain, shaded blobs, coursed stone). */
import { Px, hash, mix, rgb, rng } from "../kit.ts";

export type Ramp = [string, string, string, string]; // dark -> light
export const C = {
  ink: "#241812", inkM: "#3a281c", inkL: "#54392a",
  t0: "#3d2a1c", t1: "#5a3f28", t2: "#7a5836", t3: "#9a7448", t4: "#b8925c",
  s0: "#3a3d3b", s1: "#555a57", s2: "#767a73", s3: "#9a9c8e", s4: "#bcbba6",
  m0: "#26301e", m1: "#37452a", m2: "#4e6034", m3: "#6c7c42", m4: "#8f9a58",
  b0: "#8f8468", b1: "#b5a888", b2: "#d2c6a4", b3: "#e8dfc2",
  o0: "#6e4f22", o1: "#9a7430", o2: "#c0943e", o3: "#dcb865",
  r0: "#4a1c18", r1: "#6e2a20", r2: "#962f22", rust: "#8a4426", rust2: "#b0623a",
  br0: "#6e5a2a", br1: "#a08a42", br2: "#c8b268",
  w0: "#26383a", w1: "#3a5656", w2: "#587a76", w3: "#86a59a",
  f0: "#a8481c", f1: "#e0802a", f2: "#f4b448", f3: "#ffe49a",
  h0: "#4e3a54", h1: "#755a78",
  l0: "#243a62", l1: "#34568c", l2: "#4f78b0",
  g0: "#6f6f66", g1: "#a4a49a", // iron / steel (grey with warm cast)
  dirt0: "#5c4630", dirt1: "#7e6444", dirt2: "#9b7f58", dirt3: "#b79a6c",
  sand0: "#a99468", sand1: "#c4ae80", sand2: "#d9c595",
} as const;
export const RAMP = {
  stone: [C.s0, C.s1, C.s2, C.s3] as Ramp, stoneL: [C.s1, C.s2, C.s3, C.s4] as Ramp,
  wood: [C.t0, C.t1, C.t2, C.t3] as Ramp, woodL: [C.t1, C.t2, C.t3, C.t4] as Ramp,
  moss: [C.m0, C.m1, C.m2, C.m3] as Ramp, mossL: [C.m1, C.m2, C.m3, C.m4] as Ramp,
  bone: [C.b0, C.b1, C.b2, C.b3] as Ramp, straw: [C.o0, C.o1, C.o2, C.o3] as Ramp,
  oxb: [C.r0, C.r1, C.r2, C.rust2] as Ramp, steel: [C.s0, C.g0, C.g1, C.s4] as Ramp,
  lapis: [C.l0, C.l1, C.l2, "#7a9cc8"] as Ramp, fire: [C.f0, C.f1, C.f2, C.f3] as Ramp, water: [C.w0, C.w1, C.w2, C.w3] as Ramp,
  heather: [C.h0, "#634a66", C.h1, "#9a7f9c"] as Ramp, dirt: [C.dirt0, C.dirt1, C.dirt2, C.dirt3] as Ramp, brass: [C.br0, C.br1, C.br2, "#e0d08a"] as Ramp,
  rust: [C.r0, C.rust, C.rust2, "#d08a58"] as Ramp,
};
export const SKIN: Ramp[] = [
  ["#8a5c48", "#b07e64", "#d0a283", "#e4bf9f"], ["#7c503c", "#a37056", "#c69272", "#dcae8c"], ["#6a4432", "#8e5e44", "#b07c5c", "#c89874"],
  ["#4e3022", "#6e4630", "#8e6040", "#a87850"], ["#3a2418", "#563626", "#744a34", "#8e6044"], ["#9a6a52", "#c08e70", "#dcb094", "#eccab0"],
];
export const HAIR: string[] = ["#2a1c14", "#4a3020", "#6e4a2a", "#8f6a3a", "#b69256", "#a8a090", "#c8c0b0", "#d8d4c8"];
export const ACCENT: Ramp[] = [RAMP.lapis, RAMP.oxb, [C.m1, C.m2, C.m3, C.m4], [C.o0, C.o1, C.o2, C.o3], RAMP.heather, [C.w0, C.w1, C.w2, C.w3]];
export const PALETTE: string[] = [...new Set<string>([...Object.values(C), ...SKIN.flat().slice(0, 12), ...HAIR.slice(0, 4)])];

export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
export const clamp = (v: number, a: number, b: number): number => Math.max(a, Math.min(b, v));

/** Tileable value noise (period `per` px, lattice `cell` px). */
export function vnoise(x: number, y: number, cell: number, per: number, seed: number): number {
  const n = Math.max(1, Math.round(per / cell)); const fx = x / cell, fy = y / cell; const ix = Math.floor(fx), iy = Math.floor(fy); const tx = fx - ix, ty = fy - iy;
  const h = (a: number, b: number): number => (hash(((a % n) + n) % n, ((b % n) + n) % n, seed) % 1024) / 1023;
  const sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty); const a = h(ix, iy), b = h(ix + 1, iy), c = h(ix, iy + 1), d = h(ix + 1, iy + 1);
  return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
}
export const pick = <T,>(r: () => number, a: readonly T[]): T => a[Math.floor(r() * a.length)]!;

export function atop(p: Px, f: () => void): void { p.g.save(); p.g.globalCompositeOperation = "source-atop"; f(); p.g.restore(); }
/** Diagonal hatch lines laid only over existing opaque pixels (ink-and-wash shadow). dir 1 = "\", -1 = "/". */
export function hatch(p: Px, x: number, y: number, w: number, h: number, col: string, gap = 3, dir = 1, phase = 0): void {
  atop(p, () => { for (let k = -h; k < w + h; k += gap) for (let j = 0; j < h; j++) { const i = (dir > 0 ? k + j : k + h - j) + phase; if (i >= 0 && i < w) p.set(x + i, y + j, col); } });
}
/** Dither band over opaque pixels only. */
export function dithAtop(p: Px, x: number, y: number, w: number, h: number, col: string, density = 2): void { atop(p, () => p.dither(x, y, w, h, col, density)); }

/** Variable ink outline: thin lighter line on top edges, medium on the sides, heavy on the ground-facing (bottom) edge. */
export function inkOutline(p: Px, o: { top?: string; side?: string; bot?: string; heavy?: boolean } = {}): void {
  const top = rgb(o.top ?? C.inkL), side = rgb(o.side ?? C.inkM), bot = rgb(o.bot ?? C.ink);
  const d = p.g.getImageData(0, 0, p.w, p.h); const s = d.data; const out = new Uint8ClampedArray(s);
  const A = (x: number, y: number): number => (x < 0 || y < 0 || x >= p.w || y >= p.h ? 0 : s[(y * p.w + x) * 4 + 3]!);
  const put = (x: number, y: number, c: [number, number, number]): void => { const i = (y * p.w + x) * 4; out[i] = c[0]; out[i + 1] = c[1]; out[i + 2] = c[2]; out[i + 3] = 255; };
  for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) {
    if (A(x, y) > 0) continue; const up = A(x, y - 1) > 0, dn = A(x, y + 1) > 0, l = A(x - 1, y) > 0, r = A(x + 1, y) > 0;
    if (!(up || dn || l || r)) continue;
    put(x, y, up ? bot : l || r ? side : top);
  }
  if (o.heavy) for (let y = 1; y < p.h - 1; y++) for (let x = 0; x < p.w; x++) { if (A(x, y) === 0 && out[(y * p.w + x) * 4 + 3] === 255 && A(x, y - 1) > 0 && A(x, y + 1) === 0 && (x + y) % 2 === 0) put(x, y + 1, bot); }
  p.g.putImageData(new ImageData(out, p.w, p.h), 0, 0);
}
/** Paper-grain speckle: tiny lighter/darker flecks on non-ink opaque pixels. */
export function grain(p: Px, seed: number, prob = 0.06, amt = 0.1): void {
  const d = p.g.getImageData(0, 0, p.w, p.h); const a = d.data;
  for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) {
    const i = (y * p.w + x) * 4; if (!a[i + 3]) continue; const lum = a[i]! * 0.3 + a[i + 1]! * 0.59 + a[i + 2]! * 0.11; if (lum < 46) continue;
    const h = hash(x, y, seed) % 1000; if (h >= prob * 1000) continue; const up = h % 2 === 0;
    for (let k = 0; k < 3; k++) a[i + k] = up ? a[i + k]! + (255 - a[i + k]!) * amt : a[i + k]! * (1 - amt * 1.3);
  }
  p.g.putImageData(d, 0, 0);
}
/** Shaded lumpy ellipse (light from upper-left), hatched shadow side. ramp dark->light. */
export function shadeEll(p: Px, cx: number, cy: number, rx: number, ry: number, ramp: Ramp, seed: number, o: { lump?: number; hatchCol?: string; dither?: boolean; sway?: number } = {}): void {
  const lump = o.lump ?? 0.14; const s1 = (seed % 17) * 0.7, s2 = (seed % 13) * 0.9; const hc = o.hatchCol ?? ramp[0];
  for (let y = Math.floor(cy - ry * 1.3); y <= Math.ceil(cy + ry * 1.3); y++) for (let x = Math.floor(cx - rx * 1.3); x <= Math.ceil(cx + rx * 1.3); x++) {
    const dx = (x - cx) / rx, dy = (y - cy) / ry; const ang = Math.atan2(dy, dx); const rr = 1 + lump * Math.sin(ang * 3 + s1) + lump * 0.6 * Math.sin(ang * 5 + s2);
    const d = Math.hypot(dx, dy); if (d > rr) continue;
    const l = clamp(0.55 - (dx * 0.55 + dy * 0.75) * 0.5 - d * 0.18, 0, 1);
    let c: string;
    if (l > 0.72) c = ramp[3]; else if (l > 0.5) c = ramp[2]; else if (l > 0.36) c = (o.dither !== false && (x + y) % 2 === 0) ? ramp[2] : ramp[1]; else if (l > 0.22) c = ramp[1]; else c = ((x + y * 2) % 4 === 0 || (x + y) % 3 === 0 && l < 0.15) ? hc : ramp[0];
    p.set(x, y, c);
  }
}
/** Coursed stone blocks with mortar, chips, speckle and optional moss on top edges. */
export function stoneBlocks(p: Px, x: number, y: number, w: number, h: number, seed: number, o: { ramp?: Ramp; course?: number; mortar?: string; moss?: number; rust?: number } = {}): void {
  const r = rng(seed); const R = o.ramp ?? RAMP.stone; const mort = o.mortar ?? C.ink; const ch0 = o.course ?? 9; let cy = y; let row = 0;
  while (cy < y + h) {
    const ch = Math.min(ch0 + Math.floor(r() * 3) - 1, y + h - cy); let cx = x - Math.floor(r() * 9) - (row % 2) * 5;
    while (cx < x + w) {
      const bw = 10 + Math.floor(r() * 10); const x0 = Math.max(cx, x), x1 = Math.min(cx + bw, x + w); const ww = x1 - x0;
      if (ww > 1) {
        const tone = r(); const base = tone < 0.2 ? R[1] : tone < 0.8 ? R[2] : R[3];
        p.rect(x0, cy, ww, ch, base);
        p.hline(x0, cy, ww, R[3]); p.vline(x0, cy, ch, mix(base, R[3], 0.5)); // lit top-left
        p.hline(x0, cy + ch - 2, ww, R[1]); p.vline(x1 - 2, cy, ch, mix(base, R[1], 0.6));
        for (let i = 0; i < 4; i++) p.set(x0 + 1 + Math.floor(r() * Math.max(1, ww - 2)), cy + 1 + Math.floor(r() * Math.max(1, ch - 3)), r() < 0.5 ? R[1] : R[3]);
        if (r() < 0.25) { const hx = x0 + 2 + Math.floor(r() * Math.max(1, ww - 5)); p.line(hx, cy + 2, hx + 2, cy + ch - 3, R[0]); }
        if (r() < 0.12) p.set(x0 + 1, cy + 1, mort); // chipped corner
        if (o.moss && r() < o.moss) { const mx = x0 + Math.floor(r() * Math.max(1, ww - 4)); for (let i = 0; i < 4 + Math.floor(r() * 3); i++) p.set(mx + i, cy + 1 + (i % 2), i % 3 === 0 ? C.m4 : C.m3); p.hline(mx, cy, 4, C.m2); }
        if (o.rust && r() < o.rust) { const mx = x0 + 2 + Math.floor(r() * Math.max(1, ww - 5)); p.line(mx, cy + 1, mx + 3, cy + ch - 3, C.rust); p.set(mx + 1, cy + 2, C.rust2); }
        p.vline(x1 - 1, cy, ch, mort); p.hline(x0, cy + ch - 1, ww, mort);
      }
      cx += bw;
    }
    cy += ch; row++;
  }
}
/** Weathered planks (horizontal boards or vertical when vert). */
export function planks(p: Px, x: number, y: number, w: number, h: number, seed: number, ramp: Ramp = RAMP.wood, vert = false, bw = 6): void {
  const r = rng(seed); const n = Math.ceil((vert ? w : h) / bw);
  for (let i = 0; i < n; i++) {
    const o = i * bw; const t = (vert ? Math.min(bw, w - o) : Math.min(bw, h - o)); const base = pick(r, [ramp[1], ramp[2], ramp[2], ramp[3]]);
    const rx = vert ? x + o : x, ry = vert ? y : y + o, rw = vert ? t : w, rh = vert ? h : t;
    p.rect(rx, ry, rw, rh, base);
    if (vert) { p.vline(rx, ry, rh, ramp[3]); p.vline(rx + t - 1, ry, rh, C.ink); } else { p.hline(rx, ry, rw, ramp[3]); p.hline(rx, ry + t - 1, rw, C.ink); }
    for (let g = 0; g < 3; g++) { // grain lines
      if (vert) { const gx = rx + 1 + Math.floor(r() * Math.max(1, t - 2)); const gy = ry + Math.floor(r() * rh * 0.6); p.vline(gx, gy, 3 + Math.floor(r() * 6), ramp[0]); } else { const gy = ry + 1 + Math.floor(r() * Math.max(1, t - 3)); const gx = rx + Math.floor(r() * rw * 0.7); p.hline(gx, gy, 4 + Math.floor(r() * 9), ramp[0]); }
    }
    if (r() < 0.25) { const kx = rx + 2 + Math.floor(r() * Math.max(1, rw - 4)), ky = ry + 1 + Math.floor(r() * Math.max(1, rh - 3)); p.set(kx, ky, ramp[0]); p.set(kx + 1, ky, C.ink); }
  }
  // nails at the ends
  if (!vert) for (let i = 0; i < n; i++) { p.set(x + 2, y + i * bw + 2, C.s1); p.set(x + w - 3, y + i * bw + 2, C.s1); }
}
export function roundRectFill(p: Px, x: number, y: number, w: number, h: number, col: string): void { p.rect(x + 1, y, w - 2, h, col); p.rect(x, y + 1, w, h - 2, col); }
/** Tiny seeded jitter helper. */
export const jit = (r: () => number, n: number): number => Math.floor(r() * (n * 2 + 1)) - n;
