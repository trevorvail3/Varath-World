# Varath World — interface acceptance requirements (permanent, V2)

*Established 2026-12-18 on the owner's direction. These are acceptance gates for every interface change in V2, not suggestions. A change that breaks one is not done.*

**Principle: the game world is the primary visual focus.** Menus are tools that borrow screen; they never hide the player or the thing the player is acting on.

## Requirements

| ID | Requirement | How it is verified |
|---|---|---|
| UI-1 | A fresh character starts with the Pack and every other secondary menu **closed** (phone-sized screens; desktop may keep its larger default). | `tools/layout-check.ts` boots a fresh character at each viewport and reads the dock state. |
| UI-2 | Chat starts **compact** (filter row plus the newest line), and its state is a stored preference once the player chooses. A stored choice always wins over the default. | Same tool; stored-preference case tested. |
| UI-3 | The **player's avatar is visible** and not covered by any HUD panel at start and during ordinary play, at every supported viewport and orientation. Verified by pixel/geometry measurement of the actual avatar position against panel rectangles, **not** by inference from camera maths. | `tools/layout-check.ts`: projects the player's tile to screen coordinates and tests it against every visible panel rectangle. |
| UI-4 | The camera centres the player in the area the interface **leaves free**. | Same; the measured screen position must sit inside the free area. |
| UI-5 | **No two HUD elements overlap** at start (onboarding card, chat, dock, minimap, vitals, coach banner). | Same tool: pairwise rectangle intersection. |
| UI-6 | The First Steps checklist is **compact, readable and dismissible**, and expandable to the full list. | Same tool + screenshots. |
| UI-7 | **All existing functionality stays reachable.** A collapsed panel is one tap from open. | Reviewed by opening each dock tab and the chat input after the change. |
| UI-8 | Existing player **preferences are respected**: stored log/UI-scale/zoom/brightness values are never overridden by a new default. | Test with seeded preferences. |
| UI-9 | Layout holds across **orientation changes**, browser **safe areas** and the supported viewport set (below). | Matrix run; safe-area padding present in CSS. |
| UI-10 | **Touch targets are at least 32 px** for frequent actions (44 px preferred) and never closer than 4 px apart. | Measured by the tool for the HUD controls; known exceptions are logged in the accessibility audit. |
| UI-11 | No layout regression during ordinary play: opening and closing each dock tab, shops, bank, dialogue and the crafting menu must not hide the player permanently. | Matrix run opens each panel and re-checks UI-3. |

## Supported viewport set (minimum)

| Name | Size (CSS px) | Notes |
|---|---|---|
| Small phone portrait | 360 x 640 | smallest worth supporting |
| Phone portrait | 390 x 844 | primary mobile target |
| Large phone portrait | 430 x 932 | |
| Phone landscape | 844 x 390 | |
| Small phone landscape | 640 x 360 | |
| Tablet portrait | 768 x 1024 | |
| Desktop | 1280 x 800 | |

## What is *not* covered by this standard

Physical-device behaviour (real safe-area insets, notch, browser chrome that collapses while scrolling, thumb reach) cannot be measured in headless Chromium. It stays on the owner's acceptance checklist (`docs/v2/PHYSICAL_DEVICE_CHECKLIST.md`) as **outstanding**.
