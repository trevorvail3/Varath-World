# Progression Audit (Varath World V2)

Read-only content audit of equipment, skills, bosses, drops, crafting and combat. It exists so the V2 progression framework can be set before equipment and boss art is mass-produced. Nothing in `src/` was changed by this audit.

- Script: `tools/progression-audit.ts` (deterministic; pure function of `src/content` plus parsed constants from `src/core/worldCore.ts`).
- Data: `docs/v2/generated/progression-audit.json` (every table below, plus per-item rows, per-ladder rows, the full recipe graph and cross-skill edge list).
- Reproduce: `npx tsx tools/progression-audit.ts` (summary + JSON), `--tables` (markdown tables), `--inject` (negative control).

## 1. Method and evidence classes

Every claim carries a class: **verified** (computed by the script from content, or read directly from code with a cite), **reported** (taken from a checked-in fixture, `sims/baseline.*.json`), **inferred** (a deduction from verified facts), **assumed** (a stated modelling assumption), **outstanding** (not determined; needs owner or a run).

Counts (verified): 710 items, 297 equippable, 355 actions, 85 monsters (16 bosses), 17 shops, 49 quests, 21 skills.

Model (assumed, validated in part): the DPS model mirrors `worldCore.ts` (effective level, `+64` roll base, hit chance, max hit, weakness 1.5x accuracy / 1.4x damage). Max-hit parity against `vigourBaseHit` was checked at L1/10/25/50/75/100 and matches at all six; constants were parsed from source with 0 parse failures (verified). Ladder "power" is modelled DPS at a fixed reference (L70, target defence 50, neutral stance) so ratios isolate gear from wearer level; armour power is raw `def`. Three levels are kept apart for gear: **wield** (equip requirement), **obtain** (lowest source level) and **nominal** (modelling level).

## 2. Inventory (verified)

- Equippable by slot: mainhand 86, helmet 41, cape 39, armor 38, legs 34, boots 33, ring 15, offhand 17, necklace 10, ammo 7 (mount 25 and companion 30 are separate).
- Items by acquisition kind (an item can have several): craft 288, shop 178, monster_drop 151, boss_drop 85, quest_reward 45, gather 52, crop 27, action_rare 27, container 19, outfit_drop 16, world_chest 16, bounty_shop 14, dose_chain 14, shop_barter 14, plus smaller kinds.
- **Orphans (no source in data or in a worldCore literal): 11.** `forge_token, pale_record_pass, seam_marker, greyoak_bough, orun_shard_large, berric_notes, maret_key, sera_lens, lenne_token, lodge_badge, sera_cipher_pendant`. Class: verified as having no data source; whether quest or flag logic grants them by another route is outstanding.
- Sources with no item: none found (`DROP_UNKNOWN_ITEM` clean on live content). Drops from unplaced monsters: none. Code-granted-only items: none beyond the 8 code grants tracked.
- Items with no sink (35, verified): mostly keys, quest tokens, clue scrolls and `burnt_food`. Items never produced by any recipe or source: 11 (the orphans).

## 3. Equipment ladders

Tier coverage (verified): melee tiers present are 1,3,4,5,6,9,10; **tiers 2, 7 and 8 do not exist** for weapons and most armour. Craftable melee tops out at wield 50, yet needs Smithing 90-97 to make (wield and obtain are decoupled, `armor_6` wield 30 to `armor_10` wield 50 is a 1.71x def jump, `legs_6` to `legs_8` 1.85x). Tier 9 (voidstone) is drop-only from monsters at 2-5% and two of its five armour pieces are boss-only. Ranged and magic armour tiers have a 19-20 level gap between tiers 1-3 and a 2.0x step at the first rung.

Selected weapon ladders (power = modelled DPS, verified model output):

| family | rungs | bottom | top standard | boss/unique top | note |
|---|---|---|---|---|---|
| sword | 11 | 13.9 | sword_10 19.7 | wyrm_blade 24.4 | step is 1.01 to 1.07 per rung |
| dagger | 9 | 21.0 | dagger_10 23.9 | hunger_fang 27.4 | nearly flat, 1.00 to 1.04 |
| spear | 7 | 17.6 | spear_10 31.6 | ascendant_spear 34.1 | strongest family, 1.2 to 1.23 mid rungs |
| hammer | 9 | 10.7 | hammer_10 18.3 | marrow_flail 19.5 (L38) | hammer_9 is worse than marrow_flail |
| claymore | 7 | 10.9 | claymore_10 22.6 | ascendant_claymore 25.0 | 1.24 to 1.28 mid rungs |
| bow | 10 | 14.3 | deeproot_warbow 24.4 | ascendant_bow 28.4 | smooth 1.07 to 1.13 |
| staff | 10 | 7.9 | staff_deeproot 12.9 | ascendant_staff 15.0 | magic DPS is low in absolute terms |

**Power-creep check (verified model, assumed reference):** the best standard sword is only 1.15x a tier-1 sword's DPS at L10, 1.29x at L20, 1.39x at L30, 1.47x at L50 and about 1.38x at L100. Raising a tier-1 sword from L10 to L100 is 15.6x. The `+64` roll base compresses gear; **level, not gear, is the dominant lever**. Gear power creep is naturally low (good for the "limited power creep" goal) but also means weapon tiers feel small; armour does the real work (see section 6).

Armour (verified): melee plate set def by tier, each pieces-set defence-roll multiplier vs previous tier: T3 1.39x, T4 1.22x, T5 1.28x, T6 1.22x; ranged and magic sets step about 1.07 to 1.16x. A standard ladder ends at wield 50 in every melee slot; nothing craftable sits between 50 and the uniques at 60/75/85/100.

**Dead and redundant rungs (verified):** 40 items are strictly dominated by something wearable and obtainable no later (REDUNDANT_GEAR), notably `armor_1` through `armor_10` are all beaten by the quest reward `marrow_keep_plate` (def 52, no wield requirement; `armor_10` is def 48 and needs Smithing 97), `helm_1..helm_5` by `bog_ward_helm`, `ring_1` by `ring_3`, `mawplate` by `stoneguard_plate`, and `wraithbone_staff` by `prophet_staff`. A further 33 are dominated but are legitimate stepping stones (obtainable earlier).

**Ammo is combat-inert (verified, rank 1):** all 7 ammo items give 0 ranged accuracy and 0 ranged strength. `worldCore.ts:2311-2315` adds only `aRange`/`rngStr` for ammo; arrows carry `acc`/`dmg` without a `ranged` flag, so `equipBonus` derives them as melee. Only the poison coat (`worldCore.ts:8070`) and the quiver count (`:7922-7928`) use ammo.

**Prayer bonus is inert (verified):** `EquipBonus.prayer` is summed (`worldCore.ts:2321`) and displayed (`hud.ts:2327`, "Grace") on 67 items but read by no formula.

**Ungated boss gear (verified):** 9 boss-only weapons and armour have no equip requirement (e.g. `blade_of_graves`, `marrow_flail`, `greymail_plate`, `stoneguard_plate`, `marrow_keep_plate`).

**Best-in-slot specialisation (verified model):** 16 bosses resolve to only 7 distinct best weapons, and `spear_10` wins 9 of them (it reaches stab, slash and crush). Ranged or magic wins only against `ashen_widow`, `hollow_prophet`, `gaunt_below`, `vorlag`. Armour sets differ by incoming style (crush 4, slash 4, magic 3, ranged 1 distinct best sets), so armour specialisation exists but weapon specialisation is thin (caveat: model-based; the vorlag magic pick at L100 is a model outlier worth checking).

## 4. Skills

XP curve (verified): L50 = 117,286 XP (0.98% of cap), L75 = 1.19M (9.9%), L90 = 4.76M (39.7%), L99 = 10.94M (91.2%), L100 = 12.0M. About 60% of L100 XP is earned after L90.

**Time-to-level estimates (ESTIMATES: upper-bound speed, free-action rates, `XP_RATE` multipliers, gather rates from `sims/baseline.rates.json` for mining/forestry and an assumed 15 per minute elsewhere; farming bound by real-time growth):**

| skill | L50 h | L75 h | L100 h | skill | L50 h | L75 h | L100 h |
|---|---|---|---|---|---|---|---|
| mining | 1.0 | 5.1 | 21.1 | farming | 2.5 | 12.8 | 92.7 |
| smithing | 0.6 | 4.0 | 25.6 | survivalist | 0.5 | 2.8 | 16.9 |
| forestry | 0.5 | 2.4 | 15.9 | herblore | 0.5 | 3.6 | 25.9 |
| woodcraft | 0.4 | 3.1 | 22.1 | construction | 0.7 | 4.5 | 15.5 |
| hunter | 0.4 | 2.3 | 15.3 | crafting | 0.4 | 2.6 | 21.5 |
| fishing | 0.4 | 2.1 | 13.1 | edge | 1.3 | 8.1 | 59.7 |
| cooking | 0.4 | 2.7 | 20.8 | vigour | 1.2 | 6.6 | 46.6 |
| ward | 1.3 | 8.0 | 65.0 | draw | 1.5 | 8.4 | 62.9 |
| faith | 3.1 | 17.1 | 86.7 | vitality | 4.2 | 23.9 | 167.7 |

Bounty, thieving and agility are not modelled (unmodelled, outstanding). The early game is very fast (L50 in about an hour for most gathering and crafting skills), which supports "rapid early progression"; the long tail is a combat-skill grind.

**Dead levels (verified):** thieving has no unlock after L60 (40 dead levels, L61-100); draw and faith have 21 dead levels from L79; the longest runs elsewhere are 11 to 19 (smithing from L9 is 11, agility from L21 is 19). Vigour has a single unlock (L100) and vitality two (L40, L100) and are stat-only, so they are excluded from the finding.

**Cross-skill graph (verified, edges are recipe/link counts; full list in JSON):** the dependency web is real but lopsided. Top edges: gold(shop) to construction 726, crafting to construction 247, combat to construction 230, thieving to construction 186, smithing to construction 132, combat to crafting 100, combat to smithing 74, smithing to combat 65, crafting to combat 59, cooking to combat 43. Construction is a sink for almost every other skill but outputs only 2 items to other skills and mostly cosmetic furniture (comfort only sets `home_*` flags, `worldCore.ts:4560-4570`; beds and rooms are the functional exceptions).

Skills with thin reasons to exist beyond a number (inferred from the reasons table): **bounty** and **agility** produce no items and feed no skill (they have service rewards: shops, guides, obstacles); **thieving** feeds 3 skills with 4 items; **woodcraft, cooking, herblore** feed combat only, which is fine. No finding is raised for service skills. The standard recommendation (inferred): do not add skills until bounty, agility and thieving have depth past L60.

## 5. Bosses and monsters

Roster (verified): 85 monsters, levels 0-9: 7, 10-19: 7, 20-29: 12, 30-39: 10, 40-49: 7, 50-59: 8, 60-69: 17, 70-79: 5, 80-89: 5, 90-99: 4, 100+: 3. Weakness styles: slash 20, ranged 29, stab 29, crush 26, magic 8; every monster has at least one weakness entry. Attack styles: crush 21, slash 19, stab 17, magic 13, ranged 9, melee 6.

**Boss chain (verified):** quartermaster_brann L23, ashen_widow 35, hollow_warden 38, bog_warden 42, green_baron 58, spine_warlord 60, hollow_prophet 62, boneman 69, marrow_keeper 72, greyback 88, ashen_wyrm 90, pale_warden 92, delve_horror 95, dread_ferryman 98, gaunt_below 110, vorlag 125. Gaps of 16 levels (42 to 58) and 16 levels (72 to 88) have no boss.

**Expected kills (verified, from drop tables):** to first unique ranges 2.5 (vorlag) to 17.2 (greyback); to the full unique set ranges 37 (delve_horror) and 51 (pale_warden) up to 1,004 (ashen_wyrm) and 1,051 (vorlag); `hollow_warden` 558 and `bog_warden` 508. Boss milestone kills are 10/25/50/100/250.

**Bosses whose drops are not upgrades (BOSS_DROP_NOT_UPGRADE, verified, 13 of 16):** a boss drop is judged against the best standard (non-boss, non-rare) item for its slot. Real upgrades are limited to: `widow_staff` and `ashen_witch_hat`; the greenhood set (hood, cloak, chaps) and `baron_longbow`; `coldbone_bow`; `prophet_staff`; `wyrm_helm/body/legs`; and the capes `cloak_greyback` and `mantle_of_the_below`. Everything else from hollow_warden, bog_warden, spine_warlord (except coldbone_bow), boneman, marrow_keeper, pale_warden, delve_horror, dread_ferryman, gaunt_below and vorlag (weapon and shield) is at or below the standard ceiling (for example `orun_reaver` 0.66x, `bonesaw` 0.59x, `gaunt_maul` 0.62x, `horror_lantern` 0.13x, `pale_mask` 0.17x). Caveat: the ceiling assumes crafting is not binding (`armor_10` needs Smithing 97), so some of these may be genuinely better for a player below that crafting level. Even so, no boss above L70 drops a clear weapon upgrade for melee, which weakens "meaningful boss-to-boss progression".

**Boss threat (ESTIMATE, model):** bare hit chance is 0.58 to 0.76; with the best armour set it drops to 0.09 to 0.28. Armour is the main boss-survival lever. Estimated TTK is 11 to 39 s for most bosses and 96 s for vorlag; the sim fixtures (reported) give 11 to 99 s. The harness `sims/harness.ts levelMatchedPlayer` picks gear by `def.tier ?? 0`, which can pick weaker armour than the strongest wearable (for example `armor_9` instead of `marrow_keep_plate`), so fixture TTKs may overstate difficulty (reported/inferred).

## 6. Crafting and economy

Verified: 294 recipes, **116 with negative value-add** (output sells for less than its inputs; mostly tools, which is fine if XP is the point, for example `forge_pick_10` loses 1,590 coin of value). Faucets and sinks are in the JSON.

**Shop arbitrage (verified, 10 items buyable below sell):** `redrun_chowder` buy 30 / sell 320, `glass_flask` 10 / 90, `sinew` 7.3 / 65, `arrow_ashiron` 0.12 / 40, `charcoal`, `glass_vial`, `battle_ration`, `arrow_knucklestone`, `cooked_meat`, `bonemeal`. These are free-money loops if the shop stock is unlimited or restocks; whether a stock cap or rate limit makes them harmless is outstanding. 47 items are gold-sale-only.

## 7. Combat (verified from `worldCore.ts`)

Effective level = `max(1, floor(level * stance)) + 8`; attack roll = effective level x (bonus + 64); hit chance (`accuracyFrom`) = `a>d ? 1-(d+2)/(2(a+1)) : a/(2(d+1))`; max hit = `max(1, floor((0.5 + effStr*(str+64)/640) * 9))`; damage is uniform 0..max. Monster defence roll = `def*30+500`, monster attack roll = `acc*30`. Weakness exploit: accuracy x1.5, max hit x1.4. Bosses deal x0.6 off-style damage; elites (>=L40 with a weakness) x0.85; non-boss monsters deal x1.4 damage. Specials multiply by stab 1.55, slash 1.75, crush 1.4, ranged 1.75, magic 1.8. Basic bolt factor 0.55. Stance modifiers: edge acc 1.15 / dmg 0.92, vigour dmg 1.12, ward acc 0.9 / dmg 0.82 / def 1.25, controlled acc 1.05 / dmg 1.02 / def 1.08. Hardcoded item perks outside the stat system: `bounty_helm` (`:8020`), `pale_greaves` (`:8663`, `:8955`), `barrow_king_signet` (`:8144`), `drowned_seal` (`:3729`), `storm_mantle` (`:6195`), skill capes (`:289-307`).

What bonuses do (inferred from the formulas): accuracy and strength bonuses are heavily diluted by the +64 base; defence bonuses scale the monster's hit chance sharply, so armour is the strongest equipment lever and weapon tiers are the weakest. This is consistent with limited gear power creep and with the 7-weapon specialisation finding.

## 8. Save and ID safety list (verified, `src/core/save.ts`, `SAVE_VERSION=1`, empty migration table)

Never rename, delete or renumber: all 710 item ids (inventory, bank, equipment, home storage, placed furniture, collection log), 21 skill ids, 49 quest ids, 172 content-referenced story flags (plus core flags `mastery:<skill>:<n>`, `pz_*`, `key_*`), monster ids used for `bossKills`, and `attackOptionByType` (an **index** into `WEAPON_STYLES` lists: do not reorder). Also coupled, and a hidden trap: **65 items get their wield level only from the `_<n>` id suffix** (`tierFromId` / `equipRequirement`), and **weapon family comes from the id prefix** (`wepTypeOf`), so renaming `sword_/dagger_/spear_/hammer_/claymore_` ids silently changes requirements and attack options. Any rebalance must edit stats, requirements and sources by data only and add new ids rather than reusing old ones.

## 9. Ranked findings

| rank | code | class | headline |
|---|---|---|---|
| 1 | AMMO_INERT | verified | 7 ammo items contribute 0 ranged accuracy/strength (`worldCore.ts:2311-2315`) |
| 2 | ORPHAN_ITEM | verified | 11 items with no source (see section 2) |
| 2 | SHOP_ARBITRAGE | verified | 10 items buyable below sell value |
| 3 | REDUNDANT_GEAR | verified | 40 items never a useful rung (`armor_1..10` under `marrow_keep_plate`) |
| 3 | UNGATED_BOSS_GEAR | verified | 9 boss-only items with no equip requirement |
| 3 | PRAYER_BONUS_INERT | verified | `prayer` stat on 67 items does nothing (`worldCore.ts:2321`, `hud.ts:2327`) |
| 3 | BOSS_DROP_NOT_UPGRADE | verified | 13 of 16 bosses drop gear at or below the standard ceiling |
| 3 | DEAD_LEVELS | verified | thieving 40, draw 21, faith 21 dead levels |
| 4 | NO_SINK | verified | 35 items |
| 4 | NEGATIVE_VALUE_RECIPE | verified | 116 recipes |
| 4 | ID_SUFFIX_COUPLING | verified | 65 items |
| 5 | DOMINATED_STEPPING_STONE | verified | 33 items (acceptable) |

## 10. Gap analysis against the target experience

| target | status | evidence |
|---|---|---|
| Rapid early progression | **met** | most skills reach L50 in about 0.4 to 1 h (estimate); gear step per tier is small but level lever is large |
| Recognisable standard equipment ladder | **partial** | 7 tiers exist, tiers 2/7/8 missing; craftable melee stops at wield 50 with Smithing 90+ cost; tier 9 is drop-only |
| Branching midgame | **partial** | ranged and magic ladders are smooth but have large early gaps (1 to 20 to 40); melee spear dominates |
| Specialised best-in-slot gear | **weak** | 7 distinct best weapons over 16 bosses; spear wins 9; armour specialises better than weapons |
| Meaningful boss-to-boss progression | **weak** | 13 of 16 bosses drop non-upgrades; no boss between L42 and L58 or L72 and L88 |
| Durable equipment identities | **partial** | uniques exist (wyrm, greenhood, prophet, bone); many boss items are dominated by `marrow_keep_plate` and standard gear |
| Interconnected life skills | **partial** | dense web into construction and combat; hunter, mining, farming mostly feed one or two consumers; bounty/agility isolated |
| Multiple viable builds | **partial** | three styles viable; magic DPS is lower than melee in absolute power (model: staff ceiling 15.0 vs spear 34.1) and ammo is inert |
| Long-term collection and mastery | **met** | mastery stars at 25M/50M/100M XP gate the Ascendant tier; collection log exists |
| Limited power creep | **met** | gear lever 1.15x to 1.47x vs tier-1 sword; ascendant and wyrm tiers add 1.1 to 1.4x |

## 11. Art sequencing for conversion

**Wait for the progression framework** (do not mass-produce; the ladder will move): equipment art for all tiers and uniques (297 equippable items, the procedural tier palette in `gearLook.ts` is a stand-in and should stay procedural until tiers 2/7/8 and the boss-unique roster are decided); boss and elite-monster art for the 16 bosses and the 6 Act II site bosses scaled in `MONSTER_SCALE` that are not flagged `boss:true` (`deep_golem`, `barrow_king`, `vault_warden`, `drowned_magistrate`, `storm_herald`, `iron_maw`); boss-drop icons; ammo and arrow art; any new chain bosses at L42-58 and L72-88.

**Safe to convert now** (independent of progression decisions, consistent with `docs/v2/CONVERSION_PLAN.md`): terrain and tiles, resource nodes (ores, trees, fishing spots, crops), NPCs, buildings and furniture silhouettes, UI chrome and icons that are not equipment, basic non-boss monster bodies (the 87 `drawMonsterBody` cases up to L55), and effects.

## 12. Caveats

- All DPS, TTK and time-to-level figures are model estimates, not play data. Bounty, thieving and agility are not modelled.
- "Power" for armour is raw `def`; accuracy and strength bonuses on armour are not included.
- The standard-ceiling comparison assumes crafting is not binding.
- Orphans may be granted by flag or quest logic the script does not parse; confirm before deletion (do not delete in any case; ids are save-persisted).
- The harness gear choice (`def.tier ?? 0`) may bias `sims/baseline.ttk.json`.
- No recommendation here changes data; a content pass must preserve ids (section 8).

## 13. Script output and negative control

Run of `npx tsx tools/progression-audit.ts`: items 710 | equippable 297 | actions 355 | monsters 85 (bosses 16) | skills 21; orphans 11 | no-sink 35 | dominated 73 (redundant 40) | ladder flags 72; model parity OK | parse failures 0.

Run of `npx tsx tools/progression-audit.ts --inject` (a clone of live content with `zz_neg_*` defects added):

```
DETECTED  ORPHAN_ITEM flags zz_neg_orphan
DETECTED  DROP_UNKNOWN_ITEM flags zz_missing_item
DETECTED  DROP_BAD_CHANCE flags chance 1.5
DETECTED  SHOP_ARBITRAGE flags zz_neg_cheap
DETECTED  REDUNDANT_GEAR flags zz_neg_dud
DETECTED  steep ladder jump flagged for sword_zz_neg_blade
DETECTED  boss-only drop not an upgrade: zz_neg_boss in BOSS_DROP_NOT_UPGRADE
DETECTED  NO_SINK flags zz_neg_junk
DETECTED  DEAD_LEVELS flags zz_neg_skill
DETECTED  real content produces no zz_neg_ findings (no false trigger)
negative control PASSED (10/10)
```

`tsc --noEmit` reports no errors in `tools/progression-audit.ts`.
