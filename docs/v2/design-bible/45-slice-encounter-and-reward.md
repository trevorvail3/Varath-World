---
title: Slice encounter and named reward (Ironvale and Knuckle Hills, D-006)
type: spec
status: draft
created: 2026-12-18
updated: 2026-12-18
---

# 45. Slice encounter and named reward

Scope: owner direction 3. Design and simulation only; no content or `src/` change; no new boss. Generator `tools/design-slice-encounter.ts` (self-test 12/12 PASS including negative controls), output `docs/v2/generated/design/slice-encounter.json` (about 85 s). It replaces the earlier worker's proposal of a NEW `hill_wolf_elder` monster and a NEW `apprentice_mark_blade` stat block with existing candidates.

Evidence tags: verified / sim / model / assumed / outstanding. No player data exists.

## 1. Recommendation

| | Primary | Fallback |
|---|---|---|
| Encounter | `hill_wolf` x5 via quest `q_rooks_wolf` ("The Wolf That Isn't", Rook) | `bandit` camp via `q_sq_courier` |
| Named reward | `apprentice_mark_blade` (existing id, currently stat-less; quest `q_forge_apprentice`, Smithing 30) | `bounty_helm` (existing; 450 Hunt Marks via Rook's hill_wolf bounty line; wield Ward 30) |
| Horizontal choice it creates | a quick slash blade (niche vs slash-weak targets) against the stab-heavy default spear or dagger | +10% damage against the active bounty creature (hardcoded, `worldCore.ts`; verified), a purpose-based choice |
| Data change | additive stats on one existing item id | none |

Why hill_wolf (sim, section 3): the existing quest already narrates the lame old wolf, so the "elder" is carried by the outro; no new monster or animation is needed; the weakness (stab) is real at level 1 and is readable. Why the mark blade: it is named canon content with an existing quest chain and an existing id that currently has no stats, so giving it stats is additive. Why the helm as fallback: zero data change and intrinsically horizontal, but gated at Ward 30 and slower (about 2.5 h model floor).

## 2. Enumeration and scoring (all existing candidates in the slice)

Slice rect x142-217, y152-214, spawn (160,163), margin 25 tiles. 23 candidates: every monster with spawns near the rectangle, plus Quartermaster Brann. Rubric, 0-2 each: exists, canon fit, reachable early, readable mechanic, animation burden (2 = no new animation), horizontal value, first-timer drop reliability. Three weightings (equal, first-hour first, horizontal first); the top three are identical under all of them.

| Rank | Candidate | exists | canon | early | mechanic | anim | horizontal | reliability | Total (equal) |
|---|---|---|---|---|---|---|---|---|---|
| 1 | hill_wolf (L5, q_rooks_wolf) | 2 | 2 | 2 | 1 | 2 | 2 | 2 | 13 |
| 1 | bandit (L12, q_sq_courier: 30 arrow_ashiron + 150 gold) | 2 | 2 | 2 | 1 | 2 | 2 | 2 | 13 |
| 3 | highwayman | 2 | 2 | 1 | 1 | 2 | 2 | 2 | 12 |
| 4 | poacher | 2 | 1 | 2 | 1 | 2 | 2 | 1 | 11 |
| 5 | cutthroat (L32), outlaw_captain (L48) | 2 | 2 | 0 | 1 | 2 | 2 | 2 | 11 |

Bosses score low and are rejected: Brann is flag-gated (`brann_comes`), needs level 45 for `q_ninth_bell`, is about 215 tiles away, and has a telegraph animation burden (entry L25); hollow_warden sits 83 tiles away (entry L50); boneman is flag-gated (`boneman_revealed`, L69). Entry levels are the lowest of a grid (1,3,5,8,10,15,20,25,30,40,50) that wins at least 5 of 6 seeds with at most one death (sim): hill_wolf 1 (both the dagger_1 kit and the ordinary kit), bandit 5 (dagger) or 3 (ordinary kit).

Quest-reward scan (verified): `q_forge_apprentice` gives `apprentice_mark_blade` and `mount_ironboar`; `q_rooks_wolf` gives vigour 2800 XP, vitality 1200 XP, 2 battle_ration; `q_sq_roost` gives `sword_4` but needs kills of cutthroat L32 and outlaw_captain L48; `q_sq_courier` gives 30 arrow_ashiron and 150 gold; `ashforge_hammer` and `warden_longbow` are stat-less or canon-conflicting (the longbow belongs to the Lodge/Maret, not Rook) and are not used.

## 3. Simulation from the real starting state (30 gold)

Start (verified by sim): 30 gold, `hatchet_1` in mainhand, `pickaxe_1` and `rod_1` in the pack, 11 max HP, all skill XP 0.

- Weakness applies below level 40 (sim): dagger_1 vs hill_wolf dps 3.47 with the stab weakness against 1.60 with it removed in memory, ratio 2.17x; sword and hammer ratio 1.0 (negative control); the edit was restored. This resolves doc 25's "weakness below level 40 outstanding" question.
- First-hour weapon matrix, fresh L1, no food, time to kill and HP lost on hill_wolf (8 seeds): dagger 11.5 s and 1.0 HP; spear 10.9 s and 0.5 HP; sword and hatchet 24.1 s; hammer 35.5 s (6 of 8 wins). Dagger beats sword even on a slash-weak footpad (8.5 s against 9.7 s).
- Five-kill wolf hunt with HP carried (fresh L1): hatchet 3 of 8 complete (5 deaths); sword 3 of 8; hammer 1-2 of 8; spear 6-7 of 8; dagger 5 of 8 with no food and 8 of 8 with two `ashfin_cooked`. After the quest XP grants (vigour 13, vitality 8, 18 HP) every weapon finishes about 8 of 8. So the encounter is a weapon-choice gear check at L1, and a dagger_1 costs 26 gold, affordable on the 30 starting gold. The bow row is low confidence (kiting is not modelled).

Reward time (model): bounty_helm 23 hill_wolf bounties (345 kills, 2.0 h of kills) plus Ward 30 (0.5 h) is about 2.5 h; apprentice_mark_blade needs Smithing 30 (0.2 h) and Mining 30 for ribstone (0.44 h): 0.64 h model floor, with a real first session likely 2x to 4x slower (assumed range, no player data).

## 4. The horizontal choice, honestly

At slice tiers, weakness lists are stab-heavy (hill_wolf, red_deer, bandit, cutthroat) and spear_1 is best nearly everywhere, so the family triangle is not truly horizontal here (sim). The apprentice blade is the proposed niche item:

Additive data on the existing id `apprentice_mark_blade` only: slot mainhand, attackStyle slash, wepType sword, speed 1600, acc 14, dmg 6 (the sword_4 accuracy and damage), equipLevel 20, tier 4, category "Weapons" (variant B, "quick blade"). Variant A (+10% on sword_4, simple) loses to spear_4 everywhere (ratio 0.36-0.83) so it is not a choice; variant B (speed 1600) gains 1.28-2.07x over sword_4 and beats spear_4 only against forest_bear (1.11x), with footpad 0.88 and cutpurse 0.89, other targets 0.51-0.87 (sim at wearer L25, vs sword_4, dagger_4, spear_4, hammer_4, claymore_4). So it is a small niche, inside S-2 (the loss outside is far above 20% and the niche gain stays under +50%): a pickup that is correct for slash-weak targets and wrong elsewhere. It is available at Smithing 30, before spear_4's craft (Smithing 34).

Risks and flags: current owners of the stat-less prop gain a real weapon (benign, flag in the changelog); the quick-blade niche is narrow, so treat it as a first-hour flavour and a bridge, not the long-term specialist system (doc 43 section 5 shows why weapon-family niches need a different fix); 2H spear vs 1H plus shield at tier 4 and 6 is dominated by the spear, so the offhand slot adds no choice either (sim).

## 5. Beat structure and acceptance criterion A6

Proposed amendment of the slice acceptance A6 (doc 39 and doc 25 are not edited): two beats, an encounter beat of 15 minutes or less (accept q_rooks_wolf, kill five hill_wolf, hand in; the first dagger or spear choice and the first quest XP) and a named-reward beat of about 2 hours or less (Smithing 30 plus Mining 30 for the blade, or the helm line as an alternate path). Neither beat depends on a rare drop (the blade is quest-given; the helm is mark-purchased).

## 6. Minimal additive data

- `apprentice_mark_blade`: add the stat block above (no id change, no requirement of the quest changes).
- No change to `q_rooks_wolf`, `hill_wolf`, or `bounty_helm`.
- Optional: a one-line quest hint on Rook's bounty line pointing at the helm.

## 7. Not verified

- Human playtest of the wolf hunt; whether players read the weakness marker without the GD-5 UI; combat XP feedback during the five kills is not fed back; walking time between spawns is not modelled; the Bounty skill is unmodelled in every sim. The real-core mining rate at L1 (12 per minute) suggests the model hours are upper bounds.
