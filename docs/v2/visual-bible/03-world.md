---
title: Visual Bible 03 — world artwork
type: spec
status: active
created: 2026-12-18
updated: 2026-12-18
---
# 03 · World artwork

Painters: `src/lab/styles/r-terrain*.ts`, `r-nature*.ts`, `r-resources.ts`, `r-props*.ts`, `r-build.ts`. Kind lists and shapes: `src/lab/types.ts`.

## Terrain (13 kinds) and paths
- Every tile edge is **authored per neighbour**: rounded corners, fringed organic edges, kerbs on stone, banks and animated foam on water, contact shadow under walls/cliffs.
- **No visible repetition**: variants are `tone·8 + shape` from a hash that never repeats the left or upper neighbour's shape, plus value-noise tone patches. A scene fails review if a 4-tile or 24-px lattice is visible at 1×. **Known exceptions:** a faint 24 px lattice remains on flagstone/cobble (joint anchors). Cliff faces are 15 rows. 
- Roads: wheel ruts follow the lane; path edges get pebble scatter and grass fringe. Roads lead somewhere readable (a gate, a landmark).
- **Cold build budget** is not yet met (≈2,100 unique tiles; 54 % of cost is canvas creation, not painter logic). Remedy: fewer unique variants or lazy painting (Conversion Plan phase 3).
Examples: `varath-spawn-day.jpg`, `varath-pool-day.jpg`.

## Vegetation
Nine tree species, distinguishable by silhouette alone (ashwood, coldpine spire, stonewood mound, greyoak, ironbark, old ironbark with moss, ruewood droop, heartoak, deeproot dead). Canopy = 3–5 lobed clusters, lit top-left rim, shaded underside, 2-frame sway. Bushes/flowers/tufts clustered by `lush`; flower colour from variant. Fences join neighbours via connection bits (`conn`): two rails + posts in every direction. Example: `yard-trees-day.jpg`.

## Water
4-frame loopable ripples; lighter shallow band at the shore; foam at edges; reeds/stones on banks from deterministic neighbour-aware noise. **Known limitation:** a rectangular map yields a ruled lake outline; dressing breaks it but does not make it organic. Fishing spots: ripple rings + fins by tier.

## Buildings (8 kinds today)
Each has a trade and silhouette: shop (terracotta hip roof, awning), smithy (forge chimney breast), cookhouse (thatch), house, inn (jettied timber), ruin hall, Ashforge (slate, cross-gable, dormer), Vault (ashlar, iron-banded door, brass emblem, cupola). Regional palette from `REGION_SRC`; weathering from `mood.weather`. **Lit overlay:** panes lit deterministically (~2 of 3), doorway spill, forge mouth glow; ruin hall gets one dim arched window. Rule: a building must be identifiable by trade at thumbnail size. Example: `varath-gate-dusk.jpg`.
**Gap:** production has 39 buildings, 20 of them 3×2; lab shapes are larger. A small-footprint set is required before conversion.

## Interiors
Plank/stone floors, plaster walls with timber; indoor ambient grade; torch/fireplace/lantern pools; dust motes; furniture is low-contrast by rule but must remain readable (R2's dark interior failed this; R3 passes). Example: `interior-hall-night.jpg`, `interior-smithy-night.jpg`.

## Resource nodes (the readability grammar)
Never colour alone. Source of truth: header of `r-resources.ts`.
| Cue | Rule |
|---|---|
| Family | silhouette: ore = earth pad + faceted outcrop with crystals; tree = canopy + trunk blaze; fishing = ripple rings + fins; forage = rosette with pods |
| Tier | crystal count (1–5) + shape (nub, shard, gem) + accent ramp; fishing fin/ring count; forage pod count. 8 lab tiers cover the real ladders (14 ores, 11 trees, ~15 fishing spots) |
| Active | dark worked-earth pad, pale top-left rim, 2-frame sparkle, **small warm light at night** |
| Depleted | same family, low and grey, crater/stump/calm water, **no light** |
| Decorative | no pad, no accent, no glint, never a light |
Variant encoding (no engine change): ore/fish/forage `v&7`=tier, `v&8`=depleted; trees `v&15`=species, `v&16`=felled, `v&32`=harvestable. Examples: `yard-ore-day.jpg`, `yard-ore-night.jpg`, `varath-knuckle-night.jpg`.
**Open:** ore nodes on the grey Knuckle plateau at dusk fail the visibility heuristic (see 02 §2.9); the harvest blaze on trees reads slightly like a sign; fishing tier cue is subtle at 1×.

## Environmental props (46 kinds)
Street/yard (crates, barrels, stalls, well, lamp posts, banners, fires), workshop (forge, kiln, anvil, bellows, racks), shrine/monument, interior furnishings. 4 variants (`v%4`), 2 animation frames where they animate. **Interactable props are brighter than decor.**

## Ruins and dungeons
Ruins: broken gables, wall stubs that join by neighbour bits (tested as a 12-case sheet, not yet in a live scene), ivy/moss/cracks by `mood.weather`, one lit arch as a focal point. **Dungeons are not yet designed** in this art language: no cave/dungeon tileset, torch-lit corridor kit or boss room exists. Required before the dungeon conversion phase; use the same ramps with a cooler indoor grade and stronger point-light bands.

## Regional variation
A region = architecture palette (wall×3, roof×3, trim) + foliage/earth grade offset + 3–5 signature props. The nine production settlement palettes map to `REGION_SRC` keys; three are wired today. Do not fork painters per region.
