/**
 * src/client/saveCore.ts
 * ----------------------
 * Pure save-safety policy (no DOM, no localStorage, no clock of its own), so every rule can be
 * tested headlessly by `sims/storage.ts`.
 *
 * The save BLOB (shape, validation, migration) still belongs to src/core/save.ts and is unchanged;
 * SAVE_VERSION is not bumped. This module only wraps a blob in ADDITIVE metadata (`_vw`) so the
 * client can tell a good copy from a damaged one and a newer copy from an older one:
 *
 *   _vw = { rev, at, sum }
 *     rev  write counter of the lineage this blob belongs to (0 = a pre-V2 save with no metadata)
 *     at   wall-clock ms of the write (informational only: never used to decide a winner)
 *     sum  SHA-256 (hex) of the canonical JSON of the blob WITHOUT `_vw` (accident detection, not
 *          tamper-proof: the client holds no secret, so a determined player can recompute it)
 *
 * Old saves have no `_vw`; they are accepted when plausible. hydratePlayer ignores unknown fields,
 * so a wrapped blob loads in older builds too.
 */

import { SAVE_VERSION } from "../core/save.ts";

export const META_KEY = "_vw";
export interface SaveMeta { rev: number; at: number; sum: string }

// ---- SHA-256 (synchronous; the save path is synchronous, so SubtleCrypto cannot be used) ------
const K = new Uint32Array([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5, 0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da, 0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
]);

function utf8(s: string): Uint8Array {
  return new TextEncoder().encode(s);
}

export function sha256Hex(text: string): string {
  const msg = utf8(text);
  const bitLen = msg.length * 8;
  const padded = new Uint8Array(((msg.length + 9 + 63) >> 6) << 6);
  padded.set(msg);
  padded[msg.length] = 0x80;
  const dv = new DataView(padded.buffer);
  dv.setUint32(padded.length - 8, Math.floor(bitLen / 0x100000000));
  dv.setUint32(padded.length - 4, bitLen >>> 0);
  const h = new Uint32Array([0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19]);
  const w = new Uint32Array(64);
  const rotr = (x: number, n: number): number => (x >>> n) | (x << (32 - n));
  for (let off = 0; off < padded.length; off += 64) {
    for (let i = 0; i < 16; i++) w[i] = dv.getUint32(off + i * 4);
    for (let i = 16; i < 64; i++) {
      const s0 = rotr(w[i - 15]!, 7) ^ rotr(w[i - 15]!, 18) ^ (w[i - 15]! >>> 3);
      const s1 = rotr(w[i - 2]!, 17) ^ rotr(w[i - 2]!, 19) ^ (w[i - 2]! >>> 10);
      w[i] = (w[i - 16]! + s0 + w[i - 7]! + s1) >>> 0;
    }
    let [a, b, c, d, e, f, g, hh] = [h[0]!, h[1]!, h[2]!, h[3]!, h[4]!, h[5]!, h[6]!, h[7]!];
    for (let i = 0; i < 64; i++) {
      const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
      const ch = (e & f) ^ (~e & g);
      const t1 = (hh + S1 + ch + K[i]! + w[i]!) >>> 0;
      const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const t2 = (S0 + maj) >>> 0;
      hh = g; g = f; f = e; e = (d + t1) >>> 0; d = c; c = b; b = a; a = (t1 + t2) >>> 0;
    }
    h[0] = (h[0]! + a) >>> 0; h[1] = (h[1]! + b) >>> 0; h[2] = (h[2]! + c) >>> 0; h[3] = (h[3]! + d) >>> 0;
    h[4] = (h[4]! + e) >>> 0; h[5] = (h[5]! + f) >>> 0; h[6] = (h[6]! + g) >>> 0; h[7] = (h[7]! + hh) >>> 0;
  }
  return Array.from(h, (x) => x.toString(16).padStart(8, "0")).join("");
}

// ---- Canonical JSON (sorted keys) so the checksum does not depend on key order ---------------
export function canonical(v: unknown): string {
  if (Array.isArray(v)) return "[" + v.map((x) => canonical(x === undefined ? null : x)).join(",") + "]";
  if (v && typeof v === "object") {
    const o = v as Record<string, unknown>;
    return "{" + Object.keys(o).filter((k) => o[k] !== undefined).sort().map((k) => JSON.stringify(k) + ":" + canonical(o[k])).join(",") + "}";
  }
  return JSON.stringify(v) ?? "null";
}

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);

/** The blob with any `_vw` removed (a shallow copy; the input is not mutated). */
export function stripMeta(blob: Record<string, unknown>): Record<string, unknown> {
  const { [META_KEY]: _m, ...rest } = blob;
  return rest;
}

export function checksumOf(blob: Record<string, unknown>): string {
  return sha256Hex(canonical(stripMeta(blob)));
}

/** Wrap a blob with fresh metadata. Returns the exact text to store. */
export function encodeSlot(blob: unknown, rev: number, at: number): string {
  const body = isRecord(blob) ? stripMeta(blob) : {};
  const meta: SaveMeta = { rev, at, sum: sha256Hex(canonical(body)) };
  return JSON.stringify({ ...body, [META_KEY]: meta });
}

export type SlotRead =
  | { kind: "missing" }
  | { kind: "ok"; data: Record<string, unknown>; meta: SaveMeta; text: string }
  | { kind: "newer"; version: number; text: string }
  | { kind: "corrupt"; reason: string; text: string };

/** Classify one stored slot. `text` is exactly what localStorage returned (null = key absent). */
export function decodeSlot(text: string | null): SlotRead {
  if (text === null || text === "") return text === "" ? { kind: "corrupt", reason: "empty", text: "" } : { kind: "missing" };
  let parsed: unknown;
  try { parsed = JSON.parse(text); } catch { return { kind: "corrupt", reason: "not valid JSON", text }; }
  if (!isRecord(parsed)) return { kind: "corrupt", reason: "not a save object", text };
  const rawMeta = parsed[META_KEY];
  const data = stripMeta(parsed);
  let meta: SaveMeta = { rev: 0, at: 0, sum: "" };
  if (rawMeta !== undefined) {
    if (!isRecord(rawMeta) || typeof rawMeta["rev"] !== "number" || typeof rawMeta["sum"] !== "string") {
      return { kind: "corrupt", reason: "unreadable save metadata", text };
    }
    meta = { rev: rawMeta["rev"] as number, at: typeof rawMeta["at"] === "number" ? (rawMeta["at"] as number) : 0, sum: rawMeta["sum"] as string };
    if (checksumOf(data) !== meta.sum) return { kind: "corrupt", reason: "checksum mismatch (the save was altered or damaged)", text };
  }
  const v = data["version"];
  if (typeof v === "number" && v > SAVE_VERSION) return { kind: "newer", version: v, text };
  if (typeof v !== "number" || v < 1) return { kind: "corrupt", reason: "no save version", text };
  if (!isRecord(data["skills"])) return { kind: "corrupt", reason: "no skills block", text };
  return { kind: "ok", data, meta, text };
}

export type Pick =
  | { status: "none" }
  | { status: "ok" | "recovered"; slot: "primary" | "backup"; data: Record<string, unknown>; meta: SaveMeta; damaged: string[] }
  | { status: "corrupt"; damaged: string[]; reason: string }
  | { status: "newer"; version: number; slot: "primary" | "backup" };

/**
 * Choose what to load from the two slots. Newest valid slot wins (higher rev; a tie prefers the
 * primary). A damaged slot never wins and is reported so the caller can quarantine it. Nothing here
 * ever returns "none" when ANY slot holds bytes: unreadable data is `corrupt`, not "no save".
 */
export function pickSlot(primary: SlotRead, backup: SlotRead): Pick {
  const damaged: string[] = [];
  if (primary.kind === "corrupt") damaged.push("primary");
  if (backup.kind === "corrupt") damaged.push("backup");
  const p = primary.kind === "ok" ? primary : null;
  const b = backup.kind === "ok" ? backup : null;
  if (p || b) {
    // A newer-build slot beside a valid older one: the newer build owns the character, do not downgrade.
    if (primary.kind === "newer") return { status: "newer", version: primary.version, slot: "primary" };
    if (backup.kind === "newer") return { status: "newer", version: backup.version, slot: "backup" };
    const useBackup = b !== null && (p === null || b.meta.rev > p.meta.rev);
    const w = (useBackup ? b : p)!;
    return {
      status: damaged.length > 0 || useBackup && p === null ? "recovered" : "ok",
      slot: useBackup ? "backup" : "primary",
      data: w.data, meta: w.meta, damaged,
    };
  }
  if (primary.kind === "newer") return { status: "newer", version: primary.version, slot: "primary" };
  if (backup.kind === "newer") return { status: "newer", version: backup.version, slot: "backup" };
  if (damaged.length > 0) {
    const r = primary.kind === "corrupt" ? primary.reason : backup.kind === "corrupt" ? backup.reason : "damaged";
    return { status: "corrupt", damaged, reason: r };
  }
  return { status: "none" };
}

// ---- Export / import file (SD-4) --------------------------------------------------------------
export const EXPORT_FORMAT = "varath-world-save";
export const EXPORT_FORMAT_VERSION = 1;

export interface ExportFile {
  format: typeof EXPORT_FORMAT;
  formatVersion: number;
  saveVersion: number;
  exportedAt: number;
  name: string;
  sum: string;
  save: Record<string, unknown>;
}

export function buildExport(blob: Record<string, unknown>, name: string, at: number): string {
  const save = stripMeta(blob);
  const file: ExportFile = {
    format: EXPORT_FORMAT, formatVersion: EXPORT_FORMAT_VERSION,
    saveVersion: typeof save["version"] === "number" ? (save["version"] as number) : SAVE_VERSION,
    exportedAt: at, name, sum: sha256Hex(canonical(save)), save,
  };
  return JSON.stringify(file, null, 1);
}

export type ImportCheck =
  | { ok: true; save: Record<string, unknown>; name: string; exportedAt: number; summary: SaveSummary }
  | { ok: false; why: "unreadable" | "not-a-save" | "wrong-format" | "tampered" | "newer" | "invalid"; message: string };

/** Validate an export file BEFORE anything is replaced. Pure: it replaces nothing. */
export function checkImport(text: string): ImportCheck {
  let f: unknown;
  try { f = JSON.parse(text); } catch { return { ok: false, why: "unreadable", message: "That file is not readable JSON, so nothing was changed." }; }
  if (!isRecord(f) || f["format"] !== EXPORT_FORMAT) return { ok: false, why: "not-a-save", message: "That file is not a Varath World save export, so nothing was changed." };
  if (typeof f["formatVersion"] !== "number" || f["formatVersion"] > EXPORT_FORMAT_VERSION) {
    return { ok: false, why: "wrong-format", message: "That export was made by a newer version of the game. Update the game first, then import it. Nothing was changed." };
  }
  const save = f["save"];
  if (!isRecord(save) || typeof f["sum"] !== "string") return { ok: false, why: "not-a-save", message: "That file has no save inside it, so nothing was changed." };
  if (sha256Hex(canonical(save)) !== f["sum"]) return { ok: false, why: "tampered", message: "That file's checksum does not match its contents: it was edited or damaged. Nothing was changed." };
  const dec = decodeSlot(JSON.stringify(save));
  if (dec.kind === "newer") return { ok: false, why: "newer", message: `That save is from a newer version of the game (save format ${dec.version}). Update the game first. Nothing was changed.` };
  if (dec.kind !== "ok") return { ok: false, why: "invalid", message: "That save is not in a form this game can load, so nothing was changed." };
  return {
    ok: true, save: dec.data,
    name: typeof f["name"] === "string" ? f["name"] : "",
    exportedAt: typeof f["exportedAt"] === "number" ? f["exportedAt"] : 0,
    summary: summarise(dec.data),
  };
}

// ---- Preview card -----------------------------------------------------------------------------
export interface SaveSummary { name: string; totalXp: number; quests: number; playHours: number; mode: string; gold: number; rev: number }

export function summarise(blob: unknown, meta?: SaveMeta): SaveSummary {
  const d = isRecord(blob) ? blob : {};
  const look = isRecord(d["appearance"]) ? d["appearance"] : {};
  const skills = isRecord(d["skills"]) ? d["skills"] : {};
  let totalXp = 0;
  for (const v of Object.values(skills)) if (typeof v === "number" && Number.isFinite(v)) totalXp += v;
  const m = isRecord(d[META_KEY]) ? (d[META_KEY] as Record<string, unknown>) : null;
  return {
    name: typeof look["name"] === "string" && look["name"].trim() !== "" ? (look["name"] as string) : "Unnamed character",
    totalXp: Math.round(totalXp),
    quests: Array.isArray(d["questsDone"]) ? d["questsDone"].length : 0,
    playHours: typeof d["playMs"] === "number" ? Math.floor((d["playMs"] as number) / 360_000) / 10 : 0,
    mode: typeof d["mode"] === "string" ? (d["mode"] as string) : "standard",
    gold: typeof d["gold"] === "number" ? (d["gold"] as number) : 0,
    rev: meta?.rev ?? (m && typeof m["rev"] === "number" ? (m["rev"] as number) : 0),
  };
}

// ---- Local / cloud reconcile policy (SD-6) ---------------------------------------------------
export interface ReconcileInput {
  /** The local copy, or null when this device has none. */
  local: { blob: Record<string, unknown>; meta: SaveMeta } | null;
  /** The cloud copy as read; `null` ONLY when the cloud answered and holds nothing. */
  cloud: { blob: Record<string, unknown>; meta: SaveMeta } | null;
  /** True only when the cloud read succeeded. A failed read is `false` and forbids every cloud write. */
  cloudRead: boolean;
  /** The local and cloud revisions at the last successful sync (null: never synced, or unknown lineage). */
  synced: { localRev: number; cloudRev: number } | null;
}

export type ReconcileDecision =
  | { action: "none"; why: "nothing-anywhere" | "in-sync" | "cloud-unreadable" }
  | { action: "pull"; why: "local-missing" | "cloud-ahead" }
  | { action: "push"; why: "cloud-missing" | "local-ahead" }
  | { action: "ask"; why: "diverged" | "unknown-lineage" };

/** Content equality ignoring the fields that tick every frame (play time) and position. */
export function sameProgress(a: Record<string, unknown>, b: Record<string, unknown>): boolean {
  const drop = (x: Record<string, unknown>): string => {
    const { playMs: _p, pos: _pos, [META_KEY]: _m, ...rest } = x;
    return canonical(rest);
  };
  return drop(a) === drop(b);
}

/**
 * Decide what to do with a local and a cloud copy. NEVER decides by wall-clock; NEVER lets a failed
 * cloud read lead to a cloud write; and whenever both sides hold different progress it cannot
 * order (both moved since the last sync, or the lineage is unknown) it stops and asks: the caller
 * must back up the side that is not kept.
 */
export function decideReconcile(i: ReconcileInput): ReconcileDecision {
  if (!i.cloudRead) return { action: "none", why: "cloud-unreadable" };
  if (!i.local && !i.cloud) return { action: "none", why: "nothing-anywhere" };
  if (!i.local) return { action: "pull", why: "local-missing" };
  if (!i.cloud) return { action: "push", why: "cloud-missing" };
  if (sameProgress(i.local.blob, i.cloud.blob)) return { action: "none", why: "in-sync" };
  if (!i.synced) return { action: "ask", why: "unknown-lineage" };
  const localMoved = i.local.meta.rev !== i.synced.localRev;
  const cloudMoved = i.cloud.meta.rev !== i.synced.cloudRev;
  if (!localMoved && cloudMoved) return { action: "pull", why: "cloud-ahead" };
  if (localMoved && !cloudMoved) return { action: "push", why: "local-ahead" };
  return { action: "ask", why: "diverged" };
}

/** A cloud write is allowed only after a SUCCESSFUL cloud read this session (DEF-31 core rule). */
export function cloudWriteAllowed(cloudReadOk: boolean, wiped: boolean): boolean {
  return cloudReadOk && !wiped;
}

// ---- Quota awareness (SD-7) -------------------------------------------------------------------
/** ESTIMATE threshold, not a measured browser limit: warn at 80 % of the measured quota. */
export const QUOTA_WARN_FRACTION = 0.8;
/** Used only when the browser cannot measure its quota. localStorage commonly allows about 5 MB (ESTIMATE). */
export const LOCALSTORAGE_FALLBACK_QUOTA = 5 * 1024 * 1024;

export interface QuotaState { usage: number; quota: number; fraction: number; warn: boolean; measured: boolean }

export function evaluateQuota(usage: number, quota: number | null): QuotaState {
  const measured = quota !== null && quota > 0;
  const q = measured ? (quota as number) : LOCALSTORAGE_FALLBACK_QUOTA;
  const fraction = q > 0 ? usage / q : 0;
  return { usage, quota: q, fraction, warn: fraction >= QUOTA_WARN_FRACTION, measured };
}

/** Approximate bytes a localStorage store holds (UTF-16: 2 bytes per code unit, keys included). */
export function approxStoreBytes(entries: Iterable<[string, string]>): number {
  let n = 0;
  for (const [k, v] of entries) n += (k.length + v.length) * 2;
  return n;
}
