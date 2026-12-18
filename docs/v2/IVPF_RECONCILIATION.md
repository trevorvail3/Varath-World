---
title: IVPF governance reconciliation (resolves D-007)
type: output
status: active
created: 2026-12-18
updated: 2026-12-18
---
# IVPF governance reconciliation

**D-007 is resolved in part.** The authoritative IVPF originals exist: private repo `trevorvail3/IVPF` (read-only here; cloned at `main` commit `06e3f9b`, 2026-12-18). The earlier searches (this repo, The-Vault, Varath-World history) missed it because it is a separate repository. A sibling session (COREFALL, 2026-12-15) had already found it.

**What is NOT resolved:** Varath World is not yet registered in IVPF. There is no schema-2 roadmap for it, no owner chat-approval recorded for one, and no IVPF requirement is verified for it. So this document is a mapping, not a compliance claim. **Varath World is not IVPF-compliant today and this document does not say otherwise.**

## 1. Which standard applies

| Question | Answer (source) |
|---|---|
| Track | **Game track `ivpf-game` v1: 23 requirements G1–G23, plan gate G14** (`docs/tracks/game.md`; D-084/D-086). IVPF picks the track by what the customer pays for: a video game → game. |
| The "21-requirement" standard in our `GOVERNANCE.md` §3 | A Claude reconstruction from the directive when no originals could be found. **Superseded for compliance purposes by G1–G23.** It stays as a working checklist only. |
| "22 requirements" | The *software* track (R1–R22, gate R22). Not ours. A Varath World feature that ships installable software would add specific R-items as roadmap extras (track rule), not adopt the whole track. |
| Stage model | Six integer stages: baseline 1, research 2, plan 3, build 4, verify 5, launch 6. One plan gate (G14); build, verify and launch work waits until it is verified (rule C14). Baseline, research and plan work is never gated. |
| Who verifies | A requirement is verified only on recorded evidence whose files still hash as recorded, by a signed principal who did not author the evidence. **An agent (me, a subagent) saying it is done verifies nothing.** |
| Spending, publishing, contacting, signing | Stay with the Owner. |

## 2. Mapping G1–G23 to what exists (status as of 2026-12-18)

Status words: **evidence exists** (artefact present, not IVPF-verified) · **partial** · **not started** · **owner** (needs Trevor). *Nothing below is IVPF-verified.*

| Req | Stage | Applic. | Status | Existing evidence / gap |
|---|---|---|---|---|
| G1 Build and test baseline | 1 | always | evidence exists | `00-baseline-audit.md`, `generated/counts.md`, typecheck/validator/sims. Gap: IVPF wants a dated record at a named commit with every skip listed and "step that could not run where attempted (target hardware) named with who can run it" → add commit pin + physical-device row (see §4). |
| G2 Records match the game | 1 | always | partial | Phase 0 reconciliation; Vault pointer. Gap: a recorded conflict list closed in a reviewed change. |
| G3 Ownership and rights | 1 | always | **not started; owner** | No register. Known facts: repo is **public** with **no LICENSE file** (`ls` 2026-12-18); art is code-generated (no third-party images); production loads web fonts (licences unrecorded); audio origin unrecorded; shared canon with Varath Idle; no trademark search for the title. Needs a dated register and owner answers (co-founders/contributors, agreements). |
| G4 Market and comparable games | 2 | justify | skeleton only | `ivpf/GATES_G4_G6_G8_G11.md` section 1: method, draft player types, sourcing plan. No market figures (store hosts unreachable from the session). Needs live-store research or a principal-reviewed exclusion (draft rationale present, not recommended). |
| G5 Engine and production best practice | 2 | always | partial | Architecture rules, CoreBridge, tests, content validator. Gap: sourced best-practice comparison (save data, networking, profiling, content pipeline) with backlog entries. |
| G6 Platform, store and rating rules | 2 | always | partial (repo facts, rules unsourced) | `ivpf/GATES_G4_G6_G8_G11.md` section 2 holds the web-only target facts and a rule map. Web delivery today; no store target decided. Needs the list even if the answer is "web only", plus AI-disclosure, privacy/children's data (shared Supabase accounts) and accessibility rules. |
| G7 Security, privacy, performance audit | 2 | always | partial | Network inventory; trust-boundary findings (D-008); **ran 2026-12-18:** working-tree secret scan (0 secrets; `sb_publishable_…` key is a public client key by design), one history pickaxe for `service_role` (no key committed), `npm audit --omit=dev` (0 vulnerabilities, registry reachable). **Not done:** full history scan with a real tool, never-ship scan of a built bundle (debug/cheat commands), frame/memory/disk/load on minimum hardware (only emulated desktop throttling exists). |
| G8 Playtest findings | 2 | justify | protocol only | `ivpf/GATES_G4_G6_G8_G11.md` section 3 (protocol, log template). No recorded human sessions. Not excludable now: the game is playable. The consolidated phone checklist (§4) is the first session. |
| G9 Evidence-ranked backlog | 2 | always | partial | Phase 0 findings, `DEFECT_REGISTER.md`, `PROGRESSION_AUDIT.md`. Needs G4/G8 inputs to be fully compliant. |
| G10 Design pillars and scope | 3 | always | partial | Directive pillars; Visual Bible accepted. Awaiting V2 Game Design Bible (now including progression). |
| G11 Business model and pricing | 3 | justify | skeleton only | `ivpf/GATES_G4_G6_G8_G11.md` section 4 (option frame, break-even method, no numbers; draft exclusion rationale needing review, not recommended yet). | **No monetisation approved.** Needs options with break-even only; no price committed. |
| G12 Technical plan and budgets | 3 | always | partial | Visual Bible §2 budgets; save/versioning rules; shared-Supabase constraints. Gap: min hardware, install size, load time, backend running cost (free plan unconfirmed, D-009 open). |
| G13 Requirements mapped to lifecycle | 3 | always | this document | Needs a principal's verification. |
| **G14 Master game plan** | 3 | always | **not verified** | Roadmap Phases 0–9 + this mapping are the raw material. Not a G14 until every G1–G13 is verified or excluded and an owner/principal verifies. |
| G15–G23 | 4–6 | mixed | not started | Gated by G14. |

## 3. A contradiction I must flag (blind spot)

**Update 2026-12-18 (later):** the historical record is now stated in `ivpf/EXCEPTION_PHASE1.md` section 0: the Phase 1 seam is **pre-G14, owner-authorised, not IVPF-verified**, built before registration, outside any engine-run milestone, not backdated, with rollback available. IVPF has no exception mechanism. Reviewer tiers: `ivpf/REVIEWERS.md`. Owner commands: `ivpf/OWNER_COMMANDS.md`.

IVPF rule C14: **build, verify and launch work waits until G14 is verified.** The owner has authorised Conversion Phase 1 (a build-stage change to the production renderer) and the roadmap contains build work (Phases 2–5) before any G14 exists. Under IVPF as written that is not permitted by the framework alone.

How I am treating it, so the record is honest rather than convenient:
- The authorisation is the owner's explicit decision (D-016) and the owner may direct work; I am not overriding IVPF, but **IVPF's containment is not in force for Varath World because no roadmap is registered**, so the framework would not currently block it either. That is a gap in coverage, not a clearance.
- Phase 1 is confined to a feature-flagged, default-off, zero-visual-change seam with a rollback path. If the owner wants strict IVPF behaviour, the seam can be reverted by one revert; nothing else depends on it.
- **No further build-stage phase will start on this reasoning.** Before Conversion Phase 2 or any V2 gameplay build, either (a) the owner authorises the exception again knowingly, or (b) the schema-2 roadmap is registered and G14 progressed.

## 4. Owner action required (consolidated; none can be done from this repo)

1. **Register Varath World in IVPF** as `ivpf-game` v1: `ivpf init . --kind game --mode improve` (run where the IVPF store lives; the roadmap store is per-computer per IVPF `NEXT_TASK.md`), write the schema-2 roadmap, record your chat approval for that exact revision. I did not write to the IVPF repo (it is outside this task's write scope and IVPF's own rules require the approval process).
2. Answer G3: who else contributed to code/art/audio/writing; any agreements; licence intent for the public repo; fonts and audio sources.
3. Decide whether to keep the repo public (IVPF's portfolio audit already flagged "check what it exposes").
4. Decide G4/G11/G22 treatment (do the work, or record a justified exclusion for a principal to review).

**Precise blocker for full compliance:** IVPF's schema-2 roadmap store, signing and verification are owner/principal actions in the IVPF tooling; this session cannot sign or verify. Until then, nothing here is "verified" in the IVPF sense.

## 5. Re-map of our own documents

| Our document | IVPF role |
|---|---|
| `docs/v2/GOVERNANCE.md` | Interim local rules. §3's 21-point list is a working checklist, superseded by G1–G23; §2a waivers remain the owner's explicit decisions. Add a pointer to this file (done). |
| `ROADMAP.md` Phases 0–9 | Raw input to the master game plan (G14); phase labels are not IVPF stages. Mapping: Phase 0 → stages 1–2; Phase 0.5/1 (design) → stage 3; Phases 2–7 → stage 4; Phase 8 → stage 5; Phase 9 → stage 6. |
| `DECISIONS.md` | Decision record; IVPF has its own approvals ledger (`approvals/chat-approvals.json`) which should receive the owner's consolidated approvals. |
