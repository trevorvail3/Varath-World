---
title: IVPF owner runbook - one ordered path, with what each step does and does not prove
type: spec
status: draft
created: 2026-12-18
updated: 2026-12-18
---
# IVPF owner runbook (Varath World V2)

Command syntax, expected output and failure modes: `OWNER_COMMANDS.md` (derived from IVPF `06e3f9b`, `ivpf 0.1.1`; not run against your real store). This file orders them and says what each step **proves**. Do not edit `roadmap.json` in the repo (its digest `ed948116...cf0` is the reference); work on a copy.

## The six things that get confused

| # | Kind | What it is | What it does **not** mean |
|---|---|---|---|
| 1 | **Structural check** | `ivpf standard check` says the roadmap file has the right shape | not approved, not evidence, nothing built |
| 2 | **Evidence exists** | `ivpf standard record --kind evidence` stored paths and hashes | not reviewed, not verified; `node tools/ivpf-trace-check.mjs` also only checks that paths exist |
| 3 | **Independent review** | someone other than the author reads the evidence (REVIEWERS.md). A model review (ChatGPT, a Claude subagent) is **advisory input only** | not verification, not owner approval |
| 4 | **Signed verification** | `ivpf standard verify ... --by trevor --chat-approval CA-NNNN` after a CA record of your own words | a chat "yes" without a merged CA record is nothing. A chat approval is logged words, not a cryptographic signature. Never run verify without `--chat-approval` (IVPF otherwise accepts any named principal; observation O1) |
| 5 | **Owner authorization** | your decision that work may proceed (directive, CA record, gate acceptance) | does not satisfy a gate and is not an IVPF exception (IVPF has none) |
| 6 | **G14 implementation readiness** | G14 verified: G1 to G13 verified or reviewed-excluded, plan gate accepted | **Today: 0 of 23 verified, G14 NOT READY, Varath World not registered.** No broad V2 implementation before this. Separately authorised security work is outside it, by your explicit directive, not by IVPF |

## Ordered steps (all on the one computer that holds `~/.ivpf-owner/roadmaps.sqlite`)
1. Install and sanity checks (`OWNER_COMMANDS.md` section 2). Kind 1, read-only.
2. Copy `roadmap.json`, set `projects[0].root` to your local clone path, run `standard check`, compute the digest (section 3). Kind 1.
3. Decide, before approving: count for G8 (default 5), whether G4/G11 are excluded or researched, who fills `independent-reviewer`, `expires_at` (section 4). Kind 5. Any later edit changes the digest.
4. Send ChatGPT the research brief (it is public-safe text; see `RESEARCH_BRIEF_G4_G6_G11.md`) and keep its answer as **advisory** input. Kind 3 (advisory only). Claude turns accepted answers into evidence files.
5. Record words as CA records, in order: the registration decision, the Phase 1 seam record (a record of your decision, **not** an IVPF exception), then the roadmap approval for the exact digest. A session with IVPF write access logs your words verbatim; you merge; `git pull`; `python3 -m ivpf approvals check` must pass. Kind 5.
6. `python3 -m ivpf roadmap approve <copy> --chat-approval CA-NNNN`, then `roadmap status varath-world-v2` expects `in_force`. Kind 5.
7. Freeze evidence from a clean checkout of the reviewed commit (section 6 of OWNER_COMMANDS). Frozen paths are what gets hashed.
8. Record evidence per requirement with `--by claude-varath` (never `--by trevor` for requirements you will verify). Kind 2. G8 evidence is the filled log from `G8_OWNER_TEST_PACKAGE.md`.
9. Get independent review of each requirement's evidence (kind 3), then verify one requirement per CA record (kind 4), in dependency order. `standard status` shows progress.
10. When G1 to G13 are verified or reviewed-excluded, verify G14, then `roadmap gate ... --stage 3 --decision accept --chat-approval CA-NNNN`. Kind 6 is reached only now.

Excluding G4, G8 or G11 only to speed G14 is not proposed. G8 cannot be excluded while the game is playable.

## Send back to Claude
Outputs of `approvals check`, `roadmap status`, `standard status`; the digest you approved; CA ids and purposes; any error line verbatim; your step 3 decisions. No keys, no emails.

## Outstanding owner-only IVPF facts (not provable from here)
Whether you want Varath World registered at all now; who is the independent reviewer principal; where the system-of-record computer is; whether the seam (default-off, conditional, unsigned) stays that way.
