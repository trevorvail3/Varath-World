---
title: G8 playtest protocol (one protocol, existing build)
type: spec
status: draft
created: 2026-12-18
updated: 2026-12-18
---
# G8 human playtest protocol

Requirement text and analysis: `G8_PLAYTEST_PLAN.md`. This is the single practical protocol. **No session has been run; no result exists; nothing here is evidence until sessions are logged.**

**Build B0:** the current production build of Varath World, pinned by commit hash and deployed URL at the time of the first session (record both). Local-profile ("Play offline") mode only until the Exchange containment is applied and verified; no accounts are created, so no production backend is touched.

**Count (the Owner sets it; IVPF default 5):** recommended 5 = 3 on phones (at least 1 iPhone) + 2 on desktop, at least 3 outside the team. If the Owner records a smaller count, the log states it as the Owner's choice.

**Participants:** people who play RPGs or idle/progression games; 1–2 who know classic skill-based MMORPGs; at least 1 non-RPG player. Names stay out of the repo (P1..P5; key in the private Vault). Adults only. Consent: told the session is recorded as notes, can stop any time.

**Duration:** 30 min per session (20 min guided first-hour loop + 10 min free play) + 5 min interview.

**Scenarios (no coaching):** (1) fresh character, no help: what do they try first; (2) reach the first gather → craft → equip loop; (3) first combat; (4) open and use the Skills and Journal panels; (5) change zoom/accessibility settings; (6) free play; (7) phones: portrait/landscape, a phone call/app switch mid-session, then return.

**Observer records per session:** date; build commit; device/browser; player type; actions in order with timestamps; where stuck (time, what they said); what they enjoyed; their words verbatim; defects each with severity (S1 blocker–S4 cosmetic) and a DEF id in `DEFECT_REGISTER.md`; subjective readability and touch-target notes; frame-rate perception (not a measurement).

**Evidence for IVPF:** the session log table (one row per session) + defect entries + the build hash, frozen as files and recorded as G8 evidence (see `OWNER_COMMANDS.md`).

**Acceptance (as G8 states it):** the Owner-set number of sessions logged on the named build with all fields above; defects entered with severity. Nothing about enjoyment thresholds is required by IVPF, so none is invented here.

**Minimising owner effort:** the owner recruits (or approves recruiters) and runs or delegates the sessions; Claude prepares the log template and enters defects from the owner's notes; ChatGPT can review the protocol (advisory). Phones double as first physical-device evidence — record device facts in the same log but keep `PHYSICAL_DEVICE_CHECKLIST.md` results separate.

**Not allowed:** bots, simulations, AI agents or smoke tests counted as sessions; invented quotes; anonymising away the build hash.
