---
title: "V2 Design Bible 46 - Day and night calibration study"
type: spec
status: draft
created: 2026-12-18
updated: 2026-12-18
---
# 46 - Day and night calibration

Delegated by the owner: neither the production night veil (0.46) nor the R3 lab value (0.70) is a universal standard. R3's atmospheric direction is preserved. This note proposes simple per-region values from **measured proxies**. It is not player testing and not a final calibration. Evidence tags: [M] measured here, [R] recalled or reported, [J] judgement of this study.

## 1. Method

Tool: `tools/lighting-calibration.ts` (`--self-test` passes). Outputs: `docs/v2/generated/lighting/*.json`.

- **Display models** (applied to captured frames): ref (k=1, flare 0), dim-phone (k=0.35, flare 0.005), sun-glare (k=0.85, flare 0.10). [J] parameters.
- **lab**: R3 lab engine (`lab.html?style=r3`), sweep of ambient alpha with the subject-hide method of `tools/lab-visibility.ts` (thresholds unchanged: foreground share >= 0.5, edge >= 0.5). Night [0.3..0.8], dusk [0.2, 0.3, 0.42, 0.52], indoor [0.3, 0.4, 0.56, 0.66]. 14 scenes at 390x844 DPR 2. Also frame luminance, crushed-black share (L < 0.02) and a navigation proxy (path and water versus ground contrast ratio).
- **prod**: production renderer under a virtual clock at midnight. The night-veil fill `rgba(12,16,38,a)` is rescaled by intercepting `fillRect` in the page; no `src` edit. Veil [0.30, 0.38, 0.46, 0.55, 0.62, 0.70]. Scenes: city, hills, wild, coast, marrow, hills-storm. Whole-frame statistics only (production has no subject-hide hook).
- **perf**: rAF interval over 5 s at 4 alphas x 2 reps, desktop and 4x CPU throttle.
- **propose**: ceiling rule per region: crush on ref <= 0.15, crush on dim-phone <= 0.40, player and enemy edge on ref >= 0.5. Highest alpha satisfying all is the ceiling.

The two scales differ (lab uses a multiply-style ambient alpha; production a flat navy fill), so values are not interchangeable.

## 2. Findings

1. [M] Binary pass/fail on subject visibility is nearly flat across alpha 0.3-0.8. The display condition matters more: dim phone or sun glare cuts night foreground share from about 0.74 to about 0.45 and edge from about 0.70 to about 0.50 at any alpha.
2. [M] Night outdoor edge falls with alpha: ref 0.727 to 0.669, dim 0.554 to 0.463, glare 0.496 to 0.427 (0.30 to 0.80).
3. [M] Ore nodes fail at every alpha (0/2). That is an art-contrast problem, consistent with the earlier 6/10 baseline, not a darkness problem. Players pass 8/8 on ref; enemies pass on ref.
4. [M] Crushed-black share has a cliff between 0.7 and 0.8 on ref (hills 0.107 to 0.674, town 0.122 to 0.585, water 0.076 to 0.701). On dim-phone the cliff is at 0.5-0.6; at 0.7 dim-phone crush is 71-84%. At 0.5 on dim-phone: town 0.358, hills 0.363, water 0.423, forest 0.44, ruin 0.542.
5. [M] Navigation contrast at night is tiny (path versus ground 1.03-1.20) and falls with alpha: town 1.20 to 1.105, hills 1.19 to 1.10, water 1.199 to 1.029, forest about 1.06 flat, ruin 1.10 to 1.05.
6. [M] Production at the current 0.46: pixels below L 0.02: city 7.3%, coast 8.1%, hills 24.7%, wild 81.5%. Production ceilings on the as-rendered display: city 0.46, coast 0.46, hills 0.38, wild none even at 0.30 (a biome-tint issue, not only the veil), marrow none. Under the dim-phone model no production veil passes; a scalar veil cannot fix that, and the Brightness slider is the existing escape hatch.
7. [M] Marrow cave frames are 67-90% below L 0.02 at any veil. They need a light-radius review, not a veil change.
8. [M, weak] Performance: desktop 59.6-60 fps at all four alphas (p95 16.7-16.8 ms). Phone-emulated 4x: 28.4-32.0 fps at 0.3, 0.46, 0.8 and 23.4-25.5 fps at 0.7. Not monotonic in alpha, and the machine was loaded (load average about 10 on 4 shared cores; auto-quality dropped to "low" in all 8 phone runs). By construction alpha is only a `globalAlpha` on the same composite, so cost should not depend on it. Not comparable to the earlier 0.5C results; not a physical-device number.

## 3. Proposed parameters (R3 lab multiply-alpha scale) [J]

| Region or environment | Night | Dusk | Day | Reason |
|---|---|---|---|---|
| Lit settlements and open country (Ironvale, farmland, hills, coast, moor) | 0.50 | 0.42 | 0.08 | ceiling 0.50 on town and hills by the rule |
| Closed canopy, ruins, fen and water margin | 0.40 | 0.42 | 0.08 | ceiling 0.40 (water n=1) |
| Indoors | 0.56 | n/a | n/a | indoor metric indeterminate (black void margins); keep R3 value |
| Caves (Marrow) | no time-of-day veil | n/a | n/a | already very dark; fix with light radius on device |
| Storm | region value, no stacking | | | storm grade replaces, not adds; proposed cap min(night + storm grade, 0.58); weather grade <= 0.18 per bible 35 (not measured here) |

Dusk ceiling is 0.52 in every scene, so R3's 0.42 is kept. Production equivalents are lower on its own scale: city 0.46, coast 0.46, hills 0.38; wild needs biome-tint work first. These are starting points for review, not final values. Regional variation is one number per region class; no new system is proposed.

## 4. Uncertainty

- Measured proxies only. No player testing; "visible" is an edge and foreground-share proxy with thresholds carried over from earlier tooling.
- Lab scenes are R3 art, not production scenes. Production has no subject-hide hook, so production values rest on frame statistics only.
- Software rendering, single DPR 2 portrait viewport. Display models are assumptions.
- The crush threshold (L < 0.02) and the ceiling rule limits (0.15, 0.40, 0.5) are this study's judgement.
- Small n per region (water n=1). The indoor ceiling is indeterminate.
- Weather interaction beyond one production storm scene was not swept.

## 5. Review still needed

Physical phones in dim and bright rooms; a human reviewer walking each region at night, with a player, enemies and ore in view; the Marrow light radius; combined storm and night; indoor scenes with the void margin removed; real mobile performance at the chosen values; ore-node art contrast (separate from veil).

## 6. Reproduce

```
npx tsx tools/lighting-calibration.ts --self-test
npx tsx tools/lighting-calibration.ts <dist> lab|prod|perf|propose [outDir]
```

Related: R3 conversion plan, design-bible 35 section 4 (calibration gap), 38 (budgets), `PHASE_0_5C_LIGHTING_PERF.md`. No `src` change is made or implied; adopting any value is build work and waits on IVPF gate G14.
