---
title: DEF-25 safety remediation (lightning flash, shake, reduced motion)
type: spec
status: draft
created: 2026-12-18
updated: 2026-12-18
---
# DEF-25 safety remediation

**Status: design, evidence and an UNAPPLIED patch. Nothing under `src/` was changed. Nothing was committed, pushed or deployed.**

**Automated analysis is not certified photosensitivity compliance.** Every number below comes from a simulated analyser run in headless Chromium with software rendering. It is evidence for the owner and reviewers, not a certification. No person with photosensitive epilepsy, and no Harding-type or equivalent certified tool, was involved.

## 0. Verdict

| Question | Answer |
|---|---|
| May the patch be applied to `src/` now? | **No.** Applying it needs a knowing owner decision that is, in substance, an exception to IVPF rule C14. IVPF has no waiver mechanism, and the owner said not to invent another exception. The patch is therefore held, unapplied. |
| Compliant path | Option A (section 1.4): register, verify G1-G14, owner gate decision, then build milestone SAFE-0. |
| Faster path | Option B (section 1.5): the owner records a chat approval of a specific decision. Choose it knowingly. It is an exception in effect, not a new IVPF feature. |
| Does the evidence say it is urgent? | Less than DEF-25 states. The numeric claim was not reproduced (section 5). Reduced-motion not reaching the canvas (DEF-26) and the owner's design standard still stand. |

## 1. IVPF analysis (a)

### 1.1 Rules that apply to a `src/` change

- **Rule C14**, enforced at `/home/user/ivpf/ivpf/contain.py:151-155` and in `ivpf/standard.py` `gate_problems` (about line 656): once a schema-2 roadmap is in force, build, verify and launch work waits for a verified plan gate G14. There is no override. Baseline, research and plan work is never gated.
- **Game track** (`ivpf/docs/tracks/game.md`): G14 needs G1-G13 each verified or reviewed-excluded. Only `justify` requirements can be excluded, and G14 itself cannot. Verification needs a signed principal who is not the evidence author. The DEF-25 patch is stage-4 build work: G15 (build planned scope) and G17 (accessibility and settings, `justify`, depends on G14 and G10).
- **Varath World state**: prepared, not registered, nothing verified. The draft roadmap `docs/v2/ivpf/roadmap.json` allows actions `research analyze plan document test review` and the writable area `docs/v2/**` only. `src/**` is not writable under it.
- **No waiver mechanism**: `docs/v2/ivpf/EXCEPTION_PHASE1.md` section 3. Chat approvals with purpose `governance` or `scope.delegate` are informational only. The Phase 1 seam exception was a one-time owner decision and does not extend to later work.
- **C14 not being mechanically in force** is "a coverage gap, not a clearance" (`IVPF_RECONCILIATION.md` section 3). The absence of a blocking tool is not permission.

### 1.2 Is a pre-G14 patch possible without a new exception?

Honest answer: **no**. A src change before a verified G14 is exactly what C14 exists to stop. The owner's directive approves the remediation "subject to the applicable IVPF authorization requirements" and says not to invent another exception, so the directive itself does not clear C14.

### 1.3 What was done under the rules

Builds, type-checks, headless captures and a patched build in a scratch copy (outside the repo) were treated as analysis and design verification (baseline and research work, never gated). `src/` is unmodified in the repo. This is a judgement call and is flagged for the verifying principal to confirm or reject.

### 1.4 Option A: compliant path

1. Register the roadmap (`docs/v2/ivpf/README.md` section 4, steps 1-6).
2. Add DEF-25 and DEF-26 as a plan-stage backlog item (G9/G14) with a first build milestone **SAFE-0** and measurable exit criteria (section 6).
3. Verify G1-G13, then G14, then the owner records `gate.decide` accept at stage 3.
4. A higher roadmap revision adds `implement` to actions and `src/client/**`, `sims/**` to writable areas.
5. Run SAFE-0. Verification by a principal other than the author.

### 1.5 Option B: owner chat approval (faster, an exception in effect)

The owner would record an approval modelled on `EXCEPTION_PHASE1.md` section 5 (records like CA-0005 to CA-0009). Draft shape, to be completed with the owner's verbatim words:

```json
{
  "purpose": "governance",
  "subject": {"decision": "VARATH-DEF25-SAFETY-PATCH-PRE-G14"},
  "scope": "Apply docs/v2/generated/safety/def25-proposed.patch to src/client, sims/motion.ts and package.json only; no other src change; no deployment",
  "owner_words": "<verbatim, written by the owner>"
}
```

IVPF records the words; it cannot grant the exception. The owner must choose it knowingly, and it must not be generalised to later work.

## 2. Inventory (b)

Current tree at HEAD `378c85d`. Canvas first, then DOM/CSS. "Reaches" means how reduce-motion currently reaches it.

### 2.1 Canvas and loop

| Where | Effect | Intensity | Frequency | Area | Reduce-motion reaches it? |
|---|---|---|---|---|---|
| `src/client/render.ts:2727-2731` | Lightning: `rgba(235,240,255,0.16)` full-view `fillRect` when heavy rain AND `Math.sin(now/90)>0` AND `frac(floor(now/4200)*3.3)>0.86` | alpha 0.16 | 565 ms period (1.77 Hz) on/off for a 4.2 s slot, about 7 flashes per event. Slots fire for about 14% of heavy-rain slots; heavy rain is about 15% of 5-minute windows per biome | 100% of view | No. Skipped only in perfMode |
| `src/client/loop.ts:451, 835` (field and `shakeOffset`), triggers at 1057 (boss kill mag 6, 440 ms), 1076 (death mag 9, 500 ms), 1309 (hit mag 2+6*frac, 280 ms) | Screen shake | measured peak 7.07 px (boss kill), 10.7 px (death) | analytic 8.8 Hz (x), 12.2 Hz (y) | whole canvas translation | No. Ungated |
| `src/client/loop.ts:2262` `drawHurtVignette` | Red radial vignette; low-HP pulse | edge alpha up to 0.5 over 420 ms (cap 0.6); pulse `sin(now/220)` up to 0.32 | pulse 0.72 Hz | screen edges | No |
| `src/client/render.ts:1969` | Boss telegraph tiles, red/orange | alpha 0.08-0.52 | 1.77 Hz | radius-1 slam, 9 tiles, well under 1% of frame | No; the outline persists as a static cue |
| `src/client/loop.ts:1913` | Target glow | alpha 0.15-0.75 | 0.80 Hz | 1 tile | No |
| `src/client/loop.ts:2010-2021` | Tutorial arrow flash and bob | flash | 0.88 Hz | small | No |
| `src/client/loop.ts:218, 1923` | Tap flash | one-shot 450 ms | once | small | No |
| `src/client/loop.ts:2290` | Death overlay | static 0.68 | none | full | n/a (static) |
| `src/client/render.ts` 2322, 2368 (`sin(now/240)`), 4456 (/110), 4607 (/90), 4663 (/90), 4744 (/130), 6369 (/120), 6511 (/180), 5863 (/300), 6400 (/180), 7300 (/130) | Fire, flame and forge flicker | sub-tile | at most 1.77 Hz | sub-tile | No |
| `src/client/render.ts:2493-2500` | Day/night veil | continuous, max 0.0314 per second | none | full | n/a (gradual) |
| `src/client/render.ts:96` | Brightness slider `darkFactor` | user-set | none | full | n/a |

Canvas code reads reduce-motion in 0 places.

### 2.2 DOM and CSS (`src/style.css`)

Infinite animations: `gravePulse` 374 (1 s), `specReady` 406 (0.8 s), `specPulse` 415 (0.9 s), `hp-pulse` 479 (0.9 s), `title-pulse` 1251 and 1938, `playGlow` 3479 (2.4 s), `champion-glow` 4537 (1.6 s), `boss-glow` 4557 (1.5 s), `tension-shake` 4889 (0.18 s linear, translateX +-3 px, 5.6 Hz, tension box only). One-shots: `guide-flash` 2040 (0.9 s), `save-flash` 4643 (1.6 s).

Gating: the `.reduce-motion` class (`hud.ts` about lines 79-88, 115, 314) and `@media (prefers-reduced-motion: reduce)` at `style.css:542` set animation-duration to 0.001 ms and iteration-count to 1. So the DOM is covered. `prefers-reduced-motion` appears once in `src` (style.css:542); there is no TypeScript `matchMedia` for it. The lab (`src/lab`) has no lightning or shake, and `r-ui.ts:355` honours the preference.

## 3. Remediation design (c)

- **Default behaviour**: no full-screen abrupt flash. Lightning becomes a localised radial glow, centre at x 0.15-0.85 and y 0.05-0.30 of the view, radius 0.55 of the larger dimension, with a smoothstep envelope: rise 350 ms, fall 900 ms, optional echo at 700 ms at 55% strength about half the time. Peak alpha 0.07 in "soft", 0.03 in "dim", none when off. 9 s slots at p=0.45. Only under heavy rain, as now.
- **Settings model** (`motion.ts`, three stored keys): `varath-reduce-motion` (existing; unset means follow the OS), `varath-reduce-flashes` (unset follows reduce-motion/OS), `varath-shake` (`off|reduced|full`, default `reduced`). Settings rows: "Reduce motion", "Reduce flashes", "Screen shake" slider.
- **OS preference is a default only**: an explicit player choice always wins over `prefers-reduced-motion` (pure resolvers `resolveReduceMotion`, `resolveReduceFlashes`, `resolveShake`, `resolveLightning`). `watchOsMotionPreference` follows live changes only while no explicit choice is stored.
- **Shake**: `full` is the legacy formula. `reduced` is half amplitude capped at 4 CSS px, slower (`sin(age/45)`, `cos(age/32)`). `off` is zero.
- **Hurt and low-HP**: peak 0.5 over 420 ms normally, 0.22 over 900 ms when reducing flashes. Low-HP pulse slowed or static.
- **Telegraph, target glow, tutorial arrow**: pulsing replaced with a steady value under reduce-motion; shapes and outlines remain.
- **Gameplay information without animation or flashing**: boss slam tiles keep a static outline; target and tutorial remain visible as static marks; hurt and death are conveyed by HP bar, text and the persistent death overlay. This is by design, but only the static-cue behaviour in the patched code was checked (section 4); no player has tried it.
- **Behaviour changes to disclose**: shake default becomes "reduced"; the OS preference now also drives the `<html>` class on first run. Divergences from bible 35: peak 0.07 localised glow (bible 0.08 wash) and echo at 700 ms (bible 420 ms).

## 4. Patch and verification (d)

File: `docs/v2/generated/safety/def25-proposed.patch` (518 lines, header says **NOT APPLIED**). Diffstat: 6 files, +350/-33: new `src/client/motion.ts`, edits to `render.ts`, `loop.ts`, `hud.ts`, new `sims/motion.ts`, `package.json` (`sim:motion` script). Apply later with `git apply docs/v2/generated/safety/def25-proposed.patch`, only after authorisation.

Verified in scratch copies outside the repo:

- Patched scratch copy: `npx tsc --noEmit` clean; `npm run build` exit 0.
- Pristine HEAD plus patch: `git apply --check` OK, tsc OK.
- `sims/motion.ts` OK: lightning peak 0.07 (soft) and 0.03 (dim), about 2.96 events per minute, max step 0.0050 alpha per frame at 60 fps; shake, preference and wiring checks pass. Worst sRGB-composited luminance step: soft 0.0297, dim 0.0125, legacy alpha 0.16 gives 0.0713. A mutant (peak 0.16 plus legacy string) fails the sim, as it should.
- `sims/storage.ts` in the scratch copy: OK.
- Browser UI check on the patched dist: with OS reduce the `<html>` class is `reduce-motion` and both toggles are checked; with no preference both are unchecked; the Screen shake row is present. Explicit-override-beats-OS is covered only by the pure sim test, not in the browser.

## 5. Measured results and the DEF-25 finding (e)

### 5.1 Tool

`tools/safety-flash-analyse.ts` (Playwright, Chromium, virtual clock for requestAnimationFrame, performance.now and Date.now, in-page box-filter downsample to 128 wide, canvas only). Analyser: per-pixel relative luminance on linearised sRGB; zig-zag transition detector at 0.10 with darker state below 0.80; flashes counted as floor(transitions/2) with a conservative reading; sliding 1 s windows; flashed area via an integral image over a 1/3 x 1/3 window (also whole-frame); red metric. Also reports whole-frame mean swings of 0.02 or more, per-pixel step p50/p95/max and mean-luminance range.

Commands: `npx tsx tools/safety-flash-analyse.ts --self-test [--out dir]`; `--capture --dist <dir> --label <name> --out <dir> [--scenarios ...] [--storm-start-ms N --storm-frames M]`; `--list`.

**Thresholds are recalled from WCAG 2.x SC 2.3.1 and are UNVERIFIED.** The WCAG page was refused by the session proxy (HTTP 403) on 2026-12-18, so the criterion text was not re-fetched. As recalled: a general flash is a pair of opposing luminance changes of 10% or more of maximum with the darker state below 0.80; red flash uses R/(R+G+B) of 0.8 or more; content passes if there are no more than 3 flashes in any 1 s, or the flashed area is at most 25% of any 341x256 rectangle at 1024x768 (about 0.006 sr). Re-verify the text before relying on any of it.

### 5.2 Controls (self-test, run and passing)

11 fixtures plus a mutation check. Negative controls (must be flagged): white/black 6 Hz, grey 6 Hz, red/black 6 Hz, half-screen 4 Hz. Positive controls (must pass): static, slow fade, small-area strobe, low-amplitude 8 Hz, bright-both-states, slow red pulse. A 2 Hz full-screen strobe is BELOW by the frequency rule (documented). Detector-disabled mutation is caught. End to end: a mutant build with a 6 Hz full-screen white strobe at alpha 0.9 gives EXCEEDS_THRESHOLD, 6 per second area-qualified, 100% area (mean luminance 0.0248 to 0.7307), saved as `def25-negative-control-mutant.json`.

### 5.3 Results table

Columns: build, scenario, seconds, mean luminance range, max mean step per frame, per-pixel median step max, max single pixel step, whole-frame swings >= 0.02 (max per second), general area-qualified flashes per second, max flashed area in a window, general verdict, red area-qualified per second, red verdict. "BELOW" means below the recalled threshold. Current: `def25-current.json`. Patched storm rows: `def25-patched-storm-midnight-window.json` (start 2500 ms, 540 frames, comparable baseline). Other patched rows: `def25-patched-full-run.json`. The patched hurt, low-HP and shake scenarios include a bolt at about 3.9 s because the epoch is a heavy-rain window.

| build | scenario | s | mean L | max mean step | px med step | px max | swings | gen/s | area | gen | red/s | red |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| current | storm-night-hills-desktop | 9 | 0.0248 to 0.0666 | 0.0416 | 0.0432 | 0.078 | 16 (5/s) | 0 | 0.51% | BELOW | 0 | BELOW |
| current | storm-night-hills-phone | 9 | 0.0253 to 0.0660 | 0.0403 | 0.0399 | 0.139 | 16 (5/s) | 0 | 2.05% | BELOW | 0 | BELOW |
| current | storm-night-city-desktop | 9 | 0.0376 to 0.0834 | 0.0454 | 0.0463 | 0.148 | 16 (5/s) | 0 | 0.73% | BELOW | 0 | BELOW |
| current | storm-noon-hills-desktop | 9 | 0.0555 to 0.1075 | 0.0519 | 0.0542 | 0.082 | 16 (5/s) | 0 | 0.65% | BELOW | 0 | BELOW |
| current | hurt-single-night-hills | 3 | 0.0254 to 0.0268 | 0.0003 | 0.0002 | 0.042 | 0 (0/s) | 0 | 0.36% | BELOW | 0 | BELOW |
| current | hurt-every-tick-night-hills | 6 | 0.0250 to 0.0268 | 0.0011 | 0.0005 | 0.349 | 0 (0/s) | 0 | 0.36% | BELOW | 0 | BELOW |
| current | lowhp-pulse-night-hills | 5 | 0.0252 to 0.0259 | 0.0003 | 0.0001 | 0.030 | 0 (0/s) | 0 | 0.36% | BELOW | 0 | BELOW |
| current | shake-boss-kill | 1 | 0.0257 to 0.0260 | 0.0002 | 0.0009 | 0.187 | 0 (0/s) | 0 | 0.65% | BELOW | 0 | BELOW |
| current | shake-player-died | 1 | 0.0257 to 0.0263 | 0.0004 | 0.0011 | 0.262 | 0 (0/s) | 0 | 0.94% | BELOW | 0 | BELOW |
| patched | storm-night-hills-desktop | 9 | 0.0249 to 0.0296 | 0.0005 | 0.0001 | 0.029 | 0 (0/s) | 0 | 0.36% | BELOW | 0 | BELOW |
| patched | storm-night-hills-phone | 9 | 0.0253 to 0.0308 | 0.0006 | 0.0003 | 0.078 | 0 (0/s) | 0 | 0.88% | BELOW | 0 | BELOW |
| patched | storm-night-city-desktop | 9 | 0.0377 to 0.0433 | 0.0005 | 0.0003 | 0.037 | 0 (0/s) | 0 | 0.36% | BELOW | 0 | BELOW |
| patched | storm-noon-hills-desktop | 9 | 0.0555 to 0.0611 | 0.0006 | 0.0001 | 0.028 | 0 (0/s) | 0 | 0.36% | BELOW | 0 | BELOW |
| patched | hurt-single-night-hills | 3 | 0.0254 to 0.0296 | 0.0005 | 0.0002 | 0.042 | 0 (0/s) | 0 | 0.36% | BELOW | 0 | BELOW |
| patched | hurt-every-tick-night-hills | 6 | 0.0250 to 0.0299 | 0.0011 | 0.0010 | 0.349 | 0 (0/s) | 0 | 0.36% | BELOW | 0 | BELOW |
| patched | lowhp-pulse-night-hills | 5 | 0.0252 to 0.0296 | 0.0005 | 0.0002 | 0.030 | 0 (0/s) | 0 | 0.36% | BELOW | 0 | BELOW |
| patched | shake-boss-kill | 1 | 0.0257 to 0.0258 | 0.0001 | 0.0000 | 0.064 | 0 (0/s) | 0 | 0.36% | BELOW | 0 | BELOW |
| patched | shake-player-died | 1 | 0.0257 to 0.0259 | 0.0001 | 0.0000 | 0.072 | 0 (0/s) | 0 | 0.44% | BELOW | 0 | BELOW |

Shake (measured by canvas `setTransform` translation): current boss kill peak 7.07 px and death 10.7 px, about 9 Hz x and 13-14 Hz y; patched boss kill 3.13 px and death 4.3 px (coarse sampling about 4.6/5.8 Hz; analytic about 3.5/5 Hz). Frame PNGs for the current and patched brightest and darkest storm frames: `docs/v2/generated/safety/frames/`. Visual check: the current brightest frame is visibly washed across the whole frame; the patched one is not.

### 5.4 The DEF-25 numeric claim was NOT reproduced

- The register's about 0.119 "safe alpha bound" corresponds to linear-light blending (computed 0.115 from black with a wash luminance of 0.872). The canvas blends in gamma-encoded sRGB. The actual luminance step of the 0.16 wash is about 0.02 (from black, 0.0198) to 0.07 (mid-grey, 0.0709), below the 0.10 threshold.
- The rate of about 1.77 Hz is within the 3-flashes-per-second allowance.
- The measured current build is BELOW threshold in every scenario for both general and red flashes. Residual flashed area of about 0.36% in every scenario is the ambient flicker floor.
- **The defect still stands** on the owner's design standard (no abrupt full-screen flashes), the ungated reduce-motion path (DEF-26), whole-frame mean luminance rising about 2.7x abruptly (0.0248 to 0.0666), and about 7 repeats per event.
- **Recommendation**: correct the DEF-25 wording in `DEFECT_REGISTER.md`. This worker did not edit it (not an owned file).
- This is a simulation finding with an unverified threshold reading. It is not a clearance of the current build either.

## 6. Test plan (SAFE-0 exit criteria, proposed)

1. Self-test of the analyser passes with all controls (current: passes).
2. Capture the patched build with the analyser: all scenarios BELOW, max mean step per frame at most 0.01, no whole-frame swing of 0.02 or more (patched storm: 0.0005 and 0, from the run above).
3. `npm run sim:motion` passes; mutation check fails as expected.
4. Browser check of the three settings, OS preference default, and explicit choice beating the OS (not yet covered in-browser).
5. Confirm gameplay information is available with shake off, flashes reduced and reduce-motion on (boss tiles outlined, hurt shown in HP, death overlay static).
6. Re-fetch the WCAG 2.3.1 text and check the analyser thresholds against it.
7. Physical devices (phone, desktop, a bright-room display) and human review, including a qualified accessibility reviewer. The photosensitivity-specific certified check remains outstanding and unclaimed.

## 7. Limitations

- Headless Chromium, software rendering, 60 fps virtual clock, canvas pixels only; not the display chain, not real brightness, not viewing distance.
- Downsample to 128 px wide may under-represent small bright regions.
- Thresholds unverified (section 5.1); 341x256 at 1024x768 area rule approximated as a 1/3-window fraction.
- Harness bugs found and fixed during the work (shake start time, window comparability) are recorded in the JSONs; the first patched storm window was not comparable and was re-run.
- No player testing.

## 8. Files

Tool: `tools/safety-flash-analyse.ts`. Evidence: `docs/v2/generated/safety/*.json`, `def25-proposed.patch`, `frames/*.png`. Related: `DEFECT_REGISTER.md` (DEF-25 to DEF-28), `ACCESSIBILITY_AUDIT.md`, design-bible 35 and 38, `IVPF_RECONCILIATION.md`, `ivpf/EXCEPTION_PHASE1.md`.
