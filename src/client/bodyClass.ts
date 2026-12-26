/**
 * src/client/bodyClass.ts
 * -----------------------
 * C6.14-C6.16: creature animation by BODY CLASS, not per monster. Every monster id
 * maps to one class; each class has one attack style, one death style and one boss
 * telegraph style, so a new monster costs nothing to animate. Pure data, no DOM.
 *
 *   biped      humanoid foes (the HUMANOID_MONSTERS set): weapon swing; topple back on death
 *   quadruped  wolves, boars, bears, deer, cats, hounds: lunge and bite; fall on the side
 *   serpent    coiled, long bodies: recoil then strike; collapse flat
 *   arthropod  spiders, crawlers, rats and crabs: rear up and pounce; curl and shrivel
 *   winged     bats and harpies: dive on the strike; drop and spin
 *   ethereal   wraiths, wisps, shades: swell and snap; dissolve upward
 *   slime      sludge: squash and spring; splat
 *   golem      stone and constructs: slow heavy lunge; crumble (settle and fade)
 */
export type BodyClass = "biped" | "quadruped" | "serpent" | "arthropod" | "winged" | "ethereal" | "slime" | "golem";

const EXPLICIT: Record<string, BodyClass> = {
  sewer_sludge: "slime", mire_serpent: "serpent", river_serpent: "serpent", ashen_wyrm: "serpent", vorlag: "golem",
  gutter_spider: "arthropod", stone_crawler: "arthropod", cave_crawler: "arthropod", warren_creeper: "arthropod",
  moor_rat: "arthropod", sewer_rat: "arthropod", ashen_widow: "biped", hollow_hexling: "biped",
  deep_bat: "winged", aerie_harpy: "winged",
  marrow_wraith: "ethereal", spine_wraith: "ethereal", court_wisp: "ethereal", storm_wisp: "ethereal",
  warren_shade: "ethereal", pale_wight: "ethereal", marsh_lurker: "ethereal", gaunt_below: "ethereal", delve_horror: "ethereal",
  deep_golem: "golem", mountain_troll: "golem", iron_maw: "golem",
  hill_wolf: "quadruped", wild_boar: "quadruped", forest_bear: "quadruped", red_deer: "quadruped", mountain_lion: "quadruped",
  ridge_wolf: "quadruped", heartmoor_hound: "quadruped", aelveth_white_wolf: "quadruped", greymane_boar: "quadruped",
  dusk_stalker: "quadruped", hollow_hound: "quadruped", greyback: "quadruped",
};

/** The body class for a monster id. `humanoid` is the render-side HUMANOID_MONSTERS membership. */
export function bodyClassOf(monster: string | undefined, humanoid: boolean): BodyClass {
  if (!monster) return "quadruped";
  const e = EXPLICIT[monster];
  if (e) return e;
  return humanoid ? "biped" : "quadruped";
}

/** Death: 5 steps (C6.14). Returns the step 0..4 and its transform for the class, or null when finished. */
export const DEATH_STEPS = 5;
export interface DeathPose {
  step: number;       // 0..4
  rot: number;        // radians about the foot (positive = clockwise)
  sx: number; sy: number; // scale about the foot
  dy: number;         // px rise (negative) / sink
  alpha: number;
  flash: number;      // 0..1 white-out on the first step (hit frame)
}
const POSE: DeathPose = { step: 0, rot: 0, sx: 1, sy: 1, dy: 0, alpha: 1, flash: 0 };

/** Total death duration (ms): bosses die slower so the kill reads. */
export const deathDuration = (boss: boolean): number => (boss ? 900 : 520);

/** The pose at `t` ms into the death (null after the animation). `reduced` keeps only a fade (no tilt/flash). */
export function deathPose(cls: BodyClass, t: number, boss: boolean, reduced: boolean): DeathPose | null {
  const dur = deathDuration(boss);
  if (t < 0 || t >= dur) return null;
  const step = Math.min(DEATH_STEPS - 1, Math.floor((t / dur) * DEATH_STEPS));
  const k = step / (DEATH_STEPS - 1); // 0, .25, .5, .75, 1 (stepped, not smooth: 5 frames)
  const P = POSE;
  P.step = step; P.rot = 0; P.sx = 1; P.sy = 1; P.dy = 0; P.alpha = 1 - 0.8 * Math.max(0, (k - 0.25) / 0.75); P.flash = 0;
  if (reduced) { P.alpha = 1 - k * 0.9; return P; }
  if (step === 0) P.flash = 0.6;
  switch (cls) {
    case "biped": P.rot = -k * 1.35; P.dy = k * 2; break;                     // topple backwards
    case "quadruped": P.rot = k * 1.45; P.dy = k * 5; P.sy = 1 - k * 0.1; break; // roll onto the side
    case "serpent": P.sy = 1 - k * 0.7; P.sx = 1 + k * 0.25; P.dy = k * 7; break; // collapse flat
    case "arthropod": P.sy = 1 - k * 0.5; P.sx = 1 - k * 0.2; P.rot = k * 0.5; P.dy = k * 5; break; // curl and shrivel
    case "winged": P.rot = k * 2.4; P.dy = k * 9; break;                        // spin and drop
    case "ethereal": P.dy = -k * 10; P.sx = 1 + k * 0.3; P.sy = 1 + k * 0.3; break; // dissolve upward
    case "slime": P.sy = 1 - k * 0.8; P.sx = 1 + k * 0.5; P.dy = k * 9; break;  // splat
    case "golem": P.sy = 1 - k * 0.35; P.dy = k * 5; P.rot = (step % 2 ? 0.04 : -0.04) * k; break; // crumble, settling
  }
  return P;
}

/** Attack: the wind-up/strike transform for an animal (non-weapon) body. t = 1 - frac, 0 just after a strike .. 1 at contact. */
export interface AttackPose { push: number; sx: number; sy: number; rise: number }
const AP: AttackPose = { push: 0, sx: 1, sy: 1, rise: 0 };
export function attackPose(cls: BodyClass, t: number): AttackPose {
  const hit = t > 0.5 ? (t - 0.5) / 0.5 : 0;     // the strike: back half of the interval
  const wind = t > 0.2 && t <= 0.5 ? (t - 0.2) / 0.3 : (t > 0.5 ? 1 - hit : 0); // gather before, release after
  AP.push = hit * 7; AP.sx = 1 + hit * 0.14; AP.sy = AP.sx; AP.rise = 0;
  switch (cls) {
    case "serpent": AP.push = hit * 11 - wind * 3; AP.sx = 1 + hit * 0.22 - wind * 0.06; AP.sy = 1 - hit * 0.08 + wind * 0.08; break;
    case "arthropod": AP.push = hit * 8; AP.sy = 1 + wind * 0.16; AP.sx = 1 - wind * 0.06 + hit * 0.1; AP.rise = -wind * 3; break;
    case "winged": AP.push = hit * 9; AP.rise = -wind * 5 + hit * 5; AP.sx = AP.sy = 1 + hit * 0.1; break;
    case "ethereal": AP.push = hit * 3; AP.sx = AP.sy = 1 + wind * 0.18 + hit * 0.1; break;
    case "slime": AP.push = hit * 6; AP.sy = 1 - wind * 0.22 + hit * 0.2; AP.sx = 1 + wind * 0.2 - hit * 0.1; break;
    case "golem": AP.push = hit * 4; AP.sx = AP.sy = 1 + hit * 0.06; AP.rise = -wind * 2; break;
    default: break; // quadruped: lunge and swell (the original curve)
  }
  return AP;
}
