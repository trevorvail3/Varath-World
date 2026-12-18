---
title: Animation audit and coverage matrix
type: spec
status: draft
created: 2026-12-18
updated: 2026-12-18
---

# 30 - Animation audit and coverage matrix

Scope: directive 2026-12-18D sections 2 and 20. Design and audit only; no production code changed. Every figure below comes from `docs/v2/generated/animation/audit-summary.json` and `coverage-matrix.json`, produced by `tools/animation-audit.ts` (regenerate: `npx tsx tools/animation-audit.ts`; negative controls: `--self-test`). Classification is structural (is there an animation, is it keyed to state), not aesthetic. Evidence tags: verified (read in code or generated from registries), sim (core run in the harness, seed 11), inferred, assumed, outstanding.

## 1. Headline counts (verified)

| Measure | Value |
|---|---|
| Matrix rows | 249 |
| implemented-in-production | 66 |
| implemented-in-lab-R3-only | 5 |
| generic-insufficient | 106 |
| missing | 64 |
| inconsistent | 4 |
| incorrectly-synchronised | 4 |
| Rows inside the CP-2 slice rectangle (x142-217, y152-214) | 81 |
| Production status: implemented / generic / missing | 90 / 98 / 61 |

Rows by kind: activity 43, attack_style 31, boss 16, boss_mechanic 10, character_state 9, companion 1, creature_class 21, effect 31, mount 1, npc_role 5, object_kind 48, spell_kind 8, weapon_family 12, weather 13.

Rows by owning phase: CP-5 90, CP-6 50, CP-10 52, CP-9 8, CP-7 38, CP-8 6, CP-4 5. Every row carries a phase, a validation code and an evidence tag in the JSON.

## 2. Classification definitions

| Class | Meaning |
|---|---|
| implemented-in-production | Production client animates it, keyed to state |
| implemented-in-lab-R3-only | An R3 lab frame set exists; production still draws the legacy art |
| generic-insufficient | Something moves, but one shared motion serves many distinct things |
| missing | No visible animation for a visible action |
| inconsistent | Two code paths disagree about the same thing |
| incorrectly-synchronised | Animation clock can diverge from the authoritative result (section 5) |

Reusable and replace are carried per row as `production`/`lab` fields and the `family` column (an AF-* animation family id, see doc 33).

## 3. Inventory enumerated from registries

| Registry | Count | Source |
|---|---|---|
| Content actions (life and utility) | 355 (353 bound to a row, 2 unbound) | content registry |
| Unbound actions | `reforge_melt_all`, `surv_strip_dusk` | generator |
| Life skills | 15 | generator |
| Weapon items | 63 (sword 11, bow 10, staff 10, dagger 9, hammer 9, spear 7, claymore 7) | items |
| Gathering tools / shields / ammo | 23 / 17 / 7 | items |
| Attack-style families / options | 9 / 31 | `weaponStyles.ts` |
| Monsters / body classes | 85 / 20 (0 unknown) | monsters + `drawMonsterBody` |
| Boss-flagged / boss auras / scaled monsters | 16 / 20 / 38 | monsters, render |
| Object kinds in type union / placed / in slice | 50 / 1709 / 290 | core types, world |
| World events | 39 (0 unhandled in `loop.ts`) | core types |
| Sfx names / skill-SFX keys | 32 / 13 | `audio.ts` |
| Weather biome profiles | 13 | `drawWeather` |
| Mounts / companions | 25 / 30 | content |

Cross-check: weapon and tool counts match `progression-inventory.json` (verified).

## 4. Findings by area

### 4.1 Life and utility activities (43 rows)

| Class | Rows |
|---|---|
| generic-insufficient | 31 |
| missing | 11 |
| incorrectly-synchronised | 1 (fishing) |

| Finding | Evidence |
|---|---|
| `playerAction` TOOL map is {mining: pickaxe, woodcutting: axe, fishing: rod, crafting: "", trapping: ""}; `foraging` is absent so survivalist foraging has no pose | verified, `render.ts:8633` |
| All station crafts (anvil, furnace, fire, sawmill, crafting table, cauldron, workbench) share one "crafting" sway | verified |
| Farming (18 crops), thieving (5 pocket + 4 stall), agility (35 obstacles), bounty (4 guides), construction build (48 hotspots) are instant intents with no pose | verified |
| Eat, cast, special, light-fire have no visible action | verified |
| Skills with no SFX mapping: survivalist, bounty, thieving | verified |

Detail and sequences: doc 32.

### 4.2 Weapons and combat (12 weapon rows, 31 attack-style rows, 8 spell rows)

| Finding | Evidence |
|---|---|
| Attack options consumed by the client: 0 of 31 | verified |
| `actionArmAngle` is one overhead strike for every melee family | verified, `avatar.ts` |
| No combat axe exists in item data (`wep.axe` count 0, class missing) | verified |
| 10 weapons lack an explicit `wepType` | verified |
| `marrow_flail`: core and idle look = hammer, swing pose = sword | verified |
| Spell kinds: attack generic (3), the other 7 kinds missing | verified |
| Lab R3 weapon kinds: none, sword, bow, staff, pickaxe; dagger and spear are role flags only | verified, `r.ts` |

Detail: doc 31.

### 4.3 Creatures (21 class rows, 16 boss rows, 10 mechanic rows)

| Finding | Evidence |
|---|---|
| 20 body classes, all generic-insufficient (one lunge, no hurt, no death) | verified |
| Humanoids with a weapon swing: 20 (`HUMANOID_MONSTERS`, `render.ts:8673`) | verified |
| 27 foes use the humanoid kit but are not in that set, so they lunge like animals (e.g. `barrow_king`, `green_baron`); row `crea.humanoid.lunge-only` is inconsistent | verified |
| Lab R3 creature kinds: hound, golem only (2 of 20) | verified |
| Boss mechanics with a visual: slam, cleave (state-derived). 8 of 10 mechanics have none (heavy, enrage, lifedrain, selfheal, recoil, scaleguard, wardshift, summon) | verified |
| Telegraph comment says urgency ramps (`render.ts:1945`); code pulses at constant `sin(now/90)` | verified |
| Monster death: no animation, goes to `drawRespawning` | verified |

Boss-specific animation waits for the progression framework (rows are tagged CP-6, wait).

### 4.4 Characters, NPCs, mounts

| Finding | Evidence |
|---|---|
| Character states: death missing, run missing, stun missing; hurt and idle generic; walk incorrectly synchronised (S5); facing, mount, respawn implemented | verified |
| `ToggleRunIntent` exists but there is no run pose | verified |
| Player draws nothing when not alive | verified, `render.ts` ~2045 |
| `player.agilityHop` and `player.stunnedUntil` exist in state; client never reads them | verified |
| NPC roles from data: shopkeeper 17, bounty_guide 4, pickpocket_mark 5, routine_walker 12, plain_talker 35; all 5 generic-insufficient (position-themed `drawNpc`) | verified |
| Mount rig implemented (1 row, 25 mounts); companions generic (30) | verified |

### 4.5 World objects (48 rows over 50 kinds)

| Class | Rows |
|---|---|
| implemented-in-production | 40 |
| implemented-in-lab-R3-only | 5 (forage_spot, lamppost, rock, shrine, tree) |
| missing | 3 (anvil, crafting_table, sawmill) |

Lab animated prop kinds: 22, each 2 frames. Trees are static in production `drawTree` (no time input; verified).

### 4.6 Effects, weather, audio

| Finding | Evidence |
|---|---|
| 31 effect rows: 22 implemented, 7 generic (sparks, puffs, ambient life, weather, footsteps, screen shake, lit windows), 2 incorrectly-synchronised (`drawProjectiles`, `drawActivityFeedback`) | verified |
| 13 weather biome rows, all generic-insufficient; windows use wall-clock 5-minute slices, so weather differs per client and reload (S7) | verified |
| Canvas code references to reduced motion: 0 (HUD CSS class only) | verified |
| Audio: 32 Sfx, 13 skill keys; sounds not auditioned | outstanding |

## 5. Sync defects

Flag counts across rows: S1 82, S2 1, S3 2, S4 24, S5 7, S6 42, S7 14. These are candidate defects for the register, not yet registered.

| Code | Defect | Location | Evidence |
|---|---|---|---|
| S1 | Intents use wall time (`ctxAt(performance.now())`), `tick()` advances discrete `tickNow` by 600 per step with a 2x clamp, so after a stall the visual `nextActionAt - now` leads real state | `src/main.ts:383`; `src/core/worldCore.ts:5491`, `TICK_MS` line 76 | sim |
| S2 | Fishing: client animates `actionInterval` frozen at 3020 ms; core re-rolls each catch via `fishCatchInterval` | `render.ts:8633`; `worldCore.ts:231`, `gatherStep` 6299 | sim |
| S3 | Projectile spawns at the DAMAGE event and flies 170 ms (LIFE) after hitsplat, pop and sound; `spawnProjectile` ignores event kind so a poison tick can spawn an arrow | `loop.ts:1299-1302`, `2404`, `2439` | verified |
| S4 | Failed gather rolls, thefts, craft burns emit no event; client cannot show failure | `worldCore.ts:6332`, `attemptTheft` 3844 | verified |
| S5 | Global walk phase `now/110` puts all actors in lockstep, about 1.74 footfalls per 600 ms tile | `render.ts:6872` | verified |
| S6 | Weapon family and attack option never reach the animation | `render.ts:8633` | verified |
| S7 | Weather windows from wall clock | `render.ts:2683` | verified |
| - | Duplicate literal 2400 in `playerAction` instead of `COMBAT.playerMeleeSpeed` (drift risk) | `render.ts:8649` | verified |
| - | Gathering tool replaces wielded weapon and never swaps back (DEF-20) | `worldCore.ts:1697` | verified (existing register) |

### 5.1 Probe results (sim, seed 11, deterministic)

| Probe | Result |
|---|---|
| P1: `tickNow` lag after stall of 0 / 1000 / 20000 / 300000 ms | 200 / 0 / 19000 / 299000 ms (under 600 is normal) |
| P2: DAMAGE time minus visual strike time, intent-start, no stall | 400 ms (intent timer off the tick grid) |
| P2: intent-start, 20 s stall | 19008 ms |
| P2: tick-start (walk then engage), no stall / 20 s stall | 0 / 18800 ms |
| P3: fishing frozen interval vs real catches (14 catches) | 3020 ms vs 1792 to 3600 ms |

An earlier scratch run (not in generator output) showed first gather XP arriving after a 20 s stall at about 20.8 s instead of about 3.4 s (sim, scratch; not reproducible from committed files).

Implication: normal 600 ms play is in sync within one tick; backgrounded tabs and long frames are the failure mode. The R3 attack total of 460 ms equals production `STRIKE_MS` (`render.ts:130`), so no retiming is needed for CP-5.

## 6. R3 lab reuse (verified, `src/lab/styles/r.ts:45`)

| Anim | Frames | ms per frame |
|---|---|---|
| idle | 4 | 420 |
| walk | 6 | 72 |
| attack | 4 | 115 (460 total) |
| hurt | 2 | 170 |
| death | 5 | 190 |
| water | 4 | n/a |

Lab hard-codes 900/1500 ms cooldowns (demo only; do not port). Cache key shape `c|spec|anim|frame|dir`; facings d/u/l with r mirrored.

## 7. Not classifiable automatically

| Item | Why |
|---|---|
| Art quality and style consistency | Structural audit only (outstanding, review) |
| Lab frame set vs production weapon family | Only the `WeaponKind` union is visible |
| Particle types inside `drawWeather` | One row per biome profile |
| Boss telegraph readability on a phone | Needs device test (outstanding) |
| Sound quality and sync | Call sites only |
| Duel UI | Own splat/clock path at 600 ms, separate consumer, not a row |
| Housing furniture (535 pieces / 45 surfaces) | Excluded, CP-10 cosmetic |

## 8. Reproducibility

| Control | Status |
|---|---|
| `--self-test` negative controls (parser misses, dropped binding, missing wepType, sim probes) | executed, passed on last run |
| Determinism (two builds identical) | executed, passed |
| Physical-device acceptance | outstanding; remains required |
