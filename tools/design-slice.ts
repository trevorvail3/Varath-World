/**
 * tools/design-slice.ts  ->  docs/v2/generated/design/slice.json
 * READ-ONLY, DETERMINISTIC evidence for docs/v2/design-bible/25-vertical-slice-spec.md.
 * Verifies every id the slice spec names against the live registries, lists what exists in the
 * Knuckle Hills + Ironvale rectangle, and computes an early-levelling table.
 *   npx tsx tools/design-slice.ts              # compute + write
 *   npx tsx tools/design-slice.ts --self-test  # NEGATIVE CONTROLS
 * Gathers/minute is ASSUMED (15). Acceptance targets are PROPOSALS, never measured.
 */
import { writeFileSync, mkdirSync, readFileSync } from "node:fs";
import { content as realContent } from "../src/content/index.ts";
type Any = any;
const SELF_TEST = process.argv.includes("--self-test");
export const RECT = { x0: 142, x1: 217, y0: 152, y1: 214 };
export const GATHERS_PER_MIN = 15;

/** Ids the slice spec names. Existing ids must resolve; NEW ids must not collide. */
export const EXISTING = {
  items: ["hatchet_1", "pickaxe_1", "rod_1", "knucklestone_ore", "knucklestone_bar", "dagger_1", "sword_1", "spear_1", "sword_4", "armor_1", "helm_1", "boot_1", "ashfin_cooked", "ashfin_raw", "ashwood_log", "worn_coin", "apprentice_mark_blade", "ashforge_hammer", "silver_wolf_pelt", "crude_shortbow", "tanned_leather", "rng_body_1", "battle_ration", "cape_ashforge"],
  actions: ["smelt_knucklestone", "arms_dagger_1", "arms_sword_1", "forge_spear_1", "arms_armor_1", "forge_helm_1", "forge_boot_1", "cook_ashfin", "fell_ashwood", "fish_ashfin", "wcu_crude", "wc_crude_shortbow", "craft_tan_hide", "cr_rng_body_1"],
  quests: ["q_ash_and_knuckle", "q_hammer_and_name", "q_forge_apprentice", "q_rooks_wolf"],
  monsters: ["hill_wolf", "footpad", "cutpurse", "bandit", "red_deer", "mountain_lion", "quartermaster_brann"],
};
export const NEW_IDS = { monsters: ["hill_wolf_elder"], items: ["apprentice_mark_blade_stats_pending"], quests: [] as string[] };

const has = (c: Any, kind: string, id: string): boolean => {
  const v = c[kind]; if (!v) return false;
  return Array.isArray(v) ? v.some((x: Any) => x.id === id) : v[id] !== undefined;
};
export function verify(c: Any, ex: Record<string, string[]>, nw: Record<string, string[]>) {
  const missing: string[] = [], collisions: string[] = [];
  for (const [k, ids] of Object.entries(ex)) for (const id of ids) if (!has(c, k, id)) missing.push(`${k}:${id}`);
  for (const [k, ids] of Object.entries(nw)) for (const id of ids) if (has(c, k, id)) collisions.push(`${k}:${id}`);
  return { missing, collisions };
}
const inRect = (x: number, y: number) => x >= RECT.x0 && x <= RECT.x1 && y >= RECT.y0 && y <= RECT.y1;

export function levelling(c: Any) {
  const A: Any[] = c.actions, xp: number[] = c.xpForLevel;
  const src = readFileSync(new URL("../src/core/worldCore.ts", import.meta.url), "utf8");
  const blk = /const XP_RATE[^{]*\{([^}]*)\}/.exec(src)?.[1] ?? "";
  const RATES: Record<string, number> = {};
  for (const m of blk.matchAll(/(\w+)\s*:\s*([\d.]+)/g)) RATES[m[1]!] = Number(m[2]);
  const rate = (s: string) => RATES[s] ?? 1;
  const rows: Any[] = [];
  const pick = (id: string) => A.find((a) => a.id === id);
  for (const [skill, id] of [["mining", "mine_knucklestone"], ["smithing", "smelt_knucklestone"], ["forestry", "fell_ashwood"], ["fishing", "fish_ashfin"], ["cooking", "cook_ashfin"]] as const) {
    const a = pick(id) ?? A.find((x) => x.skill === skill && x.levelReq <= 1);
    if (!a) continue;
    const per = a.xp * rate(skill);
    for (const L of [2, 5, 10, 15]) rows.push({ skill, action: a.id, level: L, xpNeeded: xp[L], xpRate: rate(skill), xpPerAction: +per.toFixed(2), actions: Math.ceil(xp[L]! / per), minutesAssumed: +(Math.ceil(xp[L]! / per) / GATHERS_PER_MIN).toFixed(1) });
  }
  return rows;
}

export function build(c: Any) {
  const v = verify(c, EXISTING, NEW_IDS);
  const npcs: Any[] = (Array.isArray(c.objects) ? c.objects : Object.values(c.objects ?? {})) as Any[];
  const inNpc = new Set(npcs.filter((n) => n.kind === "npc").filter((n) => inRect(n.x ?? n.pos?.x ?? -1, n.y ?? n.pos?.y ?? -1)).map((n) => n.id));
  const quests = (c.quests as Any[]).filter((q) => inNpc.has(q.giver)).map((q) => q.id);
  const smith = (c.actions as Any[]).filter((a) => a.skill === "smithing" && a.levelReq <= 8).map((a) => ({ id: a.id, level: a.levelReq, xp: a.xp, out: a.produces }));
  const weapons = ["dagger_1", "spear_1", "sword_1", "sword_4"].map((id) => { const i = c.items[id]; return { id, slot: i?.slot, acc: i?.acc, dmg: i?.dmg, style: i?.attackStyle, speedMs: i?.speed, str: c.equipBonus?.[id]?.str }; });
  return { meta: { generator: "tools/design-slice.ts", rect: RECT, gathersPerMinute: GATHERS_PER_MIN, note: "targets are PROPOSALS; times are assumption-based" }, verify: v, newIds: NEW_IDS, existing: EXISTING, questsGiverInRect: quests, smithingLe8: smith, weapons, levelling: levelling(c) };
}

if (SELF_TEST) {
  const bad = verify(realContent as Any, { items: ["zz_neg_nope"] }, { items: ["hatchet_1"] });
  const real = verify(realContent as Any, EXISTING, NEW_IDS);
  const checks: [string, boolean][] = [
    ["negative: nonexistent id detected", bad.missing.length === 1],
    ["negative: new-id collision detected", bad.collisions.length === 1],
    ["real: all existing ids resolve", real.missing.length === 0],
    ["real: no new id collides", real.collisions.length === 0],
    ["no zz_neg_ in real registry", !JSON.stringify(Object.keys((realContent as Any).items)).includes("zz_neg_")],
  ];
  for (const [n, ok] of checks) console.log(ok ? "PASS" : "FAIL", n);
  process.exit(checks.every(([, ok]) => ok) ? 0 : 1);
} else {
  const out = build(realContent as Any);
  mkdirSync(new URL("../docs/v2/generated/design/", import.meta.url), { recursive: true });
  writeFileSync(new URL("../docs/v2/generated/design/slice.json", import.meta.url), JSON.stringify(out, null, 2) + "\n");
  console.log(`slice: missing ${out.verify.missing.length} | collisions ${out.verify.collisions.length} | quests in rect ${out.questsGiverInRect.length} | levelling rows ${out.levelling.length}`);
  if (out.verify.missing.length) console.log("MISSING", out.verify.missing.join(", "));
}
