---
title: Varath World V2 - authoritative handoff and fresh-session continuation (public-safe)
type: handoff
status: active
created: 2026-12-18
updated: 2026-12-18
---
# V2 handoff (as of 2026-12-18, end of the planning phase)

This is the one handoff. Roadmap: `ROADMAP.md` plus `CONVERSION_PLAN.md` section 11 (work-package order). Decisions: `DECISIONS.md` (to D-048). Defects: `DEFECT_REGISTER.md`. Owner directives, security specifics, rights/exposure, production identifiers and the owner security runbook are in the **private Vault** (`Projects/Brands/ironvail-studios/varath-world/`, start at `v2-source-of-truth.md`). Nothing sensitive belongs in this repo.

## 1. State
| Item | Value |
|---|---|
| Game repo, working branch | `claude/zealous-maxwell-gmbk4y` (planning/doc commits; HEAD before this handoff `2af6daa`) |
| Isolated security branch (**local, not pushed**) | `claude/security-markup-fix-1797625257`: `96c1703` fail-closed test network isolation, `3a1f220` rendering correction + regression test. Held back because a public diff would disclose the issue; push after the repository is private |
| Vault branch | `claude/zealous-maxwell-gmbk4y` (private notes, runbooks, patch copy) |
| IVPF | 0 of 23 requirements verified; G14 NOT READY; Varath World not registered; IVPF repo unmodified |
| Production | not inspected, not changed. No migrations, permission changes, or data changes were made by Claude |
| Owner-only acts outstanding | see section 4 |

## 2. Decisions
**Approved (planning, not yet implemented):** D-040..D-048 (directive H). Highlights: online Exchange suspension S1 subject to reviewed prerequisites; server-validated economic boundary as the permanent direction; ammo data fix, ladder completion with additive voidstone recipes, spear specialization correction, gathering-tool selection, heavy-attack telegraphs; slice encounter `hill_wolf` with reward `apprentice_mark_blade`; auth priorities (no arbitrary inactivity logout, no session deletion on transient refresh failure, signup-confirmation handling, recovery).
**Provisional:** lighting 0.50 (settlements, open country) / 0.40 (closed canopy, ruins) / 0.56 (interiors), final calibration delegated; numeric values for slice encounter and all progression targets pending the progression framework and human play; ore visibility (art/readability).
**Not authorized:** spend, broad V2 implementation before G14, deployment of anything, database changes, destructive data changes, Exchange restoration, IVPF exceptions (none exist), history rewrite, open-source licence.

## 3. Security status (sanitised)
A potential stored-markup weakness class exists in several panels and a related economic-trust weakness exists in the online Exchange; details are private. Status: containment package and owner runbook prepared (private), **not applied by anyone**; client rendering correction prepared on the isolated branch with a 26-case regression test that passes patched and fails unpatched (model-run, mocked backend); independent review of that branch requested from a separate model reviewer (pending; **a model review is not a human or signed IVPF review**); test harness now fails closed (self-test 10/10, zero unmocked external requests in runs listed in the private notes). Containment is not complete remediation. Account-session exposure assessment and the permanent economic recommendation are private. Production state is unverified.

## 4. Remaining owner-only actions (order)
1. Run the private security runbook: identify the project, verify backup and recovery, run the read-only inspection, send back the redacted results. Then, only on your explicit go, containment and the Exchange suspension.
2. Confirm hosting plan terms for private-repository deployment (GitHub Pages and the studio host), then make the repository private (private action note). Visibility change does not recall copies already made.
3. Decide REUSE.md disposition using the dated draft (private); withdrawal does not revoke rights already granted.
4. Give ChatGPT the research brief; return its answer for evidence work (advisory only).
5. IVPF: `ivpf/IVPF_OWNER_RUNBOOK.md`. Recruit and run G8 sessions: `ivpf/G8_OWNER_TEST_PACKAGE.md`.
6. Physical-device checks: `PHYSICAL_DEVICE_CHECKLIST.md` (slice milestone; none done).

## 5. IVPF, research, G8
IVPF: registration, roadmap approval, evidence, independent review, verification, G14 are separate steps; none beyond structural checks and evidence existence has occurred. Research: G4, G6, G11 need public-source research (`ivpf/RESEARCH_BRIEF_G4_G6_G11.md`); none exists. G8: five sessions on pinned build B0, offline mode, none run.

## 6. Integrated roadmap (single)
Order is `CONVERSION_PLAN.md` section 11: 1 safety and accessibility corrections (DEF-25/26; markup via the security path) -> 2 shared animation foundations (including R3 art-resolution composition, a performance prerequisite) -> 3 player activity animations -> 4 weapon, spell and creature animations -> 5 environmental animation -> 6 dynamic weather and atmospheric audio -> 7 NPC routines and wildlife -> 8 integrated vertical-slice acceptance. Auth defects (DEF-30/31) are coordinated with the markup work. Everything beyond the security path waits for G14.

## 7. Vertical-slice acceptance criteria (secure, reliable, playable)
Secure: no unescaped untrusted strings; Exchange either restored under the satisfied trust criteria or absent; session handling per D-038; no production contact from tests. Reliable: no arbitrary logout; saves and ownership preserved; two inconclusive performance cells resolved. Playable: first-hour loop gather, craft, equip, fight `hill_wolf`, earn `apprentice_mark_blade`; zoom 1x/2x/3x; reduced-motion respected; five human sessions logged; phones checked on real devices (outstanding).

## 8. Exact next implementation task
**Task 1 (authorised, bounded):** after the independent review of branch `claude/security-markup-fix-1797625257` returns, address required changes there only; then, once the repository is private and the owner confirms, merge that branch (fix, regression test, fail-closed harness) into the working branch, re-run `npx tsc --noEmit`, `npm run build`, `node tools/xss-regress` (via `npx tsx`), `tools/net-guard-selftest.ts`; do not deploy.
**Task 2 (not yet authorised; first gated item):** DEF-25/26 remediation through the IVPF plan path. Nothing else is started before G14.

## 9. Fresh-session continuation
1. Read the root `CLAUDE.md` of the Vault, then `v2-source-of-truth.md`, then this file.
2. Confirm `git branch` in both repos; the isolated branch is local only. Do not rewrite history. Do not touch `/home/user/ivpf`.
3. Re-run `npx tsc --noEmit` and `npm run build` yourself; never repeat a subagent's claim of a pass.
4. Never put project refs, keys, emails, exploit detail or owner directives in this repo.
5. Re-check that the independent review has landed (private note `xss/INDEPENDENT_REVIEW.md`) before acting on Task 1.
