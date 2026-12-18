---
title: "V2 Design Bible 47 - Combined visual performance budget"
type: spec
status: draft
created: 2026-12-18
updated: 2026-12-18
---

# 47 - Combined visual performance budget

Design and measurement only. Nothing in `src/` was changed, no production deployment. This document extends doc 38 (per-system caps) by evaluating systems TOGETHER. Tools: `tools/combined-budget.ts` (`units`, `scenarios`, `boot`, `model`, `--self-test`). Data: `docs/v2/generated/budget/*.json`.

## 0. Evidence tags and honesty rules

| Tag | Meaning |
|---|---|
| measured | native headless Chromium on this runner, software raster, this tool |
| emulation | same, with CDP CPU throttle (4x, 6x). A throttle is not a phone: it scales JS and software raster together, GPU and memory bandwidth are not modelled |
| sim | arithmetic from measured unit costs |
| cited | an existing committed measurement (source named) |
| assumed | stated assumption |
| proposal | a design value |

NO PHYSICAL-DEVICE DATA EXISTS. Every "mobile" number below is a 4x or 6x CPU-throttle emulation or an assumption. Acceptance stays with the owner's physical-device run (`docs/v2/PHYSICAL_DEVICE_CHECKLIST.md`).

Contention: the machine is shared with other workers. Load average during the scenario runs was 1.0-1.8 (earlier samples 3.4-4.8 before the run started); every sample is stored in the JSON (`loadSamples`). Runs were pinned to CPUs 2,3. Production callback at 1x measured 8.9-9.8 ms here versus ~7 ms in the earlier phase-1 run, so treat absolute values as +/- 25 % and differences smaller than ~3 ms at 4x as noise.

## 1. Frame budgets

| Target | Frame period | Callback budget (assumed 40 % reserve) |
|---|---|---|
| 60 fps | 16.67 ms | 10.0 ms (assumed) |
| 30 fps | 33.33 ms | 20.0 ms (assumed) |

The 40 % reserve (compositor, GC, input, audio hand-off) is ASSUMED, not measured. Tiers: desktop 1x (measured), 4x emulation as the assumed mobile-class target (assumption; 6x brackets it), and no device.

## 2. Measured baselines

### 2.1 Production client, combined scenarios (measured / emulation)

Desktop profile 1280x800 at DPR 1, 3 rounds x 200 frames, 60 warm frames discarded. Callback = the client frame callback (CPU), not GPU.

| Cell | 1x mean / p95 (ms) | 4x mean / p95 (ms) | fps 1x / 4x | Live canvases |
|---|---|---|---|---|
| hills noon dry | 9.50 / 13.9 | 31.78 / 45.5 | 52.4 / 13.0 | 30 |
| hills noon rain | 9.16 / 12.9 | 32.78 / 47.0 | 53.1 / 12.5 | 30 |
| ironvale noon dry | 9.76 / 13.8 | 34.04 / 47.3 | 50.1 / 12.1 | 43 |
| ironvale night dry | 9.43 / 13.6 | 33.35 / 47.5 | 51.8 / 12.2 | 44 |
| ironvale night rain | 9.78 / 13.4 | 35.53 / 49.9 | 49.2 / 11.4 | 44 |
| ironvale night rain + combat | 9.19 / 13.7 | 29.58 / 42.9 | 48.8 / 12.0 | 44 |
| ironvale night rain + walking | 8.88 / 12.6 | 32.61 / 47.8 | 56.2 / 12.6 | 49 |

Phone profile 390x844 at DPR 3 (2 rounds, two cells only): night dry 3.97 ms at 1x (p95 6.7), 12.22 ms at 4x (p95 20.7); night rain + combat 3.82 / 13.48 ms (p95 5.3 / 24.2). Source: `measured-scenarios-phone.json`.

Increments (night rain town minus night dry, from `combined-budget.json`): rain +0.35 ms at 1x, +2.18 ms at 4x. Night over noon -0.33 / -0.69, combat -0.59 / -5.95, walking -0.90 / -2.92: negative values mean these differences are inside run-to-run noise; the production renderer's cost is dominated by a roughly constant scene cost (about 9 ms at 1x, 30-35 ms at 4x on the desktop canvas) and weather, night and combat do not separate from it here. Do not read these as zero cost; read them as "not resolvable on this runner".

Headline findings (measured/emulation):

1. The production renderer already exceeds both the 60 fps (10 ms) and the 30 fps (20 ms) callback budgets at 4x emulation (about 30-36 ms). It has no headroom for new systems. New animation, weather or lighting must not be added on top of the current device-resolution composition.
2. At 1x desktop it uses ~9-10 ms, i.e. already at the 60 fps assumed callback budget.
3. The phone profile (a smaller canvas) is much cheaper (about 4 ms at 1x, 12-13.5 ms at 4x), which shows cost scales with canvas area and device-resolution compositing, consistent with the unit costs below.

### 2.2 R3 lab engine and existing subsystems (cited)

| Item | Value | Tag and source |
|---|---|---|
| R3 lab night, desktop | 2.70 ms (p95 4.1, 60.2 fps) | cited, `generated/lab-perf-0_5c-after.json` |
| R3 lab night, 4x | 9.32 ms (p95 14.1, 52.8 fps) | cited |
| R3 lab night, 6x | 13.22 ms (p95 20.1, 39.2 fps) | cited |
| R3 lab day, 4x | 5.7 ms, 59.6 fps | cited |
| Production `drawWeather` net, hills | 0.71 ms 1x / 2.99 ms 4x | cited, `generated/living-world/measure-weather-emulation.json` |
| ... heavy rain | 0.93 / 4.11 | cited |
| ... heartmoor mist | 0.79 / 4.09 | cited |
| ... spine snow | 0.13 / 0.51 | cited |
| Lighting (existing optimisation) | <= 2 ms JS mid phone, 0.5 ms desktop, <= 24 lights, art-resolution buffers | cited, `PHASE_0_5C_LIGHTING_PERF.md` |
| Lab memory | 2068 canvases, 3.9 MP, ~15.6 MB at 4 B/px | cited |

The lab R3 baseline at 4x (9.32 ms) leaves 0.68 ms headroom against the 10 ms 60 fps callback budget and 10.68 ms against the 20 ms 30 fps budget (sim from cited baseline). The production number (35.5 ms) is 3.8x the lab figure, so the R3 art-resolution composition is the prerequisite for everything else.

## 3. Unit costs (measured, `measured-units.json`)

Microbenchmarks, amplified by repeating each timed block R times to beat the 0.1 ms timer grain. ms per batch, 1x / 4x:

| Operation (batch) | phone-art 225x487 | phone-device 1170x2532 |
|---|---|---|
| rain drops, one path (110) | 0.127 / 0.589 | n/a |
| fillRect 2x2 (400) | 0.135 / 0.592 | n/a |
| character frame blit (24) | 0.294 / 1.275 | 6.25 / 30.4 |
| soft lighter sprite banks (9) | 0.478 / 2.10 | 13.8 / 65.2 |
| cached fog layer, upscaled | 0.389 / 1.614 | 9.45 / 40.8 |
| full-canvas multiply | 0.085 / 0.371 | 2.48 / 15.2 |
| art to device integer upscale | n/a | 1.557 / 10.2 |
| rotated sprite (100) | 0.707 / 3.275 | n/a |

Takeaways (measured): the same operation costs roughly 20-30x more at device resolution than at art resolution. Compose everything at the art buffer and upscale once. Rotated-sprite sway is 5x the cost of a frame swap, so environment animation should be frame swaps, not per-frame transforms. Soft additive banks (today's mist, 9 banks) cost about 1.2x (art) to 1.5x (device) one cached fog layer, so the fog saving comes from moving it to the art buffer and refreshing it at most every 2 s, not from the layer itself.

Audio (offline render of 8 s on desktop, measured; main-thread cost is graph construction, so these are render-thread proxies): empty graph 2.2 ms; 1 noise bed 15.8 ms; 6 beds 84.4; 16 beds 222.7; 32 beds 452.7; 1 oscillator 8.2; 16 oscillators 91.5; 32 oscillators 187.1; 6 beds + 10 oscillators + convolver + compressor 240 ms. That is 3.0 % of one core in real time at the largest graph tested. Not a phone audio measurement.

Boot (measured/emulation, `measured-boot.json`, 5 reps, includes parsing the 1.57 MB main bundle and procedural asset generation, loopback network): navigation to `__varath` median 577 ms (desktop 1x), 512 ms (phone 1x), 2028 ms (desktop 4x), 1883 ms (phone 4x). Heap after boot 11-16 MB; live canvases 17-25 (5.4-9.8 MP).

## 4. Projected allocation for the proposed systems (sim from unit costs, art-resolution buffer)

Caps follow doc 38; times are sim from the unit rows. Mobile = phone-art / phone-device at 4x emulation.

| System | Cap (High) | Desktop ms | Mobile 4x ms | Tag |
|---|---|---|---|---|
| Character animation | 24 characters in view, cached frames only | 0.352 | 1.275 | sim |
| Creature animation | 12 creatures, bosses count 2 | 0.176 | 0.638 | sim |
| Combat fx | 8 live fx, 6 projectiles, 48 sparks, 12 floats | 0.064 | 0.247 | sim |
| Environment animation | 120 animated props, frame swap only | 0.02 | 0.08 | assumed |
| Wind | 1 global scalar, O(1) | 0.01 | 0.05 | assumed |
| Rain | 110 drops + 26 splashes (60/8 low, 0 reduced) | 0.17 | 0.742 | sim |
| Fog / mist | ONE cached art-res layer, refresh <= 2 s | 1.08 | 1.614 | sim |
| Particles | 160 primitives (70 low, 0 reduced), <= 8 emitters | 0.064 | 0.237 | sim |
| Decorative fauna | 24 (10 low) | 0.091 | 0.348 | sim |
| Lighting (existing, preserved) | <= 24 lights, art buffers | 0.5 | 2.0 | cited |
| World to device upscale | exactly 1 per frame | 0.51 | 10.2 | sim |
| Total | | 3.04 | 17.43 | sim |
| Total, new systems only (excludes lighting and upscale already inside the lab baseline) | | 2.03 | 5.23 | sim |

Verdicts (model output): new systems (5.23 ms at 4x) fit inside the R3 lab 30 fps headroom (10.68 ms): YES. They do NOT fit inside the R3 lab 60 fps headroom (0.68 ms): NO. They have no headroom at all on the current production renderer (35.5 ms at 4x vs 20 ms): NO. Consequence:

- Target 60 fps with all caps at High on a 4x-class device is not supported by this model. The default mobile target should be 30 fps with the full High caps, or 60 fps at the T2 tier below.
- Nothing in this table ships on the production render path until the R3 art-resolution composition (or an equivalent saving) is in place.

Exclusions and limits: pose selection (assumed 0.002 ms per actor) and procedural frame generation are not in the table (generation is budgeted separately in section 7); GPU raster is not modelled; unit rows are isolated, real frames add cache and state-change costs, so the sum is a lower bound. Re-validate every row in a combined scene once the systems exist.

## 5. Caps, culling and refresh rules (proposal)

- Animated actors: 24 characters, 12 creatures, 2 bosses animated at once; beyond viewport + 2 tiles nothing animates.
- Particles: 160 per view High, 70 Low, 0 reduced-motion; hard-edged primitives, no soft sprite per particle; visible emitters <= 8; off-screen emitters hold state and do not draw.
- Rain 110/26 High, 60/8 Low, 0 reduced; drawn on the art buffer, not at device resolution (production draws at device resolution today).
- Fauna: 24 High, 10 Low; 60 Hz within 8 tiles, 30 Hz to viewport + 2, none beyond. Animated props 120 High, 40 Low.
- Cached layers: fog one art-resolution layer refreshed at most every 2 s (8 s Low), weather grade only on the 300 s window change, wind a 60 Hz scalar, ambient light on phase change and at most 4 Hz.
- Interiors: no weather, no flocks. Hidden tab: stop render loop, weather and audio timers (audio timers are not stopped today).
- Viewport culling is the first lever; adaptive quality is the second; the simplest effective implementation is the cached art-resolution layer plus the existing lab Auto tier, so no new scheduling system is proposed.
- Reduced-motion and the OS preference (see DEF-25 work) map to the "reduced" column; gameplay information must not depend on animation.

## 6. Degradation ladder (proposal)

| Tier | Trigger | Actions |
|---|---|---|
| T0 full | start, interval <= 1.2x vsync | all High caps |
| T1 shed decoration | interval > 1.2x vsync for 2 s | fauna 24 to 10, leaves and drips off, motes off, emitters <= 12, glow off |
| T2 shed weather and fx | interval > 1.45x vsync for 2 s (existing Auto rule) | rain 110 to 60, splashes 26 to 8, fog refresh 2 s to 8 s, combat fx 8 to 4, character and creature animation to 2 frames per state, props static except nearest 40 |
| T3 30 fps cap | T2 for 5 s without recovery | render every second frame (game tick unchanged), fauna and ambient emitters off, weather becomes one fog layer plus static grade |
| T4 minimal | T3 for 10 s | no weather, emitters or fauna, props static, effects text only, lighting Low; equals the existing performance mode |
| Recovery | retry one tier up after 8 s (existing lab rule) | longer lock after failed retries |

Savings per tier are not yet measured; they must be measured per tier once the systems exist (CANNOT TEST today).

## 7. Memory and asset generation

- One R3 character spec = 21 animation frames x 3 facings (right mirrored) = 63 frames x 56x60 px = 0.81 MB at 4 B/px (sim).
- Proposal: animated-sprite cache <= 24 MB mobile, <= 48 MB desktop, LRU by spec key; characters resident <= 7 specs within a 6 MB mobile characters cap (sim from the figure above; it means at most 7 distinct character specs are resident, others are generated on demand or share base layers).
- Lab canvases: 2068 / 3.9 MP / 15.6 MB (cited). GPU memory is not measured; MB assume 4 B/px and are upper bounds.
- No per-frame canvas allocation; buffers are created at load or scene change only.
- Asset generation: at most 2 ms synchronous per frame and at most 4 frames generated per frame, in idle slices (`requestIdleCallback` or the 2 ms slice), never in the draw call that first needs the frame; show the idle frame until ready (proposal). Boot generation is currently inside the 0.5-0.6 s desktop boot (cannot be separated without a source hook).
- Audio: <= 24 concurrent voices, <= 6 ambient beds, <= 12 one-shots per second (proposal, assumed until a device audio test exists). Offline render cost of the full proposed mix is about 240 ms per 8 s on desktop (measured, a render-thread proxy).

## 8. Lighting preservation

The existing lighting optimisation is preserved as is: art-resolution buffers, <= 24 visible light sources, <= 2 ms JS on a mid phone (cited), Auto quality tier unchanged. New systems must not re-implement lighting at device resolution, must not add per-frame canvas allocation, and must keep night grading as a single multiply on the art buffer. Day/night calibration values (doc 46) are independent of this budget; the cost of a darker veil is a single full-canvas multiply (0.085 ms art / 0.371 ms 4x phone-art, measured).

## 9. Work-package implications (proposal, no replacement of phase numbers)

1. Move production composition to the art-resolution buffer (prerequisite; removes the 20-30x device-resolution premium).
2. Shared animation foundations with cached frames and frame swaps.
3. Weather: one cached fog layer, rain on the art buffer, then audio beds within the voice cap.
4. Adaptive quality: reuse the lab Auto tier and ladder above.
5. Re-measure the combined scene on the owner's physical device.

## 10. What is not measured

- Any physical device, GPU raster, thermals, battery, real rAF pacing.
- Real combined scenes with the proposed systems (they do not exist); section 4 is arithmetic.
- Per-tier savings of the degradation ladder.
- Audio main-thread cost on a device; asset-generation cost separate from parse and boot.
- Phone-profile coverage is two cells only; desktop coverage is seven cells.
- Weather, night and combat increments on the production renderer are within noise on this shared runner.

Files: `tools/combined-budget.ts`; `docs/v2/generated/budget/measured-units.json`, `measured-scenarios.json`, `measured-scenarios-phone.json`, `measured-boot.json`, `combined-budget.json`.
