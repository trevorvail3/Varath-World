/** Style A props: every PropKind, hand-pattern painted at native 16px tile scale. */
import { PROP_SHAPES, type PropKind } from "../types.ts";
import type { Sprite } from "../kit.ts";
import { Buf, H, R, mixH, selout, type Ramp } from "./a-pal.ts";
import { box, flame, groundShadow, leafBlob, planksH, planksV, shingles, stoneBlocks } from "./a-draw.ts";

const AUTUMN: Ramp = ["#4a1e30", "#8e2f2a", "#cf5e22", "#f09a30", "#ffd868"];
const BARK: Ramp = ["#2a2030", "#4a3a46", "#6e5c62", "#9a8884", "#c4b4a8"];
const IRON: Ramp = R.steel;

export function prop(kind: PropKind, v: number, f: number): Sprite {
  const sh = PROP_SHAPES[kind]; const w = sh.w * 16, h = (sh.h + sh.up) * 16; const b = new Buf(w, h); let shadow: [number, number, number, number, number] | null = null; let outline = true;
  const g = (cx: number, cy: number, rx: number, ry: number, a = 80): void => { shadow = [cx, cy, rx, ry, a]; };
  switch (kind) {
    case "tree_oak": oak(b, v, f); g(16, 46, 14, 3); break;
    case "tree_pine": pine(b, v, f); g(8, 46, 8, 2.5); break;
    case "tree_dead": dead(b, v); g(8, 46, 7, 2.5); break;
    case "stump": stump(b); g(8, 14, 7, 2); break;
    case "log": log(b, v); g(16, 14, 14, 2); break;
    case "bush": case "bush_berry": bush(b, v, f, kind === "bush_berry"); g(8, 14, 7, 2); break;
    case "flowers": flowers(b, v, f); outline = false; break;
    case "tuft": tuft(b, v, f); outline = false; break;
    case "pebbles": pebbles(b, v); g(8, 13, 6, 1.5, 50); break;
    case "mushrooms": mushrooms(b, v); g(8, 13, 5, 1.5, 50); break;
    case "reeds": reeds(b, v, f); outline = false; break;
    case "rock": rock(b, v, false); g(8, 14, 7, 2); break;
    case "ore_node": rock(b, v, true); g(8, 14, 7, 2); break;
    case "fishing_spot": fishing(b, f); outline = false; break;
    case "fence": fence(b, v); g(8, 14, 8, 1.5, 60); break;
    case "fence_post": fencePost(b, v); g(8, 14, 5, 1.5, 60); break;
    case "gate": gate(b); g(8, 14, 8, 1.5, 60); break;
    case "crate": crate(b, v); g(8, 14, 7, 2); break;
    case "barrel": barrel(b, v); g(8, 14, 7, 2); break;
    case "sack": sack(b, v); g(8, 14, 6, 1.5); break;
    case "hay": hay(b, v); g(8, 14, 7, 2); break;
    case "sign": sign(b, v); g(8, 30, 6, 1.5); break;
    case "well": well(b, f); g(16, 45, 15, 3); break;
    case "bench": bench(b); g(16, 14, 14, 2); break;
    case "stall_food": case "stall_goods": stall(b, kind === "stall_food", v, f); g(24, 46, 22, 2.5); break;
    case "anvil": anvil(b); g(8, 14, 6, 2); break;
    case "forge": forge(b, f); g(16, 30, 15, 2.5); break;
    case "cookfire": cookfire(b, f); g(8, 14, 7, 2, 60); break;
    case "campfire": campfire(b, f); g(8, 14, 7, 2, 60); break;
    case "torch": torch(b, f); g(8, 30, 5, 1.5, 60); break;
    case "banner": banner(b, f); g(8, 46, 6, 1.5, 60); break;
    case "lamp_post": lamp(b, f); g(8, 46, 6, 1.5, 60); break;
    case "pillar": pillar(b, v, false); g(8, 46, 8, 2); break;
    case "pillar_broken": pillar(b, v, true); g(8, 30, 8, 2); break;
    case "arch": arch(b, v); g(24, 62, 22, 2.5); break;
    case "wall_ruin": wallRuin(b, v); g(16, 30, 15, 2); break;
    case "statue": statue(b, v); g(8, 46, 8, 2); break;
    case "gravestone": grave(b, v); g(8, 30, 7, 1.5); break;
    case "cart": cart(b, v); g(16, 30, 14, 2); break;
    case "bridge": bridge(b); outline = false; break;
  }
  if (outline) selout(b);
  if (shadow) groundShadow(b, ...(shadow as [number, number, number, number, number]));
  return { c: b.toCanvas(), ax: w >> 1, ay: h };
}

// ---------- trees & plants ----------
function oak(b: Buf, v: number, f: number): void {
  const leaf = v === 3 ? AUTUMN : R.leaf; const wd = R.wood;
  // roots + trunk
  b.rect(12, 36, 8, 12, wd[2]!).rect(11, 44, 10, 4, wd[2]!).rect(9, 46, 3, 2, wd[2]!).rect(20, 46, 3, 2, wd[2]!);
  b.vl(12, 36, 12, wd[3]!).vl(13, 36, 11, wd[3]!).vl(18, 36, 12, wd[1]!).vl(19, 36, 12, wd[1]!).vl(11, 44, 4, wd[3]!).vl(20, 44, 4, wd[1]!).hl(9, 47, 14, wd[1]!);
  for (let i = 0; i < 6; i++) b.set(14 + H(4, v, i), 37 + i * 2, wd[1]!).set(13, 38 + i * 2 + (i & 1), wd[4]!);
  b.rect(14, 41, 2, 3, wd[0]!); // knot hole
  const cl: [number, number, number][] = [[16, 6, 7 + (v & 1)], [10, 12, 8], [22, 12, 8], [7, 21, 7], [25, 21, 7], [16, 17, 10], [10, 29, 7], [22, 29, 7], [16, 31, 7]];
  cl.sort((a, c) => a[1] - c[1]);
  cl.forEach(([cx, cy, r], i) => { const dx = f && cy < 22 ? (i & 1 ? 1 : 0) : 0; leafBlob(b, cx + dx + (H(3, v, i) - 1), cy + (H(3, v, i, 2) - 1), r, leaf, v * 31 + i, v === 2 && i % 3 === 0 ? "#f0d8e8" : undefined); });
  if (v !== 3) b.set(8, 33, leaf[0]!).set(9, 34, leaf[0]!); // underside gaps show dark
}
function pine(b: Buf, v: number, f: number): void {
  const p = R.pine; b.rect(6, 42, 4, 6, R.wood[2]!).vl(6, 42, 6, R.wood[3]!).vl(9, 42, 6, R.wood[1]!).hl(5, 47, 6, R.wood[1]!);
  const tiers: [number, number, number][] = [[1, 12, 4], [8, 20, 5.5], [15, 29, 6.5], [23, 38, 7.5], [31, 46, 7.5]];
  tiers.forEach(([y0, y1, hw], ti) => {
    const sw = f && ti < 2 ? 1 : 0;
    for (let y = y0; y <= y1; y++) {
      const t = (y - y0) / (y1 - y0); const half = Math.round(0.5 + t * hw); const last = y >= y1 - 1, last2 = y >= y1 - 2;
      for (let x = -half; x <= half; x++) {
        const edge = Math.abs(x) >= half; if (last && ((x + ti + v) & 1) && Math.abs(x) > 1) continue;
        let c = x < -half * 0.3 ? p[3]! : x > half * 0.35 ? p[1]! : p[2]!;
        if (last2) c = x < -half * 0.3 ? p[2]! : p[1]!; if (last) c = p[0]!;
        if (edge && x < 0 && ((y + ti) % 3 === 0)) c = p[4]!;
        if (!last && !edge && H(9, x, y, ti, v) === 0) c = x > 0 ? p[0]! : p[3]!;
        b.set(8 + x + sw * (y < y0 + 8 ? 1 : 0), y, c);
      }
    }
    b.set(8 - Math.round(hw * 0.5) + sw, y1 - 3, p[4]!);
  });
}
function dead(b: Buf, v: number): void {
  const w = BARK; b.rect(6, 28, 5, 20, w[2]!).rect(5, 44, 7, 4, w[2]!).vl(6, 28, 20, w[3]!).vl(10, 28, 20, w[1]!).vl(11, 44, 4, w[1]!).vl(5, 44, 4, w[3]!).hl(4, 47, 9, w[1]!);
  b.rect(7, 20, 4, 8, w[2]!).vl(7, 20, 8, w[3]!).vl(10, 20, 8, w[1]!).rect(7, 12, 3, 8, w[2]!).vl(7, 12, 8, w[3]!).vl(9, 12, 8, w[1]!);
  const br = v & 1 ? 1 : -1; b.line(8, 22, 8 - 6 * br, 14, w[2]!).line(9, 22, 9 - 6 * br, 14, w[1]!).line(8 - 6 * br, 14, 8 - 8 * br, 8, w[2]!).line(8, 14, 8 + 5 * br, 8, w[2]!).line(8 + 5 * br, 8, 8 + 6 * br, 3, w[2]!).line(8, 12, 8, 2, w[2]!);
  b.line(8 - 6 * br, 14, 8 - 9 * br, 14, w[3]!).line(8 + 5 * br, 8, 8 + 8 * br, 9, w[2]!).line(8, 30, 8 + 6 * br, 25, w[2]!).line(8 + 6 * br, 25, 8 + 8 * br, 21, w[3]!);
  b.rect(7, 34, 2, 3, w[0]!); for (let i = 0; i < 8; i++) b.set(6 + H(5, v, i), 30 + i * 2, w[1]!);
  b.set(5, 40, "#4f8a3c").set(5, 41, "#2d6b3c").set(6, 41, "#6aa845");
}
function stump(b: Buf): void {
  const w = R.wood; b.rect(2, 8, 12, 6, w[2]!).vl(2, 8, 6, w[3]!).vl(13, 8, 6, w[1]!).vl(12, 8, 6, w[1]!).hl(2, 13, 12, w[1]!).rect(1, 12, 3, 2, w[2]!).rect(12, 12, 3, 2, w[1]!);
  for (let i = 0; i < 5; i++) b.set(4 + i * 2, 9 + (i & 1) * 2, w[1]!);
  b.ell(8, 7, 6, 3, w[3]!).ell(8, 7, 5, 2.2, w[4]!).ell(8, 7, 3.4, 1.4, w[3]!).ell(8, 7, 1.6, 0.6, w[2]!).set(8, 7, w[1]!); b.set(4, 6, w[4]!).set(5, 5, "#fff0c0");
  b.set(3, 9, "#4f8a3c").set(4, 9, "#6aa845").set(3, 10, "#2d6b3c");
}
function log(b: Buf, v: number): void {
  const w = R.wood; for (let y = 6; y <= 13; y++) { const c = y === 6 ? w[3]! : y < 9 ? w[2]! : y < 12 ? mixH(w[2]!, w[1]!, 0.5) : w[1]!; b.hl(5, y, 22, c); }
  for (let i = 0; i < 9; i++) b.set(8 + i * 2 + (i & 1), 7 + H(5, v, i), w[1]!).set(7 + i * 2, 9 + (i % 3), w[3]!);
  b.hl(5, 7, 22, w[3]!).set(26, 6, w[2]!); b.rect(18, 3, 3, 3, w[2]!).hl(18, 3, 3, w[4]!).vl(20, 3, 3, w[1]!);
  b.ell(5, 10, 3, 4.2, w[3]!).ell(5, 10, 2.2, 3.2, w[4]!).ell(5, 10, 1.4, 2, w[3]!).set(5, 10, w[1]!);
  b.set(12, 6, "#4f8a3c").set(13, 6, "#6aa845").set(14, 6, "#4f8a3c").set(24, 7, "#6aa845").set(25, 7, "#2d6b3c");
}
function bush(b: Buf, v: number, f: number, berry: boolean): void {
  const l = R.leaf; const dx = f ? 1 : 0;
  leafBlob(b, 5, 10, 5, l, v + 1); leafBlob(b, 11, 10, 5, l, v + 2); leafBlob(b, 8 + dx, 7, 5, l, v + 3);
  if (berry) for (let i = 0; i < 6; i++) { const x = 3 + H(10, v, i), y = 6 + H(7, v, i, 1); b.rect(x, y, 2, 2, R.fire[1]!).set(x, y, R.fire[3]!).set(x + 1, y + 1, "#7a1a34"); }
  else for (let i = 0; i < 3; i++) b.set(3 + H(10, v, i, 5), 5 + H(7, v, i, 6), l[4]!);
}
function flowers(b: Buf, v: number, f: number): void {
  const cols = [["#e8484a", "#ffb0a0"], ["#f6cc3c", "#fff6a8"], ["#f4f0ff", "#c8c0f0"], ["#9a6ae0", "#d8b8ff"]];
  for (let i = 0; i < 4; i++) {
    const x = 2 + H(12, v, i), y = 5 + H(8, v, i, 3), c = cols[(v + i) & 3]!; const sx = f && i & 1 ? 1 : 0;
    b.vl(x, y + 1, 4, R.grass[2]!).set(x - 1, y + 3, R.grass[3]!).set(x + 1, y + 4, R.grass[3]!);
    b.set(x - 1 + sx, y, c[0]!).set(x + 1 + sx, y, c[0]!).set(x + sx, y - 1, c[1]!).set(x + sx, y + 1, c[0]!).set(x + sx, y, "#f6cc3c");
    b.set(x, y + 5, R.grass[1]!);
  }
}
function tuft(b: Buf, v: number, f: number): void {
  const g = R.grass; for (let i = 0; i < 6; i++) {
    const x = 3 + i * 2 + (H(2, v, i)), hh = 3 + H(4, v, i, 2), s = f && i & 1 ? 1 : 0;
    for (let k = 0; k < hh; k++) b.set(x + (k > hh - 2 ? s : 0), 14 - k, k === hh - 1 ? g[4]! : k > 1 ? g[3]! : g[2]!);
    b.set(x + 1, 14, g[1]!);
  }
}
function pebbles(b: Buf, v: number): void {
  const s = R.stone; for (let i = 0; i < 3; i++) { const x = 2 + i * 4 + H(2, v, i), y = 8 + H(4, v, i, 1), w = 3 + H(2, v, i, 2); b.rect(x, y, w, 2, s[2]!).hl(x, y, w, s[3]!).hl(x + 1, y + 2, w - 1, s[1]!).set(x, y, s[4]!).set(x - 1, y + 1, s[2]!); }
}
function mushrooms(b: Buf, v: number): void {
  for (let i = 0; i < 3; i++) {
    const x = 3 + i * 4 + H(2, v, i), y = 8 + H(3, v, i, 1), red = (v + i) % 2 === 0; const cap = red ? ["#7a1a34", "#d8402a", "#f07a50"] : ["#5a3030", "#8c5a36", "#bb8848"]; const sz = i === 1 ? 2 : 1;
    b.rect(x + 1, y + 2, 2, 3, "#e8d8b8").set(x + 1, y + 3, "#b8a088");
    b.rect(x - sz + 1, y, 2 * sz + 2, 2, cap[1]!).hl(x - sz + 2, y - 1, 2 * sz, cap[2]!).hl(x - sz + 1, y + 1, 2 * sz + 2, cap[0]!);
    if (red) b.set(x + 1, y, "#fff4d8").set(x + 2 + sz - 1, y + 1, "#fff4d8");
  }
}
function reeds(b: Buf, v: number, f: number): void {
  const g = R.leaf; for (let i = 0; i < 7; i++) {
    const x = 2 + i * 2 + (i & 1), hh = 14 + H(14, v, i), s = f ? (i & 1 ? 1 : -1) : 0; const cat = i % 3 === 0;
    for (let k = 0; k < hh; k++) { const t = k / hh; b.set(x + Math.round(t * t * s), 30 - k, k > hh * 0.6 ? g[3]! : g[2]!); if (k % 5 === 4) b.set(x + 1 + Math.round(t * t * s), 30 - k, g[1]!); }
    if (cat) { const cx = x + s, cy = 30 - hh; b.rect(cx, cy - 1, 2, 5, "#7a4a2a").vl(cx, cy - 1, 5, "#b8783a").set(cx, cy - 2, "#d8a86a"); }
    b.set(x, 30, g[1]!).set(x + 1, 30, g[0]!);
  }
}
function rock(b: Buf, v: number, ore: boolean): void {
  const s = ore ? ["#1f1c38", "#3a3a5c", "#5e6284", "#8a90ae", "#c4c8dc"] : R.stone;
  const prof: number[][] = [[3, 12], [2, 13], [2, 13], [3, 12]]; const pr = prof[v & 3]!;
  for (let y = 4; y <= 13; y++) {
    const t = (y - 4) / 9; const l = y < 6 ? pr[0]! + 3 - y + 4 : Math.max(1, pr[0]! - (t > 0.5 ? 0 : 1) + (y === 13 ? 1 : 0)); const r = y < 6 ? pr[1]! - 3 + y - 4 : Math.min(14, pr[1]! + (t > 0.7 ? -1 : 0));
    for (let x = l; x <= r; x++) { const u = (x - l) / Math.max(1, r - l); let c = u < 0.35 ? s[3]! : u < 0.68 ? s[2]! : s[1]!; if (y < 6) c = u < 0.7 ? s[3]! : s[2]!; if (y >= 12) c = u < 0.2 ? s[2]! : s[1]!; b.set(x, y, c); }
  }
  b.set(pr[0]! + 2, 6, s[4]!).set(pr[0]! + 3, 6, s[4]!).set(pr[0]! + 2, 7, s[3]!); b.line(8 + (v & 1), 7, 9, 11, s[0]!).line(9, 11, 7, 12, s[0]!);
  if (ore) {
    const vc = ["#7a2a2a", "#c8583a", "#ff9a5a", "#ffe0a0"]; const pts: [number, number][][] = [[[4, 9], [6, 8], [8, 9], [10, 7]], [[5, 7], [7, 9], [9, 8], [11, 10]], [[4, 10], [6, 9], [7, 7], [10, 8]], [[5, 8], [8, 7], [9, 10], [11, 9]]];
    const p = pts[v & 3]!; for (let i = 0; i + 1 < p.length; i++) { b.line(p[i]![0], p[i]![1], p[i + 1]![0], p[i + 1]![1], vc[1]!); b.line(p[i]![0], p[i]![1] - 1, p[i + 1]![0], p[i + 1]![1] - 1, vc[2]!); }
    b.set(p[1]![0], p[1]![1] - 1, vc[3]!).set(p[3]![0], p[3]![1] - 1, vc[3]!).set(p[0]![0], p[0]![1] + 1, vc[0]!); b.set(12, 5, "#ffffff").set(11, 5, "#ffe0a0").set(12, 4, "#ffe0a0").set(12, 6, "#ffe0a0");
  } else { b.set(pr[1]! - 3, 5, "#4f8a3c").set(pr[1]! - 2, 5, "#6aa845").set(pr[1]! - 4, 5, "#2d6b3c"); b.set(pr[0]! + 1, 10, "#4f8a3c").set(pr[0]! + 1, 11, "#2d6b3c"); }
}
function fishing(b: Buf, f: number): void {
  const w = R.water; const r = f ? 5 : 4; for (let a = 0; a < 40; a++) { const t = a / 40 * 6.283; if (H(5, a, f) === 0) continue; b.set(8 + Math.cos(t) * (r + 1), 9 + Math.sin(t) * (r - 2.5), w[4]!); b.set(8 + Math.cos(t) * (r - 2), 9 + Math.sin(t) * (r - 4.2), w[3]!); }
  b.set(8, 8, "#2a3a6a").set(9, 8, "#2a3a6a").set(10, 7, "#3a5a9a").set(7, 9, "#2a3a6a"); b.set(f ? 5 : 11, f ? 4 : 5, w[4]!).set(f ? 11 : 4, f ? 3 : 4, w[4]!).set(8, f ? 3 : 4, w[4]!);
}
// ---------- wood & furniture ----------
function fence(b: Buf, v: number): void {
  const w = R.wood; for (const y of [5, 10]) { b.hl(0, y, 16, w[3]!).hl(0, y + 1, 16, w[2]!).hl(0, y + 2, 16, w[1]!); b.set((v * 3 + y) % 14 + 1, y + 1, w[1]!); }
  b.rect(6, 3, 4, 11, w[2]!).vl(6, 3, 11, w[3]!).vl(9, 3, 11, w[1]!).hl(7, 2, 2, w[3]!).set(6, 3, w[4]!).set(7, 3, w[4]!).hl(5, 13, 6, w[1]!); b.set(7, 6, w[0]!).set(7, 11, w[0]!);
}
function fencePost(b: Buf, v: number): void { const w = R.wood; b.rect(5, 3, 6, 11, w[2]!).vl(5, 3, 11, w[3]!).vl(10, 3, 11, w[1]!).vl(9, 3, 11, w[1]!).hl(6, 2, 4, w[3]!).hl(4, 13, 8, w[1]!).set(6, 3, w[4]!).set(7, 7, w[1]!).set(7 + (v & 1), 10, w[0]!); }
function gate(b: Buf): void {
  const w = R.wood; for (const x of [1, 12]) { b.rect(x, 2, 3, 12, w[2]!).vl(x, 2, 12, w[3]!).vl(x + 2, 2, 12, w[1]!).hl(x, 1, 3, w[3]!); }
  for (const y of [4, 8, 12]) b.hl(4, y, 8, w[3]!).hl(4, y + 1, 8, w[2]!).hl(4, y + 2, 8, w[1]!).hl(4, y + 3, 8, 0);
  b.line(4, 12, 11, 4, w[3]!).line(4, 13, 11, 5, w[1]!); b.set(3, 5, IRON[2]!).set(3, 10, IRON[2]!).set(12, 7, IRON[3]!);
}
function crate(b: Buf, v: number): void {
  const w = R.wood; box(b, 1, 2, 14, 10, 4, w, (bb, x, y, ww, hh) => { planksV(bb, x, y, ww, hh, w, 3, v); });
  b.line(2, 7, 13, 12, w[1]!).line(13, 7, 2, 12, w[1]!); b.hl(2, 2, 12, w[4]!).hl(1, 6, 14, w[1]!); if (v & 1) b.rect(6, 3, 4, 2, w[1]!);
  b.rect(1, 12, 14, 2, w[1]!).hl(1, 12, 14, w[0]!);
}
function barrel(b: Buf, v: number): void {
  const w = R.wood; const rows = [8, 10, 12, 12, 12, 12, 11, 9]; rows.forEach((wd, i) => { const y = 5 + i, x = 8 - wd / 2; b.rect(x, y, wd, 1, w[2]!); b.vl(x, y, 1, w[3]!); b.vl(x + 1, y, 1, w[3]!); b.vl(x + wd - 1, y, 1, w[1]!); b.vl(x + wd - 2, y, 1, w[1]!); });
  for (const y of [6, 12]) { const wd = rows[y - 5]!; b.hl(8 - wd / 2, y, wd, IRON[2]!).hl(8 - wd / 2, y + 1, wd, IRON[1]!).set(8 - wd / 2, y, IRON[4]!); }
  for (const x of [5, 8, 11]) b.set(x, 9, w[1]!).set(x, 10, w[1]!);
  b.ell(8, 5, 4, 2, w[4]!).ell(8, 5, 3, 1.4, w[3]!).hl(5, 5, 6, w[2]!).set(6, 4, "#fff0c0"); b.hl(4, 5, 1, IRON[2]!).hl(11, 5, 1, IRON[1]!); if (v & 1) b.ell(8, 5, 2, 1, w[1]!);
  b.hl(4, 13, 8, w[0]!);
}
function sack(b: Buf, v: number): void {
  const t: Ramp = ["#4a3030", "#9a7a58", "#cdb078", "#e8d098", "#fff0c0"]; b.orb(8, 10, 5, 4, t); b.rect(6, 3, 4, 4, t[2]!).vl(6, 3, 4, t[3]!).vl(9, 3, 4, t[1]!).hl(5, 7, 6, "#6a4a30").hl(6, 8, 4, t[1]!).set(5, 3, t[3]!).set(10, 2, t[2]!);
  b.set(7 + (v & 1), 11, t[1]!).set(10, 11, t[1]!);
}
function hay(b: Buf, v: number): void {
  const t = R.thatch; box(b, 1, 3, 14, 10, 4, t, (bb, x, y, w, h) => { bb.rect(x, y, w, h, t[2]!); for (let i = 0; i < 18; i++) { const px = x + H(w, v, i), py = y + H(h, v, i, 3); bb.set(px, py, i % 3 ? t[3]! : t[1]!).set(px + 1, py, t[3]!); } });
  b.vl(5, 7, 7, "#6a3a24").vl(10, 7, 7, "#6a3a24"); for (let i = 0; i < 7; i++) b.set(2 + H(12, v, i, 9), 3 + H(3, i), t[4]!);
}
function sign(b: Buf, v: number): void {
  const w = R.wood; b.rect(7, 12, 2, 20, w[2]!).vl(7, 12, 20, w[3]!).vl(8, 12, 20, w[1]!).hl(5, 31, 6, w[1]!);
  b.hl(7, 5, 2, w[4]!).rect(2, 6, 12, 8, w[2]!).hl(2, 6, 12, w[3]!).hl(2, 13, 12, w[1]!).vl(2, 6, 8, w[3]!).vl(13, 6, 8, w[1]!); if (!(v & 1)) b.set(14, 9, w[2]!).set(14, 10, w[2]!).set(15, 9, w[1]!).set(15, 10, w[1]!).set(13, 8, w[2]!).set(13, 11, w[1]!);
  b.set(4, 8, w[0]!).set(5, 8, w[0]!).set(6, 8, w[0]!).set(4, 10, w[0]!).set(5, 10, w[0]!).set(4, 12, w[0]!);
  const ic = [R.gold[3]!, R.steel[3]!, R.fire[2]!, R.leaf[3]!][v & 3]!; b.rect(9, 8, 3, 3, ic).set(9, 8, "#fff4c0").set(11, 10, w[0]!); b.set(3, 5, IRON[2]!).set(12, 5, IRON[2]!); b.set(7, 6, w[4]!);
}
function well(b: Buf, f: number): void {
  const s = R.stone, w = R.wood; void f;
  const tmp = new Buf(24, 12); stoneBlocks(tmp, 0, 0, 24, 12, 5, 4, s, 3);
  for (let x = 0; x < 24; x++) { const bot = 41 + Math.round(Math.sqrt(Math.max(0, 1 - Math.pow((x - 11.5) / 12, 2))) * 5); for (let y = 37; y <= bot && y < 47; y++) b.d[y * 32 + 4 + x] = tmp.d[(y - 37) * 24 + x]!; }
  for (let x = 4; x < 28; x++) b.set(x, 41 + Math.round(Math.sqrt(Math.max(0, 1 - Math.pow((x - 15.5) / 12, 2))) * 5) + 0, s[0]!);
  b.ell(16, 37, 12, 5.5, s[3]!).ell(16, 37.5, 10.2, 4.4, s[1]!).ell(16, 38, 9, 3.6, R.water[0]!).ell(16, 38.5, 8, 3, R.water[1]!).ell(15, 38, 6, 2, R.water[2]!).hl(11, 37, 4, R.water[3]!).set(13, 36, R.water[4]!);
  b.hl(8, 32, 16, s[4]!).hl(6, 33, 4, s[4]!);
  for (const x of [5, 25]) { b.rect(x, 14, 3, 24, w[2]!).vl(x, 14, 24, w[3]!).vl(x + 2, 14, 24, w[1]!); }
  b.rect(5, 15, 23, 3, w[2]!).hl(5, 15, 23, w[3]!).hl(5, 17, 23, w[1]!);
  b.vl(16, 18, 10, "#cdb078").vl(15, 18, 10, "#8a6a48"); b.rect(13, 27, 6, 5, w[2]!).hl(13, 27, 6, w[4]!).hl(13, 31, 6, w[1]!).hl(13, 29, 6, IRON[2]!).set(12, 27, IRON[2]!).set(19, 27, IRON[2]!); b.hl(14, 28, 4, R.water[2]!);
  const rb = new Buf(32, 14); shingles(rb, 0, 0, 32, 14, R.roofRed, 3, 5, 4);
  for (let y = 0; y < 14; y++) { const half = Math.round(3 + y * 1.1); for (let x = 16 - half; x < 16 + half; x++) if (x >= 0 && x < 32) b.d[(y + 2) * 32 + x] = rb.d[y * 32 + x]!; }
  b.hl(14, 1, 4, R.roofRed[4]!).hl(13, 2, 6, R.roofRed[3]!); b.set(15, 0, R.gold[3]!).set(16, 0, R.gold[2]!);
}
function bench(b: Buf): void {
  const w = R.wood; for (const x of [3, 26]) { b.rect(x, 9, 3, 6, w[1]!).vl(x, 9, 6, w[2]!); b.hl(x - 1, 14, 5, w[0]!); }
  b.rect(1, 6, 30, 3, w[3]!).hl(1, 6, 30, w[4]!).hl(1, 8, 30, w[1]!).vl(1, 6, 3, w[4]!).vl(30, 6, 3, w[2]!); for (let i = 0; i < 6; i++) b.set(4 + i * 5, 7, w[2]!); b.rect(2, 9, 28, 1, w[0]!);
}
function stall(b: Buf, food: boolean, v: number, f: number): void {
  const w = R.wood; const A = food ? [R.roofRed, "#f4ead0"] as const : [R.slate, "#f4ead0"] as const; const ar = A[0] as Ramp; const cream = A[1];
  for (const x of [1, 44]) { b.rect(x, 12, 3, 35, w[2]!).vl(x, 12, 35, w[3]!).vl(x + 2, 12, 35, w[1]!); }
  // back cloth / shelf
  b.rect(4, 14, 40, 18, mixH(w[1]!, "#2e1c68", 0.3)); for (let x = 4; x < 44; x += 6) b.vl(x, 14, 18, w[0]!); b.hl(4, 24, 40, w[1]!).hl(4, 25, 40, w[0]!);
  // goods on the back shelf
  if (food) { for (let i = 0; i < 6; i++) { const x = 6 + i * 6 + H(2, v, i); b.ell(x + 2, 22, 3, 2, "#d8a050").hl(x, 21, 3, "#f4d088").set(x + 3, 23, "#8a5a2a"); } for (let i = 0; i < 5; i++) { const x = 8 + i * 8; b.ell(x, 17, 2, 3, i & 1 ? "#d88a3a" : "#c8584a").set(x - 1, 16, "#ffe0a0"); } }
  else { for (let i = 0; i < 5; i++) { const x = 6 + i * 8; b.rect(x, 17, 4, 7, cloth(i)).hl(x, 17, 4, cloth(i, 3)).vl(x, 17, 7, cloth(i, 3)).vl(x + 3, 18, 6, cloth(i, 1)); b.ell(x + 2, 17, 2, 1, cloth(i, 4)); } }
  // counter
  box(b, 2, 33, 44, 12, 5, w, (bb, x, y, ww, hh) => { planksV(bb, x, y, ww, hh, w, 5, v); });
  const apron = food ? "#c8584a" : "#4a68b0"; b.rect(3, 40, 42, 6, apron).hl(3, 40, 42, mixH(apron, "#ffe9a8", 0.35)); for (let x = 3; x < 45; x += 4) b.vl(x, 41, 5, mixH(apron, "#2e1c68", 0.4));
  // goods on counter
  if (food) { for (let i = 0; i < 4; i++) { const x = 5 + i * 5; b.ell(x + 2, 36, 3, 1.6, "#d8a050").hl(x, 35, 4, "#f4d088").set(x + 4, 36, "#8a5a2a"); } for (let i = 0; i < 4; i++) b.disc(28 + i * 4, 36, 1.6, i & 1 ? R.fire[1]! : "#8ac043").set(27 + i * 4, 35, "#fff0c0"); b.ell(41, 36, 3, 1.4, R.steel[3]!).set(43, 35, R.steel[1]!); }
  else { for (let i = 0; i < 3; i++) { const x = 6 + i * 7; b.ell(x + 2, 36, 2.5, 2.4, "#b4683a").hl(x + 1, 34, 3, "#d88a50").set(x + 3, 37, "#6a3a24"); } b.rect(28, 33, 5, 5, "#e8d098").hl(28, 33, 5, "#fff0c0").hl(28, 37, 5, "#9a7a58"); b.rect(36, 34, 7, 3, cloth(3)).hl(36, 34, 7, cloth(3, 3)); b.rect(30, 31, 2, 2, R.gold[3]!).set(30, 31, R.gold[4]!); }
  // awning: scalloped stripes
  for (let y = 2; y < 13; y++) { const inset = Math.max(0, 5 - Math.round(y * 0.5)); for (let x = inset; x < 48 - inset; x++) { const stripe = Math.floor(x / 5) & 1; const c = stripe ? cream : ar[2]!; b.set(x, y, y < 4 ? (stripe ? "#fff8e0" : ar[3]!) : y > 10 ? (stripe ? "#c8b898" : ar[1]!) : c); } }
  for (let x = 0; x < 48; x += 5) { const stripe = Math.floor(x / 5) & 1; const c = stripe ? cream : ar[2]!; b.rect(x, 13, 5, 2, c).rect(x + 1, 15, 3, 1, stripe ? "#c8b898" : ar[1]!); b.set(x + 4, 14, stripe ? "#c8b898" : ar[1]!); }
  b.hl(3, 1, 42, ar[3]!);
  // hanging items
  if (food) for (let i = 0; i < 4; i++) { const x = 10 + i * 9; b.vl(x, 16, 3, "#8a6a48"); b.rect(x - 1, 19, 3, 4, "#b04a3a").set(x - 1, 19, "#d8705a"); }
  else for (let i = 0; i < 3; i++) { const x = 12 + i * 12; b.vl(x, 16, 4, "#8a6a48"); b.rect(x - 2, 20, 5, 3, R.steel[2]!).hl(x - 2, 20, 5, R.steel[4]!).hl(x - 2, 22, 5, R.steel[1]!); }
  void f;
}
function cloth(i: number, t = 2): string { const c = ["#b83a3a", "#3a6ac0", "#3a9a4a", "#8a48b0", "#d8842a"][i % 5]!; return t === 2 ? c : t === 3 ? mixH(c, "#ffe9a8", 0.35) : t === 1 ? mixH(c, "#2e1c68", 0.4) : mixH(c, "#fff4c0", 0.6); }
function anvil(b: Buf): void {
  const w = R.wood, s = IRON; b.rect(4, 11, 8, 4, w[2]!).vl(4, 11, 4, w[3]!).vl(11, 11, 4, w[1]!).hl(3, 14, 10, w[1]!);
  b.rect(5, 9, 6, 2, s[1]!).rect(6, 8, 4, 1, s[1]!).rect(3, 5, 11, 3, s[2]!).hl(3, 5, 11, s[4]!).hl(3, 7, 11, s[1]!).line(3, 6, 0, 6, s[3]!).line(3, 7, 1, 7, s[2]!).set(0, 6, s[1]!).set(1, 5, s[3]!);
  b.set(13, 5, s[3]!).rect(7, 4, 3, 1, R.fire[2]!).set(8, 3, R.fire[4]!).hl(7, 4, 3, R.fire[3]!); b.set(5, 5, "#ffffff");
}
function forge(b: Buf, f: number): void {
  const s = R.stone; stoneBlocks(b, 2, 14, 28, 18, 9, 5, s, 3); b.hl(0, 13, 32, s[3]!).hl(0, 14, 32, s[2]!).rect(0, 14, 2, 18, s[1]!).rect(30, 14, 2, 18, s[1]!);
  const hood = new Buf(14, 14); stoneBlocks(hood, 0, 0, 14, 14, 4, 4, s, 1); for (let y = 0; y < 14; y++) for (let x = 0; x < 14; x++) b.d[y * 32 + 9 + x] = hood.d[y * 14 + x]!;
  b.hl(8, 0, 16, s[4]!).hl(8, 1, 16, s[2]!).hl(8, 2, 16, s[1]!); b.rect(11, 3, 10, 2, s[1]!);
  // opening
  b.rect(8, 18, 16, 13, "#1a1028"); b.hl(8, 17, 16, s[0]!); b.rect(7, 17, 1, 14, s[0]!).rect(24, 17, 1, 14, s[0]!);
  b.ell(16, 29, 7, 3, "#5a2020"); b.ell(16, 28, 6, 2.4, R.fire[1]!); b.ell(16, 28, 5, 1.8, R.fire[2]!); b.ell(15, 27.5, 3.4, 1.2, R.fire[3]!);
  for (let i = 0; i < 6; i++) b.set(10 + H(12, f, i), 27 + H(3, f, i, 5), R.fire[3 + (i & 1)]!);
  flame(b, 16 + (f ? 1 : -1), 28, 8, f); b.set(12, 24, R.fire[2]!).set(20, 25, R.fire[1]!);
  // bellows + tools
  b.rect(0, 20, 6, 9, R.wood[1]!).rect(1, 21, 4, 7, "#8a5a3a").hl(1, 21, 4, "#b8864a").vl(0, 20, 9, R.wood[2]!); b.hl(2, 29, 3, IRON[1]!);
  b.vl(27, 18, 8, IRON[2]!).vl(28, 18, 8, IRON[1]!).set(27, 26, IRON[3]!).set(28, 17, R.wood[3]!);
}
function cookfire(b: Buf, f: number): void {
  const s = R.stone; for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283; const x = 8 + Math.cos(a) * 6, y = 11 + Math.sin(a) * 3; b.orb(x, y, 1.8, 1.5, s, false); }
  b.ell(8, 11, 4, 2, "#2a1628"); b.line(4, 12, 11, 10, R.wood[2]!).line(5, 10, 11, 12, R.wood[3]!);
  flame(b, 8, 11, 6, f); b.vl(3, 2, 10, IRON[2]!).vl(13, 2, 10, IRON[1]!).hl(3, 2, 11, IRON[2]!);
  b.ell(8, 6, 4, 3, "#2a2a3e").ell(8, 5, 4, 2.4, IRON[1]!).ell(8, 5, 3, 1.6, "#6aa84a").hl(5, 4, 3, IRON[3]!).set(9, 5, "#b6e25c"); b.hl(4, 6, 8, IRON[0]!);
}
function campfire(b: Buf, f: number): void {
  const s = R.stone; for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283; b.orb(8 + Math.cos(a) * 6.5, 11 + Math.sin(a) * 3.4, 1.7, 1.4, s, false); }
  b.ell(8, 11, 5, 2.4, "#3a2a30"); b.line(3, 12, 12, 10, R.wood[2]!).line(3, 13, 12, 11, R.wood[1]!).line(4, 10, 12, 13, R.wood[3]!).line(4, 11, 12, 14, R.wood[2]!);
  flame(b, 8, 11, 9, f); for (let i = 0; i < 3; i++) b.set(5 + H(7, f, i), 4 + H(3, i), R.fire[3]!);
}
function torch(b: Buf, f: number): void {
  const w = R.wood; b.rect(7, 12, 2, 19, w[2]!).vl(7, 12, 19, w[3]!).vl(8, 12, 19, w[1]!); b.rect(5, 10, 6, 3, IRON[2]!).hl(5, 10, 6, IRON[4]!).hl(5, 12, 6, IRON[1]!).set(5, 9, IRON[3]!).set(10, 9, IRON[3]!);
  b.rect(4, 28, 8, 3, R.stone[2]!).hl(4, 28, 8, R.stone[3]!).hl(4, 30, 8, R.stone[1]!); flame(b, 8, 10, 8, f);
}
function banner(b: Buf, f: number): void {
  const w = R.wood; b.rect(7, 4, 2, 44, w[2]!).vl(7, 4, 44, w[3]!).vl(8, 4, 44, w[1]!); b.disc(8, 3, 2, R.gold[2]!).set(7, 2, R.gold[4]!).set(8, 2, R.gold[3]!); b.rect(2, 6, 12, 2, w[2]!).hl(2, 6, 12, w[3]!);
  b.rect(5, 44, 6, 4, R.stone[2]!).hl(5, 44, 6, R.stone[3]!).hl(5, 47, 6, R.stone[1]!);
  const cl = R.roofRed; for (let y = 8; y < 34; y++) { const sway = f && y > 22 ? 1 : 0; const fork = y > 30 ? (y - 30) : 0; for (let x = 3; x <= 12; x++) { if (fork && Math.abs(x - 7.5) < fork * 0.9) continue; const c = x <= 4 ? cl[3]! : x >= 11 ? cl[1]! : cl[2]!; b.set(x + sway, y, y < 9 ? cl[3]! : c); } }
  b.vl(3, 8, 25, R.gold[3]!); b.vl(12, 8, 25, R.gold[2]!); b.disc(7, 18, 2.6, R.gold[2]!); b.set(6, 17, R.gold[4]!).rect(6, 17, 3, 3, R.gold[3]!).set(7, 18, cl[1]!); b.set(7, 14, R.gold[3]!).set(7, 22, R.gold[3]!);
}
function lamp(b: Buf, f: number): void {
  const s = IRON; b.rect(5, 43, 6, 4, R.stone[2]!).hl(5, 43, 6, R.stone[3]!).hl(5, 46, 6, R.stone[1]!); b.rect(7, 12, 2, 32, s[2]!).vl(7, 12, 32, s[3]!).vl(8, 12, 32, s[1]!); b.hl(6, 40, 4, s[2]!).hl(6, 20, 4, s[3]!);
  b.rect(4, 5, 8, 9, s[1]!); b.rect(5, 6, 6, 7, f ? "#ffe890" : "#ffd860"); b.rect(6, 7, 4, 5, "#fff4c0").set(7, 8, "#ffffff"); b.vl(8, 6, 7, s[1]!);
  b.hl(3, 4, 10, s[2]!).hl(4, 3, 8, s[3]!).hl(5, 2, 6, s[2]!).hl(6, 1, 4, s[3]!).set(7, 0, s[3]!).hl(3, 14, 10, s[1]!).set(4, 14, s[2]!);
}
// ---------- ruins ----------
function pillar(b: Buf, v: number, broken: boolean): void {
  const s = R.stone; const H0 = b.h; const top = broken ? 10 : 8;
  b.rect(2, H0 - 6, 12, 6, s[2]!).hl(2, H0 - 6, 12, s[4]!).vl(2, H0 - 6, 6, s[3]!).vl(13, H0 - 6, 6, s[1]!).hl(2, H0 - 1, 12, s[1]!).hl(3, H0 - 3, 10, s[1]!);
  for (let y = top; y < H0 - 6; y++) { b.rect(4, y, 8, 1, s[2]!); b.set(4, y, s[3]!).set(5, y, s[4]!).set(6, y, s[3]!).set(9, y, s[1]!).set(10, y, s[1]!).set(11, y, s[0]!); if (y % 7 === 3) b.hl(4, y, 8, s[1]!); }
  if (broken) { for (let x = 4; x < 12; x++) { const cut = 10 + ((x * 5 + v * 3) % 5); b.rect(x, 12, 1, 1, 0); for (let y = 12; y < cut; y++) b.clear(x, y); } b.hl(4, 14, 3, s[4]!); b.rect(0, H0 - 5, 3, 3, s[2]!).set(0, H0 - 5, s[4]!).rect(13, H0 - 4, 3, 2, s[1]!); }
  else { b.rect(2, 3, 12, 5, s[2]!).hl(2, 3, 12, s[4]!).hl(3, 2, 10, s[3]!).vl(2, 3, 5, s[3]!).vl(13, 3, 5, s[1]!).hl(2, 7, 12, s[1]!).hl(4, 8, 8, s[0]!); }
  b.set(5, H0 - 7, "#4f8a3c").set(6, H0 - 7, "#6aa845").set(5, H0 - 8, "#2d6b3c").set(4, H0 - 8, "#4f8a3c"); b.line(8, top + 6, 9, top + 12, s[0]!);
}
function arch(b: Buf, v: number): void {
  const s = R.stone; void v;
  for (const x0 of [2, 35]) { b.rect(x0, 22, 11, 38, s[2]!); const blk = new Buf(11, 38); stoneBlocks(blk, 0, 0, 11, 38, x0, 6, s, 4); b.blit(blk, x0, 22); b.rect(x0 - 1, 56, 13, 8, s[2]!).hl(x0 - 1, 56, 13, s[4]!).vl(x0 - 1, 56, 8, s[3]!).vl(x0 + 11, 56, 8, s[1]!).hl(x0 - 1, 63, 13, s[1]!); b.rect(x0 - 1, 19, 13, 4, s[3]!).hl(x0 - 1, 19, 13, s[4]!).hl(x0 - 1, 22, 13, s[1]!); }
  const cx = 24, cy = 24, ro = 20, ri = 12;
  for (let y = 0; y <= 24; y++) for (let x = 0; x < 48; x++) { const d = Math.hypot(x - cx + 0.5, y - cy + 0.5); if (d > ro || d < ri) continue; const ang = Math.atan2(cy - y, x - cx); if (ang > 0.15 && ang < 0.75) continue; if (ang > 0.75 && ang < 1.0 && d > ro - 3) continue; const seg = Math.floor(ang * 5.2); const t = H(3, seg, 4); const edge = d > ro - 1.2 ? s[4]! : d < ri + 1.2 ? s[1]! : t === 0 ? s[2]! : t === 1 ? s[3]! : mixH(s[2]!, s[1]!, 0.4); b.set(x, y, edge); }
  for (let a = 0; a < 6; a++) { const ang = 0.9 + a * 0.45; if (ang > 3.0) break; for (let d = ri + 1; d < ro; d++) b.set(cx + Math.cos(ang) * d, cy - Math.sin(ang) * d, s[0]!); }
  for (let x = 5; x < 20; x++) b.set(x, Math.round(24 - Math.sqrt(Math.max(0, 400 - (x - 24) * (x - 24)))) + 1, "#4f8a3c");
  for (const x of [8, 14, 41]) { const len = 8 + H(10, x); for (let k = 0; k < len; k++) b.set(x + (k & 1), 20 + k, k % 4 === 3 ? "#6aa845" : "#2d6b3c").set(x + 1, 20 + k, k % 3 === 0 ? "#4f8a3c" : 0); }
  b.rect(30, 44, 4, 3, s[1]!);
}
function wallRuin(b: Buf, v: number): void {
  const s = R.stone; const hts = [14, 20, 17, 24, 12, 19, 22, 16]; const off = v * 2; for (let i = 0; i < 8; i++) { const top = 31 - hts[(i + off) % 8]!; const w0 = i * 4; for (let x = w0; x < w0 + 4; x++) for (let y = top; y < 31; y++) b.set(x, y, s[2]!); }
  const tmp = new Buf(32, 32); stoneBlocks(tmp, 0, 0, 32, 32, v + 2, 5, s, 6); for (let i = 0; i < 1024; i++) if (!b.d[i]) tmp.d[i] = 0; b.d.set(tmp.d);
  for (let x = 0; x < 32; x++) { const top = 31 - hts[(Math.floor(x / 4) + off) % 8]!; b.set(x, top, s[4]!); b.set(x, top + 1, s[3]!); if (x % 5 === 0) b.set(x, top - 1, "#4f8a3c").set(x + 1, top - 1, "#6aa845"); }
  for (const x of [6, 21]) for (let k = 0; k < 9; k++) b.set(x + (k & 1), 14 + k, k % 3 === 0 ? "#6aa845" : "#2d6b3c");
  b.rect(1, 29, 4, 2, s[3]!).rect(26, 28, 4, 3, s[2]!).set(26, 28, s[4]!).set(3, 28, s[2]!);
}
function statue(b: Buf, v: number): void {
  const s = R.stone; void v;
  b.rect(2, 36, 12, 10, s[2]!); const pl = new Buf(12, 10); stoneBlocks(pl, 0, 0, 12, 10, 3, 5, s, 2); b.blit(pl, 2, 36); b.hl(1, 35, 14, s[4]!).hl(1, 36, 14, s[3]!).hl(1, 45, 14, s[1]!).hl(0, 46, 16, s[0]!).hl(0, 47, 16, s[1]!);
  // knight
  b.rect(5, 12, 6, 6, s[2]!).rect(6, 13, 4, 3, s[1]!).hl(6, 14, 4, s[0]!).vl(5, 12, 6, s[3]!).hl(5, 12, 6, s[4]!).rect(8, 8, 0, 0, s[1]!); b.rect(7, 8, 2, 4, s[3]!); b.rect(7, 8, 2, 1, s[4]!); // helm crest
  b.rect(4, 18, 8, 10, s[2]!).vl(4, 18, 10, s[3]!).vl(11, 18, 10, s[1]!).hl(4, 18, 8, s[4]!).hl(4, 27, 8, s[1]!); b.rect(3, 19, 2, 3, s[3]!).rect(11, 19, 2, 3, s[1]!);
  b.rect(5, 28, 6, 8, s[1]!).vl(5, 28, 8, s[2]!).vl(8, 28, 8, s[0]!); b.rect(2, 26, 12, 2, s[1]!);
  b.vl(8, 20, 15, s[4]!).hl(5, 21, 7, s[3]!).vl(7, 20, 15, s[2]!).set(8, 36, s[3]!); // sword planted in front
  b.set(6, 14, s[0]!).set(9, 14, s[0]!); b.set(4, 30, "#4f8a3c").set(5, 31, "#6aa845").set(12, 25, "#4f8a3c").set(5, 40, "#4f8a3c").set(4, 41, "#6aa845").set(10, 12, "#6aa845");
}
function grave(b: Buf, v: number): void {
  const s = R.stone; const t = v & 3;
  b.ell(8, 28, 7, 2.6, R.dirt[2]!).ell(8, 27, 6, 2, R.dirt[3]!).hl(4, 27, 8, R.dirt[4]!); for (let i = 0; i < 6; i++) b.set(3 + H(10, v, i), 27 + H(3, i), R.grass[2]!);
  if (t === 0 || t === 3) { b.rect(4, 10, 8, 16, s[2]!).ell(8, 10, 4, 3, s[2]!).rect(4, 10, 8, 1, s[2]!); b.vl(4, 11, 15, s[3]!).vl(11, 11, 15, s[1]!).hl(5, 7, 5, s[4]!).hl(4, 25, 8, s[1]!); b.rect(7, 12, 2, 7, s[0]!).hl(5, 14, 6, s[0]!); b.set(7, 12, s[1]!); if (t === 3) { b.clear(10, 7); b.clear(11, 8); b.clear(10, 8); b.rect(9, 8, 2, 1, 0); } }
  else if (t === 1) { b.rect(6, 6, 4, 20, s[2]!).rect(2, 11, 12, 4, s[2]!).vl(6, 6, 20, s[3]!).vl(9, 6, 20, s[1]!).vl(2, 11, 4, s[3]!).vl(13, 11, 4, s[1]!).hl(6, 6, 4, s[4]!).hl(2, 11, 12, s[4]!).hl(2, 14, 12, s[1]!); b.ell(8, 12, 3, 3, s[2]!).ell(8, 12, 1.6, 1.6, s[1]!); b.hl(6, 25, 4, s[1]!); }
  else { b.rect(3, 12, 10, 14, s[2]!).vl(3, 12, 14, s[3]!).vl(12, 12, 14, s[1]!).hl(3, 12, 10, s[4]!).hl(3, 25, 10, s[1]!); b.hl(5, 15, 6, s[0]!).hl(5, 18, 6, s[0]!).hl(5, 21, 4, s[0]!); b.set(3, 12, 0).set(12, 12, 0); b.rect(4, 11, 2, 1, s[3]!); }
  b.set(4, 22, "#4f8a3c").set(4, 23, "#6aa845").set(5, 23, "#2d6b3c").set(11, 12, "#6aa845"); b.vl(13, 24, 3, "#6a8a3a").set(13, 23, "#c8506a");
}
function cart(b: Buf, v: number): void {
  const w = R.wood; b.rect(4, 14, 24, 9, w[2]!); const pl = new Buf(24, 9); planksH(pl, 0, 0, 24, 9, w, 3, v); b.blit(pl, 4, 14); b.hl(3, 13, 26, w[4]!).hl(3, 14, 26, w[3]!).hl(3, 22, 26, w[0]!);
  b.line(1, 24, 6, 18, w[2]!).line(2, 24, 7, 18, w[1]!); b.rect(0, 24, 3, 2, w[1]!);
  if (v & 1) { for (let i = 0; i < 24; i++) { const x = 4 + i, y = 8 + H(3, i, v); for (let yy = y; yy < 14; yy++) b.set(x, yy, i % 3 ? R.thatch[3]! : R.thatch[2]!); b.set(x, y, R.thatch[4]!); } } else { for (let i = 0; i < 3; i++) { const x = 7 + i * 7; b.orb(x + 2, 11, 4, 3.6, ["#4a3030", "#9a7a58", "#cdb078", "#e8d098", "#fff0c0"], false); } }
  b.disc(12, 22, 6, w[0]!).disc(12, 22, 5, w[2]!).disc(12, 22, 3.5, w[1]!).disc(12, 22, 1.6, IRON[2]!); for (let a = 0; a < 6; a++) { const t = a / 6 * 6.283; b.line(12, 22, 12 + Math.cos(t) * 5, 22 + Math.sin(t) * 5, w[3]!); } b.set(10, 18, w[4]!).set(9, 19, w[4]!); b.set(12, 22, IRON[4]!);
  b.rect(24, 22, 2, 8, w[1]!).hl(23, 29, 4, w[0]!);
}
function bridge(b: Buf): void {
  planksH(b, 0, 2, 16, 12, R.wood, 3, 2); b.hl(0, 0, 16, R.wood[1]!).hl(0, 1, 16, R.wood[3]!).hl(0, 14, 16, R.wood[1]!).hl(0, 15, 16, R.wood[0]!); for (const x of [1, 14]) { b.rect(x, 0, 2, 3, R.wood[2]!); b.rect(x, 13, 2, 3, R.wood[2]!); }
}
export const _r = (a: number): number => H(a, 1);
