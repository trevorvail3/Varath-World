---
title: Security workstream (public summary)
type: output
status: active
created: 2026-12-18
updated: 2026-12-18
---
# Security workstream — public summary

This repository is public. This page states the status of the security workstream and where to look. It deliberately
contains no step-by-step detail and no production identifiers. Detail that could help someone misuse a live system is held
in the owner's private records.

## Status (as of 2026-12-18)

* **An Exchange trust-boundary review exists and is owner-held.** It was started under owner directive E (see
  `OWNER_DIRECTIVE_2026-12-18E.md`) and covers the whole Grand Exchange: deposits, withdrawals, orders, cancellation,
  table privileges and row-level security, function execute permissions, and how the client treats server results.
  The written package for the owner lives in
  the owner's private records (a containment package and
  an owner execution checklist). They are not in this repository.
* **No production change has been applied by Claude.** Nothing in this workstream has been run against the production
  Supabase project. The development sandbox cannot reach it, no production credential was used, and no production
  permission, schema, data or setting was changed. The state of the live project on the points below is therefore
  **unverified**; the owner holds the steps to verify it.
* **Priority.** Exchange security is the highest-priority security item (directive E item 1, restated in directive G).
  Visual and design planning does not delay it.

## What exists in this repository

| Item | Where | State |
|---|---|---|
| Additive, validated trust-fix SQL (checked Exchange and trade functions, hiscore guard, inbox) | `server/trustfix/` (README, `VALIDATION.md`) | Prepared and validated in an isolated local stand-in only. Not applied. Needs an explicit owner decision and an independent review |
| Reversible containment SQL, rollback and read-only verification queries | **Private Vault** (not in this repository) | Prepared and tested in an isolated local stand-in only (138 passed, 0 failed; re-run independently by the coordinator). **Not applied.** Owner-run only, after the owner confirms a backup |
| Findings already published in the trust-fix README | `server/trustfix/README.md` (F1 to F9, "What this cannot fix") | Public since earlier work. Unchanged |
| Supabase owner checklist | `SUPABASE_BOUNDARY.md` | Questions only the owner can answer from the dashboard |

## What the stand-in does and does not prove

The local stand-in is an in-process PostgreSQL (PGlite) with imitation Supabase roles. It proves that the SQL does what it
says on that engine, that the verification queries do not write, and that the rollback restores the prior permissions.
It does **not** prove how the real Supabase project behaves: its default permissions, the HTTP API layer, the database
version, the real data, or concurrency. Production behaviour is verified only by the owner running the read-only queries.

## What this workstream does not claim

* It does not claim the game is cheat-proof. The game keeps player holdings in the client's own save by design; only a
  server-authoritative economy would prevent client-side tampering, and that is an owner design decision, not a patch.
* It does not claim the live system is, or is not, currently exposed. That is unverified.
* It does not claim any historical misuse occurred or did not occur. The database keeps no log of some of the
  relevant actions, so absence of evidence would not be proof of absence.

## Sequence (owner decisions, none taken yet)

1. Owner confirms what backups exist (plan and recovery options are unverified).
2. Owner runs the read-only verification queries and reviews the results.
3. Owner decides whether to apply the reversible containment change; if applied, it is verified and can be rolled back.
4. Separately, the owner decides on the permanent trust-fix (staged, additive, per the trust-fix README) and on the
   client-side changes that go with it. Client changes have not been made and need an explicit go.
5. Any remediation of past activity is a separate owner decision. No player record is changed by this workstream.

## Related workstreams

* Authentication and account experience review (directive F): investigation and planning only; no production
  authentication change. See `AUTH_LOGIN_INVESTIGATION.md`.
* Decisions are recorded in `DECISIONS.md`; defects in `DEFECT_REGISTER.md`.

## Reporting a security concern

If you believe you have found a way to abuse the game or its backend, please contact the owner privately rather than
opening a public issue, and do not test against other players' accounts or data.
