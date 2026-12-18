/**
 * R characters: who a CharSpec is (Look: build, clothes, headwear, kit per role/outfit) and how they move (Pose per anim/frame/view).
 * Silhouette variety comes from build (shoulders / torso / limb / height), role kit, headwear, hair, facial hair and posture.
 */
import type { Anim, CharSpec } from "../types.ts";
import { h2, mixC } from "./d-kit.ts";
import type { Kit, Look, Pose, V3, View } from "./r-char-core.ts";
import { add, mul, nrm } from "./r-char-core.ts";

const ROLE_IDX: Record<string, number> = { player: 0, merchant: 1, smith: 2, guard: 3, cook: 4, villager: 5, footpad: 6 };
/** Deterministic 0..1 per (spec, key). */
export const hv = (s: CharSpec, k: number): number => h2(s.accent + s.skin * 7 + (s.sex === "f" ? 31 : 0), s.hair * 11 + s.hairStyle * 3 + k, ROLE_IDX[s.role]! + 5);
const pickN = <T>(a: T[], x: number): T => a[Math.min(a.length - 1, Math.floor(x * a.length))]!;
export function bowAimOf(view: View): V3 { return view === "l" ? [0, 0, 1] : nrm([-0.55, 0, 0.84]); }

/** NPC hair: the vivid ramps (violet, flame orange) swallow faces at 1x, so non-player roles remap them to natural tones and pull blond/auburn toward bark. The player keeps the full range. */
function npcHair(K: Kit, spec: CharSpec): RLx {
  const i = spec.hair % 8; if (spec.role === "player" && i !== 5) return K.HAIR[i]!;
  const idx = i === 5 ? 2 : i === 6 ? 2 : i; const R = K.HAIR[idx]!; if (idx !== 2 && idx !== 3) return R;
  return R.map((c, k) => mixC(c, K.BARK[Math.min(k, K.BARK.length - 1)]!, 0.3));
}
type RLx = number[];
export function lookOf(spec: CharSpec, K: Kit, weather: number): Look {
  const f = spec.sex === "f"; const role = spec.role; const outfit = spec.outfit;
  const dye = K.cloth[spec.accent % K.cloth.length]!; const dye2 = K.cloth[(spec.accent + 3) % K.cloth.length]!; const wool = K.wool[(spec.accent + spec.hair) % K.wool.length]!;
  // ---- build (silhouette): explicit, else by role/sex/hash
  const bd = role === "smith" ? 2 : role === "footpad" ? 0 : role === "guard" ? (hv(spec, 1) < 0.55 ? 2 : 1) : role === "player" ? 1 : role === "cook" ? (hv(spec, 1) < 0.5 ? 2 : 1) : pickN([0, 1, 1, 2], hv(spec, 1));
  const build = spec.build ?? Math.max(0, Math.min(2, f && role !== "guard" && spec.build === undefined ? Math.min(bd, 1) : bd));
  const dh = Math.max(-2, Math.min(2.5, [1.3, 0, -0.9][build]! + (hv(spec, 5) - 0.5) * 1.8 + (f ? -0.7 : 0) + (role === "guard" ? 0.5 : 0)));
  const beard = f ? 0 : spec.beard ?? (role === "smith" ? (hv(spec, 2) < 0.55 ? 2 : 3) : role === "merchant" ? pickN([0, 1, 2, 0], hv(spec, 2)) : role === "guard" ? pickN([0, 1, 0, 1, 2], hv(spec, 2)) : role === "villager" ? pickN([1, 3, 2, 0, 1], hv(spec, 2)) : role === "cook" ? pickN([0, 2, 0], hv(spec, 2)) : role === "footpad" ? 1 : 0);
  const elder = role === "villager" && (beard === 3 || spec.hair === 4 || spec.hair === 7);
  const L: Look = {
    torso: "tunic", top: dye, sleeve: dye, forearm: null, trou: K.trou[spec.accent % K.trou.length]!, boot: K.BOOT, belt: K.LEATHER, skirt: f ? "long" : "none", skirtR: dye,
    apron: null, tabard: null, tabardTrim: null, sash: null, trim: null, scarf: null, mask: null, cloak: null, hat: "none", hatR: dye2, plume: null, beard, hairStyle: spec.hairStyle % 8, hairR: npcHair(K, spec), skin: K.SKIN[spec.skin % 6]!, female: f,
    rolled: false, mail: false, heavy: false, pauldron: false, pouch: false, satchel: false, tool: "none", soot: false, patch: weather > 0.3 ? (hv(spec, 3) < 0.5 ? 1 : 2) : 0, weather,
    stoop: elder ? 1.5 : 0, build, dh, armK: [0.88, 1, 1.2][build]!, legK: [0.9, 1, 1.12][build]!, shW: [3.7, 4.4, 5.3][build]! - (f ? 0.7 : 0), torsoK: [0.86, 1, 1.22][build]! * (f ? 0.93 : 1), hipX: [2.0, 2.3, 2.7][build]! + (f ? 0.2 : 0),
    spear: false, dagger: false, guardMark: false, player: role === "player",
  };
  if (f && outfit === "civil") L.skirt = role === "player" ? "short" : "long";
  // ---- outfit (applies to any role)
  if (!f && outfit !== "robe") L.skirt = "tunic";
  if (outfit === "light") { L.torso = "jerkin"; L.top = K.LEATHER; L.sleeve = role === "player" ? K.COBALT : K.LINEN; L.trou = K.DARK; L.boot = K.BARK; L.skirt = f ? "short" : "tunic"; L.skirtR = K.LEATHER; L.forearm = K.LEATHER; L.pouch = true; }
  if (outfit === "heavy") { L.torso = "plate"; L.top = K.PLATE; L.sleeve = K.PLATE; L.heavy = true; L.pauldron = true; L.hat = "kettle"; L.trou = K.MAIL; L.boot = K.PLATE; L.skirt = f ? "short" : "none"; L.tabard = dye; L.belt = K.LEATHER; }
  if (outfit === "robe") { L.torso = "robe"; L.top = dye; L.sleeve = dye; L.skirt = "none"; L.skirtR = dye; L.trou = dye; L.sash = K.LEATHER; L.trim = K.BRASS; L.boot = K.BARK; }
  // ---- roles
  switch (role) {
    case "player": {
      L.hairStyle = spec.hairStyle % 8; L.beard = f ? 0 : spec.beard ?? 0; L.scarf = K.SAFF; L.boot = K.BOOT; L.trou = K.DARK; L.belt = K.LEATHER;
      if (outfit === "civil") { L.top = K.COBALT; L.sleeve = K.COBALT; L.skirtR = K.COBALT; L.trim = K.SAFF; }
      if (outfit === "light") { L.top = K.LEATHER; L.sleeve = K.COBALT; L.forearm = K.COBALT; L.skirtR = K.LEATHER; L.pouch = true; L.belt = K.LEATHER; }
      if (outfit === "heavy") { L.tabard = K.SAFF; L.tabardTrim = K.COBALT; L.plume = K.COBALT; L.boot = K.BOOT; L.trim = K.COBALT; L.scarf = K.SAFF; L.skirtR = K.SAFF; }
      if (outfit === "robe") { L.top = K.COBALT; L.sleeve = K.COBALT; L.skirtR = K.COBALT; L.sash = K.SAFF; L.trim = K.SAFF; L.boot = K.BOOT; L.hat = "none"; }
      break;
    }
    case "merchant": {
      L.pouch = true; L.satchel = true; L.hat = pickN(["coif", "flatcap", "feather"] as const, hv(spec, 4)); L.hatR = outfit === "robe" ? dye : (hv(spec, 4) < 0.34 ? K.LINEN : dye2);
      if (outfit === "civil") { L.torso = "coat"; L.top = dye; L.sleeve = dye; L.skirtR = dye; L.skirt = "long"; L.forearm = K.LINEN; L.trim = K.LINEN; L.trou = K.DARK; L.belt = K.LEATHER; L.apron = dye2; L.sash = K.LEATHER; if (!f) L.skirt = "tunic"; }
      if (f && hv(spec, 6) > 0.6) { L.hat = "circlet"; }
      break;
    }
    case "smith": {
      if (outfit === "civil") { L.torso = "tunic"; L.top = wool; L.sleeve = wool; L.rolled = true; L.apron = K.LEATHER; L.trou = K.trou[1]!; L.boot = K.BARK; L.skirt = "none"; }
      else L.apron = K.LEATHER; L.rolled = outfit === "civil";
      L.tool = hv(spec, 4) < 0.5 ? "hammer" : "tongs"; L.soot = true; L.hat = hv(spec, 4) > 0.7 ? "headband" : "none"; L.hatR = dye; L.belt = K.LEATHER; L.pouch = false; break;
    }
    case "guard": {
      L.mail = true; L.heavy = outfit === "heavy"; L.torso = outfit === "heavy" ? "plate" : "mail"; L.top = outfit === "heavy" ? K.PLATE : K.MAIL; L.sleeve = K.MAIL; L.hat = hv(spec, 4) < 0.5 ? "kettle" : "nasal"; L.hatR = K.PLATE; L.pauldron = true;
      L.tabard = K.heraldry[spec.accent % K.heraldry.length]!; L.tabardTrim = K.LINEN; L.trou = K.DARK; L.boot = K.BARK; L.skirt = f ? "short" : outfit === "heavy" ? "none" : "tunic"; L.skirtR = L.tabard; L.guardMark = true; L.belt = K.LEATHER; L.beard = f ? 0 : spec.beard ?? pickN([0, 1, 0, 2], hv(spec, 2)); break;
    }
    case "cook": {
      L.apron = K.LINEN; L.hat = "cook"; L.hatR = K.LINEN; L.tool = "ladle"; L.rolled = true; L.skirt = "none"; L.sleeve = outfit === "civil" ? dye : L.sleeve; L.top = outfit === "civil" ? dye : L.top; L.trou = K.trou[1]!; L.boot = K.BARK; break;
    }
    case "villager": {
      const h = hv(spec, 4); L.top = wool; L.sleeve = wool; L.skirtR = wool; L.trou = K.trou[spec.accent % 2 === 0 ? 0 : 3]!; L.boot = K.BARK; L.belt = K.BARK;
      L.hat = f ? pickN(["kerchief", "strawA", "none", "kerchief"] as const, h) : pickN(["strawA", "strawB", "felt", "none", "felt"] as const, h); L.hatR = h < 0.5 ? K.STRAW : dye2;
      if (hv(spec, 8) > 0.5) { L.top = dye; L.sleeve = dye; }
      if (L.hat === "kerchief") L.hatR = dye2; if (L.hat === "felt") L.hatR = wool; if (L.patch === 0 && hv(spec, 3) > 0.7) L.patch = 1;
      if (elder && outfit === "civil" && !f) { L.torso = "robe"; L.sash = K.BARK; L.skirt = "none"; L.trou = wool; }
      break;
    }
    case "footpad": {
      // near-black stays menacing in shadow, but the top of the ramp is lifted to a cool slate so the lit edge reads against grass and at night
      const FP = K.DARK.map((c, k) => mixC(c, K.STEEL[3]!, [0.1, 0.24, 0.4, 0.58][k] ?? 0.5)); const FPC = K.DARK.map((c, k) => mixC(c, K.STEEL[3]!, [0.06, 0.16, 0.28, 0.42][k] ?? 0.4));
      L.torso = "jerkin"; L.top = FP; L.sleeve = FP; L.trou = FPC; L.boot = K.BARK; L.hat = "hood"; L.hatR = FP; L.mask = hv(spec, 4) < 0.6 ? dye2 : FPC; L.cloak = FPC; L.scarf = null; L.skirt = f ? "short" : "tunic"; L.forearm = K.LEATHER; L.pouch = true;
      L.dagger = true; L.tool = spec.weapon === "none" ? "purse" : "none"; L.beard = 0; break;
    }
  }
  if (role === "guard") L.spear = spec.weapon === "staff";
  if (L.skirt === "tunic") { if (L.torso === "tunic" || L.torso === "mail") L.skirtR = L.top; else if (L.torso === "jerkin") L.skirtR = L.top; else L.skirt = "none"; }
  if (outfit !== "civil" && role !== "player" && role !== "guard" && role !== "footpad") { if (outfit === "heavy") { L.tabard = L.tabard ?? dye; L.hat = role === "smith" || role === "cook" ? L.hat : "kettle"; if (L.hat === "kettle") L.hatR = K.PLATE; L.hat = "kettle"; } }
  if (outfit === "robe" && role !== "player" && role !== "footpad" && role !== "guard") { L.hat = role === "villager" || role === "merchant" ? L.hat : "none"; if (spec.weapon === "staff" && role === "villager") L.hat = "mageHat"; L.hatR = dye2; }
  return L;
}

const PEL = -15.2, SH = 25;
export function poseOf(spec: CharSpec, L: Look, anim: Anim, f: number, view: View, _K: Kit): Pose {
  const wep = spec.weapon; const stoop = L.stoop; const role = spec.role; const mel = wep === "sword" || wep === "pickaxe" || wep === "none"; void mel;
  const sp = role === "guard" ? 3.1 : role === "footpad" ? 3.0 : role === "smith" ? 2.9 : 2.5; const drop = role === "footpad" ? 1.3 : 0; const lean = role === "footpad" ? 0.9 : 0;
  const P: Pose = { pelvis: [0, PEL + drop, lean * 0.4], neck: [0, -SH - 1 + drop, 0.4 + stoop + lean], head: [0, -31.3 + drop, 0.6 + stoop * 1.4 + lean], fl: [-sp, -1.2, 0], fr: [sp, -1.2, 0], hl: [-5, -14.6, 0.4], hr: [5, -14.6, 0.4], wdir: [-0.15, -1, 0.35],
    eyes: "open", mouth: 0, rot: 0, tx: 0, ty: 0, flash: 0, sway: 0, draw: 0, orb: 0, sx: 1, front: 0, tw: 1, bowAim: null, strZ: 0, gait: 0, lookDx: 0, bendL: [-0.5, 0.3, -0.8], bendR: [0.5, 0.3, -0.8], bdir: [0.04, -1, 0.3], arrow: false };
  const spearish = L.spear; const staffish = wep === "staff" && !spearish; const meleeish = !(wep === "bow" || staffish);
  const base = (): void => {
    if (wep === "sword" || wep === "pickaxe" || spearish) { P.hr = [4.6, -19, 3.4]; P.wdir = spearish ? [0.04, -1, 0.1] : wep === "sword" ? [0.05, -1, 0.5] : [0.1, -0.9, 0.8]; if (spearish) P.hr = [4.8, -17, 3.0]; }
    if (staffish) { P.hr = [5.0, -17, 3.2]; P.hl = [3.4, -23, 4.0]; P.wdir = [-0.06, -1, -0.02]; P.bendL = [-0.8, 0.2, -0.5]; }
    if (wep === "bow") { P.hl = [-4.8, -14.6, 1.8]; P.hr = [5, -14.6, 0.4]; P.bdir = [0.04, -1, 0.3]; }
    if (role === "merchant" && wep === "none") { P.hl = [-2.6, -17.6, 3.4]; P.hr = [2.6, -17.6, 3.4]; }
    if (role === "cook" && wep === "none") { P.hr = [4.4, -19, 3.4]; P.wdir = [0.1, -1, 0.5]; }
    if (role === "footpad" && wep === "none") { P.hr = [4.6, -16, 2.6]; P.hl = [-4.6, -16.5, 2.2]; }
    if (L.stoop) { P.hl[2] += 1; P.hr[2] += 1; }
    if (spec.shield) P.hl = [-5.2, -19.5, 3.4];
  };
  const finish = (): Pose => { // vertical size variation: lift upper body, legs lengthen in the rig (feet stay on the ground)
    for (const v of [P.pelvis, P.neck, P.head, P.hl, P.hr]) v[1] -= L.dh; if (P.shL) P.shL[1] -= L.dh; if (P.shR) P.shR[1] -= L.dh; return P;
  };
  if (anim === "idle") {
    const br = Math.sin((f / 4) * Math.PI * 2); P.pelvis[1] += br * 0.35; P.neck[1] += br * 0.7; P.head[1] += br * 0.7; P.hl[1] += br * 0.4; P.hr[1] += br * 0.4; P.hl[0] -= br * 0.3; P.hr[0] += br * 0.3; P.sway = br;
    if (f === 3) P.eyes = "closed"; base(); if (staffish) P.orb = f % 2; P.head[0] += f === 1 ? 0.3 : f === 3 ? -0.3 : 0;
    if (role === "merchant" && wep === "none") { P.hl[0] += br * 0.5; P.hr[0] -= br * 0.5; P.hl[1] += (f === 1 ? -0.7 : 0); P.hr[1] += (f === 1 ? -0.7 : 0); }
    if (role === "smith") P.head[2] += f === 2 ? 0.3 : 0; if (role === "footpad") { P.head[0] += f === 1 ? 0.4 : f === 3 ? -0.5 : 0; P.hl[2] += br * 0.3; }
    return finish();
  }
  if (anim === "walk") {
    const ph = (f / 6) * Math.PI * 2; const A = role === "footpad" ? 5.8 : role === "smith" || role === "guard" ? 4.9 : 5.4; const lift = (x: number): number => Math.max(0, Math.cos(x)) * 3.4;
    P.fl = [-sp, -1.2 - lift(ph), A * Math.sin(ph)]; P.fr = [sp, -1.2 - lift(ph + Math.PI), A * Math.sin(ph + Math.PI)];
    const bob = -Math.abs(Math.cos(ph)) * (role === "guard" ? 0.8 : 1.0) + 0.9; P.pelvis[1] += bob; P.pelvis[2] += 0.4 + lean * 0.4; P.neck = [0, -SH - 1 + (P.pelvis[1] - PEL), 1.1 + stoop + lean]; P.head = [Math.sin(ph) * 0.2, -31.3 + drop + (-Math.abs(Math.cos(ph - 0.9)) * 1.0 + 0.9) * 0.8, 1.5 + stoop * 1.4 + lean]; // head lags the body bob
    const sw = role === "guard" ? 3.6 : 4.4; P.hl = [-5, -14.6 - 0.6, -sw * Math.sin(ph) + 0.4]; P.hr = [5, -14.6 - 0.6, sw * Math.sin(ph) + 0.4]; P.sway = Math.sin(ph - 0.9) * 1.4; P.gait = Math.sin(ph);
    if (role === "merchant" && wep === "none") { P.hl = [-4.6, -14.6, -3 * Math.sin(ph) + 0.4]; P.hr = [4.6, -14.6, 3 * Math.sin(ph) + 0.4]; P.hr[2] += 0.5; }
    if (wep === "sword" || wep === "pickaxe") { P.hr = [4.6, -18, 3.4 + Math.sin(ph) * 1.0]; P.wdir = wep === "sword" ? [0.05, -1, 0.45] : [0.1, -0.9, 0.8]; if (wep === "pickaxe") { P.hr = [4.0, -25.5, -0.8 + Math.sin(ph) * 0.6]; P.wdir = [0.2, -0.45, -0.9]; P.bendR = [0.5, -0.2, -0.8]; } }
    else if (spearish) { P.hr = [4.8, -17, 3.0 + Math.sin(ph) * 1.0]; P.wdir = [0.04, -1, 0.1]; }
    else if (staffish) { P.hr = [5.0, -17, 3.2 + Math.sin(ph) * 1.0]; P.hl = [3.4, -23, 4.0 + Math.sin(ph) * 1.0]; P.wdir = [-0.06, -1, -0.02]; P.orb = f % 2; }
    else if (wep === "bow") { P.hl = [-4.8, -14.8, 1.8 + Math.sin(ph) * 1.0]; P.hr = [5, -14.6, -sw * 0.8 * Math.sin(ph)]; P.bdir = [0.04, -1, 0.3 + Math.sin(ph) * 0.12]; }
    else if (role === "cook" && wep === "none") { P.hr = [4.4, -18, 3.4 + Math.sin(ph) * 0.8]; P.wdir = [0.1, -1, 0.5]; }
    if (spec.shield) P.hl = [-5.2, -19, 3.4 + Math.sin(ph) * 0.8]; return finish();
  }
  if (anim === "attack") {
    base(); const k = f; P.eyes = k === 1 || k === 2 ? "angry" : "open"; P.mouth = k === 1 ? 1 : 0;
    const stance = (crouch: number, lunge: number): void => { P.pelvis = [0, PEL + crouch, lunge * 0.4]; P.fl = [-sp - 0.2, -1.2, -2.5 + lunge * 0.3]; P.fr = [sp + 0.2, -1.2 - (lunge > 2 ? 0.8 : 0), 2.5 + lunge * 1.2]; P.neck = [0, -SH - 1 + crouch, 0.4 + lunge * 0.7]; P.head = [0, -31.3 + crouch, 0.6 + lunge * 0.9]; };
    if (meleeish) {
      const pk = wep === "pickaxe"; const sp2 = spearish;
      const pose = (kk: number): void => {
        if (kk === 0) { stance(2.6, -1.5); P.hr = [4.2, -30, -2.8]; P.wdir = pk ? [0.1, -0.8, -0.9] : sp2 ? [0, -0.4, 0.2] : [0.2, -0.9, -0.7]; P.hl = [-4.8, -19, 2.2]; P.sx = 0.92; if (sp2) { P.hr = [4.4, -22, -1.5]; P.wdir = [0, -0.1, 1]; } }
        else if (kk === 1) { stance(0.5, 2.4); P.hr = [3.4, -24, 6.4]; P.wdir = pk ? [0.05, 0.4, 1] : [0, -0.1, 1]; P.hl = [-5, -17, -1.6]; P.sx = 1.04; if (sp2) P.hr = [3.4, -21, 7]; }
        else if (kk === 2) { stance(1.4, 3.8); P.hr = [2.6, -17.5, 8.4]; P.wdir = pk ? [0, 0.8, 0.9] : [0, 0.45, 1]; P.hl = [-5.4, -15, -2.6]; P.sx = 1.06; if (sp2) { P.hr = [3.0, -20.5, 9.4]; P.wdir = [0, -0.02, 1]; } }
        else { stance(0.8, 1.2); P.hr = [4.4, -20, 4.8]; P.wdir = pk ? [0.1, -0.5, 1] : [0.05, -0.6, 0.85]; if (sp2) { P.hr = [4.6, -18, 3.4]; P.wdir = [0.04, -0.7, 0.8]; } }
      };
      pose(k); P.prev = { hr: [0, 0, 0], wdir: [0, -1, 0] }; const keep = { hr: [...P.hr] as V3, wdir: [...P.wdir] as V3, hl: [...P.hl] as V3, pel: [...P.pelvis] as V3, neck: [...P.neck] as V3, head: [...P.head] as V3, fl: [...P.fl] as V3, fr: [...P.fr] as V3, sx: P.sx };
      if (k > 0) { pose(k - 1); P.prev = { hr: [...P.hr] as V3, wdir: [...P.wdir] as V3 }; P.hr = keep.hr; P.wdir = keep.wdir; P.hl = keep.hl; P.pelvis = keep.pel; P.neck = keep.neck; P.head = keep.head; P.fl = keep.fl; P.fr = keep.fr; P.sx = keep.sx; }
      if (wep === "none") { P.wdir = [0, -1, 0]; if (k === 1) P.hr = [1.2, -24.5, 8]; if (k === 2) P.hr = [0.6, -22, 9]; if (role === "merchant") { P.hl = [-4.2, -20, 3 + (k === 1 ? 2 : 0)]; } }
      if (spec.shield) P.hl = [-5.2, -19.5, 3.8 + (k === 1 ? 1 : 0)];
      if (role === "footpad" && wep !== "none") { P.hr = [P.hr[0] * 0.9, P.hr[1], P.hr[2]]; }
    } else if (wep === "bow") {
      const aim = bowAimOf(view); P.bowAim = aim; P.front = view === "l" ? 1 : 0; P.tw = view === "l" ? 1 : 0.62; P.bendL = [-0.5, 0.55, -0.1]; P.bendR = [0.5, -0.55, -0.9]; P.bdir = [0, -1, 0]; P.sway = 0.4;
      const crouch = [0.8, 0.4, 0.4, 0.2][k]!; stance(crouch, 0.2); P.fl = [-sp - 0.4, -1.2, view === "l" ? -2.8 : -2]; P.fr = [sp + 0.4, -1.2, view === "l" ? 2.6 : 2.2];
      const shw = L.shW * 0.9; const cz = P.neck[2] * 0.8 + P.pelvis[2] * 0.2; const cy = P.neck[1] + 1.4;
      P.shL = [aim[0] * shw, cy, cz + aim[2] * shw]; P.shR = [-aim[0] * shw, cy, cz - aim[2] * shw];
      const reach = [8.6, 10.4, 10.2, 8.2][k]!; const up = [0, -0.4, -0.2, 1.5][k]!;
      P.hl = [P.shL[0] + aim[0] * reach, cy + up, P.shL[2] + aim[2] * reach];
      const cheek: V3 = view === "l" ? [P.head[0] - aim[0] * 2.4, P.head[1] + 2.9, P.head[2] + 2.0 - aim[2] * 0.3] : [P.head[0] + 4.3, P.head[1] + 0.8, P.head[2] + 0.2]; /* front/back: draw hand to the ear, not across the chin */ const rest: V3 = [P.hl[0] - aim[0] * 3, P.hl[1] + 0.5, P.hl[2] - aim[2] * 3];
      const t = [0.45, 1, 1.12, 0.3][k]!; P.hr = [rest[0] + (cheek[0] - rest[0]) * t, rest[1] + (cheek[1] - rest[1]) * t, rest[2] + (cheek[2] - rest[2]) * t];
      if (k === 2) { P.hr = [cheek[0] - aim[0] * 1.8, cheek[1] + 0.3, cheek[2] - aim[2] * 1.8]; }
      P.draw = [0.45, 1, -0.4, 0][k]!; P.arrow = k < 2; P.eyes = k === 3 ? "open" : "angry"; P.head[0] += aim[0] * 0.4;
    } else { // staff cast
      const up = [0, 1, 1, 0.3][k]!; stance(k === 0 ? 1.6 : 0.2, k === 2 ? 1.6 : 0); P.hr = [4.6, -22 - up * 6 + (k === 2 ? 5 : 0), 3.2 + (k === 2 ? 3 : 0)]; P.hl = [-4, -24 - up * 1.5, 3.5 + (k >= 1 ? 2 : 0)]; P.wdir = k === 2 ? [0, -0.7, 0.7] : [0, -1, 0.1]; P.orb = k === 2 ? 3 : k === 1 ? 2 : 1;
      P.hl = [P.hr[0] - 2.2 * (k === 2 ? 0.4 : 1), P.hr[1] - (k === 2 ? 3 : 5), P.hr[2]]; if (k === 0) P.hl = [2.4, -21, 3.6];
    }
    return finish();
  }
  if (anim === "hurt") {
    base(); const k = f; const rec = k === 0 ? 1 : 0.45; P.eyes = k === 0 ? "hurt" : "open"; P.mouth = k === 0 ? 2 : 0; P.flash = k === 0 ? 0.5 : 0;
    P.pelvis = [0, PEL + 0.8 * rec, -1.5 * rec]; P.neck = [0, -SH - 1 + 0.8 * rec, -2.6 * rec]; P.head = [0, -31.3 + 0.8 * rec + (k === 0 ? 0.5 : 0), -3.6 * rec]; P.fl = [-sp, -1.2, -3 * rec]; P.fr = [sp, -1.2, 2.2 * rec]; P.hl[2] -= 1.4 * rec; P.hr[2] -= 1.8 * rec; P.hl[1] -= 2 * rec; P.hr[1] -= 3 * rec; P.hl[0] -= 1.2 * rec; P.hr[0] += 1.2 * rec; P.sway = -2 * rec;
    if (wep === "sword" || wep === "pickaxe") P.wdir = [0.3, -0.9, 0.1]; return finish();
  }
  // death: stagger -> buckle -> topple -> lie -> settle
  base(); const k = f; P.eyes = k === 0 ? "hurt" : "closed"; P.mouth = k < 2 ? 2 : 0; P.flash = k === 0 ? 0.35 : 0;
  const ang = [0.12, 0.45, 0.95, 1.4, 1.5708][k]!; P.rot = ang; const crouch = [1.2, 2.6, 1.0, 0, 0][k]!; P.pelvis = [0, PEL + crouch, -1.2 * Math.min(k, 2)]; P.neck = [0, -SH - 1 + crouch, -2.2 - k * 0.4]; P.head = [0, -31.3 + crouch, -3 - k * 0.5];
  P.fl = [-2.6, -1.2, -1 - k * 0.6]; P.fr = [2.6, -1.2, 2.4 - k * 0.3]; P.hl = [-6 - k * 1.2, -17 - k * 1.5, 0.6 - k]; P.hr = [6 + k * 1.2, -17 - k * 2, 0.6 - k * 0.5]; P.wdir = [0.5, -0.4, 0.6];
  if (wep === "sword" || wep === "pickaxe" || spearish) { P.hr = [6, -15, 2 - k * 0.6]; P.wdir = [0.8, -0.2, 0.4 + k * 0.1]; } if (wep === "bow") { P.hl = [-6, -16, 1 - k * 0.5]; P.bdir = [0.5, -1, 0.2]; } if (wep === "staff" && !spearish) { P.hl = [-6 - k, -16, 1]; P.hr = [6 + k, -15, 2 - k * 0.5]; P.wdir = [0.9, -0.3, 0.2]; }
  if (spec.shield) P.hl = [-6, -17, 2]; P.ty = -3.5 * Math.sin(ang); P.tx = -Math.sin(ang) * 15; P.sway = k < 2 ? -1.5 : 0; P.orb = 0; return finish();
}
export { add, mul };
