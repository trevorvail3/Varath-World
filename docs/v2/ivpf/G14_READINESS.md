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

"Varath World V2 has a draft schema 2 roadmap for the IVPF game track that passes `ivpf standard check`. It is not approved and not in force. No requirement is verified. Evidence exists for parts of G1, G2, G3, G5, G7, G9, G10 and G12 and is not yet recorded or reviewed. Skeletons only (no sourced figures) exist for G4, G6 and G11, see `GATES_G4_G6_G8_G11.md`; nothing exists for G18, G21 to G23. G8 needs human play sessions. G14 is not ready."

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


## Current status table (2026-12-18, after the registration-package alignment)

**Verified by IVPF: none (0 of 23).** The roadmap (`roadmap.json`, now carrying planned extras X4 to X7, digest in `README.md`) is not approved and not in force, so IVPF holds no record for it. "Evidence" below means repo files only; none is recorded in the IVPF store. Tiers a, b, c are defined in `REVIEWERS.md`; only c verifies.

| Req | Repo evidence | Quality of evidence | Verified | Blocker | Owner / principal must |
|---|---|---|---|---|---|
| G1 | `00-baseline-audit.md`, `generated/counts.md`, `PHASE0_CLOSURE.md`, `PHASE_1_REVIEW.md` | substantial, not pinned to one commit | no | commit pin; physical-device and live-Supabase steps named for the owner | approve roadmap; verify |
| G2 | `IVPF_RECONCILIATION.md`, `FEATURE_INVENTORY.md`, `DECISIONS.md` | partial | no | open conflict list (stale `README.md` governance row, 21-point list, web fonts vs "system fonts only") | verify after a reviewed fix |
| G3 | `generated/rights-register.json`, `tools/rights-audit.mjs`, `REUSE.md` (public); full register in the private Vault | partial | no | contributor and agreement facts, trademark search, font and audio provenance | answer ownership questions; commission or run trademark search |
| G4 | `GATES_G4_G6_G8_G11.md` section 1 | skeleton; **no figures** (store hosts unreachable) | no | live-store data for 6 to 10 comparables, or a reviewed exclusion | allow store hosts or supply pages; or decide exclusion with a principal reviewer (draft rationale present, not recommended) |
| G5 | `RESEARCH_LOG.md`, `INTERFACE_STANDARD.md`, `visual-bible/02-technical.md` | partial | no | sourced practice comparison and backlog entries | verify after the report |
| G6 | `GATES_G4_G6_G8_G11.md` section 2, `NETWORK_INVENTORY.md` | repo facts only; **rules unsourced** | no | sourced rule list; professional review for privacy and children's data; no privacy notice or age gate exists | decide target stores; arrange professional review |
| G7 | `NETWORK_INVENTORY.md`, `PHASE_0_5C_LIGHTING_PERF.md`, `EXTENDED_SESSION.md`, `generated/phase1-seam/bundle-boundary.json` | partial | no | full-history secret scan with a real tool; built-bundle never-ship scan; minimum-hardware measurement | provide device; verify |
| G8 | `FIRST_HOUR_ASSESSMENT.md` (bot and smoke test only), protocol in `GATES_G4_G6_G8_G11.md` section 3 | **no human session exists** | no | recorded play sessions; not excludable while playable | set count and players; run sessions |
| G9 | `DEFECT_REGISTER.md`, `PROGRESSION_VALIDATION.md` | partial | no | cannot be complete before G4, G5, G7, G8 | verify after those |
| G10 | `design-bible/README.md`, `VERTICAL_SLICE_VISUAL_SPEC.md`, `design-bible/25-vertical-slice-spec.md` | partial; must-items need G4/G8 trace | no | G4/G8 evidence, owner weekly hours | supply hours; verify |
| G11 | `GATES_G4_G6_G8_G11.md` section 4 | skeleton; **no numbers** | no | options with labelled estimates, or a reviewed exclusion | choose; supply fee and cost facts; principal reviews any exclusion |
| G12 | `visual-bible/02-technical.md`, `ZOOM_ARCHITECTURE.md`, `SUPABASE_BOUNDARY.md`, `design-bible/38-performance-accessibility-budgets.md` | partial | no | minimum hardware, install size, backend monthly cost with the real Supabase plan | confirm plan, backups, recovery in the dashboard |
| G13 | `TRACEABILITY.md`, `IVPF_RECONCILIATION.md` | table exists | no | principal review | verify |
| G14 | `ROADMAP.md`, `CONVERSION_PLAN.md` | not a G14 | no | all of the above | after G1 to G13: verify, then stage 3 gate |

Counts: evidence of some kind for 11 of G1 to G13 (G4 and G11 skeleton only; G13 table only); **0 verified**; 3 requirements with no sourced content (G4, G6 rules, G11); 1 needing humans (G8).

**Cross-cutting blockers:** (1) roadmap not approved; (2) no signed principal has verified anything; `independent-reviewer` is unfilled; (3) evidence not frozen or recorded; (4) the stage 3 gate and G14 itself; (5) security workstream (X4) and authentication (X5) are planned only.

**Owner's next actions, in order:** follow `OWNER_COMMANDS.md` sections 2 to 6; decide G4, G8, G11 treatment; confirm the reviewer designation in `REVIEWERS.md`; give store-host access or pages for G4/G6; set the G8 session count; answer the G3 and G12 facts; run the dashboard checks.

**Pre-G14 record.** The Conversion Phase 1 seam was built before registration under the owner's written exception and is "pre-G14, owner-authorised, not IVPF-verified" (`EXCEPTION_PHASE1.md` section 0). It is outside the engine and is not counted as evidence for any G requirement.


## Update 2026-12-18 (autonomous research round)
Sourced advisory drafts now exist for G4 ([G4](research/G4_MARKET_RESEARCH.md): 5 games verified, thin on Android/browser), G6 ([G6](research/G6_PLATFORM_RULES_RESEARCH.md): 25 verified, 12 reported, 4 estimate, 10 unknown rows) and G11 ([G11](research/G11_BUSINESS_MODEL_RESEARCH.md): processor, Apple, Steam-refund, Vercel, Supabase figures verified; several fee pages unknown). Gaps are consolidated in [EXTERNAL_RESEARCH_PACKAGE.md](research/EXTERNAL_RESEARCH_PACKAGE.md). Fetches returned model-written extracts, so any load-bearing figure must be rechecked. None of this is IVPF-verified; 0 of 23 gates are verified and G14 is still NOT READY.
Findings that affect the design: Apple 4.2 (thin wrapper), 1.2 (user content) and 5.1.1(v) (account deletion) constrain any App Store route; Safari storage eviction and private-mode loss threaten the offline-profile promise (needs cloud-save nudge and export); every priced comparable is monetised, so a free no-purchase title is unproven demand.
