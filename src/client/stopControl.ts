/**
 * src/client/stopControl.ts
 * -------------------------
 * A "Stop" pill that appears whenever the player is committed to something
 * (fighting, gathering, crafting, or a long walk) so disengaging is one clear
 * tap, with a 44px target. Presentation only: it sends a CANCEL intent.
 * Escape does the same from the keyboard.
 */
import type { WorldState } from "../core/types.ts";

/** A walk shorter than this many steps is too brief to be worth a button. */
export const STOP_MIN_PATH = 6;

/** Should the Stop pill be showing for this state? (pure; unit-testable) */
export function stopVisible(state: Pick<WorldState, "player">): boolean {
  const p = state.player;
  return p.activity.kind !== "idle" || p.path.length >= STOP_MIN_PATH;
}

export class StopControl {
  private el: HTMLButtonElement;
  private shown = false;

  constructor(root: HTMLElement, onStop: () => void) {
    this.el = document.createElement("button");
    this.el.type = "button";
    this.el.className = "stop-pill hidden";
    this.el.textContent = "Stop";
    this.el.setAttribute("aria-label", "Stop what you are doing");
    this.el.addEventListener("pointerdown", (e) => { e.stopPropagation(); });
    this.el.addEventListener("click", (e) => { e.stopPropagation(); onStop(); });
    root.appendChild(this.el);
  }

  update(state: Pick<WorldState, "player">): void {
    const on = stopVisible(state);
    if (on === this.shown) return;
    this.shown = on;
    this.el.classList.toggle("hidden", !on);
  }
}
