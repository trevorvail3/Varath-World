---
title: Best-in-Slot and Horizontal Progression (V2 Design Bible 11)
type: spec
status: draft
created: 2026-12-18
updated: 2026-12-18
---

# 11. Best-in-slot and horizontal progression

Scope: which gear is actually best, for what, and when. Data: `docs/v2/generated/design/bis-matrix.json` (generator `tools/design-bis.ts`, self-test 5 PASS). All power figures are **sim** (real `worldCore` through `sims/harness`; seeded; NOT human play). Decisions are **proposals**.

## 1. Method (and its limits)

| Item | Setting | Tag |
|---|---|---|
| Stages | wearer level 10, 20, 40, 60, 80, 100; every combat skill = stage level | sim |
| Encounters | 4-6 per stage, from ordinary monsters to bosses (list in the JSON) | sim |
| Offence | immortal target, steady dps, best attack option per weapon per encounter (3 seeds x 20 s) | sim |
| Defence | unkillable wearer, damage taken per second, 3 seeds x 45 s; dodge steps out of armed boss slam/cleave (slam ignores armour, validated) | sim |
| Slot sweeps | other slots held at the highest-defence-sum wearable item | sim |
| Accessibility | an item counts at a stage only if obtainable by then: shop = wield level; craft = max(wield, recipe); quest-only = quest floor (86 for act-2-gated rewards); drops = source monster level minus 15 (assumption `DROP_SLACK`) | assumed |
| Near-best | within 5% (inside sim noise) | sim |
| Composites | real-HP kills, 8 seeds, ordinary food, 20 slots | sim |
| Excluded | Ascendant (mastery) gear except the L100 prestige rows; bounty, thieving, agility, specials, buffs, kiting, travel are unmodelled | verified |

Self-review correction made before this document: `marrow_keep_plate` (act-3 quest reward, requires `act2_complete`, also a 5% Marrow Keeper drop) was first modelled as a free level-0 item and wrongly won armour slots at L10-60. It now has an access level of 86. Negative control added to `tools/design-ladder.ts`.

## 2. Best weapon by stage and style (any source vs ordinary route)

Mean dps over the stage's encounters. "Ord. share" = best ordinary / best any.

| Stage | Style | Best any (route) | dps | Best ordinary | dps | Ord. share |
|---|---|---|---|---|---|---|
| 10 | melee | dagger_1 (shop) | 6.07 | dagger_1 | 6.07 | 1.00 |
| 10 | ranged | shortbow | 4.00 | shortbow | 4.00 | 1.00 |
| 10 | magic | staff_coldpine | 3.26 | staff_coldpine | 3.26 | 1.00 |
| 20 | melee | spear_1 | 9.65 | spear_1 | 9.65 | 1.00 |
| 20 | ranged | longbow | 6.02 | longbow | 6.02 | 1.00 |
| 20 | magic | staff_stonewood | 8.69 | staff_stonewood | 8.69 | 1.00 |
| 40 | melee | spear_4 (craft) | 17.26 | spear_4 | 17.26 | 1.00 |
| 40 | ranged | longbow | 11.90 | longbow | 11.90 | 1.00 |
| 40 | magic | widow_staff (boss) | 15.44 | staff_stonewood | 12.02 | 0.78 |
| 60 | melee | spear_9 (monster drop) | 31.80 | spear_4 | 21.91 | 0.69 |
| 60 | ranged | baron_longbow (boss) | 33.21 | ruewood_shortbow | 25.40 | 0.76 |
| 60 | magic | prophet_staff (boss) | 27.51 | staff_ruewood | 23.87 | 0.87 |
| 80 | melee | spear_9 | 50.57 | spear_6 | 38.92 | 0.77 |
| 80 | ranged | baron_longbow | 24.35 | duskwood_warbow | 21.28 | 0.87 |
| 80 | magic | prophet_staff | 48.45 | staff_deeproot | 46.16 | 0.95 |
| 100 | melee | spear_10 (craft) | 48.15 | spear_10 | 48.15 | 1.00 |
| 100 | ranged | baron_longbow | 38.50 | deeproot_warbow | 36.51 | 0.95 |
| 100 | magic | prophet_staff | 57.26 | staff_deeproot | 54.37 | 0.95 |

Reading:
- The ordinary route is **never below 0.69** of the best (sim), and 1.00 at L10-20, L40 melee/ranged and L100 melee. No stage requires a rare drop for most of the offence.
- The largest drop premium is `spear_9` (a monster drop) at L60: +45% over `spear_4`. It is the one item whose absence a player would feel; it is a 5% rare drop from `ancient_orc` (L65, verified), and no ordinary spear rung exists between `spear_4` (wield 20) and `spear_6` (wield 30) because tier 5 is missing for spears (doc 10). Doc 14 classes it as a specialist or optional upgrade, not a requirement, because `spear_4` still clears every sampled fight.
- Stage figures are not comparable across stages (encounters differ). Across styles at a stage, order shifts: L60 ranged > melee > magic; L80 melee > magic >> ranged; L100 magic > melee > ranged. No style is on top everywhere (sim).
- Ranged and magic each have only 1-2 viable candidates per stage; within-style horizontal choice is thin (section 4).

## 3. Category matrix (the section-11 categories)

Entries are the sim winner or the finding for that category. "n/m" = not meaningfully different from the general pick.

| Category | L10 | L20 | L40 | L60 | L80 | L100 |
|---|---|---|---|---|---|---|
| General melee | dagger_1 | spear_1 | spear_4 | spear_9 | spear_9 | spear_10 |
| Stab specialist | dagger_1 6.07 | dagger_1 7.60 | dagger_9 13.06 | spear_9 24.03 | spear_9 35.63 | spear_10 42.31 |
| Slash specialist | dagger_1 3.78 | spear_1 6.46 | spear_4 10.84 | spear_9 20.89 | spear_9 35.61 | spear_10 28.88 |
| Crush specialist | spear_1 3.53 | spear_1 7.72 | spear_4 12.91 | spear_9 23.08 | spear_9 26.90 | spear_10 27.23 |
| Burst melee | sword_3 | spear_1 | marrow_flail | spear_9 | spear_9 | spear_10 |
| Sustained melee | dagger_1 | spear_1 | spear_4 | spear_9 | spear_9 | spear_10 |
| Ranged general | shortbow | longbow | longbow | baron_longbow | baron_longbow | baron_longbow |
| Magic general / Grace-efficient | staff_coldpine | staff_stonewood | widow_staff | prophet_staff | prophet_staff | prophet_staff |
| Budget (shop only) | dagger_1 | spear_1 | dagger_1 | dagger_1 | dagger_1 | dagger_1 |
| Crafted | dagger_1 | spear_1 | spear_4 | spear_4 | spear_6 | spear_10 |
| Non-ordinary best | none | none | marrow_flail / widow_staff | spear_9 / baron_longbow / prophet_staff | same | wyrm_blade (melee) |

Defensive (armour by incoming damage type; best per slot, sim, dodge on):

| Stage | Incoming | Helmet | Body | Legs | Boots | Offhand | Cape |
|---|---|---|---|---|---|---|---|
| 10 | slash/crush/stab | watchmans_sallet | armor_3 | legs_3 | boot_3 | watchmans_buckler | cape_max |
| 20 | crush | watchmans_sallet | armor_4 | legs_4 | boot_4 | shield_4 | cape_max |
| 20 | ranged / slash (archer, highwayman) | helm_4 / rng_hood_1 | rng_body_1 / mag_robe_1 | rng_legs_1 | mag_boots_2 / boot_4 | shield_4 | hunters_cloak |
| 40 | slash/magic | bounty_helm_g | greymail_plate | legs_4 | rng_boots_3 / boot_4 | ashward_shield / shield_4 | cape_max |
| 60 | crush | ashen_witch_hat | armor_5 | legs_5 | boot_6 | shield_5 | houndhide_cloak |
| 60 | stab / ranged | bone_helm | stoneguard_plate | bone_legs | boot_9 / boot_6 | shield_9 | cape_max / houndhide_cloak |
| 80 | crush / melee | helm_6 | master_body | legs_6 | pale_greaves | shield_6 | houndhide_cloak |
| 80 | ranged (storm_herald) | wyrm_helm | wyrm_body | wyrm_legs | pale_greaves | wyrm_shield | houndhide_cloak |
| 100 | crush | wyrm_helm | wyrm_body | wyrm_legs | pale_greaves | shield_10 | houndhide_cloak |
| 100 | magic (pale_warden, delve_horror) | pale_mask | rng_body_6 | rng_legs_6 | pale_greaves | horror_lantern | houndhide_cloak |
| 100 | slash (dread_ferryman) | pale_mask | master_body | rng_legs_6 | boot_10 | horror_lantern | houndhide_cloak |

Categories with **no data-driven difference** (stated, not invented): enemy-family and encounter-specific weapon picks are the same item in nearly every row (section 4); "Grace-efficient" and "Grace-free" magic are the same staff; "burst vs sustained" differ only at L10 and L40 (`sword_3`, `marrow_flail`). Defensive and Grace categories are where the real variety lies.

Other categories (inferred from structure, not simulated here): **profession** (tool tiers and outfits; DEF-A2 interaction in doc 10), **self-sufficient** (gear all craftable by one player: the standard-ordinary kit), **prestige** (below).

Prestige (L100, Ascendant, six mastery stars; sim, mastery gate not enforced by the sim): ascendant_staff 62.8, ascendant_spear 51.8, ascendant_bow 42.4, ascendant_claymore 31.3, ascendant_maul 26.9 mean dps. Ascendant spear exceeds `spear_10` (48.2) by +7.5%, staff exceeds `prophet_staff` (57.3) by +9.6%: inside the proposed 10% prestige band (doc 14).

## 4. Per-encounter winners (where specialisation actually shows)

| Stage | Encounters where the melee winner differs from the stage general pick |
|---|---|
| 10 | poacher: spear_1 (others dagger_1) |
| 20 | outlaw_archer, quartermaster_brann: spear_1 (others dagger_1) |
| 40 | marauder dagger_9; spine_wraith/outlaw_captain dagger_3; hollow_warden/bog_warden marrow_flail; cult_zealot dagger_1 |
| 60 | deep_golem marrow_flail (crush option vs a heavy-armoured golem); rest spear_9 |
| 80 | drowned_magistrate wyrm_blade; rest spear_9 |
| 100 | gaunt_below dagger_10; rest spear_10 |

Ranged and magic: the same weapon wins every encounter at every stage (sim). Honest conclusion: **weapon choice is effectively vertical**, with specialist spikes only in melee. Horizontal progression in the current content is carried by armour and offhand, not weapons.

## 5. Retention: where earlier gear stays best

Share of encounter wins held by gear obtained at or before an earlier stage (or at half the stage level):

| Stage | Melee | Ranged | Magic | Note |
|---|---|---|---|---|
| 10 | 4/4 | 0/4 | 0/4 | dagger_1/spear_1 (wield 0) win |
| 20 | 5/5 | 0/5 | 0/5 | dagger_1 wins 4/5 vs earlier gear |
| 40 | 1/6 | 6/6 | 0/6 | longbow (wield 20) still best ranged |
| 60 | 1/6 | 0/6 | 0/6 | step to boss/drop weapons |
| 80 | 5/6 | 6/6 | 6/6 | L60 picks still win |
| 100 | 0/6 | 6/6 | 6/6 | spear_10 is the new melee rung; ranged/magic keep boss weapons |

Armour retention: `houndhide_cloak` (monster drop, access 53) is best cape from L60 to L100; `cape_max` (shop) from L10 to L60; `pale_greaves` (boss + world find, access 77) wins boots L80-100; `wyrm_*` wins L80-L100 for ranged/crush; ordinary craft (`master_body` access 68, `helm_6`, `legs_6`) wins L80 and persists to L100 for slash. Stat tags: sim.

## 6. Dominated items (retire-able in the stat sense, not deletable)

Items dominated by a same-slot, equal-or-lower-wield, deterministic-or-equal item at the stage (count of weapons / armour pieces): L10 3 / 22; L20 7 / 32; L40 12 / 47; L60 20 / 77; L80 28 / 119; L100 36 / 149 (sim + stat dominance). Per-stage lists with the dominating id are in `bis-matrix.json` `summary.dominatedByStage`.

Rules for proposals: never delete (ids are save-persisted); dominated items stay as stepping stones; a drop-only item never counts as dominating an ordinary-route item, so the list never implies a rare drop is required. Identity items that are dominated by stats need a **non-stat reason to be worn** (doc 12).

## 7. Composite viability: does a kit actually clear content?

Real-HP kills across 8 seeds, ordinary food. Viable = kills in every seed with deaths <= 25% of seeds. Fights = encounters x styles.

| Stage | BiS any source | Standard ordinary route | Budget shop only |
|---|---|---|---|
| 10 | 9/12 (7/96 death runs) | 12/12 (0) | 12/12 (0) |
| 20 | 15/15 | 15/15 | 15/15 |
| 40 | 18/18 | 18/18 | 18/18 |
| 60 | 16/18 (2/144) | 16/18 (2/144) | 5/6 (1/48) |
| 80 | 17/18 (3/144) | 15/18 (5/144) | 5/6 (3/48) |
| 100 | 12/18 (10/144) | 16/18 (5/144) | 4/6 (10/48) |

Findings:
- The standard ordinary kit is the more reliable one at L10 and L100. "BiS any source" assembled from per-slot winners is **not** a guaranteed best kit: composing winners does not account for interactions (weapon option, food, Grace). That is itself evidence there is no universal BiS (sim; a limit of the method).
- Budget (shop-only) kits clear L10-40 fully and degrade from L60; at L100 4/6 viable with 10/48 death runs. A budget route above L60 needs crafting, as intended.
- Vorlag is only clearable with magic at the sampled levels (doc 13).

## 8. Proposals

| Id | Proposal | Rationale | Alternatives | Gate |
|---|---|---|---|---|
| H-1 | Keep **no universal BiS**: publish the matrix as a balance regression (doc 15), flag any item whose dps exceeds the stage's ordinary best by more than 45%; fill the missing spear tier-5 rung (and tier 7/8) on the ordinary route so `spear_9` is an upgrade, not a necessity | `spear_9` +45% at L60 is the present ceiling and is a rare drop | Allow +60% as for legendary boost cap | data + sim gate |
| H-2 | Create real horizontal choice in ranged and magic **without new skills**: use existing damage-type and Grace trade-offs (autocast vs weapon, quiver cost) as data on 2-3 new weapon rungs per style | one weapon wins everything today | do nothing; or add specials (rejected: bespoke code) | owner + G14 |
| H-3 | Treat armour and offhand as the horizontal axis: keep per-incoming-style winners distinct (e.g. bone/wyrm vs plate) | sim shows 3-6 distinct winners per stage | flatten spreads (rejected: formula change) | none |
| H-4 | Prestige band: Ascendant <= +10% over best ordinary at the same stage | measured +7.5% / +9.6% | +15% | doc 14 |
| H-5 | Re-run this matrix after any ladder change (L-1, L-5, L-6) | catches new dominators | manual review | doc 15 |

## 9. Limits

Sim only; one wearer model; no gold economy; no travel; food is the single stage-appropriate ordinary item; magic uses autocast; Grace usage is recorded but not priced. Human play may find strategies (kiting, swapping) that the sim cannot, so these results are a **floor of understanding, not a verdict**.
