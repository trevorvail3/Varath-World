---
title: G8 playtest requirement - what it requires and how the existing game can satisfy it
type: note
status: draft
created: 2026-12-18
updated: 2026-12-18
---
# G8: what it requires and the non-circular path

**Text (IVPF game track v1, G8, research phase, stage 2, applicability `justify`, depends on G1):** a log of recorded play sessions on a **named build** (Owner sets the count; default 5, including people outside the team once a build can go to them) with date, build, player type, what they did, where they got stuck, what they enjoyed, their words; each defect entered in the backlog with severity. *May be excluded, with the reason recorded, while nothing is playable.*

**Findings.**
1. G8 sits in the research stage, which IVPF never gates. Baseline, research and plan work are never blocked by C14.
2. The requirement says nothing about V2. It asks for sessions on **a named build**. The existing production build (a pinned commit of the current game, which is playable) qualifies. No V2 implementation is needed, so there is no circular dependency with G14.
3. Exclusion is unavailable: the game is playable, and the exclusion clause is conditioned on "while nothing is playable".
4. Only real human sessions count. Bots, simulations, AI agents and the existing smoke tests do not (the repo's first-hour assessment says so itself). Claude and ChatGPT cannot play-test for G8.
5. The Owner sets the count. IVPF's default is 5; "including people outside the team once a build can go to them". A smaller count (for example 3, with at least one person outside the team, on a phone) is permissible only if the Owner records that choice; that is a decision for the Owner, not an assumption made here.
6. The sessions double as the first real physical-device evidence (`PHYSICAL_DEVICE_CHECKLIST.md`) if run on phones. Do not fold the two requirements together silently: record device facts in the same log but keep the checklist separate.

**Satisfying path (no new implementation).** (a) Owner chooses the count. (b) Pin the current production commit and deployed URL as "build B0". (c) Run sessions with the protocol in `GATES_G4_G6_G8_G11.md` section 3.2. (d) Enter defects in `DEFECT_REGISTER.md`. (e) Record the log as evidence for G8 against B0. Sessions on B0 also provide the pre-V2 baseline the vertical slice will be compared with.

**Risk to flag.** Before the Exchange containment is applied, playtest participants would use the live shared backend. Run B0 sessions in offline/local-profile mode, or after containment, so participants do not create accounts against an unprotected economy. The offline door sends nothing, which fits first-hour testing.

**Status:** 0 sessions exist. G8 is not satisfied and not excludable. Owner action: decide count and recruit players.
