---
title: Visual Bible 06 — production standards
type: spec
status: active
created: 2026-12-18
updated: 2026-12-18
---
# 06 · Production standards

## Reusable asset systems
One painter set + one `RCfg` (`palette grade`, `mood`, `light`). New content is a *painter parameter* (kind, variant, tier), not a new pipeline. Shared kits: `d-kit.ts` (Buf, ramps, dither), `r-nature-kit.ts`, `r-props-kit.ts`, `r-char-core.ts`, `r-ui-art.ts`. Sprites are cached per `(cfg.id, kind, variant, frame, conn)`; `engine.dispose()` releases buffers.

## Naming and organisation
Kinds are `snake_case` ids as in `src/lab/types.ts` (`ore_node`, `tree_pine`, `hanging_lamp`). Files: `r-<domain>[-<part>].ts`, kebab-case. Docs: `UPPER_SNAKE.md` under `docs/v2/`; screenshots `generated/<phase>-shots/<scene>-<spot>-<tod>.jpg`. Variant meaning must be documented in the painter's header (see `r-resources.ts`).

## Generation methods (priority order)
1. **Code-generated** (default for terrain, props, buildings, characters, creatures, icons, UI art). Deterministic: no `Math.random`/`Date`; seeded hashes only.
2. **Manually authored** pixel grids inside code (icons use letter-grid sources; edit the strings).
3. **Hero art** (below) only for the listed uses.

## Hero artwork (authorised as a future capability, 2026-12-18)
Uses: title screen, major promotional art, important character portraits, significant bosses, lore/bestiary illustrations, major narrative events. Conditions: **no spending, commissions or purchases; the game stays viable without them; no workflow requiring the owner to hand-approve hundreds of assets.** Methods allowed: original code-generated, manually authored, or appropriately AI-assisted where licence, provenance and quality requirements are met (an AI-assisted asset needs the tool's terms on file, no training-data conflict for the named styles, and a human review for the generic-AI look). Approval is by **consolidated batch** (one contact sheet per release, accept/reject/notes), never per asset. World assets, equipment, resources, creatures, icons and interfaces stay on methods 1–2.

## Provenance and licensing
Each asset set carries a record: generator (file+commit), inputs (palette), author (human/AI-coded), licence (original; repository owner), date. R1–R3 and all lab art are original code generated from the project's own palettes. No third-party art, fonts or proprietary/RuneScape assets. A `PROVENANCE.md` accompanies any non-code-generated asset when it first appears. Compliance check: grep for external URLs/imports in painters (none today).

## Quality control and acceptance
Every art change must pass, with results attached:
1. `npx tsc --noEmit` and the lab build with no page errors;
2. determinism: two cold builds give the same hash;
3. the visibility audit (02 §2.9) for the affected subjects; failures are fixed or recorded as open limitations in the phase doc, never hidden;
4. before/after screenshots in portrait 390×844 and landscape 844×390, day/dusk/night;
5. the performance budget (02 §2.8), desktop and throttled, sustained ≥60 s for lighting-related changes;
6. the 44 px touch-target and focus checks for UI changes;
7. a written defect log (fixed / not fixed + why).
A change is not accepted on the author's review alone; owner acceptance is by consolidated batch.

## Approved representative examples
See the index; the 0.5C shot set is the reference; owner-accepted 2026-12-18 as the baseline (individual assets stay open to improvement).

## Hero-art requirements (when produced)
Palette-compatible (ramps or a documented superset), readable at the sizes it appears (title 16:9, portraits ≥ 64 px source), original, with provenance record, reviewed in a batch against the generic-AI checklist in 01 (glossy gradients, lens flares, anatomy errors, inconsistent lighting).
