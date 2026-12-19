# Varath World V2 — Roadmap

**As of 2026-12-18.** Status values: `done` · `in progress` · `not started` · `gated` (needs owner approval). Effort figures are **rough estimates in focused work sessions**, not measurements. Rules and the R1–R21 standard: [GOVERNANCE.md](GOVERNANCE.md).

## Where the game really is (summary; numbers in [generated/counts.md](generated/counts.md))

Built and passing its own checks: 600 ms tick combat with OSRS-style rolls, equipment bonus sheet, attack options, statuses, gravestones and quick bar; Thieving (21st skill); collection log, combat achievements, Ironman/Hardcore/Ultimate, mastery beyond 99 and the Ascendant tier; a 400-wide overworld with 14 camps, 6 towns with NPC routines and 8 wild zones; character creator and gear-on-figure rendering; shared sign-in with an offline door.

Not built: random events, diary tiers and perks, faction ranks and rep sinks, functional housing, any new skill, authoritative multiplayer.

## Traceability: older plans → V2 phases

| Older item (source) | Reality | V2 phase |
|---|---|---|
| Combat parity (Vault 2.0 Ph0; repo "Phase 1") | Built | 5 (audit and tune per §13), 8 |
| Greater World 400×400 (Vault Ph1; repo "Phase 4") | Built; one monster unreachable on foot | 4 (slice), 6 |
| Thieving (Vault Ph2; WS2.0) | Built | 5 (progression audit) |
| Random events (WS2.1) | Not built | 5 |
| Diary tiers and perks (WS2.2) | Not built; 9 diaries × 1 tier today | 7 |
| Faction ranks, rep sinks, lore (WS2.3) | Not built; rep earned in ~50 choices, spent in 5 places | 6 |
| Functional housing (WS2.4) | Not built | 7 |
| New skills to 22–24 (WS2.5; Vault Ph2) | Not built | **Deferred**: brief says deepen the 21 first; needs canon decision (D-003) |
| Collection log, combat achievements, Ironman, mastery (repo "Phase 3") | Built | 7 (audit and extend) |
| Real multiplayer (Vault Ph4; repo "Phase 5") | Server stub only | **Out of V2 scope**; Phase 8 writes an honest gap analysis only |
| Raids, new gear tier (Vault Ph3) | Ascendant tier exists; raids not built | 7 (design only until the slice proves out) |
| Character overhaul, auth, offline door (recent commits) | Built | 3 (style guide baseline) |
| `rpg/` first-person prototype | Separate app inside this repo | Out of scope; recommend moving to its own repo (D-005) |

**Contradictions resolved:** the Vault 2.0 index said Phase 0 was "not yet built" (stale; built 2026-08-30). Phase numbering differs between Vault and repo; V2 phases below replace both. The Vault's "~22–24 skills" target conflicts with the V2 brief's "do not add skills until existing ones have depth"; the brief wins.

## Phases

Each phase lists: objective · depends on · deliverables · acceptance · verification · risk · effort · rollback · approvals. Requirements (R#) refer to [GOVERNANCE.md](GOVERNANCE.md#3-the-21-requirement-standard-v2-draft).

### Phase 0 — Discovery, audit, baseline, reconciliation · `closure package delivered — awaiting owner gate` (2026-12-18, see [PHASE0_CLOSURE.md](PHASE0_CLOSURE.md))
- **Objective:** know exactly what exists and what is broken before changing anything.
- **Done:** build/type/sim baseline; structural audits of quests, skills and weapons (`npm run audit:*`); generated counts; content validator + negative control; 68-shot screenshot tour; V2 plan located and merged (Phase 2 scope); governance and roadmap drafted.
- **Remaining:** feature inventory with the nine classifications; per-quest audit (49) and quest-dependency run; per-skill time-to-level for 21 skills; combat sims split melee/ranged/magic and per weapon family; item purpose audit (35 orphaned items); first-hour playthrough; perf, memory and save-reliability baselines; TODO triage (46 markers); asset/audio inventory; accessibility audit; Supabase/RLS and trust-boundary review (read-only); external research log with real sources.
- **Acceptance:** each remaining item has an evidence entry in `00-baseline-audit.md` (or a successor audit file). R4, R5, R6, R7, R10, R11, R14, R15, R16.
- **Risk:** low. **Effort:** ~6–8 sessions. **Rollback:** none needed (read-only plus docs/tools). **Approvals:** none.

### Phase 0.5 / 0.5B / 0.5C — Visual identity · `ACCEPTED with conditions 2026-12-18 — R3 locked (D-015); closed`
- **0.5C (2026-12-18):** R3 adopted as provisional baseline (D-014). Done: resource grammar (ore/tree/fishing/forage, tiers, depleted), world/character/icon/UI defect pass, night-lighting optimisation (4× throttle night ~12 → 52–56 fps, look preserved), memory investigation (no leak found), Visual Design Bible, conversion inventory/plan, vertical-slice spec: [PHASE_0_5C_ACCEPTANCE.md](PHASE_0_5C_ACCEPTANCE.md). **Remaining before conversion:** owner acceptance; zoom/tile strategy; player-colour decision; physical-phone check; ore contrast on the Knuckle plateau at dusk; terrain atlas build time; Phase 1 conversion seam only after the gate.
- **0.5B (2026-12-18):** direction "Medieval Pixel Fantasy" (D base + B lighting + E regional/manuscript + C info layout) realised as R1 Classic / R2 Atmospheric / R3 Premium in the real Varath region; objective visibility audit, sustained perf matrix, quality review, recommendation (R3): [PHASE_0_5B_VISUAL.md](PHASE_0_5B_VISUAL.md). **Open before sign-off:** ore-node contrast, night light-pass cost on a real phone, R2 player visibility (fails), terrain atlas budget, style-switch heap growth.
- **Objective:** replace the generic vector look with one deliberately designed identity before the design bible or any content expansion. **Done:** [VISUAL_AUDIT.md](VISUAL_AUDIT.md); five playable styles in `lab.html`; comparison, measurements, recommendation in [PHASE_0_5_VISUAL.md](PHASE_0_5_VISUAL.md). **Remaining:** owner selection -> refinement -> approval -> Visual Design Bible -> conversion plan.
- **Risk:** medium (art pipeline cost, mobile atlas memory). **Rollback:** the lab is isolated; production untouched. **Approvals:** style selection; any paid asset source (not permitted).

### Phase 1 — Design bible, canon reconciliation, expansion planning · `in progress: progression audit + framework (D-020); Conversion Phase 1 running in parallel (D-016)`
- **2026-12-18 additions (owner):** the **progression, equipment and horizontal-progression architecture is a required chapter of `DESIGN_BIBLE.md`**, not a competing plan. Order: (1) audit existing equipment, skills, bosses, drops, crafting, combat ([PROGRESSION_AUDIT.md](PROGRESSION_AUDIT.md)); (2) design the long-term framework (ladder per style, branching midgame, specialised BiS, boss chain, equipment identities, interconnected skills, builds, collection/mastery, power-creep limits); (3) equipment layering contract (G-EQ); (4) content-count budget (G-CAP). **No mass equipment/boss art before (3) and (4).** The Visual Design Bible is incorporated by reference.
- **Parallel track — Conversion Phase 1** (built and evidenced 2026-12-18: 0 differing pixels in 72 comparisons, perf criterion inconclusive, independent review pending, see [EXEC_REPORT_2026-12-18B.md](EXEC_REPORT_2026-12-18B.md)) ([PHASE_1_SEAM.md](PHASE_1_SEAM.md), [CONVERSION_PLAN.md](CONVERSION_PLAN.md) §4/§9): flag-gated, default-off, zero-visual-change seam; isolated from the progression work (no `src/` changes in the audit).
- **2026-12-18 (late):** directive 2026-12-18C received; Game Design Bible draft chapters 10–15, 20–25 written from validated evidence ([design-bible/README.md](design-bible/README.md)); validated findings in [PROGRESSION_VALIDATION.md](PROGRESSION_VALIDATION.md); IVPF registration package prepared ([ivpf/](ivpf/README.md)), **not registered or approved**; Phase 1 seam conditionally accepted, unsigned ([PHASE_1_REVIEW.md](PHASE_1_REVIEW.md)). Build-stage work remains blocked on G14 / a knowing owner exception.
- **Living world (directive D, 2026-12-18):** animation audit/coverage matrix, weapon and life-skill animation families, environmental/wind/weather/day-night, ambient NPCs and wildlife, audio framework, performance and accessibility budgets, and the living-world slice scope are being specified as Design Bible chapters 30–39 (draft). Design only; implementation waits for G14 / an explicit owner exception. See [OWNER_DIRECTIVE_2026-12-18D.md](OWNER_DIRECTIVE_2026-12-18D.md).
- **Governance:** [IVPF_RECONCILIATION.md](IVPF_RECONCILIATION.md) maps Varath World to the IVPF game track G1–G23; this phase is where G10/G13/G14 are prepared. **Build-stage phases below wait for G14 or a knowing owner exception.**

- **Objective:** one design bible folded into `docs/v2/` (identity, pillars, loops, progression, skills, combat, economy, items, quests, art, UI, audio, accessibility, scope).
- **Depends on:** Phase 0 inventory. **Deliverables:** `DESIGN_BIBLE.md` with sections indexed, regional expansion plan, lore timeline, shared-canon change list separated from World-only.
- **Acceptance:** every claim about current state links to generated data; every shared-canon change is flagged gated (R13). **Risk:** medium (canon sprawl). **Effort:** ~4–6 sessions. **Rollback:** docs only. **Approvals:** any shared-canon change.

### Phase 2 — Reliability, save integrity, technical foundations · `not started`
- **Objective:** make the floor solid before building on it.
- **Candidate work (to be confirmed by Phase 0 evidence):** orphan-item triage; unreachable-monster fix; save round-trip and corruption-recovery tests; storage-blocked boot already fixed (`35920cf`), add regression; bundle code-splitting (1.57 MB single chunk); validator wired into a pre-commit/CI step; client/server trust-boundary write-up.
- **Offline save durability requirements (2026-12-18; code facts from `src/client/storage.ts`):** today a character is one `localStorage` key per account; `writeSave` swallows every failure (full storage, private mode, blocked storage) so progress can be lost with no sign; an unparseable save reads as "no save", so the next write can overwrite it; there is no backup copy, no export/import and no request for persistent storage. Requirements (each with a test, all keeping `SAVE_VERSION` and item/content ids unchanged):
  - **SD-1 Failure is visible.** A failed write sets a persistent "not saved" indicator and retries on the next tick; success clears it. Test: sim with a throwing/full store.
  - **SD-2 Never overwrite what cannot be read.** An unparseable save is quarantined under a separate key (not deleted), the player is told, and a new write never replaces it until the player chooses. Test: corrupt-JSON sim.
  - **SD-3 Two-slot write.** Write the new save to a rotating backup slot first, then the primary; on boot, if the primary is unreadable load the newest valid slot. Test: kill-between-writes sim.
  - **SD-4 Export/import.** Player-triggered file export and import of the save with a version and checksum field, validated before it replaces anything (import never overwrites silently). Test: round-trip plus tampered-file rejection.
  - **SD-5 Ask for persistence.** Request `navigator.storage.persist()` after first meaningful progress and show the result honestly; where unsupported or denied, tell the player storage can be cleared by the browser (first-pass G6 research flags Safari eviction and private-mode loss) and offer SD-4 and cloud save.
  - **SD-6 Cloud and local reconcile without loss.** Never replace a newer local slot with an older cloud copy or the reverse without a clear choice; keep both until chosen (see DEF-31). Test: both-newer, equal, one-missing cases.
  - **SD-7 Quota awareness.** Preferences and caches must not starve the save: save keys are written first; a size estimate warns before the quota is reached.
  - **Offline-first core requirements (2026-12-19, D-061; DEF-37):** OF-1 a versioned service worker precaches the whole app so a cold start with no network boots; OF-2 an installable manifest with PNG 192/512 and maskable icons; OF-3 offline play, save and recovery are proven by an automated matrix (damaged, missing or evicted saves are never silently treated as a new profile); OF-4 no third-party request at boot (fonts self-hosted, DEF-38). Registry rows C1.15–C1.18. A store or marketing offline claim waits for the physical-device check (C10.13).
  - **Test isolation prerequisite (D-060):** every automated test runs behind a fail-closed network guard (registry C0.1–C0.4) so no test can contact production infrastructure; it is the first implementation work after G14.
  - **Not claimed:** none of SD-1..7 is implemented; verification on physical iOS/Android browsers is required before the offline promise is made in any store text.
- **Acceptance:** R3, R5, R10, R11. **Risk:** medium (save code). **Effort:** ~4–6 sessions. **Rollback:** per-commit revert; no `SAVE_VERSION` bump without approval. **Approvals:** any migration; any Supabase change.

### Phase 3 — Art direction and interface foundation · `not started`
- **Objective:** a written style guide extracted from what already looks right, plus a shared UI component set.
- **Deliverables:** `ART_GUIDE.md` (tile/sprite sizes, outline, palettes per region, equipment tier silhouettes), UI inventory of every screen, design-system tokens, emoji-to-icon replacement list, before screenshots (68 exist).
- **Acceptance:** R8, R9, R17, R18. Replace an asset only with a demonstrated improvement. **Risk:** medium (visual regressions; mitigated by screenshot diffs). **Effort:** ~5–7 sessions. **Rollback:** per-commit. **Approvals:** none unless paid assets are proposed (not allowed).

### Phase 4 — Vertical slice · `not started`
- **Region (proposed, to be confirmed in Phase 0):** Ironvale and the Knuckle Hills, because it is every new player's first hour and contains the densest mix of systems (city, shops, banks, stations, early quests, the first dungeon).
- **Deliverables:** polished settlement, NPC dialogue pass, gathering, crafting stations with the new station UI, shop UI, equipment progression, quests rewritten to the quality bar, one dungeon refined, consistent art, audio, mobile pass, save/reload test.
- **Acceptance:** all R1–R21 evidenced for the slice; a first-hour playthrough with measured completion and friction notes; independent review. This sets the benchmark; **no mass content before it passes**.
- **Risk:** high (sets the bar). **Effort:** ~10–15 sessions. **Rollback:** feature-flagged or per-commit. **Approvals:** owner sign-off on the benchmark.

### Phase 5 — Core gameplay: skills, combat, items, crafting, economy · `not started`
- **Includes:** random events (WS2.1); per-skill depth pass (alternatives to the single optimal method); combat variety (weapon-family niches, enemy behaviour, boss readability); crafting/workstation UI; shop UI; economy faucet/sink sim; death and gravestone review.
- **Constraint:** no high-input action combat; mobile can do every essential action.
- **Acceptance:** R6, R14, R16; no single dominant loadout in the combat sim; economy sim shows no unbounded faucet. **Risk:** high (balance). **Effort:** ~15–25 sessions. **Rollback:** baselines in `sims/baseline.*.json` plus per-commit. **Approvals:** economy changes need independent review.

### Phase 6 — World, lore, narrative, NPCs, factions, quests, dungeons · `not started`
- **Includes:** faction ranks and rep sinks (WS2.3); quest rewrites before new quests; region identity passes; dungeon distinctiveness; NPC routines extension (deterministic, data-driven).
- **Acceptance:** R13, R15; every quest completes in a deterministic run; no lost-quest-item soft locks. **Risk:** medium. **Effort:** ~20–30 sessions. **Rollback:** per-commit. **Approvals:** shared-canon changes.

### Phase 7 — Endgame, mastery, personalisation, replayability · `not started`
- **Includes:** diary tiers and perks (WS2.2); functional housing (WS2.4, no stat bonuses outside marquee sets); collection and mastery extensions; cosmetics; optional challenges.
- **Rule:** no daily-login mechanics, artificial scarcity or manipulative engagement.
- **Acceptance:** R3 (housing save shape), R16. **Risk:** medium. **Effort:** ~10–15 sessions. **Rollback:** per-commit. **Approvals:** any save-shape change.

### Phase 8 — Full-game test, balance, consistency, release readiness · `not started`
- **Includes:** full quest/skill/item sweeps, mobile and accessibility sweeps, performance against targets set from the Phase 0 baseline, independent review, honest multiplayer gap analysis.
- **Acceptance:** all of the V2 completion criteria in the directive (§34), each with evidence. **Risk:** medium. **Effort:** ~10–15 sessions. **Rollback:** tagged release candidate. **Approvals:** release candidate sign-off.

### Phase 9 — Controlled release and commercial validation · `gated`
- **Includes:** staged release to the shared studio origin, rollback drill, telemetry-free feedback collection, a *proposal* (not an implementation) for sustainable monetisation.
- **Risk:** high (production). **Rollback:** tested revert to prior tag. **Approvals:** production release; any monetisation.

## Cross-cutting registers (2026-12-18)
- [DEFECT_REGISTER.md](DEFECT_REGISTER.md): every open visual/technical defect with owner role, priority, acceptance criteria and target phase.
- [ZOOM_ARCHITECTURE.md](ZOOM_ARCHITECTURE.md): integer-scaled zoom decision record.
- [IVPF_RECONCILIATION.md](IVPF_RECONCILIATION.md): governance mapping and owner actions.
- **Owner testing milestones (consolidated):** **M-A** = slice preview (one physical-phone pass, [PHYSICAL_DEVICE_CHECKLIST.md](PHYSICAL_DEVICE_CHECKLIST.md)); further milestones only at later acceptance gates.

## Effort honesty

Total ~95–150 focused sessions across Phases 0–9. That is a multi-month programme for one person plus an AI, not a single push. The brief's scope is credible only because of the vertical-slice gate: if Phase 4 does not clear its bar, Phases 5–7 are re-scoped rather than executed.


## Integrated roadmap pointers (2026-12-18)
One roadmap covers security and authentication, foundational reliability, R3 conversion, equipment and horizontal progression, life skills and economy, animation, environment, living settlements, audio, accessibility, mobile performance and the integrated slice. Consolidated owner package: `PACKAGE_B_DESIGN_AND_G14.md`. Security workstream: `SECURITY_WORKSTREAM.md`. Authentication: `AUTH_ARCHITECTURE.md`. Work-package order: `CONVERSION_PLAN.md` §11.

**Execution registry (2026-12-18):** status of every work package lives in [TASK_REGISTRY.md](TASK_REGISTRY.md).
