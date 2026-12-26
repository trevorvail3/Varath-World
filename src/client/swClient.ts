/**
 * src/client/swClient.ts  (registry C1.15)
 * Registers the offline app-shell service worker and handles updates safely:
 *  - registration waits until the game is running and the browser is idle, so the first play is not
 *    slowed by the precache download;
 *  - a new version installs in the background and WAITS; the player is told, and it only takes over
 *    when they accept (or at the next launch). It is never swapped in mid-play;
 *  - `updateNow()` is for the "update required" screen: check, activate the waiting worker, reload.
 */

const isProd = (): boolean => { try { return import.meta.env.PROD; } catch { return false; } };

let reg: ServiceWorkerRegistration | null = null;

function el<K extends keyof HTMLElementTagNameMap>(tag: K, text = ""): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (text) e.textContent = text;
  return e;
}

function offerUpdate(app: HTMLElement, worker: ServiceWorker): void {
  if (app.querySelector(".sw-update")) return;
  const bar = el("div");
  bar.className = "save-warn soft sw-update";
  bar.style.top = "auto"; bar.style.bottom = "56px";
  bar.setAttribute("role", "status");
  bar.append(document.createTextNode("A new version is ready. "));
  const go = el("button", "Update now");
  go.type = "button";
  go.addEventListener("click", () => { go.disabled = true; worker.postMessage({ type: "SKIP_WAITING" }); });
  const later = el("button", "Later");
  later.type = "button";
  later.style.marginLeft = "8px";
  later.addEventListener("click", () => bar.remove());
  bar.append(go, later);
  app.appendChild(bar);
}

export function registerOfflineShell(app: HTMLElement, opts: { allow: boolean }): void {
  if (!opts.allow || !isProd() || !("serviceWorker" in navigator)) return;
  const start = (): void => {
    void navigator.serviceWorker.register("./sw.js", { scope: "./" }).then((r) => {
      reg = r;
      const watch = (w: ServiceWorker | null): void => {
        if (!w) return;
        w.addEventListener("statechange", () => { if (w.state === "installed" && navigator.serviceWorker.controller) offerUpdate(app, w); });
      };
      if (r.waiting && navigator.serviceWorker.controller) offerUpdate(app, r.waiting);
      watch(r.installing);
      r.addEventListener("updatefound", () => watch(r.installing));
    }).catch(() => { /* no worker: the game still plays online */ });
    // The controlling worker changed because the player accepted an update: load the new shell once.
    let reloaded = false;
    navigator.serviceWorker.addEventListener("controllerchange", () => { if (!reloaded && hadController) { reloaded = true; window.location.reload(); } });
  };
  const hadController = !!navigator.serviceWorker.controller;
  const idle = (window as unknown as { requestIdleCallback?: (f: () => void, o?: { timeout: number }) => void }).requestIdleCallback;
  window.setTimeout(() => (idle ? idle(start, { timeout: 8000 }) : start()), 2500);
}

/** For the update-required screen: look for a newer build, activate it, reload. */
export async function updateNow(): Promise<"reloading" | "none" | "offline"> {
  if (!("serviceWorker" in navigator)) { window.location.reload(); return "reloading"; }
  try {
    const r = reg ?? (await navigator.serviceWorker.getRegistration("./")) ?? null;
    if (!r) { window.location.reload(); return "reloading"; }
    await r.update();
    const w = r.waiting ?? (r.installing ? await new Promise<ServiceWorker | null>((res) => { const i = r.installing!; i.addEventListener("statechange", () => { if (i.state === "installed") res(r.waiting); else if (i.state === "redundant") res(null); }); }) : null);
    if (w) { navigator.serviceWorker.addEventListener("controllerchange", () => window.location.reload()); w.postMessage({ type: "SKIP_WAITING" }); return "reloading"; }
    return "none";
  } catch { return "offline"; }
}
