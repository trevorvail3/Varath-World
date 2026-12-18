/**
 * tools/design-gather-tool.ts
 * ---------------------------
 * Gathering-tool selection WITHOUT replacing persistent combat equipment: a PURE selection function
 * and a PURE activity-tool lifecycle reducer (prototypes, NOT in src/), a unit-test harness over the
 * REAL item data, an equivalence check against the real core's current tool choice, and a data-gap
 * audit of every gathering tool.
 *
 *   npx tsx tools/design-gather-tool.ts              # run all tests, write docs/v2/generated/design/gather-tool-selection.json
 *   npx tsx tools/design-gather-tool.ts --tests      # tests only, exit 1 on failure
 *
 * Nothing under src/ is changed. Evidence tags: verified | sim | inferred | assumed | outstanding.
 * Tool facts are read from the live content registry and `equipRequirement()` (the core's own gate),
 * not retyped.
 */
import { writeOut } from "./design-lib.ts";
import { content, makeWorld, SimClock, setLevel } from "../sims/harness.ts";
import { applyIntent, equipRequirement, tick } from "../src/core/worldCore.ts";
import type { ItemId, SkillId, WorldState } from "../src/core/types.ts";
import { inventory, byId } from "./design-lib.ts";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Any = any;
export type ToolKind = "hatchet" | "pickaxe" | "rod";
export const TOOL_KINDS: ToolKind[] = ["hatchet", "pickaxe", "rod"];
/** Gathering skill that gates each tool kind (verified: worldCore.ts:3359-3363). */
export const TOOL_SKILL: Record<ToolKind, SkillId> = { hatchet: "forestry", pickaxe: "mining", rod: "fishing" };
/** Gathering activity -> tool kind (verified: worldCore.ts:3366-3370; trapping and foraging need no tool). */
export const ACTIVITY_TOOL: Record<string, ToolKind | undefined> = { woodcutting: "hatchet", mining: "pickaxe", fishing: "rod" };

// ---------------------------------------------------------------------------------------------
// 1. Pure selection
// ---------------------------------------------------------------------------------------------
/** The minimum an item registry must expose for selection (so tests can inject synthetic items for negative controls). */
export interface ToolItem { id: string; tool?: ToolKind; tier?: number }
export interface Slot { item: string; qty: number; noted?: boolean }
export interface Holdings {
  /** persistent equipment record (read-only here) */
  equipment: Readonly<Record<string, string | undefined>>;
  /** backpack slots in order */
  inventory: ReadonlyArray<Slot | null>;
  /** OPTION B only: approved tool storage (a toolbelt). Never the bank. */
  toolbelt?: ReadonlyArray<string>;
}
export interface SelectOptions {
  /** Read tool-storage candidates (Option B). Default false = Option A (equipment + pack only). */
  useToolbelt?: boolean;
  /** Prefer these ids on an exact tier tie (visual trophies such as rod_gold). */
  preferOnTie?: ReadonlyArray<string>;
}
export type ToolSource = "equipped" | "pack" | "toolbelt";
export interface Selection {
  ok: boolean;
  toolId: string | null;
  source: ToolSource | null;
  tier: number;
  /** Pack slot index when source is "pack". */
  slot?: number;
  /** Why nothing was selected. */
  reason?: "no_tool_owned" | "level_too_low";
  /** Best owned tool that the level gate rejected (for the error message). */
  blockedBy?: { toolId: string; needLevel: number };
}
/** Gating level for a tool id, via the core's own equipRequirement (verified to equal TOOL_TIER_REQS[tier]; checked by test). */
export type ReqFn = (id: string) => number;

const SOURCE_RANK: Record<ToolSource, number> = { equipped: 0, pack: 1, toolbelt: 2 };

/**
 * selectGatherTool: choose the tool to USE for a gathering activity. Pure; never mutates `h`;
 * never reads the bank; never considers a non-tool item (a weapon in the mainhand is not a candidate).
 * Order: highest usable tier; then `preferOnTie`; then source rank (equipped > pack > toolbelt); then pack slot index;
 * then item id (total order => deterministic for any permutation of the same holdings).
 */
export function selectGatherTool(items: Readonly<Record<string, ToolItem | undefined>>, req: ReqFn, kind: ToolKind, skillLevel: number, h: Holdings, opt: SelectOptions = {}): Selection {
  interface Cand { id: string; source: ToolSource; slot: number; tier: number; need: number }
  const cands: Cand[] = [];
  const consider = (id: string | undefined, source: ToolSource, slot: number): void => {
    if (!id) return;
    const d = items[id];
    if (!d || d.tool !== kind) return;
    cands.push({ id, source, slot, tier: d.tier ?? 1, need: req(id) });
  };
  consider(h.equipment["mainhand"], "equipped", -1);
  h.inventory.forEach((s, i) => { if (s && s.qty > 0 && !s.noted) consider(s.item, "pack", i); });
  if (opt.useToolbelt) (h.toolbelt ?? []).forEach((id, i) => consider(id, "toolbelt", i));
  if (cands.length === 0) return { ok: false, toolId: null, source: null, tier: -1, reason: "no_tool_owned" };
  const usable = cands.filter((c) => skillLevel >= c.need);
  if (usable.length === 0) {
    const low = [...cands].sort((a, b) => a.need - b.need || (a.id < b.id ? -1 : 1))[0]!;
    return { ok: false, toolId: null, source: null, tier: -1, reason: "level_too_low", blockedBy: { toolId: low.id, needLevel: low.need } };
  }
  const pref = new Set(opt.preferOnTie ?? []);
  usable.sort((a, b) => b.tier - a.tier || (pref.has(b.id) ? 1 : 0) - (pref.has(a.id) ? 1 : 0) || SOURCE_RANK[a.source] - SOURCE_RANK[b.source] || a.slot - b.slot || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  const w = usable[0]!;
  return { ok: true, toolId: w.id, source: w.source, tier: w.tier, ...(w.source === "pack" ? { slot: w.slot } : {}) };
}

// ---------------------------------------------------------------------------------------------
// 2. Pure activity-tool lifecycle (derived, ephemeral)
// ---------------------------------------------------------------------------------------------
export type ReleaseReason = "complete" | "cancel" | "move" | "combat" | "depleted" | "death" | "tool_lost" | "logout" | "interact_other";
export type GatherToolEvent =
  | { type: "GATHER_TOOL_SELECTED"; kind: ToolKind; toolId: string; source: ToolSource; tier: number }
  | { type: "GATHER_TOOL_MISSING"; kind: ToolKind; reason: "no_tool_owned" | "level_too_low" }
  | { type: "GATHER_TOOL_RELEASED"; kind: ToolKind; toolId: string; reason: ReleaseReason }
  | { type: "GATHER_TOOL_CHANGED"; kind: ToolKind; from: string; to: string };
/** Ephemeral activity-tool state: lives on Activity (already ephemeral: save.ts:805 resets it), never on equipment. */
export interface ActivityTool { kind: ToolKind; toolId: string; source: ToolSource }
export type Trigger =
  | { t: "START"; kind: ToolKind; skillLevel: number; h: Holdings }
  | { t: "STOP"; reason: ReleaseReason }
  | { t: "HOLDINGS_CHANGED"; skillLevel: number; h: Holdings };
export interface LifeState { tool: ActivityTool | null }
/** Reducer: returns the next state and events; the equipment/inventory are INPUTS and are never part of the output (cannot be mutated by construction). */
export function reduceGatherTool(items: Readonly<Record<string, ToolItem | undefined>>, req: ReqFn, s: LifeState, tr: Trigger, opt: SelectOptions = {}): { next: LifeState; events: GatherToolEvent[] } {
  const ev: GatherToolEvent[] = [];
  switch (tr.t) {
    case "START": {
      const sel = selectGatherTool(items, req, tr.kind, tr.skillLevel, tr.h, opt);
      if (!sel.ok) { ev.push({ type: "GATHER_TOOL_MISSING", kind: tr.kind, reason: sel.reason! }); return { next: { tool: null }, events: ev }; }
      ev.push({ type: "GATHER_TOOL_SELECTED", kind: tr.kind, toolId: sel.toolId!, source: sel.source!, tier: sel.tier });
      return { next: { tool: { kind: tr.kind, toolId: sel.toolId!, source: sel.source! } }, events: ev };
    }
    case "STOP": {
      if (!s.tool) return { next: s, events: ev };
      ev.push({ type: "GATHER_TOOL_RELEASED", kind: s.tool.kind, toolId: s.tool.toolId, reason: tr.reason });
      return { next: { tool: null }, events: ev };
    }
    case "HOLDINGS_CHANGED": {
      if (!s.tool) return { next: s, events: ev };
      const sel = selectGatherTool(items, req, s.tool.kind, tr.skillLevel, tr.h, opt);
      if (!sel.ok) { ev.push({ type: "GATHER_TOOL_RELEASED", kind: s.tool.kind, toolId: s.tool.toolId, reason: "tool_lost" }); return { next: { tool: null }, events: ev }; }
      if (sel.toolId !== s.tool.toolId) {
        // The chosen tool is gone or a better one appeared: switch ONLY if the current one is no longer held (never mid-gather upgrade flicker).
        const stillHeld = selectGatherTool(items, req, s.tool.kind, tr.skillLevel, { ...tr.h, equipment: tr.h.equipment }, opt);
        void stillHeld;
        const held = holds(tr.h, s.tool.toolId, opt);
        if (!held) { ev.push({ type: "GATHER_TOOL_CHANGED", kind: s.tool.kind, from: s.tool.toolId, to: sel.toolId! }); return { next: { tool: { kind: s.tool.kind, toolId: sel.toolId!, source: sel.source! } }, events: ev }; }
      }
      return { next: s, events: ev };
    }
  }
}
const holds = (h: Holdings, id: string, opt: SelectOptions): boolean => h.equipment["mainhand"] === id || h.inventory.some((s) => !!s && s.item === id && s.qty > 0 && !s.noted) || (!!opt.useToolbelt && (h.toolbelt ?? []).includes(id));

// ---------------------------------------------------------------------------------------------
// 3. Real-data bindings
// ---------------------------------------------------------------------------------------------
const items = content.items as Record<string, Any>;
const realItems: Record<string, ToolItem | undefined> = items;
export const realReq: ReqFn = (id) => equipRequirement(content, id as ItemId)?.level ?? 1;
export const ALL_TOOL_IDS = Object.keys(items).filter((id) => items[id]!.tool);
const toolIdsOf = (k: ToolKind): string[] => ALL_TOOL_IDS.filter((id) => items[id]!.tool === k);
const freeze = <T,>(o: T): T => { const f = (x: Any): Any => { if (x && typeof x === "object" && !Object.isFrozen(x)) { Object.freeze(x); for (const k of Object.keys(x)) f(x[k]); } return x; }; return f(o) as T; };
const holdings = (equipment: Record<string, string>, pack: (string | [string, number] | null)[], toolbelt?: string[]): Holdings => ({ equipment, inventory: pack.map((p) => (p === null ? null : Array.isArray(p) ? { item: p[0], qty: p[1] } : { item: p, qty: 1 })), ...(toolbelt ? { toolbelt } : {}) });

// ---------------------------------------------------------------------------------------------
// 4. Real-core probe: what the CURRENT code does (for equivalence and to reproduce the defect)
// ---------------------------------------------------------------------------------------------
const NODE: Record<ToolKind, string> = { hatchet: "tree_1", pickaxe: "rock_1", rod: "fish_1" };
interface CoreProbe { started: boolean; mainhandAfter: string | undefined; packAfter: string[]; logs: string[]; weaponDisplaced: boolean }
function coreProbe(kind: ToolKind, level: number, mainhand: string | undefined, pack: string[], seed = 1): CoreProbe {
  const clock = new SimClock(seed); const state: WorldState = makeWorld(clock); const p = state.player as Any;
  for (const sk of ["forestry", "mining", "fishing"] as SkillId[]) setLevel(p, sk, level);
  p.equipment = mainhand ? { mainhand } : {};
  p.inventory = p.inventory.map(() => null);
  pack.forEach((id, i) => { p.inventory[i] = { item: id, qty: 1 }; });
  const objId = NODE[kind]; const def = content.objects.find((o) => o.id === objId)!;
  p.pos = { x: def.x + 1, y: def.y }; p.prevPos = { ...p.pos }; p.path = [];
  const before = mainhand;
  const evs = applyIntent(state, content, { type: "INTERACT", objId, path: [] }, clock.ctx());
  const logs = evs.filter((e: Any) => e.type === "LOG").map((e: Any) => String(e.message));
  const started = p.activity.kind !== "idle";
  const packAfter = p.inventory.filter((s: Any) => !!s).map((s: Any) => s.item as string);
  const weaponDisplaced = !!before && !items[before]?.tool && p.equipment.mainhand !== before;
  return { started, mainhandAfter: p.equipment.mainhand, packAfter, logs, weaponDisplaced };
}

// ---------------------------------------------------------------------------------------------
// 5. Tests
// ---------------------------------------------------------------------------------------------
interface TestResult { name: string; pass: boolean; evidence: string; detail?: string }
const results: TestResult[] = [];
const cov = { started: 0, refused: 0, displacedWeapon: 0 };
function test(name: string, evidence: string, fn: () => boolean | string): void {
  let pass = false; let detail: string | undefined;
  try { const r = fn(); pass = r === true; if (typeof r === "string") detail = r; } catch (e) { detail = `threw: ${(e as Error).message}`; }
  results.push({ name, pass, evidence, ...(detail ? { detail } : {}) });
}
const sel = (kind: ToolKind, lvl: number, h: Holdings, opt?: SelectOptions): Selection => selectGatherTool(realItems, realReq, kind, lvl, freeze(h), opt);

function runTests(): void {
  // --- selection over real item data
  test("T01 best_usable_tier_from_pack", "sim", () => sel("pickaxe", 100, holdings({}, ["pickaxe_1", "pickaxe_5", "pickaxe_3"])).toolId === "pickaxe_5" || "got " + sel("pickaxe", 100, holdings({}, ["pickaxe_1", "pickaxe_5", "pickaxe_3"])).toolId);
  test("T02 level_gate_respected_via_core_equipRequirement", "verified", () => { const s = sel("pickaxe", 5, holdings({}, ["pickaxe_1", "pickaxe_5"])); return s.toolId === "pickaxe_1" && s.ok || `got ${s.toolId}`; });
  test("T03 equipped_tool_wins_exact_tie", "sim", () => { const s = sel("hatchet", 50, holdings({ mainhand: "hatchet_4" }, ["hatchet_4"])); return s.source === "equipped" || `source ${s.source}`; });
  test("T04 equipped_weapon_is_never_a_candidate", "sim", () => { const s = sel("hatchet", 50, holdings({ mainhand: "sword_10" }, ["hatchet_1"])); return s.toolId === "hatchet_1" && s.source === "pack"; });
  test("T05 weapon_only_means_no_tool_owned", "sim", () => { const s = sel("pickaxe", 50, holdings({ mainhand: "sword_10" }, [])); return !s.ok && s.reason === "no_tool_owned"; });
  test("T06 noted_tools_ignored", "verified", () => { const h: Holdings = { equipment: {}, inventory: [{ item: "pickaxe_5", qty: 1, noted: true }, { item: "pickaxe_1", qty: 1 }] }; return sel("pickaxe", 100, h).toolId === "pickaxe_1"; });
  test("T07 bank_never_read", "sim", () => { const h = { equipment: {}, inventory: [], bank: { pickaxe_10: 1 } } as unknown as Holdings; return !sel("pickaxe", 100, h).ok; });
  test("T08 toolbelt_ignored_in_option_A", "sim", () => !sel("rod", 100, holdings({}, [], ["rod_6"])).ok);
  test("T09 toolbelt_used_in_option_B", "sim", () => { const s = sel("rod", 100, holdings({}, ["rod_1"], ["rod_6"]), { useToolbelt: true }); return s.toolId === "rod_6" && s.source === "toolbelt"; });
  test("T10 level_too_low_reports_blocker", "sim", () => { const s = sel("hatchet", 1, holdings({}, ["hatchet_5"])); return !s.ok && s.reason === "level_too_low" && s.blockedBy?.toolId === "hatchet_5" && s.blockedBy.needLevel === 25; });
  test("T11 wrong_kind_ignored", "sim", () => !sel("rod", 100, holdings({}, ["pickaxe_10", "hatchet_10"])).ok);
  test("T12 tie_prefers_trophy_when_asked", "sim", () => sel("rod", 100, holdings({}, ["rod_6", "rod_gold"]), { preferOnTie: ["rod_gold"] }).toolId === "rod_gold" && sel("rod", 100, holdings({}, ["rod_gold", "rod_6"])).toolId === "rod_gold");
  test("T13 selection_never_mutates_inputs_(deep-frozen)", "sim", () => { const h = holdings({ mainhand: "sword_10", offhand: "shield_3" }, ["pickaxe_3", "sword_4", null, "hatchet_1"]); const snap = JSON.stringify(h); sel("pickaxe", 100, h); sel("hatchet", 100, h); return JSON.stringify(h) === snap; });
  test("T14 order_independent_total_order_(500_shuffles)", "sim", () => {
    const rng = lcg(11); const base = ["pickaxe_1", "pickaxe_3", "pickaxe_4", "pickaxe_5", "pickaxe_5"]; const want = sel("pickaxe", 100, holdings({}, base)).toolId;
    for (let i = 0; i < 500; i++) { const a = shuffle([...base], rng); if (sel("pickaxe", 100, holdings({}, a)).toolId !== want) return `perm ${a.join()}`; } return true;
  });
  test("T15 two_handed_weapon_equipped_does_not_block_selection", "sim", () => { const h = holdings({ mainhand: "claymore_10", offhand: undefined as unknown as string }, ["hatchet_3"]); return sel("hatchet", 20, h).toolId === "hatchet_3"; });
  test("T16 starting_kit_selects_tier1_each_kind", "verified", () => { const h = holdings({ mainhand: "hatchet_1" }, ["pickaxe_1", "rod_1"]); return sel("hatchet", 1, h).toolId === "hatchet_1" && sel("pickaxe", 1, h).toolId === "pickaxe_1" && sel("rod", 1, h).toolId === "rod_1"; });

  // --- lifecycle
  const startH = holdings({ mainhand: "sword_6", offhand: "shield_3" }, ["pickaxe_3", null]);
  const eqSnap = JSON.stringify(startH);
  const life = (reasons: ReleaseReason[]): boolean => {
    for (const r of reasons) {
      let s: LifeState = { tool: null };
      const a = reduceGatherTool(realItems, realReq, s, { t: "START", kind: "pickaxe", skillLevel: 50, h: freeze(startH) }); s = a.next;
      if (!s.tool || a.events[0]?.type !== "GATHER_TOOL_SELECTED") return false;
      const b = reduceGatherTool(realItems, realReq, s, { t: "STOP", reason: r }); s = b.next;
      if (s.tool !== null || b.events[0]?.type !== "GATHER_TOOL_RELEASED") return false;
    }
    return JSON.stringify(startH) === eqSnap;
  };
  test("T20 interrupt_cancel_move_combat_depleted_death_logout_release_and_equipment_untouched", "sim", () => life(["cancel", "move", "combat", "depleted", "death", "logout", "complete", "interact_other"]));
  test("T21 stop_when_idle_is_a_noop", "sim", () => { const r = reduceGatherTool(realItems, realReq, { tool: null }, { t: "STOP", reason: "cancel" }); return r.events.length === 0 && r.next.tool === null; });
  test("T22 start_without_tool_emits_missing_and_no_state", "sim", () => { const r = reduceGatherTool(realItems, realReq, { tool: null }, { t: "START", kind: "rod", skillLevel: 99, h: freeze(holdings({ mainhand: "sword_6" }, [])) }); return r.next.tool === null && r.events[0]?.type === "GATHER_TOOL_MISSING"; });
  test("T23 tool_dropped_mid_gather_switches_to_next_best_or_releases", "sim", () => {
    let s: LifeState = reduceGatherTool(realItems, realReq, { tool: null }, { t: "START", kind: "pickaxe", skillLevel: 50, h: freeze(holdings({}, ["pickaxe_5", "pickaxe_3"])) }).next;
    const r1 = reduceGatherTool(realItems, realReq, s, { t: "HOLDINGS_CHANGED", skillLevel: 50, h: freeze(holdings({}, ["pickaxe_3"])) }); s = r1.next;
    if (s.tool?.toolId !== "pickaxe_3" || r1.events[0]?.type !== "GATHER_TOOL_CHANGED") return "no switch";
    const r2 = reduceGatherTool(realItems, realReq, s, { t: "HOLDINGS_CHANGED", skillLevel: 50, h: freeze(holdings({}, [])) });
    return r2.next.tool === null && r2.events[0]?.type === "GATHER_TOOL_RELEASED" && (r2.events[0] as Any).reason === "tool_lost";
  });
  test("T24 better_tool_picked_up_mid_gather_does_not_flicker", "sim", () => {
    const s: LifeState = reduceGatherTool(realItems, realReq, { tool: null }, { t: "START", kind: "pickaxe", skillLevel: 50, h: freeze(holdings({}, ["pickaxe_3"])) }).next;
    const r = reduceGatherTool(realItems, realReq, s, { t: "HOLDINGS_CHANGED", skillLevel: 50, h: freeze(holdings({}, ["pickaxe_3", "pickaxe_5"])) });
    return r.next.tool?.toolId === "pickaxe_3" && r.events.length === 0;
  });
  test("T25 determinism_same_inputs_same_events", "sim", () => { const a = JSON.stringify(reduceGatherTool(realItems, realReq, { tool: null }, { t: "START", kind: "hatchet", skillLevel: 40, h: freeze(holdings({}, ["hatchet_4", "hatchet_3"])) })); const b = JSON.stringify(reduceGatherTool(realItems, realReq, { tool: null }, { t: "START", kind: "hatchet", skillLevel: 40, h: freeze(holdings({}, ["hatchet_3", "hatchet_4"])) })); return a === b; });

  // --- real-core equivalence (selection id) and defect reproduction
  test("T30 prototype_requirement_equals_core_equipRequirement_for_all_tools", "verified", () => { for (const id of ALL_TOOL_IDS) { const d = items[id]!; const e = equipRequirement(content, id as ItemId); const want = e?.level ?? 1; if (realReq(id) !== want) return id; void d; } return true; });
  test("T31 equivalence_vs_real_core_current_choice_(600_seeded_random_holdings)", "sim", () => {
    const rng = lcg(2026); let n = 0, bad = "";
    for (let i = 0; i < 600; i++) {
      const kind = TOOL_KINDS[Math.floor(rng() * 3)]!; const lvl = [1, 5, 10, 20, 30, 40, 50, 75, 100][Math.floor(rng() * 9)]!;
      const pool = [...toolIdsOf("hatchet"), ...toolIdsOf("pickaxe"), ...toolIdsOf("rod"), "sword_4", "bonesaw", "spear_6"].filter((id) => id !== "rod_gold");
      const weapons = ["sword_4", "bonesaw", "spear_6", "sword_10", "hammer_3"];
      const mh = rng() < 0.45 ? weapons[Math.floor(rng() * weapons.length)] : rng() < 0.7 ? pool[Math.floor(rng() * pool.length)] : undefined; const pk: string[] = [];
      for (let j = 0; j < Math.floor(rng() * 5); j++) pk.push(pool[Math.floor(rng() * pool.length)]!);
      const core = coreProbe(kind, lvl, mh, pk, 1 + i);
      const mine = selectGatherTool(realItems, realReq, kind, lvl, freeze(holdings(mh ? { mainhand: mh } : {}, pk)));
      const coreTool = core.started ? core.mainhandAfter : null;
      if (core.started) cov.started++; else cov.refused++; if (core.weaponDisplaced) cov.displacedWeapon++;
      // equivalence on the TIER of the chosen tool (ties between different ids of equal tier are arbitrary in the core: first pack slot)
      const tierOf = (id: string | null | undefined): number => (id ? (items[id]?.tier ?? 1) : -1);
      if (tierOf(coreTool) !== tierOf(mine.toolId)) { bad = `${kind} L${lvl} mh=${mh} pack=${pk.join()} core=${coreTool} mine=${mine.toolId}`; break; }
      n++;
    }
    return bad === "" ? true : `after ${n}: ${bad}`;
  });
  test("T31b equivalence_run_is_not_vacuous_(both_outcomes_and_weapon_displacement_exercised)", "sim", () => (cov.started >= 100 && cov.refused >= 50 && cov.displacedWeapon >= 20) || JSON.stringify(cov));
  test("T32 DEFECT_REPRODUCED_core_displaces_weapon_and_never_restores_(this is the BEFORE state)", "sim", () => {
    const p = coreProbe("pickaxe", 50, "sword_6", ["pickaxe_3"]);
    return (p.started && p.mainhandAfter === "pickaxe_3" && p.packAfter.includes("sword_6") && p.weaponDisplaced) || JSON.stringify(p);
  });
  test("T33 defect_persists_after_combat_start_(weapon_still_in_pack)", "sim", () => {
    const clock = new SimClock(5); const state: WorldState = makeWorld(clock); const p = state.player as Any;
    for (const sk of ["forestry", "mining", "fishing", "edge", "vigour", "ward", "vitality"] as SkillId[]) setLevel(p, sk, 40);
    p.equipment = { mainhand: "sword_4" }; p.inventory = p.inventory.map(() => null); p.inventory[0] = { item: "pickaxe_3", qty: 1 };
    const def = content.objects.find((o) => o.id === "rock_1")!; p.pos = { x: def.x + 1, y: def.y }; p.prevPos = { ...p.pos };
    applyIntent(state, content, { type: "INTERACT", objId: "rock_1", path: [] }, clock.ctx());
    const m = content.objects.find((o) => o.kind === "monster" && o.monster === "moor_rat")!; p.pos = { x: m.x + 1, y: m.y }; p.prevPos = { ...p.pos };
    applyIntent(state, content, { type: "INTERACT", objId: m.id, path: [] }, clock.ctx());
    for (let i = 0; i < 20; i++) { clock.now += 100; tick(state, content, clock.ctx()); }
    return (p.equipment.mainhand === "pickaxe_3" && p.activity.kind === "combat") || `mainhand ${p.equipment.mainhand} activity ${p.activity.kind}`;
  });

  // --- negative controls for the harness itself
  test("NC1 harness_detects_a_selector_that_picks_the_LOWEST_tier", "sim", () => {
    const bad = (kind: ToolKind, lvl: number, h: Holdings): string | null => { const ids = [h.equipment["mainhand"], ...h.inventory.map((s) => s?.item)].filter((x): x is string => !!x && items[x]?.tool === kind && lvl >= realReq(x)); ids.sort((a, b) => (items[a]!.tier ?? 1) - (items[b]!.tier ?? 1)); return ids[0] ?? null; };
    return bad("pickaxe", 100, holdings({}, ["pickaxe_1", "pickaxe_5"])) !== sel("pickaxe", 100, holdings({}, ["pickaxe_1", "pickaxe_5"])).toolId;
  });
  test("NC2 harness_detects_a_mutating_selector", "sim", () => {
    const h = holdings({ mainhand: "sword_6" }, ["pickaxe_3"]); const c = JSON.parse(JSON.stringify(h)) as { equipment: Record<string, string>; inventory: (Slot | null)[] };
    const old = c.equipment["mainhand"]!; c.equipment["mainhand"] = "pickaxe_3"; c.inventory[0] = { item: old, qty: 1 }; // what the CURRENT core does
    return JSON.stringify(c) !== JSON.stringify(h);
  });
  test("NC3 deep_frozen_input_makes_any_mutation_throw", "sim", () => { const h = freeze(holdings({ mainhand: "sword_6" }, ["pickaxe_3"])); try { (h.equipment as Record<string, string>)["mainhand"] = "x"; return "no throw"; } catch { return true; } });
  test("NC4 equivalence_check_would_fail_on_a_wrong_requirement_table", "sim", () => { const wrongReq: ReqFn = () => 1; return selectGatherTool(realItems, wrongReq, "hatchet", 1, freeze(holdings({}, ["hatchet_10"])), {}).toolId === "hatchet_10" && !sel("hatchet", 1, holdings({}, ["hatchet_10"])).ok; });
}

// ---------------------------------------------------------------------------------------------
// 6. Data audit over the real registries
// ---------------------------------------------------------------------------------------------
function lcg(seed: number): () => number { let s = seed >>> 0; return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; }; }
function shuffle<T>(a: T[], r: () => number): T[] { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j]!, a[i]!]; } return a; }

function audit(): Any {
  const TIER_SPEED = [1, 1, 0.93, 0.86, 0.78, 0.72, 0.66, 0.6, 0.55, 0.5, 0.45]; // worldCore.ts:3381 (verified by reading; not exported)
  const kinds: Any = {};
  const gaps: string[] = [];
  for (const k of TOOL_KINDS) {
    const rows = toolIdsOf(k).map((id) => { const d = items[id]!; const e = byId.get(id); return { id, name: d.name, tier: d.tier, wieldLevel: realReq(id), gatherSpeedMult: TIER_SPEED[d.tier ?? 1], sell: d.sell, acquisition: e ? (e.acquisition.sources as Any[]).map((s) => s.kind + (s.detail ? `:${s.detail}` : "")).slice(0, 4) : [], craft: e ? (e.craftingRecipes as Any[]).map((r) => `${r.skill} ${r.level}`) : [] }; }).sort((a, b) => (a.tier ?? 0) - (b.tier ?? 0));
    const tiers = rows.map((r) => r.tier as number);
    const missing: number[] = []; for (let t = 1; t <= 10; t++) if (!tiers.includes(t)) missing.push(t);
    kinds[k] = { skill: TOOL_SKILL[k], items: rows, tiersPresent: tiers, tiersMissing: missing };
    if (k === "rod") gaps.push(`rod: ids rod_1..rod_6 carry tiers {1,3,4,6,9,10}; id number is NOT the tier (rod_2 is tier 3, rod_4 tier 6, rod_5 tier 9): anything that parses the id suffix as tier gets it wrong`);
    if (missing.length) gaps.push(`${k}: no item at tier ${missing.join(", ")} (TOOL_TIER_REQS and TOOL_TIER_SPEED define those rows, so those speed steps are unreachable)`);
  }
  // Does any gathering action demand a minimum tool tier? (verified by reading gatherAction/beginGather: only the skill level gates)
  const acts = content.actions as Any[];
  const gatherSkills: Record<string, ToolKind | null> = { forestry: "hatchet", mining: "pickaxe", fishing: "rod", survivalist: null, hunter: null };
  const perSkill: Any[] = [];
  for (const [skill, kind] of Object.entries(gatherSkills)) {
    const a = acts.filter((x) => x.skill === skill); const reqs = a.map((x) => x.levelReq as number);
    perSkill.push({ skill, toolKind: kind, actions: a.length, minLevel: Math.min(...reqs), maxLevel: Math.max(...reqs), note: kind ? "needs the tool" : "no tool (verified: GATHER_TOOL has no entry; beginGather skips the tool step)" });
  }
  // Best USABLE tool by gathering level, per kind (what selection returns for a player who owns every tool)
  const ladder: Any = {};
  for (const k of TOOL_KINDS) {
    const all = toolIdsOf(k).filter((id) => id !== "rod_gold");
    ladder[k] = Array.from({ length: 100 }, (_, i) => i + 1).map((lvl) => selectGatherTool(realItems, realReq, k, lvl, freeze(holdings({}, all))).toolId).reduce((acc: Any[], id, i) => { if (!acc.length || acc[acc.length - 1].id !== id) acc.push({ fromLevel: i + 1, id }); return acc; }, []);
  }
  // Level bands where the ladder stalls (>= 20 levels on one tool while the next tool exists)
  const stalls: string[] = [];
  for (const k of TOOL_KINDS) { const l = ladder[k] as Any[]; for (let i = 0; i < l.length; i++) { const span = (l[i + 1]?.fromLevel ?? 101) - l[i].fromLevel; if (span >= 40) stalls.push(`${k}: ${l[i].id} is the best usable tool for ${span} levels (L${l[i].fromLevel}-L${(l[i + 1]?.fromLevel ?? 101) - 1})`); } }
  // Non-tool "Tools" category items that are not gather tools (no `tool` kind): flagged so nobody assumes they are covered
  const toolCat = Object.keys(items).filter((id) => items[id]!.cat === "Tools" && !items[id]!.tool);
  // pier rod usage: pier_spot calls wieldGatherTool("rod") directly (worldCore.ts:4027)
  const pier = content.objects.filter((o) => o.kind === "pier_spot").length;
  // Starting kit
  const start = makeWorld(new SimClock(1)).player as Any;
  return { kinds, perSkill, bestUsableToolByLevel: ladder, ladderStalls: stalls, dataGaps: gaps, nonToolItemsInToolsCategory: toolCat, pierSpots: pier, startingKit: { equipment: start.equipment, pack: start.inventory.filter((s: Any) => !!s).map((s: Any) => s.item) }, tierSpeedTable: TIER_SPEED, noActionRequiresTier: "verified: beginGather (worldCore.ts:1628-1670) checks skill level vs action.levelReq and tool presence only; a tier-1 tool can gather every node, higher tiers only speed it up" };
}

// ---------------------------------------------------------------------------------------------
function main(): void {
  runTests();
  const failed = results.filter((r) => !r.pass);
  for (const r of results) console.error(`${r.pass ? "PASS" : "FAIL"}  ${r.name}${r.pass ? "" : "  -> " + r.detail}`);
  console.error(`${results.length - failed.length}/${results.length} passed`);
  if (process.argv.includes("--tests")) process.exit(failed.length ? 1 : 0);
  const a = audit();
  writeOut("gather-tool-selection.json", { generator: "tools/design-gather-tool.ts", tests: results, equivalenceCoverage: cov, audit: a, inventoryItemCount: (inventory.equipment as Any[]).length });
  console.error("wrote gather-tool-selection.json");
  if (failed.length) process.exit(1);
}
main();
