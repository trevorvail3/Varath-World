/**
 * src/client/wind.ts
 * ------------------
 * C8.1: the ONE wind variable. Foliage, banners and rain slant all read
 * `windAt(now)`; there is no private wind elsewhere in the renderer. Pure and
 * deterministic in `now` (a sum of slow sines), O(1) per call, zero allocation
 * (callers read the returned scratch object immediately). Under reduce-motion
 * the wind is held at a calm constant so nothing sways.
 */
import { motionReduced } from "./fx.ts";

export interface WindState {
  /** Signed strength, -1 (blowing left) to 1 (blowing right). */
  dir: number;
  /** Gustiness 0 (calm) to 1 (strong), always >= 0. */
  gust: number;
}
const W: WindState = { dir: 0.25, gust: 0.35 };

/** Wind at wall time `now` ms. Returns a shared scratch object: read, do not keep. */
export function windAt(now: number): WindState {
  if (motionReduced()) { W.dir = 0; W.gust = 0; return W; }
  const slow = Math.sin(now / 41_000) * 0.6 + Math.sin(now / 13_300 + 1.7) * 0.4; // direction drift, -1..1
  const gust = 0.5 + 0.5 * (Math.sin(now / 9_100) * 0.6 + Math.sin(now / 3_700 + 0.6) * 0.4);
  W.dir = Math.max(-1, Math.min(1, slow + 0.25));
  W.gust = gust;
  return W;
}

/** Horizontal lean (px) for a tip `height` px tall, from the shared wind, staggered by `phase`. */
export function windLean(now: number, height: number, phase: number): number {
  const w = windAt(now);
  if (w.gust === 0) return 0;
  return (w.dir * (0.35 + 0.65 * w.gust) + Math.sin(now / 900 + phase) * 0.35 * w.gust) * height * 0.09;
}
