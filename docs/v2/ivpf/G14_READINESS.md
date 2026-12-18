---
title: G14 readiness assessment (master game plan gate)
type: output
status: draft
created: 2026-12-18
updated: 2026-12-18
---
# G14 readiness assessment, 2026-12-18

**Verdict: NOT READY. G14 is not verified, is not close to verifiable today, and nothing in this repository can make it so without signed principals and a handful of owner decisions.** Zero of G1 to G13 are IVPF-verified. The roadmap is not approved and not in force, so IVPF currently holds no records at all.

How IVPF decides (read from `IVPF:ivpf/standard.py`, `verify`): G14 can be verified only when each of G1 to G13 is **verified or excluded** (a deferral does not count), only on at least one evidence entry whose files still hash as recorded, and only by a signed principal of the roadmap who authored none of that evidence. An agent's statement of completion verifies nothing. Source of requirement text: `IVPF:docs/tracks/game.md`. Traceability detail: `docs/v2/ivpf/TRACEABILITY.md`.

Legend. **Verified by IVPF?** is "No" everywhere. **Evidence** = files in this repository, not yet recorded with `ivpf standard record`. **Closable by** = who can do the missing part: **agent** (cloud session, read-only or docs), **owner** (needs Trevor), **principal** (needs a signed verifier), **external** (professional, store or dashboard).

| Req | Verified by IVPF? | Evidence that exists | What is missing | What would let it be verified | Closable by |
|---|---|---|---|---|---|
| G1 | No | `docs/v2/00-baseline-audit.md`, `docs/v2/generated/counts.md`, `docs/v2/PHASE0_CLOSURE.md` | One dated record at a named commit with versions, exact commands, all failures/skips, and non-runnable steps named with who can run them | Re-run and record at a frozen commit (current HEAD or a tag); physical-device and live-Supabase rows name the owner as runner; record evidence from a frozen snapshot; principal verifies | agent + principal |
| G2 | No | `docs/v2/IVPF_RECONCILIATION.md`, `docs/v2/FEATURE_INVENTORY.md`, `docs/v2/DECISIONS.md` | Conflict list closed in a reviewed change: stale `docs/v2/README.md` governance row and header, superseded 21-point list, web-font vs "system fonts only", any public text | A reviewed change that fixes or lists every conflict; principal verifies | agent + principal |
| G3 | No | `docs/v2/generated/rights-register.json`, `tools/rights-audit.mjs`, `REUSE.md` | Owner-answered ownership and contributor/agreement facts; fonts, audio, art provenance confirmed; **trademark search**; every item marked verified or reported | Reviewed register with owner answers and a trademark search result; open items listed for the Owner | agent (repo facts) + owner (agreements, facts) + external (trademark) + principal |
| G4 | No | none | The whole report (player types, 6 to 10 comparables from live store pages) or a reviewed exclusion | Do the sourced research (agent can, with web access and live pages) or the owner decides to exclude with a reason a roadmap principal reviews | agent or owner decision + principal |
| G5 | No | `docs/v2/RESEARCH_LOG.md`, `docs/v2/INTERFACE_STANDARD.md`, `docs/v2/visual-bible/02-technical.md` | Sourced best-practice comparison across the listed areas; each gap in the backlog | Report with sources and backlog entries; principal verifies | agent + principal |
| G6 | No | none (accessibility rows in `docs/v2/RESEARCH_LOG.md` only) | Per-target-platform rules list, age rating, AI disclosure, random-reward, privacy and children's data; "web only" if that is the answer; items for professional review | Sourced list; unclear items marked for professional review | agent + external (professional review) + principal |
| G7 | No | `docs/v2/NETWORK_INVENTORY.md`, `docs/v2/PHASE_0_5C_LIGHTING_PERF.md`, `docs/v2/EXTENDED_SESSION.md`, `docs/v2/generated/phase1-seam/bundle-boundary.json` | Full-history secret scan with a real tool; `npm audit` at a named commit; never-ship scan of a built bundle; frame/memory/disk/load on minimum hardware or nearest machine, gap named (no iPhone data exists) | Run and record each scan; record the measurement with its limits; the device gap is named, not hidden | agent + owner (device, later) + principal |
| G8 | No | `docs/v2/FIRST_HOUR_ASSESSMENT.md`, `docs/v2/PHYSICAL_DEVICE_CHECKLIST.md` (outstanding) | Recorded human play sessions on a named build; owner-set count; defects in backlog. Simulation is not a playtest. Not excludable while playable | Owner decides how many sessions and who; sessions are recorded; or the owner moves the date by deferring G8 and accepts G14 waits (a deferral does not unblock G14) | owner + principal |
| G9 | No | `docs/v2/DEFECT_REGISTER.md`, `docs/v2/PROGRESSION_AUDIT.md` | Backlog items citing G4, G5, G7 or G8 evidence with effort estimates | Build the ranked backlog after G4, G5, G7, G8 evidence exists | agent + principal |
| G10 | No | `docs/v2/visual-bible/README.md`, `docs/v2/VERTICAL_SLICE_VISUAL_SPEC.md`, `docs/v2/ROADMAP.md`, directive | 3 to 5 pillars, target player, core-loop paragraph, must/should/will-not list traced to G4/G8 evidence, scope sized to owner weekly hours (owner hours unknown) | Game Design Bible with the pillars and ranked scope; owner supplies weekly hours; principal verifies | agent + owner (hours) + principal |
| G11 | No | none | Options with break-even and hours, or a reviewed exclusion. No monetisation approved | Owner chooses exclusion (with reason) or asks for options; no price committed | owner decision + agent + principal |
| G12 | No | `docs/v2/visual-bible/02-technical.md`, `docs/v2/ZOOM_ARCHITECTURE.md`, `server/SUPABASE.md` | Minimum hardware, frame/memory/load/install budgets, save versioning statement, backend design and **monthly cost with the actual Supabase plan** (unconfirmed), build and release pipeline, each traced to G5/G7 | Technical plan document; owner or dashboard confirms plan, backups, recovery; principal verifies | agent + owner (dashboard facts) + principal |
| G13 | No | `docs/v2/ivpf/TRACEABILITY.md` | Principal review; stage-exit text beyond IVPF's one-line stage list noted as a gap | Principal verifies the mapping | principal |
| G14 | No | `docs/v2/ROADMAP.md`, `docs/v2/CONVERSION_PLAN.md` | Everything above; milestones with measurable exit criteria, agent and owner hour estimates, risks and recovery, open owner decisions; owner hours | After G1 to G13 are verified or excluded, one plan document mapping every applicable requirement and material finding to a task, verified capability, justified deferral or documented exclusion; independent review; principal verifies | all of the above |

## What an honest status line may say today

"Varath World V2 has a draft schema 2 roadmap for the IVPF game track that passes `ivpf standard check`. It is not approved and not in force. No requirement is verified. Evidence exists for parts of G1, G2, G3, G5, G7, G9, G10 and G12 and is not yet recorded or reviewed. Nothing exists for G4, G6, G11 or G18, G21 to G23. G8 needs human play sessions. G14 is not ready."

Forbidden claims: "IVPF compliant", "G14 met", "requirements mapped therefore verified", "Phase 1 IVPF-approved", "physical-device verified", any claim that emulated or desktop measurements are phone results.

## Items that need a signed principal (nothing here is within an agent's power)

1. Verification of **each** of G1 to G13 and then G14: `ivpf standard verify ... --by <principal> --chat-approval CA-NNNN` (one approval per requirement; the principal authored none of its evidence). Principals in the draft roadmap: `trevor` (can verify) and `independent-reviewer` (not yet designated by the owner). `claude-varath` authored the evidence and can verify nothing.
2. Any exclusion (G4, G8 if ever justified, G11) needs a reason reviewed by a roadmap principal, and it must be in a signed roadmap revision.
3. Roadmap approval for the exact digest; then the stage 3 `accept` gate decision after G14.
4. Designation of the separated reviewer(s) (the Phase 1 independent review needs one; so does the G14 review package). IVPF stores an outside verdict only as `relayed-unauthenticated` evidence.

## Owner decisions and facts G14 cannot proceed without

1. G8: how many human sessions, who plays, when (the owner deferred physical-device testing to the slice milestone; this moves G8's date and therefore G14's).
2. G4 and G11: do the work, or exclude with a reason.
3. G10: weekly owner hours for sizing scope.
4. G3: contributors, agreements, intended licence stance (proprietary per D-027), trademark search.
5. G12: Supabase plan, backups, recovery (dashboard access required; assume nothing).
6. Which computer is the IVPF system of record, and who the independent reviewer is.

## Review package contents (when G1 to G13 evidence is recorded)

For the independent reviewer to read: this assessment; `docs/v2/ivpf/TRACEABILITY.md`; `docs/v2/ivpf/roadmap.json` and its digest; the evidence files for each of G1 to G13 as a frozen snapshot with sha256 list; `docs/v2/DEFECT_REGISTER.md`; the Phase 1 verification disposition (`X3`); the open owner decisions above; the plan document itself. The verdict is recorded with `ivpf roadmap relay` (digest and commit named). It opens no gate; verification still needs a principal.

## Fastest honest path (R, recommendation)

1. Owner takes the registration steps (`docs/v2/ivpf/README.md` section 4) and decides G4/G8/G11 treatment, hours, reviewer, system-of-record computer. 2. Agent work in parallel on evidence for G1, G2, G5, G7 (static parts), G9, G10, G12, G13, with G3 and G6 started; recorded from a frozen snapshot. 3. Owner or reviewer verifies in dependency order: G1, G2, G3, G5, G7, G13, G4, G6, G8, G9, G10, G11, G12, then G14. 4. Only then stage 4 to 6 work, apart from the recorded Phase 1 exception.

Effort and calendar estimates are not given: nothing here has been measured, and G8 and G12 depend on owner availability and dashboard access.

## Update 2026-12-18 (late): new draft evidence, verdict unchanged
Added since the first assessment (all **draft, unsigned, not IVPF-recorded**): the Game Design Bible chapters ([design-bible/](../design-bible/README.md)) are draft evidence toward **G10** (pillars/scope/loop; vertical slice spec 25) and **G12** (technical constraints; simulation targets 15), plus [PROGRESSION_VALIDATION.md](../PROGRESSION_VALIDATION.md) toward **G9** (ranked backlog: DEFECT_REGISTER DEF-19..24), [RIGHTS_AUDIT stub → private Vault] and [SUPABASE_BOUNDARY.md](../SUPABASE_BOUNDARY.md) toward **G3/G7**, and the independent review + paired perf in [PHASE_1_REVIEW.md](../PHASE_1_REVIEW.md) toward **G1/G7**. **Still NOT READY:** zero of G1–G13 verified; G4, G6, G8, G11 have no evidence; G3 needs owner answers; signed principals are required for every verification; G14 cannot close while any of G1–G13 is open and not validly excluded.
