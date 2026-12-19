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

## B. Other conflicts (second pass, 2026-12-19)

Each row: status, file changed, one line of evidence. Edits were made to the stale or non-authoritative text only; nothing in `src/`, `tools/` or `package.json` was touched.

| # | Conflict | Status | File changed | Evidence |
|---|---|---|---|---|
| B1 | Root README "single-player for now" vs built online features | Fixed | `README.md:4` | FEATURE_INVENTORY rows 35-37 and D-043/D-052: online features exist but are under security containment; server stub only (row 38) |
| B2 | README hosting path vs Vercel commercial-use limits | Owner decision (open) | `README.md` (pointer to D-059 added) | D-059: which Vercel plan the studio uses is unanswered (checklist step G4); text not wrong today |
| B3 | README "Node v18 or newer" | Fixed | `README.md` | No `engines` field; only v22 tested (G1); claim now states what was tested |
| B4 | README run section omits tests | Fixed | `README.md` | Added `sim:*` and `test:*` lines, with a warning to run browser tests only network-isolated (D-042) |
| B5 | README "no install" vs owner direction for installable offline PWA | Fixed (wording) and logged as DEF-37 | `README.md` | `grep serviceWorker` over `src/`, `index.html`, `public/` returns nothing; DEF-37 already records the gap |
| B6 | Inventory header pins old commit range | Fixed | `docs/v2/FEATURE_INVENTORY.md:3` | Pointer to G1 baseline (`6dc96a5`) added; original date kept |
| B7 | Inventory row 1 "all 20 sims" | Fixed | `docs/v2/FEATURE_INVENTORY.md:11` | `package.json` has 26 `sim:*` scripts, all exit 0 in G1 |
| B8 | Runtime Google Fonts not mentioned in inventory/README | Fixed (note) and logged as DEF-38 | `docs/v2/FEATURE_INVENTORY.md:50`, `docs/v2/DEFECT_REGISTER.md` | `index.html:32-35` loads fonts.googleapis.com; self-hosting stays an owner decision |
| B9 | Inventory "nothing I ran fails" vs G1 timeouts | Fixed (qualified) | `docs/v2/FEATURE_INVENTORY.md:62` | G1 record: `test:net` and `perf` exit 124 at 300 s, cause unknown |
| B10 | `docs/v2/README.md:18` visual bible "Draft pending acceptance" | Fixed | `docs/v2/README.md:18` | D-015 locks R3; `visual-bible/README.md` frontmatter is `status: active` |
| B11 | Generated counts and validator result vs README and inventory | No conflict | none | Agree with `generated/counts.md` and G1 run |

## Honest status

Fixed: 3 (section A) plus 9 wording fixes (B1, B3 to B10; B5 and B8 also logged as DEF-37 and DEF-38). Open for the owner: B2 (Vercel plan, D-059) and the self-hosting decision inside DEF-38. Not checked: public site, store text, `docs/v2/ROADMAP.md` against the build. Not principal-verified.
