---
title: Phase 0.5 — existing visual audit
type: output
status: active
created: 2026-12-18
updated: 2026-12-18
---
# Existing visual audit (before any prototype)

Evidence class **verified** (counted from source) unless marked *inferred* (my judgement). Source: `src/client/render.ts` (8,768 lines), `avatar.ts`, `itemIcon.ts`, `glyph.ts`, `style.css`, `index.html`.

## What the renderer is
- **Vector canvas drawing, not pixel art.** The world is drawn every frame from primitives: 520 `fillRect`, 132 `arc`, 17 gradients, 325 `rgba()` literals, and only 23 `drawImage` calls (no tile or sprite atlas). Shapes are computed at `TILE = 40` px, a non-power-of-two size with no native-pixel grid, so nothing aligns to an integer pixel scale and edges are anti-aliased.
- **No palette discipline.** `render.ts` contains **961 distinct hex colours**; `avatar.ts` 56 more, plus 7 `shadowBlur` glows. A coherent pixel-art style normally uses 16-100 colours chosen as ramps. 961 unrelated colours is the most concrete cause of "inconsistent".
- **Items:** 710 item records still carry an emoji `icon` field; the UI converts them through `itemIcon.ts`/`glyph.ts` into procedural SVG. Icons are therefore vector line art at arbitrary sizes rather than a matched pixel set.
- **UI:** web fonts from Google Fonts (Cinzel, EB Garamond) are fetched at load: a network dependency and, for the lab, a reason to use system stacks. Panels are conventional CSS (gradients, shadows), which is what reads as "web app".
- **Characters:** one parametric figure (`drawAvatar`) drawn from rectangles/arcs with swing animation; equipment is layered via `gearLook.ts`. Good architecture (one place draws a character for world and creator); the *look* is blocky-vector with soft shading.
- **Camera/viewport:** follows the player, devicePixelRatio folded into the transform; zoom slider 0.6-2.4 (so non-integer scales are normal today).

## Why it feels generic (inferred)
1. No shared palette or lighting model: every object picks its own colours and gradients.
2. Anti-aliased vector shapes at a fractional scale read as "illustrated icons", not as pixel craft.
3. Soft gradients and glows on characters/UI are the signature of generated placeholder art.
4. Environmental detail is scatter-driven rather than composed; repeated shapes with little hand-placed storytelling.
5. UI chrome follows web conventions rather than a game-specific frame language.

## What can be kept
Everything underneath: the CoreBridge, camera/follow logic, tile data, entity y-sorting, tap-to-move input, avatar parameterisation (`Appearance`), `gearLook` layering, content data and IDs. A new look needs a **painter layer** (sprite/tile atlas builders) behind the same calls, not a new engine. An engine replacement is not indicated by anything in this audit.

## What needs to change for any pixel-art direction
A native-resolution atlas (tiles, props, buildings, character frames, icons) drawn once and blitted at integer scale with nearest-neighbour filtering; a palette module; a lighting pass; themed UI frames. The lab (`lab.html`) prototypes exactly that on a shared scene.
