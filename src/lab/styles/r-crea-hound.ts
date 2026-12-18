/**
 * R-family Hill Wolf / Moor Hound. A lean, deep-chested, long-legged hound-wolf: narrow skull, long dark-nosed muzzle, tall pointed ears,
 * thick neck ruff, bushy low tail, pale chest bib, darker saddle, hocked hind legs. Three real views (side / front / back) share one pose
 * model; legs are two-bone IK so the gait reads as a real diagonal trot. Colours come only from cfg.pal.
 */
import type { Anim, Dir } from "../types.ts";
import type { Sprite } from "../kit.ts";
import { Buf, lamb, mixC } from "./d-kit.ts";
import type { RCfg } from "./r-cfg.ts";

type Sh = (l: number, d: number, nx: number, ny: number, x: number, y: number, u: number) => number;
const cl = (v: number, a: number, b: number): number => Math.max(a, Math.min(b, v));

function cap(b: Buf, x0: number, y0: number, x1: number, y1: number, r0: number, r1: number, sh: Sh): void {
  const dx = x1 - x0, dy = y1 - y0, L2 = dx * dx + dy * dy || 1; const pad = Math.ceil(Math.max(r0, r1)) + 1;
  for (let y = Math.floor(Math.min(y0, y1) - pad); y <= Math.ceil(Math.max(y0, y1) + pad); y++) for (let x = Math.floor(Math.min(x0, x1) - pad); x <= Math.ceil(Math.max(x0, x1) + pad); x++) {
    const t = cl(((x - x0) * dx + (y - y0) * dy) / L2, 0, 1); const px = x0 + dx * t, py = y0 + dy * t, r = r0 + (r1 - r0) * t; const d = Math.hypot(x - px, y - py); if (d > r) continue;
    const nx = (x - px) / r, ny = (y - py) / r; b.set(x, y, sh(lamb(nx, ny), d / r, nx, ny, x, y, t));
  }
}
function ell(b: Buf, cx: number, cy: number, rx: number, ry: number, sh: Sh): void {
  for (let y = Math.floor(cy - ry - 1); y <= Math.ceil(cy + ry + 1); y++) for (let x = Math.floor(cx - rx - 1); x <= Math.ceil(cx + rx + 1); x++) {
    const nx = (x - cx) / rx, ny = (y - cy) / ry; const d = Math.hypot(nx, ny); if (d > 1) continue; b.set(x, y, sh(lamb(nx, ny), d, nx, ny, x, y, 0));
  }
}
function tri(b: Buf, p: [number, number][], col: (x: number, y: number) => number): void {
  const [a, bb, c] = p as [[number, number], [number, number], [number, number]]; const e = (p1: [number, number], p2: [number, number], x: number, y: number): number => (x - p2[0]) * (p1[1] - p2[1]) - (p1[0] - p2[0]) * (y - p2[1]);
  for (let y = Math.floor(Math.min(a[1], bb[1], c[1])); y <= Math.ceil(Math.max(a[1], bb[1], c[1])); y++) for (let x = Math.floor(Math.min(a[0], bb[0], c[0])); x <= Math.ceil(Math.max(a[0], bb[0], c[0])); x++) {
    const d1 = e(a, bb, x, y), d2 = e(bb, c, x, y), d3 = e(c, a, x, y); if (!((d1 < 0 || d2 < 0 || d3 < 0) && (d1 > 0 || d2 > 0 || d3 > 0))) b.set(x, y, col(x, y));
  }
}
/** Two-bone IK: knee/elbow of a limb from (hx,hy) to (fx,fy); `bend` -1 = joint toward smaller x, +1 = toward larger x. */
function ik(hx: number, hy: number, fx: number, fy: number, L1: number, L2: number, bend: number): [number, number] {
  let dx = fx - hx, dy = fy - hy; let d = Math.hypot(dx, dy) || 0.01; const dm = L1 + L2 - 0.05; if (d > dm) { dx *= dm / d; dy *= dm / d; d = dm; }
  const a = (L1 * L1 - L2 * L2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, L1 * L1 - a * a)); const ux = dx / d, uy = dy / d; const k1: [number, number] = [hx + ux * a - uy * h, hy + uy * a + ux * h], k2: [number, number] = [hx + ux * a + uy * h, hy + uy * a - ux * h];
  return bend > 0 ? (k1[0] > k2[0] ? k1 : k2) : (k1[0] < k2[0] ? k1 : k2);
}

interface Leg { x: number; lift: number }
interface Pose {
  bob: number; sx: number; pitch: number; hdx: number; hdy: number; jaw: number; snarl: boolean; tailUp: number; tailSw: number; earBack: number; earTwitch: number;
  legs: [Leg, Leg, Leg, Leg]; /* NF, FF, NH, FH */ eye: 0 | 1 | 2; flash: number; breathe: number; sag: number; lie: number; tongue: boolean; hind: number;
}
const L0 = (): Leg => ({ x: 0, lift: 0 });
function pose(anim: Anim, f: number): Pose {
  const P: Pose = { bob: 0, sx: 0, pitch: 0, hdx: 0, hdy: 0, jaw: 0, snarl: false, tailUp: 0, tailSw: 0, earBack: 0, earTwitch: 0, legs: [L0(), L0(), L0(), L0()], eye: 0, flash: 0, breathe: 0, sag: 0, lie: 0, tongue: false, hind: 0 };
  if (anim === "idle") {
    const ph = (f / 4) * Math.PI * 2; P.breathe = Math.sin(ph); P.bob = P.breathe > 0.3 ? -0.0 : 0; P.hdy = [0, 0.5, 0.5, 0][f]!; P.tailSw = Math.sin(ph); P.earTwitch = f === 2 ? 1 : 0; P.pitch = P.breathe * 0.4;
    P.hdx = [0, 0, -0.5, 0][f]!; P.legs = [{ x: 0, lift: 0 }, { x: 1.5, lift: 0 }, { x: 0, lift: 0 }, { x: -1, lift: 0 }]; P.snarl = f === 1 || f === 2;
  } else if (anim === "walk") {
    const A = 3.6, ph = f / 6; const leg = (off: number): Leg => { const p = (ph + off) % 1; if (p < 0.5) return { x: A - (p / 0.5) * 2 * A, lift: 0 }; const q = (p - 0.5) / 0.5; return { x: -A + q * 2 * A, lift: Math.sin(q * Math.PI) * 4.2 }; };
    P.legs = [leg(0), leg(0.5), leg(0.5), leg(0)]; P.bob = -Math.abs(Math.sin(ph * Math.PI * 2 + 0.4)) * 1.4 + 0.7; P.hdy = Math.sin(ph * Math.PI * 4) * 0.5; P.tailSw = Math.sin(ph * Math.PI * 2) * 1; P.tailUp = 0.3; P.pitch = Math.sin(ph * Math.PI * 4) * 0.5; P.hdx = -0.5;
  } else if (anim === "attack") {
    // 0 coil, 1 spring, 2 snap (peak reach), 3 recover
    P.sx = [3, -3, -6, -2][f]!; P.pitch = [2, -1, -1.5, 0.5][f]!; P.bob = [1.5, -2.5, -1.5, 0][f]!; P.jaw = [0, 0.9, 1, 0.2][f]!; P.snarl = f === 0; P.hdx = [2, -2.5, -4.5, -1][f]!; P.hdy = [1, -0.5, 1.5, 0.5][f]!; P.tailUp = 0.6; P.tailSw = f === 2 ? -1 : 0.6; P.earBack = 1; P.hind = [1, 2, 1.5, 0][f]!;
    const reach = [{ x: 3, lift: 0 }, { x: -6, lift: 5 }, { x: -7, lift: 2 }, { x: -2, lift: 0 }][f]!, reach2 = [{ x: 2, lift: 0 }, { x: -7, lift: 6 }, { x: -9, lift: 3.5 }, { x: -1, lift: 0 }][f]!, push = [{ x: 3, lift: 0 }, { x: 6, lift: 1.5 }, { x: 5, lift: 3 }, { x: 1, lift: 0 }][f]!, push2 = [{ x: 1.5, lift: 0 }, { x: 4, lift: 1 }, { x: 3.5, lift: 2.5 }, { x: 0, lift: 0 }][f]!;
    P.legs = [reach, reach2, push, push2];
  } else if (anim === "hurt") {
    const k = f; P.flash = k === 0 ? 0.15 : 0.04; P.sx = k === 0 ? 3 : 1.2; P.hdx = k === 0 ? 3 : 1; P.hdy = k === 0 ? -2.5 : -0.8; P.pitch = k === 0 ? -1.5 : -0.5; P.jaw = k === 0 ? 0.7 : 0.15; P.eye = k === 0 ? 1 : 0; P.tailUp = -1; P.earBack = 1; P.bob = k === 0 ? 0.5 : 0.2;
    P.legs = [{ x: 2, lift: 0 }, { x: 3, lift: 0 }, { x: -1, lift: 0 }, { x: 1, lift: 0 }];
  } else {
    P.flash = f === 0 ? 0.14 : 0; P.eye = f === 0 ? 1 : (f >= 3 ? 2 : 1); P.earBack = 1; P.tailUp = -1; P.tongue = f >= 2; P.jaw = f === 0 ? 0.7 : 0.35;
    if (f === 0) { P.sx = 2.5; P.hdx = 2.5; P.hdy = -2; P.legs = [{ x: 2, lift: 0 }, { x: 3, lift: 0 }, { x: 0, lift: 0 }, { x: 1, lift: 0 }]; }
    if (f === 1) { P.sag = 4; P.bob = 2; P.pitch = 1.5; P.hdx = 2; P.hdy = 0.5; P.legs = [{ x: 4, lift: 0 }, { x: -3, lift: 0 }, { x: -4, lift: 0 }, { x: 4, lift: 0 }]; }
    if (f >= 2) P.lie = f - 1; // 1 tipping, 2 and 3 lying
  }
  return P;
}

export function drawHound(cfg: RCfg, anim: Anim, f: number, dir: Dir): Sprite {
  const pal = Object.fromEntries(Object.entries(cfg.pal.R).map(([k, v]) => [k, v as unknown as number[]])) as Record<"iron" | "stone" | "fire" | "roof" | "bone" | "leather" | "weathered" | "bark" | "slate" | "moss", number[]>; const W = 48, H = 38, AX = 24, AY = 34, gy = 34, cx = 24; const b = new Buf(W, H);
  const FUR = pal.weathered, SAD = (pal.bark).map((c, i) => mixC(c, (pal.weathered)[i]!, 0.4)), BIB = pal.bone;
  const ink = pal.iron[0]!, deep = pal.stone[0]!, amber = pal.fire[3]!, catchl = pal.fire[4]!, gum = pal.fire[0]!, tongueC = pal.roof[3]!, tooth = pal.bone[4]!, inner = pal.leather[1]!;
  const FAR = FUR.map((c) => mixC(c, deep, 0.35)), FARSAD = SAD.map((c) => mixC(c, deep, 0.4));
  const idx = (l: number, d: number, nx: number, ny: number, bias = 0): number => { let i = l > 0.62 ? 3 : l > 0.12 ? 2 : l > -0.32 ? 1 : 0; if (d > 0.88 && nx + ny > 0.7) i = 0; if (l > 0.9 && d > 0.5) i = 4; return cl(i + bias, 0, 4); };
  const fur = (R: number[], bias = 0): Sh => (l, d, nx, ny) => R[idx(l, d, nx, ny, bias)]!;
  /** body fur with belly bib below `bibY`, saddle above `sadY` (jagged edges so the pattern reads as fur, not a stripe). */
  const body = (bibY: number, sadY: number, far = false): Sh => (l, d, nx, ny, x, y) => { const j = ((x >> 1) & 1) * 0.8; const R = y > bibY + j ? (far ? FAR.map((c, i) => mixC(c, BIB[i]!, 0.5)) : BIB) : (y < sadY + j ? (far ? FARSAD : SAD) : (far ? FAR : FUR)); return R[idx(l, d, nx, ny, y > bibY + j ? -1 : 0)]!; };
  const P = pose(anim, f); const sw = Math.sin;
  const rot = (v: number): number => Math.round(v);

  // ----------------------------------------------------------- lying on the flank (death f>=2), same for every facing
  if (P.lie > 0 && dir !== "l") {
    // lying on the flank seen end-on: front = head toward the viewer (face foreshortened, closed eyes, tongue), back = rump + low tail; legs stick out stiffly to the side
    const t = P.lie; const fr = dir === "d"; const y0 = gy - 5 + (t === 1 ? -1.5 : 0); const up = t === 1 ? 2.5 : 0; b.shadow(cx + 1, gy, 15, 3.4, 0.36);
    // far legs (darker, behind the body)
    cap(b, cx + 5, y0 - 3, cx + 12, y0 - 6 - up, 1.7, 1.2, fur(FAR)); cap(b, cx + 3, y0 - 1, cx + 11, y0 - 3 - up, 1.8, 1.3, fur(FAR));
    ell(b, cx, y0 - 1.5, 8, 5.6, body(y0 + 0.8, y0 - 3)); ell(b, cx - 3, y0 - 0.5, 6, 4.6, body(y0 + 1.5, y0 - 2.4));
    for (let i = 0; i < 4; i++) b.set(cx - 5 + i * 3, y0 + 2 + (i & 1), FUR[1]!);
    if (fr) {
      // head resting in front of the chest, pale muzzle toward the viewer
      const hx = cx - 4.5, hy = y0 + 1.4; ell(b, hx, hy, 5.2, 4, fur(FUR)); ell(b, hx - 0.6, hy + 2, 3.2, 2.4, fur(BIB, 0));
      tri(b, [[hx - 5, hy - 1.5], [hx - 2, hy - 3], [hx - 6.2, hy - 7.5]], (x) => FUR[x < hx - 4.5 ? 3 : 1]!); tri(b, [[hx + 2, hy - 3], [hx + 5, hy - 1.5], [hx + 6.5, hy - 6.5]], () => FUR[0]!);
      b.rect(Math.round(hx - 1), Math.round(hy + 1.6), 3, 2, ink); b.hline(Math.round(hx - 3), Math.round(hy - 0.2), 2, ink); b.hline(Math.round(hx + 2), Math.round(hy - 0.2), 2, ink);
      if (P.tongue) { b.rect(Math.round(hx + 1), Math.round(hy + 3.6), 2, 2, tongueC); b.set(Math.round(hx + 1), Math.round(hy + 3.6), gum); }
    } else {
      // rump toward the viewer: tail curled low, hock soles visible, ear tip peeking
      cap(b, cx - 1, y0 + 0.5, cx - 6, y0 + 3, 2.2, 2.8, fur(SAD)); cap(b, cx - 6, y0 + 3, cx - 9, y0 + 3.4, 2.8, 1.5, fur(SAD)); b.set(cx - 2, y0 - 1, FUR[4]!);
      tri(b, [[cx + 4, y0 - 5], [cx + 7, y0 - 4], [cx + 7, y0 - 9]], () => FUR[1]!);
    }
    cap(b, cx + 5, y0 + 1, cx + 14, y0 - 1 - up, 2.4, 1.5, fur(FUR)); ell(b, cx + 15, y0 - 1.4 - up, 1.8, 1.3, fur(BIB, 0));
    cap(b, cx + 3, y0 + 2.8, cx + 12, y0 + 2.2 - up, 2.1, 1.4, fur(FUR)); ell(b, cx + 13, y0 + 2 - up, 1.8, 1.3, fur(BIB, 0));
    b.selout(deep, 0.2, 0.5); if (P.flash) b.flash(pal.bone[4]!, P.flash); return { c: b.toCanvas(), ax: AX, ay: AY };
  }
  if (P.lie > 0) {
    const t = P.lie; const y0 = gy - 4 + (t === 1 ? -1.5 : 0); b.shadow(cx + 1, gy, 18, 3.2, 0.34);
    cap(b, cx + 13, y0 + 0.5, cx + 20, y0 + 1.5 + (t === 1 ? -1 : 1), 2.1, 2.8, body(99, y0 - 99)); b.rect(cx + 19, y0 + 1, 2, 2, ink);
    // far legs poking out (darker)
    cap(b, cx - 6, y0 - 1, cx - 12, y0 - 4 - (t === 1 ? 2 : 0), 1.6, 1.2, fur(FAR)); cap(b, cx + 9, y0 - 1, cx + 14, y0 - 5 - (t === 1 ? 2 : 0), 1.8, 1.3, fur(FAR));
    ell(b, cx + 7, y0, 6.2, 4.6, body(y0 + 1.2, y0 - 2.6)); ell(b, cx - 5, y0 - 0.4, 7.4, 5, body(y0 + 1.2, y0 - 2.6));
    for (let i = 0; i < 4; i++) { b.set(cx - 2 + i * 3, y0 + 2 + (i & 1), FUR[1]!); }
    // near legs stuck out stiffly
    cap(b, cx - 8, y0 + 0.5, cx - 15, y0 - 0.5 - (t === 1 ? 3 : 0), 2, 1.4, fur(FUR)); ell(b, cx - 16, y0 - 0.8 - (t === 1 ? 3 : 0), 1.8, 1.3, fur(BIB, 0));
    cap(b, cx + 10, y0 + 1.5, cx + 16, y0 + 0.5 - (t === 1 ? 3 : 0), 2.4, 1.5, fur(FUR)); ell(b, cx + 17, y0 - (t === 1 ? 3 : 0), 1.8, 1.3, fur(BIB, 0));
    // head resting low, jaw slack
    const hx = cx - 15.5, hy = y0 + 1.6; cap(b, cx - 10, y0 - 0.5, hx + 2, hy, 3.2, 2.8, fur(FUR)); ell(b, hx, hy, 3.7, 3.2, fur(FUR));
    cap(b, hx - 1, hy + 0.8, hx - 6.5, hy + 1.6, 1.9, 1.5, fur(BIB, 0)); b.rect(hx - 8, hy + 1, 2, 2, ink); b.set(hx - 8, hy + 1, tooth === 0 ? ink : ink);
    if (P.tongue) { b.hline(hx - 6, hy + 3, 3, gum); b.rect(hx - 6, hy + 3, 2, 2, tongueC); b.set(hx - 5, hy + 4, mixC(tongueC, gum, 0.5)); }
    tri(b, [[hx + 1, hy - 2], [hx + 5, hy - 5], [hx + 4, hy - 1]], (x, _y) => FUR[x < hx + 3 ? 1 : 0]!); b.set(hx + 3, hy - 3, inner);
    b.set(hx - 2, hy - 1, ink); b.set(hx - 3, hy - 2, ink); b.set(hx - 1, hy - 2, ink); b.set(hx - 3, hy - 0, ink); b.set(hx - 1, hy, ink);
    b.selout(deep, 0.2, 0.5); if (P.flash) b.flash(pal.bone[4]!, P.flash); return { c: b.toCanvas(), ax: AX, ay: AY };
  }

  // ----------------------------------------------------------- shared numbers
  const sag = P.sag; const by = 18 + P.bob + sag * 0.8; // body centre y
  const tl = P.legs; const dark = (c: number): number => mixC(c, deep, 0.3);

  if (dir === "l") {
    const ox = P.sx; b.shadow(cx + 1, gy, 17, 3.2, 0.36);
    const sY = by + 2.3 + P.pitch * 0.8; // shoulder joint y (pitch lowers the front)
    const shX = cx - 7 + ox * 0.5, hipX = cx + 8 + P.hind * 0.4 * 0 , hipY = by + 1 + sag * 0.2;
    const foreLeg = (L: Leg, fx0: number, far: boolean): void => {
      const R = far ? FAR : FUR; const px = fx0 + L.x * 1 + ox * 0.6, py = gy - L.lift - 0.5; const sx = shX + (far ? 1.5 : 0); const [ex, ey] = ik(sx, sY, px, py, 6.6, 6.8, 1);
      cap(b, sx, sY, ex, ey, 2.5, 1.9, fur(R)); cap(b, ex, ey, px, py - 1.2, 1.7, 1.25, fur(R)); ell(b, px - 0.5, py, 2.2, 1.2, fur(far ? FAR : BIB, far ? 0 : 0)); if (!far) { b.set(px - 2, py, BIB[3]!); }
      if (!far) { b.set(px - 1, py + 0.5, deep); b.set(px + 1, py + 0.5, deep); }
    };
    const hindLeg = (L: Leg, fx0: number, far: boolean): void => {
      const R = far ? FAR : FUR; const px = fx0 + L.x + ox * 0.2 * 0, py = gy - L.lift - 0.5; const hx = hipX + (far ? -1 : 0), hy = hipY; const hockX = px + 2.4 - L.lift * 0.2 + (L.x < 0 ? 0.8 : 0), hockY = Math.max(py - 5.4, hy + 3.5) + (L.lift > 0 ? -0.5 : 0);
      const [kx, ky] = ik(hx, hy, hockX, hockY, 5.6, 5.4, -1);
      cap(b, hx, hy, kx, ky, 3.4, 2.1, fur(R, far ? 0 : 0)); cap(b, kx, ky, hockX, hockY, 2.1, 1.35, fur(R)); cap(b, hockX, hockY, px, py - 1, 1.3, 1.15, fur(R)); ell(b, px - 0.8, py, 2.3, 1.2, fur(far ? FAR : BIB));
      if (!far) { b.set(px - 2, py, BIB[3]!); b.set(px, py + 0.5, deep); b.set(px - 2, py + 0.5, deep); }
    };
    // far legs
    foreLeg(tl[1], cx - 5, true); hindLeg(tl[3], cx + 9, true);
    // tail (behind rump): bushy, low, sways; dark tip
    {
      const tx = cx + 12.5 + ox * 0.3, ty = by - 1.5; const up = P.tailUp, swv = P.tailSw; const ex = tx + 4.5 + swv * 1.2, ey = ty + 3.5 - up * 3.5; const fx = ex + 1.2 + swv * 1.5, fy = ey + 6 - up * 4;
      cap(b, tx, ty, ex, ey, 2.0, 2.9, fur(FUR)); cap(b, ex, ey, fx, fy, 2.9, 1.5, (l, d, nx, ny, x, y, u) => (u > 0.6 || (x + y) % 5 === 0 && u > 0.35 ? SAD[idx(l, d, nx, ny, -1)]! : FUR[idx(l, d, nx, ny, 0)]!)); b.set(Math.round(tx + 2), Math.round(ty - 1), FUR[4]!);
    }
    // body: rump, loin, deep chest, belly bib
    const chestY = by + 1 + P.pitch * 0.6 + P.breathe * 0.25;
    ell(b, cx + 8 - ox * 0.1, by + 0.5, 5.8, 5.1, body(by + 3.2, by - 0.6)); cap(b, cx - 5 + ox * 0.5, by - 0.3, cx + 8, by + 0.2, 4.7, 4.5, body(by + 2.8, by - 0.8));
    ell(b, cx - 6.5 + ox * 0.5, chestY + 0.2, 6.8, 6.4, body(chestY + 1.8, chestY - 2.2)); // deep chest
    // light belly tuck line + saddle hint + flank fur tufts
    for (let i = 0; i < 4; i++) { const x = cx - 1 + i * 3; b.set(x, Math.round(by + 4.3 - (i === 1 ? 0.5 : 0)), BIB[1]!); b.set(x + 1, Math.round(by + 3.4), BIB[2]!); }
    for (let i = 0; i < 5; i++) b.set(Math.round(cx - 6 + i * 3 + ox * 0.3), Math.round(by - 3.4 + (i & 1)), SAD[3]!);
    // near haunch over the loin, near legs
    ell(b, hipX - 0.5, hipY + 1, 4.1, 4.8, body(99, hipY - 99)); b.set(Math.round(hipX - 2), Math.round(hipY - 2), FUR[4]!); b.set(Math.round(hipX - 2), Math.round(hipY - 1), FUR[3]!);
    hindLeg(tl[2], cx + 7, false); foreLeg(tl[0], cx - 8, false);
    // neck + ruff + head
    const hx = cx - 15.2 + P.hdx + ox * 0.7, hy = by - 6.2 + P.hdy + P.pitch * 0.5 + sag * 0.3;
    cap(b, cx - 9 + ox * 0.6, by - 2.5 + P.pitch * 0.4, hx + 2.3, hy + 1.4, 4.2, 3.6, body(99, hy - 1.5));
    // ruff: layered fur spikes on the throat and nape
    for (let i = 0; i < 5; i++) { const sx = hx + 3 + i * 1.8, sy = hy + 4.2 + i * 0.5; tri(b, [[sx - 1.5, sy - 1], [sx + 1, sy - 1.5], [sx - 1.2 + (i & 1), sy + 2.6]], (_x, y) => BIB[y > sy ? 2 : 3]!); }
    for (let i = 0; i < 4; i++) { const nx0 = hx + 3.5 + i * 2.2, ny0 = hy - 2.5 + i * 0.8; tri(b, [[nx0 - 1.5, ny0 + 1.5], [nx0 + 1.5, ny0 + 1.5], [nx0 - 0.8, ny0 - 1.6]], () => FUR[i === 0 ? 4 : 3]!); }
    // far ear first, skull, muzzle
    const eb = P.earBack, ebx = eb * 2.5, eby = eb * 2.2; const tw = P.earTwitch;
    tri(b, [[hx + 0.5, hy - 2], [hx + 5.5, hy - 2.2], [hx + 3.6 + ebx * 1.1 + tw, hy - 9.4 + eby]], (x) => (x > hx + 3.6 ? FAR[0]! : FAR[1]!));
    ell(b, hx, hy, 4.2, 3.6, fur(FUR)); const mz = hx - 6.6 - P.jaw * 0.3; const mzY = hy + 1.3;
    cap(b, hx - 1.5, hy + 0.2, mz, mzY, 2.6, 1.35, (l, d, nx, ny, _x, y) => (y > mzY + 0.5 ? BIB[idx(l, d, nx, ny, -1)]! : FUR[idx(l, d, nx, ny, 0)]!)); // upper muzzle: dark bridge / pale lip
    b.set(Math.round(mz - 1), Math.round(mzY - 0.5), ink); b.set(Math.round(mz - 1), Math.round(mzY + 0.5), ink); b.set(Math.round(mz), Math.round(mzY - 0.5), ink); b.set(Math.round(mz + 1), Math.round(mzY - 1.5), pal.iron[2]!);
    // lower jaw (opens by P.jaw), mouth interior, teeth
    const jopen = P.jaw * 4.4; const jy = mzY + 2.2 + jopen; const jaw1x = hx - 1, jaw1y = hy + 2.2;
    if (P.jaw > 0.15) { b.rect(Math.round(mz + 1), Math.round(mzY + 1), Math.round(hx - mz - 1.5), Math.round(jopen + 1.5), gum); }
    cap(b, jaw1x, jaw1y + P.jaw * 0.6, mz + 1.5, jy, 1.3, 1.0, fur(BIB, 0)); b.set(Math.round(mz + 0.5), Math.round(jy - 0.6), ink);
    if (P.jaw > 0.15) { b.set(Math.round(mz + 1), Math.round(mzY + 1.6), tooth); b.set(Math.round(mz + 1), Math.round(mzY + 2.4), tooth); b.set(Math.round(mz + 3), Math.round(mzY + 1.6), tooth); b.set(Math.round(mz + 2.5), Math.round(jy - 1.4), tooth); b.set(Math.round(mz + 0.8), Math.round(jy - 1.2), tooth); if (P.jaw > 0.5) { b.hline(Math.round(mz + 4), Math.round(jy - 1), 3, tongueC); } }
    else { b.hline(Math.round(mz + 1), Math.round(mzY + 2), Math.round(hx - mz - 2), ink); if (P.snarl) { b.set(Math.round(mz + 1), Math.round(mzY + 2.8), tooth); b.set(Math.round(mz + 2.6), Math.round(mzY + 2.6), tooth); b.set(Math.round(mz + 4), Math.round(mzY + 2.2), tooth); } else b.set(Math.round(mz + 2), Math.round(mzY + 2.6), tooth); }
    // near ear (in front of skull)
    tri(b, [[hx - 2.4, hy - 2], [hx + 3.2, hy - 2.6], [hx + 0.6 + ebx + tw * 1.2, hy - 10.6 + eby]], (x, _y) => (x <= hx - 0.8 + ebx * 0.3 ? FUR[3]! : (x > hx + 1.6 + ebx * 0.3 ? FUR[1]! : FUR[2]!))); for (let k = 0; k < 4; k++) b.set(Math.round(hx + 0.4 + ebx * (0.2 + k * 0.08)), Math.round(hy - 3.6 - k * 1.5 + eby * 0.2 * k * 0.3), inner);
    // eye: slanted brow, amber, catchlight
    const ex = Math.round(hx - 2), ey = Math.round(hy - 0.7);
    if (P.eye === 1) { b.hline(ex - 1, ey, 3, ink); } else if (P.eye === 2) { b.set(ex - 1, ey - 1, ink); b.set(ex + 1, ey + 1, ink); b.set(ex, ey, ink); b.set(ex + 1, ey - 1, ink); b.set(ex - 1, ey + 1, ink); }
    else { b.set(ex - 1, ey - 1, ink); b.set(ex, ey - 1, ink); b.set(ex + 1, ey - 2, ink); b.set(ex - 1, ey, amber); b.set(ex, ey, catchl); b.set(ex + 1, ey, ink); }
    b.set(Math.round(hx - 0.5), Math.round(hy - 3), FUR[4]!); // rim light on the brow
  } else if (dir === "d") {
    b.shadow(cx + 1, gy, 11.5, 3, 0.36);
    const lf = (i: number): number => tl[i]!.lift; const stepY = (i: number): number => tl[i]!.x * 0.4;
    const FARM = FAR.map((c, i) => mixC(c, FUR[i]!, 0.35));
    // hind legs flank the chest, further away (paws higher on screen)
    for (const [i, side] of [[3, -1], [2, 1]] as [number, number][]) {
      const hx = cx + side * 7, hy = gy - 3 - lf(i) * 0.6 + stepY(i) * 0.2; cap(b, cx + side * 4.6, by - 0.5, hx, hy - 4.5, 3.2, 2.0, fur(FARM)); cap(b, hx, hy - 4.5, hx + side * 0.6, hy - 1, 1.8, 1.2, fur(FARM)); ell(b, hx + side * 0.6, hy, 2.1, 1.1, fur(FAR));
    }
    const by2 = by - 3.5 + P.pitch * -0.2;
    ell(b, cx, by2, 5.6, 5.2, (l, d, nx, ny, x, y) => (Math.abs(x - cx) < 1.8 + (y - by2) * 0.05 && y < by2 + 1 ? SAD[idx(l, d, nx, ny, 0)]! : FUR[idx(l, d, nx, ny, -1)]!));
    const chY = by + 1.2 + P.pitch * 0.6;
    ell(b, cx, chY, 5.4, 5.6, (l, d, nx, ny, x, y) => { const bib = Math.abs(x - cx) < 2.4 + (y - chY) * 0.12 && y > chY - 1.5; return (bib ? BIB : FUR)[idx(l, d, nx, ny, 0)]!; });
    for (const [i, side] of [[0, -1], [1, 1]] as [number, number][]) {
      const px = cx + side * 3.6, py = gy - lf(i) - 0.8 + stepY(i); cap(b, cx + side * 3.2, chY + 2.5, px, py - 2.5, 2.1, 1.4, fur(FUR)); ell(b, px, py, 2.0, 1.25, fur(BIB)); b.set(Math.round(px - 1), Math.round(py + 1), deep); b.set(Math.round(px + 1), Math.round(py + 1), deep); b.set(Math.round(px), Math.round(py - 3), BIB[3]!);
    }
    const hy = by - 3.2 + P.hdy + P.pitch * 0.6 + sag * 0.3, hx = cx + P.hdx * 0.1;
    const ew = P.earBack * 1.6, eT = P.earTwitch;
    // ears first (tall, pointed, splayed)
    tri(b, [[hx - 5, hy - 1.2], [hx - 1.4, hy - 3], [hx - 5.2 - ew, hy - 10.8 + P.earBack * 2.6]], (x, y) => (x < hx - 4.2 ? FUR[3]! : (y < hy - 5 ? FUR[2]! : FUR[1]!)));
    for (let k = 0; k < 4; k++) b.set(Math.round(hx - 3.2 - ew * 0.3), Math.round(hy - 3 - k * 1.5), inner);
    tri(b, [[hx + 1.4, hy - 3], [hx + 5, hy - 1.2], [hx + 5.2 + ew + eT, hy - 10.8 + P.earBack * 2.6]], (_x, y) => (y < hy - 5 ? FUR[1]! : FUR[0]!));
    for (let k = 0; k < 4; k++) b.set(Math.round(hx + 3.2 + ew * 0.3), Math.round(hy - 3 - k * 1.5), mixC(inner, deep, 0.4));
    // cheek ruff makes the head a wedge: wide at the cheeks, narrowing to the nose
    ell(b, hx, hy + 2.6, 5.4, 3.6, (l, d, nx, ny, _x, y) => (y > hy + 3.4 ? BIB : FUR)[idx(l, d, nx, ny, 0)]!);
    for (const s of [-1, 1]) for (let k = 0; k < 2; k++) { const yy = hy + 0.8 + k * 2.4; tri(b, [[hx + s * 4, yy - 1.2], [hx + s * 4.4, yy + 1.8], [hx + s * 7.4, yy + 2.6]], (_x) => (s < 0 ? FUR[k ? 2 : 3]! : FUR[k ? 1 : 2]!)); }
    ell(b, hx, hy, 4.0, 3.7, (l, d, nx, ny, x, y) => ((Math.abs(x - hx) < 1.1 && y < hy - 0.8) ? SAD[idx(l, d, nx, ny, 0)]! : FUR[idx(l, d, nx, ny, 1)]!));
    const mY = hy + 3.4 + P.jaw * 0.3; cap(b, hx, hy + 1, hx, mY, 2.5, 1.7, (l, d, nx, ny, _x, y) => (y > hy + 1.4 ? BIB[idx(l, d, nx, ny, 0)]! : FUR[idx(l, d, nx, ny, 1)]!));
    b.rect(Math.round(hx - 1), Math.round(mY), 3, 2, ink); b.set(Math.round(hx - 1), Math.round(mY), pal.iron[3]!);
    if (P.jaw > 0.15) { const jh = 1 + Math.round(P.jaw * 3.5); b.rect(Math.round(hx - 2), Math.round(mY + 2), 5, jh, gum); b.set(Math.round(hx - 2), Math.round(mY + 2), tooth); b.set(Math.round(hx + 2), Math.round(mY + 2), tooth); b.set(Math.round(hx - 1), Math.round(mY + 1 + jh), tooth); b.set(Math.round(hx + 1), Math.round(mY + 1 + jh), tooth); if (P.jaw > 0.5) b.hline(Math.round(hx - 1), Math.round(mY + jh), 3, tongueC); b.hline(Math.round(hx - 2), Math.round(mY + 2 + jh), 5, BIB[2]!); }
    else { b.hline(Math.round(hx - 1), Math.round(mY + 2), 3, ink); if (P.snarl) { b.set(Math.round(hx - 2), Math.round(mY + 2), tooth); b.set(Math.round(hx + 2), Math.round(mY + 2), tooth); } }
    for (const s of [-1, 1]) {
      const ex = Math.round(hx + s * 2.4), ey = Math.round(hy - 0.4);
      if (P.eye === 1) { b.hline(ex - 1, ey, 3, ink); continue; }
      if (P.eye === 2) { b.set(ex, ey, ink); b.set(ex - 1, ey - 1, ink); b.set(ex + 1, ey + 1, ink); b.set(ex + 1, ey - 1, ink); b.set(ex - 1, ey + 1, ink); continue; }
      b.set(ex + s, ey - 2, ink); b.set(ex, ey - 1, ink); b.set(ex - s, ey - 1, ink); b.set(ex, ey, amber); b.set(ex - s, ey, catchl);
    }
  } else {
    // back view: broad haunches nearest the viewer, narrow shoulders, head peeks over, low bushy tail
    b.shadow(cx + 1, gy, 11.5, 3, 0.36);
    const lf = (i: number): number => tl[i]!.lift; const stepY = (i: number): number => -tl[i]!.x * 0.4;
    const hy = by - 9 + P.hdy * 0.6 + P.pitch * 0.2 + sag * 0.2, hx = cx + P.hdx * 0.1;
    for (const s of [-1, 1]) { const px = cx + s * 4.2, py = gy - 3.5 - lf(s < 0 ? 0 : 1) * 0.4 + stepY(s < 0 ? 0 : 1) * 0.4; cap(b, cx + s * 3.6, by - 4, px, py, 2.0, 1.4, fur(FAR)); ell(b, px, py + 0.6, 1.8, 1.1, fur(FAR)); }
    const ew = P.earBack * 1.6, eT = P.earTwitch;
    ell(b, hx, hy + 2.8, 5.6, 4.4, fur(FUR)); ell(b, hx, hy, 3.9, 3.5, fur(FUR));
    tri(b, [[hx - 5, hy - 1.2], [hx - 1.4, hy - 3], [hx - 5.2 - ew, hy - 10.8 + P.earBack * 2.6]], (x) => (x < hx - 4.2 ? FUR[3]! : FUR[2]!));
    tri(b, [[hx + 1.4, hy - 3], [hx + 5, hy - 1.2], [hx + 5.2 + ew + eT, hy - 10.8 + P.earBack * 2.6]], (x) => (x > hx + 4.4 ? FUR[0]! : FUR[1]!));
    // torso: shoulders then a wider rump, saddle only as a narrow stripe on the spine
    ell(b, cx, by - 2.8, 5.8, 5.2, (l, d, nx, ny, x, _y) => (Math.abs(x - cx) < 1.6 ? SAD : FUR)[idx(l, d, nx, ny, 0)]!);
    // rump: two rounded haunches split by a dark crease so the back reads as a hound, not a column
    for (const s of [-1, 1]) ell(b, cx + s * 3.9, by + 1.6, 4.6, 5.4, (l, d, nx, ny, x, y) => (y < by - 0.5 && Math.abs(x - cx) < 4.5 ? SAD : FUR)[idx(l, d, nx, ny, s < 0 ? 0 : -1)]!);
    ell(b, cx, by - 0.5, 4.6, 4.4, (l, d, nx, ny) => SAD[idx(l, d, nx, ny, 0)]!);
    b.vline(cx, Math.round(by + 1), 5, FUR[0]!); b.set(cx - 4, Math.round(by - 0.5), FUR[4]!); b.set(cx - 5, Math.round(by + 0.5), FUR[3]!);
    for (const [i, s] of [[3, -1], [2, 1]] as [number, number][]) {
      const px = cx + s * 5, py = gy - 1 - lf(i) + stepY(i) * 0.3, hkY = py - 4.2; cap(b, cx + s * 4.4, by + 2.4, px + s * 1.8, hkY, 3.2, 1.9, fur(FUR)); cap(b, px + s * 1.8, hkY, px, py - 1, 1.5, 1.15, fur(FUR)); ell(b, px, py, 2.2, 1.2, fur(BIB)); b.set(Math.round(px - 1), Math.round(py + 1), deep); b.set(Math.round(px + 1), Math.round(py + 1), deep);
      b.set(Math.round(px + s * 3), Math.round(hkY - 0.5), FUR[3]!); b.set(Math.round(px + s * 3), Math.round(hkY + 0.5), FUR[3]!);
    }
    { const sw2 = P.tailSw * 1.6, up = P.tailUp; const tx = cx, ty = by + 1; const mx = tx + sw2 * 0.5, my = ty + 4 - up * 4; const ex = tx + sw2, ey = my + 6.5 - up * 1.5;
      cap(b, tx, ty, mx, my, 2.4, 3.6, fur(FUR)); cap(b, mx, my, ex, ey, 3.6, 1.8, (l, d, nx, ny, _x, _y, u) => (u > 0.6 ? SAD[idx(l, d, nx, ny, -1)]! : FUR[idx(l, d, nx, ny, 0)]!)); b.set(Math.round(mx - 1), Math.round(my - 1), FUR[4]!); }
  }
  b.selout(deep, 0.2, 0.55);
  if (P.flash) b.flash(pal.bone[4]!, P.flash);
  void rot; void sw; void dark;
  return { c: b.toCanvas(), ax: AX, ay: AY };
}
