/** R props, part C: ruins and monuments (pillar, broken pillar, ruined arch, wall segment, statue, gravestone). */
import { ball, h2, bayer, SHADOW } from "./d-kit.ts";
import { type PR, type Painter, cylV, stoneRect, mossClump, contact } from "./r-props-kit.ts";
import type { Buf } from "./d-kit.ts";

/** Hanging ivy strand: zig-zag stem with leaf clusters, lit leaf tops. */
function ivy(b: Buf, x: number, y0: number, len: number, P: PR, seed: number): void {
  for (let j = 0; j < len; j++) {
    const xx = x + Math.round(Math.sin(j * 0.7 + seed) * 1.3); b.set(xx, y0 + j, P.leaf[1]!);
    if (j % 3 === 1) { b.set(xx - 1, y0 + j, P.leaf[3]!); b.set(xx + 1, y0 + j, P.leaf[2]!); b.set(xx, y0 + j + 1, P.leaf[2]!); b.set(xx - 1, y0 + j - 1, P.leaf[4]!); }
    if (j % 5 === 3) { b.set(xx + 2, y0 + j, P.leaf[3]!); b.set(xx + 2, y0 + j + 1, P.leaf[1]!); }
  }
}
function rubble(b: Buf, x: number, y: number, n: number, P: PR, seed: number): void {
  for (let i = 0; i < n; i++) { const rx = x + Math.floor(h2(i, seed, 1) * 12) - 6, ry = y - Math.floor(h2(i, seed, 2) * 3); const w = 2 + Math.floor(h2(i, seed, 3) * 3); b.rect(rx, ry, w, 2, P.stone[2]!); b.hline(rx, ry, w, P.stone[4]!); b.hline(rx, ry + 1, w, P.stone[0]!); }
}
const crack = (b: Buf, x: number, y: number, len: number, d: number, R: number[]): void => { for (let k = 0; k < len; k++) b.set(x + Math.round(k * d * 0.4 + (k % 2)), y + k, R[0]!); };

export const pillar: Painter = (c) => {
  const { b, P, v, wx } = c; const S = P.stone; contact(b, 12, 69, 11, 3, 0.42);
  // plinth
  b.rect(3, 62, 18, 7, S[2]!); b.hline(3, 62, 18, S[4]!); b.vline(3, 62, 7, S[3]!); b.vline(20, 62, 7, S[0]!); b.hline(3, 68, 18, S[0]!); b.hline(4, 65, 16, S[1]!); b.hline(4, 64, 15, S[3]!);
  b.rect(4, 59, 16, 3, S[3]!); b.hline(4, 59, 16, S[4]!); b.hline(5, 61, 15, S[1]!);
  // fluted shaft (drums)
  cylV(b, 12, 16, 59, 5.2, S, { tex: (x, y) => ((x - 7) % 3 === 0 ? -0.55 : 0) + (h2(x, y >> 3, v) > 0.88 ? -0.4 : 0) });
  for (let y = 26; y < 59; y += 11) for (let x = 7; x < 18; x++) if (b.has(x, y)) { b.set(x, y, S[0]!); b.set(x, y + 1, x < 10 ? S[4]! : S[3]!); }
  // capital
  b.rect(3, 6, 18, 3, S[3]!); b.hline(3, 6, 18, S[4]!); b.vline(3, 6, 3, S[4]!); b.hline(3, 8, 18, S[1]!); b.vline(20, 6, 3, S[1]!);
  for (let y = 9; y < 16; y++) { const hw = 7.2 - (y - 9) * 0.35; for (let x = Math.floor(12 - hw); x < Math.ceil(12 + hw); x++) { const nx = (x + 0.5 - 12) / hw; b.set(x, y, nx < -0.5 ? S[4]! : nx < 0.2 ? S[3]! : nx < 0.7 ? S[2]! : S[1]!); } }
  b.hline(8, 12, 8, S[1]!); b.set(9, 11, S[0]!); b.set(14, 11, S[0]!); b.hline(6, 15, 12, S[0]!);
  if (v === 2) { b.rect(15, 6, 6, 4, 0); b.set(15, 8, S[3]!); b.set(16, 9, S[1]!); for (let k = 0; k < 4; k++) b.set(17 + k, 10 + (k & 1), S[0]!); crack(b, 14, 20, 12, 1, S); rubble(b, 18, 69, 3, P, 4); }
  if (v === 1 || v === 3) { for (const sx of [5, 10, 16]) ivy(b, sx, 8, 12 + Math.floor(h2(sx, v, 2) * 18), P, sx + v); }
  if (v === 3) { for (let j = 0; j < 36; j += 2) { b.set(7 + ((j * 3) % 9), 20 + j, P.leaf[2]!); b.set(8 + ((j * 3) % 9), 21 + j, P.leaf[3]!); } }
  if (wx > 0.3) { mossClump(b, 4, 59, 6, P.mossStone.map((x) => x), 1); mossClump(b, 8, 65, 4, P.moss, 2); if (wx > 0.6) mossClump(b, 14, 30, 3, P.moss, 3); }
  if (wx > 0.45 && v === 0) crack(b, 15, 36, 9, 1, S);
};

export const pillar_broken: Painter = (c) => {
  const { b, P, v, wx } = c; const S = P.stone; contact(b, 12, 45, 12, 3, 0.42);
  b.rect(3, 38, 18, 7, S[2]!); b.hline(3, 38, 18, S[4]!); b.vline(3, 38, 7, S[3]!); b.vline(20, 38, 7, S[0]!); b.hline(3, 44, 18, S[0]!); b.hline(4, 41, 16, S[1]!); b.rect(4, 36, 16, 2, S[3]!); b.hline(4, 36, 16, S[4]!);
  const top = 14 + (v % 3) * 3; // jagged break
  for (let y = top - 3; y <= 36; y++) for (let x = 7; x < 17; x++) { const jag = top + Math.round((h2(x, v, 5) - 0.3) * 6) + (x > 12 ? 2 : 0); if (y < jag) continue; const nx = (x + 0.5 - 12) / 5.2; let i = Math.round(2.2 - nx * 1.9); if ((x - 7) % 3 === 0) i--; if (nx < -0.8) i = 4; i = Math.max(0, Math.min(4, i)); b.set(x, y, S[i]!); if (y === jag) b.set(x, y, S[4]!); else if (y === jag + 1) b.set(x, y, nx > 0.2 ? S[1]! : S[3]!); }
  if (c.v !== 3) for (let y = top + 8; y < 36; y += 11) for (let x = 7; x < 17; x++) if (b.has(x, y)) { b.set(x, y, S[0]!); b.set(x, y + 1, S[3]!); }
  // fallen drum lying in front
  const fx = v % 2 ? 2 : 11; const fy = 33;
  for (let x = fx; x < fx + 11; x++) for (let y = fy; y < fy + 7; y++) { const ny = (y + 0.5 - (fy + 3.5)) / 3.5; let i = Math.round(2.4 - ny * 1.9); if ((x - fx) % 3 === 1) i--; i = Math.max(0, Math.min(4, i)); b.set(x, y, S[i]!); }
  for (let y = fy; y < fy + 7; y++) { const ny = (y + 0.5 - (fy + 3.5)) / 3.5; if (Math.abs(ny) < 1) { b.set(fx, y, S[4]!); b.set(fx + 1, y, Math.abs(ny) < 0.5 ? S[3]! : S[2]!); } }
  b.hline(fx, fy + 7, 11, S[0]!);
  rubble(b, 20 - fx / 2, 45, 4, P, v + 3); if (wx > 0.3) { mossClump(b, fx + 3, fy, 5, P.moss, 1); mossClump(b, 5, 36, 4, P.moss, 2); }
  if (v === 1) ivy(b, 9, top + 3, 12, P, 2);
};

export const arch: Painter = (c) => {
  const { b, P, v, wx } = c; const S = P.stone; contact(b, 36, 93, 33, 3.2, 0.42); b.shadow(12, 92, 12, 3, 0.2); b.shadow(60, 92, 12, 3, 0.2);
  const cx = 36, cy = 34, ri = 17, ro = 25; const flip = v & 1; // v: which side has fallen
  const jag = (x: number): number => Math.floor(h2(x >> 1, v, 7) * 5);
  const brokenLeft = !flip;
  const broken = (x: number, y: number): boolean => { const sx = brokenLeft ? x : 71 - x; return sx < 28 + (v >> 1) * 4 + jag(sx) + (y < 12 ? 2 : 0); };
  // ring
  for (let y = 4; y <= cy; y++) for (let x = cx - ro; x <= cx + ro; x++) {
    const dx = x + 0.5 - cx, dy = cy - (y + 0.5); const r = Math.hypot(dx, dy); if (r < ri || r > ro || broken(x, y)) continue;
    const th = Math.atan2(dy, dx); const blk = Math.floor(th * 13 / Math.PI); const tone = h2(blk, 4, 9); let i = 2 + (th > 2.1 ? 1 : 0) - (th < 0.9 ? 1 : 0); if (tone > 0.78) i++; else if (tone < 0.18) i--;
    if (r > ro - 1.3) i = 4; else if (r < ri + 1.2) i = 0; else { const th2 = Math.atan2(dy, dx - 0.5 * Math.sign(dx || 1)); if (Math.floor(th2 * 13 / Math.PI) !== blk) i = 1; }
    if (Math.abs(th - Math.PI / 2) < 0.09 && r > ro - 6) i = Math.min(4, i + 1);
    b.set(x, y, S[Math.max(0, Math.min(4, i))]!);
  }
  const pier = (x0: number, top: number, seed: number, jagged: boolean): void => {
    stoneRect(b, x0, top, 16, 93 - top, S, seed, wx, P.moss, 6);
    for (let y = top; y < 93; y++) { b.set(x0, y, S[4]!); b.set(x0 + 1, y, S[3]!); b.set(x0 + 15, y, S[0]!); b.set(x0 + 14, y, S[1]!); }
    if (jagged) for (let x = x0; x < x0 + 16; x++) { const cut = Math.floor(h2(x, seed, 4) * 7); for (let y = top; y < top + cut; y++) b.set(x, y, 0); b.set(x, top + cut, S[4]!); if (cut > 3) b.set(x, top + cut + 1, S[3]!); }
    b.rect(x0 - 2, 88, 20, 5, S[2]!); b.hline(x0 - 2, 88, 20, S[4]!); b.hline(x0 - 2, 92, 20, S[0]!); b.vline(x0 - 2, 88, 5, S[3]!); b.vline(x0 + 17, 88, 5, S[0]!);
  };
  const brTop = 44 + (v >> 1) * 10;
  if (brokenLeft) { pier(3, brTop, 3, true); pier(53, 36, 9, false); } else { pier(3, 36, 3, false); pier(53, brTop, 9, true); }
  // intact side: impost block where the ring springs
  const ix = brokenLeft ? 51 : 1; b.rect(ix, 31, 20, 5, S[3]!); b.hline(ix, 31, 20, S[4]!); b.hline(ix, 35, 20, S[0]!); b.vline(ix, 31, 5, S[4]!); b.vline(ix + 19, 31, 5, S[1]!); b.hline(ix + 1, 33, 18, S[2]!);
  rubble(b, 14, 93, 6, P, v + 1); rubble(b, 58, 93, 6, P, v + 4); rubble(b, 36, 93, 3, P, v + 7);
  // ivy: more with weathering
  const n = 2 + Math.round(wx * 4); for (let k = 0; k < n; k++) { const ix2 = brokenLeft ? 56 + k * 3 : 6 + k * 3; ivy(b, ix2, 36 + (k % 2) * 4, 18 + Math.floor(h2(k, v, 3) * 22), P, k + v); }
  for (let k = 0; k < 2 + Math.round(wx * 3); k++) { const ix3 = 22 + k * 8 + (flip ? 4 : 0); const y0 = Math.round(cy - Math.sqrt(Math.max(0, ro * ro - (ix3 - cx) ** 2))) + 6; if (!broken(ix3, y0) && b.has(ix3, y0 - 3)) ivy(b, ix3, y0, 6 + Math.floor(h2(k, v, 4) * 8), P, k); }
  if (wx > 0.3) { mossClump(b, 4, 36, 5, P.moss, 1); mossClump(b, 56, 56, 4, P.moss, 2); }
};

export const wall_ruin: Painter = (c) => {
  const { b, P, v, wx, conn } = c; const S = P.cobble; const n = (conn & 1) !== 0, e = (conn & 2) !== 0, s = (conn & 4) !== 0, w = (conn & 8) !== 0;
  contact(b, 24, 45, 24, 3, 0.4); const fy1 = 45, fy0 = 27, tD = 7;
  const cut = (x: number): number => { let k = Math.round(h2(x >> 2, v, 6) * 6 + h2(x, v, 7) * 2); if (v === 2) k = Math.round((Math.sin(x * 0.2 + 1) + 1) * 4); if (!w) k = Math.max(k, Math.round(9 - x * 0.8)); if (!e) k = Math.max(k, Math.round(9 - (47 - x) * 0.8)); return Math.max(0, Math.min(15, k)); };
  for (let x = 0; x < 48; x++) {
    const k = cut(x); const yFront = fy0 + k;
    for (let y = yFront; y < fy1; y++) { const idx = y - fy0; const course = Math.floor(idx / 5); const seam = Math.floor((x + (course & 1) * 4 + course * 3) / 8); const tone = h2(seam, course, 21 + v); let i = tone > 0.72 ? 3 : tone < 0.22 ? 1 : 2; if (idx % 5 === 4) i = Math.max(0, i - 1); else if (idx % 5 === 0) i = Math.min(4, i + 1); if ((x + (course & 1) * 4 + course * 3) % 8 === 7) i = 0; b.set(x, y, S[i]!); }
    if (k < 8 && k < tD + 4) { const top0 = fy0 - tD + Math.round(k * 0.5); for (let y = top0; y < yFront; y++) { const row = Math.floor((y - top0) / 3); let i = y === top0 ? 4 : 3; if (y > top0 && (x + row * 4) % 10 === 0) i = 2; if (y === yFront - 1) i = 2; b.set(x, y, S[i]!); } }
    else { b.set(x, yFront, S[4]!); if (h2(x, v, 3) > 0.5) b.set(x, yFront - 1, S[3]!); }
  }
  for (let y = fy0; y < fy1; y++) { if (!w) { for (let x = 0; x < 6; x++) if (b.has(x, y)) { b.set(x, y, S[Math.min(4, (y + x) % 3 === 0 ? 3 : 2)]!); break; } } }
  // open ends show the thick side face in shade
  if (!e) for (let y = 20; y < fy1; y++) for (let x = 36; x < 48; x++) if (b.has(x, y) && !b.has(x + 1, y)) { b.set(x, y, S[0]!); b.set(x - 1, y, S[1]!); }
  if (n) { for (let y = 2; y < fy0 - 1; y++) for (let x = 19; x < 29; x++) { const edge = x === 19 ? 4 : x >= 27 ? 1 : 3; let i = edge; if (x > 19 && x < 27 && (x + y) % 6 === 0) i = 2; if (y === 2 + Math.floor(h2(x, v, 8) * 3)) i = 4; if (y < 2 + Math.floor(h2(x, v, 8) * 3)) continue; b.set(x, y, S[i]!); } }
  if (s) { for (let y = fy0 + 4; y < 47; y++) for (let x = 19; x < 29; x++) { let i = x === 19 ? 4 : x >= 27 ? 0 : 3; if (y > fy0 + 4 && y < 47 && (x + y) % 6 === 0 && x > 19 && x < 27) i = 2; if (y === fy0 + 4) i = 4; b.set(x, y, S[i]!); } for (let x = 19; x < 29; x++) b.set(x, 46, S[0]!); }
  if (wx > 0.15) { for (let k = 0; k < 4; k++) { const x = 3 + Math.floor(h2(k, v, 31) * 40); if (b.has(x, fy0 - 6 + 1)) mossClump(b, x, fy0 - 6 + 1, 3 + (k & 1), P.moss, k); else { const y0 = fy0 + cut(x); mossClump(b, x, y0, 3 + (k & 1), P.moss, k); } } }
  if (wx > 0.35) { const g = v % 2 ? 10 : 30; for (let j = 0; j < 7; j++) { b.set(g + Math.round(Math.sin(j) * 1.2), fy0 + cut(g) + j, P.leaf[2]!); if (j % 2) b.set(g + 1, fy0 + cut(g) + j, P.leaf[3]!); } }
  // spill of fallen stones at the foot
  for (let k = 0; k < 4; k++) { const rx = 2 + Math.floor(h2(k, v, 41) * 42), ry = 44 + (k & 1); b.rect(rx, ry, 3, 2, S[2]!); b.hline(rx, ry, 3, S[4]!); b.hline(rx, ry + 1, 3, S[0]!); }
  if ((conn & 15) === 0) { /* free-standing piece: crumbled both ends already */ }
  void bayer; void SHADOW;
};

export const statue: Painter = (c) => {
  const { b, P, v, wx } = c; const Sm = P.cobble; contact(b, 12, 69, 11, 3, 0.42);
  // plinth: two tiers with a moulding
  b.rect(3, 62, 18, 7, Sm[2]!); b.hline(3, 62, 18, Sm[4]!); b.vline(3, 62, 7, Sm[3]!); b.vline(20, 62, 7, Sm[0]!); b.hline(3, 68, 18, Sm[0]!); b.hline(5, 65, 14, Sm[1]!); b.hline(5, 64, 14, Sm[3]!);
  b.rect(5, 54, 14, 8, Sm[3]!); b.hline(4, 53, 16, Sm[4]!); b.hline(4, 54, 16, Sm[3]!); b.vline(5, 55, 7, Sm[4]!); b.vline(18, 55, 7, Sm[1]!); b.hline(5, 61, 14, Sm[1]!);
  for (let x = 7; x < 17; x += 3) b.set(x, 58, Sm[2]!); b.rect(9, 56, 6, 3, Sm[2]!); b.hline(9, 56, 6, Sm[1]!);
  const Fg = P.stone;
  // robe / body
  cylV(b, 12, 23, 53, 6, Fg, { prof: (y) => (y < 27 ? -(27 - y) * 0.75 : y < 31 ? 0 : y < 40 ? -0.9 : -0.2 + (y - 40) * 0.1) });
  for (const [fx, f0] of [[9, 36], [13, 33], [16, 38]] as const) for (let y = f0; y < 53; y++) if (b.has(fx, y)) b.set(fx, y, Fg[1]!);
  b.hline(6, 53, 12, Fg[0]!);
  if (v === 0) { // knight at rest: both hands on a pommel, helmed
    b.rect(11, 30, 3, 2, Fg[3]!); b.rect(10, 32, 5, 1, Fg[4]!); b.vline(12, 33, 20, Fg[3]!); b.vline(13, 33, 20, Fg[1]!); b.rect(8, 35, 9, 1, Fg[3]!); b.hline(8, 36, 9, Fg[0]!);
    ball(b, 12, 20, 3.6, 4, Fg, { hard: true }); b.hline(10, 21, 5, Fg[0]!); b.vline(12, 17, 3, Fg[1]!); b.set(9, 17, Fg[4]!); b.hline(9, 15, 7, Fg[4]!); b.set(12, 14, Fg[3]!);
    b.rect(5, 28, 3, 6, Fg[2]!); b.rect(17, 28, 3, 6, Fg[1]!); // mantle
  } else if (v === 1) { // robed figure offering a bowl
    ball(b, 12, 20, 3.2, 3.8, Fg, { hard: true }); b.set(10, 20, Fg[1]!); b.set(14, 20, Fg[1]!); b.hline(11, 23, 3, Fg[1]!); b.hline(9, 16, 7, Fg[4]!); b.hline(8, 17, 2, Fg[3]!); b.line(8, 18, 8, 26, Fg[2]!); b.line(16, 18, 16, 26, Fg[1]!);
    b.rect(3, 33, 9, 2, Fg[3]!); b.hline(3, 33, 9, Fg[4]!); b.rect(1, 34, 3, 2, Fg[2]!); b.rect(0, 33, 6, 1, Fg[4]!); b.hline(0, 36, 6, Fg[0]!); b.rect(17, 31, 4, 3, Fg[2]!);
  } else if (v === 2) { // hooded figure with a lantern
    ball(b, 12, 21, 4.2, 5, Fg, { hard: true }); b.rect(10, 20, 5, 4, Fg[0]!); b.set(11, 21, Fg[1]!); b.hline(9, 16, 7, Fg[4]!); b.line(7, 22, 7, 28, Fg[3]!);
    b.rect(4, 33, 4, 2, Fg[3]!); b.vline(3, 35, 5, Fg[2]!); b.rect(1, 40, 6, 6, Fg[1]!); b.hline(1, 40, 6, Fg[3]!); b.rect(2, 41, 4, 4, Fg[0]!); b.set(3, 43, P.ember[3]!); b.set(4, 43, P.ember[2]!); b.hline(2, 46, 4, Fg[2]!);
    b.rect(17, 31, 3, 7, Fg[1]!);
  } else { // headless, arm broken, vine-wrapped; head fallen at the plinth
    b.rect(10, 24, 5, 4, Fg[2]!); b.hline(10, 24, 5, Fg[4]!); b.set(14, 24, 0); b.set(10, 24, 0); b.set(12, 23, Fg[3]!);
    b.rect(5, 28, 4, 4, Fg[2]!); b.set(4, 30, 0); b.rect(17, 29, 2, 7, Fg[1]!); b.set(18, 36, 0);
    ball(b, 4, 51, 3.4, 3.6, Fg, { hard: true }); b.set(2, 51, Fg[4]!); b.hline(3, 54, 4, Fg[0]!);
    for (let j = 0; j < 24; j++) b.set(9 + Math.round(Math.sin(j * 0.5) * 3) + (j >> 2), 28 + j, P.leaf[2 + (j & 1)]!);
  }
  if (wx > 0.3) { mossClump(b, 8, 27, 4, P.moss, 1); mossClump(b, 5, 61, 5, P.moss, 2); if (wx > 0.55) { mossClump(b, 14, 41, 3, P.moss, 3); b.set(9, 20, P.moss[2]!); } }
  if (wx > 0.45) { for (let k = 0; k < 3; k++) { const px = 8 + Math.floor(h2(k, v, 50) * 8), py = 34 + Math.floor(h2(k, v, 51) * 14); if (b.has(px, py)) { b.set(px, py, Fg[0]!); b.set(px + 1, py + 1, Fg[1]!); } } }
};

export const gravestone: Painter = (c) => {
  const { b, P, v, wx } = c; const S = P.stone; contact(b, 12, 45, 11, 3, 0.4);
  // earth mound with grass and a sprig of flowers
  for (let y = 38; y < 46; y++) for (let x = 2; x < 22; x++) { const d = ((x - 12) / 10) ** 2 + ((y - 43) / 4.2) ** 2; if (d < 1) b.set(x, y, d > 0.7 ? (x < 12 ? P.dirt[3]! : P.dirt[1]!) : (h2(x, y, 4) > 0.8 ? P.dirt[3]! : P.dirt[2]!)); }
  for (const gx of [4, 8, 16, 19]) { b.vline(gx, 40 + (gx & 1), 3, P.moss[3]!); b.set(gx - 1, 41, P.moss[2]!); b.set(gx + 1, 40, P.moss[4]!); }
  const slab = (x0: number, y0: number, w: number, h: number, round: number, lean: number): void => {
    for (let y = y0; y < 41; y++) { const off = Math.round(lean * (41 - y) / 14); const t = y - y0; const inset = t < round ? Math.round(round - Math.sqrt(Math.max(0, round * round - (round - t) ** 2))) : 0;
      for (let x = x0 + off + inset; x < x0 + off + w - inset; x++) { let i = 3; const lx = x - (x0 + off); if (t === 0 || (t < round && x === x0 + off + inset)) i = 4; if (lx >= w - 2 - inset) i = 1; else if (lx === 0 || lx === 1 && t > round) i = 4; if ((x + y * 3) % 9 === 0 && lx > 1 && lx < w - 3) i = 2; b.set(x, y, S[i]!); if (t === h - 1 || y === 40) b.set(x, y, S[0]!); }
    }
  };
  if (v === 0) { // Latin cross with a ring carved at the crossing
    slab(7, 33, 10, 8, 0, 0); b.rect(10, 8, 4, 26, S[3]!); b.vline(10, 8, 26, S[4]!); b.vline(13, 9, 25, S[1]!); b.rect(4, 14, 16, 4, S[3]!); b.hline(4, 14, 16, S[4]!); b.vline(4, 14, 4, S[4]!); b.hline(4, 17, 16, S[1]!); b.vline(19, 15, 3, S[1]!); b.hline(10, 8, 4, S[4]!);
    for (let a = 0; a < 12; a++) { const an = a * Math.PI / 6; b.set(12 + Math.round(Math.cos(an) * 4), 16 + Math.round(Math.sin(an) * 3), S[2]!); } b.set(12, 25, S[1]!); b.set(12, 28, S[1]!);
  } else if (v === 1) { slab(6, 12, 12, 29, 6, 0); b.vline(12, 20, 8, S[2]!); b.hline(9, 23, 7, S[2]!); b.hline(8, 30, 9, S[1]!); b.hline(9, 33, 7, S[1]!); b.set(12, 18, S[1]!); b.set(13, 18, S[1]!); }
  else if (v === 2) { slab(8, 14, 10, 27, 3, 4); crack(b, 10, 26, 9, 1, S); b.rect(14, 39, 4, 2, S[2]!); b.set(15, 39, S[4]!); b.rect(5, 38, 4, 3, S[1]!); }
  else { slab(8, 4, 8, 37, 8, 0); for (let y = 9; y < 36; y += 3) b.hline(10, y, 4, S[2]!); b.set(7, 41, P.bloomRed[3]!); b.set(6, 42, P.bloomRed[2]!); b.set(18, 41, P.bloomWhite[4]!); b.set(19, 42, P.bloomGold[3]!); b.set(5, 43, P.bloomBlue[3]!); }
  if (v !== 3) { b.set(6, 42, P.bloomWhite[4]!); b.set(7, 41, P.bloomWhite[3]!); b.set(17, 43, P.bloomBlue[3]!); }
  if (wx > 0.25) { mossClump(b, 7, 36, 5, P.moss, 1); if (wx > 0.55 && v !== 2) mossClump(b, 10, 17, 3, P.moss, 2); }
};
function crackNone(): void { /* placeholder to keep crack exported usage tidy */ }
void crackNone; void ball;
