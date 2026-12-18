---
title: Visual Bible 05 — interface appearance
type: spec
status: active
created: 2026-12-18
updated: 2026-12-18
---
# 05 · Interface appearance

**Behaviour, layout and mobile acceptance are governed by [../INTERFACE_STANDARD.md](../INTERFACE_STANDARD.md) (UI-1..UI-11), which wins any conflict.** This section governs how the interface *looks*. Tokens are defined in the header comment of `src/lab/styles/r-ui.ts` (the single source); do not duplicate values elsewhere.

## Two registers (never mixed)
- **Functional** (HUD, pack, gear, skills, shops, banking-style lists, crafting/workstations, tooltips, notices, settings, dialogue): walnut frame with brass corner plates, inset paper content (ink on paper), embossed buttons with a real pressed state, faceted gem bars, ribbon titles. Dense, table-like rows (strength of the old Style C) built from the same generated 9-slice art. Trades get materials, not new layouts: merchant = leather + striped awning + coin price tags; smith = soot iron + ember inlay; cook = timber + herb-green inlay.
- **Narrative** (journal, lore, world history, bestiary, regional map, discoveries): leather-bound frame, deckled vellum, serif ink, illuminated drop cap, ruled headings with ornament, wax seal, "Sealed" stamp, timeline. **Parchment is never used for functional menus.**
Examples: `ui-shop.jpg`, `ui-smith.jpg`, `ui-journal.jpg`, `ui-regionmap.jpg`, `ui-bestiary.jpg`.

## Per-panel requirements
| Panel | Rule |
|---|---|
| HUD | vitals compact, never over the player; gem bars (HP/mana/XP/progress); coin readout with icon |
| Inventory/pack | slot grid of 16 px icons at 2×; sticky action bar; selected = ring + weight |
| Equipment/skills | skill medallions (shared brass disc, distinct cream emblem per skill); stat compare with ▲▼ glyphs, not colour only |
| Shops | merchant banner with portrait; Buy/Sell tabs; item list + detail pane; price tags; compare table vs equipped; Buy button pinned; sell price shown |
| Workstations | category tabs; recipe cards with locked state (padlock, "Needs n"); requirements with ✓/✗ glyphs; stock counts; result preview; progress bar; Make/Cook |
| Dialogue | portrait + serif speaker name + choices as buttons |
| Quest journal / lore / bestiary / map | narrative register; real canon text only |
| Notifications | toasts with embedded art, stepped micro-animation |
| Settings | switches ≥ 64×44 px; sliders 44 px |

## Typography
System stacks only (no web fonts in the game). Titles/narrative: serif (`Iowan Old Style, Palatino, Georgia`); numbers/body: system sans. Scale: 12 (labels, minimum), 13 (body minimum), 14/15, 17 (titles), 22 (vellum headings). Text on paper ≥ 7:1 target (measured 8–12 ink on paper; cream on dark 11–14; accent on paper 4.9–6.6). **Production currently loads web fonts; replacing them is a conversion task (Conversion Plan).**

## Iconography
80 original 16×16 pixel icons (`ICON_IDS_BASE` + `ICON_IDS_EXT`): weapons, armour, tools, food/potions, ores/wood/fish, currency, 14 skills, quest markers, interface actions. Rule: one ramp set, 1 px top-left rim, deep-violet selective outline, 1 px drop shadow; each icon must be identifiable by silhouette in monochrome. No emoji anywhere. Example: `icons.jpg`.

## Touch and accessibility
≥ 44 px touch targets for new controls (measured 0 under 44 px in 17 panels × 3 viewports), ≥ 4 px apart; visible focus (2 px cream ring on a 5 px dark halo; gold ring on lab chrome); state never by colour alone (tick/cross, triangle, padlock, ring+weight); `prefers-reduced-motion` disables micro-animation; safe-area padding retained. **Not yet verified:** screen-reader semantics of the generated panels, pixel-level contrast of shipped panels (token-level only), small-screen shop description clipping at 360×640.
