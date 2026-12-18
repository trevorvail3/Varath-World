---
title: Conversion Phase 1 one-time exception - what IVPF permits and how to record it
type: spec
status: draft
created: 2026-12-18
updated: 2026-12-18
---
# Conversion Phase 1 exception (owner, 2026-12-18)

## 0. Historical authorisation record (read this first)

**Classification: pre-G14, owner-authorised, not IVPF-verified.**

1. The Conversion Phase 1 rendering seam (commit `29d8386`, 2026-12-18T15:40:29Z) was built under the owner's one-time written exception, given in the chat, before Varath World was registered in IVPF. The authorisation comes from the owner, not from IVPF.
2. IVPF has no exception or waiver mechanism for the plan gate (section 3). No IVPF approval of this work is claimed and none exists. No IVPF record about it exists yet (the owner's words are not yet logged in `approvals/chat-approvals.json`; section 5 has the draft record, not recorded).
3. The work sits outside any engine-run milestone. The roadmap `varath-world-v2` carries no `implement` or `remediate` action and no write area outside `docs/v2/**`, so the engine cannot run it. It is tracked as the record-only extra `X3`.
4. Nothing is backdated. When the owner's words are logged in IVPF, the record carries the time the session logs them (never earlier than the words). Until then, the only dated records are the git commits and `docs/v2/DECISIONS.md` (D-016, D-026, D-030).
5. Rollback is available now: the seam is behind a default-off flag, so flag-off runs the original code. Revert commit list (verified with `git log 7b17aa5..HEAD -- src/client/art src/client/render.ts src/main.ts sims/artseam.ts`): `29d8386` (the seam; also adds the seam evidence and tools) and `b0c94a7` (a mixed commit; only its one-line `src/main.ts` import-order change belongs to the seam, so revert that hunk, not the commit). No data migration exists. Tools and documents added by either commit need not be reverted.
6. Disposition is kept in this file and in `docs/v2/PHASE_1_REVIEW.md`; D-030 records "conditionally accepted, unsigned". If IVPF verification requires it (for example the verifying principal will not accept pre-G14 build work), the seam is reverted and re-landed after G14 is verified.
7. What this record does not do: it does not make the seam IVPF-approved, does not verify any requirement, and does not cover later conversion phases, production rollout of R3, gameplay, progression implementation, mass asset conversion or production database changes.

**Short answer.** IVPF (`trevorvail3/IVPF` main `06e3f9b`) has **no exception or waiver mechanism for the plan gate**. The owner's authorisation can be *recorded* but IVPF cannot *grant* it: no rule reads it. This is a conflict to state, not to paper over. The recommended compliant resolution is in section 4. Nothing here claims the Phase 1 seam is IVPF-approved, and nothing here is backdated.

## 1. What the owner authorised (verbatim intent, directive 2026-12-18C section 2)

> I authorize the already implemented rendering seam and the limited work necessary to verify, correct or revert it as a one-time exception to the normal pre-G14 implementation boundary. Record this authorization accurately through the applicable IVPF exception mechanism. Do not backdate approvals or misrepresent earlier work as IVPF-approved. If IVPF does not permit this exception, identify the conflict and recommend the compliant resolution.

Does **not** extend to: subsequent visual conversion phases; production rollout of R3; new gameplay systems; progression implementation; mass asset conversion; production database changes. Subsequent implementation follows the IVPF gates. Conversion Phase 1 stays **unsigned** until its acceptance requirements are met (directive section 3; `docs/v2/PHASE_1_SEAM.md`). Physical-device acceptance stays mandatory before the relevant production rollout. Full text: `docs/v2/OWNER_DIRECTIVE_2026-12-18C.md`.

Also authorised in the same section: verification may not change the 5 percent acceptance threshold, must report an inconclusive result honestly, and must recommend conditional acceptance, correction or revert.

## 2. Timeline (so nothing is read as earlier or later than it was)

| When (UTC, 2026-12-18) | What | Governed by |
|---|---|---|
| before 15:40 | Owner approves starting Phase 1 of the conversion plan with conditions (D-016, `docs/v2/DECISIONS.md`) | Interim local governance (`docs/v2/GOVERNANCE.md`); **not IVPF** |
| 15:40:29 | Commit `29d8386`: seam built behind a default-off flag (`src/client/art/flag.ts`, `provider.ts`, `intScale.ts`; hooks in `src/client/render.ts`) | Same. Varath World had no IVPF roadmap, so IVPF rule C14 was not in force for it. That is a coverage gap, not a clearance (`docs/v2/IVPF_RECONCILIATION.md` section 3) |
| after 15:40 (message time not visible to the recording session) | Owner directive 2026-12-18C: accepts the reported progress at `29d8386`, approves IVPF registration, authorises the one-time exception | Owner words; to be logged in IVPF with the time the session logs them |
| not yet | IVPF roadmap `varath-world-v2` approved for its exact digest; any requirement verified | Owner chat approval (`docs/v2/ivpf/README.md`) |

**The earlier Phase 1 work (everything up to and including `29d8386`) was done before any IVPF registration, roadmap approval or exception record. It is "built before IVPF approval, ratified afterwards by an owner governance record". It must be described that way everywhere.**

## 3. What IVPF actually provides (read from code, not assumed)

| Mechanism | What it does | Can it lift the plan-gate boundary? |
|---|---|---|
| Rule C14 (`ivpf/contain.py`, `ivpf/standard.py: gate_problems`) | Under a schema 2 roadmap in force, a derived milestone whose tasks serve a build, verify or launch requirement is refused until the track gate (G14) is verified. Baseline, research and plan work is never gated. | No. It has no override. |
| Verifying G14 (`standard.verify`) | Only after every G1 to G13 is verified or excluded, by a signed principal who authored none of the evidence | The only way to open the gate. |
| `standard.exclusions` | A `justify` requirement can be excluded with a reason reviewed by a roadmap principal | Only `justify` requirements; G14 applies always and cannot be excluded. |
| Gate decisions (`gate.decide`, `roadmap gate`) | The owner's `accept` or `release` at a stage of one roadmap revision; an `accept` at stage g holds milestones above g until decided | It is an additional owner hold. It does not override C14. |
| Chat approval purpose `governance` | Keeps the owner's words about a decision id | Informational: no rule, gate or command reads it |
| Chat approval purpose `scope.delegate` | Keeps the owner's words about delegated scope | Informational by its own documentation |
| `roadmap relay` | Keeps an outside reviewer's verdict (unauthenticated) | Opens no gate, verifies nothing |
| Roadmap `actions`, `writable`, `suites` | Bound what derived tasks may do | Narrowing only |
| Policy `exemptions` (`ivpf/policy.json`, `evidence_profile.py`) | Evidence-profile exemptions for the project task runner | Not a plan-gate mechanism; not used here |

**Conclusion (V, by reading the code and tests on 2026-12-18):** there is no waiver, exception or override for G14 or C14. Past IVPF exceptions (D-023, D-025, D-027, D-030 in `IVPF:docs/governance/decision-log.md`) were owner decisions recorded in IVPF's own decision log for IVPF's own development. They show the pattern IVPF uses (an owner decision with conditions and a stated record), not a mechanism a venture can invoke.

## 4. The conflict and the recommended compliant resolution

**Conflict.** (a) The owner has authorised build-stage work (verify, correct or revert the seam) before G14. (b) Under IVPF as written, once `varath-world-v2` is approved, no engine-run milestone serving a stage 4 to 6 requirement can start before G14 is verified, and the roadmap as drafted does not allow `implement` or `remediate` actions or writes outside `docs/v2/**`. (c) IVPF has no mechanism to record (a) as a lawful exception.

**Recommended resolution (R = recommendation).**

1. **Record the authorisation as an owner governance approval** (CA record, section 5), exactly as COREFALL did for its direction records (CA-0005 to CA-0009). Describe it as what it is: the owner's knowing, bounded direction, recorded by IVPF but not enforced or evaluated by it.
2. **Keep the exception outside the IVPF engine.** Do not register or derive any stage 4 to 6 milestone for the seam. The roadmap tracks it as a record-only requirement `X3` (stage 5) so its evidence and disposition are visible in `ivpf standard status`, but it cannot be run through the engine before G14, and this is intended. Verification of the seam is done by reproducible commands in this repository and reviewed by a separated reviewer; the result is recorded as evidence entries against `X3` (and, where it truly is baseline or performance evidence, against G1 and G7).
3. **Do not game the stage.** Do not cite a baseline requirement (G1) for a code correction or a revert merely so the engine will accept it. If a correction to `src/client/art/*` is needed, it is exception work under section 1, outside the engine, in the smallest change that fixes the verified defect, and is described as such.
4. **Fallback if the verification fails or the owner wants strict IVPF behaviour:** revert the seam (`git revert 29d8386`; no data migration exists; flag-off already executes the original code). Re-land it after G14 is verified. The evidence documents stay. The owner's directive names revert as in scope, so this needs no further exception.
5. **No further build-stage work on this authority.** Conversion Phase 2 and every later build item need G14 verified, or a new knowing owner decision recorded the same way.
6. **Optional IVPF improvement (needs owner approval in the IVPF repository, not done here):** a real, narrow exception mechanism (for example a gate waiver purpose with exact subject, scope list, expiry and mandatory disclosure on every status output). Until it exists, ventures with legitimate pre-gate work have only the governance record above. This is a finding for IVPF, not a change I made.

**What this does not do:** it does not make the seam IVPF-approved, does not verify any G requirement, does not satisfy G15 (G15 depends on G14), and does not remove the owner's Phase 1 acceptance conditions.

## 5. Ready-to-record approval text (NOT recorded; nothing was added to the IVPF repository)

Rules (`IVPF:docs/governance/owner-approval.md`, `IVPF:ivpf/chatapproval.py`): the record is appended to `approvals/chat-approvals.json` **in the IVPF repository, by a session that is permitted to write there, on a branch and PR**, after `python3 -m ivpf approvals check` passes. Ids run in order (CA-0010 was the next free id at IVPF `06e3f9b`; use the next free one). The recorder is never the approver. `said[].text` must be the owner's own words, verbatim; `at` is the time the session logs it if the message's own time is not visible (never earlier than the words, within 14 days). One reference per quote: a `session` link (`https://claude.ai/code/session_...`) or a Claude Duet `message_id`. Fill every `<...>` below; do not use any time earlier than the real logging time.

```json
{
  "id": "CA-NNNN",
  "purpose": "governance",
  "venture": "varath-world",
  "what": "Owner authorisation, 2026-12-18, of a one-time exception to the pre-G14 implementation boundary for Varath World V2: the already implemented Conversion Phase 1 rendering seam (commit 29d8386, built 2026-12-18T15:40:29Z before this approval and before any IVPF registration) and the limited work necessary to verify, correct or revert it. It does not extend to later visual conversion phases, production rollout of R3, new gameplay systems, progression implementation, mass asset conversion or production database changes. It does not approve a roadmap, verify any requirement or verify G14, and it does not make the earlier seam work IVPF-approved. IVPF has no exception mechanism, so this is a governance record that no IVPF rule reads. Times are when the session logged the owner's words; the message's own time is not visible to it.",
  "subject": { "decision": "VARATH-PHASE1-SEAM-EXCEPTION-2026-12-18" },
  "said": [
    {
      "text": "I authorize the already implemented rendering seam and the limited work necessary to verify, correct or revert it as a one-time exception to the normal pre-G14 implementation boundary.",
      "at": "<UTC time the session logs this, e.g. 2026-12-18T17:00:00Z>",
      "session": "<https://claude.ai/code/session_... of the session in which the owner wrote it>"
    },
    {
      "text": "Do not backdate approvals or misrepresent earlier work as IVPF-approved.",
      "at": "<same time>",
      "session": "<same session link>"
    },
    {
      "text": "Subsequent implementation must follow the applicable IVPF gates.",
      "at": "<same time>",
      "session": "<same session link>"
    }
  ],
  "where": "Claude Code session",
  "approver": "trevor",
  "recorded_by": "claude (Claude Code session, Varath World V2)",
  "recorded_at": "<same time as the last quote or later, within 14 days>"
}
```

I checked this shape (with test values and a test session link) against `python3 -m ivpf approvals check` in a **scratch copy** of IVPF: `chat approval log ok: 10 approval(s) by trevor`, exit 0. The scratch copy was discarded; the real IVPF repository was not touched.

A second, separate governance record is recommended for the registration decision itself (same shape; subject `{"decision": "VARATH-IVPF-REGISTRATION-GAME-V1"}`; quotes "1. IVPF registration - APPROVED", "Register Varath World under the authoritative IVPF game track.", "Do not create a competing governance framework."; `what` must state that it registers the track choice and does not approve a roadmap or verify anything). The roadmap approval is a third record with purpose `roadmap.approve` and cannot be pre-written: its subject must carry the exact digest the owner has seen (`docs/v2/ivpf/README.md` section 4).

## 6. Checklist of what must be true before anyone writes "exception recorded"

- [ ] Owner's words logged in IVPF `approvals/chat-approvals.json`, merged, `approvals check` passes (owner / IVPF-writing session).
- [ ] `docs/v2/DECISIONS.md` D-026 updated with the CA id and the log time (not a time before the log).
- [ ] The seam is described everywhere as "built 2026-12-18T15:40:29Z before IVPF registration; owner exception recorded at <log time>".
- [ ] `X3` evidence entries exist for each acceptance item in `docs/v2/PHASE_1_SEAM.md` section 4 and the disposition (conditionally accepted, corrected, reverted) is the owner's.
