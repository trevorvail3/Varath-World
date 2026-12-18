---
title: "V2 Design Bible 38 - Performance and accessibility budgets"
type: spec
status: draft
created: 2026-12-18
updated: 2026-12-18
---

# 38 - Performance and accessibility budgets

Design only. Every budget is a PROPOSAL derived from lab numbers. Evidence tags: verified, sim, inferred, assumed, outstanding, emulation, reported, proposal. Facts come from `docs/v2/generated/living-world/budgets.json`, `accessibility.json`, `measure-weather-emulation.json` (`tools/living-world-audit.ts`, `--self-test` 41/41; lab rows from `docs/v2/generated/lab-perf-0_5c-after.json`). Directive section 16 to 18. No implementation before G14 or an explicit owner exception. No physical device has been measured. IVPF compliance is not claimed.

## 1. Measured baseline (lab R3 only; headless Chromium, emulation)

| Row | Mean ms | p95 | fps | Janky % | Headroom to 50 fps (ms) |
|---|---|---|---|---|---|
| desktop day / dusk / night | 2.24 / 3.04 / 2.70 | 3.3 / 4.6 / 4.1 | 60.2 | 0 | 3.39 |
| 4x CPU throttle, day | 5.70 | 9.9 | 59.6 | 0.3 | 3.22 |
| 4x, dusk | 9.42 | 14.1 | 54.8 | 0.7 | 1.75 |
| 4x, night (binding row) | 9.32 | 14.1 | 52.8 | 0.8 | 1.06 |
| 4x, night, 60 s | 8.77 | 11.8 | 56.1 | n/a | 2.17 |
| 6x, day / dusk / night | 10.85 / 14.27 / 13.22 | 18.1 / 21.7 / 20.1 | 41 / 35.6 / 39.2 | 4.9 / 12.4 / 4.6 | below 50 fps in all three |

Unmeasured (outstanding): physical phone frame time, GPU-accelerated canvas, thermal throttling and battery, moving camera with terrain rebuilds, any weather, wind, emitter or fauna cost (the lab has none), audio CPU, multi-hour soak with weather.

## 2. Weather cost already measured (emulation)

Production `drawWeather` at 1170x2532 software GL, 3 reps median, net over a clear baseline: hills 0.71 ms at 1x and 2.99 ms at 4x; hills heavy rain 0.93 and 4.11; heartmoor mist 0.79 and 4.09; spine snow 0.13 and 0.51; ashfen 0.11 and 0.47; city 0.05 and 0.44. At 4x the worst cases exceed the 1.06 ms headroom. Cost follows soft-sprite and banner blit area, not particle count. Conclusion (inferred from measurement): fog, mist and soft glows should be one cached art-resolution layer; particles should be hard-edged primitives.

## 3. Proposed budgets

| Budget | Value | Rationale |
|---|---|---|
| Total living-world frame increment, desktop mean | at most 0.3 ms | fits inside lab variance |
| Total increment, 4x emulation mean | at most 1.0 ms | inside the 1.06 ms night headroom to 50 fps |
| Weather overlay (4x) | 0.40 ms | slightly above the 0.13 to 0.51 ms measured cheap cases; fog uses the cached layer |
| Emitters (smoke, embers, dust, leaves, drips) | 0.30 ms | |
| Decorative fauna | 0.20 ms | |
| Wind state and frame selection | 0.05 ms | O(1) per frame |
| NPC and wildlife state machines | 0.05 ms | |
| Sustained frame rate, 60 s run, 4x | at least 50 fps; no regression of janky % above baseline by more than 1 point | proposal |
| New sprites | at most 64; worst-case 0.82 MB if all character-sized | existing atlas budget 15 MB |
| Extra network requests for cosmetics | 0 | all art procedural or in the atlas build |

Per-view primitive caps:

| Cap | High | Low | Reduced motion |
|---|---|---|---|
| Total primitives | 160 | 70 | 0 |
| Rain drops | 110 | 60 | 0 |
| Rain splashes | 26 | 8 | 0 |
| Emitters visible | 8 | 8 | 0 |
| Smoke puffs | 24 | 12 | static column |
| Embers | 24 | 12 | 0 |
| Leaves | 6 | 3 | 0 |
| Dust | 12 | 6 | 0 |
| Drips | 6 | 0 | 0 |
| Decorative fauna | 24 | 10 | 0 |

Production's current worst single biome is 80 primitives and heavy rain is 136, so High is a similar order of magnitude (sim arithmetic).

## 4. Quality tiers

| Tier | Behaviour | Source |
|---|---|---|
| auto | start at High; drop to Low on sustained frame interval above 1.45 times vsync | existing lab rule in `engine.ts` adapt (verified) |
| high | everything | proposal |
| low | drop additive glow, motes, leaves, drips, half rain, emitters capped at 12, fauna 10 (lab Low today drops glow and motes only) | verified / proposal |
| reduced-motion | independent of quality tier; see section 6 | proposal |
| performance mode (`varath-perf`) | existing: drops weather, ambient life, water life (`render.ts:1684, 1714, 2258, 2262`) | verified |

## 5. Culling and update rates

| Subject | Rule |
|---|---|
| Wind state | 60 Hz, O(1) |
| Weather state recompute | on window change only (every 120 s) |
| NPC animation state | on world-clock phase change plus 30 Hz pose advance |
| Fauna within 8 tiles | 60 Hz |
| Fauna 8 tiles to viewport plus 2 | 30 Hz |
| Fauna beyond viewport plus 2 | 0 |
| Idle frames | proposal: 30 fps cap when nothing animates and reduced motion is on; unmeasured |
| Interiors | no weather, no flocks |
| Tab hidden | stop rendering and audio timers (verified gap for audio, see chapter 37) |

## 6. Accessibility controls

Existing preference keys (verified): `varath-reduce-motion`, `varath-perf`, `varath-brightness`, `varath_ui_scale`, `varath-audio-vol`, `varath-audio-mute`. Reduce-motion at `hud.ts:81` toggles a CSS class on `<html>` only; `render.ts` and `loop.ts` have 0 canvas reads of it.

| Control | Existing | Proposal |
|---|---|---|
| Reduce motion (master) | DOM and CSS only | also read by canvas: kills weather streaks, flocks, emitters, shake, flashes; default from `prefers-reduced-motion` |
| Weather intensity | none | Off / Light / Full; Off keeps grade at most 50% alpha and no particles |
| Environmental effects | `varath-perf` bundles them | separate Off / Reduced / Full for wind sway, emitters, fauna |
| Combat effects | none | Full / Reduced (no glow, no edge flash) / Minimal (text only) |
| Screen shake | none; up to 9 px | On / Reduced (50%) / Off; Off when reduce-motion is on |
| Lightning flashes | none, fixed alpha 0.16 | Normal (0.08, at most 2 per second) / Dim (0.04) / Off (sound only); default Dim under reduce-motion |
| Music, ambient, SFX volume | master only | three independent sliders (new keys) |
| Mute | global | keep, add per-bus mute |
| Brightness, UI scale, high contrast, colour-blind | exist (`hud.ts`) | unchanged; weather grade respects brightness as `darkFactor` does today |

Standards mapping (reported, criterion texts not re-fetched this session): WCAG 2.2 SC 2.3.1 (no more than 3 flashes in any 1 s, or below thresholds); SC 2.2.2 (auto-moving content over 5 s needs a pause or hide mechanism: the effects and reduce-motion controls are that mechanism); SC 2.3.3 (motion from interaction can be disabled); SC 1.4.1 (weather never carries information by colour alone); `prefers-reduced-motion`. Existing project references: `ACCESSIBILITY_AUDIT` A8 (confirmed by the zero canvas reads above) and `INTERFACE_STANDARD`.

### Flash safety (sim)

| Item | Value |
|---|---|
| Production lightning | full screen, alpha 0.16, strobe period 565 ms (1.77 Hz) inside 4.2 s windows, 14.3% of windows when heavy, not gated by reduce-motion (`render.ts:2727`) |
| Proposal | alpha 0.08, rise 80 ms, decay 300 ms, at most 2 flashes in any 1 s over a simulated 24 h (schedule check) |
| General-flash step (relative luminance change at or above 0.10) | alpha at or above 0.12 reaches it on a night scene; maximum safe alpha for a change below 0.10: night 0.119, dusk 0.132, day grass 0.165, day stone 0.212 |
| Consequence | production 0.16 exceeds the night bound; proposed 0.08 does not |

Labelled sim and reported: the relative luminance model is the WCAG formula; it is not a certified photosensitivity test, which is outstanding.

## 7. Measurement protocol

| Tier of evidence | Meaning | Allowed claim |
|---|---|---|
| Desktop | native Chromium, no throttle | cost ordering and regressions only |
| Emulation | headless Chromium with CDP CPU throttle 4x or 6x, software GL | headroom against budgets, labelled emulation |
| Physical device | the owner's phone, a release build, 3 runs of 60 s each at day, dusk, night, with and without weather | acceptance; outstanding (G8 owner step) |

Procedure: check `uptime` load below 0.5; fixed viewport 390x844 at DPR 2 or 3; 3 repetitions, median; record frame interval, draw ms, janky % (frames over 1.45x vsync); baseline subtraction for overlay cases; report min and max. Never merge tiers, never present emulation as device data. Battery proxies: JS ms per frame at fixed fps, idle frames per second, active audio source count (up to 6 interval timers per scene today).

## 8. Acceptance (proposal)

| Gate | Criterion |
|---|---|
| CP-2 emulation | increment at most 1.0 ms at 4x, at least 50 fps for 60 s; visibility audit with weather no regression against clear above 0.05 |
| CP-2 accessibility | 10 controls present, persisted, honoured by canvas, flash schedule at most 2 per second |
| CP-10 | same for the full set; soak and physical phone recorded or listed as outstanding |
| Physical device | outstanding until the owner supplies results; no claim of G8 or IVPF pass |
