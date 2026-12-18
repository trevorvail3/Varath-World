---
title: Extended-session stability results (Phase 0)
type: output
status: active
created: 2026-12-18
updated: 2026-12-18
---
# Extended-session stability

Tool: `tools/soak.ts` (7 minutes of scripted play: teleport across six regions, random taps, open/close dock tabs, 3 s frame sampling after forced GC, reload at the end). Supabase mocked; offline character; no real account. Raw: `generated/soak-phone-emulated-420s.json`, `generated/soak-desktop-420s.json`.

**Environment labels (do not conflate):**
| Label | What it is | Status |
|---|---|---|
| Desktop, software rendering | headless Chromium 1280x800, CPU-rasterised | **verified** (this run) |
| Phone *emulation* | same machine, 390x844 viewport, touch, dpr 2 | **verified** as emulation only. **Not an iPhone.** |
| Physical phone | real device, real GPU, thermals, iOS Safari | **outstanding** (see PHYSICAL_DEVICE_CHECKLIST.md) |

## Results (7 min each)
| Metric | Phone emulation | Desktop |
|---|---|---|
| JS heap after GC, start -> end | 8.1 -> 11.1 MB (+2.95) | 7.7 -> 11.2 MB (+3.5) |
| Heap shape | rises in the first ~2 min, then flat 10.8-11.3 MB | same |
| DOM nodes | 4.9k -> 5.5k (stepped, flat after) | 4.9k -> 5.2k (stepped) |
| Event listeners | 523 -> 652 (one step) | 523 -> 562 (one step) |
| Frame interval mean (first -> last sample) | 20.2 -> 22.6 ms | 21.7 -> 18.0 ms |
| p95 frame interval, last sample | 33.4 ms | 33.3 ms |
| Frames > 50 ms | 15 total, worst 66.7 ms | 8 total, worst 66.6 ms |
| Page/console errors | 0 | 0 |
| Save JSON valid in every sample / reload boots | yes / yes | yes / yes |

## Reading
- **No leak signature in 7 minutes.** Heap, DOM nodes and listeners step up when a panel is first opened (lazy UI construction) and then plateau. 7 minutes cannot rule out a slow leak over hours: a 2-hour soak is **outstanding**.
- **Frame interval of 18-23 ms means ~45-55 fps in this environment**, worse than the 8-12 ms in-game frame cost measured earlier because the soak adds teleports, taps and a software rasteriser with dpr 2 on the phone run. It says the software path is not a 60 fps proof; it says nothing reliable about an iPhone.
- The 50-67 ms spikes coincide with teleports (new chunks drawn). Plausible but not isolated.
- Save reliability here is JSON validity and boot after reload only. Gold after reload was 30 (phone) and 70 (desktop); I have not explained the 70 (random taps may have looted something) and I did **not** assert state equality across reload. Core save round-trip equality is covered by `sims/storage.ts` (passes) and `sims/firsthour.ts` (no lossy keys).
- Network during soak: only mocked Supabase calls.

## Not measured
Real-device FPS/thermals/battery, memory on iOS (Safari tab kill under pressure), 1-2 hour sessions, late-game save size/load time, real cloud save latency, tab-backgrounding resume on a phone.
