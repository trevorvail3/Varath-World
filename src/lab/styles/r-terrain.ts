/**
 * R terrain compositor. Each kind has a cached, seamless-ish base tile (soft grounds in r-terrain-soft, hard surfaces + water in r-terrain-hard);
 * this file composes neighbours onto a copy: higher-priority materials intrude with organic, tile-continuous edges (rounded corners, tapered
 * ends, crumb fringes, kerbs, shorelines), rock and walls cast contact shadow, and roads get wheel ruts that follow the lane.
 * Deterministic: output depends only on (cfg, kind, variant, neighbour kinds, frame, scene).
 */
import type { StyleDef, TerrainCtx, TerrainKindX } from "../types.ts";
import { Buf, bayer, h2, mixC, SHADOW, type RL } from "./d-kit.ts";
import { TV_N, TV_TONES, type RCfg } from "./r-cfg.ts";
import { paintCobble, paintFlag, paintPlanks, paintRock, paintWall, paintWater, WALL_FACE, WALL_INT, WALL_L, WALL_R } from "./r-terrain-hard.ts";
import { paintDirt, paintField, paintForest, paintGrass, paintMoss, paintSand } from "./r-terrain-soft.ts";
import { T, bumpOf, shapeOf, toneOf } from "./r-terrain-util.ts";

type Side = "n" | "s" | "w" | "e";
const SIDES: Side[] = ["n", "s", "w", "e"];
const KINDS: TerrainKindX[] = ["grass", "moss", "forest", "field", "dirt", "road", "sand", "water", "rock", "flag", "cobble", "planks", "wall"];
const KI: Record<string, number> = {}; KINDS.forEach((k, i) => (KI[k] = i));
/** Higher intrudes into lower. Walls never intrude (they paint their own cap + face). */
const PRIO: Record<TerrainKindX, number> = { grass: 0, moss: 1, forest: 2, field: 3, dirt: 4, road: 5, sand: 6, water: 7, rock: 8, flag: 9, cobble: 10, planks: 11, wall: 12 };
const PROF: Record<string, { base: number; amp: number; jit: number }> = {
  moss: { base: 3, amp: 2.4, jit: 1.2 }, forest: { base: 3.4, amp: 2.8, jit: 1.4 }, field: { base: 1.6, amp: 0.6, jit: 0.5 }, dirt: { base: 3, amp: 2.6, jit: 1.2 }, road: { base: 2.6, amp: 1.5, jit: 0.8 },
  sand: { base: 3, amp: 2.4, jit: 1.1 }, water: { base: 3.2, amp: 4.6, jit: 1.9 }, rock: { base: 3, amp: 2.2, jit: 1.5 }, flag: { base: 1.3, amp: 0.5, jit: 0.7 }, cobble: { base: 1.5, amp: 0.8, jit: 0.9 }, planks: { base: 1, amp: 0, jit: 0 },
};
const PRIN: number[] = KINDS.map((k) => PRIO[k]);
const HARD = new Set<string>(["flag", "cobble", "planks"]);
const SOFT = new Set<string>(["moss", "forest", "dirt", "road", "sand", "field"]);
const LAND = new Set<string>(["grass", "moss", "forest", "field", "dirt", "road", "sand"]);
const GREEN = new Set<string>(["grass", "moss", "forest"]);

const baseCache = new Map<string, Buf>();
function baseTile(cfg: RCfg, kind: TerrainKindX, v: number, f: number, flags: number): Buf {
  const key = `${cfg.id}|${kind}|${v}|${f}|${flags}`; let b = baseCache.get(key); if (b) return b; b = new Buf(T, T); const sh = shapeOf(v), tn = toneOf(v);
  switch (kind) {
    case "grass": paintGrass(b, cfg, sh, tn); break; case "moss": paintMoss(b, cfg, sh, tn); break; case "forest": paintForest(b, cfg, sh, tn); break; case "dirt": paintDirt(b, cfg, sh, tn); break;
    case "road": paintDirt(b, cfg, sh, tn, true); break; case "sand": paintSand(b, cfg, sh, tn); break; case "field": paintField(b, cfg, sh, tn); break; case "flag": paintFlag(b, cfg, sh, tn); break;
    case "cobble": paintCobble(b, cfg, sh, tn); break; case "planks": paintPlanks(b, cfg, sh, tn); break; case "rock": paintRock(b, cfg, sh, tn, flags === 1); break;
    case "wall": paintWall(b, cfg, sh, tn, flags); break; case "water": paintWater(b, cfg, sh, tn, f); break;
  }
  baseCache.set(key, b); return b;
}

const SIN = Math.sin, PI = Math.PI;
/** Depth of an intruding band at edge coordinate u. Equal to `base` at both ends so neighbouring tiles always meet cleanly. */
function depth(u: number, k: string, v: number, si: number): number {
  const P = PROF[k]!; const taper = Math.pow(SIN((PI * (u + 0.5)) / T), 0.6); const p1 = v * 1.7 + si * 2.1 + KI[k]! * 0.9, p2 = v * 2.9 + si * 0.7 + KI[k]!;
  const n = 0.55 * SIN((u / T) * PI * 4 + p1) + 0.45 * SIN((u / T) * PI * 6 + p2); const j = (h2(Math.floor(u / 2), si + KI[k]!, v) - 0.5) * P.jit! * 2 * taper;
  return Math.max(0.4, P.base! + (P.amp! * n + j) * taper);
}

// scratch arrays reused across calls (compose is synchronous)
const DD: Float32Array[] = [new Float32Array(T), new Float32Array(T), new Float32Array(T), new Float32Array(T)];
const mk8 = new Int8Array(T * T), md = new Float32Array(T * T), ms = new Int8Array(T * T), ok8 = new Int8Array(T * T), od = new Float32Array(T * T), os = new Int8Array(T * T);
const intrudes = (k: TerrainKindX, host: TerrainKindX, side: Side): boolean => k !== host && k !== "wall" && host !== "wall" && PRIO[k] > PRIO[host] && !(k === "rock" && side === "n");

interface SM { ins: Float32Array; outd: Float32Array; dd: Float32Array }
const smCache = new Map<number, SM>(), cmCache = new Map<number, SM>();
/** Per-(intruder, host variant, side) band: inside-depth and outside-distance per pixel, cached (pure function of its key). */
function sideMask(k: string, ki: number, v: number, si: number): SM {
  const key = (ki * 64 + v) * 4 + si; let m = smCache.get(key); if (m) return m;
  m = { ins: new Float32Array(T * T), outd: new Float32Array(T * T).fill(99), dd: new Float32Array(T) };
  for (let u = 0; u < T; u++) {
    const d = depth(u, k, v, si); m.dd[u] = d; const reach = Math.ceil(d + 3.4);
    for (let e = 0; e < reach && e < T; e++) { const [x, y] = si === 0 ? [u, e] : si === 1 ? [u, T - 1 - e] : si === 2 ? [e, u] : [T - 1 - e, u]; const i = y * T + x; if (e < d) m.ins[i] = d - e; else m.outd[i] = e - d; }
  }
  smCache.set(key, m); return m;
}
function cornerMask(ki: number, key: string, cx: number, cy: number, si: number): SM {
  const ck = (ki * 8 + (key === "nw" ? 0 : key === "ne" ? 1 : key === "sw" ? 2 : 3)) * 4 + si; let m = cmCache.get(ck); if (m) return m;
  m = { ins: new Float32Array(T * T), outd: new Float32Array(T * T).fill(99), dd: new Float32Array(T) }; const R0 = PROF[KINDS[ki]!]!.base + 0.5;
  for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) { const d = R0 - Math.sqrt((x - cx) * (x - cx) + (y - cy) * (y - cy)); if (d > 0) m.ins[y * T + x] = d; else if (d > -3) m.outd[y * T + x] = -d; }
  cmCache.set(ck, m); return m;
}

function putIn(i: number, k: number, d: number, si: number): void { const cur = mk8[i]!; if (cur < 0 || PRIN[k]! > PRIN[cur]!) { mk8[i] = k; md[i] = d; ms[i] = si; } else if (cur === k && d > md[i]!) { md[i] = d; ms[i] = si; } }
function putOut(i: number, k: number, d: number, si: number): void { const cur = ok8[i]!; if (cur < 0 || PRIN[k]! > PRIN[cur]! || (cur === k && d < od[i]!)) { ok8[i] = k; od[i] = d; os[i] = si; } }
const CORNERS: ["nw" | "ne" | "sw" | "se", number, number, Side, Side, number][] = [["nw", -0.5, -0.5, "n", "w", 0], ["ne", T - 0.5, -0.5, "n", "e", 3], ["sw", -0.5, T - 0.5, "s", "w", 2], ["se", T - 0.5, T - 0.5, "s", "e", 1]];
function shade(out: Buf, x: number, y: number, a: number, col = SHADOW): void { if (bayer(x, y) < a) out.blend(x, y, col, 0.5); }

export function makeTerrain(cfg: RCfg): StyleDef["terrain"] {
  const P = cfg.pal.R as Record<string, RL>;
  /** Canonical-output cache: many (neighbour-signature) keys from the engine paint identical pixels (a diagonal neighbour that cannot intrude changes nothing), so key by what the output really depends on and hand back the same canvas. Cuts canvas creation (the dominant cost) without changing a pixel. */
  const outCache = new Map<string, HTMLCanvasElement>();
  return (kind, v, ctx) => {
    const nb = ctx.nbx; const f = ctx.frame & 3; const water = kind === "water";
    const rel = (k: TerrainKindX): string => (k === kind ? "=" : k);
    const dg = (k: TerrainKindX): string => (k === kind || k === "wall" ? "=" : water ? (LAND.has(k) || k === "rock" ? k : "=") : PRIO[k] > PRIO[kind] ? k : "=");
    const VN = TV_N * TV_TONES; const wet = (k: TerrainKindX): boolean => k === "water"; const shoreTile = water ? (LAND.has(nb.n) || LAND.has(nb.s) || LAND.has(nb.e) || LAND.has(nb.w)) : (wet(nb.n) || wet(nb.s) || wet(nb.e) || wet(nb.w));
    const vv = shoreTile ? v : v % VN;
    const key = `${kind}|${vv}|${water ? f : 0}|${ctx.scene === "interiors" ? 1 : 0}|${rel(nb.n)}${rel(nb.s)}${rel(nb.e)}${rel(nb.w)}|${dg(nb.ne)}${dg(nb.nw)}${dg(nb.se)}${dg(nb.sw)}`;
    let hit = outCache.get(key); if (!hit) { hit = compose(kind, v, ctx); outCache.set(key, hit); } return hit;
  };
  function compose(kind: TerrainKindX, v: number, ctx: TerrainCtx): HTMLCanvasElement {
    const nb = ctx.nbx; const f = ctx.frame & 3; const interior = ctx.scene === "interiors";
    const ex = Math.floor(v / (TV_N * TV_TONES)); v = v % (TV_N * TV_TONES); const hx = ex & 7, hy = ex >> 3;
    let flags = 0;
    if (kind === "rock") flags = nb.s !== "rock" ? 1 : 0;
    if (kind === "wall") flags = (nb.s !== "wall" ? WALL_FACE : 0) | (interior ? WALL_INT : 0) | (nb.w !== "wall" ? WALL_L : 0) | (nb.e !== "wall" ? WALL_R : 0);
    const own = baseTile(cfg, kind, v, kind === "water" ? f : 0, flags);
    if (kind === "wall") return own.toCanvas();
    const out = new Buf(T, T); out.d.set(own.d); const shape = shapeOf(v);

    // ---- road: wheel ruts follow the lane (positions fixed so tiles continue each other) ----
    if (kind === "road") {
      const D = P.dirt!; const horiz = nb.w === "road" || nb.e === "road", vert = nb.n === "road" || nb.s === "road";
      const rut = (a: number, b: number, dir: number): void => {
        for (let i = 0; i < T; i++) {
          if (h2(i, a * 7 + dir, shape) < 0.07) continue; const wob = dir === 0 ? (i > 8 + shape && i < 16 + shape ? 1 : 0) : 0; const [x, y] = dir === 0 ? [i, a + wob] : [a + wob, i];
          const [x1, y1] = dir === 0 ? [x, y + 1] : [x + 1, y]; const [x2, y2] = dir === 0 ? [x, y + 2] : [x + 2, y]; out.set(x, y, D[1]!); out.set(x1, y1, D[2]!); out.set(x2, y2, D[4]!); void b;
        }
      };
      if (horiz) { rut(6, 0, 0); rut(15, 0, 0); } if (vert && !horiz) { rut(6, 0, 1); rut(15, 0, 1); }
      if (vert && horiz) { /* junction: ruts fade into a trampled pad */ for (let i = 0; i < 6; i++) out.set(8 + Math.floor(h2(i, shape, 3) * 8), 8 + Math.floor(h2(shape, i, 4) * 8), D[2]!); }
    }
    // ---- fields keep a tidy rectangular edge, so skip noisy extras ----

    // ---- intrusion masks ----
    mk8.fill(-1); md.fill(0); ms.fill(0); ok8.fill(-1); od.fill(99); os.fill(0);
    const dd = DD;
    let any = false; const sideKind: (number | -1)[] = [-1, -1, -1, -1];
    for (let si = 0; si < 4; si++) {
      const side = SIDES[si]!; const k = nb[side]; if (!intrudes(k, kind, side)) continue; any = true; const ki = KI[k]!; sideKind[si] = ki; const sm = sideMask(k, ki, v, si); dd[si]!.set(sm.dd);
      const bp = k === "water" ? bumpOf(si < 2 ? hx : hy) : null; // a bank headland pokes into the water here: no water over it on this side
      for (let i = 0; i < T * T; i++) { if (bp) { const u = si < 2 ? i % T : (i / T) | 0; if (Math.abs(u - bp.u0) <= bp.hw + 1) continue; } const d = sm.ins[i]!; if (d > 0) putIn(i, ki, d, si); else if (sm.outd[i]! < 3.4) putOut(i, ki, sm.outd[i]!, si); }
    }
    // rounded convex corners where two perpendicular bands of the same intruder meet
    const RR = 2.8;
    for (const [a, c] of [[0, 2], [0, 3], [1, 2], [1, 3]] as const) {
      if (sideKind[a]! < 0 || sideKind[a] !== sideKind[c]) continue;
      for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) {
        const ea = a === 0 ? y : T - 1 - y, ec = c === 2 ? x : T - 1 - x; const ua = x, uc = y; const m1 = ea - dd[a]![ua]!, m2 = ec - dd[c]![uc]!;
        if (m1 > 0 && m2 > 0 && m1 < RR && m2 < RR && (RR - m1) * (RR - m1) + (RR - m2) * (RR - m2) > RR * RR) { const i = y * T + x; if (mk8[i]! < 0) { putIn(i, sideKind[a]!, 0.5, a); ok8[i] = -1; } }
      }
    }
    // diagonal-only neighbours: a rounded blob in the corner (radius equals the band's base depth so it meets the next tile's band)
    for (const [key, cx, cy, s1, s2, si] of CORNERS) {
      const k = nb[key]; if (k === kind || PRIO[k] <= PRIO[kind] || k === "wall") continue; if (k === "rock" && (key === "nw" || key === "ne")) continue; if (nb[s1] === k && nb[s2] === k) continue;
      any = true; const ki = KI[k]!; const cm = cornerMask(ki, key, cx, cy, si);
      for (let i = 0; i < T * T; i++) { const d = cm.ins[i]!; if (d > 0) putIn(i, ki, d, si); else if (cm.outd[i]! < 3) putOut(i, ki, cm.outd[i]!, si); }
    }

    // ---- composite ----
    if (any) {
      const srcCache: Buf[] = [];
      const src = (ki: number, si: number): Buf => {
        const k = KINDS[ki]!; const key = ki * 4 + si; let s = srcCache[key]; if (s) return s;
        let fl = 0; if (k === "rock") fl = ((si === 2 && nb.sw !== "rock") || (si === 3 && nb.se !== "rock")) ? 1 : 0;
        s = baseTile(cfg, k, v, k === "water" ? f : 0, fl); srcCache[key] = s; return s;
      };
      for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) {
        const i = y * T + x; const ki = mk8[i]!;
        if (ki >= 0) {
          const k = KINDS[ki]!; const si = ms[i]!; const d = md[i]!; let c = src(ki, si).d[i]!;
          c = lipColor(cfg, k, si, d, x, y, c, f, kind);
          out.d[i] = c;
        } else {
          const oi = ok8[i]!; if (oi < 0) continue; const k = KINDS[oi]!; const d = od[i]!; const si = os[i]!;
          if (SOFT.has(k) && d < 3.2) { if (bayer(x, y) < (1 - d / 3.2) * 0.5) out.d[i] = src(oi, si).d[i]!; }
          else if (k === "water") bank(cfg, out, kind, x, y, d, si, i, f);
          else if (HARD.has(k) && d < 2.4) { if (si === 0 || si === 2 || si === 5 || si === 4) shade(out, x, y, (1 - d / 2.4) * 0.8, SHADOW); }
          else if (k === "rock" && d < 3.4) { if (si === 2 || si === 4) shade(out, x, y, (1 - d / 3.4) * 0.9, SHADOW); }
        }
      }
    }
    // ---- non-intruding neighbours: wall / cliff foot contact shadow, talus ----
    contact(cfg, out, kind, nb, shape, interior, v, f);
    // ---- overgrowth: grass blades hang over harder lower-priority edges ----
    if (PRIO[kind] > 1) for (let si = 0; si < 4; si++) {
      const side = SIDES[si]!; const k = nb[side]; if (!GREEN.has(k) || PRIO[k] >= PRIO[kind] || (kind === "water")) continue; const G = k === "forest" ? P.forest! : P.grass!;
      for (let u = 1; u < T - 1; u++) { const hh = h2(u, si + 11, v); if (hh > 0.3) continue; const len = hh < 0.1 ? 2 : 1; for (let d = 0; d < len; d++) { const [x, y] = si === 0 ? [u, d] : si === 1 ? [u, T - 1 - d] : si === 2 ? [d, u] : [T - 1 - d, u]; out.set(x, y, d === 0 ? G[2]! : G[3]!); } }
    }
    if (kind === "water") shore(cfg, out, nb, shape, f, hx, hy);
    else if (LAND.has(kind)) for (let si = 0; si < 4; si++) if (sideKind[si] === KI.water) shoreDress(cfg, out, si, dd[si]!, v, kind, bumpOf(si < 2 ? hx : hy));
    return out.toCanvas();
  }
}

function lipColor(cfg: RCfg, k: TerrainKindX, si: number, d: number, x: number, y: number, c: number, f: number, host: TerrainKindX): number {
  const P = cfg.pal.R as Record<string, RL>;
  if (k === "flag" || k === "cobble" || k === "planks") {
    const R: RL = k === "flag" ? P.stone! : k === "cobble" ? P.cobble! : P.wood!;
    // boundary of a raised surface: sides facing the light get a bright rim, the others a dark face line
    const litSide = si === 1 || si === 3; if (d < 1.15) return litSide ? R[4]! : R[0]!; if (d < 2 && !litSide && k !== "planks") return R[1]!; return c;
  }
  if (k === "rock") {
    const R = P.hillrock!; if (si === 1 || si === 3 || si === 4 || si === 5) { return d < 1.15 ? R[4]! : d < 2.1 && bayer(x, y) < 0.5 ? R[3]! : c; } return d < 1.15 ? R[0]! : c;
  }
  if (k === "water") {
    const W = P.water!; const shw = mixC(W[2]!, W[3]!, 0.55); if (host === "water") return c;
    if (d < 1.1) { const ph = (f * PI) / 2; return h2(x + (f >> 1), y, 3) < 0.3 + 0.2 * SIN(ph + x * 0.5) ? W[3]! : shw; } if (d < 2.2) return shw; if (d < 3.2 && bayer(x, y) < 0.4) return shw; return c;
  }
  if (k === "dirt" || k === "road" || k === "field") { const D = P.dirt!; if (d < 1.05 && (si === 0 || si === 2)) return bayer(x, y) < 0.55 ? D[1]! : c; if (d < 1.05) return bayer(x, y) < 0.4 ? D[4]! : c; return c; }
  if (k === "sand") { const S = P.sand!; if (d < 1.05 && (si === 1 || si === 3)) return S[4]!; return c; }
  if (k === "moss" || k === "forest") { const R = k === "moss" ? P.moss! : P.forest!; if (d < 1.05 && (si === 0 || si === 2)) return bayer(x, y) < 0.5 ? R[1]! : c; if (d < 1.05) return bayer(x, y) < 0.4 ? R[4]! : c; return c; }
  return c;
}

/** Land beside water: dark bank face, wet sand, and a fringe of crumbs. */
function bank(cfg: RCfg, out: Buf, host: TerrainKindX, x: number, y: number, d: number, si: number, i: number, f: number): void {
  void f; const P = cfg.pal.R as Record<string, RL>;
  if (host === "sand") { if (d < 1.4) out.d[i] = P.sand![1]!; else if (d < 2.6 && bayer(x, y) < 0.6) out.d[i] = P.sand![2]!; return; }
  if (host === "grass" || host === "moss" || host === "forest" || host === "field" || host === "dirt" || host === "road") {
    if (d < 1.3) out.d[i] = si === 0 || si === 2 ? P.dirt![2]! : P.dirt![1]!; else if (d < 2.3 && bayer(x, y) < 0.5) out.d[i] = P.dirt![2]!; else if (d < 3.1 && si === 1 && bayer(x, y) < 0.3) out.d[i] = P.dirt![1]!;
  }
}

/** Contact shadow and rubble from tall neighbours that paint themselves (walls, rock cliffs). */
function contact(cfg: RCfg, out: Buf, kind: TerrainKindX, nb: TerrainCtx["nbx"], shape: number, interior: boolean, v: number, f: number): void {
  const P = cfg.pal.R as Record<string, RL>; void f;
  if (kind === "water" || kind === "wall") return;
  if (nb.n === "wall") { const h = interior ? 5 : 3; for (let y = 0; y < h; y++) for (let x = 0; x < T; x++) shade(out, x, y, (1 - y / h) * (interior ? 1.1 : 0.95)); }
  if (nb.w === "wall") for (let x = 0; x < 3; x++) for (let y = 0; y < T; y++) shade(out, x, y, (1 - x / 3) * 0.8);
  if (nb.n === "rock" && PRIO[kind] < PRIO.rock) {
    const H = P.hillrock!; for (let x = 0; x < T; x++) { out.blend(x, 0, SHADOW, 0.5); if (bayer(x, 1) < 0.7) out.blend(x, 1, SHADOW, 0.4); if (bayer(x, 2) < 0.35) out.blend(x, 2, SHADOW, 0.3); }
    // talus: a few fallen stones at the cliff foot
    const n = 1 + (shape % 2); for (let i = 0; i < n; i++) { const x = 2 + Math.floor(h2(i, shape, v) * 19), y = 1 + Math.floor(h2(shape, i, v + 1) * 4); out.set(x, y, H[3]!); out.set(x + 1, y, H[2]!); out.set(x, y + 1, H[1]!); out.set(x + 1, y + 1, SHADOW); }
  }
}

/** Shallows, foam and bank reflections inside a water tile (animated on the 4-frame loop). */
function shore(cfg: RCfg, out: Buf, nb: TerrainCtx["nbx"], shape: number, f: number, hx: number, hy: number): void {
  const W = cfg.pal.R.water!, ph = (f * PI) / 2; const sh = mixC(W[2]!, W[3]!, 0.55); const land = (k: TerrainKindX): boolean => LAND.has(k);
  const band = (e: number, u: number, a: number, x: number, y: number): void => {
    const th = 0.2 + 1.0 * (0.5 + 0.5 * SIN(ph + u * 0.7 + a * 2)); // lapping foam edge, loops over 4 frames
    if (e < th && h2(u, a, 5) < 0.5) out.set(x, y, W[3]!); else if (e < 2) out.set(x, y, sh); else if (e < 3.2 && bayer(x, y) < 0.4) out.set(x, y, sh);
  };
  for (let u = 0; u < T; u++) {
    const taper = 1;
    if (land(nb.s)) for (let e = 0; e < 5; e++) band(e + 0, u, 1, u, T - 1 - e);
    if (land(nb.w)) for (let e = 0; e < 5; e++) band(e, u, 2, e, u);
    if (land(nb.e)) for (let e = 0; e < 5; e++) band(e, u, 3, T - 1 - e, u);
    void taper;
    if (land(nb.n)) for (let e = 0; e < 5; e++) { // north bank: shallows plus its dark reflection wobbling below
      band(e, u, 0, u, e);
    }
  }
  if (land(nb.n) || nb.n === "rock" || nb.n === "wall") for (let y = 5; y < 12; y++) for (let x = 0; x < T; x++) { const wob = Math.round(SIN(y * 1.3 + ph + x * 0.2)); if (bayer(x + wob, y) < (1 - (y - 5) / 7) * 0.5) out.set(x, y, W[1]!); }
  if (nb.n === "rock" || nb.n === "wall") for (let x = 0; x < T; x++) { out.set(x, 0, bayer(x, 0) < 0.5 + 0.2 * SIN(ph + x) ? W[5]! : W[3]!); out.set(x, 1, W[3]!); }
  // corner shallows
  for (const [key, cx, cy] of [["nw", 0, 0], ["ne", T - 1, 0], ["sw", 0, T - 1], ["se", T - 1, T - 1]] as const) {
    const k = nb[key]; if (!land(k)) continue; const s1 = key[0] === "n" ? "n" : "s", s2 = key[1] === "w" ? "w" : "e"; if (land(nb[s1 as "n"]) || land(nb[s2 as "w"])) continue;
    for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) { const d = Math.sqrt((x - cx) * (x - cx) + (y - cy) * (y - cy)); if (d < 4.6) out.set(x, y, d < 1.8 + 0.8 * (0.5 + 0.5 * SIN(ph + shape)) ? W[5]! : d < 3 ? W[4]! : W[3]!); }
  }
  // bank headlands: where the land across an edge has a shared-hash spit, the bank pokes into this water tile (the land tile suppresses its own water there), breaking the ruled outline
  const D = cfg.pal.R.dirt!, Mo = cfg.pal.R.moss!, Hh = cfg.pal.R.hillrock!, Wd = cfg.pal.R.wood!;
  const sides: [boolean, number, number][] = [[land(nb.n), 0, hx], [land(nb.s), 1, hx], [land(nb.w), 2, hy], [land(nb.e), 3, hy]];
  for (const [on, si, hh] of sides) {
    const bp = on ? bumpOf(hh) : null; if (!bp) continue; const pos = (u: number, e: number): [number, number] => (si === 0 ? [u, e] : si === 1 ? [u, T - 1 - e] : si === 2 ? [e, u] : [T - 1 - e, u]);
    for (let u = bp.u0 - bp.hw; u <= bp.u0 + bp.hw; u++) { const dx = (u - bp.u0) / (bp.hw + 0.5); const lim = bp.ht * Math.sqrt(Math.max(0, 1 - dx * dx)) + 0.6;
      for (let e = 0; e < lim; e++) { const [x, y] = pos(u, e); const rim = e >= lim - 1; out.set(x, y, rim ? D[1]! : (u + e) % 4 === 0 ? D[3]! : (si === 0 || si === 2) && e < 1 ? D[3]! : D[2]!); }
      const [wx, wy] = pos(u, Math.ceil(lim)); if (dx > -0.4) out.blend(wx, wy, SHADOW, 0.4); }
    const [cx, cy] = pos(bp.u0, Math.max(0, bp.ht - 1));
    if (bp.kind === 0 && si !== 0) { for (let k = -1; k <= 1; k++) { const len = 4 + ((k + 2 + hh) % 3); for (let j = 0; j < len; j++) out.set(cx + k * 2, cy - 1 - j, j > len - 3 ? Mo[4]! : j > 1 ? Mo[3]! : Mo[2]!); if (k !== 0) { out.set(cx + k * 2, cy - 1 - len, Wd[3]!); out.set(cx + k * 2, cy - 2 - len, Wd[2]!); } } }
    else if (bp.kind === 1) { for (const [dx2, dy2, w] of [[-1, 0, 3], [2, 1, 2]] as number[][]) { for (let j = 0; j < 2; j++) for (let i2 = 0; i2 < w!; i2++) out.set(cx + dx2! + i2, cy + dy2! - 1 + j, j === 0 ? (i2 === 0 ? Hh[4]! : Hh[3]!) : i2 === w! - 1 ? Hh[1]! : Hh[2]!); out.set(cx + dx2! + w! - 1, cy + dy2! + 1, Hh[0]!); } }
  }
}

/** Authored shore dressing on the land side of a water edge: reed clumps and stone clusters set at the waterline's real (wobbling) depth, so the bank reads as a bank, not a ruled rectangle. Deterministic by (variant, side, u). */
function shoreDress(cfg: RCfg, out: Buf, si: number, dd: Float32Array, v: number, host: TerrainKindX, skip: { u0: number; hw: number } | null): void {
  const P = cfg.pal.R as Record<string, RL>; const M = P.moss!, H = P.hillrock!, Wd = P.wood!, D = P.dirt!, Wa = P.water!;
  const spot = (u: number): [number, number] => { const e = Math.round(dd[u]!); return si === 0 ? [u, e] : si === 1 ? [u, T - 1 - e] : si === 2 ? [e, u] : [T - 1 - e, u]; };
  const dir = si === 0 || si === 2 ? 1 : -1; // direction from the waterline into the land along the edge's inward axis
  const along = si < 2 ? [0, dir] : [dir, 0];
  for (const slot of [0, 1, 2]) {
    const hs = h2(v, si * 3 + slot, 401); if (hs > 0.46) continue; const u = 4 + Math.floor(h2(v, si * 3 + slot, 402) * 16); if (skip && Math.abs(u - skip.u0) <= skip.hw + 3) continue; const kindSel = h2(v, si * 3 + slot, 403);
    const [bx, by] = spot(u); const lx = bx + along[0]!, ly = by + along[1]!;
    if (kindSel < 0.5) { // reed clump: 3-4 stems rising from the bank, lit left, seed heads
      const n = 3 + (h2(v, u, 404) > 0.5 ? 1 : 0);
      for (let k = 0; k < n; k++) { const sx = lx + (k - 1) + (si >= 2 ? 0 : 0), len = 4 + Math.floor(h2(v, u + k, 405) * 3); for (let j = 0; j < len; j++) out.set(sx, ly - j, j > len - 3 ? M[4]! : j > 1 ? M[3]! : M[2]!); if (k % 2 === 0) { out.set(sx, ly - len, Wd[3]!); out.set(sx, ly - len - 1, Wd[2]!); } }
      out.set(lx - 2, ly, M[2]!); out.set(lx + 2, ly, M[1]!); out.set(lx, ly + 1, D[0]!);
    } else { // stone cluster: two or three wet stones, lit top-left, dark base, a shadow trailing into the water
      const pts: [number, number, number][] = [[0, 0, 3], [3, 1, 2], [-3, 1, 2]]; const nS = 2 + (h2(v, u, 406) > 0.5 ? 1 : 0);
      for (let k = 0; k < nS; k++) { const [dx, dy, w] = pts[k]!; const x = lx + dx, y = ly + dy - 1; for (let j = 0; j < 2; j++) for (let i = 0; i < w; i++) out.set(x + i, y + j, j === 0 ? (i === 0 ? H[4]! : H[3]!) : i === w - 1 ? H[1]! : H[2]!); out.set(x + w - 1, y + 2, H[0]!); out.set(x, y + 1, H[3]!); }
      out.blend(lx + 3, ly + 2, Wa[0]!, 0.5);
    }
  }
  void host;
}
