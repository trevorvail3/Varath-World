---
title: PROVENANCE (attribution and provenance register)
type: note
status: draft
created: 2026-12-18
updated: 2026-12-18
---
# Provenance and attribution register

**Status: DRAFT register. Not legal advice, not owner-approved, and it grants no licence or permission of any kind.** It records where each kind of material in this repository came from, so a future credits/notices file (IVPF G16) and any rights decision can start from facts. Machine-readable companion: `docs/v2/generated/rights-register.json` (existing keys from `tools/rights-audit.mjs`; new keys `provenance`, `fontLicences`, `historyScanMethod`). Evidence classes: **verified** (read from the repo, its full git history, or the GitHub REST API this session), **reported** (general platform/licence knowledge, not re-read), **inferred**, **owner-needed** (the repo cannot answer).

Snapshot: 2026-12-18. Full history read: 572 commits across all refs (35 branches, 26 pull-request head refs), 2026-06-25 to 2026-12-18 (verified, complete clone, not the shallow sandbox clone).

## 1. Summary

| Material | Source | Third-party rights in repo? | Class |
|---|---|---|---|
| Game code (`src/`, `server/`, `tools/`, `sims/`) | Written by AI coding agents under the owner's direction (section 4) | No third-party code files found | verified (git) |
| Art | Generated at runtime by project code (canvas painters, SVG strings); one hand-authored SVG icon; screenshots of the game | No third-party art, no image generator output committed | verified (history) |
| Audio | Synthesised at runtime with Web Audio; no audio file ever committed | None | verified (history) |
| Fonts | Cinzel and EB Garamond, linked from Google Fonts at runtime (not in the repo) | Yes, linked: SIL OFL 1.1 | verified link; licence per `FONT_LICENCES.md` |
| npm dependencies | Registry packages, dev-time only | Yes: permissive licences (section 3) | verified (lockfile, script) |
| Game design, canon, names, text | The owner's own project, including content ported from another project of the same owner (section 5) | Same-owner | verified (ledger), owner-needed (assignments) |
| Mechanics modelled on a commercial game | Rules and conventions, not code or assets (section 6) | Possible trademark/trade-dress questions, not copyright in code | verified for absence of assets; owner-needed for appetite |

## 2. Fonts

Cinzel and EB Garamond, SIL OFL 1.1, linked (not bundled). Copyright holders, licence texts, linking vs self-hosting obligations, privacy and offline notes: `docs/v2/FONT_LICENCES.md`. No font file has ever been committed (verified).

## 3. npm dependencies

Source: `package-lock.json` plus the read-only `tools/rights-audit.mjs` output (licence strings are the registry-declared `license` fields; individual LICENSE files were not read).

* Root project: 91 locked packages, all dev-only, 5 direct (`@types/node` MIT, `playwright` Apache-2.0, `tsx` MIT, `typescript` Apache-2.0, `vite` MIT). By licence: MIT 86, Apache-2.0 3, ISC 1, BSD-3-Clause 1. No copyleft, no unknown or missing licence, no runtime dependency declared (verified).
* `rpg/` prototype (own lockfile, not part of the production build): 67 packages, MIT 63, Apache-2.0 1, ISC 1, BSD-3-Clause 2; runtime dependency three.js (MIT).
* Bundled code: the production build is generated from project source; the build tool injects a small helper (modulepreload polyfill, MIT, reported). A local `dist/` scan found no licence or copyright comments in the bundle (verified for that local build; it may be stale; a scan of a fresh build is still owed).
* Obligation note (reported): MIT, ISC and BSD licences require the copyright and licence notice to be kept when their code is **redistributed**, in any form, including inside a closed or commercial product; Apache-2.0 additionally asks for its NOTICE content where one exists. Dev-only tooling that is not shipped does not trigger this. **No THIRD_PARTY / NOTICE / credits file exists** (verified, full history). One is needed before any redistribution that bundles third-party code or fonts.

## 4. Authorship: owner-directed, AI-agent-written

* **Who committed (verified, full history, all refs):** 543 commits by the identity `Claude` (an AI coding agent), 27 by the owner's GitHub account (web merges of pull requests #1-#26 and the initial commit) and 2 by the owner's name (automation or manual under the owner's identity, inferred). No other human identity, no bot identity (no Dependabot, Vercel or Actions commits).
* **GitHub's own contributor list (REST, default branch):** two accounts, `claude` (508 contributions) and the owner's account (28). Note: the `claude` login is whichever GitHub account the agent's commit e-mail is linked to; this session cannot verify who controls that GitHub account (owner-needed).
* **Pull requests:** 26, all by the owner's account, all merged. Open or closed unmerged: none. Issues: none. Forks: 0. Stars: 0. Watchers: 0. Releases and tags: none (REST, verified).
* **Provenance trail:** 528 commit messages carry a `Co-Authored-By` model trailer (several Claude model versions) and 527 carry a Claude session URL. The dated commit history, the trailers and `docs/v2/DECISIONS.md` are the project's contemporaneous record of the owner's direction.
* **Rights position, stated factually and without a legal conclusion:** the work was commissioned and directed by the owner and produced by AI agents. Whether, and how much of, AI-generated code and procedural art is protected by copyright, and who holds rights in outputs under the tool provider's terms for the account used, are legal questions the repository cannot answer (the US Copyright Office position that human authorship is required is reported, not re-checked). Human contribution that is more likely to be protectable includes the owner's design direction, canon, naming, selection and editing. The owner should obtain legal advice before relying on any exclusive-rights claim.
* **Contributor rights:** no third-party human contributor is visible in git, so no contributor licence or assignment is evidenced or evidently needed on the face of git. Ideas, text or assets contributed outside git cannot be seen (owner-needed).

## 5. Content ported from another project of the same owner

* `docs/CANON_LEDGER.md` states that item ids, display names, descriptions, gear stats, drop tables, level requirements and tier ladders were copied "exactly" from the owner's idle game, and that the XP curve is "ported exactly" (`src/content/xpCurve.ts`). Content lives in `src/content/`.
* Owner of both: the same owner (per owner statements in the project records; not provable from this repository). Whether code (not only data) was copied from the idle game is not evidenced.
* Consequence: this content has been published with this repository since its first commits (2026-06-25). Changing repository visibility later does not retract copies already made (reported).
* The shared back-end project and its schema boundary are described in `docs/v2/SUPABASE_BOUNDARY.md`.

## 6. Mechanics modelled on a commercial game (signal check only)

* A grep-style screen of `src/`, `rpg/src`, HTML, CSS, `public/` and README found: one mention of the commercial game in the README, 165 matches of "OSRS"/"old school" in 34 files (comments and docs; none in a player-visible string), and **zero** hits on the commercial game's proper nouns for places, gods, bosses and named items. Item, place and creature names are original (verified by script).
* Feature names shared with that game: "Grand Exchange" is player-visible; "hiscores", "diaries" and "slayer" appear as UI or data names. Public docs describe the aim as cloning its mechanics and conventions. Mechanics and ideas are generally not copyrightable (reported); names and trade dress are a separate trademark question that has not been searched (owner-needed).
* No third-party art, audio, 3D or data files exist in the repo or history (verified), so there are no proprietary assets to remove.

## 7. Small algorithms of generic provenance

`mulberry32` (6-line PRNG), A* pathfinding, and a summed-exponential XP curve are textbook or ported from the owner's other project. Authorship of generic algorithms is unrecorded; risk is low (inferred).

## 8. Conventions for new entries

Every new asset or dependency gets a row here with: path, source, author or copyright holder, licence and licence text location, date added, and evidence class. Any non-code asset (image, audio, font, model) also needs the tool or source, plan or licence terms and generation date (the Visual Bible requires this). Re-run `node tools/rights-audit.mjs --check` and, for history, `tools/rights-history-scan.mjs` (it prints counts and paths only).
