---
title: Boss Ladder and Rewards (V2 Design Bible 13)
type: spec
status: draft
created: 2026-12-18
updated: 2026-12-18
---

# 13. Boss ladder, reward graph and roles

Scope: the 16 flagged bosses plus the 6 Act II site bosses (22 encounters). Data: `docs/v2/generated/design/boss-graph.json` (generator `tools/design-boss.ts`, self-test 6 PASS incl. a cycle-detector negative control). Evidence: **verified** (content), **sim** (real core), **inferred**, **assumed**, **outstanding**. All proposals await owner approval and the G14 gate.

## 1. How viability was measured

Standard ordinary-route kit for the wearer's level, stage-appropriate ordinary food (20 slots), dodge on, 8 seeds, limit 480 s per fight. **Viable** = kills in every seed and deaths <= 25% of seeds. Wearer levels sampled: 10, 20, 40, 60, 80, 100 with melee, ranged and magic, so "min viable level" is an **upper bound to the nearest grid step**, and three styles are shown as melee/ranged/magic. No boss reward is required in any run (the kits contain only ordinary-route gear). Not modelled: bounty, thieving, agility, specials, buffs, kiting, human skill (sim, not human play).

## 2. The ladder (ordered by minimum viable level, then nominal level)

Nominal level is **not** difficulty order: `hollow_prophet` (L62) needs wearer 80 for melee/ranged, `greyback` (L88) and `dread_ferryman` (L98, melee 80) are clearable before `ashen_wyrm` (L90, 100 all styles). Mechanics: S slam, E enrage, H heavy, L lifedrain, Sh selfheal, W wardshift, Sg scaleguard, R recoil, Su summon, C cleave.

| # | Boss | Lvl | HP | Dmg type | Mechanics | Min viable (m/r/g) | Access | Expected gold/kill |
|---|---|---|---|---|---|---|---|---|
| 1 | quartermaster_brann | 23 | 190 | crush | S E | 10/10/10 | flag `brann_comes` (q_ninth_bell) | 2,536 |
| 2 | ashen_widow | 35 | 420 | magic | S Sh | 20/10/20 | flag `aw_widow_revealed` | 4,832 |
| 3 | bog_warden | 42 | 485 | slash | L Sh C | 10/20/10 | open world | 3,162 |
| 4 | hollow_warden | 38 | 265 | slash | S E W | 20/20/20 | open world | 4,135 |
| 5 | spine_warlord | 60 | 440 | crush | S E Su | 60/40/60 | open world | 5,314 |
| 6 | barrow_king (II) | 60 | 280 | melee | none | 40/40/40 | quest chain (q_pale_script) | 3,939 |
| 7 | boneman | 69 | 750 | slash | S Sh | 40/40/40 | flag `boneman_revealed` | 8,349 |
| 8 | pale_gatekeeper (II) | 82 | 280 | melee | none | 40/40/40 | q_undergate | 1,994 |
| 9 | pale_herald (II) | 86 | 320 | ranged | none | 60/60/40 | `undergate_key_1` | 2,354 |
| 10 | green_baron | 58 | 530 | ranged | H Sg E | 60/80/80 | flag `green_baron_revealed` | 9,229 |
| 11 | hollow_prophet | 62 | 615 | magic | H Sh | 80/80/60 | flag `hollow_prophet_revealed` | 8,549 |
| 12 | vault_warden (II) | 70 | 340 | magic | none | 60/60/60 | q_mountains_ledger | 6,285 |
| 13 | marrow_keeper | 72 | 770 | crush | L S W | 60/60/60 | open world | 7,203 |
| 14 | drowned_magistrate (II) | 76 | 400 | magic | none | 60/60/60 | q_drowned_verdict | 7,848 |
| 15 | storm_herald (II) | 80 | 440 | ranged | none | 60/60/60 | q_last_watch | 8,832 |
| 16 | greyback | 88 | 1,500 | slash | S Sg E | 80/80/80 | patrols | 14,119 |
| 17 | dread_ferryman | 98 | 1,055 | slash | L S E | 80/100/100 | open world | 8,807 |
| 18 | ashen_wyrm | 90 | 1,365 | crush | S E R Sg | 100/100/100 | open world | 23,864 |
| 19 | pale_warden | 92 | 650 | magic | H R E | 100/100/100 | `undergate_key_2` | 15,139 |
| 20 | delve_horror | 95 | 1,250 | magic | S E | 100/100/100 | flag `delve_wave_4` | 15,500 |
| 21 | gaunt_below | 110 | 2,000 | crush | S E Sh | 100/100/100 | open world | 24,504 |
| 22 | vorlag | 125 | 2,600 | crush | S E Sg | none/none/100 | open world | 34,024 |

Notes (sim unless stated):
- `vorlag` is **not clearable with melee or ranged at any sampled wearer level, even 100 with the standard kit**; only magic clears it. That is a design finding, not a target: either an intended gear check (then say so in the data) or a magic-only encounter by accident (doc 15 acceptance).
- The Act II site bosses carry no mechanics (verified, data) and are gated by quest, so they are story steps, not repeatable-progress anchors: they drop only gems, bars, a few shards and (for the two key bosses) the Underway keys.
- Entry fights are long for early bosses at their entry level: `bog_warden` takes 338 s of time-to-kill and 11 potions with a wield-0 dagger at wearer level 10 (sim). That is a cost, not a block.

## 3. Boss slam and cleave ignore defence (design question)

Verified (`worldCore.ts:8947`, validation): slam and cleave damage is `maxHit * mult` with **no defence roll**; only a protection blessing (x0.5) and `pale_greaves` (x0.9) reduce it. Armour mitigates ordinary swings only. Consequences: (a) dodging the tell is the main defence; (b) boots with a slam reduction are a rare armour-adjacent stat; (c) the armour ladder matters less on bosses. Proposal B-1 (data-level, no formula change): give 2-3 existing boss items a documented slam-reduction field using the `pale_greaves` pattern, and publish slam damage per boss in the encounter card. Alternative: leave as is and keep armour for ordinary combat only. Owner decision (outstanding).

## 4. Reward dependency graph

Edges (JSON `graph.edges`, 181 edges): story 5, key 2, ladder 2, reward-utility 172. Evidence per edge is tagged in the JSON. The graph is acyclic (self-test).

```mermaid
graph LR
  barrow_king -->|story| vault_warden
  vault_warden -->|story| drowned_magistrate
  drowned_magistrate -->|story| storm_herald
  storm_herald -->|story| pale_gatekeeper
  pale_gatekeeper -->|key| pale_herald
  pale_herald -->|key| pale_warden
  pale_warden -->|story| gaunt_below
  gaunt_below -->|ladder| vorlag
  delve_horror -->|ladder| dread_ferryman
```

Hard dependencies (verified): the Act II chain `q_pale_script -> q_mountains_ledger -> q_drowned_verdict -> q_last_watch -> q_undergate`; keys `undergate_key_1` (gatekeeper, always) opens `gate_under_2` toward the Herald; `undergate_key_2` (herald, always) opens `gate_under_4` toward the Warden. Inferred, soft: `pale_warden -> gaunt_below` (lore: the Hollow Below opened when the pass did), `gaunt_below -> vorlag` ("the last real step before the apex"), `delve_horror -> dread_ferryman` (adjacent levels, no gate).

**Reward-utility edges** mean: a drop of boss A is the best or within 5% for some slot or weapon against boss B at some stage (sim). Strongest sources (distinct boss targets): `green_baron` 13 (`baron_longbow`), `hollow_prophet` 12 (`prophet_staff`), `ashen_wyrm` 10 (`wyrm_*`), `pale_warden` 8 (`pale_greaves`, `pale_mask`), `delve_horror` 6 (`horror_lantern`), `marrow_keeper` 5, `ashen_widow` 4. Most-supplied targets: `spine_warlord`, `hollow_prophet`, `marrow_keeper`, `storm_herald`, `pale_gatekeeper`, `greyback`, `ashen_wyrm`, `pale_warden`, `delve_horror`, `dread_ferryman` (5 sources each).

Reading: **no boss requires another boss's reward** (no hard reward-utility dependency exists, because standard ordinary kits clear every clearable boss). The graph is a "soft web": the Baron and the Prophet are the two hubs; their reward items are optional upgrades for ranged and magic, not gates. That matches the owner rule (no mandatory rare-drop dependence) and should be preserved: any new reward must be added as a soft edge only (B-2).

## 5. Rewards per boss (existing items first)

Role key: **sig** signature gear, **sec** secondary, **comp** component, **pet**, **mount**, **shard**, **key** key/quest, **lore**. Chance shown is per kill.

| Boss | Signature (chance) | Component / other | Pet / mount |
|---|---|---|---|
| quartermaster_brann | watchmans_sallet, watchmans_buckler (3%) | bloodore_arrow (35%, secondary), cut_gem 20% | pet_brann 0.3% |
| ashen_widow | widow_staff, ashen_witch_hat (5%) | hex_cloth 50%, nightshade 40%, duskshade seed 35%, uncut_emerald 12%, marrow_shard 20%, shard 2% | none |
| hollow_warden | blade_of_graves, marrow_flail, ashward_shield, barrow_helm (5%), greymail_plate (4%) | ribstone_bar 40%, bloodore_bar 15%, shard 5% | pet 0.2%, mount_hollowsteed 0.5% |
| bog_warden | bog_ward_helm 5% | ribstone_bar 50%, ashiron_bar 80%, shard 1.5% | pet 0.2% |
| green_baron | greenhood set x4, baron_longbow (4%) | arrow_hearthite 50% (secondary), marrow_shard 50% | pet 0.2% |
| spine_warlord | orun_reaver, coldbone_bow, stoneguard_plate, ironveil_legs (4%), warden_ring 5% | bloodore_bar 40%, shard 4% | pet 0.2% |
| hollow_prophet | prophet set x4 + prophet_staff (4%) | hex_cloth 60%, marrow_shard 50%, shard 4% | pet 0.2% |
| boneman | bone set x4 + bonesaw (4%) | hearthite_bar 25%, marrow_shard 60% | pet 0.2% |
| marrow_keeper | marrow_keep_plate 5%, armor_9, boot_9 (4%) | voidstone_bar 40%, shard 2% | pet 0.2%, mount_deepstrider 0.6% |
| greyback | cloak_greyback 2.5% | hearthite_bar 35%, shard 3% | pet 0.4% |
| ashen_wyrm | wyrm set x5 (3%) | hearthite_bar 50%, shard 5% | pet 0.1% |
| pale_warden | pale_mask, pale_greaves (4%) | marrow_shard 25%, shard 3% | none |
| delve_horror | horror_lantern 4% | hearthite_bar 40%, marrow_shard 30%, shard 4% | none |
| dread_ferryman | ring_8 4% | waterlogged_coin 55%, redrun_pearl 12%, shard 2% | mount_ferryman 0.6% |
| gaunt_below | gaunt_maul 4% | hearthite_bar 50%, marrow_shard 30%, shard 4% | pet 0.2% |
| vorlag | hunger_fang, sealbreaker_bulwark (3%), mantle_of_the_below 2.5% | hearthite_bar 50%, marrow_shard 30%, shard 5% | pet 0.1%, mount_runemarked 0.4% |
| Act II site bosses | storm_herald arrow_ashiron 100% | gems, bars, hex_cloth, marrow_shard 10-15%, keys 100% | none |

Verified gaps in role coverage (data): `pale_warden`, `delve_horror`, `dread_ferryman` (mount only), `ashen_widow` have no pet; **no boss has a cosmetic or lore-collectible role**; milestone kills (10/25/50/100/250) pay XP lamps only (1k/2.5k/5k/10k/25k); the 6 Act II bosses drop no signature item; `marrow_shard` (sell 200, dropped by 12 bosses) and `shard_of_orun` (10,000 g, 13 bosses) have no gear sink beyond sale.

## 6. Reasons to return, proposed (existing items first)

| Id | Proposal | Uses existing | Form | Risk |
|---|---|---|---|---|
| B-2 | Rule: any new boss reward is a **soft edge** (optional upgrade, specialist, cosmetic), never a gate; encode in the graph validator (doc 15) | n/a | check | none |
| B-3 | Give each boss one **signature identity piece** with lore and a silhouette (doc 12), keeping stats within the stage band | existing sets | data | low |
| B-4 | Cosmetic / achievement role: use milestone kills (50/100/250) to unlock a recolour or title instead of only an XP lamp | milestone table | data, 1 field | low |
| B-5 | Deterministic secondary: the existing `marrow_shard` as a **component sink** (e.g. 25 shards buy the boss's signature piece or a reroll) to bound bad luck; see doc 14 for hours and the pity-creep test | `marrow_shard` | data | medium (G14) |
| B-6 | Add signature rewards to the six Act II bosses so the Underway chain pays out | existing items re-homed | data | low |
| B-7 | Slam-reduction field on 2-3 items (section 3) | `pale_greaves` pattern | data | low-medium |
| B-8 | Pets for `pale_warden`, `delve_horror`, `ashen_widow` (art dependent, doc 12 R3) | pet slot | data + art | low |

Alternatives considered: a new boss currency (rejected: currency creep), kill-count unlock gates (rejected: grind), loot tables rebalanced upward (rejected: blind buff).

## 7. Gaps and prioritised proposed changes

| Rank | Gap | Change | Evidence |
|---|---|---|---|
| 1 | `vorlag` is clearable only by magic (sim) | Decide intended gear check or add an ordinary-route answer; add an acceptance row in doc 15 | sim |
| 2 | Nominal level != difficulty order; the ladder is implicit | Publish the min-viable ladder as an encounter-card field | sim |
| 3 | Act II bosses pay no signature reward | B-6 | verified |
| 4 | Slam/cleave ignore armour | B-1 / B-7 | verified |
| 5 | No cosmetic/achievement role; milestones pay XP only | B-4 | verified |
| 6 | Four bosses without pets | B-8 | verified |
| 7 | Shard and marrow_shard have no sink | B-5 | verified |
| 8 | Soft-edge-only rule not enforced anywhere | B-2 | proposal |

Outstanding: owner decisions on 1, 4, 5 and G14 approval; human playtest of every fight (the sim bot dodges perfectly, which no player does).
