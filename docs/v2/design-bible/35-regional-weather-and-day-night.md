---
title: "V2 Design Bible 35 - Regional weather and day/night"
type: spec
status: draft
created: 2026-12-18
updated: 2026-12-18
---

# 35 - Regional weather and day/night

Design only. PROPOSALS, not decisions. Evidence tags: verified, sim, inferred, assumed, outstanding, emulation, proposal. Facts come from `docs/v2/generated/living-world/weather-model.json`, `daynight-mapping.json`, `biomes-and-regions.json`, `measure-weather-emulation.json` and `measure-visibility-weather-emulation.json` (`tools/living-world-audit.ts`, `--self-test` 41/41). Directive section 11 to 12. No implementation before G14 or an explicit owner exception. R3 is not reopened.

## 1. What production does today (verified)

| Fact | Evidence |
|---|---|
| Weather is screen-space, drawn after the day/night veil, skipped in `perfMode` | `render.ts:2683` |
| Rain gate: 5-minute windows from `frac(sin(n)*43758.5453)` with a per-biome seed | `render.ts:2683`, `RAIN_SEED` |
| Simulated occupancy on each of 8 rainy biomes: 37.8% rainy, 23.0% light, 14.9% heavy with lightning | `production_rain_occupancy_sim` (sim from the real hash) |
| Every rainy biome has the same occupancy because only the seed differs; the code comment "a storm is a storm everywhere" is false (seeds differ) | inferred from source |
| No rain in spine, marrow, ashfen, highland; heartmoor has none while the neighbouring moor biome does | `production_weather_biome_gate` |
| Weather exists only as particle sets (13 biomes, 3 to 80 primitives each; worst single biome 80, heavy rain 136) | `ambient-spec.json` |
| `Math.sin` hash: a one-ulp cross-engine difference is very unlikely to matter | inferred |
| Day cycle `DAY_CYCLE_MS` 420,000 ms at `worldCore.ts:5898`; duplicated at `audio.ts:41` | verified |

## 2. Region and biome by weather table (proposal)

Probabilities are long-run occupancy and sum to 1 per row. Marrow (sealed dungeon region) is clear only. Weights are validated by the generator (`weights_valid: true`).

| Biome | clear | cloudy | light rain | heavy rain | thunder | fog | mist | snow | strong wind | ashfall | precip. share |
|---|---|---|---|---|---|---|---|---|---|---|---|
| city | .42 | .19 | .15 | .06 | .02 | .02 | .06 | 0 | .08 | 0 | .23 |
| farmland | .40 | .18 | .15 | .06 | .02 | .04 | .08 | 0 | .07 | 0 | .23 |
| hills | .39 | .18 | .16 | .07 | .02 | .03 | .07 | 0 | .08 | 0 | .25 |
| wild | .30 | .24 | .12 | .05 | .03 | .06 | .08 | 0 | .12 | 0 | .20 |
| greyoak | .34 | .20 | .16 | .06 | .01 | .06 | .12 | 0 | .05 | 0 | .23 |
| redrun | .38 | .18 | .14 | .05 | .01 | .06 | .12 | 0 | .06 | 0 | .20 |
| coast | .36 | .18 | .12 | .06 | .03 | .07 | .06 | 0 | .12 | 0 | .21 |
| moor | .26 | .22 | .14 | .05 | .01 | .12 | .14 | 0 | .06 | 0 | .20 |
| heartmoor | .24 | .22 | .14 | .05 | .01 | .14 | .15 | 0 | .05 | 0 | .20 |
| spine | .30 | .22 | 0 | 0 | 0 | .04 | .04 | .26 | .14 | 0 | .26 |
| highland | .34 | .22 | 0 | 0 | 0 | .04 | .04 | .18 | .18 | 0 | .18 |
| ashfen | .40 | .16 | 0 | 0 | 0 | .02 | .10 | 0 | .12 | .20 | .00 |
| marrow | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |

Canon support (verified, generator tile scans): snow tiles are 30.1% of spine and 100% of highland; ash tiles 87.7% of ashfen; bog tiles 37.3% of heartmoor and 100% of moor. Heartmoor rain is widened against production (flagged `rain_widened_vs_production`). Precipitation shares (0.18 to 0.26) sit below production's 37.8% so weather stays an event. Walkable-tile shares by biome: wild 46.7%, hills 36.6%, coast 7.4%, farmland 4.5%, highland 1.8%. The slice rectangle (x142-217, y152-214) is farmland 57%, city 22.6%, hills 17%, coast 3.3% (verified), so the slice exercises clear, cloud, rain, mist and wind, not snow or ash.

## 3. Deterministic world-clock weather machine (proposal)

| Parameter | Value |
|---|---|
| Time base | world clock only, never wall-clock per client |
| Window | 120 s; transition 30 s (blend weight eased inside the window) |
| Chain | lazy Metropolis chain over a symmetric adjacency graph of 16 edges; stationary distribution equals the table above |
| Hold probability | 0.5 |
| Randomness | pure-integer `hash2(region, window, salt)`; no `Math.sin`, no `Math.random` |
| Anchor / burn-in | state re-derived from a deterministic anchor every 48 windows with a 192-window burn-in, so any client can compute any time without history |
| Non-adjacent changes | routed through the shortest legal path (for example clear to heavy rain passes cloudy and light rain) |
| Region borders | weather is per biome; the blend between two biomes is a fixed 4-tile spatial ramp (proposal); players never see a hard line |
| Server need | none; the clock is already authoritative (`DAY_CYCLE_MS`). Weather is a pure function, so no new packets |

Legal edges: clear-cloudy, cloudy-light rain, light-heavy rain, heavy-thunder, clear-mist, mist-fog, cloudy-fog, fog-light rain, mist-light rain, clear-strong wind, cloudy-strong wind, cloudy-snow, snow-strong wind, clear-ashfall, cloudy-ashfall, ashfall-strong wind.

Simulation results (sim, 12,000 windows x 13 biomes):

| Check | Result |
|---|---|
| Worst occupancy deviation from target | 2.17 percentage points |
| Illegal transitions | 0 |
| Illegal jumps at group boundaries (burn-in 192) | 0 of 3,250 (97 of 3,250 at burn-in 32; why 192 is used) |
| Illegal blends after routing | 0 of 624,000 samples |
| Largest blend change per 60 fps frame | 0.0008 |
| Mean dwell (hills) | clear 13.9 min, cloudy 5.3, light rain 5.8, heavy rain 4.8, thunder 3.8, fog 3.9, mist 4.9, wind 3.9 |

Lightning: slots of 9 s, p = 0.45, optional second flash 420 ms later, wash alpha 0.08. Over 24 h of continuous thunderstorm the schedule never exceeds 2 flashes in any 1 s window (sim; production is 0.16 alpha strobing at 1.77 Hz inside 4.2 s windows, not gated by reduce-motion).

## 4. Day and night state machine (proposal)

Production uses a continuous phase p = (now mod 420,000)/420,000 and sun = sin(2 pi p - pi/2) (`render.ts:2491, 6441`). The lab has three discrete grades (day, dusk, night). Mapping, no new full-screen pass:

| Quantity | Formula |
|---|---|
| dusk weight | max(0, 1 - abs(sun) x 3) |
| day weight | (1 - dusk) if sun > 0 else 0 |
| night weight | (1 - dusk) if sun < 0 else 0 |
| ambient alpha | day x 0.08 + dusk x 0.42 + night x 0.70 |
| lit windows and lamps | dusk x 0.7 + night x 1.0 (production lights windows when night > 0.28) |

| Fact | Value | Tag |
|---|---|---|
| Day / twilight / night share of cycle | 39.2% / 21.6% / 39.2% (164.6 s / 90.9 s / 164.6 s) | verified |
| Clock events from cycle start | midnight 0 s, dawn 105 s, noon 210 s, dusk 315 s | sim |
| Largest ambient-alpha change | 0.0314 per second (limit 0.1) | sim |
| Production night veil maximum | 0.46 | verified |
| Lab night grade | 0.70 | verified |

Calibration gap (outstanding owner decision at CP-2): production's night is a lighter wash than R3's. Both cannot be kept; the table above uses the lab grade and flags the choice. The three lab grades are the only art assets, so no new atlas is needed.

## 5. Interactions

| Pair | Effect (proposal) |
|---|---|
| Rain x wind | slant = wind direction, capped at 20 degrees; heavier wind shortens drops |
| Rain x water | ripple rings on visible water only (cap 12 / 6 / 0) |
| Rain x fire | outdoor campfire and torch glow dims by 25% in heavy rain; forges and indoor hearths unaffected; audio fire loop ducks |
| Rain x ground | one darker ground grade per tile class, applied as a tint in the art atlas lookup, not a pass |
| Fog / mist | one cached art-resolution layer composited under characters, with distance fade; no per-frame blur |
| Snow, ash | drift along wind; accumulation is not simulated |
| Thunder | flash then delayed sound (distance-based 0.3 to 2 s) |
| Night x weather | lit windows and fire stay at full; star layer hidden when cloudy or worse |
| Interiors | weather particles off; window light and rain-on-roof sound only |

## 6. Readability guards

Weather must not defeat the audits already in the repo. Baseline r3 (verified): player 48/48 pass, enemies 12/14, ore nodes 6/10.

Proposed extension of `tools/lab-visibility.ts`: add a `weather` dimension (clear, mist, fog, storm, ash, rain-streak) to each scenario, apply the grade to both the with-subject and subject-hidden frames, leave thresholds (fgShare 0.5, edge 0.5, delta E76 20 and 15) unchanged, and fail when fgShare or edge drops more than 0.05 against clear for any PASS subject. Thresholds change only by a DECISIONS entry. Emulation here used synthetic grades on 7 lab scenarios (headless Chromium, 390x844 at DPR 2, engine canvas only, 11 subject rows per grade); not an on-device review.

| Grade (emulation) | pass | marginal | fail | regress vs clear | worst fgShare drop | worst edge drop |
|---|---|---|---|---|---|---|
| clear | 10 | 0 | 1 | 0 | 0 | 0 |
| mist alpha 0.10 | 10 | 0 | 1 | 0 | 0.105 | 0.059 |
| fog alpha 0.20 | 9 | 1 | 1 | 1 | 0.507 | 0.126 |
| fog alpha 0.30 | 8 | 2 | 1 | 2 | 0.585 | 0.235 |
| fog alpha 0.40 | 3 | 5 | 3 | 7 | 0.676 | 0.361 |
| storm grade alpha 0.18 | 9 | 1 | 1 | 1 | 0.507 | 0.106 |
| storm grade alpha 0.30 | 8 | 2 | 1 | 2 | 0.573 | 0.206 |
| ash haze alpha 0.20 | 9 | 1 | 1 | 1 | 0.507 | 0.133 |
| heavy rain streaks, 110 drops, alpha 0.38 | 10 | 0 | 1 | 0 | 0 | 0 |

Reading (emulation): a flat full-screen wash at 0.20 or more already regresses ore nodes; at 0.40 seven of eleven subjects regress. Rain streaks alone do not. Proposed ceilings that follow: mist at most 0.10, fog at most 0.20 with ore, resource and enemy outlines lifted by a fixed rim (so the audit stays at baseline), storm grade at most 0.18, ash haze at most 0.15 pending a re-run. The lab-visibility extension decides the final values.

## 7. Performance note (emulation)

Production `drawWeather` extracted verbatim, headless Chromium software GL, canvas 1170x2532, 3 reps median, net over a clear-and-readback baseline:

| Case | 1x net ms | 4x net ms |
|---|---|---|
| hills fine (22 motes + 4 mist banks) | 0.71 | 2.99 (2.13 to 3.18) |
| hills heavy rain | 0.93 | 4.11 |
| heartmoor mist (9 banks) | 0.79 | 4.09 |
| spine snow | 0.13 | 0.51 |
| ashfen embers | 0.11 | 0.47 |
| city dust | about 0.05 | 0.44 |

Soft-sprite blits at device resolution, not particle count, dominate. At 4x these exceed the measured 1.06 ms night headroom, which supports the rule: no new full-screen pass without a measured budget, and mist or fog is one art-resolution cached layer, not per-frame blits. Physical-device cost is outstanding.
