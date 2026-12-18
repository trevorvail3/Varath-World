/** R props, part A: street / yard furniture and small light sources (crate, barrel, sack, sign, well, bench, anvil, chest, cart, torch, banner, lamp post, fires). */
import { ball, capsule, h2, mixC, C } from "./d-kit.ts";
import { type PR, type PC, type Painter, cylV, planksH, planksV, woodBox, stoneRect, mossClump, flame, fadeTop, item, contact, rc } from "./r-props-kit.ts";

const nail = (c: PC, x: number, y: number): void => { c.b.set(x, y, c.P.iron[4]!); };

export const crate: Painter = (c) => {
  const { b, P, v } = c; const Wd = P.wood; contact(b, 12, 21, 10, 3);
  const batten = (x: number, y0: number, h: number): void => { b.rect(x, y0, 2, h, Wd[1]!); b.vline(x, y0, h, Wd[3]!); nail(c, x, y0 + 1); nail(c, x, y0 + h - 2); };
  if (v === 1) {
    woodBox(b, 2, 11, 18, 10, 4, Wd, 5); batten(3, 15, 6); batten(16, 15, 6); b.line(6, 16, 14, 19, Wd[0]!);
    woodBox(b, 6, 2, 11, 9, 3, Wd, 11); batten(7, 5, 6); batten(14, 5, 6); b.hline(8, 9, 5, Wd[1]!);
  } else if (v === 2) {
    woodBox(b, 3, 10, 18, 11, 4, Wd, 21); b.rect(5, 11, 14, 2, Wd[0]!); batten(4, 14, 7); batten(17, 14, 7); b.line(7, 15, 15, 20, Wd[0]!);
    const goods = ["apple", "apple", "pear", "apple", "pear"]; [[5, 8], [9, 7], [13, 8], [8, 10], [12, 10]].forEach(([x, y], i) => item(b, goods[i]!, x!, y!, P, c.pal));
    b.hline(4, 12, 16, Wd[2]!); b.hline(3, 10, 18, Wd[4]!);
  } else if (v === 3) {
    woodBox(b, 3, 8, 15, 13, 5, Wd, 31); batten(4, 13, 8); batten(14, 13, 8); b.line(7, 14, 13, 19, Wd[3]!); b.line(7, 15, 13, 20, Wd[0]!);
    // a lid plank propped against it and a coil of rope
    b.line(18, 20, 22, 9, Wd[2]!); b.line(19, 20, 23, 9, Wd[3]!); b.line(20, 20, 23, 12, Wd[1]!);
    for (let i = 0; i < 3; i++) { b.hline(16 + (i & 1), 19 - i, 4 - (i & 1), P.thatch[3 - (i & 1)]!); }
  } else {
    woodBox(b, 4, 8, 16, 13, 5, Wd, 1); batten(5, 13, 8); batten(17, 13, 8); b.line(8, 14, 16, 19, Wd[3]!); b.line(8, 15, 16, 20, Wd[0]!); b.set(11, 10, Wd[1]!); b.set(15, 11, Wd[1]!);
    if (c.wx > 0.4) mossClump(b, 4, 8, 3, P.moss, 1);
  }
};

function barrelBody(c: PC, cx: number, yTop: number, yBot: number, hw: number, seed: number, open: number): void {
  const { b, P } = c; const Wd = P.wood; const mid = (yTop + 2 + yBot) / 2, half = (yBot - yTop - 2) / 2;
  cylV(b, cx, yTop + 2, yBot, hw, Wd, { prof: (y) => -1.7 * ((y - mid) / half) ** 2 + 0.2, tex: (x, y) => (h2(x >> 0, y >> 3, seed) - 0.5) * 0.5 });
  for (let y = yTop + 2; y <= yBot; y++) for (let x = Math.floor(cx - hw); x < Math.ceil(cx + hw); x++) if (b.has(x, y) && (x - Math.floor(cx - hw)) % 3 === 0 && x > cx - hw + 1) b.set(x, y, Wd[1]!);
  const hoop = (y: number): void => { for (let x = Math.floor(cx - hw) - 1; x < Math.ceil(cx + hw) + 1; x++) if (b.has(x, y)) { const nx = (x - cx) / hw; b.set(x, y, nx < -0.45 ? P.iron[4]! : nx > 0.4 ? P.iron[1]! : P.iron[3]!); if (b.has(x, y + 1)) b.set(x, y + 1, nx > 0.1 ? P.iron[0]! : P.iron[2]!); } };
  hoop(yTop + 6); hoop(yBot - 5);
  // lid ellipse
  const lcy = yTop + 2.5, lrx = hw - 0.3, lry = 3;
  for (let y = Math.floor(lcy - lry); y <= Math.ceil(lcy + lry); y++) for (let x = Math.floor(cx - lrx - 1); x <= Math.ceil(cx + lrx); x++) {
    const d = ((x + 0.5 - cx) / lrx) ** 2 + ((y + 0.5 - lcy) / lry) ** 2; if (d > 1) continue;
    let col = Wd[3]!; if (d > 0.62) col = x < cx ? Wd[4]! : Wd[2]!; else if (open) col = open === 1 ? P.water[2]! : Wd[0]!; else if ((x + y) % 5 === 0 && d > 0.2) col = Wd[2]!;
    if (d > 0.62 && y > lcy + 1) col = Wd[1]!; b.set(x, y, col);
  }
  if (open === 1) { b.set(Math.round(cx - 2), Math.round(lcy), P.water[4]!); b.set(Math.round(cx - 1), Math.round(lcy), P.water[5]!); b.set(Math.round(cx + 2), Math.round(lcy + 1), P.water[3]!); }
  else if (open === 0) { b.hline(Math.round(cx - 2), Math.round(lcy), 3, Wd[2]!); b.set(Math.round(cx + 1), Math.round(lcy - 1), P.iron[2]!); }
}
export const barrel: Painter = (c) => {
  const { b, P, v } = c; const Wd = P.wood;
  if (v === 2) { // lying on its side
    contact(b, 12, 20, 11, 3); const cy = 14.5;
    for (let x = 3; x < 21; x++) { const u = (x - 11.5) / 9; const hh = 6 - 1.3 * u * u * 2; for (let y = Math.floor(cy - hh); y < Math.ceil(cy + hh); y++) { const ny = (y + 0.5 - cy) / hh; let i = Math.round(2.4 - ny * 1.9); i = Math.max(0, Math.min(4, i)); if (ny < -0.8) i = 4; if ((x - 3) % 3 === 0 && x > 3 && x < 20) i = Math.max(0, i - 1); b.set(x, y, Wd[i]!); } }
    for (const hx of [7, 16]) for (let y = 8; y < 21; y++) if (b.has(hx, y)) { b.set(hx, y, y < 12 ? P.iron[4]! : y > 16 ? P.iron[1]! : P.iron[3]!); b.set(hx + 1, y, P.iron[1]!); }
    for (let y = 8; y < 21; y++) { const d = Math.abs(y - cy) / 6; if (d < 1 && b.has(3, y)) { b.set(3, y, Wd[4]!); b.set(4, y, d < 0.4 ? Wd[3]! : Wd[2]!); } }
    b.set(2, 14, Wd[1]!); b.set(1, 14, Wd[0]!);
    for (const [x, y] of [[4, 20], [19, 20]] as const) b.hline(x, y, 2, Wd[0]!);
    return;
  }
  if (v === 3) { contact(b, 12, 21, 11, 3); c.b.shadow(14, 20, 4, 1.5, 0.3); barrelBody(c, 8, 7, 21, 5.4, 3, 0); barrelBody(c, 17, 12, 21, 4, 9, 2); return; }
  contact(b, 12, 21, 9, 3); barrelBody(c, 12, 3, 21, 7, v + 1, v === 1 ? 1 : 0);
  if (c.wx > 0.35 && v === 0) mossClump(b, 6, 14, 3, P.moss, 2);
  if (v === 1) for (let j = 0; j < 4; j++) b.set(15 + (j & 1), 11 + j * 2, P.water[2]!); // a damp streak
};

function sackAt(c: PC, cx: number, by: number, w: number, h: number, R: number[], seed: number, lean = 0): void {
  const { b } = c; const top = by - h;
  for (let y = top; y <= by; y++) {
    const t = (y - top) / h; const hw = t < 0.16 ? 1.4 : (w / 2) * (0.5 + 0.5 * Math.sin(Math.min(1, (t - 0.1) * 1.5) * Math.PI / 2)) * (t > 0.88 ? 0.9 : 1); const off = Math.round(lean * (1 - t));
    for (let x = Math.floor(cx + off - hw); x < Math.ceil(cx + off + hw); x++) { const nx = (x + 0.5 - (cx + off)) / hw; if (Math.abs(nx) > 1) continue; let i = Math.round(2.3 - nx * 1.5 - t * 0.5); i = Math.max(0, Math.min(4, i)); b.set(x, y, R[i]!); }
  }
  // folds fan down from the tie, plus a lit bulge
  for (let k = -1; k <= 1; k += 2) for (let j = 0; j < Math.floor(h * 0.45); j++) b.set(Math.round(cx + lean * 0.6 + k * (1 + j * 0.45)), top + 4 + j, R[1]!);
  b.set(Math.round(cx - w / 4), top + Math.round(h * 0.55), R[4]!); b.set(Math.round(cx - w / 4) + 1, top + Math.round(h * 0.55), R[4]!);
  const ty = top + 3; const lx = Math.round(cx + lean * 0.85);
  b.hline(lx - 2, ty, 4, c.P.leather[1]!); b.set(lx - 3, ty + 1, c.P.leather[2]!); b.set(lx + 2, ty + 1, c.P.leather[2]!); b.set(lx - 1, ty - 1, R[3]!); b.set(lx, ty - 2, R[2]!); b.set(lx + 1, ty - 1, R[3]!); void seed;
}
export const sack: Painter = (c) => {
  const { b, P, v } = c; contact(b, 12, 21, 9, 3);
  if (v === 1) { sackAt(c, 8, 21, 10, 14, c.pal.LINEN, 1, -1); sackAt(c, 16, 20, 9, 12, c.pal.LINEN, 2, 1); b.hline(5, 21, 6, c.pal.LINEN[0]!); }
  else if (v === 2) { sackAt(c, 9, 21, 11, 15, P.thatch, 3, -1); // spilled grain
    for (let i = 0; i < 16; i++) { const x = 14 + Math.floor(i * 0.65), y = 21 - Math.floor(h2(i, 3, 3) * 3) - (i < 5 ? 1 : 0); b.set(x, Math.min(21, y), P.thatch[i % 3 === 0 ? 4 : 3]!); } b.set(15, 17, P.thatch[1]!); }
  else if (v === 3) { sackAt(c, 6, 21, 8, 10, P.leather, 4); sackAt(c, 14, 21, 9, 11, P.thatch, 5); sackAt(c, 11, 14, 9, 10, c.pal.LINEN, 6, 1); }
  else sackAt(c, 12, 21, 13, 17, P.thatch, v + 1);
};

export const sign: Painter = (c) => {
  const { b, P, v } = c; const Wd = P.weathered, W2 = P.wood; contact(b, 12, 44, 7, 2.4, 0.4);
  const px = 12; cylV(b, px, 12, 44, 1.5, Wd); b.set(px - 1, 11, Wd[4]!); b.set(px, 11, Wd[3]!); b.set(px + 1, 11, Wd[2]!); b.hline(px - 1, 12, 3, Wd[3]!);
  // rock footing
  [[7, 44, 4, 2], [16, 44, 4, 2], [10, 45, 5, 2]].forEach(([x, y, w, h], i) => { b.rect(x!, y!, w!, h!, P.cobble[2]!); b.hline(x!, y!, w!, P.cobble[4]!); b.hline(x!, y! + h! - 1, w!, P.cobble[0]!); if (i === 1) b.vline(x! + w! - 1, y!, h!, P.cobble[1]!); });
  const board = (x: number, y: number, w: number, dir: 1 | -1, seed: number, tilt = 0): void => {
    const h = 7; const body = (xx: number, yy: number, ww: number): void => { planksH(b, xx, yy, ww, h, W2, seed, 3); };
    if (dir === 1) { body(x, y, w); for (let k = 0; k < 3; k++) { const tx = x + w + k; for (let j = k + 1; j < h - k - 1; j++) b.set(tx, y + j + (tilt ? k : 0), j === k + 1 ? W2[4]! : j >= h - k - 2 ? W2[0]! : W2[2]!); } }
    else { body(x + 3, y, w); for (let k = 0; k < 3; k++) { const tx = x + 2 - k; for (let j = k + 1; j < h - k - 1; j++) b.set(tx, y + j, j === k + 1 ? W2[4]! : j >= h - k - 2 ? W2[0]! : W2[2]!); } }
    const ex = dir === 1 ? x + w - 2 : x + 5; b.set(ex, y + 3, W2[1]!); b.set(ex, y + 2, W2[1]!);
    const rx = dir === 1 ? x + 2 : x + w; nail(c, rx, y + 2); nail(c, rx, y + 5);
    const sx = dir === 1 ? x + 5 : x + 6; b.hline(sx, y + 3, 4, P.roof[3]!); b.hline(sx, y + 4, 4, P.roof[1]!);
    b.hline(Math.min(px, x + 3), y + h, 3, W2[0]!);
  };
  if (v === 1) { board(8, 9, 12, 1, 3); b.vline(10, 16, 6, Wd[1]!); b.vline(18, 16, 6, Wd[1]!); planksV(b, 8, 21, 11, 8, W2, 9, 3); nail(c, 9, 22); nail(c, 17, 22); b.rect(11, 24, 5, 2, P.thatch[3]!); b.set(12, 24, P.thatch[4]!); b.set(14, 25, P.thatch[1]!); }
  else if (v === 2) { board(1, 14, 13, -1, 5); b.vline(px + 1, 22, 8, Wd[1]!); if (c.wx > 0.3) { mossClump(b, 9, 30, 4, P.moss, 4); mossClump(b, 12, 41, 3, P.moss, 5); } b.set(13, 40, P.moss[2]!); }
  else if (v === 3) { board(9, 10, 12, 1, 4, 1); board(10, 20, 9, 1, 6, 0); }
  else { board(8, 9, 13, 1, 1); board(1, 20, 12, -1, 2); if (c.wx > 0.4) mossClump(b, 11, 28, 2, P.moss, 1); }
  if (v !== 1) b.set(px + 1, 14, Wd[4]!);
};

export const bench: Painter = (c) => {
  const { b, P, v } = c; contact(b, 24, 21, 20, 3, 0.4);
  if (v === 2) { // stone bench: two plinths and a slab
    stoneRect(b, 6, 14, 8, 8, P.stone, 4, c.wx, P.moss, 4); stoneRect(b, 34, 14, 8, 8, P.stone, 7, c.wx, P.moss, 4);
    b.rect(3, 9, 42, 5, P.stone[3]!); b.hline(3, 9, 42, P.stone[4]!); b.hline(3, 13, 42, P.stone[1]!); b.vline(3, 9, 5, P.stone[4]!); b.vline(44, 9, 5, P.stone[1]!); for (let x = 5; x < 44; x += 6 + (x & 3)) b.set(x, 11, P.stone[2]!);
    if (c.wx > 0.3) mossClump(b, 20, 9, 5, P.moss, 2); return;
  }
  if (v === 3) { // split log with bark
    for (let x = 4; x < 44; x++) { const u = (x - 24) / 20; const top = 10 + Math.round(u * u * 1.5); for (let y = top; y < 18; y++) { const ny = (y - top) / (18 - top); b.set(x, y, y === top ? P.bark[4]! : ny < 0.45 ? P.bark[3]! : ny < 0.8 ? P.bark[2]! : P.bark[1]!); } }
    for (let x = 5; x < 43; x += 3) b.set(x + (h2(x, 1, 2) > 0.5 ? 1 : 0), 14 + (x % 2), P.bark[1]!); for (let x = 4; x < 44; x++) b.set(x, 17, P.bark[0]!);
    b.rect(8, 18, 5, 4, P.bark[2]!); b.rect(34, 18, 5, 4, P.bark[2]!); b.vline(8, 18, 4, P.bark[3]!); b.vline(38, 18, 4, P.bark[0]!); b.hline(8, 21, 5, P.bark[0]!); b.hline(34, 21, 5, P.bark[0]!); return;
  }
  const Wd = P.wood;
  for (const lx of [6, 38]) { b.rect(lx, 14, 4, 8, Wd[2]!); b.vline(lx, 14, 8, Wd[3]!); b.vline(lx + 3, 14, 8, Wd[0]!); b.hline(lx - 1, 21, 6, Wd[0]!); b.set(lx + 1, 19, Wd[1]!); }
  planksH(b, 2, 9, 44, 4, Wd.map((x2, i) => (i < 4 ? Wd[i + 1]! : x2)), 2, 4); b.hline(2, 13, 44, Wd[2]!); b.hline(2, 14, 44, Wd[0]!);
  for (const nx of [5, 41]) b.set(nx, 10, P.iron[4]!);
  if (v === 1) { for (const lx of [7, 15, 24, 32, 40]) { b.rect(lx, 2, 2, 8, Wd[2]!); b.vline(lx, 2, 8, Wd[3]!); } planksH(b, 5, 2, 38, 3, Wd, 8, 3); b.hline(5, 3, 38, Wd[3]!); }
  if (c.wx > 0.5 && v === 0) mossClump(b, 12, 9, 4, P.moss, 1);
};

export const anvil: Painter = (c) => {
  const { b, P, v } = c; contact(b, 12, 21, 9, 3);
  // stump
  for (let y = 15; y < 22; y++) { const hw = 7 + (y > 19 ? 1 : 0); for (let x = 12 - hw; x < 12 + hw; x++) { const nx = (x + 0.5 - 12) / hw; let i = Math.round(2.2 - nx * 1.8); i = Math.max(0, Math.min(4, i)); if ((x + (y >> 2)) % 4 === 0 && nx > -0.7) i = Math.max(0, i - 1); b.set(x, y, P.bark[i]!); } }
  b.set(5, 21, P.bark[2]!); b.set(4, 21, P.bark[1]!); b.set(19, 21, P.bark[1]!); b.set(20, 21, P.bark[0]!); b.hline(6, 21, 12, P.bark[0]!);
  b.hline(6, 15, 12, P.bark[3]!); b.hline(7, 14, 10, P.bark[2]!);
  // anvil iron
  const I = P.iron, S = P.steel;
  b.rect(8, 11, 8, 4, I[2]!); b.rect(7, 14, 10, 1, I[1]!); b.rect(8, 13, 7, 1, I[2]!);
  b.rect(6, 4, 17, 5, S[2]!); b.hline(6, 4, 17, S[4]!); b.hline(7, 5, 14, S[3]!); b.vline(6, 4, 5, S[4]!); b.hline(6, 8, 17, I[1]!); b.hline(8, 9, 12, I[0]!); // taller flat face + bevel (anvil is a gameplay station: read it at 1x)
  b.rect(2, 5, 4, 3, S[2]!); b.hline(1, 7, 2, S[1]!); b.set(0, 7, I[1]!); b.hline(2, 5, 4, S[3]!); b.hline(3, 4, 3, S[4]!); // horn
  b.rect(19, 9, 3, 2, I[1]!); b.set(22, 9, I[0]!);
  b.rect(10, 10, 5, 3, I[2]!); b.vline(10, 10, 3, I[3]!); b.vline(14, 10, 3, I[0]!);
  b.hline(8, 15, 8, I[0]!); b.set(9, 11, I[3]!);
  if (v % 2 === 1) { b.rect(11, 2, 6, 2, P.ember[3]!); b.hline(12, 2, 3, P.ember[4]!); b.set(10, 3, P.ember[2]!); b.set(17, 3, P.ember[1]!); }
  if (v === 2) { b.line(20, 21, 22, 15, I[2]!); b.rect(19, 13, 5, 3, I[2]!); b.hline(19, 13, 5, I[4]!); b.vline(22, 16, 4, P.wood[3]!); }
  else { item(b, "hammer", 4, 16 - 0, P, c.pal); }
  if (v === 3) item(b, "tongs", 17, 14, P, c.pal);
};

export const chest: Painter = (c) => {
  const { b, P } = c; const Wd = P.wood; contact(b, 12, 21, 10, 3);
  // body
  planksV(b, 3, 12, 18, 9, Wd, 3, 3);
  // arched lid (3/4: lit top, curved)
  for (let y = 4; y < 13; y++) { const t = (y - 4) / 8; const inset = Math.round((1 - Math.sqrt(Math.max(0, 1 - (1 - t) * (1 - t)))) * 3.5); for (let x = 3 + inset; x < 21 - inset; x++) { const ny = (y - 4) / 8; let col = ny < 0.3 ? Wd[4]! : ny < 0.6 ? Wd[3]! : Wd[2]!; if ((x + y * 2) % 7 === 0 && ny > 0.3) col = Wd[1]!; b.set(x, y, col); } }
  b.hline(3, 12, 18, Wd[0]!); b.hline(4, 4, 16, Wd[4]!);
  // iron bands + corner plates
  for (const bx of [5, 17]) { b.vline(bx, 5, 16, P.iron[3]!); b.vline(bx + 1, 5, 16, P.iron[1]!); b.set(bx, 5, P.iron[4]!); nail(c, bx, 8); nail(c, bx, 17); }
  b.hline(3, 12, 18, P.iron[1]!); b.hline(3, 13, 18, P.iron[3]!); b.hline(3, 20, 18, P.iron[0]!);
  b.rect(2, 19, 3, 3, P.iron[2]!); b.rect(19, 19, 3, 3, P.iron[1]!); b.set(2, 19, P.iron[4]!);
  // brass lock with a glint
  b.rect(10, 11, 5, 6, P.brass[2]!); b.hline(10, 11, 5, P.brass[4]!); b.vline(10, 11, 6, P.brass[3]!); b.vline(14, 12, 5, P.brass[0]!); b.set(12, 13, P.brass[0]!); b.set(12, 14, P.brass[0]!); b.set(11, 12, P.brass[4]!); b.set(10, 11, P.fire[4]!);
  b.vline(2, 12, 8, Wd[3]!);
};

export const cart: Painter = (c) => {
  const { b, P, v } = c; const Wd = P.wood; contact(b, 26, 44, 22, 3.5, 0.4);
  // shafts reaching left (resting on the ground)
  b.line(1, 41, 14, 31, Wd[3]!); b.line(1, 42, 14, 32, Wd[1]!); b.line(2, 43, 14, 36, Wd[2]!); b.line(2, 44, 14, 37, Wd[0]!); b.rect(0, 41, 2, 4, Wd[2]!);
  // bed behind the wheel
  planksV(b, 10, 25, 33, 12, Wd, 4, 4); b.hline(10, 25, 33, Wd[4]!); b.hline(10, 36, 33, Wd[0]!); b.rect(10, 25, 2, 14, Wd[3]!);
  b.rect(40, 22, 3, 15, Wd[2]!); b.vline(40, 22, 15, Wd[3]!); b.vline(42, 22, 15, Wd[1]!); b.rect(10, 22, 3, 3, Wd[2]!);
  // load
  if (v === 0 || v === 1) {
    for (let x = 11; x < 41; x++) { const u = (x - 25) / 15; const hgt = Math.round(7 * (1 - u * u) + 1); for (let j = 0; j < hgt; j++) { const y = 24 - j; const t = j / hgt; b.set(x, y, t > 0.8 ? P.thatch[4]! : (x * 3 + y) % 5 === 0 ? P.thatch[2]! : P.thatch[3]!); if ((x + y) % 6 === 0 && t < 0.7) b.set(x, y, P.thatch[1]!); } }
    for (let k = 0; k < 6; k++) { const x = 12 + k * 5, y = 16 + (k % 3) * 2; b.line(x, y, x + 2, y - 2, P.thatch[4]!); }
    if (v === 1) { sackAt(c, 31, 24, 9, 9, P.leather, 4); }
  } else if (v === 2) { for (let k = 0; k < 5; k++) { const lx = 13 + k * 5; ball(b, lx, 22 - (k & 1) * 3, 3, 3, P.bark, { seed: k, hard: true }); b.set(lx - 1, 22 - (k & 1) * 3, P.thatch[3]!); } }
  else { b.rect(12, 18, 12, 6, Wd[3]!); b.hline(12, 18, 12, Wd[4]!); b.vline(12, 18, 6, Wd[4]!); b.line(14, 19, 22, 23, Wd[1]!); b.rect(27, 14, 10, 10, Wd[2]!); b.hline(27, 14, 10, Wd[4]!); b.line(28, 15, 36, 23, Wd[1]!); }
  // wheel (side-on, in front)
  const wx0 = 25, wy0 = 38, r = 9; for (let y = -r - 1; y <= r + 1; y++) for (let x = -r - 1; x <= r + 1; x++) { const d = Math.hypot(x, y); if (d <= r + 0.4 && d >= r - 2.2) { const a = Math.atan2(y, x); b.set(wx0 + x, wy0 + y, a < -0.4 && a > -2.8 ? Wd[4]! : a > 0.5 && a < 2.6 ? Wd[0]! : Wd[2]!); } else if (d < r - 2.2 && d > 1.5) { const a = Math.atan2(y, x); const sp = Math.abs(((a / (Math.PI / 4) + 0.5) % 1 + 1) % 1 - 0.5); if (sp < 0.2) b.set(wx0 + x, wy0 + y, x + y < 0 ? Wd[3]! : Wd[1]!); } }
  b.rect(wx0 - 1, wy0 - 1, 3, 3, P.iron[2]!); b.set(wx0 - 1, wy0 - 1, P.iron[4]!); for (let a = 0; a < 16; a++) { const an = a * Math.PI / 8; b.set(wx0 + Math.round(Math.cos(an) * (r - 0.4)), wy0 + Math.round(Math.sin(an) * (r - 0.4)), a < 3 ? P.iron[3]! : P.iron[1]!); }
  b.rect(42, 36, 3, 8, Wd[2]!); b.hline(41, 44, 5, Wd[0]!); // prop leg
};

export const torch: Painter = (c) => {
  const { b, P, f, v } = c; contact(b, 12, 44, 5, 2, 0.35);
  cylV(b, 12, 18, 45, 1.5, P.bark); b.hline(10, 44, 4, P.bark[0]!);
  // iron ring + stones at the foot
  for (let x = 10; x < 14; x++) b.set(x, 26, x < 12 ? P.iron[4]! : P.iron[1]!); b.set(10, 27, P.iron[2]!); b.set(13, 27, P.iron[0]!);
  [[8, 43, 4, 3], [13, 44, 4, 2], [10, 45, 3, 2]].forEach(([x, y, w, h]) => { b.rect(x!, y!, w!, h!, P.cobble[2]!); b.hline(x!, y!, w!, P.cobble[4]!); b.hline(x!, y! + h! - 1, w!, P.cobble[0]!); });
  // pitch-soaked wrap and bright core
  for (let y = 12; y < 20; y++) { const hw = y < 14 ? 2 : y > 17 ? 2.2 : 3; for (let x = Math.floor(12 - hw); x < Math.ceil(12 + hw); x++) { const nx = (x + 0.5 - 12) / hw; b.set(x, y, nx < -0.3 ? P.bark[3]! : nx > 0.4 ? P.bark[0]! : P.bark[1]!); } }
  b.hline(9, 15, 6, P.leather[3]!); b.hline(9, 17, 6, P.leather[1]!); b.set(9, 15, P.leather[4]!);
  flame(b, 12, 12, 11 + (f ? 1 : 0), f, v, P.fire, 0.4); b.set(12, 11, P.fire[4]!); b.set(12, 10, P.fire[4]!); b.set(11, 12, P.fire[3]!);
  if (f) b.set(15, 3, P.fire[3]!); else b.set(8, 4, P.fire[3]!);
};

export const banner: Painter = (c) => {
  const { b, P, v, f, pal } = c; contact(b, 12, 69, 5, 2, 0.35);
  const px = 5; cylV(b, px, 6, 68, 1.5, P.weathered); // pole
  b.rect(px - 2, 66, 5, 3, P.cobble[2]!); b.hline(px - 2, 66, 5, P.cobble[4]!); b.hline(px - 2, 68, 5, P.cobble[0]!);
  ball(b, px, 4, 2.2, 2.2, P.brass, { hard: true }); b.set(px - 1, 3, P.brass[4]!); b.set(px, 1, P.brass[3]!);
  const cols = [pal.CLOTH[5]!, pal.CLOTH[0]!, pal.CLOTH[2]!, pal.CLOTH[4]!]; const Cl = cols[v % 4]!; const Bl = [pal.LINEN, P.brass, pal.LINEN, P.brass][v % 4]!;
  // crossbar and ties
  b.hline(px, 8, 17, P.weathered[3]!); b.hline(px, 9, 17, P.weathered[1]!);
  const top = 10, hgt = 27, w = 16;
  for (let x = 0; x < w; x++) {
    const wave = Math.round(Math.sin(x * 0.55 + f * 2.1 + v) * 1.1 * (x / w)); const tail = x > w - 6 ? Math.round((x - (w - 6)) * 2.2) : 0; // swallow tail
    const y1 = top + hgt - (tail > 0 ? 0 : 0) - 0; const yBot = x > w - 7 ? y1 - (x - (w - 7)) * 0 : y1;
    for (let y = 0; y < hgt; y++) {
      const notch = x > w - 8 ? Math.max(0, (x - (w - 8)) * 0 + (y > hgt - 1 - (x - (w - 8)) * 1.6 ? 1 : 0)) : 0; if (notch && y > hgt - 3 - (x - (w - 8)) * 2) continue;
      const nx = x / w; let i = x < 2 ? 3 : nx < 0.5 ? 2 : nx < 0.85 ? 1 : 2; if ((x + Math.round(wave * 2)) % 6 === 5 && y > 1) i = Math.max(0, i - 1); if (y === 0) i = 3; if (y === hgt - 1) i = 0;
      b.set(px + 1 + x, top + y + wave + (y > hgt - 4 ? 0 : 0), Cl[i]!); void yBot; void tail;
    }
  }
  // heraldic device (no text)
  const dx = px + 6, dy = top + 8 + Math.round(Math.sin(6 * 0.55 + f * 2.1 + v) * 0.6); const D = Bl; const k = v % 4;
  if (k === 0) { for (let i = 0; i < 6; i++) { b.set(dx + i, dy + i, D[4]!); b.set(dx + i + 1, dy + i, D[3]!); b.set(dx + 11 - i, dy + i, D[4]!); b.set(dx + 10 - i, dy + i, D[3]!); } }
  else if (k === 1) { b.rect(dx + 1, dy, 8, 3, D[3]!); b.vline(dx + 1, dy, 3, D[4]!); for (let i = 0; i < 4; i++) b.rect(dx + 1 + i * 2, dy - 2, 1, 2, D[3]!); b.rect(dx + 3, dy + 3, 4, 6, D[3]!); b.rect(dx + 4, dy + 6, 2, 3, Cl[1]!); }
  else if (k === 2) { for (let a = 0; a < 14; a++) { const an = a * Math.PI / 7; b.set(dx + 4 + Math.round(Math.cos(an) * 5), dy + 3 + Math.round(Math.sin(an) * 5), D[3]!); } ball(b, dx + 4, dy + 3, 2.4, 2.4, D, { hard: true }); for (let a = 0; a < 8; a++) { const an = a * Math.PI / 4; b.set(dx + 4 + Math.round(Math.cos(an) * 7), dy + 3 + Math.round(Math.sin(an) * 6), D[2]!); } }
  else { b.rect(dx + 4, dy - 2, 2, 12, D[3]!); b.rect(dx, dy + 2, 10, 2, D[3]!); b.set(dx + 4, dy - 2, D[4]!); ball(b, dx + 5, dy + 8, 1.8, 1.8, D, { hard: true }); }
  // fringe
  for (let x = 0; x < w - 2; x += 2) b.set(px + 2 + x, top + hgt + Math.round(Math.sin(x * 0.55 + f * 2.1 + v) * 1.1 * (x / w)), Bl[2]!);
};

export const lamp_post: Painter = (c) => {
  const { b, P, f, v, cfg } = c; contact(b, 12, 69, 6, 2.2, 0.4); const I = P.iron;
  cylV(b, 12, 26, 66, 2, I); // shaft
  b.rect(8, 60, 8, 8, P.cobble[2]!); b.hline(8, 60, 8, P.cobble[4]!); b.vline(8, 60, 8, P.cobble[3]!); b.vline(15, 60, 8, P.cobble[0]!); b.hline(8, 67, 8, P.cobble[0]!); b.hline(10, 63, 4, P.cobble[1]!);
  b.rect(10, 56, 5, 4, I[2]!); b.hline(10, 56, 5, I[4]!); b.hline(10, 59, 5, I[0]!); for (let y = 28; y < 60; y += 9) { b.set(10, y, I[4]!); b.set(14, y, I[0]!); }
  for (const cy of [32, 44]) { b.hline(9, cy, 7, I[3]!); b.hline(10, cy + 1, 5, I[1]!); b.set(9, cy, I[4]!); } b.hline(10, 38, 5, I[2]!);
  // lantern: iron cage, glowing glass with its own bright core
  const glow = (f && v % 2 === 0) ? 0 : 1; const L = P.fire; const g = C(cfg.mood.glowWarm);
  b.rect(8, 10, 9, 14, I[1]!); b.rect(9, 11, 7, 12, L[3]!); b.rect(10, 12, 5, 10, mixC(L[4]!, g, 0.3)); b.rect(11, 14, 3, 6, L[4]!); if (glow) b.rect(12, 15, 1, 4, P.fire[4]!); else b.set(12, 17, P.fire[4]!);
  b.vline(8, 10, 14, I[3]!); b.vline(16, 10, 14, I[0]!); b.vline(12, 10, 14, I[1]!); b.hline(9, 17, 7, I[1]!); b.vline(11, 11, 12, L[2]!); b.vline(14, 11, 12, L[2]!);
  b.hline(8, 23, 9, I[0]!); b.hline(9, 24, 7, I[2]!); b.rect(10, 25, 5, 2, I[2]!);
  // cap + finial
  b.hline(6, 9, 13, I[3]!); b.hline(7, 8, 11, I[2]!); b.hline(8, 7, 9, I[3]!); b.hline(9, 6, 7, I[2]!); b.hline(10, 5, 5, I[3]!); b.set(6, 9, I[4]!); b.set(12, 3, P.brass[3]!); b.rect(11, 4, 3, 1, P.brass[3]!); b.set(12, 2, P.brass[4]!); b.hline(6, 10, 13, I[0]!);
};

function logAt(b: PC["b"], x0: number, y0: number, x1: number, y1: number, P: PR): void { capsule(b, x0, y0, x1, y1, 2.3, P.bark, { edge: true, hard: true }); b.set(x1, y1, P.wood[4]!); b.set(x1 - 1, y1, P.wood[3]!); }
function stoneRing(c: PC, cx: number, cy: number, rx: number, ry: number, n: number): void {
  const { b, P } = c; for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2 + 0.3; const x = Math.round(cx + Math.cos(a) * rx), y = Math.round(cy + Math.sin(a) * ry); const big = h2(i, 1, 4) > 0.5; b.rect(x - 1, y - 1, big ? 4 : 3, big ? 3 : 2, P.cobble[2]!); b.hline(x - 1, y - 1, big ? 4 : 3, P.cobble[4]!); b.hline(x - 1, y + (big ? 1 : 0), big ? 4 : 3, P.cobble[0]!); if (a > 3.2 && a < 6.0 && big) b.set(x - 1, y, P.cobble[3]!); }
}
export const campfire: Painter = (c) => {
  const { b, P, f, v } = c; b.shadow(14, 21, 11, 3.5, 0.42);
  // scorched ground
  for (let y = 15; y < 22; y++) for (let x = 3; x < 22; x++) { const d = ((x - 12) / 9.5) ** 2 + ((y - 18.5) / 3.6) ** 2; if (d < 1 && (d < 0.55 || (x + y) % 2 === 0)) b.set(x, y, d < 0.35 ? P.mud[0]! : P.mud[1]!); }
  stoneRing(c, 12, 18.5, 9, 3.6, 9);
  logAt(b, 6, 19, 14, 15, P); logAt(b, 18, 19, 10, 15, P); logAt(b, 8, 16, 17, 18, P);
  // ember bed
  for (let i = 0; i < 6; i++) { const x = 8 + i * 1.5 + (f ? 1 : 0); b.set(Math.round(x), 17 + (i % 2), (i + f) % 2 ? P.ember[4]! : P.ember[3]!); }
  flame(b, 12, 16, 12 + (f ? 1 : 0), f, v, P.fire, 0.38); b.set(12, 8, P.fire[4]!); b.set(12, 9, P.fire[4]!); b.set(11, 10, P.fire[4]!);
  if (f) { b.set(7, 6, P.ember[4]!); b.set(16, 4, P.ember[3]!); } else { b.set(15, 6, P.ember[4]!); b.set(8, 3, P.ember[3]!); }
};
export const cookfire: Painter = (c) => {
  const { b, P, f, v } = c; b.shadow(14, 21, 10, 3, 0.42); const I = P.iron;
  for (let y = 16; y < 22; y++) for (let x = 5; x < 20; x++) { const d = ((x - 12) / 7.5) ** 2 + ((y - 19) / 3) ** 2; if (d < 1) b.set(x, y, d < 0.4 ? P.mud[0]! : P.mud[1]!); }
  stoneRing(c, 12, 19, 7, 2.7, 7); logAt(b, 8, 20, 15, 18, P); logAt(b, 16, 20, 9, 18, P);
  // forked posts either side, a spit bar across the top and the pot hung from a short chain (reads as a cook-spit, not a hat)
  const Wd = P.wood; for (const [px, lit] of [[4, true], [20, false]] as [number, boolean][]) { for (let y = 9; y < 22; y++) { b.set(px, y, lit ? Wd[4]! : Wd[3]!); b.set(px + 1, y, lit ? Wd[3]! : Wd[1]!); } b.set(px - 1, 8, Wd[4]!); b.set(px + 2, 8, Wd[2]!); b.set(px, 8, Wd[4]!); b.set(px + 1, 8, Wd[2]!); b.set(px, 21, Wd[0]!); b.set(px + 1, 21, Wd[0]!); }
  b.hline(3, 9, 19, Wd[3]!); b.hline(3, 10, 19, Wd[1]!); b.hline(3, 8, 19, Wd[4]!); b.set(22, 9, Wd[2]!);
  for (let y = 11; y < 14; y++) b.set(12, y, y % 2 ? I[4]! : I[2]!);
  ball(b, 12, 15, 5.4, 3.6, I, { hard: true }); b.hline(7, 12, 11, I[4]!); b.hline(8, 13, 9, v % 2 ? P.moss[3]! : P.ember[3]!); b.set(9, 13, v % 2 ? P.moss[4]! : P.ember[4]!); b.set(14, 13, v % 2 ? P.moss[2]! : P.ember[2]!); if (f) b.set(12, 12, P.fire[4]!);
  b.set(6, 14, I[4]!); b.set(17, 16, I[0]!); b.hline(8, 18, 9, I[0]!);
  flame(b, 12, 20, 5 + (f ? 1 : 0), f, v, P.fire, 0.4); b.set(12, 17, P.fire[4]!); b.set(11, 18, P.fire[4]!);
};
export { fadeTop, rc, mossClump, stoneRect };
