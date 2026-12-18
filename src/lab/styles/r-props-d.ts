/** R props, part D: interior furnishings (fireplace, table, chair, shelf, bed, rug, counter, hanging lamp, workbench, weapon rack, cauldron). */
import { ball, h2, bayer, SHADOW, mixC, C } from "./d-kit.ts";
import { type Painter, cylV, planksV, planksH, woodBox, stoneRect, mossClump, flame, fadeTop, item, contact } from "./r-props-kit.ts";

export const fireplace: Painter = (c) => {
  const { b, P, f, v, cfg } = c; const S = P.cobble, F = P.fire, E = P.ember, Wd = P.wood;
  // chimney breast rising to the ceiling
  stoneRect(b, 6, 0, 36, 28, S, 4, c.wx, P.moss, 5); for (let y = 0; y < 28; y++) { b.set(6, y, S[4]!); b.set(41, y, S[0]!); }
  for (let y = 0; y < 26; y++) for (let x = 18; x < 30; x++) if (bayer(x, y) < (y / 26) * 0.5) b.blend(x, y, P.iron[0]!, 0.35 * (y / 26)); // soot above the opening
  // side pillars of the hearth surround
  for (const px of [3, 37]) { stoneRect(b, px, 26, 8, 42, S, px + 5, c.wx * 0.6, P.moss, 5); b.vline(px, 26, 42, S[4]!); b.vline(px + 7, 26, 42, S[0]!); }
  // firebox: sooty back wall, brick courses
  for (let y = 30; y < 64; y++) for (let x = 11; x < 37; x++) { const t = (y - 30) / 33; let col = t < 0.5 ? P.iron[0]! : mixC(P.iron[0]!, E[0]!, 0.4 + (t - 0.5)); if ((y - 30) % 6 === 5 && (x + ((y - 30) / 6 | 0) * 3) % 9 !== 0) col = mixC(col, S[0]!, 0.6); b.set(x, y, col); }
  for (let y = 30; y < 64; y++) { b.set(11, y, S[1]!); b.set(36, y, S[0]!); }
  // arched lintel
  for (let x = 9; x < 39; x++) { b.set(x, 27, S[4]!); b.set(x, 28, S[3]!); b.set(x, 29, x < 12 || x > 34 ? S[2]! : S[0]!); }
  // mantel shelf (timber) with a few things on it
  b.rect(1, 22, 46, 5, Wd[3]!); b.hline(1, 22, 46, Wd[4]!); b.hline(1, 26, 46, Wd[0]!); b.hline(1, 25, 46, Wd[1]!); for (let x = 3; x < 45; x += 7) b.set(x, 23 + (x % 2), Wd[2]!); b.vline(1, 22, 5, Wd[4]!); b.vline(46, 22, 5, Wd[1]!);
  item(b, "candlestick", 6, 16, P, c.pal); item(b, "candlestick", 38, 16, P, c.pal); b.set(7, 15, F[4]!); if (f) b.set(7, 14, F[3]!); b.set(39, 15, F[4]!); if (!f) b.set(39, 14, F[3]!);
  if (v % 2) item(b, "pitcher", 20, 17, P, c.pal); else { item(b, "jar", 18, 17, P, c.pal); item(b, "jar", 24, 18, P, c.pal); }
  // iron firedogs, stacked logs, flames, embers
  for (const ax of [14, 31]) { b.rect(ax, 52, 2, 12, P.iron[2]!); b.vline(ax, 52, 12, P.iron[3]!); b.set(ax, 51, P.iron[4]!); b.set(ax + 1, 51, P.iron[3]!); b.hline(ax - 1, 63, 4, P.iron[0]!); b.set(ax - 1, 52, P.iron[3]!); }
  b.hline(16, 57, 15, P.iron[2]!); b.hline(16, 58, 15, P.iron[0]!);
  for (let x = 12; x < 36; x++) { const k = h2(x, f, 3); b.set(x, 63, k > 0.5 ? E[3]! : E[2]!); if (k > 0.8) b.set(x, 62, E[4]!); }
  const log = (x0: number, y0: number, x1: number, y1: number, r: number): void => { for (let t = 0; t <= 1.0001; t += 0.04) { const x = x0 + (x1 - x0) * t, y = y0 + (y1 - y0) * t; for (let k = -r; k <= r; k++) { const yy = Math.round(y + k); const i = k < -r * 0.4 ? 3 : k > r * 0.4 ? 0 : 2; b.set(Math.round(x), yy, P.bark[i]!); } } b.set(x1, y1, Wd[4]!); b.set(x1 - 1, y1, Wd[3]!); b.set(x1, y1 - 1, Wd[3]!); b.set(x1, y1 + 1, Wd[2]!); };
  log(15, 62, 33, 60, 1.6); log(17, 58, 31, 59, 1.6); log(20, 56, 28, 61, 1.2);
  flame(b, 21, 57, 18 + f, f, 1, F, 0.38); flame(b, 27, 57, 14 + (1 - f), 1 - f, 2, F, 0.4); flame(b, 16, 58, 9, f, 3, F, 0.42); flame(b, 31, 58, 8, 1 - f, 4, F, 0.42);
  for (let k = 0; k < 4; k++) b.set(21 + (k & 1) - f, 56 - 4 - k * 2, F[4]!); b.set(27, 47 + f, F[4]!); b.set(26, 50, F[4]!);
  b.set(f ? 24 : 18, 40, E[4]!); b.set(f ? 29 : 33, 44, E[3]!);
  if (v === 1) { b.hline(2, 33, 12, P.iron[3]!); b.vline(13, 33, 5, P.iron[2]!); b.vline(2, 33, 25, P.iron[1]!); b.line(13, 38, 24, 47, P.iron[2]!); ball(b, 24, 51, 5, 4, P.iron, { hard: true }); b.hline(20, 48, 9, P.iron[4]!); b.hline(21, 49, 7, P.moss[3]!); }
  if (v === 2) { b.hline(11, 46, 26, P.iron[3]!); b.hline(11, 47, 26, P.iron[1]!); item(b, "ham", 18, 47, P, c.pal); item(b, "ham", 28, 47, P, c.pal); }
  // hearthstone apron + the glow lipped onto it
  b.rect(1, 64, 46, 5, S[3]!); b.hline(1, 64, 46, S[4]!); b.hline(1, 68, 46, S[0]!); b.rect(1, 69, 46, 3, S[1]!); b.hline(1, 71, 46, S[0]!); for (let x = 5; x < 46; x += 9 + (x % 3)) { b.vline(x, 64, 5, S[1]!); b.vline(x, 69, 3, S[0]!); }
  for (let x = 12; x < 36; x += 2) b.set(x, 65 + (x & 1), mixC(S[3]!, C(cfg.mood.glowWarm), 0.5));
  // poker and tongs against the right pillar
  b.vline(40, 44, 22, P.iron[3]!); b.vline(41, 44, 22, P.iron[1]!); b.set(40, 43, P.iron[4]!); b.vline(43, 48, 18, P.iron[2]!); b.set(43, 47, P.iron[3]!);
  b.shadow(30, 70, 20, 2, 0.25);
};

export const table: Painter = (c) => {
  const { b, P, v, pal } = c; const Wd = P.wood; contact(b, 24, 21, 20, 2.6, 0.4);
  for (const lx of [5, 39]) { b.rect(lx, 14, 4, 8, Wd[2]!); b.vline(lx, 14, 8, Wd[3]!); b.vline(lx + 3, 14, 8, Wd[0]!); b.hline(lx - 1, 21, 6, Wd[0]!); b.set(lx + 1, 17, Wd[1]!); }
  b.rect(8, 18, 33, 1, Wd[1]!); // stretcher
  planksH(b, 1, 4, 46, 10, Wd.map((x, i) => (i < 4 ? Wd[Math.min(4, i + 1)]! : x)), 12 + v, 3);
  b.hline(1, 4, 46, Wd[4]!); b.rect(1, 14, 46, 3, Wd[2]!); b.hline(1, 14, 46, Wd[3]!); b.hline(1, 16, 46, Wd[0]!); b.vline(1, 14, 3, Wd[4]!); b.vline(46, 14, 3, Wd[1]!);
  for (const nx of [4, 43]) b.set(nx, 15, P.iron[3]!);
  if (v === 0) { item(b, "tankard", 8, 3, P, pal); item(b, "tankard", 36, 4, P, pal); b.rect(18, 6, 10, 2, Wd[2]!); b.hline(18, 5, 10, Wd[4]!); item(b, "loaf", 20, 3, P, pal); item(b, "cheese", 28, 4, P, pal); }
  else if (v === 1) { item(b, "pitcher", 8, 1, P, pal); for (const bx of [22, 31]) { b.hline(bx, 6, 6, P.clay[3]!); b.hline(bx + 1, 7, 4, P.clay[1]!); b.hline(bx + 1, 5, 4, P.thatch[3]!); b.set(bx + 2, 4, P.thatch[4]!); } item(b, "tankard", 39, 3, P, pal); }
  else if (v === 2) { b.rect(10, 5, 14, 7, pal.LINEN[3]!); b.hline(10, 5, 14, pal.LINEN[4]!); b.hline(10, 11, 14, pal.LINEN[1]!); b.line(12, 7, 20, 7, P.leather[3]!); b.line(12, 9, 22, 9, P.leather[2]!); b.set(15, 8, P.bloomRed[3]!); item(b, "candlestick", 30, 1, P, pal); b.set(31, 0 + 1, P.fire[4]!); b.set(31, 0, P.fire[3]!); b.rect(37, 6, 4, 4, P.iron[2]!); b.hline(37, 6, 4, P.iron[4]!); b.line(41, 4, 44, 1, pal.LINEN[4]!); }
  else { const cl = pal.CLOTH[1]!; b.rect(4, 5, 40, 7, cl[2]!); b.hline(4, 5, 40, cl[3]!); b.hline(4, 11, 40, cl[1]!); for (let x = 4; x < 44; x += 4) { b.set(x, 8, P.brass[3]!); } for (let x = 4; x < 44; x += 2) b.set(x, 12, cl[0]!); for (const px of [10, 24, 34]) { b.rect(px, 6, 5, 3, P.steel[3]!); b.hline(px, 6, 5, P.steel[4]!); b.hline(px + 1, 9, 3, P.steel[1]!); } item(b, "apple", 18, 2, P, pal); item(b, "pear", 29, 3, P, pal); }
};

export const chair: Painter = (c) => {
  const { b, P, v, pal } = c; const Wd = P.wood; contact(b, 12, 21, 8, 2.4, 0.38);
  if (v === 2) { // three-legged stool: round lit seat with a thick rim, splayed legs, a stretcher ring
    for (const [x0, x1, lit] of [[7, 5, true], [17, 19, false], [12, 12, true]] as [number, number, boolean][]) { b.line(x0, 16, x1, 22, lit ? Wd[3]! : Wd[1]!); b.line(x0 + 1, 16, x1 + 1, 22, lit ? Wd[2]! : Wd[0]!); b.set(x1, 22, Wd[0]!); }
    b.hline(7, 19, 11, Wd[1]!);
    for (let y = 9; y <= 17; y++) for (let x = 3; x <= 21; x++) { const dx = (x - 12) / 9, dyT = (y - 12) / 3.4, dyB = (y - 14.5) / 3.4; const top = dx * dx + dyT * dyT <= 1, side = dx * dx + dyB * dyB <= 1 && y > 12; if (!top && !side) continue; b.set(x, y, top ? ((dx + dyT < -0.35) ? Wd[4]! : (dx * dx + dyT * dyT > 0.7 ? Wd[3]! : Wd[3]!)) : (x < 9 ? Wd[2]! : x > 16 ? Wd[0]! : Wd[1]!)); }
    for (let a = 0; a < 20; a++) { const t = a / 20 * 6.283; b.set(12 + Math.round(Math.cos(t) * 4.5), 12 + Math.round(Math.sin(t) * 1.6), Wd[2]!); } b.set(10, 11, Wd[4]!); b.set(14, 13, Wd[1]!); return;
  }
  const back = true;
  for (const lx of [6, 16]) { b.rect(lx, 17, 2, 5, Wd[2]!); b.vline(lx, 17, 5, Wd[3]!); b.hline(lx - 1, 21, 4, Wd[0]!); }
  if (back) {
    for (const px of [6, 16]) { b.rect(px, v === 3 ? 1 : 3, 2, v === 3 ? 13 : 11, Wd[2]!); b.vline(px, v === 3 ? 1 : 3, v === 3 ? 13 : 11, Wd[3]!); b.vline(px + 1, 4, 10, Wd[1]!); b.set(px, v === 3 ? 0 : 2, Wd[4]!); b.set(px + 1, v === 3 ? 0 : 2, Wd[3]!); }
    if (v === 3) { b.rect(7, 2, 10, 6, Wd[3]!); b.hline(7, 2, 10, Wd[4]!); b.hline(7, 7, 10, Wd[0]!); b.vline(7, 2, 6, Wd[4]!); b.set(11, 4, Wd[1]!); b.set(12, 4, Wd[1]!); b.set(11, 5, Wd[1]!); b.set(12, 5, Wd[1]!); b.hline(10, 3, 4, Wd[2]!); }
    else { b.rect(8, 4, 8, 2, Wd[3]!); b.hline(8, 4, 8, Wd[4]!); b.hline(8, 5, 8, Wd[1]!); b.rect(8, 8, 8, 2, Wd[2]!); b.hline(8, 9, 8, Wd[0]!); }
  }
  // seat: lit top, front rail
  b.rect(4, 12, 16, 5, v === 1 ? pal.CLOTH[5]![2]! : Wd[3]!); b.hline(4, 12, 16, v === 1 ? pal.CLOTH[5]![4]! : Wd[4]!); b.vline(4, 12, 5, v === 1 ? pal.CLOTH[5]![3]! : Wd[4]!); if (v === 1) { b.hline(5, 13, 14, pal.CLOTH[5]![3]!); b.hline(4, 16, 16, pal.CLOTH[5]![1]!); b.set(12, 14, P.brass[3]!); } else for (let x = 6; x < 19; x += 4) b.set(x, 14, Wd[2]!);
  b.rect(3, 17, 18, 2, Wd[2]!); b.hline(3, 17, 18, Wd[3]!); b.hline(3, 18, 18, Wd[0]!); b.vline(20, 12, 7, Wd[1]!);
};

export const shelf: Painter = (c) => {
  const { b, P, v, pal } = c; const Wd = P.wood; contact(b, 24, 70, 22, 2, 0.3);
  planksV(b, 5, 5, 38, 62, P.weathered.map((x, i) => (i < 4 ? P.weathered[Math.max(0, i - 1)]! : x)), 6 + v, 5); // back panel
  for (let y = 6; y < 66; y++) { for (let x = 6; x < 42; x++) if (bayer(x, y) < 0.18 && x > 36) b.blend(x, y, SHADOW, 0.3); }
  for (const px of [2, 42]) { planksV(b, px, 2, 4, 66, Wd, px, 2); b.vline(px + 3, 2, 66, Wd[0]!); }
  b.rect(1, 1, 46, 4, Wd[3]!); b.hline(1, 1, 46, Wd[4]!); b.hline(1, 4, 46, Wd[0]!);
  const rows = [20, 38, 56]; rows.forEach((sy) => { b.rect(1, sy, 46, 3, Wd[3]!); b.hline(1, sy, 46, Wd[4]!); b.hline(1, sy + 2, 46, Wd[0]!); for (let x = 6; x < 42; x++) if (bayer(x, sy + 3) < 0.45) b.blend(x, sy + 3, SHADOW, 0.35); });
  b.rect(1, 66, 46, 4, Wd[2]!); b.hline(1, 66, 46, Wd[3]!); b.hline(1, 69, 46, Wd[0]!);
  const place = (list: [string, number][], sy: number, wmap: Record<string, number>, hmap: Record<string, number>): void => { let x = 7; list.forEach(([k, g], i) => { const w = wmap[k] ?? 5; if (x + w > 41) return; item(b, k, x, sy - (hmap[k] ?? 5) + (k === "tankard" ? 0 : 0), P, pal, g + i); x += w + 1 + (h2(i, sy, v) > 0.6 ? 1 : 0); }); };
  const W: Record<string, number> = { jar: 4, bottle: 3, potion: 3, book: 3, scroll: 6, pot: 7, loaf: 6, round: 6, cheese: 7, pitcher: 5, sack: 8, hammer: 6, tongs: 5, candle: 2, tankard: 5, bolt: 6, egg: 2, apple: 4, coin: 3, candlestick: 3 };
  const H: Record<string, number> = { jar: 5, bottle: 5, potion: 4, book: 6, scroll: 3, pot: 5, loaf: 4, round: 5, cheese: 5, pitcher: 5, hammer: 5, tongs: 6, candle: 4, tankard: 6, bolt: 5, egg: 2, apple: 4, coin: 2, candlestick: 7 };
  const sets: [string, number][][][] = [
    [[["jar", 0], ["bottle", 0], ["jar", 1], ["potion", 0], ["bottle", 1], ["jar", 0], ["potion", 1], ["bottle", 0]], [["scroll", 0], ["potion", 1], ["jar", 0], ["bottle", 1], ["jar", 1], ["potion", 0], ["bottle", 0]], [["pot", 0], ["jar", 0], ["candlestick", 0], ["jar", 1], ["pot", 0], ["bottle", 1]]],
    [[["book", 0], ["book", 1], ["book", 2], ["book", 3], ["book", 4], ["book", 5], ["book", 0], ["book", 2], ["book", 1], ["book", 4], ["book", 3]], [["book", 3], ["book", 5], ["scroll", 0], ["book", 1], ["book", 0], ["book", 4], ["book", 2], ["book", 5], ["book", 3]], [["candlestick", 0], ["book", 1], ["book", 2], ["scroll", 0], ["book", 4], ["book", 0]]],
    [[["loaf", 0], ["round", 0], ["loaf", 0], ["round", 0], ["loaf", 0], ["round", 0]], [["cheese", 0], ["cheese", 0], ["pitcher", 0], ["jar", 0], ["jar", 1], ["pitcher", 0]], [["apple", 0], ["apple", 0], ["pot", 0], ["pot", 0], ["jar", 0], ["jar", 1], ["apple", 0]]],
    [[["hammer", 0], ["tongs", 0], ["hammer", 0], ["pot", 0], ["tongs", 0], ["hammer", 0]], [["pot", 0], ["candle", 0], ["tankard", 0], ["pot", 0], ["candle", 0], ["tankard", 0], ["bolt", 2]], [["bolt", 1], ["bolt", 3], ["pot", 0], ["bolt", 4], ["tankard", 0], ["pot", 0]]],
  ];
  const s = sets[v % 4]!; s.forEach((row, i) => place(row, rows[i]! , W, H));
  // sacks / hams / rope hanging for flavour
  if (v === 2) { for (const hx of [9, 24, 36]) { b.vline(hx + 2, 6, 4, P.thatch[1]!); item(b, "ham", hx, 10, P, pal); } }
  if (v === 0) { for (const hx of [8, 18, 30, 38]) { b.vline(hx + 1, 6, 3 + (hx & 3), P.thatch[1]!); item(b, "herb", hx, 9 + (hx & 3), P, pal); } }
  if (v === 3) { b.line(8, 8, 18, 14, P.thatch[3]!); b.line(18, 14, 28, 8, P.thatch[3]!); b.line(28, 8, 38, 14, P.thatch[2]!); for (const lx of [12, 34]) { b.rect(lx, 6, 4, 6, P.iron[1]!); b.set(lx + 1, 8, P.fire[3]!); b.set(lx + 1, 9, P.fire[3]!); b.hline(lx, 6, 4, P.iron[3]!); } }
  if (v === 1) { b.hline(7, 14, 7, P.brass[3]!); b.rect(31, 9, 8, 10, P.bone[3]!); ball(b, 35, 12, 3.5, 3.3, P.bone, { hard: true }); b.set(34, 12, P.iron[0]!); b.set(36, 12, P.iron[0]!); b.hline(34, 15, 3, P.bone[1]!); }
  if (c.wx > 0.5) { for (let k = 0; k < 3; k++) b.set(8 + k * 12, 5, mixC(P.weathered[3]!, P.thatch[3]!, 0.5)); }
};

export const bed: Painter = (c) => {
  const { b, P, v, pal } = c; const Wd = P.wood; contact(b, 24, 45, 22, 2.8, 0.4);
  const bl = pal.CLOTH[[0, 5, 2, 4][v % 4]!]!;
  // legs and near rail
  for (const lx of [4, 40]) { b.rect(lx, 40, 4, 6, Wd[2]!); b.vline(lx, 40, 6, Wd[3]!); b.hline(lx - 1, 45, 6, Wd[0]!); }
  // frame: far headboard (tall, carved) and low footboard
  b.rect(2, 13, 6, 28, Wd[2]!); planksV(b, 2, 13, 6, 28, Wd, 3 + v, 3); b.hline(1, 12, 8, Wd[4]!); b.hline(2, 13, 6, Wd[3]!); for (let k = 0; k < 3; k++) { b.set(3 + k * 2, 11 + (k & 1), Wd[3]!); } b.vline(7, 13, 28, Wd[0]!); b.set(4, 19, Wd[4]!); b.hline(3, 24, 4, Wd[1]!);
  b.rect(40, 26, 6, 16, Wd[2]!); planksV(b, 40, 26, 6, 16, Wd, 8 + v, 3); b.hline(39, 25, 8, Wd[4]!); b.vline(45, 26, 16, Wd[0]!);
  b.rect(8, 33, 33, 8, Wd[3]!); b.hline(8, 33, 33, Wd[4]!); b.hline(8, 40, 33, Wd[0]!); for (let x = 10; x < 40; x += 6) b.set(x, 36, Wd[2]!);
  // mattress plane + pillow
  b.rect(8, 23, 33, 11, pal.LINEN[3]!); b.hline(8, 23, 33, pal.LINEN[4]!);
  { const LN = pal.LINEN; // plump pillow: corners cut, lit dome top-left, shaded underside, a crease and a head-dent
    for (let y = 24; y <= 32; y++) for (let x = 9; x <= 20; x++) { const cut = (y === 24 || y === 32) && (x < 11 || x > 18); const cut2 = (y === 25 || y === 31) && (x === 9 || x === 20); if (cut || cut2) continue; const d = (x - 14.5) / 6 + (y - 28) / 4.6 * 0.9; b.set(x, y, d < -0.55 ? LN[4]! : d < 0.2 ? LN[3]! : d < 0.62 ? LN[2]! : LN[1]!); }
    b.hline(11, 24, 8, LN[4]!); for (let i = 0; i < 6; i++) b.set(11 + i, 26 + (i >> 1), LN[2]!); b.hline(12, 28, 4, LN[1]!); b.hline(12, 29, 3, LN[3]!); b.set(10, 25, LN[4]!); b.vline(20, 26, 5, LN[1]!); b.hline(11, 32, 8, LN[0]!); }
  // blanket, folded back at the top edge, falling over the near rail
  b.rect(21, 25, 20, 11, bl[2]!); b.rect(21, 25, 20, 2, pal.LINEN[3]!); b.hline(21, 24, 20, pal.LINEN[4]!); b.hline(21, 27, 20, bl[3]!); b.vline(21, 27, 9, bl[3]!); b.vline(40, 27, 9, bl[1]!);
  for (let x = 23; x < 40; x += 3) { b.vline(x, 29, 5, bl[1]!); b.set(x - 1, 30 + (x & 1), bl[3]!); }
  for (let x = 21; x < 41; x++) { const d = 1 + (x % 4 < 2 ? 1 : 0); for (let y = 36; y < 36 + 3 + d; y++) b.set(x, y, y === 38 + d ? bl[0]! : y > 37 ? bl[1]! : bl[2]!); }
  if (v % 2 === 0) { for (let x = 22; x < 40; x += 2) { b.set(x, 33, P.brass[3]!); } } else { for (let x = 22; x < 40; x += 4) { b.rect(x, 28, 2, 7, bl[3]!); } }
  if (v === 3) { b.rect(23, 29, 6, 5, pal.CLOTH[1]![2]!); b.hline(23, 29, 6, pal.CLOTH[1]![3]!); } // folded quilt patch
  // shaded gap under the bed
  for (let x = 9; x < 40; x++) if (bayer(x, 41) < 0.7) b.blend(x, 41, SHADOW, 0.35);
};

export const rug: Painter = (c) => {
  const { b, P, v, pal } = c; const W = 48, H = 48;
  const bases = [pal.CLOTH[5]!, pal.CLOTH[0]!, pal.CLOTH[2]!, pal.CLOTH[3]!]; const A = bases[v % 4]!; const B = [P.brass, pal.LINEN, P.thatch, pal.CLOTH[5]!][v % 4]!; const Bd = [pal.CLOTH[0]!, pal.CLOTH[3]!, pal.CLOTH[4]!, P.bark][v % 4]!;
  const x0 = 3, x1 = 44, y0 = 5, y1 = 42;
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const cx = (x - x0) / (x1 - x0), cy = (y - y0) / (y1 - y0); const corner = (x === x0 || x === x1) && (y === y0 || y === y1); if (corner) continue;
    const e = Math.min(x - x0, x1 - x, y - y0, y1 - y); let col: number;
    if (e === 0) col = Bd[1]!; else if (e < 3) col = A[3]!; else if (e === 3) col = Bd[2]!; else if (e < 6) { const k = (x + y) % 4; col = v % 2 ? (k < 2 ? B[3]! : A[2]!) : (k === 0 ? B[3]! : A[2]!); if (e === 4 && (x + y) % 2 === 0) col = Bd[2]!; } else if (e === 6) col = Bd[2]!; else col = A[2]!;
    if (e >= 7) {
      const dx = Math.abs(cx - 0.5) * 2, dy = Math.abs(cy - 0.5) * 2;
      if (v === 0) { const d = dx * 0.9 + dy * 0.8; if (d < 0.5 && d > 0.38) col = B[3]!; else if (d <= 0.38 && d > 0.2) col = Bd[2]!; else if (d <= 0.2) col = B[4]!; else if ((x + y) % 9 === 0) col = A[3]!; }
      else if (v === 1) { const s = Math.floor((y - y0) / 5); col = s % 2 ? A[1]! : A[2]!; if (s % 3 === 1 && (x & 1)) col = B[3]!; }
      else if (v === 2) { const r = Math.hypot(dx * 1.1, dy); if (Math.abs(r - 0.55) < 0.07) col = B[3]!; else if (Math.abs(r - 0.35) < 0.06) col = Bd[2]!; else if (r < 0.14) col = B[4]!; else if (Math.abs(((Math.atan2(dy, dx) * 6 + r * 10) % 2)) < 0.4 && r < 0.75 && r > 0.4) col = A[3]!; }
      else { const k = ((x >> 2) + (y >> 2)) & 1; col = k ? A[3]! : A[1]!; if (Math.abs(dx) < 0.18 && Math.abs(dy) < 0.3) col = B[3]!; }
    }
    if ((x * 7 + y * 13) % 17 === 0 && e > 6) col = A[3]!; // woven slubs
    if (y === y0 + 1 || x === x0 + 1) col = e < 3 ? A[4]! : col;
    b.set(x, y, col);
  }
  for (let x = x0 + 1; x < x1; x += 2) { b.set(x, y0 - 1, B[2]!); b.set(x, y1 + 1, B[1]!); if (x % 4 === 1) { b.set(x, y0 - 2, B[3]!); b.set(x, y1 + 2, B[1]!); } }
  void W; void H;
};

export const counter: Painter = (c) => {
  const { b, P, v, pal } = c; const Wd = P.wood; contact(b, 36, 46, 33, 2.6, 0.4);
  woodBox(b, 1, 20, 70, 26, 8, Wd, 4 + v);
  // framed panels on the front
  for (let x = 4; x < 68; x += 21) { b.rect(x, 31, 18, 12, Wd[1]!); b.hline(x, 31, 18, Wd[0]!); b.vline(x, 31, 12, Wd[0]!); b.hline(x, 42, 18, Wd[3]!); b.vline(x + 17, 32, 11, Wd[3]!); b.rect(x + 3, 34, 12, 6, Wd[2]!); b.hline(x + 3, 34, 12, Wd[1]!); b.set(x + 8, 37, P.brass[3]!); b.set(x + 9, 37, P.brass[4]!); }
  b.hline(1, 28, 70, P.brass[2]!); b.hline(1, 29, 70, P.brass[0]!); b.hline(1, 20, 70, Wd[4]!);
  // till (brass cash drawer)
  b.rect(5, 8, 16, 11, P.brass[2]!); b.hline(5, 8, 16, P.brass[4]!); b.vline(5, 8, 11, P.brass[3]!); b.vline(20, 8, 11, P.brass[0]!); b.hline(5, 18, 16, P.brass[0]!); b.rect(7, 10, 12, 3, P.brass[1]!); for (let i = 0; i < 5; i++) b.set(8 + i * 2, 11, P.brass[4]!); b.rect(7, 14, 12, 3, P.brass[3]!); b.set(12, 15, P.brass[0]!); b.hline(6, 7, 14, P.brass[3]!); b.set(21, 12, P.iron[3]!); b.set(22, 11, P.iron[4]!); b.set(22, 10, P.iron[4]!); b.set(9, 14, P.brass[4]!);
  // balance scales
  b.vline(35, 7, 12, P.brass[3]!); b.set(35, 6, P.brass[4]!); b.hline(27, 8, 17, P.brass[3]!); b.hline(27, 9, 17, P.brass[1]!); b.hline(30, 18, 11, P.brass[1]!);
  for (const px of [28, 42]) { b.line(px, 9, px - 2, 14, P.brass[1]!); b.line(px, 9, px + 2, 14, P.brass[1]!); b.hline(px - 3, 15, 7, P.brass[3]!); b.hline(px - 2, 16, 5, P.brass[1]!); }
  item(b, "coin", 26, 13, P, pal); item(b, "coin", 41, 13, P, pal); b.set(42, 12, P.steel[4]!);
  // coin stacks
  for (let s = 0; s < 3; s++) { const sx = 49 + s * 5; for (let k = 0; k < 2 + s + (v & 1); k++) { b.hline(sx, 18 - k * 2, 4, k % 2 ? (s === 1 ? P.steel[3]! : P.brass[3]!) : (s === 1 ? P.steel[4]! : P.brass[4]!)); b.hline(sx, 19 - k * 2, 4, s === 1 ? P.steel[1]! : P.brass[1]!); } }
  // ledger and quill
  b.rect(63, 11, 7, 8, P.leather[2]!); b.hline(63, 11, 7, P.leather[4]!); b.rect(64, 12, 5, 6, pal.LINEN[3]!); b.vline(66, 12, 6, pal.LINEN[1]!); b.hline(64, 14, 5, pal.LINEN[1]!); b.line(62, 20, 68, 8, pal.LINEN[4]!); b.set(68, 7, P.bloomBlue[3]!); b.set(62, 20, P.iron[1]!);
  if (v === 2) { item(b, "bolt", 44, 14, P, pal, 1); }
};

export const hanging_lamp: Painter = (c) => {
  const { b, P, f, v, cfg } = c; const I = P.iron; const g = C(cfg.mood.glowWarm); const fl = f && v % 2 === 0 ? 0 : 1;
  for (let y = 0; y < 31; y++) { const x = 12 + (y % 4 < 2 ? 0 : 1) * 0; if (y % 4 === 0) { b.set(11, y, I[3]!); b.set(12, y, I[4]!); b.set(13, y, I[2]!); b.set(11, y + 1, I[2]!); b.set(13, y + 1, I[1]!); } else if (y % 4 === 2) { b.set(12, y, I[3]!); b.set(12, y + 1, I[1]!); } void x; }
  b.rect(10, 28, 5, 3, I[2]!); b.hline(10, 28, 5, I[4]!);
  // cap and cage
  b.hline(8, 31, 9, I[3]!); b.hline(7, 32, 11, I[2]!); b.hline(8, 33, 9, I[1]!); b.set(7, 32, I[4]!);
  b.rect(8, 34, 9, 15, I[1]!); b.rect(9, 35, 7, 13, P.fire[3]!); b.rect(10, 36, 5, 11, mixC(P.fire[4]!, g, 0.3)); b.rect(10, 38, 5, 7, P.fire[4]!); if (fl) { b.rect(11, 39, 3, 5, P.fire[4]!); b.vline(12, 38, 6, P.fire[4]!); } else { b.vline(12, 40, 3, P.fire[4]!); b.vline(10, 36, 11, P.fire[3]!); }
  b.vline(8, 34, 15, I[3]!); b.vline(16, 34, 15, I[0]!); b.hline(9, 41, 7, I[1]!); b.set(9, 35, I[2]!); b.set(15, 35, I[0]!); b.set(9, 47, I[2]!); b.set(15, 47, I[0]!); b.vline(9, 36, 11, P.fire[2]!); b.vline(15, 36, 11, P.fire[2]!);
  b.hline(8, 49, 9, I[2]!); b.hline(9, 50, 7, I[1]!); b.rect(11, 51, 3, 2, I[2]!); b.set(12, 53, P.brass[4]!); b.set(12, 54, P.brass[3]!); b.set(12, 55, P.brass[2]!); b.set(11, 52, P.brass[3]!);
  fadeTop(b, 10, 15, 0, 7);
};

export const workbench: Painter = (c) => {
  const { b, P, v, pal } = c; const Wd = P.wood; contact(b, 24, 45, 22, 2.6, 0.4);
  // pegboard of hung tools
  planksV(b, 3, 3, 42, 22, P.weathered.map((x, i) => (i < 4 ? P.weathered[Math.max(0, i - 1)]! : x)), 3 + v, 6); b.hline(3, 3, 42, Wd[3]!);
  for (let y = 25; y > 22; y--) for (let x = 4; x < 44; x++) if (bayer(x, y) < 0.35) b.blend(x, y, SHADOW, 0.3);
  const I = P.iron, S = P.steel;
  b.line(8, 5, 8, 14, Wd[3]!); b.rect(6, 4, 5, 3, I[3]!); b.hline(6, 4, 5, I[4]!); b.hline(6, 6, 5, I[1]!); // hammer
  b.line(15, 5, 18, 16, I[3]!); b.line(16, 5, 19, 16, I[1]!); b.set(14, 4, I[4]!); b.set(18, 17, I[2]!); b.set(19, 17, I[1]!); // tongs
  b.rect(24, 6, 11, 4, S[3]!); b.hline(24, 6, 11, S[4]!); b.hline(24, 9, 11, S[1]!); for (let x = 24; x < 35; x += 2) b.set(x, 10, S[2]!); b.rect(35, 6, 4, 3, Wd[3]!); b.set(36, 6, Wd[4]!); // saw
  for (let k = 0; k < 4; k++) { b.vline(40 + k, 5, 7 - k % 2, S[2 + (k & 1)]!); b.set(40 + k, 12 - k % 2, Wd[2]!); b.vline(40 + k, 13 - k % 2, 4, Wd[3 - (k & 1)]!); } // chisels
  b.set(5, 5, I[4]!); b.set(21, 5, I[4]!); b.set(33, 4, I[4]!);
  // bench top (lit) + apron + legs
  for (const lx of [4, 41]) { b.rect(lx, 38, 4, 8, Wd[2]!); b.vline(lx, 38, 8, Wd[3]!); b.vline(lx + 3, 38, 8, Wd[0]!); b.hline(lx - 1, 45, 6, Wd[0]!); }
  b.rect(8, 42, 33, 2, Wd[1]!);
  planksH(b, 1, 26, 46, 8, Wd.map((x, i) => (i < 4 ? Wd[Math.min(4, i + 1)]! : x)), 17 + v, 3); b.hline(1, 26, 46, Wd[4]!);
  b.rect(1, 34, 46, 4, Wd[2]!); b.hline(1, 34, 46, Wd[3]!); b.hline(1, 37, 46, Wd[0]!); b.vline(1, 34, 4, Wd[4]!); b.vline(46, 34, 4, Wd[1]!);
  // vice at the left corner
  b.rect(3, 22, 11, 8, I[2]!); b.hline(3, 22, 11, I[4]!); b.vline(3, 22, 8, I[3]!); b.vline(13, 22, 8, I[0]!); b.hline(3, 29, 11, I[0]!); b.rect(4, 19, 4, 4, I[3]!); b.rect(10, 19, 3, 4, I[1]!); b.hline(4, 19, 4, I[4]!); b.line(14, 26, 20, 26, I[3]!); b.set(20, 25, I[4]!); b.set(20, 27, I[4]!); b.rect(8, 31, 3, 2, I[1]!);
  // half-made blade on the bench: bevelled steel, tang, wrapped grip block
  if (v % 2 === 0) { b.rect(17, 27, 20, 3, S[3]!); b.hline(17, 27, 20, S[4]!); b.hline(17, 29, 20, S[1]!); for (let k = 0; k < 4; k++) { b.set(37 + k, 27 + (k > 1 ? 1 : 0), S[3 - (k >> 1)]!); b.set(37 + k, 28, S[2]!); } b.set(41, 28, S[4]!); b.rect(10, 28, 6, 2, I[2]!); b.set(10, 28, I[3]!); b.rect(13, 27, 3, 1, P.leather[3]!); b.set(18, 28, S[2]!); b.hline(18, 28, 8, S[2]!); }
  else { b.rect(15, 27, 22, 3, I[3]!); b.hline(15, 27, 22, S[3]!); b.hline(15, 29, 22, I[1]!); b.rect(37, 27, 4, 3, P.ember[3]!); b.hline(37, 27, 4, P.ember[4]!); b.set(41, 28, P.ember[2]!); b.rect(10, 28, 5, 2, P.leather[2]!); }
  item(b, "hammer", 8, 31 - 1, P, pal); item(b, "tongs", 42, 28, P, pal); b.set(30, 31, S[3]!); b.set(31, 31, S[2]!); b.set(33, 32, I[2]!);
  void pal;
};

export const weapon_rack: Painter = (c) => {
  const { b, P, v, pal } = c; const Wd = P.wood, S = P.steel, I = P.iron; contact(b, 24, 70, 22, 2.4, 0.38);
  planksV(b, 3, 5, 42, 62, P.weathered.map((x, i) => (i < 4 ? P.weathered[Math.max(0, i - 1)]! : x)), 2 + v, 6);
  for (const px of [1, 44]) { planksV(b, px, 2, 3, 66, Wd, px + 1, 3); b.vline(px + 2, 2, 66, Wd[0]!); }
  b.rect(1, 2, 46, 4, Wd[3]!); b.hline(1, 2, 46, Wd[4]!); b.hline(1, 5, 46, Wd[0]!);
  for (const ry of [24, 46, 64]) { b.rect(3, ry, 42, 3, Wd[3]!); b.hline(3, ry, 42, Wd[4]!); b.hline(3, ry + 2, 42, Wd[0]!); for (let x = 5; x < 44; x++) if (bayer(x, ry + 3) < 0.35) b.blend(x, ry + 3, SHADOW, 0.35); }
  const sword = (x: number, y: number, len: number, flip = 1): void => { const x0 = flip > 0 ? x : x + len; b.hline(Math.min(x, x + len), y, len, S[3]!); b.hline(Math.min(x, x + len), y - 1, len, S[4]!); b.hline(Math.min(x, x + len), y + 1, len, S[1]!); const gx = flip > 0 ? x + len - 0 : x; void x0; const hx = flip > 0 ? x : x + len; b.rect(hx - (flip > 0 ? 0 : 0), y - 3, 2, 7, P.brass[3]!); b.set(hx, y - 3, P.brass[4]!); const gr = flip > 0 ? hx - 5 : hx + 2; b.rect(gr, y - 1, 5, 3, P.leather[2]!); b.set(gr, y - 1, P.leather[3]!); const pm = flip > 0 ? gr - 2 : gr + 5; b.rect(pm, y - 1, 2, 3, P.brass[3]!); void gx; };
  const shield = (cx: number, cy: number, r: number, col: number[], boss: boolean): void => { ball(b, cx, cy, r, r, col, { hard: true }); for (let a = 0; a < 20; a++) { const an = a * Math.PI / 10; b.set(Math.round(cx + Math.cos(an) * (r - 0.5)), Math.round(cy + Math.sin(an) * (r - 0.5)), an > 3.4 && an < 5.8 ? I[4]! : I[1]!); } if (boss) { ball(b, cx, cy, 2.4, 2.4, I, { hard: true }); b.set(cx - 1, cy - 1, S[4]!); } for (let k = -r + 2; k < r - 2; k++) b.set(cx + k, cy, col[1]!); };
  const spear = (x: number, y0: number, y1: number): void => { b.vline(x, y0 + 5, y1 - y0 - 5, Wd[3]!); b.vline(x + 1, y0 + 5, y1 - y0 - 5, Wd[1]!); b.rect(x - 1, y0 + 1, 3, 3, S[3]!); b.set(x, y0, S[4]!); b.set(x, y0 + 1, S[4]!); b.set(x - 1, y0 + 4, I[2]!); b.set(x + 1, y0 + 4, I[1]!); b.hline(x - 1, y0 + 5, 4, P.roof[3]!); b.set(x + 2, y0 + 6, P.roof[1]!); };
  const axe = (x: number, y: number): void => { b.line(x, y - 9, x, y + 9, Wd[3]!); b.line(x + 1, y - 9, x + 1, y + 9, Wd[1]!); b.rect(x - 5, y - 9, 5, 7, S[3]!); b.vline(x - 5, y - 9, 7, S[4]!); b.hline(x - 5, y - 9, 6, S[4]!); b.rect(x + 2, y - 8, 3, 4, S[2]!); b.hline(x - 5, y - 3, 6, S[1]!); b.set(x - 4, y - 5, S[2]!); };
  if (v === 0) { sword(8, 12, 27); sword(10, 19, 28); shield(14, 36, 8, pal.CLOTH[0]!, true); shield(33, 36, 8, P.wood, true); spear(42, 6, 66); b.rect(9, 55, 14, 2, Wd[2]!); sword(8, 56, 18, 1); }
  else if (v === 1) { axe(11, 15); axe(22, 15); axe(33, 15); spear(42, 6, 66); spear(38, 10, 66); b.line(8, 28, 8, 62, Wd[3]!); b.line(9, 28, 9, 62, Wd[1]!); b.rect(6, 28, 5, 6, I[3]!); b.hline(6, 28, 5, I[4]!); b.hline(6, 33, 5, I[0]!); b.line(15, 30, 26, 44, P.bark[3]!); b.line(16, 30, 27, 44, P.bark[1]!); ball(b, 14, 29, 3, 3, I, { hard: true }); shield(31, 54, 7, pal.CLOTH[5]!, true); }
  else if (v === 2) { b.line(8, 8, 38, 20, S[3]!); b.line(8, 9, 38, 21, S[1]!); b.line(38, 8, 8, 20, S[3]!); b.line(38, 9, 8, 21, S[1]!); b.rect(21, 12, 5, 4, P.brass[3]!); shield(24, 37, 10, pal.CLOTH[3]!, true); for (let a = 0; a < 3; a++) { b.line(8 + a * 5, 28, 8 + a * 5, 46, Wd[3]!); ball(b, 8 + a * 5, 28, 2.2, 2.2, I, { hard: true }); } shield(38, 55, 5, P.wood, true); sword(6, 55, 24); }
  else { // bows, quivers, a few blades
    for (let k = 0; k < 2; k++) { const x = 9 + k * 9; for (let y = 8; y < 44; y++) { const bow = Math.round(Math.sin((y - 8) / 36 * Math.PI) * 4); b.set(x + bow, y, y < 12 || y > 40 ? Wd[2]! : Wd[3]!); b.set(x + bow + 1, y, Wd[1]!); } b.vline(x, 9, 34, pal.LINEN[3]!); }
    b.rect(30, 12, 8, 18, P.leather[2]!); b.hline(30, 12, 8, P.leather[4]!); b.vline(30, 12, 18, P.leather[3]!); b.vline(37, 12, 18, P.leather[0]!); for (let k = 0; k < 4; k++) { b.vline(31 + k * 2, 7, 6, Wd[3]!); b.set(31 + k * 2, 6, pal.LINEN[4]!); b.set(32 + k * 2, 8, pal.CLOTH[5]![3]!); }
    sword(8, 52, 28); shield(34, 38, 7, pal.CLOTH[2]!, true); spear(42, 6, 66); b.rect(8, 55, 24, 1, Wd[1]!);
  }
  if (c.wx > 0.5) { for (const px of [10, 28, 40]) b.set(px, 6, mixC(P.weathered[3]!, P.thatch[3]!, 0.5)); b.set(20, 30, I[1]!); }
};

export const cauldron: Painter = (c) => {
  const { b, P, f, v, cfg } = c; const I = P.iron; contact(b, 12, 45, 10, 2.8, 0.42);
  // embers and a low fire beneath
  for (let x = 6; x < 19; x++) { b.set(x, 44, h2(x, f, 2) > 0.5 ? P.ember[3]! : P.ember[2]!); if (h2(x, f, 5) > 0.7) b.set(x, 43, P.ember[4]!); }
  flame(b, 12, 43, 7 + f, f, v, P.fire, 0.4); flame(b, 8, 43, 4, 1 - f, 2, P.fire, 0.42); flame(b, 16, 43, 4, f, 3, P.fire, 0.42); b.set(12, 40, P.fire[4]!); b.set(12, 39, P.fire[4]!);
  // iron bail with a hook, three stubby legs
  for (let t = 0; t <= 20; t++) { const x = 3 + t; const y = Math.round(29 - Math.sin((t / 20) * Math.PI) * 11); b.set(x, y, t < 10 ? I[3]! : I[1]!); b.set(x, y + 1, I[0]!); } b.set(12, 17, I[4]!); b.hline(10, 16, 5, I[3]!); b.set(11, 15, I[4]!);
  for (const lx of [4, 19]) { b.rect(lx, 38, 2, 6, I[2]!); b.vline(lx, 38, 6, I[3]!); b.hline(lx - 1, 43, 4, I[0]!); } b.rect(11, 38, 2, 5, I[1]!);
  // pot: round iron belly, thick rim, contents with a bright core
  ball(b, 12, 31, 9, 7.2, I, { hard: true, clipTop: 26 });
  for (let x = 3; x < 22; x++) { const u = (x - 12) / 9; const dy = Math.round(Math.sqrt(Math.max(0, 1 - u * u)) * 2.6); for (let y = 26 - dy; y <= 26 + dy; y++) { const d = Math.hypot(u / 0.9, (y - 26) / 2.6); if (d > 1) continue; const rim = d > 0.78; b.set(x, y, rim ? (x < 12 ? I[4]! : I[2]!) : v % 2 === 0 ? (d < 0.4 ? P.moss[4]! : P.moss[3]!) : (d < 0.4 ? P.ember[4]! : P.ember[3]!)); } }
  const bub = v % 2 === 0 ? P.moss : P.ember; const pts: [number, number][] = f ? [[9, 25], [14, 26], [12, 27]] : [[11, 25], [8, 26], [15, 27]]; for (const [bx, by] of pts) { b.set(bx, by, bub[4]!); b.set(bx + 1, by, bub[2]!); b.set(bx, by - 1, P.fire[4]!); }
  b.set(f ? 16 : 7, 23, bub[3]!); b.set(f ? 15 : 8, 21, bub[4]!);
  b.set(5, 34, I[4]!); b.set(5, 35, I[3]!); b.hline(6, 38, 12, I[0]!);
  void cfg;
};
export { mossClump, cylV };
