/**
 * tools/animation-audit.ts  ->  docs/v2/generated/animation/{coverage-matrix.json, coverage-matrix.csv, audit-summary.json}
 *
 * GENERATED animation coverage audit (owner directive 2026-12-18D, sections 2 and 20). READ-ONLY: it imports the
 * authoritative content registries and the pure core, parses the PRODUCTION render/animation source text, and
 * parses the lab R3 style definitions. It writes only the three files above. No hand-maintained entity list:
 * every row is enumerated from content, from the ObjKind / WorldEvent unions, or from the switch statements in
 * the production renderer. The few tables kept here (lab-equivalence, phase proposals) are CLASSIFICATION RULES,
 * each guarded by a self-test that fails when the thing it names stops existing.
 *
 *   npx tsx tools/animation-audit.ts              # write the three generated files
 *   npx tsx tools/animation-audit.ts --self-test  # negative controls + determinism, writes nothing
 *   npx tsx tools/animation-audit.ts --no-probe   # skip the core-clock sync probes (faster; summary marks them skipped)
 *
 * Evidence tags: verified (read from code/data), sim (executed against the real core in this run),
 * inferred (reasoned from verified facts), assumed, outstanding (not yet checked).
 */
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { content as C } from "../src/content/index.ts";
import { WEAPON_STYLES, wepTypeOf } from "../src/content/weaponStyles.ts";
import { humanoidKit } from "../src/client/monsterKit.ts";
import { shieldShape } from "../src/client/gearLook.ts";
import { stationActions, TICK_MS } from "../src/core/worldCore.ts";
import { applyIntent, tick } from "../src/core/worldCore.ts";
import { content as simContent, makeWorld, SimClock, advance } from "../sims/harness.ts";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const OUT = join(ROOT, "docs/v2/generated/animation");
const K: any = C;

// ------------------------------------------------------------------ source access
const srcCache = new Map<string, string[]>();
function lines(file: string): string[] {
  let l = srcCache.get(file);
  if (!l) { l = readFileSync(join(ROOT, file), "utf8").split("\n"); srcCache.set(file, l); }
  return l;
}
/** "file:line" of the first line matching `re` (1-based). Throws if absent so a refactor breaks the audit loudly. */
function loc(file: string, re: RegExp, from = 0): string {
  const ls = lines(file);
  for (let i = from; i < ls.length; i++) if (re.test(ls[i]!)) return `${file}:${i + 1}`;
  throw new Error(`pattern ${re} not found in ${file}`);
}
function locOpt(file: string, re: RegExp): string | null { try { return loc(file, re); } catch { return null; } }
function lineNo(l: string): number { return Number(l.split(":").pop()); }

interface Fn { name: string; start: number; end: number; header: string; body: string }
/** Top-level (column 0) functions of a file: name, 1-based start line, header text, body text. */
function fnIndex(ls: string[]): Map<string, Fn> {
  const out = new Map<string, Fn>();
  for (let i = 0; i < ls.length; i++) {
    const m = /^(?:export )?function (\w+)\(/.exec(ls[i]!);
    if (!m) continue;
    let end = i;
    while (end < ls.length && !/^}/.test(ls[end]!)) end++;
    let h = i;
    while (h < end && !/\{\s*$/.test(ls[h]!)) h++;
    out.set(m[1]!, { name: m[1]!, start: i + 1, end: end + 1, header: ls.slice(i, h + 1).join(" "), body: ls.slice(h + 1, end).join("\n") });
  }
  return out;
}

/** Parse `case "x": ... return drawY(` runs of a switch body into id -> body function ("humanoid" for H(...)). */
export function parseBodySwitch(ls: string[]): Map<string, { fn: string; line: number }> {
  const out = new Map<string, { fn: string; line: number }>();
  let pending: { id: string; line: number }[] = [];
  for (let i = 0; i < ls.length; i++) {
    const t = ls[i]!;
    for (const m of t.matchAll(/case "([\w]+)":/g)) pending.push({ id: m[1]!, line: i + 1 });
    if (/default:/.test(t)) { pending = []; continue; }
    const r = /return\s+(?:(H)\(|(draw\w+)\()/.exec(t);
    if (r && pending.length) {
      const fn = r[1] ? "humanoid" : r[2]!;
      for (const p of pending) out.set(p.id, { fn: fn === "drawHumanoid" ? "humanoid" : fn, line: p.line });
      pending = [];
    }
  }
  return out;
}

/** Parse a TS string-literal union (`export type X =` ... `;`) into its members. */
export function parseUnion(ls: string[], startRe: RegExp): string[] {
  const s = ls.findIndex((l) => startRe.test(l));
  if (s < 0) throw new Error(`union ${startRe} not found`);
  const out: string[] = [];
  for (let i = s; i < ls.length; i++) {
    for (const m of ls[i]!.matchAll(/\|\s*"(\w+)"/g)) out.push(m[1]!);
    if (/;\s*$/.test(ls[i]!) && i > s) break;
  }
  return out;
}

// ------------------------------------------------------------------ types
type Cls = "implemented-in-production" | "implemented-in-lab-R3-only" | "missing" | "generic-insufficient" | "inconsistent" | "incorrectly-synchronised";
type Evidence = "verified" | "sim" | "inferred" | "assumed" | "outstanding";
export interface Row {
  id: string; kind: string; name: string; count: number;
  source: string; visual: string;
  production: "implemented" | "generic" | "missing" | "n/a";
  lab: "r3-animated" | "r3-static" | "r3-partial" | "none";
  class: Cls; flags: string[]; syncFlags: string[];
  family: string; phase: string; rm: string; slice: boolean; sliceCount: number; validation: string;
  evidence: Evidence; note: string; members?: string[];
}

// ------------------------------------------------------------------ authoritative facts
const SLICE = { x0: 142, x1: 217, y0: 152, y1: 214 }; // docs/v2/design-bible/25-vertical-slice-spec.md section 1
const inSlice = (o: { x: number; y: number }): boolean => o.x >= SLICE.x0 && o.x <= SLICE.x1 && o.y >= SLICE.y0 && o.y <= SLICE.y1;
const COMBAT_SKILLS = ["vitality", "edge", "vigour", "ward", "draw", "faith"];
const LIFE_SKILLS: string[] = Object.keys(K.skills).filter((s) => !COMBAT_SKILLS.includes(s));

const RENDER = "src/client/render.ts", AVATAR = "src/client/avatar.ts", LOOP = "src/client/loop.ts", GEAR = "src/client/gearLook.ts";
const renderL = lines(RENDER), avatarL = lines(AVATAR), loopL = lines(LOOP);
const renderFns = fnIndex(renderL), avatarFns = fnIndex(avatarL);

// ------------------------------------------------------------------ A. activities (skills)
/** ActivityKind a node kind starts in the core (beginGather call sites, worldCore.ts). Guarded by the self-test. */
const NODE_ACTIVITY: Record<string, string> = { tree: "woodcutting", rock: "mining", fishing_spot: "fishing", trap: "trapping", forage_spot: "foraging" };
/** The production TOOL map in render.ts playerAction: which ActivityKinds get a held-tool pose. */
function playerActionTools(): Record<string, string> {
  const i = renderL.findIndex((l) => /const TOOL: Record<string, string> = \{/.test(l));
  const txt = renderL.slice(i, i + 3).join(" ");
  const out: Record<string, string> = {};
  for (const m of txt.matchAll(/(\w+): "(\w*)"/g)) out[m[1]!] = m[2]!;
  return out;
}
const TOOLS = playerActionTools();
const SKILL_SFX = (() => {
  const i = loopL.findIndex((l) => /const SKILL_SFX: Record<string, Sfx> = \{/.test(l));
  const out: Record<string, string> = {};
  for (let j = i + 1; j < loopL.length && !/^};/.test(loopL[j]!); j++) { const m = /^\s*(\w+): "(\w+)"/.exec(loopL[j]!); if (m) out[m[1]!] = m[2]!; }
  return out;
})();

const stations = ["fire", "furnace", "anvil", "cauldron", "workbench", "crafting_table", "sawmill"];
const stationOf = new Map<string, string>();
for (const s of stations) for (const a of stationActions(K, s)) if (!stationOf.has(a.id)) stationOf.set(a.id, s);
const nodeOfAction = new Map<string, string>(); // action id -> node kind
const nodesByAction = new Map<string, number>();
for (const o of K.objects) {
  const ids: string[] = [];
  if (o.resource) ids.push(o.resource);
  for (const c of o.catches ?? []) ids.push(c.action);
  for (const id of ids) { if (!nodeOfAction.has(id)) nodeOfAction.set(id, o.kind); nodesByAction.set(id, (nodesByAction.get(id) ?? 0) + 1); }
}

const PHASE_ACT: Record<string, { cp: string; rm: string; slice: boolean }> = {
  mining: { cp: "CP-5", rm: "RM-5", slice: true }, forestry: { cp: "CP-5", rm: "RM-5", slice: true }, fishing: { cp: "CP-5", rm: "RM-5", slice: true },
  smithing: { cp: "CP-5", rm: "RM-5", slice: true }, hunter: { cp: "CP-5", rm: "RM-5", slice: false }, survivalist: { cp: "CP-5", rm: "RM-5", slice: false },
  cooking: { cp: "CP-5", rm: "RM-5", slice: false }, herblore: { cp: "CP-5", rm: "RM-5", slice: false }, crafting: { cp: "CP-5", rm: "RM-5", slice: false },
  woodcraft: { cp: "CP-5", rm: "RM-5", slice: false }, construction: { cp: "CP-10", rm: "RM-5", slice: false }, farming: { cp: "CP-10", rm: "RM-5", slice: false },
  thieving: { cp: "CP-5", rm: "RM-5", slice: false }, agility: { cp: "CP-5", rm: "RM-5", slice: false }, bounty: { cp: "CP-6", rm: "RM-5", slice: false },
};

export interface ActionBinding { actionId: string; rowId: string }
function buildActivities(): { rows: Row[]; bindings: ActionBinding[]; unbound: string[] } {
  const rows = new Map<string, Row>();
  const bindings: ActionBinding[] = [];
  const unbound: string[] = [];
  const actLine = (id: string) => loc("src/content/actions.ts", new RegExp(`"?id"?: "${id}"`));
  const sliceNodes = (kind: string, ids: Set<string>) => K.objects.filter((o: any) => o.kind === kind && inSlice(o) && (ids.has(o.resource) || (o.catches ?? []).some((c: any) => ids.has(c.action)))).length;
  const groups = new Map<string, { skill: string; kind: "gather" | "station"; key: string; ids: string[] }>();
  for (const a of K.actions) {
    let g: { skill: string; kind: "gather" | "station"; key: string } | null = null;
    const node = nodeOfAction.get(a.id);
    const st = stationOf.get(a.id);
    if (node) g = { skill: a.skill, kind: "gather", key: node };
    else if (st) g = { skill: a.skill, kind: "station", key: `${st}.${a.group ?? "all"}` };
    if (!g) { unbound.push(a.id); continue; }
    const id = `act.${g.skill}.${g.kind}.${g.key}`;
    if (!groups.has(id)) groups.set(id, { ...g, ids: [] });
    groups.get(id)!.ids.push(a.id);
    bindings.push({ actionId: a.id, rowId: id });
  }
  for (const [id, g] of groups) {
    const P = PHASE_ACT[g.skill]!;
    const first = g.ids[0]!;
    let production: Row["production"], cls: Cls, visual: string, family: string, note: string, lab: Row["lab"] = "none", flags = ["replace"], sliceCount = 0;
    if (g.kind === "gather") {
      const ak = NODE_ACTIVITY[g.key]!;
      const has = ak in TOOLS;
      sliceCount = sliceNodes(g.key, new Set(g.ids));
      visual = has ? loc(RENDER, /const TOOL: Record<string, string> = \{/) : "none";
      production = has ? "generic" : "missing";
      cls = has ? "generic-insufficient" : "missing";
      if (g.key === "fishing_spot") { cls = "incorrectly-synchronised"; }
      family = `AF-GATHER-${g.key.toUpperCase()}`;
      note = has
        ? `one shared pose per ActivityKind "${ak}" (tool "${TOOLS[ak] || "(none)"}"); ${g.ids.length} actions look identical; success/failure indistinguishable (no per-roll event)`
        : `ActivityKind "${ak}" is absent from the playerAction TOOL map: no arm pose at all`;
      if (g.key === "rock") lab = "r3-partial";
      if (g.key === "fishing_spot") note += "; sway period uses activity.actionInterval, which is frozen at the first cast while the core re-rolls each catch interval (probe P3)";
    } else {
      const [st, grp] = g.key.split(".");
      production = "generic"; cls = "generic-insufficient";
      visual = loc(RENDER, /const TOOL: Record<string, string> = \{/);
      family = `AF-CRAFT-${st!.toUpperCase()}`;
      sliceCount = K.objects.filter((o: any) => o.kind === st && inSlice(o)).length;
      lab = ["anvil", "furnace", "cauldron", "workbench", "fire"].includes(st!) ? "r3-partial" : "none";
      note = `every ${st} recipe plays the same "crafting" sway (tool ""); group "${grp}" has ${g.ids.length} recipes; no burn/failure cue besides the burnt_food log`;
    }
    rows.set(id, {
      id, kind: "activity", name: `${K.skills[g.skill].name}: ${g.kind === "gather" ? g.key : g.key.replace(".", " / ")}`, count: g.ids.length,
      source: actLine(first), visual, production, lab, class: cls, flags, syncFlags: ["S1", ...(g.kind === "gather" ? ["S4"] : [])],
      family, phase: P.cp, rm: P.rm, slice: P.slice && sliceCount > 0, sliceCount,
      validation: "SEQ+GF+SHEET", evidence: "verified", note, members: g.ids,
    });
  }
  // Skills whose visible action is NOT an action-registry entry (instant intents, movement, other systems).
  const instant: { id: string; skill: string; name: string; count: number; source: string; family: string; note: string }[] = [
    { id: "act.farming.patch.plant-tend-harvest", skill: "farming", name: "Farming: plant / harvest at a patch", count: Object.keys(K.crops).length,
      source: loc("src/content/crops.ts", /^export const crops/), family: "AF-FARM",
      note: `${Object.keys(K.crops).length} crops; growth is drawn from Date.now()-plantedAt (render.ts drawPatch) so the stage is state-derived; PLANT/harvest are instant intents with no activity pose` },
    { id: "act.thieving.pocket", skill: "thieving", name: "Thieving: pickpocket", count: K.thieveTargets.filter((t: any) => t.kind === "pocket").length,
      source: loc("src/content/thieving.ts", /export const thieveTargets/), family: "AF-THIEF",
      note: "attemptTheft is an instant intent; success/caught are LOG-only (no event type); player.stunnedUntil is never read by the client (0 grep hits in src/client)" },
    { id: "act.thieving.stall", skill: "thieving", name: "Thieving: market stall", count: K.thieveTargets.filter((t: any) => t.kind === "stall").length,
      source: loc("src/content/thieving.ts", /export const thieveTargets/), family: "AF-THIEF", note: "as pickpocket; stalls draw as static props" },
    { id: "act.agility.obstacle", skill: "agility", name: "Agility: obstacle crossing", count: K.objects.filter((o: any) => o.kind === "agility_obstacle").length,
      source: loc("src/core/worldCore.ts", /^function traverseObstacle/), family: "AF-AGILITY",
      note: `${new Set(K.objects.filter((o: any) => o.kind === "agility_obstacle").map((o: any) => o.obstacle)).size} obstacle types drawn as static props (drawObstacle); the core hop (player.agilityHop, stepDurTicks 1) has no client consumer (0 grep hits)` },
    { id: "act.bounty.contract", skill: "bounty", name: "Bounty: contract kills and board", count: Object.keys(K.bountyGuides ?? {}).length || (K.bountyGuides?.length ?? 0),
      source: loc("src/core/types.ts", /export interface BountyGuide/), family: "AF-BOUNTY",
      note: "the visible action is ordinary combat plus the board interaction; no contract-specific visual exists; derives its animation from the combat rows" },
    { id: "act.construction.build", skill: "construction", name: "Construction: build / upgrade furniture", count: K.objects.filter((o: any) => o.kind === "build_hotspot").length,
      source: loc("src/core/types.ts", /BuildFurnitureIntent/), family: "AF-BUILD",
      note: "BUILD_FURNITURE / UPGRADE_FURNITURE are instant intents (hotspot swaps sprite); the workbench station recipes are rows act.construction.station.*" },
  ];
  for (const r of instant) {
    const P = PHASE_ACT[r.skill]!;
    rows.set(r.id, {
      id: r.id, kind: "activity", name: r.name, count: r.count, source: r.source, visual: "none", production: "missing", lab: "none",
      class: "missing", flags: ["replace"], syncFlags: ["S4"], family: r.family, phase: P.cp, rm: P.rm, slice: false, sliceCount: 0,
      validation: "SEQ+SHEET", evidence: "verified", note: r.note,
    });
  }
  // Non-skill visible player actions.
  const misc: [string, string, string, string, string][] = [
    ["act.misc.eat", "Eat / drink", loc("src/core/worldCore.ts", /case "EAT":/), "AF-EAT", "EAT sets activity.nextActionAt = max(.., now + EAT_DELAY_MS 1800 ms); only a HEALED float + sound; no hand-to-mouth pose"],
    ["act.misc.light-fire", "Light a campfire / bury / grind", loc("src/core/worldCore.ts", /^function lightFire/), "AF-INTERACT", "instant intents; campfire object appears from state.campfire (drawn live); no player pose"],
    ["act.misc.special", "Weapon special attack", loc("src/core/worldCore.ts", /const special = player\.specArmed/), "AF-SPECIAL", "armed special changes one swing; only a LOG line announces it (no WorldEvent type), so no animation can be keyed to it"],
    ["act.misc.cast", "Cast a spell (CAST_SPELL / autocast)", loc("src/core/types.ts", /CastSpellIntent/), "AF-CAST", `${K.spells.length} spells in 8 kinds; the client has no spell-specific visual (0 spell references in loop.ts); only the generic bolt projectile for a staff basic attack`],
  ];
  for (const [id, name, source, family, note] of misc) {
    rows.set(id, { id, kind: "activity", name, count: 1, source, visual: "none", production: "missing", lab: "none", class: "missing", flags: ["replace"], syncFlags: ["S4"], family, phase: "CP-5", rm: "RM-5", slice: id === "act.misc.cast", sliceCount: 0, validation: "SEQ+GF", evidence: "verified", note });
  }
  return { rows: [...rows.values()], bindings, unbound };
}

// ------------------------------------------------------------------ B. weapon families and attack styles
const ITEMS: any[] = Object.values(K.items);
/** The three independent weapon-shape derivations in the codebase, replicated as written (see loc anchors). */
export function derivations(it: any): { core: string; gear: string; swing: string } {
  const core = wepTypeOf(it);                                                       // weaponStyles.ts wepTypeOf (damage options)
  const gear = it.tool ? "tool" : it.wepType ? it.wepType : it.ranged ? "bow" : it.magic ? "staff" : it.attackStyle === "crush" ? "hammer" : it.attackStyle === "stab" ? "dagger" : "sword"; // gearLook.ts weaponShape (idle hold)
  const swing = it.ranged ? "bow" : it.magic ? "staff" : (it.wepType || "sword");    // render.ts playerAction (attack pose; bonesaw aside)
  return { core, gear, swing };
}
const weapons = ITEMS.filter((i) => i.slot === "mainhand" && !i.tool && !i.ammo);
const toolsAll = ITEMS.filter((i) => i.tool);
const shields = ITEMS.filter((i) => i.slot === "offhand");
const ammo = ITEMS.filter((i) => i.slot === "ammo");
const drawToolCases = (() => {
  const f = avatarFns.get("drawTool")!; return new Set([...f.body.matchAll(/case "(\w+)":/g)].map((m) => m[1]!));
})();

function buildWeapons(): Row[] {
  const rows: Row[] = [];
  const byFam = new Map<string, any[]>();
  for (const w of weapons) { const f = wepTypeOf(w); (byFam.get(f) ?? byFam.set(f, []).get(f)!).push(w); }
  const dis = weapons.filter((w) => { const d = derivations(w); return new Set([d.core, d.gear, d.swing]).size > 1; });
  const canonical = ["sword", "dagger", "spear", "claymore", "axe", "hammer", "bow", "staff", "shield", "unarmed"]; // owner directive section 5
  const fams: string[] = [...new Set([...canonical, ...Object.keys(WEAPON_STYLES)])];
  const SLICE_FAM = new Set(["sword", "spear", "bow", "staff"]);
  for (const f of fams) {
    const items = f === "tool" ? toolsAll : f === "shield" ? shields : (byFam.get(f) ?? []);
    const opts = (WEAPON_STYLES as any)[f] as { id: string }[] | undefined;
    const inData = f === "shield" ? shields.length > 0 : f === "unarmed" ? true : items.length > 0;
    const disHere = dis.filter((w) => wepTypeOf(w) === f).length;
    let cls: Cls = "generic-insufficient"; let prod: Row["production"] = "generic"; let note: string; let visual = loc(AVATAR, /^export function actionArmAngle/); let lab: Row["lab"] = "none";
    if (f === "axe") { prod = "missing"; cls = "missing"; visual = "none"; note = "no combat axe exists in item data (hatchets are gathering tools); monsterKit has an `axe` weapon for one boss (quartermaster_brann) drawn through drawKitWeapon"; }
    else if (f === "shield") { note = `${shields.length} offhand items: shapes ${JSON.stringify(shapeCounts())}; drawn static in avatar; no block pose and no block event`; visual = loc(GEAR, /^export function shieldShape/); lab = "r3-partial"; }
    else if (f === "unarmed") { note = "no weapon => empty-hand overhead strike (same actionArmAngle); no punch/kick distinction though 3 attack options exist"; }
    else if (f === "tool") { note = `${items.length} gathering tools; combat swing uses the weapon-less overhead strike; held visual only through activity overlay (DEF-20 context)`; }
    else {
      note = f === "bow" ? "kind 'ranged': single arm pulse (0.95 -> 0.60 rad); no nock/draw/aim/release poses; arrow is a separate projectile spawned on the DAMAGE event"
        : f === "staff" ? "kind 'cast': staff held up, thrust pulse; orb glow by tier; no gesture set, no per-spell effect"
        : "melee overhead-strike curve (actionArmAngle) shared by every melee family; spear stab, dagger jab, hammer pound and claymore sweep are the same motion; only the held shape and tint differ";
      if (["sword", "dagger", "spear", "hammer", "claymore", "bow", "staff"].includes(f)) lab = f === "sword" || f === "bow" || f === "staff" ? "r3-animated" : f === "dagger" || f === "spear" || f === "hammer" ? "r3-partial" : "none";
    }
    if (inData && disHere > 0 && f !== "axe") { cls = "inconsistent"; note += `; ${disHere} item(s) resolve to different families in the damage, idle-hold and swing derivations`; }
    if (f === "hammer" && !drawToolCases.has("hammer")) note += "; no drawTool hammer case";
    rows.push({
      id: `wep.${f}`, kind: "weapon_family", name: `Weapon family: ${f}`, count: items.length, source: f === "shield" ? loc("src/content/weaponStyles.ts", /export type WepType/) : loc("src/content/weaponStyles.ts", /export function wepTypeOf/),
      visual, production: prod, lab, class: cls, flags: ["replace", ...(opts ? ["reusable"] : [])], syncFlags: ["S1", "S6"],
      family: `AF-COMBAT-${f.toUpperCase()}`, phase: "CP-5", rm: "RM-5", slice: SLICE_FAM.has(f), sliceCount: 0, validation: "GF+SEQ+SIM",
      evidence: "verified", note: note + (inData ? "" : "; not present in data"),
    });
  }
  // attack styles
  for (const [fam, opts] of Object.entries(WEAPON_STYLES) as [string, { id: string; type: string; stance: string; name: string }[]][]) {
    const primary = opts[0]!.type;
    for (const o of opts) {
      const distinct = o.type !== primary || o.id === "block";
      rows.push({
        id: `style.${fam}.${o.id}`, kind: "attack_style", name: `${fam} / ${o.name} (${o.type}, ${o.stance})`, count: 1,
        source: loc("src/content/weaponStyles.ts", new RegExp(`o\\("${o.id}", "${o.name}"`), lineNo(loc("src/content/weaponStyles.ts", new RegExp(`^  ${fam}: \\[`))) - 1),
        visual: "none", production: "missing", lab: "none", class: "missing", flags: [], syncFlags: ["S6"],
        family: `AF-COMBAT-${fam.toUpperCase()}`, phase: "CP-5", rm: "RM-5", slice: false, sliceCount: 0, validation: "SEQ+GF",
        evidence: "verified", note: `the client never reads the chosen attack option (0 hits for attackOption in src/client); proposed distinct pose: ${distinct ? "yes (damage type differs from the family primary, or guard stance)" : "no (shares the family primary pose)"}`,
      });
    }
  }
  // magic spell kinds and ranged ammo
  const kinds = new Map<string, any[]>();
  for (const s of K.spells) (kinds.get(s.kind) ?? kinds.set(s.kind, []).get(s.kind)!).push(s);
  for (const [kd, ss] of kinds) rows.push({
    id: `spell.${kd}`, kind: "spell_kind", name: `Spell kind: ${kd}`, count: ss.length, source: loc("src/content/spells.ts", new RegExp(`kind: "${kd}"`)), visual: kd === "attack" ? loc(LOOP, /private spawnProjectile/) : "none",
    production: kd === "attack" ? "generic" : "missing", lab: "none", class: kd === "attack" ? "generic-insufficient" : "missing", flags: ["replace"], syncFlags: ["S4"],
    family: `AF-CAST-${kd.toUpperCase()}`, phase: "CP-10", rm: "RM-5", slice: kd === "attack", sliceCount: 0, validation: "SEQ+GF", evidence: "verified",
    note: kd === "attack" ? "one generic blue bolt for every staff basic attack; autocast spells are not distinguished (no spell id in DAMAGE)" : "no cast event type; effect would need a CAST event (proposed)",
  });
  rows.push({
    id: "wep.ammo", kind: "weapon_family", name: "Ammunition (arrows)", count: ammo.length, source: loc("src/content/weaponStyles.ts", /export type WepType/), visual: loc(LOOP, /private drawProjectiles/),
    production: "generic", lab: "r3-partial", class: "generic-insufficient", flags: ["replace"], syncFlags: ["S3"], family: "AF-PROJ-ARROW", phase: "CP-10", rm: "RM-5", slice: true, sliceCount: 0, validation: "GF+SEQ", evidence: "verified",
    note: "one arrow sprite for every ammo type; launched at the DAMAGE event and travels 170 ms after the hit feedback (S3)",
  });
  return rows;
}
function shapeCounts(): Record<string, number> { const o: Record<string, number> = {}; for (const s of shields) { const k = shieldShape(s); o[k] = (o[k] ?? 0) + 1; } return o; }

// ------------------------------------------------------------------ C. creatures and bosses
const bodySwitch = (() => {
  const f = renderFns.get("drawMonsterBody")!; return parseBodySwitch(renderL.slice(f.start - 1, f.end));
})();
const humanoidSet = (() => {
  const i = renderL.findIndex((l) => /^const HUMANOID_MONSTERS = new Set\(\[/.test(l)); const out = new Set<string>();
  for (let j = i + 1; j < renderL.length && !/^\]\);/.test(renderL[j]!); j++) for (const m of renderL[j]!.matchAll(/"(\w+)"/g)) out.add(m[1]!);
  return out;
})();
const monsterScale = (() => {
  const i = renderL.findIndex((l) => /^const MONSTER_SCALE: Record<string, number> = \{/.test(l)); const out: Record<string, number> = {};
  for (let j = i + 1; j < renderL.length && !/^};/.test(renderL[j]!); j++) for (const m of renderL[j]!.matchAll(/(\w+): ([\d.]+)/g)) out[m[1]!] = Number(m[2]);
  return out;
})();
const bossAura = (() => {
  const i = renderL.findIndex((l) => /^const BOSS_AURA: Record<string, string> = \{/.test(l)); const out = new Set<string>();
  for (let j = i + 1; j < renderL.length && !/^};/.test(renderL[j]!); j++) { const m = /^\s*(\w+): "/.exec(renderL[j]!); if (m) out.add(m[1]!); }
  return out;
})();
const LAB_CREA: Record<string, string> = { drawWolf: "hound", drawTroll: "golem" }; // lab R3 creature kinds: hound, golem (src/lab/types.ts CreatureKind)

export function bodyClassOf(id: string, sw: Map<string, { fn: string; line: number }>): string { return sw.get(id)?.fn ?? "UNKNOWN"; }

function buildCreatures(): { rows: Row[]; unknownMonsters: string[]; lungeOnlyHumanoids: string[] } {
  const mons: any[] = Object.values(K.monsters);
  const spawned = new Map<string, { n: number; inSlice: number }>();
  for (const o of K.objects) if (o.kind === "monster") { const s = spawned.get(o.monster) ?? { n: 0, inSlice: 0 }; s.n++; if (inSlice(o)) s.inSlice++; spawned.set(o.monster, s); }
  const groups = new Map<string, string[]>();
  for (const m of mons) { const c = bodyClassOf(m.id, bodySwitch); (groups.get(c) ?? groups.set(c, []).get(c)!).push(m.id); }
  const rows: Row[] = [];
  const unknownMonsters = groups.get("UNKNOWN") ?? [];
  const lungeOnlyHumanoids = (groups.get("humanoid") ?? []).filter((id) => !humanoidSet.has(id));
  const mk = (cls: string, ids: string[], variant = ""): Row => {
    const f = renderFns.get(cls);
    const sl = ids.reduce((s, id) => s + (spawned.get(id)?.inSlice ?? 0), 0);
    const total = ids.reduce((s, id) => s + (spawned.get(id)?.n ?? 0), 0);
    const bosses = ids.filter((id) => K.monsters[id].boss).length;
    const locomotion = cls === "humanoid" ? true : !!f && /\bmoving\b/.test(f.header);
    const animated = cls === "humanoid" ? true : !!f && /\bnow\b/.test(f.header);
    const lab = LAB_CREA[cls] ? "r3-animated" : cls === "humanoid" ? "r3-partial" : "none";
    let c: Cls = "generic-insufficient"; let prod: Row["production"] = "generic"; const sync: string[] = ["S1"];
    let note = `${ids.length} monster ids (${total} placed, ${sl} in slice, ${bosses} boss); ${animated ? "idle motion from `now`" : "static body"}; ${locomotion ? "has a moving flag" : "no walk/locomotion state (same pose moving or still)"}; attack = ${cls === "humanoid" ? "weapon swing" : "generic lunge toward the player (render.ts drawMonster)"}; no hurt/death frames (death = drawRespawning + ring/sparks)`;
    if (cls === "UNKNOWN") { c = "missing"; prod = "missing"; note = `${ids.length} stat blocks have NO case in drawMonsterBody and fall to the magenta drawUnknownBody marker: ${ids.join(", ")}`; }
    if (cls === "humanoid" && variant === "lunge-only") { c = "inconsistent"; note = `${ids.length} humanoid-kit foes are not in HUMANOID_MONSTERS, so they are drawn with a kit weapon but attack with the animal lunge: ${ids.join(", ")}`; }
    else if (cls === "humanoid") { note += `; humanoidKit weapon spread ${JSON.stringify(kitSpread(ids))}`; }
    return {
      id: `crea.${cls}${variant ? "." + variant : ""}`, kind: "creature_class", name: `Creature body: ${cls}${variant ? " (" + variant + ")" : ""}`, count: ids.length,
      source: loc("src/content/monsters.ts", new RegExp(`"?id"?: "${ids[0]}"`)), visual: f ? `${RENDER}:${f.start}` : cls === "humanoid" ? `${RENDER}:${renderFns.get("drawHumanoid")!.start}` : "none",
      production: prod, lab: lab as Row["lab"], class: c, flags: ["replace", ...(cls === "humanoid" ? ["reusable"] : [])], syncFlags: sync,
      family: cls === "humanoid" ? "AF-CREA-HUMANOID" : `AF-CREA-${(LAB_CREA[cls] ?? cls.replace(/^draw/, "")).toUpperCase()}`, phase: "CP-6", rm: "RM-6", slice: sl > 0, sliceCount: sl,
      validation: "GF+SHEET+VIS", evidence: "verified", note, members: ids,
    };
  };
  for (const [cls, ids] of groups) {
    if (cls === "humanoid") {
      rows.push(mk(cls, ids.filter((i) => humanoidSet.has(i)), "weapon-swing"));
      if (ids.some((i) => !humanoidSet.has(i))) rows.push(mk(cls, ids.filter((i) => !humanoidSet.has(i)), "lunge-only"));
    } else rows.push(mk(cls, ids));
  }
  // bosses individually (animation production waits for the progression framework; section 7)
  for (const m of mons.filter((x) => x.boss)) {
    const cls = bodyClassOf(m.id, bodySwitch);
    const sc = monsterScale[m.id] ?? 1;
    rows.push({
      id: `boss.${m.id}`, kind: "boss", name: `Boss: ${m.name} (L${m.level})`, count: 1, source: loc("src/content/monsters.ts", new RegExp(`"?id"?: "${m.id}"`)),
      visual: `${RENDER}:${renderFns.get("drawMonsterScaled")!.start}`, production: cls === "UNKNOWN" ? "missing" : "generic", lab: "none",
      class: cls === "UNKNOWN" ? "missing" : "generic-insufficient", flags: ["replace"], syncFlags: ["S1"], family: `AF-BOSS-${(cls === "humanoid" ? "HUMANOID" : cls.replace(/^draw/, "")).toUpperCase()}`,
      phase: "CP-6 (wait: G-CAP + boss chain)", rm: "RM-6", slice: m.id === "boneman", sliceCount: spawnedInSlice(m.id), validation: "GF+SEQ+SHEET", evidence: "verified",
      note: `body ${cls}; scale ${sc}x of a 24 px sprite (breaks the one-pixel-size rule per CONVERSION_PLAN row 14); aura ${bossAura.has(m.id) ? "yes" : "no"}; mechanics ${(m.mechanics ?? []).map((x: any) => x.type).join("+") || "none"}`,
    });
  }
  // boss mechanics
  const mech = new Map<string, string[]>();
  for (const m of mons) for (const x of m.mechanics ?? []) (mech.get(x.type) ?? mech.set(x.type, []).get(x.type)!).push(m.id);
  const consumedByRender = new Set<string>(["slam", "cleave"]); // render.ts "Boss ground-slams" pass reads obj.slam only
  for (const [t, ids] of mech) rows.push({
    id: `bossmech.${t}`, kind: "boss_mechanic", name: `Boss mechanic: ${t}`, count: new Set(ids).size, source: loc("src/core/types.ts", new RegExp(`type: "${t}"`)),
    visual: consumedByRender.has(t) ? loc(RENDER, /Boss ground-slams/) : "none", production: consumedByRender.has(t) ? "implemented" : "missing", lab: "none",
    class: consumedByRender.has(t) ? "inconsistent" : "missing", flags: [], syncFlags: [], family: "AF-BOSSFX", phase: "CP-6 (wait: progression framework)", rm: "RM-6", slice: false, sliceCount: 0, validation: "SEQ+GF", evidence: "verified",
    note: consumedByRender.has(t) ? "telegraph is state-derived (obj.slam) which is the model to keep; BUT the code pulses with sin(now/90) at constant rate, while the comment says urgency ramps toward detonation" : "only a text `tell` in the log; no visual state flag exists in WorldObjectState to key an animation to",
  });
  return { rows, unknownMonsters, lungeOnlyHumanoids };
  function spawnedInSlice(id: string): number { return spawned.get(id)?.inSlice ?? 0; }
  function kitSpread(ids: string[]): Record<string, number> { const o: Record<string, number> = {}; for (const id of ids) { const w = humanoidKit(id).weapon; o[w] = (o[w] ?? 0) + 1; } return o; }
}

// ------------------------------------------------------------------ D. NPC roles, mounts, companions
function buildNpcs(): Row[] {
  const npcs: any[] = K.objects.filter((o: any) => o.kind === "npc");
  const shopNpc = new Set(K.shops.map((s: any) => s.npc));
  const pocket = new Set(K.thieveTargets.filter((t: any) => t.kind === "pocket").map((t: any) => t.id));
  const role = (o: any): string[] => { const r: string[] = []; if (shopNpc.has(o.id)) r.push("shopkeeper"); if (o.bountyGuide) r.push("bounty_guide"); if (pocket.has(o.id)) r.push("pickpocket_mark"); if (o.routine) r.push("routine_walker"); return r.length ? r : ["plain_talker"]; };
  const by = new Map<string, any[]>();
  for (const o of npcs) for (const r of role(o)) (by.get(r) ?? by.set(r, []).get(r)!).push(o);
  const rows: Row[] = [];
  for (const [r, os] of by) rows.push({
    id: `npc.${r}`, kind: "npc_role", name: `NPC role: ${r}`, count: os.length, source: loc("src/core/types.ts", /routine\?: \{ at: number/), visual: `${RENDER}:${renderFns.get("drawNpc")!.start}`,
    production: "generic", lab: ["shopkeeper", "plain_talker"].includes(r) ? "r3-partial" : "none", class: "generic-insufficient", flags: ["replace"], syncFlags: ["S5"],
    family: `AF-NPC-${r.toUpperCase()}`, phase: "CP-5", rm: "RM-6", slice: os.some(inSlice), sliceCount: os.filter(inSlice).length, validation: "GF+SEQ+SHEET", evidence: "verified",
    note: `every NPC draws through drawNpc with a regional theme chosen by map position (npcTheme), no occupation pose; only idle bob / walk swing; ${r === "routine_walker" ? "data routines exist (object.routine: where to stand per day phase) but no routine animation" : ""}`.trim(),
    members: os.map((o: any) => o.id),
  });
  return rows;
}
function buildCompanions(): Row[] {
  const mounts = ITEMS.filter((i) => i.slot === "mount"), comps = ITEMS.filter((i) => i.slot === "companion");
  const mountLooks = (() => { const i = renderL.findIndex((l) => /^const MOUNT_LOOKS: Record<string, MountLook> = \{/.test(l)); let n = 0; for (let j = i + 1; j < renderL.length && !/^};/.test(renderL[j]!); j++) if (/^\s*mount_\w+:/.test(renderL[j]!)) n++; return n; })();
  const pets = (() => { const f = renderFns.get("drawSkillPet")!; return [...f.body.matchAll(/case "(pet_\w+)":/g)].length; })();
  const bossPets = comps.filter((c) => typeof c.meta?.petBoss === "string").length;
  return [
    { id: "mount.rig", kind: "mount", name: "Mounts (parameterised quadruped rig)", count: mounts.length, source: loc(RENDER, /^const MOUNT_LOOKS/), visual: `${RENDER}:${renderFns.get("drawMountRig")!.start}`, production: "implemented" as const, lab: "none" as const,
      class: "implemented-in-production" as Cls, flags: ["replace", "reusable"], syncFlags: [], family: "AF-MOUNT", phase: "CP-10", rm: "RM-7", slice: true, sliceCount: 0, validation: "GF+SHEET", evidence: "verified" as Evidence,
      note: `${mounts.length} mount items share one rig; ${mountLooks} look entries; gallop bob/idle swish from wall-clock; rider seated; no per-gait locomotion phase tied to step progress` },
    { id: "companion.pets", kind: "companion", name: "Companions (boss mini-bodies, skill pets, critters)", count: comps.length, source: loc(RENDER, /^function drawCompanion/), visual: `${RENDER}:${renderFns.get("drawCompanion")!.start}`, production: "generic" as const, lab: "none" as const,
      class: "generic-insufficient" as Cls, flags: ["replace"], syncFlags: [], family: "AF-COMPANION", phase: "CP-10", rm: "RM-7", slice: false, sliceCount: 0, validation: "GF+SHEET", evidence: "verified" as Evidence,
      note: `${bossPets} boss pets reuse the boss body at 0.5 scale; ${pets} skill pets have bespoke cases; the rest fall to the generic critter` },
  ];
}

// ------------------------------------------------------------------ E. environmental object kinds
const OBJ_KINDS = parseUnion(lines("src/core/types.ts"), /^export type ObjKind =/);
/** Lab R3 prop equivalent per production kind: a CLASSIFICATION RULE (self-test: every named prop exists in the lab type union). */
const KIND_LAB: Record<string, string[]> = {
  tree: ["tree_oak", "tree_pine"], rock: ["rock", "ore_node"], fishing_spot: ["fishing_spot"], fire: ["campfire", "cookfire"], furnace: ["forge"], anvil: ["anvil"], cauldron: ["cauldron"],
  workbench: ["workbench"], banner: ["banner"], lamppost: ["lamp_post"], fence: ["fence"], stall: ["stall_food", "stall_goods"], cart: ["cart"], forage_spot: ["forage_spot"],
  shrine: ["shrine_altar"], bone_cairn: ["cairn"], signpost: ["sign"], waystone: ["standing_stone"], reeds: ["reeds"], deadfall: ["log", "tree_dead"], dungeon_chest: ["chest"],
  ruin_prop: ["pillar_broken", "wall_ruin", "arch"], housing_plot: ["fence_post"],
};
/** Kinds the directive section 8 expects to be animated (wind, flicker, water, smoke, banner...). */
const EXPECT_ANIM = new Set(["tree", "fishing_spot", "fire", "furnace", "cauldron", "banner", "lamppost", "reeds", "fountain", "boat", "waystone", "forage_spot", "shrine", "relic", "pier_spot", "sawmill", "anvil", "crafting_table"]);
const labTypes = lines("src/lab/types.ts");
const labProps = new Set([...parseUnion(labTypes, /^export type PropKind =/), ...parseUnion(labTypes, /^export type PropKindX = PropKind/)]);
const labAnimated = new Set((() => { const l = labTypes.find((x) => /^export const ANIMATED_PROPS/.test(x))!; return [...l.matchAll(/"(\w+)"/g)].map((m) => m[1]!); })());

function buildObjects(): Row[] {
  const counts = new Map<string, { n: number; sl: number }>();
  for (const o of K.objects) { const c = counts.get(o.kind) ?? { n: 0, sl: 0 }; c.n++; if (inSlice(o)) c.sl++; counts.set(o.kind, c); }
  const dofn = renderFns.get("drawObject")!;
  const dl = renderL.slice(dofn.start - 1, dofn.end);
  const caseBody = new Map<string, { line: number; text: string }>();
  for (let i = 0; i < dl.length; i++) {
    const m = /^\s{4}case "(\w+)":/.exec(dl[i]!); if (!m) continue;
    let j = i + 1, txt = dl[i]!; while (j < dl.length && !/^\s{4}case "/.test(dl[j]!) && !/^\s{2}}/.test(dl[j]!)) { txt += "\n" + dl[j]; j++; }
    caseBody.set(m[1]!, { line: dofn.start + i, text: txt });
  }
  const rows: Row[] = [];
  for (const kd of OBJ_KINDS) {
    if (kd === "npc" || kd === "monster") continue; // covered by npc_role / creature_class rows
    const c = counts.get(kd) ?? { n: 0, sl: 0 };
    const cb = caseBody.get(kd);
    const elsewhere = cb ? null : locOpt(RENDER, new RegExp(`kind === "${kd}"`));
    const drawn = !!cb || !!elsewhere;
    const animated = !!cb && /\bnow\b/.test(cb.text.replace(/\/\/.*$/gm, ""));
    const labList = KIND_LAB[kd] ?? [];
    const labAnim = labList.some((p) => labAnimated.has(p));
    const lab: Row["lab"] = labList.length === 0 ? "none" : labAnim ? "r3-animated" : "r3-static";
    let cls: Cls, prod: Row["production"], note: string;
    if (!drawn) { cls = "missing"; prod = "missing"; note = "no draw path found in render.ts"; }
    else if (!animated && labAnim) { cls = "implemented-in-lab-R3-only"; prod = "generic"; note = "production draws it static; the lab R3 prop has a 2-frame animation"; }
    else if (!animated && EXPECT_ANIM.has(kd)) { cls = "missing"; prod = "generic"; note = "static in production; directive section 8 expects ambient motion for this kind"; }
    else if (animated && labList.length === 0) { cls = "implemented-in-production"; prod = "implemented"; note = "animated from `now` in production; no lab R3 equivalent yet"; }
    else if (animated) { cls = "implemented-in-production"; prod = "implemented"; note = "animated in production and in the lab R3 set"; }
    else { cls = "implemented-in-production"; prod = "implemented"; note = "static prop; no motion expected"; }
    if (kd === "tree") note += "; no sway in drawTree (ground scatter sways in scatterVegetation), no hit reaction, no felling, stump only when depleted";
    if (kd === "rock") note += "; static; no strike reaction, no fragment pool beyond the generic OBJECT_DEPLETED poof";
    rows.push({
      id: `obj.${kd}`, kind: "object_kind", name: `Object kind: ${kd}`, count: c.n, source: loc("src/core/types.ts", new RegExp(`^  \\| "${kd}"`)),
      visual: cb ? `${RENDER}:${cb.line}` : elsewhere ?? "none", production: prod, lab, class: cls, flags: ["replace"], syncFlags: [],
      family: `AF-ENV-${kd.toUpperCase()}`, phase: ["tree", "rock", "fishing_spot", "forage_spot", "trap"].includes(kd) ? "CP-4" : ["banner", "lamppost", "fountain", "boat", "reeds", "cart", "stall", "fence", "signpost", "waystone", "bone_cairn", "relic", "sawmill", "shrine", "deadfall"].includes(kd) ? "CP-7" : ["remains", "dungeon_gate", "puzzle_lever", "dungeon_chest", "ruin_prop", "portal"].includes(kd) ? "CP-8" : "CP-7",
      rm: "RM-4", slice: c.sl > 0, sliceCount: c.sl, validation: "GF+SHEET+PERF", evidence: "verified", note,
    });
  }
  return rows;
}

// ------------------------------------------------------------------ F. effects, weather, character states
function buildEffects(): Row[] {
  const rows: Row[] = [];
  const add = (r: Partial<Row> & { id: string; name: string; source: string; class: Cls; note: string; phase: string; family: string }): void => {
    rows.push({ kind: "effect", count: 1, visual: r.source, production: r.class === "missing" ? "missing" : "implemented", lab: "none", flags: ["replace"], syncFlags: [], rm: "RM-4", slice: false, sliceCount: 0, validation: "GF+SEQ+A11Y+PERF", evidence: "verified", ...r } as Row);
  };
  // loop.ts draw/emit passes, enumerated from source
  const passes = loopL.map((l, i) => ({ m: /^  private (draw\w+|emit\w+)\(/.exec(l), i })).filter((x) => x.m).map((x) => ({ name: x.m![1]!, line: x.i + 1 }));
  const FX: Record<string, { cls: Cls; note: string; lab?: Row["lab"]; sync?: string[]; family: string; phase: string }> = {
    drawHitsplats: { cls: "implemented-in-production", note: "number lozenge on the DAMAGE event (OSRS convention, kinds hit/zero/miss/poison/venom, weak rim); keep as the readable layer, restyle only", lab: "r3-partial", family: "AF-FX-HITSPLAT", phase: "CP-10" },
    drawFloats: { cls: "implemented-in-production", note: "floating text for XP, heal, achievements", lab: "r3-partial", family: "AF-FX-FLOAT", phase: "CP-10" },
    drawSparks: { cls: "generic-insufficient", note: "one particle burst shape; colour keyed by skill (SPARK_COLOR); same burst for mining, smithing, chopping", lab: "r3-partial", family: "AF-FX-PARTICLE", phase: "CP-10", sync: ["S4"] },
    drawPuffs: { cls: "generic-insufficient", note: "dust/smoke puffs: used for depletion and footsteps only", family: "AF-FX-PUFF", phase: "CP-10" },
    drawRings: { cls: "implemented-in-production", note: "expanding ring on kills/rich finds/pets", family: "AF-FX-RING", phase: "CP-10" },
    drawProjectiles: { cls: "incorrectly-synchronised", note: "arrow/bolt is spawned at the DAMAGE event and flies 170 ms AFTER the hitsplat, hit pop and sound have fired (S3); a poison/venom DAMAGE on the player also spawns one when the engaged foe is ranged", family: "AF-PROJ", phase: "CP-10", sync: ["S3"] },
    drawActivityFeedback: { cls: "incorrectly-synchronised", note: "progress ring and HP bars read activity.nextActionAt / actionInterval against wall time (S1) and, for fishing, a frozen interval (S2)", family: "AF-FX-PROGRESS", phase: "CP-10", sync: ["S1", "S2"] },
    drawHurtVignette: { cls: "implemented-in-production", note: "red edge flash on player hurt; intensity scales with damage fraction", family: "AF-FX-HURT", phase: "CP-10" },
    drawDeathOverlay: { cls: "implemented-in-production", note: "full-screen death overlay; no on-sprite death animation exists", family: "AF-FX-DEATH", phase: "CP-10" },
    drawMarker: { cls: "implemented-in-production", note: "click marker", family: "AF-FX-UI", phase: "CP-9" },
    drawHighlights: { cls: "implemented-in-production", note: "hover/target highlights", family: "AF-FX-UI", phase: "CP-9" },
    drawTutorialArrow: { cls: "implemented-in-production", note: "onboarding arrow", family: "AF-FX-UI", phase: "CP-9" },
    drawQuestMarkers: { cls: "implemented-in-production", note: "quest markers", family: "AF-FX-UI", phase: "CP-9" },
    drawTargetHealth: { cls: "implemented-in-production", note: "target health readout", family: "AF-FX-UI", phase: "CP-9" },
    drawSpeech: { cls: "implemented-in-production", note: "speech bubbles", family: "AF-FX-UI", phase: "CP-9" },
    drawSpeechBubble: { cls: "implemented-in-production", note: "speech bubble primitive", family: "AF-FX-UI", phase: "CP-9" },
    emitFootsteps: { cls: "generic-insufficient", note: "terrain-agnostic puffs; the audio engine has stone/sand/wood/water step sounds but visuals do not vary", family: "AF-FX-STEP", phase: "CP-10" },
  };
  for (const p of passes) {
    const f = FX[p.name];
    add({ id: `fx.${p.name}`, name: `Effect pass: ${p.name}`, source: `${LOOP}:${p.line}`, class: f?.cls ?? "implemented-in-production", note: f?.note ?? "(unclassified pass: needs review)", lab: f?.lab ?? "none", syncFlags: f?.sync ?? [], family: f?.family ?? "AF-FX-OTHER", phase: f?.phase ?? "CP-10", evidence: f ? "verified" : "outstanding" });
  }
  // single-site effects located by anchor (each loc() throws if the code moves)
  const SITE: [string, string, RegExp, string, Cls, string, string, Row["lab"]?][] = [
    ["fx.bossAura", "Boss ground aura (BOSS_AURA)", /^const BOSS_AURA/, "AF-FX-AURA", "implemented-in-production", `${bossAura.size} entries (more than the ${Object.values(K.monsters).filter((m: any) => m.boss).length} monsters flagged boss: it also covers dungeon keepers); breathing disc sprite; presence cue, not an attack tell`, "CP-6"],
    ["fx.superiorRing", "Superior (elite spawn) ring + 1.45x scale", /A SUPERIOR reads a screen away/, "AF-FX-ELITE", "implemented-in-production", "pulsing gold ring and 1.45x scale; scaled sprites break the one-pixel-size rule once R3 sprites replace the painters", "CP-6"],
    ["fx.screenShake", "Screen shake (hurt, boss death, player death)", /private shakeOffset/, "AF-FX-SHAKE", "generic-insufficient", "shake magnitude 2-9 px on player hurt/death and 6 on a boss kill; no reduced-effect setting reads it (canvas code has 0 reduce-motion references)", "CP-10"],
    ["fx.levelUp", "Level-up / boss / unique / pet cards", /^export class/, "AF-FX-CARD", "implemented-in-production", "DOM cards for level-up, boss, unique drop, pet, quest, casket; independent of the canvas", "CP-9"],
    ["fx.litWindows", "Lit windows and wall sconces", /windows glow after dusk/, "AF-LIGHT-WINDOW", "generic-insufficient", "windows glow after dusk on player-home exteriors (drawHomeExterior) and baked sconces in home interiors; no equivalent was found for Ironvale shop/guard buildings (grep of render.ts); lab R3 has buildingLit overlays for 6+2 building kinds", "CP-7"],
    ["fx.campfireLight", "Campfire / forge / lamp light bloom", /^function drawLightBloom/, "AF-LIGHT-POINT", "implemented-in-production", "additive bloom list built per frame from fires, furnaces, lampposts, braziers, sconces", "CP-10"],
  ];
  for (const [id, name, re, family, cls, note, phase] of SITE) {
    const file = id === "fx.levelUp" ? "src/client/levelUp.ts" : id === "fx.screenShake" ? LOOP : RENDER;
    add({ id, name, source: loc(file, re), class: cls, note, family, phase, lab: id === "fx.litWindows" ? "r3-animated" : "none" });
  }
  // render.ts atmosphere functions, enumerated by name
  const ATMOS: Record<string, { cls: Cls; note: string; family: string; lab?: Row["lab"] }> = {
    drawWeather: { cls: "generic-insufficient", note: "per-biome particles keyed by wall-clock windows (13 biomes); rain = 8 biomes via RAIN_SEED; no shared wind direction/intensity; no transitions between weather states; wall-clock windows differ per client", family: "AF-WX" },
    drawAmbientLife: { cls: "generic-insufficient", note: "bird flock every 15 s and butterflies; no per-region wildlife; no huntable/decorative distinction", family: "AF-WILDLIFE" },
    drawWaterLife: { cls: "implemented-in-production", note: "ripples/fish/glints on water tiles", family: "AF-ENV-WATER", lab: "r3-animated" },
    drawCloudShadows: { cls: "implemented-in-production", note: "slow cloud shadow drift", family: "AF-ENV-CLOUD" },
    drawDaylight: { cls: "implemented-in-production", note: "continuous Date.now() day/night phase; lit windows in drawHomeExterior; lab has 3 discrete tods", family: "AF-LIGHT", lab: "r3-partial" },
    drawLightBloom: { cls: "implemented-in-production", note: "additive glow for fires/lamps; the verified lighting optimisation lives in the lab path", family: "AF-LIGHT", lab: "r3-partial" },
    drawVignette: { cls: "implemented-in-production", note: "screen vignette", family: "AF-LIGHT" },
    drawBiomeGrade: { cls: "implemented-in-production", note: "13-biome tint wash", family: "AF-LIGHT" },
  };
  for (const [name, a] of Object.entries(ATMOS)) {
    const f = renderFns.get(name);
    if (!f) throw new Error(`render function ${name} not found`);
    add({ id: `fx.${name}`, name: `Atmosphere: ${name}`, source: `${RENDER}:${f.start}`, class: a.cls, note: a.note, family: a.family, lab: a.lab ?? "none", phase: "CP-10", rm: "RM-4", slice: true, syncFlags: name === "drawWeather" ? ["S7"] : [] });
  }
  // biome weather rows
  const wf = renderFns.get("drawWeather")!;
  const biomes = parseUnion(renderL, /^export type Biome =/);
  const rainSeed = (() => { const i = renderL.findIndex((l) => /^const RAIN_SEED/.test(l)); return new Set([...renderL.slice(i, i + 4).join(" ").matchAll(/(\w+): [\d.]+/g)].map((m) => m[1]!)); })();
  for (const b of biomes) {
    const has = new RegExp(`case "${b}"`).test(wf.body);
    add({ id: `wx.${b}`, kind: "weather", name: `Weather profile: ${b}`, source: `${RENDER}:${wf.start}`, class: has || rainSeed.has(b) ? "generic-insufficient" : "missing", family: "AF-WX", phase: "CP-10", rm: "RM-4", slice: ["hills", "farmland", "city", "highland"].includes(b),
      note: `${has ? "has an ambient particle case" : "no particle case"}; ${rainSeed.has(b) ? "shared passing rain" : "no rain"}; no wind coupling; no fog/storm states beyond a rare lightning wash`, syncFlags: ["S7"], validation: "GF+PERF+A11Y" });
  }
  // character / actor states
  const st = (id: string, name: string, cls: Cls, source: string, note: string, extra: Partial<Row> = {}): void => {
    rows.push({ kind: "character_state", count: 1, visual: source, production: cls === "missing" ? "missing" : cls === "implemented-in-production" ? "implemented" : "generic", lab: "none", flags: ["replace"], syncFlags: [], family: "AF-CHAR-STATE", phase: "CP-5", rm: "RM-5", slice: true, sliceCount: 0, validation: "GF+SEQ", evidence: "verified", id, name, class: cls, source, note, ...extra } as Row);
  };
  st("state.idle", "Actor idle", "generic-insufficient", `${RENDER}:${renderFns.get("walkAnim")!.start}`, "sin(now/520) bob, wall-clock; lab R3 has 4 frames x 420 ms; lockstep across all actors", { lab: "r3-animated", syncFlags: ["S5"] });
  st("state.walk", "Actor walk", "incorrectly-synchronised", `${RENDER}:${renderFns.get("walkAnim")!.start}`, `foot phase = now/110 (footfall every ${(Math.PI * 110).toFixed(0)} ms) on a global clock, not step progress; one tile = ${TICK_MS} ms (${(TICK_MS / (Math.PI * 110)).toFixed(2)} footfalls per tile) so strides slide and all actors step in lockstep`, { lab: "r3-animated", syncFlags: ["S5"] });
  st("state.run", "Actor run (ToggleRun)", "missing", "none", "ToggleRunIntent exists in the core; the client has no run flag (0 references in render.ts), walk and run animate identically", { production: "missing" });
  st("state.facing", "Four-way facing", "implemented-in-production", `${AVATAR}:${avatarFns.get("drawAvatar")!.start}`, "up/down/left/right views; left mirrors; lab R3 d/u/l(+mirror) matches", { lab: "r3-animated" });
  st("state.hurt", "Hurt reaction", "generic-insufficient", `${RENDER}:${renderFns.get("hitPop")?.start ?? lineNo(loc(RENDER, /^function hitPop/))}`, "220 ms squash + knockback keyed to the DAMAGE event (combatHits set at event time in loop.ts); lab R3 has a 2-frame hurt animation", { lab: "r3-animated" });
  st("state.death", "Death (actor, monster)", "missing", "none", "monsters vanish into drawRespawning with ring+sparks; the player draws nothing when !alive (render.ts:2045) under a death overlay; lab R3 has a 5-frame death", { lab: "r3-animated", production: "missing" });
  st("state.stun", "Player stunned (thieving)", "missing", "none", "player.stunnedUntil is never read by the client", { production: "missing" });
  st("state.mount", "Mounted travel", "implemented-in-production", `${RENDER}:${renderFns.get("drawMountRig")!.start}`, "rider seated, legs tucked, mount gallop bob", { phase: "CP-10" });
  st("state.respawn", "Resource and creature respawn", "implemented-in-production", `${RENDER}:${renderFns.get("drawRespawning")!.start}`, "returning marker; OBJECT_RESPAWNED sparkle for resources", { phase: "CP-10" });
  return rows;
}

// ------------------------------------------------------------------ G. event coverage and audio coverage (summary data)
function eventCoverage() {
  const ev = parseUnion(lines("src/core/types.ts").slice(lineNo(loc("src/core/types.ts", /^export type WorldEvent =/)) - 1), /^export type WorldEvent =/).length; // members use `type: "X"` not `| "X"`
  const tl = lines("src/core/types.ts");
  const s = lineNo(loc("src/core/types.ts", /^export type WorldEvent =/)) - 1;
  const names: string[] = [];
  for (let i = s; i < tl.length && !/^\/\/ -----/.test(tl[i]!) ; i++) for (const m of tl[i]!.matchAll(/type: "([A-Z_]+)"/g)) names.push(m[1]!);
  const hs = lineNo(loc(LOOP, /private handleEvents\(/)) - 1;
  let he = hs; while (he < loopL.length && !/^  }$/.test(loopL[he]!)) he++;
  const handled = new Set<string>(); for (let i = hs; i < he; i++) { const m = /^\s{8}case "([A-Z_]+)":/.exec(loopL[i]!); if (m) handled.add(m[1]!); }
  void ev;
  return { total: names.length, names, handledInLoop: names.filter((n) => handled.has(n)), unhandledInLoop: names.filter((n) => !handled.has(n)) };
}
function audioCoverage() {
  const sfx = parseUnion(lines("src/client/audio.ts"), /^export type Sfx =/);
  const lifeNoSfx = LIFE_SKILLS.filter((s) => !(s in SKILL_SFX));
  const reducedMotionRefsInCanvas = ["src/client/render.ts", "src/client/loop.ts", "src/client/avatar.ts"].map((f) => lines(f).filter((l) => /reduce-motion|reduceMotion|prefers-reduced-motion|getReduceMotion/.test(l)).length).reduce((a, b) => a + b, 0);
  return { sfxCount: sfx.length, sfx, skillSfxKeys: Object.keys(SKILL_SFX), lifeSkillsWithoutSfx: lifeNoSfx, reducedMotionRefsInCanvasCode: reducedMotionRefsInCanvas };
}

// ------------------------------------------------------------------ H. sync probes (executed against the real core)
function probes(skip: boolean) {
  if (skip) return { skipped: true };
  const mkWorld = (stall: number) => { const clock = new SimClock(11); clock.now = 5000; const state = makeWorld(clock); advance(state, clock, 3000); if (stall) { clock.now += stall; tick(state, simContent, clock.ctx()); } advance(state, clock, 2000); return { clock, state }; };
  const P1: any[] = [];
  for (const stall of [0, 1000, 20000, 300000]) {
    const { clock, state } = mkWorld(stall);
    P1.push({ stallMs: stall, tickNowLagMs: Math.round(clock.now - state.tickNow) });
  }
  // P2: visual strike time (activity.nextActionAt, what playerAction animates toward) vs the wall time the DAMAGE event fires.
  const P2: any[] = [];
  for (const mode of ["intent-start (path [])", "tick-start (walk then engage)"]) for (const stall of [0, 20000]) {
    const { clock, state } = mkWorld(stall);
    
    const mon = simContent.objects.find((o) => o.kind === "monster" && simContent.monsters[o.monster!]?.level === 1 && !simContent.monsters[o.monster!]?.attackRange)!;
    const p = state.player; p.maxHp = 1e6; p.hp = 1e6; p.equipment.mainhand = "sword_1" as any;
    if (mode.startsWith("intent")) { p.pos = { x: mon.x + 1, y: mon.y }; p.prevPos = { ...p.pos }; p.path = []; applyIntent(state, simContent, { type: "INTERACT", objId: mon.id, path: [] } as any, clock.ctx()); }
    else { p.pos = { x: mon.x + 3, y: mon.y }; p.prevPos = { ...p.pos }; p.path = []; applyIntent(state, simContent, { type: "INTERACT", objId: mon.id, path: [{ x: mon.x + 2, y: mon.y }, { x: mon.x + 1, y: mon.y }] } as any, clock.ctx()); }
    const d: number[] = []; let t = 0;
    while (t < 90000 && d.length < 3) {
      const pre = state.player.activity.nextActionAt, k = state.player.activity.kind; clock.now += 16; t += 16;
      const ev = tick(state, simContent, clock.ctx());
      if (k === "combat" && ev.some((e: any) => e.type === "DAMAGE" && e.targetId === mon.id)) d.push(Math.round(clock.now - pre));
    }
    P2.push({ start: mode, stallMs: stall, damageMinusStrikeMs: d });
  }
  // P3: fishing interval re-roll vs frozen activity.actionInterval.
  const { clock, state } = mkWorld(0);
  const spot = simContent.objects.find((o) => o.kind === "fishing_spot")!;
  const p = state.player; p.pos = { x: spot.x, y: spot.y + 1 }; p.prevPos = { ...p.pos }; p.inventory[0] = { item: "rod_1", qty: 1 } as any;
  p.skills.fishing = { ...(p.skills.fishing as any), level: 30, xp: 1e6 };
  applyIntent(state, simContent, { type: "INTERACT", objId: spot.id, path: [] } as any, clock.ctx());
  const at: number[] = []; let t = 0, ai = 0;
  while (t < 120000) { clock.now += 16; t += 16; const ev = tick(state, simContent, clock.ctx()); if (!ai && state.player.activity.kind === "fishing") ai = state.player.activity.actionInterval; if (ev.some((e: any) => e.type === "XP_GAINED")) at.push(t); }
  const iv = at.slice(1).map((x, i) => x - at[i]!);
  const P3 = { actionIntervalFrozenMs: ai, observedCatchIntervalsMs: iv.slice(0, 10), minMs: Math.min(...iv), maxMs: Math.max(...iv), catches: at.length };
  return { skipped: false, seed: 11, P1_tickClockLag: P1, P2_strikeVsDamage: P2, P3_fishingInterval: P3 };
}

// ------------------------------------------------------------------ assemble
function kitDerivationSummary() {
  const dis = weapons.filter((w) => { const d = derivations(w); return new Set([d.core, d.gear, d.swing]).size > 1; });
  return {
    weaponItems: weapons.length, gatheringTools: toolsAll.length, shields: shields.length, ammo: ammo.length,
    familyCounts: Object.fromEntries([...new Set(weapons.map((w) => wepTypeOf(w)))].map((f) => [f, weapons.filter((w) => wepTypeOf(w) === f).length])),
    itemsWithDisagreeingDerivations: dis.length, examples: dis.slice(0, 8).map((w) => ({ id: w.id, ...derivations(w) })),
    noExplicitWepType: weapons.filter((w) => !w.wepType && !w.ranged && !w.magic).length,
  };
}

export function build(opts: { probe: boolean }) {
  const act = buildActivities();
  const rows: Row[] = [...act.rows, ...buildWeapons()];
  const crea = buildCreatures();
  rows.push(...crea.rows, ...buildNpcs(), ...buildCompanions(), ...buildObjects(), ...buildEffects());
  rows.sort((a, b) => (a.kind === b.kind ? (a.id < b.id ? -1 : a.id > b.id ? 1 : 0) : a.kind < b.kind ? -1 : 1));
  const byKind: Record<string, number> = {}, byClass: Record<string, number> = {}, byProd: Record<string, number> = {};
  for (const r of rows) { byKind[r.kind] = (byKind[r.kind] ?? 0) + 1; byClass[r.class] = (byClass[r.class] ?? 0) + 1; byProd[r.production] = (byProd[r.production] ?? 0) + 1; }
  const byPhase: Record<string, number> = {}; for (const r of rows) { const k = r.phase.split(" ")[0]!; byPhase[k] = (byPhase[k] ?? 0) + 1; }
  const bySync: Record<string, number> = {}; for (const r of rows) for (const s of r.syncFlags) bySync[s] = (bySync[s] ?? 0) + 1;
  const skillsCovered = LIFE_SKILLS.map((s) => ({ skill: s, rows: rows.filter((r) => r.kind === "activity" && r.id.startsWith(`act.${s}.`)).length, actions: act.bindings.filter((b) => b.rowId.startsWith(`act.${s}.`)).length }));
  const ev = eventCoverage();
  const summary = {
    generator: "tools/animation-audit.ts", directive: "OWNER_DIRECTIVE_2026-12-18D sections 2, 20", tickMs: TICK_MS, slice: SLICE,
    totals: { rows: rows.length, byKind, byClass, byProduction: byProd, bySyncFlag: bySync, byPhase, sliceRows: rows.filter((r) => r.slice).length },
    lifeSkills: { count: LIFE_SKILLS.length, ids: LIFE_SKILLS, perSkill: skillsCovered, contentActions: K.actions.length, actionsBound: act.bindings.length, unbound: act.unbound },
    weapons: kitDerivationSummary(),
    attackStyles: { families: Object.keys(WEAPON_STYLES).length, options: Object.values(WEAPON_STYLES).reduce((a, o) => a + o.length, 0), consumedByClient: 0 },
    creatures: { monsters: Object.keys(K.monsters).length, bodyClasses: [...new Set(Object.keys(K.monsters).map((m) => bodyClassOf(m, bodySwitch)))].length, unknownBodyMonsters: crea.unknownMonsters, humanoidKitButLungeOnly: crea.lungeOnlyHumanoids, humanoidSwingSet: humanoidSet.size, bosses: Object.values(K.monsters).filter((m: any) => m.boss).length, bossesWithAura: bossAura.size, scaledMonsters: Object.keys(monsterScale).length, labCreatureKinds: Object.values(LAB_CREA) },
    objects: { kinds: OBJ_KINDS.length, placed: K.objects.length, inSlice: K.objects.filter(inSlice).length },
    lab: { frames: { idle: 4, walk: 6, attack: 4, hurt: 2, death: 5 }, frameMs: { idle: 420, walk: 72, attack: 115, hurt: 170, death: 190 }, waterFrames: 4, animatedPropKinds: labAnimated.size, creatureKinds: 2, weaponKinds: ["none", "sword", "bow", "staff", "pickaxe"], source: loc("src/lab/styles/r.ts", /frames: \{ idle: 4/) },
    events: ev, audio: audioCoverage(),
    unclassifiable: [
      "Per-asset art quality, readability and style consistency cannot be judged from code: classification is structural (is there an animation, is it keyed to state), not aesthetic.",
      "Whether a lab R3 frame set matches a production weapon family cannot be inferred beyond the lab WeaponKind union (sword, bow, staff, pickaxe; dagger and spear are role flags L.dagger / L.spear in r-char-look.ts).",
      "Weather/ambient/wildlife are enumerated by function and biome case, not by every particle type inside drawWeather; each biome row is one profile.",
      "Boss telegraph quality (readability of the 2.2 s slam tell on a phone) is outstanding: it needs device testing.",
      "Audio sync was only classified from the call sites (XP_GAINED/DAMAGE/MONSTER_KILLED) and the Sfx union; the sounds themselves were not auditioned.",
      "DUEL (src/client/duelUI.ts, src/core/duelCore.ts) runs its own splat/clock path at DUEL_TICK_MS 600 and is not a matrix row; it is a separate animation consumer to port later.",
      "Object kinds npc and monster are covered by npc_role and creature_class rows; housing furniture (535 pieces / 45 surfaces) is excluded from per-piece rows (CP-10, cosmetic).",
    ],
    probes: probes(!opts.probe),
  };
  return { rows, bindings: act.bindings, summary };
}

// ------------------------------------------------------------------ outputs
function csvCell(v: unknown): string { const s = Array.isArray(v) ? v.join("|") : String(v); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; }
function toCsv(rows: Row[]): string {
  const cols = ["id", "kind", "name", "count", "source", "visual", "production", "lab", "class", "flags", "syncFlags", "family", "phase", "rm", "slice", "sliceCount", "validation", "evidence", "note"] as const;
  return [cols.join(","), ...rows.map((r) => cols.map((c) => csvCell((r as any)[c])).join(","))].join("\n") + "\n";
}

// ------------------------------------------------------------------ self test
function selfTest(): void {
  let fail = 0;
  const check = (name: string, ok: boolean, detail = ""): void => { console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? "  " + detail : ""}`); if (!ok) fail++; };
  const a = build({ probe: false }); const b = build({ probe: false });
  check("determinism: two builds are byte-identical", JSON.stringify(a.rows) === JSON.stringify(b.rows) && JSON.stringify(a.summary) === JSON.stringify(b.summary));
  check("15 life skills enumerated from content", LIFE_SKILLS.length === 15, String(LIFE_SKILLS.length));
  check("every content action is bound to exactly one row or listed as unbound", a.bindings.length + a.summary.lifeSkills.unbound.length === K.actions.length, `${a.bindings.length}+${a.summary.lifeSkills.unbound.length}=${K.actions.length}`);
  const ids = new Set(a.rows.map((r) => r.id));
  check("every binding points at an existing row", a.bindings.every((x) => ids.has(x.rowId)));
  check("every one of the 15 skills has at least one activity row", a.summary.lifeSkills.perSkill.every((s) => s.rows > 0));
  check("row ids are unique", ids.size === a.rows.length);
  check("monster count in matrix equals content", a.rows.filter((r) => r.kind === "creature_class").reduce((s, r) => s + r.count, 0) === Object.keys(K.monsters).length);
  check("every placed object kind exists in the ObjKind union", [...new Set(K.objects.map((o: any) => o.kind))].every((k) => OBJ_KINDS.includes(k as string)));
  check("every lab prop named by KIND_LAB exists in the lab PropKind union", Object.values(KIND_LAB).flat().every((p) => labProps.has(p)));
  check("every NODE_ACTIVITY activity is a real ActivityKind in core types", Object.values(NODE_ACTIVITY).every((k) => new RegExp(`"${k}"`).test(lines("src/core/types.ts").join("\n"))));
  check("TOOL map parsed from playerAction", Object.keys(TOOLS).length >= 4 && !("foraging" in TOOLS), JSON.stringify(TOOLS));
  // negative controls
  const sw = parseBodySwitch(['case "a":', '  return drawFoo(g);', 'case "b":', 'case "c":', '  return H("#1","#2");', 'default:', '  return drawUnknownBody(g);']);
  check("negative: body-switch parser maps a/b/c and leaves a missing id unknown", sw.get("a")?.fn === "drawFoo" && sw.get("b")?.fn === "humanoid" && sw.get("c")?.fn === "humanoid" && bodyClassOf("zzz", sw) === "UNKNOWN");
  const un = parseUnion(['export type T =', '  | "x"', '  | "y";'], /^export type T =/);
  check("negative: union parser returns exactly its members", un.join() === "x,y");
  let threw = false; try { loc(RENDER, /THIS_PATTERN_DOES_NOT_EXIST_xyz/); } catch { threw = true; }
  check("negative: loc() throws when an anchor disappears", threw);
  const mutated = a.bindings.slice(1);
  check("negative: dropping one binding is detected by the completeness check", mutated.length + a.summary.lifeSkills.unbound.length !== K.actions.length);
  const fake = { id: "x", wepType: undefined, tool: undefined, ranged: undefined, magic: undefined, attackStyle: "crush", slot: "mainhand" };
  const d1 = derivations(fake); check("negative: a crush weapon with no wepType is detected as disagreeing (core hammer / gear hammer / swing sword)", new Set([d1.core, d1.gear, d1.swing]).size > 1, JSON.stringify(d1));
  const agree = derivations({ id: "sword_x", wepType: "sword", slot: "mainhand", attackStyle: "slash" }); check("negative: an explicit sword is NOT flagged", new Set([agree.core, agree.gear, agree.swing]).size === 1);
  check("sim: probe harness reproduces a clock lag after a stall (P1)", (() => { const p: any = probes(false); return p.P1_tickClockLag[0].tickNowLagMs < TICK_MS && p.P1_tickClockLag[1].tickNowLagMs < TICK_MS && p.P1_tickClockLag[2].tickNowLagMs > 10000; })());
  check("sim: probe harness reproduces strike-vs-damage offset (P2)", (() => { const p: any = probes(false); return p.P2_strikeVsDamage[3].damageMinusStrikeMs[0] > 10000 && Math.abs(p.P2_strikeVsDamage[2].damageMinusStrikeMs[0]) <= 16; })());
  console.log(fail ? `\n${fail} FAILED` : "\nall self-tests passed");
  process.exit(fail ? 1 : 0);
}

// ------------------------------------------------------------------ main
if (process.argv.includes("--self-test")) selfTest();
else {
  const out = build({ probe: !process.argv.includes("--no-probe") });
  mkdirSync(OUT, { recursive: true });
  writeFileSync(join(OUT, "coverage-matrix.json"), JSON.stringify({ generator: "tools/animation-audit.ts", rows: out.rows, bindings: out.bindings }, null, 1) + "\n");
  writeFileSync(join(OUT, "coverage-matrix.csv"), toCsv(out.rows));
  writeFileSync(join(OUT, "audit-summary.json"), JSON.stringify(out.summary, null, 1) + "\n");
  console.log(`rows ${out.rows.length}; by class ${JSON.stringify(out.summary.totals.byClass)}`);
}
