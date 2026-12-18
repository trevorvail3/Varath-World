/**
 * tools/progression-sources.ts
 * ----------------------------
 * Shared, READ-ONLY acquisition-source collector for the V2 progression inventory and validation.
 * Pure function of the live content registry plus constants parsed (and asserted) from
 * src/core/worldCore.ts. It never writes under src/ and keeps NO hand-maintained registry.
 *
 * Independence note: this is written from the game's own grant code paths (worldCore.ts), not
 * derived from tools/progression-audit.ts. It adds a second, structural check (a generic deep walk
 * of every content registry, plus a literal scan of the source text) so an item that is granted by
 * a path the typed collector does not know about is still discovered.
 *
 * EVIDENCE CLASSES (used in all derived reports): verified / reported / inferred / assumed / outstanding.
 */
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import {
  CONTAINER_TABLES, CLUE_TIERS, POTION_POOL, SUPERIOR_UNIQUES, FOUNDER_ITEMS, ASCENDANT_EMBER,
} from "../src/core/worldCore.ts";

type Any = any;
export const ROOT = fileURLToPath(new URL("..", import.meta.url));
export const CORE_PATH = join(ROOT, "src/core/worldCore.ts");
export const CORE_SRC = readFileSync(CORE_PATH, "utf8");
export const CORE_LINES = CORE_SRC.split("\n");

/** Parse a numeric `const NAME = <expr>;` from worldCore.ts and return it with its line number. */
export function parseConst(name: string): { value: number; line: number } {
  const re = new RegExp(`^(?:export )?const ${name}\\s*(?::[^=]+)?=\\s*([\\d_.\\s/*+()-]+);`);
  const i = CORE_LINES.findIndex((l) => re.test(l));
  if (i < 0) throw new Error(`parseConst: ${name} not found in worldCore.ts (the tool must be updated, not guessed)`);
  const expr = re.exec(CORE_LINES[i]!)![1]!.replace(/_/g, "");
  return { value: Function(`"use strict";return (${expr})`)() as number, line: i + 1 };
}
export const PET_DROP_CHANCE = parseConst("PET_DROP_CHANCE");
export const OUTFIT_DROP_CHANCE = parseConst("OUTFIT_DROP_CHANCE");
export const SUPERIOR_UNIQUE_ODDS = parseConst("SUPERIOR_UNIQUE_ODDS");
export const STARTING_GOLD = parseConst("STARTING_GOLD");
export const SALE_TAX = parseConst("SALE_TAX");

export interface Source {
  kind: string;
  ref: string;
  /** Per-event probability where one exists (per kill / per action / per open / per roll). */
  chance?: number;
  /** Free-text detail (price, quantities, gating). */
  detail?: string;
  /** Gating condition (flag, rep, level) if any. */
  gate?: string;
  /** false when the source cannot currently fire (e.g. monster is not placed in the world). */
  reachable: boolean;
  /** Level/skill hint used to derive an "obtain" stage. */
  obtainLevel?: number;
}

export type SourceMap = Map<string, Source[]>;

/** Walk every enumerable string in a registry; call fn(path, string). */
function deepStrings(v: Any, path: string, fn: (path: string, s: string) => void): void {
  if (typeof v === "string") { fn(path, v); return; }
  if (Array.isArray(v)) { v.forEach((x, i) => deepStrings(x, `${path}[${i}]`, fn)); return; }
  if (v && typeof v === "object") for (const [k, x] of Object.entries(v)) deepStrings(x, `${path}.${k}`, fn);
}

/** Typed source collector: every route by which the CORE grants an item. */
export function collectSources(c: Any): SourceMap {
  const out: SourceMap = new Map();
  const add = (id: unknown, s: Source): void => {
    if (typeof id !== "string" || !c.items[id]) return;
    (out.get(id) ?? out.set(id, []).get(id)!).push(s);
  };
  const placed = new Set<string>((c.objects as Any[]).filter((o) => o.kind === "monster").map((o) => o.monster));

  // Skill actions: recipes (requires/requiresAny) and node yields.
  for (const a of c.actions as Any[]) {
    const isRecipe = !!(a.requires || a.requiresAny);
    add(a.produces, {
      kind: isRecipe ? "craft" : "gather", ref: a.id, reachable: true, obtainLevel: a.levelReq,
      detail: `${a.skill} L${a.levelReq}${a.requires ? " needs " + JSON.stringify(a.requires) : ""}${a.requiresAny ? " needsAny " + a.requiresAny.join("|") : ""}${a.produceQty ? " x" + a.produceQty : ""}`,
    });
    if (a.rareDrop) add(a.rareDrop.item, { kind: "gather_rare", ref: a.id, chance: a.rareDrop.chance, reachable: true, obtainLevel: a.levelReq, detail: `${a.skill} L${a.levelReq}, per action` });
    if (a.seedDrop) add(a.seedDrop.item, { kind: "gather_rare", ref: a.id, chance: a.seedDrop.chance, reachable: true, obtainLevel: a.levelReq, detail: `seed, ${a.skill}` });
  }
  // Monster / boss drops (each drop an independent Bernoulli per kill; legendary tier gets a prior-clear boost).
  for (const [mid, m] of Object.entries(c.monsters) as [string, Any][]) {
    for (const d of m.drops ?? []) {
      add(d.item, {
        kind: m.boss ? "boss_drop" : "monster_drop", ref: mid, chance: d.chance, reachable: placed.has(mid), obtainLevel: m.level,
        detail: `${d.tier ?? "?"}${d.min !== undefined ? ` qty ${d.min}-${d.max ?? d.min}` : ""}; monster L${m.level}`,
      });
    }
  }
  // Shops (gold, barter, flag/rep gated).
  for (const s of c.shops as Any[]) {
    for (const l of s.stock as Any[]) {
      const gate = l.requiresFlag ? `flag:${l.requiresFlag}` : l.requiresRep ? `rep:${l.requiresRep.faction}>=${l.requiresRep.amount}` : undefined;
      add(l.item, {
        kind: l.costItem ? "shop_barter" : gate ? "shop_gated" : "shop", ref: s.id, reachable: true, ...(gate ? { gate } : {}),
        detail: l.costItem ? `${l.costQty}x ${l.costItem} per ${l.qty ?? 1}` : `${l.price}g per ${l.qty ?? 1}${l.restockMs ? `; max ${l.max ?? 1} restock ${l.restockMs}ms` : ""}`,
      });
    }
  }
  // Quests: reward items and choice-option giveItem.
  for (const q of c.quests as Any[]) {
    for (const r of q.reward?.items ?? []) add(r.item, { kind: "quest_reward", ref: q.id, reachable: true, detail: `act ${q.act}; requires ${JSON.stringify(q.requiresFlags ?? [])}` });
    for (const st of q.steps) for (const o of st.options ?? []) if (o.giveItem) add(o.giveItem, { kind: "quest_choice", ref: q.id, reachable: true, detail: `option "${o.label}"` });
  }
  for (const [id, cr] of Object.entries(c.crops) as [string, Any][]) {
    add(cr.produce, { kind: "farm", ref: id, reachable: true });
    add(cr.bonusDrop, { kind: "farm_bonus", ref: id, reachable: true });
    add(cr.seed, { kind: "farm_seed", ref: id, reachable: true });
  }
  for (const t of c.thieveTargets as Any[]) for (const l of t.loot ?? []) add(l.item, { kind: "thieve", ref: t.id, reachable: true });
  // World objects: dungeon chest loot, shrine finds, ground items.
  for (const o of c.objects as Any[]) {
    for (const l of o.loot ?? []) add(l.item, { kind: "world_chest", ref: o.id, reachable: true, detail: `once per character; qty ${l.qty}` });
    if (o.find?.item) add(o.find.item, { kind: "world_find", ref: o.id, reachable: true, detail: `once per character (flag ${o.find.flag})` });
  }
  // Containers (caskets, crates): weighted rolls plus independent rare rolls.
  for (const [cid, t] of Object.entries(CONTAINER_TABLES) as [string, Any][]) {
    const totalW = t.lines.reduce((n: number, l: Any) => n + l.w, 0);
    for (const l of t.lines) add(l.item, { kind: "container", ref: cid, chance: 1 - Math.pow(1 - l.w / totalW, t.rolls), reachable: true, detail: `per open, ${t.rolls} weighted rolls (w ${l.w}/${totalW})` });
    for (const r of t.rare ?? []) add(r.item, { kind: "container_rare", ref: cid, chance: 1 / r.one, reachable: true, detail: `per open 1/${r.one}` });
  }
  for (const t of CLUE_TIERS as Any[]) {
    add(t.item, { kind: "clue_scroll", ref: t.tier, chance: 1 / t.odds, reachable: true, detail: `per eligible kill 1/${t.odds}` });
    add(t.casket, { kind: "clue_casket", ref: t.tier, reachable: true });
  }
  for (const p of POTION_POOL as Any[]) add(p.item, { kind: "kill_potion_pool", ref: "any-kill", reachable: true, detail: `weight ${p.w}, min monster level ${p.minLevel}` });
  for (const l of c.bountyShop as Any[]) add(l.item, { kind: "bounty_shop", ref: "hunt_marks", reachable: true, detail: `${l.cost} marks` });
  for (const id of SUPERIOR_UNIQUES as string[]) add(id, { kind: "superior_unique", ref: "superior_kill", chance: 1 / SUPERIOR_UNIQUE_ODDS.value / (SUPERIOR_UNIQUES as string[]).length, reachable: true, detail: `per Superior kill 1/${SUPERIOR_UNIQUE_ODDS.value} x 1/${(SUPERIOR_UNIQUES as string[]).length}` });
  for (const id of FOUNDER_ITEMS as string[]) add(id, { kind: "code_grant", ref: "founder-entitlement", reachable: true });
  add(ASCENDANT_EMBER, { kind: "code_grant", ref: "mastery-star", reachable: true });
  // Skill outfits / skilling pets: the grant is data-driven (meta.skillBonus / meta.petSkill) in worldCore.
  for (const [id, d] of Object.entries(c.items) as [string, Any][]) {
    if (typeof d.meta?.skillBonus === "string" && d.slot !== "companion") add(id, { kind: "outfit_drop", ref: `skill:${d.meta.skillBonus}`, chance: OUTFIT_DROP_CHANCE.value, reachable: true, detail: `per successful ${d.meta.skillBonus} action (worldCore.ts:${OUTFIT_DROP_CHANCE.line})` });
    if (typeof d.meta?.petSkill === "string") add(id, { kind: "skill_pet", ref: `skill:${d.meta.petSkill}`, chance: PET_DROP_CHANCE.value, reachable: true, detail: `per successful action (worldCore.ts:${PET_DROP_CHANCE.line})` });
    if (typeof d.meta?.petBoss === "string") add(id, { kind: "boss_pet", ref: d.meta.petBoss, reachable: true, detail: "boss pet (see monster drop table if listed)" });
    if (d.doseNext) add(d.doseNext, { kind: "dose_chain", ref: id, reachable: true });
  }
  return out;
}

/** Structural second opinion: every registry path that names each item (excluding the item table itself). */
export function genericContentRefs(c: Any): Map<string, string[]> {
  const out = new Map<string, string[]>();
  for (const k of Object.keys(c)) {
    if (k === "items" || k === "equipBonus" || k === "map") continue;
    deepStrings(c[k], k, (path, s) => {
      if (!c.items[s]) return;
      // Normalise array indexes so the per-item list stays compact.
      (out.get(s) ?? out.set(s, []).get(s)!).push(path.replace(/\[\d+\]/g, "[]").replace(/\.(?:[a-z][a-z0-9_]*_[a-z0-9_]+)(?=\.)/g, ".<id>"));
    });
    // Registry KEYS that are item ids (e.g. crops keyed by id are not items; items-keyed maps would be).
    if (c[k] && typeof c[k] === "object" && !Array.isArray(c[k])) for (const key of Object.keys(c[k])) if (c.items[key] && k !== "items") (out.get(key) ?? out.set(key, []).get(key)!).push(`${k}:<key>`);
  }
  for (const [id, v] of out) out.set(id, [...new Set(v)]);
  return out;
}

/** Literal scan of the TypeScript source (excluding the item table and the id union): where does code name each item? */
export interface CodeRef { file: string; line: number; text: string }
export function codeLiteralRefs(itemIds: string[]): Map<string, CodeRef[]> {
  const files: string[] = [];
  const skipDirs = new Set(["node_modules", "dist", ".git"]);
  const walk = (dir: string): void => {
    for (const f of readdirSync(dir)) {
      if (skipDirs.has(f)) continue;
      const p = join(dir, f);
      const st = statSync(p);
      if (st.isDirectory()) walk(p);
      else if (/\.ts$/.test(f)) files.push(p);
    }
  };
  walk(join(ROOT, "src"));
  const rpg = join(ROOT, "rpg/src");
  try { walk(rpg); } catch { /* optional */ }
  const out = new Map<string, CodeRef[]>();
  const idSet = new Set(itemIds);
  const re = /["'`]([a-z][a-z0-9_]+)["'`]/g;
  for (const f of files) {
    const rel = relative(ROOT, f);
    if (rel === "src/content/items.ts" || rel === "src/core/types.ts") continue; // definitions / id union
    const lines = readFileSync(f, "utf8").split("\n");
    lines.forEach((ln, i) => {
      if (/^\s*(\/\/|\*|\/\*)/.test(ln)) return; // comment lines
      for (const m of ln.matchAll(re)) {
        if (idSet.has(m[1]!)) (out.get(m[1]!) ?? out.set(m[1]!, []).get(m[1]!)!).push({ file: rel, line: i + 1, text: ln.trim().slice(0, 140) });
      }
    });
  }
  return out;
}
