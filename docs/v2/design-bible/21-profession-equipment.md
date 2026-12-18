---
title: "V2 Design Bible 21 - Profession equipment and the gathering-tool defect"
type: spec
status: draft
created: 2026-12-18
updated: 2026-12-18
---

# 21 - Profession equipment and the gathering-tool defect

Design only; nothing here edits `src/`. Evidence tags: verified, sim, inferred, assumed, outstanding. Data: `docs/v2/generated/design/life-skills.json` (`facts.tools`, `facts.toolDefectBlastRadius`, `facts.outfits`, `facts.capes`). All recommendations are PROPOSALS. Combat equipment tiers are owned by `10-equipment-ladder`; BiS alternatives by `11-bis-and-horizontal-progression`.

## 1. Tool ladder (verified)

Wield levels come from `TOOL_TIER_REQS=[0,1,5,10,20,25,30,35,40,40,50]`; swing multipliers from `TOOL_TIER_SPEED=[1,1,.93,.86,.78,.72,.66,.6,.55,.5,.45]`. Existing tiers: 1, 3, 4, 5, 6, 7, 9, 10 (rods 1, 3, 4, 6, 9, 10).

| Tier | Wield level | Swing x | Pickaxe (shop / smith) | Hatchet (shop / smith) | Rod (shop / craft) |
|---|---|---|---|---|---|
| 1 | 1 | 1.00 | 20g / start | 20g / start | 65g / Crafting 5 |
| 3 | 10 | 0.86 | 104g / Smithing 22 | 104g / Smithing 21 | 130g / Crafting 20 |
| 4 | 20 | 0.78 | 950g / Smithing 32 | 950g / Smithing 31 | 240g / Crafting 40 |
| 5 | 25 | 0.72 | none / Smithing 45 | none / Smithing 46 | none |
| 6 | 30 | 0.66 | 4,200g / Smithing 62 | none / Smithing 61 | none / Crafting 55 |
| 7 | 35 | 0.60 | none / Smithing 75 | none / Smithing 76 | none |
| 9 | 40 | 0.50 | none / Smithing 90 | none / Smithing 89 | none / Crafting 70 |
| 10 | 50 | 0.45 | none / Smithing 92 | none / Smithing 91 | none / Crafting 90 |

Observations (verified or sim):

- Tier 10 swings 2.22x faster than tier 1, but the throughput gain is smaller because node respawn dominates: closed-form model 1.35 to 1.52x (sim); fixture runs 1.32 (L50) and 1.38 (L100) for mining, 1.56 and 1.24 for forestry (reported, about +/-10% noise).
- Respawn is 57-73% of the cycle at tier 10 (sim), so the next tool tier gives diminishing returns. Proposal: tiers above 7 should add a **secondary** benefit (a bonus roll or lower node depletion), not more swing speed, so late tools stay desirable without raising raw rates (axis: yield, not XP).
- Price gaps: rods stop at 240g from shops; tier 5 and 7 have no shop route, only smithing. A shop-free late ladder is deliberate and acceptable (inferred).

## 2. Skilling outfits and capes (verified)

| Item set | Claim | Reality |
|---|---|---|
| Gathering outfits (mining prosp_, forestry lumber_, fishing angler_, farming farmer_) | +0.5% XP per piece, 5% for the set | No code reads `xpPct`; outfits are cosmetic and inert |
| Capes | 22 capes | Only mining cape (ore x0.85 time), fishing cape (+6% pier), and varath and ironvale max capes have perks; no Thieving cape |
| Pets | 3-5% per skill | `bonus` values exist; confirm use in code before treating as live (outstanding) |

Proposal PE-1: either wire `xpPct` into `grantXp` (engine change, small, affects every save's XP rate by at most 5%) or relabel outfits as cosmetic. Recommendation: wire it **after** the XP-rate baseline in `15-simulation-and-balance-targets` is fixed, because it changes the 25-hour-to-max target. Until then document the outfits as cosmetic. Alternative: give outfits convenience perks (a small bank-free carry, one extra pack slot per piece) which do not move XP.

## 3. Profession best-in-slot alternatives (proposals)

Each profession gets two or three real choices, none strictly dominating:

| Skill | Primary tool | Alternative A | Alternative B |
|---|---|---|---|
| Mining | tier tool, mining cape (ore x0.85) | outfit with a gem find bonus | pet |
| Forestry | tier hatchet | outfit with a bonus-log roll | pet |
| Fishing | tier rod, fishing cape (+6% pier) | outfit for rare catches | pet |
| Hunter | no tool | trap set | pet (5%) |
| Thieving | none | cape LS-26 stun reduction (engine) | pet |

Each alternative must carry a tradeoff (speed versus yield versus rare chance) and pass the "no strict dominance" test in `15-simulation-and-balance-targets`.

## 4. The defect: gathering tool replaces combat equipment

### 4.1 Verified behaviour

`wieldGatherTool` (`worldCore.ts` about lines 1697-1738) finds the best usable tool in the pack or hand, **moves it into mainhand, and puts the displaced weapon into the pack slot**. Nothing swaps it back. It has two call sites (the gather start at about 1656 and the rod at about 4027; the generator's count of 3 includes the definition). Mainhand is referenced 17 times in core and 13 in client. Render picks the gather animation from `activity.kind`, not equipment. `sims/rates.ts` equips tools directly (so sim baselines would not change under options that keep the tool handling inside the function).

Player effect: any gather silently unequips a sword, bow or staff. A player who mines then fights must re-equip by hand; a new player (no weapon in the first hour) never notices, a veteran does.

### 4.2 Options

| Option | Mechanism | Save impact | Edge cases | Verdict |
|---|---|---|---|---|
| (a) Dedicated tool slot | Add a `tool` equipment slot to `EquipSlot` and equipment record; tools equip there | New field; needs a migration (`SAVE_VERSION` 1 with an empty migration table), and every 17+13 mainhand references reviewed | Existing saves with a tool in mainhand must be moved; ranged ammo and offhand interplay unchanged | Largest change; cleanest long term |
| (b) Tool-in-pack, context use | The gather uses the best usable tool from mainhand or pack **without equipping** it | None. Existing saves unchanged; a tool in mainhand just works | Pack full is irrelevant (nothing moves); need a "tool must be in pack or hand" rule | **Recommended** |
| (c) Auto-restore weapon | Remember the displaced weapon, swap back when the activity ends | Needs state: a save field, or a transient lost on reload | Interrupted by combat, logout, death, full pack; restores a stale weapon | More states, more edge cases |

### 4.3 Recommendation (PROPOSAL)

**Option (b)**, because it is the smallest safe change:

- The function becomes a stateless lookup: return the best usable tier among mainhand and pack, never mutate equipment. Remove the `You ready your...` swap, keep the message optional ("You use your X").
- No save change, no remembered state, nothing to restore on reload. The render path is unaffected because it uses `activity.kind`.
- Behavioural change for existing saves: a player who currently has a tool in mainhand (from earlier swaps) keeps it there; they re-equip a weapon once. No data is lost.
- Cost: `gearLook` may show the mainhand weapon during gathering where today it shows the tool. Check it (outstanding): a hatchet-in-hand look for forestry would be nicer; if desired, derive a transient visual from `activity.kind` only.
- Does not conflict with the starter kit (hatchet_1 mainhand, pickaxe_1 and rod_1 in the pack, no weapon).

Option (a) remains the long-term goal if the owner wants tools visible and equippable; it can be built later on top of (b) without rework because the lookup would simply consult the new slot first.

### 4.4 Tests needed (outstanding, none run)

1. A ranged character keeps the bow in mainhand after mining and woodcutting.
2. The tool speed multiplier still applies (compare rate with and without a tier-4 tool in the pack).
3. No tool anywhere: the existing "You need..." message and `false` return.
4. Pack-full edge: gathering with a full pack still works (nothing is moved).
5. The sims baseline (`sims/baseline.rates.json`) does not change; confirm `sims/rates.ts` remains valid.
6. Onboarding smoke: the first-hour bot still completes `q_ash_and_knuckle`.
7. Save round-trip: a pre-change save loads, an unchanged hash after save with no equipment mutation.
8. A save whose mainhand is a tool loads, gathers, and the tool stays equipped.

### 4.5 Save-compatibility analysis

Option (b) adds no field. Option (c) adds a field or a transient; as a field it is additive and optional, which hydrate tolerates (verified), but a stale value would restore the wrong item. Option (a) changes the `equipment` record shape and needs a registered migration step plus tests for every older save. No option here deletes or rewrites existing save data, consistent with "no destructive save changes".

## 5. Open items

| Item | State |
|---|---|
| Implementing (b) | Not authorised: G14 or an explicit owner exception required |
| PE-1 outfit decision | Owner decision |
| Pet bonuses in code | Outstanding check |
| Throughput measurement beyond fixtures | Outstanding |
