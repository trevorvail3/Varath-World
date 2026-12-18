/**
 * src/client/art/intScale.ts
 * --------------------------
 * SCAFFOLDING ONLY (Conversion Phase 1). Pure helpers for the future integer-scaled pixel-art path
 * (native 24 px art at 1x/2x/3x, 2x provisional default; docs/v2/CONVERSION_PLAN.md 3.1). NOTHING in
 * the production render path calls these in Phase 1: they exist so Phase 2 has tested building blocks.
 * World zoom, interface scale and browser (accessibility) zoom stay independent: these only turn a
 * requested world scale and a device pixel ratio into device-pixel-aligned numbers.
 */

/** The provisional supported world scale steps (owner direction 2026-12-18; final steps are Phase 2). */
export const INT_SCALE_STEPS: readonly number[] = [1, 2, 3];

/** The largest supported step whose device size (step * dpr) does not exceed `want * dpr`, min 1. */
export function pickIntScale(want: number, steps: readonly number[] = INT_SCALE_STEPS): number {
  let best = steps[0] ?? 1;
  for (const s of steps) if (s <= want + 1e-9) best = s;
  return best;
}

/** Device pixels one world pixel covers at an integer step: `step * dpr` must be whole for crisp art. */
export function isDeviceAligned(step: number, dpr: number): boolean {
  const d = step * dpr;
  return Math.abs(d - Math.round(d)) < 1e-6;
}

/** Snap a world-space coordinate to the device-pixel grid of the given total scale (zoom * dpr). */
export function snapToDevice(world: number, totalScale: number): number {
  return totalScale > 0 ? Math.round(world * totalScale) / totalScale : world;
}
