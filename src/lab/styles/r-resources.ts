/**
 * R gathering resources (Phase 0.5C): ore nodes, trees (felling), fishing spots, forage clumps.
 *
 * VARIANT ENCODING (no engine change; helpers `resV` / `treeV` live in ../types.ts):
 *   ore_node, fishing_spot, forage_spot : v & 7 = TIER 0..7, v & 8 = DEPLETED.   v = 0 is tier 0, active (the legacy ore_node call).
 *   tree_oak, tree_pine, tree_dead      : v & 15 = species, v & 16 = FELLED (a stump), v & 32 = HARVESTABLE (marked tree).
 *                                         A plain species v with no flags is decorative scenery and is painted exactly as before.
 *
 * REAL TIER LADDERS (src/content/actions.ts levelReq, src/content/spawns.ts):
 *   mining  1 knucklestone | 8 silica, 15 embercite | 20 ashiron | 30 ribstone, 36 spinite | 40 rough gem, 42 gold, 50 deep embercite
 *           | 60 bloodore, 75 rich bloodore | 88 voidstone | 93 hearthite, 96 prismatic gemvein   -> lab tiers 0..7 (MINING_TIERS)
 *   forestry 1 ashwood(0) | 20 coldpine(1) | 30 stonewood(2) | 45 greyoak(3) | 55 ironbark(5) | 60 ruewood(6) | 70 old ironbark(4) | 80 heartoak(7) | 90 deeproot(8)
 *            (8 alder and 14 birch reuse the coldpine / ashwood silhouettes)
 *   fishing 1 ashfin | 8 silverdart, 15 bramblecarp, 20 greyfin | 25 copperling, 30 ribperch | 38 bristlepike, 45 marsh eel | 52 gloomshad, 60 redgill
 *           | 68 runestout, 75 deepscale | 82 frostgill, 90 eyeless pike                    -> lab tiers 0..7 (FISH_TIERS)
 *   forage  survivalist clumps (fibre, mushroom, ashroot, deepmoss, hearthroot, dawnspore...)  -> lab tiers 0..7 by rarity
 *
 * READABILITY GRAMMAR (never colour alone):
 *   FAMILY   silhouette: ore = pad + faceted outcrop with crystals breaking the top, tree = canopy (+ trunk blaze), fishing = ripple rings + fins, forage = upright rosette with pods.
 *   TIER     number of ore crystals (1..5) + crystal SHAPE (nub, shard, gem) + accent ramp; fishing: fin count + ring count + sparkle ramp; forage: pod count.
 *   ACTIVE   dark worked-earth pad under the node (contrast on any ground), pale top-left rim light, 2-frame sparkle on crystal tips / ripple splash.
 *   DEPLETED the same family but low and grey: no crystals, a dark crater with cracks and rubble; trees are stumps with a sprout; water goes calm; forage is stubble.
 *   DECOR    anything without the flags (rock, backdrop trees, bushes) has no pad, no accent, no glint.
 */
import type { PropKindX } from "../types.ts";
import { RES } from "../types.ts";
import type { Sprite } from "../kit.ts";
import type { RCfg } from "./r-cfg.ts";
import { Buf, h2, mixC, bayer, CREAM, type RL } from "./d-kit.ts";
import { sprite, boulder, mixR, clampN } from "./r-nature-kit.ts";

export interface TierInfo { id: string; label: string; ramp: string; shape: "nub" | "shard" | "gem"; n: number }
/** Lab mining tiers. n = crystal count (the tier cue besides colour and shape). */
export const MINING_TIERS: TierInfo[] = [
  { id: "mine_knucklestone", label: "Knucklestone L1", ramp: "clay", shape: "nub", n: 1 },
  { id: "mine_embercite", label: "Silica/Embercite L8-15", ramp: "fire", shape: "nub", n: 2 },
  { id: "mine_ashiron", label: "Ashiron L20", ramp: "steel", shape: "shard", n: 2 },
  { id: "mine_ribstone", label: "Ribstone/Spinite L30-36", ramp: "bone", shape: "shard", n: 3 },
  { id: "mine_gold", label: "Gem/Gold L40-50", ramp: "brass", shape: "gem", n: 3 },
  { id: "mine_bloodore", label: "Bloodore L60-75", ramp: "bloomRed", shape: "shard", n: 4 },
  { id: "mine_voidstone", label: "Voidstone L88", ramp: "void", shape: "gem", n: 4 },
  { id: "mine_gemvein", label: "Hearthite/Gemvein L93-96", ramp: "prism", shape: "gem", n: 5 },
];
export const FISH_TIERS: TierInfo[] = [
  { id: "fish_ashfin", label: "Ashfin L1", ramp: "water", shape: "nub", n: 1 },
  { id: "fish_silverdart", label: "Silverdart L8-20", ramp: "steel", shape: "nub", n: 1 },
  { id: "fish_copperling", label: "Copperling L25-30", ramp: "clay", shape: "nub", n: 2 },
  { id: "fish_marsh_eel", label: "Bristlepike/Eel L38-45", ramp: "moss", shape: "nub", n: 2 },
  { id: "fish_redgill", label: "Gloomshad/Redgill L52-60", ramp: "bloomRed", shape: "nub", n: 3 },
  { id: "fish_deepscale", label: "Runestout/Deepscale L68-75", ramp: "brass", shape: "nub", n: 3 },
  { id: "fish_frostgill", label: "Frostgill L82", ramp: "bloomBlue", shape: "nub", n: 4 },
  { id: "fish_eyeless_pike", label: "Eyeless Pike L90", ramp: "prism", shape: "nub", n: 4 },
];
/** forage rarity tiers (labels only; the real spawns carry the finer id). */
export const FORAGE_TIERS: string[] = ["Fibreweed", "Mushroom", "Ashroot", "Deepmoss", "Ashbloom", "Hearthroot", "Orunbloom", "Dawnspore"];
/** Tree species -> forestry tier (0..8) and label, in level order. */
export const TREE_LADDER: { species: number; label: string }[] = [
  { species: 0, label: "Ashwood L1" }, { species: 1, label: "Coldpine L20" }, { species: 2, label: "Stonewood L30" }, { species: 3, label: "Greyoak L45" }, { species: 5, label: "Ironbark L55" },
  { species: 6, label: "Ruewood L60" }, { species: 4, label: "Old Ironbark L70" }, { species: 7, label: "Heartoak L80" }, { species: 8, label: "Deeproot L90" },
];
const TREE_TIER: Record<number, number> = {}; TREE_LADDER.forEach((t, i) => { TREE_TIER[t.species] = i; });

export interface Resources {
  ore(v: number, f: number): Sprite;
  fishing(v: number, f: number): Sprite;
  forage(v: number, f: number): Sprite;
  /** Wrap a tree painter: v flags decide plain scenery / marked harvestable tree / stump. `paint` is the original painter called with the species only. */
  tree(kind: "tree_oak" | "tree_pine" | "tree_dead", v: number, f: number, paint: (species: number, f: number) => Sprite): Sprite;
}

export function makeResources(cfg: RCfg): Resources {
  const R = cfg.pal.R as unknown as Record<string, RL>;
  const P = (n: string): RL => R[n]!;
  const WHITE = P("bloomWhite")[4]!;
  const lift = (r: RL, t: number): RL => r.map((c) => mixC(c, CREAM, t));
  const HOST = mixR(mixR(P("hillrock"), P("stone"), 0.4), P("cobble"), 0.25);
  // the per-tier crystal ramp ("void" = dark core with a bright blue rim; "prism" is resolved per crystal)
  const VOID: RL = [P("slate")[0]!, P("slate")[0]!, mixC(P("slate")[1]!, P("bloomBlue")[1]!, 0.5), P("bloomBlue")[3]!, P("bloomWhite")[4]!];
  const PRISM = [P("bloomBlue"), P("bloomRed"), P("bloomGold"), P("bloomWhite"), P("moss")];
  const rampOf = (name: string, i = 0): RL => (name === "void" ? VOID : name === "prism" ? PRISM[i % PRISM.length]! : P(name));
  const tierRamp = (name: string): RL => (name === "void" ? P("bloomBlue") : name === "prism" ? P("bloomGold") : P(name));

  /** one crystal: lit left facet, shaded right facet, bright tip, dark underside. (cx, by) = base centre. */
  function crystal(b: Buf, cx: number, by: number, w: number, h: number, C: RL, shape: "nub" | "shard" | "gem"): void {
    for (let j = 0; j < h; j++) {
      const t = (j + 0.5) / h; let hw: number;
      if (shape === "shard") hw = Math.max(1, Math.ceil((j + 1) / h * (w / 2)));
      else if (shape === "nub") hw = Math.max(1, Math.round((w / 2) * Math.sin(Math.PI * Math.min(0.98, t * 0.8 + 0.12))));
      else hw = Math.max(1, t < 0.5 ? Math.round((w / 2) * (t / 0.5)) : Math.round((w / 2) * (1 - ((t - 0.5) / 0.5) * 0.75)));
      const y = by - h + 1 + j;
      for (let x = cx - hw; x < cx + hw; x++) {
        let c: number;
        if (j === 0) c = C[4]!;
        else if (x < cx) c = x === cx - hw ? C[4]! : (shape === "gem" && j === Math.round(h * 0.45) ? C[4]! : C[3]!);
        else c = x === cx + hw - 1 ? (j > h * 0.4 ? C[0]! : C[1]!) : j > h * 0.62 ? C[1]! : C[2]!;
        if (j === h - 1) c = x < cx ? C[2]! : C[0]!;
        b.set(x, y, c);
      }
    }
  }
  /** plus-shaped sparkle: white heart, accent arms. */
  function sparkle(b: Buf, x: number, y: number, C: RL, full: boolean): void {
    b.set(x, y, WHITE); if (!full) return; b.set(x - 1, y, C[4]!); b.set(x + 1, y, C[4]!); b.set(x, y - 1, C[4]!); b.set(x, y + 1, C[3]!);
  }
  /** worked-earth pad: opaque dark ground inside, dithered edge, pale chips. Gives the node contrast on any ground. */
  function pad(b: Buf, cy: number, rx: number, ry: number, seed: number, depleted: boolean): void {
    const E = depleted ? mixR(P("weathered"), P("mud"), 0.45) : P("mud");
    for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) for (let x = 12 - Math.ceil(rx); x <= 12 + Math.ceil(rx); x++) {
      const d = ((x - 12) / rx) ** 2 + ((y - cy) / ry) ** 2; if (d > 1) continue; if (d > 0.6 && bayer(x, y) < (d - 0.6) / 0.4) continue;
      let c = d > 0.8 ? E[0]! : (x + y < 22 ? E[2]! : E[1]!); const hh = h2(x >> 1, y, seed); if (hh > 0.9) c = (depleted ? P("cobble") : P("sand"))[3]!; else if (hh < 0.07) c = E[0]!;
      b.set(x, y, c);
    }
  }

  function ore(v: number, f: number): Sprite {
    const tier = v & RES.TIER_MASK, dep = (v & RES.DEPLETED) !== 0; const T = MINING_TIERS[tier]!; const acc = tierRamp(T.ramp);
    return sprite(24, 28, (b) => {
      pad(b, 23.2, 11.5, 4.6, 40 + tier, dep);
      b.shadow(13.5, 24, 10, 2.6, 0.3);
      const rb = new Buf(24, 28);
      if (dep) {
        const G = lift(mixR(P("stone"), P("cobble"), 0.4), 0.14);
        boulder(rb, 12, 21, 9.4, 4.6, G, 9 + tier, { ridge: 0.6, topY: 0.3 });
        // crater where the vein was, with cracks and a dark hollow
        for (let y = 16; y <= 20; y++) for (let x = 7; x <= 17; x++) { const d = ((x - 12) / 4.2) ** 2 + ((y - 18) / 1.7) ** 2; if (d <= 1 && rb.has(x, y)) rb.set(x, y, d > 0.6 ? G[0]! : P("iron")[0]!); }
        for (const [x0, y0, x1, y1] of [[8, 16, 5, 20], [16, 16, 19, 20], [12, 20, 11, 23], [12, 16, 14, 14]] as number[][]) rb.line(x0!, y0!, x1!, y1!, G[0]!);
        const rim = (x: number, y: number): void => { if (rb.has(x, y)) rb.set(x, y, G[3]!); }; for (let x = 8; x <= 15; x++) rim(x, 21); rim(6, 19); rim(6, 20);
        b.blit(rb, 0, 0);
        // rubble: dull grey chips scattered on the pad, a leaning slab, a dead crystal stub
        for (const [x, y, w] of [[3, 24, 3], [19, 25, 3], [6, 26, 2], [16, 26, 2], [21, 22, 2], [2, 21, 2]] as number[][]) { b.rect(x!, y!, w!, 2, G[3]!); b.hline(x!, y! + 1, w!, G[1]!); b.set(x!, y!, G[4]!); }
        b.set(11, 17, G[2]!); b.set(12, 17, G[2]!); b.set(12, 16, G[3]!);
        return;
      }
      // active outcrop: bright lifted stone, rim-lit
      const H = lift(mixR(HOST, acc, 0.12), 0.18);
      boulder(rb, 5, 21, 4, 3.2, H, 5 + tier, { ridge: 0.6 }); boulder(rb, 19.5, 21, 4.2, 3.4, H, 8 + tier, { ridge: 0.6 }); boulder(rb, 12, 16.5, 9.6, 8.6, H, 2 + tier, { ridge: 0.6, topY: 0.3 });
      for (let y = 0; y < 28; y++) for (let x = 0; x < 24; x++) { if (!rb.has(x, y)) continue; if ((!rb.has(x - 1, y) || !rb.has(x, y - 1)) && y < 22) rb.set(x, y, mixC(rb.get(x, y), CREAM, 0.5)); }
      b.blit(rb, 0, 0);
      // crystals: count, shape and accent encode the tier
      const slots: [number, number, number, number][] = [[12, 15, 8, 12], [5, 22, 5, 7], [19, 21, 5, 8], [18, 13, 5, 8], [6, 14, 5, 8]];
      const shown = slots.slice(0, T.n);
      shown.forEach(([x, y, w, h], i) => crystal(b, x, y, w, h, rampOf(T.ramp, i), T.shape));
      // 2-frame glints on the crystal tips
      shown.forEach(([x, y, , h], i) => { if (i % 2 === f) sparkle(b, x - 1, y - h - 1, rampOf(T.ramp, i), true); else b.set(x - 1, y - h, WHITE); });
      // tier pips on the pad front: one lit pixel per crystal
      for (let i = 0; i <= tier; i++) { const px = 12 - tier + i * 2; b.set(px, 26, acc[3]!); b.set(px, 27, acc[0]!); }
    });
  }

  // ---- fishing ----
  function fishing(v: number, f: number): Sprite {
    const tier = v & RES.TIER_MASK, dep = (v & RES.DEPLETED) !== 0; const T = FISH_TIERS[tier]!; const acc = tierRamp(T.ramp === "water" ? "bloomWhite" : T.ramp); const W = P("water");
    return sprite(24, 24, (b) => {
      const cx = 12, cy = 12;
      if (dep) { // calm, empty water: a dark still patch and two dim flat strokes, no bright rings
        b.shadow(12, 12, 10, 5, 0.5, P("deepwater")[0]!);
        for (const [x, y, w] of [[6, 11, 5], [13, 14, 4]] as number[][]) b.hline(x!, y!, w!, P("deepwater")[2]!);
        b.set(12, 12, P("deepwater")[1]!);
        return;
      }
      const rings: [number, number][] = f ? [[4.4, 2.6], [8, 4.4], [11.2, 6]] : [[3.2, 1.9], [6.6, 3.6], [10.2, 5.4]];
      rings.forEach(([rx, ry], k) => { for (let a = 0; a < 180; a++) { const t = (a / 180) * 6.283; const ca = Math.cos(t), sa = Math.sin(t); if (k === 2 && ca + sa > 0.6) continue; b.set(cx + Math.round(ca * rx), cy + Math.round(sa * ry), k === 2 ? W[4]! : ca + sa < 0.1 ? W[5]! : W[4]!); } });
      b.rect(cx - 1, cy - 1, 3, 2, W[5]!); b.set(cx - 1, cy - 1, WHITE);
      // fins: one per fish; dorsal fin + wake. Fish count is the tier cue.
      const fins: [number, number][] = [[cx + 2, cy - 1], [cx - 6, cy + 2], [cx + 6, cy + 3], [cx - 3, cy - 4]];
      for (let i = 0; i < T.n; i++) { const [x, y] = fins[i]!; const dy = f ? 1 : 0;
        b.rect(x!, y! - 5 + dy, 2, 5, P("bone")[4]!); b.rect(x! + 2, y! - 3 + dy, 1, 3, P("bone")[2]!); b.set(x!, y! - 6 + dy, WHITE); b.set(x! - 1, y! - 1 + dy, P("bone")[3]!); b.set(x! + 2, y! + dy, P("slate")[1]!); b.hline(x! - 2, y! + 1 + dy, 5, W[5]!); b.hline(x! - 1, y! + 2 + dy, 3, W[3]!); }
      // species sparkle accent on the rim
      for (let i = 0; i < tier / 2 + 1; i++) { const sx = cx - 8 + i * 3, sy = cy - 7 + (i % 2) * 2; if ((i + f) % 2 === 0) sparkle(b, sx, sy, acc, true); else b.set(sx, sy, acc[3]!); }
    });
  }

  // ---- forage ----
  function forage(v: number, f: number): Sprite {
    const tier = v & RES.TIER_MASK, dep = (v & RES.DEPLETED) !== 0; const pods = 2 + (tier >> 1); const pr: RL = [P("bloomGold"), P("bone"), P("bloomRed"), P("bloomBlue"), P("bloomWhite"), P("fire"), P("bloomBlue"), P("bloomGold")][tier]!;
    return sprite(24, 24, (b) => {
      b.shadow(13, 20, 9, 2.4, 0.3);
      const G = P("grass"), L = P("leaf");
      if (dep) { // picked clean: short cut stems, a dry hole, a few shed leaves
        for (const [x, h] of [[8, 3], [11, 4], [14, 3], [17, 2], [10, 2]] as number[][]) { b.vline(x!, 19 - h!, h!, P("grassDry")[2]!); b.set(x!, 19 - h!, P("grassDry")[3]!); }
        b.hline(7, 19, 12, P("mud")[2]!); b.hline(9, 20, 8, P("mud")[1]!); b.set(12, 19, P("mud")[0]!);
        return;
      }
      // pad of dark soil so the clump always has contrast
      for (let x = 5; x <= 20; x++) for (let y = 17; y <= 21; y++) { const d = ((x - 12.5) / 8) ** 2 + ((y - 19) / 2.4) ** 2; if (d <= 1 && !(d > 0.6 && bayer(x, y) < (d - 0.6) / 0.4)) b.set(x, y, d > 0.7 ? P("mud")[0]! : P("mud")[1]!); }
      const stems: [number, number, number][] = [[7, 11, -1], [10, 14, -1], [12, 15, 0], [15, 13, 1], [18, 10, 1], [13, 9, 0]];
      stems.forEach(([x, hh, lean], i) => { for (let j = 0; j < hh; j++) { const t = j / hh; const xx = x + Math.round(lean * t * 2 + (f && t > 0.6 ? (i % 2 ? 1 : -1) * 0 : 0)); b.set(xx, 19 - j, t > 0.6 ? L[4]! : t > 0.3 ? L[3]! : G[2]!); b.set(xx + 1, 19 - j, G[1]!); } });
      // pods: bright accent heads, count = tier
      for (let i = 0; i < pods; i++) { const [x, hh, lean] = stems[i % stems.length]!; const px = x! + Math.round(lean! * 2) + (i >= stems.length ? 2 : 0), py = 19 - hh! - 1 + (i >= stems.length ? 3 : 0); b.rect(px - 1, py - 1, 3, 3, pr[3]!); b.set(px - 1, py - 1, pr[4]!); b.set(px, py - 1, pr[4]!); b.set(px + 1, py + 1, pr[1]!); b.set(px, py + 1, pr[2]!); if ((i + f) % 3 === 0) b.set(px - 2, py - 2, WHITE); }
    });
  }

  // ---- trees ----
  const CUT: RL[] = [P("sand"), P("thatch"), P("bone"), P("weathered"), P("leather"), mixR(P("sand"), P("bloomRed"), 0.4), P("bark"), mixR(P("roof"), P("bloomGold"), 0.3), mixR(P("weathered"), P("bone"), 0.4)];
  const STUMP_R = [6.5, 5, 6, 7, 9, 6.5, 9.5, 7.5, 5.5];
  function stump(species: number): Sprite {
    const ti = TREE_TIER[species] ?? 0; const r = STUMP_R[species] ?? 6.5; const B = P("bark"), W = CUT[species] ?? CUT[0]!;
    return sprite(24, 24, (b) => {
      pad(b, 21, 11, 3.6, 70 + species, true);
      b.shadow(14, 21, 10, 3, 0.36);
      const top = 12, bot = 21;
      for (let y = top; y <= bot; y++) for (let x = 12 - Math.ceil(r + 1); x <= 12 + Math.ceil(r + 1); x++) { const wd = r + (y > bot - 3 ? (y - (bot - 3)) * 0.5 : 0); const nx = (x - 12) / wd; if (Math.abs(nx) > 1) continue; let c = nx < -0.55 ? B[3]! : nx < 0.1 ? B[2]! : nx < 0.6 ? B[1]! : B[0]!; if (h2(x, y >> 2, species + 3) > 0.8 && nx > -0.5) c = B[1]!; if (nx < -0.9) c = B[4]!; b.set(x, y, c); }
      // cut face: pale disc with growth rings
      for (let y = top - 4; y <= top + 3; y++) for (let x = 12 - Math.ceil(r + 1); x <= 12 + Math.ceil(r + 1); x++) { const dx = (x - 12) / r, dy = (y - top + 0.5) / (r * 0.46); const d = dx * dx + dy * dy; if (d > 1) continue; let c = d > 0.8 ? B[2]! : (dx + dy < -0.3 ? W[4]! : W[3]!); if (d > 0.8 && dx + dy < -0.2) c = W[4]!; b.set(x, y, c); }
      for (const k of [0.55, 0.28]) for (let a = 0; a < 40; a++) { const t = (a / 40) * 6.283; if (Math.sin(t) + Math.cos(t) < 0.9) b.set(12 + Math.round(Math.cos(t) * r * k), top - 0.5 + Math.round(Math.sin(t) * r * 0.46 * k), W[2]!); }
      // axe chips on the pad and a green sprout at the foot: it will grow back
      for (const [x, y] of [[3, 22], [20, 22], [5, 23]] as number[][]) { b.rect(x!, y!, 2, 1, W[4]!); b.set(x! + 1, y! + 1, W[2]!); }
      const sx = 12 + Math.round(r) - 1; b.set(sx, 14, P("leaf")[3]!); b.set(sx + 1, 13, P("leaf")[4]!); b.set(sx + 1, 14, P("leaf")[2]!); b.set(sx + 2, 12, P("leaf")[4]!);
      void ti;
    });
  }
  /** Marked harvestable tree: sunlit crown rim glints (2-frame) and a pale axe blaze with tier pips on the trunk. */
  function mark(s: Sprite, kind: string, species: number, f: number): Sprite {
    const c = s.c, w = c.width, h = c.height, g = c.getContext("2d")!; const img = g.getImageData(0, 0, w, h); const d = img.data;
    const A = (x: number, y: number): boolean => x >= 0 && y >= 0 && x < w && y < h && d[(y * w + x) * 4 + 3]! > 200;
    const put = (x: number, y: number, col: number): void => { if (x < 0 || y < 0 || x >= w || y >= h) return; const i = (y * w + x) * 4; d[i] = col & 255; d[i + 1] = (col >> 8) & 255; d[i + 2] = (col >> 16) & 255; d[i + 3] = 255; };
    const px = (x: number, y: number): number => { const i = (y * w + x) * 4; return 0xff000000 | (d[i + 2]! << 16) | (d[i + 1]! << 8) | d[i]!; };
    // crown glints: sunlit edge pixels on the upper-left silhouette
    for (let y = 2; y < h * 0.66; y++) for (let x = 1; x < w * 0.7; x++) { if (!A(x, y) || (A(x - 1, y) && A(x, y - 1))) continue; if ((x * 7 + y * 5 + (f ? 4 : 0)) % 6 !== 0) continue; put(x, y, mixC(px(x, y), CREAM, 0.85)); if (A(x + 1, y)) put(x + 1, y, mixC(px(x + 1, y), CREAM, 0.5)); if (A(x, y + 1)) put(x, y + 1, mixC(px(x, y + 1), CREAM, 0.4)); }
    // axe blaze: find the trunk centre at the base row
    const by = kind === "tree_pine" ? 65 : 60; let sx = 0, n = 0; for (let x = Math.floor(w / 2) - 8; x < Math.floor(w / 2) + 8; x++) if (A(x, by + 2)) { sx += x; n++; }
    if (n) { const tc = Math.round(sx / n); const ti = TREE_TIER[species] ?? 0; const pips = 1 + Math.floor(ti / 3); const S = P("sand"), K = P("bark");
      for (let j = -1; j < 6; j++) for (let i = -3; i <= 1; i++) put(tc + i, by + j, K[0]!); // dark seat so the blaze reads on any bark
      for (let j = 0; j < 5; j++) { put(tc - 2, by + j, S[4]!); put(tc - 1, by + j, S[4]!); put(tc, by + j, j === 4 ? S[2]! : S[3]!); }
      for (let i = 0; i < pips; i++) { put(tc + 2, by + i * 2, P("brass")[4]!); put(tc + 3, by + i * 2, P("brass")[3]!); }
    }
    g.putImageData(img, 0, 0); return s;
  }

  return {
    ore, fishing, forage,
    tree(kind, v, f, paint) {
      const species = v & RES.TREE_SPECIES_MASK;
      if (v & RES.TREE_FELLED) return stump(species);
      const s = paint(species, f); if (v & RES.TREE_HARVEST) return mark(s, kind, species, f); return s;
    },
  };
}
export type { PropKindX };
void clampN;
