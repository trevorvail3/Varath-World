/**
 * src/client/bankQty.ts
 * ---------------------
 * Quantity shortcuts for the bank menus: fixed small amounts plus the amount the
 * player typed last time, so repeating a "withdraw 14" is one tap instead of a
 * keyboard round-trip. Pure (the remembered value lives in localStorage as a
 * display preference, never in the save).
 */
const KEY = "varath-bank-last-qty";

/** Amounts to offer as one-tap entries for a stack of `have`.
 *  Always ascending, unique, each < have (the whole stack is its own "all"
 *  entry), and includes `last` when it is a usable repeat (>1, < have). */
export function quickQuantities(have: number, last: number): number[] {
  const out = new Set<number>([1]);
  for (const n of [5, 10]) if (n < have) out.add(n);
  if (Number.isFinite(last) && last > 1 && last < have) out.add(Math.floor(last));
  return [...out].filter((n) => n < have || have === 1).sort((a, b) => a - b);
}

export function lastBankQty(): number {
  try { return Math.max(0, Math.floor(Number(localStorage.getItem(KEY)) || 0)); } catch { return 0; }
}

export function rememberBankQty(n: number): void {
  try { if (n > 1) localStorage.setItem(KEY, String(Math.floor(n))); } catch { /* ignore */ }
}
