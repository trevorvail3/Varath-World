---
title: Armour and Boss Damage (V2 Design Bible 41)
type: spec
status: draft
created: 2026-12-18
updated: 2026-12-18
---

# 41. Armour and boss damage

Scope: classify every boss attack, verify which ones ignore armour, measure how much armour tier matters against the 16 bosses, and test candidate changes. Design and simulation only: nothing under `src/` or content was changed. Owner direction B (2026-12-18). Evidence tags: **verified** (read from code), **sim** (real core, seeded, never human play), **inferred**, **assumed**, **outstanding**. Data: `docs/v2/generated/design/armour-boss.json`; tool: `tools/design-armour-boss.ts` (self-test 10/10, includes negative controls).

## 1. Headline findings

1. **Slam and cleave ignore armour by design, and they are the bulk of boss damage.** **verified** `resolveSlams` (`src/core/worldCore.ts:8916-8965`) sets damage to `round(maxHit x mult)` with no accuracy roll and no defence roll; only the protection blessing (x0.5) and pale_greaves (x0.9) reduce it. **sim** (NC3 in the self-test): slam amounts are identical with and without armour. Slam share of boss damage when standing still: 50-90% (Ashen Wyrm 50%, Brann 80%, Boneman 90%).
2. **They are intentional and telegraphed.** **verified** `types.ts:1342-1346` documents slam as "the one boss move you dodge by MOVING"; arming at `worldCore.ts:8602-8611` (slam) and `:8615-8630` (cleave); renderer draws red slam tiles or an orange 3-wide cleave swath (`render.ts:1946-1975`) with a 2000-2800 ms windup, and the tell text names the counter ("MOVE" / "FLANK"). Rule: a bypass is acceptable only while those communication elements exist.
3. **Dodging is the dominant defence, armour is secondary.** **sim** Dodged survival 100% for every boss except the cases noted in section 4; undodged survival at L70+ is 0% for almost every set including T10 and quest plate (Marrow Keeper, Greyback, Delve Horror, Dread Ferryman, Gaunt Below, Ashen Wyrm: 0 to 33%).
4. **Armour tier does matter against the ordinary swing, and it is not nothing:** best tier vs no armour, damage rate with dodging on: 0.27x to 0.65x (a 35-73% reduction); best tier vs lowest tier (T1): 0.29x to 0.73x. Undodged the same comparison is 0.70-0.93x because slams are unaffected.
5. **Quest plate vs craftable: the user suspicion is confirmed.** Marrow Keep plate has higher listed defence (52 vs 48 on the body slot) but the real difference is within noise: plate / best-craftable damage rate with dodging on is 0.96-1.00 at L60+ (Spine Warlord 1.00, Marrow Keeper 0.98, Greyback 0.99, Gaunt Below 1.02, Vorlag 1.02, Ashen Wyrm 1.07, Pale Warden 1.09). Sub-1 values at L23-L42 (0.67-0.80) are from comparing a plate body against lower crafted tiers, not plate vs the same tier. **sim**, variance-reduced probe.
6. **No candidate change is recommended on armour or boss damage.** Candidates that restore armour value (partial soak) do so by removing the dodge incentive or by an amount too small to matter; the full result is in section 5.

## 2. Boss attack classification

Classes: **O** ordinary-mitigable (goes through the defence roll, `worldCore.ts:8656-8664`); **P** specialised-preparation (needs a specific item or style, not generic armour); **M** mechanic-driven, clearly communicated (bypasses defence, answered by movement). Sources: `classifyMechanic` in the tool, all rows **verified** by reading the cited lines.

| Boss (level) | Slam / cleave (M) | Heavy (O) | Enrage (O) | Specialised (P) |
|---|---|---|---|---|
| Quartermaster Brann (23) | slam x2.2 / 4, 2800 ms | | x1.35 <34% | |
| Ashen Widow (35) | slam x2 / 4, 2200 ms | | | selfheal 55, poison 5 |
| Hollow Warden (38) | slam x2 / 4, 2400 ms | | x1.5 <30% | wardshift crush/stab |
| Bog Warden (42) | cleave x2.4 / 4, 2300 ms | | | selfheal 50 |
| Green Baron (58) | | x2 / 4 | x1.5 <30% | scaleguard 0.3 |
| Spine Warlord (60) | slam x2.2 / 4, 2000 ms | | x1.6 <25% | summon <50% |
| Hollow Prophet (62) | | x2 / 4 | | selfheal 75 |
| Boneman (69) | slam x2 / 5, 2200 ms | | | selfheal 80 |
| Marrow Keeper (72) | slam x2.5 / 5, 2200 ms | | | wardshift slash/magic/ranged |
| Greyback (88) | slam x2.4 / 5, 2200 ms | | x1.5 <25% | scaleguard 0.35 |
| Ashen Wyrm (90) | slam x2.4 / 4, 2000 ms | | x1.4 <35% | recoil 0.25, scaleguard 0.4 |
| Pale Warden (92) | | x2 / 4 | x1.4 <30% | recoil 0.22 |
| Delve Horror (95) | slam x2.2 / 4, 2000 ms | | x1.4 <30% | |
| Dread Ferryman (98) | slam x2.2 / 4, 2200 ms | | x1.4 <30% | |
| Gaunt Below (110, fought at L100) | slam x2.4 / 4, 2000 ms | | x1.4 <30% | selfheal 90 |
| Vorlag (125, fought at L100) | slam x2.6 / 3, 2200 ms | | x1.5 <33% | scaleguard 0.45 |

Citations: slam/cleave `worldCore.ts:8602-8630`, `:8916-8965`; heavy `:8651-8655` (passes defence at `:8661`); enrage `:8566-8570`, `:8640`; selfheal `:8571-8575`; summon `:8574-8579`; recoil `:8099-8112`; scaleguard and wardshift `types.ts:1347-1358`; poison `:8668-8677`.

### Intentional bypasses and their communication requirement

| Bypass | Intentional? | Required communication (must stay) |
|---|---|---|
| Slam (13 bosses) | yes: it is the movement check | red ground tiles, log tell naming MOVE, windup >= 2000 ms. **sim**: dodge reduces slam hits to zero in every cell |
| Cleave (Bog Warden) | yes | orange swath, log tell naming FLANK, 2300 ms windup |
| Heavy (Green Baron, Hollow Prophet, Pale Warden) | not a bypass: mitigable by armour | **gap**: log tell only, no ground marker. Recommend a non-text cue (weapon flash or telegraph bar) so the x2 hit is anticipated and food or prayer is timed. This is a communication change, not damage |
| Scaleguard / wardshift / recoil / selfheal / summon | preparation checks, not defence bypass | Boss Log hint exists for scaleguard; recoil and selfheal have log tells only. Recommend the Boss Log list them before the fight (**outstanding**: whether the UI surfaces all of them) |
| Poison (Ashen Widow) | bypasses nothing, but armour does not stop it | **assumed** antipoison is the counter; no tell beyond the log |

## 3. Armour tier effect sizes (sim)

Setup: melee standard kit at the boss's level (clamped to L20-L100), armour slots replaced per config, 5 tank seeds x 120 s (unkillable), 6 kill seeds with real HP and 20 ordinary food, 8 min cap. Figures are damage rate ratios (lower is better); "dodge" = bot steps out of armed slams.

| Boss | best/none, dodge | best/none, no dodge | best/T1, dodge | plate/best, dodge | slam share (no dodge) | Survival none to best, no dodge |
|---|---|---|---|---|---|---|
| Brann | 0.65 | 0.90 | 0.72 | 0.67 | 0.80 | 1 to 1 |
| Ashen Widow | 0.57 | 0.82 | 0.61 | 0.96 | 0.74 | 0.00 to 0.33 |
| Hollow Warden | 0.52 | 0.88 | 0.51 | 0.73 | 0.83 | 1 to 1 |
| Bog Warden | 0.50 | 0.89 | 0.52 | 0.80 | 0.90 | 1 to 1 |
| Green Baron | 0.30 | 0.30 | 0.33 | 1.12 | 0 | 0.83 to 1 |
| Spine Warlord | 0.37 | 0.79 | 0.41 | 1.00 | 0.74 | 0.50 to 0.67 |
| Hollow Prophet | 0.40 | 0.40 | 0.39 | 1.05 | 0 | 0.83 to 1 |
| Boneman | 0.31 | 0.71 | 0.35 | 0.94 | 0.90 | 0.33 to 0.17 |
| Marrow Keeper | 0.34 | 0.72 | 0.37 | 0.98 | 0.86 | 0 to 0 |
| Greyback | 0.31 | 0.71 | 0.35 | 0.99 | 0.79 | 0 to 0.33 |
| Ashen Wyrm | 0.38 | 0.77 | 0.42 | 1.07 | 0.50 | 0 to 0 (dodged: 0.83 to 0.67) |
| Pale Warden | 0.50 | 0.50 | 0.50 | 1.09 | 0 | 0.83 to 0.83 |
| Delve Horror | 0.45 | 0.80 | 0.50 | 1.02 | 0.81 | 0 to 0 |
| Dread Ferryman | 0.27 | 0.74 | 0.29 | 0.97 | 0.89 | 0 to 0 |
| Gaunt Below | 0.35 | 0.76 | 0.34 | 1.02 | 0.77 | 0 to 0 |
| Vorlag | 0.39 | 0.82 | 0.43 | 1.02 | 0.84 | 0 to 0 (dodged: 0.17 to 0.83) |

Reading, all **sim**:
- Armour is worth most against heavy-hitting ordinary bosses (Green Baron 0.30x, Hollow Prophet 0.40x), where it is the only defence besides food.
- Vorlag is the one boss where gear tier changes the dodged outcome: dodged survival rises from 0.17 (none) to 0.83 (T9/T10) and 1.00 (plate), because its ordinary and enrage damage is large and its fight is long (ttk about 145-175 s).
- Ashen Wyrm dodged survival is 0.83 with no armour and 0.67 with T10 or plate: that is noise (6 seeds), not an armour penalty; recoil damage to the player is the likely driver (**inferred**, not isolated).
- Boneman dodged-off survival is non-monotonic in tier (T5/T6 0.67, T9/T10 0.17, plate 0): 6 seeds cannot separate these; treat as **outstanding** rather than an armour effect.
- Undodged, survival at L70+ is about 0 for every set. That is the design working as intended (slams must be dodged), not a sign that armour is broken.

### Quest plate vs craftable (sim, plate-def sweep, dodge on, bosses level >= 60)

Plate def swept 52 (actual), 60, 70, 80, 100 against T10; ordinary dps taken from the 250 ms-speed probe, normalised to real speed.

| Plate def | Total armour def (L95 set) | Ordinary dps (Delve Horror) | Ordinary dps (Dread Ferryman) | Ordinary dps (Vorlag) |
|---|---|---|---|---|
| T10 | 103 (L95) / 187 (L98) | 1.80 | 1.03 | 2.21 |
| plate def 52 | 106 / 192 | 1.74 | 1.03 | 2.21 |
| def 60 | 110 / 200 | 1.54 | 0.87 | 1.83 |
| def 70 | 116 / 211 | 1.32 | 0.85 | 1.23 |
| def 80 | 121 / 221 | 1.32 | 0.85 | 1.13 |
| def 100 | 132 / 242 | 1.41 | 0.84 | 1.13 |

Result: plate at def 52 is statistically the same as T10 (within +/-5%). Raising plate def to 60-70 moves ordinary damage about 10-45% depending on boss, with Vorlag the clearest (2.21 to 1.23 at def 70); beyond def 70 returns flatten and noise exceeds the effect. Total effect on survival, dodged: nil for 14 of 16 bosses (already 100%). This supports a **plate tier bonus only if the owner wants the quest reward to feel better than craftable**; it is a reward-feel decision, not a balance repair.

## 4. Candidate changes tested (sim)

Each candidate is a harness-level counterfactual: just before the tick where the real core detonates a slam, hp is refunded by the difference between full and scaled damage. Real code is untouched. Cells: no armour, best tier, quest plate; with a dodge-on control. 192 candidate cells.

| Candidate | Slam damage vs current (T10/plate, no dodge) | Survival effect | Collateral |
|---|---|---|---|
| A. Soak alpha 0.25, K 100 (slam reduced by defence/(defence+K) x 0.25) | -10% to -22% (Delve Horror 9.99 to 9.07 for T10; Vorlag 21.6 to 18.6) | marginal; Marrow Keeper T10 fell to 0.17 vs 1.0 in B (noise level) | none when dodging (slam 0 in the control) |
| B. Soak alpha 0.5, K 100 | -22% to -30% (Delve 9.99 to 7.79; Dread 13.3 to 9.4; Vorlag 21.1 to 15.1) | undodged survival rises at L70-L100 but stays below 1.0 for Vorlag (0.67) and Ashen Wyrm | none when dodging |
| C. Scale slam by the ordinary hit rate (full "partly mitigable") | -64% to -83% (Dread 13.3 to 4.2; Marrow Keeper 6.2 to 2.9; Vorlag 21.1 to 9.0) | undodged survival becomes 0.83-1.00 for nearly every boss, even with no armour on Brann-level bosses | **Removes the dodge incentive**: undodged and dodged results converge. Armour and food replace movement. Telegraph becomes decoration |
| D. Plate tier bonus (def sweep) | see section 3 | nil on survival where dodging | reward feel only |
| E. Tell requirement (heavy gets a non-text cue) | no damage change | not simulable (human reaction) | none |

Control results (all **sim**): with dodge on, A, B, C all leave slam damage at 0 and the ordinary rate unchanged, so none of them harms skilled play; with dodge off, none of them regresses melee/magic/ranged ordinary swings.

Findings on collateral:
- C breaks the stated design ("the one boss move you dodge by MOVING", `types.ts:1342-1346`): at Dread Ferryman it takes no-armour undodged survival from 0.00 to 1.00 (ttk 20.5 s), so armour or movement becomes optional.
- B is the only candidate with a mild armour benefit that keeps dodging worth about 5-10x more than the soak (compare slam 7.8-15.1 undodged vs 0 dodged). It is an option, not a need.
- Because slams are already dodged at ~100% by the bot, A and B change nothing for a player who reads the telegraph; they only soften mistakes. That does not meet the bar of "sim shows intended effect" unless the owner states mistake forgiveness is the intent.

## 5. Recommendations

No blind armour increases and no boss damage cuts. Recommended order:

1. **Keep slam and cleave bypass as is.** Add a regression check (see section 6) so the telegraph, windup >= 2000 ms and the tell text naming the counter cannot be removed from a bypassing mechanic without failing a test. **verified** the current data satisfies it for all 13 slam/cleave bosses.
2. **Add a non-text tell for heavy** (Green Baron, Hollow Prophet, Pale Warden). These are the only bosses whose big hit lacks a ground or bar cue; communication change only.
3. **Optional, owner decision: soak alpha 0.5, K 100 on slam/cleave** as mistake forgiveness (-22% to -30% for T10/plate). Needs an engine change at `resolveSlams` (`worldCore.ts:8947`); do not ship C.
4. **Optional, owner decision: plate def 60-70** if the quest reward should clearly beat craftable T10; expect 10-45% less ordinary damage, no survival change where dodging. Data-only (`equipBonus`), but affects every existing save that wears the plate, so treat as a balance change with a changelog line.
5. **Do not raise any craftable tier.** Evidence: tiers already produce 0.27-0.65x ordinary damage; the gaps at L70+ are slam-driven, not armour-driven.

## 6. Test plan (named cases, not yet in the repo)

| ID | Case | Expected |
|---|---|---|
| B01 | Every boss attack has a classification row | 16/16 bosses covered |
| B02 | Slam damage identical with and without armour | pass (reproduced as NC3) |
| B03 | Every slam/cleave boss has windup >= 2000 ms, tile telegraph, tell naming the counter | 13/13 |
| B04 | Dodge on reduces slam hits to zero | pass (every cell) |
| B05 | Ordinary damage falls monotonically with armour tier at fixed level | pass in self-test |
| B06 | Heavy bosses expose a non-text cue | fails today (communication gap) |
| B07 | Candidate soak is inert when dodging | pass |
| B08 | Determinism: same seed same result | pass |

## 7. Not verified

- **outstanding** Human play: all results use a scripted bot that dodges perfectly or not at all; real players dodge in between.
- **outstanding** Ranged and magic wearers: the sim uses the melee standard kit, so ranged and magic armour sets (and the ordinary-rate effect of defence on magic/ranged styles) were not driven beyond what the counter-<type> config covers.
- **outstanding** Level-100 cap: Gaunt Below (110) and Vorlag (125) were fought at L100.
- **outstanding** Several survival differences (Boneman, Ashen Wyrm, Marrow Keeper candidate cells) are within 6-seed noise; do not read them as effects.
- **outstanding** Food/prayer timing: kill mode uses 20 ordinary food and a simple eat rule; prayer was not driven.
- **assumed** Protection-blessing x0.5 on slam applies equally to all bosses (read from `resolveSlams`, not run per boss).
