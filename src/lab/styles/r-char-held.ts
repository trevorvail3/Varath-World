/**
 * R characters: everything carried. Sword / dagger / spear / pickaxe / staff / bow (proper draw, string recoil, arrow in flight) / shield / quiver,
 * plus belt tools (hammer, tongs), the cook's ladle and the cutpurse's stolen purse. Every item hangs off a rig joint so it moves with the animation.
 */
import type { Buf, RL } from "./d-kit.ts";
import { ball, capsule, mixC } from "./d-kit.ts";
import type { Kit, Look, Pose, Proj, V3, View } from "./r-char-core.ts";
import { add, depthOf, mul, nrm, sub } from "./r-char-core.ts";
import { bowAimOf } from "./r-char-look.ts";

type Push = (d: number, f: () => void) => void;
const lerp3 = (a: V3, b: V3, t: number): V3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

export function paintHeld(b: Buf, push: Push, spec: { weapon: string; shield: boolean; role: string; accent: number }, L: Look, P: Pose, view: View, pr: Proj, K: Kit, hl: V3, hr: V3, anim: string): void {
  const wep = spec.weapon; const far = (x: number): boolean => view === "l" && x > 0; const dir = nrm(P.wdir); const h = pr(hr); const tipOf = (l: number): [number, number] => pr(add(hr, mul(dir, l)));
  const S = K.STEEL, W = K.WOOD, BR = K.BRASS, LE = K.LEATHER;
  // ---------- one-handed melee: sword / dagger / spear / pickaxe
  if (wep === "sword" || wep === "pickaxe" || L.spear) {
    const d = depthOf(view, hr) + 0.4; const dm = far(hr[0]) ? 0.3 : 0;
    push(d, () => {
      if (L.spear) {
        const bot = pr(add(hr, mul(dir, -9))), top = pr(add(hr, mul(dir, 21))), hd = pr(add(hr, mul(dir, 25.5))), nk = pr(add(hr, mul(dir, 20))); capsule(b, bot[0], bot[1], top[0], top[1], 1.0, W, { r1: 0.9, edge: false, bias: dm });
        capsule(b, nk[0], nk[1], hd[0], hd[1], 1.55, S, { r1: 0.25, hard: false, bias: 0.3 }); b.set(nk[0], nk[1] + 0.5, S[4]!); if (L.tabard) { b.set(nk[0] + 1, nk[1] + 1, L.tabard[2]!); b.set(nk[0] + 1, nk[1] + 2, L.tabard[1]!); b.set(nk[0] - 1, nk[1] + 1, L.tabard[3 % L.tabard.length]!); } return;
      }
      if (wep === "sword") {
        const dg = L.dagger; const bl = dg ? 8.5 : spec.role === "guard" ? 14 : 15.5; const g = pr(add(hr, mul(dir, 1.2))); const t = tipOf(bl); const cg = pr(add(hr, mul(dir, 1.6))); const pm = pr(add(hr, mul(dir, -2.2)));
        if (anim === "attack" && P.prev && !dg) { for (let i = 0; i <= 6; i++) { const q = i / 6; const hh = lerp3(P.prev.hr, hr, q); const dd = nrm(lerp3(nrm(P.prev.wdir), dir, q)); const tp = pr(add(hh, mul(dd, bl))), md = pr(add(hh, mul(dd, bl * 0.65))); if (q > 0.15) { b.set(tp[0], tp[1], q > 0.6 ? K.LINEN[3]! : mixC(K.LINEN[3]!, S[2]!, 0.5)); b.set(md[0], md[1], q > 0.5 ? S[4]! : S[3]!); } } }
        const ax = t[0] - g[0], ay = t[1] - g[1]; const L2 = Math.hypot(ax, ay) || 1; const px = -ay / L2, py = ax / L2; const wid = dg ? 1.3 : 1.65;
        capsule(b, g[0], g[1], t[0], t[1], wid, S, { r1: dg ? 0.7 : 0.9, hard: false, bias: 0.4 + dm }); b.line(g[0] - px * 0.6 + ax / L2 * 2, g[1] - py * 0.6 + ay / L2 * 2, t[0] - px * 0.2, t[1] - py * 0.2, S[4]!);
        const gw = dg ? 1.8 : 2.6; b.line(cg[0] - px * gw, cg[1] - py * gw, cg[0] + px * gw, cg[1] + py * gw, BR[3]!); b.set(cg[0] + px * gw, cg[1] + py * gw, BR[1]!); b.set(cg[0] - px * gw, cg[1] - py * gw, BR[4]!);
        capsule(b, h[0], h[1], pm[0], pm[1], 0.9, LE, { edge: false }); b.set(pm[0], pm[1], BR[3]!);
      } else { // pickaxe: long haft, curved steel head
        const t = tipOf(15), hd = tipOf(13.5), bk = tipOf(-4); capsule(b, bk[0], bk[1], t[0], t[1], 1.0, W, { r1: 0.9, edge: false });
        const ax = t[0] - h[0], ay = t[1] - h[1]; const L2 = Math.hypot(ax, ay) || 1; const px = -ay / L2, py = ax / L2; capsule(b, hd[0] - px * 5.2, hd[1] - py * 5.2, hd[0] + px * 5.2, hd[1] + py * 5.2, 1.2, S, { r1: 0.5 }); b.set(hd[0] - px * 5.7, hd[1] - py * 5.7 + 0.6, S[4]!); b.set(hd[0] + px * 5.4, hd[1] + py * 5.4 + 0.6, S[4]!); b.set(hd[0], hd[1], S[3]!); b.set(hd[0] - px * 3.4, hd[1] - py * 3.4, S[1]!);
      }
    });
  }
  // ---------- staff (mage): two-hand grip, glowing orb, sparks on attack
  if (wep === "staff" && !L.spear) {
    const d = depthOf(view, hr) + 0.4; const dm = far(hr[0]) ? 0.3 : 0;
    push(d, () => {
      const bot = pr(add(hr, mul(dir, -12))), top = pr(add(hr, mul(dir, 17))); capsule(b, bot[0], bot[1], top[0], top[1], 1.15, W, { r1: 1.0, edge: false, bias: dm }); const o = pr(add(hr, mul(dir, 19.8)));
      for (const [dx, dy] of [[-2, -1], [2, -1], [-2, 1], [2, 1], [-2, 2], [2, 2]] as [number, number][]) b.set(o[0] + dx, o[1] + dy + 1.2, W[3]!); b.set(o[0] - 1, top[1] + 1, BR[3]!);
      const glowT = [0.2, 0.7, 1.0, 1.3][P.orb] ?? 0.2; ball(b, o[0], o[1], 2.9, 2.9, K.ORB, { bias: glowT }); b.set(o[0] - 1, o[1] - 1, K.ORB[4]!);
      if (P.orb >= 2) for (const [dx, dy] of [[-4, -3], [4, -2], [0, -5], [3, 3], [-3, 3]] as [number, number][]) b.set(o[0] + dx, o[1] + dy, K.ORB[3]!);
      if (P.orb === 3) for (let i = 1; i <= 3; i++) b.set(o[0] + i * 2, o[1] - 1 + i, K.ORB[2]!);
    });
  }
  // ---------- bow
  if (wep === "bow") {
    const aim: V3 = P.bowAim ?? bowAimOf(view); const attack = anim === "attack"; const axis = nrm(P.bdir); const back = mul(aim, -1);
    const dBow = depthOf(view, hl) + 0.5;
    push(dBow, () => {
      const pts: V3[] = []; const N = 26; const pull = attack ? Math.max(0, P.draw) : 0;
      for (let i = 0; i <= N; i++) { const t = i / N; const curve = (1 - Math.sin(t * Math.PI)) * (2.7 + pull * 1.5); pts.push(add(add(hl, mul(axis, (t - 0.5) * 21)), mul(back, curve))); }
      const topT = pts[0]!, botT = pts[N]!; let strP: V3 = add(hl, mul(back, 2.3));
      if (attack) { if (P.draw >= 0) strP = lerp3(strP, hr, Math.min(1, P.draw)); else strP = add(strP, mul(aim, -P.draw * 2.4)); }
      for (let i = 0; i <= N; i++) { const [x, y] = pr(pts[i]!); const t = i / N; const thick = t > 0.18 && t < 0.82; const grip = t > 0.42 && t < 0.58;
        b.set(x, y, grip ? LE[3]! : t < 0.5 ? W[4]! : W[3]!); if (thick) b.set(x + 1, y, grip ? LE[1]! : W[1]!); if (thick && !grip) b.set(x - 1, y, t < 0.5 ? W[3]! : W[2]!); }
      const a0 = pr(topT), a1 = pr(strP), a2 = pr(botT); const sc = K.LINEN[3]!; b.line(a0[0], a0[1], a1[0], a1[1], sc); b.line(a1[0], a1[1], a2[0], a2[1], sc);
      if (attack && P.arrow) { const nock = strP; const head = add(hl, mul(aim, 2.8)); const n = pr(nock), hd = pr(head); b.line(n[0], n[1], hd[0], hd[1], W[4]!); b.set(hd[0], hd[1], S[4]!); const hd2 = pr(add(head, mul(aim, 1))); b.set(hd2[0], hd2[1], S[3]!); const f1 = pr(add(nock, mul(aim, 1.4))), f2 = pr(add(nock, mul(aim, 2.6))); b.set(f1[0], f1[1] - 1, K.LINEN[3]!); b.set(f1[0], f1[1] + 1, K.LINEN[3]!); b.set(f2[0], f2[1] - 1, K.LINEN[3]!); b.set(f2[0], f2[1] + 1, K.cloth[3]![2]!); }
      if (attack && P.draw < 0) { const s0 = pr(add(hl, mul(aim, 7))), s1 = pr(add(hl, mul(aim, 16))); b.line(s0[0], s0[1], s1[0], s1[1], W[4]!); b.set(s1[0], s1[1], S[4]!); const t0 = pr(add(hl, mul(aim, 2.5))); b.set(t0[0], t0[1], K.LINEN[3]!); b.set(s0[0] - (view === "l" ? -2 : 0), s0[1] + 1, K.LINEN[3]!); }
    });
    // quiver on the back (seen from behind, peeking over the shoulder from the front)
    push(view === "u" ? 9.5 : view === "d" ? -7 : -2, () => {
      const lo = pr([2.2, -13.5, -4.1]), hi = pr([-1.2, -27, -3.4]); capsule(b, lo[0], lo[1], hi[0], hi[1], 1.5, K.BARK, { r1: 1.7, edge: false }); const m = [(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2] as [number, number]; b.set(m[0] - 1, m[1], BR[3]!); b.set(m[0] + 1, m[1] + 1, BR[2]!);
      for (const [dx, dy, c] of [[-1, -1, K.LINEN[3]!], [0, -2, K.cloth[3]![2]!], [1, -1, K.LINEN[3]!]] as [number, number, number][]) { b.set(hi[0] + dx, hi[1] + dy - 1, c); b.set(hi[0] + dx, hi[1] + dy, W[3]!); }
    });
  }
  // ---------- shield (left arm, bobs with the walk)
  if (spec.shield) {
    const c = pr(hl); const dd = depthOf(view, hl) + 0.9;
    push(dd, () => {
      const field: RL = spec.role === "player" ? K.COBALT : spec.role === "guard" && L.tabard ? L.tabard : K.WOOD; const rx = view === "d" ? 5.2 : view === "u" ? 5 : 2.9, ry = 5.9; const cx = c[0], cy = c[1] + 1;
      if (view === "u") { ball(b, cx, cy, rx, ry, W, { hard: true }); b.hline(cx - 4, cy - 1, 8, W[0]!); b.hline(cx - 4, cy + 2, 8, W[0]!); b.vline(cx, cy - 4, 8, W[1]!); return; }
      ball(b, cx, cy, rx, ry, field, { hard: false, bias: 0.2 }); for (let a = 0; a < 6.3; a += 0.12) { const x = cx + Math.cos(a) * (rx - 0.2), y = cy + Math.sin(a) * (ry - 0.2); b.set(x, y, a > 2.4 && a < 5.0 ? S[3]! : S[1]!); }
      if (view === "d") { const ch = spec.role === "player" ? K.SAFF : K.LINEN; b.vline(cx, cy - 3, 6, ch[2]!); b.hline(cx - 2, cy - 0.5, 5, ch[2]!); b.set(cx - 1, cy - 1, ch[4 % ch.length]!); }
      else b.vline(cx, cy - 3, 6, (spec.role === "player" ? K.SAFF : K.LINEN)[2]!);
      ball(b, cx, cy, rx * 0.34, ry * 0.28, S, { rim: false }); b.set(cx - 0.5, cy - 1, S[4]!);
    });
  }
  // ---------- belt tools / carried props
  const hip = pr([5.2, -14.2 - L.dh, 0.5]); const dT = view === "u" ? 4 : view === "l" ? depthOf(view, [5, 0, 0]) + 0.5 : 4;
  if (L.tool === "hammer" && view !== "u") push(dT, () => { const x = hip[0] + (view === "l" ? 1 : 0), y = hip[1]; capsule(b, x, y, x + 0.4, y + 5.4, 0.8, W, { edge: false }); b.rect(x - 2, y + 4.5, 5, 2, S[2]!); b.set(x - 2, y + 4.5, S[4]!); b.set(x + 2, y + 6, S[0]!); });
  if (L.tool === "tongs" && view !== "u") push(dT, () => { const x = hip[0] + (view === "l" ? 1 : 0), y = hip[1]; b.line(x, y, x - 1, y + 7, S[3]!); b.line(x + 1, y, x + 1.5, y + 7, S[2]!); b.set(x - 1, y + 7, S[1]!); b.set(x + 2, y + 7, S[0]!); b.set(x, y - 0.5, W[3]!); b.set(x + 1, y - 0.5, W[2]!); });
  if (L.tool === "ladle") push(depthOf(view, hr) + 0.4, () => { const bot = pr(add(hr, mul(dir, -2))), top = pr(add(hr, mul(dir, 8.5))); capsule(b, bot[0], bot[1], top[0], top[1], 0.7, W, { edge: false }); ball(b, top[0], top[1] - 0.6, 1.9, 1.6, S, { rim: true }); b.set(top[0] - 1, top[1] - 1, S[4]!); });
  if (L.tool === "purse") push(depthOf(view, hr) + 0.4, () => { const o = pr(add(hr, [0, 2.8, 0.4])); b.line(h[0], h[1], o[0], o[1], LE[1]!); ball(b, o[0], o[1] + 1.6, 1.9, 2.0, LE, { rim: false }); b.set(o[0], o[1] - 0.2, BR[3]!); b.set(o[0] + 1, o[1] + 2.4, BR[4]!); });
  void sub; void anim;
}
