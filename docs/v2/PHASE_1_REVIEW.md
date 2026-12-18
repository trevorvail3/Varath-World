---
title: Conversion Phase 1 - independent review (reviewer instance)
type: output
status: active
created: 2026-12-18
updated: 2026-12-18
---

# Conversion Phase 1 independent review

Scope: `git diff 7b17aa5..29d8386` for `src/client/art/*`, `src/client/render.ts`, `src/main.ts`, `package.json`, `sims/artseam.ts`, `tools/phase1-*.ts`, `tools/check-bundle-boundary.ts`, against OWNER_DIRECTIVE_2026-12-18C sections 2-3 and PHASE_1_SEAM.md. Date 2026-12-18.

**Independence limits (honest).** The reviewer is another Claude model instance spawned by the lead agent that coordinated the work. It is not a human principal and did not have a separate organisational identity. This review is real second-pair-of-eyes evidence (everything below marked V was executed fresh by the reviewer, nothing is copied from `docs/v2/generated/phase1-seam/*.json`), but it **cannot count as a signed IVPF principal verification**. Owner sign-off remains required.

Evidence classes: V = executed by the reviewer in this session, I = inferred from reading code, O = outstanding / not done.

## 1. Verdict table

| # | Finding | Severity | Evidence | Recommendation |
|---|---|---|---|---|
| 1 | Flag-off executes the original code: `LegacyArtProvider` calls `legacyDrawObject`/`legacyDrawPlayer` (which call the original `drawObject`/`drawPlayer` with the original 10-12 args in the original order) and the terrain blit is the same 9-argument `drawImage`. Argument evaluation order (`monsterAttack(...)`, `playerAction`, `resolveGear`, mount object) is preserved. No behavioural drift found. | none | I (diff read) + V (0 differing px, see 2) | Accept |
| 2 | Pixel equivalence reproduced independently: 24 scenarios, 72 diffs, 0 differing pixels, noise floor 0, 0 page errors, 6/6 rollback runs 0 px. | none | V | Accept |
| 3 | Negative control re-validated: 0.5 px terrain-blit offset in the seam provider gives flag-off 0 px, flag-on about 98-108k px differing, harness exit 1. | none | V | Accept. Gap: the control only perturbs the terrain hook. Object and player hooks were not negative-controlled by the reviewer (O). |
| 4 | `src/main.ts` imported `./client/art/provider.ts` BEFORE `./client/compat.ts`, contradicting the file's own "polyfills must load first" rule. Not currently harmful (provider.ts pulls only `flag.ts` and `storage.ts`, which have no polyfill-dependent top-level code) but a latent ordering trap. | Low | I (read), V (tsc 0, vite build 0, sim:artseam 45/0 after fix) | **Fixed by reviewer**: the import now sits after `compat.ts` (one line moved in `src/main.ts`). No behavioural change. |
| 5 | Test handle `window.__varath.art` is created only inside `if (TEST_MODE)` (`?test=1`); without it `window.__varath` is `undefined` (verified in a real browser against the built dist, also with `?art=seam`). `?test=1` itself is a pre-existing offline path, not introduced here. | none | V (`tools/phase1-flag-check.ts`) | Accept |
| 6 | Flag lifecycle verified in a real browser: default legacy and nothing persisted; `?art=seam` does not persist; localStorage `seam` survives reload; removing the key and reloading rolls back; `?art=legacy`, `?art=bogus`, `?art=` (empty) all override a stored `seam`; stored garbage fails closed; case-insensitive `SEAM`; storage that throws on access does not crash and `?art=seam` still works; runtime `set("legacy")` freezes the hook counters. 18/18. | none | V | Accept |
| 7 | Edge: `?art=` (empty) and `?art=0` force legacy, which is the correct fail-closed direction. A user can enable the pass-through in production with `?art=seam` (the flag is not test-gated); it is a pass-through with identical pixels, so exposure is benign today. It would matter once a real provider exists (Phase 2): gate production exposure then. | Info | I + V | Note for Phase 2 design |
| 8 | Hot-path cost with flag off: three indirect calls per frame-object/player/chunk, 11 field stores per terrain chunk, 12 per object, 10 per player; no allocation (scratch objects module-level). The scratch requests retain references to the last `g`, `def`, `chunk`, `attack`, `mount` until overwritten (no leak of consequence, bounded). Cost is small but the 5 % criterion is not proven either way here. | Low | I; perf V only as harness smoke (O for the real measurement) | Lead to run `tools/phase1-perf2.ts` quietly; see section 4 |
| 9 | No save, auth or core impact: the diff touches only the listed files; nothing under `src/core`, `server`, `src/content`; `sim:storage` exit 0. `MonsterAttack` became `export` (type only). | none | V (diff stat, sims) | Accept. Real Supabase/cloud save remains O. |
| 10 | Old `tools/phase1-perf.ts` design flaws: fixed run order A, A2, B, C every round (position bias), only 3 rounds, no confidence intervals, so a 6.9 %/7.2 % blip cannot be separated from noise. | Medium (measurement validity) | I | Replaced by `tools/phase1-perf2.ts` (section 4); old file left untouched |
| 11 | `npm run build` and `npm run test:layout` currently FAIL in the shared working tree because of another worker's untracked file `tools/progression-validate.ts` (TS6133 unused `trueOrphans`, `stationedWorld`, and TS6199). `tsc` includes `tools/`. This is unrelated to the seam; `npm run build` passed (exit 0) earlier in this review before that file appeared. | Medium (blocks the lead's commit gates) | V | Lead: fix those unused variables before committing, then re-run `npm run build` and `npm run test:layout` |
| 12 | Equivalence scope limits (already disclosed by the author, confirmed): per-tile path, instances and interiors, mounts, weather, hitsplats, other hours not covered; baseline was built from 7b17aa5, and `git diff --stat b00b6c3 7b17aa5 -- src` is empty, so it is identical to the b00b6c3 baseline the author used. | Low | V | Re-run `tools/phase1-equivalence.ts` as the flag-off regression gate in every later phase |

No real defect that changes rendering, saves or auth was found.

## 2. Pixel equivalence (reproduced from clean builds)

Baseline = `git worktree` of `7b17aa5` (seam absent), `vite build`. Seam = HEAD working tree, `vite build`. Command: `npx tsx tools/phase1-equivalence.ts <dist-base> <dist-seam> <out>`.
- exit 0; 24 scenarios (3 viewports x 2 hours x 4 spots), 72 canvas diffs: A2-vs-A (noise floor) 0, B (flag off) 0, C (flag on) 0 differing pixels; `noiseFloorZero: true`, failures 0, page errors 0.
- Rollback (flag on, runtime switch to legacy, compared with a freshly driven baseline): 6/6 runs 0 px; seam counters stop after rollback; hooks exercised while on (object, player, terrain all counted).
- Negative control: seam build with `r.dx + 0.5` in the seam terrain blit, desktop viewport only: flag-off 0 px, flag-on 98,131 to 108,025 px, exit 1, noise floor still 0. The harness can see a half-pixel error.

## 3. Regression suite (real exit codes, this working tree)

| Command | Exit |
|---|---|
| `npx tsc --noEmit` (before other workers' files appeared) | 0 |
| `npm run build` (same moment) | 0 |
| `npx tsc --noEmit` later (shared tree incl. `tools/progression-validate.ts`) | non-zero, only in that file (finding 11) |
| `npx vite build` (after, incl. my main.ts fix) | 0 |
| all 24 `sim:*` scripts in package.json (appearance, artseam, art, bonus, camps, collection, death, feats, ironman, mastery, quests, matrix, rates, routines, status, storage, styles, thieving, tick, towns, ttk, world, zones, firsthour) | each 0 |
| `sim:matrix:kit` | 0 (`sim:matrix:dodge` not run) |
| `npm run validate` / `validate:negative` | 0 / 0 |
| `npm run test:onboarding` | 0 (errors: 0) |
| `npm run test:layout` | 2 (fails at its `npm run build` step because of finding 11, not a layout failure) |
| `npx tsx tools/layout-check.ts dist current <out>` (the layout step itself, on a fresh `vite build`) | 0, "no hard failures" |
| `npm run check:bundle -- dist` | 0 (128 lab markers, 0 hits in main graph, own negative control PASS) |
| `npm run check:bundle -- dist --inject` | 1, as intended (injected marker detected) |
| `npx tsx tools/phase1-flag-check.ts <seam dist>` (new) | 0, 18 checks |
| `npx tsx sims/artseam.ts` after the main.ts fix | 0, 45 checks, 0 failed |

Not executed: physical device, real Supabase login/cloud save, `sim:matrix:dodge`, `test:cloud`, `test:net`.

## 4. Controlled paired perf harness: `tools/phase1-perf2.ts`

Design: variants A (baseline), A2 (baseline again = A/A noise floor), B (seam, flag off), C (seam, `?art=seam`); default 10 rounds x 300 recorded frames after 90 discarded warm-up frames per variant per cell (3 scenarios x CPU throttle 1x and 4x); within a round the order rotates and reverses on odd rounds so position and drift bias cancel; fresh browser context per run; per cell reports absolute frame-callback ms (mean, median, p95, p99 pooled), frame interval and fps, round-mean stdev, per-round paired ratio vs A (mean, stdev, 95 % bootstrap CI over rounds, 5000 resamples, seeded), absolute ms difference, and a verdict against THRESH (default 5 %: PASS only if the CI upper bound is below it, EXCEEDS if the CI lower bound is above it, else INCONCLUSIVE). The A2 row is the noise floor. The threshold is a parameter for reporting honesty; do not raise it to obtain a pass. Load gate: reads `/proc/loadavg` before the run (abort exit 3 if above `LOAD_MAX`, default 1.0) and before each round (limit `LOAD_MAX + 1.0`, because the harness's own pinned browser adds up to about 1 to the load average); readings are saved in the JSON. Pins itself and Chromium to the last two CPUs with `taskset -c` (override `CPUS=`, skip `P1_NOPIN=1`).

Usage (lead, on a quiet machine; check `uptime` first, load must be below 1.0):
```
npx vite build --outDir /tmp/dist-seam                    # HEAD
# baseline: git worktree add --detach /tmp/base 7b17aa5; ln -s $PWD/node_modules /tmp/base/node_modules; (cd /tmp/base && npx vite build --outDir /tmp/dist-base)
npx tsx tools/phase1-perf2.ts /tmp/dist-base /tmp/dist-seam docs/v2/generated/phase1-seam/perf2.json
# env: ROUNDS=10 FRAMES=300 WARM=90 THROTTLES=1,4 SCENARIOS=ironvale-noon,... THRESH=5 LOAD_MAX=1.0 CPUS=2,3
```
Full default run is 3 scenarios x 2 throttles x 10 rounds x 4 variants = 240 page runs; the 4x cells are slow (each 300 frames at about 11-13 fps); expect on the order of an hour or more.

Smoke test (done by the reviewer, NOT a measurement): `ROUNDS=1 FRAMES=60 WARM=30 THROTTLES=1 SCENARIOS=ironvale-noon LOAD_MAX=99` ran to completion, exit 0, produced the table (the CI shows NaN with a single round, expected). The load gate was also checked: at load 1.9 the default invocation aborted with exit 3 before launching a browser. The smoke numbers were taken while other workers were using the CPU and must not be used as evidence. **No perf conclusion is drawn in this review.** The 6.9 % / 7.2 % question stays open until the lead's quiet run.

## 5. Recommended disposition: conditionally accept (keep the seam), with conditions

Reasons: (a) correctness evidence is strong and independently reproduced: 0 differing pixels in 72 comparisons with a validated-sensitive harness and a validated rollback; (b) flag-off runs the original functions, default is off, fail-closed parsing, test handle not exposed in production, no core/save/auth/server change; (c) no defect found other than a harmless import ordering, fixed; (d) reverting would discard a verified, reversible, default-off, +1.4 KB seam for an unproven performance concern. Not "correct": nothing needs correcting beyond finding 4. Not "revert": no evidence of a regression, only an inconclusive measurement.

Conditions for converting to a full accept:
1. The lead runs `tools/phase1-perf2.ts` on a quiet machine. If the B (flag-off) row is PASS or INCONCLUSIVE with an absolute difference well under about 0.5 ms and an A2 noise floor of the same size, accept. If B is EXCEEDS (CI lower bound above 5 %), change disposition to correct (for example, hoist the scratch-field writes behind a `provider.id` check or specialise the legacy path) and re-measure; revert only if a correction cannot bring B inside the criterion. C (flag on) is not default and is informational.
2. Fix finding 11 (unrelated tools file) so `npm run build` and `test:layout` are green before the commit.
3. A human principal signs the phase exit (this review is not that).
4. Physical-device acceptance remains mandatory before any production rollout of R3, per the owner directive; it is not required to close this rendering abstraction.

## 6. Files touched by this review
- `src/main.ts` (one import moved after `compat.ts`; no other src change)
- `tools/phase1-perf2.ts` (new), `tools/phase1-flag-check.ts` (new)
- `docs/v2/PHASE_1_REVIEW.md` (this file)
Nothing committed or pushed. Scratch builds, worktrees and logs lived under the session scratchpad; the two temporary git worktrees were removed.

## Controlled paired performance result (lead run, 2026-12-18, quiet machine)
Harness `tools/phase1-perf2.ts`; baseline = commit 7b17aa5 build, seam = HEAD build; 10 interleaved rounds × 300 frames after 90 warm-up; CPUs 2,3 pinned; load 0.08 at start (raw `generated/phase1-seam/perf2.json`). Chromium headless, software rendering; 4× is CDP emulation, **not a phone**. `LOAD_MAX=1.5` (a first attempt with the default aborted at load 2.04 against a 2.0 mid-run limit, a self-induced excursion from the pinned browser; no data from it was kept).

| Cell | A (baseline) mean ms | B (seam, flag off) vs A | C (seam, flag on) vs A | A2 vs A (noise floor) |
|---|---|---|---|---|
| ironvale-noon 1× | 9.15 | −1.6 % [−6.1, +3.5] | −0.3 % [−4.3, +4.2] | −1.3 % |
| ironvale-noon 4× | 33.07 | −0.6 % [−3.6, +2.7] | −3.3 % [−8.4, +2.3] | −0.1 % |
| knuckle-plateau-noon 1× | 8.54 | +0.3 % [−2.5, +3.3] | −1.4 % [−3.6, +0.5] | −1.9 % |
| knuckle-plateau-noon 4× | 28.37 | **+3.8 % [−2.4, +10.6]** inconclusive | +2.4 % [−4.3, +8.7] inconclusive | +0.3 % |

**Reading:** 14 of 16 rows PASS, 2 INCONCLUSIVE, **0 EXCEED** (no CI lower bound above +5 %). The earlier +6.9 % / +7.2 % were within the noise this harness measures (run-to-run sd 3.5–11 %; A2 vs A spans −1.9…+0.3 %). The one cell that stays inconclusive (Knuckle 4×) is also the noisiest (sd 11 %); its absolute difference is +0.84 ms at 28 ms (flag off), fps 13.9 → 13.6. **Practical significance: none demonstrated; a regression ≤ ~10 % in that one emulated cell is not excluded.** Threshold unchanged (5 %).
**Disposition (lead, agreeing with the independent reviewer): CONDITIONALLY ACCEPT** the seam: keep default-off, do not revert, do not extend. Close fully only when (a) a human principal signs the phase exit, (b) the Knuckle 4× cell is re-measured on a phone-class device or a longer run, and (c) the `?art=seam` flag is gated once a real provider exists. Not claimed: any physical-device performance.
