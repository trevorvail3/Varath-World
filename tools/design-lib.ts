/**
 * tools/design-lib.ts
 * -------------------
 * Shared plumbing for the V2 Game Design Bible generators (tools/design-*.ts).
 *
 * EXTENDS, DOES NOT REPLACE: every combat number comes from the real core (src/core/worldCore.ts)
 * driven through sims/harness.ts, the same way tools/progression-sim.ts does. `fightX` below is a
 * thin driver (it picks gear, sets levels, advances the clock and totals events); it contains no
 * hit-chance, damage or drop maths of its own. The one piece of arithmetic that is NOT a core call
 * is `dropDistribution` (closed-form distribution of a Bernoulli drop with the core's documented
 * legendary-familiarity boost); it mirrors `rollDrops` (worldCore.ts ~8983) and is checked against
 * the real core in design-acquisition's negative control.
 *
 * Evidence tags used by every generator and doc: verified | sim | inferred | assumed | outstanding.
 */
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { join } from "node:path";
import { content, makeWorld, SimClock, setLevel, levelOf } from "../sims/harness.ts";
import { applyIntent, tick, equipRequirement, HUNT_GATES } from "../src/core/worldCore.ts";
import type { ItemId, SkillId, WorldState } from "../src/core/types.ts";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Any = any;
export { content };
export const ROOT = fileURLToPath(new URL("..", import.meta.url));
export const GEN_DIR = join(ROOT, "docs/v2/generated");
export const OUT_DIR = join(ROOT, "docs/v2/generated/design");
export const readJson = (p: string): Any => JSON.parse(readFileSync(join(ROOT, p), "utf8"));
export function writeOut(name: string, obj: unknown): void { mkdirSync(OUT_DIR, { recursive: true }); writeFileSync(join(OUT_DIR, name), JSON.stringify(obj, null, 1) + "\n"); }

export const r1 = (n: number): number => Math.round(n * 10) / 10;
export const r2 = (n: number): number => Math.round(n * 100) / 100;
export const r3 = (n: number): number => Math.round(n * 1000) / 1000;
export const mean = (a: number[]): number => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : NaN);
export const sd = (a: number[]): number => { if (a.length < 2) return 0; const m = mean(a); return Math.sqrt(a.reduce((x, y) => x + (y - m) ** 2, 0) / (a.length - 1)); };
export const median = (a: number[]): number | null => { if (!a.length) return null; const s = [...a].sort((x, y) => x - y); return s[Math.floor((s.length - 1) / 2)]!; };

export const COMBAT_SKILLS: SkillId[] = ["vitality", "edge", "vigour", "ward", "draw", "faith"];
export type Style = "melee" | "ranged" | "magic";
export type DmgType = "stab" | "slash" | "crush" | "ranged" | "magic";

/** Wearer-level stages used across the design bible (every combat skill set to this level). */
export const STAGES = [10, 20, 40, 60, 80, 100] as const;
export const STAGE_NAMES: Record<number, string> = { 10: "S1 early", 20: "S2 lower-mid", 40: "S3 mid", 60: "S4 upper", 80: "S5 late", 100: "S6 endgame" };

// ---------------------------------------------------------------------------------------------
// Static data (read from the generated, validated inventory; no hand-maintained registries)
// ---------------------------------------------------------------------------------------------
export const inventory: Any = readJson("docs/v2/generated/progression-inventory.json");
export const audit: Any = readJson("docs/v2/generated/progression-audit.json");
export const validation: Any = readJson("docs/v2/generated/progression-validation.json");
export const equipment: Any[] = inventory.equipment;
export const byId = new Map<string, Any>(equipment.map((e) => [e.id, e]));

/** Hours-to-level anchors per skill from the audit (ESTIMATE: upper-bound speed, inputs on hand, no travel/eating). */
const ttl: Record<string, Any> = audit.timeToLevel.skills;
/** Piecewise-linear interpolation over the audit anchors (L1 = 0 h). ESTIMATE; labelled `model` wherever used. */
export function hoursToLevel(skill: string | null | undefined, level: number | null | undefined): number | null {
  if (!skill || !level || level <= 1) return 0;
  const t = ttl[skill];
  if (!t || !t.modelled) return null; // bounty/thieving/agility are unmodelled
  const pts: [number, number][] = [[1, 0], [25, t.hoursToL25], [50, t.hoursToL50], [75, t.hoursToL75], [90, t.hoursToL90], [100, t.hoursToL100]];
  for (let i = 1; i < pts.length; i++) {
    const [l0, h0] = pts[i - 1]!, [l1, h1] = pts[i]!;
    if (level <= l1) return r2(h0 + ((level - l0) / (l1 - l0)) * (h1 - h0));
  }
  return t.hoursToL100;
}

// ---------------------------------------------------------------------------------------------
// Item classification (derived from the inventory rows)
// ---------------------------------------------------------------------------------------------
export function styleOf(e: Any): Style | null {
  const k = e.family?.combatKind;
  if (e.slot !== "mainhand") return null;
  if (k === "melee") return "melee";
  if (k === "ranged") return "ranged";
  if (k === "magic") return "magic";
  return null;
}
/** Damage types a weapon can deal (from its attack options). */
export const reachOf = (e: Any): DmgType[] => [...new Set(((e.attackOptions ?? []) as Any[]).map((o) => o.type as DmgType))];
/** Primary damage type for melee weapons (attackStyle on the content item). */
export const primaryType = (id: string): string | undefined => ((content.items as Any)[id])?.attackStyle;

/** An ordinary, deterministic route: craft, ungated gold shop, quest reward, gather/farm. Not a drop, chest, mastery or one-off. */
export function ordinaryRoute(e: Any): { ok: boolean; kinds: string[]; craft?: { skill: string; level: number }; questFloor?: number } {
  const kinds = (e.acquisition.sources as Any[]).map((s) => s.kind);
  const craft = (e.craftingRecipes as Any[])[0];
  const ok = !e.requirements.equipMastery && kinds.some((k) => ["craft", "shop", "quest_reward", "gather", "farm"].includes(k));
  // A quest reward is deterministic but NOT available from level 0: when it is the only ordinary route, the item is gated by the quest. FIX (self-review): marrow_keep_plate (act-3 reward, requires act2_complete) was modelled as a free shop item at level 0.
  const questOnly = ok && !kinds.some((k) => ["craft", "shop", "gather", "farm"].includes(k));
  let questFloor: number | undefined;
  if (questOnly) {
    const act2 = (e.acquisition.sources as Any[]).some((s) => s.kind === "quest_reward" && /act2_complete/.test(String(s.detail ?? "")));
    questFloor = Math.max(e.intendedStage?.level ?? 0, act2 ? 86 : 0); // 86 = pale_herald, the last Act II site boss
  }
  return { ok, kinds, ...(craft ? { craft: { skill: craft.skill, level: craft.level } } : {}), ...(questFloor !== undefined ? { questFloor } : {}) };
}
/** Level needed to wield (skill, level) or null. */
export const wieldReq = (e: Any): { skill: string; level: number } | null => (e.requirements.skill ? { skill: e.requirements.skill, level: e.requirements.level } : null);

/** MODEL hours to unlock an ordinary-route item: wield skill hours + craft skill hours (sequential; one activity at a time). null = unmodelled skill. */
export function unlockHours(e: Any): { hours: number | null; wield: number | null; craft: number | null; basis: string } {
  const w = wieldReq(e);
  const r = ordinaryRoute(e);
  const hw = w ? hoursToLevel(w.skill, w.level) : 0;
  // A shop line is bought, not crafted: only the wield requirement costs time.
  const shop = r.kinds.includes("shop") || r.kinds.includes("quest_reward");
  const hc = r.craft && !shop ? hoursToLevel(r.craft.skill, r.craft.level) : 0;
  const hours = hw === null || hc === null ? null : r2(hw + hc);
  return { hours, wield: hw, craft: hc, basis: `wield ${w ? `${w.skill} ${w.level}` : "none"}${r.craft && !shop ? `; craft ${r.craft.skill} ${r.craft.level}` : shop ? "; bought (gold not modelled)" : ""}` };
}
/** Derived defence total (sum of five defence components). */
export const defSum = (e: Any): number => { const b = e.combatStats.derivedEquipBonus; return b.dStab + b.dSlash + b.dCrush + b.dMagic + b.dRange; };
export const bonus = (e: Any): Any => e.combatStats.derivedEquipBonus;

// ---------------------------------------------------------------------------------------------
// Real-core fight driver (extension of tools/progression-sim.runFight: adds supply accounting,
// autocast, real-HP kills, and returns the chosen attack option)
// ---------------------------------------------------------------------------------------------
export interface FXSpec {
  monster: string; level: number; levels?: Partial<Record<SkillId, number>>;
  equipment: Record<string, string>; seed: number;
  /** dps: unkillable player, immortal target, fixed window. tank: same, read damage taken. kill: real HP + food, until kill/death/limit. */
  mode: "dps" | "tank" | "kill";
  window?: number; food?: number; attackOption?: number; autocast?: boolean; dodge?: boolean;
  limitMs?: number; blessing?: boolean;
  /** Item id eaten in `kill` mode (default: stage-appropriate ordinary food via ordinaryFood()). */
  foodItem?: string;
}
export interface FXResult {
  ok: boolean; ttkMs: number | null; durationMs: number; died: boolean; ate: number;
  swings: number; hits: number; damageDealt: number; damageTaken: number; monsterSwings: number;
  quiverUsed: number; graceUsed: number; spellCasts: number; hpEnd: number;
}
const spawnFor = new Map<string, string>();
for (const o of content.objects) if (o.kind === "monster" && o.monster && !spawnFor.has(o.monster)) spawnFor.set(o.monster, o.id);
export const spawnOf = (m: string): string | undefined => spawnFor.get(m);
const FOOD = "health_elixir" as ItemId;
/** Best ORDINARY food at a given character level: cooking recipes up to that cooking level, or ungated shop lines. health_elixir (50 HP, Hunt Marks) is deliberately NOT used. */
export function ordinaryFood(level: number): { id: string; heals: number } {
  let best = { id: "cooked_meat", heals: 7 };
  const heals = (id: string): number => (content.items[id as ItemId] as Any)?.heals ?? 0;
  for (const a of content.actions as Any[]) if (a.skill === "cooking" && a.produces && heals(a.produces) > best.heals && a.levelReq <= level) best = { id: a.produces, heals: heals(a.produces) };
  for (const s of content.shops as Any[]) for (const l of s.stock as Any[]) if (!l.requiresFlag && !l.requiresRep && !l.costItem && heals(l.item) > best.heals) best = { id: l.item, heals: heals(l.item) };
  return best;
}

export function fightX(spec: FXSpec): FXResult {
  const nil: FXResult = { ok: false, ttkMs: null, durationMs: 0, died: false, ate: 0, swings: 0, hits: 0, damageDealt: 0, damageTaken: 0, monsterSwings: 0, quiverUsed: 0, graceUsed: 0, spellCasts: 0, hpEnd: 0 };
  const objId = spawnFor.get(spec.monster);
  const def = content.objects.find((o) => o.id === objId);
  if (!objId || !def || !content.monsters[spec.monster]) return nil;
  const clock = new SimClock(spec.seed);
  const state: WorldState = makeWorld(clock);
  const p = state.player as Any;
  for (const s of COMBAT_SKILLS) setLevel(p, s, spec.levels?.[s] ?? spec.level);
  setLevel(p, "bounty", 100);
  for (const g of Object.values(HUNT_GATES)) if (!p.bounty.unlocks.includes(g.unlock)) p.bounty.unlocks.push(g.unlock);
  p.maxHp = 10 + levelOf(p, "vitality"); p.hp = p.maxHp;
  p.equipment = {};
  for (const [slot, id] of Object.entries(spec.equipment)) p.equipment[slot] = id;
  p.quiver = 100000; p.grace = 100000;
  const q0 = p.quiver, g0 = p.grace;
  if (def.requiresFlag && !p.flags.includes(def.requiresFlag)) p.flags.push(def.requiresFlag);
  const real = spec.mode === "kill";
  const foodId = (spec.foodItem ?? ordinaryFood(spec.level).id) as ItemId; void FOOD;
  if (real) for (let i = 0; i < (spec.food ?? 20); i++) p.inventory[i] = { item: foodId, qty: 1 };
  const place = (): void => { const live = state.objects[objId]?.pos ?? { x: def.x, y: def.y }; p.pos = { x: live.x + 1, y: live.y }; p.prevPos = { ...p.pos }; p.path = []; };
  place();
  if (spec.autocast) {
    const sp = content.spells.filter((s) => s.kind === "attack" && levelOf(p, "faith") >= s.faithReq).sort((a, b) => (b.dmgMult ?? 0) - (a.dmgMult ?? 0))[0];
    if (sp) applyIntent(state, content, { type: "SET_AUTOCAST", spell: sp.id }, clock.ctx());
  }
  if (spec.blessing) {
    const bl = ["zealots_fury", "keen_prayer"].find((id) => { const sp = content.spells.find((x) => x.id === id); return sp && levelOf(p, "faith") >= sp.faithReq; });
    if (bl) applyIntent(state, content, { type: "TOGGLE_BLESSING", spell: bl }, clock.ctx());
  }
  if (spec.attackOption !== undefined) applyIntent(state, content, { type: "SET_ATTACK_OPTION", option: spec.attackOption }, clock.ctx());
  applyIntent(state, content, { type: "INTERACT", objId, path: [] }, clock.ctx());
  if (!real && state.objects[objId]) (state.objects[objId] as Any).hp = 1e9;
  const r: FXResult = { ...nil, ok: true };
  const t0 = clock.now;
  const limit = spec.window ?? spec.limitMs ?? 5 * 60_000;
  let dodged = false;
  while (clock.now - t0 < limit) {
    clock.now += 100;
    if (spec.dodge) {
      const sl = (state.objects[objId] as Any)?.slam;
      const inside = sl && (sl.tiles ? sl.tiles.some((t: Any) => t.x === Math.round(p.pos.x) && t.y === Math.round(p.pos.y)) : Math.max(Math.abs(p.pos.x - sl.x), Math.abs(p.pos.y - sl.y)) <= sl.radius);
      if (inside) { p.pos = { x: sl.x + (sl.radius ?? 1) + 2, y: sl.y + 3 }; p.prevPos = { ...p.pos }; p.path = []; dodged = true; }
      else if (!sl && dodged) { dodged = false; place(); applyIntent(state, content, { type: "INTERACT", objId, path: [] }, clock.ctx()); }
    }
    if (!real) { p.maxHp = 1_000_000; p.hp = 1_000_000; }
    else if (p.hp < p.maxHp * 0.55) {
      const slot = p.inventory.findIndex((i: Any) => i?.item === foodId);
      if (slot >= 0) for (const e of applyIntent(state, content, { type: "EAT", slot }, clock.ctx())) if (e.type === "HEALED" && e.amount > 0) r.ate++;
    }
    for (const e of tick(state, content, clock.ctx())) {
      if (e.type === "DAMAGE" && e.targetId === objId) { r.swings++; if (e.amount > 0) { r.hits++; r.damageDealt += e.amount; } }
      else if (e.type === "DAMAGE" && e.targetId === "player") { r.monsterSwings++; if (e.amount > 0) r.damageTaken += e.amount; }
      else if (e.type === "MONSTER_KILLED" && e.objId === objId) r.ttkMs = clock.now - t0;
      else if (e.type === "PLAYER_DIED") r.died = true;
    }
    if ((r.ttkMs !== null && real) || r.died) break;
  }
  r.durationMs = clock.now - t0;
  r.quiverUsed = q0 - p.quiver; r.graceUsed = g0 - p.grace; r.hpEnd = p.hp;
  return r;
}

/** Offence option picker: 15 s trial of each non-block option (1 seed), best damage wins. Cached. */
const optCache = new Map<string, number>();
export function bestOption(monster: string, level: number, equipment: Record<string, string>, nOptions: number, autocast = false): number {
  const key = `${monster}|${level}|${equipment["mainhand"]}|${autocast}`;
  const hit = optCache.get(key); if (hit !== undefined) return hit;
  let best = 0, bd = -1;
  for (let i = 0; i < nOptions; i++) {
    const r = fightX({ monster, level, equipment, seed: 7, mode: "dps", window: 15_000, attackOption: i, autocast });
    if (r.damageDealt > bd) { bd = r.damageDealt; best = i; }
  }
  optCache.set(key, best); return best;
}
/** Number of selectable attack options for a weapon (excludes none; block/ward options are measured too but rarely win). */
export function optionCount(e: Any): number { return ((e.attackOptions ?? []) as Any[]).length; }

export function wearableAt(level: number, id: string, skillsOverride?: Partial<Record<SkillId, number>>): boolean {
  const d = content.items[id as ItemId] as Any;
  if (!d || d.equipMastery) return false;
  const req = equipRequirement(content, id as ItemId);
  if (!req) return true;
  return (skillsOverride?.[req.skill] ?? level) >= req.level;
}

// ---------------------------------------------------------------------------------------------
// Drop distribution (closed form). Mirrors rollDrops: independent Bernoulli per kill; for tier
// "legendary" the chance is multiplied by (1 + min(0.6, 0.05 * priorClears)) (worldCore.ts:8983).
// ---------------------------------------------------------------------------------------------
export interface DropDist { expected: number; median: number; p90: number; p99: number; p: number }
export function dropDistribution(p: number, legendary: boolean, startClears = 0, maxN = 5_000_000): DropDist {
  let surv = 1, expected = 0, n = 0; let med = 0, p90 = 0, p99 = 0;
  while (surv > 1e-4 && n < maxN) {
    const boost = legendary ? Math.min(0.6, (startClears + n) * 0.05) : 0;
    const pk = Math.min(1, p * (1 + boost));
    expected += surv; // P(kills needed > n) accumulates the expectation
    surv *= 1 - pk; n++;
    if (!med && surv <= 0.5) med = n;
    if (!p90 && surv <= 0.1) p90 = n;
    if (!p99 && surv <= 0.01) p99 = n;
    if (!legendary && surv > 1e-4 && n > 2_000_000) break;
  }
  if (!med || !p90 || !p99) { // tail below 1e-4: closed form for the capped (constant-p) regime
    const pc = Math.min(1, p * (legendary ? 1.6 : 1));
    const q = (x: number): number => Math.ceil(Math.log(x) / Math.log(1 - pc));
    if (!med) med = q(0.5); if (!p90) p90 = q(0.1); if (!p99) p99 = q(0.01);
  }
  return { expected: r1(expected + surv / Math.min(1, p * (legendary ? 1.6 : 1))), median: med, p90, p99, p };
}

/** Parse `--only a,b` style args. */
export function arg(name: string): string | undefined { const i = process.argv.indexOf(`--${name}`); return i >= 0 ? process.argv[i + 1] : undefined; }
export const flag = (name: string): boolean => process.argv.includes(`--${name}`);
export function note(s: string): void { console.error(s); }
