---
title: Zoom architecture — integer-scaled pixel art
type: spec
status: draft
created: 2026-12-18
updated: 2026-12-18
---
# Zoom architecture (owner decision 2, 2026-12-18)

**Owner direction:** integer-scaled pixel-art rendering; evaluate 1×/2×/3× of the native 24 px art with **2× as provisional default**; choose final steps from viewport usability, DPR, canvas resolution, world visibility and performance; keep smooth camera where compatible with pixel-perfect rendering; keep interface scale and world zoom independent; do not sacrifice browser accessibility; validate portrait/landscape and small phones.

**Status:** a design with a geometry table. **Not usability-verified**: that needs a physical device (DEF-09). The geometry is a script ([`tools/zoom-geometry.mjs`](../../tools/zoom-geometry.mjs) → [`generated/zoom-geometry.json`](generated/zoom-geometry.json)); the world-area fraction left by the HUD is an *assumption* (70 % portrait, 85 % otherwise).

## 1. What fits (tiles visible across × down, from the script)

| Viewport (CSS px, DPR) | Production today (40 px tile, zoom 1) | 1× (24 css px) | **2× (48 css px)** | 3× (72 css px) |
|---|---|---|---|---|
| 360×640 portrait, 3 | 9 × 11 | 15 × 19 | **7.5 × 9.3** | 5 × 6.2 |
| 390×844 portrait, 3 | 9.8 × 14.8 | 16 × 25 | **8.1 × 12.3** | 5.4 × 8.2 |
| 844×390 landscape, 3 | 21 × 8.3 | 35 × 14 | **17.6 × 6.9** | 11.7 × 4.6 |
| 768×1024 tablet, 2 | 19 × 18 | 32 × 30 | **16 × 15** | 10.7 × 10 |
| 1440×900 desktop, 1 | 36 × 19 | 60 × 32 | **30 × 16** | 20 × 10.6 |

Reading it honestly:
- **1×** is a 24 px tile (about 3.8 mm on a 3× phone): too small to tap-target a tile, resources and NPCs, and characters become ~2 mm figures. It is useful only as an *overview* on desktop/tablet, not on phones.
- **2×** costs a typical phone ~17 % of the tiles currently shown across and ~17 % down (8.1×12.3 vs 9.8×14.8). That is a real loss in a game where players read threats at range; the answer is not larger zoom-out but good minimap/range cues. It is the right default.
- **3×** shows 5.4×8.2 tiles on a phone, much closer than today's default of 9.8×14.8. Suitable as an optional "close" step, mainly tablets/desktops and accessibility (larger sprites).
- Landscape phone at 2× leaves only **6.9 tiles of height**: tight once HUD overlaps. Landscape may need a 1.5-equivalent device-pixel scale (see §3) or a slimmer HUD. **Unresolved; needs a device test.**

## 2. The device-pixel rule (why fractional DPR matters)

Crisp pixel art needs an **integer number of device pixels per art pixel**. `cssScale × DPR` is integer for DPR 1/2/3 at integer CSS scales, but **not** for common devices: Android at DPR 2.625 gives 5.25 at "2×"; Windows at 1.5 gives 1.5 at "1×" and 4.5 at "3×". Non-integer scaling causes uneven pixel widths (shimmer on motion).

**Rule:** the *nominal* step (1×/2×/3×) is a target CSS tile size; the renderer picks the **integer device-pixel scale `n` nearest to `step × DPR`** (minimum 1), so the real CSS size is `n/DPR × 24`. Examples: DPR 2.625 at 2× → n = 5 (45.7 css px/tile, −5 %); at 3× → n = 8 (73 css px). Desktop DPR 1.5 at 1× → n = 2 (32 css px/tile; a nicer overview than 24). Document the *effective* step in the Info tab. This keeps "supported steps" simple for the owner while guaranteeing sharp pixels.

## 3. Smooth camera with pixel-perfect art

Technique (standard, compatible with the lab engine's already-landed offscreen compose-then-upscale path): render the world to an **art-resolution buffer** with the camera snapped to whole art pixels, then blit to the screen at integer scale `n` with a **sub-art-pixel offset (0..n−1 device px)** for the camera remainder. Result: crisp pixels with scrolling that moves in device-pixel steps. Entities stand on the art grid (their interpolated position is snapped for drawing; a 6 dev-px blit offset smooths the camera, not the sprite). Cost to verify: the 40 px production tile means all world coordinates are in 40 px units — the seam must convert (a single `worldToArt` scale constant), tracked in `PHASE_1_SEAM.md`.

## 4. Independent scales and accessibility

Three separate controls, none driving another:
1. **Browser/page zoom** (accessibility): must work. The current `user-scalable=no` is **temporary** (D-017); it exists because pinch = world zoom. Plan: world zoom moves to explicit **+/− buttons and a pinch on the canvas only** (`touch-action: none` on the canvas, not the page); the viewport meta stops forbidding scaling; UI panels use `rem`/CSS px and respond to browser zoom/text size.
2. **Interface scale**: a setting (S / M / L) scaling HUD/panels via a CSS variable; independent of world zoom; honours the Interface Standard UI-1..UI-11 at every size (`npm run test:layout`).
3. **World zoom**: 1×/2×/3× steps (effective steps per §2), stored as a pref, default 2×.

Risk: pinch inside the canvas versus page pinch on iOS Safari (`touch-action` and gesture events) is exactly the conflict the old lock avoided; **do not lift the lock before an iPhone test** (carried decision).

## 5. Provisional decision and what remains

- Provisional supported steps: **1× (overview; hidden on phones), 2× (default), 3× (close)**; effective integer device-pixel mapping per §2.
- To decide with evidence: whether phones need a 1.5-equivalent step in landscape; performance at each step (render cost scales with output pixels; the art-resolution buffer keeps world cost constant, only the blit changes, so expected cost difference is small — **inferred, to be measured**); canvas memory at 3× on 3× DPR (output 2,000×3,800+ device px).
- Validation plan: Conversion Phase 1 lays the seam (flag off); Phase 2 (slice) turns integer scaling on behind the flag and records, at each step and orientation, tiles visible, tap-target size of NPCs/resources, sustained fps and frame-time p95/p99; the owner phone checklist (one pass) supplies usability judgement.
