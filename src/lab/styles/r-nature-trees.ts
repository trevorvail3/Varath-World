/** R trees: nine real Varath species recognisable by silhouette, the pale dead tree and the Gallows Oak. */
import { Buf, ball, capsule, h2, mixC, pick, C, type RL } from "./d-kit.ts";
import type { Sprite } from "../kit.ts";
import type { RCfg } from "./r-cfg.ts";
import { sprite, clump, limb, mossPatch, mixR, clampN, natRamps } from "./r-nature-kit.ts";

interface Cl { x: number; y: number; rx: number; ry: number; sw?: number }
interface Spec { leaf: RL; back: Cl[]; front: Cl[]; trunk: [number, number, number, number, number, number][]; limbs?: [number, number, number, number, number, number][]; bark?: RL; moss?: boolean }

export function makeTrees(cfg: RCfg): { oak(v: number, f: number): Sprite; pine(v: number, f: number): Sprite; dead(v: number, f: number): Sprite; gallows(v: number, f: number): Sprite } {
  const P = natRamps(cfg.pal.R), mood = cfg.mood;
  const violet = mixR(P.slate, P.bloomRed, 0.32);
  const heart: RL = [mixC(P.leafWarm[0]!, P.bloomRed[0]!, 0.55), mixC(P.leafWarm[1]!, P.bloomRed[1]!, 0.55), mixC(P.leafWarm[2]!, P.bloomRed[2]!, 0.6), mixC(P.leafWarm[3]!, P.bloomGold[3]!, 0.3), mixC(P.leafWarm[4]!, P.bloomGold[4]!, 0.45)];
  const LEAF: Record<number, RL> = { 0: mixR(P.leaf, P.meadow, 0.45), 3: mixR(P.leaf, P.mossStone, 0.55), 4: mixR(P.forest, P.moss, 0.3), 5: mixR(P.forest, P.leaf, 0.22), 6: mixR(P.leaf, violet, 0.5), 7: heart };
  const pale = mixR(P.weathered, P.bone, 0.38);
  const dens = 0.45 + mood.lush * 0.45, cb = -(mood.canopy - 0.5) * 0.45, scl = 0.95 + mood.lush * 0.06;
  const SPEC: Record<number, Spec> = {
    0: { leaf: LEAF[0]!, trunk: [[24, 69, 24, 52, 4.2, 3.2], [24, 54, 22, 40, 3.2, 2.6]], limbs: [[23, 44, 14, 36, 2, 1.4], [25, 44, 35, 35, 2, 1.4]],
      back: [{ x: 14, y: 30, rx: 11, ry: 9 }, { x: 34, y: 28, rx: 11, ry: 9, sw: 1 }, { x: 24, y: 17, rx: 12, ry: 10 }],
      front: [{ x: 24, y: 30, rx: 14, ry: 11 }, { x: 11, y: 39, rx: 9, ry: 7, sw: 1 }, { x: 37, y: 39, rx: 9, ry: 7 }, { x: 24, y: 10, rx: 9, ry: 7, sw: 1 }, { x: 15, y: 20, rx: 9, ry: 8 }, { x: 33, y: 19, rx: 9, ry: 8, sw: 1 }] },
    3: { leaf: LEAF[3]!, trunk: [[22, 69, 25, 58, 5.2, 4.4], [25, 58, 21, 47, 4.4, 3.4]], limbs: [[22, 50, 8, 38, 2.6, 1.4], [24, 52, 41, 40, 2.6, 1.5], [21, 47, 3, 44, 1.6, 0.8]],
      back: [{ x: 11, y: 32, rx: 10, ry: 7 }, { x: 38, y: 31, rx: 10, ry: 7 }],
      front: [{ x: 24, y: 24, rx: 14, ry: 9, sw: 1 }, { x: 10, y: 38, rx: 9, ry: 6 }, { x: 38, y: 38, rx: 9, ry: 6, sw: 1 }, { x: 22, y: 36, rx: 10, ry: 7 }, { x: 33, y: 20, rx: 8, ry: 6 }, { x: 14, y: 22, rx: 8, ry: 6, sw: 1 }] },
    4: { leaf: LEAF[4]!, trunk: [[23, 69, 26, 56, 7, 5.6], [26, 56, 21, 42, 5.6, 4.2], [21, 42, 25, 30, 4.2, 3]], limbs: [[22, 40, 8, 28, 2.8, 1.8], [25, 36, 40, 26, 2.8, 1.8]], moss: true,
      back: [{ x: 8, y: 22, rx: 9, ry: 10 }, { x: 40, y: 22, rx: 9, ry: 10, sw: 1 }, { x: 24, y: 8, rx: 10, ry: 7 }],
      front: [{ x: 12, y: 32, rx: 11, ry: 8, sw: 1 }, { x: 37, y: 33, rx: 11, ry: 8 }, { x: 24, y: 24, rx: 10, ry: 9 }, { x: 14, y: 12, rx: 8, ry: 7 }, { x: 35, y: 13, rx: 8, ry: 7, sw: 1 }, { x: 24, y: 40, rx: 7, ry: 5 }] },
    5: { leaf: LEAF[5]!, trunk: [[24, 69, 24, 40, 3.6, 2.8]], limbs: [[24, 46, 16, 36, 1.5, 1], [24, 42, 33, 33, 1.5, 1]], bark: mixR(P.bark, P.stone, 0.25),
      back: [{ x: 17, y: 28, rx: 7, ry: 12 }, { x: 31, y: 24, rx: 7, ry: 12 }],
      front: [{ x: 24, y: 12, rx: 8, ry: 9, sw: 1 }, { x: 24, y: 25, rx: 11, ry: 11 }, { x: 24, y: 38, rx: 10, ry: 8, sw: 1 }, { x: 16, y: 33, rx: 6, ry: 7 }, { x: 33, y: 31, rx: 6, ry: 7 }] },
    6: { leaf: LEAF[6]!, trunk: [[24, 69, 26, 52, 3.4, 2.8], [26, 52, 23, 36, 2.8, 2.2]], limbs: [[23, 38, 12, 28, 1.6, 1], [24, 38, 36, 27, 1.6, 1]],
      back: [{ x: 14, y: 27, rx: 10, ry: 8 }, { x: 35, y: 26, rx: 10, ry: 8, sw: 1 }],
      front: [{ x: 24, y: 17, rx: 13, ry: 9, sw: 1 }, { x: 13, y: 28, rx: 9, ry: 7 }, { x: 36, y: 28, rx: 9, ry: 7, sw: 1 }, { x: 24, y: 28, rx: 9, ry: 7 }] },
    7: { leaf: LEAF[7]!, trunk: [[24, 69, 24, 50, 5.4, 4.6]], limbs: [[22, 52, 12, 42, 2.4, 1.6], [26, 52, 37, 42, 2.4, 1.6]],
      back: [{ x: 24, y: 28, rx: 15, ry: 14 }],
      front: [{ x: 14, y: 34, rx: 10, ry: 9 }, { x: 35, y: 34, rx: 10, ry: 9, sw: 1 }, { x: 24, y: 14, rx: 11, ry: 9, sw: 1 }, { x: 15, y: 22, rx: 9, ry: 8 }, { x: 33, y: 21, rx: 9, ry: 8, sw: 1 }, { x: 24, y: 28, rx: 10, ry: 8 }] },
  };
  const barkOf = (s: Spec): RL => s.bark ?? P.bark;

  function oak(v: number, f: number): Sprite {
    const sp = SPEC[v] ? v : (v === 1 || v === 2 || v === 8 ? 0 : 0); const S = SPEC[sp]!; const B = barkOf(S);
    return sprite(48, 72, (b) => {
      const gy = 68; b.shadow(26, gy + 1, sp === 4 ? 22 : 18, 4.5, 0.42);
      // roots first, then trunk, so the flare reads as one mass
      const tx = S.trunk[0]![0]; const rw = sp === 4 ? 6 : 3.4;
      for (const sx of [-1, 1]) limb(b, tx + sx * 3, gy - 5, tx + sx * (rw + 6), gy + 0.5, 2.2, 1.1, B, sp * 5 + (sx > 0 ? 1 : 0), sx > 0 ? -0.3 : 0.2);
      if (sp === 4) { limb(b, tx - 1, gy - 5, tx - 4, gy + 1, 2, 1, B, 99); }
      for (let i = 0; i < S.trunk.length; i++) { const t = S.trunk[i]!; limb(b, t[0], t[1], t[2], t[3], t[4], t[5], B, sp * 7 + i); }
      for (const l of S.limbs ?? []) limb(b, l[0], l[1], l[2], l[3], l[4], l[5], B, sp * 11 + 3);
      b.ao(tx - 9, gy - 1, 20, 4, 0.4);
      // species marks on the trunk
      if (sp === 4) { ball(b, 22, 54, 2.4, 3.4, [B[0]!, B[0]!, B[1]!, B[1]!, B[2]!], { rim: false, hard: true }); b.set(21, 51, B[4]!); b.set(22, 51, B[3]!); mossPatch(b, 15, 44, 8, 24, P.moss, 4, 0.42); mossPatch(b, 28, 60, 6, 8, P.moss, 6, 0.55); }
      else if (sp === 0 || sp === 7) { mossPatch(b, tx - 5, 60, 4, 8, P.moss, sp, 0.55); }
      else if (sp === 3) { ball(b, 24, 56, 1.5, 2.2, [B[0]!, B[0]!, B[1]!, B[1]!, B[1]!], { rim: false, hard: true }); mossPatch(b, 17, 58, 6, 10, P.moss, 3, 0.52); }
      const sc = scl;
      for (const c of S.back) clump(b, c.x, c.y, c.rx * sc, c.ry * sc, S.leaf, sp * 31 + c.x + c.y, { bias: -0.55 + cb, ...(c.sw ? { sw: c.sw } : {}), f, dens: dens * 0.7 });
      S.front.forEach((c, i) => clump(b, c.x, c.y, c.rx * sc, c.ry * sc, S.leaf, sp * 17 + i * 5 + 1, { bias: 0.05 + cb + (c.y < 18 ? 0.25 : 0), ...(c.sw ? { sw: c.sw } : {}), f, dens }));
      if (sp === 6) { // weeping curtains: hanging strands under the crown edge
        for (let i = 0; i < 12; i++) { const x = 6 + i * 3.5 + (i % 2); const top = i < 2 || i > 9 ? 31 : i < 4 || i > 7 ? 35 : 33; const len = 6 + Math.floor(h2(i, 3, 6) * 8) + (i % 3 === 0 ? 3 : 0); const sway = f && i % 2 ? 1 : 0;
          for (let j = 0; j < len; j++) { const xx = Math.round(x + sway * (j > len * 0.45 ? 1 : 0)); const t = 1 - j / len; const c = pick(S.leaf, clampN(1 + t * 2.2 + (i % 3 === 0 ? 0.7 : 0), 0, 3.6), xx, top + j); b.set(xx, top + j, c); if (j < len - 3 && i % 2 === 0) b.set(xx + 1, top + j, S.leaf[1]!); } b.set(Math.round(x), top + len, S.leaf[3]!); }
      }
      if (sp === 4) { for (const x of [10, 17, 31, 38]) { const len = 5 + Math.floor(h2(x, 2, 5) * 6); for (let j = 0; j < len; j++) b.set(x + (f && j > 3 ? 1 : 0), 40 + j + (x % 7), j % 3 === 2 ? P.moss[4]! : P.moss[2]!); } }
      if (sp === 7) { // falling leaves
        for (const [x, y] of [[8, 52], [40, 50], [16, 58], [33, 60], [43, 62]] as [number, number][]) { b.set(x + (f ? 1 : 0), y + (f ? 1 : 0), P.bloomRed[3]!); b.set(x + 1 + (f ? 1 : 0), y + (f ? 1 : 0), P.bloomGold[2]!); }
      }
      b.selout(S.leaf[0]!, 0.18, 0.5);
    });
  }

  function pine(v: number, f: number): Sprite {
    const stone = v === 2; const L: RL = stone ? mixR(P.forest, P.pine, 0.35) : mixR(P.pine, P.slate, 0.2);
    return sprite(24, 72, (b) => {
      const gy = 68; b.shadow(13, gy + 1, stone ? 12 : 9, 3.5, 0.4);
      limb(b, 12, stone ? 56 : 54, 12, gy, 2.6, 2.9, P.bark, 31); for (const sx of [-1, 1]) limb(b, 12 + sx * 2, gy - 3, 12 + sx * 5, gy + 0.5, 1.4, 0.8, P.bark, 32 + sx); b.ao(4, gy - 1, 17, 3, 0.4);
      if (stone) { // squat dense juniper: lumpy stacked mounds
        const mounds: [number, number, number, number, number][] = [[12, 55, 11, 9, 0], [12, 44, 10, 8, 1], [12, 34, 8, 7, 0], [12, 26, 5.5, 6, 1]];
        mounds.forEach(([x, y, rx, ry, sw], i) => clump(b, x + (sw ? f * (i < 2 ? 1 : 0) : 0), y, rx, ry, L, 200 + i, { bias: -0.15 + cb * 0.6, dens: dens * 0.9, f }));
        for (const [x, y] of [[6, 48], [18, 54], [8, 58]] as [number, number][]) { b.set(x, y, P.bloomBlue[2]!); b.set(x + 1, y, P.bloomBlue[1]!); } // juniper berries
      } else {
        const tiers: [number, number, number, number][] = [[50, 67, 3, 10.5], [42, 58, 2.5, 9.5], [33, 49, 2, 8.5], [25, 40, 2, 7.5], [17, 32, 1.5, 6.5], [9, 24, 1, 5], [1, 16, 0.4, 3.6]];
        tiers.forEach(([y0a, y1a, w0, w1a], i) => {
          // authored irregularity: every tier gets its own lean, left/right reach, vertical overlap and a drooping spur, seeded by variant
          const y0 = y0a + (i > 0 && i < 6 ? Math.round((h2(i, v, 41) - 0.5) * 2.4) : 0), y1 = y1a + (i < 6 ? Math.round(h2(i, v, 42) * 2) : 0), w1 = w1a * (0.82 + h2(i, v, 43) * 0.36);
          const asym = (h2(i, v, 21) - 0.5) * 4.2, lean = i === 0 ? 0 : Math.round((h2(i, v, 22) - 0.5) * 2.6);
          const sw = i >= 3 && f ? 1 : 0; const cx = 12 + lean + (i >= 5 ? sw : 0); const wob = i >= 3 && f ? 0.6 : 0;
          for (let y = y0; y <= y1; y++) {
            const t = (y - y0) / (y1 - y0); const last = y1 - y; const hw = w0 + (w1 - w0) * t; const jag = h2(y, i, v + 3); const e = hw + (jag > 0.55 ? 1 : 0) + (jag > 0.9 ? 1 : 0) - (last === 0 ? 1.5 : 0) + (last <= 1 ? 0.8 : 0) + wob * (jag > 0.5 ? 1 : 0);
            const eL = Math.max(1, e + asym * 0.5), eR = Math.max(1, e - asym * 0.5);
            for (let x = Math.floor(cx - eL); x <= Math.ceil(cx + eR); x++) {
              if (last === 0 && (x + i) % 3 === 0) continue; // scalloped needle fringe
              const nx = (x + 0.5 - cx) / ((x < cx ? eL : eR) + 0.5); let tone = nx < -0.4 ? 3.2 : nx < 0.1 ? 2.3 : nx < 0.5 ? 1.5 : 0.9;
              if ((y - y0) % 5 === 3 && nx > -0.35) tone -= 1.1; if ((y - y0) % 5 === 1 && nx < 0.2) tone += 0.8; if (last <= 1) tone = Math.min(tone, 0.5); if (y - y0 < 2 && i > 0) tone = Math.min(tone, 1);
              let c = pick(L, clampN(tone + cb, 0, 4), x, y, 0.2); if (x === Math.floor(cx - eL) && last > 1 && t > 0.05) c = L[4]!; b.set(x, y, c);
            }
          }
        });
        for (let i = 1; i < 6; i++) { // drooping boughs: a short lit spur with a dark tip under one side of a tier
          const [, yy1, , ww1] = tiers[i]!; const side = h2(i, v, 51) > 0.5 ? 1 : -1; const bx = 12 + side * Math.round(ww1 * 0.9 + 1), by = yy1 + 1; if (h2(i, v, 52) < 0.3) continue;
          for (let k = 0; k < 3; k++) { b.set(bx + side * k, by + (k > 0 ? 1 : 0), k === 0 ? L[3]! : L[2]!); b.set(bx + side * k, by + 2 + (k > 1 ? 1 : 0), L[0]!); } }
        for (let i = 0; i < 12; i++) { const x = 5 + Math.floor(h2(i, 4, 4) * 14), y = 8 + Math.floor(h2(4, i, 4) * 52); if (b.has(x, y) && b.has(x - 1, y) && b.has(x, y - 1)) { b.set(x, y, L[4]!); b.set(x + 1, y, L[3]!); b.set(x, y + 1, L[0]!); } }
      }
      b.selout(L[0]!, 0.15, 0.5);
    });
  }

  function dead(v: number, _f: number): Sprite {
    const W = pale; const lay = v === 8 ? 0 : 1 + (v % 3);
    return sprite(24, 72, (b) => {
      const gy = 68; b.shadow(13, gy + 1, 10, 3, 0.34); b.ao(3, gy - 1, 18, 4, 0.4); const cx = 12;
      type S6 = [number, number, number, number, number, number];
      const L: Record<number, S6[]> = {
        0: [[12, 68, 14, 52, 4.4, 3.4], [14, 52, 10, 38, 3.4, 2.4], [10, 38, 13, 22, 2.4, 1.4], [13, 22, 17, 10, 1.4, 0.6], [13, 22, 7, 8, 1.2, 0.5], [14, 52, 22, 42, 2, 0.9], [22, 42, 21, 32, 1.1, 0.5], [10, 40, 3, 31, 1.8, 0.8], [3, 31, 2, 22, 1, 0.5], [6, 35, 8, 27, 0.9, 0.4]],
        1: [[12, 68, 9, 54, 4.4, 3.2], [9, 54, 13, 40, 3.2, 2.2], [13, 40, 9, 26, 2.2, 1.2], [9, 26, 11, 6, 1.2, 0.5], [11, 44, 21, 38, 1.6, 0.8], [21, 38, 22, 28, 0.9, 0.5], [9, 48, 2, 44, 1.6, 0.7], [2, 44, 1, 34, 0.9, 0.4], [12, 36, 18, 24, 1, 0.5]],
        2: [[12, 68, 12, 58, 4.4, 3.6], [12, 58, 12, 44, 3.6, 3], [12, 44, 5, 30, 2.6, 1.6], [5, 30, 4, 14, 1.4, 0.6], [12, 44, 19, 28, 2.4, 1.2], [19, 28, 21, 12, 1.1, 0.5], [19, 28, 14, 18, 1, 0.5], [12, 50, 4, 52, 1.2, 0.6], [5, 24, 9, 17, 0.9, 0.4]],
        3: [[12, 68, 11, 50, 4.4, 3], [11, 50, 15, 36, 3, 2], [15, 36, 11, 24, 2, 1.2], [11, 24, 12, 4, 1.2, 0.5], [15, 40, 22, 30, 1.5, 0.7], [22, 30, 22, 20, 0.8, 0.4], [11, 44, 3, 38, 1.5, 0.7], [3, 38, 3, 28, 0.8, 0.4], [13, 30, 19, 22, 0.9, 0.4], [12, 14, 6, 8, 0.9, 0.4]],
      };
      for (const sx of [-1, 1]) limb(b, cx + sx * 2, gy - 5, cx + sx * 8, gy + 0.5, 2, 0.9, W, 41 + sx, sx > 0 ? -0.3 : 0.3);
      (L[lay] ?? L[0]!).forEach((s, i) => limb(b, s[0], s[1], s[2], s[3], s[4], s[5], W, 40 + lay * 9 + i));
      for (let y = 56; y < 63; y++) { b.set(cx - 1, y, W[0]!); } b.set(cx, 55, W[1]!); b.set(cx - 1, 55, W[0]!); // hollow slit low on the trunk
      if (lay === 2 || lay === 0) mossPatch(b, 6, 58, 7, 8, P.moss, 9, 0.62);
      b.selout(W[0]!, 0.2, 0.45);
    });
  }

  function gallows(_v: number, f: number): Sprite {
    const B = mixR(P.bark, P.weathered, 0.3), L = mixR(P.leafWarm, P.forest, 0.55);
    return sprite(48, 96, (b) => {
      const gy = 92; b.shadow(26, gy + 1, 22, 5, 0.46);
      for (const [sx, len] of [[-1, 9], [1, 11]] as [number, number][]) limb(b, 24 + sx * 4, gy - 8, 24 + sx * len, gy + 0.5, 3, 1.2, B, 61 + sx, sx > 0 ? -0.35 : 0.2);
      limb(b, 22, gy - 1, 24, 80, 7, 6, B, 62); limb(b, 24, 80, 20, 62, 6, 5, B, 63); limb(b, 20, 62, 22, 46, 5, 4.4, B, 64); limb(b, 22, 46, 24, 36, 4.4, 3.6, B, 65);
      limb(b, 23, 42, 34, 36, 3.8, 3.2, B, 66, 0.1); limb(b, 34, 36, 47, 38, 3.2, 2.2, B, 74, 0.1); limb(b, 42, 38, 46, 44, 1.2, 0.6, B, 75); limb(b, 23, 38, 6, 24, 3, 1.4, B, 67); limb(b, 24, 36, 38, 12, 2.6, 1.2, B, 68); limb(b, 8, 26, 3, 14, 1.4, 0.7, B, 69); limb(b, 7, 25, 14, 14, 1.1, 0.6, B, 70);
      limb(b, 36, 15, 31, 5, 1.2, 0.6, B, 71); limb(b, 38, 12, 45, 6, 1.1, 0.5, B, 72); limb(b, 38, 35, 44, 26, 1.3, 0.6, B, 73);
      b.ao(12, gy - 1, 26, 4, 0.45); ball(b, 22, 74, 2, 3.2, [B[0]!, B[0]!, B[0]!, B[1]!, B[1]!], { rim: false, hard: true }); mossPatch(b, 14, 66, 6, 24, P.moss, 12, 0.7);
      L.forEach((_c, i) => void i);
      const cl: [number, number, number, number, number][] = [[8, 22, 6, 5, 1], [14, 13, 6, 4.5, 0], [37, 9, 7, 5, 1], [44, 22, 4.5, 4, 0], [29, 5, 5.5, 4, 1], [5, 13, 4, 3.5, 0]];
      cl.forEach(([x, y, rx, ry, sw], i) => clump(b, x, y, rx, ry, L, 300 + i, { bias: -0.2 + (cfg.mood.canopy - 0.5) * -0.3, sw, f, dens: 0.5 }));
      // the rope: frayed hemp, hangs from the thick limb, sways one pixel at the free end
      const R2 = P.thatch; const rx0 = 35; for (let y = 38; y < 66; y++) { const sx = f && y > 46 ? 1 : 0; const x = rx0 + sx + (y > 54 ? (f ? 0 : 0) : 0); b.set(x, y, (y >> 1) % 2 ? R2[3]! : R2[2]!); b.set(x + 1, y, (y >> 1) % 2 ? R2[1]! : R2[0]!); }
      for (let y = 35; y < 40; y++) { b.set(rx0 - 1, y, R2[3]!); b.set(rx0 + 2, y, R2[1]!); } b.set(rx0 - 1, 40, R2[2]!); b.set(rx0 + 2, 40, R2[1]!); b.set(rx0 + 3, 36, R2[1]!);
      const ex = rx0 + (f ? 1 : 0); b.set(ex - 1, 66, R2[2]!); b.set(ex, 66, R2[3]!); b.set(ex + 1, 66, R2[1]!); b.set(ex - 2, 67 + (f ? 1 : 0), R2[1]!); b.set(ex + 2, 67, R2[1]!); b.set(ex, 67, R2[2]!); b.set(ex + 1, 68, R2[0]!); b.set(ex - 1, 68, R2[2]!);
      // crow on the limb
      const cx = 27, cy = 38; b.rect(cx, cy - 3, 4, 3, P.iron[1]!); b.set(cx, cy - 4, P.iron[2]!); b.set(cx + 1, cy - 4, P.iron[1]!); b.set(cx - 1, cy - 3, P.bone[3]!); b.set(cx + 4, cy - 2, P.iron[0]!); b.set(cx + 5, cy - 1, P.iron[0]!); b.set(cx + (f ? 1 : 0), cy - 1, P.iron[0]!);
      b.selout(B[0]!, 0.2, 0.5);
    });
  }
  return { oak, pine, dead, gallows };
}
void Buf; void capsule; void C;
