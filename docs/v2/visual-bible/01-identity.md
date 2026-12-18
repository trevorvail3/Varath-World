---
title: Visual Bible 01 — artistic identity
type: spec
status: active
created: 2026-12-18
updated: 2026-12-18
---
# 01 · Artistic identity

## Vision
**Medieval Pixel Fantasy.** An old, lived-in country of stone, timber, moss and low warm light: a premium independent 16-bit-craft RPG look (reference points: Eastward, Sea of Stars, Moonlighter, Stardew Valley, with some of Hyper Light Drifter's atmosphere). The world is *worn, not grim*: weathering and age are visible, but the player, enemies and resources are always readable. Warmth comes from windows, fires and lanterns against cool violet shadows.

## Design principles (testable)
1. **Gameplay readability beats mood.** If a style choice fails the visibility audit (§2.9) it loses, whatever it looks like.
2. **Shape before colour.** Every interactable has a distinct silhouette at 1× (resource families, enemies, NPC trades). Colour is a secondary cue, never the only one.
3. **One light.** Light comes from the top-left everywhere; shadows fall bottom-right; artificial light is warm, ambient shadow is cool violet.
4. **Authored, not noisy.** Texture is clustered, deliberate detail (tufts in clumps, stones in courses). No salt-and-pepper noise.
5. **Interactables are brighter than decoration.** Decoration stays lower contrast than anything the player can use.
6. **Age through amounts.** Weathering/lushness are numeric dials (`mood.weather` 0..1, `lush`, `canopy`), not forks. R3 weather is 0.62.
7. **Original and traceable.** Everything is generated here from the palette; no imported art.

## Prohibited treatments
Black outlines all the way round a sprite; permanent glows or outlines on the player; gradient/blur/anti-aliased art; mixed pixel sizes inside one sprite; pillow shading; uniform random speckle; emoji as icons; web fonts in the game (production currently loads some — see Conversion Plan risk); R2's overall dark grade; colour-only state cues; parchment on functional menus; stock/AI-generic fantasy look (glossy gradients, lens flares, generic "cyber-medieval" panels).

## Player signature
Cobalt-blue tunic with a saffron scarf/mantle/sash on every outfit class, used by no other character. It makes the player findable without an outline or glow. **Open conflict:** production lets players choose a free tunic colour (`docs/v2/CONVERSION_PLAN.md`, appearance); the decision between "signature fixed" and "player-chosen accent with a guaranteed contrast rule" is an owner/design decision for the vertical slice. Until then the lab uses the fixed signature.

## Regional identity
Each settlement/region has an architecture palette (wall ×3, roof ×3, trim) in `REGION_SRC` (`src/lab/styles/r-pal.ts`); the lab defines eleven (ironvale, knuckle, frostgate and eight more). Rule: a region is recognisable from roof colour + wall stone + trim alone, at thumbnail size. Production has nine settlement palettes; only three were wired to lab buildings (Conversion Plan finding). New regions add a palette *and* 3–5 signature props, not a new painter family.

## Environmental storytelling
Place objects that imply history: toll stones leaning, a rope on the Gallows Oak with a crow, ruins with ivy and fallen masonry, cairns with a relic glint, worn wheel ruts leading to a gate. Rule: every landmark has one readable story object visible from its approach. Never clutter the path of play; clutter belongs 2+ tiles off the route. Example: `varath-gallows-night.jpg`, `court-ruin-night.jpg`.

## Consistency
All painters share one palette ramp set (5 steps, cool-violet shadow → warm-cream light), one selective-outline rule, one pixel density, one light direction. A new asset is rejected if it uses a colour not derived from `cfg.pal` or a pixel size that differs from its neighbours.
