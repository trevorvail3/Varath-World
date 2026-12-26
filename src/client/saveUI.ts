/**
 * src/client/saveUI.ts
 * --------------------
 * Everything the player SEES about saving (registry C1.1, C1.2, C1.4, C1.5, C1.17):
 *   - a persistent "not saved" indicator that appears only when something is wrong
 *   - the Save & backup panel (status, export, import with preview, storage-protection note)
 *   - the recovery screens: unreadable save, save from a newer game version, "no save found"
 *   - the local-vs-cloud choice screen (SD-6): both previews, nothing replaced until chosen
 * Decision logic lives in saveCore.ts / storage.ts; this file only renders and routes choices.
 * All player/server text goes in through textContent, never markup.
 */

import {
  adoptSave, exportCurrent, exportQuarantine, getSaveStatus, hadProfileBefore, keepLoser, rawPrimaryText, listQuarantine, loadSave,
  onSaveStatus, previewImport, restoreQuarantined, startNewOverUnreadable, summariseSave, requestPersistence,
  type LoadResult, type SaveSummary,
} from "./storage.ts";
import { decodeSlot } from "./saveCore.ts";
import { updateNow } from "./swClient.ts";

const CSS = `
.save-warn{position:absolute;top:8px;left:50%;transform:translateX(-50%);z-index:90;max-width:min(92vw,520px);
  font:600 13px/1.3 system-ui,sans-serif;color:#2a1608;background:#f0b070;border:2px solid #7a3a10;border-radius:8px;
  padding:6px 12px;cursor:pointer;box-shadow:0 2px 8px #000a;text-align:center}
.save-warn.soft{background:#2a2218;color:#f2e2b8;border-color:#8a6a3a;font-weight:500}
.save-warn[hidden]{display:none}
.save-panel .sp-row{margin:8px 0;font-size:14px;color:#e6dcc2;text-align:left}
.save-panel .sp-row b{color:#f2e2b8}
.save-panel .sp-note{font-size:13px;color:#cdbf9a;text-align:left;margin:6px 0}
.save-panel .sp-card{border:1px solid #8a6a3a;border-radius:8px;padding:8px 10px;margin:8px 0;background:#1c1712;text-align:left;color:#e6dcc2;font-size:14px}
.save-panel .sp-card b{display:block;color:#e8c45a;font-size:16px}
.save-panel .sp-err{color:#f0a080;font-size:14px;margin:6px 0;text-align:left}
.save-panel button{display:block;width:100%;margin:6px 0;min-height:40px}
.save-panel .sp-pair{display:grid;grid-template-columns:1fr 1fr;gap:8px}
.save-panel .sp-pair .sp-card{margin:0}
`;

function ensureCss(): void {
  if (document.getElementById("save-ui-css")) return;
  const st = document.createElement("style");
  st.id = "save-ui-css";
  st.textContent = CSS;
  document.head.appendChild(st);
}

const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls = "", text = ""): HTMLElementTagNameMap[K] => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text) e.textContent = text;
  return e;
};

function button(label: string, cls: string, on: () => void): HTMLButtonElement {
  const b = el("button", cls, label);
  b.type = "button";
  b.addEventListener("click", on);
  return b;
}

/** A modal box in the same style as the login screens. */
function modal(app: HTMLElement, title: string, sub: string): { back: HTMLElement; box: HTMLElement } {
  ensureCss();
  const back = el("div", "login-backdrop");
  const box = el("div", "login-box iv-acct save-panel");
  box.appendChild(el("div", "login-title", title));
  if (sub) box.appendChild(el("div", "login-sub", sub));
  back.appendChild(box);
  app.appendChild(back);
  return { back, box };
}

export function download(filename: string, text: string): void {
  const url = URL.createObjectURL(new Blob([text], { type: "application/json" }));
  const a = el("a");
  a.href = url; a.download = filename;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

function card(s: SaveSummary, label: string): HTMLElement {
  const c = el("div", "sp-card");
  c.appendChild(el("b", "", label));
  c.appendChild(el("div", "", s.name));
  c.appendChild(el("div", "", `${s.totalXp.toLocaleString()} total XP · ${s.quests} quest${s.quests === 1 ? "" : "s"} done`));
  c.appendChild(el("div", "", `${s.playHours} h played${s.mode !== "standard" ? " · " + s.mode : ""} · ${s.gold.toLocaleString()} gold`));
  return c;
}

function pickFile(onText: (t: string) => void): void {
  const inp = el("input");
  inp.type = "file"; inp.accept = ".json,application/json";
  inp.addEventListener("change", () => {
    const f = inp.files?.[0];
    if (f) void f.text().then(onText, () => onText(""));
  });
  inp.click();
}

// ---- Persistent indicator ---------------------------------------------------------------------
/** Mount the "not saved" indicator. It is hidden while everything is fine. */
export function mountSaveIndicator(app: HTMLElement): void {
  ensureCss();
  if (app.querySelector(".save-warn")) return;
  const bar = el("div", "save-warn");
  bar.hidden = true;
  bar.setAttribute("role", "status");
  bar.addEventListener("click", () => openSavePanel(app));
  app.appendChild(bar);
  const render = (): void => {
    const s = getSaveStatus();
    let msg = "", soft = false;
    if (s.state === "unsaved") msg = "NOT SAVED: your progress is not being stored. Retrying. Tap for options.";
    else if (s.state === "blocked") msg = "Saving is paused to protect an unreadable save. Tap for options.";
    else if (s.quota?.warn) { msg = "Device storage is nearly full. Tap to export a backup."; soft = true; }
    else if (s.backupStale) { msg = "Backup copy could not be updated. Tap for options."; soft = true; }
    bar.hidden = msg === "";
    bar.textContent = msg;
    bar.classList.toggle("soft", soft);
  };
  onSaveStatus(render);
  render();
}

// ---- Save & backup panel ----------------------------------------------------------------------
export function openSavePanel(app: HTMLElement): void {
  const { back, box } = modal(app, "Save & backup", "");
  const s = getSaveStatus();
  const state = el("div", "sp-row");
  const when = s.lastOkAt ? new Date(s.lastOkAt).toLocaleTimeString() : "not yet this session";
  state.append(el("b", "", "Status: "), document.createTextNode(
    s.state === "ok" ? `saved on this device (last write ${when})`
      : s.state === "unsaved" ? `NOT SAVED (${s.reason}). The game retries every few seconds.`
        : `paused (${s.reason}). Nothing new will be written until you choose.`));
  box.appendChild(state);
  const store = el("div", "sp-row");
  const pct = s.quota ? Math.round(s.quota.fraction * 100) : null;
  store.append(el("b", "", "Device storage: "), document.createTextNode(
    pct === null ? "not measured yet" : `about ${pct}% used${s.quota?.measured ? "" : " (estimate)"}`));
  box.appendChild(store);
  const prot = el("div", "sp-row");
  prot.append(el("b", "", "Protection: "), document.createTextNode(
    s.persist === "granted" ? "the browser agreed to keep this site's storage."
      : s.persist === "denied" ? "the browser did not promise to keep this site's storage. It may clear it."
        : s.persist === "unsupported" ? "this browser cannot promise to keep storage. It may clear it."
          : "not requested yet (asked after your first real progress)."));
  box.appendChild(prot);
  if (s.persist !== "granted") {
    box.appendChild(el("div", "sp-note", "Browsers can clear site storage, especially when space is low or after a long time unused. Export a backup file now and then, or sign in so a copy also lives on your account."));
  }
  const msg = el("div", "sp-err");
  box.appendChild(msg);

  box.appendChild(button("Export a backup file", "iv-go", () => {
    const r = exportCurrent();
    if (!r.ok) { msg.textContent = r.message; return; }
    download(r.filename, r.text);
    msg.textContent = "Backup file downloaded. Keep it somewhere safe.";
  }));
  box.appendChild(button("Import a backup file", "iv-alt", () => {
    pickFile((text) => showImportPreview(app, text, () => back.remove()));
  }));
  if (s.persist === "unknown") box.appendChild(button("Ask the browser to keep my storage", "iv-alt quiet", () => { void requestPersistence().then(() => { back.remove(); openSavePanel(app); }); }));
  if (listQuarantine().length > 0) {
    box.appendChild(button("Download kept copies of unreadable or replaced saves", "iv-alt quiet", () => {
      const q = exportQuarantine();
      if (q) download("varath-world-kept-copies.json", q);
    }));
  }
  box.appendChild(button("Close", "iv-alt quiet", () => back.remove()));
}

/** Show what an import file contains and replace nothing until the player confirms. */
function showImportPreview(app: HTMLElement, text: string, done: () => void): void {
  const chk = previewImport(text);
  const { back, box } = modal(app, "Import a save", "");
  if (!chk.ok) {
    box.appendChild(el("div", "sp-err", chk.message));
    box.appendChild(button("Close", "iv-alt", () => back.remove()));
    return;
  }
  box.appendChild(el("div", "sp-note", "This file contains:"));
  box.appendChild(card(chk.summary, `Backup file${chk.exportedAt ? " from " + new Date(chk.exportedAt).toLocaleString() : ""}`));
  const cur = loadSave();
  if (cur.data) {
    box.appendChild(el("div", "sp-note", "Importing REPLACES the character currently on this device. The current one is kept as a backup copy first."));
    box.appendChild(card(summariseSave(cur.data), "Currently on this device"));
  }
  const err = el("div", "sp-err");
  box.appendChild(err);
  box.appendChild(button("Replace with this save and restart", "iv-go", () => {
    const r = adoptSave(chk.save, "imported from a backup file");
    if (!r.ok) { err.textContent = r.message; return; }
    window.location.reload();
  }));
  box.appendChild(button("Cancel", "iv-alt quiet", () => { back.remove(); done(); }));
}

// ---- Startup gate (C1.2, C1.17 d/e) ------------------------------------------------------------
export interface GateOptions {
  /** Called after the player resolved a screen so the caller can run its start flow again. */
  retry: () => void;
  /** Where "sign in to restore from your account" goes; omit to hide that option. */
  signInUrl?: string;
}

/**
 * Check the active account's local save before offering a new character.
 *   "play"    a readable save exists (a one-line notice is shown when a damaged copy was set aside)
 *   "new"     nothing was ever saved here: go to the character creator
 *   "handled" a screen was shown (unreadable / newer / no-save-found); `retry` runs when resolved
 */
export async function gateLocalSave(app: HTMLElement, opts: GateOptions): Promise<"play" | "new" | "handled"> {
  const r = loadSave();
  if (r.status === "ok") return "play";
  if (r.status === "recovered") {
    toast(app, "A damaged save copy was set aside (kept, not deleted). You are playing from the intact backup copy.");
    return "play";
  }
  if (r.status === "corrupt") { showUnreadable(app, r, opts); return "handled"; }
  if (r.status === "newer") { showNewer(app, r); return "handled"; }
  if (!startNewConfirmed && (await hadProfileBefore())) { showNoSaveFound(app, opts); return "handled"; }
  return "new";
}

function toast(app: HTMLElement, text: string): void {
  ensureCss();
  const t = el("div", "save-warn soft", text);
  t.setAttribute("role", "status");
  app.appendChild(t);
  setTimeout(() => t.remove(), 9000);
}

function showUnreadable(app: HTMLElement, r: LoadResult, opts: GateOptions): void {
  const { back, box } = modal(app, "VARATH", "Your saved character could not be read.");
  box.appendChild(el("div", "sp-note", `Reason: ${r.detail}. The damaged data has been kept safely (it was NOT deleted) and nothing new will be saved over it until you choose below.`));
  const err = el("div", "sp-err");
  // An earlier kept copy that is still readable can be brought back.
  listQuarantine().forEach((q, i) => {
    if (decodeSlot(q.text).kind !== "ok") return;
    const s = summariseSave(JSON.parse(q.text));
    box.appendChild(button(`Restore an earlier kept copy: ${s.name}, ${s.totalXp.toLocaleString()} XP`, "iv-go", () => {
      if (restoreQuarantined(i) === "ok") { back.remove(); opts.retry(); } else err.textContent = "That copy could not be restored.";
    }));
  });
  box.appendChild(button("Import a backup file", "iv-go", () => pickFile((text) => showImportPreview(app, text, () => undefined))));
  if (opts.signInUrl) { const a = el("a", "iv-alt", "Sign in to restore from your account"); a.href = opts.signInUrl; box.appendChild(a); }
  box.appendChild(button("Download the damaged data (to repair or send for help)", "iv-alt", () => { const q = exportQuarantine(); if (q) download("varath-world-damaged-save.json", q); }));
  box.appendChild(button("Try again", "iv-alt", () => window.location.reload()));
  box.appendChild(button("Start a NEW character (the damaged data stays kept)", "iv-alt quiet", () => {
    if (!window.confirm("Start a new character? The unreadable save stays kept, but you will not be playing it.")) return;
    if (startNewOverUnreadable()) { markStartNewConfirmed(); back.remove(); opts.retry(); } else err.textContent = "Could not keep the damaged data safely, so nothing was changed.";
  }));
  box.appendChild(err);
}

function showNewer(app: HTMLElement, r: LoadResult): void {
  const { box } = modal(app, "VARATH", "Update required.");
  box.appendChild(el("div", "sp-note", `${r.detail} This copy of the game is older, so it will not open or change that save. Your progress is untouched.`));
  const note = el("div", "sp-err");
  box.appendChild(button("Check for the latest version and update", "iv-go", () => {
    note.textContent = "Checking...";
    void updateNow().then((r) => { note.textContent = r === "none" ? "This is the newest version available right now. Your save is untouched." : r === "offline" ? "Could not reach the update (offline?). Your save is untouched; try again online." : ""; });
  }));
  box.appendChild(note);
  box.appendChild(button("Download the save file as it is", "iv-alt", () => {
    const raw = rawPrimaryText();
    if (raw) download("varath-world-save-newer-format.json", raw);
  }));
}

function showNoSaveFound(app: HTMLElement, opts: GateOptions): void {
  const { back, box } = modal(app, "VARATH", "No saved character found on this device.");
  box.appendChild(el("div", "sp-note", "This device played Varath World before, but its saved progress is gone (the browser or you cleared site data). Nothing has been created yet. You can bring your character back:"));
  box.appendChild(button("Import a backup file", "iv-go", () => pickFile((text) => showImportPreview(app, text, () => undefined))));
  if (opts.signInUrl) { const a = el("a", "iv-alt", "Sign in to restore from your account"); a.href = opts.signInUrl; box.appendChild(a); }
  box.appendChild(button("Start a new character instead", "iv-alt quiet", () => {
    if (!window.confirm("Start a new character? Your old progress is not on this device.")) return;
    back.remove();
    markStartNewConfirmed();
    opts.retry();
  }));
}

let startNewConfirmed = false;
function markStartNewConfirmed(): void { startNewConfirmed = true; }
/** True after the player explicitly chose "start new" on the no-save-found screen this page load. */
export function startNewWasChosen(): boolean { return startNewConfirmed; }

// ---- Local vs cloud choice (SD-6) --------------------------------------------------------------
/**
 * Both copies hold different progress that cannot be ordered: show both and wait. Resolves with
 * the player's choice after the unchosen copy has been kept as a backup. Never picks by clock.
 */
export function askLocalOrCloud(
  app: HTMLElement, local: Record<string, unknown>, cloud: Record<string, unknown>,
): Promise<"local" | "cloud"> {
  return new Promise((resolve) => {
    const { back, box } = modal(app, "VARATH", "Two different saves of this character.");
    box.appendChild(el("div", "sp-note", "This device and your account hold different progress and the game cannot tell which should win. Choose one. The other is kept as a backup copy and can be exported; nothing is deleted."));
    const pair = el("div", "sp-pair");
    pair.appendChild(card(summariseSave(local), "On this device"));
    pair.appendChild(card(summariseSave(cloud), "On your account"));
    box.appendChild(pair);
    box.appendChild(button("Keep this device's save", "iv-go", () => {
      keepLoser(cloud, "account copy set aside when the player kept this device's save");
      back.remove(); resolve("local");
    }));
    box.appendChild(button("Use my account's save", "iv-alt", () => {
      keepLoser(local, "device copy set aside when the player used the account's save");
      back.remove(); resolve("cloud");
    }));
  });
}
