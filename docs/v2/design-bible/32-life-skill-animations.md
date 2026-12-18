---
title: Life skill animation specification
type: spec
status: draft
created: 2026-12-18
updated: 2026-12-18
---

# 32 - Life skill animation specification

Design only. Counts come from `docs/v2/generated/animation/audit-summary.json` (`lifeSkills`) and `coverage-matrix.json`. Sequences, cues and reuse choices are proposals unless tagged otherwise. Evidence tags: verified, sim, inferred, assumed, outstanding. See doc 30 for the audit and doc 33 for the state machine.

## 1. Current state (verified)

| Item | Value |
|---|---|
| Life and utility skills | 15 |
| Content actions | 355 (353 bound to matrix rows, 2 unbound: `reforge_melt_all`, `surv_strip_dusk`) |
| Activity rows | 43: generic-insufficient 31, missing 11, incorrectly-synchronised 1 |
| Poses today | mining pickaxe, woodcutting axe, fishing rod; crafting and trapping empty; foraging absent (`playerAction`, `render.ts:8633`) |
| All station crafts | One shared "crafting" sway |
| Instant intents with no pose | farming 18 crops, thieving 5 pocket + 4 stall, agility 35 obstacles, bounty 4 guides, construction 48 hotspots |
| Skills without SFX | survivalist, bounty, thieving |
| SFX keys covering the rest | 13 |

## 2. Per-skill coverage and phase

| Skill | Matrix rows | Actions | Production class | Phase |
|---|---|---|---|---|
| mining | 1 | 14 | generic-insufficient | CP-5 |
| smithing | 3 | 93 | generic-insufficient | CP-5 |
| forestry | 1 | 11 | generic-insufficient | CP-5 |
| woodcraft | 7 | 43 | generic-insufficient | CP-5 |
| hunter | 1 | 11 | generic-insufficient | CP-5 |
| fishing | 1 | 14 | incorrectly-synchronised | CP-5 |
| cooking | 5 | 43 | generic-insufficient | CP-5 |
| farming | 1 | 0 (patch intent, 18 crops) | missing | CP-10 |
| survivalist | 3 | 16 | missing (foraging), generic (fire, seeds) | CP-5 |
| herblore | 1 | 17 | generic-insufficient | CP-5 |
| construction | 5 | 20 | missing (build), generic (workbench) | CP-10 |
| crafting | 6 | 71 | generic-insufficient | CP-5 |
| bounty | 1 | 0 (4 guides) | missing | CP-6 |
| thieving | 2 | 0 (9 targets) | missing | CP-5 |
| agility | 1 | 0 (35 obstacles) | missing | CP-5 |

Slice (CP-2) activity rows: fishing spot (2 rows in slice, per-node), forestry tree 46, mining rock 20, smithing anvil and furnace rows. Cooking, farming and the rest follow in CP-5 (directive: not every animation in the first slice).

## 3. Harmony with the existing gather state machine (verified)

| Core fact | Animation consequence |
|---|---|
| Gather loop: `gatherStep` advances `nextActionAt += step` each action | One visible swing cycle per action tick; cycle length from the actual interval, not a constant |
| Success is a hidden roll; no event on failure (`worldCore.ts:6332`) | Failure cue needs a new per-roll outcome event (missing, doc 33). Until then show only success cues (XP_GAINED, ITEM_GAINED) |
| Fishing re-rolls interval each catch (`fishCatchInterval`, `worldCore.ts:231`), range 1792 to 3600 ms in the sim (14 catches) | Fishing animation must read the live `nextActionAt`, not the frozen `actionInterval` of 3020 ms (S2) |
| `OBJECT_DEPLETED` and `OBJECT_RESPAWNED` exist | Resource-state change (depleted rock, stump) driven by those events |
| `HOOKED_FISH`, `FISH_LANDED` exist | Fishing bite and catch beats use real events |
| Events exist for XP, items, level-up, pickup, rare drop, rich find, container opened | Completion cues and particles |
| Stall behaviour: `tickNow` lag after a 20 s stall is 19000 ms (sim) | After a stall, snap to current state; do not replay missed cycles |

Principle: animation phase is derived from (`nextActionAt` - cycle length, `nextActionAt`) in the discrete tick clock; it never adds time to the action.

## 4. Cycle template (proposal)

Every gather and station activity uses the same five-stage template; only poses and cues vary.

| Stage | Trigger | Visual |
|---|---|---|
| Preparation | Start action intent accepted | Face target, equip visual tool overlay, 1 to 2 frames |
| Active loop | Each cycle until `nextActionAt` | 4-frame work loop at 115 ms (R3 timing), contact frame aligned to the cycle midpoint |
| Completion | XP_GAINED or ITEM_GAINED | Resource pop, particles, sound, return to ready pose |
| Failure | Per-roll failure event (missing today) | Short recoil, dull sound, no resource cue |
| Interruption | Movement, new intent, damage, depletion | Cancel to idle or hurt in at most 1 frame; no completion cue |

## 5. Gather skills

| Activity | Rows / count | Active pose | Particles, prop, resource cue | Failure | Interruption notes |
|---|---|---|---|---|---|
| Mining (rock, 14 actions) | 1 / 14 | Overhead pick strike, side-on stance, brace on hit | Chips and dust at contact; ore vein shimmer; rock cracks by hits since start; depleted rock sprite on `OBJECT_DEPLETED` | Recoil, spark with no chips | Depletion mid-swing ends cycle at recovery frame |
| Forestry (tree, 11) | 1 / 11 | Horizontal axe chop at trunk | Chips, leaf flutter on hit, tree shudder; stump on depletion | Axe glances | Same |
| Fishing (spot, 14) | 1 / 14 | Cast, wait with rod bob, hook set, reel | Ripples at the spot, bobber dip on `HOOKED_FISH`, fish arc on `FISH_LANDED` | Line goes slack, no fish | Moving away reels in |
| Hunter (trap, 11) | 1 / 11 | Kneel, set trap, retrieve | Trap sprite state (set, sprung), small puff | Empty trap shake | Interrupt on movement |
| Survivalist foraging (spot, 10) | 1 / 10 | Crouch, pick, pocket (new, no pose today) | Plant sway, leaf particle, spot dims on depletion | Shake of empty bush | Standing up |

## 6. Station crafts

| Skill / station | Rows / count | Active pose (proposal) | Cues | Reuse |
|---|---|---|---|---|
| Smithing: furnace (8) | 1 / 8 | Ladle or tongs at furnace mouth | Fire flare, ember sparks, glow on character | Tongs pose shared with anvil prep |
| Smithing: anvil (85, in 2 rows) | 2 / 85 | Hammer strike on anvil, off-hand holds work | Spark burst, clang SFX per strike, heated item tint | Overhead hammer shell shared with combat hammer (doc 31) |
| Cooking: fire (43, 5 rows) | 5 / 43 | Crouch, stir or turn spit | Steam, sizzle, flame flicker; burn smoke on burnt result | Shares fire stance with survivalist fire |
| Woodcraft: sawmill (43, 7 rows) | 7 / 43 | Two-arm saw stroke, or plane | Sawdust, shaving curl, plank state | Saw anim reused for construction sawmill rows |
| Crafting table (71, 6 rows) | 6 / 71 | Stitch, tap, or polish by group (leather, jewelry, glass, heraldry, robes, ranged armour) | Thread, gem glint, glass heat glow | 3 sub-poses cover 6 groups: stitch, tap, polish |
| Herblore: cauldron (17) | 1 / 17 | Stir cauldron, add reagent | Bubbles, coloured steam by potion | None |
| Construction: workbench (20, 4 rows) | 4 / 20 | Hammer on bench, saw, chisel | Dust, wood chip | Hammer and saw shared |
| Survivalist: fire (4), seeds (2) | 2 / 6 | Fire stance, seed pour | Embers, seed scatter | Fire stance shared |

Station rows currently share one sway (verified); they are 28 of the 43 activity rows (rows with `station` in the id).

## 7. Instant and travel activities

| Activity | Count | Sequence (proposal) |
|---|---|---|
| Farming: plant, tend, harvest | 18 crops | Kneel, dig, plant, water, harvest pull; patch growth from `plantedAt` already consistent with core (verified) |
| Thieving: pickpocket | 5 | Quick reach and withdraw, target glances on a detected theft; success and fail need a theft result event (missing) |
| Thieving: stall | 4 | Distract and grab; same event gap |
| Agility: obstacle | 35 | Hop, climb, vault by obstacle sub-type; use `player.agilityHop` (exists, client ignores it) and a traversal event |
| Bounty: contract | 4 | Hand-in and acceptance gesture at guide, board pin |
| Construction: build hotspot | 48 | Build burst with frame-by-frame prop state, hammer and dust |
| Eat, drink | 1 | Raise item to mouth, 2 frames; no event today |
| Cast, special, light fire | 3 | Spell gesture (doc 31), special flourish, kneel and strike (no event today) |

## 8. Reuse map

| Shared pose | Used by |
|---|---|
| Overhead strike | mining, combat hammer, claymore, tool-as-weapon |
| Horizontal chop | forestry |
| Crouch and pick | foraging, farming harvest, hunter trap |
| Hammer on surface | anvil, workbench, construction build |
| Saw stroke | sawmill, construction sawmill |
| Stir | cauldron, cooking |
| Cast and reel | fishing only |
| Stitch/tap/polish | crafting table (3 sub-poses) |

Proposal: about 10 shared poses cover 15 skills, versus 15 skill-specific implementations. Unique poses: fishing, thieving reach, agility traversal (count is a proposal, not generated).

## 9. Tool display without replacing combat gear

| Question | Answer |
|---|---|
| What happens today | `wieldGatherTool` (`worldCore.ts:1697`) puts the gathering tool in the mainhand and never swaps back. Defect DEF-20 (verified in register) |
| Client behaviour | While acting, `nearTool = action.tool` already draws the tool as a visual overlay (verified, `avatar.ts`); the weapon look excludes `main.tool` (`gearLook.resolveGear`) |
| Proposal | The visual-only tool overlay stays: the client shows the best tool the character has (hand or pack) during the activity, from a read-only lookup. It must not write equipment, change the mainhand slot or alter `playerSpeed` |
| Core fix | DEF-20 recommendation (b): core looks up the best tool in hand or pack without equipping. This is core work outside this task and is not authorised here |
| Test | SEQ: gather, then stop; assert mainhand equals the pre-gather item, and the overlay vanishes within one frame |

## 10. Validation per skill

| Skill group | Test |
|---|---|
| Gather (mining, forestry, fishing, hunter, foraging) | SEQ replay: action started, N cycles, depletion; cycle length equals `nextActionAt` delta; fishing cycle follows the re-rolled interval (S2 regression) |
| Stations (smithing, cooking, woodcraft, crafting, herblore, construction workbench) | GF per pose per facing; SEQ: craft completes on ITEM_GAINED |
| Instant (farming, thieving, agility, bounty, construction build) | SEQ with the new outcome events; fails the build if an event is missing |
| All | A11Y: reduced motion shows a static pose plus the completion cue; PERF: particles under the proposed budget (doc 33) |

## 11. Phase and sequencing

| Order | Work | Phase |
|---|---|---|
| 1 | Mining, forestry, fishing poses and cues (slice) | CP-2 slice, CP-5 full |
| 2 | Smithing and crafting stations (slice: furnace, anvil) | CP-2 slice, CP-5 full |
| 3 | Event additions (per-roll outcome, theft result, traversal, eat) | Core change, separately authorised |
| 4 | Hunter, foraging, cooking, woodcraft, herblore | CP-5 |
| 5 | Thieving, agility, bounty | CP-5, CP-6 |
| 6 | Farming, construction | CP-10 |

Directive section 19 is satisfied only for mining, fishing, forestry, representative crafting and smithing in the slice. Physical-device acceptance remains outstanding for all of them.
