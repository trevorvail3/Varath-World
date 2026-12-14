/**
 * sims/combatMatrix.ts
 * --------------------
 * Melee vs ranged vs magic, per weapon family, at four level bands (V2 §13).
 * Each loadout is the best WEARABLE weapon of its family at that band; armour is
 * the same best-wearable set for everyone (armour is not style-specific in this
 * game, itself a finding). Offence pass = player unkillable (pure TTK); survival
 * pass = real HP, 20 food, eats at 55%.
 *
 *   npx tsx sims/combatMatrix.ts            # prints + writes docs/v2/generated/combat-matrix.md
 *
 * Reads: seeded, deterministic. Limits: single-target fights, no positioning,
 * no consumable buffs, no boss special-attack usage by the player; the bot
 * never kites. It measures raw loadout efficiency, not how a person plays.
 */
import { writeFileSync } from "node:fs";
import { content, makeWorld, SimClock, levelMatchedPlayer, levelOf, round } from "./harness.ts";
import { applyIntent, tick, equipRequirement } from "../src/core/worldCore.ts";
import { wepTypeOf } from "../src/content/weaponStyles.ts";
import type { ItemId, WorldState } from "../src/core/types.ts";

const BANDS = [20, 50, 80, 100];
const SEEDS = [7, 19, 43, 61];
const FOOD: ItemId = "health_elixir";
const LIMIT = 5 * 60_000;
/** KIT=1: survival pass also drinks buff potions, holds an offensive blessing and fires the special. */
const KIT = process.env["KIT"] === "1";
/** DODGE=1: the bot steps out of an armed boss slam (2+ s of warning) and walks back after. Models a player who reads the tell. */
const DODGE = process.env["DODGE"] === "1";

type Loadout = { name: string; kind: "melee" | "ranged" | "magic"; pick: (s: WorldState) => ItemId | null; autocast?: boolean };
const wearable = (s: WorldState, id: ItemId) => { const r = equipRequirement(content, id); return !r || levelOf(s.player, r.skill) >= r.level; };
const bestOf = (s: WorldState, pred: (id: string, d: any) => boolean): ItemId | null => {
  let best: { id: ItemId; score: number } | null = null;
  for (const [id, d] of Object.entries(content.items) as [string, any][]) {
    if (d.slot !== "mainhand" || d.tool || d.equipMastery || !pred(id, d) || !wearable(s, id as ItemId)) continue; // mastery-gated (Ascendant) gear is excluded: equipRequirement checks level only
    const b: any = content.equipBonus[id as ItemId]; const score = (d.tier ?? 0) * 1000 + (b?.str ?? 0) + (b?.rngStr ?? 0) + (b?.magDmg ?? 0) + (b?.aStab ?? 0) + (b?.aRange ?? 0) + (b?.aMagic ?? 0);
    if (!best || score > best.score) best = { id: id as ItemId, score };
  }
  return best?.id ?? null;
};
const loadouts: Loadout[] = [
  ...["sword", "dagger", "spear", "hammer", "claymore"].map((f): Loadout => ({ name: f, kind: "melee", pick: (s) => bestOf(s, (_i, d) => !d.ranged && !d.magic && wepTypeOf(d) === f) })),
  { name: "bow", kind: "ranged", pick: (s) => bestOf(s, (_i, d) => !!d.ranged) },
  { name: "staff:bolt", kind: "magic", pick: (s) => bestOf(s, (_i, d) => !!d.magic) },
  { name: "staff:autocast", kind: "magic", autocast: true, pick: (s) => bestOf(s, (_i, d) => !!d.magic) },
];

type R = { ttk: number | null; hit: number; ate: number; died: boolean; spent: number };
function fight(L: Loadout, band: number, _monster: string, objId: string, seed: number, heal: boolean): R | null {
  const clock = new SimClock(seed); const state = makeWorld(clock); const p = state.player;
  levelMatchedPlayer(state, band);
  const w = L.pick(state); if (!w) return null;
  p.equipment.mainhand = w;
  p.maxHp = 10 + levelOf(p, "vitality"); p.hp = p.maxHp;
  (p as any).quiver = 5000; (p as any).grace = 100000;
  if (L.autocast) {
    const sp = content.spells.filter((s) => s.kind === "attack" && levelOf(p, "faith") >= s.faithReq).sort((a, b) => (b.dmgMult ?? 0) - (a.dmgMult ?? 0))[0];
    if (sp) applyIntent(state, content, { type: "SET_AUTOCAST", spell: sp.id }, clock.ctx());
  }
  const def = content.objects.find((o) => o.id === objId)!;
  if (def.requiresFlag && !p.flags.includes(def.requiresFlag)) p.flags.push(def.requiresFlag);
  if (!heal) for (let i = 0; i < 20; i++) p.inventory[i] = { item: FOOD, qty: 1 };
  if (!heal && KIT) {
    // 14 food + a full set of useful potions; Faith/Grace as the band allows.
    for (let i = 14; i < 20; i++) p.inventory[i] = null;
    const pots: ItemId[] = L.kind === "melee" ? ["pot_warrior", "pot_battlemind", "pot_ironhide", "brace_tonic"] : L.kind === "ranged" ? ["pot_archer", "pot_ironhide", "brace_tonic"] : ["pot_ironhide", "brace_tonic"];
    pots.forEach((id, k) => { if (content.items[id]) p.inventory[14 + k] = { item: id, qty: 1 }; });
    for (let k = 14; k < 20; k++) { const it = p.inventory[k]; if (it) applyIntent(state, content, { type: "EAT", slot: k }, clock.ctx()); }
    const bl = ["zealots_fury", "keen_prayer"].find((id) => { const sp = content.spells.find((x) => x.id === id); return sp && levelOf(p, "faith") >= sp.faithReq; });
    if (bl) applyIntent(state, content, { type: "TOGGLE_BLESSING", spell: bl }, clock.ctx());
  }
  const q0 = (p as any).quiver, g0 = (p as any).grace;
  const place = () => { const live = state.objects[objId]?.pos ?? { x: def.x, y: def.y }; p.pos = { x: live.x + 1, y: live.y }; p.prevPos = { ...p.pos }; p.path = []; };
  place();
  applyIntent(state, content, { type: "INTERACT", objId, path: [] }, clock.ctx());
  const t0 = clock.now; let swings = 0, hits = 0, ate = 0, died = false, dodged = false, ttk: number | null = null;
  while (clock.now - t0 < LIMIT) {
    clock.now += 100;
    if (DODGE && !heal) {
      const o = state.objects[objId] as any; const sl = o?.slam;
      if (sl && Math.max(Math.abs(p.pos.x - sl.x), Math.abs(p.pos.y - sl.y)) <= sl.radius) { p.pos = { x: sl.x + sl.radius + 1, y: sl.y }; p.prevPos = { ...p.pos }; p.path = []; dodged = true; }
      else if (!sl && dodged) { dodged = false; place(); applyIntent(state, content, { type: "INTERACT", objId, path: [] }, clock.ctx()); }
    }
    if (!heal && KIT && (p as any).spec >= 100 && !(p as any).specArmed) applyIntent(state, content, { type: "SPECIAL" }, clock.ctx());
    if (heal) { p.maxHp = 1_000_000; p.hp = 1_000_000; }
    else if (p.hp < p.maxHp * 0.55) { const slot = p.inventory.findIndex((i) => i?.item === FOOD); if (slot >= 0) for (const e of applyIntent(state, content, { type: "EAT", slot }, clock.ctx())) if (e.type === "HEALED" && e.amount > 0) ate++; }
    for (const e of tick(state, content, clock.ctx())) {
      if (e.type === "DAMAGE" && e.targetId === objId) { swings++; if (e.amount > 0) hits++; }
      else if (e.type === "MONSTER_KILLED" && e.objId === objId) ttk = clock.now - t0;
      else if (e.type === "PLAYER_DIED") died = true;
    }
    if (ttk !== null || died) break;
  }
  const spent = L.kind === "ranged" ? q0 - (p as any).quiver : L.autocast ? g0 - (p as any).grace : 0;
  return { ttk, hit: swings ? hits / swings : 0, ate, died, spent };
}
const med = (a: number[]) => { if (!a.length) return null; const s = [...a].sort((x, y) => x - y); return s[Math.floor((s.length - 1) / 2)]!; };

const spawn = new Map<string, string>();
for (const o of content.objects) if (o.kind === "monster" && o.monster && !spawn.has(o.monster)) spawn.set(o.monster, o.id);
const mons = [...spawn.keys()].map((m) => content.monsters[m]!).filter(Boolean);

let md = `<!-- GENERATED by sims/combatMatrix.ts — do not edit -->\n# Combat matrix: melee vs ranged vs magic\n\nSeeded (${SEEDS.length} seeds), single target, best wearable weapon per family at each level band, same armour for all. TTK = median seconds to kill with an unkillable player; "dies" = deaths out of ${SEEDS.length} with 20 food eaten at 55% HP; "food" = median bites per kill; "spent" = arrows (bow) or Grace (autocast) per kill.\n`;
const rel: Record<string, number[]> = {};
for (const band of BANDS) {
  const near = mons.filter((m) => Math.abs((m.level ?? 1) - band) <= 12 && !(m.bountyReq)).sort((a, b) => a.level - b.level);
  const pick = near.length <= 5 ? near : [0, 0.25, 0.5, 0.75, 1].map((f) => near[Math.round(f * (near.length - 1))]!);
  const uniq = [...new Map(pick.map((m) => [m.id, m])).values()];
  md += `\n## Band L${band}  (targets: ${uniq.map((m) => `${m.name} L${m.level}${m.boss ? " boss" : ""}`).join(", ")})\n\n| Monster | Loadout | Weapon | TTK s | Hit% | Dies | Food | Spent |\n|---|---|---|---|---|---|---|---|\n`;
  for (const m of uniq) {
    const baseline: number[] = [];
    for (const L of loadouts) {
      const off = SEEDS.map((s) => fight(L, band, m.id, spawn.get(m.id)!, s, true)).filter((x): x is R => !!x);
      if (!off.length) { md += `| ${m.name} | ${L.name} | – | no wearable weapon | | | | |\n`; continue; }
      const sv = SEEDS.map((s) => fight(L, band, m.id, spawn.get(m.id)!, s, false)).filter((x): x is R => !!x);
      const ttk = med(off.filter((x) => x.ttk !== null).map((x) => x.ttk! / 1000));
      const w = (() => { const st = makeWorld(new SimClock(1)); levelMatchedPlayer(st, band); return L.pick(st); })();
      md += `| ${m.name} | ${L.name} | ${w} | ${ttk === null ? "timeout" : round(ttk, 1)} | ${round((med(off.map((x) => x.hit)) ?? 0) * 100, 0)} | ${sv.filter((x) => x.died).length}/${sv.length} | ${med(sv.map((x) => x.ate)) ?? "–"} | ${med(off.map((x) => x.spent)) || ""} |\n`;
      if (ttk !== null && L.kind === "melee") baseline.push(ttk);
      if (ttk !== null) (rel[`${band}|${L.name}|${m.id}`] = [ttk, Math.min(...(baseline.length ? baseline : [ttk]))]);
    }
  }
}
// Summary: per band & loadout, median ratio of TTK to the fastest melee family on the same monster.
md += `\n## Summary: TTK relative to the fastest melee family on the same target (1.00 = as fast; higher = slower)\n\n| Band | ${loadouts.map((l) => l.name).join(" | ")} |\n|---|${loadouts.map(() => "---").join("|")}|\n`;
for (const band of BANDS) {
  const cells = loadouts.map((L) => {
    const rs: number[] = [];
    for (const [k, v] of Object.entries(rel)) { const t = v[0]!; const [b, n, mid] = k.split("|"); if (+b! !== band || n !== L.name) continue; const fastest = Math.min(...loadouts.filter((x) => x.kind === "melee").map((x) => rel[`${band}|${x.name}|${mid}`]?.[0] ?? Infinity)); if (isFinite(fastest)) rs.push(t / fastest); }
    const m = med(rs); return m === null ? "–" : round(m, 2).toFixed(2);
  });
  md += `| L${band} | ${cells.join(" | ")} |\n`;
}
writeFileSync(new URL(DODGE ? "../docs/v2/generated/combat-matrix-kit-dodge.md" : KIT ? "../docs/v2/generated/combat-matrix-kit.md" : "../docs/v2/generated/combat-matrix.md", import.meta.url), md);
console.log(md.split("\n").filter((l) => l.startsWith("## ") || l.startsWith("| L") || l.startsWith("| Band") || l.startsWith("|---|---|---|---|---|---|---|")).join("\n"));
