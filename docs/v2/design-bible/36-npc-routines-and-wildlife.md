---
title: "V2 Design Bible 36 - NPC routines, ambient behaviour and wildlife"
type: spec
status: draft
created: 2026-12-18
updated: 2026-12-18
---

# 36 - NPC routines, ambient behaviour and wildlife

Design only. PROPOSALS, not decisions. Evidence tags: verified, sim, inferred, assumed, outstanding, proposal. Facts come from `docs/v2/generated/living-world/npc-routines.json` and `wildlife.json` (`tools/living-world-audit.ts`, `--self-test` 41/41). Directive sections 13 to 14. Related: design-bible 20 to 23 (progression), 30 to 33 (animation). Nothing here changes gameplay, and implementation waits for IVPF G14 or an explicit owner exception.

## 1. What exists (verified)

| Fact | Value | Source |
|---|---|---|
| NPC objects | 72 | registry |
| NPCs with a routine | 12, all generated townfolk (`seat_*_folkN`), 5 posts at phase 0, 0.25, 0.42, 0.72, 0.88 | `towns.ts` `dayFor`, `worldCore.ts` `postOf`, `dayPhase` |
| Routine NPCs that are also shop, quest or bounty NPCs | 0 | `routine_npcs_that_are_also_service` |
| Core wander radius for anything else | 2 tiles | `worldCore.ts` `wanderCreatures` |
| Time beyond wander radius, routine NPCs | 83% of the cycle; posts up to 9 tiles from spawn | `routine_stats` |
| Interaction | authoritative: INTERACT path, `startInteraction`, uses `state.objects[id].pos` | `worldCore.ts` |
| Ambient `critter` objects | 34 (non-blocking, startle) | registry |
| Existing routine tests | `sims/routines.ts` | repo |

Because interaction reads the object's authoritative position, an NPC that wanders is exactly where a player must walk. This is why a routine design must be anchored, not free.

## 2. Anchor classes (derived from content, not hand-maintained)

| Class | Rule | Count | Movement |
|---|---|---|---|
| A0 service | any NPC referenced as shop, quest giver, bounty guide or story-gated | 43 | no routine; stays within core wander radius 2; animation only (work pose, look-around) |
| A1 named | named NPC with no service role | 17 | stroll within 3 tiles of spawn, at most the existing core step |
| A2 folk | generated townfolk with the existing routine | 12 | existing 5-post `dayFor` routine |

Reasons overlap (a NPC can be quest and shop): quest 29, shop 17, bounty guide 4, story-gated 2. Classification is computed by the generator from `registry.quests`, shop stock, bounty tables and the story gate map, so adding a quest automatically moves its giver to A0 (negative control in `--self-test` plants a quest on a folk NPC and requires A0). Settlement spread: Ironvale 21, open country 20, Lodgehold 6, Frostgate 5, Mirehold 5, Emberhearth 5, Deeplight 5, Saltreach 4, camp 1.

## 3. Anchor-window rule and tests

Rule: an A0 NPC is at its authoritative interaction position at every phase of the day. Visual activity (poses, props, looking) is client animation layered on that fixed position. A1 and A2 may move, never A0.

| Test | Pass condition | Self-test control |
|---|---|---|
| A0 reachable at all phases | at each of 2,400 sampled phases (every 175 ms of the 420 s cycle) the NPC position is within wander radius 2 of its anchor and has no routine | A0 with a routine is rejected |
| A1 bounded | stroll at most 3 tiles at any phase | A1 wandering 6 tiles for 30% rejected; within 3 accepted |
| Classification not stale | every NPC referenced by a quest, shop or bounty is A0 | planted quest on a folk NPC reclassifies to A0 |
| Existing routine unchanged | the 12 A2 routines stay byte-identical until a decision says otherwise | diff check |
| Quest steps never require a time of day | no `quests` step has a phase condition | proposal, add to the quest linter |
| Click target stable | the click hit box uses the authoritative position, not the animated pose offset | physical test, outstanding |

## 4. Authoritative interaction positions in core

| Concern | Proposal |
|---|---|
| Position of truth | `state.objects[id].pos` is the only interaction position; routines may only move it through the existing `postOf` path |
| Client pose | animation state (stoke, hammer, read, rest) is a function of (role template, world-clock phase, authoritative position); it never offsets the hit box |
| Animation state | a pure function `npcPose(role, phase, flags)`; no timers, no per-NPC state to sync |
| Server | no new packets; poses derive from the clock the client already has |
| LLM | none; behaviour is table-driven and deterministic |

## 5. Role templates (proposal)

Occupation is inferred from names and first lines (inferred, regex); counts: other villager 17, guard 11, forester and timber 8, fisher and boatman 7, child, elder, crier 6, farmer and herder 5, miner and delver 5, trader and clerk 4, smith 3, scholar and priest 3, herbalist and healer 2, innkeeper and cook 1.

| Role | Dawn | Day | Dusk | Night | Movement |
|---|---|---|---|---|---|
| smith | stoke forge | hammer at anvil | quench and wipe | rest seated | none |
| guard | stand post | patrol loop (6 tiles, A1 only) | stand post | post with lantern | within 6 tiles if not A0 |
| innkeeper, cook | light hearth | wipe counter, stir pot | serve patrons | bank fire, sit | none |
| fisher, boatman | mend net | cast line at pier | haul boat | rest | within 3 tiles of pier |
| farmer, herder | feed animals | tend patch, lean on fence | drive stock in | rest | within 3 tiles |
| forester, timber | sharpen axe | stack or saw | tally ledger | rest | within 3 tiles |
| miner, delver | check lamp | chip ore | stack crates | rest | none |
| scholar, priest | open shutters | read or write | light candle | rest | none |
| herbalist, healer | gather herbs | grind or sort | tend brazier | rest | within 3 tiles |
| trader, clerk | arrange wares | beckon | count coin | lock-up pose, still interactable | none |
| child, elder, crier, villager | existing `dayFor` | existing | existing | indoors north side | existing |

New art need: poses reuse the character rig of CP-5 (design-bible 33); props come from the existing prop atlas. A pose that needs a held item (hammer, net) uses the same tool sprites as life-skill animations (design-bible 32).

## 6. Wildlife

### 6.1 Today (verified)

| Item | Value |
|---|---|
| Critters | 34: sheep 7, crow 7, ox 3, rabbit 3, frog 3, duck 3, butterfly 3, horse 2, deer 2, cat 1 |
| Densest 24x14 window | 5 critters |
| Decorative client-only | bird flock of 5 every 15 s, butterflies (about 1 per 3x3 cell at p 0.16), sea fins and leaping fish, 34 greyoak fireflies |
| Butterfly count by cell rule | up to 26 per 24x14 view, no explicit cap |
| Huntable and combat animals | 11 `hunt_*` actions, 15 trap objects, 18 beast-like monsters |
| Overlap with critters | deer vs `red_deer` (L8 monster); hare vs `hunt_hare` |
| Defect | `cr_heron` ("A Bog Heron") has species crow and is drawn as a crow |

### 6.2 Proposal: two distinct classes

| Class | Rules |
|---|---|
| Authoritative critter (existing kind) | non-blocking, startles, positions are core state; may never be huntable, targetable for combat or quest relevant |
| Decorative fauna (client-only) | not objects, not clickable, no context menu, no collision; deterministic from clock and tile seed; culled beyond viewport plus 2 tiles |
| Distinct art | ambient deer, rabbit, crow use a smaller silhouette and calm palette: no combat tint, no HP bar, no level label. Huntable and combat animals keep monster art and the Watch/Attack menu |

| Cap per view | High | Low | Reduced motion |
|---|---|---|---|
| Decorative total | 24 | 10 | 0 (static perched only) |
| Birds | 7 | n/a | static |
| Butterflies and moths | 9 | n/a | 0 |
| Water life | 4 | n/a | 0 |
| Insects, fireflies, sprites | 16 | n/a | 0 |

Cull: skip in interiors and instances, skip in performance mode, no update beyond viewport plus 2 tiles, 30 Hz beyond 8 tiles.

New species (all decorative except the heron): songbird (farmland, hills, greyoak, city; dawn to day), gull (coast, redrun; day), bat (marrow, any at dusk), moth (city, farmland at lit windows at night), dragonfly (redrun, coast, greyoak near water), heron (heartmoor, redrun; authoritative critter, fixes the crow mismatch). Existing sounds cover songbird, gull, bat.

## 7. Future gameplay integration (directive section 14)

Evaluated opportunities only. None is adopted, none creates mandatory waiting, none is on the slice critical path. Each must be a design-bible 20 to 23 decision first.

| Opportunity | Idea | Risk and guard | Ties to |
|---|---|---|---|
| Time-of-day shop flavour | trader changes pose; stock unchanged | no stock or availability change; service always on | 22 economy |
| Dusk-only gather bonus | cosmetic glow on a herb node at dusk | no yield change; cosmetic only | 20 life skills |
| Weather-aware fishing | heavy rain adds ripples, no catch table change | any odds change is a balance decision with simulation | 20, 15 |
| Optional ambient hunt event | tracks appear in snow; no new loot | no timed spawn; existing hunt actions only | 21 profession equipment |
| Lantern fuel flavour | lantern is visual unless a later decision adds fuel | no resource sink without economy review | 22 |
| Weather achievements | "stand in thunder" style cosmetic titles | no gameplay reward beyond cosmetics | 23, 24 |
| NPC story gossip | line variations by weather or hour | must not gate quest text; pure flavour | 24 lore |
| Lighthouse and signal fires | decorative until night | no combat or safety effect | 23 endgame |

Rules for every item: (1) no content is only available at a time or weather; (2) the player is never made to wait; (3) the existing deterministic simulation is unchanged unless a balance decision with a simulation says otherwise; (4) cosmetic first, mechanical only after owner approval.

## 8. Dependencies and risks

| Item | Note |
|---|---|
| Quest set | A0 membership derives from it; a late quest changes the class count, not the design |
| G-EQ, G-CAP | no dependence for ambient poses; named-gear poses wait for G-EQ |
| Core change | none for the slice; any core hook (interaction position rules) goes through a code review gate |
| Heron mismatch and butterfly cap | listed as defects for the lead, not fixed here |
