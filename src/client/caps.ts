/**
 * src/client/caps.ts
 * ------------------
 * C8.5 / C8.6 / C8.7: hard per-frame caps on the living-world decoration, so a
 * crowded scene costs the same as an empty one. Pure constants plus two tiny
 * helpers; the renderer enforces them and `sims/livingcaps.ts` asserts them.
 */
export const MAX_LIGHTS = 24;        // lit pools (fires, lamps, windows, the player's torch) in view
export const MAX_SMOKE_EMITTERS = 6; // chimney / forge smoke columns drawn per frame
export const MAX_BUTTERFLIES = 12;   // ambient butterflies per frame
export const MAX_BIRDS = 5;          // one flock
export const MAX_WEATHER_STROKES = 110;

/** Keep the `max` lights nearest to (cx, cy), in place. Returns the same array. */
export function capLights(lights: Array<[number, number]>, cx: number, cy: number, max = MAX_LIGHTS): Array<[number, number]> {
  if (lights.length <= max) return lights;
  lights.sort((a, b) => ((a[0] - cx) ** 2 + (a[1] - cy) ** 2) - ((b[0] - cx) ** 2 + (b[1] - cy) ** 2));
  lights.length = max;
  return lights;
}

/** A per-frame budget counter: reset() each frame, take() before drawing one more. */
export class Budget {
  private left: number;
  constructor(private readonly max: number) { this.left = max; }
  reset(): void { this.left = this.max; }
  take(): boolean { if (this.left <= 0) return false; this.left--; return true; }
  used(): number { return this.max - this.left; }
}
