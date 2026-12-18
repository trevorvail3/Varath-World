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

| D-015 | 2026-12-18 | **R3 locked as the permanent visual identity** (Phase 0.5C accepted *with conditions*). Visual Design Bible active. All future art conforms; no competing styles or broad experiments without a material reason. Acceptance is **not** production-readiness, physical-device verification, or acceptance of outstanding defects | Trevor (acceptance directive), recorded by Claude |
| D-016 | 2026-12-18 | **Conversion Phase 1 authorised**: reversible rendering seam behind a feature flag, default off, zero intended visual change; current renderer is the rollback path. Not authority for later conversion phases. (IVPF caveat: build-stage work before G14, see `IVPF_RECONCILIATION.md` §3) | Trevor |
| D-017 | 2026-12-18 | **Zoom:** integer-scaled pixel art, 1×/2×/3× of 24 px art, 2× provisional default; world zoom and interface scale independent; the page-zoom lock is **temporary** (lift only after a device test); accessible separation to be designed (`ZOOM_ARCHITECTURE.md`) | Trevor |
| D-018 | 2026-12-18 | **Player customisation:** cobalt+saffron stays the default; approved alternative accents allowed within cohesion/readability limits; visibility never depends only on clothing colour; base / equipment / earned-cosmetic layers separate; no complex cosmetic system | Trevor |
| D-019 | 2026-12-18 | **Palette:** 450 authored-colour cap accepted as a governance guideline (authored vs generated vs transparency vs lighting vs effects distinguished), not a runtime limit | Trevor |
| D-020 | 2026-12-18 | **Progression architecture is a required V2 Design Bible workstream** (OSRS-inspired original RPG in the Verothic universe: rapid early progression, standard equipment ladder, branching midgame, specialised BiS, boss-to-boss progression, durable equipment identities, interconnected skills, multiple builds, collection/mastery, limited power creep). Audit existing content first; framework before mass equipment/boss art; runs concurrently with Conversion Phase 1 in isolation | Trevor |
| D-021 | 2026-12-18 | **Conversion sequencing:** priorities 1 rendering foundation, 2 progression + audit, 3 reliability/security, 4 Knuckle Hills/Ironvale slice, 5 miniature progression ecosystem, 6 controlled expansion; equipment/boss/mount/per-item art waits (`CONVERSION_PLAN.md` §9). Existing gates kept, not renumbered | Trevor |
| D-022 | 2026-12-18 | Outstanding defects carried into `DEFECT_REGISTER.md`; ore visibility closes before the resource phase is accepted; thresholds never changed to pass; unobstructed contrast and occlusion measured separately; performance judged by sustained fps/frame-time distributions; forced-GC = reclaimability only | Trevor |
| D-023 | 2026-12-18 | Phase 0 conditions retained: Supabase hosting and zero-spend retained, plan/backup to be verified; **trust-fix SQL authorised for preparation, review and isolated validation only, NOT production**; physical-device checks consolidated into milestones | Trevor |
| D-024 | 2026-12-18 | **D-007 resolved in part:** authoritative IVPF found (`trevorvail3/IVPF`, game track G1–G23, gate G14). `GOVERNANCE.md` remains interim; **no IVPF compliance is claimed**; Varath World is not registered in IVPF (owner action) | Claude (finding), per owner direction to locate originals |

| D-025 | 2026-12-18 | **IVPF registration approved** under the game track (G1–G23, gate G14); no competing framework; no compliance claimed from documentation alone. Text of the owner directive: `OWNER_DIRECTIVE_2026-12-18C.md` | Trevor |
| D-026 | 2026-12-18 | **Phase 1 seam: one-time exception** to the pre-G14 boundary (verify/correct/revert only); does not extend to later conversion phases, R3 production rollout, gameplay, progression implementation, mass conversion, production DB changes. Phase 1 stays **unsigned** until its acceptance requirements are met; must be recorded through IVPF without backdating | Trevor |
| D-027 | 2026-12-18 | **IP:** Varath World is proprietary IronVail Game Studios IP; no open-source licence or reuse grant; audit rights from repo evidence first; **repo visibility unchanged** pending an implications assessment | Trevor |
| D-028 | 2026-12-18 | **Progression directive (full text) is authoritative** and supersedes the eight bullets in D-020; goes into the Game Design Bible and the IVPF roadmap. Preliminary audit findings are claims to be validated; no blind buffs or combat-formula changes; confirmed exploits escalated at once | Trevor |
| D-029 | 2026-12-18 | Physical-device testing deferred to the playable slice milestone; remains an explicit outstanding requirement; trust-fix SQL: prepare/validate in isolation only | Trevor |

| D-030 | 2026-12-18 | **Phase 1 seam disposition: conditionally accepted** (independent model review: no defect affecting rendering/saves/auth; 0 differing pixels reproduced in 72 comparisons; controlled paired perf: 14/16 PASS, 2 inconclusive, 0 exceed 5 %; threshold unchanged). Remains **unsigned**: needs a human principal, a re-measure of the noisy Knuckle 4× cell, and gating of `?art=seam` once a real provider exists. No physical-device claim | Claude (verification), pending owner/principal sign-off |
| D-031 | 2026-12-18 | **Security escalation recorded** (DEF-21): a server-side validation gap in the shared Exchange backend. Production state unverified. Containment is being prepared for owner execution; nothing applied. Details held privately; see `SECURITY_WORKSTREAM.md` | Claude, awaiting owner |
| D-032 | 2026-12-18 | Validated progression findings: arrows 7/7 inert (bug vs documented intent), 16 items lacking a data source (10 true orphans + 5 code-granted + 1 prototype-only), shop inversions are **not** an NPC exploit (sale cap), boss reward 13/16 **not reproduced** (11/16 under a stated definition), quest plate ≥ craftable armour but ~0 % real difference, gathering tool replaces weapon (confirmed), starting gold 30 in code (95 unreproduced) | Claude (validation) |
| D-033 | 2026-12-18 | Sensitive records (rights audit, owner directive text, Supabase owner record) are kept in the **private Vault**; repo holds stubs, because this repository is public. Visibility unchanged (D-027) | Claude |

| D-034 | 2026-12-18 | **Living-world directive received** (animation, atmosphere, weather, wind, ambient NPCs/wildlife, audio, accessibility, mobile budgets, slice scope): authorises design/audit/planning and G14 readiness inclusion **only**; no new production implementation; R3 not reopened; no duplicate animation/gameplay engines; no boss/equipment animation before the progression framework. Text: `OWNER_DIRECTIVE_2026-12-18D.md` | Trevor |
| D-035 | 2026-12-18 | Owner directives E, F, G recorded (stubs public; full text private). Exchange security remains highest priority; Package A (private) delivered separately from Package B | Owner directive |
| D-036 | 2026-12-18 | Sensitive security specifics, rights/exposure findings and owner directives live in the private Vault; the public repo carries sanitised references only. No Git history rewrite without owner authorisation | Owner directive |
| D-037 | 2026-12-18 | ChatGPT confirmed as independent advisory reviewer (advisory only; never a signed IVPF principal). IVPF verify-without-approval behaviour logged in `ivpf/IVPF_OBSERVATIONS.md` for separate review; IVPF unmodified | Owner directive |
| D-038 | 2026-12-18 | Authentication direction approved for planning: game-branded entry on shared infrastructure, no arbitrary inactivity sign-out, transient refresh failures never delete sessions, per-game confirmation/recovery callbacks, explicit local/global sign-out. No production auth change authorised | Owner directive |
| D-039 | 2026-12-18 | Repository privatisation is the preferred direction; exact owner action prepared (private). Visibility change does not remove historical exposure or fix vulnerabilities | Owner directive |

## Open owner questions

0. ~~Visual acceptance~~ — **answered 2026-12-18** (D-015..D-019).

1. **Page zoom lock (A2).** Keep `user-scalable=no` (pinch is the in-game world zoom) or lift it? Recommendation: decide after the physical-phone check; lifting without a device test risks pinch/scroll conflicts.
2. **Supabase plan** (still open; D-023: retained, verify plan/backups) for the shared project: Free plan pauses after ~7 days idle and has no automatic backups (R3, reported, not confirmed for this project). Please confirm the plan; this is the largest single operational risk.
3. **Physical phone acceptance** (`PHYSICAL_DEVICE_CHECKLIST.md`): needs you or a tester, ~15 minutes.
4. **Trust-fix package (D-008 follow-up):** authorised for preparation + isolated validation only (D-023); production application needs a new explicit go.
5. **IVPF registration + rights (G3):** see `IVPF_RECONCILIATION.md` §4.
6. ~~Progression directive text~~ — received 2026-12-18 (`OWNER_DIRECTIVE_2026-12-18C.md`).

## Not authorised

Any spend (paid APIs, services, assets, hosting, subscriptions, ads, payment systems). Everything else in GOVERNANCE §2 is waived as of 2026-12-14; see §2a for the safeguards that remain.
