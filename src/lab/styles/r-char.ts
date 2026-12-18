/**
 * R characters: a 3D joint rig (body space x=right, y=up(-), z=forward) projected into the painted views d / u / l, two-bone IK for legs and arms,
 * depth-sorted lit parts. Style D's rig and animation language, rebuilt for silhouette variety: build (slim / average / broad + height), role kit,
 * eight hair styles, four beard grades, fifteen headwear kinds, real bow draw, and the player's cobalt-and-saffron signature on every outfit.
 */
import type { Anim, CharSpec, Dir, StyleDef } from "../types.ts";
import type { Sprite } from "../kit.ts";
import { Buf, type RL, ball, bayer, capsule, h2, mixC, pick, C, SHADOW, lamb, lt } from "./d-kit.ts";
import type { RCfg } from "./r-cfg.ts";
import { AX, AY, CH, CW, add, depthOf, ik, kitOf, projector, ribbon, type V3, type Wfn } from "./r-char-core.ts";
import { lookOf, poseOf } from "./r-char-look.ts";
import { paintHead } from "./r-char-head.ts";
import { paintHeld } from "./r-char-held.ts";

const dimCache = new WeakMap<RL, RL>();
const dim = (Rm: RL): RL => { let r = dimCache.get(Rm); if (!r) { r = Rm.map((c) => mixC(c, SHADOW, 0.35)); dimCache.set(Rm, r); } return r; };

export function makeCharacter(cfg: RCfg): StyleDef["character"] {
  const K = kitOf(cfg.pal); const weather = cfg.mood.weather;
  return (spec: CharSpec, anim: Anim, frame: number, view: Dir): Sprite => build(spec, anim, frame, view, K, weather);
}

function build(spec: CharSpec, anim: Anim, frame: number, view: Dir, K: ReturnType<typeof kitOf>, weather: number): Sprite {
  // Side-view fall: the rig rotates in screen space but shields/hair/weapons are painted axis-aligned, so the side lying pose splayed into a butterfly.
  // From frame 2 on, lay the standing side sprite down by an exact 90 degree turn (head to the right, feet to the left; the engine mirrors for "r").
  if (anim === "death" && view === "l" && frame >= 2) {
    const st = build(spec, "idle", 0, "l", K, weather); const c = document.createElement("canvas"); c.width = CW; c.height = CH; const g = c.getContext("2d")!; g.imageSmoothingEnabled = false;
    g.translate(AX - (frame === 2 ? 13 : 16), AY - (frame === 2 ? 8 : 5)); g.rotate(Math.PI / 2); g.drawImage(st.c, -st.ax, -st.ay);
    return { c, ax: AX, ay: AY };
  }
  const L = lookOf(spec, K, weather); const P = poseOf(spec, L, anim, frame, view, K); const b = new Buf(CW, CH); const pr = projector(view, P.rot, P.tx, P.ty);
  const fem = L.female; const parts: { d: number; f: () => void }[] = []; const push = (d: number, f: () => void): void => { parts.push({ d, f }); };
  const ps = P.pelvis, nk = P.neck; const side = view === "l"; const skin = L.skin; const front = side && P.front > 0.5;
  const shW = L.shW; const cz = nk[2] * 0.8 + ps[2] * 0.2;
  const shL: V3 = P.shL ?? [-shW, nk[1] + 1.4, cz], shR: V3 = P.shR ?? [shW, nk[1] + 1.4, cz]; if (side && !P.shL) { shL[0] = -1.2; shR[0] = 1.2; }
  const hpL: V3 = [-L.hipX, ps[1], ps[2]], hpR: V3 = [L.hipX, ps[1], ps[2]]; if (side) { hpL[0] = -1.1; hpR[0] = 1.1; }
  const l1 = 7.3 + L.dh / 2, l2 = 7.7 + L.dh / 2; const fx = (v: V3): V3 => [v[0] * (side ? 0.4 : 1), v[1], v[2]];
  const legL = ik(hpL, fx(P.fl), l1, l2, [0, 0, 1]), legR = ik(hpR, fx(P.fr), l1, l2, [0, 0, 1]);
  const armL = ik(shL, P.hl, 5.4, 5.6, P.bendL), armR = ik(shR, P.hr, 5.4, 5.6, P.bendR);
  const dimIf = (far: boolean, Rm: RL): RL => (far ? dim(Rm) : Rm);
  const pel = pr(ps), nec = pr(nk); const hemSway = P.sway * 0.5;
  const bowAttack = spec.weapon === "bow" && anim === "attack";
  // ---------- legs
  const drawLeg = (leg: { mid: V3; end: V3 }, hip: V3, sd: -1 | 1): void => {
    const far = side && sd > 0; const trou = dimIf(far, L.trou); const boot = dimIf(far, L.boot); const h = pr(hip), k = pr(leg.mid), a = pr(leg.end); const toe = pr(add(leg.end, [0, 0.6, 3.2]));
    const dp = depthOf(view, leg.end) - 1 + (side ? -sd * 0.01 : 0); const lk = L.legK;
    push(side ? depthOf(view, hip) - 3 : dp, () => {
      capsule(b, h[0], h[1], k[0], k[1], 2.2 * lk, trou, { r1: 1.9 * lk, bias: far ? -0.3 : 0, ...(L.mail ? { tex: (x: number, y: number) => ((x + y) & 1) * 0.5 - 0.15 } : {}) });
      const bt = [k[0] + (a[0] - k[0]) * 0.5, k[1] + (a[1] - k[1]) * 0.5] as [number, number];
      capsule(b, k[0], k[1], bt[0], bt[1], 1.9 * lk, L.heavy && spec.role !== "player" ? L.top : trou, { r1: 1.8 * lk }); capsule(b, bt[0], bt[1], a[0], a[1], 2.0 * lk, boot, { r1: 1.9 * lk });
      capsule(b, a[0], a[1], toe[0], toe[1], 1.75 * lk, boot, { r1: 1.6 * lk }); if (view === "d") b.set(toe[0], toe[1] + 1, boot[0]!); b.hline(bt[0] - 2, bt[1], 4, boot[boot.length - 2]!); b.set(bt[0] - 1, bt[1] - 1, boot[boot.length - 1]!);
      if (L.heavy) { b.set(k[0] - 1, k[1], L.top[4 % L.top.length]!); b.set(k[0], k[1] + 1, L.top[4 % L.top.length]!); }
    });
  };
  drawLeg(legL, hpL, -1); drawLeg(legR, hpR, 1);
  // ---------- cloak behind the body (footpad)
  if (L.cloak) push(view === "u" ? 8.5 : -6, () => {
    const p0: [number, number] = [nec[0] + (side ? 1.4 : 0), nec[1] + (view === "u" ? 2.4 : 1.2)]; const p1: [number, number] = [pel[0] + hemSway + (side ? 3.4 + (anim === "walk" ? 1.2 : 0) : 0), pel[1] + 12.5];
    ribbon(b, p0, p1, (t) => (side ? 1.8 + t * 2.0 : 3.6 + t * 2.6) * Math.min(1.15, L.torsoK), L.cloak!, { tex: (_x, _y, s, t) => Math.sin(s * 1.6 + t * 3) * 0.35, hem: (s) => { const m = Math.abs(Math.round(s)) % 3; return m === 0 ? 0.16 : m === 1 ? 0.07 : 0.02; } });
  });
  // ---------- skirts / robe hems / coat
  const longHem = (len2: number, wTop: number, wBot: number, Rm: RL, dpth0: number, trim?: RL | null): void => {
    push(side ? 3 : dpth0, () => {
      const p1: [number, number] = [pel[0] + hemSway, pel[1] + len2]; const wk = Math.min(1.2, L.torsoK);
      ribbon(b, [pel[0], pel[1] - 2], p1, (t) => (wTop + (wBot - wTop) * t) * wk, Rm, { tex: (x, y, s) => Math.sin(s * 1.7 + 1 + hemSway * 0.5) * 0.45 + (h2(x, y >> 2, 1) - 0.5) * 0.25, hem: (s: number) => ((Math.abs(Math.round(s)) + (side ? 1 : 0)) % 3 === 0 ? 0.08 : 0.0) });
      const hy = p1[1]; for (let x = Math.round(pel[0] + hemSway - wBot * wk - 1); x <= Math.round(pel[0] + hemSway + wBot * wk + 1); x++) if (b.has(x, hy - 1) && !b.has(x, hy)) b.set(x, hy - 1, Rm[0]!);
      if (trim) { for (let x = Math.round(pel[0] + hemSway - wBot * wk); x <= Math.round(pel[0] + hemSway + wBot * wk); x++) if (b.has(x, hy - 2)) b.set(x, hy - 2, trim[3 % trim.length]!); }
      if (L.weather > 0.35) for (let x = Math.round(pel[0] + hemSway - wBot * wk); x <= Math.round(pel[0] + hemSway + wBot * wk); x++) for (let y = hy - 3; y < hy; y++) if (b.has(x, y) && bayer(x, y) < L.weather * 0.45) b.set(x, y, mixC(b.get(x, y), K.MUD[2]!, 0.45));
    });
  };
  if (L.torso === "robe") longHem(P.pelvis[1] < -10 ? 13.8 : 11.5, fem ? 4 : 4.4, fem ? 6.4 : 6.2, L.top, 9, L.trim);
  else if (L.torso === "coat") longHem(11.5, 4, 6.2, L.top, 9, L.trim);
  else if (L.skirt === "tunic") longHem(3.9, 3.7, 4.5, L.skirtR, 9, spec.role === "guard" ? null : L.trim && spec.role === "player" ? null : null);
  else if (L.skirt === "long") longHem(10.5, 3.8, 6.4, L.skirtR, 9);
  else if (L.skirt === "short") longHem(5.6, 3.8, 5.4, L.heavy && L.tabard ? L.tabard : L.skirtR, 9, spec.role === "player" && L.heavy ? K.COBALT : null);
  if (L.tabard && L.torso !== "robe") push(view === "l" ? 3.1 : view === "d" ? 0.15 : 9.1, () => {
    const p1: [number, number] = [pel[0] + hemSway * 0.5, pel[1] + 8.8]; const top: [number, number] = [pel[0] + (nec[0] - pel[0]) * 0.78, pel[1] + (nec[1] - pel[1]) * 0.78]; const tb = L.tabard!; const tw = side ? (front ? 3 : 1.5) : 2.9 * Math.min(1.2, L.torsoK);
    ribbon(b, side && !front ? [top[0] - 1.8, top[1]] : top, side && !front ? [p1[0] - 1.8, p1[1]] : p1, () => tw, tb, { tex: (_x, _y, s) => Math.sin(s * 1.5) * 0.3 });
    const tr = L.tabardTrim; if (tr && !(side && !front)) { const cxp = (top[0] + p1[0]) / 2; if (view === "d" || front) { if (spec.role === "player") { b.vline(Math.round(cxp - tw), top[1], 9, tr[3 % tr.length]!); b.vline(Math.round(cxp + tw - 0.5), top[1], 9, tr[1]!); b.hline(Math.round(cxp - tw), p1[1] - 1, Math.round(tw * 2), tr[2]!); } else { b.vline(Math.round(cxp), top[1] + 1, 8, tr[3 % tr.length]!); b.hline(Math.round(cxp - 1.5), Math.round(top[1] + 3), 3, tr[3 % tr.length]!); } } else if (spec.role === "guard") b.vline(Math.round(cxp), top[1] + 1, 7, tr[2]!); }
    for (let x = Math.round(p1[0] - tw - 1); x <= Math.round(p1[0] + tw + 1); x++) if (b.has(x, p1[1] - 1) && !b.has(x, p1[1])) b.set(x, p1[1] - 1, tb[0]!);
  });
  if (L.apron && L.torso !== "robe") push(view === "u" ? -8 : view === "l" ? 3 : 0.1, () => {
    const ap = L.apron!; if (view === "u") { b.line(nec[0] - 3, nec[1] + 1, pel[0] - 3, pel[1] - 1, ap[1]!); b.line(nec[0] + 3, nec[1] + 1, pel[0] + 3, pel[1] - 1, ap[1]!); return; }
    const top: [number, number] = [pel[0] + (nec[0] - pel[0]) * 0.8, pel[1] + (nec[1] - pel[1]) * 0.8]; const p1: [number, number] = [pel[0] + hemSway * 0.5, pel[1] + (spec.role === "cook" ? 10.5 : 9.5)]; const aw = (side ? 1.6 : 3.3) * Math.min(1.2, L.torsoK);
    ribbon(b, side ? [top[0] - 1.8, top[1]] : top, side ? [p1[0] - 1.8, p1[1]] : p1, (t) => aw + t * 0.6, ap, { tex: (_x, _y, s) => (Math.abs(s) < 0.6 ? -0.5 : 0) });
    if (view === "d") { b.line(nec[0] - 3, nec[1] + 1, top[0] - 3, top[1], ap[2]!); b.line(nec[0] + 3, nec[1] + 1, top[0] + 3, top[1], ap[2]!); b.set(pel[0] + 2, pel[1] + 3, ap[0]!); b.set(pel[0] - 2, pel[1] + 5, ap[4 % ap.length]!); if (spec.role === "smith") { b.set(pel[0] - 1, pel[1] + 6, K.MUD[1]!); b.set(pel[0] + 1, pel[1] + 7, K.MUD[1]!); b.hline(pel[0] - 2, pel[1] + 1, 5, ap[0]!); } else { b.set(pel[0] + 1, pel[1] + 6, K.cloth[0]![2]!); b.set(pel[0] + 2, pel[1] + 7, K.cloth[3]![2]!); } }
  });
  // ---------- torso
  push(0, () => {
    const base = side ? 3.0 : fem ? 3.3 : 3.7; const tk = L.torsoK; const hv = L.heavy ? 5.6 : 3.6;
    const wF: Wfn = fem ? (t) => (3.6 - t * 1.0 * Math.min(1, t * 3) + (t > 0.65 ? (t - 0.65) * 3.5 : 0) - (t < 0.4 ? t * 1.2 : 0)) * tk : (t) => (base - t * 0.5 + (t > 0.5 ? (t - 0.5) * hv : 0)) * (side ? 1 : tk);
    const wS: Wfn = fem ? (t) => 2.4 + t * 0.8 : (t) => (2.9 + Math.sin(t * 3) * 0.3) * (0.85 + 0.15 * tk);
    const wfn: Wfn = side && !front ? wS : side ? (t) => wS(t) * (1 - P.front) + wF(t) * P.front : (t) => wF(t) * P.tw;
    const p0: [number, number] = [pel[0], pel[1] + 1.6]; const t0 = L.top; const mailTex = L.torso === "mail" || L.torso === "plate" && false;
    ribbon(b, p0, [nec[0], nec[1] + 1.4], wfn, t0, { tex: (x, y, s, t) => { let o = 0; if (L.torso === "tunic" || L.torso === "coat" || L.torso === "robe") o += Math.sin(s * 1.6 + t * 2.4 + P.sway * 0.4) * 0.32; if (mailTex) o += ((x + y) & 1) * 0.9 - 0.3; if (spec.role === "villager") o += (h2(x, y >> 1, 2) - 0.5) * 0.4; return o; } });
    const c: [number, number] = [(p0[0] + nec[0]) / 2, (p0[1] + nec[1]) / 2 + 1]; const fv = view === "d" || front;
    if (L.torso === "plate") { if (fv) { b.vline(c[0], c[1] - 3, 7, t0[0]!); b.hline(c[0] - 3, c[1] - 2, 7, t0[4 % t0.length]!); b.hline(c[0] - 3, c[1] + 1, 7, t0[1]!); b.set(c[0] - 3, c[1] - 1, t0[4 % t0.length]!); b.set(c[0] + 3, c[1] + 1, t0[1]!); } else if (side) { b.vline(c[0] - 1, c[1] - 3, 7, t0[1]!); b.hline(c[0] - 3, c[1] - 2, 3, t0[4 % t0.length]!); } else { b.hline(c[0] - 3, c[1] - 1, 7, t0[1]!); b.vline(c[0], c[1] - 4, 8, t0[1]!); } }
    if (L.torso === "mail" && fv) { b.hline(c[0] - 3, c[1] - 3, 7, L.top[4 % L.top.length]!); b.vline(c[0], c[1] - 2, 6, L.top[0]!); }
    if (L.torso === "jerkin" && fv) { b.line(c[0] - 3, c[1] - 4, c[0] + 3, c[1] + 3, K.LEATHER[0]!); b.line(c[0] - 3, c[1] - 5, c[0] + 3, c[1] + 2, K.LEATHER[3]!); b.set(c[0] + 1, c[1], K.BRASS[3]!); if (spec.role === "player") { b.hline(nec[0] - 2, nec[1] + 2, 5, K.COBALT[2]!); } else b.hline(nec[0] - 1, nec[1] + 2, 3, K.LINEN[2]!); }
    if (L.torso === "coat" && fv) { b.vline(c[0], c[1] + 1, 6, L.top[0]!); b.vline(c[0] + 1, c[1] + 1, 5, K.LINEN[2]!); b.set(c[0] - 1, c[1] - 2, K.LINEN[3]!); b.set(c[0] + 1, c[1] - 2, K.LINEN[3]!); b.set(c[0] - 2, c[1] + 3, K.BRASS[3]!); b.set(c[0] - 2, c[1] + 0, K.BRASS[3]!); }
    if (L.patch && !(spec.role === "player")) { const px = Math.round(pel[0] + (side ? -1 : -2)), py = Math.round(pel[1] - 5); const pc = K.wool[(spec.accent + 3) % K.wool.length]!; b.rect(px, py, 3, 3, pc[2]!); b.hline(px, py, 3, pc[3]!); b.set(px + 2, py + 2, pc[1]!); b.set(px - 1, py + 1, t0[0]!); if (L.patch === 2) { b.rect(px + 3, py - 5, 2, 2, pc[1]!); b.set(px + 3, py - 5, pc[3]!); } }
    if (view === "d" && L.torso !== "plate" && L.torso !== "mail") { const vx = nec[0], vy = nec[1] + 1; b.set(vx, vy + 1, skin[1]!); b.set(vx - 1, vy, skin[2]!); b.set(vx + 1, vy, skin[2]!); b.set(vx, vy + 2, skin[1]!); if (L.torso === "jerkin" || L.torso === "coat") { b.set(vx - 1, vy + 1, K.LINEN[3]!); b.set(vx + 1, vy + 1, K.LINEN[2]!); } if (fem && L.torso === "tunic") { b.set(vx - 1, vy + 4, L.top[3]!); b.set(vx + 1, vy + 4, L.top[0]!); } }
    // belt / sash
    const bt = L.torso === "robe" ? 0.3 : 0.14; const bp: [number, number] = [pel[0] + (nec[0] - pel[0]) * bt, pel[1] + (nec[1] - pel[1]) * bt + 1]; const bw = (side && !front ? 3 : fem ? 3.0 : 3.7 * Math.min(1.15, tk)) * (side ? 1 : P.tw);
    const bandR = L.sash ?? L.belt; const bandH = L.sash ? 2 : 1;
    for (let x = Math.round(bp[0] - bw); x <= Math.round(bp[0] + bw); x++) { const nx = (x - bp[0]) / bw; for (let j = 0; j <= bandH; j++) b.set(x, bp[1] + j - (L.sash ? 1 : 0), j === 0 ? (nx < -0.7 ? bandR[3]! : bandR[2]!) : nx > 0.7 ? bandR[0]! : bandR[1]!); }
    if (fv) { const bk = L.sash ? K.BRASS : K.BRASS; b.set(bp[0], bp[1], bk[4]!); b.set(bp[0] + 1, bp[1], bk[2]!); b.set(bp[0], bp[1] + 1, bk[2]!); if (L.sash && spec.role === "player") { b.set(bp[0] + 2, bp[1] + 2, bandR[1]!); b.set(bp[0] + 2, bp[1] + 3, bandR[2]!); b.set(bp[0] + 2, bp[1] + 4, bandR[0]!); } }
    if (L.pouch && !view.startsWith("u")) { const px = bp[0] + (side ? -1 : -4.2), py = bp[1] + 2.6; ball(b, px, py, 1.9, 2.1, K.LEATHER, {}); b.set(px, py - 1.8, K.BRASS[3]!); b.set(px - 1, py + 0.5, K.LEATHER[4]!); }
    if (L.satchel) { if (!side || front) { b.line(nec[0] + 3, nec[1] + 2, bp[0] - 3, bp[1] + 1, K.LEATHER[1]!); b.line(nec[0] + 3, nec[1] + 3, bp[0] - 3, bp[1] + 2, K.LEATHER[3]!); } const sx = bp[0] + (view === "u" ? 3 : side ? 2.5 : 4.5), sy = bp[1] + 3; ball(b, sx, sy, side ? 2.2 : 2.6, 2.6, K.LEATHER, {}); b.hline(sx - 2, sy - 1.5, 5, K.LEATHER[0]!); b.set(sx, sy - 0.5, K.BRASS[3]!); }
    ball(b, nec[0], nec[1] - 0.5, 1.7, 1.9, skin, { rim: false });
  });
  // ---------- arms
  const drawArm = (arm: { mid: V3; end: V3 }, sh: V3, sd: -1 | 1): void => {
    const far = side && sd > 0 && !front; const sl = dimIf(far, L.sleeve); const sk = dimIf(far, skin); const s0 = pr(sh), e = pr(arm.mid), hnd = pr(arm.end); const ak = L.armK * (spec.role === "smith" ? 1.12 : 1);
    const dpt = bowAttack && sd > 0 ? 8.6 : side ? depthOf(view, sh) + (far ? -4 : 4) + (front ? (sd < 0 ? 0 : 0) : 0) : depthOf(view, arm.end) - 0.2;
    push(front && !bowAttack ? (sd < 0 ? 4 : -4) : dpt, () => {
      const mo = L.mail ? { tex: (x: number, y: number): number => ((x + y) & 1) * 0.85 - 0.25 } : {}; capsule(b, s0[0], s0[1], e[0], e[1], 1.95 * ak, sl, { r1: 1.7 * ak, bias: far ? -0.3 : 0, ...mo });
      const fa: RL = L.rolled ? sk : L.forearm ? dimIf(far, L.forearm) : sl; capsule(b, e[0], e[1], hnd[0], hnd[1], 1.65 * ak, L.mail ? sl : fa, { r1: 1.45 * ak, ...mo });
      if (L.rolled) { b.hline(e[0] - 2, e[1] - 0.5, 4, sl[3]!); b.hline(e[0] - 2, e[1] + 0.5, 4, sl[1]!); if (L.soot) for (let i = 0; i < 4; i++) { const q = i / 4; b.set(e[0] + (hnd[0] - e[0]) * q + 1, e[1] + (hnd[1] - e[1]) * q, mixC(sk[2]!, SHADOW, 0.4)); } }
      if (L.heavy) { capsule(b, e[0], e[1], hnd[0], hnd[1], 1.75, L.top, { r1: 1.6 }); }
      if (L.pauldron) { const pc = L.top; ball(b, s0[0] + (sd < 0 ? -0.6 : 0.6), s0[1], 2.8 * Math.min(1.2, ak), 2.4, L.heavy ? L.top : K.PLATE, {}); if (spec.role === "player" && L.heavy) { b.hline(s0[0] - 2, s0[1] + 2, 4, K.COBALT[2]!); } else if (L.tabard) b.hline(s0[0] - 1, s0[1] + 2, 3, L.tabard[1]!); void pc; }
      ball(b, hnd[0], hnd[1] + 0.4, 1.55, 1.6, L.heavy || L.mail ? (spec.role === "player" ? K.LEATHER : K.PLATE) : sk, { rim: false });
      if (spec.role === "guard" || L.heavy) b.set(hnd[0] - 1, hnd[1], K.PLATE[4]!);
    });
  };
  drawArm(armL, shL, -1); drawArm(armR, shR, 1);
  // ---------- player's scarf: saffron wrap at the neck plus a tail that trails and waves (the signature that survives every outfit)
  if (L.scarf) {
    const SF = L.scarf; const moving = anim === "walk"; const wave = (t: number): number => Math.sin(t * 5 + frame * 1.7 + (moving ? 1 : 0)) * (moving ? 0.7 : 0.3) * t;
    push(view === "u" ? 9.2 : 7.6, () => { // wrap
      ball(b, nec[0], nec[1] + 1.0, (side && !front ? 2.6 : 3.4 * Math.min(1.15, L.torsoK) * (side ? 1 : P.tw)), 1.8, SF, { rim: true }); b.hline(nec[0] - 2, nec[1] + 1.2, 4, SF[1]!); b.set(nec[0] + 1, nec[1] + 0.2, SF[4]!);
      const sway = P.sway * 0.9 + (moving ? P.gait * 1.2 : 0);
      if (view === "d") { const p0: [number, number] = [nec[0] + 2.0, nec[1] + 2]; const p1: [number, number] = [nec[0] + 3.0 + sway * 0.8, nec[1] + 11]; ribbon(b, p0, p1, (t) => 1.1 - t * 0.2 + wave(t) * 0.1, SF, { tex: (_x, _y, s, t) => Math.sin(s * 2 + t * 4) * 0.25 }); b.hline(Math.round(p1[0] - 1), Math.round(p1[1]), 3, SF[1]!); b.set(p1[0] - 1, p1[1] + 1, SF[2]!); b.set(p1[0] + 1, p1[1] + 1, SF[0]!); }
      else if (view === "u") { const p1: [number, number] = [nec[0] + sway * 0.9 + 0.5, nec[1] + 12.5]; ribbon(b, [nec[0], nec[1] + 2], p1, (t) => 1.6 - t * 0.4, SF, { tex: (_x, _y, s, t) => Math.sin(s * 2 + t * 5) * 0.3 }); b.set(p1[0] - 1, p1[1] + 1, SF[1]!); b.set(p1[0] + 1, p1[1] + 1, SF[0]!); b.hline(Math.round(p1[0] - 1), Math.round(p1[1]), 3, SF[1]!); }
      else { const stream = moving ? 3.5 : 0.2; const p1: [number, number] = [nec[0] + 7.2 + stream + sway * 0.4, nec[1] + 8.0 - (moving ? 4.0 : 0) + Math.sin(frame * 1.7) * (moving ? 0.9 : 0.3)]; ribbon(b, [nec[0] + 2.2, nec[1] + 1.6], p1, (t) => 1.3 - t * 0.35, SF, { tex: (_x, _y, s, t) => Math.sin(s * 2 + t * 5 + frame) * 0.3 }); b.set(p1[0], p1[1] + 1, SF[1]!); b.set(p1[0] - 1, p1[1] + 1, SF[0]!); }
    });
  }
  // ---------- head
  const hc = pr(P.head); push(8, () => paintHead(b, hc[0], hc[1], view, spec, L, P, K));
  // ---------- held items
  paintHeld(b, push, spec, L, P, view, pr, K, armL.end, armR.end, anim);
  parts.sort((a, c) => a.d - c.d); for (const p of parts) p.f();
  // ---------- finishing: selective outline, wear at the hem, hurt flash
  b.selout(SHADOW, 0.16, 0.42);
  if (weather > 0.15 && anim !== "death") for (let y = AY - 6; y <= AY; y++) for (let x = AX - 14; x <= AX + 14; x++) { if (!b.has(x, y)) continue; const k = (y - (AY - 6)) / 6; if (bayer(x, y) < weather * 0.5 * k) b.set(x, y, mixC(b.get(x, y), K.MUD[2]!, 0.4)); }
  if (P.flash > 0) b.flash(C("#fff4f0"), P.flash);
  void pick; void lamb; void lt; void CH; void CW;
  return { c: b.toCanvas(), ax: AX, ay: AY };
}
