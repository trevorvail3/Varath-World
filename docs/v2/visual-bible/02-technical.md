---
title: Visual Bible 02 — technical visual standards
type: spec
status: active
created: 2026-12-18
updated: 2026-12-18
---
# 02 · Technical visual standards

Values are what the lab implements today (`src/lab/types.ts`, `r-cfg.ts`, `engine.ts`). "Measured" = measured in headless Chromium; there are **no physical-device measurements yet**.

## 2.1 Tiles, sprites, pixel density
| Thing | Standard |
|---|---|
| Tile | **24×24 native px**, painted once, integer-scaled. One tile ≈ one metre. |
| Person | body ≈ 20×36 px (~4.3 heads); sprite canvas **56×60**, anchor (28,56) = feet centre; height varies ±3 px by build/hash |
| Hound | 48×38, feet-centre anchor. Golem figure ≈ 41 px tall (canvas 60×62; the 40 px target is met within 1 px, recorded in `r-crea-golem.ts`) |
| Props | `(w·24)×((h+up)·24)`; anchor = base-centre of footprint. Footprints/shapes in `PROP_SHAPES` |
| Buildings | size from `BUILDING_SHAPES`; `ax=0`; bottom 6 px is the ground strip (doorstep, spill, AO). **Known gap:** 20 of 39 production buildings are 3×2, smaller than any lab shape |
| Icons | **16×16 native**, shown at integer multiples (32 px in panels, 48 px in the gallery) |
| Detail floor | nothing finer than 1 px; large forms use ≥2×2 clusters; never mix a 1 px-detail prop next to a 3 px-brush prop |

## 2.2 Perspective and camera
Three-quarter top-down. Tall things (trees, buildings, pillars) occlude from the south; the player gets a faint see-through "ghost" when something stands in front. Camera centres the player in the area the interface leaves free (Interface Standard UI-4). **Open decision:** production zoom is continuous (0.6–2.4) on a 40 px tile; this standard needs **integer scale steps**: whole device pixels per art pixel (2×, 3×, 4× …). Fractional zoom is not allowed because it breaks nearest-neighbour crispness. The owner chooses the production zoom steps in the vertical-slice phase.

## 2.3 Scaling and filtering
Nearest-neighbour only (`image-rendering: pixelated`, `imageSmoothingEnabled=false`). The world and its lighting are composed **at native art resolution** into a persistent offscreen and integer-upscaled once. Text/HP bars/floating numbers are drawn at device resolution after the upscale (so night grade never dims them).

## 2.4 Colour
- Every material is a named **5-step ramp**: index 0 cool-violet shadow → 4 warm cream light. Selective outline uses the darkest ramp tone; no black.
- All colour is derived from `cfg.pal` (`r-pal.ts`). R3 grade: foliage sat 0.9/val 0.95/hue −3, stone/earth/wood ≈0.92–0.97, cloth 0.9, coolShadow 0.35.
- **Measured palette size: 418 colours** across all painters including the nine regional architecture sets. The earlier "~130" target in the working spec applied to world ramps and was never tracked; it is **not** met as a total. Proposed cap: 450 total, regional sets counted separately, enforced by `pal.all().length` in a test. (Decision for the owner: accept the cap.)
- **Palette governance (owner-accepted 2026-12-18):** the **450 cap counts authored colours only** (colours a painter or grade explicitly declares in `cfg.pal`/ramps; 418 today). It does **not** count: *generated shades* (derived by `mixC`/ramp interpolation from authored colours, registered or snapped as below), *transparency* (alpha of overlays and shadows), *lighting* (the light/ambient layer's colour and glow), or *runtime effects* (hit splats, weather, level-up bursts). The cap is a **visual-governance guideline for cohesion and maintainability, not a runtime limit**; exceeding it needs a recorded reason, not a code failure. Priorities: cohesion, readability, maintainability. Do not rework assets merely to approach the original ~130 target.
- Intermediate blends via `mixC` must be registered in `StyleDef.palette` or snapped to a ramp. Done for terrain; blend-based colours elsewhere are not yet registered (known).

## 2.5 Lighting
- Light from top-left. Ambient grade per time of day (R3): day `#e6ecea` α 0.08, dusk `#d08a78` α 0.42, night `#26316e` α 0.70; indoor grades separate. Glow `#ffb058`, **5 hard bands** (pixel-friendly).
- Point lights: fires, windows, lamps, forge mouths, active ore (1.7-tile radius). **Rule:** a light means "active". Depleted/inactive things emit none.
- Lit-window overlay is drawn above the night multiply: dusk 70 %, night 100 %. Interiors use indoor ambient + dust motes. Fireflies near water at night.
- Mood is never allowed to hide enemies, nodes or the player (§2.9).

## 2.6 Shadows
Soft ellipse under characters; **cast shadows** for trees/buildings/tall props as sheared silhouettes built from sprite alpha, day (kx 0.5, ky 0.16) and dusk (1.15, 0.3), none at night. Contact AO pad under every grounded sprite.

## 2.7 Animation
| Anim | Frames | Frame ms |
|---|---|---|
| idle | 4 | 420 |
| walk | 6 | 72 |
| attack | 4 | 115 |
| hurt | 2 | 170 |
| death | 5 | 190 |
Props: 2 frames (sway, flicker, glint, ripple) that change ≥10 % of lit pixels; water 4 frames, loopable. Four facings (d, u, l, r). Every animated asset must be deterministic (seeded by kind/variant/frame).

## 2.8 Budgets (proposed, from measurements)
| Budget | Value | Evidence |
|---|---|---|
| Frame, desktop | ≤ 4 ms mean render | measured 2.1–2.9 ms, 0 janky frames in 60 s |
| Frame, mobile target | **≥ 50 fps sustained** under the 4× CPU-throttle proxy; phone sign-off pending | measured 52 fps (60 s, R3 night, my repro); worker 56 fps |
| Lighting | ≤ 2 ms JS/frame on a mid-range phone; ≤ 24 visible lights; art-resolution buffers only; no per-frame allocation | proposed in `PHASE_0_5C_LIGHTING_PERF.md` |
| Atlas build | whole starting-region scene ≤ 450 ms desktop | terrain still the slowest painter; not yet met under load (54 % of its time is canvas creation) |
| Memory | live canvases flat across 30 style switches; no growth in listeners/DOM | measured flat; V8 code growth ≈0.2 MB/cycle (JIT warm-up) |
| Atlas size | < 15 MB | not re-measured in 0.5C |
Auto quality tier (High/Low) is mandatory in the production port; Low drops additive glow and motes only.

## 2.9 Visibility acceptance (the gate for any art change)
`tools/lab-visibility.ts` renders each scenario with and without the subject and measures CIELAB contrast of exactly that subject's pixels against its surroundings, over time of day × zoom 0.5/1/2 × portrait/landscape. A scenario passes at ≥50 % of subject pixels with ΔE76 ≥ 20 **and** ≥50 % of edge pixels ΔE ≥ 15. These are a heuristic, strict by design. Rule: thresholds may be changed only by a decision in `DECISIONS.md`, never to rescue a result. Results for R3 on 2026-12-18: player 48/48; enemies 12/14 (both fails are the off-screen ruin-court landscape crop); ore nodes (active) 6/10 pass, 2 marginal, 2 fail (Knuckle plateau at dusk: pale stone body blends with grey ground; recognition there relies on the accent crystal and light pool). The ore result is an open art item, not a pass.
The audit complements, never replaces, on-device review.

## 2.10 Mobile requirements
Layout per INTERFACE_STANDARD.md. Visual additions: player never covered by HUD (UI-3), touch targets ≥ 44 px for new controls (measured 0 under 44 px across 17 panels × 3 viewports), safe areas respected, `prefers-reduced-motion` disables UI micro-animation, Auto quality on. Physical-phone checklist: [../PHASE_0_5C_ACCEPTANCE.md](../PHASE_0_5C_ACCEPTANCE.md) §Phone checklist.
