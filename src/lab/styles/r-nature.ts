/**
 * R nature props: trees, rocks, ores, water decals, fences, stones and the Knuckle Hills scramble course.
 * One painter family for R1/R2/R3: every colour comes from cfg.pal, every amount from cfg.mood. Light is top-left, sprites are 3/4 top-down.
 */
import type { PropKindX, PropCtx } from "../types.ts";
import type { Sprite } from "../kit.ts";
import type { RCfg } from "./r-cfg.ts";
import { Buf, ball, capsule, h2, vn, mixC, type RL } from "./d-kit.ts";
import { sprite, clump, limb, mossPatch, boulder, stoneBlock, mixR, clampN, natRamps } from "./r-nature-kit.ts";
import { makeTrees } from "./r-nature-trees.ts";

export const NATURE_KINDS: PropKindX[] = ["tree_oak", "tree_pine", "tree_dead", "gallows_oak", "stump", "log", "bush", "bush_berry", "flowers", "tuft", "pebbles", "mushrooms", "reeds", "rock", "ore_node", "fishing_spot", "bridge", "fence", "fence_post", "gate", "hay",
  "cairn", "standing_stone", "stepping_stones", "scramble_log", "scramble_net", "scramble_rope", "scramble_wall"];

export function makeNature(cfg: RCfg): (kind: PropKindX, v: number, frame: number, ctx: PropCtx) => Sprite {
  const P = natRamps(cfg.pal.R), mood = cfg.mood; const tr = makeTrees(cfg);
  const wood = P.wood, bark = P.bark, hay = P.thatch;
  const shrub = mixR(P.leaf, P.meadow, 0.35), grey = mixR(P.stone, P.hillrock, 0.45), kn = mixR(P.knuckle, P.hillrock, 0.3), hill = mixR(P.hillrock, P.stone, 0.12);
  const BLOOM: RL[] = [P.bloomRed, P.bloomGold, P.bloomBlue, P.bloomWhite];
  const hgrain = (seed: number) => (x: number, y: number): number => (h2(x >> 2, y, seed) > 0.8 ? -0.9 : 0) + (h2(x, y >> 1, seed + 2) > 0.94 ? 0.5 : 0);
  const rect = (b: Buf, x: number, y: number, w: number, h: number, c: number): void => b.rect(x, y, w, h, c);
  /** a 1-px post: lit left column, dark right column, cap. */
  const post = (b: Buf, cx: number, top: number, bot: number, hw: number, cap: boolean, seed: number): void => {
    for (let y = top; y <= bot; y++) for (let x = cx - hw; x < cx + hw; x++) { const rel = x - (cx - hw); let c = rel === 0 ? wood[4]! : rel >= hw * 2 - 1 ? wood[0]! : rel < hw ? wood[3]! : wood[2]!; if (h2(x, y >> 2, seed) > 0.85 && rel > 0 && rel < hw * 2 - 1) c = wood[1]!; b.set(x, y, c); }
    if (cap) { rect(b, cx - hw - 1, top - 2, hw * 2 + 2, 2, wood[4]!); b.hline(cx - hw - 1, top, hw * 2 + 2, wood[1]!); b.set(cx + hw, top - 2, wood[2]!); }
  };
  const pennant = (b: Buf, x: number, y: number, f: number): void => {
    b.vline(x, y, 10, wood[1]!); b.set(x, y, P.brass[4]!);
    for (let i = 0; i < 7; i++) { const h = Math.max(1, 4 - Math.floor(i / 2)); const dy = f && i > 2 ? 1 : 0; for (let j = 0; j < h; j++) b.set(x + 1 + i, y + 1 + j + dy, j === 0 ? P.bloomRed[3]! : j === h - 1 ? P.bloomRed[1]! : P.bloomRed[2]!); }
  };

  const painters: Partial<Record<PropKindX, (v: number, f: number, ctx: PropCtx) => Sprite>> = {
    tree_oak: (v, f) => tr.oak(v, f), tree_pine: (v, f) => tr.pine(v, f), tree_dead: (v, f) => tr.dead(v, f), gallows_oak: (v, f) => tr.gallows(v, f),

    stump: (v) => sprite(24, 24, (b) => {
      b.shadow(14, 21, 10, 3, 0.4); const cx = 12 + (v % 2 ? 0 : 0);
      for (const sx of [-1, 1]) limb(b, cx + sx * 5, 17, cx + sx * (9 + (v % 2 ? sx > 0 ? 1 : 0 : 0)), 21, 1.7, 0.8, bark, 60 + sx, sx > 0 ? -0.3 : 0.2);
      for (let y = 11; y <= 20; y++) for (let x = cx - 7; x <= cx + 7; x++) { const nx = (x - cx) / 7.5; const wdt = 7.4 + (y > 17 ? (y - 17) * 0.35 : 0); if (Math.abs(x - cx) > wdt) continue; const t = nx < -0.55 ? 3.4 : nx < 0.1 ? 2.5 : nx < 0.6 ? 1.7 : 0.9; let c = bark[Math.round(clampN(t + (h2(x, y >> 2, v) > 0.78 ? -0.9 : 0), 0, 4))]!; if (nx < -0.9) c = bark[4]!; b.set(x, y, c); }
      b.ao(4, 19, 17, 3, 0.4);
      const W = [wood[1]!, P.sand[1]!, P.sand[2]!, P.sand[3]!, P.sand[4]!];
      for (let y = 6; y <= 16; y++) for (let x = cx - 8; x <= cx + 8; x++) { const dx = (x - cx) / 7.6, dy = (y - 11) / 4; const d = dx * dx + dy * dy; if (d > 1) continue; let c = d > 0.8 ? bark[4]! : (dx + dy < -0.25 ? W[4]! : dx + dy < 0.35 ? W[3]! : W[2]!); if (d > 0.8 && dx + dy > 0.2) c = bark[2]!; b.set(x, y, c); }
      for (const [rx, ry, c] of [[5.4, 2.5, W[2]!], [3.2, 1.5, W[2]!], [1.2, 0.6, W[1]!]] as [number, number, number][]) for (let a = 0; a < 44; a++) { const t = (a / 44) * 6.283; if (Math.sin(t) + Math.cos(t) < 0.9) b.set(cx + Math.round(Math.cos(t) * rx), 11 + Math.round(Math.sin(t) * ry), c); }
      const nx = v % 2 ? 6 : -5; for (let i = 0; i < 4; i++) b.set(cx + nx + i - (v % 2 ? 4 : 0), 10 + (i < 2 ? i : 3 - i), P.sand[1]!);
      if (v >= 2) { mossPatch(b, 5, 12, 6, 8, P.moss, v, 0.62); b.set(cx + 5, 9, P.leaf[3]!); b.set(cx + 5, 8, P.leaf[4]!); b.set(cx + 6, 9, P.leaf[2]!); }
    }),

    log: (v, f) => sprite(48, 24, (b) => {
      void f; const fl = v % 2 === 1; b.shadow(26, 20, 20, 3.4, 0.4); const x0 = fl ? 40 : 8, x1 = fl ? 8 : 40;
      capsule(b, x0, 14, x1, 14, 5.4, bark, { edge: true, tex: hgrain(v + 5) });
      for (let x = 10; x < 38; x += 3 + (x % 2)) if (h2(x, v, 6) > 0.4) b.hline(x, 12 + Math.floor(h2(x, v, 7) * 5), 2 + (x % 3), bark[1]!);
      const cx = fl ? 40 : 8; ball(b, cx, 14, 3.4, 5.3, [wood[1]!, wood[2]!, wood[3]!, wood[4]!, P.sand[3]!], { hard: true, rim: false });
      for (const [rx, ry] of [[2.2, 3.4], [1, 1.7]] as [number, number][]) for (let a = 0; a < 24; a++) { const t = (a / 24) * 6.283; b.set(cx + Math.round(Math.cos(t) * rx), 14 + Math.round(Math.sin(t) * ry), wood[1]!); }
      mossPatch(b, 6, 8, 36, 4, P.moss, v + 3, 0.34); mossPatch(b, 6, 12, 30, 3, P.moss, v + 9, 0.6);
      const sx = 16 + v * 4; limb(b, sx, 10, sx + 3, 4, 1.6, 1, bark, 70 + v, 0.2); b.set(sx + 3, 3, wood[3]!);
      if (v >= 2) { for (const [x, y] of [[26, 8], [28, 9], [30, 8]] as [number, number][]) { b.set(x, y, P.bone[3]!); b.set(x, y + 1, P.bone[2]!); b.set(x, y - 1, P.roof[3]!); b.set(x + 1, y - 1, P.roof[2]!); } }
      b.ao(8, 18, 34, 3, 0.35);
    }),

    bush: (v, f) => bushP(v, f, false), bush_berry: (v, f) => bushP(v, f, true),

    flowers: (v, f) => sprite(24, 24, (b) => {
      const R = BLOOM[v & 3]!; const dens = 0.55 + mood.lush * 0.45;
      const lay: [number, number, number][][] = [[[8, 12, 5], [15, 9, 6], [13, 15, 4], [6, 17, 3], [18, 16, 3]], [[12, 10, 6], [6, 14, 4], [17, 14, 5], [10, 17, 3], [19, 8, 3]], [[7, 9, 4], [14, 13, 6], [19, 17, 3], [9, 17, 5], [17, 7, 3]], [[10, 8, 5], [16, 12, 4], [6, 13, 5], [13, 17, 4], [20, 18, 3]]];
      const set = lay[v & 3]!; b.shadow(13, 19, 8, 2.2, 0.25);
      for (const [x, y, hh] of set) { for (let k = -1; k <= 1; k++) { const gx = x + k * 2; for (let j = 0; j < 5 + (k === 0 ? 1 : 0); j++) b.set(gx + (k !== 0 && j > 2 ? k : 0), y + hh - 2 - j + 5 - (hh - 2) + 0, j > 3 ? P.grass[4]! : j > 1 ? P.grass[3]! : P.grass[1]!); } }
      set.forEach(([x, y], i) => { if (h2(i, v, 8) > dens) return; const sx = f && i % 2 ? 1 : 0; const hx = x + sx, hy = y;
        b.vline(x, hy + 2, 6, P.grass[2]!); b.set(hx - 1, hy, R[2]!); b.set(hx + 1, hy, R[2]!); b.set(hx, hy - 1, R[3]!); b.set(hx, hy + 1, R[1]!); b.set(hx, hy, v === 3 ? P.bloomGold[3]! : P.bloomGold[4]!); b.set(hx - 1, hy - 1, R[4]!); b.set(hx + 1, hy + 1, R[0]!); });
      for (const [x, y] of [[4, 20], [20, 20], [11, 20]] as [number, number][]) { b.set(x, y, P.grass[3]!); b.set(x, y + 1, P.grass[1]!); b.set(x + 1, y + 1, P.grass[2]!); b.set(x - 1, y + 1, P.grass[2]!); }
    }),

    tuft: (v, f) => sprite(24, 24, (b) => {
      const lays: [number, number, number][][] = [[[8, 9, -1], [11, 12, 0], [14, 10, 1], [17, 8, 1], [6, 6, -1]], [[7, 8, -1], [10, 11, -1], [13, 13, 0], [16, 9, 1], [19, 7, 1], [12, 6, 0]], [[9, 10, 0], [12, 7, 0], [15, 11, 1], [6, 12, -1], [18, 12, 1]], [[6, 10, -1], [10, 8, 0], [13, 12, 1], [17, 10, 0], [20, 12, 1], [8, 14, -1]]];
      b.shadow(13, 19, 8, 2, 0.22);
      for (const [x, h, lean] of lays[v & 3]!) { const hh = h + 4; const sw = f ? lean + (lean === 0 ? 1 : 0) : lean; for (let j = 0; j < hh; j++) { const t = j / hh; const xx = x + Math.round(sw * t * t * 2.6); const y = 19 - j; b.set(xx, y, t > 0.7 ? P.grass[4]! : t > 0.35 ? P.grass[3]! : P.grass[2]!); if (j < 2) b.set(xx + 1, y, P.grass[1]!); } }
      b.hline(5, 19, 15, P.grass[1]!); b.hline(7, 20, 11, P.grass[0]!);
    }),

    pebbles: (v) => sprite(24, 24, (b) => {
      const lays: number[][][] = [[[8, 15, 3.4, 2.4], [15, 13, 2.6, 1.9], [16, 18, 3, 2.1], [11, 19, 1.6, 1.2], [5, 19, 1.4, 1]], [[12, 13, 3.4, 2.4], [6, 16, 2.4, 1.8], [18, 17, 2.4, 1.8], [14, 19, 1.8, 1.2]], [[7, 13, 2.6, 2], [13, 16, 3.6, 2.5], [19, 14, 1.8, 1.4], [8, 19, 1.8, 1.2], [18, 19, 1.5, 1]], [[10, 14, 3, 2.3], [17, 16, 3.2, 2.2], [5, 18, 2, 1.5], [13, 19, 1.5, 1], [20, 12, 1.4, 1]]];
      for (const [x, y, rx, ry] of lays[v & 3]!) { b.shadow(x! + 1.5, y! + 1.5, rx! + 1, ry!, 0.3); ball(b, x!, y!, rx!, ry!, P.cobble, { hard: true, bias: (h2(x!, y!, v) - 0.5) * 0.8 }); }
    }),

    mushrooms: (v) => sprite(24, 24, (b) => {
      b.shadow(13, 20, 9, 2.4, 0.3); const brown = [P.leather[0]!, P.leather[1]!, P.leather[2]!, P.leather[3]!, P.sand[3]!];
      const lays: [number, number, number, number, number][][] = [[[8, 17, 4, 5, 0], [15, 14, 3.4, 4, 0], [12, 19, 2.2, 3, 1], [19, 18, 2.2, 2, 1]], [[12, 16, 5, 6, 0], [6, 18, 2.4, 3, 1], [18, 18, 3, 3, 0], [15, 20, 1.8, 2, 1]], [[7, 15, 3.4, 4, 1], [14, 17, 4.4, 5, 0], [19, 14, 2.2, 3, 0], [11, 20, 1.8, 2, 1]], [[10, 15, 3, 4, 0], [16, 17, 4, 5, 1], [5, 19, 2.2, 3, 0], [20, 20, 2, 2, 1]]];
      for (const [x, y, rx, h, k] of lays[v & 3]!) { const cap = k ? brown : P.roof; const sy = y - h + 1; b.vline(x, sy, h, P.bone[2]!); b.vline(x + 1, sy, h, P.bone[1]!); b.set(x - 1, sy, P.bone[4]!);
        ball(b, x + 0.5, sy - 0.5, rx, rx * 0.62, cap, { hard: true, clipBottom: sy + 1 }); if (!k) { b.set(x - 1, sy - 2, P.bone[4]!); b.set(x + 2, sy - 1, P.bone[3]!); b.set(x, sy, P.bone[3]!); } else b.set(x - 1, sy - 1, brown[4]!); }
      mossPatch(b, 4, 18, 16, 3, P.moss, 31 + v, 0.45); b.set(4, 20, P.moss[3]!);
    }),

    reeds: (v, f) => sprite(24, 48, (b) => {
      const gy = 44; b.shadow(13, gy + 1, 9, 2.4, 0.3);
      for (const [x, y, rx, ry, c] of [[12, gy + 1, 9, 2, 3], [12, gy + 1, 6, 1.2, 4]] as number[][]) for (let a = 0; a < 30; a++) { const t = (a / 30) * 6.283; if (Math.sin(t * 2 + v + f * 2) > 0.1) b.set(x! + Math.round(Math.cos(t) * rx!), y! + Math.round(Math.sin(t) * ry!), P.water[c!]!); }
      const stems: [number, number, number, number][][] = [[[8, 38, -1, 1], [12, 42, 0, 1], [15, 36, 1, 0], [18, 40, 1, 1], [5, 30, -1, 0]], [[7, 40, -1, 0], [11, 36, 0, 1], [14, 44, 1, 1], [17, 34, 1, 0], [20, 38, 1, 1]], [[9, 36, -1, 1], [12, 40, 1, 0], [16, 42, 0, 1], [19, 32, 1, 0], [5, 38, -1, 0]], [[6, 34, -1, 0], [10, 42, 0, 1], [14, 38, -1, 1], [17, 30, 1, 0], [20, 40, 1, 1]]];
      const st = stems[v & 3]!;
      st.forEach(([x, hh, lean, head], i) => { const top = gy - hh; for (let y = gy; y >= top; y--) { const t = (gy - y) / hh; const sw = (f ? 1 : 0) * (i % 2 ? -1 : 1); const xx = x + Math.round(lean * t * t * 3 + (t > 0.6 ? sw * (t - 0.4) * 1.5 : 0)); b.set(xx, y, t < 0.3 ? P.moss[1]! : P.moss[2]!); if (t < 0.6) b.set(xx + 1, y, P.moss[0]!); if (t > 0.3 && t < 0.8 && ((y + i) & 3) === 0) b.set(xx - 1, y, P.moss[3]!); }
        if (head) { const tx = x + Math.round(lean * 3 + (f ? (i % 2 ? -1 : 1) : 0)); for (let j = 0; j < 7; j++) { b.set(tx, top + j + 1, j < 2 ? wood[3]! : wood[2]!); b.set(tx + 1, top + j + 1, wood[1]!); b.set(tx - 1, top + j + 1, j > 0 && j < 6 ? wood[3]! : 0); } b.set(tx - 1, top + 2, wood[4]!); b.set(tx, top, P.moss[4]!); b.set(tx, top - 1, P.moss[3]!); } });
      for (const [x, lean] of [[10, -1], [14, 1], [7, -1], [17, 1]] as number[][]) for (let j = 0; j < 16; j++) { const t = j / 16; const xx = x! + Math.round(lean! * t * 5 + (f ? lean! * t : 0)); b.set(xx, gy - j - 1 - Math.round(t * t * 4), j > 10 ? P.moss[4]! : j > 5 ? P.moss[3]! : P.moss[2]!); }
    }),

    rock: (v) => sprite(24, 24, (b) => {
      b.shadow(14, 20, 11, 3, 0.42); const L = hill;
      const lays: number[][][] = [[[12, 13, 9, 7.2], [5, 18, 4.6, 3.6], [19, 18, 4.2, 3.2]], [[10, 14, 8, 6.8], [19, 16, 5, 4.6], [5, 19, 3.4, 2.8]], [[13, 14, 9.4, 7], [4, 17, 3.6, 3.6]], [[8, 15, 6.5, 5.6], [16, 13, 7.6, 6.6], [12, 19, 4, 2.8]]];
      const set = lays[v & 3]!;
      for (let i = set.length - 1; i >= 0; i--) { const [x, y, rx, ry] = set[i]!; boulder(b, x!, y!, rx!, ry!, L, v * 9 + i * 3 + 1, { ridge: 0.6, topY: 0.34 }); }
      b.line(11, 12, 13, 16, L[0]!); b.line(13, 16, 12, 18, L[0]!); b.set(10, 12, L[3]!);
      mossPatch(b, 4, 8, 18, 6, P.moss, v + 14, 0.78 - mood.weather * 0.35);
      b.ao(3, 21, 19, 2, 0.35);
    }),

    ore_node: (_v, f) => sprite(24, 24, (b) => {
      b.shadow(14, 20, 11, 3, 0.46); const G = mixR(grey, P.slate, 0.42);
      boulder(b, 5, 18.5, 4, 3, G, 5, { ridge: 0.6 }); boulder(b, 19, 18.5, 4.2, 3.2, G, 8, { ridge: 0.6 }); boulder(b, 12, 12, 10.6, 9.4, G, 2, { ridge: 0.6, topY: 0.3 });
      const V = P.clay; // rust veins: jagged strokes with a lit edge
      const veins: number[][] = [[6, 8, 9, 10, 8, 13, 10, 16], [14, 5, 15, 9, 18, 10, 17, 14, 19, 17], [10, 14, 6, 16, 7, 19]];
      for (const vn_ of veins) for (let i = 0; i + 3 < vn_.length; i += 2) { b.line(vn_[i]!, vn_[i + 1]!, vn_[i + 2]!, vn_[i + 3]!, V[2]!); b.line(vn_[i]! + 1, vn_[i + 1]!, vn_[i + 2]! + 1, vn_[i + 3]!, V[1]!); }
      for (const [x, y] of [[8, 11], [10, 13], [15, 10], [17, 12], [8, 17], [11, 15]] as number[][]) { b.set(x!, y!, V[3]!); b.set(x! - 1, y!, V[2]!); }
      const gl: number[][] = [[9, 9], [16, 8], [12, 15], [19, 13]]; const on = f ? [1, 3] : [0, 2];
      gl.forEach(([x, y], i) => { b.set(x!, y!, P.brass[3]!); if (on.includes(i)) { b.set(x!, y!, P.fire[4]!); b.set(x! - 1, y!, P.brass[4]!); b.set(x! + 1, y!, P.brass[4]!); b.set(x!, y! - 1, P.brass[4]!); b.set(x!, y! + 1, P.brass[3]!); } });
    }),

    fishing_spot: (_v, f) => sprite(24, 24, (b) => {
      const cx = 12, cy = 12; const rings: [number, number][] = f ? [[4.6, 2.8], [8.2, 4.7], [11.2, 6.2]] : [[3.4, 2], [6.8, 3.8], [10.2, 5.5]];
      rings.forEach(([rx, ry], k) => { for (let a = 0; a < 160; a++) { const t = (a / 160) * 6.283; const ca = Math.cos(t), sa = Math.sin(t); if (k === 2 && ca + sa > 0.5) continue; const x = cx + Math.round(ca * rx), y = cy + Math.round(sa * ry); const lit = ca + sa < 0.1; b.set(x, y, k === 2 ? P.water[4]! : lit ? P.water[5]! : P.water[3]!); } });
      b.rect(cx - 1, cy - 1, 2, 2, P.water[5]!); b.set(cx + 1, cy, P.water[4]!);
      for (const [x, y, d] of [[3, 18, 1], [19, 6, -1]] as [number, number, number][]) { const o = f ? d : 0; const D = P.deepwater; b.hline(Math.min(x + o, x + o + 3 * d), y, 4, D[1]!); b.hline(Math.min(x + o + d, x + o + 2 * d), y - 1, 2, D[1]!); b.hline(Math.min(x + o + d, x + o + 2 * d), y + 1, 2, D[2]!); b.set(x + o + 4 * d, y - (f ? 1 : 0), D[2]!); b.set(x + o + 5 * d, y - 1 + (f ? 1 : 0), D[2]!); b.set(x + o + 5 * d, y + 1 - (f ? 1 : 0), D[2]!); }
    }),

    bridge: (v) => sprite(24, 24, (b) => {
      
      for (let k = 0; k < 4; k++) { const y = k * 6, off = (k + v) % 2; const x0 = 2 - off, x1 = 22 + (off ? 0 : 1);
        for (let j = 0; j < 5; j++) for (let x = x0; x < x1; x++) { let c = j === 0 ? wood[3]! : j === 4 ? wood[1]! : wood[2]!; if (j > 0 && j < 4 && h2(x >> 2, y + j, v + k) > 0.86 && (x & 3) !== 0) c = wood[1]!; if (x === x0) c = wood[4]!; if (x === x1 - 1) c = wood[1]!; b.set(x, y + j, c); }
        b.set(x0 + 3, y + 2, wood[0]!); b.set(x1 - 4, y + 2, wood[0]!); b.hline(0, y + 5, 24, P.deepwater[2]!); }
      for (let y = 0; y < 24; y++) { b.set(0, y, wood[3]!); b.set(1, y, wood[2]!); b.set(22, y, wood[1]!); b.set(23, y, wood[0]!); }
      
    }),

    fence: (_v, _f, c) => fenceP(c.conn, 0), fence_post: () => sprite(24, 24, (b) => { b.shadow(14, 21, 6, 2, 0.35); post(b, 12, 4, 20, 2, true, 3); b.ao(7, 20, 12, 3, 0.4); }), gate: (_v, _f, c) => fenceP(c.conn, 1),

    hay: (v) => sprite(24, 24, (b) => {
      b.shadow(14, 21, 10, 3, 0.4); const H = hay;
      if (v % 4 === 2) { for (const [x, y, w] of [[2, 12, 20], [4, 5, 16]] as number[][]) { b.rect(x!, y!, w!, 8, H[3]!); b.hline(x!, y!, w!, H[4]!); b.rect(x!, y! + 7, w!, 1, H[0]!); b.vline(x! + w! - 1, y!, 8, H[1]!); b.vline(x!, y!, 8, H[4]!); for (let i = 0; i < w!; i += 3) b.set(x! + i, y! + 2 + (i % 2) * 3, H[2]!); b.vline(x! + 5, y!, 8, P.leather[1]!); b.vline(x! + w! - 6, y!, 8, P.leather[1]!); } b.rect(2, 20, 20, 1, H[0]!); }
      else { const cone = v % 4 === 1; const hgt = cone ? 18 : 14; for (let y = 20 - hgt; y <= 20; y++) { const t = (y - (20 - hgt)) / hgt; const hw = cone ? 1 + t * 8.6 : Math.sqrt(Math.max(0, 1 - ((1 - t) ** 2))) * 9.6; for (let x = Math.floor(12 - hw); x <= Math.ceil(12 + hw); x++) { const nx = (x - 12) / (hw + 0.5); let c = nx < -0.5 ? H[4]! : nx < 0.05 ? H[3]! : nx < 0.55 ? H[2]! : H[1]!; if ((x * 2 + y) % 7 === 0 && nx > -0.7) c = nx < 0.05 ? H[4]! : H[1]!; if (y > 18) c = H[0]!; if (x <= 12 - hw + 0.7 && y > 20 - hgt + 2) c = H[4]!; b.set(x, y, c); } }
        const by = cone ? 12 : 12; for (let x = 4; x < 21; x++) if (b.has(x, by)) { b.set(x, by, P.leather[2]!); b.set(x, by + 1, P.leather[0]!); } for (const [x, y] of [[10, 3], [13, 4], [11, 2]] as number[][]) if (!cone) { b.set(x!, y! + (v === 0 ? 1 : 3), H[4]!); } if (cone) { b.vline(12, 0, 4, wood[2]!); b.set(12, 0, wood[4]!); } }
      for (const [x, y] of [[3, 21], [19, 21], [21, 20], [8, 22]] as number[][]) { b.set(x!, y!, H[3]!); b.set(x! + 1, y!, H[2]!); }
      b.ao(3, 20, 19, 3, 0.35);
    }),

    cairn: (v, f) => sprite(24, 48, (b) => {
      const gy = 44; b.shadow(14, gy + 1, 11, 3, 0.42); const L = v === 1 ? kn : hill;
      boulder(b, 12, gy - 4, 10.4, 5.2, L, 21 + v, { ridge: 0.6, topY: 0.3 }); boulder(b, 12, gy - 11.5, 7.6, 4.2, L, 22 + v, { ridge: 0.58 }); boulder(b, 13, gy - 17, 5.4, 3.4, L, 23 + v, { ridge: 0.55 });
      if (v === 0) { boulder(b, 12, gy - 22.5, 3.4, 2.6, L, 24, { ridge: 0.55 }); boulder(b, 5, gy - 1.5, 3, 2.2, L, 25); boulder(b, 20, gy - 1, 2.6, 2, L, 26); }
      if (v === 1) { boulder(b, 12, gy - 21, 3.4, 2.4, L, 27, { ridge: 0.55 });
        const pts: [number, number][] = [[8, gy - 22], [9, gy - 34], [14, gy - 37], [17, gy - 33], [16, gy - 22]]; stoneBlock(b, pts, kn, 41, { ridge: 0.5, topY: 0.1, strata: 7 });
        b.hline(11, gy - 30, 3, kn[0]!); b.line(11, gy - 28, 14, gy - 26, kn[0]!); b.line(14, gy - 28, 11, gy - 26, kn[0]!); b.vline(12, gy - 25, 3, kn[0]!); b.hline(10, gy - 29, 1, kn[4]!);
        const g = f ? P.brass[4]! : P.fire[4]!; b.set(15, gy - 34, g); b.set(14, gy - 35, P.brass[4]!); b.set(16, gy - 34, f ? P.brass[3]! : P.brass[4]!); b.set(15, gy - 33, f ? 0 : P.brass[3]!); b.set(15, gy - 35, f ? 0 : P.brass[3]!); }
      if (v === 2) { const B = P.bone; const sx = 13, sy = gy - 24; ball(b, sx, sy, 4.4, 3.8, B, { hard: true, bias: 0.3 }); b.rect(sx - 2, sy + 2, 5, 3, B[2]!); b.hline(sx - 2, sy + 4, 5, B[1]!); for (const x of [sx - 2, sx, sx + 2]) b.set(x, sy + 4, B[4]!); b.rect(sx - 3, sy - 1, 3, 3, B[0]!); b.rect(sx + 1, sy - 1, 3, 3, B[0]!); b.set(sx - 3, sy - 1, B[1]!); b.set(sx, sy + 2, B[0]!); b.set(sx - 1, sy + 1, B[0]!); b.set(sx - 3, sy - 3, B[4]!); b.set(sx - 2, sy - 3, B[4]!); boulder(b, 5, gy - 1.5, 3, 2.2, L, 25); boulder(b, 20, gy - 1, 2.6, 2, L, 26); }
      mossPatch(b, 3, gy - 16, 18, 16, P.moss, 17 + v, 0.8 - mood.weather * 0.25); b.ao(2, gy, 20, 3, 0.4);
    }),

    standing_stone: (v, f) => sprite(24, 72, (b) => {
      const gy = 68; b.shadow(14, gy + 1, 11, 3, 0.45);
      if (v === 0) { const L = kn; const pts: [number, number][] = [[6, gy], [5, 44], [7, 14], [10, 4], [15, 2], [19, 9], [19, 38], [21, gy]];
        stoneBlock(b, pts, L, 3, { ridge: 0.55, topY: 0.04, strata: 6 }); for (let y = 24; y < 46; y += 7) { const x = 9 + (y % 2) * 2; b.hline(x, y, 4, L[0]!); b.set(x + 1, y - 1, L[0]!); b.set(x + 2, y - 2, L[0]!); b.set(x + 3, y - 1, L[0]!); b.hline(x, y + 1, 4, L[4]!); }
        b.line(10, 15, 12, 20, L[0]!); b.set(11, 12, L[3]!);
        for (let y = 34; y < 50; y++) for (let x = 12; x < 20; x++) if (b.has(x, y) && vn(x / 2, y / 2, 18) > 0.6) b.set(x, y, vn(x / 2, y / 2, 18) > 0.74 ? P.brass[3]! : P.brass[2]!);
        boulder(b, 5, gy - 1.5, 3.4, 2.4, L, 7); boulder(b, 21, gy - 1, 2.6, 2, L, 8); }
      else { const lean = v === 1 ? 3 : -2; const H = v === 1 ? 42 : 34; const w = v === 1 ? 7 : 8; const L = v === 1 ? hill : kn;
        const pts: [number, number][] = [[12 - w, gy], [12 - w + 0.5 + lean * 0.4, gy - H * 0.5], [12 - w + 1 + lean, gy - H + 2], [12 + lean + 1, gy - H - 2], [12 + w - 2 + lean, gy - H + 4], [12 + w - 1 + lean * 0.5, gy - H * 0.4], [12 + w, gy]];
        stoneBlock(b, pts, L, 11 + v, { ridge: 0.5, topY: 0.06, strata: 5 }); if (v === 2) { b.line(10, gy - 24, 13, gy - 18, L[0]!); b.set(9, gy - 25, L[4]!); } else { b.hline(11, gy - 22, 3, L[1]!); }
        mossPatch(b, 4, gy - 14, 16, 14, P.moss, 33 + v, 0.72); boulder(b, 20, gy - 1, 2.6, 2, L, 9); }
      b.ao(3, gy - 1, 18, 3, 0.4); void f;
    }),

    stepping_stones: (v) => sprite(72, 24, (b) => {
      const xs = [6, 20, 34, 47, 60]; xs.forEach((x, i) => { const y = 12 + [1, -2, 2, -1, 1][(i + v) % 5]!; const rx = 6.4 + (i % 2) * 0.8, ry = 4;
        for (let a = 0; a < 60; a++) { const t = (a / 60) * 6.283; if (Math.sin(t) > -0.2) b.set(x + Math.round(Math.cos(t) * (rx + 1.6)), y + 2 + Math.round(Math.sin(t) * (ry + 1.2)), P.water[2]!); if (Math.sin(t * 3 + i) > 0.6 && Math.sin(t) > 0) b.set(x + Math.round(Math.cos(t) * (rx + 2.6)), y + 2 + Math.round(Math.sin(t) * (ry + 2)), P.water[5]!); }
        ball(b, x, y + 1.5, rx, ry, P.cobble, { hard: true, bias: 0.55 });
        for (let xx = x - 8; xx <= x + 8; xx++) for (let yy = y - 4; yy <= y + 7; yy++) { if (!b.has(xx, yy)) continue; const dx = (xx - x) / rx, dy = (yy - y - 1.5) / ry; const d = dx * dx + dy * dy; if (d > 0.7 && d <= 1.2 && (dy > 0.2 || dx > 0.6)) b.set(xx, yy, P.water[1]!); }
        b.line(x - 3, y, x + 1, y + 1, P.cobble[1]!); b.line(x + 2, y - 1, x + 4, y, P.cobble[1]!); b.set(x - 4, y - 1, P.cobble[4]!); b.set(x - 3, y - 2, P.cobble[4]!); b.set(x, y - 2, P.cobble[4]!); });
    }),

    scramble_log: (_v, f) => sprite(72, 24, (b) => {
      b.shadow(37, 21, 32, 3, 0.36);
      for (const cx of [11, 60]) { for (const sx of [-1, 1]) limb(b, cx + sx * 6, 21, cx + sx * 1, 9, 1.8, 1.4, wood, cx + sx, sx > 0 ? -0.3 : 0.1); b.hline(cx - 5, 17, 11, wood[1]!); }
      capsule(b, 8, 9, 63, 9, 4.6, wood, { edge: true, tex: hgrain(8) }); b.hline(10, 6, 52, wood[4]!); for (let x = 12; x < 60; x += 9) b.hline(x, 8, 4, wood[3]!);
      ball(b, 7, 9, 2.8, 4.4, [wood[1]!, wood[2]!, wood[3]!, wood[4]!, P.sand[3]!], { hard: true, rim: false });
      for (const x of [20, 34, 48]) { b.vline(x, 5, 9, wood[1]!); b.vline(x + 1, 5, 2, P.bloomRed[3]!); }
      b.rect(8, 11, 5, 2, P.bloomRed[2]!); b.hline(8, 11, 5, P.bloomRed[3]!); b.ao(8, 19, 56, 3, 0.32); pennant(b, 4, 0, f);
    }),

    scramble_net: (_v, f) => sprite(48, 72, (b) => {
      const gy = 68; b.shadow(26, gy + 1, 22, 3.6, 0.4);
      post(b, 7, 14, gy, 3, true, 4); post(b, 40, 14, gy, 3, true, 5);
      for (const sx of [-1, 1]) limb(b, sx < 0 ? 7 : 40, gy - 14, sx < 0 ? 0 : 47, gy, 1.6, 1, wood, 80 + sx);
      capsule(b, 5, 15, 42, 15, 2.4, wood, { edge: true, tex: hgrain(3) }); b.hline(6, 13, 36, wood[4]!);
      const N = hay; for (let x = 10; x <= 38; x += 4) for (let y = 18; y < 62; y++) { const sag = Math.round(Math.sin((x - 10) / 28 * Math.PI) * 2); const sw = f && y > 44 ? 1 : 0; b.set(x + sw + (y > 50 ? 1 : 0), y + sag * (y > 56 ? 1 : 0) * 0, y % 2 ? N[2]! : N[3]!); }
      for (let y = 22; y < 62; y += 5) for (let x = 9; x < 39; x++) { const sw = f && y > 44 ? 1 : 0; b.set(x + sw, y + Math.round((x - 9) * 0.06), (x & 3) < 2 ? N[3]! : N[1]!); }
      for (let x = 10; x <= 38; x += 4) for (let y = 22; y < 62; y += 5) { const sw = f && y > 44 ? 1 : 0; b.set(x + sw + (y > 50 ? 1 : 0), y + Math.round((x - 9) * 0.06), N[4]!); b.set(x + sw + 1 + (y > 50 ? 1 : 0), y + 1 + Math.round((x - 9) * 0.06), N[0]!); }
      for (let x = 9; x < 39; x += 4) { b.set(x, 17, N[3]!); b.set(x, 16, N[2]!); }
      pennant(b, 40, 2, f); b.ao(4, gy - 1, 40, 3, 0.35);
    }),

    scramble_rope: (_v, f) => sprite(24, 72, (b) => {
      const gy = 68; b.shadow(11, gy + 1, 9, 3, 0.4); post(b, 5, 10, gy, 3, false, 7); b.ao(0, gy - 1, 12, 3, 0.35);
      capsule(b, 5, 9, 22, 9, 2.4, wood, { edge: true, tex: hgrain(9) }); b.hline(6, 7, 16, wood[4]!); limb(b, 6, 20, 14, 10, 1.4, 1, wood, 91); b.set(23, 10, wood[1]!);
      const R2 = hay; const bx = 17; for (let y = 11; y < 56; y++) { const k = (y - 10) / 45; const sw = f ? Math.round(k * 2) : Math.round(-k * 2) + 0; const x = bx + sw; b.set(x, y, (y >> 1) % 2 ? R2[3]! : R2[2]!); b.set(x + 1, y, (y >> 1) % 2 ? R2[1]! : R2[0]!); }
      for (const ky of [24, 36, 48]) { const k = (ky - 10) / 45; const x = bx + (f ? Math.round(k * 2) : Math.round(-k * 2)); b.rect(x - 1, ky, 4, 3, R2[3]!); b.hline(x - 1, ky, 4, R2[4]!); b.hline(x - 1, ky + 2, 4, R2[0]!); }
      { const x = bx + (f ? 2 : -2); ball(b, x + 1, 56, 3.6, 3.2, R2, { hard: true }); b.set(x, 54, R2[4]!); }
      pennant(b, 5, 0, f);
    }),

    scramble_wall: (_v, f) => sprite(48, 48, (b) => {
      const gy = 44; b.shadow(26, gy + 1, 22, 3.4, 0.42); const L = hill;
      let y = gy - 3; let row = 0; while (y > 20) { const hh = 6; let x = 2 + (row % 2 ? 4 : 0) - (row % 2 ? 0 : 0); if (row % 2) { stoneBlock(b, [[2, y - hh], [6, y - hh], [6, y], [2, y]], L, row, { ridge: 0.6, topY: 0.15 }); } while (x < 46) { const w = 7 + Math.floor(h2(x, row, 3) * 6); const x1 = Math.min(46, x + w); const hv = hh + (h2(row, x, 5) > 0.8 ? 1 : 0); stoneBlock(b, [[x, y - hv], [x1, y - hv], [x1, y], [x, y]], L, row * 7 + x, { ridge: 0.65, topY: 0.18, strata: 9 }); x = x1 + 1; } y -= hh + 1; row++; }
      for (const [x, yy] of [[10, 34], [22, 28], [32, 36], [38, 26], [16, 40]] as number[][]) { b.rect(x!, yy!, 4, 2, L[4]!); b.hline(x!, yy! + 2, 4, L[0]!); }
      for (let x = 1; x < 47; x++) { b.set(x, 19, L[3]!); b.set(x, 18, L[4]!); b.set(x, 20, L[0]!); } for (let x = 0; x < 48; x++) { b.set(x, 15, wood[4]!); b.set(x, 16, wood[3]!); b.set(x, 17, wood[2]!); b.set(x, 18 > 17 ? 18 : 18, wood[1]!); }
      b.hline(0, 14, 48, wood[3]!); b.vline(0, 14, 5, wood[4]!); b.vline(47, 14, 5, wood[0]!); for (let x = 5; x < 48; x += 11) { b.set(x, 16, wood[1]!); b.set(x + 1, 16, wood[1]!); }
      const R2 = hay; for (let j = 0; j < 22; j++) { const x = 30 + (f ? Math.round(j * 0.05) : 0); b.set(x, 19 + j, j % 3 ? R2[3]! : R2[2]!); b.set(x + 1, 19 + j, R2[1]!); } for (let j = 0; j < 4; j++) b.set(29 + j, 40 + (j & 1), R2[3]!);
      mossPatch(b, 1, 24, 46, 20, P.moss, 77, 0.8 - mood.weather * 0.2); pennant(b, 45, 4, f); b.ao(1, gy - 1, 46, 3, 0.4);
    }),
  };

  function bushP(v: number, f: number, berry: boolean): Sprite {
    return sprite(24, 24, (b) => {
      const lay: [number, number, number, number, number][][] = [[[8, 14, 7, 6, 0], [16, 13, 7, 6, 1], [12, 8, 7, 6, 1]], [[7, 12, 6, 5, 0], [15, 15, 8, 6, 1], [14, 8, 6, 6, 0]], [[9, 9, 7, 6, 1], [16, 12, 6, 6, 0], [11, 15, 8, 5, 0]], [[8, 11, 6, 6, 0], [16, 10, 6, 6, 1], [12, 15, 9, 5, 1]]];
      b.shadow(14, 20, 11, 3, 0.4); const d = 0.5 + mood.lush * 0.45; const cb = -(mood.canopy - 0.5) * 0.3;
      lay[v & 3]!.forEach(([x, y, rx, ry, sw], i) => clump(b, x, y, rx, ry, shrub, 120 + v * 5 + i, { bias: (i === 2 ? 0.2 : -0.3) + cb, sw, f, dens: d }));
      if (berry) { const bp: number[][] = [[8, 14], [15, 11], [12, 17], [18, 15], [10, 9], [14, 7]]; bp.forEach(([x, y], i) => { if (!b.has(x!, y!)) return; if (h2(i, v, 12) > 0.4 + mood.lush * 0.55) return; const R = P.bloomRed; b.set(x!, y!, R[2]!); b.set(x! + 1, y!, R[1]!); b.set(x!, y! + 1, R[1]!); b.set(x! + 1, y! + 1, R[0]!); b.set(x!, y!, R[3]!); b.set(x! - (i % 2 ? 0 : 1), y! - 1, R[4]!); }); }
      b.selout(shrub[0]!, 0.15, 0.5); b.ao(3, 20, 19, 2, 0.35);
    });
  }

  /** Fence/gate: posts every tile, real rails to connected neighbours (horizontal 2-px rails; vertical runs drawn as a rail pair running up/down the 3/4 view). */
  function fenceP(conn: number, gate: number): Sprite {
    return sprite(24, 24, (b) => {
      const n = !!(conn & 1), e = !!(conn & 2), s = !!(conn & 4), w = !!(conn & 8); const horiz = e || w || (!n && !s); const cx = 12;
      b.shadow(14, 21, 10, 2.2, 0.32);
      const hrail = (x0: number, x1: number): void => { for (const [y, hh] of [[7, 2], [13, 2]] as [number, number][]) { for (let j = 0; j < hh; j++) b.hline(x0, y + j, x1 - x0 + 1, j === 0 ? wood[4]! : wood[2]!); b.hline(x0, y + hh, x1 - x0 + 1, wood[0]!); for (let x = x0; x <= x1; x++) if (h2(x >> 2, y, 5) > 0.7) b.set(x, y + 1, wood[1]!); } };
      const vrail = (y0: number, y1: number): void => { // two rails (lower drawn first, shifted 1px) running along the view axis; each reaches the tile edge so neighbours join
        for (let y = y0; y <= y1; y++) { if (y < 0 || y > 23) continue; const cy = y; for (let x = cx; x <= cx + 2; x++) if (cy >= 7 && ((n && cy <= 13) || (s && cy >= 12))) b.set(x, cy, x === cx ? wood[2]! : x === cx + 1 ? wood[1]! : wood[0]!); }
      };
      const beams = (): void => {
        if (n) { for (let y = 0; y <= 13; y++) for (let x = cx; x <= cx + 2; x++) b.set(x, y, x === cx ? wood[2]! : x === cx + 1 ? wood[1]! : wood[0]!); for (let y = 0; y <= 7; y++) for (let x = cx - 2; x <= cx; x++) b.set(x, y, x === cx - 2 ? wood[4]! : x === cx - 1 ? wood[3]! : wood[2]!); }
        if (s) { for (let y = 12; y <= 23; y++) for (let x = cx; x <= cx + 2; x++) b.set(x, y, x === cx ? wood[2]! : x === cx + 1 ? wood[1]! : wood[0]!); for (let y = 6; y <= 23; y++) for (let x = cx - 2; x <= cx; x++) b.set(x, y, x === cx - 2 ? wood[4]! : x === cx - 1 ? wood[3]! : wood[2]!); }
      };
      void vrail;
      if (gate) {
        const closedLeaf = (x0: number, x1: number): void => { for (let x = x0; x <= x1; x++) for (let y = 6; y <= 19; y++) { let c = (x - x0) % 3 === 0 ? wood[4]! : (x - x0) % 3 === 1 ? wood[3]! : wood[2]!; if (y === 6 || y === 7) c = wood[4]!; if (y === 18 || y === 19) c = wood[1]!; if (y === 12 || y === 13) c = wood[1]!; b.set(x, y, c); } b.line(x0, 18, x1, 7, wood[0]!); b.line(x0, 19, x1, 8, wood[4]!); b.set(x1 - 1, 12, P.iron[4]!); b.set(x1 - 1, 13, P.iron[2]!); b.set(x0 + 1, 8, P.iron[3]!); b.set(x0 + 1, 17, P.iron[3]!); };
        if (horiz) { if (w) hrail(0, 3); if (e) hrail(20, 23); post(b, 3, 4, 20, 2, true, 8); post(b, 21, 4, 20, 2, true, 9); closedLeaf(5, 18); }
        else { beams(); for (let y = 6; y <= 19; y++) for (let x = cx - 1; x <= cx + 1; x++) b.set(x, y, y % 6 === 0 ? wood[1]! : x === cx - 1 ? wood[4]! : wood[3]!); post(b, cx, 4, 20, 2, true, 8); b.set(cx + 3, 11, P.iron[4]!); b.set(cx + 3, 12, P.iron[2]!); }
        b.ao(2, 20, 20, 3, 0.35); return;
      }
      const lone = !n && !e && !s && !w;
      if (horiz) { if (w) hrail(0, cx - 1); if (e) hrail(cx + 1, 23); if (lone) hrail(cx + 1, cx + 5); }
      beams();
      const end = (n ? 1 : 0) + (e ? 1 : 0) + (s ? 1 : 0) + (w ? 1 : 0) !== 2 || ((n || s) && (e || w));
      post(b, cx, end ? 3 : 5, 20, 2, end, 6 + conn); b.ao(7, 20, 12, 3, 0.4);
      if (lone) { b.set(cx + 6, 8, wood[0]!); }
    });
  }

  return (kind, v, f, ctx) => { const p = painters[kind]; if (!p) return sprite(24, 24, () => undefined); return p(v, f, ctx); };
}
void mixC; void clampN;
