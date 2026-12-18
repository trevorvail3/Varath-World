---
title: Ammunition Correction (V2 Design Bible 40)
type: spec
status: draft
created: 2026-12-18
updated: 2026-12-18
---

# 40. Ammunition correction

Scope: make all seven arrow types do what their data and descriptions promise. Design and simulation only: nothing under `src/` or content was changed, no id changes, and the patch below is **not applied**. Owner direction A (2026-12-18). Evidence tags: **verified** (read from code or live content), **sim** (real core, seeded, never human play), **inferred**, **assumed**, **outstanding**.

- Generator: `tools/design-ammo.ts` (self-test 7/7: NC1 live arrows 7/7 inert, NC2 patched 7/7 live, NC3 an `acc`/`dmg`-only arrow is still detected inert, NC4 a bow with no ammo deals 0, NC5 determinism, NC6 melee unchanged by the patch, NC7 sim is sensitive to the patch).
- Data: `docs/v2/generated/design/ammo-correction.json` (every table below), `ammo-data-patch.json` and `ammo-data-patch.diff` (the proposed edit, field level).
- Method: the patch is applied **in memory** to `content.items` / `content.equipBonus` (derived with the real `deriveEquipBonus`), then restored. Fights run through the real core (`fightX` in `tools/design-lib.ts`, injected `SimClock` rng and now). 6 seeds x 60 s per dps cell; per-cell noise is about +-3%, so step sizes under ~3% are only read as medians across four target classes.

## 1. The defect, restated (verified + sim)

`deriveEquipBonus` (`src/content/equipBonus.ts:90-152`) chooses the damage channel from item flags. Arrows carry no `ranged` flag, so `acc`/`dmg` land in the melee branch (`str`, `aStab`...), and `equipBonusTotal` (`worldCore.ts:2311-2314`) keeps only `aRange` and `rngStr` from the ammo slot. Result: **7 of 7 arrows contribute 0/0** (three have no stats at all; four have a melee vector the ammo slot discards). Ranged accuracy is read at `worldCore.ts:7567` (`playerAttackRoll`) and damage at `:7613` (`playerMaxHit`); one arrow is spent per shot at `:7922-7928`.

Two further facts that shape the fix:

| Fact | Evidence |
|---|---|
| The equipment vector already supports a ranged add-on on ANY item through `rngAcc` / `rngDmg` (`equipBonus.ts:150-151`, summed to `aRange`/`rngStr`), and the shop, bounty and bank tooltips already print `+N ranged acc` / `+N ranged dmg` (`shopUI.ts:403-404`, `bountyUI.ts:92-93`, `bankUI.ts:368-369`). | verified |
| Setting `ranged: true` on an arrow would also flip the item into "is a bow" tests: `guide.ts:145` (`packHas ... items[id]?.ranged`), `worldCore.ts:7628` (`equippedBow`), `loop.ts:2428`, `render.ts:8653`. | verified |

So the data-only fix is **`rngAcc`/`rngDmg`, never `ranged: true`**.

## 2. Proposed data patch (not applied)

File `src/content/items.ts`, seven item entries. Remove `acc` and `dmg` (the melee channel the ammo slot throws away; keeping them is harmless but misleading), add `rngAcc` and `rngDmg`. All seven ids, recipes, shop lines, drop tables and `sell` values are untouched.

| item id | craft (woodcraft / smithing tip) | remove | add `rngAcc` / `rngDmg` | basis |
|---|---|---|---|---|
| `arrow_knucklestone` | 1 / 1 | acc 3, dmg 5 | **3 / 5** | existing values moved |
| `arrow_ashiron` | 20 / 20 | acc 8, dmg 10 | **8 / 10** | existing |
| `arrow_ashiron_resin` | 28 / 20 | acc 10, dmg 10 | **10 / 10** | existing; the "slightly more accurate" note holds (+2 acc) |
| `ribstone_arrow` | 30 / 30 | none | **14 / 12** | NEW: interpolated (assumed shape, sim-tested) |
| `bloodore_arrow` | 60 / 60 | none | **18 / 13** | NEW: interpolated |
| `voidstone_arrow` | 88 / 88 | none | **23 / 14** | NEW: interpolated |
| `arrow_hearthite` | 90 / 90 | acc 28, dmg 16 | **28 / 16** | existing; stays the top rung |

No `poison` is added (section 5). No engine change is required for the stats to take effect (verified by the in-memory run: the same code path reads them).

## 3. Before / after

**Per arrow (verified + sim).** Before: every arrow gives the core `aRange 0, rngStr 0` and identical dps. After, best-available arrow vs an inert quiver, median of four target classes at each stage (K5 in the JSON):

| Wearer L | stage bow | best AVAILABLE arrow (ordinary craft or ungated shop) | dps uplift over inert |
|---|---|---|---|
| 10 | shortbow | ashiron (shop, lodgehold) | +18% |
| 20 | longbow | ashiron | +18% |
| 40 | ruewood_shortbow | ribstone | +15% |
| 60 | deeproot_warbow | bloodore | +12% |
| 80 | deeproot_warbow | bloodore | +12% |
| 100 | deeproot_warbow | hearthite | +15% |

**Per target class, dps (soft / guarded / boss / ranged-weak at each stage).** Example, L100 deeproot_warbow (dps; hit rate in brackets for the inert baseline): iron_maw def 88 guarded 23.7 (83%) -> knucklestone 26.1, ashiron 27.9, resin 27.8, ribstone 28.3, bloodore 28.5, voidstone 29.2, hearthite 30.8; gaunt_below boss 48.2 -> 50.3 / 53.6 / 53.6 / 54.3 / 54.9 / 55.5 / 57.3. The full 6-stage x 4-class x 7-arrow grid is in `perStageTargetClass`.

**Per ranged weapon (hearthite vs inert quiver, one guarded target, wearer at wield level).** crude_shortbow x1.84, shortbow x1.82, longbow x1.30, greyoak x1.21, ruewood x1.15, duskwood x1.24, deeproot x1.32, baron_longbow x1.19, coldbone x1.15 (`perBow`). The uplift is absolute (flat add to a roll), so it is proportionally largest on weak bows. See R1.

**Per arrow step (sim, K4).** Each tier beats its predecessor at its first-craftable stage by: ashiron over knucklestone +9%, resin over ashiron 0% (exempt: its authored edge is +2 accuracy), ribstone +2%, bloodore +1.7%, voidstone +1.0%, hearthite over voidstone +1.9%. The ladder works but is shallow above ashiron; most of the value is the first step and the top-of-ladder steps are inside noise per cell.

## 4. What matters, by the numbers (sim)

Elasticity probes on the hearthite slot (`elasticity`): +20 `rngDmg` raises dps **+18% to +23%** everywhere; +20 `rngAcc` raises dps **+0% to +12%**, and exactly 0% where the hit chance is already 94% (deep_golem at L60). **Damage is worth roughly 2x to 17x accuracy per point (unbounded where hit chance is already 94%)**, and accuracy is only worth anything on targets with hit rate below ~85% (L20-L40 guards and early bosses, iron_maw). Consequences:

1. The authored hearthite 28/16 is accuracy-led; it is the best arrow mainly because it is also the best sum. An accuracy-led arrow is a real niche only against high-defence targets (the L20 and L100 "guarded" rows).
2. Making voidstone or bloodore damage-led (the profile `dmglean`: ribstone 12/14, bloodore 18/16, voidstone 24/22) makes voidstone out-damage hearthite by 5% at L80 and L100 (K3 fails). Not recommended unless hearthite is raised too.
3. Scaling the whole ladder x0.6 or x1.6 (`flat`, `steep`): both keep hearthite on top; x1.6 pushes the best-available uplift to +31% at L10 (K5 fails: an arrow would dwarf a bow tier); x0.6 flattens the middle steps below 1% (K4 fails). The chosen profile is the only one of four that passes all five criteria; K1-K5 definitions are in the JSON.

## 5. Specialisation: what is, and is not, available as data

- **Poison (`poison` field, `worldCore.ts:8070-8076`):** sim shows **+0.0% to +0.5% dps** for poison 4 or 8 (the coat applies one 8-tick decaying poison, refreshed on every hit, and never on bosses: `!stats.boss`). Not a usable niche; **not proposed** for bloodore.
- **Accuracy vs damage lean:** possible as data (above) but second-order, see section 4.
- **Slayer / armour-type niches:** monsters have no armour type in data. The only monster-side hooks are `weakness`, `scaleguard`, `HUNT_GATES` (`worldCore.ts:6990-6993`: `flensing_hook`, `maw_spike`). A "bane" arrow would need an engine read (for example a `baneVs: string[]` multiplier in `playerMaxHit`), i.e. a new mechanic. **Not proven necessary; outstanding owner decision.** Where it would go: `playerMaxHit` (`worldCore.ts:7613`) beside the weakness multiplier.

## 6. Acquisition, consumption and cost per kill

Verified acquisition (`ammo-correction.json` -> `economyStatic`): knucklestone (shops: lodgehold 2 g, goblin 390 g; drops: bandit, poacher, outlaw_archer), ashiron (lodgehold 6 g; bounty 25 marks per 15; 6 drops; 2 quest rewards), resin (craft only), ribstone (craft only), bloodore (bounty 60 marks per 15; drop: quartermaster_brann 35%), voidstone (craft only), hearthite (bounty 130 marks per 20; drops: deep_bat, redrun_brigand, green_baron; quest reward x30). Note the oddities: **bloodore drops from the L23 boss while it crafts at woodcraft 60**, and hearthite arrows drop from L58+ monsters.

**Consumption (verified):** one arrow per shot, no recovery path anywhere in `src/core`; the quiver is a count (`player.quiver`), cleared at 0 (`worldCore.ts:7922-7928`). **Equip gate (verified):** `equipAmmo` returns before `equipRequirement` (`worldCore.ts:3495-3498`, `:3596-3611`), so arrows have no wield level.

**Cost per kill (sim + assumed):** arrows per kill measured in the real core (6 seeds, real HP, ordinary food), valued three ways. Shop channel = cheapest ungated shop price per unit (shop `price` is per unit, `qty` is stock: verified in `shops.ts`); craft proxy = shaft + tip `sell` fields (opportunity cost of own inputs; **assumed**, tip cost overstated because a bar makes 10 tips); bounty marks = marks per arrow. Loot value = sum(chance x mean qty x `sell`) of the drop table.

| L | monster | arrows/kill (knuckle / ashiron / hearthite) | shop-gold per kill (knuckle / ashiron) | loot value | craft-proxy cost per kill, top arrow |
|---|---|---|---|---|---|
| 20 | town_guard | 10.4 / 9.6 / 8.2 | 21 / 57 | 327 | hearthite not craftable at L20 |
| 40 | ironvale_guard | 9.6 / 9.2 / 7.0 | 19 / 55 | 854 | ribstone 8.4 x 77 = 650 |
| 60 | deep_golem | 4.3 / 4.1 / 4.1 | 9 / 25 | 1,477 | bloodore 4.1 x 145 = 596 |
| 100 | iron_maw | 10.9 / 10.7 / 9.8 | 22 / 64 | 2,204 | hearthite 9.8 x 350 = 3,422 |

Reading: **cheap shop arrows cost 1-3% of loot value per kill; the top crafted arrows cost more than the loot at market value of their inputs** (L100 hearthite 3,422 vs 2,204), so top arrows are an XP/time choice, not a gold choice. Arrow `sell` values (hearthite 200, voidstone 230) are below the sum of their inputs' `sell` (350, 242): crafting arrows to sell loses gold (verified). That is not changed here; it is the economy chapter's call (doc 22).

## 7. Regression and compatibility (sim + verified)

- Melee and magic: dps with `arrow_hearthite` in the ammo slot is **bit-identical before and after** for sword_6, sword_10, spear_6, hammer_10, staff_greyoak, staff_deeproot (`regressionMeleeMagic`, all six `identical: true`). Reason (verified): the ammo slot adds only `aRange`/`rngStr`, which melee and magic rolls never read.
- Non-ammo items: the equip-bonus table and item defs of the other 703 ids are byte-identical before and after (`otherItemsUntouched`).
- Save compatibility: **none needed.** The save stores item ids and the `quiver` count only (`save.ts:339-343`); derived vectors are rebuilt at boot. All seven ids survive (`idsPreserved: true`). Existing quivers simply become stronger.
- Tooltips (verified): the shop, bounty and bank UIs print `+N ranged acc/dmg` from the new fields with no change; the inventory hover `hud.ts:2856-2858` prints only `acc`/`dmg`/`def` and has no `rngAcc`/`rngDmg` branch, so after the patch it shows nothing for arrows. Either add two lines there (client change, not part of this data patch) or keep `acc`/`dmg` on the four arrows that have them (harmless: the ammo slot discards the melee vector, at the price of a duplicated "+28 accuracy, +28 ranged acc" line in the shop). Owner choice; the patch artifact removes them.
- Other generated documents that assumed inert arrows are now stale: the BiS matrix standard ranged kits equip `arrow_hearthite` (`bis-matrix.json`), so ranged results in docs 11, 13 and 15 were produced with hearthite doing nothing and will rise by roughly +12% to +18% when the patch lands (inferred).

## 8. Risks and decisions for the owner

| # | Risk or decision | Evidence | Options |
|---|---|---|---|
| R1 | **Power skip.** A top arrow lifts a weak bow a lot: at L50 vs ironvale_guard, `crude_shortbow` with hearthite is 13.1 dps vs 13.1 for `ruewood_shortbow` (a wield-40 bow) with an inert quiver (`powerSkip`). Hearthite is buyable with bounty marks (6.5 marks each) and drops from L58+ monsters, and arrows have no wield gate. | sim | (a) accept; (b) give arrows `equipLevel` and honour it in `equipAmmo` (engine: call `equipRequirement` at `worldCore.ts:3495-3498`, one guarded branch; ammo skill `draw` already mapped at `:3350`); suggested gates mirror the bow ladder: ashiron 10, resin 20, ribstone 20, bloodore 40, voidstone 50, hearthite 50. Not simulated beyond the gate arithmetic. |
| R2 | The ladder above ashiron is shallow (1-2% per tier). | sim | (a) accept (flat ladder = cheap tier choice); (b) raise hearthite `rngDmg` 16 to 20 and voidstone 14 to 17: changes authored values, needs a re-run of K1-K5. **outstanding** |
| R3 | Top arrows cost more than their loot at input market value. | assumed | economy chapter |
| R4 | Mid arrows (resin, ribstone, voidstone) have no shop or bounty source; they are craft-only. | verified | economy chapter |

## 9. Not verified

Human feel of a +12-18% change; boss-specific interactions (scaleguard and wardshift were in the boss rows but not isolated); the three sources of arrow acquisition are listed from data and not re-simulated for supply rates; the effect on `sims/combatMatrix.ts` baselines (not re-run: the matrix would need regeneration after the patch lands).
