---
title: Phase 0.5B — Medieval Pixel Fantasy: three interpretations (R1/R2/R3), selection package
type: output
status: active
created: 2026-12-18
updated: 2026-12-18
---
# Phase 0.5B: "Medieval Pixel Fantasy" in three interpretations

**Gate:** this is the owner-selection gate. No mass conversion has started and none will until you choose. Production gameplay, saves, auth and the database are untouched; the lab remains a second page (`/lab.html`) of the same build.

**Open:** `<preview-url>/lab.html` (default style R3). Chips: **Current game** · **D Original** · **R1 Classic** · **R2 Atmospheric** · **R3 Premium** (+ archived A, B, C, E). Tabs: **World** (real Varath region, tap-to-walk, fight, talk, day/dusk/night, zoom, spots incl. Ironvale gate, Old Wood, head-stream pool; scene menu also has the interiors and the old showcase court) · **Compare** (D, R1, R2, R3 rendered side by side at the same spot and time of day; the live production game loads on tap) · **Cast** (characters, creatures, all animations, four facings) · **Icons** (80 original pixel icons) · **Interface** (17 interactive panels) · **Info** (specs, 5 s / 60 s / style-switch benchmarks that run on *your* device).

Screenshots (all taken from the lab, JPEG): `generated/r-shots/` — `<style>-<spot>-<time>.jpg`, plus `r3-cast`, `r3-icons`, shop/smith/journal/region-map panels per style.
Measurements: `generated/visibility.json` (objective player/enemy/ore visibility audit), `generated/lab-perf-r.json` (perf matrix). Tools: `tools/lab-visibility.ts`, `tools/lab-perf2.ts`, `tools/lab-region-export.ts`, `tools/lab-shot2.ts`. Binding painter rules: [R_FAMILY_SPEC.md](R_FAMILY_SPEC.md).

## 1. What was built

One language, three moods. R1/R2/R3 use **the same painters** (terrain, nature, props, buildings, characters, creatures, icons, interface) and differ only through `RCfg` = palette grade + weathering/lushness amounts + light spec. That is deliberate: it is what makes a later conversion affordable (one set of art code, three grades) and it is why they share proportions, perspective, sprite rules and interface language, as the brief required.

- **The real world, not a demo.** The comparison scene is a 57×39 window of the production map (`tools/lab-region-export.ts` → `region-varath.json`): the Knuckle Hills spawn, Aldric, the Knuckle outcrop with its ore, Hill Kiln, the Gallows Oak footpads, the scramble course, the head-stream pool, the Old Wood edge and the north wall of Ironvale with the Ashforge and the Varath Vault. Scenery dressing is deterministic and clustered; mountain lions and red deer are omitted (no painter yet).
- **Terrain:** 13 kinds, every transition authored per neighbour (rounded corners, fringed edges, kerbs, banks, animated foam, contact shadows), aperiodic variants (hash pick that never repeats the left/upper neighbour + tone patches) instead of a 4-tile repeat.
- **Nature (28 kinds):** nine tree species distinguishable by silhouette, the Gallows Oak with rope and crow, Toll Stones/cairns, scramble course, ore nodes with alternating glints, fishing spots, reeds, flowers, fences that join neighbours.
- **Props (46 kinds):** market stalls, well, forge, kiln, shrine, ruins, monuments, interiors (fireplace, anvil, bed, tables, weapon rack, rugs, lanterns).
- **Buildings (8):** shop, smithy, cookhouse, house, inn, ruin hall, Ashforge (slate), Vault (ashlar) — each with its own silhouette and **lit windows, door spill and forge glow** that appear at dusk/night (the missing-night-windows defect from the current game is fixed here).
- **Characters:** 56×60 sprites, build/height variation, hairstyles 0-7, beards, headwear, role outfits (civilian, light, heavy, robe/magic, guard, footpad, merchant…). Bow draw is a real archer pose (extended off-arm, string to cheek, nocked arrow, recoil on release); no T-poses. Player signature: cobalt tunic + saffron scarf/sash, readable in every outfit.
- **Creatures:** hound (three real views, IK legs, trot/lunge/yelp/collapse) and stone golem (chamfered blocks, rune eyes, slam, rubble death).
- **Icons:** 80 original 16×16 icons (weapons, armour, tools, food, potions, ores, wood, fish, currency, 14 skills, quest markers, interface actions). No emoji anywhere.
- **Interface:** two registers. *Functional* (HUD, pack, gear, skills, shops, banking-style lists, crafting, workstations, tooltips, notices, settings): walnut/iron/timber frames, embossed buttons, gem bars, item-list + detail layout with a pinned action button, compare chips (▲▼) and stat-compare table. *Narrative* (journal, lore, world history, bestiary, regional map, discoveries): leather-bound frame with deckled vellum, drop caps and a wax seal, used only for lore panels (not parchment everywhere). Real, playable shop (buy/sell) and Ashforge/cookhouse crafting with recipe, requirements, stock and result panes.
- **Lighting:** banded ambient grade per time of day, indoor ambient, coloured point lights (fires, windows, lamps), cast shadows (day/dusk), lit-window overlay above the night multiply, fireflies and dust motes, occlusion "ghost" of the player behind tall props. Interiors and torchlit halls included.

## 2. The three interpretations

| | R1 Classic | R2 Atmospheric | R3 Premium (recommended) |
|---|---|---|---|
| Colour | Warm, saturated, bright foliage and earth | Muted, cool grey-green, desaturated foliage, heavier haze | Between the two; R1 readability with some R2 depth |
| Weathering | Light (moss, cracks sparse) | Heavy (moss, missing tiles, sag, streaks) | Medium |
| Light | Restrained: night overlay α 0.60 | Dramatic: day haze 0.24, dusk 0.50, night 0.72 | Night α 0.70, dusk 0.42 |
| Reads as | A friendly, classic fantasy RPG | An old, damp, dangerous country | Premium, commercially presentable; the production target |

The first cut of these was too close together (mean per-pixel difference R2 vs R3 was 3–7 / 255: three filters, not three directions). I widened the grades; the difference is now 10–34 / 255 and the three are visibly different moods (`generated/r-shots/`). That is a correction of my own earlier work, recorded so it isn't repeated.

## 3. Objective visibility audit (player visibility is non-negotiable)

`tools/lab-visibility.ts` renders each scenario twice (with and without the subject, via an engine hide hook), diffs to isolate exactly the subject's pixels and measures CIELAB contrast (ΔE76) against the surrounding ring. 20 scenarios × time of day (day/dusk/night) × zoom (0.5/1/2 on four scenarios) × portrait 390×844 and landscape 844×390 = 288 measurements. A measurement passes if ≥50 % of the subject's pixels differ from the mean background by ΔE ≥ 20 **and** ≥50 % of its edge pixels differ by ΔE ≥ 15. These thresholds are a heuristic I chose, not an accessibility standard; they are strict for dark scenes by design.

| Style | Player (pass/marginal/fail of 48) | Enemies (of 14) | Ore nodes (of 10) |
|---|---|---|---|
| D original | 48 / 0 / 0 | 12 / 0 / 2 | 8 / 0 / 2 |
| **R1** | **48 / 0 / 0** | 12 / 0 / 2 | 8 / 2 / 0 |
| **R2** | **36 / 0 / 12** | 7 / 3 / 4 | 0 / 7 / 3 |
| **R3** | **46 / 2 / 0** | 12 / 0 / 2 | 1 / 7 / 2 |

Findings, stated plainly:
1. **R2 fails the player-visibility requirement** in the Old Wood (8 of its measurements, including daytime) and the ruin court at dusk and night (4); the other scenarios pass (12 of 48 fail in total). Cause: its muted forest floor takes contrast from dark hair, skin and boots, not from the clothing. I tried brightening dyed cloth: no effect, reverted. R2 as drawn is **not shippable** without a fix; the realistic fix is an engine-level subtle underlight/rim for the player in dark forest, which I have deliberately not added because it changes the look the owner is choosing between.
2. **R3 passes** (two marginal, ruin court at night: ΔE 11.9, 49 % of pixels).
3. **R1 passes everything** for the player.
4. **Ore nodes are the weak spot everywhere** (R3 mean ΔE 6.9 against ground; even baseline D fails 2 of 10). Nodes are gameplay-critical; the painter needs a brighter vein/glint or a pale rim. Logged as required follow-up regardless of selection.
5. Enemy fails in "ruin court" landscape are a measurement caveat (the scenario's enemy is off-screen at that crop; D fails identically), not a style defect. The footpads are very dark sprites; at night they are the first thing to check on a real phone.

The measurement is objective but narrow: it does not replace the subjective on-device review, which has not happened (no physical device available).

## 4. Performance (measured; desktop and CPU-throttled emulation only)

Headless Chromium on a shared cloud CPU. **No physical-device numbers exist.** The "phone-emulated" rows use 390×844 at 3× DPR with a 4× CPU throttle: a crude pessimistic proxy, not a phone. Raw data: `generated/lab-perf-r.json`.

| | Desktop mean/p99 draw (day / night) | Desktop 60 s sustained | Phone-emulated draw mean (day / night) |
|---|---|---|---|
| D | 1.3 / 2.2 ms · 3.1 / 4.3 ms | — | 4.2 · 11.1 ms |
| R1 | 1.4 / 2.7 · 3.1 / 6.2 | — | 5.0 · 9.9 |
| R2 | 1.9 / 3.7 · 2.9 / 4.5 | 3,601 frames, 0 janky, p99 3.8 ms, heap flat | 6.5 · 11.3 |
| R3 | 1.8 / 3.0 · 2.8 / 4.8 | 3,601 frames, 0 janky, p99 3.9 ms, heap flat | 6.6 · 11.0 |

- On desktop the R styles cost no more than D and hold 60 fps for a full minute with flat memory.
- **Night lighting roughly doubles frame cost** (6.6 → 11 ms phone-emulated). Under 4× throttle R3 sustained about 14 fps at night (826 frames in 60 s, p95 29 ms). Whether a real phone behaves like that is unknown. The first optimisation target is the night multiply/light passes (cache the light mask per frame region); I have not done it.
- **Atlas build:** a cold full-scene build is roughly 65 ms on desktop per style and 250–500 ms throttled. Terrain was the slowest painter (about 85 ms for the 2,203 unique tiles in the Varath scene on desktop, 175 ms on the first cold run); it is over its own 150 ms budget under load. Cutting `TV_N` or lazily painting off-screen variants would fix that. Not done.
- **Style switching** (dispose and rebuild atlases ×6): worked; JS heap rose 27 → 67 MB afterwards on desktop. I have not shown whether that is a leak or collection that hadn't run; treat as an open item, along with a multi-hour soak (the longest run here is 60 s per style).
- Not measured: physical-device frame timing, thermal throttling, battery, memory on a low-end phone, UI responsiveness numbers (the panels are DOM and felt instant in emulation; no timing recorded).

## 5. Quality review (against §14), honest

What is strong: the buildings with lit windows at dusk (the Ashforge/Vault gate scene is the best single image), the icon set, the player's cobalt/saffron silhouette, the hound side view and bow draw, the shop/forge UI, interiors at night, aperiodic terrain with no visible 4-tile repeat, no emoji, no generic gradient/glow look.

What is still weak (none fixed; listed so selection is informed):
- **Ore nodes** low contrast (above). **Knuckle plateau** is a large flat grey field with ore in a tight grid; the grid is the real production data, a layout issue for the content phase, not an art one.
- Hound back view blobby; death frame 1 (front) a dark blob; death frames 3-4 reuse the side pose for every facing. Golem ~47 px (target 40).
- Characters: bow arm crosses the face in the front view; some NPC hair colours hide faces; merchant coat and villager robe too similar; female sprites got less review.
- Props: forge bellows read as logs, cookfire tripod like a hat, stool is a plank, anvil small, N-S fences read as a single beam, `wall_ruin` joint stubs untested.
- Buildings: horizontal-stripe roof moss, lumpy ruin-hall gable, loud pink inn shutter, smoke puffs untested in the engine.
- Terrain: lakes keep a ruled rectangular outline (the map is rectangular); cliff faces thin (9 rows); a faint 24 px lattice remains on flags and cobble.
- Icons: crossbow, bow, `ui_equip`, `ui_gear`, `ui_skills` weak; some skill emblems plain.
- UI: shop/smith detail panes sit lower on 360×640 phones (I shortened the list so the selected item's tooltip is visible at 390×844; smaller screens still scroll); focus-visible not confirmed; gear/skills/settings/toasts not viewed in landscape; tabs/padlock are CSS shapes.
- Night in R2 interiors: furniture low contrast and a large dark void.
- Mountain lions and red deer have no painter; the Current-game iframe and D's fallback maps (D has no rock/road/wall tiles, so its Varath terrain is a cobble field) make the "Original D" column look worse than D could if it were extended: that comparison column is a fair record of the prototype, not of D's best case.
- Reviewed by me only. The brief calls for a dedicated review; I have had no independent human reviewer, and an AI-authored review of AI-authored art is weak evidence. Your eyes on the preview are the real test.

## 6. Production effort, scalability, maintenance

- **Method:** code-generated pixel art through a shared kit (5-step hue-shifted ramps, selective outlines, deterministic hashing, cached atlases). Quality is decided by the result, and the result is above the old vector look. It will not match hand-drawn pixel art in expressive detail: faces, hands, hero silhouettes.
- **Cost to convert:** the painters exist for the whole content set that appears in the starting region. Every new monster, NPC archetype, tileset (Desert, Frost, Swamp regions) needs a painter pass: my estimate, not measured: about 1-2 working days per new region palette+props with the existing kit, longer per new creature (the hound took one focused agent session of about 8 minutes plus review, but its back view is still weak). The three moods share all of it, so choosing one costs the same as choosing another.
- **Maintenance:** deterministic and test-friendly (hash-stable; node hash equal across runs). The risk is a very large painter surface (≈4,700 lines of art code across 27 files) that only specialists will adjust comfortably; `R_FAMILY_SPEC.md` is the contract.
- **Hero art that code will not carry well** (needs owner decision; **nothing is being commissioned or bought**): title screen and key art, boss portraits, lore illustrations for the manuscript UI, store/promo art. Options with no spend: (a) owner-drawn or hand-edited pixel art in the same palette ramps (provenance recorded in a `PROVENANCE.md` per asset), (b) code-generated illustration with a deliberately limited ambition, (c) defer. Paid commissions or AI-assisted tools would need a new explicit approval and licence review.
- **Provenance:** every pixel in R1-R3 is generated by code in this repository from palettes derived from the game's own settlement palettes; no third-party art, fonts or RuneScape assets were imported; no AI image generator was used for assets (the painters were written by AI coding agents, which is a method, not an asset source). No licences needed. Fonts are system fonts (Georgia/Inter-class fallbacks).

## 7. Recommendation

**R3 Premium**, with two conditions: fix ore-node contrast, and optimise the night light pass before any phone sign-off. Why not R2: it fails the player-visibility test in two of the starting region's key places and is the costliest to read on a small screen; its atmosphere can be borrowed in R3 through weather and light amounts if you want more of it. Why not R1: it passes everything but is the least distinctive; it looks like a well-made generic fantasy game, which is the thing you said you did not want. R3 is the one that passed the objective checks without being generic. If you want R1's cheer or R2's gloom, the cost to move R3's dial toward either is small because they are one config.

Weakest part of this recommendation: I am choosing on visibility numbers, my own review and zero physical-phone testing. A short session on your actual phone (World tab in each style at dusk, then the 60 s benchmark in the Info tab) should override me.

## 8. Decision requested

1. Pick **R1, R2, R3**, or a blend (e.g. R3 with R2's weathering).
2. Confirm hand-made hero art as an acceptable future dependency (or say to defer it).
3. Optional: run the Info-tab 60 s benchmark on your phone and send me the line; it is the first real device number.

After your choice: write the authoritative Visual Design Bible (seed: `R_FAMILY_SPEC.md`, `r-ui.ts` token block), fix the listed weaknesses, then a conversion plan for the production renderer. Not before.
