/** Style C buildings: boxy, strong roof colour per building type, big readable sign icon above each door. */
import { Px, type Sprite } from "../kit.ts";
import { BUILDING_SHAPES, type BuildingKind } from "../types.ts";
import { K, OL, sprite, poly, gshadow } from "./c-pal.ts";

const T = 24;
interface Look { roof: [string, string, string]; wall: [string, string, string]; shutter: string; found: [string, string]; }
const LOOK: Record<BuildingKind, Look> = {
  shop: { roof: [K.rof_blue, K.rof_blue2, K.rof_blue3], wall: [K.cream, K.cream2, K.cream3], shutter: K.blu2, found: [K.c1, K.c2] },
  smithy: { roof: [K.rof_slate, K.rof_slate2, K.rof_slate3], wall: [K.s1, K.s2, K.s3], shutter: K.iron3, found: [K.s2, K.s3] },
  cookhouse: { roof: [K.rof_red, K.rof_red2, K.rof_red3], wall: [K.wdh, K.wd1, K.wd2], shutter: K.red2, found: [K.c2, K.c3] },
  house: { roof: [K.rof_thatch, K.rof_thatch2, K.rof_thatch3], wall: [K.cream, K.cream2, K.cream3], shutter: K.grn2, found: [K.c1, K.c2] },
  inn: { roof: [K.rof_grn, K.rof_grn2, K.rof_grn3], wall: [K.cream, K.cream2, K.cream3], shutter: K.rof_grn3, found: [K.c2, K.c3] },
  ruin_hall: { roof: [K.rof_ruin, K.rof_ruin2, K.rof_ruin3], wall: [K.fl1, K.fl2, K.fl3], shutter: K.fl3, found: [K.fl2, K.fl3] },
};

function signIcon(p: Px, k: BuildingKind, x: number, y: number): void { // 14x11 pictogram inside the board at (x,y)
  switch (k) {
    case "shop": p.ellipse(x + 7, y + 5, 5, 5, K.gold2); p.ellipse(x + 7, y + 5, 4, 4, K.gold); p.rect(x + 6, y + 2, 2, 7, K.gold2); p.set(x + 4, y + 3, K.white); break;
    case "smithy": p.rect(x + 2, y + 1, 10, 3, K.steel); p.rect(x + 4, y + 4, 6, 2, K.iron1); p.rect(x + 5, y + 6, 4, 3, K.iron2); p.rect(x + 2, y + 9, 10, 2, K.iron2); p.set(x + 3, y + 1, K.white); p.rect(x + 11, y + 1, 2, 2, K.orn); break;
    case "cookhouse": p.rect(x + 2, y + 4, 10, 6, K.iron2); p.rect(x + 2, y + 4, 10, 2, K.iron1); p.rect(x, y + 5, 2, 2, K.iron2); p.rect(x + 12, y + 5, 2, 2, K.iron2); p.rect(x + 4, y + 1, 2, 2, K.orn); p.rect(x + 8, y, 2, 3, K.orn); p.set(x + 8, y + 1, K.fire); break;
    case "house": poly(p, [[x + 7, y], [x + 14, y + 5], [x, y + 5]], K.red); p.rect(x + 2, y + 5, 10, 6, K.cream); p.rect(x + 6, y + 7, 3, 4, K.wd2); break;
    case "inn": p.rect(x + 3, y + 1, 7, 9, K.yel); p.rect(x + 3, y + 1, 7, 3, K.white); p.rect(x + 8, y + 1, 2, 9, K.yel2); p.rect(x + 10, y + 3, 3, 5, K.yel2); p.rect(x + 11, y + 4, 1, 3, K.rof_grn3); break;
    case "ruin_hall": p.rect(x + 3, y, 8, 7, K.bone); p.rect(x + 4, y + 7, 6, 3, K.bone); p.rect(x + 4, y + 3, 2, 2, K.black); p.rect(x + 8, y + 3, 2, 2, K.black); p.set(x + 7, y + 6, K.black); p.set(x + 5, y + 8, K.black); p.set(x + 7, y + 8, K.black); p.set(x + 9, y + 8, K.black); break;
  }
}

export function paintBuilding(kind: BuildingKind): Sprite {
  const s = BUILDING_SHAPES[kind]; const W = s.w * T, H = (s.h + s.up) * T; const L = LOOK[kind]; const wallH = 62; const wy = H - wallH; const ruin = kind === "ruin_hall";
  const f = (p: Px): void => {
    // ---- wall ----
    p.rect(1, wy, W - 2, wallH - 1, L.wall[0]); p.rect(1, wy + 30, W - 2, wallH - 31, L.wall[0]);
    p.rect(W - 8, wy, 7, wallH - 1, L.wall[1]); // right side shade
    p.rect(1, H - 8, W - 2, 7, L.found[0]); p.rect(1, H - 3, W - 2, 2, L.found[1]); for (let x = 3; x < W - 3; x += 9) p.vline(x, H - 8, 5, L.found[1]);
    const timber = kind === "cookhouse" ? K.wd3 : kind === "ruin_hall" ? L.wall[2] : kind === "smithy" ? K.iron3 : K.wd2;
    p.rect(1, wy + 3, W - 2, 3, timber); p.rect(1, H - 10, W - 2, 2, timber);
    for (let x = 1; x < W - 3; x += 24) p.rect(x, wy + 3, 3, wallH - 12, timber);
    p.rect(W - 4, wy + 3, 3, wallH - 12, timber);
    if (kind === "smithy" || ruin) for (let y = wy + 8; y < H - 10; y += 8) for (let x = 5 + ((y / 8) % 2) * 6; x < W - 6; x += 12) { p.hline(x, y, 8, L.wall[2]); p.vline(x + 8, y - 7, 7, L.wall[2]); }
    if (kind === "cookhouse") for (let x = 6; x < W - 4; x += 8) p.vline(x, wy + 6, wallH - 16, K.wd2);
    // ---- door ----
    const dx = s.door * T; const dh = 31;
    if (ruin) { p.rect(dx - 2, H - dh - 3, T + 4, dh + 3, L.wall[1]); p.rect(dx, H - dh, T, dh, K.black); p.rect(dx + 1, H - dh + 2, T - 2, 2, K.dark); p.rect(dx + 3, H - 6, 4, 2, K.fl3); p.set(dx + 10, H - 10, K.eyeR); p.set(dx + 14, H - 10, K.eyeR); }
    else { p.rect(dx - 1, H - dh - 2, T + 2, dh + 2, K.wd3); p.rect(dx + 1, H - dh, T - 2, dh, K.wd1); p.rect(dx + 14, H - dh, T - 15, dh, K.wd2); for (const x of [dx + 7, dx + 13, dx + 19]) p.vline(x, H - dh + 2, dh - 2, K.wd2); p.hline(dx + 1, H - dh, T - 2, K.wd3); p.rect(dx + 3, H - dh + 9, T - 6, 2, K.iron3); p.rect(dx + 3, H - 9, T - 6, 2, K.iron3); p.rect(dx + 16, H - 16, 3, 3, K.gold); p.set(dx + 16, H - 16, K.white); }
    // ---- windows ----
    const wins: number[] = []; for (let c = 0; c < s.w; c++) if (c !== s.door) wins.push(c);
    for (const c of wins) { const wx = c * T + 4, wyy = wy + 27; const lit = ruin ? K.dark : "#ffe9a0";
      p.rect(wx - 1, wyy - 1, 17, 17, timber); p.rect(wx, wyy, 15, 15, lit); if (!ruin) { p.rect(wx + 9, wyy, 6, 15, "#f0c860"); p.rect(wx, wyy + 12, 15, 3, "#f0c860"); } p.vline(wx + 7, wyy, 15, timber); p.hline(wx, wyy + 6, 15, timber);
      if (!ruin) { p.rect(wx - 4, wyy - 1, 3, 17, L.shutter); p.rect(wx + 16, wyy - 1, 3, 17, L.shutter); p.hline(wx - 4, wyy + 4, 3, OL); p.hline(wx + 16, wyy + 4, 3, OL); p.rect(wx - 2, wyy + 16, 19, 3, K.wd1); p.rect(wx - 2, wyy + 18, 19, 1, K.wd2);
        if (kind === "house" || kind === "inn" || kind === "shop") { p.rect(wx, wyy + 14, 15, 3, K.leather2); for (let i = 0; i < 4; i++) { p.rect(wx + 1 + i * 4, wyy + 11, 3, 3, [K.red, K.yel, K.pink, K.white][i]!); } } }
      else { p.set(wx + 3, wyy + 3, K.fl3); p.set(wx + 11, wyy + 10, K.fl3); }
    }
    // ---- roof ----
    const rt = 12, inset = 12; const rb = wy + 7;
    poly(p, [[inset, rt], [W - inset, rt], [W, rb], [0, rb]], L.roof[0]);
    // courses
    for (let y = rt + 8, i = 0; y < rb; y += 9, i++) { const xl = Math.round(inset * (1 - (y - rt) / (rb - rt))), xr = W - xl; p.hline(xl, y, xr - xl, L.roof[1]); p.hline(xl, y + 1, xr - xl, L.roof[2]); for (let x = xl + 4 + (i % 2) * 5; x < xr - 2; x += 10) p.vline(x, y - 7, 7, L.roof[1]); }
    poly(p, [[W - inset - 14, rt], [W - inset, rt], [W, rb], [W - 22, rb]], L.roof[1]); // right slope shade
    p.hline(inset, rt, W - 2 * inset, kind === "house" ? "#f6dc7a" : "#ffffff"); p.hline(inset, rt + 1, W - 2 * inset, L.roof[0]);
    for (let x = inset; x < W - inset; x += 12) p.rect(x, rt - 2, 6, 2, L.roof[2]); // ridge tiles
    p.rect(0, rb, W, 3, L.roof[2]); p.rect(2, rb - 1, W - 4, 1, L.roof[1]);
    for (let x = 4; x < W - 4; x += 8) p.rect(x, rb + 3, 4, 2, L.roof[2]); // eave drip shadow tiles
    // ---- type extras ----
    if (kind === "smithy") { p.rect(W - 36, 0, 14, 28, K.s2); p.rect(W - 36, 0, 14, 3, K.s1); p.rect(W - 28, 3, 6, 25, K.s3); p.rect(W - 38, 0, 18, 4, K.s3); p.rect(W - 33, 1, 8, 2, K.ember); p.set(W - 31, 1, K.fire);
      p.rect(W - 40, wy + 20, 22, 26, K.black); p.rect(W - 38, wy + 22, 18, 22, K.fire2); p.rect(W - 36, wy + 26, 14, 18, K.ember); p.rect(W - 33, wy + 31, 8, 13, K.fire); p.rect(W - 40, wy + 18, 22, 3, K.iron3); }
    if (kind === "cookhouse") { p.rect(16, 4, 12, 26, K.c2); p.rect(16, 4, 12, 3, K.c1); p.rect(24, 7, 4, 23, K.c3); p.rect(14, 2, 16, 4, K.c3); for (const [x, y, r] of [[22, -2, 3], [26, -6, 2]] as const) void [x, y, r]; }
    if (kind === "inn") { p.rect(W - 34, 2, 12, 26, K.c2); p.rect(W - 34, 2, 12, 3, K.c1); p.rect(W - 26, 5, 4, 23, K.c3); p.rect(W - 36, 0, 16, 4, K.c3); p.rect(8, wy + 10, 3, 18, K.red); }
    if (kind === "house") { p.rect(W - 30, 4, 10, 22, K.c2); p.rect(W - 30, 4, 10, 3, K.c1); p.rect(W - 23, 7, 3, 19, K.c3); p.rect(W - 32, 2, 14, 4, K.c3); }
    if (kind === "shop") { p.rect(4, wy + 38, 14, 14, K.wd1); p.rect(4, wy + 38, 14, 2, K.wdh); p.hline(4, wy + 49, 14, K.wd2); p.rect(W - 20, wy + 40, 12, 11, K.leather); p.rect(W - 20, wy + 40, 12, 2, K.leather2); p.rect(W - 23, wy + 46, 5, 6, K.cream); }
    if (ruin) { // collapsed roof: holes, dark interior, jagged top
      const g = p.g; g.clearRect(34, rt - 4, 34, 36); g.clearRect(84, rt + 4, 30, 26); g.clearRect(0, rt, 14, 18);
      p.rect(34, rt + 10, 34, 24, K.black); p.rect(36, rt + 8, 30, 3, K.dark); p.rect(84, rt + 14, 30, 16, K.black); p.line(34, rt + 30, 58, rt + 6, K.wd3); p.line(35, rt + 30, 59, rt + 6, K.wd2); p.line(112, rt + 14, 94, rt + 28, K.wd3);
      for (const [x, y] of [[14, rt + 14], [70, rt + 24], [76, rt + 8], [120, rt + 24]] as const) { p.rect(x, y, 6, 4, K.fl2); p.hline(x, y, 6, K.fl1); }
      p.set(60, rt + 2, K.moss); p.rect(24, rb - 3, 14, 3, K.l2); p.rect(100, rb - 2, 10, 2, K.l3); p.vline(20, wy + 10, 20, K.l2); p.vline(21, wy + 10, 28, K.l3); p.vline(118, wy + 10, 24, K.l2);
      p.line(50, wy + 8, 56, wy + 28, K.fl3); p.line(56, wy + 28, 52, wy + 40, K.fl3); p.line(94, wy + 20, 100, wy + 36, K.fl3);
    }
    // ---- big sign above door (drawn last so it hangs in front of the eave) ----
    { const bx = dx - 6, by = wy + 1; const ic = new Px(14, 11); signIcon(ic, kind, 0, 0); const bd = ruin ? K.fl3 : "#3e2614", bl = ruin ? K.fl1 : "#e0b46c", bg = ruin ? "#34344a" : "#2b1a10";
      p.vline(bx + 5, wy - 3, 4, K.iron3); p.vline(bx + 30, wy - 3, 4, K.iron3);
      p.rect(bx, by, 36, 28, bd); p.rect(bx + 1, by + 1, 34, 26, bl); p.rect(bx + 2, by + 2, 32, 24, bd); p.rect(bx + 3, by + 3, 30, 22, bg);
      p.g.imageSmoothingEnabled = false; p.g.drawImage(ic.c, bx + 4, by + 3, 28, 22); p.set(bx + 1, by + 1, K.white); }
  };
  return sprite(W, H, W >> 1, H, f, (p) => gshadow(p, W >> 1, H - 1, (W >> 1) - 2, 2));
}
