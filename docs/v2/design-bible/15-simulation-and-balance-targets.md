---
title: Simulation Plan and Balance Targets (V2 Design Bible 15)
type: spec
status: draft
created: 2026-12-18
updated: 2026-12-18
---

# 15. Simulation plan, balance targets and acceptance criteria

Purpose: measurable targets that must pass **before any broad implementation** (G14). Everything here is a **proposal**; thresholds are the author's, with the current measured value beside each so the owner can see how arbitrary or tight it is. Evidence tags: **verified**, **sim** (real core), **inferred**, **assumed**, **outstanding**.

## 1. What a simulation can and cannot say

| Question | Simulation | Needs human play |
|---|---|---|
| Does gear X change damage dealt or taken (same bot, same seeds) | yes (sim) | no |
| Can a standard kit clear an encounter at a given level | yes, for a bot that dodges slam tells perfectly | whether real players do |
| How long to get a drop | model hours from kill durations + stated overheads | travel, contention, boredom |
| Pacing of the opening hour | `sims/firsthour.ts` (friction, not fun) | whether it is enjoyable |
| Is the loop fun, readable, fair | **no** | **yes** (the owner's stated goal) |
| Bounty, thieving, agility, specials, buffs, kiting | **unmodelled**: their hours return null | yes |
| Economy beyond one stage | partial (`economy.json`, another worker's file) | yes |

The sim bot stands and trades blows, dodges armed slams, eats ordinary food, never mis-clicks and never leaves. **All results are floors of understanding, not verdicts.** No human play data exists.

## 2. Existing assets to extend (no competing engine)

| Asset | What it does today | Proposed extension | Cost |
|---|---|---|---|
| `sims/harness.ts` (`makeWorld`, `SimClock`, `setLevel`) | seeded real-core world, 100 ms tick | none; every design tool imports it | none |
| `sims/ttk.ts` + `baseline.ttk.json` | TTK and death rate for every monster; survivability pass uses `health_elixir` x20 | add `--food ordinary` using `ordinaryFood(level)` (tools/design-lib); keep the old pass as the regression baseline. **Finding:** the default food (50 HP per bite, a Hunt Marks item) makes everything look survivable | small; baseline change needs owner approval |
| `sims/combatMatrix.ts` | best wearable weapon per family at four bands; one armour set for all | replace the single armour set with the per-incoming-style `robust` pick (design-bis) | small |
| `sims/rates.ts` + `baseline.rates.json` | gather/craft throughput | use it to check the 1,000 actions/h assumption behind the skill-pet times (baseline implies 15-20 actions per minute) | none |
| `sims/firsthour.ts`, `ironman.ts`, `mastery.ts`, `styles.ts`, `thieving.ts` | opening pacing, account modes, mastery gates, attack options, thieving checks | reuse as regression gates (self-sufficient, prestige, thieving profiles) | none |
| `tools/progression-*.ts` | inventory, audit, validation | already the data source; `tools/design-lib.ts` reads them | none |
| `tools/design-*.ts` (this bible) | ladder, bis, boss, acquisition, legendary generators with negative controls | become the **balance regression**: rerun after any data change | see section 6 |

## 3. Simulation profiles

Each profile is a level vector plus a kit policy; all use ordinary food and the same seeds.

| Profile | Levels | Kit policy | Output | Existing driver |
|---|---|---|---|---|
| Melee | all combat skills = stage | standard ordinary-route melee kit | clear rate, death rate, dps, hours to kit | `design-bis` composite (melee) |
| Ranged | as above | standard ranged kit (ammo fixed by DEF-A1) | same + arrows used | composite (ranged) |
| Magic | as above | standard magic kit, autocast | same + Grace used | composite (magic) |
| Balanced | combat skills at 70% of stage, other skills at stage | best of all three, swaps by encounter | clear rate with weaker levels | new row in `design-boss` (data only) |
| Dedicated skiller | combat 10, gathering/crafting at stage | budget shop-only kit | hours to a craftable kit; can it survive an ordinary-route encounter | `design-ladder` kit hours + budget composite |
| Self-sufficient | any, ironman mode | craft-only route (no shop, no drops) | hours to each milestone kit; the first stage at which a craft-only kit exists | `sims/ironman.ts` + ordinary-route filter (already `ordinary`) |
| Commerce | gold-earning loops | buy-only kits | hours of income to buy each kit | `economy.json` (other worker); outstanding |

## 4. Targets and acceptance criteria

Current values come from the generated files. "Pass" = the criterion holds today. These are the gates a proposed change (L-1, L-5, L-6, B-x, new content) must not violate.

| Id | Criterion | Current value | Pass today |
|---|---|---|---|
| T-1 | **Ordinary viability**: standard ordinary kit is viable (kills in every seed, deaths <= 25%) in >= 90% of (encounter, style) fights per stage; no encounter except an explicitly designated gear check may be unclearable | 12/12, 15/15, 18/18, 16/18, 15/18, 16/18 at L10-L100 (L80 83%); `vorlag` melee/ranged unclearable | no (L80, vorlag) |
| T-2 | **Death rate** on the ordinary kit <= 25% of seeds | 0%, 0%, 0%, 1.4%, 3.5%, 3.5% | yes |
| T-3 | **No mandatory rare**: ordinary share of the best >= 0.70 per stage and style | min 0.69 (L60 melee: `spear_9` +45%) | borderline (1 cell) |
| T-4 | **No universal BiS**: at every stage at least two different weapons win at least one encounter or one category | melee yes (L10, L40, L60, L80, L100); ranged and magic **no** (one weapon wins everything) | partly |
| T-5 | **Style parity**: each style's best ordinary dps within 0.70-1.30 of the three-style mean | 16 of 18 cells in band; out of band: L10 melee 1.37, L80 ranged 0.60 (cause not diagnosed; encounter sets differ per stage) | partly |
| T-6 | **Ladder step**: ordinary rung ratio <= 1.25x | observed 1.04-1.24x | yes |
| T-7 | **Unlock-time step**: model hours to each next ordinary kit band <= 3x the previous | W40 5.7 h to W50 24.5 h = 4.3x (melee); ranged 7.8 to 34.8 h = 4.5x | no (L-1) |
| T-8 | **Acquisition time**: every non-chase gear target p90 <= 5 h (model) | max 2.6 h at entry (`wyrm_*`), 5.0 h p99 | yes |
| T-9 | **Chase declared**: every item with p90 > 5 h is labelled chase or prestige | pets/mounts and skill pets labelled | yes |
| T-10 | **Retention**: every non-final ordinary rung wins >= 1 category or encounter at a later stage | retention table (doc 11) shows survivals; not yet checked per rung | outstanding |
| T-11 | **Power bands** (doc 14 S-1 to S-3): general <= +25%, specialist <= +50% in niche with a tradeoff, prestige <= +10% | `baron_longbow` +39.8%, `spear_9` +57%, `wyrm_body` -64% damage taken exceed; prestige +7.5% / +9.6% pass | no (review list) |
| T-12 | **Single weapon dominance**: no weapon wins more than 80% of encounter slots across a stage and style, unless it is the only candidate | ranged/magic have 1-2 candidates (fails by construction) | outstanding (needs H-2) |
| T-13 | **Defect fixes**: after DEF-A1, hearthite vs knucklestone arrow dps ratio <= 1.15 (current proposal 1.095) and after DEF-A2 the weapon is mainhand after gather + fight | defects present (verified) | no (until fixed) |
| T-14 | **Hours are labelled**: every hours figure carries `model` or `sim` and its assumptions | yes for all four generated files | yes |
| T-15 | **Determinism**: the same seeds produce the same files | seeds fixed in every tool; a byte-for-byte rerun diff has not been run | outstanding |

Sim noise: "near-best" uses 5% (an assumption validated only by seed-to-seed variation seen during development; **not formally quantified**, outstanding).

## 5. Test design per proposal

| Proposal | Test | Pass condition |
|---|---|---|
| L-1 new ordinary rungs (wield 55-95) | add rows to the registry in-memory; run `design-ladder` + `design-bis` | T-6, T-7, T-1, T-3 hold; no rung dominated at its own stage |
| L-3 ammo fix | patch `equipBonus` in memory (already done in the ladder tool) | T-13 |
| L-4 tool swap | `sims` script: equip, gather x3, fight; repeat full pack and after reload | weapon is mainhand |
| B-5 shard route | `design-acquisition` deterministic option | price in shards x shard rate = p90 kills, T-8 |
| H-2 ranged/magic variants | add 2-3 rungs per style in memory | T-4 and T-12 for ranged/magic |
| Any new boss reward | boss-graph validator | soft edge only (doc 13 B-2); graph acyclic |
| Any new item | bis + acquisition | T-11 |

## 6. Cadence and commands

| Step | Command | Time | Output |
|---|---|---|---|
| 1 | `npx tsx tools/design-ladder.ts` | ~7 s | `equipment-ladder.json` |
| 2 | `npx tsx tools/design-bis.ts` | ~1 m 50 s (4 workers) | `bis-matrix.json` |
| 3 | `npx tsx tools/design-boss.ts` | ~40 s | `boss-graph.json` |
| 4 | `npx tsx tools/design-acquisition.ts` | ~10 s | `acquisition-times.json` (needs 2 and 3) |
| 5 | `npx tsx tools/design-legendary.ts` | ~2 s | `legendary-identity.json` (needs 2 and 4) |

Every tool runs a self-test with negative controls first and exits non-zero on failure (`--self-test` runs it alone). The proposal is to run the five before any content change merges, and to add them to CI only after owner approval (CI change is out of scope here).

## 7. Human play: what to measure and by whom (outstanding)

Owner decision on a tester count; the plan below is a proposal, not a schedule.

| Test | Measures | Sim comparison |
|---|---|---|
| First-hour run, timed | friction, deaths, enjoyment notes | `sims/firsthour.ts` |
| Boss attempt log (5 bosses across the ladder) | attempts to clear, death cause, food used | sim viability |
| Ordinary kit build, unaided | hours to the W30 kit and to the W50 kit | model hours (doc 10) |
| Drop chase observation | kills per drop, time per kill including travel | acquisition hours |
| Style choice survey | which style a new player picks and why | style parity |

Until these exist, hours and viability are model estimates and should be quoted as such.

## 8. Gaps and prioritised proposed changes

| Rank | Gap | Change | Evidence |
|---|---|---|---|
| 1 | T-1 fails at L80 and for `vorlag` | Diagnose the three failed L80 fights; decide gear check vs fix | sim |
| 2 | T-7 unlock-time wall at wield 50 | L-1 ordinary rungs; rerun T-1/T-3/T-6/T-7 | sim |
| 3 | T-4/T-12: ranged and magic offer no choice | H-2 (data rungs per style), test in memory first | sim |
| 4 | T-11: items outside the bands | Review list; owner decides per item | sim |
| 5 | Bounty, thieving, agility, commerce unmodelled | Extend the profiles after the economy file stabilises | outstanding |
| 6 | No human data | Section 7 protocol; owner picks testers | outstanding |
| 7 | Noise threshold unquantified | Run 10 seeds on 3 fights and publish the spread | outstanding |
