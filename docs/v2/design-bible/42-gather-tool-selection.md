---
title: Gathering Tool Selection Without Equipment Replacement (V2 Design Bible 42)
type: spec
status: draft
created: 2026-12-18
updated: 2026-12-18
---

# 42. Gathering-tool selection without replacing combat equipment

Scope: owner direction C (2026-12-18, design approved). Gathering uses a tool taken from the pack (or approved tool storage) **without** changing persistent equipment; the weapon slot is never a temporary gather state; the renderer shows the tool during the activity and the normal appearance returns by itself. Design only: nothing under `src/` changed. Evidence tags: **verified** (read from code, or reproduced in the real core), **sim**, **inferred**, **assumed**, **outstanding**.

- Prototype and tests: `tools/design-gather-tool.ts` (pure `selectGatherTool`, pure `reduceGatherTool`, 31 named tests incl. 4 negative controls; run `npx tsx tools/design-gather-tool.ts --tests`, 31/31 pass).
- Data and audit: `docs/v2/generated/design/gather-tool-selection.json`.

## 1. Current behaviour (verified in the real core)

| Fact | Where |
|---|---|
| Woodcutting, mining and fishing need a matching tool; trapping, foraging need none. | `GATHER_TOOL` `worldCore.ts:3366-3370`; `beginGather` `:1628-1676` |
| `beginGather` calls `wieldGatherTool`, which scans the WHOLE pack for the best usable tool and **assigns it to `equipment.mainhand`**, putting the previous mainhand (the weapon) into the pack slot the tool left. Nothing swaps back. A held weapon counts as tier -1, so any usable tool displaces it. | `:1697-1738`, swap at `:1733-1735` |
| The pier rod uses the same function. | `:4027` |
| Tool gate = gathering skill level vs `TOOL_TIER_REQS[tier]`; speed = `TOOL_TIER_SPEED[tier]`; no action demands a tool tier (only a skill level). | `:3376`, `:3381`; `equipRequirement` `:3421-3425` |
| `Activity` is **not persisted**: the loader resets it to idle. | `save.ts:805`, `:845` |
| No offline progress exists in the core (no accounting in `worldCore.ts`). | grep, verified |
| Every interruption goes through `clearActivity` or a fresh `player.activity = {...}`: MOVE `:2367`, INTERACT `:2380`, CANCEL `:2393`, death `:8469`, node depletion in `gatherStep`, combat start `:7336`/`:4196`. | verified |
| Renderer: the gather animation already draws a generic tool chosen from `activity.kind` (`render.ts:8660-8670`), and the avatar replaces the held weapon with `action.tool` while acting (`avatar.ts:336-343`). The only equipment read is the golden rod (`render.ts:8668`); an idle rod is drawn from `mainhand` (`gearLook.ts:255-262`). | verified |

**Defect reproduction (sim, tests T32/T33):** `sword_6` equipped, `pickaxe_3` in pack, mine a rock: afterwards `mainhand = pickaxe_3`, pack holds `sword_6`; start a fight with a rat 20 ticks later and the character is still fighting with the pickaxe. Earlier measurement: a ranged build loses 98% of its offence this way (`PROGRESSION_VALIDATION.md` section 8). Over 600 seeded random holdings the real core displaced a weapon in 81 cases (172 gathers started, 428 refused; test T31b).

## 2. Design (five lines)

1. **No mutation.** Gathering selects a tool from `equipment.mainhand` (if it is a tool), the pack (un-noted), and optionally an approved tool belt; it never moves an item. The weapon stays in its slot for the whole activity.
2. **Derived and ephemeral.** The chosen tool is stored as `Activity.toolId?: ItemId` (+ `toolSource`), set at activity start next to the existing `speedMult`, discarded with the activity by every existing `clearActivity` path. Nothing new is saved.
3. **Pure selection** `selectGatherTool(items, req, kind, skillLevel, holdings, opts)`: highest usable tier, then trophy preference (`rod_gold`), then equipped > pack > belt, then pack slot, then id (a total order, so deterministic for any ordering of the same holdings). Never the bank, never noted items, never a weapon.
4. **Renderer** reads `activity.toolId` (not equipment) to pick the tool glyph and tint, overriding the weapon only while `acting` (existing behaviour); when the activity clears, `acting` is false and the avatar draws the equipped weapon again. No event is needed for the visual; two optional events serve audio and the log.
5. **Compatibility:** Option A (equipment + pack) needs no save change; Option B (tool belt) adds one optional array field and no migration.

## 3. Data model

| Item | Type / field | Persisted | Notes |
|---|---|---|---|
| `Activity.toolId?: ItemId` | new optional field, `types.ts` `Activity` (beside `speedMult`, `:1525-1545`) | **No** (Activity resets on load, `save.ts:805`) | set in `beginGather` and in the pier branch; assign only when defined (`exactOptionalPropertyTypes`) |
| `Activity.toolSource?: "equipped" \| "pack" \| "belt"` | new optional | No | lets the UI say where the tool came from |
| `Player.toolbelt?: ItemId[]` (**Option B only**) | additive optional array, tool-kind items only, capped (suggest 3 kinds x 1 + 1 spare = 4) | **Yes** | loader: `finite/array` guard defaulting to `[]`; old saves load unchanged; an older client ignores the field (`save.ts:244-249`: unknown fields are ignored, version stays 1). Loss path: an older client drops the belt on its next save (items vanish). **If forward-compat with older clients matters, store belted tools as normal pack items and use Option A.** |
| `selectGatherTool` | pure function, new file `src/core/gatherTool.ts` | n/a | takes the registry and a requirement function (production: `equipRequirement`), so it is testable without the world |

**Recommendation:** ship Option A first. It removes the defect completely and needs no new persisted state. A belt is a convenience feature (saves pack slots) and can follow.

## 4. Intents in, events out (proposal; all deterministic, no rng, no clock)

| Kind | Name | Payload | When | Consumers |
|---|---|---|---|---|
| intent (existing) | `INTERACT`, `MOVE`, `CANCEL` | unchanged | start / interrupt | none new |
| intent (Option B) | `STOW_TOOL` | `{ slot: number }` | move a tool from the pack into the belt (rejects non-tools, duplicates of kind+tier, full belt) | UI |
| intent (Option B) | `UNSTOW_TOOL` | `{ index: number }` | belt to pack (needs a free slot; `INVENTORY_FULL` otherwise) | UI |
| event (replaces the `You ready your X` log) | `GATHER_TOOL_SELECTED` | `{ kind, toolId, source, tier }` | `beginGather` success | log line, audio, tooltips |
| event | `GATHER_TOOL_MISSING` | `{ kind, reason: "no_tool_owned" \| "level_too_low", blockedBy? }` | `beginGather` failure (replaces `TOOL_MISSING` strings; `level_too_low` names the blocking tool and the level, which today's message does not) | log, guide |
| event | `GATHER_TOOL_RELEASED` | `{ kind, toolId, reason }` with `reason` in `complete, cancel, move, combat, depleted, death, tool_lost, logout, interact_other` | wherever `clearActivity` runs for a gather activity | audio, analytics |
| event | `GATHER_TOOL_CHANGED` | `{ kind, from, to }` | the chosen tool left the holdings mid-gather (sold, dropped, noted) and another is available | log |

`WorldEvent` is a closed union (`types.ts:2608`); the four events are additive members. Renderer-only consumers must ignore unknown events (verified: the client switches on `type` with defaults - **outstanding**: confirm each `switch` has a default before adding members).

## 5. Edge-case table

"Test" names refer to `tools/design-gather-tool.ts`; "core" means a test against the real core is still **outstanding** (needs the change in `src/`).

| Case | Required behaviour | Test |
|---|---|---|
| tool missing | `GATHER_TOOL_MISSING { no_tool_owned }`, no activity, equipment untouched | T05, T22 |
| tool owned but level too low | `MISSING { level_too_low, blockedBy }` naming tool and level | T10 |
| multiple tools | highest usable tier wins; deterministic under any slot order | T01, T14 (500 shuffles), T25 |
| tie on tier | equipped, then trophy (`rod_gold`) if asked, then lowest pack slot, then id | T03, T12 |
| tool in bank | never used | T07 |
| noted tool | ignored | T06 |
| tool belt present (B) / absent (A) | used only when Option B is on | T08, T09 |
| two-handed weapon equipped | irrelevant: nothing is unequipped; the avatar hides the weapon only while `acting` (offhand rule unchanged) | T15 |
| inventory full | selection moves nothing, so there is no swap-room problem; only a belt UNSTOW needs a free slot. Today's swap also needs no room (in-place), so this is not a regression | T13 |
| combat starts mid-gather | `RELEASED { combat }`; weapon already equipped, so the first swing uses it (today: still holding the tool, T33) | T20, core: outstanding |
| player walks away / cancels | `RELEASED { move \| cancel }` | T20 |
| node depletes | `RELEASED { depleted }`; auto-continue is a separate feature | T20 |
| death | `RELEASED { death }`; death rules for items unchanged (tool is an ordinary pack item) | T20 |
| logout mid-gather | Activity is not saved; on load it is idle; no tool state to restore | verified `save.ts:805`; core: outstanding |
| offline resume | no offline accrual exists in this core; if one is added it must call `selectGatherTool` with the saved holdings and never mutate equipment | verified (absence) |
| tool dropped/sold mid-gather | switch to the next best (`CHANGED`) or `RELEASED { tool_lost }` | T23 |
| better tool picked up mid-gather | no flicker: keep the current tool until the next activity | T24 |
| `rod_gold` (pier trophy) | same tier as `rod_6`; wins ties when asked so the gold rod shows; `revokeGoldRodIfDethroned` (`worldCore.ts:277`) strips it from mainhand today: after the change it only ever lives in the pack | T12 |
| pier cast (`pier_spot`) | same function, kind `rod` | outstanding (core) |
| save from before the change with a pickaxe in `mainhand` | still loads; selection treats an equipped tool as a normal candidate; the player sees the pickaxe in hand and re-equips normally. Optional one-time hint on load; no repair | inferred |

## 6. Renderer and appearance layering (inferred from the verified read paths)

- `playerAction` (`render.ts:8640-8670`): replace the `equipment.mainhand === "rod_gold"` read with `act.toolId === "rod_gold"`; optionally pass `act.toolId` into `AvatarAnim.action` so the glyph can carry the tool's material tint (today gather swings are plain: `avatar.ts:341-344`).
- Layer order is unchanged: the near-arm tool replaces the held weapon only while `acting` (`avatar.ts:336-343`); shield, armour, cape and helm layers do not depend on the mainhand.
- **Intentional visual change:** an idle angler no longer holds a rod (that came from the rod sitting in `mainhand`, `gearLook.ts:255-262`). The rod appears for the duration of the activity. If the owner wants the "angler reads as angler" look back, the pose must be driven from `activity.kind === "fishing"` or a cosmetic setting, not from equipment.
- Two-handed weapons, bows and staves are hidden by the same rule; any back-slung weapon sprite is **outstanding** (not found in `gearLook.ts`, not exhaustively checked).
- Reduced motion and sound: the existing swing animation is the only cue; `GATHER_TOOL_SELECTED` gives audio a hook (doc 37).

## 7. Test plan

**Pure (written, passing, in `tools/design-gather-tool.ts`):** T01-T16 selection, T20-T25 lifecycle, T30 requirement function equals the core's `equipRequirement` for all 23 tools, T31 equivalence with the CURRENT core's tool tier over 600 seeded random holdings (172 started, 428 refused, 81 weapon displacements, so not vacuous: T31b), T32/T33 defect reproduction (the BEFORE state), NC1-NC4 negative controls (a lowest-tier selector, a mutating selector and a wrong requirement table are each caught).

**Core integration (to write with the change, `sims/gathertool.ts`, deterministic `SimClock`):**
`GT-01 weapon_survives_mining` (equipment record deep-equal after 50 ticks of mining); `GT-02 weapon_survives_woodcutting_fishing_pier`; `GT-03 combat_start_uses_weapon_immediately` (first player swing damage equals the baseline sword swing); `GT-04 activity_tool_id_cleared_on_every_clearActivity_path`; `GT-05 save_roundtrip_has_no_toolId`; `GT-06 old_save_with_pickaxe_in_mainhand_loads`; `GT-07 speed_unchanged` (gather interval identical to today for the same tool: `TOOL_TIER_SPEED` path); `GT-08 level_too_low_message`; `GT-09 two_handed_weapon_kept`; `GT-10 belt_roundtrip` (B); `GT-11 tool_sold_mid_gather`; `GT-12 events_deterministic` (same seed, same event list); `GT-13 sims/ironman.ts and sims/death.ts baselines unchanged`.
**Client:** a golden-image check that the avatar shows the weapon again one frame after the activity clears (visual QA, owner device).

## 8. Data gaps found (verified, `audit` in the JSON)

| Gap | Detail |
|---|---|
| Missing tiers | hatchet and pickaxe: no item at tier 2 or 8; rod: none at 2, 5, 7, 8. `TOOL_TIER_REQS` and `TOOL_TIER_SPEED` define those rows, so those speed steps are unreachable. |
| Rod ids are not tiers | `rod_2` is tier 3, `rod_4` tier 6, `rod_5` tier 9 (`equipRequirement` falls back to the id suffix only when `tier` is absent; tools carry `tier`, so it is correct today, but any id-suffix parsing would be wrong). |
| Ladder stall | the best tool at gathering level 50 is tier 10 and there is nothing above it for L50-L100 (51 levels) in all three kinds; further gather speed would have to come from elsewhere. |
| Cost step | hatchet_10 / pickaxe_10 need smithing 91-92 and three hearthite bars while their wield level is gathering 50; the wield gate is far below the craft gate (shop prices exist only for tiers 1, 3, 4 and pickaxe_6). |
| No tier requirement on nodes | every node is gatherable with a tier-1 tool (verified, `beginGather`); tools only change speed, so "best tool by level requirement" is purely a speed selector. |
| Non-gather "Tools" | `flint`, `pestle`, `ashforge_hammer`, `apprentice_mark_blade` carry `cat: "Tools"` but no `tool` kind; they are not covered by selection (intended: crafting tools). |
| `gold_bar` in tier-5 recipes | `hatchet_5`/`pickaxe_5` need a `gold_bar`; not checked for availability here. **outstanding** |

## 9. Not verified

The change itself (nothing in `src/` was touched), the client `switch` defaults on `WorldEvent`, back-slung weapon sprites, behaviour of aggressive monsters that start combat while the player gathers (the activity is replaced at `:7336`, which the reducer models as `combat`, but the core path was not driven), multiplayer presence (no `activity` is read by `social.ts` per grep), and the owner's choice between Option A and B.
