---
title: Owner commands and inputs - register, configure, digest, approve, record, verify
type: spec
status: draft
created: 2026-12-18
updated: 2026-12-18
---
# Owner commands and inputs (Varath World V2 on IVPF)

**Derived on 2026-12-18 from `python3 -m ivpf ... --help` output and from the IVPF source, and exercised end to end in a scratch copy of IVPF with a fake home directory and test approval records (all discarded; the real IVPF checkout and the real store were not written).** Nothing below has been run against your real store. Shapes of output are quoted from the scratch run. Repo-local state: the roadmap is **not approved**, no CA record for Varath World exists, nothing is verified.

IVPF is `trevorvail3/IVPF` (checked at `06e3f9b`, `ivpf 0.1.1`). In every command, `ivpf` means either the installed script (`python3 -m pip install -e <IVPF checkout>`, entry point `ivpf = ivpf.cli:main` in `pyproject.toml`) or `python3 -m ivpf` run from the IVPF checkout. The examples use `python3 -m ivpf`, the form that was run. `--json` goes before the subcommand.

## 0. Which machine, and why it matters

- The roadmap store is `~/.ivpf-owner/roadmaps.sqlite`: **per user, per computer** (`IVPF:ivpf/roadmap.py: store_path`; `IVPF:NEXT_TASK.md`). Roadmaps, verifications and gate decisions made on one computer are invisible to another and to cloud sessions. **Choose one computer as the system of record and run sections 3 to 9 only there.**
- Evidence is recorded as `{absolute path, sha256}`. Those paths must exist, unchanged, on that computer when a requirement is verified.
- The approvals log is `approvals/chat-approvals.json` **in the IVPF checkout that machine runs**. A record counts there once merged (`IVPF:docs/governance/owner-approval.md`). Cloud sessions that can write to IVPF create records on a branch; you merge; then `git pull` on the store computer.

## 1. Sequence at a glance

| # | Step | Who / where | Writes |
|---|---|---|---|
| 1 | Install IVPF, check it runs | owner, store computer | nothing |
| 2 | Set the project root in a copy of `roadmap.json`, check, compute digest | owner, store computer | a file you own |
| 3 | Decide what is in the roadmap before approving (G4, G8, G11, reviewer, limits) | owner | none |
| 4 | Governance approvals (registration, Phase 1 exception) logged as CA records | owner words, IVPF-writing session, you merge | IVPF repo (PR) |
| 5 | Roadmap approval CA record for the exact digest, then `roadmap approve` | owner words + store computer | approvals log; store |
| 6 | Freeze evidence, record it | store computer | store |
| 7 | Verify, one CA per requirement | owner (or separate principal) | store |
| 8 | G14, then the stage 3 gate | owner | store |
| 9 | What to send back to Claude | owner | none |

## 2. Install and sanity checks (read-only)

```
git clone <your IVPF repository URL> ~/ivpf          # or git pull if it exists
cd ~/ivpf
python3 -m ivpf --version                              # expect: ivpf 0.1.1 (or later)
python3 -m ivpf standard tracks                        # expect three tracks; ivpf-game 23 requirements, gate G14
python3 -m ivpf approvals check                        # expect: chat approval log ok: N approval(s) by trevor   (exit 0)
```
Failure modes: `python3` older than 3.9 (use a newer one); `approvals check` exit non-zero means the log is invalid: do not use it, fix the record first (`python3 -m ivpf approvals show CA-NNNN`).

## 3. Project-root configuration and digest

IVPF has **no command that sets a project root**; the root is a field in the roadmap (`projects[0].root`) and is part of what is signed. Changing it changes the digest.

```
cp <path-to-repo>/docs/v2/ivpf/roadmap.json ~/varath-roadmap-r1.json
python3 - <<'EOF'
import json, os
p = os.path.expanduser("~/varath-roadmap-r1.json")
d = json.load(open(p))
d["projects"][0]["root"] = "<ABSOLUTE PATH OF THE Varath-World CLONE ON THIS COMPUTER>"
json.dump(d, open(p, "w"), indent=2, ensure_ascii=False); open(p, "a").write("\n")
EOF
cd ~/ivpf
python3 -m ivpf --json standard check ~/varath-roadmap-r1.json
```
Expected: `{"compliant": true, ... "problems": [], "schema": 2, "standard": {"id": "ivpf-game", "version": 1}}`, exit 0. Failure: exit 3 with `problems` (for example a root that is not an absolute local path, a requirement removed, a non-zero `money`).

Digest (no CLI command exists for it; this is the function IVPF itself uses):
```
cd ~/ivpf && python3 -c "import json,sys; sys.path.insert(0,'.'); from ivpf import roadmap; print(roadmap.digest(json.load(open('$HOME/varath-roadmap-r1.json'))))"
```
Expected: 64 hex characters. **Reference values (for the file as delivered in this repository, with its placeholder root `/home/user/Varath-World`): `ed948116196b881d82afbef74cbe0590811a4acd5d3d53b1bc7dbbe1b5898cf0`** (earlier revision-1 draft before the workstream items X4 to X7 were added: `072260a0...db07c8`, superseded and never approved). Your digest will differ after you change the root, and again after any other edit; that is expected. Re-run it before every approval request.

## 4. Decide before approving (a change after approval needs a new revision)

Edit `~/varath-roadmap-r1.json` and recompute the digest if you change any of: G4/G8/G11 handling (`docs/v2/ivpf/GATES_G4_G6_G8_G11.md`: the draft recommends no exclusions); the `independent-reviewer` principal and who fills it (`docs/v2/ivpf/REVIEWERS.md`); gates; limits; `expires_at` (within 366 days of signing). An exclusion is `"standard": {"exclusions": [{"id": "G11", "why": "<reason>", "reviewed_by": "<a principal id>"}]}`; only `justify` requirements (G4, G8, G11, G17, G18, G20, G22) can be excluded and `ivpf standard check` rejects anything else. There is **no `ivpf standard exclude` command** (tried: argparse refuses it).

## 5. Governance and roadmap approvals (CA records)

You write the words; a session with IVPF write access logs them verbatim. The record shapes are in `docs/v2/ivpf/EXCEPTION_PHASE1.md` section 5. Rules enforced by `ivpf approvals check`: ids run in order (next free id at `06e3f9b` was CA-0010; check `approvals/chat-approvals.json`); `said[].text` is your own words; one reference per quote (a `https://claude.ai/code/session_...` link or a Duet `message_id`); `at` never earlier than the words; logged within 14 days; each record works once.

Records to request, each as its own message of yours (one message may back several records):

| Purpose | Subject (exact keys) | What your message should say |
|---|---|---|
| `governance` | `{"decision": "VARATH-PHASE1-SEAM-EXCEPTION-2026-12-18"}` | Your words authorising the one-time exception. **It is a record of your decision, not an IVPF exception; no IVPF rule reads it** |
| `governance` | `{"decision": "VARATH-IVPF-REGISTRATION-GAME-V1"}` | Registration under `ivpf-game` v1 |
| `roadmap.approve` | `{"id": "varath-world-v2", "revision": 1, "hash": "<your digest>"}` | Approve roadmap varath-world-v2, revision 1, digest `<64 hex you computed>` |
| `standard.verify` (one per requirement) | `{"roadmap": "varath-world-v2", "requirement": "G1", "hash": "<digest>"}` | Verify G1 of that roadmap |
| `gate.decide` | `{"id": ..., "revision": 1, "hash": ..., "stage": 3, "decision": "accept"}` | Accept the stage 3 gate |

**Recording the chat approvals as CA records without implying a signature.** A chat approval is your logged words, not a cryptographic signature (`IVPF:docs/governance/owner-approval.md`, assurance note: anyone who can push to the IVPF repo can write a record). So: quote only your own typed message; set `recorded_by` to the session, `approver` to `trevor`; state in `what` that times are when the session logged the words; do not set any time earlier than the log time; never write "signed" in `what`. A conversational "yes" in a chat is **not** an IVPF approval until such a record exists and `approvals check` passes. For the Phase 1 exception the words must also be the ones in the chat on 2026-12-18; a new message today approving an old date would be backdating.

Check after merging: `python3 -m ivpf approvals check` (exit 0) and `python3 -m ivpf approvals show CA-NNNN`.

## 6. Approve the roadmap and record state

```
python3 -m ivpf roadmap approve ~/varath-roadmap-r1.json --chat-approval CA-NNNN
python3 -m ivpf roadmap status varath-world-v2
```
Expected: `roadmap approved (<first 16 hex of digest>)`, then `roadmap varath-world-v2: in_force`. Failure modes seen: `what the owner signed is not this roadmap as it now reads` (the file differs from the digest in the CA record: recompute, request a new record); `chat approval CA-NNNN has already been used`; `there is no chat approval CA-NNNN in the log` (not merged or not pulled); `no roadmap store on this computer` before first approval (normal; `roadmap status` does not create one).

Evidence freezing. Evidence files must not change after recording. From a clean checkout of the exact commit under review:
```
git -C <repo> archive --format=tar --prefix=vw-evidence-<short-hash>/ <commit> docs/v2 tools sims server README.md REUSE.md package.json | tar -x -C ~/vw-frozen
```
Then record using the **frozen** absolute paths:
```
python3 -m ivpf standard record varath-world-v2 G1 --kind evidence --by claude-varath \
  --text "<what this shows, commit, date>" --evidence ~/vw-frozen/vw-evidence-<short-hash>/docs/v2/00-baseline-audit.md
```
Expected: `G1 #<n> evidence recorded; state evidence-submitted`. Failures: `evidence ... is not a file`; `an evidence entry names at least one file`; `roadmap ...: ... not in force`. `--evidence` can repeat. `--by` is free text (not checked against principals); use `claude-varath` for the agent's evidence so that you remain free to verify. **If you record evidence yourself (`--by trevor`) you can no longer verify that requirement** (`ivpf: G1: trevor authored evidence for it and cannot verify it`). Entries other than `evidence` (`note`, `deferral`, `issue` ...) with no `--evidence` never count toward verification (`ivpf standard record ... --kind note --text ...`).

## 7. Verify, relay, gates

```
python3 -m ivpf standard verify varath-world-v2 G13 --by trevor --chat-approval CA-NNNN     # one CA, one requirement, once
python3 -m ivpf standard status varath-world-v2
```
Expected: `G13 verified by trevor`; status shows `gate G14: not verified` until G1 to G13 are verified or excluded, then G14 may be verified. Failures seen: `... authored evidence for it and cannot verify it`; `no evidence is recorded`; `evidence <path> has changed or gone`; `G14 is verified only after everything it depends on is verified or excluded; waiting: ...`; `not a principal of roadmap`. **Without `--chat-approval` IVPF accepts any named principal: always pass it.** Tiers and who may do what: `docs/v2/ivpf/REVIEWERS.md`.

```
python3 -m ivpf roadmap gate varath-world-v2 --stage 3 --decision accept --chat-approval CA-NNNN
```
Expected: `gate recorded: stage 3 accept`. Outside reviewer verdicts (only after `independent-reviewer` is a roadmap reviewer principal; it opens nothing):
```
python3 -m ivpf roadmap relay varath-world-v2 --reviewer independent-reviewer --verdict accept-with-conditions \
  --roadmap-hash <digest> --commit <40-hex commit reviewed> --text-sha256 <sha256 of the verdict file> \
  --source "<where it came from>" --relayed-by "<who>"
```
Expected: `external review recorded (relayed, unauthenticated evidence; not the owner's approval)`. `roadmap release` exists but is only for stage 6; do not run it now.

## 8. Optional: initialise the project in the repository (writes files; not needed to approve or verify)

```
cd <Varath-World clone> && python3 -m ivpf init . --kind game --mode improve
```
Expected (scratch run): `initialized ... (8 created, 0 kept); next: write ivpf/requirements.md and tasks.json, then \`ivpf plan\``; it creates `.gitignore`, `.ivpf/`, `AGENTS.md`, `ivpf/` with a manifest binding `{"kind":"game","mode":"improve","standard":{"id":"ivpf-game","version":1}}`. In this repository (public) review every created file before committing; add `.ivpf/` to `.gitignore` if it is not already there.

## 9. What to send back to Claude

Paste (no keys, no emails): (1) output of `python3 -m ivpf approvals check` and `python3 -m ivpf roadmap status varath-world-v2`; (2) the digest you approved and the root path you set (paths are not secret, but omit your user name if you prefer); (3) the CA ids and which purpose each backs; (4) `python3 -m ivpf standard status varath-world-v2` output; (5) any error line verbatim; (6) your decisions from section 4. Claude then updates `docs/v2/DECISIONS.md` with the CA ids and the log times, not earlier.

## 10. Commands verified against the CLI, and what was not

**Verified (their `--help` was run, or they were run read-only or in the scratch copy):** `ivpf --help`, `--version`, `--json`; `init` (help + scratch run); `standard tracks`, `standard show --track game`, `standard check` (help + real file, exit 0, plus a negative case `{}` exit nonzero), `standard record` (help + scratch run), `standard verify` (help + scratch run, incl. reuse, author and changed-file refusals), `standard status` (help + scratch run); `roadmap approve`, `roadmap status`, `roadmap gate`, `roadmap relay` (help + scratch run; `status` also against the real store location: reports no store); `approvals check`, `approvals show` (help + run on the real log, read-only). **Digest** via the Python function (ran; no CLI command exists).

**Not verified / not run:** `roadmap release`, `roadmap derive`, `check`, `review`, `usage`, `resume`, `suspend`, `revoke`, `plan`, `claim`, `run` and the other milestone commands (not needed for registration; `roadmap` subcommand list from `--help` only); the installed `ivpf` console script (entry point read from `pyproject.toml`, not installed); the passkey path `--assertion` (legacy per D-087); Windows behaviour; behaviour with your real store, keys or PR flow; the merge-and-pull step for approvals (process, not command). Nonexistent: `ivpf standard exclude`, any digest or set-root command.
