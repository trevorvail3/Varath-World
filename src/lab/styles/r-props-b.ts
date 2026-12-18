/** R props, part B: well, market stalls, forge, kiln, shrine altar. */
import { ball, h2, bayer, SHADOW, mixC, C } from "./d-kit.ts";
import { type PR, type PC, type Painter, cylV, planksV, planksH, woodBox, stoneRect, mossClump, flame, item, contact } from "./r-props-kit.ts";
import type { Buf } from "./d-kit.ts";

/** Roofing used by the well: v picks shingle / thatch / slate / red tile. */
function roofQuad(b: Buf, x0: number, x1: number, yTop: number, yBot: number, topInset: number, R: number[], seed: number, rowH = 3, shingle = 4): void {
  for (let y = yTop; y <= yBot; y++) {
    const t = (y - yTop) / (yBot - yTop); const inL = Math.round(topInset * (1 - t)); const row = Math.floor((y - yTop) / rowH);
    for (let x = x0 + inL; x < x1 - inL; x++) {
      const sx = Math.floor((x + (row % 2) * (shingle >> 1)) / shingle); const tone = h2(sx, row, seed);
      let i = tone > 0.7 ? 3 : tone < 0.25 ? 1 : 2; const ry = (y - yTop) % rowH;
      if (ry === 0) i = Math.min(4, i + 1); else if (ry === rowH - 1) i = Math.max(0, i - 1);
      if ((x + (row % 2) * (shingle >> 1)) % shingle === 0) i = Math.max(0, i - 1);
      if (x <= x0 + inL + 1) i = Math.min(4, i + 1);
      b.set(x, y, R[i]!);
    }
  }
  for (let x = x0 + topInset; x < x1 - topInset; x++) b.set(x, yTop, R[4]!);
  for (let x = x0; x < x1; x++) b.set(x, yBot, R[0]!);
}

export const well: Painter = (c) => {
  const { b, P, v } = c; const S = P.cobble; b.shadow(26, 66, 21, 6, 0.42);
  const cx = 24, rx = 16, topCy = 46, botCy = 56, ry = 8;
  // wall of the well: stone cylinder
  for (let x = cx - rx; x < cx + rx; x++) {
    const u = (x + 0.5 - cx) / rx; const s = Math.sqrt(Math.max(0, 1 - u * u)); const y0 = Math.round(topCy - ry * s), y1 = Math.round(botCy + ry * s);
    for (let y = y0; y <= y1; y++) {
      const course = Math.floor((y - 40) / 5); const ang = Math.asin(Math.max(-1, Math.min(1, u))); const seam = Math.floor((ang + 2) / 0.42 + (course & 1) * 0.5); const tone = h2(seam, course, 17);
      let i = Math.round(2.3 - u * 1.9); if (tone > 0.75) i += 1; else if (tone < 0.2) i -= 1; i = Math.max(0, Math.min(4, i));
      if ((y - 40) % 5 === 4) i = Math.max(0, i - 1); else if ((y - 40) % 5 === 0) i = Math.min(4, i + 1);
      if (Math.floor((ang + 2) / 0.42 + (course & 1) * 0.5) !== Math.floor((Math.asin(Math.max(-1, Math.min(1, (x - 0.5 - cx) / rx))) + 2) / 0.42 + (course & 1) * 0.5)) i = Math.max(0, i - 1);
      b.set(x, y, S[i]!);
    }
  }
  // rim: lit ring top face around a dark water opening
  for (let y = topCy - ry - 1; y <= topCy + ry + 1; y++) for (let x = cx - rx; x < cx + rx; x++) {
    const dx = (x + 0.5 - cx) / rx, dy = (y + 0.5 - topCy) / ry; const d = dx * dx + dy * dy; if (d > 1) continue;
    const di = (dx / 0.74) ** 2 + (dy / 0.66) ** 2;
    if (di > 1) { let i = d > 0.88 ? (dx < 0 ? 4 : 2) : 3; if (dy > 0.5 && d > 0.8) i = 2; if (dx + dy * 0.5 > 0.9) i = 1; if ((x * 3 + y * 5) % 11 === 0) i = Math.max(0, i - 1); b.set(x, y, S[i]!); }
    else { const back = dy < -0.1; b.set(x, y, back ? S[1]! : (di > 0.5 ? c.P.water[0]! : c.P.water[1]!)); if (!back && di < 0.35 && (x + y) % 3 === 0) b.set(x, y, P.water[2]!); }
  }
  b.set(cx - 3, topCy + 2, P.water[4]!); b.set(cx - 2, topCy + 2, P.water[5]!); b.set(cx + 3, topCy + 3, P.water[3]!);
  if (c.wx > 0.25) { mossClump(b, 10, 52, 4, P.moss, 1); mossClump(b, 33, 58, 3, P.moss, 2); if (c.wx > 0.55) mossClump(b, 20, 45, 3, P.moss, 3); }
  // timber frame: two posts, crossbeam, windlass, crank
  const Wd = v === 2 ? P.weathered : P.wood;
  for (const px of [7, 39]) { cylV(b, px + 1, 14, 50, 1.6, Wd); b.set(px, 50, Wd[0]!); b.rect(px - 1, 49, 5, 2, S[2]!); b.hline(px - 1, 49, 5, S[4]!); b.hline(px - 1, 50, 5, S[0]!); }
  b.line(9, 24, 14, 17, Wd[2]!); b.line(38, 24, 33, 17, Wd[1]!);
  planksH(b, 4, 14, 41, 4, Wd, 5, 4);
  // windlass drum
  for (let x = 12; x < 36; x++) for (let y = 21; y < 28; y++) { const ny = (y + 0.5 - 24.5) / 3.5; let i = Math.round(2.2 - ny * 1.9); i = Math.max(0, Math.min(4, i)); if ((x + 1) % 4 === 0) i = Math.max(0, i - 1); b.set(x, y, Wd[i]!); }
  for (let x = 14; x < 34; x += 4) b.set(x, 22, P.thatch[3]!); // rope turns
  b.rect(35, 22, 2, 5, P.iron[2]!); b.line(36, 24, 43, 24, P.iron[3]!); b.vline(43, 24, 7, P.iron[3]!); b.rect(42, 30, 3, 3, Wd[3]!); b.set(42, 30, Wd[4]!); b.set(43, 25, P.iron[4]!);
  // rope + bucket
  b.vline(24, 27, 6, P.thatch[3]!); b.vline(25, 27, 6, P.thatch[1]!);
  if (v === 1) { woodBox(b, 8, 52, 7, 6, 2, P.wood, 3); b.hline(8, 55, 7, P.iron[3]!); b.hline(8, 57, 7, P.iron[2]!); b.hline(9, 52, 5, P.water[2]!); }
  else { b.rect(21, 33, 7, 6, Wd[2]!); b.hline(21, 33, 7, Wd[4]!); b.vline(21, 33, 6, Wd[3]!); b.vline(27, 33, 6, Wd[0]!); b.hline(21, 36, 7, P.iron[3]!); b.hline(21, 38, 7, P.iron[1]!); b.hline(21, 39, 7, Wd[0]!); b.line(21, 33, 24, 30, P.iron[3]!); b.line(27, 33, 24, 30, P.iron[1]!); }
  // roof
  const roofs = [P.thatch, P.roof, P.slate, P.wood]; const RR = roofs[v % 4]!; const shingle = v === 0 ? 5 : 4;
  roofQuad(b, 0, 48, 3, 16, 7, v === 3 ? P.wood : RR, 7 + v, v === 0 ? 3 : 3, shingle);
  // ridge cap and gable end
  b.hline(6, 2, 36, RR[4]!); b.hline(7, 3, 34, RR[3]!); b.rect(0, 14, 2, 3, RR[0]!);
  if (v === 0) for (let x = 2; x < 47; x += 3) { b.set(x, 17, P.thatch[2]!); b.set(x + 1, 18, P.thatch[1]!); }
  else { for (let x = 1; x < 47; x++) if ((x & 1) === 0) b.set(x, 17, RR[1]!); }
  for (let x = 1; x < 47; x++) if (bayer(x, 19) < 0.5) b.blend(x, 19, SHADOW, 0.3); // eave shadow on the beam
  if (c.wx > 0.4) { mossClump(b, 14, 3, 4, P.moss, 4); mossClump(b, 34, 4, 3, P.moss, 5); }
};

// ---------- market stalls ----------
function basket(b: Buf, x: number, y: number, w: number, h: number, P: PR): void {
  for (let j = 0; j < h; j++) { const inset = j === h - 1 ? 1 : 0; for (let i = inset; i < w - inset; i++) { let k = (i + j) % 2 ? 2 : 3; if (i < 1) k = 4; if (i >= w - 2) k = 1; if (j === 0) k = 4; if (j === h - 1) k = 0; b.set(x + i, y + j, P.thatch[k]!); } }
}
function awning(c: PC, x0: number, x1: number, yTop: number, yBot: number, A: number[], B: number[], scallop: boolean): void {
  const { b } = c; const stripe = 5;
  for (let y = yTop; y <= yBot; y++) {
    const t = (y - yTop) / (yBot - yTop); const inL = Math.round(5 * (1 - t));
    for (let x = x0 + inL; x < x1 - inL; x++) {
      const s = Math.floor((x - x0) / stripe) % 2; const R = s ? B : A; const nx = (x - x0) / (x1 - x0);
      let i = nx < 0.25 ? 3 : nx < 0.7 ? 2 : 1; if (y === yTop) i = Math.min(4, i + 1); if (y > yBot - 2) i = Math.max(0, i - 1); if ((x - x0) % stripe === stripe - 1 && s === 0) i = Math.max(0, i - 1);
      b.set(x, y, R[i]!);
    }
  }
  // valance
  for (let x = x0; x < x1; x++) {
    const s = Math.floor((x - x0) / stripe) % 2; const R = s ? B : A; const k = (x - x0) % stripe; const drop = scallop ? [1, 2, 3, 2, 1][k]! : (k % 2 ? 1 : 3) + 0;
    for (let d = 1; d <= drop; d++) b.set(x, yBot + d, d === drop ? R[0]! : (x - x0) < 8 ? R[3]! : R[2]!);
  }
  for (let x = x0; x < x1; x++) b.set(x, yBot + 1 + 0, (Math.floor((x - x0) / stripe) % 2 ? B : A)[1]!);
}
function hang(c: PC, x: number, y: number, kind: string, len = 3): void { c.b.vline(x + (kind === "ham" ? 2 : 1), y, len, c.P.thatch[1]!); item(c.b, kind, x, y + len, c.P, c.pal, c.v); }

export const stall_food: Painter = (c) => {
  const { b, P, v, pal } = c; const Wd = P.wood; contact(b, 36, 69, 31, 3.5, 0.4);
  // far posts + rear rail
  for (const px of [3, 66]) { cylV(b, px + 1.5, 14, 68, 1.7, Wd); b.set(px + 1, 13, Wd[4]!); b.hline(px, 13, 3, Wd[3]!); b.hline(px - 1, 66, 5, Wd[0]!); b.hline(px, 67, 3, P.cobble[2]!); }
  // dim interior under the awning
  for (let y = 24; y < 52; y++) for (let x = 6; x < 66; x++) { const t = (y - 24) / 28; b.set(x, y, (x + y) % 2 && t < 0.4 ? P.weathered[0]! : t < 0.7 ? P.mud[0]! : P.mud[1]!); }
  for (let x = 6; x < 66; x += 6) for (let y = 24; y < 52; y++) b.set(x, y, P.mud[0]!);
  b.hline(5, 24, 62, Wd[2]!); b.hline(5, 25, 62, Wd[1]!);
  // hung goods
  const hs = ["ham", "sausage", "garlic", "herb", "ham", "sausage", "herb", "garlic"]; const sets: string[][] = [["garlic", "herb", "garlic", "herb", "garlic", "herb", "garlic", "herb"], ["herb", "garlic", "sausage", "herb", "garlic", "sausage", "herb", "garlic"], ["ham", "sausage", "ham", "fish", "ham", "sausage", "fish", "ham"], ["herb", "herb", "garlic", "herb", "garlic", "herb", "herb", "garlic"]];
  const hset = v === 1 ? sets[0]! : v === 2 ? sets[2]! : v === 3 ? sets[3]! : hs; for (let i = 0; i < 8; i++) { const hx = 10 + i * 7; const len = 3 + ((i * 5) % 4); if (hset[i] === "fish") { b.vline(hx + 3, 26, len + 2, P.thatch[1]!); item(b, "fish", hx, 26 + len + 2, P, pal); } else hang(c, hx, 26, hset[i]!, len); }
  // counter: planked front, lit top
  woodBox(b, 3, 48, 66, 20, 6, Wd, 11 + v);
  for (const sx of [14, 36, 58]) { b.vline(sx, 54, 14, Wd[1]!); }
  for (const sx of [24, 46]) { b.rect(sx, 57, 8, 7, Wd[1]!); b.hline(sx, 57, 8, Wd[0]!); b.vline(sx, 57, 7, Wd[0]!); b.hline(sx, 63, 8, Wd[3]!); }
  const ty = 49; // top surface baseline
  if (v === 0) { // produce in baskets
    basket(b, 6, 42, 17, 7, P); basket(b, 27, 43, 15, 6, P); basket(b, 46, 42, 17, 7, P);
    [[7, 39, "apple"], [11, 38, "apple"], [15, 39, "pear"], [18, 38, "apple"], [9, 41, "apple"], [14, 41, "apple"], [29, 40, "cabbage"], [35, 40, "cabbage"], [47, 39, "pear"], [51, 38, "pear"], [55, 39, "apple"], [59, 39, "pear"], [49, 41, "apple"], [57, 41, "pear"]].forEach(([x, y, k]) => item(b, k as string, x as number, y as number, P, pal));
    item(b, "carrot", 33, 40, P, pal); item(b, "carrot", 38, 41, P, pal);
  } else if (v === 1) { // bakery + cheese
    b.rect(6, 44, 26, 2, Wd[3]!); b.hline(6, 44, 26, Wd[4]!); b.hline(6, 46, 26, Wd[0]!);
    for (let i = 0; i < 4; i++) item(b, i % 2 ? "round" : "loaf", 7 + i * 6, 41, P, pal);
    item(b, "loaf", 10, 37, P, pal); item(b, "loaf", 17, 37, P, pal); item(b, "round", 22, 38, P, pal);
    for (let i = 0; i < 3; i++) item(b, "cheese", 38 + (i % 2) * 2, 44 - i * 4, P, pal); item(b, "cheese", 49, 44, P, pal); item(b, "cheese", 56, 44, P, pal); item(b, "cheese", 52, 40, P, pal);
    item(b, "pitcher", 62, 41, P, pal);
  } else if (v === 2) { // fishmonger / butcher
    b.rect(5, 44, 30, 3, P.steel[2]!); b.hline(5, 44, 30, P.steel[4]!); b.hline(5, 46, 30, P.steel[0]!);
    for (let i = 0; i < 4; i++) item(b, "fish", 7 + i * 7, 42 - (i % 2), P, pal);
    b.rect(42, 40, 12, 9, P.bark[2]!); b.hline(42, 40, 12, P.bark[4]!); b.hline(42, 48, 12, P.bark[0]!); b.vline(42, 40, 9, P.bark[3]!);
    item(b, "ham", 44, 36, P, pal); b.line(52, 40, 58, 37, P.steel[3]!); b.rect(58, 36, 4, 3, P.steel[2]!); b.hline(58, 36, 4, P.steel[4]!);
  } else { // eggs, honey, herbs
    basket(b, 6, 43, 15, 6, P); for (let i = 0; i < 6; i++) item(b, "egg", 7 + (i % 4) * 3, 41 - (i > 3 ? 2 : 0), P, pal);
    for (let i = 0; i < 4; i++) item(b, "jar", 26 + i * 6, 44, P, pal); for (let i = 0; i < 3; i++) item(b, "jar", 29 + i * 6, 39, P, pal);
    basket(b, 52, 42, 14, 7, P); for (let i = 0; i < 4; i++) item(b, "herb", 53 + i * 3, 36, P, pal);
  }
  b.hline(3, ty, 66, Wd[4]!);
  // awning (striped, scalloped)
  awning(c, 1, 71, 5, 21, pal.CLOTH[5]!, pal.LINEN, true);
  b.hline(1, 3, 70, Wd[3]!); b.hline(1, 4, 70, Wd[1]!);
  for (let x = 6; x < 70; x++) if (bayer(x, 28) < 0.45) b.blend(x, 28, SHADOW, 0.3);
  if (c.wx > 0.5) { b.set(30, 10, P.weathered[1]!); b.set(31, 11, P.weathered[1]!); b.set(52, 14, pal.LINEN[1]!); }
};

export const stall_goods: Painter = (c) => {
  const { b, P, v, pal } = c; const Wd = P.weathered, Wm = P.wood; contact(b, 36, 69, 31, 3.5, 0.4);
  for (const px of [2, 66]) { cylV(b, px + 2, 10, 68, 2, Wm); b.rect(px, 8, 4, 3, P.brass[3]!); b.hline(px, 8, 4, P.brass[4]!); b.hline(px, 10, 4, P.brass[1]!); b.hline(px - 1, 66, 6, Wm[0]!); }
  // back wall + shelves
  planksV(b, 6, 24, 60, 26, Wd.map((cc, i) => (i < 4 ? Wd[Math.max(0, i - 1)]! : cc)), 3, 4);
  for (const sy of [34, 44]) { b.hline(6, sy, 60, Wm[4]!); b.hline(6, sy + 1, 60, Wm[2]!); b.hline(6, sy + 2, 60, Wm[0]!); for (let x = 6; x < 66; x++) if (bayer(x, sy + 3) < 0.5) b.blend(x, sy + 3, SHADOW, 0.35); }
  const shelfItems: string[][][] = [
    [["jar", "pot", "pitcher", "jar", "pot", "jar", "pitcher", "pot", "jar", "pitcher"], ["pot", "pitcher", "jar", "pot", "jar", "pitcher", "pot", "jar", "pitcher", "jar"]],
    [["bolt", "bolt", "bolt", "bolt", "bolt", "bolt", "bolt", "bolt", "bolt", "bolt"], ["bolt", "bolt", "bolt", "bolt", "bolt", "bolt", "bolt", "bolt", "bolt", "bolt"]],
    [["pot", "hammer", "pot", "tongs", "pot", "hammer", "pot", "tongs", "pot", "pot"], ["candle", "candle", "pot", "candle", "pot", "candle", "candle", "pot", "candle", "pot"]],
    [["bottle", "potion", "bottle", "potion", "bottle", "potion", "bottle", "potion", "bottle", "potion"], ["book", "book", "book", "scroll", "book", "book", "scroll", "book", "book", "book"]],
  ];
  const rows = shelfItems[v % 4]!;
  rows.forEach((row, ri) => { const sy = ri === 0 ? 34 : 44; let x = 8; row.forEach((k, i) => { const w = k === "bolt" ? 7 : k === "book" ? 4 : k === "scroll" ? 7 : k === "candle" ? 3 : k === "pitcher" ? 6 : k === "jar" ? 5 : 7; if (x + w > 64) return; const hgt = k === "bolt" ? 4 : k === "book" ? 6 : 5; item(b, k, x, sy - hgt - (k === "jar" || k === "pitcher" ? 1 : 0) + (k === "hammer" || k === "tongs" ? 1 : 0), P, pal, i + ri); x += w + (k === "book" ? 0 : 1); }); });
  // upper shelf stuff to the top rail
  b.hline(6, 24, 60, Wm[3]!); b.hline(6, 25, 60, Wm[1]!);
  // lantern hanging from the right post (matches the street-lamp language)
  b.vline(61, 27, 3, P.iron[2]!); b.rect(59, 30, 5, 6, P.iron[1]!); b.rect(60, 31, 3, 4, P.fire[3]!); b.set(61, 32, P.fire[4]!); b.hline(59, 29, 5, P.iron[3]!);
  // counter with cloth runner
  woodBox(b, 3, 50, 66, 18, 5, Wm, 31 + v); b.rect(6, 56, 60, 1, Wm[0]!); b.rect(6, 63, 60, 1, Wm[3]!);
  for (let x = 6; x < 66; x += 15) { b.rect(x, 57, 12, 6, Wm[1]!); b.hline(x, 57, 12, Wm[0]!); b.vline(x, 57, 6, Wm[0]!); }
  const rn = pal.CLOTH[(v + 1) % 6]!; b.rect(14, 50, 44, 5, rn[2]!); b.hline(14, 50, 44, rn[3]!); for (let x = 14; x < 58; x += 2) { b.set(x, 55, rn[1]!); b.set(x, 56, rn[0]!); } for (let x = 14; x < 58; x += 4) b.set(x, 52, P.brass[3]!);
  // goods on the counter
  const on: string[] = [["pot", "pitcher", "jar", "jar", "pot"], ["bolt", "bolt", "bolt", "scroll", "bolt"], ["pot", "pot", "hammer", "tongs", "pot"], ["potion", "candlestick", "potion", "book", "potion"]][v % 4]!;
  on.forEach((k, i) => item(b, k, 18 + i * 8, 46 - (k === "bolt" ? 0 : 0), P, pal, i));
  // coin dish + scales at the left
  b.hline(8, 49, 5, P.brass[3]!); item(b, "coin", 9, 47, P, pal);
  // awning: flat blue/gold with a stepped valance, taller than the food stall's
  awning(c, 0, 72, 4, 20, pal.CLOTH[0]!, pal.CLOTH[3]!, false);
  b.hline(0, 3, 72, P.brass[3]!); b.hline(0, 4, 72, P.brass[1]!);
  for (let x = 6; x < 66; x++) if (bayer(x, 25) < 0.5) b.blend(x, 25, SHADOW, 0.35);
  if (c.wx > 0.5) { b.set(20, 9, pal.CLOTH[0]![1]!); b.set(21, 10, pal.CLOTH[0]![1]!); b.set(46, 13, pal.CLOTH[3]![1]!); }
};

// ---------- forge / kiln / shrine ----------
export const forge: Painter = (c) => {
  const { b, P, f, v, cfg } = c; contact(b, 24, 45, 22, 3.2, 0.4); const S = P.cobble, F = P.fire, E = P.ember;
  // chimney shaft + hood
  stoneRect(b, 17, 0, 14, 14, S, 3, c.wx, P.moss, 4);
  for (let y = 12; y < 24; y++) { const inset = Math.round(11 * (1 - (y - 12) / 11)); for (let x = 6 + 11 - inset - 0; x < 42 - 11 + inset; x++) { const k = h2(x >> 2, y >> 2, 5); const i = x < 20 ? 3 : x > 30 ? 1 : 2; b.set(x, y, S[(y % 4 === 0) ? Math.max(0, i - 1) : i + (k > 0.8 ? 1 : 0) > 4 ? 4 : i]!); } }
  for (let y = 12; y < 24; y++) { const inset = Math.round(11 * (1 - (y - 12) / 11)); b.set(6 + 11 - inset, y, S[4]!); b.set(41 - 11 + inset, y, S[0]!); }
  b.hline(17, 0, 14, S[4]!); b.vline(17, 0, 13, S[4]!);
  // hearth block
  stoneRect(b, 3, 23, 42, 22, S, 8, c.wx, P.moss, 5); b.hline(3, 23, 42, S[4]!); b.hline(2, 22, 44, S[3]!); b.hline(2, 44, 44, S[0]!); b.hline(2, 45, 44, S[1]!);
  // soot above the opening
  for (let y = 18; y < 24; y++) for (let x = 14; x < 36; x++) if (bayer(x, y) < (y - 17) / 8) b.blend(x, y, P.iron[0]!, 0.5);
  // firebox opening (arched)
  for (let y = 27; y < 43; y++) { const t = (y - 27) / 15; const inset = y < 31 ? 4 - (y - 27) : 0; for (let x = 11 + inset; x < 35 - inset; x++) { const d = Math.abs(x - 23) / 12; b.set(x, y, t > 0.55 ? E[0]! : (d > 0.7 ? P.iron[0]! : mixC(P.iron[0]!, E[0]!, 0.35))); } }
  for (let y = 27; y < 43; y++) { const inset = y < 31 ? 4 - (y - 27) : 0; b.set(11 + inset, y, E[1]!); b.set(34 - inset, y, E[1]!); }
  // coal bed with flicker
  for (let x = 12; x < 34; x++) { for (let y = 38; y < 43; y++) { const k = h2(x, y, 6 + f * 3); b.set(x, y, y === 38 ? E[2]! : k > 0.72 ? E[4]! : k > 0.38 ? E[3]! : E[2]!); } b.set(x, 43, E[0]!); }
  flame(b, 21, 38, 11 + f, f, 1, F, 0.4); flame(b, 28, 38, 8 + (1 - f), 1 - f, 2, F, 0.4); flame(b, 14, 38, 5, f, 3, F, 0.45);
  b.set(21, 28 + f, F[4]!); b.set(21, 29 + f, F[4]!); b.set(28, 32, F[4]!); b.set(20, 31, F[4]!);
  b.set(f ? 25 : 17, 24, E[4]!); b.set(f ? 30 : 12, 33, E[3]!);
  // a heated billet and the glow lipped onto the hearth floor
  b.rect(14, 41, 8, 1, F[4]!); b.hline(15, 40, 6, F[3]!);
  for (let x = 14; x < 34; x += 2) b.set(x, 44, E[2]!); for (let x = 16; x < 32; x += 3) b.set(x, 45, mixC(S[1]!, C(cfg.mood.glowWarm), 0.45));
  // bellows: a wedge of two boards hinged at an iron nozzle, pleated leather between them (chevron folds, brass tacks), a pump handle behind
  { const top = (x: number): number => Math.round(36 - (x - 37) * 0.78);
    for (let x = 37; x < 47; x++) { const y0 = top(x) + 2; for (let y = y0; y < 41; y++) { const fold = (x - 37) % 3; const k = (y + (fold === 1 ? 1 : 0)) % 4; b.set(x, y, fold === 0 ? P.leather[4]! : fold === 1 ? P.leather[1]! : k === 0 ? P.leather[3]! : P.leather[2]!); } }
    for (let x = 37; x < 47; x++) { const y0 = top(x); b.set(x, y0, P.wood[4]!); b.set(x, y0 + 1, P.wood[3]!); b.set(x, y0 + 2, P.wood[1]!); if ((x - 37) % 3 === 1) b.set(x, y0 + 3, P.brass[4]!); }
    b.rect(36, 41, 11, 2, P.wood[2]!); b.hline(36, 41, 11, P.wood[4]!); b.hline(36, 43, 11, P.wood[0]!); b.vline(46, 31, 11, P.wood[0]!);
    b.rect(32, 37, 5, 3, P.iron[3]!); b.hline(32, 37, 5, P.iron[4]!); b.hline(32, 39, 5, P.iron[1]!); b.set(31, 38, P.iron[2]!); b.set(31, 37, P.iron[1]!);
    b.line(46, 29, 47, 21, P.wood[3]!); b.line(45, 29, 46, 21, P.wood[4]!); b.rect(45, 19, 3, 3, P.wood[4]!); b.hline(45, 21, 3, P.wood[1]!); }
  // tools hung on the left cheek
  b.hline(4, 27, 7, P.iron[1]!); b.set(5, 27, P.iron[4]!); b.line(5, 28, 5, 36, P.wood[3]!); b.rect(3, 36, 5, 2, P.iron[3]!); b.set(3, 36, P.iron[4]!); b.line(9, 28, 9, 38, P.iron[3]!); b.line(10, 28, 10, 38, P.iron[1]!); b.set(8, 38, P.iron[2]!);
  if (v === 2) b.rect(5, 39, 4, 4, P.steel[2]!);
  // hood stonework: mortar courses with staggered joints so it reads as a corbelled stone hood, not a flat wedge
  for (let y = 13; y < 23; y += 3) for (let x = 6; x < 42; x++) { if (!b.has(x, y)) continue; b.set(x, y, S[0]!); if (b.has(x, y + 1) && (x + y) % 7 < 3) b.set(x, y + 1, S[4]!); }
  for (let y = 13; y < 23; y += 3) for (let x = 7 + ((y / 3) % 2) * 3; x < 41; x += 7) { if (b.has(x, y + 1)) b.vline(x, y + 1, 2, S[0]!); }
  b.hline(5, 23, 38, S[4]!); b.hline(5, 24, 38, S[0]!);
  // the hood's lit underside / mantel
  b.hline(6, 24, 36, S[1]!); for (let x = 6; x < 42; x++) if ((x & 3) === 0) b.set(x, 25, S[0]!);
};

export const kiln: Painter = (c) => {
  const { b, P, f, v, cfg } = c; contact(b, 24, 45, 22, 3.2, 0.4); const K = P.clay, E = P.ember, F = P.fire;
  // beehive dome from clay bricks (courses follow the curve)
  const cx = 25, baseY = 43, topY = 11, rx = 20; for (let y = topY; y <= baseY; y++) {
    const t = (y - topY) / (baseY - topY); const hw = rx * Math.sqrt(Math.max(0, 1 - (1 - t) ** 2.0 * 0.98)); const course = Math.floor((baseY - y) / 4);
    for (let x = Math.floor(cx - hw); x < Math.ceil(cx + hw); x++) {
      const u = (x + 0.5 - cx) / Math.max(1, hw); const ang = Math.asin(Math.max(-1, Math.min(1, u))); const seam = Math.floor((ang + 2) / 0.36 + (course & 1) * 0.5); const tone = h2(seam, course, 11);
      let i = Math.round(2.4 - u * 1.7 - (1 - t) * 0.1); if (tone > 0.72) i++; else if (tone < 0.2) i--; if ((baseY - y) % 4 === 3) i--; else if ((baseY - y) % 4 === 0 && y < baseY) i++; if (Math.abs(u) > 0.93) i = 0; i = Math.max(0, Math.min(4, i));
      const px = Math.floor((ang + 2) / 0.36 + (course & 1) * 0.5), qx = Math.floor((Math.asin(Math.max(-1, Math.min(1, (x - 0.5 - cx) / Math.max(1, hw))) ) + 2) / 0.36 + (course & 1) * 0.5); if (px !== qx && (baseY - y) % 4 !== 3) i = Math.max(0, i - 1);
      b.set(x, y, K[i]!);
    }
  }
  // two heavy iron-and-stone binding bands, sooted near the top
  for (const by of [36, 25]) for (let x = 0; x < 50; x++) if (b.has(x, by)) { b.set(x, by, x < 14 ? P.cobble[3]! : x > 34 ? P.cobble[1]! : P.cobble[2]!); if (b.has(x, by + 1)) b.set(x, by + 1, P.cobble[0]!); }
  for (let y = topY; y < topY + 5; y++) for (let x = 18; x < 32; x++) if (b.has(x, y) && bayer(x, y) < 0.6) b.set(x, y, P.cobble[1]!);
  // stoke mouth: stone arch with glowing interior
  for (let y = 31; y < 44; y++) { const inset = y < 34 ? 3 - (y - 31) : 0; for (let x = 17 + inset; x < 33 - inset; x++) b.set(x, y, E[0]!); }
  for (let y = 33; y < 44; y++) { const inset = y < 34 ? 2 : 0; for (let x = 19 + inset; x < 31 - inset; x++) b.set(x, y, y > 40 ? E[3]! : E[1]!); }
  flame(b, 24, 42, 7 + f, f, v, F, 0.42); flame(b, 28, 42, 4, 1 - f, 2, F, 0.45); b.set(24, 36, F[4]!); b.set(24, 37, F[4]!);
  for (let x = 20; x < 30; x++) b.set(x, 43, h2(x, f, 4) > 0.5 ? E[4]! : E[3]!);
  stoneRect(b, 14, 30, 4, 14, P.cobble, 3, 0, undefined, 4); stoneRect(b, 32, 30, 4, 14, P.cobble, 5, 0, undefined, 4); stoneRect(b, 17, 28, 16, 4, P.cobble, 7, 0, undefined, 4);
  b.hline(14, 30, 22, P.cobble[4]!);
  // stack on the crown
  cylV(b, 25, 3, 12, 3.6, P.cobble); b.hline(21, 3, 8, P.cobble[4]!); b.hline(22, 2, 6, P.cobble[3]!); b.hline(23, 4, 4, P.iron[0]!);
  b.set(25, 3, E[1]!); b.set(24, 3, E[2]!);
  // heat shimmer above the stack
  for (let i = 0; i < 6; i++) { const sx = 22 + (i * 2 + f * 2) % 8, sy = 0 + ((i * 3) % 3); b.blend(sx, sy, mixC(C("#ffe0a0"), C(cfg.mood.glowWarm), 0.5), 0.35 + f * 0.1); }
  // firewood stack at the left
  for (let row = 0; row < 2; row++) for (let i = 0; i < 3 - row; i++) { const lx = 4 + i * 4 + row * 2, ly = 41 - row * 4; ball(b, lx, ly, 2.2, 2.2, P.bark, { hard: true }); b.set(lx, ly, P.wood[3]!); b.set(lx - 1, ly - 1, P.wood[4]!); }
  b.hline(2, 44, 12, P.bark[0]!);
  // a clay-slip bucket and a rake handle on the right
  b.line(41, 44, 45, 28, P.wood[3]!); b.line(42, 44, 46, 28, P.wood[1]!); b.rect(43, 27, 4, 2, P.iron[3]!);
  if (c.wx > 0.4) { mossClump(b, 12, 41, 3, P.moss, 1); }
};

export const shrine_altar: Painter = (c) => {
  const { b, P, f, v, pal } = c; contact(b, 24, 45, 22, 3, 0.4); const S = P.stone; const wxm = c.wx;
  // two stepped plinths
  stoneRect(b, 2, 38, 44, 7, S, 2, wxm, P.moss, 4); b.hline(2, 38, 44, S[4]!); b.hline(2, 44, 44, S[0]!);
  stoneRect(b, 6, 31, 36, 8, S, 6, wxm, P.moss, 4); b.hline(6, 31, 36, S[4]!); b.vline(6, 31, 8, S[4]!);
  // altar block: front face with carved panel, lit slab on top
  stoneRect(b, 8, 21, 32, 11, S, 9, wxm, P.moss, 5);
  for (let x = 6; x < 42; x++) { b.set(x, 15, S[4]!); for (let y = 16; y < 21; y++) b.set(x, y, y === 16 ? S[4]! : S[3]!); b.set(x, 20, S[1]!); b.set(x, 21, S[0]!); }
  b.set(5, 16, S[3]!); for (let y = 16; y < 21; y++) { b.set(6, y, S[4]!); b.set(41, y, S[2]!); }
  b.rect(11, 23, 26, 6, S[1]!); b.hline(11, 23, 26, S[0]!); b.vline(11, 23, 6, S[0]!); b.hline(11, 28, 26, S[3]!);
  // carved sun ring (a sigil, not text)
  const mx = 24, my = 26; for (let a = 0; a < 16; a++) { const an = a * Math.PI / 8; b.set(mx + Math.round(Math.cos(an) * 3), my + Math.round(Math.sin(an) * 2), a < 8 ? S[3]! : S[0]!); } for (let a = 0; a < 8; a++) { const an = a * Math.PI / 4 + 0.4; b.set(mx + Math.round(Math.cos(an) * 5), my + Math.round(Math.sin(an) * 3), S[2]!); } b.set(mx, my, S[3]!);
  // draped cloth runner with brass trim
  const cl = pal.CLOTH[v % 3 === 0 ? 1 : v % 3 === 1 ? 4 : 5]!; if (v !== 3) { b.rect(13, 16, 22, 4, cl[2]!); b.hline(13, 16, 22, cl[3]!); b.hline(13, 19, 22, cl[1]!); for (let x = 14; x < 34; x += 3) b.set(x, 17, P.brass[3]!); b.rect(20, 19, 8, 12, cl[2]!); b.vline(20, 19, 12, cl[3]!); b.vline(27, 19, 12, cl[1]!); for (let y = 20; y < 30; y += 3) b.set(23 + (y & 1), y, cl[3]!); b.hline(20, 25, 8, P.brass[3]!); b.hline(20, 26, 8, P.brass[1]!); for (let x = 20; x < 28; x += 2) { b.set(x, 31, P.brass[3]!); b.set(x, 32, cl[0]!); } }
  // candles, offering, flower sprig
  const flameAt = (x: number, y: number, k: number): void => { b.set(x, y - 1, P.fire[4]!); b.set(x, y - 2 - (f ^ k ? 1 : 0), P.fire[3]!); if (f ^ k) b.set(x + (k ? 1 : -1), y - 2, P.fire[2]!); b.set(x, y, P.fire[4]!); };
  const candle = (x: number, h: number, k: number): void => { b.rect(x, 15 - h, 3, h, pal.LINEN[3]!); b.vline(x, 15 - h, h, pal.LINEN[4]!); b.vline(x + 2, 15 - h, h, pal.LINEN[1]!); b.set(x + 1, 15 - h, pal.LINEN[2]!); b.hline(x - 1, 15, 5, P.brass[2]!); b.hline(x - 1, 14, 1, P.brass[3]!); flameAt(x + 1, 15 - h - 1, k); };
  candle(35, 7, 0); candle(30, 4, 1); if (v !== 1) candle(11, 5, 0);
  if (v === 0) { b.hline(22, 14, 8, P.clay[3]!); b.hline(23, 15, 6, P.clay[1]!); item(b, "apple", 23, 11, P, pal); item(b, "pear", 27, 11, P, pal); }
  else if (v === 1) { for (let i = 0; i < 5; i++) b.vline(24 + i, 8 - (i % 3), 6 + (i % 3), P.leaf[2 + (i & 1)]!); b.set(25, 7, P.bloomWhite[4]!); b.set(27, 6, P.bloomBlue[3]!); b.set(24, 8, P.bloomGold[3]!); item(b, "jar", 24, 13, P, pal);  }
  else if (v === 2) { b.rect(24, 12, 7, 3, P.brass[2]!); b.hline(24, 12, 7, P.brass[4]!); item(b, "coin", 25, 11, P, pal); item(b, "coin", 28, 10, P, pal); item(b, "coin", 26, 9, P, pal); }
  else { ball(b, 26, 10, 2.8, 3.6, S, { hard: true }); b.rect(24, 13, 5, 2, S[2]!); b.set(25, 9, S[4]!); b.set(26, 8, S[0]!); b.set(27, 8, S[0]!); }
  // ground offerings
  b.set(4, 43, P.bloomRed[3]!); b.set(5, 44, P.bloomRed[2]!); b.set(44, 43, P.bloomWhite[3]!);
  if (wxm > 0.4) { mossClump(b, 18, 38, 5, P.moss, 3); mossClump(b, 34, 20, 3, P.moss, 4); }
};
export { planksH };
