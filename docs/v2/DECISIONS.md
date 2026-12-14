# Varath World V2 — Decisions

One dated line per decision. State lives in ROADMAP.md; history lives here.

## Decided

| ID | Date | Decision | By |
|---|---|---|---|
| D-001 | 2026-12-14 | `docs/v2/` in the Varath-World repo is the V2 source of truth; Vault notes point to it | Trevor (directive: "new source of truth") |
| D-002 | 2026-12-14 | The unmerged Phase 2 scope (`castle/worlddev/…add-2a-scope-phase-2…`) is merged into the V2 roadmap as its starting point | Trevor ("yes for 2") |
| D-003 | 2026-12-14 | No new skills until the existing 21 have depth (brief §12); WS2.5 deferred. Any new skill is a canon question for the Varath idle game first | Directive, recorded by Claude |
| D-004 | 2026-12-14 | No governance docs exist; new ones created in GOVERNANCE.md. **Ratification pending** | Trevor directed creation; ratification open |

## Open owner questions (consolidated package)

| ID | Question | Recommendation |
|---|---|---|
| D-004 | Ratify GOVERNANCE.md (approval gates, R1–R21)? Edit anything you want different. | Ratify as written, revise as real IVPF docs surface |
| D-005 | Move `rpg/` (first-person prototype) to its own repo? | Yes; it self-declares this; keep V2 work out of it |
| D-006 | Confirm Ironvale + Knuckle Hills as the vertical-slice region | Yes, pending Phase 0 inventory |
| D-007 | Where do the original World Bible, Canon Transfer Ledger, IVPF and Ivy Foundations live (if they exist)? Add those repos to the session if so | — |
| D-008 | Supabase production checks (RLS review needs read access to the schema, `server/ops.sql` exists in repo) — allow a read-only review of the repo's SQL only? | Yes, read-only |

## Not authorised (so not done)

Production releases, `SAVE_VERSION` changes, Supabase changes, monetisation, new paid dependencies, shared-canon edits, merging to `main`.
