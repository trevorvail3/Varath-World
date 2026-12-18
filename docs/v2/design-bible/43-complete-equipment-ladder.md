---
title: Complete ordinary equipment ladder and the wield-50 wall
type: spec
status: draft
created: 2026-12-18
updated: 2026-12-18
---

# 43. Complete ordinary equipment ladder and the wield-50 wall

Scope: owner direction 1. Design and simulation only. Nothing under `src/` or content was changed; every scenario below is an in-memory overlay. Generator: `tools/design-ladder2.ts` (self-test 16/16 including negative controls), output `docs/v2/generated/design/ladder2.json`. Numbers are reproducible: `npx tsx tools/design-ladder2.ts` (about 50 s).

Evidence tags: verified (static content) / sim (real core, seeded) / model (hours arithmetic on audit anchors) / inferred / assumed / outstanding. No player data exists. Hours are upper-bound sequential training estimates with inputs on hand.

Bands used (owner provisional): early 1-30, developing 31-50, mid 51-70, late 71-90, end 91-100. Access level of an item = highest of wield level, craft level, quest floor and (new here) the gathering and smelting levels needed for its recipe inputs.

## 1. Headline

1. The "wield-50 wall" is mislabelled. Wield 50 (Edge/Ward 50) costs about 1.3 h each. The wall is the recipe and bar chain behind the tier-10 hearthite kit (verified, `actions.ts` and recipes): bars need Smithing 95 and Mining 93 although the recipes read Smithing 90-97, so recipe levels 90-94 are effectively inert. Full-chain melee kit time rises from 8.4 h (W30/W40) to 39.5 h at W50, limited by Smithing 97 (21.9 h alone) plus Mining 93 (15.0 h) (model). The earlier 5.7 h to 24.5 h figures reproduce exactly (negative control in self-test) when the chain is ignored; including it makes the wall larger.
2. The same chain gates ranged and magic: W50 ranged 57.4 h, magic 52.0 h full-chain (model), because shop-route armour for them reaches the same hearthite and deeproot gates. Hidden gates found (verified): `staff_deeproot`, `duskwood_warbow`, `herald_cape_deep` need Forestry 90 for `deeproot_log` though the recipes read Woodcraft 75/Crafting 60; `rng_hood_4/body_4/legs_4` need Smithing 95 and Mining 93 though Crafting 65; 14 ordinary items have a hidden gate.
3. The staircase is the right measure, not the W-band table. Kit-power index (mean of normalised best ordinary item over six slots) rises 0.68 at 5.6 h and then jumps to 0.92 at 35.8 h in the baseline: a 6.0x step in unlock time (T-7 allows 3x) (model).
4. Voidstone gear (tier 9, wield 40, power about 97% of hearthite) has no craft recipe, yet its bar is smeltable at Smithing 88 and the ore is minable at 88. So the late band (71-90) has zero ordinary melee weapons, plate helm, legs or boots (7 holes).
5. Recommended resolution is additive-first and ease-only, with no wield-level changes and no id changes (section 4). Smallest set (R2) removes the 71-90 holes and cuts the final-kit time 38.2 h to 31.4 h (melee) and the step into hearthite from 6.0x to 3.85x. The deeper option R4 meets T-7: steps 1.4x then 2.8x then 1.27x, final 28.4 h. R4 deviates further from idle-game canon (voidstone M88) and needs an owner decision.

## 2. Current ladder by band x style x slot (S0, verified count of ordinary items; best in brackets)

Format: early | developing | mid | late | end. "0" is a hole.

| Slot / group | early | developing | mid | late | end |
|---|---|---|---|---|---|
| Weapon stab | 4 spear_3 | 3 spear_4 | 2 spear_6 | 0 | 2 spear_10 |
| Weapon slash | 6 claymore_4 | 1 sword_5 | 2 claymore_6 | 0 | 2 claymore_10 |
| Weapon crush | 2 hammer_3 | 1 hammer_4 | 1 hammer_6 | 0 | 1 hammer_10 |
| Ranged weapon | 3 longbow | 1 greyoak_longbow | 1 ruewood_shortbow | 2 deeproot_warbow | 0 |
| Magic weapon | 3 staff_stonewood | 1 staff_greyoak | 1 staff_ruewood | 1 staff_deeproot | 0 |
| Offhand | 3 | 1 | 2 | 1 | 1 |
| Helmet plate / leather / robe | 5 / 3 / 1 | 1 / 2 / 2 | 1 / 2 / 2 | 0 / 1 / 1 | 1 / 1 / 0 |
| Body plate / leather / robe | 3 / 4 / 2 | 0 / 2 / 1 | 2 / 2 / 2 | 1 / 1 / 1 | 1 / 1 / 0 |
| Legs plate / leather / robe | 4 / 4 / 1 | 1 / 2 / 1 | 1 / 2 / 2 | 0 / 1 / 1 | 1 / 1 / 0 |
| Boots plate / leather / robe | 6 / 2 / 1 | 1 / 3 / 2 | 1 / 2 / 1 | 0 / 1 / 1 | 1 / 0 / 0 |
| Cape | 2 | 0 | 0 | 1 | 20 (skill capes) |
| Ring | 6 | 4 | 1 | 0 | 0 |
| Necklace | 2 | 1 | 1 | 2 | 1 |
| Ammo | 3 | 1 | 1 | 1 | 1 |

S0 holes: 18 (late 7, end 8, developing 2, mid 1). Full list in `ladder2.json` `scenarios.S0.holes.list`.

## 3. Gap tables: what each scenario closes

| Scenario | Change | Holes | Melee final kit | Ranged final | Magic final |
|---|---|---|---|---|---|
| S0 | current content | 18 | 38.2 h | 38.2 h | 38.2 h |
| R1 | additive: craft routes for 9 existing voidstone items | 13 | 38.2 h | 38.2 h | 38.2 h |
| R2 | R1 + ease-only chain re-timing + `legs_9` placeholder | 17 (13 in end band) | 31.4 h | 31.4 h | 31.4 h |
| R3 | R2 + `spear_5`, `hammer_5` placeholders | 17 | 31.4 h | 31.4 h | 31.4 h |
| R2b | R2 + hearthite recipes eased 6 levels | 23 | 24.7 h | 24.7 h | 24.7 h |
| R4 | deeper chain easing | 18 | 29.7 h | 29.7 h | 29.7 h |

(All sim-free, model.) Hole counts rise in the end band for R2b/R4 because easing moves items out of the end band (91-100) and leaves it empty: that is the cost of pulling hearthite forward and is why R2b is not recommended. R1 alone closes the late-band melee and plate holes (voidstone becomes craftable at 78-85) but leaves the 6x step because the bar chain stays at 88/95.

### 3.1 Minimal additive data (concrete)

All additive, no id changes. Existing item ids keep their wield levels.

| Id | Kind | Source | Level req | Stat intent |
|---|---|---|---|---|
| `boot_9`, `helm_9`, `dagger_9`, `sword_9`, `hammer_9`, `spear_9`, `shield_9`, `claymore_9`, `armor_9` | existing items, NEW craft recipe row | Smithing, voidstone bars | Smithing 78, 79, 79, 80, 81, 82, 82, 83, 85 (bars 2-6) | unchanged (existing power about 97% of hearthite) |
| `legs_9` | new placeholder | Smithing, 5 voidstone bars | Smithing 81, wield Ward 40 | about 0.85x `armor_9` defence, following the `armor_10` to `legs_8` ratio |
| `spear_5` | new placeholder (tier 5 missing) | Smithing, 3 spinite bars | Smithing 47, wield Edge 25 | 1.08x `spear_4`, inside S-4 1.25x |
| `hammer_5` | new placeholder (tier 5 missing) | Smithing, 3 spinite bars | Smithing 45, wield Edge 25 | 1.08x `hammer_4` |

R2 chain re-timing (ease-only, existing action ids): `mine_voidstone` 88 to 72, `smelt_voidstone` 88 to 76, `mine_hearthite` 93 to 88, `smelt_hearthite` 95 to 90. Hearthite recipes stay 90-97 so the endgame band stays endgame and the 90-97 spread becomes effective. R4: voidstone chain 66/70, recipes 69-76, hearthite chain 86/89.

### 3.2 Residual holes not simulated (placeholders only, inferred)

Still empty after R3: end-band ranged and magic weapons (top ordinary is `deeproot_warbow`/`staff_deeproot` at access 90), leather and robe armour end band (top is rng_*_6 / mag_*_6; rng_*_4 pulled to access 95 only via the hearthite chain), end-band ring, mid and developing capes, developing plate body (armor_4 then armor_6). Proposed placeholder slots for the owner to accept or reject (not simulated; stat intent only, power at most 1.10x of the previous rung, S-4):

| Gap | Placeholder name | Source | Level req | Stat intent |
|---|---|---|---|---|
| ranged weapon end | Hearthite Warbow | Woodcraft recipe with hearthite bar | Woodcraft 93, Draw 50 | 1.10x `deeproot_warbow`, quick-variant tuned (section 5) |
| magic weapon end | Hearthite Focus staff | Woodcraft recipe with hearthite bar | Woodcraft 93, Faith/Ward per existing staffs | 1.10x `staff_deeproot` |
| leather/robe end set | Hearthite-studded leather, Voidthread robe | Crafting | Crafting 90-96 | 1.10x of tier 6 sets |
| plate body developing | Spinite Cuirass | Smithing | Smithing 45, Ward 25 | 1.08x `armor_4` |
| ring mid/late | Gem-set ring tiers | Crafting | Crafting 60-85 | bonus rings only; flag low priority |
| cape developing/mid | Guild cape tiers | skill diary | tied to diaries | cosmetic or small utility |

## 4. Wall-resolution options with effect sizes (sim: model hours; kit staircase)

Time-to-unlock (melee, full chain, model hours):

| Milestone | S0 | R1 | R2 | R2b | R4 |
|---|---|---|---|---|---|
| W30 kit | 8.4 | 8.4 | 8.4 | 8.4 | 8.4 |
| W40 kit | 8.4 | 25.3 | 16.6 | 16.6 | 10.0 |
| W50 kit (hearthite) | 39.5 | 39.5 | 35.9 | 28.6 | 35.0 |

Why W40 rises in R1/R2: the best ordinary item under wield 40 becomes voidstone, which becomes craftable; the W-table now shows a better kit at the same wield. This is intended, but the table hides it. The staircase below is the honest metric.

Kit staircase milestones (hours to reach 40%, 55%, 70%, 85%, 95% and 100% of the final kit index; melee):

| Scenario | 40% | 55% | 70% | 85% | 95% | 100% | step ratios (T-7 limit 3x) |
|---|---|---|---|---|---|---|---|
| S0 | 0.24 | 1.5 | 5.9 | 35.8 | 37.0 | 37.0 | 3.9, 6.0, 1.03, 1.0 |
| R2 | 0.24 | 1.5 | 5.9 | 22.8 | 30.1 | 30.1 | 3.9, 3.85, 1.32, 1.0 |
| R4 | 0.24 | 1.5 | 5.9 | 21.1 | 28.4 | 28.4 | 3.9, 3.6, 1.35, 1.0 |

The early 3.9x is hours 0.24 to 1.5 (minutes of play: not a pacing problem; the T-7 ratio is only meaningful above 0.5 h). R4's detailed step list: 5.64 h index 0.68; 7.84 h 0.78; 8.13 h 0.85 (voidstone kit); 22.3 h 0.88; 25.95 h 0.92; 28.4 h 1.00 (hearthite). The 8.1 to 22.3 h step is 2.7x, inside T-7. Ranged and magic staircases follow the same shape: baseline ranged has a 12 h to 35.8 h step; R2 reduces it to 11.2 to 19.2 h to 30.1 h.

Options compared:

| Option | Does it fix the wall? | Cost / risk | Verdict |
|---|---|---|---|
| A. Lower wield levels of existing hearthite gear | No. Wield 50 is only 1.3 h each. | Would move existing owners' items; communication flag. | Reject (wrong lever). |
| B. R1 additive voidstone recipes only | Fills the 71-90 melee holes; does not change the step to hearthite (still 6x). | None: additive. | Do this regardless. |
| C. R2 ease-only chain (recommended minimum) | Step 6.0x to 3.85x, final kit 38.2 h to 31.4 h. Does not satisfy T-7. | Voidstone/hearthite ore and bar levels change: canon-parity flag (voidstone M88 copied from the idle game); XP/h of mining and smithing in 72-95 changes (voidstone smelt about 310 XP vs bloodore 165, priced via the model). | Recommended minimum. |
| D. R4 deeper ease | Meets T-7 (largest step 2.8x above 0.5 h); final kit 28.4 h. | Larger canon-parity deviation (voidstone 66/70); more XP-rate side effects; dead-level interplay with LS-01..06. | Recommended if the owner accepts the parity deviation; otherwise C. |
| E. R2b: also ease hearthite recipes | Fastest final kit (24.7 h) but empties the end band (23 holes) and collapses the endgame gear into 84-91. | Power-creep by availability. | Reject. |

Constraints honoured (verified by the ease-only validator, negative controls in the self-test): no requirement raised, no row removed, no id changed, placeholders must not collide with existing ids, each scenario passes `validateScenario`. Raising any requirement of an existing item needs a migration and communication flag; none is proposed. Existing hearthite and voidstone owners are unaffected: they keep what they hold.

Side effects to price before building (model): ore XP in the eased ranges competes with bloodore for training speed; this makes Mining and Smithing 72-95 faster, which compresses the dead-level runs for those skills (see doc 44) but also the time to the skill capes only slightly (cape hours are set by L99 XP). Gold: voidstone bar recipes add a demand for voidstone ore; economy impact not simulated (outstanding).

## 5. Horizontal choice and specialists (sim)

Family-niche matrix: at each stage a wearer carries tier-matched weapons of every family and fights every placed non-boss monster with a weakness in the band (real core, 3 seeds, best attack option for the spear).

| Stage | Monsters | Winner share |
|---|---|---|
| tier 4 at L40 | 20 | spear 100% |
| tier 6 at L60 | 30 | spear 93%, dagger 7% (mountain_troll, cult_zealot) |
| tier 9 at L80 | 28 | spear 100% |
| tier 10 at L100 | 9 | spear 100% |

Break-even multiplier k on accuracy and damage for a family to tie the spear on its best target (k at or below 1.25 fits S-1; above 1.5 cannot be a niche inside S-2):

| Tier | dagger | sword | hammer | claymore |
|---|---|---|---|---|
| 6 (L60) | 1.01 (already ties on ranged-weak targets) | 2.21 | 1.43 | 1.39 |
| 10 (L100) | 2.79 | 3.93 | 2.17 | 1.35 |

Conclusion (sim): weapon-family choice is vertical, as the earlier finding said; spear is stab plus off-type access, and most monster weakness lists are stab or ranged. Stat tweaks alone cannot rescue sword or hammer inside the power standards. Claymore is closest (k about 1.35-1.4). I do not recommend nerfing spear (high regression risk for owners). Options in order of cost: (1) data-only additive weakness tags on existing monsters so slash and crush wins appear (inferred, needs a monster-by-monster review; not simulated); (2) armour and offhand niches (section below); (3) spear off-type accuracy lowering (engine constant `COMBAT`, outstanding).

2H spear vs 1H plus shield at tier 6, L60 (sim, real HP, 20 cooked_meat, 4 seeds, four targets): spear wins TTK and HP lost on every target (for example marauder: spear 5.5 s, 0 HP lost vs sword+shield 16.9 s, 8.5 lost; dagger+shield 9.7 s, 0 lost). Shields give no compensating mitigation, so the offhand slot has no horizontal role at present (needs a shield-specific mitigation or a rarely-attacked weakness; outstanding).

Speed/stat variant test for ranged and magic weapons at L80 (28 monsters, sim; in-memory clone of the existing bows and staffs):

| Variant | Ranged mean ratio to base | max | min | Magic mean | max | min |
|---|---|---|---|---|---|---|
| quick (speed x0.8, acc x1.05, dmg x0.85) | 1.19 | 2.07 | 0.72 | 1.44 | 2.70 | 0.68 |
| heavy (speed x1.3, dmg x1.35) | 0.85 | 1.24 | 0.52 | 1.03 | 2.01 | 0.44 |
| accurate (acc x1.25, dmg x0.9) | 0.96 | 0.98 | 0.94 | not tested | | |

A faster weapon with slightly lower damage beats the base on 21 of 28 monsters, so a "quick" variant is a near-dominant upgrade, not a niche: it breaches S-1 (+25% general) on the mean for magic and S-2 on the maximum. Speed is not a neutral trade in this engine because hit chance per swing and weakness procs scale with swings. If variants are added, tune quick to damage about 0.70-0.75 (inferred; the sim shows 0.85 is too generous) and re-run. The accurate variant is a flat loss: do not ship.

Power safety (sim, spear melee dps vs three mid targets): L40 spear_4 13.1; L60 spear_6 23.9; L80 spear_9 42.5; L100 spear_10 53.8. R2 leaves the top ordinary weapon power unchanged (self-test assertion), so there is no ceiling creep; the change only moves when voidstone is reachable. Step ratios per family (S-4 limit 1.25x): spear 1.08, 1.04, 1.18, 1.24; sword 1.05-1.14; dagger 0.92-1.09. Note dagger_4 is below dagger_3 (0.92x), an existing oddity (verified).

## 6. Boss rewards (existing items; meaningful, not mandatory)

Gear drops from bosses relative to the best ordinary item of the same slot and group reachable at the boss level (sim-free arithmetic on the inventory, verified power fields):

- Upgrades (1.1x or more): Hollow Warden (marrow_flail 1.57x, ashward_shield 1.74x, greymail_plate 2.48x, barrow_helm 2.0x), Boneman (bone_body 1.65x, bone_helm 1.43x), Marrow Keeper (marrow_keep_plate 1.87x, armor_9 1.43x, boot_9 1.42x), Spine Warlord (stoneguard_plate 2.47x, ironveil_legs 1.52x), Ashen Wyrm (wyrm_helm 1.62x, wyrm_legs 2.49x), Green Baron (baron_longbow 1.40x), Ashen Widow (widow_staff 1.21x).
- Peers (specialist side-grades, 0.95-1.05): Boneman bone_shield and bonesaw, Ashen Wyrm wyrm_blade, Gaunt Below gaunt_maul.
- Below ordinary: Green Baron's leather set (0.66-0.94x), Hollow Prophet's robe set (0.52-0.89x), Pale Warden pale_mask (0.28x), Delve Horror horror_lantern (0.13x), Vorlag cape and offhand (0.82x, 0.92x).

Several of the large ratios (2.4x plate at level 38 to 60) are an artefact of the ordinary route being thin in plate at developing (the S0 hole at developing body armour): they signal that the ordinary developing plate rung is missing, not that the boss item is over-tuned. The proposed `armor_5`-class placeholder (Spinite Cuirass) and `spear_5`/`hammer_5` would pull that ratio towards 1.2-1.5. Boss sets that are below ordinary (Baron leather, Prophet robe) hold value only as sets or cosmetics; they remain relevant for specialised use only if the set bonus or incoming-damage type favours them (outstanding: set bonuses not modelled here).

## 7. Open items and what was not verified

- No player data. All hours are upper-bound sequential model; gold, travel, bank and failure not modelled.
- Gold/economy effect of new voidstone recipes not simulated.
- Placeholder stats in 3.2 not simulated; only `legs_9`, `spear_5`, `hammer_5` entered the hole counts and only as power-from-neighbour estimates.
- Canon-parity: voidstone and hearthite ore and bar levels come from the idle game's list; changing them is a deviation to be approved (CANON_LEDGER).
- The ease-only overlay was applied to in-memory rows and to the XP-per-hour model, not to the live game registry (except the niche and variant tests, which restored their patches and verified restoration).
