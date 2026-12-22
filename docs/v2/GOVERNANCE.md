# Varath World V2 — Governance

> **2026-12-22 notice (D-062):** the owner withdrew this project from mandatory IVPF governance. Anything below that makes IVPF registration, G14 or signed verification a precondition for building is **superseded**; the engineering, security, save-compatibility, zero-spend and no-production-change rules remain. The project is not IVPF-verified.
> **2026-12-18 notice:** the authoritative IVPF originals were located (`trevorvail3/IVPF`; game track G1–G23, gate G14). This document is an **interim local reference**, not a substitute for IVPF. §3's 21-point list is a working checklist superseded by G1–G23. See [IVPF_RECONCILIATION.md](IVPF_RECONCILIATION.md). No IVPF compliance is claimed.

**Status: RATIFIED by Trevor on 2026-12-14, with the waivers in §2a.** Originally drafted by Claude the same day because no prior governance documents could be found (searched: this repo and its branches, `The-Vault`, and `Varath-World` history; not found: IVPF docs, World Bible, Ivy Foundations, the "21-requirement roadmap standard"). These are **not** the original IVPF documents and must not be cited as such. If the originals surface, they supersede this file and §3 must be re-mapped to them.

## 1. Principles (from the V2 directive)

1. Preserve identity: 2D top-down tile RPG, mobile-first browser, TypeScript + Vite, offline-capable, shared IronVail sign-in.
2. Preserve the three rules: **pure deterministic core** (injected `now`/`rng`), **intents in / events out**, **content is data**. `CoreBridge` stays unless evidence forces a scoped change.
3. Improve existing systems before adding new ones. No engine or framework migration. No new dependencies without a stated need.
4. No new cost: no paid APIs, services or assets. No monetisation implemented without approval.
5. Existing saves keep loading. Item ids are never renamed or removed; a retired item becomes obsolete-but-present.
6. Do not merge Varath World with Varath Idle, `varathrpg`, or the `rpg/` prototype. Do not touch IronVail Command.
7. Never report an unexecuted check as passing. Never equate "compiles" or "sim passes" with "fun".

## 2. Approval gates

**Needs Trevor's explicit approval before it happens:**

- Canon changes that affect other Varath games (shared ids, factions, history).
- Any destructive or format-changing save migration (`SAVE_VERSION` bump).
- Replacing a major architecture piece (core, bridge, renderer, save layer).
- A new recurring financial commitment, paid asset, or paid service.
- Production database / Supabase schema or RLS changes.
- Implementing payments, subscriptions, ads or any monetisation.
- Public production release, and any change to the shared auth project.

**Does not need approval** (decide, record in DECISIONS.md, proceed): content within existing systems, balance changes backed by a sim, UI work within the design system, validators and tools, bug fixes, docs.

**Independent review required** (a second reviewer, not the author, reads the diff and the evidence) for: save compatibility, security/trust-boundary changes, economy changes that move faucets or sinks, and each phase's exit. A review is a written note in the phase's evidence, not a chat remark.

### 2a. Owner waivers (2026-12-14)

Trevor ratified this document and waived the approval gates in §2 **except spending money**. Specifically authorised: canon changes (including shared Varath canon), architecture changes, save-format changes, Supabase changes, and releases per the roadmap. **Still prohibited without a new explicit approval: any spend** (paid APIs, services, assets, hosting upgrades, subscriptions, ads, payment systems).

Waived gates are not waived care. Standing safeguards that remain mine to uphold:
- Other games share the Supabase project and `auth.users`. Any schema or RLS change must be additive, reviewed, and proven not to break Varath Idle or Hearthkeep before it ships. No destructive production change without a backup path.
- A save-format change needs a tested migration and old-save fixtures (R3). Nothing is deleted from a player's save.
- Canon changes are logged in DECISIONS.md with the affected games named, so they can be reconciled later.
- Independent review (§2) still applies; it is a quality gate, not an approval gate.

## 3. The 21-requirement standard (V2 draft)

> **Superseded 2026-12-18.** The 21 requirements below are superseded by IVPF requirements G1 to G23. The mapping and status of each is in [ivpf/TRACEABILITY.md](ivpf/TRACEABILITY.md). The text below is kept unchanged as the historical Phase 0 standard.

Each requirement has a game-specific acceptance test. A phase is not complete until its applicable requirements have evidence. A requirement judged inapplicable must be justified in the phase's notes.

| # | Requirement | Acceptance test (evidence) |
|---|---|---|
| R1 | Identity and architecture rules preserved | `src/core` has no `Date.now`/`Math.random`/DOM (grep check); client mutates state only via `applyIntent`; content under `src/content` |
| R2 | Prior approved decisions honoured | Each change traces to ROADMAP row or DECISIONS entry; no silent reversal |
| R3 | Save compatibility | Old-save fixtures load; `sim:storage` passes; any version bump has a tested migration and approval |
| R4 | Evidence over assertion | Every "done" cites a command, commit and exit code in an audit file |
| R5 | Deterministic content validation | `npm run validate` exit 0; negative control catches all planted defects |
| R6 | Seeded balance simulation | Relevant `sim:*` pass and baselines (`sims/baseline.*.json`) only change with a recorded reason |
| R7 | Real browser playthrough | Scripted + manual run in Chromium per phase, screenshots stored |
| R8 | Mobile usability | Portrait and landscape phone viewports: no overflow/clipping, touch targets ≥ 44 px, playfield not obstructed |
| R9 | Accessibility | Reduced motion, contrast, colour-independent cues, scalable UI each audited and reported |
| R10 | Measured performance | Baseline measured on stated hardware before any target is set; regressions flagged |
| R11 | Honest security posture | Client-authoritative surfaces listed; no claim of competitive-multiplayer security; Supabase RLS reviewed before any schema change |
| R12 | Provider independence, zero new cost | No new paid dependency; Supabase use confined to existing shared project |
| R13 | Canon integrity | World-only additions separated from shared-canon changes; the latter gated (§2) |
| R14 | Content completeness | Every item has a purpose and an acquisition path or an explicit "retired" mark |
| R15 | Quest integrity | Dependency graph acyclic; quest items recoverable; every quest completed in a deterministic run |
| R16 | Progression and balance | Time-to-level and time-to-unlock simulated per skill; dead levels and dominant loadouts reported |
| R17 | Art consistency and provenance | Style guide followed; every new asset has a source/licence line; no proprietary RuneScape assets |
| R18 | UI consistency and full function | Shared component system; each screen's actions exercised, not just rendered |
| R19 | Audio licensing and control | Procedural or licensed-free only; volume and mute work |
| R20 | Release and rollback | Each release has a tagged rollback commit and a verified revert path |
| R21 | One source of truth, resumable | `docs/v2/` current; handoff written at each phase end; no duplicate task registries |

## 4. Evidence rules

- An audit entry states: date, commit, environment, exact command, exit code, and what the result does and does not show.
- Simulation output is a measurement, not an opinion. Subjective quality (fun, readability) is assessed by playthrough and independent review, and labelled as judgement.
- Anything blocked by the environment (e.g. Supabase is unreachable from the sandbox) is reported as **untested**, not passed.

## 5. Work packages and parallelism

One owner per file set per work package. Agents may run in parallel only on disjoint paths. Shared files (`types.ts`, `worldCore.ts`, `items.ts`) are changed by one package at a time. Every package lists its files, its checks and its rollback commit before starting.

## 6. Branching and rollback

Development branch: `claude/zealous-maxwell-gmbk4y`. Nothing lands on `main` without approval for production-affecting work. Each phase ends with a tag proposal and a note of the revert commit.
