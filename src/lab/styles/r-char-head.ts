/**
 * R characters: head painting. Eight hair styles (both sexes), four beard grades and fifteen headwear kinds, in all three views.
 * Face language: 1x2 ink eyes with a pale catch-light, brows from the hair ramp, a nose shade, lips; selective rim via d-kit `ball`.
 */
import type { Buf, RL } from "./d-kit.ts";
import { C, ball, bayer, capsule, lamb, lt, mixC, pick, h2, SHADOW } from "./d-kit.ts";
import type { Kit, Look, Pose, View } from "./r-char-core.ts";
import { ribbon } from "./r-char-core.ts";

const lit = (x: number, y: number, nx: number, ny: number, Rm: RL, bias = 0): number => pick(Rm, lt(lamb(nx, ny), Rm.length, bias), x, y);
/** Two-tone braided strand: alternating chevrons so it reads as a plait, not a stripe. */
function braid(b: Buf, x0: number, y0: number, x1: number, y1: number, w: number, Rm: RL, tie?: RL): void {
  const n = Math.max(2, Math.round(Math.hypot(x1 - x0, y1 - y0))); for (let i = 0; i <= n; i++) { const t = i / n; const x = x0 + (x1 - x0) * t, y = y0 + (y1 - y0) * t; const ww = w * (1 - t * 0.45); const odd = (i >> 1) & 1;
    b.set(x, y, odd ? Rm[1]! : Rm[3]!); b.set(x - Math.round(ww), y, odd ? Rm[2]! : Rm[1]!); b.set(x + Math.round(ww - 0.3), y, odd ? Rm[3]! : Rm[0]!); if (ww > 1.2) b.set(x - 1, y, odd ? Rm[3]! : Rm[2]!); }
  if (tie) { b.set(x1, y1 + 1, tie[3]!); b.set(x1 - 1, y1 + 1, tie[2]!); b.set(x1 + 1, y1 + 1, tie[1]!); }
}

export function paintHead(b: Buf, cx: number, cy: number, view: View, _spec: unknown, L: Look, P: Pose, K: Kit): void {
  const fem = L.female; const rx = (fem ? 3.6 : 3.85) + (L.build - 1) * 0.15, ry = 4.3; const side = view === "l", back = view === "u"; const style = L.hairStyle; const hat = L.hat;
  const hx = side ? cx + 0.3 : cx; const skin = L.skin; const hair = L.hairR; const wob = P.sway * 0.4; const A = (n: number): number => (side ? -n : n);
  const hood = hat === "hood", plateHelm = hat === "kettle" || hat === "nasal", coif = hat === "coif";
  const hideHair = hood || coif; const hairR: RL = coif ? L.hatR : hair; const bald = style === 1;
  // ---------- 1. hair behind the head
  if (!hideHair) {
    const vol = (kind: number): void => {
      if (style === 0 && !plateHelm) ball(b, hx + (side ? 0.8 : 0), cy - 0.6, rx + 0.4, ry + 0.3, hair, { rough: 0.05, seed: 3 });
      else if (style === 2 && !plateHelm) ball(b, hx + (side ? 1 : 0), cy - 0.4, rx + 0.7, ry + 0.45, hair, { rough: 0.04, seed: 5 });
      else if ((style === 3 || style === 4 || style === 5) && !plateHelm) ball(b, hx + (side ? 0.9 : 0), cy - 0.6, rx + 0.2, ry + 0.2, hair, { rough: 0.03, seed: 7 });
      else if (style === 6 && !plateHelm) { ball(b, hx + (side ? 1.2 : 0), cy - 0.4, rx + 1.2, ry + 0.8, hair, { rough: 0.2, seed: 11 }); }
      else if (style === 7 && !plateHelm) { for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2; const px = hx + (side ? 0.8 : 0) + Math.cos(a) * (rx - 0.3), py = cy - 0.8 + Math.sin(a) * (ry - 0.5); ball(b, px, py, 2.1, 2.1, hair, { rough: 0.08, seed: i }); } ball(b, hx + (side ? 0.8 : 0), cy - 1, rx, ry - 0.4, hair, { rough: 0.1, seed: 2 }); }
      else if (bald && (back || side || true)) { // ring of hair at ears/nape
        if (!side) { ball(b, hx - rx + 0.3, cy + 0.7, 1.5, 2.4, hair, {}); ball(b, hx + rx - 0.3, cy + 0.7, 1.5, 2.4, hair, {}); } else ball(b, hx + 1.9, cy + 0.9, 2.2, 2.6, hair, {});
      }
      void kind;
    };
    if (!back) vol(0);
    // long loose curtains / braid / ponytail behind the neck (front and side views); back view draws them last
    if (!back) {
      if (style === 2 && !plateHelm) { if (side) ribbon(b, [hx + 2.6, cy], [hx + 3.2 + wob, cy + 11], (t) => 2.3 - t * 0.7, hair, { tex: (_x, _y, s) => Math.sin(s * 2) * 0.35 }); else { ribbon(b, [hx - rx - 0.2, cy - 0.5], [hx - rx - 0.4 + wob * 0.3, cy + 9.5], (t) => 1.9 - t * 0.5, hair, { tex: (_x, _y, s) => Math.sin(s * 2) * 0.3 }); ribbon(b, [hx + rx + 0.2, cy - 0.5], [hx + rx + 0.4 + wob * 0.3, cy + 9.5], (t) => 1.9 - t * 0.5, hair, { tex: (_x, _y, s) => Math.sin(s * 2) * 0.3 }); } }
      if (style === 5) { if (side) { capsule(b, hx + 3, cy - 1, hx + 5.2 + wob * 1.2, cy + 1.5, 1.6, hair, { r1: 1.2 }); capsule(b, hx + 5.2 + wob * 1.2, cy + 1.5, hx + 5.6 + wob * 2, cy + 7.2, 1.3, hair, { r1: 0.7, edge: false }); b.set(hx + 3.4, cy - 0.6, K.BRASS[3]!); } else { capsule(b, hx + rx + 0.5, cy + 1.6, hx + rx + 1.4 + wob, cy + 6.8, 1.2, hair, { r1: 0.6, edge: false }); } }
      if (style === 3 && !side && !plateHelm) braid(b, hx + rx + 0.5, cy + 2.4, hx + rx + 1.2 + wob * 0.3, cy + 13.5, 1, hair, K.BRASS);
      if (style === 3 && side) braid(b, hx + 3.2, cy + 0.5, hx + 3.8 + wob, cy + 12.5, 1, hair, K.BRASS);
    }
  }
  if (plateHelm && hat === "nasal") ball(b, hx + (side ? 0.5 : 0), cy + 0.6, rx + 0.9, ry + 0.5, K.MAIL, { rough: 0.02 });
  if (hood) ball(b, hx + (side ? 0.8 : 0), cy + 0.5, rx + 1.3, ry + 0.9, L.hatR, { rough: 0.05 });
  if (coif) ball(b, hx + (side ? 0.5 : 0), cy + 0.2, rx + 0.7, ry + 0.5, L.hatR, {});
  // ---------- 2. skull / face
  if (!back) {
    const fxr = side ? 3.1 : rx - 0.35 + (fem ? 0.3 : 0), fyr = ry - 0.55; const fcx = side ? cx - 0.5 : cx, fcy = cy + 0.5;
    for (let y = Math.floor(fcy - fyr - 1); y <= Math.ceil(fcy + fyr + 1); y++) for (let x = Math.floor(fcx - fxr - 1); x <= Math.ceil(fcx + fxr + 1); x++) {
      const nx = (x - fcx) / fxr, ny = (y - fcy) / fyr; if (nx * nx + ny * ny > 1) continue; const hy = y - cy, dx = x - cx;
      let isHair = false; let hc: RL = hairR;
      if (!hideHair && !plateHelm || coif) {
        if (!side) {
          const ad = Math.abs(dx); let thr = -99;
          switch (style) { case 0: thr = -1.5 + (ad > 2.4 ? 1.3 : 0) + (h2(x, 4, 1) > 0.7 ? 0.7 : 0); break; case 1: thr = ad > 3.1 ? -0.3 : -99; break; case 2: thr = (ad < 0.6 ? -2.6 : -1.6) + (ad > 2.5 ? 1.4 : 0); break;
            case 3: thr = -2.7 + (ad > 2.7 ? 1.0 : 0); break; case 4: thr = -2.3 + (ad > 2.6 ? 1.0 : 0); break; case 5: thr = -2.0 + (ad > 2.7 ? 0.9 : 0); break;
            case 6: thr = -0.4 + (((dx + 9) | 0) % 3 === 0 ? 0.9 : ((dx + 9) | 0) % 3 === 1 ? 0.2 : -0.5) + (ad > 2.5 ? 0.8 : 0); break; case 7: thr = -1.4 + ((dx & 1) ? -0.6 : 0) + (ad > 2.6 ? 1.0 : 0); break; }
          if (coif) thr = -2.2 + (ad > 2.6 ? 1.4 : 0); if (hy < thr) isHair = true;
        } else {
          let h = false; switch (style) { case 1: h = dx > 2.2 && hy > -1.2; break; case 6: h = dx > -0.6 || (hy < -0.9 + (x & 1) * 0.8); break; case 7: h = dx > 0.1 || hy < -2.3 + ((x & 1) ? 0.7 : 0); break; default: h = dx > 0.3 + (hy < -1 ? -1 : 0) || hy < -1.9; }
          if (coif) h = dx > 0.3 || hy < -2; if (h) isHair = true;
        }
      }
      if (isHair) { hc = coif ? L.hatR : hair; b.set(x, y, lit(x, y, nx, ny, hc, 0.2)); continue; }
      let c = lit(x, y, nx, ny, skin);
      if (hood) { const cut = side ? hy < -1.4 || dx > 1.5 : hy < -1.6; if (cut) c = lit(x, y, nx, ny, L.hatR, 0); else c = mixC(c, SHADOW, 0.4); }
      if (plateHelm && hy < 1.2) c = mixC(c, SHADOW, hy < 0.2 ? 0.5 : 0.25);
      if (L.soot && !side && ((x + y * 3) % 5 === 0) && hy > 1.5 && Math.abs(dx) > 1.6) c = mixC(c, SHADOW, 0.35);
      b.set(x, y, c);
    }
    // features
    const ey = Math.round(cy + 1), ex = side ? [Math.round(cx - 2.2)] : [Math.round(cx - 2), Math.round(cx + 2)]; const ink = K.INK;
    for (const x of ex) {
      if (P.eyes === "closed") { b.set(x, ey + 1, ink); if (!side) b.set(x + (x < cx ? 1 : -1), ey + 1, mixC(ink, skin[1]!, 0.5)); }
      else if (P.eyes === "hurt") { b.set(x - 1, ey, ink); b.set(x + 1, ey, ink); b.set(x, ey + 1, ink); b.set(x - 1, ey + 2, ink); b.set(x + 1, ey + 2, ink); }
      else { b.set(x, ey, ink); b.set(x, ey + 1, ink); if (side) b.set(x + 1, ey, skin[3]!); else b.set(x + (x < cx ? 1 : -1), ey, mixC(skin[3]!, C("#ffffff"), 0.25)); if (hood) b.set(x, ey, C("#f8e8b0")); if (fem && !hood && side) b.set(x - 1, ey - 1, ink); }
      const bh = (hat === "kettle" || coif) ? L.hairR : hair;
      if (P.eyes === "angry" || P.eyes === "hurt") { b.set(x, ey - 1, bh[0]!); b.set(x + (x < cx ? 1 : -1) * (P.eyes === "angry" ? 1 : -1), ey - (P.eyes === "angry" ? 0 : 1) - 1, bh[0]!); }
      else if (!hood && !plateHelm && !(style === 6 && !side)) { b.set(x, ey - 2, bh[1]!); if (!bald || true) b.set(x + (x < cx ? -1 : 1), ey - 2, bh[1]!); }
    }
    if (side) { b.set(cx - 4, cy + 2, skin[3]!); b.set(cx - 3.5, cy + 3, skin[1]!); } else { b.set(cx, ey + 2, skin[1]!); b.set(cx + 1, ey + 2, mixC(skin[2]!, skin[1]!, 0.5)); }
    const my = ey + 3; const lip = fem ? K.LIP : skin[0]!; const mxo = side ? 2 : 0;
    if (P.mouth === 1) { b.hline(cx - 1 - (side ? 1.5 : 0), my, 3, ink); b.hline(cx - 1 - (side ? 1.5 : 0), my + 1, 3, C("#8a3040")); } else if (P.mouth === 2) { b.set(cx - mxo, my, ink); b.set(cx + 1 - mxo, my, ink); b.set(cx - mxo, my + 1, ink); } else { b.set(cx - mxo, my, lip); b.set(cx + 1 - mxo, my, lip); }
    if (!side && !hood && !plateHelm) { b.set(cx - 3, ey + 2, mixC(skin[2]!, K.BLUSH, 0.5)); b.set(cx + 3, ey + 2, mixC(skin[1]!, K.BLUSH, 0.4)); }
    // mask scarf (footpad): covers nose-down
    if (L.mask && !back) { const m = L.mask; for (let y = Math.round(cy + 2); y <= Math.round(cy + 4.4); y++) for (let x = Math.round(cx - (side ? 3.4 : 3.6)); x <= Math.round(cx + (side ? 1.2 : 3.6)); x++) { if (!b.has(x, y)) continue; if (Math.abs(x - cx) > 3.2 && y > cy + 3.5) continue; b.set(x, y, pick(m, 1 + (x < cx ? 0.9 : 0) + (y === Math.round(cy + 2) ? 0.5 : 0), x, y)); } }
  } else { // back of head
    if (!hideHair && !plateHelm) {
      if (bald) { ball(b, cx, cy + 0.2, rx - 0.2, ry - 0.3, skin, { rim: false }); ball(b, cx, cy + 1.7, rx + 0.2, ry - 1.9, hair, { clipTop: Math.round(cy + 0.8) }); }
      else if (style === 7) { for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2; ball(b, cx + Math.cos(a) * (rx - 0.3), cy - 0.8 + Math.sin(a) * (ry - 0.5), 2.1, 2.1, hair, { rough: 0.08, seed: i }); } ball(b, cx, cy - 0.6, rx + 0.2, ry, hair, { rough: 0.1, seed: 2 }); }
      else ball(b, hx, cy - 0.5, rx + (style === 6 ? 1.2 : style === 2 ? 0.7 : style === 0 ? 0.4 : 0.2), ry + (style === 6 ? 0.8 : 0.3), hair, { rough: style === 6 ? 0.2 : 0.04, seed: 3 });
      if (style === 4 || style === 3) b.hline(cx - 1, cy + 2, 3, hair[1]!);
    } else if (!hideHair && plateHelm) ball(b, cx, cy + 1.3, rx + 0.3, ry - 1.2, hair, { clipTop: Math.round(cy + 1) });
  }
  // ---------- 3. beard
  if (L.beard > 0 && !back && !plateHelm) {
    const bc = hair; const bx = side ? cx - 1.6 : cx; const by = cy + 3.2;
    if (L.beard === 1) { for (let y = Math.round(cy + 2); y <= Math.round(cy + 5); y++) for (let x = Math.round(cx - 3.5); x <= Math.round(cx + (side ? 1.5 : 3.5)); x++) { if (!b.has(x, y)) continue; const ang = (x - bx) / 3.4, dyy = (y - cy - 3.2) / 2.6; if (ang * ang + dyy * dyy > 1.2) continue; if ((x + y) % 2 === 0 && y >= Math.round(cy + 3) || (y > cy + 3.5 && (x * 3 + y) % 3 !== 0)) b.set(x, y, mixC(b.get(x, y), bc[1]!, 0.6)); } }
    else { ball(b, bx, by + 0.9, side ? 2.2 : 3.2, L.beard === 3 ? 2.6 : 2.3, bc, { rim: false, rough: 0.05, seed: 9 }); if (!side) { b.hline(cx - 2, cy + 3, 5, bc[2]!); b.set(cx - 1, cy + 4, K.INK); b.set(cx, cy + 4, mixC(K.INK, bc[1]!, 0.4)); b.set(cx + 1, cy + 4, K.INK); } else { b.set(cx - 3, cy + 3, bc[1]!); b.hline(cx - 3, cy + 4, 2, K.INK); }
      if (L.beard === 3) { if (!side) { capsule(b, bx, by + 1.5, bx + wob * 0.3, by + 8.3, 2.5, bc, { r1: 1.4, edge: false }); braid(b, bx - 1, by + 4, bx - 1 + wob * 0.2, by + 8.6, 0.6, bc, K.BRASS); braid(b, bx + 1, by + 4, bx + 1 + wob * 0.2, by + 8.6, 0.6, bc); } else capsule(b, bx - 0.4, by + 1.5, bx - 0.8 + wob * 0.4, by + 8.5, 2.1, bc, { r1: 1.0, edge: false }); } }
  }
  // ---------- 4. hair on top: bun / topknot, ponytail tie, fringe tuft
  if (!hideHair && !plateHelm && !(hat !== "none" && hat !== "circlet" && hat !== "headband" && hat !== "kerchief" && hat !== "flatcap")) {
    if (style === 4) { if (fem) ball(b, hx + (side ? 2.4 : 0), cy - ry - 0.5, 2.4, 1.9, hair, { rim: false }); else { ball(b, hx + (side ? 1.2 : 0), cy - ry - 1.6, 1.7, 1.9, hair, {}); b.set(hx + (side ? 1.2 : 0), cy - ry - 0.2, K.BRASS[3]!); } b.set(hx + (side ? 1.4 : -0.5), cy - ry - 1.4, hair[4 % hair.length]!); }
    if (style === 0 && !side) { b.set(cx + 1, cy - ry - 0.6, hair[3]!); b.set(cx - 2, cy - ry - 0.4, hair[3]!); }
    if (style === 6 && !side) { b.set(cx - 3, cy - 3, hair[0]!); b.set(cx + 3, cy - 3, hair[2]!); b.set(cx - 1, cy - ry - 0.6, hair[3]!); }
  }
  if (back && !hideHair) { // tails fall over the back of the body
    if (style === 2) ribbon(b, [cx, cy + 1], [cx + wob, cy + 12.5], (t) => 3.6 - t * 0.8, hair, { tex: (_x, _y, s) => Math.sin(s * 2) * 0.4 });
    if (style === 3) braid(b, cx, cy + 3, cx + wob * 0.6, cy + 14.5, 1, hair, K.BRASS);
    if (style === 5) { capsule(b, cx, cy - 1.2, cx + 1 + wob, cy + 8.5, 1.5, hair, { r1: 0.8, edge: false }); b.set(cx, cy - 1, K.BRASS[3]!); }
  }
  // ---------- 5. headwear
  const hatR = L.hatR; const brim = (w: number, yy: number, th: number, Rm: RL): void => { ball(b, hx + (side ? 0.3 : 0), yy, w, th, Rm, { rim: true }); };
  if (hat === "kettle") { const R = K.PLATE; ball(b, hx, cy - 1.0, rx + 0.9, ry - 0.3, R, { clipBottom: Math.round(cy - 0.5) }); brim(rx + 3.1, cy - 0.4, 1.35, R); ball(b, hx, cy - 4.8, 1.1, 1.3, K.BRASS, { rim: false }); b.set(hx - 1, cy - 2, R[4]!); b.set(hx + 2, cy - 2.4, R[4]!); if (L.plume) plume(b, hx, cy, view, wob, L.plume, side);
    for (let x = Math.round(hx - 3); x <= Math.round(hx + 3); x++) if (!back && b.has(x, Math.round(cy + 1))) b.set(x, Math.round(cy + 1), mixC(b.get(x, Math.round(cy + 1)), SHADOW, 0.3)); }
  if (hat === "nasal") { const R = K.PLATE; ball(b, hx, cy - 0.6, rx + 0.8, ry - 0.2, R, { clipBottom: Math.round(cy + 0.2) }); if (!back) { if (!side) { b.vline(cx, cy + 0, 5, R[3]!); b.vline(cx + 1, cy + 1, 3, R[1]!); } else { b.vline(cx - 4, cy + 0, 4, R[3]!); } } b.hline(Math.round(hx - rx - 0.6), Math.round(cy - 0.2), Math.round((rx + 0.6) * 2) + 1, R[0]!); b.set(hx - 1, cy - 3, R[4]!); b.set(hx, cy - 5, R[3]!); }
  if (hat === "coif") { b.hline(Math.round(hx - 3), Math.round(cy - 2.2), 7, hatR[3 % hatR.length]!); if (back || side) b.set(hx + (side ? 2 : 0), cy + 1, hatR[1]!); }
  if (hat === "flatcap") { ball(b, hx + (side ? 0.6 : 1.2), cy - 2.6, rx + 1.1, 2.0, hatR, { rim: true }); if (!back) b.hline(Math.round(hx - 3 - (side ? 1 : 0)), Math.round(cy - 1.1), 6, hatR[0]!); b.set(hx + 2, cy - 3.4, hatR[hatR.length - 1]!); }
  if (hat === "feather") { ball(b, hx, cy - 2.4, rx + 1.4, 2.7, hatR, { clipBottom: Math.round(cy - 1.5) }); ball(b, hx, cy - 3.6, rx - 0.6, 2.2, hatR, {}); b.hline(Math.round(hx - rx - 1), Math.round(cy - 1.5), Math.round(rx * 2 + 2), hatR[0]!); capsule(b, hx + A(-2.8), cy - 3.8, hx + A(-6), cy - 7.6 + wob * 0.3, 0.9, K.LINEN, { r1: 0.5, edge: false }); b.set(hx + A(-6), cy - 8, K.LINEN[3]!); }
  if (hat === "strawA" || hat === "strawB") { const S = K.STRAW; const wide = hat === "strawA"; ball(b, hx, cy - 1.7, rx + (wide ? 4.9 : 3.4), wide ? 1.9 : 1.6, S, { rim: true }); ball(b, hx, cy - (wide ? 3.3 : 4.2), rx - (wide ? 0.2 : -0.1), wide ? 2.2 : 3.0, S, { clipBottom: Math.round(cy - 1.8) }); b.hline(Math.round(hx - rx), Math.round(cy - 2.1), Math.round(rx * 2) + 1, hatR === K.STRAW ? K.BARK[2]! : hatR[1]!); for (let i = -2; i <= 2; i += 2) b.set(hx + i, cy - 3.4 - (wide ? 0 : 1), S[1]!); }
  if (hat === "felt") { ball(b, hx, cy - 1.8, rx + 0.9, ry - 1.2, hatR, { clipBottom: Math.round(cy - 0.9) }); b.hline(Math.round(hx - rx - 0.5), Math.round(cy - 1.0), Math.round(rx * 2 + 2), hatR[0]!); ball(b, hx + A(-3.4) + wob * 0.3, cy - 4.3, 1.5, 1.2, hatR, { rim: false }); b.set(hx + A(-1), cy - 4, hatR[hatR.length - 1]!); }
  if (hat === "kerchief") { ball(b, hx, cy - 1.3, rx + 0.5, ry - 0.9, hatR, { clipBottom: Math.round(cy - 0.9) }); b.hline(Math.round(hx - rx - 0.3), Math.round(cy - 0.9), Math.round(rx * 2 + 1), hatR[0]!); if (side || back) { ball(b, hx + (side ? 4 : 0), cy + (back ? 0.8 : 0), 1.7, 1.9, hatR, {}); b.set(hx + (side ? 5.2 : 1.5), cy + 2.6 + wob * 0.3, hatR[1]!); } else b.set(hx + 2, cy - 3.4, hatR[hatR.length - 1]!); }
  if (hat === "cook") { const Lm = K.LINEN; ball(b, hx, cy - 2.2, rx + 0.4, 1.5, Lm, { rim: true }); ball(b, hx, cy - 5.6, rx + 0.5, 3.1, Lm, { clipBottom: Math.round(cy - 2.6) }); b.hline(Math.round(hx - rx - 0.3), Math.round(cy - 2.0), Math.round(rx * 2 + 1), Lm[1]!); b.set(hx - 2, cy - 6.5, Lm[4 % Lm.length]!); }
  if (hat === "circlet") { const y0 = Math.round(cy - 2); const w2 = Math.round(rx + 0.3); for (let x = -w2; x <= w2; x++) b.set(hx + x, y0 + (Math.abs(x) > 2.6 ? 1 : 0), K.BRASS[Math.abs(x) < 1.5 ? 4 : 3]!); if (!back && !side) b.set(cx, y0, K.COBALT[2]!); }
  if (hat === "headband") { const y0 = Math.round(cy - 1.6); const w2 = Math.round(rx + 0.4); b.hline(Math.round(hx - w2), y0, w2 * 2 + 1, hatR[3 % hatR.length]!); b.hline(Math.round(hx - w2), y0 + 1, w2 * 2 + 1, hatR[1]!); if (back || side) { b.set(hx + (side ? 4 : 0), y0 + 1, hatR[2]!); b.set(hx + (side ? 5 : -1), y0 + 2.5 + wob * 0.2, hatR[1]!); b.set(hx + (side ? 5.6 : 1), y0 + 3.6 + wob * 0.4, hatR[0]!); } }
  if (hat === "mageHat") { const dye = hatR; ball(b, hx, cy - 1.8, rx + 3.2, 1.5, dye, { rim: true }); capsule(b, hx, cy - 2.2, hx + 0.8, cy - 7.5, rx - 0.6, dye, { r1: 2.0, edge: false }); capsule(b, hx + 0.8, cy - 7.5, hx + A(-2.6) + wob * 0.5, cy - 11.5, 2.0, dye, { r1: 0.5, edge: false }); b.hline(Math.round(hx - rx + 0.5), Math.round(cy - 2.4), Math.round(rx * 2 - 1), K.BRASS[3]!); }
  if (hood) {
    const R = L.hatR; ball(b, hx + (side ? 0.6 : 0), cy - 0.8, rx + 1.3, ry + 0.6, R, { rough: 0.05, clipBottom: Math.round(cy + 1.6) });
    if (!back) { ball(b, hx + (side ? 0.6 : 0), cy + 2.2, rx + 0.9, 2.5, R, { clipTop: Math.round(cy + 1.4) }); b.vline(hx + (side ? 1 : 0), cy - ry - 1, 2, R[3]!); // face opening: re-lay a lit face over the hood centre
      for (let y = Math.round(cy - 1); y <= Math.round(cy + 5); y++) for (let x = Math.round(cx - (side ? 3 : 2.6)); x <= Math.round(cx + (side ? 0.6 : 2.6)); x++) { const nx = (x - (side ? cx - 1 : cx)) / (side ? 2.8 : 2.8), ny = (y - cy - 1.6) / 3.4; if (nx * nx + ny * ny > 1) continue; if (y < cy - 0.5) b.set(x, y, mixC(R[1]!, SHADOW, 0.2)); } }
    else { b.hline(Math.round(hx - 2), Math.round(cy + 3), 5, R[0]!); b.vline(hx, cy - 4, 6, R[1]!); }
    if (!back) { // redraw eyes above the hood shadow so they stay legible
      const ey = Math.round(cy + 1); for (const x of side ? [Math.round(cx - 2.2)] : [Math.round(cx - 2), Math.round(cx + 2)]) { b.set(x, ey - 1, skin[2]!); b.set(x, ey, K.INK); b.set(x, ey + 1, K.INK); b.set(x + (side ? 1 : x < cx ? 1 : -1), ey, C("#f8e8b0")); } }
  }
}
function plume(b: Buf, hx: number, cy: number, view: View, wob: number, R: RL, side: boolean): void {
  if (view === "u") { ribbon(b, [hx, cy - 6], [hx + wob * 0.8, cy + 2], (t) => 1.6 - t * 0.3, R, { tex: (_x, _y, s) => Math.sin(s * 2.4) * 0.3 }); return; }
  ball(b, hx + (side ? 0.6 : 0), cy - 6.4, side ? 2.3 : 1.5, 1.7, R, { rim: true });
  capsule(b, hx + (side ? 1.5 : 1), cy - 5.8, hx + (side ? 5.4 : 3.8) + wob, cy - 3.6, 1.3, R, { r1: 0.5, edge: false }); void bayer;
}
