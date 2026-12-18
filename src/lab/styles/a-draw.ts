/** Style A shared drawing helpers (materials used by props and buildings). All native-resolution, light from top-left. */
import { Buf, C, H, R, mixH, pack, type Col, type Ramp } from "./a-pal.ts";

/** Semi-transparent ground shadow written ONLY onto empty pixels (call after outlining). */
export function groundShadow(b: Buf, cx: number, cy: number, rx: number, ry: number, a = 80): void {
  const v = pack(26, 14, 52) & 0x00ffffff | (a << 24);
  for (let y = -Math.ceil(ry); y <= Math.ceil(ry); y++) for (let x = -Math.ceil(rx); x <= Math.ceil(rx); x++) {
    if ((x * x) / (rx * rx + 0.25) + (y * y) / (ry * ry + 0.25) > 1) continue; const px = Math.round(cx) + x, py = Math.round(cy) + y;
    if (px >= 0 && py >= 0 && px < b.w && py < b.h && !b.d[py * b.w + px]) b.d[py * b.w + px] = v >>> 0;
  }
}
/** Layered leaf mass: dark disc, base, light clump, highlight sprinkles and a few dark notches. */
export function leafBlob(b: Buf, cx: number, cy: number, r: number, ramp: Ramp, seed: number, accent?: Col): void {
  b.ell(cx, cy, r, r * 0.92, ramp[1]!); b.ell(cx - 0.6, cy - 0.8, r - 1.2, (r - 1.2) * 0.92, ramp[2]!);
  b.ell(cx - r * 0.3, cy - r * 0.38, r * 0.62, r * 0.5, ramp[3]!);
  const n = Math.max(2, Math.round(r / 2.5));
  for (let i = 0; i < n; i++) { const a = H(1000, seed, i) / 1000 * 6.28; const d = r * (0.2 + (H(100, seed, i, 3) / 100) * 0.35); const x = cx - r * 0.2 + Math.cos(a) * d, y = cy - r * 0.35 + Math.sin(a) * d * 0.7; b.set(x, y, ramp[4]!).set(x + 1, y, ramp[3]!); }
  for (let i = 0; i < n; i++) { const x = cx + (H(100, seed, i, 7) / 100 - 0.3) * r * 1.5, y = cy + r * (0.2 + H(100, seed, i, 9) / 160); b.set(x, y, ramp[1]!).set(x + 1, y, ramp[0]!); }
  if (accent) for (let i = 0; i < 2; i++) b.set(cx + (H(100, seed, i, 11) / 100 - 0.5) * r * 1.4, cy + (H(100, seed, i, 13) / 100 - 0.5) * r, accent);
}
/** Vertical wood planks with light left edge, dark right edge, seams and nail dots. */
export function planksV(b: Buf, x: number, y: number, w: number, h: number, ramp: Ramp = R.wood, pw = 4, seed = 0): void {
  for (let i = 0; i * pw < w; i++) {
    const x0 = x + i * pw, ww = Math.min(pw, w - i * pw); const t = H(3, i, seed); const base = t === 0 ? ramp[2]! : t === 1 ? mixH(ramp[2]!, ramp[1]!, 0.3) : mixH(ramp[2]!, ramp[3]!, 0.25);
    b.rect(x0, y, ww, h, base).vl(x0, y, h, ramp[3]!).vl(x0 + ww - 1, y, h, ramp[1]!);
    for (let k = 0; k < Math.floor(h / 7); k++) b.set(x0 + 1 + H(Math.max(1, ww - 2), seed, i, k), y + 2 + k * 6 + H(4, i, k), ramp[1]!);
    b.set(x0 + (ww >> 1), y + 1, ramp[0]!).set(x0 + (ww >> 1), y + h - 2, ramp[0]!);
  }
}
export function planksH(b: Buf, x: number, y: number, w: number, h: number, ramp: Ramp = R.wood, ph = 4, seed = 0): void {
  for (let j = 0; j * ph < h; j++) {
    const y0 = y + j * ph, hh = Math.min(ph, h - j * ph); const t = H(3, j, seed); const base = t === 0 ? ramp[2]! : t === 1 ? mixH(ramp[2]!, ramp[1]!, 0.25) : mixH(ramp[2]!, ramp[3]!, 0.2);
    b.rect(x, y0, w, hh, base).hl(x, y0, w, ramp[3]!).hl(x, y0 + hh - 1, w, ramp[1]!);
    const cut = x + 3 + H(Math.max(1, w - 6), j, seed, 5); b.vl(cut, y0, hh, ramp[0]!);
    for (let k = 0; k < Math.floor(w / 9); k++) b.set(x + 2 + H(Math.max(1, w - 4), j, k, seed), y0 + 1, ramp[1]!);
  }
}
/** Courses of dressed stone with mortar; weathering via the seed. */
export function stoneBlocks(b: Buf, x: number, y: number, w: number, h: number, seed = 0, bh = 5, ramp: Ramp = R.stone, moss = 0): void {
  b.rect(x, y, w, h, ramp[0]!);
  for (let r = 0, y0 = y; y0 < y + h; r++, y0 += bh) {
    const hh = Math.min(bh, y + h - y0); let x0 = x - H(6, r, seed);
    while (x0 < x + w) {
      const bw = 5 + H(5, r, x0, seed); const xa = Math.max(x, x0), xb = Math.min(x + w, x0 + bw); const ww = xb - xa - 1;
      if (ww > 1) {
        const t = H(4, r, x0, seed); const base = t === 0 ? ramp[2]! : t === 1 ? mixH(ramp[2]!, ramp[1]!, 0.35) : t === 2 ? mixH(ramp[2]!, ramp[3]!, 0.25) : mixH(ramp[2]!, "#8a7a8a", 0.25);
        b.rect(xa, y0, ww, hh - 1, base).hl(xa, y0, ww, ramp[3]!).hl(xa + 1, y0 + hh - 2, Math.max(0, ww - 1), ramp[1]!).vl(xa + ww - 1, y0 + 1, Math.max(0, hh - 2), mixH(base, ramp[1]!, 0.5));
        if (H(5, r, x0, seed, 4) === 0) b.set(xa + 1 + H(Math.max(1, ww - 2), x0, r), y0 + 1 + H(Math.max(1, hh - 3), x0), ramp[1]!);
        b.set(xa, y0, ramp[4]!);
      }
      x0 += bw;
    }
  }
  if (moss) for (let i = 0; i < moss; i++) { const mx = x + H(w, seed, i, 21), my = y + H(Math.max(1, h), seed, i, 22); b.set(mx, my, "#4f8a3c").set(mx + 1, my, "#6aa845").set(mx, my + 1, "#2d6b3c"); }
}
/** Shingle roof: rows of rounded tiles, offset each row, light top edge, darker scallop. `slope` shifts rows for a gable edge feel. */
export function shingles(b: Buf, x: number, y: number, w: number, h: number, ramp: Ramp, rowH = 4, tw = 5, seed = 0): void {
  for (let r = 0; r * rowH < h + rowH; r++) {
    const y0 = y + r * rowH; const off = (r & 1) * (tw >> 1);
    for (let x0 = x - tw + off; x0 < x + w; x0 += tw) {
      const xa = Math.max(x, x0), xb = Math.min(x + w, x0 + tw); if (xb <= xa) continue; const t = H(4, r, x0, seed);
      const base = t === 0 ? ramp[2]! : t === 1 ? mixH(ramp[2]!, ramp[3]!, 0.3) : t === 2 ? mixH(ramp[2]!, ramp[1]!, 0.25) : ramp[2]!;
      const yb = Math.min(y + h, y0 + rowH + 1); for (let yy = Math.max(y, y0); yy < yb; yy++) {
        const last = yy === y0 + rowH, lastBody = yy === y0 + rowH - 1;
        for (let xx = xa; xx < xb; xx++) {
          let c = base; if (yy === y0) c = ramp[3]!; else if (last) c = ramp[0]!; else if (lastBody) c = ramp[1]!;
          if (xx === x0 + tw - 1 || xx === x0) { if (!last && yy > y0) c = ramp[1]!; }
          if ((xx === x0 || xx === x0 + tw - 1) && (last || lastBody)) { if (last) continue; c = ramp[0]!; }
          b.set(xx, yy, c);
        }
      }
    }
  }
}
/** Thatch: shaggy stacked straw strokes. */
export function thatch(b: Buf, x: number, y: number, w: number, h: number, ramp: Ramp = R.thatch, seed = 0): void {
  b.rect(x, y, w, h, ramp[2]!);
  for (let r = 0; r * 3 < h + 3; r++) {
    const y0 = y + r * 3; b.hl(x, Math.min(y + h - 1, y0 + 2), w, ramp[1]!);
    for (let xx = x; xx < x + w; xx++) { const t = H(6, xx, r, seed); if (t === 0 && y0 < y + h) b.set(xx, y0, ramp[4]!); else if (t === 1 && y0 + 1 < y + h) b.set(xx, y0 + 1, ramp[3]!); else if (t === 2 && y0 + 2 < y + h) b.set(xx, y0 + 2, ramp[0]!); }
  }
}
/** 3/4 box: top face (topH rows), front face with the given painter for texture. */
export function box(b: Buf, x: number, y: number, w: number, hFront: number, topH: number, ramp: Ramp, front?: (b: Buf, x: number, y: number, w: number, h: number) => void): void {
  b.rect(x, y, w, topH, ramp[3]!).hl(x, y, w, ramp[4]!).vl(x, y, topH, ramp[4]!);
  if (front) front(b, x, y + topH, w, hFront); else b.rect(x, y + topH, w, hFront, ramp[2]!);
  b.vl(x, y + topH, hFront, ramp[3]!).vl(x + w - 1, y + topH, hFront, ramp[1]!).hl(x, y + topH + hFront - 1, w, ramp[1]!).hl(x, y + topH, w, ramp[1]!);
}
export function flame(b: Buf, cx: number, by: number, s: number, f: number): void {
  const w = R.fire; const sw = f & 1 ? 1 : -1;
  b.ell(cx, by - s * 0.45, s * 0.55, s * 0.5, w[0]!); // dark red outer
  const tip = (col: string, k: number, wd: number): void => { for (let i = 0; i < Math.round(s * k); i++) { const t = i / (s * k); const half = Math.max(0, wd * (1 - t) * (1 - t * 0.4)); const off = Math.round(Math.sin(t * 2 + f * 1.7) * 0.9 * t * sw); b.hl(cx - Math.round(half) + off, by - i, Math.round(half) * 2 + 1, col); } };
  tip(w[1]!, 1.25, s * 0.5); tip(w[2]!, 1.05, s * 0.4); tip(w[3]!, 0.75, s * 0.26); tip(w[4]!, 0.4, s * 0.14);
}
export function fall(h: string, t: number): string { return mixH(h, "#2e1c68", t); }
export { C };
