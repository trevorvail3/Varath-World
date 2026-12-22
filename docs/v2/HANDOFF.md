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
| Isolated security branch (**private, never pushed to this repo**) | local branch and tag names, commit ids and the review history are recorded only in the private Vault handoff. The candidate is frozen for review. A private recoverable copy and the review package are in the Vault. Do not push it here until the repository is private and previews are protected (a push also triggers a host preview build) |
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

## 8. Exact next objective and task (updated 2026-12-18, autonomous directive in effect)
**State:** planning and readiness work is complete to the limit of what needs no owner. Authoritative queue: [TASK_REGISTRY.md](TASK_REGISTRY.md) (A governance, B security, C the whole V2 build with acceptance criteria, VS milestone, development-vs-production split, the 11-step work-package loop). Gate picture: [ivpf/TRACEABILITY.md](ivpf/TRACEABILITY.md) section 3. Evidence drafts: `ivpf/evidence/` (G1, G2, G5, G9, G10, G12) and `ivpf/research/` (G4, G6, G7, G11, hosting terms, accessibility). Direction recorded: D-057 (PWA-first), D-058 (Option A, no payments), D-059 (hosting path).
**Blocked on the owner, in this order:** (1) owner sitting 1 (facts, ChatGPT relays, four IVPF decisions); (2) first IVPF approval message; (3) five playtests; (4) verification message and G14 gate. Details are in the private owner package (Vault). **The ChatGPT research answer has not been received**; nothing from it has been merged and no row has been promoted.
**When G14 is recorded:** start at registry C1 and continue through the queue without stopping at milestones; VS is a checkpoint, then expansion rows unlock. Offline development never waits for production security (registry section "Development vs production"). Security candidate and production steps are private (Vault).
**Until then (eligible now, no gate):** resolve the 9 open conflicts in `ivpf/evidence/G2_CONFLICT_LIST.md`; investigate the two sandbox timeouts in the G1 record; write the G4 target player types; merge ChatGPT answers when attached; keep the registry and this handoff current.

## 9. Fresh-session continuation
1. Read the root `CLAUDE.md` of the Vault, then `v2-source-of-truth.md`, then this file.
2. Confirm `git branch` in both repos; the isolated branch is local only. Do not rewrite history. Do not touch `/home/user/ivpf`.
3. Re-run `npx tsc --noEmit` and `npm run build` yourself; never repeat a subagent's claim of a pass.
4. Never put project refs, keys, emails, exploit detail or owner directives in this repo.
5. Review notes are private (Vault); both were model reviews. Act on Task 1 only on the owner's say-so.
6. Never push the security branch to a public repository or create a PR for it.

**Interim network rule (2026-12-19, D-060):** until registry C0.1 is done, run browser/network-capable tools only under `unshare -rn` (loopback up) or not at all. Offline-first (D-061) is a core requirement: registry C1.15-C1.18. Second advisory research pass merged: `ivpf/research/SECOND_PASS_MERGE.md`. Evidence recording commands for G1-G14: `ivpf/RECORD_COMMANDS.sh`.

## 9. Implementation state (2026-12-22, D-062: IVPF no longer mandatory; full roadmap authorized)
- **Done:** C0.1-C0.3 network isolation (`tools/net-guard.ts`, `npm run check:net-isolation`, pre-commit), DEF-39/DEF-40 fixed. Evidence `docs/v2/evidence/C0.md`.
- **Wave 1 running (separate worktrees, local branches, merged by the coordinator, not pushed by agents):** `wave1/offline` (C0.4, C1.1-C1.9, C1.15-C1.18, offline-first), `wave1/interaction` (point-and-click audit and top fixes), `wave1/progression` (C4.1/C4.2, C1.10, C4.6, C5.1, weapon-family balance), `wave1/visual` (C2.1, C6.1, activity/weapon animations, living-world gaps). Rules for agents: `docs/v2/AGENT_BRIEF.md`.
- **Next after merge:** run the full regression under isolation (build, validate, sims, layout, onboarding, cloud, net), record in the registry ledger, then the next wave (C2.x accessibility, C3 vertical slice rows, C5 remaining, C6/C8, C10 auth UX, C11 performance), vertical slice VS as an internal checkpoint.
- **Not done / not claimed:** no human play, no physical-device test, no production change, no deployment; security remediation (C13, GATE:SEC) waits on the owner's production steps; commercial/hosting decisions deferred (D-058, D-059).
- **Resuming in a fresh session:** read this file, `TASK_REGISTRY.md` (progress ledger), `AGENT_BRIEF.md`; `git worktree list`; run agents only from the brief; run browser tools only through the guard inside `unshare -rn python3 <loopback helper>` (the helper just brings `lo` up then execs; recreate it if missing: SIOCSIFFLAGS ioctl on `lo`).
