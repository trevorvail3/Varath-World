/** Style C palette + tiny helpers. Flat 2-tone ramps (base + shadow, one highlight), saturated, separated local colours. */
import { Px, type Sprite } from "../kit.ts";

export const OL = "#17110d"; // the bold near-black outline
export const K = {
  g1: "#62b043", g2: "#4c9636", g3: "#397a2c", gh: "#88cc58",
  f1: "#2f7d3a", f2: "#25693a", f3: "#1a4f2c", fleaf: "#7c5a2a",
  d1: "#c39b5e", d2: "#a67c46", d3: "#86613a", dh: "#dcbb7c",
  s1: "#aab1bb", s2: "#838c99", s3: "#5f6877", sh: "#d4dae0",
  c1: "#b6b2aa", c2: "#928e88", c3: "#6e6a66", mort: "#4e4a48",
  fl1: "#9094b0", fl2: "#6f7392", fl3: "#51557a",
  w1: "#3b8cdc", w2: "#2a6cc2", w3: "#1f52a2", foam: "#e6f7ff", wl: "#8ccaf6",
  sa1: "#eed796", sa2: "#d0b574", sa3: "#b29858",
  p1: "#bd8745", p2: "#966732", p3: "#6e4a24",
  fi1: "#8c5e36", fi2: "#6c4628", crop: "#72c442", crop2: "#4a9a30",
  wd1: "#aa7238", wd2: "#80502a", wd3: "#583618", wdh: "#c89050",
  l1: "#4fba4a", l2: "#30924a", l3: "#20703a", lh: "#86de62",
  pn1: "#2f8c5a", pn2: "#1f6c46", pn3: "#144e34",
  dead1: "#8c7c6c", dead2: "#675b4f",
  white: "#f4f1e8", cream: "#e9dcb6", cream2: "#c9b98c", cream3: "#a99a6c",
  red: "#d8423a", red2: "#a02c2c", yel: "#f0c832", yel2: "#c49a20", blu: "#3a6ad8", blu2: "#2a4aa8", grn: "#3aa04a", grn2: "#2a7a38",
  orn: "#ec8630", orn2: "#c05e20", pur: "#8c4ccc", pur2: "#64348f", tea: "#2cb4b2", tea2: "#1c8486", pink: "#e86a9a", pink2: "#b84672",
  iron1: "#a6aeba", iron2: "#7a8392", iron3: "#555d6c", steel: "#d0d8e2", gold: "#ffd23c", gold2: "#d09a1c", cop: "#f08c3c", cop2: "#b85a24", tin: "#e6f3ff", tin2: "#7ea4d4", mith: "#3cd2f2", mith2: "#1c8cc0",
  coal: "#383844", ember: "#ff9a30", fire: "#ffd040", fire2: "#ff5a20", glow: "#fff2a0",
  rof_blue: "#3d6fde", rof_blue2: "#2a4ca8", rof_blue3: "#1d3578",
  rof_slate: "#5e6878", rof_slate2: "#454d5c", rof_slate3: "#2f3541",
  rof_red: "#c04a2e", rof_red2: "#933621", rof_red3: "#68251a",
  rof_grn: "#3c9c4c", rof_grn2: "#2c7a3a", rof_grn3: "#1e5a2a",
  rof_thatch: "#dcb446", rof_thatch2: "#b08a2c", rof_thatch3: "#806420",
  rof_ruin: "#7e7e92", rof_ruin2: "#5e5e72", rof_ruin3: "#44445a",
  leather: "#8c5a30", leather2: "#64401f", cloth: "#c8b898", dark: "#2a2430", black: "#241c1c",
  bone: "#ece4cc", eyeR: "#ff4a2a", moss: "#6a9a4a",
};

/** Skin / hair tables as [base, shadow]. */
export const SKIN: [string, string][] = [["#ffd9b4", "#e8b088"], ["#f0be8c", "#cf9466"], ["#d8996c", "#b2744c"], ["#b6764c", "#8e5636"], ["#8c5634", "#6a3c24"], ["#e8c8a4", "#c8a07c"]];
export const HAIR: [string, string][] = [["#3a2c28", "#241a18"], ["#7c4c26", "#58321a"], ["#ecc85a", "#c29c3a"], ["#c8522c", "#9a3a1e"], ["#c4c4cc", "#9494a4"], ["#f2f2f0", "#c4c4d0"], ["#4c3220", "#301e12"], ["#e8e4dc", "#b8b4c4"]];
/** Cloth accents [base, shadow, light] */
export const ACC: [string, string, string][] = [
  [K.blu, K.blu2, "#7ea4ff"], [K.red, K.red2, "#ff8a7a"], [K.grn, K.grn2, "#7ad87a"], [K.yel, K.yel2, "#fff08a"],
  [K.pur, K.pur2, "#c898f4"], [K.orn, K.orn2, "#ffb870"], [K.tea, K.tea2, "#7ae8e6"], [K.white, "#c8c4b8", "#ffffff"],
];
export const ORE: Record<number, [string, string]> = { 0: [K.cop, K.cop2], 1: [K.tin, K.tin2], 2: [K.gold, K.gold2], 3: [K.mith, K.mith2] };

/** Paint f, then the bold outline, then optional post (unoutlined overlays such as soft ground shadows). */
export const sprite = (w: number, h: number, ax: number, ay: number, f: (p: Px) => void, post?: (p: Px) => void, outline = true): Sprite => {
  const p = new Px(w, h); f(p); if (outline) p.outline(OL, true); post?.(p); return { c: p.c, ax, ay };
};
/** flat contact shadow drawn under objects (after the outline) */
export const gshadow = (p: Px, cx: number, y: number, rx: number, ry = 2): void => { p.g.fillStyle = "rgba(20,14,10,0.26)"; for (let j = -ry; j <= ry; j++) { const w = Math.round(rx * Math.sqrt(1 - (j * j) / (ry * ry + 0.5))); p.g.fillRect(cx - w, y + j, w * 2, 1); } };
/** scanline polygon fill */
export function poly(p: Px, pts: [number, number][], col: string): void {
  const ys = pts.map((q) => q[1]); const y0 = Math.floor(Math.min(...ys)), y1 = Math.ceil(Math.max(...ys));
  for (let y = y0; y <= y1; y++) {
    const xs: number[] = []; const yc = y + 0.5;
    for (let i = 0; i < pts.length; i++) { const a = pts[i]!, b = pts[(i + 1) % pts.length]!; if ((a[1] <= yc && b[1] > yc) || (b[1] <= yc && a[1] > yc)) xs.push(a[0] + ((yc - a[1]) / (b[1] - a[1])) * (b[0] - a[0])); }
    xs.sort((m, n) => m - n); for (let i = 0; i + 1 < xs.length; i += 2) { const xa = Math.round(xs[i]!), xb = Math.round(xs[i + 1]!); if (xb > xa) p.hline(xa, y, xb - xa, col); }
  }
}
/** 2-tone blob from a union of discs: shadow underlay, base shifted up-left, sparse highlight clusters. */
export function blob(p: Px, discs: [number, number, number][], base: string, shadow: string, hi?: string, seed = 1): void {
  const inside = (x: number, y: number): boolean => discs.some(([cx, cy, r]) => (x - cx) * (x - cx) + (y - cy) * (y - cy) <= r * r);
  const xs = discs.map((d) => d[0] - d[2]), xe = discs.map((d) => d[0] + d[2]), ys = discs.map((d) => d[1] - d[2]), ye = discs.map((d) => d[1] + d[2]);
  for (let y = Math.floor(Math.min(...ys)); y <= Math.ceil(Math.max(...ye)); y++) for (let x = Math.floor(Math.min(...xs)); x <= Math.ceil(Math.max(...xe)); x++) {
    if (!inside(x, y)) continue; let c = shadow; if (inside(x + 2, y + 3)) c = base;
    if (hi && c === base && inside(x + 5, y + 6) && ((x * 7 + y * 13 + seed) % 11 === 0)) c = hi; p.set(x, y, c);
  }
}
/** Box with flat 2-tone shading: base, shade on the bottom 2 rows + right column, 1px highlight on top-left. */
export function box(p: Px, x: number, y: number, w: number, h: number, base: string, shade: string, hi?: string): void {
  p.rect(x, y, w, h, base); p.rect(x, y + h - 2, w, 2, shade); p.vline(x + w - 1, y, h, shade); if (hi) { p.hline(x, y, w - 1, hi); }
}
export const R = (n: number, v: number): number => ((v % n) + n) % n;
