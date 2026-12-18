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
| Isolated security branch (**private, never pushed to this repo**) | `claude/security-markup-fix-1797625257`, final candidate `a705d93` (frozen for review; rendering correction, regression tests, fail-closed test harness; `fe20ab5` was the commit reviewed by the second model review, the delta after it is not yet independently reviewed). A private recoverable copy and the review package are in the Vault. Do not push it here until the repository is private and previews are protected (a push also triggers a host preview build) |
| Vault branch | `claude/zealous-maxwell-gmbk4y` (private notes, runbooks, patch copy) |
| IVPF | 0 of 23 requirements verified; G14 NOT READY; Varath World not registered; IVPF repo unmodified |
| Production | not inspected, not changed. No migrations, permission changes, or data changes were made by Claude |
| Owner-only acts outstanding | see section 4 |

## 2. Decisions
**Approved (planning, not yet implemented):** D-040..D-048 (directive H). Highlights: online Exchange suspension S1 subject to reviewed prerequisites; server-validated economic boundary as the permanent direction; ammo data fix, ladder completion with additive voidstone recipes, spear specialization correction, gathering-tool selection, heavy-attack telegraphs; slice encounter `hill_wolf` with reward `apprentice_mark_blade`; auth priorities (no arbitrary inactivity logout, no session deletion on transient refresh failure, signup-confirmation handling, recovery).
**Provisional:** lighting 0.50 (settlements, open country) / 0.40 (closed canopy, ruins) / 0.56 (interiors), final calibration delegated; numeric values for slice encounter and all progression targets pending the progression framework and human play; ore visibility (art/readability).
**Not authorized:** spend, broad V2 implementation before G14, deployment of anything, database changes, destructive data changes, Exchange restoration, IVPF exceptions (none exist), history rewrite, open-source licence.

## 3. Security status (sanitised)
A potential stored-markup weakness class exists in several panels and a related economic-trust weakness exists in the online Exchange; details are private. Status: containment package and owner runbook prepared (private), **not applied by anyone**; client rendering correction prepared on the isolated branch with a 26-case regression test that passes patched and fails unpatched (model-run, mocked backend); two separate model reviews (the second against the exact final commit); **model reviews are not human assurance or signed IVPF review**; ChatGPT is the designated advisory reviewer and receives a private package. Under `GOVERNANCE.md` section 2 a second, non-author reviewer is required for security changes and need not be human; no rule found requires a human, which is a recommendation only (owner authorization is still required before merge and deployment); test harness now fails closed (self-test 10/10, zero unmocked external requests in runs listed in the private notes). Containment is not complete remediation. Account-session exposure assessment and the permanent economic recommendation are private. Production state is unverified.

## 4. Remaining owner-only actions (order)
1. Run the private security runbook: identify the project, verify backup and recovery, run the read-only inspection, send back the redacted results. Then, only on your explicit go, containment and the Exchange suspension.
2. Verify the hosting arrangement and then make the repository private (private action note `hosting-and-privatisation-readiness-2026-12-18`): Vercel plan and owner scope, preview protection, commit-author deployment rule (most commits are authored by the assistant identity), and the Pages workflow. No purchase. Visibility change does not recall copies already made.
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

## 8. Exact next objective and task
**Objective:** actual security remediation, then the remaining IVPF requirements, then the playable vertical slice. The owner's single ordered checklist is private (`OWNER_CHECKLIST_FINAL`).
**Task 1 (bounded, waits on people):** (a) ChatGPT reviews frozen candidate `a705d93` from the private package; (b) if no blocking issue the candidate is accepted unchanged; if one exists, the exact corrected revision is reviewed; (c) after the repository is private and preview deployments are verified protected, the branch is pushed privately; (d) on the owner's written merge authorization it is merged into the working branch and the checks re-run; (e) deployment needs a separate written authorization. **Do not add refinements to the frozen candidate.** Bridge option C (restrictions on other online surfaces) is prepared and tested in a stand-in only and is not authorised for production.
**Task 2 (not authorised yet):** DEF-25/26 through the IVPF plan path; DEF-34 and DEF-36 before affected online functionality or the Exchange is restored; DEF-35 after a reproduction. Nothing else before G14.

**Registry:** [TASK_REGISTRY.md](TASK_REGISTRY.md) is the autonomous task list and next-task selector (2026-12-18).

## 9. Fresh-session continuation
1. Read the root `CLAUDE.md` of the Vault, then `v2-source-of-truth.md`, then this file.
2. Confirm `git branch` in both repos; the isolated branch is local only. Do not rewrite history. Do not touch `/home/user/ivpf`.
3. Re-run `npx tsc --noEmit` and `npm run build` yourself; never repeat a subagent's claim of a pass.
4. Never put project refs, keys, emails, exploit detail or owner directives in this repo.
5. Reviews are private notes `xss/INDEPENDENT_REVIEW.md` (commit `3a1f202`) and `xss/FINAL_REVIEW.md` (commit `fe20ab5`; successor `a705d93` addresses its conditions), both model reviews. Act on Task 1 only on the owner's say-so.
6. Never push the security branch to a public repository or create a PR for it.
