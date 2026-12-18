/**
 * src/client/pollGovernor.ts
 * --------------------------
 * One place that decides HOW OFTEN the client may ask the server for something.
 * Supabase here is plain REST (no realtime channel), so "is there a trade
 * invitation / duel challenge / new chat line?" can only be answered by asking.
 * Asking every 1.2-1.5 s from every tab, signed in and idle, is what the V2
 * audit measured at ~2.6 requests per second per player. This governor keeps
 * every invitation and notification working but spends requests only where they
 * can matter:
 *
 *   fast    something is live (a trade/duel is open, other players are near);
 *   slow    the player is here but nothing is happening;
 *   idle    the player has not touched the screen for a minute: slow x2;
 *   hidden  the tab is in the background: a long pause (or none) and an
 *           immediate refresh the moment the tab comes back.
 *
 * Also: one request in flight per task (no stacking when the network is slow),
 * exponential back-off on failure (up to a minute) that resets on success, and
 * +-10% jitter so a thousand clients do not beat in step. No new infrastructure.
 */

export interface PollOpts {
  /** Interval (ms) when something live is going on. */
  fast: number;
  /** Interval (ms) when the player is present but nothing is happening. */
  slow: number;
  /** Interval (ms) while the tab is hidden; null = paused until visible again. */
  hidden: number | null;
  /** True when something live is going on (a trade open, players near...). */
  isFast?: () => boolean;
  /** Delay before the first run (ms). Default: now. */
  first?: number;
}

export interface Poll {
  /** Run again now (used when the tab becomes visible). */
  wake(): void;
  stop(): void;
}

const IDLE_AFTER_MS = 60_000;
const MAX_BACKOFF_MS = 60_000;
let lastInput = Date.now();
const polls = new Set<Poll>();
/** Requests made per task name since load: for diagnostics and the audit. */
export const pollCounts: Record<string, number> = {};

if (typeof window !== "undefined") {
  const touch = (): void => { lastInput = Date.now(); };
  for (const ev of ["pointerdown", "keydown", "touchstart", "wheel"]) window.addEventListener(ev, touch, { passive: true });
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") { lastInput = Date.now(); for (const p of polls) p.wake(); }
  });
}

const hidden = (): boolean => typeof document !== "undefined" && document.visibilityState === "hidden";
export const playerIdle = (): boolean => Date.now() - lastInput > IDLE_AFTER_MS;

/** Start a governed poll. `run` resolves false (or throws) on failure to trigger back-off. */
export function startPoll(name: string, run: () => Promise<boolean | void>, o: PollOpts): Poll {
  let timer = 0;
  let fails = 0;
  let running = false;
  let stopped = false;

  const interval = (): number | null => {
    let base: number | null;
    if (hidden()) base = o.hidden;
    else if (o.isFast?.()) base = o.fast;
    else base = playerIdle() ? o.slow * 2 : o.slow;
    if (base === null) return null;
    const backoff = fails > 0 ? Math.min(MAX_BACKOFF_MS, base * 2 ** Math.min(fails, 6)) : base;
    return backoff * (0.9 + Math.random() * 0.2);
  };

  const schedule = (): void => {
    if (stopped) return;
    window.clearTimeout(timer);
    const ms = interval();
    if (ms === null) return; // paused while hidden; wake() restarts it
    timer = window.setTimeout(() => void tick(), ms);
  };

  const tick = async (): Promise<void> => {
    if (stopped || running) return;
    if (hidden() && o.hidden === null) return;
    running = true;
    pollCounts[name] = (pollCounts[name] ?? 0) + 1;
    try { fails = (await run()) === false ? fails + 1 : 0; }
    catch { fails++; }
    running = false;
    schedule();
  };

  const poll: Poll = {
    wake: () => { window.clearTimeout(timer); void tick(); },
    stop: () => { stopped = true; window.clearTimeout(timer); polls.delete(poll); },
  };
  polls.add(poll);
  timer = window.setTimeout(() => void tick(), o.first ?? 0);
  return poll;
}
