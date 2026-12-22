/**
 * tools/validate-content.ts
 * -------------------------
 * Deterministic content validator (V2 §27). Reads the same `content` bundle the
 * game boots with and reports reference errors, acquisition gaps and map
 * reachability problems. Read-only: it never writes game data.
 *
 *   npx tsx tools/validate-content.ts            # report; exit 1 on any ERROR
 *   npx tsx tools/validate-content.ts --json     # machine-readable
 *   npx tsx tools/validate-content.ts --inject   # negative control: plant known
 *                                                # defects, exit 0 only if each is caught
 *
 * ERROR = broken reference / impossible state. WARN = suspicious, needs a human.
 */
import { content as realContent, playerStart } from "../src/content/index.ts";
import { createWorld, buildWalkability } from "../src/core/worldCore.ts";
import { UNRELEASED_ITEMS } from "../src/content/unreleased.ts";
import type { Content } from "../src/core/types.ts";
import { readFileSync } from "node:fs";

// Items granted by core logic (loot tables, pets, caskets) never appear in content data.
// An id found as a literal in worldCore.ts is reported as code-granted, not unobtainable.
const CORE_SRC = (() => { try { return readFileSync(new URL("../src/core/worldCore.ts", import.meta.url), "utf8"); } catch { return ""; } })();

type Finding = { level: "ERROR" | "WARN"; check: string; msg: string };

export function validate(c: Content): Finding[] {
  const out: Finding[] = [];
  const err = (check: string, msg: string) => out.push({ level: "ERROR", check, msg });
  const warn = (check: string, msg: string) => out.push({ level: "WARN", check, msg });
  const items = c.items as Record<string, any>;
  const hasItem = (id: unknown) => typeof id === "string" && id in items;
  const objs = c.objects as any[];
  const npcIds = new Set(objs.filter((o) => o.kind === "npc").map((o) => o.id));
  const monsterIds = new Set(Object.keys(c.monsters));

  // ---- duplicate ids -------------------------------------------------------
  const seen = new Map<string, number>();
  for (const o of objs) seen.set(o.id, (seen.get(o.id) ?? 0) + 1);
  for (const [id, n] of seen) if (n > 1) err("dup-object-id", `${id} appears ${n}×`);
  const dupQ = new Set<string>();
  for (const q of c.quests as any[]) { if (dupQ.has(q.id)) err("dup-quest-id", q.id); dupQ.add(q.id); }
  const dupA = new Set<string>();
  for (const a of c.actions as any[]) { if (dupA.has(a.id)) err("dup-action-id", a.id); dupA.add(a.id); }
  for (const [k, v] of Object.entries(items)) if (v.id !== k) err("item-key-mismatch", `${k} vs id ${v.id}`);

  // ---- acquisition map: every way an item can enter a pack -----------------
  const source = new Map<string, Set<string>>();
  const add = (id: unknown, via: string) => {
    if (typeof id !== "string") return;
    if (!source.has(id)) source.set(id, new Set());
    source.get(id)!.add(via);
  };
  for (const a of c.actions as any[]) {
    if (a.produces) add(a.produces, `action:${a.id}`);
    if (a.rareDrop) add(a.rareDrop.item, `rare:${a.id}`);
    if (a.seedDrop) add(a.seedDrop.item, `seed:${a.id}`);
  }
  for (const [mid, m] of Object.entries(c.monsters) as [string, any][]) for (const d of m.drops ?? []) add(d.item, `drop:${mid}`);
  for (const s of c.shops as any[]) for (const st of s.stock) add(st.item, `shop:${s.id}`);
  for (const q of c.quests as any[]) {
    for (const r of q.reward?.items ?? []) add(r.item, `quest:${q.id}`);
    for (const s of q.steps) if (s.type === "choice") for (const o of s.options) if (o.giveItem) add(o.giveItem, `quest:${q.id}`);
  }
  for (const [id, cr] of Object.entries(c.crops) as [string, any][]) { add(cr.produce, `crop:${id}`); add(cr.bonusDrop, `crop:${id}`); }
  for (const t of c.thieveTargets as any[]) for (const l of t.loot ?? []) add(l.item, `thieve:${t.id}`);
  for (const o of objs) { if (o.item) add(o.item, `object:${o.id}`); if (o.loot) for (const l of o.loot) add(l.item ?? l, `object:${o.id}`); }
  // Sections whose shapes vary: deep-walk and credit any string that is an item id.
  // Conservative on purpose (may under-report "unobtainable"), never over-reports.
  const deep = (v: any, via: string, d = 0) => {
    if (d > 8 || v == null) return;
    if (typeof v === "string") { if (v in items) add(v, via); return; }
    if (Array.isArray(v)) { for (const x of v) deep(x, via, d + 1); return; }
    if (typeof v === "object") for (const x of Object.values(v)) deep(x, via, d + 1);
  };
  const cc: any = c;
  for (const k of ["bountyTasks", "bountyShop", "bountyGuides", "bountyUnlocks", "huntingGrounds", "achievements", "factions", "diaries", "clueSpots", "pierFish", "pierRecords", "lore"]) deep(cc[k], k);
  for (const f of Object.values(c.furniture) as any[]) if (f.id) add(f.id, "furniture");
  for (const o of objs) { for (const k of ["item", "loot", "reward", "gives"]) if (o[k]) deep(o[k], `object:${o.id}`); }

  // ---- reference checks ----------------------------------------------------
  for (const a of c.actions as any[]) {
    for (const k of Object.keys(a.requires ?? {})) if (!hasItem(k)) err("action-input", `${a.id} requires unknown item ${k}`);
    for (const k of a.requiresAny ?? []) if (!hasItem(k)) err("action-input", `${a.id} requiresAny unknown item ${k}`);
    if (a.produces && !hasItem(a.produces)) err("action-output", `${a.id} produces unknown item ${a.produces}`);
    if (!(a.levelReq >= 1 && a.levelReq <= 100)) err("action-level", `${a.id} levelReq ${a.levelReq}`);
  }
  for (const [mid, m] of Object.entries(c.monsters) as [string, any][]) {
    if (m.id !== mid) err("monster-key-mismatch", `${mid} vs ${m.id}`);
    for (const d of m.drops ?? []) {
      if (!hasItem(d.item)) err("drop-item", `${mid} drops unknown item ${d.item}`);
      if (!(d.chance > 0 && d.chance <= 1)) err("drop-chance", `${mid} ${d.item} chance ${d.chance}`);
      if (d.min !== undefined && d.max !== undefined && d.min > d.max) err("drop-qty", `${mid} ${d.item} min>max`);
    }
    if (!(m.hp > 0) || !(m.maxHit >= 0)) err("monster-stats", `${mid} hp/maxHit invalid`);
  }
  for (const s of c.shops as any[]) {
    if (!npcIds.has(s.npc)) err("shop-npc", `shop ${s.id} npc ${s.npc} not placed in world`);
    for (const st of s.stock) {
      if (!hasItem(st.item)) err("shop-item", `shop ${s.id} sells unknown ${st.item}`);
      if (st.costItem && !hasItem(st.costItem)) err("shop-cost", `shop ${s.id} costItem ${st.costItem}`);
    }
  }
  const qById = new Map((c.quests as any[]).map((q) => [q.id, q]));
  for (const q of c.quests as any[]) {
    if (!npcIds.has(q.giver)) err("quest-giver", `${q.id} giver ${q.giver} not placed`);
    if (q.requires && !qById.has(q.requires)) err("quest-requires", `${q.id} requires missing quest ${q.requires}`);
    for (const s of q.steps) {
      if (s.npc && !npcIds.has(s.npc)) err("quest-npc", `${q.id} step npc ${s.npc} not placed`);
      if (s.type === "kill" && !monsterIds.has(s.monster)) err("quest-monster", `${q.id} kills unknown ${s.monster}`);
      if ((s.type === "gather" || s.type === "deliver") && !hasItem(s.item)) err("quest-item", `${q.id} step item ${s.item}`);
      if (s.type === "choice") for (const o of s.options) for (const k of [o.takeItem, o.giveItem]) if (k && !hasItem(k)) err("quest-item", `${q.id} choice item ${k}`);
      if (s.type === "gather" && source.get(s.item)?.size === 0) err("quest-unobtainable", `${q.id} gather ${s.item} has no source`);
      if (s.type === "gather" && !source.has(s.item)) err("quest-unobtainable", `${q.id} gather ${s.item} has no source`);
    }
    for (const r of q.reward?.items ?? []) if (!hasItem(r.item)) err("quest-reward", `${q.id} rewards unknown ${r.item}`);
  }
  // quest dependency cycles
  for (const q of c.quests as any[]) {
    const path = new Set<string>(); let cur: any = q;
    while (cur?.requires) { if (path.has(cur.id)) { err("quest-cycle", `cycle at ${cur.id}`); break; } path.add(cur.id); cur = qById.get(cur.requires); }
  }
  // flags that are required but never granted by any quest/choice/object
  const granted = new Set<string>();
  for (const q of c.quests as any[]) { for (const f of q.reward?.flags ?? []) granted.add(f); for (const s of q.steps) if (s.type === "choice") for (const o of s.options) for (const f of o.flags ?? []) granted.add(f); }
  for (const o of objs) for (const f of [o.grantsFlag, o.setsFlag]) if (f) granted.add(f);
  for (const q of c.quests as any[]) for (const f of q.requiresFlags ?? []) if (!granted.has(f)) warn("flag-never-set", `${q.id} needs flag ${f} that no quest sets (may be set in core)`);

  for (const o of objs) {
    if (o.monster && !monsterIds.has(o.monster)) err("spawn-monster", `${o.id} uses unknown monster ${o.monster}`);
    if (o.x < 0 || o.y < 0 || o.x >= c.map.width || o.y >= c.map.height) err("spawn-bounds", `${o.id} at ${o.x},${o.y}`);
  }
  for (const cr of Object.values(c.crops) as any[]) for (const k of [cr.seed, cr.produce]) if (!hasItem(k)) err("crop-item", `${cr.id} item ${k}`);
  for (const f of Object.values(c.furniture) as any[]) for (const k of Object.keys(f.materials ?? {})) if (!hasItem(k)) err("furniture-material", `${f.id} material ${k}`);
  for (const t of c.thieveTargets as any[]) { if (!seen.has(t.id)) err("thieve-target", `${t.id} not placed`); for (const l of t.loot ?? []) if (!hasItem(l.item)) err("thieve-loot", `${t.id} ${l.item}`); }

  // ---- item hygiene --------------------------------------------------------
  const doseTargets = new Set<string>(Object.values(items).map((x: any) => x.doseNext).filter(Boolean));
  for (const [id, it] of Object.entries(items)) {
    if (!it.name) err("item-name", id);
    if (!it.description) warn("item-desc", `${id} has no description`);
    if (!it.icon) warn("item-icon", `${id} has no icon`);
    if (it.sell === undefined) warn("item-sell", `${id} has no sell value`);
    // Data-driven grants the core performs from item meta (no literal id in code): skilling pets
    // (meta.petSkill), gathering outfits (meta.skillBonus) and the lower doses of multi-dose potions (doseNext).
    const implicit = it.meta?.petSkill || (it.meta?.skillBonus && it.slot !== "companion") || doseTargets.has(id);
    if (!source.has(id) && implicit) add(id, "implicit:meta");
    if (!source.has(id) && UNRELEASED_ITEMS[id]) { out.push({ level: "WARN", check: "item-unreleased", msg: `${id}: ${UNRELEASED_ITEMS[id]}` }); continue; }
    if (!source.has(id)) {
      if (CORE_SRC.includes(`"${id}"`)) { /* code-granted: needs a human to confirm reachability */ if (!id.startsWith("pet_")) warn("item-code-granted", `${id} only granted by core code (verify manually)`); }
      else warn("item-unobtainable", `${id} (${it.name}) has no acquisition source in data or core`);
    }
  }
  // duplicate display names
  const names = new Map<string, string[]>();
  for (const [id, it] of Object.entries(items)) { const k = String(it.name).toLowerCase(); names.set(k, [...(names.get(k) ?? []), id]); }
  for (const [n, ids] of names) if (ids.length > 1) warn("item-dup-name", `"${n}": ${ids.join(", ")}`);

  // ---- map reachability ----------------------------------------------------
  try {
    const ctx = { now: 0, rng: () => 0.5, epoch: 1_756_000_000_000 };
    const st = createWorld(c, playerStart, ctx);
    const walk = buildWalkability(c, st);
    const W = c.map.width, H = c.map.height;
    const start = c.respawnPoint as { x: number; y: number };
    const seenT = new Uint8Array(W * H); const s0 = start.x + start.y * W; const stack: number[] = [s0]; seenT[s0] = 1;
    while (stack.length) {
      const i = stack.pop()!; const x = i % W, y = (i / W) | 0;
      for (const [dx = 0, dy = 0] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
        const j = nx + ny * W; if (seenT[j] || !walk(nx, ny)) continue; seenT[j] = 1; stack.push(j);
      }
    }
    const adjReach = (x: number, y: number) => [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx = 0, dy = 0]) => { const nx = x + dx, ny = y + dy; return nx >= 0 && ny >= 0 && nx < W && ny < H && seenT[nx + ny * W]; });
    // Dungeon/arena/home bands are entered by portal, not walking: only check the overworld band.
    const OVER = 400;
    for (const o of objs) {
      if (o.y >= OVER || o.requiresFlag || o.hiddenByFlag) continue;
      if (!["npc", "monster", "tree", "rock", "fishing_spot", "bank", "furnace", "anvil", "shrine"].includes(o.kind)) continue;
      if (!adjReach(o.x, o.y)) warn("unreachable-overworld", `${o.kind} ${o.id} at ${o.x},${o.y} not reachable on foot from spawn`);
    }
  } catch (e) { err("reachability-crash", String(e)); }
  return out;
}

const args = process.argv.slice(2);
const isMain = process.argv[1] !== undefined && import.meta.url.endsWith(process.argv[1].split("/").pop()!);
if (!isMain) {
  /* imported as a library: do nothing */
} else if (args.includes("--inject")) {
  // Negative control: clone content, plant one defect per check, require each be caught.
  const clone: any = structuredClone({ ...realContent, map: undefined });
  clone.map = realContent.map;
  const firstMonster = Object.keys(clone.monsters)[0] as string;
  clone.monsters[firstMonster].drops.push({ item: "__ghost_item__", chance: 0.5 });
  clone.shops[0].stock.push({ item: "__ghost_shop__", price: 1, qty: 1 });
  clone.quests[0].requires = "__ghost_quest__";
  clone.quests[1].giver = "__ghost_npc__";
  clone.actions.push({ ...clone.actions[0], requires: { __ghost_input__: 1 } });
  clone.objects.push({ ...clone.objects[0] }); // duplicate id
  clone.items["__orphan__"] = { id: "__orphan__", name: "Orphan", description: "x", icon: "?", sell: 1 };
  const want = ["drop-item", "shop-item", "quest-requires", "quest-giver", "action-input", "dup-object-id", "item-unobtainable"];
  const got = new Set(validate(clone).map((f) => f.check));
  let bad = 0;
  for (const w of want) { const ok = got.has(w); console.log(`${ok ? "CAUGHT " : "MISSED "} ${w}`); if (!ok) bad++; }
  process.exit(bad ? 1 : 0);
} else {
  const f = validate(realContent);
  if (args.includes("--json")) console.log(JSON.stringify(f, null, 1));
  else {
    const by = new Map<string, Finding[]>();
    for (const x of f) by.set(`${x.level} ${x.check}`, [...(by.get(`${x.level} ${x.check}`) ?? []), x]);
    for (const [k, v] of [...by].sort()) { console.log(`\n${k}  (${v.length})`); for (const x of v.slice(0, 8)) console.log("  - " + x.msg); if (v.length > 8) console.log(`  … +${v.length - 8} more`); }
    const e = f.filter((x) => x.level === "ERROR").length;
    console.log(`\n${e} error(s), ${f.length - e} warning(s)`);
  }
  process.exit(f.some((x) => x.level === "ERROR") ? 1 : 0);
}
