---
title: First-hour gameplay assessment (Phase 0)
type: output
status: active
created: 2026-12-18
updated: 2026-12-18
---
# First-hour assessment

**What was done, and what was not.** Three instruments, none of them a human playtest:
1. `tools/onboarding-smoke.ts` (renamed from `firsthour.ts`; it is an **onboarding smoke test**: gate, creator, intro, primer, checklist reach a playable, unobscured state; real browser, mocked Supabase).
2. `sims/firsthour.ts`: a patient, perfectly-informed bot plays a fresh character through the real core with the client's own pathfinding: first quest, 6 min each of mining/woodcutting/fishing, first fight, sell, food, bank, save round-trip (seed 11; output `generated/first-hour.md`). It measures pacing and friction, **not fun**. Real first hours are slower.
3. Source reading of the checklist, quest copy and shop data, and real-browser opening of dialogue, furnace, anvil, shops and bank via `tools/a11y-audit.ts` (UIs open and are axe-clean apart from the accessibility findings; **taps through each UI with a human or screenshot judgement were not done**).

Evidence class: sim numbers **verified** (for that bot); judgements below are **inferred** and say so.

## The loop as played

| Step | What happens | Time (game) | Notes |
|---|---|---|---|
| Spawn at (160,163), 30 gold, 11 HP | Aldric, a furnace and a rock are within 8 tiles | 0 | Excellent proximity. |
| First quest "Ash and Knuckle": talk, mine 3 ore, smelt 1 bar, hand in | 5 taps | **0.4 min** | Fast and clean. The strongest part of the opening. |
| First fight (Footpad L4, 5 tiles away) | won in 23 s losing 4 of 11 HP with the pickaxe in hand; a rod gave the same result | 0.7 min | Winnable. Note an earlier bot died here after 18 min of gathering; outcome is sensitive to HP/state, one seed is not proof. |
| 6 min each, one tap to start | mining +19 XP, forestry +48, fishing +594 XP (9 slots filled) | 6.7 / 12.7 / 18.7 | Fishing pays 12-30x mining XP per minute in the first levels (mining 57 XP in an earlier seed, fishing 330). Gathering skills are not on one curve. |
| Walk to the general store | 50 tiles from spawn, ~16 s | 19 | Sold the pack: 30 -> 82 gold. |
| Food | Cookhouse is 2 s from the store; cooked fish 10 g | | Battle ration in the general store is locked behind `endgame_shard_destroyed`. |
| Bank | 45 tiles from spawn | | Deposit works; pack 7 -> 2 slots. |
| Save round-trip | no lossy keys | | |

Totals: **19 game-minutes, 15 taps, 0.8 min walking (4 %), pack never full for long, 0 deaths** (one fight). The first 20 minutes are nearly friction-free for a player who knows what to do.

## Is it an enjoyable, understandable loop? (inferred)

**Works:** the first quest teaches talk -> gather -> process -> deliver in under a minute; one tap starts continuous gathering, so mobile play is cheap in taps; the town is compact; the checklist gives five clear beats.

**The problems, in order of how much they would cost a real newcomer:**

1. **The checklist's last step names a creature that does not exist.** "Tap a *moor beast* to strike it": `grep` of all content finds no moor beast. The nearest real fight is a Footpad (a human outlaw) at Gallows Oak, 5 tiles away. A newcomer will look for a beast, fail, and read it as a bug. **Fixed this pass** (copy now names the Footpads and the Cookhouse); deriving it from data is still open. *Verified by search.*
2. **The checklist stops at 5 beats and skips what makes the game a game**: no step for crafting a second thing, equipping, buying, or choosing a skill to follow. After "Win a fight" the player has no direction. The first quest is a closed loop; nothing visible leads to quest 2 or a goal beyond "level things". This is the biggest design gap in the first hour (**inferred**: no human playtest).
3. **Tools are weapons, and nothing tells you.** Gathering auto-wields the tool in the mainhand (pickaxe, rod); the player never chooses a weapon, and fights with whichever tool they last used. A fresh character has **no weapon** anywhere in the first hour; the general store sells no melee weapon (its only weapons are staffs from 80 g; I did not trace where `sword_1` is obtained). This is elegant to the designer and invisible to the player. Needs one line of onboarding and a first real weapon in the opening quest line. *Verified from data; effect on players inferred.*
4. **"Eat food if your Hitpoints run low" with no food and no pointer to where to buy it.** Food exists 52 tiles away; the starting 30 gold buys 3 cooked fish but nothing says so. Max HP 11 makes a L4 foe's 2-damage hits matter.
5. **XP rate disparity (fishing ~12x mining early)** will steer every newcomer to fishing and make mining feel broken. Not a bug, a tuning decision for the Skills pass.
6. **Distances**: bank 45, general store 50, food 52 tiles from the spawn clearing; each is ~16-20 s of walking, no fast travel yet. Fine on desktop, a lot of taps/attention on a phone unless the arrow guidance is excellent (**not tested on a phone**).
7. **Inconsistent menus** (inferred from opening them): dialogue, shop, bank and workstations each use different chrome and different close affordances (`ctx-menu`/backdrop vs `shop-backdrop` vs `bank-backdrop`); crafting lives in a context menu with tabs while the shop is a panel. Cross-interface consistency is a V2 UI item.
8. **Feedback**: no measurement of floating numbers, level-up cues or sound was made. Unknown.

## Verdict
A technically solid, fast, low-friction opening with a very good first quest and a **weak middle**: nothing connects minute 1 to minute 60 except grinding. The risk is not that the first minute is broken; it is that the first twenty minutes are finished and the next forty are undirected. V2 should add (a) a genuine second-through-fifth early quest chain with a first weapon, a first purchase, a first processed item sold, (b) copy that reads from live data, (c) a visible "what next" after the checklist.

## Limits
One seed, one bot, a perfect pathfinder; no human playtest; no phone; dialogue reading time ignored; fights without food by design except as noted; deaths/respawn not exercised in the final run.
