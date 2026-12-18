/**
 * R interface: generated pixel art (built ONCE per cfg.id, native pixel scale; CSS shows it at exactly 2x with image-rendering:pixelated).
 * Everything is drawn from `cfg.pal` ramps: no literal colours except through the palette. Output is handed to CSS as `--r-*` data-URL variables.
 *
 * Asset catalogue (native px -> slice -> css width):
 *   plate (t=10, 32x32 -> 10 -> 20px)  panel frame: grained face, inlay line, brass corner plates with rivets; variants wood / iron / timber / leather
 *   plate (t=5, 16x16 -> 5 -> 10px)    small plates: HUD, banners, tooltip, merchant card; same variants
 *   paper (16x16 -> 4 -> 8px)          inset content area (ink on paper), top-left shadow so it reads as sunk in the frame
 *   card / card-sel / card-dark (12x12 -> 4 -> 8px)  row, recipe and stat cards: normal, selected (brass), recessed dark
 *   btn / btn-brass / btn-red (+ pressed) (16x16 -> 5 -> 10px)  embossed buttons with a real pressed state
 *   slot / slot-sel (16x16 -> 4 -> 8px)  inventory pockets
 *   ribbon (48x16 -> 8 -> 16px sides)  title banner with swallow-tail ends
 *   gem-hp/mp/xp/pg (8x8 tile)        faceted bar fills
 *   vel (48x48 tile) + deckle (48x48 -> 8 -> 16px)  aged vellum and its torn edge (narrative only)
 *   seal (36x36), orn (33x9)           wax seal and rule ornament
 *   wood / dark / iron / timber / leather (16x16 tiles)  panel and banner backgrounds
 */
import { Buf, C, h2, pick, type Ramp } from "./d-kit.ts";
import type { RCfg } from "./r-cfg.ts";

const T = 0;
const url = (b: Buf): string => `url(${b.toCanvas().toDataURL("image/png")})`;

// ---- colour helpers (hex strings in, hex strings out) ----
const rgb = (h: string): [number, number, number] => { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
const hx = (r: number, g: number, b: number): string => "#" + [r, g, b].map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0")).join("");
export const mixHex = (a: string, b: string, t: number): string => { const x = rgb(a), y = rgb(b); return hx(x[0] + (y[0] - x[0]) * t, x[1] + (y[1] - x[1]) * t, x[2] + (y[2] - x[2]) * t); };
const chan = (v: number): number => { const s = v / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; };
export const lum = (h: string): number => { const [r, g, b] = rgb(h); return 0.2126 * chan(r) + 0.7152 * chan(g) + 0.0722 * chan(b); };
export const contrast = (a: string, b: string): number => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
const ramp = (h: string[]): Ramp => h.map(C) as Ramp;

/** Resolved interface palette: every token is derived from cfg.pal (grade) and cfg.mood.weather (paper ageing, cooler ink). */
export interface Tokens {
  ink: string; ink2: string; paper: string; paper2: string; paper3: string; paperHi: string; paperLo: string; edge: string;
  wood: string[]; brass: string[]; cream: string; accent: string; accentHi: string; ok: string; okInk: string; okBg: string; bad: string; badInk: string; badBg: string;
  vel: string[]; vink: string; vink2: string; vaccent: string; ember: string[]; leaf: string[]; iron: string[]; leather: string[]; crimson: string[]; blue: string[];
}
export function tokens(cfg: RCfg): Tokens {
  const H = cfg.pal.hex; const wk = cfg.mood.weather;
  const paper = mixHex(H.plaster![4]!, H.plaster![3]!, wk * 0.55);
  const paper2 = mixHex(H.plaster![3]!, H.plaster![2]!, 0.2 + wk * 0.15);
  const paper3 = mixHex(H.plaster![3]!, H.plaster![2]!, 0.55 + wk * 0.1);
  const cream = mixHex(H.plaster![4]!, "#fff6dc", 0.4);
  const velA = mixHex(mixHex(H.plaster![4]!, H.sand![4]!, 0.3), H.weathered![4]!, wk * 0.35);
  const vel = [mixHex(velA, H.wood![2]!, 0.38), mixHex(velA, H.wood![2]!, 0.2), velA, mixHex(velA, "#fff6dc", 0.3)];
  const wd = H.wood!.map((c, i) => mixHex(c, H.iron![i]!, wk * 0.3)); const ink = wd[0]!;
  return {
    ink, ink2: mixHex(wd[1]!, ink, 0.25), paper, paper2, paper3, paperHi: mixHex(paper, "#ffffff", 0.35), paperLo: mixHex(paper2, wd[1]!, 0.4), edge: wd[0]!,
    wood: H.wood!.map((c, i) => mixHex(c, H.iron![i]!, wk * 0.3)), brass: H.brass!, cream, accent: mixHex(H.roof![1]!, H.roof![2]!, 0.55), accentHi: H.roof![3]!,
    ok: H.leaf![2]!, okInk: mixHex(H.leaf![0]!, H.leaf![1]!, 0.5), okBg: mixHex(H.leaf![4]!, paper, 0.66), bad: H.bloomRed![2]!, badInk: mixHex(H.roof![0]!, H.roof![1]!, 0.35), badBg: mixHex(H.bloomRed![4]!, paper, 0.7),
    vel, vink: mixHex(ink, H.slate![0]!, wk * 0.5), vink2: mixHex(wd[1]!, H.slate![1]!, wk * 0.4), vaccent: mixHex(H.bloomRed![1]!, H.roof![1]!, 0.5),
    ember: H.fire!, leaf: H.leaf!, iron: H.iron!, leather: H.leather!, crimson: H.bloomRed!, blue: H.bloomBlue!,
  };
}

// ---- periodic value noise so tiles repeat seamlessly ----
function pvn(x: number, y: number, per: number, s: number): number {
  const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi; const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
  const m = (i: number): number => ((i % per) + per) % per; const a = h2(m(xi), m(yi), s), b = h2(m(xi + 1), m(yi), s), c = h2(m(xi), m(yi + 1), s), d = h2(m(xi + 1), m(yi + 1), s);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

// ---- plates: framed panels, banners, HUD ----
interface PlateOpt { face: Ramp; trim: Ramp; stud: Ramp | null; t: 10 | 5; seed: number; grain?: boolean }
function plate(o: PlateOpt): Buf {
  const { face: F, trim, stud: S, t, seed } = o; const n = t === 10 ? 32 : 16; const b = new Buf(n, n); const grain = o.grain !== false;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const d = Math.min(x, y, n - 1 - x, n - 1 - y); const tl = Math.min(x, y) <= Math.min(n - 1 - x, n - 1 - y); const horiz = Math.min(y, n - 1 - y) < Math.min(x, n - 1 - x);
    let c = T;
    if (t === 10) {
      if (d === 0) c = F[0]!; else if (d === 1) c = tl ? F[4]! : F[1]!;
      else if (d <= 6) {
        const along = horiz ? x : y, across = horiz ? y : x; let g = (h2(across, seed, 7) - 0.5) * (grain ? 1.3 : 0.5) + Math.sin(along * 0.32 + h2(across, seed, 9) * 6.28) * (grain ? 0.28 : 0.1);
        if (grain && (along + seed) % 16 === 0 && d > 2) g -= 1.1; c = pick(F, 2.1 + g + (d <= 3 ? 0.35 : -0.15) + (tl ? 0.25 : -0.2), x, y);
      } else if (d === 7) c = tl ? trim[3]! : trim[1]!; else if (d === 8) c = F[0]!; else if (d === 9) c = tl ? F[1]! : F[3]!;
    } else {
      if (d === 0) c = F[0]!; else if (d === 1) c = tl ? F[3]! : F[1]!; else if (d === 2) c = tl ? trim[3]! : trim[2]!; else if (d === 3) c = F[0]!; else if (d === 4) c = tl ? F[1]! : F[3]!;
    }
    b.set(x, y, c);
  }
  if (S && t === 10) {
    for (const ox of [1, n - 9]) for (const oy of [1, n - 9]) for (let ly = 0; ly < 8; ly++) for (let lx = 0; lx < 8; lx++) {
      let c: number; if (lx === 0 || lx === 7 || ly === 0 || ly === 7) c = S[0]!; else if (lx === 1 || ly === 1) c = S[4]!; else if (lx === 6 || ly === 6) c = S[1]!; else c = S[3]!;
      if (lx >= 3 && lx <= 4 && ly >= 3 && ly <= 4) c = lx === 3 && ly === 3 ? S[4]! : lx === 4 && ly === 4 ? S[0]! : S[2]!; b.set(ox + lx, oy + ly, c);
    }
  }
  const nn = t === 10 ? [[0, 0], [1, 0], [0, 1]] : [[0, 0]]; for (const [x, y] of nn as [number, number][]) for (const [fx, fy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) b.set(fx ? n - 1 - x : x, fy ? n - 1 - y : y, T);
  return b;
}

/** Card: 12x12, slice 4. hi lights top-left, shade the bottom-right; two-pixel lip along the bottom so it reads as a raised tile. */
function card(face: number, edge: number, hi: number, shade: number, lip: number): Buf {
  const n = 12, b = new Buf(n, n);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    let c = face; if (y === 0 || x === 0 || y === n - 1 || x === n - 1) c = edge; else if (y === 1 || x === 1) c = hi; else if (y === n - 2 || x === n - 2) c = shade; else if (y === n - 3) c = lip; b.set(x, y, c);
  }
  b.set(0, 0, T); b.set(n - 1, 0, T); b.set(0, n - 1, T); b.set(n - 1, n - 1, T); return b;
}
function paperInset(T_: Tokens): Buf {
  const n = 16, b = new Buf(n, n); const P = C(T_.paper), E = C(T_.edge), sh = C(T_.paperLo), sh2 = C(T_.paper3), hi = C(T_.paperHi);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const d = Math.min(x, y, n - 1 - x, n - 1 - y); const tl = Math.min(x, y) <= Math.min(n - 1 - x, n - 1 - y); b.set(x, y, d === 0 ? E : d === 1 ? (tl ? sh : hi) : d === 2 ? (tl ? sh2 : P) : P); }
  for (const [x, y] of [[0, 0], [15, 0], [0, 15], [15, 15]] as [number, number][]) b.set(x, y, T); return b;
}
/** Embossed button. pressed = sunk (top shadow, no bottom lip), the css also nudges it down 2px. */
function btn(R: Ramp, edge: Ramp, pressed: boolean): Buf {
  const n = 16, b = new Buf(n, n);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const d = Math.min(x, y, n - 1 - x, n - 1 - y); let c: number;
    if (d === 0) c = edge[0]!;
    else if (!pressed) { if (y === 1 || x === 1) c = R[4]!; else if (y === n - 2 || y === n - 3) c = R[0]!; else if (x === n - 2) c = R[1]!; else if (y === n - 4) c = R[1]!; else c = y < 9 ? R[3]! : R[2]!; }
    else { if (y === 1 || x === 1) c = R[0]!; else if (y === 2) c = R[1]!; else if (y === n - 2 || x === n - 2) c = R[3]!; else c = y < 8 ? R[1]! : R[2]!; }
    b.set(x, y, c);
  }
  for (const [x, y] of [[0, 0], [1, 0], [0, 1], [15, 0], [14, 0], [15, 1], [0, 15], [1, 15], [0, 14], [15, 15], [14, 15], [15, 14]] as [number, number][]) b.set(x, y, T);
  b.set(1, 1, edge[0]!); b.set(14, 1, edge[0]!); b.set(1, 14, edge[0]!); b.set(14, 14, edge[0]!); return b;
}
function slot(sel: boolean, W: Ramp, B: Ramp, inner: number, innerTop: number): Buf {
  const n = 16, b = new Buf(n, n);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const d = Math.min(x, y, n - 1 - x, n - 1 - y); const tl = Math.min(x, y) <= Math.min(n - 1 - x, n - 1 - y); let c: number;
    if (sel) c = d === 0 ? B[0]! : d === 1 ? B[4]! : d === 2 ? B[3]! : d === 3 ? B[1]! : y < 7 ? innerTop : inner;
    else c = d === 0 ? W[0]! : d === 1 ? (tl ? W[0]! : W[3]!) : d === 2 ? (tl ? W[0]! : W[2]!) : y < 7 ? innerTop : inner;
    b.set(x, y, c);
  }
  for (const [x, y] of [[0, 0], [15, 0], [0, 15], [15, 15]] as [number, number][]) b.set(x, y, T); return b;
}
function ribbon(Rd: Ramp, B: Ramp): Buf {
  const w = 48, h = 16, b = new Buf(w, h);
  for (let y = 1; y < 15; y++) for (let x = 0; x < w; x++) { let c = y < 3 ? Rd[3]! : y < 11 ? Rd[2]! : Rd[1]!; if (y === 1) c = Rd[4]!; if (y === 14) c = Rd[0]!; if (y === 13) c = Rd[0]!; b.set(x, y, c); }
  for (let x = 0; x < 6; x++) for (let y = 1; y < 15; y++) if (Math.abs(y - 7.5) < (6 - x) * 1.0) b.set(x, y, T);
  for (let x = w - 6; x < w; x++) for (let y = 1; y < 15; y++) if (Math.abs(y - 7.5) < (x - (w - 7)) * 1.0) b.set(x, y, T);
  for (let x = 7; x < w - 7; x++) { b.set(x, 3, B[3]!); b.set(x, 12, B[1]!); }
  return b;
}
function gem(R: Ramp): Buf {
  const b = new Buf(8, 8); const rows = [4, 3, 3, 2, 2, 1, 1, 0];
  for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { let c = R[rows[y]!]!; if (x === 7 && y > 0) c = R[Math.max(0, rows[y]! - 1)]!; if (x === 0 && y === 1) c = R[4]!; if (x === 1 && y === 1) c = R[4]!; b.set(x, y, c); }
  return b;
}
function tileWood(W: Ramp, seed: number): Buf { const b = new Buf(16, 16); for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const g = h2(x >> 1, seed, 3) - 0.5; b.set(x, y, pick(W, 0.9 + g * 0.9 + (x % 8 === 0 ? -0.8 : 0), x, y, 0.4)); } return b; }
function tileTimber(W: Ramp): Buf { const b = new Buf(16, 16); for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const row = y >> 3; let c = pick(W, 1.5 + (h2(row, 5, 8) - 0.5) * 0.8 + Math.sin(x * 0.5 + row * 3) * 0.25, x, y); if (y % 8 === 0) c = W[1]!; else if (y % 8 === 1) c = W[4]!; b.set(x, y, c); } return b; }
function tileIron(I: Ramp): Buf { const b = new Buf(16, 16); for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) b.set(x, y, pick(I, 0.7 + Math.max(0, h2(x, y, 4) - 0.55) * 1.6 + (((x + y) & 7) === 0 ? 0.5 : 0), x, y, 0.4)); return b; }
function tileLeather(L: Ramp): Buf { const b = new Buf(16, 16); for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const dot = h2(x >> 1, y >> 1, 6); b.set(x, y, pick(L, 1.6 + (dot > 0.7 ? 0.7 : dot < 0.25 ? -0.55 : 0), x, y, 0.3)); } return b; }

function vellum(T_: Tokens): Buf {
  const n = 48, b = new Buf(n, n); const [v0, v1, v2, v3] = T_.vel.map(C) as [number, number, number, number]; const R = [v0, v1, v2, v3];
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const stain = pvn(x / 9, y / 9, 5, 2) * 0.7 + pvn(x / 4, y / 4, 12, 3) * 0.3; b.set(x, y, pick(R, 2.35 - Math.max(0, stain - 0.52) * 3.2 + (h2(x >> 2, y >> 2, 1) - 0.5) * 0.25, x, y, 0.4)); }
  for (let i = 0; i < 26; i++) { const x = Math.floor(h2(i, 1, 11) * n), y = Math.floor(h2(i, 2, 11) * n), len = 2 + Math.floor(h2(i, 3, 11) * 4), v = h2(i, 4, 11) > 0.5; for (let k = 0; k < len; k++) b.set((x + (v ? 0 : k)) % n, (y + (v ? k : 0)) % n, v1); }
  for (let i = 0; i < 7; i++) b.set(Math.floor(h2(i, 5, 11) * n), Math.floor(h2(i, 6, 11) * n), v0);
  return b;
}
/** Torn edge: depth of the tear varies along each side with period 32 (the repeating middle slice), so the join to the corners is seamless. */
function deckle(T_: Tokens): Buf {
  const n = 48, S = 8, b = new Buf(n, n); const V = vellum(T_); const [v0, v1] = T_.vel.map(C) as [number, number];
  const depth = (t: number, side: number): number => { const u = t - S; return Math.round(0.6 + pvn(u / 5, side * 3, 6, 21) * 2.6 + h2(((u % 32) + 32) % 32, side, 17) * 1.3); };
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const dl = x, dr = n - 1 - x, dt = y, db = n - 1 - y; const j = Math.min(depth(y, 1) + 0 * dl, 9); void j;
    const cut = Math.min(dl - depth(y, 1), dr - depth(y, 2), dt - depth(x, 3), db - depth(x, 4));
    if (cut < 0) b.set(x, y, T); else if (cut === 0) b.set(x, y, v0); else if (cut === 1) b.set(x, y, v1); else b.set(x, y, V.get(x, y));
  }
  return b;
}
function seal(R: Ramp): Buf {
  const n = 36, c = 17.5, b = new Buf(n, n);
  const rad = (a: number): number => 14.2 + Math.sin(a * 3 + 1) * 0.9 + Math.sin(a * 7) * 0.55 + (h2(Math.round(a * 8), 3, 12) - 0.5) * 0.9;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const dx = x - c, dy = y - c, r = Math.hypot(dx, dy), a = Math.atan2(dy, dx); const R0 = rad(a); if (r > R0) continue;
    const nx = dx / R0, ny = dy / R0; const lit = -(nx * 0.55 + ny * 0.75); let t = 2 + lit * 1.5; const ring = Math.abs(r - 11.2);
    if (r > R0 - 1.2) t = lit > 0.1 ? 3 : 0.4; else if (ring < 0.75) t = lit > 0 ? 0.6 : 3.6; else if (r < 10.4) t = 2 + lit * 0.5 - 0.15; b.set(x, y, pick(R, t, x, y, 0.35));
  }
  b.set(8, 9, R[4]!); b.set(9, 8, R[4]!); b.set(9, 9, R[4]!); return b;
}
function orn(ink: number, hi: number): Buf {
  const b = new Buf(33, 9);
  for (const [cx, rad] of [[16, 3], [5, 1], [27, 1]] as [number, number][]) for (let y = 0; y < 9; y++) for (let x = 0; x < 33; x++) if (Math.abs(x - cx) + Math.abs(y - 4) <= rad) b.set(x, y, ink);
  b.set(16, 4, hi); b.set(15, 4, hi); b.set(17, 4, hi); b.set(16, 3, hi); b.set(16, 5, hi);
  for (let x = 9; x <= 12; x++) b.set(x, 4, ink); for (let x = 20; x <= 23; x++) b.set(x, 4, ink); return b;
}

const cache = new Map<string, Record<string, string>>();
const toast = new Map<string, string>();
/** All generated art for one cfg, built once. */
export function artVars(cfg: RCfg): Record<string, string> {
  const hit = cache.get(cfg.id); if (hit) return hit;
  const rp = (k: string): Ramp => cfg.pal.R[k]!; const T_ = tokens(cfg); const W = ramp(T_.wood), B = rp('brass');
  const woodDark = ramp([T_.wood[0]!, T_.wood[1]!, mixHex(T_.wood[1]!, T_.wood[2]!, 0.5), T_.wood[2]!, T_.wood[3]!]);
  const ironR = ramp([T_.iron[0]!, T_.iron[1]!, T_.iron[2]!, T_.iron[3]!, T_.iron[4]!]);
  const timber = ramp([T_.wood[0]!, T_.wood[2]!, T_.wood[3]!, T_.wood[4]!, mixHex(T_.wood[4]!, T_.paper, 0.45)]);
  const leather = ramp([T_.leather[0]!, T_.leather[1]!, T_.leather[2]!, T_.leather[3]!, T_.leather[4]!]);
  const emb = ramp(T_.ember), leaf = ramp(T_.leaf), brass = B;
  const cardFace = C(T_.paper2), edge = C(T_.edge);
  const rh = cfg.pal.hex['roof']!; const redR = ramp([rh[0]!, rh[1]!, mixHex(rh[1]!, rh[2]!, 0.5), rh[2]!, rh[3]!]);
  const v: Record<string, string> = {
    "--r-frame": url(plate({ face: woodDark, trim: brass, stud: brass, t: 10, seed: 3 })),
    "--r-frame-iron": url(plate({ face: ironR, trim: emb, stud: brass, t: 10, seed: 5, grain: false })),
    "--r-frame-cook": url(plate({ face: timber, trim: leaf, stud: brass, t: 10, seed: 7 })),
    "--r-frame-leather": url(plate({ face: leather, trim: brass, stud: brass, t: 10, seed: 9, grain: false })),
    "--r-plate-s": url(plate({ face: woodDark, trim: brass, stud: null, t: 5, seed: 3 })),
    "--r-plate-iron-s": url(plate({ face: ironR, trim: emb, stud: null, t: 5, seed: 5, grain: false })),
    "--r-plate-cook-s": url(plate({ face: timber, trim: leaf, stud: null, t: 5, seed: 7 })),
    "--r-plate-leather-s": url(plate({ face: leather, trim: brass, stud: null, t: 5, seed: 9, grain: false })),
    "--r-paper": url(paperInset(T_)),
    "--r-card": url(card(cardFace, edge, C(T_.paperHi), C(T_.paperLo), C(mixHex(T_.paper2, T_.paperLo, 0.5)))),
    "--r-card-sel": url(card(C(mixHex(T_.brass[4]!, T_.paper, 0.4)), edge, C(mixHex(T_.brass[4]!, "#fff6dc", 0.5)), C(T_.brass[2]!), C(T_.brass[3]!))),
    "--r-card-dark": url(card(C(mixHex(T_.wood[0]!, T_.wood[1]!, 0.45)), edge, C(T_.wood[0]!), C(T_.wood[2]!), C(T_.wood[1]!))),
    "--r-btn": url(btn(W, W, false)), "--r-btn-p": url(btn(W, W, true)),
    "--r-btn-brass": url(btn(B, W, false)), "--r-btn-brass-p": url(btn(B, W, true)),
    "--r-btn-dis": url(btn(rp('weathered'), rp('weathered'), false)),
    "--r-btn-red": url(btn(redR, W, false)), "--r-btn-red-p": url(btn(redR, W, true)),
    "--r-slot": url(slot(false, W, B, C(mixHex(T_.wood[0]!, T_.wood[1]!, 0.5)), C(T_.wood[0]!))),
    "--r-slot-sel": url(slot(true, W, B, C(mixHex(T_.wood[1]!, T_.brass[1]!, 0.35)), C(mixHex(T_.wood[0]!, T_.brass[1]!, 0.3)))),
    "--r-ribbon": url(ribbon(rp('roof'), B)),
    "--r-gem-hp": url(gem(rp('bloomRed'))), "--r-gem-mp": url(gem(rp('bloomBlue'))), "--r-gem-xp": url(gem(rp('moss'))), "--r-gem-pg": url(gem(rp('fire'))),
    "--r-wood": url(tileWood(woodDark, 4)), "--r-dark": url(tileWood(ramp([T_.wood[0]!, mixHex(T_.wood[0]!, T_.wood[1]!, 0.5), T_.wood[1]!, T_.wood[1]!, T_.wood[2]!]), 8)),
    "--r-iron": url(tileIron(ironR)), "--r-timber": url(tileTimber(timber)), "--r-leather": url(tileLeather(leather)),
    "--r-vel": url(vellum(T_)), "--r-deckle": url(deckle(T_)), "--r-seal": url(seal(rp('bloomRed'))), "--r-orn": url(orn(C(T_.vink), C(T_.vaccent))),
  };
  void cardFace; cache.set(cfg.id, v);
  // Toast art is embedded straight into the css (the toast wrapper element does not receive the vars()).
  const tn = new Buf(16, 16); for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const d = Math.min(x, y, 15 - x, 15 - y); tn.set(x, y, d === 0 ? edge : d === 1 ? brass[3]! : d === 2 ? brass[1]! : y < 8 ? C(T_.wood[1]!) : C(mixHex(T_.wood[0]!, T_.wood[1]!, 0.5))); }
  for (const [x, y] of [[0, 0], [15, 0], [0, 15], [15, 15]] as [number, number][]) tn.set(x, y, T);
  toast.set(cfg.id, url(tn)); return v;
}
export const toastUrl = (cfg: RCfg): string => { artVars(cfg); return toast.get(cfg.id)!; };
