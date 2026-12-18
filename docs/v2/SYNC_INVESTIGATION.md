---
title: "V2 Animation Synchronisation Investigation (DEF-27 S1-S7 and owner items)"
type: output
status: draft
created: 2026-12-18
updated: 2026-12-18
---

# Animation synchronisation investigation

Investigation only. No file under `src/` was changed (IVPF C14). Every correction below is a PROPOSAL, not implemented. No production deployment, no physical device, no certified result.

Harnesses (all new files, test-first, predicates declared before the run, positive and negative controls recorded):

| Tool | What it does | Output |
|---|---|---|
| `tools/sync-core.ts` | Deterministic Node harness on the real core (`sims/harness.ts`), injected rng and `now`, fixed seeds. `--self-test` runs controls only. | `docs/v2/generated/sync/core.json` (29 controls, all passed) |
| `tools/sync-browser.ts <dist>` | The production client in headless Chromium (`?test=1`, `__varath`) on a fully manual page clock (`tools/sync-lib.ts`: fake rAF, `performance.now`, `Date.now`, seeded `Math.random`, `__jump(ms)` to simulate a stall). | `docs/v2/generated/sync/browser.json` |
| `tools/sync-lib.ts` | Static server, manual clock, page boot. | n/a |

Evidence tags used: REPRODUCED / NOT REPRODUCED / CANNOT TEST. Classification: confirmed defect, architectural concern, hypothetical risk, not a defect.

## Summary table

| Id | Candidate | Outcome | Classification | Sev |
|---|---|---|---|---|
| S1a | Tick clock trails wall clock after a stall | REPRODUCED | confirmed defect | P2 |
| S1b | Intent-stamped schedules delay first gather/mining XP after a stall | REPRODUCED | confirmed defect | P2 |
| S1c | Visual release vs damage tick offset | REPRODUCED | confirmed defect | P2 |
| S1d | Off-grid weapon speeds jitter release-to-impact | REPRODUCED | architectural concern | P3 |
| S1e | Eat delay and flee timer use the wall stamp | REPRODUCED | confirmed defect | P2 |
| S1f | Proposed oracle (tick-derived time to impact) | NOT REPRODUCED (oracle holds) | validates proposal | n/a |
| S2 | Fishing animation interval frozen at cast | REPRODUCED | confirmed defect | P3 |
| S3 | Projectile spawned on every DAMAGE regardless of kind | REPRODUCED (static and runtime) | confirmed defect | P3 |
| S4 | Failed gather rolls emit no event | REPRODUCED | confirmed defect | P3 |
| S5 | Walk stride phase shared by all actors | REPRODUCED (analytic only) | architectural concern | P3 |
| S6 | Attack option invisible to the renderer | REPRODUCED | architectural concern | P3 |
| S7 | Weather per-client consistency | REPRODUCED | architectural concern | P3 |
| E1 | Weapon swap leaves `actionInterval` stale | REPRODUCED | confirmed defect | P3 |
| E2 | Gather wield leaves tool in mainhand, combat draws a sword | REPRODUCED | confirmed defect (DEF-20) | P3 |
| E3 | Duplicated 2400 literal in the pose | NOT REPRODUCED | hypothetical risk | P4 |
| I1 | Intent to first step latency | REPRODUCED | architectural concern | P4 |
| I2 | Cancel mid-strike lands damage | NOT REPRODUCED | not a defect | n/a |
| I3 | Depletion tick consistency | NOT REPRODUCED | not a defect | n/a |

## Root cause shared by S1a-S1e

`tick()` (`src/core/worldCore.ts:5491-5521`) is a fixed-step accumulator: TICK_MS 600, MAX_CATCHUP 4 (`:79`), elapsed clamped to 2 x TICK_MS (`:5507`). After a stall the dropped backlog is discarded, so `state.tickNow` permanently trails the wall clock by about (stall - 1200 ms). Intents are stamped with `ctxAt(performance.now())` (`src/main.ts:383`), so any schedule written as `ctx.now + interval` (60 sites, inventory in core.json `wallStampInventory`) lands in the wall domain while the engine compares it against `tickNow`. The renderer then reads `nextActionAt - performance.now()` (`src/client/render.ts:8645-8649`), a third reading of the same value. Only eat and flee were exercised; the other 58 stamp sites are untested (CANNOT TEST here, listed below).

## S1a - tick domain offset (REPRODUCED)

Hypothesis: after a stall the tick clock keeps a permanent offset. Predicate: `wall - tickNow` after 60 s of healthy running. Result: offset equals stall - 1200 and does not recover. Sweep (stall, offset): 1800 -> 600, 5000 -> 3800, 20000 -> 18800, 300000 -> 298800 ms. Tick rate stays ~100 per 60 s. Location above. Proposal (A, one line, `src/main.ts`): stamp intents with `ctxAt(state.tickNow || performance.now())`. Proposal (B): when tick() drops backlog, advance `tickNow` by the dropped whole ticks and shift outstanding absolute schedules. (A) is smaller.

## S1b - first gather XP after a stall (REPRODUCED)

Mining XP first arrives at mean 3.6 s (max 4.75 s) healthy; after a 20 s stall mean 20.58 s (max 20.8 s). With tick-stamped intents it returns to 2.43-2.8 s (harness variant, not a src change). Real client (B1, browser.json): mining after a 20 s stall produced 0 XP in 15 s against first XP at ~4.6 s healthy. A 5 s stall delays first XP to ~15.0 s.

## S1c - release vs impact (REPRODUCED)

Healthy: the visual release (strike pose end) to damage offset is constant per run but depends on intent phase, 160-400 ms. After a 20 s stall it is 19008 ms (18808 with tick-stamped intents, because the pose is still wall-based). Real client (B1 combat): healthy 6 strike windows, 6 events, release-to-event offset ~50 ms (frame granularity). stall5s-before: lag 3817 ms, 1 window, offsets 4267-11450 ms. stall20s-before: lag 18817 ms, 0 events in 15 s. stall20s-mid: offsets 50 ms then 21050-28267 ms. Primary evidence is the renderer pose input `until = nextActionAt - performance.now()` (range -12600..2383); the pixel-energy metric is secondary, noisy and only a caveated cross-check.

## S1d - off-grid weapon speeds (REPRODUCED, architectural)

Release-to-impact jitter is up to 408-558 ms (mean ~200-290 ms) for speeds 1600, 1700, 1850, 1900, 2000, 2200, 2600, 3200, 3400, 3500, 3800; on-grid speeds (1800, 2400, 3000, 3600) show <= 8 ms. This is inherent to resolving damage on a 600 ms tick; it only becomes visible once weapon-specific strike animations exist. Proposal: aim the strike at the resolving tick (oracle S1f).

## S1e - eat and flee (REPRODUCED)

Eat delay 2000 ms with no stall vs 20608 ms after a 20 s stall (2000 with tick-stamped). Flee `pursueUntil - tickNow` 8200 vs 27000 (hill_wolf). Locations `src/core/worldCore.ts:3772`, `:2358`. Same one-line fix as S1a. Note this is core-visible (changes a gameplay pause), not only a visual.

## S1f - oracle validation (NOT REPRODUCED, which is the desired result)

Proposal oracle: `tImpact = lastTickAt + max(1, ceil((nextActionAt - tickNow)/TICK_MS)) * TICK_MS`. Max error 8 ms at stall 0 and at stall 20000 across swings (<= 10 ms in all S1c cases). It reads only existing state, so it is not a competing timing system.

## S2 - fishing interval (REPRODUCED)

`actionInterval` is written once at cast (`worldCore.ts:1671/1677`) while `gatherStep` re-rolls the catch interval each catch (`:6385`). 70 waits over 8 seeds: real step 2109-4067 ms (mean 3125) vs frozen 2209-3978 per seed; 55 of 70 waits outside 5 %; mean absolute progress-fraction error 0.079; max pose jump 0.378; pinned-at-full time 6.6 %. XP and catch timing are correct; only the ring and pose drift. Proposal (read-only): derive progress from the schedule, `1 - (nextActionAt - simNow)/step`; engine option: refresh `actionInterval` where the re-roll happens (needs separate authorisation). Fishing spots also move off after ~45 s (noted, handled in the harness by multi-seed loops).

## S3 - projectiles on inappropriate damage events (REPRODUCED)

Static: the DAMAGE handler (`src/client/loop.ts:1302`) calls `spawnProjectile` for every DAMAGE regardless of `kind`; there are 10 DAMAGE emit sites (list in core.json). Runtime (B2, browser.json): bowHit (positive control) pushed 4 projectiles, all legitimate; meleeHit (negative control) 0; a poisoned monster with an idle bow player pushed 1 arrow (illegitimate, kind poison); a poisoned player vs a never-firing archer pushed 1 arrow (illegitimate). Damage kinds seen: monster/miss, player/miss, monster/hit. Projectile life measured 183 ms (170 ms LIFE rounded to frames). B3: the hit-splat float is born at the same instant as the projectile, so the number appears before the arrow lands. Proposal (client only): gate on `kind` hit/miss from the swing, and delay splat/pop/sound by flight time or start the projectile at tImpact - 170.

## S4 - silent failures (REPRODUCED)

Mining level 1: 59 of 80 swings silent (21 successes); woodcutting (skill id `forestry`): 64 of 80 silent. Failed rolls emit zero events. Theft failure emits DAMAGE + LOG(err) (theft needs `mode:"steal"`); success emits XP_GAINED + LOG. Cooking burn emits ITEM_GAINED(burnt) + LOG with no XP. This corrects the audit wording "craft burns emit no event". Proposal needs a core event addition (e.g. `ACTION_FAILED`), which requires its own authorisation under the DEF-27 closure rule; interim client option is to infer a swing from the swing schedule.

## S5 - stride lockstep (REPRODUCED, analytic only)

Stride phase depends on `now/110` only (`render.ts:6873`): 1.447 Hz, 345.6 ms footfall period, 1.74 footfalls per 600 ms tile, identical phase for every actor. Not pixel-verified in the renderer (the renderer was not instrumented): CANNOT TEST as a pixel check. Proposal: per-actor phase from walked distance plus an actor hash.

## S6 - attack option (REPRODUCED)

56 client files outside `hud.ts` contain zero reads of attackOption/weaponStyle; `hud.ts` has 2 sites. The arm angle is identical (-0.12) for all 3 options (`render.ts:8645-8669`). Design gap for the animation foundations, not a desync. Proposal: expose the existing player state read-only and key pose families on weaponStyle x option.

## S7 - weather per-client consistency (REPRODUCED, architectural)

Answer derived from code, reported honestly:

- Rain presence: window `floor(Date.now()/300000)`, `wet = frac(win*17.31 + seed)` (`render.ts:2702`), rain when wet > 0.62, heavy when wet > 0.85 (about 38 % rain, 15 % heavy per biome). It uses the client epoch, no timezone term, nothing from the server, nothing from the core. Two clients with correct clocks agree. A reload keeps `Date.now()`, so rain presence is stable across reloads (the audit claim "differs per reload" is wrong for presence; only drop phase and lightning timing change).
- Under client clock skew the clients disagree, exact calculation: 1 s 0.16 %; 30 s 4.65 %; 120 s 18.6 %; 300 s 46.5 % of the time.
- Day phase uses `Date.now() % 420000` (`render.ts:2491`, `audio.ts:44`), same dependency.
- Lightning is `sin(now/90) > 0 && frac(floor(now/4200)*3.3) > 0.86` on the page clock (`:2727`): per client, never agrees. Fraction of time on 7.15 %; two clients joint 0.29 % vs 0.51 % if independent.
- Browser B4: heavy/heavy and dry/dry pixel diffs 0 of 64000 sampled (controls); heavy vs dry 89; timezone change 0; 20 s skew across a window boundary 110; 1 s skew 0; same epoch with page clock origin shifted 137 s 523 (drop phase). Lightning: client A 125 detected frames = 125 predicted by the formula; client B 0 in the same 20 s; coincidence 0.

Conclusion: same-region clients with correct clocks see the same rain presence; they never see the same lightning or drop phase; clock-skewed clients can see opposite weather. Not an engine desync. Proposal: one pure function `weatherAt(epoch, biome)` fed by `ctx.epoch` (already passed to the core) with a server-offset estimate if available. The photosensitivity of the full-screen lightning wash (alpha 0.16) is DEF-25's remit, not assessed here and no compliance is claimed.

## E1-E3 - equipment transitions

- E1 (REPRODUCED): after dagger_1 (1600) to hammer_1 (3200) `actionInterval` stays 1600; the strike particle burst is offset 1192-1592 ms (median 1400) from the damage (`render.ts:2121`, `worldCore.ts:7896`, `:4200`). The pose uses the live speed and is unaffected. Proposal: refresh `actionInterval` in resolveCombat (authorisation needed) or use the S1f oracle.
- E2 (REPRODUCED): a mining wield leaves pickaxe_1 in the mainhand, the original sword goes to the pack; combat then draws a "sword" pose for the pickaxe at 2400 ms (`worldCore.ts:1697`, `render.ts:8650-8653`). DEF-20 owns the fix; animation should key on tool kind and fall back to an improvised pose.
- E3 (NOT REPRODUCED): the pose interval agrees with the core for all weapons; the duplicated literal 2400 is a hypothetical risk (P4).

## I1-I3 - activity interruptions

- I1 (REPRODUCED, architectural): intent-to-first-step latency 112-608 ms (mean 357); activity is idle at intent in 6 of 6. Inherent to tick movement, masked by interpolation. Proposal: hold the last pose for at most one tick or play a turn pose.
- I2 (NOT REPRODUCED): cancel mid-strike lands no damage.
- I3 (NOT REPRODUCED): depletion tick is consistent.

## Corrections to earlier audit statements

1. "Craft burns emit no event": wrong, a burn emits ITEM_GAINED + LOG (no XP).
2. "Weather differs per reload": wrong for rain presence; right for drop phase and lightning.
3. Mining/woodcutting failure silence is confirmed, with measured rates (74 % and 80 %).

## Method validity and caveats

- Core harness is deterministic with fixed seeds; the self-test controls (positive and negative) must pass before results are trusted. All 29 passed in the final run.
- Browser tests run on a manual clock and software raster. They prove logic and pose inputs, not real rAF pacing.
- Source anchors (file:line) are checked for drift by the `anchors` block in core.json; line numbers reflect the tree at investigation time.
- Determinism of core.json across two consecutive runs was not separately confirmed.

## CANNOT TEST (not claimed)

- Any physical device or real vsync-paced browser.
- Audio-to-visual synchronisation.
- A pixel-level check of S5 lockstep in the renderer.
- The other 58 wall-stamp sites (buffs, stun, poison, shop stock, craft clock, spell cooldowns). Only eat and flee were exercised; each needs its own test.
- Any core change (ACTION_FAILED event, `actionInterval` refresh, DAMAGE source field). They need separate authorisation and are not designed to change gameplay values.
- Photosensitivity compliance of lightning (DEF-25), not assessed.

## Recommended order (proposal, no implementation)

1. One-line tick-domain intent stamping in `src/main.ts` (fixes S1a, S1b, S1e) plus the renderer oracle for S1c/S1d/E1. Needs IVPF gate; it touches `src/`.
2. Client-only projectile gating and splat delay (S3).
3. Animation foundations: S5 stride phase, S6 option-keyed poses, S2 schedule-derived progress.
4. Authorised core event addition for S4.
5. `weatherAt(epoch, biome)` for S7, after DEF-25 lightning remediation.
