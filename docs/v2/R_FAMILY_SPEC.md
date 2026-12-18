---
title: R-family production spec (Medieval Pixel Fantasy) — working rules for Phase 0.5B
status: draft
---
# Medieval Pixel Fantasy — shared rules for R1 / R2 / R3

R1, R2, R3 are **one visual language in three moods**. They share every painter. They differ only through `RCfg` (`src/lab/styles/r-cfg.ts`): palette grade (`r-pal.ts`), `mood` (weather, lush, canopy, glowWarm) and `light`. If you find yourself writing `if (cfg.id === "r2")`, stop: express the difference as a `mood` amount instead.

## Fixed rules (every painter)
1. **Native 24 px tiles**, integer upscaling only, nearest-neighbour. Three-quarter top-down. **Light from the top-left**, so shadows fall to the bottom-right. Ground contact gets a soft dithered ambient-occlusion pad (`Buf.shadow` / `Buf.ao` in d-kit).
2. **No black outlines.** Selective outlining only (`Buf.selout`): the deepest ramp tone on the shadow edge, a bright rim on the light edge. Nothing is ever outlined in a flat colour all the way round.
3. **Colour only from `cfg.pal`** (`pal.R.<ramp>`, `pal.REGION.<key>`, `pal.SKIN/HAIR/CLOTH`). 5-step hue-shifted ramps: index 0 cool violet shadow … 4 warm cream light. No literal hex colours except through the palette (a handful of emissive window/fire colours come from `pal.R.fire`/`brass`). Keep the world palette under ~130 colours.
4. **Texture is authored, not noise.** Forbidden: uniform salt-and-pepper speckle, per-pixel random jitter over a whole surface, pillow shading, blurry gradients, anti-aliasing, mixed pixel sizes. Required: shapes first (a strong silhouette at 1x), two or three deliberate tones per surface, clustered detail (tufts in clumps, stones in courses, planks with grain lines that follow the plank), highlights placed where the light hits, a 1 px rim on top-left edges.
5. **Deterministic.** Same inputs, same pixels. Use `rng(seed)`/`h2` seeded by (kind, variant, frame); never `Math.random`, never `Date`.
6. **Pixel density consistency.** One 24 px tile = one metre-ish. A person is ~20x36 px (4.3 heads). A door is ~10x18 px. A fence rail is 2 px. Nothing smaller than 1 px or detail finer than 2x2 clusters on large forms; small props keep 1 px detail but never mix a 1 px-detail prop beside a 3 px-brush prop.
7. **Readability on a phone**: gameplay-relevant things (resource nodes, enemies, NPCs, doors, the player) must be identifiable at 1x scale in 1 second. Resource nodes carry a **signature highlight** (ore: warm vein glints; tree: a lighter leaf crown rim; fishing spot: bright ripple ring). Decoration stays lower-contrast than interactables.
8. **Mood amounts, not forks**: `cfg.mood.weather` (0..1) drives moss/cracks/missing tiles/sagging thatch/lichen amounts; `lush` drives flower/bush/tuft density and canopy fullness; `canopy` darkens forest floor and under-tree shading.
9. **Animation**: 2 frames for props (`frame` 0/1: sway, flicker, ripple), 4 for water. Frames must loop cleanly and change ≥10% of the sprite's lit pixels or they are wasted.
10. **Performance budget**: the whole Varath scene's sprite atlas must build in < 450 ms desktop total across all painters, < 15 MB. Cache heavy intermediate buffers at module level keyed by `cfg.id`.
11. **Provenance**: everything is original, code-generated here. No traced or copied art, no proprietary assets, no emoji, no web fonts.

## Look targets (what "not AI-generic" means here)
Premium independent medieval-fantasy RPG with modern 16-bit craft (think Eastward, Sea of Stars, Moonlighter, Stardew Valley, with Hyper Light Drifter's atmosphere): chunky readable silhouettes, warm lived-in settlements, confident shapes, restrained detail, rich-but-controlled colour.
- Ground: meadow reads as meadow (clumped tufts, soft lighter patches, a few deliberate flowers), not a green noise texture. Dirt is packed earth with wheel ruts and pebble scatter at path edges, grass fringing in. Rock is stratified stone with a clear lit top face and a shaded cliff face.
- Water: layered ripple highlights, bank reflection, a lighter shallow band against the shore, foam/reed at edges.
- Trees: a trunk with roots and a shaped canopy of 3-5 leaf clusters with a lit top-left rim and a shaded underside; **species are distinguishable by silhouette** (broad ashwood, conical coldpine, gnarled greyoak, tall ironbark, dead deeproot).
- Buildings: each has an identifiable trade and regional character (see `pal.REGION`): timber framing, jettied upper floors, stone footings, varied roof pitch/tile/thatch, chimneys with smoke, shuttered windows, signs/hanging emblems, doorsteps. Not interchangeable boxes. Weathering by `mood.weather`.
- People: distinct silhouettes by occupation (apron + rolled sleeves smith; coif + coin pouch merchant; tabard + helm guard; hood + ragged cloak footpad; robe + hat mage), by hair/beard, by body build (stocky/slim/broad), by headwear and carried items. The **player** wears the signature cobalt-blue tunic with a saffron scarf/mantle accent that no other character uses, so they are recognisable in any biome or light without an outline or glow.

## What the engine does for you (do not paint it)
Soft ellipse ground shadow under characters; cast shadows for trees/buildings/tall props (sheared silhouettes, built from your sprite alpha); the lighting pass (ambient multiply, banded point lights at props with `PROP_SHAPES[kind].light`, coloured glow); the lit-window overlay you return from `makeLit`; a faint see-through silhouette of the player when something stands in front of them; fireflies and indoor dust motes.

## Contract reminders
`src/lab/types.ts` is the source of truth (`StyleDef`, `PROP_SHAPES`, `BUILDING_SHAPES`, `CharSpec`, `Anim`, `ICON_IDS_BASE`, `ICON_IDS_EXT`). Sprites: `{ c: canvas, ax, ay }` where (ax, ay) is the anchor in native pixels: for props the base-centre of the footprint (x centre of `w` tiles, y bottom edge of the footprint); for buildings `ay` = bottom edge of the footprint, x anchored left; for characters/creatures the feet centre. Sizes: props `(w*24) x ((h+up)*24)`; buildings the same via `BUILDING_SHAPES`.
