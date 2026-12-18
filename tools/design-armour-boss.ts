/**
 * tools/design-armour-boss.ts
 * ---------------------------
 * Armour value vs the 16 bosses: classification of every boss attack, per-boss armour-tier effect
 * sizes, quest-plate vs craftable plate, candidate rule changes (counterfactuals applied by the
 * HARNESS, never to src/) and recommendations. Real core (src/core/worldCore.ts) via
 * tools/design-lib.ts; same deterministic approach as tools/design-boss.ts (injected SimClock
 * rng/now, bot that steps out of armed slams when `dodge`).
 *
 *   npx tsx tools/design-armour-boss.ts                # self-test, then full run (4 workers)
 *   npx tsx tools/design-armour-boss.ts --self-test    # negative controls only
 *   npx tsx tools/design-armour-boss.ts --quick        # 3 bosses, fewer seeds (smoke)
 *
 * Writes docs/v2/generated/design/armour-boss.json. Nothing under src/ is changed: counterfactual
 * slam rules are a REFUND applied just before the tick in which the real core detonates a slam
 * (hp += full - scaled), so the real code path, rng stream and tell/windup behaviour are untouched.
 * SIMULATION, NOT HUMAN PLAY. Evidence tags: verified | sim | inferred | assumed | outstanding.
 */
import { spawn } from "node:child_process";
import { readFileSync, writeFileSync, mkdirSync, rmSync } from "node:fs";
import { join } from "node:path";
import { deriveEquipBonus } from "../src/content/equipBonus.ts";
import { applyIntent, tick, equipBonusTotal } from "../src/core/worldCore.ts";
import { content, makeWorld, SimClock, setLevel, levelOf } from "../sims/harness.ts";
import {
  Any, equipment, byId, mean, median, r1, r2, r3, writeOut, arg, flag, OUT_DIR, readJson, COMBAT_SKILLS, spawnOf, ordinaryFood, ordinaryRoute, wieldReq, wearableAt,
} from "./design-lib.ts";
import { HUNT_GATES } from "../src/core/worldCore.ts";
import type { ItemId, WorldState } from "../src/core/types.ts";

export const BOSSES = ["quartermaster_brann", "ashen_widow", "hollow_warden", "bog_warden", "green_baron", "spine_warlord", "hollow_prophet", "boneman", "marrow_keeper", "greyback", "ashen_wyrm", "pale_warden", "delve_horror", "dread_ferryman", "gaunt_below", "vorlag"];
const items = content.items as Any;
const eb = content.equipBonus as Any;
const TIERS = [1, 3, 4, 5, 6, 9, 10];
const QUICK = flag("quick");
const SEEDS_TANK = QUICK ? [7, 19] : [7, 19, 43, 61, 97];
const SEEDS_KILL = QUICK ? [7, 19] : [7, 19, 43, 61, 97, 131];
const TANK_WINDOW = 120_000;
const KILL_LIMIT = 8 * 60_000;

// ---------------------------------------------------------------------------------------------
// Boss attack classification (verified from code + content)
// ---------------------------------------------------------------------------------------------
export type AttackClass = "ordinary-mitigable" | "specialised-preparation" | "mechanic-driven-communicated";
export interface AttackRow { boss: string; mechanic: string; cls: AttackClass; defenceRollApplies: boolean; reducedBy: string[]; bypass: string; communication: string[]; windupMs?: number; evidence: string; intentional: "yes" | "likely" | "unclear"; recommendation: string }

/** Pure classifier: reads a mechanic object from content. Exported for the negative control. */
export function classifyMechanic(m: Any, boss: Any): Omit<AttackRow, "boss"> {
  const tell = typeof m.tell === "string" && m.tell.length > 0;
  const comm = (extra: string[]): string[] => [...(tell ? ["log tell"] : []), ...extra];
  switch (m.type) {
    case "slam": return { mechanic: `slam x${m.mult} every ${m.every}`, cls: "mechanic-driven-communicated", defenceRollApplies: false, reducedBy: ["protection blessing x0.5", "pale_greaves x0.9", "NOT: armour, NOT bracing draught"], bypass: "damage = round(maxHit x mult), no accuracy roll, no random roll (worldCore.ts:8947)", communication: comm(["red pulsing ground tiles (render.ts:1946-1975)", `${m.windupMs} ms windup`, "tell names the action: MOVE"]), windupMs: m.windupMs, evidence: "worldCore.ts:8602-8611 arm, :8930-8960 detonate; types.ts:1342-1346 'the one boss move you dodge by MOVING'", intentional: tell && m.windupMs >= 2000 ? "yes" : "unclear", recommendation: "keep bypass; do not mitigate by armour (it is the dodge check). Optional: partial soak candidate in section 5." };
    case "cleave": return { mechanic: `cleave x${m.mult} every ${m.every}`, cls: "mechanic-driven-communicated", defenceRollApplies: false, reducedBy: ["protection blessing x0.5", "pale_greaves x0.9"], bypass: "same resolver as slam (resolveSlams)", communication: comm(["orange pulsing 3-wide swath (render.ts:1946-1975)", `${m.windupMs} ms windup`, "tell names the counter: get to its FLANK"]), windupMs: m.windupMs, evidence: "worldCore.ts:8615-8630", intentional: tell && m.windupMs >= 2000 ? "yes" : "unclear", recommendation: "keep bypass" };
    case "heavy": return { mechanic: `heavy x${m.mult} every ${m.every}`, cls: "ordinary-mitigable", defenceRollApplies: true, reducedBy: ["armour (defence roll lowers hit chance)", "protection blessing", "pale_greaves", "bracing draught"], bypass: "none", communication: comm([]), evidence: "worldCore.ts:8651-8655 multiplies the ordinary swing; it passes the defence roll at :8661", intentional: "yes", recommendation: "ordinary; add a non-text tell (animation/flash) because there is no ground marker" };
    case "enrage": return { mechanic: `enrage x${m.mult} below ${Math.round(m.below * 100)}% hp`, cls: "ordinary-mitigable", defenceRollApplies: true, reducedBy: ["armour", "blessing", "greaves", "bracing draught"], bypass: "none", communication: comm([]), evidence: "worldCore.ts:8566-8570, 8640", intentional: "yes", recommendation: "ordinary" };
    case "lifedrain": return { mechanic: `lifedrain ${m.frac}`, cls: "ordinary-mitigable", defenceRollApplies: true, reducedBy: ["armour (fewer landed hits = less healing)"], bypass: "none", communication: comm([]), evidence: "worldCore.ts:8689-8697 heals only on a landed, post-mitigation blow", intentional: "yes", recommendation: "ordinary" };
    case "selfheal": return { mechanic: `selfheal ${m.amount} below ${Math.round(m.below * 100)}%`, cls: "specialised-preparation", defenceRollApplies: false, reducedBy: ["burst damage before the threshold"], bypass: "n/a (does not damage the player)", communication: comm([]), evidence: "worldCore.ts:8571-8575", intentional: "yes", recommendation: "ordinary" };
    case "scaleguard": return { mechanic: `scaleguard ${m.reduce}`, cls: "specialised-preparation", defenceRollApplies: false, reducedBy: ["bring a weakness-exploiting style (ranged or listed weakness)"], bypass: "n/a (cuts player's melee output)", communication: comm(["Boss Log hint"]), evidence: "types.ts:1347-1349", intentional: "yes", recommendation: m.tell ? "ok" : "no tell string on this mechanic: add one (communication gap)" };
    case "recoil": return { mechanic: `recoil ${m.frac}`, cls: "specialised-preparation", defenceRollApplies: false, reducedBy: ["use ranged/magic (no recoil)", "cannot kill you (floor at 1 hp)"], bypass: "returns a fraction of YOUR melee damage; no defence roll (worldCore.ts:8101-8110)", communication: comm([]), evidence: "worldCore.ts:8099-8112", intentional: "yes", recommendation: "ok: counterplay is style choice" };
    case "wardshift": return { mechanic: `wardshift ${(m.styles ?? []).join("/")}`, cls: "specialised-preparation", defenceRollApplies: false, reducedBy: ["rotate attack style"], bypass: "n/a", communication: comm(["new style named in the log"]), evidence: "types.ts:1350-1358", intentional: "yes", recommendation: "ok" };
    case "summon": return { mechanic: `summon below ${Math.round(m.below * 100)}%`, cls: "specialised-preparation", defenceRollApplies: true, reducedBy: ["armour vs the adds"], bypass: "none", communication: comm([]), evidence: "worldCore.ts:8574-8579", intentional: "yes", recommendation: "ok" };
    default: return { mechanic: String(m.type), cls: "specialised-preparation", defenceRollApplies: true, reducedBy: [], bypass: "unknown", communication: comm([]), evidence: "unclassified", intentional: "unclear", recommendation: `unclassified mechanic type ${m.type} (${boss.id})` };
  }
}
function classificationTable(): AttackRow[] {
  const rows: AttackRow[] = [];
  for (const id of BOSSES) {
    const m = content.monsters[id]!;
    // The ordinary swing of every boss: passes the defence roll and the uniform 0..maxHit damage roll.
    rows.push({ boss: id, mechanic: `ordinary swing 0..${m.maxHit} (${m.attackStyle ?? "melee"}, ${m.speed}ms)`, cls: "ordinary-mitigable", defenceRollApplies: true, reducedBy: ["armour vs that damage type", "protection blessing", "pale_greaves", "bracing draught"], bypass: "none", communication: [], evidence: "worldCore.ts:8656-8664 (accuracyFrom(monsterAttackRoll, playerDefenceRoll))", intentional: "yes", recommendation: "ordinary" });
    for (const mech of (m.mechanics ?? []) as Any[]) rows.push({ boss: id, ...classifyMechanic(mech, m) });
    if (m.poison) rows.push({ boss: id, mechanic: `${m.venom ? "venom" : "poison"} ${m.poison}`, cls: "specialised-preparation", defenceRollApplies: false, reducedBy: ["antidote"], bypass: "status damage ignores armour", communication: [], evidence: "worldCore.ts:8668-8677", intentional: "yes", recommendation: "ok" });
  }
  return rows;
}

// ---------------------------------------------------------------------------------------------
// Kits and armour configurations
// ---------------------------------------------------------------------------------------------
type Equip = Record<string, string>;
const bis = readJson("docs/v2/generated/design/bis-matrix.json");
/** Standard ordinary-route kit at the largest stage <= level (min 10), style melee. Weapon/ammo/cape come from it; armour slots are replaced per config. */
function weaponKit(level: number): Equip {
  const stages = (bis.stages as Any[]).map((s) => s.level as number).filter((l) => l <= Math.max(10, level));
  const st = Math.max(...stages);
  const s = (bis.stages as Any[]).find((x) => x.level === st)!;
  const c = (s.composite as Any[]).find((x) => x.style === "melee" && x.kit === "standard-ordinary-route")!;
  const e: Equip = {}; for (const k of ["mainhand", "cape"]) if (c.equipment[k]) e[k] = c.equipment[k];
  return e;
}
const twoHand = (id: string): boolean => !!items[id]?.twoHand;
const exists = (id: string): boolean => !!items[id];
function tierSet(t: number, wp: string): Equip | null {
  const h = `helm_${t}`, a = `armor_${t}`, g = [`legs_${t}`, "legs_8"].find(exists), b = `boot_${t}`, sh = `shield_${t}`;
  if (![h, a, b].every(exists) || !g) return null;
  const e: Equip = { helmet: h, armor: a, legs: g, boots: b };
  if (!twoHand(wp) && exists(sh)) e["offhand"] = sh;
  return e;
}
const defOf = (id: string, t: string): number => { const b = eb[id]; return !b ? 0 : t === "stab" ? b.dStab : t === "slash" ? b.dSlash : t === "crush" ? b.dCrush : t === "magic" ? b.dMagic : b.dRange; };
const typeOf = (style: string | undefined): string => (style === "stab" || style === "slash" || style === "crush" || style === "ranged" || style === "magic" ? style : "crush");
/** Counter set: per slot, the ordinary-route wearable item with the highest defence vs the boss's damage type (quest-only and mastery items excluded). */
function counterSet(level: number, dtype: string, wp: string): Equip {
  const out: Equip = {};
  for (const slot of ["helmet", "armor", "legs", "boots", "offhand"]) {
    if (slot === "offhand" && twoHand(wp)) continue;
    let best: { id: string; v: number } | null = null;
    for (const e of equipment) {
      if (e.slot !== slot || e.requirements?.equipMastery) continue;
      const r = ordinaryRoute(e); if (!r.ok || r.questFloor !== undefined) continue;
      const w = wieldReq(e); if (w && w.level > level) continue;
      if (!wearableAt(level, e.id)) continue;
      const v = defOf(e.id, dtype);
      if (!best || v > best.v) best = { id: e.id, v };
    }
    if (best) out[slot] = best.id;
  }
  return out;
}
interface Config { name: string; armour: Equip; note: string }
function configsFor(level: number, boss: Any): Config[] {
  const wk = weaponKit(level); const wp = wk["mainhand"]!;
  const dt = typeOf(boss.attackStyle);
  const out: Config[] = [{ name: "none", armour: {}, note: "no helm/body/legs/boots/offhand" }];
  let bestT = 0;
  for (const t of TIERS) {
    const s = tierSet(t, wp); if (!s) continue;
    if (!Object.values(s).every((id) => wearableAt(level, id))) continue;
    out.push({ name: `T${t}`, armour: s, note: `helm/armor/legs/boots/shield tier ${t}${t >= 9 ? " (drop-only at the top)" : ""}` }); bestT = t;
  }
  if (bestT > 0) { const s = { ...tierSet(bestT, wp)!, armor: "marrow_keep_plate" }; out.push({ name: "plate", armour: s, note: `marrow_keep_plate body + tier ${bestT} rest (quest reward; no wield level)` }); }
  const cs = counterSet(level, dt, wp);
  if (Object.keys(cs).length) out.push({ name: `counter-${dt}`, armour: cs, note: `best ordinary-route piece per slot vs ${dt} damage` });
  return out;
}

// ---------------------------------------------------------------------------------------------
// Driver: real core, boss fight with per-source damage attribution and an optional harness-level counterfactual
// ---------------------------------------------------------------------------------------------
type CF = { kind: "none" } | { kind: "soak"; alpha: number; K: number } | { kind: "scale"; factor: number };
interface FS { boss: string; level: number; equipment: Equip; seed: number; unkillable: boolean; dodge: boolean; bless?: boolean; cf?: CF; window?: number; food?: number; limitMs?: number }
interface FR { ok: boolean; killed: boolean; died: boolean; durationMs: number; ttkMs: number | null; dmgTotal: number; dmgSlam: number; dmgHeavy: number; dmgOrdinary: number; monsterSwings: number; monsterHits: number; slamHits: number; slamAmounts: number[]; ate: number; hpEnd: number; graceUsed: number }
const HEALTHY_FOOD = (lvl: number): ItemId => ordinaryFood(lvl).id as ItemId;

function fightBoss(s: FS): FR {
  const nil: FR = { ok: false, killed: false, died: false, durationMs: 0, ttkMs: null, dmgTotal: 0, dmgSlam: 0, dmgHeavy: 0, dmgOrdinary: 0, monsterSwings: 0, monsterHits: 0, slamHits: 0, slamAmounts: [], ate: 0, hpEnd: 0, graceUsed: 0 };
  const objId = spawnOf(s.boss); const def = content.objects.find((o) => o.id === objId); const stats = content.monsters[s.boss];
  if (!objId || !def || !stats) return nil;
  const clock = new SimClock(s.seed); const state: WorldState = makeWorld(clock); const p = state.player as Any;
  for (const sk of COMBAT_SKILLS) setLevel(p, sk, s.level);
  setLevel(p, "bounty", 100);
  for (const g of Object.values(HUNT_GATES)) if (!p.bounty.unlocks.includes(g.unlock)) p.bounty.unlocks.push(g.unlock);
  p.maxHp = 10 + levelOf(p, "vitality"); p.hp = p.maxHp;
  p.equipment = {}; for (const [k, v] of Object.entries(s.equipment)) p.equipment[k] = v;
  p.quiver = 100000; p.grace = 100000; const g0 = p.grace;
  if (def.requiresFlag && !p.flags.includes(def.requiresFlag)) p.flags.push(def.requiresFlag);
  const foodId = HEALTHY_FOOD(s.level);
  if (!s.unkillable) for (let i = 0; i < (s.food ?? 20); i++) p.inventory[i] = { item: foodId, qty: 1 };
  const place = (): void => { const live = state.objects[objId]?.pos ?? { x: def.x, y: def.y }; p.pos = { x: live.x + 1, y: live.y }; p.prevPos = { ...p.pos }; p.path = []; };
  place();
  if (s.bless) {
    const style = stats.attackStyle === "ranged" ? "ranged" : stats.attackStyle === "magic" ? "magic" : "melee";
    const sp = content.spells.find((x) => (x as Any).deflectStyle === style && (x as Any).faithReq <= levelOf(p, "faith"));
    if (sp) applyIntent(state, content, { type: "TOGGLE_BLESSING", spell: sp.id }, clock.ctx());
  }
  applyIntent(state, content, { type: "INTERACT", objId, path: [] }, clock.ctx());
  if (s.unkillable && state.objects[objId]) (state.objects[objId] as Any).hp = 1e9;
  const r: FR = { ...nil, ok: true };
  const t0 = clock.now; const limit = s.window ?? s.limitMs ?? KILL_LIMIT; let dodged = false;
  const cf = s.cf ?? { kind: "none" };
  const heavyTells = new Set(((stats.mechanics ?? []) as Any[]).filter((m) => m.type === "heavy").map((m) => m.tell as string));
  const dtype = typeOf(stats.attackStyle);
  while (clock.now - t0 < limit) {
    clock.now += 100;
    const sl = (state.objects[objId] as Any)?.slam;
    if (s.dodge) {
      const inside = sl && (sl.tiles ? sl.tiles.some((t: Any) => t.x === Math.round(p.pos.x) && t.y === Math.round(p.pos.y)) : Math.max(Math.abs(p.pos.x - sl.x), Math.abs(p.pos.y - sl.y)) <= sl.radius);
      if (inside) { p.pos = { x: sl.x + (sl.radius ?? 1) + 2, y: sl.y + 3 }; p.prevPos = { ...p.pos }; p.path = []; dodged = true; }
      else if (!sl && dodged) { dodged = false; place(); applyIntent(state, content, { type: "INTERACT", objId, path: [] }, clock.ctx()); }
    }
    // Counterfactual: refund the part of a slam the candidate rule would remove, in the tick it detonates.
    let refund = 0;
    const sl2 = (state.objects[objId] as Any)?.slam;
    if (cf.kind !== "none" && sl2 && clock.now >= sl2.at) {
      const caught = sl2.tiles ? sl2.tiles.some((t: Any) => t.x === Math.round(p.pos.x) && t.y === Math.round(p.pos.y)) : Math.max(Math.abs(Math.round(p.pos.x) - sl2.x), Math.abs(Math.round(p.pos.y) - sl2.y)) <= sl2.radius;
      if (caught) {
        const full = Math.max(1, Math.round(stats.maxHit * sl2.mult));
        let kept = 1;
        if (cf.kind === "soak") { const d = defOf0(p, dtype); kept = 1 - cf.alpha * (d / (d + cf.K)); } else kept = cf.factor;
        refund = Math.max(0, Math.round(full * (1 - kept)));
        if (refund > 0) p.hp += refund;
      }
    }
    if (s.unkillable) { p.maxHp = 1_000_000; p.hp = 1_000_000; }
    else if (p.hp < p.maxHp * 0.55) {
      const slot = p.inventory.findIndex((i: Any) => i?.item === foodId);
      if (slot >= 0) for (const e of applyIntent(state, content, { type: "EAT", slot }, clock.ctx())) if (e.type === "HEALED" && e.amount > 0) r.ate++;
    }
    const evs = tick(state, content, clock.ctx());
    let heavyPending = false; let lastDmg = -1;
    const cl: { amount: number; cls: "ord" | "heavy" | "slam" }[] = [];
    for (let i = 0; i < evs.length; i++) {
      const e = evs[i]! as Any;
      if (e.type === "LOG" && heavyTells.has(e.message)) heavyPending = true;
      if (e.type === "DAMAGE" && e.targetId === "player") { cl.push({ amount: e.amount, cls: heavyPending ? "heavy" : "ord" }); heavyPending = false; lastDmg = cl.length - 1; }
      else if (e.type === "LOG" && /(slam|cleave) catches you square/.test(e.message) && lastDmg >= 0) { cl[lastDmg]!.cls = "slam"; }
      else if (e.type === "MONSTER_KILLED" && e.objId === objId) { r.killed = true; r.ttkMs = clock.now - t0; }
      else if (e.type === "PLAYER_DIED") r.died = true;
    }
    for (const c of cl) {
      if (c.cls === "slam") { const amt = Math.max(0, c.amount - refund); r.dmgSlam += amt; r.slamHits++; r.slamAmounts.push(amt); r.dmgTotal += amt; }
      else { r.monsterSwings++; if (c.amount > 0) r.monsterHits++; r.dmgTotal += c.amount; if (c.cls === "heavy") r.dmgHeavy += c.amount; else r.dmgOrdinary += c.amount; }
    }
    if ((r.killed && !s.unkillable) || r.died) break;
  }
  r.durationMs = clock.now - t0; r.hpEnd = p.hp; r.graceUsed = g0 - p.grace;
  return r;
}
function defOf0(p: Any, dtype: string): number { const b = equipBonusTotal(p, content); return dtype === "stab" ? b.dStab : dtype === "slash" ? b.dSlash : dtype === "crush" ? b.dCrush : dtype === "magic" ? b.dMagic : b.dRange; }

// ---------------------------------------------------------------------------------------------
// Aggregations
// ---------------------------------------------------------------------------------------------
interface Probe { swings: number; hitRate: number; dmgPerSwing: number; ordDps: number }
interface Cell { probe: Probe; boss: string; level: number; config: string; dodge: boolean; bless: boolean; cf: string; tank: { dps: number; dpsOrd: number; dpsHeavy: number; dpsSlam: number; hitRate: number; slamHits: number }; kill: { seeds: number; kills: number; deaths: number; survival: number; ttkMedianS: number | null; ateMedian: number | null; hpLostMedian: number | null; slamShare: number }; armourDef: number }
/**
 * Variance-reduced probe of the ORDINARY swing: the boss's swing interval is set to 250 ms in memory (hit chance and the
 * damage roll do not depend on speed) so each run samples ~12x more swings; slams are dodged so only ordinary and heavy
 * swings land. Expected ordinary damage per second is then dmgPerSwing / (real speed). (sim; the speed patch is restored.)
 */
function probeOrdinary(boss: string, level: number, equip: Equip, bless: boolean): Probe {
  const m = content.monsters[boss] as Any; const orig = m.speed; m.speed = 250;
  try {
    const rs = [7, 19, 43].map((sd) => fightBoss({ boss, level, equipment: equip, seed: sd, unkillable: true, dodge: true, bless, window: 300_000 }));
    const sw = rs.reduce((a, r) => a + r.monsterSwings, 0); const hits = rs.reduce((a, r) => a + r.monsterHits, 0); const dmg = rs.reduce((a, r) => a + r.dmgOrdinary + r.dmgHeavy, 0);
    const dps = sw ? (dmg / sw) / ((orig ?? 3000) / 1000) : 0;
    return { swings: sw, hitRate: sw ? r3(hits / sw) : 0, dmgPerSwing: sw ? r3(dmg / sw) : 0, ordDps: r3(dps) };
  } finally { m.speed = orig; }
}
function summarise(boss: string, level: number, cfg: Config, wk: Equip, dodge: boolean, bless: boolean, cf: CF, patchLabel: string): Cell {
  const equip: Equip = { ...wk, ...cfg.armour };
  const tank = SEEDS_TANK.map((sd) => fightBoss({ boss, level, equipment: equip, seed: sd, unkillable: true, dodge, bless, cf, window: TANK_WINDOW }));
  const kill = SEEDS_KILL.map((sd) => fightBoss({ boss, level, equipment: equip, seed: sd, unkillable: false, dodge, bless, cf, limitMs: KILL_LIMIT }));
  const ks = kill.filter((k) => k.killed && !k.died);
  const tot = (f: (r: FR) => number): number => mean(tank.map(f)) / (TANK_WINDOW / 1000);
  const swings = mean(tank.map((r) => r.monsterSwings)); const hits = mean(tank.map((r) => r.monsterHits));
  const dmgAll = mean(kill.map((k) => k.dmgTotal)); const dmgSl = mean(kill.map((k) => k.dmgSlam));
  const p0: Any = { equipment: equip }; const def0 = defOf0(p0, typeOf(content.monsters[boss]!.attackStyle));
  const probe = probeOrdinary(boss, level, equip, bless);
  return { probe, boss, level, config: cfg.name + patchLabel, dodge, bless, cf: cf.kind === "none" ? "none" : cf.kind === "soak" ? `soak a=${cf.alpha} K=${cf.K}` : `scale ${r3(cf.factor)}`, tank: { dps: r3(tot((r) => r.dmgTotal)), dpsOrd: r3(tot((r) => r.dmgOrdinary)), dpsHeavy: r3(tot((r) => r.dmgHeavy)), dpsSlam: r3(tot((r) => r.dmgSlam)), hitRate: swings ? r3(hits / swings) : 0, slamHits: r1(mean(tank.map((r) => r.slamHits))) }, kill: { seeds: kill.length, kills: kill.filter((k) => k.killed).length, deaths: kill.filter((k) => k.died).length, survival: r3(1 - kill.filter((k) => k.died).length / kill.length), ttkMedianS: ks.length ? r1(median(ks.map((k) => k.ttkMs! / 1000))!) : null, ateMedian: median(kill.map((k) => k.ate)), hpLostMedian: median(kill.map((k) => k.dmgTotal)), slamShare: dmgAll ? r3(dmgSl / dmgAll) : 0 }, armourDef: def0 };
}

// ---------------------------------------------------------------------------------------------
// Worker: everything for a chunk of bosses
// ---------------------------------------------------------------------------------------------
const PLATE_DEFS = [52, 60, 70, 80, 100];
const plateOrig = JSON.parse(JSON.stringify(items["marrow_keep_plate"]));
function setPlateDef(d: number | null): void {
  items["marrow_keep_plate"] = d === null ? JSON.parse(JSON.stringify(plateOrig)) : { ...plateOrig, def: d };
  eb["marrow_keep_plate"] = deriveEquipBonus(items["marrow_keep_plate"]);
  const ov = { dStab: 0, dSlash: 0, dCrush: 0, dMagic: 0, dRange: 0 }; void ov; // no EQUIP_BONUS_OVERRIDE for the plate (verified: equipBonus.ts overrides list)
}
function runChunk(ids: string[]): Any {
  const cells: Cell[] = []; const sweeps: Cell[] = []; const cands: Cell[] = [];
  for (const boss of ids) {
    const m = content.monsters[boss]!; const level = Math.min(100, Math.max(20, m.level)); const wk = weaponKit(level);
    const cfgs = configsFor(level, m);
    // A. armour matrix (dodge on / off), no counterfactual
    for (const c of cfgs) for (const dodge of [true, false]) cells.push(summarise(boss, level, c, wk, dodge, false, { kind: "none" }, ""));
    // D. prayer: protection blessing with none and best tier (needs the style's blessing wearable: Faith >= 37)
    const bestTier = [...cfgs].reverse().find((c) => /^T\d+$/.test(c.name));
    if (level >= 43) for (const c of [cfgs[0]!, bestTier].filter(Boolean) as Config[]) for (const dodge of [true, false]) cells.push(summarise(boss, level, c, wk, dodge, true, { kind: "none" }, ""));
    // B. candidates (slams that land): undodged only, plus one dodge-on control row
    const cfgSel = [cfgs[0]!, bestTier, cfgs.find((c) => c.name === "plate")].filter(Boolean) as Config[];
    const hitRateBase = (c: Config): number => { const e = cells.find((x) => x.boss === boss && x.config === c.name && !x.dodge && !x.bless && x.cf === "none"); return e ? e.tank.hitRate : 1; };
    for (const c of cfgSel) {
      for (const cf of [{ kind: "soak", alpha: 0.25, K: 100 }, { kind: "soak", alpha: 0.5, K: 100 }, { kind: "scale", factor: Math.max(0.05, hitRateBase(c)) }] as CF[]) cands.push(summarise(boss, level, c, wk, false, false, cf, ""));
      cands.push(summarise(boss, level, c, wk, true, false, { kind: "soak", alpha: 0.5, K: 100 }, " [dodge-on control]"));
    }
    // C. plate def sweep for the late bosses (plate needs act-2 + 3 quest kills, so it only matters >= L60)
    if (level >= 60) {
      const t10 = cfgs.find((c) => c.name === "T10") ?? cfgs.find((c) => /^T\d+$/.test(c.name) && c.name !== "T9");
      if (t10) {
        sweeps.push(summarise(boss, level, t10, wk, true, false, { kind: "none" }, ""));
        for (const d of PLATE_DEFS) { setPlateDef(d); const pc: Config = { name: `plate-def${d}`, armour: { ...t10.armour, armor: "marrow_keep_plate" }, note: "sweep" }; sweeps.push(summarise(boss, level, pc, wk, true, false, { kind: "none" }, "")); }
        setPlateDef(null);
      }
    }
  }
  return { cells, sweeps, cands };
}

// ---------------------------------------------------------------------------------------------
// Self-test: negative controls
// ---------------------------------------------------------------------------------------------
function selfTest(): boolean {
  const fail: string[] = []; let pass = 0; const chk = (n: string, ok: boolean): void => { if (ok) pass++; else fail.push(n); };
  const tbl = classificationTable();
  chk("16 bosses classified", new Set(tbl.map((r) => r.boss)).size === 16);
  chk("every slam/cleave row has a tell and windup >= 2000", tbl.filter((r) => /^(slam|cleave)/.test(r.mechanic)).every((r) => r.communication.includes("log tell") && (r.windupMs ?? 0) >= 2000));
  // NC1: a synthetic slam WITHOUT a tell must NOT be classified intentional (communication gap detector)
  const synth = classifyMechanic({ type: "slam", every: 4, mult: 2, radius: 1, windupMs: 900 }, { id: "synthetic" });
  chk("NC1 tell-less/short-windup slam is flagged 'unclear'", synth.intentional === "unclear");
  // NC2: unknown mechanic types surface instead of being silently accepted
  chk("NC2 unknown mechanic type is reported", /unclassified/.test(classifyMechanic({ type: "zzz" }, { id: "synthetic" }).recommendation));
  // NC3 (sim): slam damage ignores armour: identical slam amounts with no armour and with the best kit; ordinary swings DO differ
  const lvl = 60; const wk = weaponKit(lvl); const boss = "spine_warlord";
  const a = fightBoss({ boss, level: lvl, equipment: { ...wk }, seed: 7, unkillable: true, dodge: false, window: 90_000 });
  const b = fightBoss({ boss, level: lvl, equipment: { ...wk, ...tierSet(5, wk["mainhand"]!)! }, seed: 7, unkillable: true, dodge: false, window: 90_000 });
  const uniq = (x: number[]): string => [...new Set(x)].sort().join(",");
  chk("NC3 slam amounts identical with and without armour (bypass proven in sim)", a.slamAmounts.length > 0 && uniq(a.slamAmounts) === uniq(b.slamAmounts));
  chk("NC3b ordinary damage rate falls with armour (positive control)", b.dmgOrdinary < a.dmgOrdinary);
  // NC4: dodging prevents every slam hit
  const d = fightBoss({ boss, level: lvl, equipment: { ...wk }, seed: 7, unkillable: true, dodge: true, window: 90_000 });
  chk("NC4 dodge-on takes zero slam hits", d.slamHits === 0 && a.slamHits > 0);
  // NC5: counterfactual refund works and is inert when dodging
  const cfOn = fightBoss({ boss, level: lvl, equipment: { ...wk }, seed: 7, unkillable: true, dodge: false, window: 90_000, cf: { kind: "scale", factor: 0.5 } });
  chk("NC5 cf scale 0.5 halves slam damage", cfOn.slamHits === a.slamHits && Math.abs(cfOn.dmgSlam - a.dmgSlam / 2) <= a.slamHits);
  const cfDodge = fightBoss({ boss, level: lvl, equipment: { ...wk }, seed: 7, unkillable: true, dodge: true, window: 90_000, cf: { kind: "scale", factor: 0.5 } });
  chk("NC5b cf changes nothing when dodging", cfDodge.dmgTotal === d.dmgTotal);
  // NC6: determinism
  const a2 = fightBoss({ boss, level: lvl, equipment: { ...wk }, seed: 7, unkillable: true, dodge: false, window: 90_000 });
  chk("NC6 deterministic", a2.dmgTotal === a.dmgTotal && a2.slamHits === a.slamHits);
  console.error(`self-test: ${pass}/${pass + fail.length} PASS${fail.length ? " FAIL: " + fail.join("; ") : ""}`);
  return fail.length === 0;
}

// ---------------------------------------------------------------------------------------------
async function main(): Promise<void> {
  const w = arg("worker");
  if (w) { writeFileSync(arg("out")!, JSON.stringify(runChunk(w.split(",")))); return; }
  if (!selfTest()) { console.error("self-test failed; refusing to generate"); process.exit(1); }
  if (flag("self-test")) return;
  const ids = QUICK ? ["spine_warlord", "marrow_keeper", "vorlag"] : BOSSES;
  const tmp = join(OUT_DIR, "_tmparm"); mkdirSync(tmp, { recursive: true });
  const nW = 4; const chunks: string[][] = Array.from({ length: nW }, () => []);
  [...ids].sort((a, b) => content.monsters[b]!.level - content.monsters[a]!.level).forEach((id, i) => chunks[i % nW]!.push(id));
  const parts: Any[] = [];
  await Promise.all(chunks.filter((c) => c.length).map((c, i) => new Promise<void>((res, rej) => {
    const out = join(tmp, `c${i}.json`);
    const extra = QUICK ? ["--quick"] : [];
    const p = spawn(process.execPath, ["--import", "tsx", process.argv[1]!, "--worker", c.join(","), "--out", out, ...extra], { stdio: ["ignore", "inherit", "inherit"] });
    p.on("exit", (code) => { if (code === 0) { parts.push(JSON.parse(readFileSync(out, "utf8"))); res(); } else rej(new Error(`worker ${i} exit ${code}`)); });
  })));
  rmSync(tmp, { recursive: true, force: true });
  const cells: Cell[] = parts.flatMap((p) => p.cells), sweeps: Cell[] = parts.flatMap((p) => p.sweeps), cands: Cell[] = parts.flatMap((p) => p.cands);
  const find = (boss: string, config: string, dodge: boolean, bless = false): Cell | undefined => cells.find((c) => c.boss === boss && c.config === config && c.dodge === dodge && c.bless === bless && c.cf === "none");

  // Effect sizes per boss
  const effects = ids.map((boss) => {
    const m = content.monsters[boss]!; const level = Math.min(100, Math.max(20, m.level));
    const cfgNames = [...new Set(cells.filter((c) => c.boss === boss && !c.bless).map((c) => c.config))];
    const tiers = cfgNames.filter((n) => /^T\d+$/.test(n));
    const best = tiers[tiers.length - 1]; const lowest = tiers[0];
    const g = (cfg: string | undefined, dodge: boolean): Cell | undefined => (cfg ? find(boss, cfg, dodge) : undefined);
    // Expected damage rate = probe ordinary dps (+ measured slam dps when slams are not dodged).
    const rate = (c: Cell | undefined): number => (c ? c.probe.ordDps + c.tank.dpsSlam : 0);
    const ratio = (a: Cell | undefined, b: Cell | undefined): number | null => (a && b && rate(b) > 0 ? r3(rate(a) / rate(b)) : null);
    return {
      boss, level, attackStyle: m.attackStyle, configs: cfgNames,
      bestTier: best ?? null, lowestTier: lowest ?? null,
      dmgRateBestVsNone_dodgeOn: ratio(g(best, true), g("none", true)), dmgRateBestVsNone_dodgeOff: ratio(g(best, false), g("none", false)),
      dmgRateBestVsLowest_dodgeOn: ratio(g(best, true), g(lowest, true)), dmgRateBestVsLowest_dodgeOff: ratio(g(best, false), g(lowest, false)),
      plateVsBestTier_dodgeOn: ratio(g("plate", true), g(best, true)), plateVsBestTier_dodgeOff: ratio(g("plate", false), g(best, false)),
      counterVsBestTier_dodgeOn: ratio(g(cfgNames.find((n) => n.startsWith("counter")), true), g(best, true)),
      slamShareUndodgedBest: g(best, false)?.kill.slamShare ?? null,
      survival: Object.fromEntries(cfgNames.map((n) => [n, { dodgeOn: find(boss, n, true)?.kill.survival ?? null, dodgeOff: find(boss, n, false)?.kill.survival ?? null }])),
    };
  });

  const out = { meta: { generator: "tools/design-armour-boss.ts", evidence: "sim (real core, seeded SimClock, melee standard kit at the boss's level capped to [20,100]; armour slots replaced per config; `dodge` = bot steps out of armed slams; tank = unkillable 120 s window; kill = real HP + 20 ordinary food, 8 min limit)", seedsTank: SEEDS_TANK, seedsKill: SEEDS_KILL, tankWindowMs: TANK_WINDOW, killLimitMs: KILL_LIMIT, quick: QUICK, note: "level above 100 is capped (gaunt_below 110, vorlag 125 are fought at L100)" }, classification: classificationTable(), cells, effects, candidates: cands, plateSweep: sweeps };
  writeOut("armour-boss.json", out);
  console.error(`wrote armour-boss.json (${cells.length} cells, ${cands.length} candidate cells, ${sweeps.length} sweep cells)`);
  void r2; void byId;
}
main().catch((e) => { console.error(e); process.exit(1); });
