---
title: "V2 Design Bible 22 - Economy integration"
type: spec
status: draft
created: 2026-12-18
updated: 2026-12-18
---

# 22 - Economy integration

Design only. Evidence tags: verified, sim, inferred, assumed, outstanding. Figures come from `docs/v2/generated/design/economy.json` (`tools/design-economy.ts`, `--self-test` 9/9). Gold per hour is an ESTIMATE under stated assumptions (15 gathers per minute; 30 seconds kill overhead), never measured play. All standards are PROPOSALS.

## 1. What the economy is today (verified)

| Element | Fact | Source |
|---|---|---|
| Entry of gold | Selling to shops at `marketValue = min(sell value, cheapest per-unit shop price)`, less a 2% toll (destroyed) | `worldCore.ts` around 2139 and 618 |
| Other faucets | Quest and choice gold (about 16,020 one-time plus up to 6,600 choice), thieving purses (untaxed), clue containers (20-2,000), Delve cache (4,000-7,000, 90-minute lockout), pier, lore, finds | `economy.json` `faucets` |
| Sinks | 2% toll, shop purchases, death (10% of carried gold), recall tithe (150 + 12 x combat level, waived if broke), wayfare tithe (100 + 8 x level), barber 250, house tiers (2,000 / 8,000 / 25,000 = 35,000), 4 furniture pieces (950,000 gold) | `economy.json` `sinks` |
| Missing sinks | No upkeep, repair or decay anywhere (verified) | code search |
| Grand Exchange | Server table; no fee, tax or price band in `ge_place_order` | `server/SUPABASE.md` |
| Starting gold | Code: 30 (`worldCore.ts:636`) | verified |

## 2. Findings from the generator (sim)

1. **Gatherers.** Best same-level gatherer gold per hour is about 22k (L20), 79k (L50), 194k (L80), 348k (L100); Forestry leads. Mining peaks at 247k at L100.
2. **Bosses out-earn gatherers at three points.** hollow_warden 5.52x, quartermaster_brann 6.31x, green_baron 5.75x the best same-level gatherer (30 s overhead); at 60 s overhead the ratios fall to 3.45, 4.3 and 3.68. The other 13 bosses are inside the proposed 5x ceiling.
3. **Boss gold is coin, not shard.** `worn_coin` is an always-drop stack sold at 20g each. For Vorlag, 33,344 gold per kill is about 31,000 coin and about 500 shard; coin is 60-92% of boss gold and shards 0-12%. This **corrects the earlier statement in `PROGRESSION_VALIDATION.md`** that the 10,000g shard dominates high-end boss income. That doc is untouched here; the owner or lead should amend it.
4. **Material displacement is negligible.** One kill's expected material drop replaces at most 0.6 gathering-minutes (82 material drops measured). Bosses do not displace gatherers on materials; they displace on gold only.
5. **11 shop inversions** (buy price below the sell price of the same item, or sell above buy): glass_vial, glass_flask, battle_ration, sinew, stone_block, cooked_meat, redrun_chowder, charcoal, arrow_knucklestone, arrow_ashiron, bonemeal. After the 2% toll none is profitable, so no loop exists today (sim). Matches `progression-validation.json`.
6. **Thieving** at success cap earns 1.9k to 48.7k gold per hour, below the best same-level gatherer at every level; it is not an economic risk.

## 3. Proposed standards

| Id | Standard | Today | Status |
|---|---|---|---|
| EC-S1 | Boss gold per hour is at most 5x the best same-level gatherer (30 s overhead) | 3 bosses breach | PROPOSED; tune Brann, hollow_warden, green_baron coin stacks or accept as deliberate |
| EC-S2 | Thieving gold per hour at most 1.5x best same-level gatherer | passes | PROPOSED |
| EC-S3 | One kill's material drop displaces at most 5 gathering-minutes | max 0.6 | PROPOSED |
| EC-S4 | Every rare drop has at least one consumer | 6 dead rares | PROPOSED, see section 6 |
| EC-S5 | No shop loop is profitable after the toll | holds | PROPOSED (regression guard) |
| EC-S6 | Boss loot must not invalidate a gathered input to a recipe | partly checked | PROPOSED |

Alternative to EC-S1: tune the `worn_coin` stack to cap by level. Preferred, because it changes only data. Change nothing in combat formulas.

## 4. Cross-skill interconnections (directive section 16)

State today (sim, `interconnections`): Hunter materials feed 40 Crafting recipe inputs; 14 jewellery recipes; 43 food recipes; 16 potion recipes; only 2 boss-only recipe inputs exist (uncut_emerald, redrun_pearl, one consumer each); 0 Ascendant recipes use a boss or rare input.

| Link | Today | Proposal |
|---|---|---|
| Boss components in Smithing | 2 boss-only inputs, one consumer each | Each major boss gets one component (data rows) that unlocks a smithed variant. Never the only route to base power; it is a build choice, owned by `10-equipment-ladder` and `13-boss-ladder-and-rewards` |
| Rare timber in bows | Heartoak (Forestry 80) unused by Woodcraft | LS-07 heartoak variants, `11-bis-and-horizontal-progression` |
| Hunter materials in armour | 40 recipe inputs, master leather at Crafting 68 | Keep; LS-08 alpha pelt adds a specialist top rung. Balance question: leather body def 44 beats plate `armor_5` |
| Jewellery for builds | 14 recipes; gold minable from L42 | LS-01 deep gold seam and LS-02 geode feed it |
| Food and potions for prep | 43 and 16 recipes | LS-13 boss-preparation elixirs reuse existing buff kinds |
| Construction convenience | Furniture is a gold sink and utility | Keep; add no combat power |
| Agility routes | Shortcuts exist only as obstacles | LS-27..LS-38 |
| Bounty gear | Ranked shop | Alternatives route; reward items under `13-boss-ladder-and-rewards` |

## 5. Preventing boss loot from invalidating gatherers

- A boss drop never replaces a gathered base material. It provides a **catalyst or component** (see section 4) used in addition to a gathered bar, plank or hide.
- A boss never drops tier bars, logs or ore in bulk (displacement test EC-S3).
- Gathering levels stay relevant because the recipe that consumes the component keeps its Smithing, Woodcraft, Crafting or Herblore level gate.
- The ratio standard EC-S1 caps boss gold; the generator reruns on any new drop table (a regression check, not a runtime control).

## 6. Rare drops with no consumer (verified)

ironbark_shard, ruewood_splinter, deeproot_chip, waterlogged_coin, eyeless_scale (sells 500), old_hook. Proposals: give each a role among (a) recipe input for a tier-gated component, (b) collection-log and cosmetic trophy, (c) craftable pet-tier token. Option (b) costs least and needs no balance work. Eyeless_scale at 500 gold is a cash drop; keep.

## 7. New sinks (proposals, optional)

The economy has gold sources that scale to millions but few sinks past house tiers. Candidates, each data-only unless noted: cosmetic furniture and dyes (Construction, Crafting); cape and trophy upgrade fees; Ascendant mint fees; mount accessories; a GE listing fee (**engine/server change, outstanding**). Recommendation: cosmetics first, because they remove no player power. A repair or upkeep sink is rejected: it punishes idle players and the game has none (inferred, owner decision).

## 8. Grand Exchange, offline play and integrity

- The offline economy is single-player: no trade, so inflation affects only that player's gold balance.
- The authenticated path is a server table. **DEF-15 and the validated Exchange-deposit escalation (D-031)**: deposit RPCs credit unbacked gold and items when called by the client; production state unverified (outstanding). The economy design must not depend on a client-authoritative path. Recommendation: no GE-linked progression, rewards or standards are approved until the deposit RPC is server-validated (assumption about fix; the fix itself belongs to the reliability workstream).
- Until then the GE may be treated as cosmetic and convenience trade only. A price band and fee need a server-side change and so are held behind G14.
- Guide price in `exchangeUI` uses `marketValue` (verified); keep it, so the displayed guide equals the shop toll basis.

## 9. Starting gold settlement

Code says 30 (verified); 95 appears only in docs, and a fresh profile does not reproduce it (verified in the validation record). Proposed settlement: **30 gold is canonical**. Selling the starting pickaxe_1 and rod_1 returns 64 gold after toll (94 total), which probably explains a "95" figure in older notes (inferred, not proven). To close: one clean-profile `?test=1` run reading gold on the first frame, recorded in `PROGRESSION_VALIDATION.md` section 7 (outstanding). Varath Idle starting values are outstanding and not compared here. If the owner wants 95, it is a one-constant change with save impact only for new profiles.

## 10. Open items

| Item | State |
|---|---|
| Measured (not modelled) gold per hour | outstanding; needs a bot run per level band |
| GE fee and band | outstanding, server |
| EC-S1 breaches | proposal; decide cap or accept |
| Amending the validation note on shard dominance | needs lead |
