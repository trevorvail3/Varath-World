---
title: Interaction model audit (owner directive section 4)
type: output
status: active
created: 2026-12-22
updated: 2026-12-22
---
# Interaction audit

Line numbers refer to the branch base (before this work). Evidence is from reading the code and from the automated browser check `tools/interaction-check.ts` (desktop mouse and emulated phone touch under the net guard). That check is **not human play and not a physical-device test**.

## Already works (not rebuilt)

| Area | Evidence |
|---|---|
| Tap/click to walk, pathfinding around terrain and objects | `loop.ts:3203` `walkTo` uses `findPath`; `pathfinding.ts:112`; unreachable gives "You can't walk there" |
| Auto-approach into range for objects, loot, cook fires, shops | `loop.ts:3269` `interactObject` sends `INTERACT` with a path to an adjacent tile; `pickupAt` `loop.ts:~2870`; bow users close only to `bowReach` (5), `loop.ts:3284` |
| Default tap action per target, secondary options in menu | `defaultAction` `loop.ts:2730` (object, home station, loot, near-miss snap); shopkeeper / bounty guide / delve menus `loop.ts:2776-2800`; `openMenu` `loop.ts:3007` lists primary first, "Walk here" second, loot first |
| Right-click and long-press menu | `onPointerDown` `loop.ts:2636-2677` (330 ms hold, 12 px move-cancel); `contextMenu.ts` (scrollable, tabs, tap-vs-drag) |
| Fat-finger forgiveness | `nearestObjectAt` `loop.ts:2810` (0.85-tile radius) |
| Pickpocket never the default | `openMenu` `loop.ts:3030` |
| Pinch zoom, wheel zoom | `loop.ts:2640`, `loop.ts:543` |
| Quest tracking: pinned banner, on-screen chevron, edge arrow, tracked-quest preference | `guide.ts:282`, `loop.ts:2206-2250`, `questTrack.ts` |
| Bank: deposit-all, tabs, search, 1 / amount / all / note withdraw | `bankUI.ts:93,217,404-460` |
| Shop: buy and sell quantity pickers | `shopUI.ts:254-350` |
| Escape closes the top modal | `loop.ts:512` |

## Ranked gaps (and what was done)

| # | Gap | Evidence | Status |
|---|---|---|---|
| 1 | No visible way to disengage: leaving a fight or a long gather meant tapping ground or opening the HUD | no `CANCEL` affordance in `hud.ts`/`activeSkill.ts`; only `loop.ts:742` internally | FIXED: Stop pill (44 px), Escape also cancels (`stopControl.ts`, `loop.ts` `stopActivity`) |
| 2 | Destination marker faded after 600 ms (`MARKER_LIFE`, `loop.ts:217`) even while the walk lasted 10 s | `drawMarker` `loop.ts:1871` | FIXED: marker holds while `player.path` is non-empty, fades on arrival |
| 3 | No desktop hover feedback: no cursor change, no "Attack Rat" label, no outline | no `pointermove` hover path in `loop.ts` | FIXED: hover outline, verb + target label, pointer cursor (mouse only) |
| 4 | Long-press gave no feedback until the menu appeared; touch users could not tell a hold from a miss | `loop.ts:2670` | FIXED: progress ring after ~80 ms, haptic tick on supporting devices |
| 5 | Context-menu rows 41-42 px, close/tab buttons 40 px or less on touch | `style.css:2640` (11 px padding at 17 px), `.ctx-close` 40 px, `.ctx-tab` small | FIXED for `pointer: coarse`: rows, close buttons (all modal closes), tabs, bank Deposit-all at 44 px minimum. See standard note below |
| 6 | Quest edge arrow was display-only; the banner tap only dismissed the objective (accidental tap lost it) | `guide.ts:213`, `loop.ts:2243` | PARTIAL: tapping the edge arrow now walks toward the objective (`walkToWorldTile`). The banner-tap-dismisses behaviour is unchanged (it lives in `guide.ts`; noted below) |
| 7 | Bank: every repeat withdraw/deposit needs the keypad; "amount" always defaulted to the maximum | `bankUI.ts:462` | FIXED: one-tap 1/5/10 entries and the last typed amount; the amount prompt now starts at the last value (`bankQty.ts`) |
| 8 | Inventory slots on phones are 40 px (`style.css:2630`), below 44 px | grid `repeat(4, 40px)` at small widths | OPEN (layout change in shared HUD CSS, left for the HUD owner) |
| 9 | Banner tap permanently un-tracks the quest | `guide.ts:213-233` | OPEN: needs a two-step (tap = collapse, not dismiss); `guide.ts` not in scope here |
| 10 | No keyboard movement or interact (C2.7) | `loop.ts:511-538` only e/q/b/space/r | OPEN, owned by C2.7 |
| 11 | Crafting: station menu has tabs but no "make N" at the menu level; `Cook all` exists, other stations lack it | `loop.ts` `cookAll` only for fire/furnace | OPEN |
| 12 | Combat auto-engage onto the next target after a kill | not present; deliberate, since OSRS-style play keeps target choice with the player | NOT CHANGED (design choice: avoids automating decisions) |

## Interface standard note

`INTERFACE_STANDARD.md` UI-10 says 32 px minimum (44 px preferred); TASK_REGISTRY C2.6 says 24 px / 36 px; C3.10 and DEF-03 say 44 px. This work follows the strictest (44 px) for every control it touched or added. Existing controls not touched (inventory slots, quick bar at 32 px) still sit between 32 and 40 px, which meets UI-10 but not C3.10.

## Verification

`npm run sim:interaction` (deterministic core and helpers) and `npm run test:interaction` (browser). Shots in `docs/v2/evidence/shots/interaction-*.png` (scaled, palette-reduced).
