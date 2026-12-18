---
title: Legendary and Named Item Identity (V2 Design Bible 12)
type: spec
status: draft
created: 2026-12-18
updated: 2026-12-18
---

# 12. Legendary and named item identity

Scope: every named, rare, boss, quest or one-off item. Data: `docs/v2/generated/design/legendary-identity.json` (generator `tools/design-legendary.ts`, self-test 8 PASS incl. negative controls for lore status and visual hooks). Fields come from content (`items.ts`), the validated inventory, `bis-matrix.json` and `acquisition-times.json`. Evidence tags: **verified**, **sim**, **inferred**, **outstanding**. All remedies are **proposals**; ids never change, nothing is renamed, no source file is modified.

## 1. The nine identity fields and how each was audited

| Field | Source | Audit result |
|---|---|---|
| 1 Canonical identity (id, name, category, rarity) | content | all 140 present (verified) |
| 2 Lore / origin | `items.ts` `lore` reference and `description` | 48 have a lore reference; 92 have a description only; 0 have neither (verified) |
| 3 Visual | by-id hooks in `gearLook.ts`, `itemIcon.ts`, `render.ts`, `avatar.ts`; id-prefix metals in `gearLook.ts:66-67` | 40 have a bespoke visual; **89 wearable items have none** (look inferred from the material/tier ladder) |
| 4 Acquisition | inventory sources and chances | all present (verified) |
| 5 Intended stage | inventory `intendedStage` (derived from the lowest source level) | all present (verified, derived) |
| 6 Primary advantage | acquisition-times class and max sim gain | 2 optional upgrades, 16 specialists, 63 identity-only (no sim power role), chase/prestige for pets, unclassified for ascendant/capes/mounts (outside the sim rule) |
| 7 Tradeoffs | wield requirement, two-hand, attack interval, weakest defence | only stated in data for weapons and armour; none stated for pets, mounts, jewellery |
| 8 Relevant encounters | `bis-matrix.json` near-best lists | 33 items are near-best somewhere in the sampled matrix |
| 9 Long-term usefulness | dominance by stage | see section 3 |

Scope rule: rarity rare or legendary, or acquisition class boss drop, quest, rare roll, one-off world find or code grant. 140 items (81 by rarity, the rest by class). "Lore reference" means the item names a boss or codex entry (e.g. `green_baron`, `barrows`, `marrowvault`, `delve`), not that the text is good.

## 2. Family table

IS = identity-only (no sim power role), Spec = specialist, Opt = optional upgrade, Chase = pet or mount. Lore = lore-reference count / items. Vis = bespoke visual count.

| Family | Items | Lore | Vis | Class mix | Stage | Primary advantage and tradeoff | Encounters (near-best) | Long-term |
|---|---|---|---|---|---|---|---|---|
| Greenhood set (Green Baron) | 4 | 4/4 | 0 | 4 IS | L55 | no sim edge; looks and lore only | hood/cloak/chaps near-best in 3-4 encounters at L60 | dominated later |
| Baron's Yew (`baron_longbow`) | 1 | 1/1 | 0 | Opt | L55 | +39.8% max over ordinary ranged; two-handed, 2,400 ms, Draw 55 | 18 | stays best ranged L60-L100 |
| Prophet's Regalia | 4 | 4/4 | 0 | 4 IS | L55 | none in sim | 3-4 each | dominated later |
| Prophet's Staff (`prophet_staff`) | 1 | 1/1 | 0 | Opt | L55 | +18.5% over ordinary magic; two-handed, 2,600 ms, Faith 55 | 18 | stays best magic L60-L100 |
| Ashen Widow (`widow_staff`, `ashen_witch_hat`) | 2 | 2/2 | 0 | Spec + IS | L35 | `widow_staff` +46% magic at L40 only | 6, 8 | staff dominated after L60 |
| Bone set + `bonesaw` | 5 | 5/5 | 5 | 2 Spec, 3 IS | L60 | `bone_helm`/`bone_legs` +21-42% vs stab/ranged; the set is the **only boss family with a distinct look** | 6 each (2 pieces) | helm/legs near-best L60 |
| Wyrm set (Ashen Wyrm; a subset of the two legendary rows below) | 5 | 5/5 | 5 | 4 Spec, 1 IS | L75 | `wyrm_body`/`wyrm_legs` -64% damage taken (L100); weakest vs magic 45 | 10+ | best L80-L100 vs crush/ranged |
| Legendary armour (hollow warden, spine warlord, marrow keeper, bog warden, wyrm) | 14 | 14/14 | 4 | 8 IS, 6 Spec | L38-L125 | `greymail_plate` +37%, `stoneguard_plate` +21%, `ashward_shield` +12% in niche | 0-11 | most dominated by `master_*`/`armor_10` |
| Legendary weapons (blade_of_graves, marrow_flail, orun_reaver, coldbone_bow, hunger_fang, gaunt_maul, wyrm_blade, stalker_fangs, wraithbone_staff) | 9 | 9/9 | 1 | 7 IS, 2 Spec | L38-L100 | `marrow_flail` +41% (crush vs heavy armour); `wyrm_blade` +12% | 0-5 | mostly dominated by `spear_*` |
| Endgame boss items (pale_mask, pale_greaves, horror_lantern, cloak_greyback, mantle_of_the_below, sealbreaker_bulwark; overlaps the capes row by one) | 6 | 3/6 | 0 | 1 Spec, 5 IS | L77-L100 | `pale_greaves` slam x0.9 (only slam mitigation) | 8-9 for greaves | greaves best boots L80-L100 |
| Underway trails (wayfarers_hat, pale_cuirass, pale_legwraps, pale_treads, mantle_underking) | 5 | 0/5 | 0 | IS | L1-L92 | cosmetic-leaning; events only | 3-4 | none |
| Capes (ending capes, storm_mantle, hunters_cloak, houndhide_cloak) | 8 | 1/8 | 0 | mostly unclassified | L1-L88 | `houndhide_cloak` best cape L60-L100 | 5-15 | strong |
| Ascendant set (5 weapons, 5 armour) | 10 | **0/10** | 0 | prestige | L100 | +7.5% to +9.6% over ordinary (doc 11) | none (mastery excluded from stage sweeps) | permanent |
| Gathering outfits (4 skills x 4) | 16 | 0/16 | 0 | IS | L1 | `xpPct` 0.5% per piece (profession) | n/a | permanent in profession play |
| Boss pets (13) and skill pets (16) | 29 | 3/29 | 27 | chase / prestige | L1-L125 | companions; no stat claim | n/a | collection |
| Mounts | 9 | **0/9** | 0 | chase | L1-L125 | `meta.perk` data (gather extra, offline boost, etc.) | n/a | utility |
| Jewellery (7 rings/charms/signets) + founder items | 9 | 3/9 | 2 | IS | L1-L98 | none in sim | 0 | none |

Observed (verified): **only 12 wearable items have any bespoke look**: the bone set and `bonesaw` (5), the wyrm set (5), `delvers_lantern` and the founder cape. The other 28 of the 40 bespoke hooks are pets and companions. Every other boss set is drawn from the material/tier ladder, so a Greenhood hood and a plain helm of the same tier are indistinguishable in the worn layer.

## 3. Items lacking identity (by gap)

| Gap | Items | Evidence |
|---|---|---|
| No lore reference, wearable | `watchmans_buckler`, `watchmans_sallet`, `bounty_helm_g`, `hunters_cloak`, `pale_mask`, `pale_cuirass`, `pale_treads`, `boot_9`, `armor_9`, all Ascendant (10), gathering outfits (16), arrows (3), jewellery without lore | verified |
| No lore reference, collectible | all 9 mounts, 16 skill pets, 10 of 13 boss pets | verified |
| No distinct visual, wearable | 89 items including every Greenhood, Prophet, legendary-armour and legendary-weapon item except the bone/wyrm/bonesaw hooks | verified |
| Identity-only and dominated (needs a non-stat reason to wear) | 63 items, including `marrow_keep_plate` (ungated), `cloak_greyback` (dominated at L80, L100), `hunger_fang` (no sim role: a wield-85 "finest stabbing blade" that `spear_10` out-damages) | sim |
| Lore/stat mismatch | `hunger_fang` is described as the finest stabbing blade in Varath; the sim finds no role for it. `pale_greaves` is described as UNIQUE and is the only slam mitigation, so its identity and its stat agree | verified + sim |

Note the data caveat: the sim only measures the five encounter classes and three styles in doc 11. "Identity-only" means **no sim power role**, not "worthless"; it is a flag for design attention.

## 4. Proposed reusable special-effect definitions

Existing precedent (verified): pets, mounts and gathering outfits already carry their effects as `meta.*` data (`meta.petSkill`, `meta.perk`/`perkAmt`, `meta.skillBonus`/`xpPct`), while gear specials such as `pale_greaves` are **hardcoded by id** in `worldCore.ts` and `gearLook.ts`. Proposal: extend the `meta` pattern to combat gear so no bespoke per-item code is added. Six definitions (JSON `proposedEffectDefinitions`):

| Definition | Parameters | Precedent | Cap |
|---|---|---|---|
| `fx.slam_reduction` | mult 0.85-0.95 | `pale_greaves` x0.9 | doc 14 S-10: not below 0.9 |
| `fx.style_affinity` | one damage type, accuracy <= +5% | specialist stat-only today | inside specialist band |
| `fx.family_bane` | one monster family, damage <= +10%, nothing elsewhere | boss weaknesses | tradeoff mandatory |
| `fx.grace_economy` | cast cost x0.9-1.0 or regen <= +10% | Grace pool grows with Faith | no extra damage |
| `fx.gather_yield` | skill, 2-8% | outfit `xpPct`, `gatherBonus` | existing range |
| `fx.cosmetic_trail` | cosmetic layer, approved palette ramp | R3 layer 3 | never needed for readability |

Rules: effects are **data on the item**, evaluated by one generic handler; no effect changes a combat formula; each effect must name its tradeoff (doc 14 S-2); the effect set is closed (new effects need approval). Alternatives considered: per-item scripts (rejected: bespoke code), no effects at all (rejected: removes the only route to distinctive play without power creep).

## 5. R3 Visual Bible coordination

R3 (`docs/v2/visual-bible/04-characters.md`) fixes three layers: base appearance, worn equipment (significant items need a recognisable silhouette, not a recolour), and earned cosmetic/prestige appearance (cosmetic only). Equipment look keys follow item ids (never renamed). Proposals for the equipment layer contract:

| Item | Silhouette class (proposed) | Basis |
|---|---|---|
| Greenhood set | hooded, short cape, black-yew longbow with a long limb | lore text |
| Prophet's set | long robe, bone-headed staff with a shard | lore text |
| Ashen Widow | witch hat, besom staff with a wax knot | lore text |
| Bone set | exposed bone pauldron, `bonesaw` | exists (BONE metal) |
| Wyrm set | scaled, forward-swept shoulder | exists (DRAGON metal) |
| Pale / Underway | mask, plate greaves | lore: "UNIQUE" |
| Marrow-keep plate | pale heavy plate, bulkier silhouette | lore text |
| Ascendant (prestige) | cosmetic-layer aura only | R3 layer 3 |

Silhouette classes by slot (helm: hood / full helm / crown / mask / hat; shoulder: none / pauldron / mantle; cloak: short / long / mantle; weapon: short / long / two-hand / staff-tip; shield: buckler / round / kite / tower / lantern). Art (painter work) is **out of this bible's scope and not approved**; this is the data contract only. Production scales bosses 1.4-2.1x (R3 04, known conflict with the pixel-size rule); boss-dropped items inherit that problem only if drawn on boss sprites, which they are not.

## 6. Gaps and prioritised proposed changes

| Rank | Gap | Change | Form | Evidence |
|---|---|---|---|---|
| 1 | 89 wearables without a distinct look | Assign a silhouette class per family via data (section 5); art follows approval | data + art | verified |
| 2 | 92 items have a description but no lore reference | Add lore references (codex ids) to the 10 Ascendant, 9 mounts, 3 Underway items, and the boss sets that lack one | data | verified |
| 3 | 63 identity-only items | Give each a stated non-stat reason (set bonus, collection, cosmetic) or accept them as collection items | data | sim |
| 4 | Gear specials are hardcoded by id | Adopt the six data-driven effects; migrate `pale_greaves` first as the proof | code + data | verified |
| 5 | `hunger_fang` and `cloak_greyback` mismatch their lore | Owner decision: raise through an effect (e.g. `fx.style_affinity` stab), or reclassify as cosmetic | owner | sim |
| 6 | No tradeoffs on pets, mounts, jewellery | Document the intended role; no stat | data | verified |

Outstanding: owner approval, R3 art scope, G14 gate. The identity audit is a floor: a human reading of descriptions was not performed beyond field presence.
