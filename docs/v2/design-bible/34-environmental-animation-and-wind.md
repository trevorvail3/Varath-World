---
title: "V2 Design Bible 34 - Environmental animation and wind"
type: spec
status: draft
created: 2026-12-18
updated: 2026-12-18
---

# 34 - Environmental animation and wind

Design only. Everything below is a PROPOSAL, not a decision. Evidence tags: verified, sim, inferred, assumed, outstanding. Facts come from `docs/v2/generated/living-world/ambient-inventory.json` and `ambient-spec.json` (generator `tools/living-world-audit.ts`, `--self-test` 41/41). Directive source: `OWNER_DIRECTIVE_2026-12-18D.md` section 8 to 10. Nothing here authorises implementation: broad implementation waits for IVPF G14 or an explicit owner exception. R3 is not reopened. IVPF compliance is not claimed.

## 1. Inventory: what moves today

Source scan of 21 files, 302 hits (verified; regexes in the generator, so the list cannot drift from the code).

| Category | Production `render.ts` / `loop.ts` | Lab R3 `engine.ts` |
|---|---|---|
| Vegetation sway | `scatterVegetation` `sin(now/900 + 0.7x + 0.5y) * 1.7` px at `render.ts:367` (verified). Trees take no time argument, so they are static (verified) | `ANIMATED_PROPS` 22 props, 2 frames, `floor(now/520 + hash(x,y)%7) & 1` at `engine.ts:234` (verified) |
| Water | per-tile swell, crest, glint every frame (`render.ts:912`) | 4-frame loop, one global phase `floor(now/450)%4` (`engine.ts:216`) |
| Fire and light | flicker `render.ts:2322, 6359, 6507` | 2-frame props, 5% light radius flicker (`engine.ts:327`) |
| Smoke and embers | 3 puffs per smithy chimney (`:2206`), per furnace (`:6415`), home chimneys (`:3688`); 46 ashfen embers (`:2749`) | one rising 1 px particle per 2-in-3 lights (`engine.ts:274`) |
| Banners | polyline wave `render.ts:5004` | 2-frame prop |
| Weather overlay | `drawWeather` `render.ts:2683`, screen space, gated by `perfMode` | none |
| Ambient fauna | `drawAmbientLife` (`:2955`), `drawWaterLife` (`:3023`) | none |

Gaps (verified):

| Gap | Evidence |
|---|---|
| No shared wind state anywhere | `shared_wind_state_exists: false`, 0 declarations |
| Rain slant is a constant (-2.4, 7.5 px, 17.7 degrees), not coupled to anything | `wind_coupled_rain: false` (comments stripped) |
| Production trees do not move; lab trees move at a fixed 520 ms rate regardless of weather | `production_tree_draw_has_time_parameter: false` |
| Three independent sway formulas (900, 700, 420 ms periods) in production | `render.ts:367, 2752, 5004` |
| Lab smoke has no lean, falling leaves, drips and waterfalls do not exist | scan |
| Butterflies have no explicit cap (up to 26 per 24x14 view by the cell rule) | `wildlife.json` |

## 2. Unified ambient system (proposal)

One module, `AmbientState`, consumed by the renderer behind the CP-1 seam. It owns no gameplay truth. Inputs: world clock, region, weather blend (chapter 35), quality tier and reduced-motion flag (chapter 38). Outputs: one `WindState`, frame-selection functions and capped emitters.

### 2.1 Determinism

| Rule | Detail | Tag |
|---|---|---|
| Per-element phase | `hash2(tileX, tileY, salt)` pure integer, no `Math.random`, no `Math.sin` for state | proposal |
| Clock | wall time is never read by elements; they read the shared clock so two clients agree | proposal |
| Seed locality | a tile looks identical on every visit and every client | proposal |
| Replay | the same (clock, tile, weather) yields the same frame; unit-testable without a browser | proposal |

### 2.2 One shared wind state

| Field | Formula (proposal) | Rate |
|---|---|---|
| direction | `theta_region + 0.9 sin(2 pi t/540) + 0.35 sin(2 pi t/97)`, max change 0.02 rad/s | O(1)/frame |
| intensity I | `I_weather(type) + 0.12 sin(2 pi t/41)`, clamped 0..1, blended with the weather blend weights | O(1) |
| gust G | `smoothstep(0.55, 0.9, 0.5 + 0.35 sin(2 pi t/13) + 0.15 sin(2 pi t/5.3))`, at most one gust per about 6 s | O(1) |

Base intensity by weather: clear 0.15, cloudy 0.25, light rain 0.35, heavy rain 0.55, thunderstorm 0.70, fog 0.05, mist 0.08, snow 0.30, strong wind 0.85, ashfall 0.35. Scan rule for review: no consumer may declare a private wind variable (the generator already reports `shared_wind_state_exists`; a private-wind-variable scan is a proposed addition, not yet implemented). There is no physical simulation: wind is a function of time, not a field.

### 2.3 Restraint rules

| Rule | Value |
|---|---|
| Max frame toggle rate per element | 2.6 Hz (minimum period 380 ms, maximum 1400 ms) |
| Calm hold (I < 0.1) | hold frame 0, idle-breathe at most every 2.6 s |
| Quantisation | whole art pixels on the R3 grid, never sub-pixel |
| Max amplitude | 1 native px trees and grass, 1.5 reeds, 3 banners and embers, 4 smoke lean |
| Rain slant | at most 20 degrees |
| Gust | adds at most one pixel, never a new effect |
| Nothing blocks readability | the visibility audit (chapter 35 section 6) must pass with ambient on |

## 3. Per-element table

Cap columns apply to a single view; High / Low / Reduced-motion. Reduced means static art with no moving particles.

| Element | Wind coupling | New art | Cap (High/Low/Reduced) |
|---|---|---|---|
| Trees | frame period 520 -> 380..1400 ms by I; gust flips early | none (existing 2-frame atlas) | viewport cull, 1 toggle per 380 ms / same / frame 0 |
| Grass tufts, flowers | phase field travels along wind direction | none | same |
| Reeds | as grass, 1.5 px | none | same |
| Crops | stage 1-2 static, stage 3+ 2-frame sway | 4 growth stages x 2 frames | cultivated tiles in view |
| Lakes, ponds | none; optional chop glint at I > 0.6 | none | no per-tile state |
| Water ripple rings (rain) | spawn on visible water only | one 4-frame ring | 12 / 6 / 0 |
| Rivers | authored flow direction, shifted existing frames | none | n/a |
| Waterfalls | none | 2-frame column + 4-frame foam (new, S) | 2 visible |
| Chimney smoke | lean up to 4 px | 1 puff x 3 sizes | 8 emitters x 3 puffs = 24 / 12 / static column |
| Forges, furnaces | smoke only | none | counted in emitters |
| Campfires, torches, lanterns | torch flame lean in strong wind (optional) | none | lights <= 24 |
| Embers, sparks | drift with wind | 1 px | 4 per fire, 24 / 12 / 0 |
| Banners | speed and amplitude by I | none | in view only |
| Dust motes | drift along wind | none | 12 / 6 / 0 |
| Drips | none | 3-frame drip | 6, caves and interiors only |
| Falling leaves | spawn rate by I, along wind | 2 leaves per palette | 6 / 3 / 0, deciduous trees only |

New sprite cap for the whole layer: 64 (budgets.json); worst case if all were character sized, 0.82 MB against an existing 15 MB atlas budget (sim arithmetic, assumed sprite sizes).

## 4. Emitters

| Rule | Value |
|---|---|
| Representation | one emitter object per source (chimney, fire, tree-leaf zone), pooled fixed-size arrays, no allocation per frame |
| Hard caps | per-view totals in chapter 38; an emitter that would exceed the cap is skipped, never queued |
| Culling | outside viewport plus 2 tiles: no update; beyond 8 tiles: 30 Hz |
| Interiors and instances | no weather emitters; interior-only drips and dust |
| Authority | emitters never create gameplay objects; no emitter is clickable |

## 5. CP-1 seam and atlas-cache integration

| Concern | Proposal |
|---|---|
| Seam | the renderer asks `ArtProvider` for a sprite plus a frame index; frame choice is made by `AmbientState.frame(kind, x, y, now)`. The provider stays ignorant of weather |
| Cache | wind reuses the existing 2-frame and 4-frame art-resolution atlas; Phase 0.5C cached layers are not invalidated by wind because wind only changes the frame index and an integer offset |
| Legacy renderer | under the flag-off path the three production sway formulas are left alone until CP-10; then replaced by `AmbientState` consumers |
| Lab | the lab's frame rule (`engine.ts:234`) is the reference implementation and gains the wind period input only |
| Atlas build | new puff, leaf, drip, ring and crop sprites are added at atlas build time, not fetched |

## 6. Validation

| Check | Method | Tag |
|---|---|---|
| Two clients produce identical frame indices for the same tile and clock | unit test over 10,000 tiles | proposal |
| No private wind variables | source scan in the generator | proposal |
| Toggle rate under 2.6 Hz | schedule simulation over 24 h | proposal |
| Amplitude within 1 native px | pixel-diff over the animated atlas | proposal |
| Readability with ambient on | extended visibility audit, chapter 35 | proposal |
| Frame cost | emulation at 4x CPU, then a physical phone | emulation / outstanding |
