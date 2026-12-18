---
title: Acquisition Time and Power Standards (V2 Design Bible 14)
type: spec
status: draft
created: 2026-12-18
updated: 2026-12-18
---

# 14. Acquisition time, rarity classes and power-creep standards

Data: `docs/v2/generated/design/acquisition-times.json` (generator `tools/design-acquisition.ts`, self-test 7 PASS incl. a check that the tool reads the same chance the core rolls). Evidence: **verified** (drop chances, respawn, boost), **sim** (kill durations, real core), **assumed** (loop overheads), **inferred**, **outstanding**. All times are **model estimates in hours, not cumulative XP**, and not human play.

## 1. Assumptions (all labelled in the JSON `meta.assumptions`)

| Assumption | Value | Tag |
|---|---|---|
| Respawn | 9 s (`COMBAT.respawn`) | verified |
| Loot and reposition | 4 s per kill | assumed |
| Trip overhead (bank, restock) | 150 s per trip; <= 150 kills or one 20-food load per trip | assumed |
| Death penalty | 300 s | assumed |
| Kill duration | sim, standard ordinary kit at entry level and at L100, dodge on, ordinary food, 8 seeds | sim |
| Legendary boost | +5% relative per prior clear, cap +60% (reached at the 12th prior clear) | verified |
| Monte Carlo | 20,000 trials per item, seed 20261218 | sim |
| Gather action rate | 1,000 successful actions/h (skill pets only) | assumed (from `sims/baseline.rates.json`) |
| Spawn contention, other players, travel, boss availability on a shared world | none | **outstanding** |

The kill rate is high: 20-200 boss kills per hour (cycle 18-110 s). That is the main reason rare drops arrive quickly in this model, and it is also its biggest uncertainty (travel and contention are not modelled).

## 2. Classification (151 items with a non-trivial source)

Rule (proposed thresholds, in the JSON): an item with a sim win of >= 5% (weapon dps) or >= 8% damage reduction (armour) over the best ordinary item in >= 3 stages and >= 8 wins = **optional upgrade (general)**; fewer = **specialist**; none = **identity-only**; pets and mounts = **chase**; skill pets and outfits = **prestige**.

| Class | Count | Examples | Time band |
|---|---|---|---|
| Mandatory | **0** | no item is needed for any clearable fight (standard ordinary kit clears all but `vorlag` melee/ranged) | n/a |
| Optional upgrade (general) | 2 | `baron_longbow` (+39.8% max, 17 wins), `prophet_staff` (+18.5%, 15 wins) | short |
| Specialist | 16 | `widow_staff` +46% (magic L40), `spear_9` +57%, `marrow_flail` +41%, `wyrm_body`/`wyrm_legs` +64% damage taken reduction, `bone_helm` +42%, `shield_9` +42%, `greymail_plate` +37%, `pale_greaves` +12% | short |
| Chase | 21 | boss and creature pets, 7 mounts | short to long |
| Prestige | 13 | the 13 skill pets | extreme |
| Identity-only | 99 | most boss sets and rings | short |
| Events only (no time model) | 6 | `reckoners_charm`, `pet_superior`, `pale_cuirass/legwraps/treads`, `mantle_underking` | n/a |

Time bands (items): short (<5 h) 113; medium (5-25 h) 18; long (25-100 h) 1 (`pet_ashen_wyrm`); extreme (>100 h) 13 (skill pets); events only 6.

## 3. Time to obtain: expected / median / p90 / p99

Boss and monster drops. Kills = kills of the source; hours at the wearer's entry level and at L100 (expected / p90 / p99). First-ever kills include the legendary boost for legendary tier only.

| Item | Source | Chance | Kills (exp / med / p90 / p99) | Hours at entry (exp / p90 / p99) | Hours at L100 (exp / p90 / p99) | Class |
|---|---|---|---|---|---|---|
| baron_longbow | green_baron | 4% | 25 / 17 / 57 / 113 | 0.2 / 0.6 / 1.1 | 0.2 / 0.4 / 0.7 | optional |
| prophet_staff | hollow_prophet | 4% | 25 / 17 / 57 / 113 | 0.5 / 1.1 / 2.2 | 0.2 / 0.4 / 0.8 | optional |
| widow_staff | ashen_widow | 5% | 20 / 14 / 45 / 90 | 1.0 / 2.3 / 4.6 | 0.1 / 0.3 / 0.5 | specialist |
| watchmans_sallet | quartermaster_brann | 3% | 33 / 23 / 76 / 152 | 1.0 / 2.2 / 4.5 | 0.2 / 0.4 / 0.7 | specialist |
| marrow_flail / ashward_shield | hollow_warden | 5% | 14.5 / 11 / 31 / 58 | 0.3 / 0.6 / 1.1 | 0.1 / 0.2 / 0.3 | specialist |
| greymail_plate | hollow_warden | 4% | 17.7 / 13 / 38 / 73 | 0.4 / 0.8 / 1.4 | 0.1 / 0.2 / 0.4 | specialist |
| stoneguard_plate | spine_warlord | 4% | 17.7 / 13 / 38 / 73 | 0.7 / 1.5 / 2.9 | 0.1 / 0.2 / 0.4 | specialist |
| bone_helm / bone_legs | boneman | 4% | 25 / 17 / 57 / 113 | 0.6 / 1.3 / 2.6 | 0.2 / 0.4 / 0.8 | specialist |
| wyrm_helm / body / legs / blade | ashen_wyrm | 3% | 23 / 17 / 50 / 97 | 1.2 / 2.6 / 5.0 | 1.2 / 2.6 / 5.0 | specialist |
| pale_greaves | pale_warden | 4% | 25 / 17 / 57 / 113 | 0.4 / 1.0 / 1.9 | 0.4 / 1.0 / 1.9 | specialist |
| spear_9 | ancient_orc (monster, L65) | 5% | 20 / 14 / 45 / 90 | 0.1 / 0.3 / 0.5 | n/a | specialist |
| shield_9 | deep_golem | 5% | 20 / 14 / 45 / 90 | 0.1 / 0.3 / 0.7 | n/a | specialist |
| mount_deepstrider | marrow_keeper | 0.6% | 106 / 75 / 242 / 480 | 1.7 / 3.8 / 7.6 | 0.8 / 1.8 / 3.6 | chase |
| mount_runemarked | vorlag | 0.4% | 159 / 111 / 362 / 720 | 2.8 / 6.4 / 12.8 | 2.8 / 6.4 / 12.8 | chase |
| pet_greyback | greyback | 0.4% | 159 / 111 / 362 / 720 | 3.3 / 7.6 / 15 | 2.4 / 5.5 / 10.9 | chase |
| pet_gaunt | gaunt_below | 0.2% | 315 / 219 / 721 / 1,440 | 6.9 / 15.8 / 31.5 | 6.9 / 15.8 / 31.5 | chase |
| pet_vorlag | vorlag | 0.1% | 627 / 436 / 1,441 / 2,879 | 11.1 / 25.6 / 51.1 | 11.1 / 25.6 / 51.1 | chase |
| pet_ashen_wyrm | ashen_wyrm | 0.1% | 627 / 436 / 1,441 / 2,879 | 32.6 / 74.9 / 149.6 | 32.6 / 74.9 / 149.6 | chase (long) |
| skill pets (13) | any successful action | 1/150,000 | 150,000 actions expected | 150 / 345 / 691 | n/a | prestige |

Full boss gear sets (Monte Carlo of every gear drop, ammo excluded): median 13-51 kills, p99 up to 172 (Brann). Examples: green_baron and hollow_prophet and boneman 51 / 150 (median / p99); ashen_wyrm 44 / 129; spine_warlord 33 / 93; brann 41 / 172. Median hours at entry 0.2-2.3 h per set; the slowest is `ashen_wyrm` (2.3 h median, 6.7 h at p99) because the fight is long (19 kills/h).

Comparison with the ordinary route (model hours, doc 10): the ordinary top kit costs 24-35 h of skill training. **Boss gear is faster to get than the ordinary top kit**, so rare items are not the long pole; skills are. Only the wyrm pet (33 h expected, p99 150 h) and the skill pets (150 h expected) approach a rare-grind scale.

## 4. Deterministic alternatives, judged against "avoid pity and currency creep"

| Option | How it works | Pity / currency creep | Verdict |
|---|---|---|---|
| A. Existing `marrow_shard` as a component sink | A boss signature item costs N `marrow_shard` (an item that already exists, sells for 200, has no sink today); N is set to the natural **p90** kills times the boss's shard rate | No new currency; no counter; no per-item state; the shard is an existing drop | **Recommended, for gear only, if the owner wants a bad-luck cap** |
| B. Bad-luck counter per item | After N dry kills the next drop is guaranteed | Pity by definition; needs per-boss save state (migration) | Rejected |
| C. New boss token | One token per kill, spent at a vendor | New currency, inflation, exchange rate | Rejected |
| D. Do nothing | Natural rates stand | none | **Recommended for most items:** p99 < 5 h for every gear item above |
| E. Existing `shard_of_orun` pity (250 kills) | already in the core (`SHARD_PITY`) | existing pity, 10,000 g item; leave as is | Keep as is (verified) |

Price rule for option A (proposal, derived from the Monte Carlo): price = ceil(natural p90 kills x boss shard rate). From the data: `widow_staff` 45 kills x 0.20 = 9 shards; `baron_longbow` 57 x 0.5 = 29; `prophet_staff` 57 x 0.5 = 29; bone pieces 57 x 0.6 = 35. Bosses with no `marrow_shard` in the table (`brann`, `hollow_warden`, `bog_warden`, `spine_warlord`, `marrow_keeper`, `greyback`, `ashen_wyrm`, `dread_ferryman`) would need the shard added to their tables first (data) or stay on natural rates. **Do not offer deterministic routes for pets or mounts:** at a 0.3-0.5 shard rate, a 50-shard price would arrive 3-5x sooner than the natural expectation and would destroy the chase. If pets must have an alternative, price at >= natural p99 (about 2,900 kills for the wyrm) so it only trims the extreme tail. Evidence for these rows: `deterministicShardAlternative` in the JSON (12 bosses; 10 / 25 / 50-shard options with kills and hours).

## 5. Power-creep standards (proposed numeric ceilings)

Anchors, all verified from `PROGRESSION_VALIDATION.md` and the sim: level lever on damage 17.2x (L10 to L100), best standard armour kit reduces damage taken 2.57x (L30), 2.86x (L50), 4.26x (L100); weapon tier 1.07-1.39x; weapon family 2.82x (`spear_10` over `sword_1`); ordinary ladder steps in this repo are 1.04-1.24x per rung (doc 10: spear 36.5 to 60.3 over six rungs).

| Standard | Rule | Basis |
|---|---|---|
| S-1 General band | A new general-purpose item may not exceed **+25%** dps (or -20% damage taken) over the best ordinary item of its stage in the sim | Observed general upgrades reach +40% (`baron_longbow` max, avg lower); +25% is a target for new content, not a nerf |
| S-2 Specialist band | A specialist may reach **+50%** in its niche but must lose **>= 20%** (or be equal-or-worse) outside it, measured in the matrix | Current specialists reach +46% to +64% in-niche; tradeoff outside is not yet proven (doc 15) |
| S-3 Prestige band | Ascendant / skill-pet-class items **<= +10%** over the best ordinary of the same stage | Measured +7.5% (spear) and +9.6% (staff) |
| S-4 Step ratio | Ordinary ladder rungs <= **1.25x** the previous rung per style | Observed 1.04-1.24x |
| S-5 Retention (longevity) | Every non-final rung must win **at least one category in one later stage** (budget, defence by incoming type, profession, or encounter) | Retention table (doc 11): dagger_1 holds L10-L20, longbow L10-L40, houndhide cloak L60-L100 |
| S-6 Relevance | Every boss must hold at least one item that is best-or-within-5% for some slot/encounter at some stage, or a non-stat role (cosmetic, pet, lore) | 13 of 16 bosses drop gear at or below the standard ceiling (BOSS_DROP_NOT_UPGRADE, verified) |
| S-7 No mandatory rare | No ordinary-route progression may require a drop; checked by the ordinary-route composite viability (doc 11) | owner rule |
| S-8 Single lever | One item may not move more than one lever (accuracy, strength, defence, speed) by more than the S-1 band | no blind buffs |
| S-9 Gear vs level | Total gear bonus against the same encounter must stay below the level lever: kit effect <= 4.5x damage taken at L100 (current 4.26x) | verified anchor |
| S-10 Slam/cleave | Boss slam/cleave damage is not reduced by armour (verified); any new slam mitigation is capped at the existing `pale_greaves` x0.9 | doc 13 |

Existing items outside S-1/S-2 are **flagged for review**, not nerfed (doc 15 runs the check; the owner approves any change).

## 6. Endgame permanent-progression principles (proposals)

1. **Horizontal first.** After L100, progress is breadth (alternate styles, defensive sets, cosmetics, profession tiers), not a larger number on the same item.
2. **No new currency.** Reuse existing items (`marrow_shard`, `shard_of_orun`, bars) as sinks.
3. **Deterministic where it is cheap, random where it is a chase.** Gear can have a p90-priced shard route; pets, mounts and cosmetics stay random.
4. **Time budgets.** Any gear target should land in the short band (<5 h) or be explicitly a chase (>5 h); nothing between 25 and 100 h except an explicit long-term pet.
5. **Mastery stays a ceiling, not a gate.** Ascendant gear is prestige (+7-10%) and requires mastery stars; it must never be required for any fight.
6. **Account-visible, no gear score.** Progress is shown through collections and titles, not a score.

## 7. Gaps and prioritised proposed changes

| Rank | Gap | Change | Form | Evidence |
|---|---|---|---|---|
| 1 | Several existing items exceed S-1/S-2 | Add the band check to the balance regression and decide per item (keep, document as specialist, or fix); no blanket nerf | check + owner decision | sim |
| 2 | No bad-luck bound for gear | Optional shard route (option A) with p90 pricing; add `marrow_shard` to missing boss tables | data | sim |
| 3 | Skill pets and outfit rolls are not modelled for time to a full set | Model set multiplier (the JSON notes it) before any outfit change | sim | assumed |
| 4 | Kill rate depends on unmodelled travel and contention | Measure in the first human playtest; revise the hours | playtest | outstanding |
| 5 | Pets for bosses lacking one; cosmetic role | Doc 13 B-4 / B-8 | data + art | verified |
| 6 | Wyrm pet 33 h expected (150 h p99) | Owner decision: keep as long chase or add pity at >= p99 | owner | sim |
