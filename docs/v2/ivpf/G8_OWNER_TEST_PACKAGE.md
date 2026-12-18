---
title: G8 owner testing package (one document - brief, consent, observer sheet, log, requirements)
type: spec
status: draft
created: 2026-12-18
updated: 2026-12-18
---
# G8 owner testing package

One practical package. Protocol and rationale: `G8_PLAYTEST_PROTOCOL.md`, `G8_PLAYTEST_PLAN.md`. **No session has been run. No result exists. Nothing here is evidence until real people have played and the rows below are filled from what happened.** Bots, simulations, smoke tests and AI agents never count.

## 1. Minimum requirements (what IVPF G8 asks, and what is only our working target)

| Item | Source | Value |
|---|---|---|
| Sessions | IVPF G8: "Owner sets the count; default 5" | **Working target: 5** (owner-accepted 2026-12-18). Fewer is allowed only if you record it as your own choice |
| People outside the team | IVPF G8 default text | Include them "once a build can go to them". Target at least 3 of 5 |
| Named build | IVPF G8 | **B0** = the current production build, pinned by commit hash and URL on the day of session 1 |
| Per-session fields | IVPF G8 | date, build, player type, what they did, where they got stuck, what they enjoyed, their words, each defect with severity |
| Exclusion | IVPF G8 | **Not available**: exclusion is allowed only while nothing is playable |
| Phones | our protocol (not IVPF) | 3 phones (at least 1 iPhone) + 2 desktop. Also first physical-device evidence; keep the device checklist results separate |

## 2. Before session 1 (owner, about 20 minutes)
1. Choose the count (default 5). Write it in the log header.
2. Pin B0: open the live game, note the deployed URL and the commit hash it was built from (ask Claude, or read it from the deployment page). Write both in the header. Do not change the build between sessions; if it must change, start a new log and say so.
3. **Mode:** participants use **Play offline** (local profile) only. No accounts, no Exchange, nothing sent to the shared backend. This holds until the Exchange containment is applied and verified (see the private security runbook). If containment has been applied and verified you may allow accounts; record which.
4. Recruit (or approve a recruiter). Adults only. Names stay out of the repo: use P1 to P5; keep the key in the private Vault.
5. Print or open the observer sheet (section 5) once per session.

## 3. Participant brief (read aloud, then stay quiet)
"This is a game in development. We are testing the game, not you. Play as you normally would. I will not help unless you ask to stop. Please say what you are thinking out loud. I take notes of what you do and say; no video. You can stop at any time without giving a reason. It takes about 35 minutes." Then give the device and the URL. Choose **Play offline**.

Consent (tick, one per participant, kept privately, not in the repo): [ ] adult [ ] understands notes are taken [ ] understands they can stop [ ] agrees their words may be quoted anonymously (P-number only).

## 4. Session script (30 min + 5 min interview)
No coaching. If they ask "what do I do?", answer "what would you try?". Allowed help: restore a broken device, stop on request.
1. Fresh character, no help: what do they try first? (5 min)
2. Reach the first gather, craft, equip loop. (10 min)
3. First combat. (5 min)
4. Open Skills and Journal panels. (3 min)
5. Change zoom / accessibility settings. (2 min)
6. Free play. (10 min)
7. Phones only, mid-session: rotate portrait/landscape; switch app or lock screen for a minute; return. Note what survived.
Interview (5 min): What did you enjoy most? What confused you? Would you play again, and why or why not? What would you tell a friend? Record answers verbatim.

## 5. Observer sheet (one per session)
Session ID ___ Participant P_ Date ___ Build (commit + URL) ___ Device/OS/browser ___ Screen size ___
Player type (RPG fan / idle fan / classic-MMO player / non-RPG / other) ___
Actions in order (time, what): ______________________________
Where stuck (time, what they said, how resolved): ______________________________
Enjoyed (their words): ______________________________
Disliked / confused (their words): ______________________________
Readability and touch-target notes (observation only): ______________________________
Frame-rate perception (their words or yours; **not** a measurement): ______________________________
Defects: one line each: ID | what happened | severity (S1 blocker, S2 major, S3 minor, S4 cosmetic) | repeatable? | DEF id once entered
Anything surprising: ______________________________

## 6. Session log (the file recorded as IVPF evidence; one row per session)
| Session | Date | Build (commit, URL) | Player type | Device | What they did | Where stuck | Enjoyed | Their words | Defects (id, severity) |
|---|---|---|---|---|---|---|---|---|---|
| (empty) | | | | | | | | | |

Rules: only entries from real sessions; quotes verbatim; the build column filled on every row; each defect also entered in `DEFECT_REGISTER.md` with a DEF id and severity. Participant names never appear.

## 7. After the sessions
1. Send Claude the observer sheets (photos or typed). Claude fills the log and defect entries **from your notes only** and flags anything it cannot read instead of guessing.
2. Freeze the log file with the other evidence and record it as G8 evidence (`IVPF_OWNER_RUNBOOK.md` step 8).
3. Verification of G8 is a separate act (step 9): someone other than the person who recorded the evidence, with a CA record. Recording the log is not verification.
