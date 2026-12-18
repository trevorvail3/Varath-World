---
title: Reviewer registry and the three review tiers (Varath World V2)
type: spec
status: draft
created: 2026-12-18
updated: 2026-12-18
---
# Reviewer registry and review tiers

**Status as of 2026-12-18: designation CONFIRMED by the owner in the 2026-12-18 follow-up instruction ("Confirm ChatGPT as the independent advisory reviewer. This does not authorize fabricated signatures or substitution for a signed IVPF principal"). It is a conversational confirmation, recorded here; it is not a signed IVPF record.** The owner directed that ChatGPT be the independent advisory reviewer. Nothing here makes ChatGPT a signed IVPF principal, and nothing a reviewer says verifies a requirement.

## 1. The three tiers

| Tier | Who | What it is | Recorded in IVPF as | Can it verify, exclude or approve? |
|---|---|---|---|---|
| (a) Advisory review | ChatGPT (designated below), used by the owner | An outside reading of redacted packages; findings are opinions with the reviewer's reasoning | A `note` entry (or, if the owner makes the reviewer a roadmap `reviewer` principal, a `roadmap relay` verdict, marked `relayed-unauthenticated`) | **No** |
| (b) Independent model review | A different model instance from the author, working from the repository (example: `docs/v2/PHASE_1_REVIEW.md`, a separate Claude instance that ran the checks itself) | A review that re-executes checks and reports what it ran; still the same family of tooling and no organisational identity (`PHASE_1_REVIEW.md` states this limit) | Evidence file under the requirement, authored by the reviewer id, or a relayed verdict | **No** |
| (c) Signed IVPF verification | A principal of the approved roadmap who authored none of the evidence, using `ivpf standard verify ... --by <principal> --chat-approval CA-NNNN` | The only act IVPF reads as "verified" | A `verified` entry bound to the owner's logged words | Yes: it is the only tier that can |

**(a) and (b) are credible inputs. They never substitute for (c).** IVPF's own rule: a requirement is verified only on recorded evidence whose files still hash as recorded, by a signed principal who did not author that evidence (`IVPF:docs/tracks/README.md`). Exclusions of `justify` requirements need a reason reviewed by a roadmap principal (`standard.exclusions[].reviewed_by`). Roadmap approval and gate decisions are the owner's chat approvals.

### Which gates need which
| Item | (c) required by IVPF | (b) recommended | (a) recommended |
|---|---|---|---|
| G1 to G13 (each) | Yes, each, in dependency order | G7 (security and performance), G12 (technical plan), G5 | G3 wording, G5, G6, G10, G11, G12 |
| G14 master plan | Yes, after G1 to G13 are verified or excluded | Yes: a full-package independent review (`docs/v2/ivpf/G14_READINESS.md`) | Yes, before the owner reads it |
| Exclusions (G4, G11) | A roadmap principal's review, in a signed revision | Optional | Optional, on the rationale |
| Roadmap approval, gate decisions | Owner's chat approval (`roadmap.approve`, `gate.decide`), not a reviewer | Optional | Optional |
| X1 to X3 and workstream extras (`docs/v2/ivpf/roadmap.json`) | Extras are verified like any requirement | X3 done once; security items: yes (`docs/v2/GOVERNANCE.md` section 2 independent review) | Yes |
| G15 to G23 | Yes, after G14 | G19, G20 | G6, G17, G18, G21 to G23 |

The local `docs/v2/GOVERNANCE.md` section 2 already requires a second reviewer for save compatibility, security and trust-boundary changes, economy changes and phase exits; those remain at least tier (b).

## 2. Registry

| Reviewer id | Role | Scope | Tier | Status |
|---|---|---|---|---|
| `chatgpt-advisory` | Independent advisory reviewer for Varath World | Advisory review of the roadmap, design and security packages (section 3) | (a) | **Confirmed by the owner (conversation, 2026-12-18); advisory only.** Not a roadmap principal. Not authenticated by IVPF |
| `independent-reviewer` (roadmap principal label, role reviewer) | Separated reviewer the owner has not designated | Tier (b) verdicts via `ivpf roadmap relay`; may be named as an exclusion reviewer | (b), or (c) if the owner makes it a signed verifier | **Unfilled.** COREFALL designated one in IVPF `CA-0008`; Varath World has not |
| `trevor` (principal, lead, reviewer) | Owner | All approvals; may verify evidence he did not author | (c) | Active in the draft roadmap |
| `claude-varath` (principal, planner, implementer, tester) | Authoring agent | Writes evidence | none | Cannot verify anything it authored |

**Why ChatGPT is not added as a roadmap principal.** `ivpf standard verify` accepts any principal of the roadmap when no `--chat-approval` is given (it checks membership, not role), and `roadmap relay` needs a principal with the `reviewer` role. Adding ChatGPT as a principal would make a model that IVPF cannot authenticate a possible verifier. The owner may choose to add it later as a new roadmap revision; if so, always verify with `--chat-approval`. Until then ChatGPT's findings enter as notes.

**Independence limits to state in every review record.** ChatGPT sees only what the owner pastes; it cannot run the repository; it may be wrong about IVPF because it has not read IVPF; the owner (not Claude) transmits the material, which also keeps this session from contacting anyone.

## 3. What to send, what never to send

**Send (public, redacted):** `docs/v2/ivpf/roadmap.json`; `docs/v2/ivpf/TRACEABILITY.md`; `docs/v2/ivpf/G14_READINESS.md`; `docs/v2/IVPF_RECONCILIATION.md`; the game track text (`IVPF:docs/tracks/game.md`, which is the IVPF owner's to share); design-bible chapters; `docs/v2/ROADMAP.md`; `docs/v2/DEFECT_REGISTER.md`; `docs/v2/PROGRESSION_VALIDATION.md`. For security: a **redacted summary** of the threat model (what class of control is missing), written by the owner or Claude, not raw SQL.

**Never send:**
- Anything from the private Vault (the owner directive texts E and F, the rights audit, the Supabase owner record) or the Vault's name or paths.
- Secrets or anything that looks like one: keys, tokens, `service_role`, passwords, cookies; Supabase project reference, URL or dashboard screenshots; the `.env` files.
- Email addresses, names of players, testers, contributors or family; account numbers.
- Reproducible details of an **uncontained** production weakness (function names with steps to exploit, the Exchange deposit path in exploitable form) until containment is applied and the owner agrees. Describe the class of problem only.
- IVPF's `approvals/chat-approvals.json` contents beyond the record shapes in `docs/v2/ivpf/EXCEPTION_PHASE1.md` section 5.

Before pasting, search the text for: `sb_`, `eyJ`, `service_role`, `@`, `password`, `supabase.co`, `/home/`, and the Vault name.

## 4. Review-request template (the owner pastes this, then the redacted artefacts)

```
You are an independent ADVISORY reviewer for a game project called Varath World V2.
You are not an approver, signer or verifier and nothing you write verifies anything.
You see only what I paste. Say so when something you need is missing; do not guess.

Scope: <roadmap | design package | security package> as of <date>, commit <short hash>.
Standard in play: the IronVail game track, requirements G1-G23, plan gate G14 (text pasted below).

Please do four things:
1. Gaps: for each requirement the package claims to cover, say whether the evidence listed would satisfy
   the acceptance text as written. Quote the acceptance text and the evidence you relied on.
2. Contradictions and overclaims: anywhere a document claims more than its evidence shows
   (compliance, verification, "approved", device testing, security).
3. Risks and omissions: what a careful reviewer outside the team would want to see that is absent.
4. Questions for the owner that only the owner can answer.

Rules: separate what you READ in the paste from what you INFER or ASSUME. Do not invent facts about the
repository. Do not give legal advice as fact; mark legal and rating questions "needs professional review".
Return findings in the format below.
```

## 5. Findings-return format (ask the reviewer to use exactly this)

```
REVIEW-ID: ADV-<YYYY-MM-DD>-<n>
REVIEWER: ChatGPT (advisory; model/version as shown in the product: <...>)
DATE: <YYYY-MM-DD>   SCOPE: <package>   COMMIT/DIGEST REVIEWED: <hash or roadmap digest>
MATERIAL RECEIVED: <list of file names>   NOT RECEIVED: <list>
VERDICT: accept | accept-with-conditions | reject   (advisory only)
FINDINGS:
 F1 | severity high/med/low | requirement(s) G.. | READ / INFERRED / ASSUMED | finding | quoted basis | suggested action
 ...
QUESTIONS FOR OWNER: ...
LIMITS OF THIS REVIEW: ...
```

## 6. How findings are recorded

1. The owner saves the reply unedited as `docs/v2/ivpf/reviews/ADV-<date>-<n>.md` (public repo: only after the redaction check in section 3 on the **reply** too) with front matter `type: raw`, `status: active`, and a first line stating source (`ChatGPT, owner-relayed`), date, and the digest or commit reviewed. Never backdate; the date is the day the reply was received.
2. Claude may add a separate triage note: each finding marked accepted, rejected with reason, or open, and any backlog item opened. Claude does not edit the reply.
3. When the roadmap is in force, record it as advisory evidence that cannot satisfy verification by itself:
   `ivpf standard record varath-world-v2 <Gn|Xn> --kind note --by chatgpt-advisory --text "Advisory review ADV-<date>-<n>, sha256 <64 hex of the file>, source ChatGPT relayed by owner <date>; not verification"`
   Leaving out `--evidence` is deliberate: IVPF counts only entries that carry evidence files toward verification (`IVPF:ivpf/standard.py: _has_files`), so the note is visible in `ivpf standard status` but can never be the basis of a verification. The sha256 in the text lets anyone check the file later (`sha256sum <file>`).
4. A tier (b) review (a different model instance, a principal-labelled `independent-reviewer`) is recorded the same way, or with `ivpf roadmap relay` once `independent-reviewer` is filled; see `docs/v2/ivpf/OWNER_COMMANDS.md` section 7.
5. A finding becomes a requirement input only through the authoring session or the owner: it is turned into evidence, a backlog entry (`docs/v2/DEFECT_REGISTER.md`) or a decision, and that artefact is what a signed principal verifies.
