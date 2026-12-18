---
title: Observations about IVPF behaviour, for separate review (not a change request applied here)
type: note
status: draft
created: 2026-12-18
updated: 2026-12-18
---
# IVPF observations for separate review

Varath development does **not** modify IVPF (owner instruction 2026-12-18). This note records behaviour seen while preparing the registration package so the IVPF owner can review it separately.

**O1 — `standard verify` without `--chat-approval` accepts any named principal.** Observed by the IVPF-alignment worker in a scratch copy: when a requirement is verified and no chat-approval reference is passed, IVPF accepted the named principal without checking that a signed or chat-approved owner decision exists. Evidence class: *worker-reported, reproduced in a scratch copy, not yet independently re-run by me*; see "Independent re-run" below. Why it matters: verification is the only thing that moves G14; if a name alone suffices, the "signed principal who is not the author" safeguard depends on operator discipline. **Varath mitigation (no IVPF change):** `OWNER_COMMANDS.md` always passes `--chat-approval`; ChatGPT and other reviewers are never principals; no verification is recorded by Claude.

**O2 — No exception mechanism.** Known and documented (`EXCEPTION_PHASE1.md`): work done under an owner instruction before registration cannot be represented as an IVPF exception; it can only be recorded as a dated note.

**O3 — Project root and digest.** There is no CLI command to set the project root or print a roadmap digest; the root is a field in the roadmap file and the digest comes from a Python function. Usability gap, not a safety defect.

**Independent re-run.** I read the code path myself (read-only, IVPF commit 06e3f9b): `ivpf/cli.py` passes `approval=chatapproval.proof(...) if args.chat_approval else None` into `standard.verify`, and `ivpf/standard.py` (`verify`, ~L536-594) applies the owner-approval checks only `if approval is not None`. That confirms the optional-approval path **by code reading**; I did not execute a verify run myself. Whether the remaining checks (principal membership, evidence not authored by the verifier) are sufficient is for the IVPF owner to judge.
