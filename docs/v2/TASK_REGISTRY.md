# Varath World V2 — Autonomous Execution Registry

**As of 2026-12-18.** The single dependency-aware task list over the full approved roadmap ([ROADMAP.md](ROADMAP.md) holds the phase text; this file holds status). No second planning system: ROADMAP phases are the parent, rows below are the executable units. Security specifics stay in the private Vault; rows here are sanitised.

**Authorization states:** `OPEN` = may be done now, no owner needed · `GATE:G14` = broad implementation, waits for IVPF plan gate G14 verified (rule C14) · `GATE:OWNER` = needs a named owner action · `GATE:SEC` = waits on the security disposition · `NEVER` = out of scope/forbidden.
**Status:** `done` · `ready` · `running` · `blocked(<id>)` · `partial` · `not started`. **Verified** means a command or human check recorded in this repo; model review is not human assurance and is not signed IVPF verification.

## Rule for the next-task selector
Pick the lowest-numbered row whose status is `ready` and whose dependencies are `done`. If the row is `GATE:*`, record the blocker in §Blockers and move on. Never bypass a gate. At session end update this file and [HANDOFF.md](HANDOFF.md).

## A. Governance and implementation readiness (OPEN unless stated)
| ID | Task | Deps | Auth | Status | Evidence / acceptance |
|---|---|---|---|---|---|
| A1 | Reconcile handoff, directives, decisions (D-001..D-056), defect register | — | OPEN | done 2026-12-18 | this file; HANDOFF §8 |
| A2 | G4 market comparables | — | OPEN | partial (5 games verified via extract; Google Play, itch.io, own-site pages blocked) | [research/G4_MARKET_RESEARCH.md](ivpf/research/G4_MARKET_RESEARCH.md) |
| A3 | G6 platform/rating/privacy rules | — | OPEN | partial (25 verified/51 rows) | research/G6_PLATFORM_RULES_RESEARCH.md |
| A4 | G11 commercial model, fees, break-even | — | OPEN | partial | research/G11_BUSINESS_MODEL_RESEARCH.md |
| A5 | G3 rights/provenance register completion | RIGHTS_AUDIT, PROVENANCE | OPEN (trademark search, owner facts → GATE:OWNER) | partial | [RIGHTS_AUDIT.md](RIGHTS_AUDIT.md) |
| A6 | G7 secret scan, dependency audit, min-hardware statement | — | OPEN | done to the limit of this machine (audit, tree + history scan, never-ship terms; hardware gap named; no CSP) | [research/G7_SECURITY_EVIDENCE_DRAFT.md](ivpf/research/G7_SECURITY_EVIDENCE_DRAFT.md) |
| A7 | G8 playtest package | — | OPEN (prep) / GATE:OWNER (humans) | prep done | [G8_OWNER_TEST_PACKAGE.md](ivpf/G8_OWNER_TEST_PACKAGE.md) |
| A8 | Requirements-to-evidence traceability refresh | A2–A7 | OPEN | partial | [ivpf/TRACEABILITY.md](ivpf/TRACEABILITY.md) |
| A9 | IVPF registration, evidence recording, approvals, G14 | A2–A8 + signed principal | GATE:OWNER | blocked(owner) | [ivpf/IVPF_OWNER_RUNBOOK.md](ivpf/IVPF_OWNER_RUNBOOK.md); 0/23 verified |
| A10 | Consolidated owner-action package (private) | A2–A8 | OPEN | ready | Vault private/ |

## B. Security (private detail in Vault; frozen candidate not published)
| ID | Task | Deps | Auth | Status |
|---|---|---|---|---|
| B1 | Independent review of frozen candidate | — | OPEN | partial: 2 model reviews done; external reviewer's review pending (owner relays) |
| B2 | Correct genuine blocking findings only; review exact new revision | B1 | OPEN | blocked(B1) |
| B3 | Apply the owner-authorised temporary production restrictions (private runbook) | B1, backups | GATE:OWNER + GATE:SEC | prepared, tested on stand-in only |
| B4 | Merge candidate to game branch/main | B1, private repo, protected previews | GATE:OWNER | blocked |
| B5 | DEF-34 / DEF-36 before affected online features return; DEF-35 after reproduction | B4 | GATE:G14 | not started |
| B6 | Deployment arrangement (private repo → existing host) | B4 | GATE:OWNER | prepared |

## C. V2 roadmap build (all GATE:G14 unless stated; ordering by dependency)
| ID | Work package | Phase | Deps | Defects / requirements |
|---|---|---|---|---|
| C1 | Reliability, save integrity (SD-1..SD-7 in ROADMAP Phase 2), DEF-30/31 session and save policy; build-tool upgrade patch (vite 6.4.6 + `server.host`, prepared in the Vault) | 2 | G14 | R3,R5,R10,R11 |
| C2 | Zoom/interface scale/a11y foundations (DEF-13/14/25/26) | 2–3 | C1 | accessibility audit |
| C3 | Vertical slice: Ironvale + Knuckle Hills, `hill_wolf`, `apprentice_mark_blade`, R3 production port (DEF-01..08,11,12) | 4 | C1,C2 | slice acceptance; M-A phone pass (GATE:OWNER) |
| C4 | Combat: ammo (DEF-19), gather-tool swap (DEF-20), weapon identity (DEF-33), boss armour/telegraphs (DEF-24), humanoid kit (DEF-28) | 5 | C3 | sim: no dominant loadout |
| C5 | Progression ladders: wield wall/hearthite chain, voidstone+smelt gate together (DEF-22/23/32), crafting interdependency, economy sim | 5 | C4 | no unbounded faucet |
| C6 | Animation architecture and sync (DEF-27) | 5 | C3 | animation specs |
| C7 | World, factions, quests, dungeons, bosses, NPC routines | 6 | C5 | R13,R15; every quest completes in a deterministic run |
| C8 | Living world: weather, day/night, lighting, wildlife, audio | 6 | C3,C6 | DEF-09/10 devices |
| C9 | Endgame: diaries, housing, mastery, cosmetics (no manipulative mechanics) | 7 | C7 | save-shape approvals |
| C10 | Auth/entry/onboarding/offline/cloud-save UX | 2–4 | C1, B4 | [AUTH_ARCHITECTURE.md](AUTH_ARCHITECTURE.md) |
| C11 | Full-game test, balance, perf, security regression, release candidate | 8 | C1–C10 | traceability complete |
| C12 | Controlled release, rollback drill, monetisation proposal | 9 | C11 | GATE:OWNER (production, any monetisation) |

## D. Work that is OPEN now (no owner, no gate) — selector order
1. A2–A4 done to the limit of the sandbox; remaining gaps in [EXTERNAL_RESEARCH_PACKAGE.md](ivpf/research/EXTERNAL_RESEARCH_PACKAGE.md) (owner relays to a browsing reviewer).
2. A6 done except hardware floor (needs devices). Build-tool upgrades (vite major, postcss/nanoid) wait for C1 or owner authorisation.
3. A5 draft: rights/provenance gaps list and the single trademark-search request.
4. Non-code design evidence: economy/progression simulations already in `tools/` and `design-bible/` may be extended (read-only against game code; no game-code changes).
5. A10 consolidated owner package.

## Blockers (owner or time)
- Signed IVPF principal, `independent-reviewer` role, system-of-record facts → A9 → G14.
- Human playtest (five sessions) and physical devices → G8, DEF-09.
- Supabase plan/backups, Vercel plan/scope, repo privatisation, containment authorization → B3/B4/B6.
- External reviewer's response on the frozen candidate → B1.
- Network allowlist blocks several primary sources (see research files) → one external research package.

## Not done / not claimed
No V2 content beyond the current build exists; no V2 feature in this registry is implemented. Nothing here is IVPF-verified.
