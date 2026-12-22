/**
 * src/client/fx.ts
 * ----------------
 * The motion / effects settings as the CANVAS sees them (DEF-26, C2.1).
 *
 * Reduce-motion used to be a DOM-only root class; the canvas (screen shake,
 * strike sparks, weather and ambient particle fields, lightning) never read
 * it. This module is the single place every canvas system asks:
 *
 *   motionReduced()      reduce-motion class OR the OS `prefers-reduced-motion`
 *   shakeMag(mag)        screen-shake magnitude after the settings (0 when off)
 *   particleScale()      1 full, 0.4 reduced, 0 minimal  (caps particle counts)
 *   effectsClock(now)    `now` for decorative loops; frozen when motion reduced
 *   lightningAllowed()   storm flashes never run under reduce-motion / reduced fx
 *
 * Pure of the DOM except for a cached read of the root class (kept fresh by a
 * MutationObserver, so the per-frame query is a boolean). Tests drive it with
 * `setFxForTest`.
 */

import { readPref } from "./storage.ts";

export const SHAKE_KEY = "varath-shake";
export const EFFECTS_KEY = "varath-effects";
export type EffectsLevel = "full" | "reduced" | "minimal";

export const PARTICLE_SCALE: Record<EffectsLevel, number> = { full: 1, reduced: 0.4, minimal: 0 };

let classReduce = false;
let mediaReduce = false;
let shakeOn = true;
let effects: EffectsLevel = "full";

function readEffects(): EffectsLevel {
  const v = readPref(EFFECTS_KEY);
  return v === "reduced" || v === "minimal" ? v : "full";
}

/** Re-read the persisted prefs + root class (called on boot and after a toggle). */
export function refreshFx(): void {
  shakeOn = readPref(SHAKE_KEY) !== "0";
  effects = readEffects();
  try {
    if (typeof document !== "undefined") classReduce = document.documentElement.classList.contains("reduce-motion");
    if (typeof window !== "undefined" && window.matchMedia) {
      mediaReduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    }
  } catch { /* storage / matchMedia blocked: keep defaults */ }
}

export function setShakeEnabled(on: boolean): void {
  shakeOn = on;
  try { localStorage.setItem(SHAKE_KEY, on ? "1" : "0"); } catch { /* ignore */ }
}
export function setEffectsLevel(l: EffectsLevel): void {
  effects = l;
  try { localStorage.setItem(EFFECTS_KEY, l); } catch { /* ignore */ }
}
export const getShakeEnabled = (): boolean => shakeOn;
export const getEffectsLevel = (): EffectsLevel => effects;

export const motionReduced = (): boolean => classReduce || mediaReduce;

/** Effective particle level: reduce-motion caps it at "reduced". */
export function effectiveLevel(): EffectsLevel {
  if (effects === "minimal") return "minimal";
  return motionReduced() ? "reduced" : effects;
}
export const particleScale = (): number => PARTICLE_SCALE[effectiveLevel()];

/** Screen-shake magnitude (px) after the settings: 0 when reduced or switched off. */
export const shakeMag = (mag: number): number => (motionReduced() || !shakeOn ? 0 : mag);

/** Scale a particle count, never below 1 unless the level is minimal. */
export function scaleCount(n: number): number {
  const s = particleScale();
  return s <= 0 ? 0 : Math.max(1, Math.round(n * s));
}

/** Clock for decorative loops (weather, ambient life): frozen under reduce-motion. */
export const effectsClock = (now: number): number => (motionReduced() || effects !== "full" ? 0 : now);

export const lightningAllowed = (): boolean => !motionReduced() && effectiveLevel() === "full";

/** Test hook. */
export function setFxForTest(s: { reduce?: boolean; shake?: boolean; effects?: EffectsLevel }): void {
  if (s.reduce !== undefined) { classReduce = s.reduce; mediaReduce = false; }
  if (s.shake !== undefined) shakeOn = s.shake;
  if (s.effects !== undefined) effects = s.effects;
}

if (typeof document !== "undefined") {
  refreshFx();
  try {
    new MutationObserver(refreshFx).observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
  } catch { /* no observer: refresh happens on settings toggles */ }
}
