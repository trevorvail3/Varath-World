---
title: G9 evidence-ranked backlog (draft)
type: output
status: draft
created: 2026-12-18
updated: 2026-12-18
---
# G9 evidence-ranked backlog (draft, not IVPF-verified)

Built from [DEFECT_REGISTER.md](../../DEFECT_REGISTER.md), [FIRST_HOUR_ASSESSMENT.md](../../FIRST_HOUR_ASSESSMENT.md), [PROGRESSION_VALIDATION.md](../../PROGRESSION_VALIDATION.md), [G5_SOURCED_COMPARISON.md](G5_SOURCED_COMPARISON.md) and the research drafts under `../research/`. Work package ids are the C-rows (and A/B-rows) of [TASK_REGISTRY.md](../../TASK_REGISTRY.md). No new design is proposed; this ranks what the approved documents already record.

## Ranking rule (stated so it can be challenged)
1. Primary key: the severity the register already assigns (P0 to P3). Items with no register priority are placed by the evidence class and the nearest comparable item, and flagged.
2. Secondary key, evidence strength: **A** tool output committed in the repo (generated file or measured command); **B** seeded simulation or mocked-harness run; **C** code read only, not reproduced; **P** evidence is private or an owner fact and was not inspected here.
3. Effort is in **agent sessions** and is an **ESTIMATE** written for this draft (the register and roadmap give no per-item figure; phase totals come from [ROADMAP.md](../../ROADMAP.md)). One session means one focused working session, as the roadmap uses the term.
4. Evidence source column uses the IVPF labels. **G8 has no evidence**: no human playtest has run (G8_PLAYTEST_PLAN.md; first-hour assessment states it is not a human test). No row below cites G8. "G4" evidence is market and review evidence only; it cannot show a defect, so it appears only as support.

## Ranked backlog (31 items)
| Rank | Item | Id | Evidence source (class) | Effort (ESTIMATE, sessions) | WP |
|---|---|---|---|---|---|
| 1 | Exchange server-side validation gap; containment first | DEF-21 | Register entry, D-031, D-055; detail private, not inspected here (P). Not G4/5/7/8 | per private plan; not estimated here | B3, B4 |
| 2 | Untrusted-string rendering hardening; fix prepared, review pending | DEF-29 | Register entry; 26-case test is private (P) | per private plan | B3, B4 |
| 3 | Active ore nodes fail dusk visibility audit | DEF-01 | `generated/visibility-0_5c.json` (A); register acceptance uses unchanged thresholds | 2 | C3 |
| 4 | No physical-device performance data; production callback exceeds budget under 4x emulation | DEF-09 | `generated/budget/combined-budget.json`, doc 47 findings: ~30-36 ms at 4x vs 10 ms assumed budget (A, emulation). Owner phone run still needed | 1 agent + owner run | C8, C3 (M-A) |
| 5 | Zoom model vs 24 px art; page-zoom lock harms accessibility | DEF-13, DEF-14 | `generated/zoom-geometry.json`, `generated/a11y-axe-*.json` (A) | 3 | C2 |
| 6 | Lightning full-screen wash; not gated by reduce-motion | DEF-25 | `generated/safety/def25-current.json` with negative-control mutant file (A). Register corrects an earlier flash-threshold claim as not reproduced | 1 | C2 |
| 7 | Build-tool advisories (vite critical, 3 high, 1 moderate; build-time only per G7 ESTIMATE) | none (npm audit) | G7 draft `research/G7_SECURITY_EVIDENCE_DRAFT.md` (A, advisory) | 1 | C1 |
| 8 | Public repo without LICENSE; rights register incomplete | DEF-17 | `generated/rights-register.json`, RIGHTS_AUDIT.md (A). Owner decision needed | 1 + owner | A5 |
| 9 | Gathering tool replaces the wielded weapon, never swaps back | DEF-20 | PROGRESSION_VALIDATION.md, `generated/progression-validation.json` (B) | 2 | C4 |
| 10 | Cloud copy silently overwrites newer local slot; legacy slot auto-adopted | DEF-31 | AUTH_ARCHITECTURE.md section 2, sim C1-C4 (B) | 3 | C1, C10 |
| 11 | Shared session wiped by 5-minute idle sign-out and refresh failure | DEF-30 | AUTH_ARCHITECTURE.md; mocked-harness run, production cause not established (B) | 3 | C1, C10 |
| 12 | Offline save durability SD-1..SD-7 (visible failure, quarantine, two slots, export, persist(), reconcile, quota) | none (ROADMAP Phase 2) | G5 rows 10-12 (G5-B9, G5-B10) VERIFIED sources; `storage.ts` code read (C). G4 support: App Store reviews report connection errors stopping play (G4 draft, 2 reviews) | 4 | C1 |
| 13 | No service worker, so no offline shell although offline play is the stated direction | none | G5 row 20 (G5-B17); this document's check: zero `serviceWorker` references in `src`, `public`, `index.html` (A, MEASURED, see G12) | 2 | C1, C10 |
| 14 | Reduce-motion reaches DOM only; screen shake ungated | DEF-26 | ACCESSIBILITY_AUDIT A8, `hud.ts:81` (C) | 1 | C2 |
| 15 | Player occlusion by foreground layers: only unobstructed contrast is measured | DEF-08 | `generated/visibility-0_5c.json` measures unobstructed only; occlusion measure not yet taken (A for the gap, C for the defect) | 3 | C3 |
| 16 | Trust-boundary weaknesses in Exchange/trade/hiscore | DEF-15 | Register (P) | per private plan | B2, B3 |
| 17 | Core trade/duel input validation; gate before player trading returns | DEF-34 | Register, D-055 (P) | 2 | B5 |
| 18 | Unrecognised Exchange holdings and orders have no recovery path | DEF-36 | Register, D-050 (P) | 2 | B5 |
| 19 | Terrain atlas cold build over budget | DEF-02 | `generated/lab-perf-0_5c-*.json`, PHASE_0_5C_LIGHTING_PERF.md (A) | 2 | C3 |
| 20 | Extended soak and memory beyond 60 s | DEF-10 | `generated/soak-desktop-420s.json`, `soak-phone-emulated-420s.json`: 7 minutes only; 30 min target unmet (A, gap) | 2 | C8 |
| 21 | Animation sync candidates S1-S7 | DEF-27 | `generated/sync/core.json`, `browser.json`, design-bible/30 (A/B) | 4 | C6 |
| 22 | Single 1.57 MB main chunk, no code-splitting, no size threshold in CI | none (ROADMAP Phase 2) | G5 rows 6-7 (G5-B5, G5-B6); size MEASURED in G12 (A) | 2 | C1 |
| 23 | Ammo inert (7 of 7 arrows add 0) | DEF-19 | PROGRESSION_VALIDATION.md, design-bible/40 (B); data-only fix, owner approves tier values | 1 | C4 |
| 24 | Wield-50 wall and hearthite chain | DEF-22 | design-bible/10, /43 (B) | 4 | C5 |
| 25 | Voidstone gear has no recipe; hidden gates; empty 71-90 band | DEF-32 | design-bible/43, `generated/progression-audit.json` (B) | 4 | C5 |
| 26 | Dead levels, inert gathering outfits, unused rare drops | DEF-23 | design-bible/20 (38 proposals) (B) | 5 | C5 |
| 27 | Spear wins 93-100 percent of fights at every stage | DEF-33 | design-bible/43 sim (B) | 3 | C4 |
| 28 | First hour: no direction after quest one, no first weapon, no "what next" | first-hour finding 2, 3 | `generated/first-hour.md`, FIRST_HOUR_ASSESSMENT.md. **Simulated bot, not G8**; labelled simulated | 6 (inside Phase 4) | C3 |
| 29 | Remote avatar data not validated (availability) | DEF-35 | Register: code read, not reproduced (C) | 1 | B5 |
| 30 | First-hour onboarding copy and guidance: food pointer, distances, creature name derived from data | first-hour findings 1, 4, 6 | FIRST_HOUR_ASSESSMENT.md; finding 1 verified by search and partly fixed (B/C) | 2 | C3 |
| 31 | Boss slam/cleave ignore defence; orphan props; starting gold 30 vs 95 | DEF-24 | PROGRESSION_VALIDATION.md (B); owner decides unreleased vs defect | 2 | C4 |

Ranked effort total is not summed: items overlap (for example 28, 30 and the C3 port sit inside the 10-15 session Phase 4 figure in ROADMAP.md).

## Unranked: evidence missing (9 items)
These have a register entry but no committed tool output, sim or external source that this document could cite. Each needs a measurement or review before it can be ranked.

| Item | Id | What is missing | WP |
|---|---|---|---|
| Shop description clips at 360x640 | DEF-03 | No generated layout result in the repo; `tools/layout-check.ts` exists but no committed output was found | C3 |
| Hearth-hall dark void | DEF-04 | By-eye entry only | C3 |
| Lake rectangular outline | DEF-05 | By-eye entry only | C3 |
| Faint 24 px lattice | DEF-06 | Autocorrelation check not yet written (acceptance names it) | C3 |
| Weak harvest indicators | DEF-07 | Review checklist not yet produced | C3 |
| Lab-only items not in production renderer | DEF-11 | Inventory lives in CONVERSION_PLAN section 8, not read for this draft | C3 |
| Hats vs hairstyles, wall joints, golem size and others | DEF-12 | Contact sheet not produced | C3 |
| Supabase plan, backup and recovery unverified | DEF-16 | Owner dashboard facts; G11 plan cells stay `<owner to fill>` | A9 / owner |
| 27 humanoid foes missing from registry; weapon type gaps | DEF-28 | Register entry only; check script with negative control not yet run | C4 |

## Not claimed
- Not IVPF-verified; no signed principal has reviewed the ranking or the effort estimates. Effort figures are this draft's ESTIMATE.
- No G8 (human playtest) evidence exists, so no item is ranked on player evidence. Ranking by player pain is therefore not possible yet; G4 supplies market context only.
- Private-evidence items (1, 2, 16, 17, 18) were not inspected; their rank rests on the register's priority and decisions D-031, D-050, D-055.
- Class A means a file exists in the repo; its numbers were not re-run for this document except where G12 says MEASURED.
- Items 7, 12, 13 and 22 are not in DEFECT_REGISTER; their placement is a judgement and needs a principal.
- The top items are not yet carried into a plan: G14 is unverified and C-rows remain GATE:G14.
