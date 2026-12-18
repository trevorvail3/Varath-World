---
title: Executive report — Phase 0.5C acceptance, Conversion Phase 1, progression audit, governance
type: output
status: active
created: 2026-12-18
updated: 2026-12-18
---
# Integrated executive report (2026-12-18, after owner acceptance with conditions)

Evidence classes: **verified** (I ran/reproduced it) · **reported** (a worker ran it; I did not) · **inferred** · **outstanding**. No physical-device result exists anywhere.

## 1. Acceptance records
D-015..D-024 in [DECISIONS.md](DECISIONS.md). R3 locked; Bible active; zoom, customisation, palette, Phase 1 approved with conditions; defects carried to [DEFECT_REGISTER.md](DEFECT_REGISTER.md). Acceptance ≠ production readiness, device verification or defect acceptance.

## 2. Conversion Phase 1 — seam behind a flag ([PHASE_1_SEAM.md](PHASE_1_SEAM.md))
| Item | Result | Class |
|---|---|---|
| Flag `?art=seam` / localStorage; default off; `legacy/off/0` forces rollback | built; 3 hooks in `render.ts`, test handle in `main.ts`; seam is a labelled pass-through (draws nothing new) | verified (code) |
| `tsc --noEmit`; `sims/artseam.ts` 45 checks; bundle-boundary check incl. negative control | pass / 45, 0 failed / 0 lab markers in main, control detects | **verified (I re-ran)** |
| Rendering equivalence: 24 scenarios, 72 canvas diffs (baseline vs flag-off vs flag-on, 3 viewports, noon/night, 4 spots) | 0 differing pixels; noise floor 0; +0.5 px control detected only with flag on; runtime rollback 6/6 | reported |
| Existing sims, `validate` (+ negative), `test:onboarding` (mocked Supabase), `test:layout` (7 viewports), `npm run build` | all exit 0 | reported |
| Bundle size | main +1,426 B raw (+0.09 %), +632 B gzip | reported (bundle check verified) |
| Performance | fps/frame interval within noise; frame-callback mean noise floor −4.0…+2.5 %; flag-off −5.9…+6.9 %, flag-on −4.8…+7.2 % | reported |
**Honest gaps:** the plan's "within 5 %" criterion is **not demonstrated** in two cells (Knuckle plateau 1× flag-off +6.9 %, 4× flag-on +7.2 %); this is inconclusive (noise floor ±4 %), not a proven regression; needs a quieter run or a phone. Not exercised: real Supabase auth/cloud save (blocked in sandbox; onboarding test used mocks), interiors/draw-distance view paths, mounts, weather, hitsplats, physical device. **Independent review of the seam has not happened** and is a phase-exit requirement. The flag stays off; Phase 1 is *built and evidenced, not exited*.

## 3. Progression audit ([PROGRESSION_AUDIT.md](PROGRESSION_AUDIT.md))
Script-based, negative control 10/10 (verified); gameplay figures are model estimates. Findings to act on in the framework: ammo has no effect (4 of 7 arrows have raw stats that derive to zero, a probable derivation bug in `equipBonus.ts`, unconfirmed); 11 sourceless items (quest grants unchecked); 10 items buy < sell; `prayer` unread; 13/16 bosses drop nothing above the standard ceiling; armour tiers 1–10 all beaten by one quest plate; tiers 2/7/8 absent; low power creep (gear 1.15–1.47× vs level 15.6×); dead levels (thieving 40, draw/faith 21). I spot-checked three claims only. **The separate progression directive text never reached this session** (only your bullets); framework design is not started.

## 4. Updated conversion dependencies
[CONVERSION_PLAN.md](CONVERSION_PLAN.md) §9: equipment, bosses, mounts, per-item icons wait; terrain, buildings, resources (after DEF-01), NPC roles, body-class creatures, UI frames proceed. New gates G-EQ, G-CAP, G-DEF01, G-OCC, G-IVPF. Phase numbers unchanged.

## 5. Defects: [DEFECT_REGISTER.md](DEFECT_REGISTER.md) — 18 entries, criteria fixed before fixes; P1: DEF-01 ore, DEF-08 occlusion (design needed), DEF-09 device, DEF-13/14 zoom + page-zoom, DEF-15/16/17 trust/Supabase/rights.

## 6. Governance: [IVPF_RECONCILIATION.md](IVPF_RECONCILIATION.md). Originals found; game track G1–G23; **no compliance claimed**; Varath World unregistered. **Conflict:** IVPF C14 (no build before G14) vs your Phase 1 authorisation, treated as your explicit exception, not repeated for later phases.

## 7. Risks and blockers
(1) IVPF registration and G3 rights need you. (2) Seam perf criterion inconclusive. (3) Occlusion mitigation unresolved. (4) No device data. (5) Supabase plan/backups unknown. (6) Progression directive text missing. (7) Public repo without licence. (8) Fractional-DPR devices need the device-pixel rule (ZOOM §2).

## 8. Next recommended package
A) Independent review + quieter perf re-run of the seam, then close Phase 1. B) Design the progression framework chapter (ladders, BiS, boss chain, G-EQ layering contract, G-CAP budget) after the missing directive is supplied; confirm/fix ammo derivation and orphan items. C) Prepare (not apply) the trust-fix SQL in an isolated validation. D) Design DEF-08 occlusion and DEF-01 ore fixes in the lab. E) Gate to start CP-2 only after B's G-EQ and your slice-scope confirmation.

## 9. Owner decisions needed
1. Register Varath World in IVPF (and answer G3; keep repo public?). 2. Re-send the progression directive (or confirm the bullets suffice). 3. Supabase plan/backup facts. 4. Confirm you accept Phase 1 as an exception to IVPF C14 with the stated limit. 5. One physical-phone pass at milestone M-A (not now).
