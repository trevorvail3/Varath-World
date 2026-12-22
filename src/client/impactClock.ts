/**
 * src/client/impactClock.ts
 * -------------------------
 * C6.1 / DEF-27 S1: the clock the strike visuals run on.
 *
 * Activity timers (`nextActionAt`, a monster's `nextAttackAt`) are stamped on
 * the SIM clock (`tickNow`, a multiple of TICK_MS) or, for intents, on the
 * wall clock at issue time. Comparing them with the wall clock made the swing
 * race ahead of the damage after any stall (the sim clock only advances one
 * tick per step with a catch-up cap, so it lags: ~19 s after a 20 s stall).
 *
 * `impactClock` derives the visual time from the authoritative tick: the sim
 * clock interpolated by the wall time since the last tick (so motion is smooth)
 * but never past `dueAt` until the tick that applies the damage has actually
 * run. The strike pose therefore holds at its contact frame until the core hit
 * event, and the hit frame lands on the same frame as the DAMAGE event.
 * Pure: no DOM, no rng, no core change.
 */

export interface TickClock { tickNow: number; lastTickAt: number }

/** Sim ms per tick (mirrors worldCore TICK_MS; asserted equal in sims/visualfx.ts). */
export const TICK_MS_VISUAL = 600;

/** The visual clock for something due at `dueAt` (sim time). */
export function impactClock(s: TickClock, wallNow: number, dueAt: number): number {
  const into = Math.max(0, Math.min(TICK_MS_VISUAL, wallNow - s.lastTickAt));
  const sim = s.tickNow + into;
  // The tick that applies the blow has not run yet: hold at the contact frame.
  return s.tickNow < dueAt ? Math.min(sim, dueAt - 1) : sim;
}

/** Time until the blow lands on the visual clock (>= 1 while the tick is pending, <= 0 from the tick that applies it). */
export function untilImpact(s: TickClock, wallNow: number, dueAt: number): number {
  return dueAt - impactClock(s, wallNow, dueAt);
}
