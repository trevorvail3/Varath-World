/** Style D buildings: timber-and-plaster / stone walls with lit shuttered windows, mossy tile or thatch roofs, painted hanging signs. */
import type { BuildingKind } from "../types.ts";
import { BUILDING_SHAPES } from "../types.ts";
import type { Sprite } from "../kit.ts";
import { Buf, ball, capsule, slab, lamb, pick, h2, C, type Ramp } from "./d-kit.ts";
import { R, CLOTH, LINEN } from "./d-pal.ts";
import { column } from "./d-props.ts";

const T = 24; const wood = R.wood;
type Sign = "bag" | "anvil" | "pot" | "mug" | "none";
interface Cfg { roof: Ramp; roofKind: "tile" | "thatch" | "slate"; wall: "plaster" | "stone" | "plank"; sign: Sign; win: number[]; dormers: number[]; chimney: number; accent: number; wallH?: number; bigDoor?: boolean }
const CFG: Record<BuildingKind, Cfg> = {
  shop: { roof: R.roof, roofKind: "tile", wall: "plaster", sign: "bag", win: [0, 4], dormers: [1, 3], chimney: 4, accent: 0 },
  smithy: { roof: R.slate, roofKind: "slate", wall: "stone", sign: "anvil", win: [3], dormers: [], chimney: 0, accent: 5, bigDoor: true },
  cookhouse: { roof: R.thatch, roofKind: "thatch", wall: "plank", sign: "pot", win: [0, 3], dormers: [2], chimney: 3, accent: 3 },
  house: { roof: R.thatch, roofKind: "thatch", wall: "plaster", sign: "none", win: [0, 3], dormers: [], chimney: 0, accent: 2 },
  inn: { roof: R.roof, roofKind: "tile", wall: "plaster", sign: "mug", win: [0, 1, 5], dormers: [1, 4], chimney: 1, accent: 1 },
  ruin_hall: { roof: R.slate, roofKind: "slate", wall: "stone", sign: "none", win: [], dormers: [], chimney: 0, accent: 4, wallH: 64 },
};

function glow(b: Buf, x: number, y: number, w: number, h: number): void {
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const t = j / (h - 1); b.set(x + i, y + j, pick(R.fire, 3.6 - t * 1.3 + (i < w / 2 ? 0.1 : -0.1), x + i, y + j)); }
}
function window(b: Buf, x: number, y: number, w: number, h: number, accent: Ramp, lit: boolean, v: number): void {
  slab(b, x - 2, y - 2, w + 4, h + 4, wood); if (lit) glow(b, x, y, w, h); else for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) b.set(x + i, y + j, pick(R.slate, 1.0 + (1 - j / h) * 1.0 + (i + j < 4 ? 1 : 0), x + i, y + j));
  b.vline(x + (w >> 1), y, h, wood[1]!); b.hline(x, y + (h >> 1), w, wood[1]!); b.set(x + 1, y + 1, C("#fff8d8")); b.hline(x - 3, y + h + 2, w + 6, wood[3]!); b.hline(x - 3, y + h + 3, w + 6, wood[0]!);
  for (const sx of [x - 6, x + w + 2]) { for (let j = 0; j < h + 2; j++) for (let i = 0; i < 4; i++) { const sl = (i + j * 0) % 2; let c = pick(accent, 1.9 + (i === 0 ? 0.9 : i === 3 ? -0.9 : 0) + (sl ? 0.1 : 0), sx + i, y + j - 1); if (i === 1 && j % 3 === 0) c = accent[0]!; b.set(sx + i, y + j - 1, c); } }
  // flower box
  b.rect(x - 2, y + h + 4, w + 4, 3, wood[2]!); b.hline(x - 2, y + h + 4, w + 4, wood[3]!); for (let i = 0; i < w + 4; i += 2) { b.set(x - 2 + i, y + h + 3, R.grass[3]!); if (h2(i, v, x) > 0.4) b.set(x - 2 + i, y + h + 2, [C("#f08aa0"), C("#f0d060"), C("#f4ecd0")][(i + v) % 3]!); }
}
function door(b: Buf, x: number, H: number, big: boolean, v: number): void {
  const w = big ? 26 : 20, h = big ? 42 : 38; const y0 = H - 2 - h; b.rect(x - 3, y0 - 4, w + 6, h + 4, R.stone[1]!);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const arch = j < 7 && Math.hypot(i - (w - 1) / 2, j - 7) > w / 2 + 0.5 - 0; if (arch) continue; let c = pick(wood, 2.0 + (i % 4 === 0 ? -0.8 : 0) + (h2(i >> 1, j >> 3, v) - 0.5) * 0.6 + (i < 3 ? 0.6 : 0), x + i, y0 + j); if (i % 4 === 3) c = wood[0]!; if (i === w - 1) c = wood[0]!; b.set(x + i, y0 + j, c); }
  for (const jy of [8, h - 12]) for (let i = 1; i < w - 1; i++) { b.set(x + i, y0 + jy, R.steel[2]!); b.set(x + i, y0 + jy + 1, R.steel[0]!); } b.set(x + 2, y0 + 8, R.steel[4]!);
  ball(b, x + w - 6, y0 + (h >> 1) + 2, 1.7, 1.7, R.brass, {}); b.set(x + w - 6, y0 + (h >> 1) + 5, R.brass[0]!);
  for (let i = -3; i < w + 3; i++) { const sh = Math.hypot(i - (w - 1) / 2, -0.0); void sh; } slab(b, x - 5, H - 4, w + 10, 4, R.stone, (xx, yy) => (h2(xx >> 2, yy, v) - 0.5)); b.hline(x - 5, H - 1, w + 10, R.stone[0]!);
  for (let j = 0; j < 8; j++) for (let i = 0; i < w; i++) if (b.has(x + i, y0 + j) && bayerLt(i, j, 0.5 - j * 0.06)) b.blend(x + i, y0 + j, C("#241838"), 0.35);
}
const bayerLt = (x: number, y: number, k: number): boolean => ((x * 7 + y * 13) % 8) / 8 < k;
function lantern(b: Buf, x: number, y: number, f: number): void { b.line(x, y - 4, x, y, R.steel[1]!); b.rect(x - 2, y, 5, 6, R.steel[0]!); b.rect(x - 1, y + 1, 3, 4, f ? R.fire[3]! : R.fire[4]!); b.set(x, y + 2, C("#fff8d0")); b.hline(x - 2, y - 1, 5, R.steel[2]!); }
function signBoard(b: Buf, x: number, y: number, kind: Sign): void {
  if (kind === "none") return; b.hline(x - 12, y - 8, 14, wood[0]!); b.hline(x - 12, y - 9, 14, wood[3]!); b.line(x - 11, y - 8, x - 6, y - 3, wood[1]!); b.vline(x - 4, y - 7, 5, steel(1)); b.vline(x + 1, y - 7, 5, steel(1));
  slab(b, x - 8, y - 3, 14, 13, wood); for (let j = 0; j < 11; j++) for (let i = 0; i < 12; i++) b.set(x - 7 + i, y - 2 + j, pick(R.plaster, 2.6 + (h2(i, j, 3) - 0.5) * 0.5, x + i, y + j));
  const ic = (cx: number, cy: number): void => {
    if (kind === "bag") { ball(b, cx, cy + 1, 3.4, 3.2, R.leather, {}); b.hline(cx - 2, cy - 2, 5, R.leather[4]!); b.set(cx, cy - 3, R.leather[0]!); b.set(cx, cy + 1, R.brass[3]!); }
    else if (kind === "anvil") { b.rect(cx - 3, cy - 2, 7, 3, R.steel[1]!); b.hline(cx - 3, cy - 2, 7, R.steel[4]!); b.rect(cx - 1, cy + 1, 3, 2, R.steel[0]!); b.rect(cx - 3, cy + 3, 7, 1, R.steel[0]!); b.set(cx - 4, cy - 1, R.steel[3]!); b.set(cx + 3, cy - 4, R.fire[3]!); }
    else if (kind === "pot") { ball(b, cx, cy + 1, 3.4, 2.8, R.steel, {}); b.hline(cx - 3, cy - 2, 7, R.steel[4]!); b.set(cx - 4, cy - 1, R.steel[2]!); b.set(cx + 4, cy - 1, R.steel[2]!); b.set(cx - 1, cy - 4, R.plaster[0]!); b.set(cx + 1, cy - 5, R.plaster[1]!); }
    else { b.rect(cx - 2, cy - 3, 5, 6, R.thatch[3]!); b.rect(cx - 2, cy - 3, 1, 6, R.thatch[4]!); b.rect(cx - 2, cy - 4, 5, 2, LINEN[3]!); b.set(cx + 3, cy - 1, R.thatch[2]!); b.set(cx + 4, cy, R.thatch[2]!); b.set(cx + 3, cy + 1, R.thatch[2]!); }
  };
  ic(x - 1, y + 3);
}
const steel = (i: number): number => R.steel[i]!;

function wallPaint(b: Buf, cfg: Cfg, W: number, H: number, wallTop: number, v: number): void {
  const wh = H - wallTop; const x0 = 5, x1 = W - 5;
  for (let y = wallTop; y < H; y++) for (let x = x0; x < x1; x++) {
    const ly = y - wallTop; let c: number;
    if (cfg.wall === "plaster") { c = pick(R.plaster, 2.4 + (h2(x >> 2, y >> 1, v) - 0.5) * 0.7 + (vnL(x, y) - 0.5) * 0.9 - (ly > wh - 16 ? (ly - (wh - 16)) / 10 * 0.8 : 0), x, y); if (h2(x, y, 7) > 0.985) c = R.plaster[1]!; }
    else if (cfg.wall === "plank") { c = pick(wood, 2.5 + (h2(x >> 1, y >> 4, v) - 0.5) * 0.8, x, y); if (x % 6 === 0) c = wood[0]!; else if (x % 6 === 1) c = wood[4]!; if (h2(x, y >> 3, 5) > 0.97) c = wood[1]!; }
    else { const row = Math.floor(ly / 8), off = (row % 2) * 6; c = pick(R.stone, 2.3 + (h2((x + off) >> 3, row, v) - 0.5) * 1.0 + (vnL(x, y) - 0.5) * 0.7, x, y); if (ly % 8 === 0) c = R.stone[0]!; else if (ly % 8 === 1) c = R.stone[3]!; if ((x + off) % 12 === 0) c = R.stone[0]!; else if ((x + off) % 12 === 1 && ly % 8 > 1) c = R.stone[3]!; if (h2(x, y, 5) > 0.992) c = R.moss[2]!; }
    if (ly < 9) { const k = 1 - ly / 9; if (((x * 5 + y * 3) & 7) / 8 < k * 0.85) c = mixShade(c, 0.45 * k + 0.2); }
    if (x === x0) c = cfg.wall === "stone" ? R.stone[4]! : R.plaster[4]!; if (x === x1 - 1) c = cfg.wall === "stone" ? R.stone[0]! : R.plaster[0]!; b.set(x, y, c);
  }
  // foundation
  for (let y = H - 11; y < H; y++) for (let x = x0; x < x1; x++) { const row = Math.floor((y - (H - 11)) / 5), off = (row % 2) * 5; let c = pick(R.cobble, 2.0 + (h2((x + off) >> 3, row, v + 1) - 0.5) * 1.0, x, y); if ((y - (H - 11)) % 5 === 0) c = R.cobble[0]!; if ((x + off) % 9 === 0) c = R.cobble[0]!; b.set(x, y, c); }
  b.hline(x0, H - 11, x1 - x0, R.cobble[4]!); for (let x = x0; x < x1; x++) if (h2(x, v, 2) > 0.55) b.set(x, H - 12, R.moss[2 + (x % 2)]!);
  // timber framing for plaster walls
  if (cfg.wall === "plaster") {
    const posts: number[] = []; for (let x = x0; x <= x1 - 4; x += 24) posts.push(x); posts.push(x1 - 4);
    for (const px of posts) column(b, px + 1.5, wallTop + 2, H - 12, 2, wood, (x, y) => (h2(x, y >> 2, v) - 0.5) * 0.8);
    for (const y of [wallTop + 1, wallTop + Math.floor(wh * 0.42)]) { for (let x = x0; x < x1; x++) { b.set(x, y, wood[4]!); b.set(x, y + 1, pick(wood, 2.6, x, y)); b.set(x, y + 2, wood[1]!); b.set(x, y + 3, wood[0]!); } }
    for (let i = 0; i < posts.length - 1; i++) if ((i + v) % 2 === 0) { const xa = posts[i]! + 4, xb = posts[i + 1]!; b.line(xa, wallTop + 4 + Math.floor(wh * 0.38), xb, wallTop + 4, wood[2]!); b.line(xa, wallTop + 5 + Math.floor(wh * 0.38), xb, wallTop + 5, wood[0]!); }
  } else if (cfg.wall === "plank") { for (let x = x0; x < x1; x++) { b.set(x, wallTop, wood[4]!); b.set(x, wallTop + 1, wood[0]!); } for (const px of [x0, x1 - 3]) column(b, px + 1.5, wallTop + 2, H - 12, 2, wood); }
}
const vnL = (x: number, y: number): number => (h2(x >> 3, y >> 3, 1) * 0.5 + h2(x >> 2, y >> 2, 2) * 0.3 + h2(x >> 1, y >> 1, 3) * 0.2);
function mixShade(c: number, t: number): number { const r = c & 255, g = (c >> 8) & 255, bl = (c >> 16) & 255; const k = 1 - t; return (0xff000000 | (Math.round(bl * k + 0x38 * t) << 16) | (Math.round(g * k + 0x20 * t) << 8) | Math.round(r * k + 0x48 * t)) >>> 0; }

function roofPaint(b: Buf, cfg: Cfg, W: number, wallTop: number, ridge: number, v: number): void {
  const Rf = cfg.roof; const eave = wallTop + 6; const cx = W / 2; const rowH = cfg.roofKind === "thatch" ? 4 : 5; const tw = cfg.roofKind === "slate" ? 6 : 7;
  for (let y = ridge; y < eave; y++) {
    const t = (y - ridge) / (eave - ridge); const hw = W * (0.34 + 0.16 * Math.pow(t, 0.9)) + (t > 0.95 ? 0 : 0); const row = Math.floor((y - ridge) / rowH), py = (y - ridge) % rowH;
    for (let x = Math.floor(cx - hw); x <= Math.ceil(cx + hw); x++) {
      const nx = (x - cx) / hw; const off = (row % 2) * (tw / 2); const col = Math.floor((x + off) / tw), px = ((x + off) % tw + tw) % tw; const tile = h2(col, row, v);
      let tone = 2.0 + (tile - 0.5) * 0.9 + lamb(nx * 0.55, 0.35) * 0.9 - 0.5 + (t < 0.1 ? 0.5 : 0); let c = pick(Rf, tone, x, y);
      if (cfg.roofKind === "thatch") { c = pick(Rf, 2.2 + (h2(x, row, v) - 0.5) * 1.3 + lamb(nx * 0.5, 0.3) * 0.8 - 0.3 + (py === 0 ? 0.7 : 0) + (py === rowH - 1 ? -0.8 : 0), x, y); if (h2(x, y >> 1, 3) > 0.9) c = Rf[4]!; }
      else { if (py === rowH - 1) c = Rf[0]!; else if (py === 0) c = Rf[Math.min(4, Math.round(tone) + 1)]!; if (px === 0 && py > 0) c = Rf[Math.max(0, Math.round(tone) - 1)]!; if (cfg.roofKind === "slate" && h2(col, row, 11) > 0.93) c = Rf[4]!; }
      const moss = vnL(x * 2, y * 2 + v * 5) > 0.66 && py >= rowH - 2 && nx < 0.3; if (moss && cfg.roofKind !== "slate") c = pick(R.moss, 1.4 + (py === rowH - 2 ? 0.8 : 0), x, y);
      if (x === Math.floor(cx - hw)) c = Rf[4]!; if (x === Math.ceil(cx + hw)) c = Rf[0]!; b.set(x, y, c);
    }
  }
  const hw0 = W * 0.34; for (let x = Math.floor(cx - hw0); x <= Math.ceil(cx + hw0); x++) { b.set(x, ridge, Rf[4]!); b.set(x, ridge + 1, Rf[3]!); b.set(x, ridge - 1, x % 3 === 0 ? Rf[1]! : Rf[2]!); }
  b.hline(Math.floor(cx - hw0), ridge - 2, Math.ceil(hw0 * 2), Rf[0]!);
  // eave board + cast shadow on the wall
  const ehw = W * 0.5; for (let x = Math.floor(cx - ehw); x <= Math.ceil(cx + ehw); x++) { b.set(x, eave, wood[3]!); b.set(x, eave + 1, wood[2]!); b.set(x, eave + 2, wood[0]!); }
  for (let j = 0; j < 8; j++) for (let x = 5; x < W - 5; x++) if (((x * 5 + j * 3) & 7) / 8 < (1 - j / 8) * 0.8) b.blend(x, eave + 3 + j, C("#241838"), 0.4);
}
function dormer(b: Buf, cx: number, y: number, cfg: Cfg, v: number): void {
  const Rf = cfg.roof; for (let j = 0; j < 14; j++) for (let i = -7; i <= 7; i++) { b.set(cx + i, y + 12 + j - 12, pick(R.plaster, 2.4 + (i < 0 ? 0.3 : -0.3), cx + i, y + j)); }
  b.rect(cx - 7, y + 2, 14, 12, wood[2]!); glow(b, cx - 5, y + 4, 10, 9); b.vline(cx, y + 4, 9, wood[1]!); b.hline(cx - 5, y + 8, 10, wood[1]!); b.rect(cx - 7, y + 2, 1, 12, wood[4]!); b.rect(cx + 6, y + 2, 1, 12, wood[0]!);
  for (let j = 0; j < 8; j++) for (let i = -(j + 5); i <= j + 5; i++) { const c = pick(Rf, 2.4 + (i < 0 ? 0.7 : -0.5) - j * 0.05, cx + i, y - 6 + j); if (Math.abs(i) >= j + 5) b.set(cx + i, y - 6 + j, i < 0 ? Rf[4]! : Rf[0]!); else b.set(cx + i, y - 6 + j, c); } b.hline(cx - 6, y + 2, 13, Rf[0]!); void v;
}
function chimney(b: Buf, x: number, ridge: number, v: number): void {
  for (let y = ridge - 18; y < ridge + 14; y++) for (let i = 0; i < 12; i++) { let c = pick(R.cobble, 2.2 + lamb((i - 5.5) / 6, 0) * 1.0 + (h2(i >> 1, y >> 2, v) - 0.5) * 0.6, x + i, y); if ((y - ridge) % 5 === 0) c = R.cobble[0]!; if (i === 0) c = R.cobble[4]!; if (i === 11) c = R.cobble[0]!; b.set(x + i, y, c); }
  slab(b, x - 1, ridge - 21, 14, 4, R.cobble); b.rect(x + 2, ridge - 22, 8, 1, R.stone[0]!);
}
function ruinHall(b: Buf, W: number, H: number, v: number): void {
  const cfg = CFG.ruin_hall; const wallTop = H - 64; wallPaint(b, cfg, W, H, wallTop, v);
  // broken parapet (clear a ragged top) and a collapsed roof with rafters
  for (let x = 5; x < W - 5; x++) { const j = Math.floor(h2(x >> 3, v, 4) * 14) + (x > 80 && x < 104 ? 12 : 0); for (let y = wallTop; y < wallTop + j; y++) b.set(x, y, 0); }
  roofPaint(b, { ...cfg, roof: R.slate }, W, wallTop - 10, 22, v);
  for (let y = 22; y < wallTop + 2; y++) for (let x = 0; x < W; x++) { const hole = (Math.hypot((x - 92) / 26, (y - 52) / 22) < 1) || (Math.hypot((x - 40) / 12, (y - 70) / 10) < 1); if (hole && b.has(x, y)) b.set(x, y, pick([R.stone[0]!, R.slate[0]!, R.stone[1]!, R.slate[1]!], 0.6 + (y - 30) / 25, x, y)); }
  for (const [x0, y0, x1, y1] of [[72, 33, 96, 62], [100, 38, 112, 60], [28, 66, 52, 78]]) { for (let k = 0; k < 4; k++) { const xx = x0! + ((x1! - x0!) * k) / 3; capsule(b, xx, y0!, xx + 6, y1!, 1.5, R.bark, { edge: false, bias: -0.5 }); } }
  for (let i = 0; i < 40; i++) { const x = 8 + Math.floor(h2(i, v, 1) * 128), y = wallTop + 4 + Math.floor(h2(v, i, 2) * 40); if (b.has(x, y) && h2(x, y) > 0.2) b.set(x, y, R.moss[2 + (i % 3)]!); }
  // big arched doorway: dark interior with a faint violet rune glow
  const dx = 3 * T + 2; const dw = 20, dh = 48; for (let j = 0; j < dh; j++) for (let i = 0; i < dw; i++) { if (j < 10 && Math.hypot(i - 9.5, j - 10) > 10.5) continue; b.set(dx + i, H - 2 - dh + j, pick([R.stone[0]!, C("#14101e"), R.stone[1]!, C("#3a2a58")], 0.3 + (1 - j / dh) * 0.4 + (i < 3 ? 0.4 : 0), dx + i, j)); }
  for (let a = 0; a < 6.3; a += 0.4) { b.set(dx + 10 + Math.cos(a) * 5, H - 30 + Math.sin(a) * 5, C("#9460b8")); } b.set(dx + 10, H - 30, C("#e0b8f8"));
  for (let a = 3.14; a < 6.3; a += 0.12) { const rr = 12; b.set(dx + 9.5 + Math.cos(a) * rr, H - 2 - dh + 10 + Math.sin(a) * rr, R.stone[4]!); b.set(dx + 9.5 + Math.cos(a) * (rr + 1), H - 2 - dh + 10 + Math.sin(a) * (rr + 1), R.stone[3]!); b.set(dx + 9.5 + Math.cos(a) * (rr + 2), H - 2 - dh + 10 + Math.sin(a) * (rr + 2), R.stone[1]!); }
  for (const bx of [3 * T - 14, 3 * T + 40]) { for (let y = 0; y < 26; y++) { const sw = Math.round(Math.sin(y * 0.25) * 1.2); for (let i = 0; i < 9; i++) b.set(bx + i + sw, H - 70 + y, pick(CLOTH[1]!, 1.5 + (i < 2 ? 0.8 : 0) - y / 40, bx + i, y)); b.set(bx + 4 + sw, H - 70 + y + 0, CLOTH[1]![0]!); } b.hline(bx - 1, H - 71, 11, wood[3]!); }
  ivy(b, 10, wallTop + 6, 38, v); ivy(b, W - 14, wallTop + 4, 34, v + 3);
}
function ivy(b: Buf, x: number, y0: number, len: number, v: number): void { for (let j = 0; j < len; j++) { const xx = x + Math.round(Math.sin(j * 0.7 + v) * 1.5); b.set(xx, y0 + j, j % 3 === 0 ? R.moss[1]! : R.moss[2]!); b.set(xx + 1, y0 + j, h2(j, v) > 0.5 ? R.moss[3]! : R.moss[1]!); if (j % 4 === 2) { b.set(xx - 1, y0 + j, R.moss[4]!); b.set(xx - 2, y0 + j + 1, R.moss[3]!); } } }

export function building(kind: BuildingKind): Sprite {
  const sh = BUILDING_SHAPES[kind]; const W = sh.w * T, H = (sh.h + sh.up) * T; const b = new Buf(W, H); const cfg = CFG[kind]; const v = kind.length;
  if (kind === "ruin_hall") { ruinHall(b, W, H, v); b.ao(2, H - 5, W - 4, 4, 0.4); return { c: b.toCanvas(), ax: W >> 1, ay: H }; }
  const wallTop = H - 58; const ridge = 14 + (kind === "inn" ? 0 : 6);
  wallPaint(b, cfg, W, H, wallTop, v); roofPaint(b, cfg, W, wallTop, ridge, v);
  if (cfg.chimney) chimney(b, cfg.chimney * T + 6, ridge + 8, v);
  const doorX = sh.door * T + 2; const slotsX = (i: number): number => i * T + 6; const accent = CLOTH[cfg.accent]!;
  for (const i of cfg.win) { if (Math.abs(i - sh.door) < 1 && i === sh.door) continue; const wx = slotsX(i) + (i === sh.door ? 0 : 0); if (wx > doorX - 14 && wx < doorX + 26) continue; window(b, wx, wallTop + 14, 11, 12, accent, true, v + i); }
  for (const i of cfg.dormers) dormer(b, i * T + 12, wallTop - 26, cfg, v + i);
  door(b, doorX, H, !!cfg.bigDoor, v); lantern(b, doorX - 9, wallTop + 22, v % 2); signBoard(b, doorX + 38, wallTop + 22, cfg.sign);
  if (kind === "smithy") { for (let i = 0; i < 4; i++) { ball(b, 100 + i * 2, H - 24 - i * 3, 2, 1.6, R.plaster, { rim: false }); } glow(b, 4 * T + 6, wallTop + 16, 11, 16); b.rect(4 * T + 4, wallTop + 14, 15, 2, R.stone[3]!); b.vline(4 * T + 11, wallTop + 16, 16, R.stone[0]!); }
  if (kind === "inn") { for (let i = 0; i < 5; i++) b.set(6 + i, wallTop + 3 + (i % 2), R.moss[3]!); }
  b.ao(2, H - 4, W - 4, 4, 0.35); b.ao(0, H - 5, 8, 4, 0.2);
  return { c: b.toCanvas(), ax: W >> 1, ay: H };
}
