---
title: G2 conflict list - records versus the game
type: output
status: draft
created: 2026-12-18
updated: 2026-12-18
---

# G2 conflict list

Evidence for IVPF G2 ("Records match the game"). Compared against the build recorded in `G1_BASELINE_RECORD.md` (commit `6dc96a5`). Line numbers are for the files as they stand after the two fixes below. Not principal-verified.

## A. Conflicts named in TRACEABILITY G2 (fixed)

| Conflict | File:line | Resolved? |
|---|---|---|
| Governance called "pending owner ratification"; D-004 ratified it | `docs/v2/README.md:7` | Yes. Row now reads "ratified by owner decision D-004, 2026-12-14" and notes the 21 requirements are superseded by IVPF G1 to G23 |
| Header "As of 2026-12-14" | `docs/v2/README.md:3` | Yes. Now "As of 2026-12-18 (originally written 2026-12-14)" |
| 21 requirements presented as the standard, superseded by G1 to G23 | `docs/v2/GOVERNANCE.md:43` (section 3) | Yes. Dated blockquote added under the heading pointing to `docs/v2/ivpf/TRACEABILITY.md`; original text unchanged |

## B. Other conflicts found, not rewritten (per brief)

| Conflict | File:line | Resolved? |
|---|---|---|
| Root README says "single-player for now", while the build has chat, presence, friends, trade, duels, Grand Exchange and hiscores (FEATURE_INVENTORY rows 35 to 37; test:onboarding logs requests to world_saves, world_names, duel tables) | `README.md:4` | No. Owner or coordinator to reword (e.g. "single-player core with optional online features") |
| README hosting path `ivstudios.vercel.app/world/` is the current deploy; the G11 evidence flags Vercel commercial-use limits on the free plan | `README.md:39` | No. Not a factual error today; needs a note when the hosting decision (G11) is made. Owner |
| README says Node "v18 or newer"; the baseline ran only on node v22.23.5 with vite 5.4.21 (no `engines` field in `package.json`) | `README.md:95` | No. Unverified claim, not contradicted. Either test on 18 or state the tested version. Agent |
| README run section lists 4 commands; the repo has ~45 scripts including the tests recorded in G1. Not a contradiction, but README does not say how to run tests | `README.md:107-111` | No. Agent, low priority |
| README describes the game as browser-playable "with no install"; owner direction calls for an installable PWA with offline play. `public/manifest.webmanifest` exists, but a search of `src/` and `index.html` found no `serviceWorker` registration, so offline-after-first-load and installability are not evidenced | `README.md:29` (claim absent, capability unproven) | No. Needs a PWA check before any public text claims it. Agent |
| Inventory header pins "commit range `bf035ab`..HEAD" and "As of 2026-12-14"; HEAD has moved, and the later baseline is `6dc96a5` | `docs/v2/FEATURE_INVENTORY.md:3` | No. Agent to re-date or add a pointer to G1 record |
| Inventory row 1 says "all 20 sims exit 0"; `package.json` has 26 `sim:*` scripts (`sims/` holds 30 files) and all 26 exited 0 in the G1 record | `docs/v2/FEATURE_INVENTORY.md:11` | No. Count is stale, direction (all pass) still holds. Agent |
| Inventory row 40 and tally say no image assets exist ("only an SVG icon"); this is still true for images (only `public/icon.svg`), but `index.html:32-35` loads Cinzel and EB Garamond from Google Fonts at runtime, which the inventory and README do not mention (already recorded as a conflict in `REUSE.md` per TRACEABILITY G3) | `docs/v2/FEATURE_INVENTORY.md:50` | No. Belongs to G3. Agent adds a font note; owner decides self-hosting |
| Inventory tally line says "verified 18 ... broken 0" and caveats "nothing I ran fails"; G1 shows `test:net` and `perf` did not complete in 300 s in this sandbox (cause unknown) | `docs/v2/FEATURE_INVENTORY.md:62` (and tally at :59) | No. Not a feature failure proven, but the claim "nothing I ran fails" is not true of the later run. Agent to qualify |
| Generated counts (710 items, 85 monsters, 21 skills, 49 quests, 400 wide) and validator result (0 errors, 141 warnings) match the build run | `README.md:17-22`, inventory rows 21 and 29 | Yes, no change needed; these agree with `generated/counts.md` and the G1 run |

Items not checked: public site, store text and `docs/v2/ROADMAP.md` against the build (none of the latter was in this brief); visual-bible README still says "Draft pending acceptance" (`docs/v2/README.md:18`) while DECISIONS D-015 records R3 as locked and the Visual Design Bible active. That is a probable conflict, left unfixed because it is outside the two permitted files. Owner or coordinator.
