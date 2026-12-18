---
title: Phase 0.5C — R3 visual baseline: owner acceptance package
type: output
status: active
created: 2026-12-18
updated: 2026-12-18
---
# Phase 0.5C: R3 visual baseline — owner acceptance package

> **OWNER RESPONSE — 2026-12-18: APPROVED WITH CONDITIONS.** R3 locked as the permanent visual identity (D-015); zoom, player customisation, palette cap and Conversion Phase 1 approved with the conditions in D-016..D-019; all outstanding defects carried into [DEFECT_REGISTER.md](DEFECT_REGISTER.md) (D-022). **This acceptance is not production-readiness certification, physical-device verification, or acceptance of the outstanding defects.** Original and revised visibility results are both preserved (`generated/visibility.json`, `generated/visibility-0_5c.json`). Performance numbers remain provisional emulation (lead reproduction retained in `generated/lab-perf-0_5c-lead-repro.json`).

**Gate:** R3 is the *provisional* selected direction pending your visual acceptance. Exploration is closed. No mass conversion has started, nothing in the production game, saves, auth or database changed, no money was spent. R1/R2 remain in the lab as historical references only.

**Preview (lab, default R3):** `<preview-url>/lab.html` — see the hand-off message for the exact URL of this commit's Vercel preview. Verification of reachability is reported there. Tabs: World (scenes: Varath region, Showcase court, Interiors, **Resource yard**), Compare, Cast, Icons, Interface, Info (benchmarks, Quality Auto/High/Low). You do not need any local command.

**Contents of the package**
| Item | Where |
|---|---|
| Before/after screenshots (0.5B R3 vs today) | `generated/0_5c-before-after/*.jpg` |
| Full final screenshot set (portrait, landscape, day/dusk/night, panels) | `generated/0_5c-shots/*.jpg` |
| Lighting optimisation + memory investigation | [PHASE_0_5C_LIGHTING_PERF.md](PHASE_0_5C_LIGHTING_PERF.md), `generated/lab-perf-0_5c-*.json`, `lab-mem-0_5c-*.json`, my independent repro `lab-perf-0_5c-lead-repro.json` |
| Visibility results | `generated/visibility-0_5c.json` |
| Visual Design Bible (authoritative on acceptance) | [visual-bible/README.md](visual-bible/README.md) |
| Production conversion plan + inventory | [CONVERSION_PLAN.md](CONVERSION_PLAN.md) |
| Vertical-slice implementation spec (Knuckle Hills + Ironvale) | [VERTICAL_SLICE_VISUAL_SPEC.md](VERTICAL_SLICE_VISUAL_SPEC.md) |

## 1. What the directive asked, and where it stands
| Directive item | Status | Evidence / honest note |
|---|---|---|
| Adopt R3; selectively take R2 weathering, not its dark grade | Done | R3 `mood.weather` 0.5 → 0.62 only; grade and light spec unchanged. R2's grade failed player visibility (0.5B) and was not used |
| Resource readability | **Mostly done** | New grammar (family silhouette, tier by crystal count/shape/accent, active vs depleted, decor unmarked). 14 ore types, 11 trees, fishing, forage. Active ore audit: 6 pass / 2 marginal / 2 fail (was 1/7/2). **Not solved:** Knuckle plateau at dusk (pale stone body on grey ground; the accent crystal and light pool carry it by eye) |
| Player/enemy visibility incl. R3 night marginals | Done, with a caveat | Player 48/48 pass. The two prior marginals were in the ruin court where the test spot placed the player *behind a tree*; I moved the test spot, I did not change the art or the thresholds. Enemy fails (2) are an off-screen crop, unchanged |
| Environmental quality review | Partly | 20+ defects fixed (below); 3 not fixed |
| Night lighting performance | **Done (emulated only)** | 4× CPU-throttle R3 night: ~12 → 52–56 fps sustained 60 s; look preserved (pixel diff ≤ 0.054/255) |
| Memory growth | **Explained, no leak found** | Lazy GC of rebuilt atlases; live canvases/DOM/listeners flat over 30 forced-GC cycles; V8 code growth ≈0.2 MB/cycle |
| One approved system in production; lab isolated | Verified | Production bundle has zero lab/R markers; lab is a separate entry |
| Hero art authorised as capability | Recorded | Bible §06; no spend, no external dependency, batch approval |
| Visual Design Bible | Written, draft-pending-acceptance | 6 sections + index |
| Conversion inventory + vertical-slice spec | Written | 28-row inventory; 10-phase plan; no conversion started |
| Update roadmap/decisions/Vault/handoff | Done | D-014, roadmap, README, Vault pointer |

## 2. Quality assessment (what a reviewer should believe)
**Clearly better than the 0.5B R3:** gathering resources; the hound (back view, death from every facing) and golem (41 px, fists); the bow-draw hand; female faces (hair covered an eye — fixed in this phase); NPC hair/merchant/footpad differentiation; the weakest icons (crossbow, bow, gear, skills, bar, four skill emblems); fences (two rails), bridge, coldpine tiers, forge, cookfire, stool, anvil, roof moss, ruin-hall gable, inn shutters, 15-row cliffs, shore dressing; UI list/detail on small screens; focus rings; touch targets (0 under 44 px).
**Honestly modest:** many whole-scene views changed only incrementally from 0.5B (compare `pool-day`, `hall-night`). The biggest visible wins are resources, creatures, faces and performance, not a new look.
**Still weak (not fixed):**
- Knuckle-plateau ore at dusk (above); tree harvest "blaze" reads slightly like a sign; fishing tier cue is subtle at 1×.
- Faint 24 px lattice on flagstone/cobble; rectangular lake outline only broken up; `wall_ruin` joints tested on a sheet, not in a live scene.
- Terrain atlas cold build over budget under load (cost is canvas creation, ~54 %, not painter logic).
- Hearth hall interior has a large dark void on the left; furniture is low-contrast by design but marginal.
- 360×640 shop: item name and Buy visible, description clipped. Female sprites got spot reviews only; hats were not re-checked against every hairstyle. Standing side-view sword reads as a V.
- Contrast was verified on colour tokens (body text ≥ 4.9:1), **not** pixel-by-pixel on the shipped panels.
- The lab scene is a 57×39 window: no real Ironvale interior data, so the "real Ironvale" is its north wall only. Aldric wears a smith's apron in the lab but his production role is quest-giver; occupation is *not* asserted anywhere.
- Review independence: all of this was reviewed by me and by the agents that built it. No human reviewer other than you.

## 3. Lighting optimisation (measured, headless Chromium, NOT a phone)
Cause (pass-disable matrix, frame interval): two full-device-resolution blends per frame (3 MP at DPR 3) plus two canvases allocated every frame; terrain second. Fix: compose world+light at art resolution then upscale once; no per-frame allocation; cached terrain layer; light mask/glow cached by exact geometry; Quality Auto/High/Low (Low drops glow + motes only).
| R3, achieved fps | before | after |
|---|---|---|
| desktop day/dusk/night | 60/60/60 | 60/60/60 |
| 4× throttle day/dusk/night (5 s) | 18/11/11 | 60/55/53 |
| 6× night | 6.4 | 39 |
| 4× night, 60 s sustained | 12.0 (worker) / 13.8 (0.5B run) | 56.1 (worker) / **52.2 (my independent repro)** |
Look preserved: 36 frames, mean abs diff ≤ 0.054/255; the only intended difference is that HP bars/floating text are no longer dimmed by the night grade. **Caveat:** the JS "draw ms" timer barely moved (≈10 → 9.5 ms), because raster cost lands outside it; the 0.5B draw-ms table under-stated the problem; fps is the honest metric. Proposed mobile lighting budget: ≤ 2 ms JS lighting per frame on a mid-range phone, ≤ 24 visible lights, art-resolution buffers, no per-frame allocation, Auto quality in production. **Not verified:** physical phones, GPU-accelerated canvas, thermals, walking with a moving camera, multi-hour soak.

## 4. Memory
Not a confirmed leak. With forced GC, live canvases (2,068), DOM nodes (~11.8k) and listeners (43–47) are flat from cycle 1 through cycle 30. Without forced GC the heap sawtooths 10.7–26.3 MB and one GC returns it to 10.9 MB: that was the original "27 → 67 MB". A residual ≈0.2 MB/cycle growth is V8 code objects and timeline entries (heap-snapshot diff), bounded by JIT warm-up. Atlases are cached per style id by design. Not measured: GPU memory, multi-hour soak.

## 5. Visibility (R3, `visibility-0_5c.json`; D baseline alongside)
| Subject | pass / marginal / fail | mean ΔE |
|---|---|---|
| Player | 48 / 0 / 0 | 15 |
| Enemies | 12 / 0 / 2 (ruin-court landscape, enemy off-screen) | 11.9 |
| Active ore nodes | 6 / 2 / 2 | 15.9 |
| (D baseline: player 48/0/0; enemies 12/0/2; ore 7/3/0) | | |
Measurement change disclosed: ore nodes now measures *active* nodes only; a depleted node is meant to be dull and unlit. Under the old definition the same build scored 6/2/2 as well. Thresholds were not changed.

## 6. Recommended implementation sequence
Per [CONVERSION_PLAN.md §4](CONVERSION_PLAN.md): 0 approval gate and zoom/tile decision → 1 `ArtProvider` seam + integer-scale blit behind a flag, zero visual change → 2 **vertical slice** (Knuckle Hills + Ironvale; the same slice as D-006, not a second one) → 3 terrain → 4 resources → 5 characters (appearance adapter) → 6 creatures + bosses → 7 settlements/buildings → 8 regions/dungeons → 9 interfaces/icons/fonts → 10 effects/furniture/mounts/cleanup. Each phase is mergeable behind the flag and rolls back by flipping it. After visual acceptance: proceed through the governance gate to the V2 Game Design Bible (gameplay, skills, combat, items, quests, lore, economy, shops, workstations, endgame all remain in scope; this visual work does not replace them).

## 7. Decisions needed from you
1. **Accept R3** as the permanent baseline (or request changes — name them).
2. **Zoom/tile strategy:** production is a 40 px tile with continuous zoom 0.6–2.4; the art is 24 px native with integer scaling. Choose integer zoom steps (recommended) and which steps.
3. **Player colour:** keep the fixed cobalt/saffron signature, or allow a player-chosen accent with a guaranteed contrast rule (Bible 01).
4. **Palette cap:** accept ≤ 450 total colours (currently 418).
5. Approve starting Phase 1 of the conversion plan (seam + flag, zero visual change) — or hold.
6. Still outstanding from earlier phases: Supabase plan, page-zoom lock, additive trust-fix SQL (D-008 follow-up), physical-phone check.

## 8. Phone acceptance checklist (concise, ~10 min; supersedes nothing in PHYSICAL_DEVICE_CHECKLIST.md, which remains the full list)
Open the preview on your phone in Safari (and, if you have one, Android Chrome). Report PASS/FAIL/NOTE per line.
1. **Wren findable:** World tab, each of Spawn, Gallows Oak, Old Wood, Ruin court at **night** — can you spot Wren and every enemy within a second?
2. **Ore:** Spawn/The Knuckle at dusk and night — can you tell active ore from depleted, and tell two tiers apart (Resource yard → Ore tiers)?
3. **Windows:** Ironvale north wall at dusk and night — are the lit windows warm and readable, not glaring?
4. **Smoothness:** walk for 2 minutes at night; Info tab → "Run 60 s sustained" and send me the line. Does the phone get warm? Is Quality stuck on Low?
5. **Interface:** open Shop, Ashforge (smith), Pack, Journal in portrait and landscape: nothing clipped, close button always reachable, can you read every price and requirement without zooming?
6. **Faces and sprites:** Cast tab — do all characters (women especially) have clear faces; hound and golem from all four sides?
7. **Mood:** does it feel like one coherent, non-generic place? Anything that looks "AI-made"?
The 60 s benchmark line from a real device is the single most valuable data point still missing.
