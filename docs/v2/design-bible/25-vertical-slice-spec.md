---
title: "V2 Design Bible 25 - Gameplay vertical slice specification (Knuckle Hills + Ironvale)"
type: spec
status: draft
created: 2026-12-18
updated: 2026-12-18
---

# 25 - Gameplay vertical slice specification (Knuckle Hills + Ironvale)

Design only. This is a specification, not an implementation, and no `src/`, `server/` or existing doc is changed. Evidence tags: verified, sim, inferred, assumed, outstanding. Facts come from `docs/v2/generated/design/slice.json` (`tools/design-slice.ts`; `--self-test` 5/5; every existing id resolves, no new id collides). Targets are PROPOSALS. Nothing here authorises implementation: broad implementation waits for the IVPF G14 plan gate or an explicit owner exception. IVPF compliance is not claimed.

## 1. One slice, not two

This is the gameplay layer of the same slice chosen in decision D-006 (Ironvale + Knuckle Hills) and described visually in `VERTICAL_SLICE_VISUAL_SPEC.md`. Same rectangle, same coordinates, same untouched ids. The visual spec converts art; this spec says what a player does and gets. Where they interact (an intro encounter needs a monster sprite), the encounter uses an existing wolf look or an R3-stage reusable creature foundation; no new art is required to test the design.

Rectangle: x 142-217, y 152-214. Spawn (160,163).

## 2. Directive section 20 checklist

| Item | Slice content (real ids) | State |
|---|---|---|
| Starting gear | `hatchet_1` in mainhand, `pickaxe_1` and `rod_1` in the pack, 30 gold, no weapon | verified |
| Gather and craft chain | `mine_knucklestone` -> `smelt_knucklestone` -> `arms_dagger_1` / `arms_sword_1` / `forge_spear_1` / `forge_helm_1` / `forge_boot_1` / `arms_armor_1` (Smithing 8). Wood: `fell_ashwood` -> `wcu_crude` -> `wc_crude_shortbow`. Food: `fish_ashfin` -> `cook_ashfin`. Leather: `craft_tan_hide` -> `cr_rng_body_1` (Crafting 5) | verified |
| Quests | `q_ash_and_knuckle` (main; mining 480 + smithing 400 XP), `q_rooks_wolf` (side; 2 `battle_ration`, vigour 2800, vitality 1200), `q_hammer_and_name` (Smithing 20; `ashforge_hammer`, 2000 smithing XP), `q_forge_apprentice` (Smithing 30; `apprentice_mark_blade`, `mount_ironboar`, 4000 smithing XP, rank 2). 22 quests have a giver inside the rectangle (list in `slice.json`) | verified |
| Introductory encounter | **None exists in the slice today** (verified). Nearest boss, `quartermaster_brann` (L23), stands at (7,12), far north-west behind flag `brann_comes` | gap |
| Named equipment reward | **None exists with stats** (verified): `apprentice_mark_blade`, `ashforge_hammer`, `warden_longbow`, `chronicler_seal` are stat-less quest items with no slot | gap |
| Alternative | Spear or shortbow route to the same milestone | proposal |
| Reason to keep earlier gear | Weakness triangle plus speed roles | proposal, see section 5 |
| Visible long-term goal | Collection log, Ashforge ranks and `cape_ashforge`, `silver_wolf_pelt` | verified present; unsurfaced |

## 3. What the slice contains today (verified)

- NPCs and stations: Aldric (161,163), Rook (149,156), Vorn (189,192), Sera (186,192), charburner (143,214); `furnace_hill` (159,164), `furnace_1` (188,191), `anvil_1` (190,191), `bank_1` (194,192), `fire_1` (203,195), `cauldron_1` (208,195), `workbench_1` (189,195), `crafting_1` (191,195), `sawmill_1` (193,195), `grand_exchange_1` (204,194).
- Resources: 20 `mine_knucklestone` rocks, ash and other trees, fishing at `fish_tarn` (171,177) and `fish_tarn_2` (168,181), forage spots, patches and a trap.
- Armoury stock: dagger_1 26g, sword_1 33g, spear_1 36g, armor_1 46g, sword_4 325g. Food: `ashfin_cooked` 10g.
- Monsters: footpad L4, hill_wolf L5 (stab-weak, slash attacker, 30 hp), cutpurse L7, red_deer L8, bandit L12, town_guard L21, highwayman L22, mountain_lion L26 (stab-weak), and `boneman` L69 at (155,209).
- Mechanic types available as data for a new encounter: lifedrain, slam, wardshift, enrage, summon, selfheal, cleave, recoil, scaleguard, heavy.

### 3.1 Early levelling estimate (sim, assumed 15 actions per minute)

Per action XP includes the skill's `XP_RATE` multiplier. Selected rows from `slice.json`:

| Skill | Action | To L5 | To L10 | To L15 |
|---|---|---|---|---|
| Mining | `mine_knucklestone` (10 x 1.9) | 31 actions, 2.1 min | 88, 5.9 min | see json |
| Smithing | `smelt_knucklestone` (15 x 1.6) | 24, 1.6 min | 70, 4.7 min | see json |
| Forestry | `fell_ashwood` | 13, 0.9 min | 36, 2.4 min | see json |
| Fishing | `fish_ashfin` | 9, 0.6 min | 26, 1.7 min | see json |
| Cooking | `cook_ashfin` | 12, 0.8 min | 35, 2.3 min | see json |

Caveat: these assume uninterrupted actions. The first-hour bot gained only +19 Mining XP in 6 minutes, exactly one ore at 10 x 1.9, versus a modelled 24k XP/hour; that is a bot artefact or an unexplained defect and is outstanding. The numbers above are a model, not a measurement.

## 4. Proposed additions (all PROPOSALS, data rows unless marked)

### 4.1 Introductory encounter: the Old Lame Wolf

| Aspect | Proposal |
|---|---|
| Id | `hill_wolf_elder` (new; collision-checked, no existing id) |
| Where | Same Knuckle Hills area as the hill wolves; final step of `q_rooks_wolf` (a new `kill` step; the quest already has `kill` then `talk`) |
| Level and size | Level 8-10, 90-120 hp (assumed), stab-weak, one telegraphed mechanic from existing types (slam, or enrage below 30% hp) |
| Reward | Always `wolf_fang`; small chance at `silver_wolf_pelt`; a first-kill collection-log entry |
| Why not Brann | He is 150+ tiles away behind a flag; the slice rectangle must hold the first encounter |
| Alternative | Reuse `quartermaster_brann` by moving his spawn; rejected because it edits an existing boss placement |

Engine impact: none expected (mechanic types are data). The monster's id, drop table and stats need a balance sim (`15-simulation-and-balance-targets`).

### 4.2 Named equipment reward: Apprentice Mark Blade

`apprentice_mark_blade` already exists as a stat-less quest prop obtained from `q_forge_apprentice` (Smithing 30, rank 2). Proposal: give it a `slot: mainhand`, `attackStyle: slash`, and stats **within about 10% of the standard ladder piece for its level** (to be set by the balance sim; no number is fixed here), plus a one-line identity (a Brotherhood blade, stamped tang). This is an additive data change to an existing item and keeps the id. It does not add an effect or a formula. Note for `10-equipment-ladder`: the existing ladder has `spear_4` (acc 23, dmg 11, stab) stronger than `sword_4` (acc 14, dmg 6, slash), so a slash blade cannot be balanced against sword_4 alone; the blade's tier target should come from that chapter.

Alternatives: (a) hand out a ranged reward (`warden_longbow` from Rook's line) so the first named reward matches a different style; (b) a Mark helm. Recommend (a) as a second named item later, not in the first pass.

### 4.3 Alternative route

| Route | How |
|---|---|
| Spear | `forge_spear_1` at Smithing 5; `spear_1` acc 5, dmg 2, 1800 ms, two-handed (verified) |
| Bow | `crude_shortbow` at Woodcraft 1 from `unstrung_crude` and 2 `plant_fiber`; arrows via `arr_knucklestone` and `tip_knucklestone` |
| Buy | Armoury `sword_4` at 325g, or `spear_1` 36g |

### 4.4 Reason to retain earlier gear

Verified combat constants: exploiting a weakness multiplies accuracy by 1.5 and damage by 1.4 (`weaknessAcc`, `weaknessDmg`). The elite off-style penalty applies only from level 40 (`ELITE_LEVEL`), so level-5 wolves are "forgiving". Therefore the retain reason needs one of: (1) a stab weapon against stab-weak targets (wolves, lions) at near-equal tier, where the 1.5x and 1.4x bonuses compensate for lower base stats; (2) dagger speed (1,600 ms against 1,800 ms) for chip damage while a slower weapon is for burst; (3) a weapon that is not a loss in the pack for a different region. Whether (1) holds at slice tiers is **outstanding**: a sim must show an earlier stab weapon at least 5% ahead of the named blade against a stab-weak target, otherwise the retain reason falls to (2) or (3). Whether the weakness bonus applies below level 40 is also not confirmed (inferred; check the monster damage path).

### 4.5 Visible long-term goal

Surface what already exists, with no new content: the collection log entry for `silver_wolf_pelt` (rare drop from hill wolves), Ashforge rank progression and the `cape_ashforge` mantle for Allied standing, and a "next unlock" line from GD-2 in `24-guidance-lore-and-ui`. Optional: pin one goal in the First Steps card.

## 5. Gaps and prioritised proposed changes

| Id | Change | Type | Priority | Depends on |
|---|---|---|---|---|
| SL-1 | Gathering must not remove the weapon (option b in `21-profession-equipment`) | engine, small | P0 | tool-defect tests |
| SL-2 | Give the player a first weapon inside the first 10 minutes (a quest step or a gift) | data | P0 | none today: no weapon in the first hour |
| SL-3 | Add the Old Lame Wolf as final step of `q_rooks_wolf` | data | P1 | balance sim |
| SL-4 | Give `apprentice_mark_blade` slot, style and stats | data | P1 | `10-equipment-ladder` tier target |
| SL-5 | Item requirement chips and weakness markers (GD-1, GD-5) | UI | P1 | none |
| SL-6 | Next-unlock line and acquisition source on items (GD-2, GD-3) | UI | P1 | registry inverse index |
| SL-7 | Add Thieving targets and furniture to the skill ladder (GD-10) | UI | P2 | none |
| SL-8 | Starting-gold clean-profile reproduction | verification | P2 | none |
| SL-9 | Intro encounter lore line in witness voice | content | P3 | none |

## 6. Measurable acceptance criteria (PROPOSALS; targets are to be confirmed by the owner)

| # | Criterion | Target | Method |
|---|---|---|---|
| A1 | First quest complete | at most 5 min for a human (bot: 0.4 min, reported) | playtest plus bot |
| A2 | First level-up | at most 3 min | bot plus human |
| A3 | First weapon equipped | at most 10 min (today: none in the first hour) | bot |
| A4 | First crafted upgrade equipped | at most 15 min | bot |
| A5 | Intro encounter first-attempt win rate | 60-95% for a level-matched bot; about 70% for a human | sim plus playtest |
| A6 | Named reward obtained | at most 60 min | bot |
| A7 | Earlier stab weapon at least 5% ahead of the named blade against stab-weak targets, or an alternative reason documented | measured DPS | sim |
| A8 | Interface: UI-1 to UI-11, `test:layout` exit 0, save round-trip without lossy keys | pass | harness |
| A9 | Zero changed existing ids or coordinates | diff script | script |
| A10 | Physical-device and human playtest | outstanding (G8, owner-set count; physical device deferred) | owner |

Bot results prove only that a scripted agent can finish; they are not human evidence.

## 7. Not in the slice

Mass equipment art, boss ladder content outside the intro encounter, mounts beyond the existing pony and iron boar, Grand Exchange changes, DEF-15 fixes, new skills, new regions, prestige systems, tier 7-10 content, Farming balance changes and anything needing a save migration. All are outside this slice by design.

## 8. Dependencies on progression decisions

| Decision needed | From | Blocks |
|---|---|---|
| Tool defect option (b) | `21-profession-equipment` | SL-1 |
| Named blade tier and stats | `10-equipment-ladder` | SL-4, A7 |
| Weakness triangle at low level | `15-simulation-and-balance-targets` | A5, A7 |
| Starting weapon gift | owner decision | SL-2, A3 |

## 9. Place in the roadmap and the IVPF gates

- Specification, this document: allowed now.
- Implementation of SL-1 to SL-9: **not authorised** before G14, unless the owner records an explicit exception; the Phase 1 seam exception does not cover gameplay.
- Visual conversion (Phase 2 per `CONVERSION_PLAN.md`) is separate and equally gated.
- No IVPF compliance is claimed; this spec is evidence for the G14 review package.

## 10. Honest limits

- Every time target is a proposal; no human playtest exists.
- The first-hour bot data is anomalous (see section 3.1).
- The weakness effect below level 40 and the DPS inversion are unverified.
- Balance numbers for the new wolf and the blade are not set here; they come from the simulation chapter.
- Physical devices are untested.
