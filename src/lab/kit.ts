/**
 * src/lab/kit.ts — pixel-art toolkit shared by every lab style.
 * Everything draws into small offscreen canvases at NATIVE resolution (e.g. 16x16 per tile); the engine scales
 * them up by an INTEGER factor with nearest-neighbour filtering. Nothing here smooths or anti-aliases.
 */
export type Canvas = HTMLCanvasElement;
export interface Sprite { c: Canvas; ax: number; ay: number } // ax,ay = anchor (feet / base-centre) in native px

export function mk(w: number, h: number): { c: Canvas; g: CanvasRenderingContext2D } {
  const c = document.createElement("canvas"); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h));
  const g = c.getContext("2d", { willReadFrequently: false })!; g.imageSmoothingEnabled = false; return { c, g };
}

export function rng(seed: number): () => number {
  let s = seed >>> 0 || 1;
  return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
}
export function hash(...n: number[]): number {
  let h = 2166136261;
  for (const v of n) { h ^= (v | 0) + 0x9e3779b9; h = Math.imul(h, 16777619); h ^= h >>> 15; }
  return h >>> 0;
}

export function rgb(hex: string): [number, number, number] {
  const h = hex.replace("#", ""); const f = h.length === 3 ? h.split("").map((x) => x + x).join("") : h;
  return [parseInt(f.slice(0, 2), 16), parseInt(f.slice(2, 4), 16), parseInt(f.slice(4, 6), 16)];
}
export function hex(r: number, g: number, b: number): string {
  const c = (v: number): string => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0"); return `#${c(r)}${c(g)}${c(b)}`;
}
export function mix(a: string, b: string, t: number): string { const A = rgb(a), B = rgb(b); return hex(A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t, A[2] + (B[2] - A[2]) * t); }
export const lighten = (c: string, t: number): string => mix(c, "#ffffff", t);
export const darken = (c: string, t: number): string => mix(c, "#000000", t);
/** Hue-shifted ramp: darker steps lean to `cool`, lighter steps lean to `warm` — the classic pixel-art shading rule. */
export function ramp(base: string, n: number, cool = "#2a2f5a", warm = "#fff0c0", spread = 0.5): string[] {
  const out: string[] = []; const mid = (n - 1) / 2;
  for (let i = 0; i < n; i++) { const t = (i - mid) / (mid || 1); out.push(t < 0 ? mix(base, cool, -t * spread) : mix(base, warm, t * spread * 0.7)); }
  return out;
}

/** Native-resolution drawing surface. */
export class Px {
  c: Canvas; g: CanvasRenderingContext2D; w: number; h: number;
  constructor(w: number, h: number) { const m = mk(w, h); this.c = m.c; this.g = m.g; this.w = m.c.width; this.h = m.c.height; }
  set(x: number, y: number, col: string): this { this.g.fillStyle = col; this.g.fillRect(x | 0, y | 0, 1, 1); return this; }
  rect(x: number, y: number, w: number, h: number, col: string): this { this.g.fillStyle = col; this.g.fillRect(x | 0, y | 0, w | 0, h | 0); return this; }
  hline(x: number, y: number, w: number, col: string): this { return this.rect(x, y, w, 1, col); }
  vline(x: number, y: number, h: number, col: string): this { return this.rect(x, y, 1, h, col); }
  line(x0: number, y0: number, x1: number, y1: number, col: string): this {
    x0 |= 0; y0 |= 0; x1 |= 0; y1 |= 0; const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1; let e = dx + dy;
    for (;;) { this.set(x0, y0, col); if (x0 === x1 && y0 === y1) break; const e2 = 2 * e; if (e2 >= dy) { e += dy; x0 += sx; } if (e2 <= dx) { e += dx; y0 += sy; } } return this;
  }
  disc(cx: number, cy: number, r: number, col: string): this { return this.ellipse(cx, cy, r, r, col); }
  ellipse(cx: number, cy: number, rx: number, ry: number, col: string): this {
    for (let y = -Math.ceil(ry); y <= Math.ceil(ry); y++) for (let x = -Math.ceil(rx); x <= Math.ceil(rx); x++) {
      if ((x * x) / (rx * rx + 0.25) + (y * y) / (ry * ry + 0.25) <= 1) this.set(cx + x, cy + y, col);
    } return this;
  }
  /** Draw another canvas (optionally mirrored) at integer position. */
  blit(src: Canvas | Px, x: number, y: number, flip = false): this {
    const s = src instanceof Px ? src.c : src; this.g.save(); if (flip) { this.g.translate(x + s.width, y); this.g.scale(-1, 1); this.g.drawImage(s, 0, 0); } else this.g.drawImage(s, x | 0, y | 0); this.g.restore(); return this;
  }
  /** Checker / ordered dither between two colours inside a rect (pattern 0..3 density). */
  dither(x: number, y: number, w: number, h: number, col: string, density = 2): this {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const on = density === 1 ? ((i + j) % 4 === 0) : density === 2 ? ((i + j) % 2 === 0) : ((i + j) % 4 !== 0); if (on) this.set(x + i, y + j, col);
    } return this;
  }
  /** Scatter n single pixels (seeded). */
  speckle(x: number, y: number, w: number, h: number, cols: string[], n: number, r: () => number): this {
    for (let i = 0; i < n; i++) this.set(x + Math.floor(r() * w), y + Math.floor(r() * h), cols[Math.floor(r() * cols.length)]!); return this;
  }
  /** Add a 1px outline (4- or 8-connected) around all opaque pixels, drawn only on transparent pixels. */
  outline(col: string, eight = false): this {
    const d = this.g.getImageData(0, 0, this.w, this.h); const src = d.data; const [r, g, b] = rgb(col);
    const out = this.g.createImageData(this.w, this.h); out.data.set(src);
    const A = (x: number, y: number): number => (x < 0 || y < 0 || x >= this.w || y >= this.h) ? 0 : src[(y * this.w + x) * 4 + 3]!;
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) {
      if (A(x, y) > 0) continue;
      const hit = A(x - 1, y) || A(x + 1, y) || A(x, y - 1) || A(x, y + 1) || (eight && (A(x - 1, y - 1) || A(x + 1, y - 1) || A(x - 1, y + 1) || A(x + 1, y + 1)));
      if (hit) { const i = (y * this.w + x) * 4; out.data[i] = r; out.data[i + 1] = g; out.data[i + 2] = b; out.data[i + 3] = 255; }
    }
    this.g.putImageData(out, 0, 0); return this;
  }
  /** Replace colours exactly (map of "#rrggbb" -> "#rrggbb"). */
  remap(map: Record<string, string>): this {
    const d = this.g.getImageData(0, 0, this.w, this.h); const m = new Map(Object.entries(map).map(([a, b]) => [a.toLowerCase(), rgb(b)] as const));
    for (let i = 0; i < d.data.length; i += 4) { if (!d.data[i + 3]) continue; const k = hex(d.data[i]!, d.data[i + 1]!, d.data[i + 2]!); const v = m.get(k); if (v) { d.data[i] = v[0]; d.data[i + 1] = v[1]; d.data[i + 2] = v[2]; } }
    this.g.putImageData(d, 0, 0); return this;
  }
  /** Multiply-tint all opaque pixels (used for hurt flash: tint('#ff4040', 0.6)). */
  tint(col: string, amt: number): this {
    const d = this.g.getImageData(0, 0, this.w, this.h); const [r, g, b] = rgb(col);
    for (let i = 0; i < d.data.length; i += 4) { if (!d.data[i + 3]) continue; d.data[i] = d.data[i]! + (r - d.data[i]!) * amt; d.data[i + 1] = d.data[i + 1]! + (g - d.data[i + 1]!) * amt; d.data[i + 2] = d.data[i + 2]! + (b - d.data[i + 2]!) * amt; }
    this.g.putImageData(d, 0, 0); return this;
  }
  /** Count distinct opaque colours (for the palette report). */
  colours(): Set<string> {
    const d = this.g.getImageData(0, 0, this.w, this.h).data; const s = new Set<string>(); for (let i = 0; i < d.length; i += 4) if (d[i + 3]) s.add(hex(d[i]!, d[i + 1]!, d[i + 2]!)); return s;
  }
}
export function flipH(src: Canvas): Canvas { const p = new Px(src.width, src.height); p.blit(src, 0, 0, true); return p.c; }
export function toDataURL(c: Canvas): string { return c.toDataURL("image/png"); }
/** Slice a 9-patch frame: paint a w x h Px frame once, UI CSS uses it as border-image. */
