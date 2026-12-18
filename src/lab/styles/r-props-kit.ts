/** R props toolkit: shared helpers for settlement / ruin / interior props. Colours come ONLY from cfg.pal. Deterministic. */
import { Buf, h2, mixC, pick, bayer, SHADOW } from "./d-kit.ts";
import type { Pal } from "./r-pal.ts";
import type { Ramp } from "./d-kit.ts";
export type PR = Record<"grass"|"meadow"|"grassDry"|"forest"|"moss"|"leaf"|"leafWarm"|"pine"|"bloomRed"|"bloomGold"|"bloomBlue"|"bloomWhite"|"dirt"|"mud"|"sand"|"clay"|"cobble"|"stone"|"hillrock"|"knuckle"|"slate"|"plaster"|"mossStone"|"wood"|"bark"|"thatch"|"weathered"|"leather"|"roof"|"fire"|"ember"|"brass"|"steel"|"iron"|"bone"|"water"|"deepwater", Ramp>;
import type { RCfg } from "./r-cfg.ts";
import type { Sprite } from "../kit.ts";

export type RL = number[];
/** Painting context handed to every prop painter. */
export interface PC { b: Buf; W: number; H: number; gy: number; v: number; f: number; cfg: RCfg; pal: Pal; P: PR; wx: number; conn: number; glow: number }
export type Painter = (c: PC) => void;
export const T = 24;

export function sprite(w: number, h: number, f: (b: Buf) => void): Sprite { const b = new Buf(w, h); f(b); return { c: b.toCanvas(), ax: w >> 1, ay: h }; }

/** Ramp index clamp helper. */
export const rc = (R: RL, i: number): number => R[Math.max(0, Math.min(R.length - 1, i))]!;

/** Vertical cylinder shaded by column (hard bands, lit from the left). Optional per-row texture offset. */
export function cylV(b: Buf, cx: number, y0: number, y1: number, hw: number, R: RL, o: { tex?: (x: number, y: number) => number; prof?: (y: number) => number; rim?: boolean } = {}): void {
  for (let y = y0; y <= y1; y++) {
    const w = hw + (o.prof ? o.prof(y) : 0);
    for (let x = Math.floor(cx - w); x < Math.ceil(cx + w); x++) {
      const nx = (x + 0.5 - cx) / w; if (Math.abs(nx) > 1) continue;
      let i = Math.round(2.2 - nx * 1.9 + (o.tex ? o.tex(x, y) : 0)); i = Math.max(0, Math.min(4, i)); if (o.rim !== false && nx < -0.8) i = 4;
      b.set(x, y, R[i]!);
    }
  }
}
/** Vertical plank face: seams, per-plank tone, authored grain runs, knots, bright left rim, deep right/bottom. */
export function planksV(b: Buf, x: number, y: number, w: number, h: number, R: RL, seed: number, pw = 3): void {
  for (let i = 0; i < w; i++) {
    const pi = Math.floor((i + (seed % 2)) / pw), seam = (i + (seed % 2)) % pw === 0;
    const tone = 2 + (h2(pi, seed, 1) > 0.62 ? 1 : 0) - (h2(pi, seed, 2) < 0.22 ? 1 : 0);
    for (let j = 0; j < h; j++) {
      let c = seam && i > 0 ? R[1]! : R[tone]!;
      if (!seam) { const gr = h2(pi, (j + Math.floor(h2(pi, seed, 3) * 9)) >> 2, seed); if (gr > 0.7 && (i + (seed % 2)) % pw === 1) c = R[tone - 1]!; }
      b.set(x + i, y + j, c);
    }
    const kn = h2(pi, seed, 5); if (!seam && kn > 0.78 && h > 8) { const ky = y + 2 + Math.floor(h2(pi, seed, 6) * (h - 5)); b.set(x + i, ky, R[1]!); }
  }
  for (let i = 0; i < w; i++) b.set(x + i, y, R[4]!);
  for (let j = 0; j < h; j++) { b.set(x, y + j, R[3]!); b.set(x + w - 1, y + j, R[1]!); }
  for (let i = 0; i < w; i++) b.set(x + i, y + h - 1, R[0]!);
  b.set(x, y, R[4]!);
}
/** Horizontal planks (boards run along x), seam every `ph` rows. */
export function planksH(b: Buf, x: number, y: number, w: number, h: number, R: RL, seed: number, ph = 3): void {
  for (let j = 0; j < h; j++) {
    const pj = Math.floor(j / ph), seam = j % ph === ph - 1 && j < h - 1;
    const tone = 2 + (h2(pj, seed, 1) > 0.6 ? 1 : 0) - (h2(pj, seed, 2) < 0.2 ? 1 : 0);
    for (let i = 0; i < w; i++) {
      let c = seam ? R[1]! : R[tone]!;
      if (!seam && j % ph === 1) { const gr = h2((i + Math.floor(h2(pj, seed, 3) * 7)) >> 2, pj, seed); if (gr > 0.66) c = R[tone - 1]!; }
      b.set(x + i, y + j, c);
    }
  }
  for (let j = 0; j < h; j++) { b.set(x, y + j, R[3]!); b.set(x + w - 1, y + j, R[1]!); }
  for (let i = 0; i < w; i++) { b.set(x + i, y, R[4]!); b.set(x + i, y + h - 1, R[0]!); }
}
/** Box seen from the three-quarter view: top face (depth `topD`, planks along x) over a vertical front face; right side edge in shade. */
export function woodBox(b: Buf, x: number, y: number, w: number, h: number, topD: number, R: RL, seed: number): void {
  planksH(b, x, y, w, topD, R.map((c, i) => (i < 4 ? R[i + 1]! : c)), seed + 7, 3);
  for (let i = 0; i < w; i++) b.set(x + i, y, R[4]!);
  planksV(b, x, y + topD, w, h - topD, R, seed, 3);
}
/** Coursed stone masonry with per-stone tone, lit top/left of each stone, mortar, authored cracks and weather moss. */
export function stoneRect(b: Buf, x: number, y: number, w: number, h: number, R: RL, seed: number, wx: number, mossR?: RL, ch = 5): void {
  const rows = Math.ceil(h / ch);
  for (let r = 0; r < rows; r++) {
    const y0 = y + r * ch, hh = Math.min(ch, y + h - y0); let xx = x - Math.floor(h2(r, seed, 1) * 6);
    while (xx < x + w) {
      const sw = 6 + Math.floor(h2(xx, r + seed, 2) * 5); const x0 = Math.max(x, xx), x1 = Math.min(x + w, xx + sw);
      const tone = h2(xx, r, seed + 3); const base = tone > 0.72 ? 3 : tone < 0.22 ? 1 : 2;
      for (let j = 0; j < hh; j++) for (let i = x0; i < x1; i++) {
        let c = R[base]!; const lx = i - xx;
        if (j === hh - 1 && hh > 2) c = R[Math.max(0, base - 1)]!; // shade under each stone
        else if (j === 0) c = R[Math.min(4, base + 1)]!; // lit top edge
        else if (lx === 0) c = R[Math.min(4, base + 1)]!;
        else if (lx === sw - 1) c = R[Math.max(0, base - 1)]!;
        if (j > 0 && j < hh - 1 && lx > 0 && lx < sw - 1 && h2(i, y0 + j, seed + 9) > 0.93) c = R[Math.max(0, base - 1)]!;
        b.set(i, y0 + j, c);
      }
      // mortar line on the right
      if (xx + sw - 1 >= x && xx + sw - 1 < x + w) for (let j = 0; j < hh; j++) b.set(xx + sw - 1, y0 + j, R[0]!);
      xx += sw;
    }
  }
  if (wx > 0.05 && mossR) {
    const n = Math.floor(wx * (w / 6) * 1.3 + 0.5);
    for (let k = 0; k < n; k++) { const mx = x + Math.floor(h2(k, seed, 21) * (w - 3)), my = y + Math.floor(h2(k, seed, 22) * Math.min(h, 12)); mossClump(b, mx, my, 2 + Math.floor(h2(k, seed, 23) * 3), mossR, seed + k); }
    if (wx > 0.3) { const cx0 = x + 3 + Math.floor(h2(seed, 4, 5) * (w - 8)); const cy0 = y + 2; for (let k = 0; k < 4; k++) b.set(cx0 + (k >> 1), cy0 + k, R[0]!); }
  }
}
/** A hand-placed moss clump: lit top, darker underside, 1-2 hanging tendrils. */
export function mossClump(b: Buf, x: number, y: number, n: number, M: RL, seed: number): void {
  for (let i = 0; i < n; i++) { b.set(x + i, y, M[3]!); if (i > 0 && i < n - 1) b.set(x + i, y + 1, M[2]!); }
  b.set(x, y, M[4]!); if (n > 2) { b.set(x + 1, y + 2, M[1]!); } if (h2(x, y, seed) > 0.5) b.set(x + n - 1, y + 1, M[1]!);
}
/** Flame with its own bright core (the engine adds the light pool). */
export function flame(b: Buf, cx: number, by: number, h: number, f: number, v: number, F: RL, wide = 0.38): void {
  const sway = f ? 1 : -1;
  for (let j = 0; j < h; j++) {
    const t = j / Math.max(1, h - 1); const w = Math.max(0.5, (1 - t) * (h * wide) + (t < 0.2 ? -0.4 : 0)); const off = Math.round(Math.sin(t * 2.4 + f * 2.4 + v) * 0.9 + sway * t * 0.9);
    for (let x = Math.floor(cx - w + off); x <= Math.ceil(cx + w + off); x++) {
      const d = Math.abs(x - (cx + off)) / (w + 0.01); let c = F[2]!; if (d < 0.7 && t < 0.78) c = F[3]!; if (d < 0.38 && t < 0.52) c = F[4]!; if (t < 0.12 && d > 0.55) c = F[1]!; if (t > 0.84) c = F[1]!; b.set(x, by - j, c);
    }
  }
  b.set(cx + (f ? 1 : -1), by - h - 1, F[3]!);
}
/** Deterministic dither fade: alpha-fades pixels of the top `rows` rows of the buffer region. */
export function fadeTop(b: Buf, x0: number, x1: number, y0: number, rows: number): void {
  for (let j = 0; j < rows; j++) for (let x = x0; x < x1; x++) { const k = (j + 1) / (rows + 1); if (bayer(x, y0 + j) > k) b.set(x, y0 + j, 0); else if (j < rows - 1 && bayer(x + 1, y0 + j) > k + 0.2) { const c = b.get(x, y0 + j); if (c >>> 24) b.set(x, y0 + j, ((c & 0xffffff) | (150 << 24)) >>> 0); } }
}
export const wxRand = (c: PC, a: number, b: number, s = 0): number => h2(a, b, c.v * 17 + s);

/** Tiny goods, 1 px detail, readable at 1x. (x,y) = top-left of the item's bounding box. */
export function item(b: Buf, kind: string, x: number, y: number, P: PR, pal: Pal, v = 0): void {
  switch (kind) {
    case "apple": { const R = P.bloomRed; b.set(x + 1, y, R[2]!); b.set(x + 2, y, R[2]!); b.rect(x, y + 1, 4, 2, R[2]!); b.set(x, y + 1, R[4]!); b.set(x + 1, y + 1, R[3]!); b.set(x + 3, y + 2, R[1]!); b.set(x + 1, y + 3, R[1]!); b.set(x + 2, y + 3, R[1]!); b.set(x + 2, y - 1, P.leaf[3]!); break; }
    case "pear": { const R = P.bloomGold; b.rect(x + 1, y, 2, 2, R[3]!); b.rect(x, y + 2, 4, 2, R[3]!); b.set(x, y + 2, R[4]!); b.set(x + 3, y + 3, R[1]!); b.set(x + 2, y + 1, R[2]!); b.set(x + 1, y - 1, P.wood[2]!); break; }
    case "cabbage": { const R = P.leaf; b.rect(x, y + 1, 5, 3, R[3]!); b.rect(x + 1, y, 3, 1, R[3]!); b.set(x + 1, y, R[4]!); b.set(x, y + 1, R[4]!); b.set(x + 2, y + 1, R[4]!); b.hline(x + 1, y + 2, 3, R[2]!); b.hline(x, y + 4, 5, R[1]!); b.set(x + 4, y + 3, R[1]!); break; }
    case "loaf": { const R = P.thatch; b.rect(x, y + 1, 6, 2, R[3]!); b.hline(x + 1, y, 4, R[4]!); b.hline(x, y + 3, 6, R[1]!); b.set(x + 2, y + 1, R[1]!); b.set(x + 4, y + 1, R[1]!); b.set(x, y + 1, R[4]!); break; }
    case "round": { const R = P.thatch; b.hline(x + 1, y, 4, R[4]!); b.rect(x, y + 1, 6, 3, R[3]!); b.hline(x + 1, y + 4, 4, R[1]!); b.set(x + 2, y + 1, R[2]!); b.set(x + 3, y + 2, R[2]!); b.set(x, y + 1, R[4]!); b.set(x + 5, y + 3, R[1]!); break; }
    case "cheese": { const R = P.bloomGold; b.hline(x + 1, y, 5, R[4]!); b.rect(x, y + 1, 7, 3, R[3]!); b.hline(x, y + 4, 7, R[1]!); b.set(x + 6, y + 2, R[2]!); b.set(x + 2, y + 2, R[1]!); b.set(x + 4, y + 3, R[2]!); b.set(x, y + 1, R[4]!); break; }
    case "fish": { const R = P.steel; b.hline(x + 1, y, 5, R[3]!); b.hline(x, y + 1, 6, R[2]!); b.hline(x + 1, y + 2, 4, R[1]!); b.set(x + 6, y, R[2]!); b.set(x + 7, y - 1, R[2]!); b.set(x + 7, y + 1, R[1]!); b.set(x + 1, y, R[4]!); b.set(x + 1, y + 1, P.bloomRed[3]!); break; }
    case "jar": { const R = P.clay; b.hline(x + 1, y, 2, R[4]!); b.rect(x, y + 1, 4, 3, R[3]!); b.rect(x + 1, y + 4, 2, 1, R[1]!); b.set(x, y + 1, R[4]!); b.set(x + 3, y + 2, R[1]!); b.set(x + 3, y + 3, R[1]!); b.hline(x + 1, y - 1, 2, P.wood[3]!); break; }
    case "bottle": { const R = v % 2 ? P.bloomBlue : P.moss; b.set(x + 1, y, P.wood[3]!); b.set(x + 1, y + 1, R[3]!); b.rect(x, y + 2, 3, 3, R[2]!); b.set(x, y + 2, R[4]!); b.set(x + 2, y + 4, R[0]!); b.set(x + 1, y + 3, R[3]!); break; }
    case "potion": { const R = v % 2 ? P.bloomRed : P.bloomBlue; b.set(x + 1, y, P.wood[3]!); b.rect(x, y + 1, 3, 3, R[3]!); b.set(x, y + 1, R[4]!); b.set(x + 2, y + 3, R[1]!); b.set(x + 1, y + 2, R[4]!); break; }
    case "pot": { const R = P.iron; b.hline(x + 1, y, 4, R[4]!); b.rect(x, y + 1, 6, 3, R[2]!); b.hline(x + 1, y + 4, 4, R[0]!); b.set(x, y + 1, R[3]!); b.set(x + 5, y + 2, R[1]!); b.set(x + 5, y + 3, R[0]!); b.set(x - 1, y + 1, R[3]!); b.set(x + 6, y + 1, R[1]!); break; }
    case "pitcher": { const R = P.clay; b.rect(x, y, 4, 1, R[4]!); b.rect(x, y + 1, 4, 4, R[2]!); b.set(x, y + 1, R[3]!); b.set(x, y + 2, R[3]!); b.set(x + 3, y + 3, R[1]!); b.set(x + 3, y + 4, R[1]!); b.set(x + 4, y + 1, R[2]!); b.set(x + 4, y + 2, R[1]!); b.set(x + 4, y + 3, R[2]!); break; }
    case "bolt": { const R = pal.CLOTH[v % pal.CLOTH.length]!; b.rect(x, y + 1, 6, 3, R[2]!); b.hline(x, y, 6, R[3]!); b.hline(x, y + 4, 6, R[0]!); b.vline(x, y + 1, 3, R[3]!); b.vline(x + 5, y + 1, 3, R[1]!); b.set(x + 2, y + 2, R[3]!); b.set(x + 3, y + 1, R[1]!); break; }
    case "candle": { b.rect(x, y + 1, 2, 3, pal.LINEN[3]!); b.set(x, y + 1, pal.LINEN[4]!); b.set(x + 1, y + 3, pal.LINEN[1]!); b.set(x, y, P.fire[4]!); break; }
    case "egg": { b.rect(x, y, 2, 2, pal.LINEN[4]!); b.set(x + 1, y + 1, pal.LINEN[2]!); break; }
    case "carrot": { const R = P.clay; b.line(x, y, x + 4, y + 2, R[3]!); b.set(x + 4, y + 2, R[2]!); b.set(x - 1, y - 1, P.leaf[3]!); b.set(x - 1, y, P.leaf[2]!); b.set(x, y + 1, R[2]!); break; }
    case "garlic": { b.rect(x, y + 1, 3, 2, pal.LINEN[4]!); b.set(x + 1, y, pal.LINEN[3]!); b.set(x + 2, y + 2, pal.LINEN[2]!); b.set(x + 1, y - 1, P.thatch[2]!); break; }
    case "sausage": { const R = P.roof; b.hline(x, y, 5, R[3]!); b.hline(x + 1, y + 1, 3, R[2]!); b.set(x, y, R[4]!); b.set(x + 4, y + 1, R[1]!); b.set(x + 2, y - 1, P.wood[1]!); break; }
    case "ham": { const R = P.roof; b.rect(x, y + 1, 5, 4, R[3]!); b.rect(x + 1, y + 5, 3, 1, R[2]!); b.hline(x + 1, y, 3, R[4]!); b.set(x, y + 1, R[4]!); b.set(x + 4, y + 3, R[1]!); b.set(x + 3, y + 5, R[1]!); b.set(x + 2, y + 1, R[4]!); b.set(x + 2, y - 1, P.wood[1]!); b.set(x + 2, y - 2, P.wood[1]!); break; }
    case "herb": { const R = P.leaf; b.vline(x + 1, y, 5, R[1]!); b.set(x, y, R[3]!); b.set(x + 2, y, R[3]!); b.set(x, y + 1, R[2]!); b.set(x + 2, y + 1, R[2]!); b.set(x + 1, y - 1, R[4]!); b.set(x, y + 3, R[2]!); b.set(x + 2, y + 3, R[2]!); b.hline(x, y + 5, 3, P.thatch[2]!); break; }
    case "book": { const R = pal.CLOTH[v % pal.CLOTH.length]!; b.rect(x, y, 3, 6, R[2]!); b.vline(x, y, 6, R[3]!); b.vline(x + 2, y, 6, R[1]!); b.hline(x, y + 1, 3, P.brass[3]!); b.hline(x, y + 4, 3, P.brass[3]!); break; }
    case "scroll": { b.rect(x, y, 6, 2, pal.LINEN[3]!); b.hline(x, y, 6, pal.LINEN[4]!); b.vline(x, y, 2, P.wood[2]!); b.vline(x + 5, y, 2, P.wood[2]!); b.hline(x, y + 2, 6, pal.LINEN[1]!); break; }
    case "coin": { b.hline(x, y, 3, P.brass[4]!); b.hline(x, y + 1, 3, P.brass[2]!); b.set(x + 2, y + 1, P.brass[1]!); break; }
    case "candlestick": { b.vline(x + 1, y + 2, 4, P.brass[3]!); b.set(x, y + 6, P.brass[2]!); b.set(x + 2, y + 6, P.brass[1]!); b.set(x + 1, y + 6, P.brass[2]!); b.vline(x + 1, y, 2, pal.LINEN[4]!); break; }
    case "tankard": { const R = P.steel; b.rect(x, y + 1, 4, 4, R[2]!); b.vline(x, y + 1, 4, R[3]!); b.vline(x + 3, y + 1, 4, R[1]!); b.hline(x, y + 5, 4, R[0]!); b.hline(x, y, 4, pal.LINEN[4]!); b.set(x + 1, y + 1, pal.LINEN[3]!); b.set(x + 4, y + 2, R[2]!); b.set(x + 4, y + 3, R[2]!); b.set(x + 4, y + 4, R[1]!); break; }
    case "hammer": { b.line(x, y + 4, x + 4, y + 1, P.wood[3]!); b.rect(x + 3, y - 1, 3, 2, P.iron[3]!); b.set(x + 3, y - 1, P.iron[4]!); break; }
    case "tongs": { b.line(x, y + 5, x + 3, y, P.iron[2]!); b.line(x + 1, y + 5, x + 4, y, P.iron[3]!); b.set(x + 2, y + 2, P.iron[1]!); break; }
    default: break;
  }
}
/** Soft contact shadow pad under a footprint (dithered, selects deep violet). */
export function contact(b: Buf, cx: number, cy: number, rx: number, ry: number, a = 0.42): void { b.shadow(cx + 2, cy, rx, ry, a); }
export { SHADOW, mixC, pick };
