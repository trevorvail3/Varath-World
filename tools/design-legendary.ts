/**
 * tools/design-legendary.ts
 * -------------------------
 * Identity audit for every named / rare / boss item (V2 Design Bible doc 12). For each item it
 * records the nine identity fields (canonical identity, lore/origin, visual, acquisition, intended
 * stage, primary advantage, tradeoffs, relevant encounters, long-term usefulness) FROM DATA:
 * content (items.ts), the validated inventory, bis-matrix.json and acquisition-times.json. It flags
 * items lacking lore or a distinct visual identity. Writes docs/v2/generated/design/legendary-identity.json.
 *
 *   npx tsx tools/design-legendary.ts            # self-test, then generate (needs bis-matrix + acquisition-times)
 *   npx tsx tools/design-legendary.ts --self-test
 *
 * EVIDENCE: verified (content, inventory); sim (encounter/usefulness fields come from bis-matrix);
 * `proposedEffectDefinitions` are PROPOSALS. No source file is modified; no ids change.
 */
import { Any, content, equipment, readJson, writeOut, flag, r1 } from "./design-lib.ts";

const SCOPE_CLASSES = ["boss_drop", "world_once", "rare_roll", "quest", "code_grant", "superior_unique"];
/** A visual is "bespoke" when the inventory lists a by-id hook in the renderer (gearLook / itemIcon / render / avatar). */
const bespokeVisual = (e: Any): string[] => {
  const hooks = (e.specialEffects as string[]).filter((s) => /src\/client\/(gearLook|itemIcon|render|avatar)\.ts/.test(s)).map((s) => s.replace("hardcoded by id at ", ""));
  // gearLook.ts:66-67 gives wyrm_* the DRAGON metal and bone_*/bonesaw the BONE metal by id prefix (verified); the inventory lists only exact-id hooks.
  if (e.id.startsWith("wyrm_") || e.id.startsWith("bone_") || e.id === "bonesaw") hooks.push("src/client/gearLook.ts:66-67 (id-prefix metal: " + (e.id.startsWith("wyrm_") ? "DRAGON" : "BONE") + ")");
  return hooks;
};
const PET_OR_MOUNT = (e: Any): boolean => e.slot === "companion" || e.slot === "mount";

export function inScope(e: Any, itemDef: Any): boolean {
  const cls = e.acquisition.classes as string[];
  return itemDef?.rarity === "rare" || itemDef?.rarity === "legendary" || cls.some((c) => SCOPE_CLASSES.includes(c));
}

export function loreStatus(itemDef: Any): "lore-ref" | "description-only" | "none" {
  if (itemDef?.lore) return "lore-ref";
  return (itemDef?.description ?? "").length >= 20 ? "description-only" : "none";
}

function tradeoffs(e: Any, itemDef: Any): string[] {
  const t: string[] = [];
  if ((e.specialEffects as string[]).includes("two-handed (blocks offhand)")) t.push("two-handed (no offhand)");
  const d = e.defenceProfile;
  if (d && e.slot !== "mainhand" && !PET_OR_MOUNT(e)) {
    const parts = Object.entries(d as Record<string, number>).sort((a, b) => a[1] - b[1]);
    if (parts[0] && parts[parts.length - 1] && parts[parts.length - 1]![1] > 0) t.push(`weakest defence: ${parts[0][0]} ${parts[0][1]} (best ${parts[parts.length - 1]![0]} ${parts[parts.length - 1]![1]})`);
  }
  if (e.requirements.level) t.push(`wield ${e.requirements.skill} ${e.requirements.level}`);
  if (e.requirements.equipMastery) t.push(`needs mastery (${JSON.stringify(e.requirements.equipMastery)})`);
  if (e.attackOptions && itemDef?.speed) t.push(`attack interval ${itemDef.speed} ms`);
  if (!t.length) t.push("none stated in data");
  return t;
}

function build(): Any {
  const bis = readJson("docs/v2/generated/design/bis-matrix.json");
  const acq = readJson("docs/v2/generated/design/acquisition-times.json");
  const acqById = new Map<string, Any>((acq.items as Any[]).map((i) => [i.id, i]));
  const encounters = new Map<string, Set<string>>();
  const note = (id: string, key: string): void => { if (!encounters.has(id)) encounters.set(id, new Set()); encounters.get(id)!.add(key); };
  for (const st of bis.stages as Any[]) {
    for (const [enc, v] of Object.entries(st.perEncounter as Record<string, Any>)) {
      for (const s of Object.keys(v.weapon)) for (const n of v.weapon[s].near ?? []) note(String(n).replace("[autocast]", ""), `L${st.level} ${enc} (${s})`);
      for (const [slot, a] of Object.entries(v.armour as Record<string, Any>)) for (const n of a.near ?? []) note(n, `L${st.level} ${enc} (${slot})`);
    }
  }
  const dominated = new Map<string, number[]>();
  for (const [lv, d] of Object.entries(bis.summary.dominatedByStage as Record<string, Any>)) {
    for (const group of [...Object.values(d.weapons ?? {}), ...Object.values(d.armour ?? {})] as Any[][]) for (const x of group) { const a = dominated.get(x.id) ?? []; a.push(+lv); dominated.set(x.id, a); }
  }
  const rows: Any[] = [];
  for (const e of equipment) {
    const def = (content.items as Any)[e.id];
    if (!inScope(e, def)) continue;
    const a = acqById.get(e.id);
    const vis = bespokeVisual(e);
    const wearable = !["companion", "mount"].includes(e.slot) && e.slot !== "tool";
    const enc = [...(encounters.get(e.id) ?? [])];
    const dom = (dominated.get(e.id) ?? []).sort((x, y) => x - y);
    const ls = loreStatus(def);
    const flags: string[] = [];
    if (ls !== "lore-ref") flags.push("no lore reference (description only)");
    if (!vis.length && wearable) flags.push("no distinct visual (look inferred from material/tier ladder)");
    if (a?.class === "identity-only (no sim power role)") flags.push("identity-only: no sim power role, needs a non-stat reason to be worn");
    rows.push({
      id: e.id, name: e.name, slot: e.slot, cat: e.cat,
      identity: { rarity: def?.rarity ?? "none", icon: def?.icon ?? null },
      lore: { status: ls, ref: def?.lore ?? null, description: def?.description ?? null },
      visual: { bespokeHooks: vis, silhouetteClass: wearable ? (vis.length ? "bespoke (by-id)" : "inferred") : "pet/mount sprite or n/a" },
      acquisition: { classes: e.acquisition.classes, sources: (e.acquisition.sources as Any[]).map((s) => `${s.kind}:${s.ref ?? ""}${s.chance !== undefined ? "@" + s.chance : ""}`) },
      intendedStage: e.intendedStage?.label ?? null, intendedLevel: e.intendedStage?.level ?? null,
      primaryAdvantage: a ? { class: a.class, maxGainPct: a.power ? r1(a.power.maxGainPct) : null, stages: a.power?.stages ?? [] } : { class: "unclassified", note: "no acquisition-times row" },
      tradeoffs: tradeoffs(e, def),
      relevantEncounters: enc.slice(0, 12), relevantEncounterCount: enc.length,
      longTermUsefulness: { dominatedAtStages: dom, everNearBest: enc.length > 0, summary: enc.length ? "near-best somewhere in the sampled matrix" : dom.length ? `dominated at L${dom.join(", L")}` : "no sim role found" },
      flags,
    });
  }
  const by = (f: (r: Any) => boolean): number => rows.filter(f).length;
  return {
    meta: { generator: "tools/design-legendary.ts", evidence: "verified (content/inventory) + sim (bis-matrix, acquisition-times); NOT human play", scope: `rarity rare/legendary or acquisition class in ${SCOPE_CLASSES.join(", ")}` },
    summary: {
      items: rows.length,
      loreRef: by((r) => r.lore.status === "lore-ref"), descriptionOnly: by((r) => r.lore.status === "description-only"), noLore: by((r) => r.lore.status === "none"),
      bespokeVisual: by((r) => r.visual.bespokeHooks.length > 0), noDistinctVisualWearable: by((r) => r.flags.some((f: string) => f.startsWith("no distinct visual"))),
      identityOnly: by((r) => r.primaryAdvantage.class === "identity-only (no sim power role)"),
      everNearBest: by((r) => r.longTermUsefulness.everNearBest),
    },
    proposedEffectDefinitions: PROPOSED_EFFECTS,
    items: rows,
  };
}

/** PROPOSALS only (not wired to the core). Shape mirrors how pets/mounts/outfits already carry meta.* data (verified: items.ts meta.petSkill, meta.perk, meta.skillBonus). */
export const PROPOSED_EFFECTS = [
  { id: "fx.slam_reduction", params: { mult: "0.85-0.95" }, existingPrecedent: "pale_greaves x0.9 (hardcoded by id)", wearerEffect: "reduces boss slam/cleave only", cap: "x0.9 (doc 14 S-10)" },
  { id: "fx.style_affinity", params: { style: "stab|slash|crush|ranged|magic", accPct: "<=+5" }, existingPrecedent: "none (specialists are stat-only today)", wearerEffect: "accuracy bonus against one damage type", cap: "inside the doc 14 specialist band" },
  { id: "fx.family_bane", params: { monsterFamily: "id", dmgPct: "<=+10" }, existingPrecedent: "boss weaknesses in monsters.ts", wearerEffect: "damage bonus vs one family, none elsewhere", cap: "tradeoff: no bonus elsewhere" },
  { id: "fx.grace_economy", params: { costMult: "0.9-1.0", regen: "<=+10%" }, existingPrecedent: "Grace pool grows with Faith (verified)", wearerEffect: "cheaper autocast, no extra damage", cap: "doc 14 S-8 single lever" },
  { id: "fx.gather_yield", params: { skill: "id", pct: "0.02-0.08" }, existingPrecedent: "meta.skillBonus / meta.gatherBonus / meta.xpPct (outfits)", wearerEffect: "profession bonus", cap: "existing 0.5%-8% range" },
  { id: "fx.cosmetic_trail", params: { layer: "cosmetic", palette: "approved ramp id" }, existingPrecedent: "R3 layer 3 (visual bible 04)", wearerEffect: "none (appearance only)", cap: "never required for readability" },
];

function selfTest(): boolean {
  const checks: [string, boolean][] = [];
  const n = { rarity: "rare", description: "a fine thing here", lore: "x" };
  checks.push(["loreStatus lore-ref", loreStatus(n) === "lore-ref"]);
  checks.push(["negative control: no lore ref and a short description -> none", loreStatus({ description: "x" }) === "none"]);
  checks.push(["negative control: description but no lore ref -> description-only", loreStatus({ description: "A long enough description here." }) === "description-only"]);
  checks.push(["inScope: rare rarity", inScope({ acquisition: { classes: ["shop"] } }, { rarity: "rare" })]);
  checks.push(["inScope: plain shop item is out", !inScope({ acquisition: { classes: ["shop"] } }, { rarity: undefined })]);
  checks.push(["inScope: boss drop is in", inScope({ acquisition: { classes: ["boss_drop"] } }, {})]);
  checks.push(["bespoke visual: wyrm_helm yes, spear_1 no (negative control)", bespokeVisual({ id: "wyrm_helm", specialEffects: [] }).length === 1 && bespokeVisual({ id: "spear_1", specialEffects: [] }).length === 0]);
  checks.push(["live registry has no zz_ items", !equipment.some((e) => e.id.startsWith("zz_"))]);
  for (const [t, ok] of checks) console.log(`${ok ? "PASS" : "FAIL"}  ${t}`);
  return checks.every((c) => c[1]);
}

function main(): void {
  if (!selfTest()) { console.error("self-test failed"); process.exit(1); }
  if (flag("self-test")) return;
  const out = build();
  writeOut("legendary-identity.json", out);
  console.log(`wrote legendary-identity.json (${out.summary.items} items; ${JSON.stringify(out.summary)})`);
}
main();
