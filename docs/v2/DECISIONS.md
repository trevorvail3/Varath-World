# Varath World V2 — Decisions

One dated line per decision. State lives in ROADMAP.md; history lives here.

## Decided

| ID | Date | Decision | By |
|---|---|---|---|
| D-001 | 2026-12-14 | `docs/v2/` in the Varath-World repo is the V2 source of truth; Vault notes point to it | Trevor (directive: "new source of truth") |
| D-002 | 2026-12-14 | The unmerged Phase 2 scope (`castle/worlddev/…add-2a-scope-phase-2…`) is merged into the V2 roadmap as its starting point | Trevor ("yes for 2") |
| D-003 | 2026-12-14 | No new skills until the existing 21 have depth (brief §12); WS2.5 deferred. Any new skill is a canon question for the Varath idle game first | Directive, recorded by Claude |
| D-004 | 2026-12-14 | GOVERNANCE.md **ratified**. §2 approval gates waived except spending money (canon, architecture, saves, Supabase). See GOVERNANCE §2a | Trevor |
| D-005 | 2026-12-14 | `rpg/` to move to its own repo; V2 work stays out of it (move itself not yet performed) | Trevor ("yes to everything else") |
| D-006 | 2026-12-14 | Ironvale + Knuckle Hills is the vertical-slice region, subject to the Phase 0 inventory not contradicting it | Trevor |
| D-007 | 2026-12-14 | Original governance/canon docs: Trevor does not know where they are. New ones stand; re-map if originals surface | Trevor |
| D-008 | 2026-12-14 | Read-only review of the repo's own `server/ops.sql` for Supabase/RLS approved. No schema or production changes | Trevor |
| D-009 | 2026-12-18 | **Offline play restored, isolated.** Removed on purpose in `1d3b51a` (2026-10-19, studio "one front door"); README was stale, no regression. Now offered on the gate as a second option: one device-local character, signed out of every shared service (no Exchange, trade, duel, chat, presence, hiscores), never merged into an account. Also fixes a real bug: a fresh account with an empty cloud adopted the first local slot (could be offline or another account's) | Authorised by Trevor 2026-12-18 ("support both"); implemented by Claude |
| D-010 | 2026-12-18 | Mobile interface acceptance requirements UI-1..UI-11 are permanent for every V2 change (`INTERFACE_STANDARD.md`, enforced by `npm run test:layout`) | Trevor (approval block), recorded by Claude |
| D-011 | 2026-12-18 | Polling governed by `pollGovernor`; invitations kept alive when idle (4 s); presence stale window 15 s -> 25 s. Measured -57 % idle, -91 % background requests; cost is ~3-4 s later invitations/chat when alone | Claude within the approved scope |
| D-012 | 2026-12-18 | Phase 0.5 inserted before Phase 1; no content expansion in the old visual style; lab is isolated (separate page, no saves/auth/db) | Trevor (directive) |
| D-013 | 2026-12-18 | Phase 0.5B: Medieval Pixel Fantasy (Style D base, B lighting, E regional/manuscript, C info layout) taken forward as three grades of one painter set (R1/R2/R3); selection gate before any conversion. Claude recommends R3; R2 fails the player-visibility audit as drawn | Trevor (directive), recorded by Claude |
| D-014 | 2026-12-18 | R3 adopted as the provisional visual baseline (R1/R2 kept only as historical lab references; no further competing-style rounds). Hero artwork authorised as a future capability: no spend, no mandatory external dependency, consolidated batch approval, provenance required. Visual Design Bible and conversion plan drafted; mass conversion NOT started and needs the approval gate. IVPF originals still not found (D-007), so `GOVERNANCE.md` is the governing document | Trevor (Phase 0.5C directive), recorded by Claude |

## Open owner questions

0. **Visual acceptance** (Phase 0.5C): accept R3 as the permanent baseline; zoom/tile strategy (integer steps); player colour (fixed signature vs chosen accent); palette cap 450; approve conversion Phase 1. See PHASE_0_5C_ACCEPTANCE.md §7.

1. **Page zoom lock (A2).** Keep `user-scalable=no` (pinch is the in-game world zoom) or lift it? Recommendation: decide after the physical-phone check; lifting without a device test risks pinch/scroll conflicts.
2. **Supabase plan** for the shared project: Free plan pauses after ~7 days idle and has no automatic backups (R3, reported, not confirmed for this project). Please confirm the plan; this is the largest single operational risk.
3. **Physical phone acceptance** (`PHYSICAL_DEVICE_CHECKLIST.md`): needs you or a tester, ~15 minutes.
4. **Trust-fix package (D-008 follow-up):** additive SQL for Exchange/trade/hiscore validation and an inbox RPC. Authorised under §2a but not applied; say go.

## Not authorised

Any spend (paid APIs, services, assets, hosting, subscriptions, ads, payment systems). Everything else in GOVERNANCE §2 is waived as of 2026-12-14; see §2a for the safeguards that remain.
