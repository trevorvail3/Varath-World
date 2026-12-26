/**
 * sims/storage.ts
 * ---------------
 * Checks that the game can boot when the browser blocks site storage.
 *
 *   npx tsx sims/storage.ts
 *
 * With "Block all cookies" (and in some in-app webviews) merely touching
 * `localStorage` throws a SecurityError. The display preferences read while the
 * Game and the Hud are built must fall back to their defaults instead, or the
 * player gets a blank page. This sim:
 *   1. makes `localStorage` throw on access and calls every boot-path reader;
 *   2. gives them a working store and checks saved values still come back
 *      (no behaviour change when storage works);
 *   3. scans loop.ts, hud.ts and prefs.ts for a `localStorage.getItem` that is
 *      not on a guarded line, so the bug cannot quietly come back.
 * Exits non-zero on failure.
 */

import { readFileSync, readdirSync } from "node:fs";
import { readPref } from "../src/client/storage.ts";
import {
  BRIGHT_KEY, DRAW_KEY, LOG_MIN_KEY, LOOT_KEY, PERF_KEY, UI_SCALE_KEY, ZOOM_KEY,
  readBrightness, readDrawDist, readLogMinimized, readLootLabels, readPerfMode, readUiScale, readZoom,
} from "../src/client/prefs.ts";

const fails: string[] = [];
const check = (ok: boolean, msg: string): void => { if (!ok) fails.push(msg); };

function setStorage(get: () => unknown): void {
  Object.defineProperty(globalThis, "localStorage", { configurable: true, get });
}

/** Run a reader; record a failure if it throws, otherwise return its value. */
function safe<T>(name: string, fn: () => T): T | undefined {
  try { return fn(); } catch (e) { fails.push(`${name} threw with storage blocked: ${String(e)}`); return undefined; }
}

// --- 1. Storage blocked: touching localStorage throws. --------------------------
{
  setStorage(() => { throw new Error("SecurityError: The operation is insecure."); });
  check(safe("readPref", () => readPref(ZOOM_KEY)) === null, "readPref should give null when storage is blocked");
  check(safe("readZoom", readZoom) === 1, "zoom should default to 1");
  check(safe("readDrawDist", readDrawDist) === Infinity, "draw distance should default to unlimited");
  check(safe("readLootLabels", readLootLabels) === true, "loot labels should default to on");
  check(safe("readPerfMode", readPerfMode) === false, "performance mode should default to off");
  check(safe("readUiScale", readUiScale) === 1, "interface size should default to 1");
  check(safe("readBrightness", readBrightness) === 1, "brightness should default to 1");
  check(safe("readLogMinimized", readLogMinimized) === false, "the log should default to open");

  // A getItem that throws (a storage object present but denied) is covered too.
  setStorage(() => ({ getItem: () => { throw new Error("SecurityError"); } }));
  check(safe("readZoom (getItem throws)", readZoom) === 1, "zoom should default to 1 when getItem throws");
}

// --- 2. Storage works: saved values still come back. ----------------------------
{
  const store = new Map<string, string>([
    [ZOOM_KEY, "1.5"], [DRAW_KEY, "20"], [LOOT_KEY, "0"], [PERF_KEY, "1"],
    [UI_SCALE_KEY, "1.2"], [BRIGHT_KEY, "1.4"], [LOG_MIN_KEY, "1"],
  ]);
  setStorage(() => ({ getItem: (k: string) => store.get(k) ?? null }));
  check(readZoom() === 1.5, `saved zoom lost: ${readZoom()}`);
  check(readDrawDist() === 20, `saved draw distance lost: ${readDrawDist()}`);
  check(readLootLabels() === false, "saved loot-labels-off lost");
  check(readPerfMode() === true, "saved performance mode lost");
  check(readUiScale() === 1.2, `saved interface size lost: ${readUiScale()}`);
  check(readBrightness() === 1.4, `saved brightness lost: ${readBrightness()}`);
  check(readLogMinimized() === true, "saved minimized log lost");

  // Out-of-range values still fall back to the defaults, as before.
  store.set(ZOOM_KEY, "99"); store.set(DRAW_KEY, "40"); store.set(UI_SCALE_KEY, "5"); store.set(BRIGHT_KEY, "0.1");
  check(readZoom() === 2.4, `zoom should clamp to 2.4, got ${readZoom()}`);
  check(readDrawDist() === Infinity, "draw distance at the max should mean unlimited");
  check(readUiScale() === 1, "an out-of-range interface size should fall back to 1");
  check(readBrightness() === 1, "an out-of-range brightness should fall back to 1");

  // Nothing saved yet: the defaults.
  store.clear();
  check(readZoom() === 1 && readDrawDist() === Infinity && readLootLabels() && !readPerfMode()
    && readUiScale() === 1 && readBrightness() === 1 && !readLogMinimized(), "fresh-device defaults changed");
}

// --- 3. No unguarded read left on the boot path. --------------------------------
for (const file of ["src/client/loop.ts", "src/client/hud.ts", "src/client/prefs.ts"]) {
  const lines = readFileSync(new URL(`../${file}`, import.meta.url), "utf8").split("\n");
  lines.forEach((line, i) => {
    if (line.includes("localStorage.getItem") && !/\btry\b/.test(line)) {
      fails.push(`${file}:${i + 1} reads localStorage without a guard — use readPref`);
    }
  });
}


// ======================================================================================
// V2 save safety (C1.1-C1.8). Run with `--negative` to point the same checks at the
// pre-change storage code (sims/legacy/storage-pre-c1.ts): that run MUST fail the tagged
// checks, proving the checks can detect the old behaviour.
// ======================================================================================
const NEGATIVE = process.argv.includes("--negative");
const tagFails = new Map<string, string[]>();
const tcheck = (tag: string, ok: boolean, msg: string): void => {
  if (!ok) { (tagFails.get(tag) ?? tagFails.set(tag, []).get(tag)!).push(msg); if (!NEGATIVE) fails.push(`[${tag}] ${msg}`); }
};
const counts: Record<string, number> = {};
const tick = (tag: string): void => { counts[tag] = (counts[tag] ?? 0) + 1; };
const T = (tag: string, ok: boolean, msg: string): void => { tick(tag); tcheck(tag, ok, msg); };

class FakeStorage implements Storage {
  map = new Map<string, string>();
  /** Max total UTF-16 bytes (keys + values); Infinity = unlimited. */
  quota = Infinity;
  /** When true every setItem throws (storage disabled). */
  throwAll = false;
  /** After this many successful setItem calls further ones silently do nothing (the process was killed). */
  killAfter = Infinity;
  sets = 0;
  get length(): number { return this.map.size; }
  clear(): void { this.map.clear(); }
  key(i: number): string | null { return [...this.map.keys()][i] ?? null; }
  getItem(k: string): string | null { return this.map.has(k) ? this.map.get(k)! : null; }
  removeItem(k: string): void { this.map.delete(k); }
  used(): number { let n = 0; for (const [k, v] of this.map) n += (k.length + v.length) * 2; return n; }
  setItem(k: string, v: string): void {
    if (this.throwAll) throw Object.assign(new Error("QuotaExceededError"), { name: "QuotaExceededError" });
    if (this.sets >= this.killAfter) return; // killed: this write never happens
    const before = this.map.has(k) ? (k.length + this.map.get(k)!.length) * 2 : 0;
    if (this.used() - before + (k.length + v.length) * 2 > this.quota) throw Object.assign(new Error("QuotaExceededError"), { name: "QuotaExceededError" });
    this.sets++;
    this.map.set(k, v);
  }
}
let fake = new FakeStorage();
const freshStore = (): FakeStorage => { fake = new FakeStorage(); Object.defineProperty(globalThis, "localStorage", { configurable: true, get: () => fake }); return fake; };
const setNavigatorStorage = (s: unknown): void => { Object.defineProperty(globalThis, "navigator", { configurable: true, value: { storage: s } }); };

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Api = any;
const api: Api = await import(NEGATIVE ? "./legacy/storage-pre-c1.ts" : "../src/client/storage.ts");
const core: Api = await import("../src/client/saveCore.ts");
const { hydratePlayer, serializePlayer } = await import("../src/core/save.ts");
const { content } = await import("../src/content/index.ts");
const { makeWorld, SimClock } = await import("./harness.ts");

const fixDir = new URL("./fixtures/", import.meta.url);
const fixtureNames = readdirSync(fixDir).filter((f) => f.endsWith(".json")).sort();
const fixture = (n: string): Record<string, unknown> => JSON.parse(readFileSync(new URL(n, fixDir), "utf8"));
const current = fixture("save-current-9022292.json");
const withProgress = (rev: number): Record<string, unknown> => ({ ...current, gold: 1000 + rev });

function section(name: string, fn: () => void): void {
  try { fn(); } catch (e) { tick(name); tcheck(name, false, `section threw: ${String((e as Error)?.stack ?? e).split("\n").slice(0, 3).join(" | ")}`); }
}

// --- C1.8: old-save fixture corpus loads with zero data loss ---------------------------------
section("C1.8", () => {
  const saved = new Set<string>();
  for (const n of fixtureNames) {
    const raw = fixture(n);
    const world = makeWorld(new SimClock(1));
    const ok = hydratePlayer(world, content, raw);
    T("C1.8", ok, `${n}: the unchanged loader refused the fixture`);
    const back = serializePlayer(world) as unknown as Record<string, unknown>;
    const rs = raw["skills"] as Record<string, number>, bs = back["skills"] as Record<string, number>;
    for (const id of Object.keys(rs)) T("C1.8", bs[id] === rs[id], `${n}: skill ${id} xp ${rs[id]} -> ${bs[id]}`);
    T("C1.8", back["gold"] === raw["gold"], `${n}: gold lost`);
    T("C1.8", JSON.stringify(back["inventory"]) === JSON.stringify(raw["inventory"]), `${n}: inventory changed`);
    T("C1.8", JSON.stringify(back["bank"]) === JSON.stringify(raw["bank"]), `${n}: bank changed`);
    T("C1.8", (back["appearance"] as { name: string }).name === (raw["appearance"] as { name: string }).name, `${n}: name changed`);
    T("C1.8", JSON.stringify(back["pos"]) === JSON.stringify(raw["pos"]), `${n}: position changed`);
    T("C1.8", raw["version"] === 1 && back["version"] === 1, `${n}: save version`);
    // And through the storage layer, as a pre-V2 slot with no metadata at all.
    freshStore(); api.setCurrentAccount("A");
    fake.setItem("varath-world-save-v1::A", JSON.stringify(raw));
    const r = api.loadSave?.("A");
    T("C1.8", r ? r.status === "ok" && JSON.stringify(r.data) === JSON.stringify(raw) : api.readSave() !== null, `${n}: storage layer did not return the fixture unchanged`);
    saved.add(n);
  }
  T("C1.8", saved.size >= 6, `fixture count ${saved.size} < 6`);
  console.log(`C1.8: ${fixtureNames.length} old-save fixtures loaded with zero data loss`);
});

// --- C1.1: a failed write is visible, retried next tick, cleared on success -------------------
section("C1.1", () => {
  freshStore(); api.setCurrentAccount("P");
  T("C1.1", api.writeSave(withProgress(1)) === true, "healthy write should return true");
  const st = (): { state: string; failures: number } => api.getSaveStatus?.() ?? { state: "missing", failures: 0 };
  T("C1.1", st().state === "ok", `status after a good write should be ok, got ${st().state}`);
  // throwing store
  fake.throwAll = true;
  const r1 = api.writeSave(withProgress(2));
  T("C1.1", r1 === false, "a throwing store must report failure (writeSave returned " + String(r1) + ")");
  T("C1.1", st().state === "unsaved", `a throwing store must set the not-saved indicator, status=${st().state}`);
  const r2 = api.writeSave(withProgress(3)); // the next autosave tick retries
  T("C1.1", r2 === false && st().failures >= 2, "the failure should persist and the retry be counted");
  fake.throwAll = false;
  T("C1.1", api.writeSave(withProgress(4)) === true && st().state === "ok", "success on retry must clear the indicator");
  // quota-full store
  fake.quota = fake.used() - 400;
  T("C1.1", api.writeSave(withProgress(5)) === false && st().state === "unsaved", "a quota-full store must set the indicator");
  fake.quota = Infinity;
  T("C1.1", api.writeSave(withProgress(6)) === true && st().state === "ok", "freeing space then retrying must clear the indicator");
  // an indicator listener is notified
  let seen = 0; const off = api.onSaveStatus?.(() => { seen++; }); fake.throwAll = true; api.writeSave(withProgress(7)); fake.throwAll = false; api.writeSave(withProgress(8)); off?.();
  T("C1.1", seen >= 2, `status listeners should fire on both transitions, fired ${seen}`);
});

// --- C1.2: an unreadable save is quarantined and never overwritten ----------------------------
section("C1.2", () => {
  freshStore(); api.setCurrentAccount("Q");
  const garbage = '{"version":1,"skills":{"mining":4';  // truncated JSON
  fake.setItem("varath-world-save-v1::Q", garbage);
  const load = api.loadSave?.("Q");
  T("C1.2", load?.status === "corrupt", `a truncated save must load as corrupt, got ${load?.status}`);
  const wrote = api.writeSave(withProgress(1));
  T("C1.2", fake.getItem("varath-world-save-v1::Q") === garbage, "the unreadable primary slot was overwritten by a new write");
  T("C1.2", wrote === false, "writes must be refused while the save is unreadable and unresolved");
  T("C1.2", api.getSaveStatus?.().state === "blocked", "status must say blocked so the player is told");
  const q = api.listQuarantine?.("Q") ?? [];
  T("C1.2", q.length === 1 && q[0].text === garbage, "the unreadable bytes must be kept under a quarantine key");
  api.loadSave?.("Q"); api.loadSave?.("Q");
  T("C1.2", (api.listQuarantine?.("Q") ?? []).length === 1, "re-reading must not duplicate the quarantine copy");
  // player chooses: start new -> only then may a write replace it, and the old bytes stay kept
  T("C1.2", api.startNewOverUnreadable?.() === true, "choosing start-new must succeed");
  T("C1.2", api.writeSave(withProgress(2)) === true, "after the player's choice writes are allowed");
  T("C1.2", (api.listQuarantine?.("Q") ?? []).some((e: { text: string }) => e.text === garbage), "the old bytes must still be in quarantine after start-new");
  // checksum damage (valid JSON, wrong sum) is also corrupt
  freshStore(); api.setCurrentAccount("Q2");
  api.writeSave(withProgress(3));
  const good = fake.getItem("varath-world-save-v1::Q2")!;
  fake.setItem("varath-world-save-v1::Q2", good.replace('"gold":1003', '"gold":9999999'));
  fake.removeItem("varath-aux-never"); // no-op
  const l2 = api.loadSave?.("Q2");
  T("C1.2", l2?.status === "recovered" && (l2.data as { gold: number }).gold === 1003, `a checksum-damaged primary must fall back to the backup slot, got ${l2?.status}`);
  // a newer-version save is kept and not overwritten
  freshStore(); api.setCurrentAccount("N");
  const newer = JSON.stringify({ ...current, version: 2 });
  fake.setItem("varath-world-save-v1::N", newer);
  const ln = api.loadSave?.("N");
  T("C1.2", ln?.status === "newer", `a save from a newer format must be reported as newer, got ${ln?.status}`);
  api.writeSave(withProgress(1));
  T("C1.2", fake.getItem("varath-world-save-v1::N") === newer, "a newer-format save was overwritten");
});

// --- C1.3: two-slot write, kill at every write boundary, newest valid slot loads --------------
section("C1.3", () => {
  freshStore(); api.setCurrentAccount("K");
  api.writeSave(withProgress(1));
  const prevGold = 1001;
  let bounds = 0;
  for (let n = 0; n <= 5; n++) {
    const store = freshStore(); api.setCurrentAccount("K");
    api.writeSave(withProgress(1));
    store.killAfter = store.sets + n; // die after n more successful setItems
    api.writeSave(withProgress(2));
    store.killAfter = Infinity;
    const r = api.loadSave?.("K");
    const gold = (r?.data as { gold?: number } | null)?.gold;
    bounds++;
    T("C1.3", r?.status === "ok" || r?.status === "recovered", `kill after ${n} writes: status ${r?.status}`);
    T("C1.3", gold === prevGold || gold === 1002, `kill after ${n} writes: loaded gold ${gold} is neither the old nor the new save`);
  }
  // slot rotation: both slots hold the newest, revisions strictly increase
  freshStore(); api.setCurrentAccount("K");
  let lastRev = 0;
  for (let i = 1; i <= 6; i++) {
    api.writeSave(withProgress(i));
    const p = JSON.parse(fake.getItem("varath-world-save-v1::K")!)._vw.rev as number;
    const b = JSON.parse(fake.getItem("varath-world-aux::bak::K")!)._vw.rev as number;
    T("C1.3", p > lastRev && b === p, `write ${i}: primary rev ${p}, backup rev ${b}, previous ${lastRev}`);
    lastRev = p;
  }
  // primary lost entirely: backup loads
  fake.removeItem("varath-world-save-v1::K");
  const rb = api.loadSave?.("K");
  T("C1.3", rb?.status === "recovered" && rb.source === "backup" && (rb.data as { gold: number }).gold === 1006, "a missing primary must load from the backup slot");
  // backup written FIRST: with the primary write refused, the newest data is in the backup slot
  freshStore(); api.setCurrentAccount("K");
  api.writeSave(withProgress(1));
  const realSet = fake.setItem.bind(fake);
  fake.setItem = (k: string, v: string): void => { if (k === "varath-world-save-v1::K") throw new Error("primary refused"); realSet(k, v); };
  api.writeSave(withProgress(9));
  fake.setItem = realSet;
  const rbk = api.loadSave?.("K");
  T("C1.3", (rbk?.data as { gold?: number } | null)?.gold === 1009, "the newest save must survive in the backup slot when the primary write fails");
  console.log(`C1.3: ${bounds} kill boundaries, always one valid slot`);
});

// --- C1.4: export / import round trip, tamper and version rejection ---------------------------
section("C1.4", () => {
  freshStore(); api.setCurrentAccount("E");
  api.writeSave(current);
  const ex = api.exportCurrent?.();
  T("C1.4", ex?.ok === true, "export of a healthy save must succeed");
  const text: string = ex?.text ?? "{}";
  const chk = api.previewImport?.(text);
  T("C1.4", chk?.ok === true && chk.summary.name === (current["appearance"] as { name: string }).name, "import preview must show the character");
  const before = JSON.stringify([...fake.map]);
  api.previewImport?.(text);
  T("C1.4", JSON.stringify([...fake.map]) === before, "previewing an import changed storage");
  // round trip byte-equal: import into a fresh device and export again
  freshStore(); api.setCurrentAccount("E");
  const ad = api.adoptSave?.(chk?.save, "test import");
  T("C1.4", ad?.ok === true, "adopting a validated import must succeed");
  const ex2 = api.exportCurrent?.();
  const a = JSON.parse(text), b = JSON.parse(ex2?.text ?? "{}");
  T("C1.4", JSON.stringify(a.save) === JSON.stringify(b.save) && a.sum === b.sum, "round trip must be byte-equal on the save and its checksum");
  T("C1.4", JSON.stringify(b.save) === JSON.stringify(current), "the round-tripped save differs from the original fixture");
  // tampered
  const tampered = text.replace('"gold": 12345', '"gold": 99999999');
  T("C1.4", tampered !== text, "test setup: tamper edit did not apply");
  const tc = api.previewImport?.(tampered);
  T("C1.4", tc?.ok === false && tc.why === "tampered", `a tampered file must be rejected, got ${JSON.stringify(tc)?.slice(0, 80)}`);
  // wrong versions and junk
  const wrongFmt = JSON.stringify({ ...JSON.parse(text), formatVersion: 99 });
  T("C1.4", api.previewImport?.(wrongFmt)?.ok === false && api.previewImport?.(wrongFmt)?.why === "wrong-format", "a newer export format must be rejected with a message");
  const newerSave = { ...current, version: 2 };
  const nf = JSON.stringify({ format: "varath-world-save", formatVersion: 1, saveVersion: 2, exportedAt: 0, name: "x", sum: core.sha256Hex(core.canonical(newerSave)), save: newerSave });
  T("C1.4", api.previewImport?.(nf)?.ok === false && api.previewImport?.(nf)?.why === "newer", "a save from a newer game version must be rejected");
  T("C1.4", api.previewImport?.("not json")?.ok === false && api.previewImport?.("{}")?.ok === false, "junk must be rejected");
  // import never silently discards what is there
  freshStore(); api.setCurrentAccount("E");
  api.writeSave(withProgress(7));
  api.adoptSave?.(chk?.save, "test import");
  T("C1.4", (api.listQuarantine?.("E") ?? []).some((e: { text: string }) => e.text.includes('"gold":1007')), "the save replaced by an import must be kept as a backup");
  // SHA-256 known answers
  T("C1.4", core.sha256Hex("abc") === "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad", "sha256('abc')");
  T("C1.4", core.sha256Hex("") === "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855", "sha256('')");
});

// --- C1.5: ask for persistence after meaningful progress, honest result ------------------------
section("C1.5", () => {
  const fresh = { ...current, skills: {}, questsDone: [], playMs: 1000 };
  T("C1.5", api.meaningfulProgress?.(fresh) === false, "a brand-new character is not meaningful progress");
  T("C1.5", api.meaningfulProgress?.(current) === true, "a played character is meaningful progress");
});
async function persistChecks(): Promise<void> {
  for (const mode of ["granted", "denied", "unsupported"] as const) {
    let asked = 0;
    setNavigatorStorage(mode === "unsupported" ? undefined : { persisted: async () => false, persist: async () => { asked++; return mode === "granted"; } });
    // a fresh module instance per mode: persistence is asked once per page load
    const m: Api = await import((NEGATIVE ? "./legacy/storage-pre-c1.ts" : "../src/client/storage.ts") + `?persist=${mode}`);
    const r = await m.requestPersistence?.();
    T("C1.5", r === mode, `persist ${mode}: result ${r}`);
    T("C1.5", m.getSaveStatus?.().persist === mode, `persist ${mode}: status not recorded`);
    if (mode !== "unsupported") { await m.requestPersistence?.(); T("C1.5", asked === 1, `persist ${mode}: asked ${asked} times`); }
  }
  setNavigatorStorage(undefined);
}

// --- C1.6: local/cloud reconcile policy ------------------------------------------------------
section("C1.6", () => {
  const mk = (gold: number, rev: number): { blob: Record<string, unknown>; meta: { rev: number; at: number; sum: string } } => ({ blob: { ...current, gold }, meta: { rev, at: 0, sum: "" } });
  const d = (local: ReturnType<typeof mk> | null, cloud: ReturnType<typeof mk> | null, synced: { localRev: number; cloudRev: number } | null, cloudRead = true): string =>
    { const r = core.decideReconcile({ local, cloud, cloudRead, synced }); return `${r.action}:${r.why}`; };
  // equal
  T("C1.6", d(mk(5, 3), mk(5, 3), { localRev: 3, cloudRev: 3 }) === "none:in-sync", "equal copies are in sync");
  T("C1.6", d(mk(5, 4), { ...mk(5, 3), blob: { ...mk(5, 3).blob, playMs: 1 } }, null) === "none:in-sync", "play time alone is not a difference");
  // one missing
  T("C1.6", d(null, mk(5, 3), null) === "pull:local-missing", "local missing -> pull");
  T("C1.6", d(mk(5, 3), null, null) === "push:cloud-missing", "cloud missing -> push");
  T("C1.6", d(null, null, null) === "none:nothing-anywhere", "nothing anywhere");
  // fast-forward both ways
  T("C1.6", d(mk(6, 5), mk(5, 3), { localRev: 3, cloudRev: 3 }) === "push:local-ahead", "local moved, cloud unchanged -> push");
  T("C1.6", d(mk(5, 3), mk(8, 6), { localRev: 3, cloudRev: 3 }) === "pull:cloud-ahead", "cloud moved, local unchanged -> pull");
  // both newer / diverged: never silent
  T("C1.6", d(mk(6, 5), mk(8, 6), { localRev: 3, cloudRev: 3 }) === "ask:diverged", "both moved -> ask");
  T("C1.6", d(mk(6, 5), mk(8, 6), null) === "ask:unknown-lineage", "unknown lineage with different progress -> ask");
  T("C1.6", d(mk(6, 0), mk(8, 0), null) === "ask:unknown-lineage", "two pre-V2 copies that differ -> ask");
  T("C1.6", d(mk(5, 3), mk(8, 3), { localRev: 3, cloudRev: 3 }) === "ask:diverged", "neither moved yet different -> ask, not guess");
  // a failed cloud read forbids any cloud write and any decision to overwrite
  T("C1.6", d(mk(6, 5), mk(5, 3), { localRev: 3, cloudRev: 3 }, false) === "none:cloud-unreadable", "a failed read must not lead to a push");
  T("C1.6", core.cloudWriteAllowed(false, false) === false && core.cloudWriteAllowed(true, true) === false && core.cloudWriteAllowed(true, false) === true, "cloud write only after a successful read, never after a wipe");
  // wall clock never decides: later timestamp on the diverged side changes nothing
  const later = mk(6, 5); later.meta.at = Date.now() + 1e9;
  T("C1.6", d(later, mk(8, 6), { localRev: 3, cloudRev: 3 }) === "ask:diverged", "the clock must not decide a diverged pair");
  // loser backup + sync records through storage
  freshStore(); api.setCurrentAccount("R");
  T("C1.6", api.writeSave(withProgress(1)) === true, "setup write");
  T("C1.6", api.keepLoser?.({ ...current, gold: 7 }, "cloud copy replaced by choice") === true && (api.listLosers?.("R") ?? []).length === 1, "the loser must be backed up");
  api.keepLoser?.({ ...current, gold: 8 }, "x"); api.keepLoser?.({ ...current, gold: 9 }, "y");
  T("C1.6", (api.listLosers?.("R") ?? []).length === 2, "the loser ring keeps two");
  const st = api.stampForCloud?.(withProgress(2));
  T("C1.6", st?.localOk === true && st.rev >= 2 && st.blob._vw.rev === st.rev, "stamping for the cloud writes locally under the same revision");
  api.markSynced?.(st.rev, st.rev);
  T("C1.6", JSON.stringify(api.readSynced?.("R")) === JSON.stringify({ localRev: st.rev, cloudRev: st.rev }), "sync record round trip");
  const pc = api.parseCloudBlob?.(st.blob);
  T("C1.6", pc?.meta.rev === st.rev && pc.blob._vw === undefined, "cloud blob parse splits metadata off");
  T("C1.6", api.parseCloudBlob?.({ ...current })?.meta.rev === 0, "a pre-V2 cloud blob has revision 0");
});

// --- C1.7: quota awareness ------------------------------------------------------------------
section("C1.7", () => {
  freshStore(); api.setCurrentAccount("Z");
  api.writeSave(withProgress(1));
  const saveBytes = fake.used();
  // fill with cache keys until nearly full; room for a save only if caches are evicted
  const fill = (prefix: string, n: number, size: number): void => { for (let i = 0; i < n; i++) fake.setItem(`${prefix}${i}`, "x".repeat(size)); };
  fill("varath-art-cache::", 40, 1000);
  fake.quota = fake.used() + 50; // essentially full
  const ok = api.writeSave(withProgress(2));
  T("C1.7", ok === true, "the save write must succeed even when caches filled the store");
  T("C1.7", fake.getItem("varath-world-save-v1::Z")?.includes('"gold":1002') === true, "the new save must be what is stored");
  // preferences are never evicted
  freshStore(); api.setCurrentAccount("Z");
  api.writeSave(withProgress(1));
  fake.setItem("varath-zoom", "1.5"); fill("varath-art-cache::", 30, 1000);
  fake.quota = fake.used() + 30;
  api.writeSave(withProgress(3));
  T("C1.7", fake.getItem("varath-zoom") === "1.5", "a preference key was evicted");
  // estimate threshold: warn at 80 % of the measured quota
  const at = (f: number): boolean => core.evaluateQuota(Math.round(f * 1000), 1000).warn;
  T("C1.7", !at(0.79) && at(0.8) && at(0.95), "warning must fire at the 80 % ESTIMATE threshold");
  T("C1.7", core.QUOTA_WARN_FRACTION === 0.8, "threshold constant");
  // the live estimate reaches the status through a save
  freshStore(); api.setCurrentAccount("Z");
  api.writeSave(withProgress(1));
  fake.quota = Infinity; fill("other-", 1, 2_200_000); // ~4.4 MB of UTF-16
  api.writeSave(withProgress(2));
  T("C1.7", api.getSaveStatus?.().quota?.warn === true, `a store at ~${Math.round((api.getSaveStatus?.().quota?.fraction ?? 0) * 100)}% of the 5 MB fallback must warn`);
  void saveBytes;
});
async function quotaMeasured(): Promise<void> {
  setNavigatorStorage({ estimate: async () => ({ usage: 800, quota: 1000 }) });
  const q = await api.measureQuota?.();
  T("C1.7", q?.measured === true && q.warn === true, "a browser-measured 80 % usage must warn");
  setNavigatorStorage({ estimate: async () => ({ usage: 100, quota: 1000 }) });
  const q2 = await api.measureQuota?.();
  T("C1.7", q2?.warn === false, "10 % must not warn");
  setNavigatorStorage(undefined);
}

// --- C1.17 (storage level): damaged / missing / full saves are never silently a new profile ----
section("C1.17", () => {
  // d: corrupt save offline: load says corrupt (not none), restore-from-backup available
  freshStore(); api.setCurrentAccount("__offline__");
  api.writeSave(withProgress(1)); api.writeSave(withProgress(2));
  fake.setItem("varath-world-save-v1::__offline__", "}{garbage");
  const r = api.loadSave?.("__offline__");
  T("C1.17", r?.status === "recovered" && (r.data as { gold: number }).gold === 1002, `corrupt primary with a good backup should recover, got ${r?.status}`);
  fake.setItem("varath-world-aux::bak::__offline__", "}{garbage2");
  const r2 = api.loadSave?.("__offline__");
  T("C1.17", r2?.status === "corrupt", `both slots damaged must be corrupt, never none/new profile, got ${r2?.status}`);
  T("C1.17", (api.listQuarantine?.("__offline__") ?? []).length === 2, "both damaged slots quarantined");
  // e: storage cleared -> none (the UI uses the profile marker to say "no save found")
  freshStore(); api.setCurrentAccount("__offline__");
  T("C1.17", api.loadSave?.("__offline__")?.status === "none", "an empty device loads as none");
  // reset really wipes every slot (a reset must not resurrect through the backup)
  freshStore(); api.setCurrentAccount("W"); api.writeSave(withProgress(1)); api.clearAllSaves();
  T("C1.17", api.loadSave?.("W")?.status === "none" && [...fake.map.keys()].every((k) => !k.includes("::W")), "reset must remove both slots");
  // index lost but saves present: still discovered
  freshStore(); api.setCurrentAccount("Idx"); api.writeSave(withProgress(1)); fake.removeItem("varath-world-accounts");
  T("C1.17", (api.listAccounts() as string[]).includes("Idx"), "saves must be rediscovered when the account index is lost");
});

// --- run -------------------------------------------------------------------------------------
await persistChecks();
await quotaMeasured();

if (NEGATIVE) {
  const must = ["C1.1", "C1.2", "C1.7"];
  const missed = must.filter((t) => !(tagFails.get(t)?.length));
  for (const [t, f] of tagFails) console.log(`negative control: [${t}] failed ${f.length} check(s) against the pre-change code, e.g. ${f[0]}` + (process.env.VERBOSE ? "\n    " + f.join("\n    ") : ""));
  if (missed.length) { console.error(`NEGATIVE CONTROL FAILED: pre-change code passed all ${missed.join(", ")} checks`); process.exit(1); }
  console.log("negative control OK: the pre-change storage code fails the C1.1, C1.2 and C1.7 checks");
  process.exit(0);
}
console.log("checks run: " + Object.entries(counts).map(([k, v]) => `${k}=${v}`).join(" "));

if (fails.length) {
  console.error(`\nFAIL (${fails.length}):`);
  for (const f of fails) console.error("  " + f);
  process.exit(1);
}
console.log("storage blocked: every boot-path preference falls back to its default\nOK");
export {};
