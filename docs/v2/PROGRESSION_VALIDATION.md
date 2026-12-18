---
title: Progression validation - independent check of the preliminary findings
type: output
status: active
created: 2026-12-18
updated: 2026-12-18
---
# Progression validation (owner directive 2026-12-18C, sections 8, 9, 15, 16)

Independent re-derivation of the six preliminary findings in [PROGRESSION_AUDIT.md](PROGRESSION_AUDIT.md), the starting-gold discrepancy and the gathering-tool interaction. The prior audit was treated as unverified claims; nothing here is copied from `tools/progression-audit.ts`. Nothing under `src/` was changed. No balance change is proposed or applied.

- Generated data: [progression-validation.json](generated/progression-validation.json) (every number below, plus per-item and per-boss rows), [progression-inventory.json](generated/progression-inventory.json) / [.csv](generated/progression-inventory.csv) (the section 9 inventory).
- Tools: `tools/progression-sources.ts` (source collector), `tools/progression-sim.ts` (thin driver of the real core), `tools/progression-inventory.ts`, `tools/progression-validate.ts`.
- Evidence tags used throughout: **verified** (read from code or computed from live content), **sim** (real-core seeded simulation; never human play), **reported** (a figure taken from another document, not re-run), **inferred** (a stated deduction), **assumed**, **outstanding**.

## ESCALATION - Exchange deposit RPCs credit unbacked gold and items (confirmed in the repository schema; production state unverified)

This is **not** the shop buy/sell inversion (finding 3 is refuted as an exploit). It is the trust boundary already registered as DEF-15, restated as an exploit because the directive asks that any confirmed economy or security exploit be escalated promptly.

- **verified** `server/SUPABASE.md:253` `ge_deposit_gold(amount)` is `security definer`, callable by any signed-in user, and checks only `amount > 0` before crediting `ge_wallet`. `server/SUPABASE.md:272` `ge_deposit_item(p_item text, p_qty bigint)` credits any item text and quantity with no ownership proof and no check that the id is a real item. The file itself labels the block "the trust boundary: client moves it locally too" (line 252).
- **verified** the shipped client calls these RPCs directly with the user's token (`src/client/exchange.ts:109-114`), so a modified client or a direct REST call can choose the amount.
- **verified** `ge_place_order` settles against other players' resting orders, so an unbacked wallet balance can be converted into other players' real gold and items, and `ge_withdraw_*` pays it back out to the local save. The core accepts the matching `GE_MOVE` credit with no validation (run: gold 30 to 1,000,000,030), because the core is client-authoritative by design; the server RPCs are the only enforcement point.
- **outstanding** whether production has these exact function bodies (SUPABASE.md is the install script), whether any anomalous `ge_wallet` or `ge_items` rows exist, and whether grants already restrict direct execution. No dashboard access was available; nothing was called against production.

Narrow containment recommendation (not applied; owner approval and isolated validation first, consistent with the 2026-12-18 boundary):

1. **Detect first, read-only (owner, SQL editor):** top `ge_wallet.gold` balances; `ge_items` rows whose `item` is not a real item id or whose `qty` is implausible; largest `ge_trades` by `qty*price`. This costs nothing and tells whether this is theoretical or exploited.
2. **Contain narrowly:** `revoke execute` on `ge_deposit_gold` and `ge_deposit_item` from the client roles only. Effect: no new deposits. Existing orders, cancels and withdrawals keep working; reversible with `grant`. Before applying, prove in the isolated project that Varath Idle and Hearthkeep (shared schema) do not call these two functions (outstanding).
3. **Do not** attempt to rewrite the Exchange in place; the real fix is the DEF-15 server-custody SQL already being prepared in isolation.

## Verdict summary

| # | Preliminary finding | Verdict | One-line reason |
|---|---|---|---|
| 1 | 4 of 7 arrow types derive zero bonus | **Refined** | 7 of 7 contribute zero ranged accuracy/strength (3 derive an all-zero vector, 4 derive a melee-channel vector the ammo slot discards). Bug against documented intent; data-only fix |
| 2 | 11 items without acquisition sources | **Confirmed in count, refined in meaning** | 16 have no data source; 5 are code-granted; 11 have no grant path in the 2D game (1 of the 11 is granted in the separate `rpg/` prototype). All are stat-less narrative props |
| 3 | 10 inverted buy/sell items | **Refuted as an exploit** | `marketValue()` caps every sale at the cheapest per-unit shop price, plus a 2% toll; 211 gold shop lines looped through the real core, 0 profitable |
| 4 | 13 of 16 bosses lack above-ceiling rewards | **Refined, not reproduced** | 11/16 under the strict global-ceiling reading, 10/16 at the boss's own level; 13/16 not reproducible. Every boss has a pet, mount or 10,000g shard |
| 5 | Quest plate beats every craftable tier | **Confirmed on stats, near-zero in effect** | def 52 vs 48, but damage taken differs by about 0 to 2% (sim); the 8% def margin is not felt |
| 6 | Equipment 1.15-1.47x vs level 15.6x | **Refined** | Recomputed 1.07-1.39x (weapon only) vs 17.2x (level), same metric but not like-for-like; armour and weapon family are bigger levers than weapon tier |
| - | Starting gold 30 vs 95 | **Not reproducible** | 30 is the only new-character value; 95 needs a non-fresh state; original run unavailable |
| - | Gathering tool replaces combat equipment | **Confirmed** | `wieldGatherTool` swaps the tool into mainhand and never swaps back |

## 1. Arrows (verified, sim)

**Definition.** "Derives a bonus" means the live `content.equipBonus[id]` vector, and "contributes" means what `equipBonusTotal()` (the function combat reads) adds from the ammo slot.

**Raw fields and derivation trace** (from `content.items` and `deriveEquipBonus`, `src/content/equipBonus.ts`):

| ammo | raw acc/dmg | branch taken | derived vector | ranged contribution (equipBonusTotal) |
|---|---|---|---|---|
| ribstone_arrow, bloodore_arrow, voidstone_arrow | none | no branch (no `acc`/`dmg`) | all zero | aRange 0, rngStr 0 |
| arrow_knucklestone | 3 / 5 | melee (no `ranged` flag) | aStab/aSlash/aCrush 1, str 5 | 0, 0 |
| arrow_ashiron | 8 / 10 | melee | 3/3/3, str 10 | 0, 0 |
| arrow_ashiron_resin | 10 / 10 | melee | 4/4/4, str 10 | 0, 0 |
| arrow_hearthite | 28 / 16 | melee | 10/10/10, str 16 | 0, 0 |

**Root cause (verified).** `deriveEquipBonus` picks the damage channel from item flags: `tool`, `ranged`, `magic`, else melee. Arrows are `slot: "ammo"` with no `ranged` flag, so those with `acc`/`dmg` land in the melee branch with an undefined `attackStyle` (35% of acc spread to stab/slash/crush, `dmg` to `str`). `equipBonusTotal` (`worldCore.ts:2311`) then keeps only `aRange` and `rngStr` from the ammo slot, both 0. Ranged accuracy and strength are read at `worldCore.ts:7480` and `:7617`; ammo's only other combat roles are 1 arrow per shot (`:7927`) and the poison coat (`:8070`).

**Bug vs intent (inferred).** The code comment at `:2308` says arrows "feed ranged math only ... ammo can simply contribute its ranged half", four arrows carry `acc`/`dmg`, and descriptions promise force. The behaviour contradicts the stated intent, and no sim exercises it. Whether arrow tier should matter is a design decision (outstanding).

**Sim.** A level-100 wearer with `baron_longbow` against `stone_crawler`, 60 s immortal-target windows, 4 seeds: every arrow gives 36.71 damage/s (identical to the cent; verified no effect). Counterfactual with an in-memory patch only (`aRange=acc`, `rngStr=dmg`, not applied to `src`): knucklestone +4.2%, ashiron and resin +8.8%, hearthite +14.1%; the three stat-less arrows unchanged. **Consequence:** arrow tier is cosmetic; arrow crafting and buying have no combat payoff.

## 2. Items without acquisition sources (verified; intent inferred)

**Definition.** Sourced = granted by any of: monster/boss drop, shop (gold, barter, gated), recipe or gather yield, crop/seed, thieving loot, world chest or find, quest reward or choice `giveItem`, container/clue table, bounty shop, kill-potion pool, superior unique, founder/ascendant grant, skill outfit/pet. A generic deep walk of every content registry and a literal scan of `src/` and `rpg/` were used as second checks; no template-literal id construction exists.

| class | items | evidence |
|---|---|---|
| granted by code, not data (5) | `rod_gold` (`worldCore.ts:264`, pier record), `pier_chit` (`:2469`), `agility_mark` (`:5382`), `burnt_food` (`:6442`), `cape_ironvale` (`:6856`, completion) | grant statements read |
| separate prototype (1) | `pale_record_pass` | `rpg/src/game/game.ts:337` (first-person app, own build; not the 2D game) |
| true orphan in the 2D game (10) | `forge_token`, `seam_marker`, `greyoak_bough`, `orun_shard_large`, `berric_notes`, `maret_key`, `sera_lens`, `lenne_token`, `lodge_badge`, `sera_cipher_pendant` | no reference anywhere except `items.ts` and the `ItemId` union (`types.ts:743-758`); `forge_token` also named in an icon matcher |

The 11 in the preliminary count = the 10 true orphans plus `pale_record_pass`. All 11 are `cat: "Quest"`, no stats, no sell value; descriptions narrate a hand-over ("Maret handed it to you", "She gave you one") that no quest reward, choice option or code grants. Sibling props for the same characters are granted (`berric_ledger`, `lodge_token`), so the orphans look like **unreleased narrative beats** (inferred), not defects in balance. **Consequence:** none for balance; narrative dead ends only. Do not delete (they are save ids). Owner decision: implement the beats or record them as reserved. The older "35 orphans" in `00-baseline-audit.md` is superseded (outfits and pets are now data-driven grants, `worldCore.ts:3308`).

## 3. Inverted buy/sell prices (verified in the real core)

**Mechanism (verified).** `sellToMarket` pays `marketValue()` = `min(item.sell, cheapest per-unit shop buy price over ALL shops)` (`worldCore.ts:2133`, `shopFloor` at `:2113`), floors the total, then removes a 2% toll (`SALE_TAX`, `:618`). Shops are stock-limited and restock on timers (`shopMaxStock` `:897`, 12 min general, 30 min and 5 units for healing, per-line `restockMs`); BUY is capped at 50 per intent.

**Counts.** 211 gold shop lines; 20 lines (11 distinct items) have `sell` above the per-unit buy price: `glass_vial, glass_flask, battle_ration, sinew, stone_block, cooked_meat, redrun_chowder, charcoal, arrow_knucklestone, arrow_ashiron, bonemeal`. The preliminary list has 10 (no `stone_block`, buy 9 vs sell 15 at `shop_builder`); why it was excluded is not determinable.

**Loop test (sim of the real intents).** For every one of the 211 gold lines: give 1,000,000 gold at the station, `BUY` up to 50, `SELL` everything back, read the gold delta. Result: **0 profitable**; the 20 inverted lines all lose gold (for example `redrun_chowder` buy 30, raw sell 320, paid 30, net -6; `glass_flask` at `shop_general` net -985). Verdict: **no NPC-currency exploit**.

**Residual, bounded (inferred).** The Grand Exchange is player-to-player, so an NPC-bought item listed above the NPC price moves gold between players; it does not create gold. Sustained purchase ceilings from the real stock model over 2 simulated hours: for example `redrun_chowder` 20 units/h, `sinew` 750/h, `glass_flask` 700/h per shop, `arrow_ashiron` 12,500/h. Margin figures in the JSON are an **upper bound that assumes buyers pay the raw `sell` field**; any buyer could instead buy from the NPC, so a market price far above shop price is unsustainable for NPC-stocked goods. The GE guide price uses the capped `marketValue()`, not the raw field.

**Side findings (verified).** Items sold only on barter lines (`pot_runner`, `copperling_raw`, `ribperch_raw`, `bristlepike_raw`, `redgill_raw`, `runestout_raw`, `deepscale_raw`) get a shop floor of 0, so no NPC will buy them (probably unintended, tiny). Tooltips show the raw `sell` value while the shop pays the capped value (UI honesty, not an exploit).

## 4. Boss rewards (verified inventory + sim; definitions are this audit's, not game rules)

**Definition of ceiling.** STANDARD = equippable, no mastery gate, with a deterministic ordinary source (craft, shop or gather). CEILING(slot, kind) = the standard item with the highest metric: weapons = real-core mean DPS at wearer L100 over a 5-target suite using the best attack option per target; every other slot = sum of the five derived defence components. Reported globally, at the boss's own level (wield <= boss level; craft skill assumed not binding), and including deterministic quest rewards. "Specialist" = at least one derived component exceeds the standard maximum for that slot even if the scalar does not.

| reading | bosses without it |
|---|---|
| no gear drop above the global ceiling | **11 / 16** (brann, ashen_widow, hollow_warden, bog_warden, boneman, greyback, pale_warden, delve_horror, dread_ferryman, gaunt_below, vorlag) |
| none above the ceiling at their own level | 10 / 16 (ashen_widow's `widow_staff` clears it at L35) |
| no above-ceiling gear and no specialist-component gear | 6 / 16 (brann, ashen_widow, hollow_warden, bog_warden, greyback, dread_ferryman) |
| "drops at least one non-upgrade gear item" | 16 / 16 |
| **13 / 16** | **not reproduced under any reading tried** |

**Beyond stats (verified).** Every boss drops a pet, a mount or the Shard of Orun (sells 10,000g, also the quest item; 1-in-20 to 1-in-66 kills): pets 1-in-250 to 1-in-1,000, mounts 1-in-167 to 1-in-250 (expected kills). Gold per kill from drop tables (using the capped sale value) rises from about 2.5k at L23 to about 34k at vorlag; at the high end the 10,000g shard dominates boss income, a standing risk to profession economics (see directive section 16). Only two bosses drop a crafting input that has no ordinary source (ashen_widow `uncut_emerald`, dread_ferryman `redrun_pearl`); every other dropped bar or gem is also smeltable, cuttable or mineable. Specialists exist (bonesaw slash, gaunt_maul crush, horror_lantern magic, pale_greaves magic defence, mantle_of_the_below). Weapon DPS of the melee boss weapons is low next to the standard ceiling because `spear_10` reaches all three damage types (real-core mean 60.3 vs `blade_of_graves` 28.1, `marrow_flail` 34.3, `hunger_fang` 43.5).

**Conclusion.** The accurate statement is "boss rewards are generic", not "weak": most signatures are either surpassed by a craftable item or lack a distinct effect, while pets/mounts/shard supply the chase. **Caveats:** armour uses derived defence (formula-driven; finding 5 sim confirms the body-slot case); boss mechanics are not part of weapon DPS; the standard ceiling assumes crafting is not binding.

## 5. Quest plate vs craftable armour (verified items; damage taken from the real core, sim)

| piece | def | wield | obtained by |
|---|---|---|---|
| `armor_1` Knucklestone | 2 | none | Smithing 8, or shop |
| `armor_3` Ashiron | 9 | Ward 10 | Smithing 27, or shop |
| `armor_4` Ribstone | 14 | Ward 20 | Smithing 37, or shop |
| `armor_5` Spinite | 21 | Ward 25 | Smithing 52 |
| `armor_6` Bloodore | 28 | Ward 30 | Smithing 67 (also 2-4% monster drops) |
| `armor_9` Voidstone | 40 | Ward 40 | not craftable; `marrow_keeper` 4% |
| `armor_10` Hearthite | 48 | Ward 50 | Smithing 97 + 6 hearthite bars |
| `marrow_keep_plate` | **52** | **none** | quest `q_the_shard_returns` (act 3, needs `act2_complete`) and `marrow_keeper` 5% |

Tiers 2, 7, 8 do not exist. The plate has >= defence on all five damage types vs every craftable piece (verified), so the stat claim is **confirmed**. The quest chain (`q_ash_and_knuckle` to `q_worn_coin` to `q_pale_record_open` to `q_seam_question` to `q_the_shard_returns`) needs kills of `cult_zealot` L42, `deep_golem` L60 and `marrow_wraith` L64.

**Real-core effect** (6 seeds, 90 s windows, immortal target, other four slots fixed at the best standard pieces; bosses fought by a bot that steps out of armed slams): mean damage taken per second, `armor_1` / `armor_6` / `armor_10` / plate: L60 wearer 0.61 / 0.57 / 0.52 / 0.53; L100 wearer 0.41 / 0.35 / 0.33 / 0.33; L60 with every other slot empty 1.96 / 1.51 / 1.28 / 1.22. Plate over `armor_10` is -1.9% (noise) at L60, 0% at L100, 4.7% with an empty kit; plate over `armor_1` is 13% (L60) and 20% (L100) with the kit full. **Verdict:** dominance on paper, almost none in damage taken. Real-HP survival (10 seeds, L80, 20 food) shows no body-armour effect on `hollow_warden` (0 deaths all) and 10/10 deaths on `marrow_keeper` for every body when slams are not dodged, 0/10 when dodged.

**New verified fact:** boss slam and cleave damage is `maxHit * mult` with **no defence roll** (`worldCore.ts:8947`); only a protection blessing (x0.5) and `pale_greaves` (x0.9) reduce it. Armour mitigates ordinary swings only.

## 6. Equipment 1.15-1.47x vs level 15.6x (sim, same metric re-run)

Metric: steady damage per second in the real core, 5-target suite (`cutthroat, warren_creeper, stone_crawler, marsh_lurker, cult_zealot`), immortal target, 60 s windows, 3 seeds, best attack option per target.

| wearer level | best standard sword | `sword_1` dps | best dps | ratio |
|---|---|---|---|---|
| 10 | sword_3 | 1.26 | 1.35 | 1.07x |
| 20 | sword_4 | 3.95 | 4.44 | 1.12x |
| 30 | sword_6 | 7.37 | 8.70 | 1.18x |
| 50 | sword_10 | 11.72 | 16.26 | 1.39x |
| 100 | sword_10 | 21.68 | 29.42 | 1.36x |

Level lever on `sword_1`: L10 to L100 **17.2x** (L10 to L50 9.3x, L50 to L100 1.85x). **Comparability.** The two numbers are the same quantity (one weapon's damage per second) but not like-for-like: the 1.15-1.47x figure is weapon-tier only and excludes armour and weapon family; the level span covers 90 levels. Other levers measured in the same core: best standard weapon of any family at L100 is `spear_10` at 2.82x `sword_1` (family beats tier); the best standard armour kit cuts damage taken **2.57x (L30), 2.86x (L50), 4.26x (L100)** vs no armour, against a level lever on damage taken of **4.25x** (L10 to L100, same kit). So "level dominates damage output" survives; "gear is weak" does not. **Caveat:** the XP-hours-per-lever comparison is outstanding (acquisition-time analysis); the audit's hours are **reported**, not re-verified.

## 7. Starting gold (verified code; the 95 observation reported, not reproduced)

`STARTING_GOLD = 30` (`worldCore.ts:636`) is the only literal, used once (`:821`). New character, offline slot, tutorial and `?test=1` all go through `createWorld` then `hydratePlayer(readSave())` (`main.ts` `boot`), which overwrites gold from the save (`save.ts:441`); the creator, tutorial and guide grant no gold; the first quest pays XP and one `worn_coin` (sell 20), no gold. A fresh simulated world shows 30. The 95 in `PHASE0_CLOSURE.md:53` is therefore only reachable from a non-fresh state: the most likely cause (inferred) is a restored save. Selling the starting `pickaxe_1` and `rod_1` pays 64 in the real core (raw 65, after toll and shop floor), so 30+64 = 94, not 95; the coincidence with the raw 65 is noted but not established. `sims/firsthour.ts` independently starts at 30. Varath Idle is a separate repository; any comparable value there is outstanding. **For economy work:** use 30; one-line tester action: reproduce in a clean profile with `?test=1` and read gold at first frame.

## 8. Gathering tool replaces combat equipment (verified by running the core)

- `beginGather` (`worldCore.ts:1628`) calls `wieldGatherTool` (`:1697-1738`) for mining, woodcutting and fishing (fishing also at `:4027`); trapping needs no tool.
- Tools are ordinary `slot: "mainhand"` items with a `tool` kind (derived as a token crush weapon of `tier`, `equipBonus.ts`). A held weapon counts as tier -1, so **any** usable tool in the pack replaces it; the whole pack is scanned, so a better pack tool also replaces a held tool.
- Swap at `:1734`: `equipment.mainhand = toolId`; the weapon goes to the pack slot the tool left (no free slot needed, in-place).
- Nothing swaps the weapon back. Run: `sword_4` equipped, `pickaxe_1` in pack; after mining `mainhand = pickaxe_1`, pack holds `sword_4`; same for hatchet and rod.
- **Consequence (sim, wearer L30):** a melee build loses little (`sword_4` 7.07 vs `pickaxe_1` 6.00 dps, 15%) because the tool's crush bonus is close to a low-tier sword; a ranged build (draw 80, melee 1) loses **98%** of its offence (bow 28.3 vs pickaxe 0.6 dps) if it fights without re-equipping.
- **Candidate resolutions (not applied, owner decision):** (a) dedicated tool slot, which changes the equipment record keys and needs a save migration; (b) gather with the tool held in the pack or a tool belt, no wield; (c) auto-restore the previous weapon when gathering ends or combat starts (behavioural only, no migration). (c) is the smallest.

## 9. Inventory (section 9) and negative control

`docs/v2/generated/progression-inventory.json`: 375 equipment rows (all items with a slot: mainhand 86, helmet 41, cape 39, armor 38, legs 34, boots 33, companion 30, mount 25, offhand 17, ring 15, necklace 10, ammo 7) plus 335 other items, each with id, name, slot, family (weapon family, combat kind, material), requirements (with a flag where the wield level comes only from the `_<n>` id suffix), every acquisition source with per-event probability and expected events, crafting recipes, shop lines, derived economic value (raw sell, `marketValue`, cheapest per-unit buy), raw and derived combat stats, attack interval, attack options and damage types, defence profile, special effects (including hardcoded ids at file:line), inert-stat flags, intended stage (derived from wield or lowest source level, labelled derived), sim-based usefulness for the 63 non-tool weapons (own-level and L100, per target, with the chosen attack option), dominated-by candidates (129 rows), situational advantages and a long-term relevance flag with its basis (169 rows relevant; derived, not a design intent). Dominance definition and its limits are written on each row. `.csv` is a flat subset.

**Negative control** (`npx tsx tools/progression-inventory.ts --self-test`): a clone with an injected orphan, an injected arrow with `acc`/`dmg`, an injected dud helm and a strictly better helm. All five injected defects detected and the live registry produced no `zz_neg_` row: PASSED (6/6 checks).

## 10. Outstanding

1. Production state of the Exchange functions and any anomalous balances (escalation above).
2. Owner design decisions: arrow tier meaning, the 10 narrative orphans, the gathering-tool resolution, whether armor_10 needs a distinct role.
3. Clean-profile reproduction of the 95 starting gold.
4. XP-per-hour and acquisition-time cost per lever (directive section 14).
5. Bounty, thieving and agility are not modelled in any of these sims.

## Commands run

```
npx tsx tools/progression-inventory.ts            # self-test + real-core weapon sims (about 5 min) + writes inventory json/csv
npx tsx tools/progression-inventory.ts --no-sim   # static only (seconds)
npx tsx tools/progression-inventory.ts --self-test
npx tsx tools/progression-validate.ts             # about 4 min; writes progression-validation.json
npx tsc --noEmit                                  # no errors in tools/progression-*.ts
```

## Correction (2026-12-18, from design worker B's economy generator)
Line 100's implication that the 10,000g Shard of Orun dominates boss income is **wrong in magnitude**: boss gold per kill is mostly `worn_coin` (always drops, sells 20g each). For Vorlag about 31,000 of 33,344 gold per kill is coin and about 500 is the shard's expected value. The shard remains a rare 1-in-20..66 reward; it does not drive income. See `design-bible/22-economy-integration.md`.
