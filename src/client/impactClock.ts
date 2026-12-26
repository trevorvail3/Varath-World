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

// --- C6.2 / DEF-27 S2: the real gather interval ------------------------------------
/**
 * Fishing re-rolls its wait every catch (`fishCatchInterval`) but the activity's
 * `actionInterval` keeps the FIRST roll for the whole session, so a swing scaled by
 * it ran a frozen 3020 ms against real waits of ~1.8-3.6 s. The core advances
 * `nextActionAt += step` (resyncing to now+step after a stall), so the step that was
 * just taken is exactly the jump in `nextActionAt`. This tracker reads it from the
 * authoritative due time; no core change.
 */
export interface Cadence { key: string; due: number; step: number }
export const newCadence = (): Cadence => ({ key: "", due: 0, step: 0 });

/** The current step (ms) for the activity `key` (target+action) due at `dueAt`; `nominal` until a step is observed. */
export function cadenceStep(c: Cadence, key: string, dueAt: number, nominal: number): number {
  if (c.key !== key || dueAt < c.due) { c.key = key; c.due = dueAt; c.step = 0; return nominal; }
  if (dueAt !== c.due) {
    const d = dueAt - c.due;
    if (d >= 200 && d <= 20_000) c.step = d;
    c.due = dueAt;
  }
  return c.step || nominal;
}

// --- C6.2 / DEF-27 S3: which DAMAGE events launch a projectile ----------------------
/** A projectile flies for a blow (hit or miss), never for poison or venom ticks. */
export function launchesProjectile(kind: string): boolean { return kind === "hit" || kind === "miss"; }

// --- C6.2 / DEF-27 S5: walk phase -------------------------------------------------
/** A stable 0..2pi phase from an id, so a crowd does not walk in lockstep. */
export function walkPhase(id: string): number {
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) { h ^= id.charCodeAt(i); h = Math.imul(h, 16777619); }
  return ((h >>> 0) % 6283) / 1000;
}
