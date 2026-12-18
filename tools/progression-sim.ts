/**
 * tools/progression-sim.ts
 * ------------------------
 * Thin helpers that drive the REAL core (createWorld / applyIntent / tick) through the existing
 * sims/harness.ts plumbing, to measure one loadout against one monster. This is NOT a combat
 * engine: every roll, hit chance and damage number comes from src/core/worldCore.ts. These helpers
 * only choose what the player wears, set levels, and total the DAMAGE events the core emits.
 *
 * SIMULATION, not human play: a seeded bot that stands still and trades blows; no kiting, no
 * consumable buffs, no special attack, no travel, no supply logistics (unless a mode adds food).
 */
import { content, makeWorld, SimClock, setLevel, levelOf } from "../sims/harness.ts";
import { applyIntent, tick, equipRequirement, HUNT_GATES } from "../src/core/worldCore.ts";
import type { ItemId, SkillId, WorldState } from "../src/core/types.ts";

export { content };
export const COMBAT_SKILLS: SkillId[] = ["vitality", "edge", "vigour", "ward", "draw", "faith"];

export interface FightSpec {
  monster: string;
  /** Combat skill levels for the wearer (all six set to this unless `levels` overrides). */
  level: number;
  levels?: Partial<Record<SkillId, number>>;
  /** Slot -> item id to wear (overrides everything not listed is EMPTY except what `keep` lists). */
  equipment: Record<string, string>;
  seed: number;
  /** Measurement window in ms (steady-state DPS mode) or until-kill if `window` omitted. */
  window?: number;
  /** Make the target effectively immortal so a fixed window measures steady-state output. */
  immortalTarget?: boolean;
  /** Unkillable player (measures offence / incoming damage rates) vs real HP + food (survival). */
  unkillable: boolean;
  /** Food items carried when !unkillable. */
  food?: number;
  quiver?: number;
  grace?: number;
  limitMs?: number;
  /** Index into WEAPON_STYLES[family] to select before the fight (SET_ATTACK_OPTION intent). */
  attackOption?: number;
  /** A player who reads the tell: steps out of an armed slam/cleave and walks back (same idea as sims/combatMatrix.ts DODGE=1). */
  dodge?: boolean;
}

export interface FightResult {
  ok: boolean;
  ttkMs: number | null;
  durationMs: number;
  playerSwings: number; playerHits: number; damageDealt: number;
  monsterSwings: number; monsterHits: number; damageTaken: number;
  died: boolean; ate: number;
}

const spawnFor = new Map<string, string>();
for (const o of content.objects) if (o.kind === "monster" && o.monster && !spawnFor.has(o.monster)) spawnFor.set(o.monster, o.id);
export const spawnOf = (monster: string): string | undefined => spawnFor.get(monster);

export function wearable(level: Partial<Record<SkillId, number>> & { _all: number }, id: string): boolean {
  const req = equipRequirement(content, id as ItemId);
  if (!req) return true;
  return (level[req.skill] ?? level._all) >= req.level;
}

export function runFight(spec: FightSpec): FightResult {
  const clock = new SimClock(spec.seed);
  const state: WorldState = makeWorld(clock);
  const p = state.player;
  const objId = spawnFor.get(spec.monster);
  const stats = content.monsters[spec.monster];
  const def = content.objects.find((o) => o.id === objId);
  const nil: FightResult = { ok: false, ttkMs: null, durationMs: 0, playerSwings: 0, playerHits: 0, damageDealt: 0, monsterSwings: 0, monsterHits: 0, damageTaken: 0, died: false, ate: 0 };
  if (!objId || !stats || !def) return nil;

  for (const s of COMBAT_SKILLS) setLevel(p, s, spec.levels?.[s] ?? spec.level);
  setLevel(p, "bounty", 100); // bounty gates are not the question being measured
  for (const gate of Object.values(HUNT_GATES)) if (!p.bounty.unlocks.includes(gate.unlock)) p.bounty.unlocks.push(gate.unlock);
  p.maxHp = 10 + levelOf(p, "vitality"); p.hp = p.maxHp;
  p.equipment = {} as typeof p.equipment;
  for (const [slot, id] of Object.entries(spec.equipment)) (p.equipment as Record<string, string>)[slot] = id;
  (p as Any).quiver = spec.quiver ?? 100000;
  (p as Any).grace = spec.grace ?? 100000;
  if (def.requiresFlag && !p.flags.includes(def.requiresFlag)) p.flags.push(def.requiresFlag);
  if (!spec.unkillable) for (let i = 0; i < (spec.food ?? 20); i++) p.inventory[i] = { item: "health_elixir" as ItemId, qty: 1 };
  const place = (): void => { const live = state.objects[objId]?.pos ?? { x: def.x, y: def.y }; p.pos = { x: live.x + 1, y: live.y }; p.prevPos = { ...p.pos }; p.path = []; };
  place();
  if (spec.attackOption !== undefined) applyIntent(state, content, { type: "SET_ATTACK_OPTION", option: spec.attackOption }, clock.ctx());
  applyIntent(state, content, { type: "INTERACT", objId, path: [] }, clock.ctx());
  if (spec.immortalTarget && state.objects[objId]) (state.objects[objId] as Any).hp = 1e9;

  let dodged = false;
  const t0 = clock.now;
  const limit = spec.window ?? spec.limitMs ?? 5 * 60_000;
  const r: FightResult = { ...nil, ok: true };
  while (clock.now - t0 < limit) {
    clock.now += 100;
    if (spec.dodge) {
      const sl = (state.objects[objId] as Any)?.slam;
      const inside = sl && (sl.tiles ? sl.tiles.some((t: { x: number; y: number }) => t.x === Math.round(p.pos.x) && t.y === Math.round(p.pos.y)) : Math.max(Math.abs(p.pos.x - sl.x), Math.abs(p.pos.y - sl.y)) <= sl.radius);
      if (inside) { p.pos = { x: sl.x + (sl.radius ?? 1) + 2, y: sl.y + 3 }; p.prevPos = { ...p.pos }; p.path = []; dodged = true; }
      else if (!sl && dodged) { dodged = false; place(); applyIntent(state, content, { type: "INTERACT", objId, path: [] }, clock.ctx()); }
    }
    if (spec.unkillable) { p.maxHp = 1_000_000; p.hp = 1_000_000; }
    else if (p.hp < p.maxHp * 0.55) {
      const slot = p.inventory.findIndex((i) => i?.item === "health_elixir");
      if (slot >= 0) for (const e of applyIntent(state, content, { type: "EAT", slot }, clock.ctx())) if (e.type === "HEALED" && e.amount > 0) r.ate++;
    }
    for (const e of tick(state, content, clock.ctx())) {
      if (e.type === "DAMAGE" && e.targetId === objId) { r.playerSwings++; if (e.amount > 0) { r.playerHits++; r.damageDealt += e.amount; } }
      else if (e.type === "DAMAGE" && e.targetId === "player") { r.monsterSwings++; if (e.amount > 0) { r.monsterHits++; r.damageTaken += e.amount; } }
      else if (e.type === "MONSTER_KILLED" && e.objId === objId) r.ttkMs = clock.now - t0;
      else if (e.type === "PLAYER_DIED") r.died = true;
    }
    if ((r.ttkMs !== null && !spec.immortalTarget) || r.died) break;
  }
  r.durationMs = clock.now - t0;
  return r;
}

export const SEEDS = [7, 19, 43, 61, 97, 131];
export const median = (a: number[]): number | null => { if (!a.length) return null; const s = [...a].sort((x, y) => x - y); return s[Math.floor((s.length - 1) / 2)]!; };
export const mean = (a: number[]): number => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : NaN);
export const sd = (a: number[]): number => { if (a.length < 2) return 0; const m = mean(a); return Math.sqrt(a.reduce((x, y) => x + (y - m) ** 2, 0) / (a.length - 1)); };
export const r2 = (n: number): number => Math.round(n * 100) / 100;
export const r3 = (n: number): number => Math.round(n * 1000) / 1000;

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Any = any;

/** A fresh seeded world plus its clock, for ad-hoc intent-level probes (shop loops, tool swaps, start state). */
export function makeWorldForTest(seed: number): { state: WorldState; clock: SimClock; ctx: () => ReturnType<SimClock["ctx"]> } {
  const clock = new SimClock(seed);
  const state = makeWorld(clock);
  return { state, clock, ctx: () => clock.ctx() };
}
