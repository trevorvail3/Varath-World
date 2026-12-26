/**
 * src/client/storage.ts
 * ---------------------
 * The only place that touches the browser's localStorage for SAVES. Saves are keyed by *account*
 * (a local profile name) so several characters can live side by side. The *meaning* of a save blob
 * (its shape + validation) still lives in the pure core (src/core/save.ts); the policy that decides
 * which stored copy is good lives in saveCore.ts. Everything is wrapped in try/catch so
 * private-browsing mode or a full disk can never crash the game.
 *
 * V2 safety rules (registry C1.1-C1.7), all additive: no SAVE_VERSION change, old saves still load.
 *   SD-1 a failed write is VISIBLE (status store + indicator) and retried on the next autosave tick
 *   SD-2 an unreadable save is quarantined under its own key and never overwritten by a new write
 *   SD-3 two slots: the backup slot is written first, then the primary; boot loads the newest valid
 *   SD-4 export / import with a checksum, validated before anything is replaced
 *   SD-5 ask the browser to keep storage (navigator.storage.persist) and say honestly what it said
 *   SD-6 local/cloud revision metadata (the decision lives in saveCore.decideReconcile)
 *   SD-7 quota awareness: save keys are written first; caches are evicted before a save is dropped
 */

import {
  approxStoreBytes, buildExport, checkImport, decodeSlot, encodeSlot, evaluateQuota, META_KEY, pickSlot,
  stripMeta, summarise,
  type ImportCheck, type QuotaState, type SaveMeta, type SaveSummary, type SlotRead,
} from "./saveCore.ts";

const LEGACY_KEY = "varath-world-save-v1";
const INDEX_KEY = "varath-world-accounts";
/** Auxiliary keys live under their own prefix so a character NAME can never collide with one. */
const AUX = "varath-world-aux";
const saveKey = (name: string): string => `${LEGACY_KEY}::${name}`;
const bakKey = (name: string): string => `${AUX}::bak::${name}`;
const syncKey = (name: string): string => `${AUX}::sync::${name}`;
const loserKey = (name: string, i: number): string => `${AUX}::loser${i}::${name}`;
const quarKey = (name: string, i: number): string => `${AUX}::quar${i}::${name}`;
const MARKER_KEY = `${AUX}::had-profile`;
const QUAR_SLOTS = 3;
/** Cache-like keys the game may evict (never saves, never the account index) to make room for a save. */
export const EVICTABLE_PREFIXES = ["varath-world-cache", "varath-art-cache", "vw-cache"];

/** Storage the sims can swap in; production uses the real `localStorage`. */
const ls = (): Storage => localStorage;

/**
 * Read one device preference, or null if it is unset OR storage is blocked.
 * Reading `localStorage` throws a SecurityError when the browser denies site
 * storage ("Block all cookies", some in-app webviews); a preference read on the
 * boot path that throws leaves the player on a blank page. Every caller treats
 * null as "use the default".
 */
export function readPref(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

// ---- Save status (SD-1, SD-5, SD-7): what the player is told ----------------------------------
export type PersistResult = "unknown" | "granted" | "denied" | "unsupported";
export interface SaveStatus {
  /** ok: the last write succeeded. unsaved: the last write failed (retried every tick).
   *  blocked: writes are refused on purpose because the stored save is unreadable or newer. */
  state: "ok" | "unsaved" | "blocked";
  reason: string;
  /** The backup slot could not be updated on the last write (the primary was). */
  backupStale: boolean;
  quota: QuotaState | null;
  persist: PersistResult;
  lastOkAt: number;
  failures: number;
  /** Set when a damaged slot was moved aside this session and the other slot was used. */
  recoveredNote: string;
}

const status: SaveStatus = { state: "ok", reason: "", backupStale: false, quota: null, persist: "unknown", lastOkAt: 0, failures: 0, recoveredNote: "" };
const listeners = new Set<(s: SaveStatus) => void>();
export const getSaveStatus = (): Readonly<SaveStatus> => status;
export function onSaveStatus(fn: (s: SaveStatus) => void): () => void { listeners.add(fn); return () => listeners.delete(fn); }
function setStatus(p: Partial<SaveStatus>): void {
  Object.assign(status, p);
  for (const fn of [...listeners]) { try { fn(status); } catch { /* a listener must never break saving */ } }
}

/** The account whose save reads/writes currently target. */
let current: string | null = null;

// ---- Raw helpers ------------------------------------------------------------------------------
function rawGet(key: string): string | null {
  try { return ls().getItem(key); } catch { return null; }
}
/** true on success. */
function rawSet(key: string, value: string): boolean {
  try { ls().setItem(key, value); return true; } catch { return false; }
}
function rawRemove(key: string): void {
  try { ls().removeItem(key); } catch { /* ignore */ }
}
function allKeys(): string[] {
  try { const s = ls(); const out: string[] = []; for (let i = 0; i < s.length; i++) { const k = s.key(i); if (k !== null) out.push(k); } return out; } catch { return []; }
}

function readIndex(): string[] {
  try {
    const raw = localStorage.getItem(INDEX_KEY);
    const list = raw ? JSON.parse(raw) : [];
    return Array.isArray(list) ? list.filter((n) => typeof n === "string") : [];
  } catch {
    return [];
  }
}

function writeIndex(list: string[]): void {
  try {
    localStorage.setItem(INDEX_KEY, JSON.stringify(list));
  } catch {
    /* ignore */
  }
}

/** Every account that has a save (migrating a pre-accounts single save once). */
export function listAccounts(): string[] {
  const idx = readIndex();
  if (idx.length === 0) {
    try {
      const legacy = localStorage.getItem(LEGACY_KEY);
      if (legacy) {
        let name = "Wanderer";
        try {
          const p = JSON.parse(legacy);
          if (p?.appearance?.name && typeof p.appearance.name === "string") name = p.appearance.name;
        } catch { /* keep default */ }
        localStorage.setItem(saveKey(name), legacy);
        // Move, don't copy: a lingering legacy blob would be re-imported on every
        // reload (resurrecting the character even after a reset), so this is a
        // genuine one-time migration.
        localStorage.removeItem(LEGACY_KEY);
        writeIndex([name]);
        return [name];
      }
    } catch { /* ignore */ }
  }
  // The index key itself can be lost or damaged while the saves survive: rediscover them by key
  // (primary or backup slot) rather than reporting an empty device.
  const found = new Set(idx);
  const pre = `${LEGACY_KEY}::`, bpre = `${AUX}::bak::`;
  for (const k of allKeys()) {
    if (k.startsWith(pre)) found.add(k.slice(pre.length));
    else if (k.startsWith(bpre)) found.add(k.slice(bpre.length));
  }
  return found.size === idx.length ? idx : [...found];
}

export function currentAccount(): string | null {
  return current;
}

/** Make `name` the active account (adding it to the index if new). */
export function setCurrentAccount(name: string): void {
  current = name;
  const idx = readIndex();
  if (!idx.includes(name)) {
    idx.push(name);
    writeIndex(idx);
  }
}

// ---- Loading (SD-2, SD-3) ---------------------------------------------------------------------
export type LoadStatus = "none" | "ok" | "recovered" | "corrupt" | "newer";
export interface LoadResult {
  status: LoadStatus;
  /** The save blob (no metadata) for ok/recovered; null otherwise. */
  data: Record<string, unknown> | null;
  meta: SaveMeta | null;
  source: "primary" | "backup" | null;
  /** Human-readable reason for corrupt / newer. */
  detail: string;
  /** Slots that were found damaged (and moved aside under a quarantine key). */
  damaged: string[];
  /** The newer save format number, when status is "newer". */
  newerVersion: number;
}

interface AccountState {
  /** Why writes are refused (unreadable or newer save), or null. */
  blocked: { kind: "corrupt" | "newer"; reason: string } | null;
  /** A damaged slot whose bytes could not be moved aside: never overwrite it. */
  protect: "primary" | "backup" | null;
  rev: number;
}
const acct = new Map<string, AccountState>();
const stateOf = (name: string): AccountState => {
  let s = acct.get(name);
  if (!s) { s = { blocked: null, protect: null, rev: 0 }; acct.set(name, s); }
  return s;
};

/** Copy unreadable bytes to the quarantine ring. Returns true when the bytes are safe (stored now or already). */
function quarantine(name: string, text: string, reason: string, label: string): boolean {
  if (text === "") return true;
  let oldest = -1, oldestAt = Infinity;
  for (let i = 0; i < QUAR_SLOTS; i++) {
    const raw = rawGet(quarKey(name, i));
    if (raw === null) { oldest = i; oldestAt = -1; break; }
    try {
      const e = JSON.parse(raw) as { at?: number; text?: string };
      if (e.text === text) return true; // already kept
      if ((e.at ?? 0) < oldestAt) { oldest = i; oldestAt = e.at ?? 0; }
    } catch { oldest = i; oldestAt = -1; }
  }
  if (oldest < 0) oldest = 0;
  return rawSet(quarKey(name, oldest), JSON.stringify({ at: Date.now(), reason, label, text }));
}

/** The quarantined copies for an account (newest first), for the recovery screen and export. */
export function listQuarantine(name: string | null = current): { at: number; reason: string; label: string; text: string }[] {
  if (!name) return [];
  const out: { at: number; reason: string; label: string; text: string }[] = [];
  for (let i = 0; i < QUAR_SLOTS; i++) {
    const raw = rawGet(quarKey(name, i));
    if (raw === null) continue;
    try { const e = JSON.parse(raw); if (typeof e.text === "string") out.push({ at: +e.at || 0, reason: String(e.reason ?? ""), label: String(e.label ?? ""), text: e.text }); } catch { /* skip */ }
  }
  return out.sort((a, b) => b.at - a.at);
}

function readSlots(name: string): { p: SlotRead; b: SlotRead } {
  return { p: decodeSlot(rawGet(saveKey(name))), b: decodeSlot(rawGet(bakKey(name))) };
}

/** Load an account's save with full classification. Quarantines damaged slots; never writes a save. */
export function loadSave(name: string | null = current): LoadResult {
  const none: LoadResult = { status: "none", data: null, meta: null, source: null, detail: "", damaged: [], newerVersion: 0 };
  if (!name) return none;
  const st = stateOf(name);
  let p: SlotRead, b: SlotRead;
  try { ({ p, b } = readSlots(name)); } catch { return none; }
  const pick = pickSlot(p, b);
  st.blocked = null; st.protect = null;
  if (pick.status === "none") return none;
  if (pick.status === "newer") {
    const reason = `This save was written by a newer version of the game (save format ${pick.version}).`;
    st.blocked = { kind: "newer", reason };
    return { ...none, status: "newer", detail: reason, newerVersion: pick.version, source: pick.slot };
  }
  const damagedNames: string[] = [];
  const keepDamaged = (slot: "primary" | "backup", r: SlotRead): void => {
    if (r.kind !== "corrupt") return;
    damagedNames.push(slot);
    if (!quarantine(name, r.text, r.reason, slot)) st.protect = slot;
  };
  keepDamaged("primary", p); keepDamaged("backup", b);
  if (pick.status === "corrupt") {
    st.blocked = { kind: "corrupt", reason: pick.reason };
    return { ...none, status: "corrupt", detail: pick.reason, damaged: damagedNames };
  }
  st.rev = Math.max(st.rev, pick.meta.rev);
  return { status: pick.status, data: pick.data, meta: pick.meta, source: pick.slot, detail: "", damaged: damagedNames, newerVersion: 0 };
}

/** Read a specific account's raw saved object (without changing the active one).
 *  Used by the local hiscores backend to rank every character on this device. */
export function readSaveFor(name: string): unknown | null {
  try { return loadSave(name).data; } catch { return null; }
}

/** Read the active account's raw saved object, or null (also null when the save is unreadable: use loadSave to tell why). */
export function readSave(): unknown | null {
  if (!current) return null;
  return readSaveFor(current);
}

// ---- Writing (SD-1, SD-3, SD-7) ---------------------------------------------------------------
/** Free room by evicting cache-like keys. Returns how many were removed. Never touches saves or prefs. */
export function evictCaches(): number {
  let n = 0;
  for (const k of allKeys()) {
    if (EVICTABLE_PREFIXES.some((p) => k.startsWith(p))) { rawRemove(k); n++; }
  }
  return n;
}

function diskRev(name: string): number {
  const r = decodeSlot(rawGet(saveKey(name)));
  const rb = decodeSlot(rawGet(bakKey(name)));
  return Math.max(r.kind === "ok" ? r.meta.rev : 0, rb.kind === "ok" ? rb.meta.rev : 0);
}

function refreshQuotaEstimate(): void {
  try {
    const entries: [string, string][] = [];
    const s = ls();
    for (let i = 0; i < s.length; i++) { const k = s.key(i); if (k !== null) entries.push([k, s.getItem(k) ?? ""]); }
    const q = evaluateQuota(approxStoreBytes(entries), null);
    setStatus({ quota: status.quota?.measured ? evaluateQuota(q.usage, status.quota.quota) : q });
  } catch { /* ignore */ }
}

/** Ask the browser for its real storage numbers (async; refines the localStorage estimate). */
export async function measureQuota(): Promise<QuotaState | null> {
  try {
    const est = await navigator.storage?.estimate?.();
    if (est && typeof est.quota === "number" && typeof est.usage === "number") {
      const q = evaluateQuota(est.usage, est.quota);
      setStatus({ quota: q });
      return q;
    }
  } catch { /* unsupported */ }
  return status.quota;
}

/**
 * Persist a (already-serialised) progress object for the active account. Returns true when the
 * primary slot now holds this save. On failure the status turns "unsaved" and the next autosave
 * tick simply tries again. Order is: backup slot first, then primary (SD-3).
 */
export function writeSave(data: unknown): boolean {
  if (!current) return false;
  const name = current;
  const st = stateOf(name);
  if (st.blocked) {
    setStatus({ state: "blocked", reason: st.blocked.reason, failures: status.failures + 1 });
    return false;
  }
  let text: string;
  try {
    st.rev = Math.max(st.rev, diskRev(name)) + 1;
    text = encodeSlot(data, st.rev, Date.now());
  } catch (e) {
    setStatus({ state: "unsaved", reason: `could not serialise the save (${String((e as Error)?.message ?? e)})`, failures: status.failures + 1 });
    return false;
  }
  const tryWrite = (key: string, slot: "primary" | "backup"): boolean => {
    if (st.protect === slot) return false;
    if (rawSet(key, text)) return true;
    // Quota (or another refusal): make room by dropping caches, never preferences or other saves.
    if (evictCaches() > 0 && rawSet(key, text)) return true;
    return false;
  };
  const bakOk = tryWrite(bakKey(name), "backup");
  const primOk = tryWrite(saveKey(name), "primary");
  if (!primOk) {
    // The newest copy may still have landed in the backup slot (that is exactly what the slot is for).
    setStatus({
      state: "unsaved", failures: status.failures + 1, backupStale: !bakOk,
      reason: bakOk
        ? "the main save slot could not be written (storage full or blocked); the backup slot holds your latest progress"
        : "storage is full or blocked, so progress is not being saved",
    });
    refreshQuotaEstimate();
    return false;
  }
  try {
    const idx = readIndex();
    if (!idx.includes(name)) { idx.push(name); writeIndex(idx); }
  } catch { /* ignore */ }
  rawSet(MARKER_KEY, "1");
  void writeProfileMarker();
  setStatus({ state: "ok", reason: "", backupStale: !bakOk, lastOkAt: Date.now(), failures: 0 });
  refreshQuotaEstimate();
  return true;
}

/** Wipe the active account's save and forget the account. A reset means it: every slot goes, quarantine too. */
export function clearSave(): void {
  if (!current) return;
  try {
    wipeAccount(current);
    writeIndex(readIndex().filter((n) => n !== current));
    // Also clear any pre-accounts save. If it survives, listAccounts() re-imports
    // it on the next reload and the wiped character comes straight back — so a
    // reset could never actually start over.
    localStorage.removeItem(LEGACY_KEY);
  } catch {
    /* nothing we can do; ignore */
  }
}

function wipeAccount(name: string): void {
  rawRemove(saveKey(name)); rawRemove(bakKey(name)); rawRemove(syncKey(name));
  for (let i = 0; i < QUAR_SLOTS; i++) rawRemove(quarKey(name, i));
  for (let i = 0; i < 2; i++) rawRemove(loserKey(name, i));
  acct.delete(name);
}

/** Wipe EVERY local save on this device (all accounts + the legacy slot).
 *  A reset must use this: cloud saves migrate the old name-keyed character into
 *  the account slot but leave the original copy behind, so clearing only the
 *  active account lets that leftover be re-adopted on the next load — the wipe
 *  would silently undo itself. */
export function clearAllSaves(): void {
  try {
    for (const name of new Set([...readIndex(), ...listAccounts()])) wipeAccount(name);
    writeIndex([]);
    localStorage.removeItem(LEGACY_KEY);
    rawRemove(MARKER_KEY);
    void clearProfileMarker();
  } catch {
    /* nothing we can do; ignore */
  }
}

// ---- Resolving an unreadable save (the player's choice) ---------------------------------------
/** The player chose to start a new character over an unreadable save. The old bytes stay in quarantine. */
export function startNewOverUnreadable(): boolean {
  if (!current) return false;
  const name = current;
  const st = stateOf(name);
  for (const [key, label] of [[saveKey(name), "primary"], [bakKey(name), "backup"]] as const) {
    const t = rawGet(key);
    if (t !== null && !quarantine(name, t, "replaced by the player's choice", label)) return false; // never delete bytes we could not keep
  }
  rawRemove(saveKey(name)); rawRemove(bakKey(name));
  st.blocked = null; st.protect = null; st.rev = 0;
  setStatus({ state: "ok", reason: "" });
  return true;
}

/** Use a quarantined copy again, if it is readable now. Returns the load status after. */
export function restoreQuarantined(index: number): LoadStatus {
  if (!current) return "none";
  const q = listQuarantine(current)[index];
  if (!q) return "none";
  const d = decodeSlot(q.text);
  if (d.kind !== "ok") return "corrupt";
  return adoptSave(d.data, "restored from quarantine").ok ? "ok" : "corrupt";
}

/** The active account's primary slot exactly as stored (for downloading a save this build cannot read). */
export function rawPrimaryText(): string | null { return current ? rawGet(saveKey(current)) : null; }

// ---- Export / import (SD-4) -------------------------------------------------------------------
export function exportCurrent(): { ok: true; text: string; filename: string } | { ok: false; message: string } {
  if (!current) return { ok: false, message: "No character is open." };
  const r = loadSave(current);
  if (!r.data) return { ok: false, message: r.status === "none" ? "There is no saved progress to export yet." : "The saved progress is unreadable, so it cannot be exported as a save. Its raw bytes are kept in quarantine." };
  const nm = summarise(r.data).name.replace(/[^A-Za-z0-9_-]+/g, "_").slice(0, 32) || "character";
  return { ok: true, text: buildExport(r.data, summarise(r.data).name, Date.now()), filename: `varath-world-${nm}.json` };
}

/** Raw bytes of every quarantined copy as one downloadable text, so even unreadable data can be given to someone to repair. */
export function exportQuarantine(): string | null {
  const q = listQuarantine(current);
  return q.length === 0 ? null : JSON.stringify({ format: "varath-world-quarantine", copies: q }, null, 1);
}

export function previewImport(text: string): ImportCheck { return checkImport(text); }

/**
 * Replace the active account's save with already-validated data. Whatever is there now is first kept
 * under a backup key (never discarded silently). `reason` is recorded with the backup.
 */
export function adoptSave(blob: Record<string, unknown>, reason: string, meta?: { cloudRev?: number }): { ok: boolean; message: string } {
  if (!current) return { ok: false, message: "No character is open." };
  const name = current;
  const st = stateOf(name);
  // Keep what is there (valid or not) before touching it.
  for (const [key, label] of [[saveKey(name), "primary"], [bakKey(name), "backup"]] as const) {
    const t = rawGet(key);
    if (t !== null) quarantine(name, t, `kept before: ${reason}`, label);
  }
  st.blocked = null; st.protect = null;
  const body = stripMeta(blob);
  const ok = writeSave(body);
  if (!ok) return { ok: false, message: "Your device would not store the save (storage full or blocked). Nothing was changed." };
  if (meta?.cloudRev !== undefined) markSynced(st.rev, meta.cloudRev);
  return { ok: true, message: "Save adopted." };
}

/** Back up a copy that lost a reconcile, so it is never simply gone. */
export function keepLoser(blob: unknown, label: string): boolean {
  if (!current) return false;
  const name = current;
  const text = JSON.stringify({ at: Date.now(), label, save: blob });
  // Ring of two, oldest replaced.
  const a = rawGet(loserKey(name, 0)), b = rawGet(loserKey(name, 1));
  let slot = 0;
  if (a !== null && b !== null) { try { slot = (JSON.parse(a).at ?? 0) <= (JSON.parse(b).at ?? 0) ? 0 : 1; } catch { slot = 0; } }
  else if (a !== null) slot = 1;
  return rawSet(loserKey(name, slot), text);
}
export function listLosers(name: string | null = current): { at: number; label: string; save: unknown }[] {
  if (!name) return [];
  const out: { at: number; label: string; save: unknown }[] = [];
  for (let i = 0; i < 2; i++) { const r = rawGet(loserKey(name, i)); if (r) { try { const e = JSON.parse(r); out.push({ at: +e.at || 0, label: String(e.label ?? ""), save: e.save }); } catch { /* skip */ } } }
  return out.sort((x, y) => y.at - x.at);
}

// ---- Cloud lineage metadata (SD-6; the decision itself is saveCore.decideReconcile) -----------
export function currentMeta(name: string | null = current): SaveMeta | null {
  if (!name) return null;
  const r = loadSave(name);
  return r.meta;
}
export function readSynced(name: string | null = current): { localRev: number; cloudRev: number } | null {
  if (!name) return null;
  try {
    const o = JSON.parse(rawGet(syncKey(name)) ?? "null");
    return o && typeof o.localRev === "number" && typeof o.cloudRev === "number" ? { localRev: o.localRev, cloudRev: o.cloudRev } : null;
  } catch { return null; }
}
/** Record a successful sync: local revision `localRev` and cloud revision `cloudRev` hold the same progress. */
export function markSynced(localRev: number, cloudRev: number): void {
  if (!current) return;
  rawSet(syncKey(current), JSON.stringify({ localRev, cloudRev }));
}
/**
 * The blob to send to the cloud: the save stamped with its revision. The same content is first
 * written locally under that revision, so local and cloud agree exactly when the push succeeds
 * (then call markSynced(rev, rev)). `localOk` false means the local write failed: push if you like,
 * but do not record a sync.
 */
export function stampForCloud(blob: Record<string, unknown>): { blob: Record<string, unknown>; rev: number; localOk: boolean } {
  const localOk = writeSave(blob);
  const rev = stateOf(current ?? "").rev;
  return { blob: { ...stripMeta(blob), [META_KEY]: { rev, at: Date.now() } }, rev, localOk };
}
/** Split a cloud blob into its save and its revision (0 for a pre-V2 blob). */
export function parseCloudBlob(data: unknown): { blob: Record<string, unknown>; meta: SaveMeta } | null {
  if (typeof data !== "object" || data === null || Array.isArray(data)) return null;
  const d = data as Record<string, unknown>;
  const m = d[META_KEY] as Record<string, unknown> | undefined;
  return { blob: stripMeta(d), meta: { rev: typeof m?.["rev"] === "number" ? (m["rev"] as number) : 0, at: typeof m?.["at"] === "number" ? (m["at"] as number) : 0, sum: "" } };
}
export const summariseSave = summarise;
export type { SaveSummary };

// ---- Persistence request (SD-5) ---------------------------------------------------------------
let persistAsked = false;
/** True once the character has made meaningful progress (not a freshly created one). */
export function meaningfulProgress(blob: unknown): boolean {
  const s = summarise(blob);
  const playMs = (blob as { playMs?: number } | null)?.playMs ?? 0;
  return s.totalXp >= 200 || s.quests >= 1 || playMs >= 120_000;
}
/**
 * Ask the browser not to clear this site's storage, once, after meaningful progress. Returns the
 * honest result. `navigator.storage.persist()` may be granted silently, refused or missing; the
 * browser can still clear storage when the result is anything but "granted".
 */
export async function requestPersistence(): Promise<PersistResult> {
  if (persistAsked && status.persist !== "unknown") return status.persist;
  persistAsked = true;
  let r: PersistResult = "unsupported";
  try {
    const sm = navigator.storage;
    if (sm && typeof sm.persist === "function") {
      if (typeof sm.persisted === "function" && (await sm.persisted())) r = "granted";
      else r = (await sm.persist()) ? "granted" : "denied";
    }
  } catch { r = "unsupported"; }
  setStatus({ persist: r });
  return r;
}
/** Call from the autosave with the blob; asks at most once, only after meaningful progress. */
export function maybeRequestPersistence(blob: unknown): void {
  if (persistAsked || status.persist !== "unknown") return;
  if (meaningfulProgress(blob)) void requestPersistence();
}

// ---- "A profile existed on this device" marker (survives a localStorage-only clear) -----------
const MARKER_CACHE = "vw-profile-marker";
async function writeProfileMarker(): Promise<void> {
  try { if (typeof caches === "undefined") return; const c = await caches.open(MARKER_CACHE); await c.put("./profile-marker", new Response("1")); } catch { /* ignore */ }
}
async function clearProfileMarker(): Promise<void> {
  try { if (typeof caches !== "undefined") await caches.delete(MARKER_CACHE); } catch { /* ignore */ }
}
/**
 * True when this origin has held a saved profile before even though no save is readable now (the
 * browser or the player cleared localStorage but not the cache). Used to show an explicit "no save
 * found" screen instead of silently offering a brand-new character.
 */
export async function hadProfileBefore(): Promise<boolean> {
  if (rawGet(MARKER_KEY) === "1") return true;
  try { if (typeof caches !== "undefined") return await caches.has(MARKER_CACHE); } catch { /* ignore */ }
  return false;
}
