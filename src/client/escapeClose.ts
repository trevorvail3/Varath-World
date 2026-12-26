/**
 * src/client/escapeClose.ts
 * -------------------------
 * Escape closes every modal (C2.6). The game loop closes the ones it owns by reference;
 * this is the safety net for the rest (skill detail, hiscores, players, exchange, trade,
 * duel, skill picker, bug report ...): find the top-most visible `*-backdrop` overlay and
 * press its close button. Sign-in, the character creator and the founder card are gates,
 * not dismissible modals, and the fishing tension minigame has its own close path.
 */
const NOT_DISMISSIBLE = /(^|\s)(login|creator|founder|tension|ctx)-backdrop(\s|$)/;

function visible(el: HTMLElement): boolean {
  if (el.classList.contains("hidden")) return false;
  const r = el.getBoundingClientRect();
  return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== "hidden";
}

/** Close the top-most visible overlay; true if one was found and its close control pressed. */
export function closeTopOverlay(root: ParentNode = document): boolean {
  const all = Array.from(root.querySelectorAll<HTMLElement>('[class*="-backdrop"]')).filter((el) => !NOT_DISMISSIBLE.test(el.className) && visible(el));
  const top = all[all.length - 1];
  if (!top) return false;
  const btn = top.querySelector<HTMLElement>('button[class*="close"], button[class*="-x"], button[aria-label="Close"]');
  if (!btn) return false;
  btn.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, cancelable: true }));
  if (visible(top)) btn.click();
  return true;
}
