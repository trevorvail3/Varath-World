---
title: Varath World V2 on the IVPF game track - registration package
type: index
status: draft
created: 2026-12-18
updated: 2026-12-18
---
# Varath World V2 on IVPF (game track v1, G1 to G23, plan gate G14)

**State as of 2026-12-18: PREPARED, NOT REGISTERED, NOTHING VERIFIED.** A schema 2 roadmap exists and passes `ivpf standard check`. It is not approved, not in force, and no requirement has any IVPF record. **No IVPF compliance is claimed.** Governance documents in this repository (including this folder) do not make the game compliant; only verified requirement records, made by a signed principal who authored none of the evidence, do.

Authoritative source: `trevorvail3/IVPF` main `06e3f9b` (read-only; cloned 2026-12-18). Nothing was written to it. The framework's own text is the standard; this folder maps onto it and adds no competing framework.

| File | Purpose |
|---|---|
| `docs/v2/ivpf/roadmap.json` | The schema 2 roadmap `varath-world-v2` revision 1 (draft; see section 2 before approving) |
| `docs/v2/ivpf/TRACEABILITY.md` | G1 to G23 and owner-directive sections 1 to 23, each traced to requirement text, evidence in this repo, status, dependencies, gate and what is outstanding |
| `docs/v2/ivpf/EXCEPTION_PHASE1.md` | The one-time Phase 1 exception: what IVPF does and does not permit, the conflict, the recommended resolution, ready-to-record approval text |
| `docs/v2/ivpf/G14_READINESS.md` | Honest G14 readiness assessment and the review package contents |
| `tools/ivpf-trace-check.mjs` | Checks every path cited in TRACEABILITY.md exists; has a negative control |

## 1. How the roadmap was produced and checked

Produced in a **scratch copy** of IVPF (not the repository) by loading the real `ivpf-game` v1 track through IVPF's own `standard.load` and copying each of the 23 requirements' id, title (as `text`) and acceptance text **verbatim**, so no requirement is weakened or reworded. Then checked with IVPF's own command:

```
python3 -m ivpf --json standard check docs/v2/ivpf/roadmap.json
{"compliant": true, "file": ".../roadmap.json", "id": "varath-world-v2", "problems": [], "schema": 2, "standard": {"id": "ivpf-game", "version": 1}}     exit 0
```

Negative controls run the same way (all exit 3, as expected): G5 removed ("neither a requirement of the roadmap nor a reviewed exclusion"); G1 excluded ("applies always and cannot be excluded"); non-zero money limit ("a roadmap carries no spending"); standard version 2 ("there is no version 2").

**What `standard check` proves:** the roadmap carries the whole track, correctly. **What it does not prove:** that anything in the game satisfies any requirement. Compliance of the document is not compliance of the game.

Digest (`roadmap.digest`, sha256 of the canonical JSON; independent of whitespace): `072260a0e1c3670c142c51a0dc1eef55eb6963337d58c1e02d34ddb995db07c8`. **This digest is only for the file as delivered, with its placeholder project root. Changing any field, including the root (section 2), changes it.** Recompute before asking for approval:

```
cd <IVPF checkout> && python3 -c "import json,sys; sys.path.insert(0,'.'); from ivpf import roadmap; print(roadmap.digest(json.load(open('<path>/roadmap.json'))))"
```

## 2. Design choices in the draft roadmap (each is the owner's to change before approval; any change is a new digest)

- **All 23 G requirements are present; no exclusion is recorded.** An exclusion needs a reason reviewed by a roadmap principal and I will not invent one. G4, G8 and G11 gate G14 and are `justify`: the owner decides before approval whether to exclude (revision 1) or later (a new revision 2 superseding this digest). G8 cannot honestly be excluded while the game is playable (`IVPF_RECONCILIATION.md`). G14 can only be verified when G1 to G13 are each verified or excluded; a deferral does not unblock it.
- **Three extra requirements** with ids outside the track (rule: a roadmap may add its own): `X1` progression architecture package (stage 3), `X2` vertical slice specification and conversion sequencing (stage 3), `X3` Conversion Phase 1 seam disposition (stage 5, record-only before G14; see EXCEPTION_PHASE1.md). They feed G9, G10, G12 and G14; they do not replace them.
- **Narrow actions:** `research analyze plan document test review`. No `implement`, `delegate` or `remediate`, so no engine-run milestone can write code under this revision. Writable area: `docs/v2/**` only. Adding build authority needs a new, higher revision after G14.
- **Principals:** `trevor` (lead, reviewer), `claude-varath` (planner, implementer, tester: the authoring agent), `independent-reviewer` (reviewer: a **label for a separated reviewer the owner has not designated yet**; COREFALL designated one in CA-0008). Until designated, nothing is recorded or verified under that id.
- **Gates:** `{stage 3, accept}` holds all build, verify and launch milestones until the owner records the plan acceptance for this exact digest; `{stage 6, release}` is the release boundary. Both are owner decisions (`gate.decide`) recorded as chat approvals.
- **Limits** (milestones 6, tasks 60, runs 200, 1800 s each, 90000 s total, 2000 MB, 3 attempts per requirement, 20 runs per day), `money 0`, `external []`, expiry `2027-06-30T00:00:00Z` are my proposals consistent with IVPF's own 3-attempt rule and zero-spend rule. The owner may change them.
- **`projects[0].root` is `/home/user/Varath-World`, a placeholder for the machine that runs IVPF.** The schema requires a full local path and checks it (`C1`). On the owner's computer it must be that computer's real path, then the digest is recomputed.
- **No mutable status is in the roadmap** on purpose (a signed document cannot track changing state). Live state is `ivpf standard status varath-world-v2` and TRACEABILITY.md.
- **Evidence paths must be frozen.** IVPF records evidence as `{absolute path, sha256}` and refuses to verify if any file later differs (`standard.verify`). The living documents here (ROADMAP, DECISIONS, README) change often. Record evidence from an exported, tagged snapshot or worktree of the commit under review, not from the moving working tree, or every later doc edit breaks verification.

## 3. What an agent session can do (done or doable here)

- Prepare and check the roadmap, mapping, readiness assessment and exception text (done in this folder).
- Record evidence entries once a roadmap is in force: `ivpf standard record varath-world-v2 <Gn|Xn> --kind evidence --text "..." --by claude-varath --evidence <absolute path>` (the store is on the computer where it runs; evidence must be a file there).
- Run `python3 -m ivpf standard status varath-world-v2` to report state; run `node tools/ivpf-trace-check.mjs`.
- Never: sign, verify as the owner, mark a requirement verified on its own say-so, edit the IVPF repository, spend, publish, contact anyone.

## 4. Owner-only steps (precise, in order)

IVPF rules: verification, approval, signing, spending, publishing and contacting stay with the Owner (`IVPF:docs/tracks/README.md`). The roadmap store `~/.ivpf-owner/roadmaps.sqlite` is **per user per computer** (`IVPF:ivpf/roadmap.py: store_path`, `ownerkey.profile_dir`); records made on one computer are invisible to another (`IVPF:NEXT_TASK.md`, Open). Decide which computer is the system of record and do the following there.

1. **Put IVPF on that computer** (clone `trevorvail3/IVPF`, python 3.9 or later, standard library only; `python3 -m pip install -e <path>` or run `python3 -m ivpf` from the checkout). Its `approvals/chat-approvals.json` is the log IVPF reads; it must contain your approvals.
2. **Set the project root.** Copy `docs/v2/ivpf/roadmap.json`, edit `projects[0].root` to that computer's absolute path of this repository, keep everything else, run `ivpf standard check` (must exit 0), recompute the digest (command above).
3. **Decide before approving** (changes require editing and a new digest): the G4, G8 and G11 exclusions or work; whether to keep the `independent-reviewer` principal and who fills it; the gates; the limits; the expiry (must be within 366 days of signing).
4. **Initialise the project** (optional until engine-run work exists; it writes files): from this repository `ivpf init . --kind game --mode improve` creates `ivpf/manifest.json`, `tasks.json`, `milestones.json`, `requirements.md`, `retro.md`, `policy.json`, `AGENTS.md` (kept if present) and `.ivpf/`. It does **not** add `.ivpf/` to an existing `.gitignore`; add it yourself. I ran it only in a scratch directory: it binds `{"kind":"game","mode":"improve","standard":{"id":"ivpf-game","version":1}}`.
5. **Approve the registration track choice** (governance record, like CA-0009) and **the Phase 1 exception** (EXCEPTION_PHASE1.md section 5): type your approval in your Claude session; a session with IVPF write access logs the record on an IVPF branch, runs `python3 -m ivpf approvals check`, opens the PR; you merge. Words must be yours, verbatim; not a summary, not a tapped chip.
6. **Approve the roadmap for its exact digest.** Tell the session, in your own words, to approve roadmap `varath-world-v2`, revision 1, digest `<the 64 hex characters you recomputed>`. It is logged as purpose `roadmap.approve` with subject `{id, revision, hash}` (a record works once, within 14 days of your words), merged, then on the store computer: `python3 -m ivpf roadmap approve <roadmap.json> --chat-approval CA-NNNN`. Check: `python3 -m ivpf roadmap status varath-world-v2` must say `in_force`.
7. **Only after that**, requirement work can be recorded and verified: for each requirement a signed principal who authored no evidence runs `ivpf standard verify varath-world-v2 <Gn> --by trevor --chat-approval CA-NNNN` (one approval, one requirement, once; without `--chat-approval` IVPF accepts any named principal, so always use it). Verification is yours or the designated independent reviewer's, never the authoring agent's.
8. **G14, then the stage 3 gate:** after G14 is verified, a separate `gate.decide` approval for `{id, revision, hash, stage 3, accept}`, recorded with `ivpf roadmap gate varath-world-v2 --stage 3 --decision accept --chat-approval CA-NNNN`. Independent reviewer verdicts are kept with `ivpf roadmap relay` (unauthenticated evidence; it opens nothing).
9. **Things nobody else can do:** physical-device acceptance (deferred by you to the slice milestone; required before the relevant production rollout; G19 and G8), Supabase dashboard facts (plan, backups, recovery), the trademark search and ownership answers for G3, any spend, any publication, any repository-visibility decision.

## 5. Conflicts found while registering (detail in the named files)

1. IVPF has no plan-gate exception or waiver mechanism (EXCEPTION_PHASE1.md).
2. Roadmap roots are per-computer absolute paths, so the approved digest binds to one machine's layout.
3. Evidence must stay byte-identical after recording; this repository's living documents do not (section 2).
4. `GOVERNANCE.md` section 3's 21-requirement list is superseded for compliance by G1 to G23, and `docs/v2/README.md` still describes governance as "pending owner ratification" although D-004 ratified it (G2 gap, TRACEABILITY.md).
5. A deferral does not unblock G14; only verification or a reviewed exclusion of a `justify` requirement does.
6. The roadmap store, signing and verification live on the owner's computer; this cloud session could not read TITANOR's `docs/ivpf` (no access to that repository) so the structure follows `IVPF:docs/tracks/checks.md`, the tests' roadmap fixtures and the approval log's COREFALL and Vellum records.
