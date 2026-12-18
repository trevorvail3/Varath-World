# Phase 0.5C: night lighting performance and style-switch memory

Headless Chromium (software GL) on a shared 4-core cloud CPU. "4x/6x" = CDP CPU throttle at 390x844@3. **None of these are physical-device numbers.** Raw data: `docs/v2/generated/lab-perf-0_5c-*.json`, `lab-mem-0_5c-*.json`. Tools: `tools/lab-perf3.ts`, `lab-perf3-diff.ts`, `lab-perf3-mem.ts`, `lab-perf3-heap.ts`.

## A. Night lighting: the actual bottleneck
JS timers around each pass (`prof=1`) under-report because canvas raster cost lands at the next flush, so the pass-disable matrix (`off=` flag) was judged on the **rAF frame interval** (4x throttle, R3 night, baseline 72 ms/frame):

| Passes disabled | frame interval p50 |
|---|---|
| none | 72.7 ms |
| terrain | 50.8 |
| sprites+shadows+ghost | 66.5 |
| multiply + glow (full-screen light composites) | 33.2 |
| all of light | 29.6 |
| everything | 16.7 (vsync) |

Cause: lighting built two **full-device-resolution** composites per frame (multiply and additive glow, 1170x2532 = 3 MP each at DPR 3) and allocated two fresh canvases every frame. The mask was already art-resolution, then scaled up x3 per axis and blended at device resolution. Terrain (about 560 `drawImage` per frame) was second.

Fix (src/lab/engine.ts), all lossless:
1. World plus lighting are composed at **native art resolution** in a persistent offscreen, then integer-upscaled once (about 9x fewer pixels per blend). Bars and floating text stay at device resolution, drawn after the upscale.
2. No per-frame canvas allocation (`buf()` persistent buffers; `dispose()` frees them with width=0).
3. Terrain layer cached (rebuilt only when camera, water frame, style or scene changes).
4. Light mask and glow cached by exact disc geometry signature (integer centres and band radii, including flicker), so they rebuild only when a pixel would change.
5. Quality tier `auto|high|low` (Info tab button, `?quality=`). Auto drops to Low (no additive glow, no motes) only if the real frame interval stays >1.45x the observed vsync; it retries High after 8 s and locks Low longer after failed retries. Low was never needed up to 4x; it triggered once at 6x dusk.

### Before / after (R3, varath/gallows, 5 s unless noted, achieved fps = frames/time)
| Condition | Before fps | After fps | After frame interval p95 |
|---|---|---|---|
| desktop 1280x800 day/dusk/night | 60 / 60 / 60 | 60 / 60 / 60 | 17 ms |
| 4x day / dusk / night | 18.2 / 11.2 / 11.2 | 59.6 / 54.8 / 52.8 | 19.8 / 25.6 / 24.9 |
| 6x day / dusk / night | 10.2 / 7.4 / 6.4 | 41.0 / 35.6 / 39.2 | 33.9 / 38.3 / 33.4 |
| 4x night, 60 s sustained | 12.0 | 56.1 | 21.8 (p99 27.0) |
| 4x day, 60 s sustained | 18.9 | 57.7 | 20.9 |

JS "draw ms" (mean/p95/p99), 4x night: 11.9/19.1/50.8 before, 9.3/14.1/20.8 after; 60 s 4x night: 11.6/28.4/32.8 before, 8.8/11.8/15.0 after. Treat draw ms as a JS-side figure only; achieved fps is the real measure. Night remains about 3 ms costlier than day at 4x. Run-to-run noise is a few fps when other jobs share the machine.

### Look preserved (pixel diff, frozen time, same state; old engine + the resource worker's depleted-ore-light edit vs new)
36 frames (3 times of day x 2 viewports x 6 scenes/spots): mean abs diff 0.018 (day) / 0.019 (dusk) / 0.027 (night), max 0.054 of 255; at most 0.11% of pixels differ by >8. The only intentional difference is that enemy and player HP bars and floating text are now drawn at device resolution on top of the lit scene, so they are not dimmed by the night grade or occluded by taller sprites.

### Proposed mobile lighting budget
- Lighting total <= 2 ms JS per frame on a mid-range phone (about 0.5 ms desktop); whole frame JS <= 8 ms to hold 60 fps.
- <= 24 visible light sources (this scene: 16 to 21 visible, 25 to 30 total; each costs 5 mask discs and 5 glow discs, only on rebuild).
- All lighting buffers at art resolution (view/scale, about 0.1 MP; mask, glow, terrain and composite buffers about 0.4 MB each). Never blend at device resolution; never allocate canvases per frame.
- Keep Auto quality in the production port; Low drops glow and motes only (ambient grade, banded holes, window glow, shadows stay).
- Not verified: physical phones, GPU-accelerated canvas, thermals, a moving camera (terrain rebuilds on every camera step; native-res rebuild is cheap but I did not benchmark continuous walking).

## B. Memory growth (27 to 67 MB after 6 switch cycles)
Method: 30 cycles x 4 styles, forced GC (CDP `HeapProfiler.collectGarbage`) after each, `--expose-gc`, live canvases counted via WeakRef on `document.createElement('canvas')`, DOM counters, heap-snapshot diff.
- **Not a leak.** With forced GC, live canvases are flat from cycle 1 (2,068 canvases, 3.9 MP; 2,992 / 6.8 MP without dispose), DOM nodes flat (about 11.8k), listeners flat (43 to 47).
- Without forced GC the heap sawtooths 10.7 to 26.3 MB over 6 cycles and a single forced GC returns it to 10.9 MB: **lazy GC of rebuilt atlases**, which is what the original 27 to 67 MB was.
- With forced GC the JS heap still creeps about +0.2 MB/cycle (9.4 to 15.6 MB over 30 cycles with dispose; flat 9.4 to 9.6 without dispose). The snapshot diff (cycle 4 to 16) shows that growth is V8 `code` objects (+485, 0.73 MB) plus PerformanceLongTask timeline entries, not data. No atlas, canvas or listener growth. It is JIT warm-up, bounded.
- Classification: intentional caching plus delayed GC. Style caches are keyed by cfg.id and bounded, so no style `dispose` hook was added. `engine.dispose()` now also releases its offscreen buffers (width=0).
- Not verified: multi-hour soak, GPU-side memory (canvas MB figures assume 4 B/px).

## C. Production bundle
`npx vite build` produces two independent entries (`main` 1.57 MB, `lab` 0.88 MB) and no shared chunk besides a 0.7 kB modulepreload polyfill. The main bundle has zero matches for the lab/R-style markers ("Premium Medieval Fantasy", "LabEngine", "glowWarm", "__labEng", "lab.html"), and no file outside `src/lab/` imports `src/lab`. `index.html` loads only `main-*.js`. The lab page ships in the same dist as a separate page (by design) but nothing in the game loads it.
