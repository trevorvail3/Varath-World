---
title: Conversion Phase 1 - the ArtProvider seam
status: active
updated: 2026-12-18
---

# Conversion Phase 1: reversible rendering seam

Scope (owner approval, verbatim intent): a reversible rendering seam behind a feature flag, ZERO intended visual change to the existing production path, current renderer kept as the rollback. Not an authorisation for Phase 2+. No new art, no zoom change, no viewport-meta change, no `src/core` / save / auth / Supabase change.

## 1. Design
- `src/client/art/flag.ts`: pure flag parser. `?art=seam` or `localStorage["varath-art"]="seam"` enables the seam. **Default off.** `?art=legacy|off|0` forces off and overrides storage (escape hatch). Any other value fails closed to legacy. The query string is not persisted by itself.
- `src/client/art/provider.ts`: `ArtProvider` interface (`drawObject`, `drawPlayer`, `blitTerrainChunk`), `LegacyArtProvider` (calls the original function / the identical 9-argument `drawImage`), `SeamArtProvider` (**clearly a Phase 1 pass-through**: increments `seamStats`, then calls the same original code; draws nothing of its own). `activeArt()` is read once per frame by `drawWorld`. `setArtMode()` switches at runtime (rollback, tests); `resetArtMode()` re-reads query/storage.
- `src/client/art/intScale.ts`: **scaffolding only, not called by the renderer.** Pure helpers for the future integer-scale path (1/2/3 steps provisional, 2x default; `pickIntScale`, `isDeviceAligned`, `snapToDevice`). World zoom, interface scale and browser zoom stay independent; `ZOOM_MIN/MAX`, `readZoom`, viewport meta and `user-scalable` are untouched.
- Hooks pass a reused scratch request object (no per-object allocation) plus a module-level `legacy*` function that calls the original `drawObject` / `drawPlayer` with the original arguments.
- Test builds only (`?test=1`): `window.__varath.art = {get, set, stats}` (src/main.ts:541) so a script can flip the flag at runtime and read call counters.
- Only `src/client/art/*` is new runtime code; `MonsterAttack` in render.ts became `export` (type only). Nothing in `src/core`, `server`, `src/content`, saves or auth changed (guarded by `sims/artseam.ts`).

## 2. Hook points (src/client/render.ts)
| Hook | Line | Replaces |
|---|---|---|
| import, scratch requests, legacy thunks | 39, 1558-1566 | n/a |
| `const art = activeArt()` | 1593 | n/a |
| terrain chunk blit `art.blitTerrainChunk(tb)` | 1647-1653 | `g.drawImage(terrainChunk(...), ...)` (overworld chunk path only) |
| objects/creatures/NPCs `art.drawObject(r, legacyDrawObject)` | 1903-1907 | `drawObject(...)` |
| player `art.drawPlayer(r, legacyDrawPlayer)` | 2100-2112 | `drawPlayer(...)` |
Not hooked: the per-tile path (instances, finite draw distance), water/vegetation/weather/lighting passes, HUD, minimap. Those are Phase 2+ decisions.

## 3. Flag and rollback
Enable: `https://host/?art=seam` or `localStorage.setItem("varath-art","seam")`. Roll back: remove the query / `localStorage.removeItem("varath-art")` and reload, or `?art=legacy` for a one-off override, or (test builds) `__varath.art.set("legacy")` at runtime. Code rollback: revert the commit; no data migration exists. Flag-off executes the original functions through `LegacyArtProvider`; the original drawing code is unchanged.

## 4. Evidence
Evidence class: V verified (command run here), R reported, I inferred, A assumed, O outstanding.

| Item | Result | Class |
|---|---|---|
| `npx tsc --noEmit` | exit 0 | V |
| `npx vite build` / `npm run build` | exit 0 | V |
| `npm run sim:artseam` (flag default/parse/rollback/provider/static guards) | 45 checks, 0 failed | V |
| Existing sims run: appearance, art, bonus, camps, collection, death, feats, ironman, mastery, quests, matrix, rates, routines, status, storage, styles, thieving, tick, towns, ttk, world, zones, firsthour | all exit 0 | V |
| `npm run validate` / `validate:negative` | exit 0 (0 errors, 141 warnings, unchanged class) / exit 0, defects CAUGHT | V |
| `npm run test:onboarding` (real first-run path, mocked Supabase) | exit 0, 0 errors | V |
| `npm run test:layout` (UI-1..11, 7 viewports) | exit 0, "no hard failures" | V |
| Save compatibility | no change to `src/core`, `SAVE_VERSION`, storage keys; `sim:storage` exit 0 | V (sim) / I (no code path touched) |
| Auth behaviour | no auth file touched; onboarding smoke exercises the session path with mocks | V (smoke) / O (real Supabase) |
| Rendering equivalence | `docs/v2/generated/phase1-seam/equivalence.json`: 24 scenarios (3 viewports x 2 hours x 4 spots) x 3 comparisons = 72 canvas diffs: **0 differing pixels** in all (baseline-vs-baseline noise floor 0; flag-off 0; flag-on 0). Also full-page screenshot hash identical on the 12 frames where taken. Seam hooks verified exercised with flag on (counts in JSON) | V |
| Rollback | flag on, runtime switch to legacy, then compared with a freshly driven baseline: 0 differing px in 6/6 runs; seam call counters stop after rollback | V |
| Harness sensitivity (negative control) | build with a 0.5 px offset in the seam blit: flag-off 0 diff, flag-on about 100k px differ; harness exits 1 (`negative-control-equivalence.json`) | V |
| Bundle boundary | `tools/check-bundle-boundary.ts`: 0 lab markers (128 lab-only strings) in main graph; `--inject` negative control exits 1 | V |
| Bundle size | main 1,575,097 B -> 1,576,523 B (+1,426 B, +0.09%); gzip 460,082 -> 460,714 (+632 B); lab chunk byte-identical | V |
| Performance | section 5 | V (headless), O (device) |
| Physical phone, real Supabase login, real cloud save | not tested | O |

Equivalence method: the production game boots through its own offline `?test=1` seam (no login, no Supabase; all non-local requests are aborted). The page is deterministic: manual rAF stepper, fake clock for `performance.now`/`Date.now`/timers, seeded `Math.random` (`tools/phase1-lib.ts`). Baseline = HEAD build with the seam absent. Spots: spawn (160,163), Knuckle plateau (157,160), Ironvale market (193,199), wild hills (95,245). Viewports 1280x800@1, 390x844@3 (game caps the canvas at 2x: 780x1688), 844x390@2. Images: `docs/v2/generated/phase1-seam/*.png` (baseline canvases).

## 5. Performance (headless Chromium, software rendering, shared sandbox)
`tools/phase1-perf.ts`, 3 interleaved rounds x 300 frames per cell, real clock, CDP CPU throttle 1x and 4x. Full table: `perf-table.txt`, `perf.json`. A and A2 are two baseline runs: their gap is the noise floor.
- Frame interval / fps: B (flag off) and C (flag on) within 0-4% of A at both throttles (about 59-60 fps at 1x; about 11-13 fps at 4x). ironvale-night 1x shows interval p95 33 ms for B/C vs 17 ms for A: one frame-skip bucket, same class as A's own p99.
- Main-thread frame-callback mean: noise floor (A2 vs A) ranged -4.0% to +2.5% (1x/4x). B ranged -5.9% to +6.9%, C -4.8% to +7.2%. Largest: knuckle-plateau 4x, B +3.8%, C +7.2% (A2 +0.4%).
- Honest reading: the plan's "within 5% of baseline" criterion is **not demonstrated** at this noise level for the callback mean in two cells (knuckle-plateau 1x B +6.9%; knuckle-plateau 4x C +7.2%, the latter is the non-default flag-on path). Deltas in fps are within noise. No cell shows a clear regression and none is clearly absent; the extra per-object work is a handful of field stores and an indirect call. A device measurement or a longer, quieter run is needed to close this (open item).

## 6. Limitations
No physical device; CPU throttle is emulation. No real Supabase (blocked in sandbox): auth and cloud save were not exercised against a live project. Instance/home interiors and draw-distance-limited views (the per-tile path) are not hooked and were not captured. Equivalence covers 4 spots, 2 hours, not mounts, weather, hitsplats or every NPC. Lighting uses the pinned clock, not every hour. The independent review required by GOVERNANCE.md section 2 for a phase exit has not happened (O).

## 7. Open items for Phase 2 (not started)
1. Decide zoom steps (1/2/3, 2x default) using the intScale scaffolding and real device DPR; keep browser zoom and interface scale separate; revisit viewport meta only with accessibility sign-off.
2. First real provider (R3 `r3` implementation) returning null to fall back per kind; vertical-slice scope per `VERTICAL_SLICE_VISUAL_SPEC.md`.
3. Hook the per-tile path and instance masks if the slice needs them.
4. Atlas cache keyed by (style, kind, variant, frame, palette) and heap soak (risk register).
5. Re-run `tools/phase1-equivalence.ts` as the flag-off regression gate for every later phase; reduce perf noise (more rounds, a quiet machine, or device).
6. Owner phone pass per `PHYSICAL_DEVICE_CHECKLIST.md`; independent review of this phase.

## 8. Reproduce
```
npx vite build --outDir /tmp/dist-seam          # candidate; baseline = same command on a checkout of b00b6c3
npx tsx tools/phase1-equivalence.ts <baselineDist> <seamDist> docs/v2/generated/phase1-seam
npx tsx tools/phase1-perf.ts <baselineDist> <seamDist>
npm run check:bundle -- dist      # add --inject for the negative control
npm run sim:artseam
```
