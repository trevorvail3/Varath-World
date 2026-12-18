/** Style C props: exaggerated, outlined, instantly readable world objects. Canvas = (w*24) x ((h+up)*24); ax = w*12, ay = height. */
import { Px, type Sprite } from "../kit.ts";
import { PROP_SHAPES, type PropKind } from "../types.ts";
import { K, ORE, OL, sprite, gshadow, poly, blob, box } from "./c-pal.ts";

const T = 24;
const S = (kind: PropKind): { W: number; H: number } => { const s = PROP_SHAPES[kind]; return { W: s.w * T, H: (s.h + s.up) * T }; };

function flame(p: Px, cx: number, by: number, h: number, f: number): void {
  const w = h > 8 ? 3 : 2; const sw = f ? 1 : 0;
  poly(p, [[cx - w - 1, by], [cx - w, by - h * 0.5], [cx - 1 + sw, by - h], [cx + 1, by - h * 0.55], [cx + w, by - h * 0.4 + 1], [cx + w + 1, by]], K.fire2);
  poly(p, [[cx - w + 1, by], [cx - w + 1, by - h * 0.4], [cx + sw, by - h * 0.8], [cx + w - 1, by - h * 0.35], [cx + w, by]], K.ember);
  poly(p, [[cx - 1, by], [cx - 1, by - h * 0.3], [cx + sw, by - h * 0.55], [cx + 1, by - h * 0.25], [cx + 1, by]], K.fire);
}

export function paintProp(kind: PropKind, v: number, f: number): Sprite {
  const { W, H } = S(kind); const ax = W >> 1; const ay = H;
  const mk = (fn: (p: Px) => void, post?: (p: Px) => void, outline = true): Sprite => sprite(W, H, ax, ay, fn, post, outline);
  const gs = (cx: number, y: number, rx: number): ((p: Px) => void) => (p) => gshadow(p, cx, y, rx);
  switch (kind) {
    case "tree_oak": return mk((p) => {
      const sway = f ? 1 : 0;
      // trunk with obvious chop base: pale cut-wood notch + root flare
      poly(p, [[19, 44], [29, 44], [30, 62], [34, 69], [14, 69], [18, 62]], K.wd1);
      poly(p, [[25, 44], [29, 44], [30, 62], [34, 69], [24, 69]], K.wd2);
      p.vline(21, 46, 14, K.wdh);
      poly(p, [[20, 58], [28, 58], [26, 65], [22, 65]], K.wdh); p.hline(21, 60, 6, K.wd1); p.hline(22, 63, 4, K.wd2); // chop notch
      p.rect(15, 67, 3, 2, K.wd3); p.rect(31, 67, 3, 2, K.wd3);
      const o: [number, number, number][] = [[24 + sway, 22, 17], [11 + sway, 31, 11], [37 + sway, 31, 11], [24 + sway, 38, 11], [17 + sway, 14, 10], [31 + sway, 14, 10]];
      blob(p, o, K.l1, K.l3);
      for (const [cx, cy, rr] of o) { // leaf clumps: lit cap on the upper-left, darker crescent under it
        p.hline(Math.round(cx - rr * 0.55), Math.round(cy - rr * 0.55), 4, K.lh); p.hline(Math.round(cx - rr * 0.55) + 1, Math.round(cy - rr * 0.55) - 1, 3, K.lh); p.set(Math.round(cx - rr * 0.55) - 1, Math.round(cy - rr * 0.55) + 1, K.lh);
        for (let a = 10; a <= 85; a += 9) p.set(Math.round(cx + Math.cos(a * Math.PI / 180) * rr * 0.6), Math.round(cy + Math.sin(a * Math.PI / 180) * rr * 0.6), K.l2);
      }
      if (v % 4 === 3) for (const [x, y] of [[14, 24], [30, 28], [22, 36], [36, 22]] as const) { p.rect(x + sway, y, 2, 2, K.red); p.set(x + sway, y + 1, K.red2); }
    }, gs(24, 68, 15));
    case "tree_pine": return mk((p) => {
      const sway = f ? 1 : 0;
      poly(p, [[9, 56], [15, 56], [16, 66], [18, 70], [6, 70], [8, 66]], K.wd1); poly(p, [[12, 56], [15, 56], [16, 66], [18, 70], [12, 70]], K.wd2);
      poly(p, [[9, 64], [15, 64], [14, 68], [10, 68]], K.wdh); p.hline(10, 66, 4, K.wd1);
      const tiers: [number, number, number][] = [[46, 62, 11], [32, 52, 9], [19, 40, 7], [6, 28, 5]]; // [yTop, yBottom, halfWidth]
      tiers.forEach(([yt, yb, hw], i) => {
        const dx = i === 3 ? sway : i === 2 ? 0 : 0; const cx = 12 + dx;
        poly(p, [[cx, yt - 2], [cx + hw + 1, yb], [cx - hw, yb]], K.pn1);
        poly(p, [[cx, yt - 2], [cx + hw + 1, yb], [cx + 1, yb]], K.pn2);
        for (let k = 0; k < 3; k++) p.hline(cx - hw + 2 + k * 4, yb - 2 - (k % 2), 3, K.pn3);
        p.hline(cx - hw, yb, hw * 2 + 1, K.pn3);
      });
      p.set(11 + sway, 6, K.lh); p.set(10, 14, K.lh);
    }, gs(12, 69, 9));
    case "tree_dead": return mk((p) => {
      poly(p, [[9, 20], [15, 20], [16, 60], [20, 70], [4, 70], [8, 60]], K.dead1); poly(p, [[12, 20], [15, 20], [16, 60], [20, 70], [12, 70]], K.dead2);
      p.line(9, 30, 3, 20, K.dead1); p.line(10, 30, 4, 20, K.dead1); p.line(4, 20, 2, 12, K.dead2); p.line(15, 38, 21, 26, K.dead1); p.line(16, 38, 22, 26, K.dead2); p.line(21, 26, 22, 18, K.dead2); p.line(12, 20, 12, 8, K.dead1); p.line(11, 20, 11, 8, K.dead2); p.line(11, 14, 6, 8, K.dead2);
      p.rect(10, 40, 3, 5, K.black); p.set(11, 41, K.dark); // hollow
      p.hline(9, 66, 5, K.wd3);
    }, gs(12, 69, 8));
    case "stump": return mk((p) => {
      poly(p, [[4, 12], [20, 12], [21, 19], [17, 21], [7, 21], [3, 19]], K.wd2); poly(p, [[14, 12], [20, 12], [21, 19], [17, 21], [14, 21]], K.wd3);
      p.ellipse(12, 11, 8, 4, K.wdh); p.ellipse(12, 11, 5, 2, K.wd1); p.hline(9, 11, 6, K.wd2); p.set(12, 10, K.wd2);
      p.vline(6, 14, 5, K.wd1); p.vline(10, 15, 5, K.wd1);
    }, gs(12, 21, 10));
    case "log": return mk((p) => {
      box(p, 7, 8, 38, 11, K.wd1, K.wd2, K.wdh); p.hline(10, 12, 12, K.wd2); p.hline(24, 14, 14, K.wd2); p.hline(30, 10, 8, K.wd2);
      p.ellipse(7, 13, 3, 5, K.wdh); p.ellipse(7, 13, 1, 3, K.wd1); p.set(7, 13, K.wd2);
      p.rect(36, 5, 3, 3, K.wd2); p.hline(36, 5, 3, K.wd1);
    }, gs(26, 20, 18));
    case "bush": case "bush_berry": return mk((p) => {
      blob(p, [[12, 12, 9], [6, 15, 6], [18, 15, 6], [12, 17, 7]], K.l1, K.l3);
      p.hline(7, 7, 4, K.lh); p.hline(8, 6, 3, K.lh); p.hline(3, 12, 2, K.lh); for (let a = 10; a <= 85; a += 10) { p.set(Math.round(12 + Math.cos(a * Math.PI / 180) * 6), Math.round(14 + Math.sin(a * Math.PI / 180) * 5), K.l2); }
      if (kind === "bush_berry") for (const [x, y] of [[8, 11], [15, 9], [12, 15], [18, 14], [6, 16]] as const) { p.rect(x, y, 2, 2, K.red); p.set(x, y + 1, K.red2); p.set(x + 1, y, "#ffa090"); }
    }, gs(12, 21, 10));
    case "flowers": return mk((p) => {
      const cols: [string, string][] = [[K.yel, K.orn], [K.pink, K.pink2], [K.white, K.cream2], [K.blu, K.blu2]];
      for (let i = 0; i < 3; i++) { const x = 3 + i * 7 + (v + i) % 3, y = 6 + ((i * 5 + v * 3) % 9); const [a, b] = cols[(v + i) % 4]!; p.rect(x, y, 3, 3, a); p.set(x + 1, y + 1, b); p.vline(x + 1, y + 3, 3, K.g3); }
    });
    case "tuft": return mk((p) => {
      const x = 5 + (v * 4) % 10, y = 10 + (v * 3) % 8; for (const [dx, , h] of [[0, 0, 4], [2, 1, 6], [4, 0, 4], [6, 1, 5]] as const) p.vline(x + dx, y - h + 4, h, K.g3); p.vline(x + 2, y - 1, 3, K.gh);
    }, undefined, false);
    case "pebbles": return mk((p) => {
      for (const [x, y, w] of [[5, 10, 5], [13, 14, 4], [9, 17, 3]] as const) { p.rect(x, y, w, 3, K.s1); p.hline(x, y + 2, w, K.s3); p.set(x + 1, y, K.sh); }
    });
    case "mushrooms": return mk((p) => {
      const m = (x: number, y: number, s: number): void => { p.rect(x + 1, y + s, s, s, K.cream); p.ellipse(x + 1 + (s >> 1), y + 1, s + 1, 2, K.red); p.set(x + 1, y, K.white); p.set(x + 3, y + 1, K.white); };
      m(5, 9, 2); m(14, 12, 3);
    });
    case "reeds": return mk((p) => {
      for (const [x, h] of [[6, 28], [11, 38], [16, 30], [9, 22]] as const) { p.vline(x, 44 - h, h, K.l3); p.vline(x + 1, 44 - h + 3, h - 3, K.l2); }
      for (const [x, h] of [[11, 38], [16, 30]] as const) { p.rect(x - 1, 44 - h - 2, 3, 8, K.wd2); p.vline(x - 1, 44 - h - 2, 8, K.wd1); }
      p.line(6, 18, 2, 12, K.l3); p.line(9, 22, 12, 16, K.l3);
    }, gs(12, 46, 9));
    case "rock": return mk((p) => {
      poly(p, [[3, 19], [2, 12], [7, 6], [15, 5], [21, 10], [22, 19], [18, 21], [6, 21]], K.s2);
      poly(p, [[3, 19], [2, 12], [7, 6], [15, 5], [13, 11], [8, 14], [6, 19]], K.s1);
      poly(p, [[22, 19], [21, 10], [17, 12], [16, 19], [18, 21]], K.s3); p.hline(6, 20, 13, K.s3);
      p.set(8, 8, K.sh); p.set(9, 7, K.sh); p.line(12, 12, 15, 17, K.s3);
    }, gs(12, 21, 11));
    case "ore_node": return mk((p) => {
      const [c, c2] = ORE[v % 4]!;
      poly(p, [[2, 21], [1, 12], [5, 6], [11, 3], [18, 5], [22, 11], [22, 21]], K.s3);
      poly(p, [[2, 21], [1, 12], [5, 6], [11, 3], [15, 4], [13, 12], [9, 18], [9, 21]], K.s2);
      poly(p, [[2, 17], [1, 12], [5, 6], [9, 4], [7, 9], [4, 14]], K.s1);
      // bright, chunky ore crystals (silhouette-breaking)
      const crystals: [number, number, number, number][] = [[10, 5, 5, 6], [4, 12, 4, 5], [15, 11, 5, 5], [9, 15, 4, 4], [18, 5, 3, 4]];
      crystals.forEach(([x, y, w, h], i) => { if (i === 4 && v % 2) return; p.rect(x, y, w, h, c); p.rect(x + 1, y + h - 2, w - 1, 2, c2); p.set(x, y, "#ffffff"); if (w > 3) p.set(x + 1, y, K.white); });
      p.set(14, 4, K.white); p.set(6, 11, K.white);
    }, gs(12, 22, 11));
    case "fishing_spot": return mk((p) => {
      const t = f ? 1 : 0;
      const ring = (rx: number, ry: number, col: string): void => { for (let a = 0; a < 64; a++) { const th = (a / 64) * Math.PI * 2; p.set(12 + Math.round(Math.cos(th) * rx), 14 + Math.round(Math.sin(th) * ry), col); } };
      ring(10 + t, 5 + t, K.foam); ring(6 + t, 3 + (t ? 1 : 0), K.wl); p.ellipse(12, 14, 3, 1, K.foam);
      // leaping fish (arched)
      const q = new Px(24, 24); const fy = 3 + t;
      q.rect(8, fy + 2, 9, 5, K.orn); q.rect(10, fy, 5, 2, K.orn); q.rect(9, fy + 6, 8, 2, K.cream); q.rect(10, fy + 5, 6, 1, K.orn2); poly(q, [[17, fy + 4], [21, fy + 1], [21, fy + 8]], K.orn2); q.rect(6, fy + 3, 2, 3, K.orn); q.rect(10, fy - 2, 3, 2, K.orn2); q.set(8, fy + 3, K.white); q.set(7, fy + 3, OL); q.rect(12, fy + 2, 1, 4, K.orn2);
      q.outline(OL, true); p.blit(q, 0, 0);
      p.set(5, 8, K.foam); p.set(19, 9, K.foam); p.set(18, 11 + t, K.wl); p.set(6, 11, K.wl);
    }, undefined, false);
    case "fence": return mk((p) => {
      p.rect(0, 8, T, 3, K.wd1); p.hline(0, 10, T, K.wd2); p.rect(0, 15, T, 3, K.wd1); p.hline(0, 17, T, K.wd2);
      p.rect(1, 3, 5, 18, K.wd1); p.rect(4, 3, 2, 18, K.wd2); p.hline(1, 3, 4, K.wdh); p.hline(1, 2, 5, K.wd2);
    }, gs(12, 22, 11));
    case "fence_post": return mk((p) => { p.rect(8, 5, 8, 16, K.wd1); p.rect(13, 5, 3, 16, K.wd2); p.hline(8, 5, 7, K.wdh); p.rect(7, 3, 10, 3, K.wd2); p.hline(7, 3, 9, K.wd1); }, gs(12, 22, 8));
    case "gate": return mk((p) => {
      p.rect(1, 3, 4, 18, K.wd1); p.rect(19, 3, 4, 18, K.wd1); p.vline(4, 3, 18, K.wd2); p.vline(22, 3, 18, K.wd2);
      p.rect(5, 8, 14, 2, K.wdh); p.rect(5, 15, 14, 2, K.wdh); p.hline(5, 9, 14, K.wd1); p.hline(5, 16, 14, K.wd1); p.line(5, 16, 18, 9, K.wd1); p.line(5, 17, 18, 10, K.wd2);
      p.rect(16, 11, 2, 3, K.iron2);
    }, gs(12, 22, 11));
    case "crate": return mk((p) => {
      box(p, 2, 4, 20, 17, K.wd1, K.wd2, K.wdh); p.rect(2, 4, 20, 2, K.wd2); p.hline(2, 4, 20, K.wdh); p.vline(2, 4, 17, K.wd2); p.vline(21, 4, 17, K.wd3); p.line(4, 6, 19, 18, K.wd2); p.line(19, 6, 4, 18, K.wd2); p.rect(2, 11, 20, 1, K.wd3); p.set(4, 5, K.iron3); p.set(19, 5, K.iron3);
    }, gs(12, 21, 11));
    case "barrel": return mk((p) => {
      poly(p, [[5, 3], [19, 3], [21, 8], [21, 16], [19, 21], [5, 21], [3, 16], [3, 8]], K.wd1); poly(p, [[15, 3], [19, 3], [21, 8], [21, 16], [19, 21], [15, 21]], K.wd2);
      p.ellipse(12, 4, 6, 2, K.wdh); p.hline(8, 4, 8, K.wd2);
      for (const y of [7, 17]) { p.hline(3, y, 19, K.iron2); p.hline(3, y + 1, 19, K.iron3); } p.vline(8, 9, 7, K.wdh);
    }, gs(12, 22, 10));
    case "sack": return mk((p) => {
      poly(p, [[5, 20], [4, 14], [7, 9], [10, 7], [14, 7], [17, 9], [20, 14], [19, 20]], K.cream); poly(p, [[14, 7], [17, 9], [20, 14], [19, 20], [14, 20]], K.cream2);
      p.rect(9, 5, 6, 3, K.cream2); p.hline(9, 8, 6, K.leather); p.rect(10, 3, 4, 3, K.cream); p.set(8, 12, K.cream3); p.set(9, 13, K.cream3);
    }, gs(12, 21, 9));
    case "hay": return mk((p) => {
      box(p, 2, 5, 20, 16, K.rof_thatch, K.rof_thatch2, "#f0d070"); for (const [x, y] of [[4, 8], [9, 12], [14, 9], [7, 16], [16, 15], [12, 6]] as const) p.hline(x, y, 4, K.rof_thatch3);
      p.rect(2, 10, 20, 1, K.leather2); p.rect(2, 16, 20, 1, K.leather2); p.set(6, 4, K.rof_thatch); p.set(15, 3, K.rof_thatch);
    }, gs(12, 21, 11));
    case "sign": return mk((p) => {
      p.rect(10, 20, 4, 24, K.wd2); p.vline(10, 20, 24, K.wd1);
      box(p, 2, 5, 20, 15, K.wdh, K.wd1, "#e0ac66"); p.rect(2, 5, 20, 1, K.wd2); p.rect(2, 19, 20, 1, K.wd2); p.rect(2, 5, 1, 15, K.wd2); p.rect(21, 5, 1, 15, K.wd2);
      p.rect(6, 11, 10, 3, K.wd3); poly(p, [[15, 8], [20, 12], [15, 16]], K.wd3); p.set(4, 7, K.iron3); p.set(19, 7, K.iron3);
    }, gs(12, 45, 8));
    case "well": return mk((p) => {
      // stone ring (2x2) + wooden frame + little red roof
      box(p, 6, 36, 36, 26, K.c1, K.c2, K.white); p.ellipse(24, 38, 17, 6, K.c1); p.ellipse(24, 38, 14, 4, K.s3); p.ellipse(24, 39, 13, 3, K.w2); p.hline(18, 38, 6, K.wl);
      for (const [x, y] of [[8, 46], [16, 52], [26, 50], [34, 45], [12, 57], [30, 57]] as const) { p.hline(x, y, 8, K.c3); p.vline(x + 4, y - 4, 5, K.c3); }
      p.rect(8, 22, 4, 28, K.wd1); p.rect(36, 22, 4, 28, K.wd1); p.vline(11, 22, 28, K.wd2); p.vline(39, 22, 28, K.wd2);
      p.rect(8, 22, 32, 3, K.wd2); p.line(24, 30, 24, 40, K.cream2); p.rect(21, 40, 6, 5, K.wd1); p.hline(21, 44, 6, K.wd3);
      poly(p, [[2, 22], [24, 4], [46, 22]], K.rof_red); poly(p, [[24, 4], [46, 22], [24, 22]], K.rof_red2); p.hline(2, 22, 45, K.rof_red3); p.hline(6, 18, 4, K.rof_red2);
    }, gs(24, 63, 20, ));
    case "bench": return mk((p) => {
      box(p, 3, 8, 42, 6, K.wd1, K.wd2, K.wdh); p.rect(5, 14, 4, 8, K.wd2); p.rect(39, 14, 4, 8, K.wd2); p.rect(3, 4, 42, 4, K.wd1); p.hline(3, 7, 42, K.wd2); p.hline(3, 4, 41, K.wdh);
    }, gs(24, 22, 20));
    case "stall_food": case "stall_goods": {
      const food = kind === "stall_food"; const A = food ? [K.red, K.white, K.red2] : [K.blu, K.white, K.blu2];
      return mk((p) => {
        // posts
        p.rect(4, 20, 4, 50, K.wd1); p.rect(64, 20, 4, 50, K.wd1); p.vline(7, 20, 50, K.wd2); p.vline(67, 20, 50, K.wd2);
        // counter
        box(p, 2, 46, 68, 22, K.wd1, K.wd2, K.wdh); p.rect(2, 46, 68, 3, K.wdh); p.hline(2, 49, 68, K.wd2); for (const x of [14, 26, 38, 50, 62]) p.vline(x, 51, 15, K.wd2);
        // goods on counter
        if (food) { for (let i = 0; i < 4; i++) { const x = 9 + i * 8; p.ellipse(x + 3, 41, 4, 3, K.orn); p.hline(x, 42, 7, K.orn2); p.hline(x + 1, 39, 2, K.yel); } p.rect(46, 37, 9, 5, K.cream); p.rect(46, 41, 9, 2, K.cream3); p.set(5 + 0, 40, K.white); for (let i = 0; i < 3; i++) { p.rect(57 + i * 4, 38 + (i % 2), 3, 3, K.red); p.set(57 + i * 4, 38 + (i % 2), "#ff9a8a"); } p.rect(24, 36, 14, 5, K.blu); p.hline(26, 37, 5, K.tin); p.rect(36, 37, 3, 3, K.blu2); }
        else { for (let i = 0; i < 3; i++) { const x = 8 + i * 6; p.rect(x, 36, 4, 6, i % 2 ? K.red : K.grn); p.rect(x + 1, 33, 2, 3, K.cream); p.set(x, 37, K.white); } p.rect(30, 34, 12, 8, K.leather); p.rect(30, 34, 12, 2, K.leather2); p.rect(32, 39, 8, 1, K.yel); p.line(50, 40, 56, 34, K.wd1); p.rect(54, 30, 7, 7, K.iron1); p.rect(54, 34, 7, 3, K.iron3); p.rect(62, 35, 6, 7, K.pur); p.hline(62, 35, 6, K.pur2); p.rect(63, 33, 4, 2, K.cream); }
        // striped awning (3 big stripes pairs) with scalloped edge
        for (let i = 0; i < 6; i++) { const x = i * 12; const col = i % 2 ? A[1]! : A[0]!; poly(p, [[x, 22], [x + 12, 22], [x + 12, 8], [x + 6 + (i < 3 ? 6 : 0) * 0, 3], [x, 8]], col); p.rect(x, 22, 12, 3, col); p.rect(x + 1, 25, 10, 2, col); p.hline(x + 3, 27, 6, col); }
        p.rect(0, 5, 72, 3, A[0]!); p.rect(0, 8, 72, 1, A[2]!);
        for (let i = 0; i < 6; i++) { const x = i * 12; if (i % 2 === 0) p.rect(x, 21, 12, 1, A[2]!); }
        p.rect(0, 3, 72, 2, A[2]!); p.hline(2, 3, 68, A[0]!);
        // sign plaque with pictogram
        p.rect(29, 11, 14, 9, K.cream); p.hline(29, 19, 14, K.cream2); if (food) { p.ellipse(36, 15, 4, 2, K.orn2); p.hline(33, 14, 6, K.orn); } else { p.rect(33, 12, 6, 7, K.pur); p.rect(35, 12, 2, 2, K.cream3); p.hline(33, 18, 6, K.pur2); }
      }, gs(36, 70, 32));
    }
    case "anvil": return mk((p) => {
      p.rect(7, 16, 10, 5, K.wd2); p.rect(7, 16, 10, 1, K.wd1); p.rect(10, 11, 5, 5, K.iron3);
      poly(p, [[2, 8], [21, 8], [23, 6], [23, 4], [4, 4], [3, 6]], K.iron1); poly(p, [[4, 8], [21, 8], [14, 11], [10, 11]], K.iron3); p.hline(4, 4, 18, K.steel); p.set(10, 5, K.white); p.rect(6, 5, 2, 1, K.white);
      p.set(18, 6, K.iron2); p.hline(3, 7, 17, K.iron2);
    }, gs(12, 22, 11));
    case "forge": return mk((p) => {
      box(p, 2, 14, 44, 32, K.rof_slate, K.rof_slate2, K.iron1);
      for (const [x, y] of [[4, 17], [14, 17], [26, 17], [36, 17], [8, 32], [22, 32], [34, 32], [14, 40], [30, 40]] as const) { p.hline(x, y, 8, K.rof_slate2); p.vline(x + 4, y + 1, 4, K.rof_slate2); }
      p.rect(5, 2, 12, 14, K.rof_slate2); p.rect(5, 2, 12, 2, K.iron3); p.rect(13, 4, 4, 12, K.rof_slate3); p.set(10, 0 + 1, K.coal);
      p.rect(14, 24, 20, 16, K.black); p.rect(15, 25, 18, 4, K.coal); p.hline(14, 24, 20, K.iron3);
      const gl = f ? K.fire : K.ember; p.rect(16, 33, 16, 6, K.fire2); p.rect(18, 32, 12, 7, gl); p.rect(21, 30, 6, 9, K.fire); p.set(24, 29 - f, K.glow); p.set(19, 31, K.glow);
      p.rect(36, 24, 6, 14, K.leather); p.rect(36, 24, 6, 3, K.leather2); p.rect(37, 38, 4, 3, K.wd2);
    }, gs(24, 46, 22));
    case "cookfire": return mk((p) => {
      for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2; const x = 12 + Math.round(Math.cos(a) * 8), y = 17 + Math.round(Math.sin(a) * 4); p.rect(x - 2, y - 1, 4, 3, K.s1); p.hline(x - 2, y + 1, 4, K.s3); }
      p.rect(6, 15, 12, 2, K.coal); p.rect(7, 18, 2, 4, K.wd2); p.rect(15, 18, 2, 4, K.wd2);
      flame(p, 12, 16, 9, f);
      // pot on a tripod
      p.line(5, 22, 12, 8, K.wd2); p.line(19, 22, 12, 8, K.wd2); p.rect(8, 9, 8, 6, K.iron3); p.rect(8, 9, 8, 2, K.iron1); p.hline(8, 14, 8, K.black);
    }, gs(12, 22, 11));
    case "campfire": return mk((p) => {
      for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; const x = 12 + Math.round(Math.cos(a) * 9), y = 17 + Math.round(Math.sin(a) * 4); p.rect(x - 2, y - 1, 4, 3, K.s2); p.hline(x - 2, y + 1, 4, K.s3); p.set(x - 1, y - 1, K.s1); }
      p.line(6, 21, 18, 15, K.wd2); p.line(6, 15, 18, 21, K.wd1); p.line(6, 22, 18, 16, K.wd2);
      flame(p, 12, 17, 12, f);
    }, gs(12, 22, 11));
    case "torch": return mk((p) => {
      p.rect(10, 14, 4, 28, K.wd1); p.rect(12, 14, 2, 28, K.wd2); p.rect(8, 12, 8, 4, K.iron2); p.rect(8, 15, 8, 1, K.iron3);
      flame(p, 12, 12, 13, f);
    }, gs(12, 44, 6));
    case "banner": return mk((p) => {
      p.rect(10, 4, 4, 66, K.wd1); p.vline(13, 4, 66, K.wd2); p.rect(8, 2, 8, 3, K.gold2); p.rect(3, 8, 18, 2, K.wd2);
      const sw = f ? 1 : 0;
      poly(p, [[4 + sw, 10], [20 + sw, 10], [20, 34], [12 + sw * 2, 40], [4, 34]], K.red); poly(p, [[12 + sw, 10], [20 + sw, 10], [20, 34], [12 + sw * 2, 40]], K.red2);
      poly(p, [[12, 14], [16, 20], [12, 28], [8, 20]], K.yel); poly(p, [[12, 14], [16, 20], [12, 28]], K.yel2);
      p.rect(7, 66, 10, 4, K.c2); p.hline(7, 66, 10, K.c1);
    }, gs(12, 70, 6));
    case "lamp_post": return mk((p) => {
      p.rect(10, 22, 4, 46, K.iron3); p.vline(10, 22, 46, K.iron2); p.rect(7, 64, 10, 6, K.iron3); p.rect(7, 64, 10, 1, K.iron1); p.rect(8, 58, 8, 2, K.iron3);
      p.rect(6, 4, 12, 3, K.iron3); poly(p, [[6, 7], [18, 7], [16, 20], [8, 20]], K.yel2); poly(p, [[8, 8], [16, 8], [15, 19], [9, 19]], K.glow); p.rect(11, 8, 2, 11, K.fire); p.rect(7, 20, 10, 3, K.iron3); p.hline(10, 3, 4, K.iron1);
      if (f) p.set(12, 13, K.white);
    }, gs(12, 70, 8));
    case "pillar": return mk((p) => {
      p.rect(3, 6, 18, 6, K.fl1); p.rect(3, 10, 18, 2, K.fl2); p.rect(6, 12, 12, 50, K.fl1); p.rect(13, 12, 5, 50, K.fl2); p.vline(7, 14, 46, "#b4b8d4");
      for (const y of [22, 36, 50]) p.hline(6, y, 12, K.fl3); p.rect(2, 60, 20, 10, K.fl1); p.rect(2, 67, 20, 3, K.fl2); p.rect(2, 2, 20, 4, K.fl1); p.hline(2, 5, 20, K.fl2); p.set(9, 30, K.moss); p.set(9, 31, K.l3);
    }, gs(12, 70, 10));
    case "pillar_broken": return mk((p) => {
      poly(p, [[6, 14], [9, 11], [11, 15], [14, 8], [18, 13], [18, 38]], K.fl1); p.rect(6, 14, 12, 24, K.fl1); poly(p, [[12, 14], [14, 8], [18, 13], [18, 38], [12, 38]], K.fl2); p.vline(7, 16, 20, "#b4b8d4");
      p.hline(6, 26, 12, K.fl3); p.rect(2, 36, 20, 10, K.fl1); p.rect(2, 43, 20, 3, K.fl2);
      p.rect(19, 41, 4, 5, K.fl2); p.rect(0, 44, 5, 3, K.fl2); p.set(8, 20, K.moss); p.set(8, 21, K.l3);
    }, gs(12, 46, 10));
    case "arch": return mk((p) => {
      p.rect(2, 22, 14, 74, K.fl1); p.rect(56, 22, 14, 74, K.fl1); p.rect(11, 22, 5, 74, K.fl2); p.rect(65, 22, 5, 74, K.fl2);
      for (const y of [34, 48, 62, 76]) { p.hline(2, y, 14, K.fl3); p.hline(56, y, 14, K.fl3); }
      p.rect(0, 86, 18, 10, K.fl2); p.rect(54, 86, 18, 10, K.fl2); p.rect(0, 92, 18, 4, K.fl3); p.rect(54, 92, 18, 4, K.fl3);
      for (let i = 0; i < 12; i++) { const a = Math.PI + (i / 11) * Math.PI; const cx = 36 + Math.cos(a) * 20, cy = 30 + Math.sin(a) * 22; p.rect(Math.round(cx) - 3, Math.round(cy) - 3, 7, 7, i % 2 ? K.fl1 : K.fl2); }
      p.rect(31, 2, 10, 12, K.fl1); p.rect(31, 2, 10, 2, "#b4b8d4"); p.rect(31, 11, 10, 3, K.fl2); p.rect(34, 6, 4, 4, K.gold2); p.set(35, 7, K.gold);
      p.vline(8, 40, 22, K.l2); p.vline(9, 46, 18, K.l3); p.vline(62, 30, 20, K.l2); p.vline(63, 30, 14, K.l3);
    }, gs(36, 96, 30));
    case "wall_ruin": return mk((p) => {
      for (let row = 0; row < 3; row++) { const y = 26 - row * 8 + 14; const n = row === 0 ? 4 : row === 1 ? 3 : 2; for (let i = 0; i < n; i++) { const x = 2 + i * 11 + (row % 2) * 5; if (x + 10 > 46) continue; box(p, x, y, 10, 7, K.fl1, K.fl2, "#b4b8d4"); p.vline(x + 9, y, 7, K.fl3); } }
      p.rect(2, 41, 44, 4, K.fl2); p.rect(0, 41, 4, 5, K.fl1); p.set(10, 28, K.moss); p.set(11, 28, K.l3); p.rect(34, 40, 6, 6, K.fl1);
    }, gs(24, 46, 20));
    case "statue": return mk((p) => {
      box(p, 2, 54, 20, 16, K.fl1, K.fl2, "#b4b8d4"); p.rect(0, 66, 24, 4, K.fl2); p.rect(5, 58, 14, 2, K.fl3);
      p.rect(8, 28, 8, 26, K.s1); p.rect(13, 28, 3, 26, K.s2); p.rect(5, 26, 14, 8, K.s1); p.rect(14, 26, 5, 8, K.s2); p.rect(9, 14, 6, 12, K.s1); p.rect(13, 14, 2, 12, K.s2); p.rect(8, 10, 8, 6, K.s2); p.rect(9, 9, 6, 2, K.s1);
      p.rect(3, 30, 4, 20, K.s2); p.vline(3, 8, 24, K.iron1); p.rect(2, 6, 3, 4, K.iron1); p.hline(0, 32, 8, K.iron2); p.set(11, 12, K.s3); p.set(9, 36, K.l3); p.set(9, 37, K.moss);
    }, gs(12, 70, 10));
    case "gravestone": return mk((p) => {
      poly(p, [[4, 44], [4, 14], [7, 8], [17, 8], [20, 14], [20, 44]], K.s1); poly(p, [[14, 8], [17, 8], [20, 14], [20, 44], [14, 44]], K.s2); p.rect(2, 40, 20, 6, K.s2); p.rect(2, 44, 20, 2, K.s3);
      p.rect(11, 14, 3, 12, K.s3); p.rect(8, 17, 9, 3, K.s3); p.set(7, 10, K.sh); p.hline(7, 30, 4, K.s3); p.hline(13, 32, 4, K.s3); p.set(5, 38, K.moss); p.set(6, 38, K.l3);
    }, gs(12, 46, 10));
    case "cart": return mk((p) => {
      box(p, 4, 14, 38, 16, K.wd1, K.wd2, K.wdh); p.rect(4, 14, 38, 2, K.wd2); for (const x of [10, 20, 30]) p.vline(x, 16, 14, K.wd2);
      for (let i = 0; i < 5; i++) p.rect(7 + i * 7, 8 + (i % 2), 6, 7, i % 2 ? K.rof_thatch : K.rof_thatch2);
      p.rect(40, 24, 8, 2, K.wd2); p.rect(44, 18, 3, 8, K.wd2);
      for (const cx of [12, 34]) { p.ellipse(cx, 36, 8, 8, K.wd2); p.ellipse(cx, 36, 6, 6, K.wd1); p.ellipse(cx, 36, 2, 2, K.iron3); p.line(cx - 6, 36, cx + 6, 36, K.wd2); p.line(cx, 30, cx, 42, K.wd2); }
    }, gs(24, 44, 22));
    case "bridge": return mk((p) => {
      p.rect(0, 0, T, T, K.p1); for (let y = 0; y < T; y += 6) { p.hline(0, y, T, K.p3); p.hline(0, y + 5, T, K.p2); } p.rect(0, 0, T, 3, K.wd2); p.rect(0, 21, T, 3, K.wd2);
      for (const x of [2, 20]) { p.rect(x, 0, 3, 4, K.wd1); p.rect(x, 20, 3, 4, K.wd1); }
    }, undefined, false);
  }
}
