---
title: Equipment Ladder (V2 Design Bible 10)
type: spec
status: draft
created: 2026-12-18
updated: 2026-12-18
---

# 10. Equipment ladder

Scope: every wearable, per combat style and slot, levels 1-100. Planning only; nothing here changes `src/`, `server/` or any id. Data: `docs/v2/generated/design/equipment-ladder.json` (generator `tools/design-ladder.ts`, self-test 9 PASS incl. negative controls for craft/wield decoupling and quest-only gating).

Evidence tags: **verified** (static content), **sim** (real core via `sims/harness`), **inferred**, **assumed**, **outstanding**. "Hours" are **MODEL estimates**: sequential training of each required skill at the audit's upper-bound speed, inputs on hand; gold and gathering time for materials are not modelled. Bounty, thieving and agility are unmodelled.

## 1. Frame

| Fact | Value | Tag |
|---|---|---|
| Level cap | 100; cumulative XP share by L50 / L75 / L90 / L99 | 0.98% / 9.9% / 39.7% / 91.1% (verified, PROGRESSION_AUDIT) |
| Equipment rows | 375 rows in inventory; 277 gear rows laddered | verified |
| Tier numbers in use | {1,3,4,5,6,9,10}; **2, 7, 8 exist for no weapon/armour family** | verified |
| Styles laddered | stab, slash, crush, ranged, magic (classless: any player may wear any of these) | verified |
| Power proxy | weapons: dps at L100 vs a fixed target (sim); armour: summed defence (verified). Comparable **within** a style only | sim / verified |

Design implication: levels 51-100 carry ~99% of cumulative XP but the ordinary (shop/craft) ladder has almost nothing there (section 4).

## 2. Material families

| Material | Tiers | Items | Wield gate | Routes | Note |
|---|---|---|---|---|---|
| Knucklestone | 1 | 17 | none | shop, craft | starting kit |
| Ashiron | 3 | 17 | Edge/Ward 10 | shop, craft | first real step |
| Ribstone | 3/4 | 15 | Edge/Ward 20, Draw 40 | shop, craft | |
| Spinite | 5 | 9 | 25 | craft, monster drop | |
| Bloodore | 6 | 12 | 30 | craft | |
| Hearthite | 4/8/10 labels | 23 | 50 | craft, boss drop | ordinary top rung |
| Voidstone | 9 | 10 | 40 | monster/boss drop, craft only for tools | **drop-only gear** |
| Woods (ashwood, coldpine, greyoak, ruewood, deeproot, heartoak, stonewood) | n/a | staves, bows | Draw/Faith 10-50 | shop to craft | ranged/magic weapon ladder |

Hearthite's tier tags are inconsistent in the registry (4, 8, 10 appear); ids stay, only documentation should treat it as the top ordinary material. (verified)

## 3. Per-style ladders (weapons)

Power = dps at L100 (sim). "Acc." = accessible level: shop = wield level, craft = max(wield, recipe level), drops = not ordinary. Hours = model hours to reach the required skill levels.

### Stab / slash / crush

| Style | Ordinary rungs (id: wield / craft / dps / hours) |
|---|---|
| Stab | dagger_1 0/3/35.6/0; spear_1 0/5/36.5/0; spear_3 10/24/39.5/0.2; spear_4 20/34/41.2/0.4; spear_6 30/64/48.8/2.9; spear_10 50/94/60.3/19.5 |
| Slash | sword_1 0/4/21.4/0; sword_3 10/23/22.4/0.1; sword_4 20/33/24.1/0.2; sword_5 25/46/24.9/0.7; sword_6 30/63/26.2/2.8; sword_10 50/93/29.9/18.3; claymore_10 50/95/38.3/20.8 |
| Crush | hammer_1 0/5/19.1/0; hammer_3 10/24/20.9/0.1; hammer_4 20/34/21.9/0.4; hammer_6 30/64/25.4/2.9; hammer_10 50/94/31.8/19.5 |

Finding (verified+sim): `spear_*` reaches all three damage types and out-damages every sword/hammer rung at the same tier (spear_10 60.3 vs sword_10 29.9). Style specialists are therefore chosen for the defence-type match, not raw dps; see doc 11.

### Ranged and magic

| Style | Ordinary rungs (id: wield / craft / dps / hours) | Non-ordinary |
|---|---|---|
| Ranged | crude_shortbow 0/1/25.2; shortbow 10/10/25.8; longbow 20/20/27.2; greyoak_longbow 30/45/30.1; ruewood_shortbow 40/60/31.9; duskwood_warbow 45/75/35.5; deeproot_warbow 50/90/39.7 (11.6 h) | baron_longbow 55 (boss) 42.1; coldbone_bow 60 (drop) 39.8 |
| Magic | staff_ashwood 0/1/11.3; coldpine 10/15/12.3; stonewood 20/30/13.1; greyoak 30/45/14.4; ruewood 40/60/15.7; deeproot 50/75/17.7 (6.2 h) | widow_staff 35 (boss) 15.9; prophet_staff 55 (boss) 18.5; wraithbone_staff 60 (drop) 18.2 |

Magic dps is lower in raw terms because it casts through spell power, not weapon dps; compare within the style.

### Armour, accessories

Armour archetypes (verified, `DEFENCE_SPREAD`): plate 1.00 stab / 1.05 slash / 0.95 crush / 0.55 magic / 1.00 range; leather 0.65-0.75 melee, 1.00 range; robe 0.45-0.50 melee, 1.15 magic, 0.55 range. Plate at the same tier beats robes even against magic (verified). Ordinary body-armour defence ladder (access level: def): armor_1 0:9; leath_body 0:24; cured_body 22:55; hard_body 42:102; armor_5 52:96 (craft 25); master_body 68:172; armor_6 67:127; armor_10 97:218. Ranged/magic sets continue by shop to wield 78 (rng_body_6 def 109, mag_robe_6 def 47).

Outlier (verified): `marrow_keep_plate` has no wield or craft gate and a defence sum of 237, above every ordinary plate through armor_10 (218). It is an Act 3 quest reward (`q_the_shard_returns`, requires `act2_complete`) and a 5% Marrow Keeper drop, so the generator gives it an access level of 86 (a first draft wrongly treated it as free at level 0; fixed, with a negative control). Once owned it makes the plate ladder redundant at any level, because it is ungated: a design question, not a bug (doc 11).

## 4. Milestone table (standard kit, model hours)

Kit = best ordinary-route weapon + offhand + helm + body + legs + boots reachable by that wield band, from `milestoneKits`.

| Wield band | Melee kit (weapon / limiting skill) | Hours | Ranged | Hours | Magic | Hours |
|---|---|---|---|---|---|---|
| 0 | spear_1 / Crafting 70 (`master_*` leather set) | 2.2 | crude_shortbow | 2.2 | staff_ashwood | 2.2 |
| 10 | spear_3 | 2.3 | shortbow | 2.3 | staff_coldpine | 2.4 |
| 20 | spear_4 + shield_4 | 2.7 | longbow | 2.5 | staff_stonewood | 2.7 |
| 30 | spear_6 + helm_6/legs_6 / Smithing 66 | 5.7 | greyoak_longbow | 6.2 | staff_greyoak | 6.7 |
| 40 | spear_6 (same) | 5.7 | ruewood_shortbow | 7.8 | staff_ruewood | 8.8 |
| 50 | spear_10 + set_10 / Smithing 97 | 24.5 | deeproot_warbow | 34.8 | staff_deeproot | 29.4 |
| 62-78 | no change (ceiling) | 24.5 | no change | 34.8 | no change | 29.4 |

Findings:
- A level-0 player can reach a full leather kit (`master_*`, defence sum 172 on the body) in about 2 model hours because the set (Crafting 68-70) has no wield gate (verified). Body armour is **ahead of the weapon curve** early.
- The step to wield 50 costs 4-6x the previous step (5.7 h to 24-35 h): the first real wall (model).
- Nothing ordinary exists above wield 50 for weapons, and bands 62/78 are identical to 50. Voidstone (tier 9) is drop-only.

## 5. Hour-to-unlock by slot (access gaps)

Gaps are measured in access levels (what a player feels).

| Slot | Access levels | Top | Levels above ordinary ceiling | Biggest jumps |
|---|---|---|---|---|
| Melee mainhand | 0,10,20,22,24,32,34,44,46,62-65,92-95 | 95 | 5 | 46->62, 65->92 |
| Ranged mainhand | 0,10,20,45,60,75,90 | 90 | 10 | 20->45, 45->60, 60->75, 75->90 |
| Magic mainhand | 0,10,20,45,60,75 | 75 | 25 | 20->45, 45->60, 60->75 |
| Offhand | 0,10,20,45,48,64,70,94 | 94 | 6 | 20->45, 48->64, 70->94 |
| Helmet | 0,5,10,20,22,25,35,42,45,61,62,65,68,78,91 | 91 | 9 | 45->61 |
| Body armour | 0,5,10,20,22,25,42,45,52,62-68,78,86 (quest plate),97 | 97 | 3 | 25->42 |
| Legs | 0,5,10,20,22,25,42,45,50,62-68,78,96 | 96 | 4 | 25->42, 78->96 |
| Boots | 0,5,10,20,22,40,42,43,50,60,62,68,78,90 | 90 | 10 | 22->40 |

Craft/wield decoupling (verified): `sword_10`, `armor_10`, `spear_10` wield at 50 but need Smithing 93-97; `deeproot_warbow` wield 50 but Woodcraft 90; `neck_orun` Crafting 92; `arrow_hearthite` Woodcraft 90. The ladder is gated by the **recipe**, not the wield level, for most late rungs. Whether this is deliberate pacing is outstanding (owner decision).

## 6. Ordinary routes and rare-drop independence

Ordinary route = shop or craft with no drop dependency. Per slot above, 23 of 36 helmets and 23 of 33 body armours are ordinary; weapons 11/16 (stab), 11/18 (slash), 5/9 (crush), 7/10 (ranged), 6/10 (magic) (verified). Every style has a complete ordinary kit at every stage from L10 to L100 (doc 11 composite viability, sim). Rare drops are optional upgrades only (doc 14).

## 7. Fixes as data/proposals

| Id (proposed) | Defect | Smallest safe fix | Evidence |
|---|---|---|---|
| DEF-A1 (lead assigns) | All 7 arrows give 0 ranged accuracy/strength. Arrows carry `acc`/`dmg` but no `ranged` flag, so `deriveEquipBonus` takes the melee branch and `equipBonusTotal` discards it. | Data only: mark the four arrows with stats `ranged: true`; give ribstone/bloodore/voidstone arrows stats (proposed 12/12, 18/13, 23/15). Alternative with no items.ts edit: derive ranged for slot `ammo` in `deriveEquipBonus` (one line). No id change, no save migration. | verified + sim |
| DEF-A2 (lead assigns) | `wieldGatherTool` swaps the tool into mainhand and never swaps back; a ranged build fighting after gathering loses ~98% of offence. | Option C: remember `player.prevMainhand` (additive field) and restore on gather end or combat start. Option A (dedicated tool slot) is the long-term shape but needs a migration. Acceptance test: equip, gather 3, fight; repeat with a full pack and after reload. | verified |

Ammo counterfactual (sim, in-memory patch restored): with the proposed stats, `baron_longbow` dps vs `stone_crawler`, L100, 4 seeds x 60 s:

| Ammo | dps now | dps with fix | Relative to knucklestone (fixed) |
|---|---|---|---|
| all 7 arrows | 36.71 | n/a | identical (defect) |
| knucklestone | n/a | 38.26 | 1.04 |
| ashiron / resin | n/a | 39.95 | 1.09 |
| ribstone | n/a | 40.52 | 1.10 |
| bloodore | n/a | 40.92 | 1.11 |
| voidstone | n/a | 41.48 | 1.13 |
| hearthite | n/a | 41.89 | 1.14 |

The fixed spread is 14% between worst and best arrow, inside the proposed rule of restraint (ammo contributes below ~15% of a top bow's dps). This does not alter any combat formula; it restores intended data.

## 8. Proposed ladder shape (for owner decision)

PROPOSAL: keep the existing 1.2-1.3x step-per-rung pattern and extend it; do not add a new material system.

| Band | Proposed addition | Form |
|---|---|---|
| Wield 55-95 | One ordinary rung every ~10-15 levels per style using existing materials (voidstone, hearthite, deeproot) and tier numbers 7 and 8 | recipe + gated shop data |
| Tier 9 | Give voidstone gear a craft route from the existing voidstone bar | data |
| Ranged/magic weapons | Fill the gaps 20->45->60->75->90 | data |
| Late recipes | Align recipe level to wield level (or document "craft later than wield") | data |

Alternatives considered: (a) raise level caps of gear (rejected: formula/level-lever change); (b) add a new late material (rejected: new skills/materials, bespoke work); (c) leave as is and rely on boss gear (rejected: violates no mandatory rare-drop dependence).

## 9. Gaps and prioritised proposed changes

| Rank | Id | Change | Form | Risk | Evidence |
|---|---|---|---|---|---|
| 1 | L-1 | Extend the ordinary ladder above wield 50 (step ratio <= 1.2-1.3x per rung, sim-gated) | data | balance | verified |
| 2 | L-2 | Resolve craft/wield decoupling (align or document) | data | low | verified |
| 3 | L-3 | Ammo derivation fix DEF-A1 | data | low | verified+sim |
| 4 | L-4 | Gathering-tool swap fix DEF-A2, option C | behavioural | low-medium | verified |
| 5 | L-5 | Give tier 9 (voidstone) an ordinary craft route | data | low | verified |
| 6 | L-6 | Fill ranged and magic weapon gaps (1-20, 50-100) | data | low | verified |
| 7 | L-7 | Mark dominated stepping stones as intentional; quest plate as outlier; never delete (ids persist in saves) | document | none | verified |

Outstanding: owner approval, G14 gate, a sim acceptance run (doc 15) before any of L-1/L-5/L-6 ships. Hours remain model estimates until human play data exists.
