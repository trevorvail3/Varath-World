# Varath World V2 — Autonomous Execution Registry

**As of 2026-12-18.** The single dependency-aware task list over the full approved roadmap ([ROADMAP.md](ROADMAP.md) holds the phase text; this file holds status). No second planning system: ROADMAP phases are the parent, rows below are the executable units. Security specifics stay in the private Vault; rows here are sanitised.

**Authorization states:** `OPEN` = may be done now, no owner needed (docs, sims, tools, evidence; no game-code change) · `GATE:G14` = build work, waits for IVPF plan gate G14 verified (rule C14) or a recorded knowing owner exception · `GATE:OWNER` = needs a named owner action or decision · `GATE:SEC` = waits on the security disposition (public operation only, see *Development vs production*) · `NEVER` = out of scope/forbidden.
**Status:** `done` · `ready` · `running` · `blocked(<id>)` · `partial` · `not started`. **Verified** means a command or human check recorded in this repo; model review is not human assurance and is not signed IVPF verification.
**Evidence root:** unless a path is given, a row's evidence is written to `docs/v2/evidence/<row id>.md` (command lines, outputs, screenshots/JSON references). None of these exist yet.
**Tags in section C:** `[VS-pre]` may run before Milestone VS because the slice needs it · `[VS]` is part of the slice · `[EXP]` expansion, unlocks automatically when Milestone VS passes (see *Milestone VS*). Numbers marked **ESTIMATE** are proposals to be confirmed by a sim or the owner; they are not measurements.

## Rule for the next-task selector
Pick the lowest-numbered row whose status is `ready` and whose dependencies are `done`. If the row is `GATE:*`, record the blocker in §Blockers and move on. Never bypass a gate. Run the *Autonomous work-package loop* for every row. At session end update this file and [HANDOFF.md](HANDOFF.md).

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
| A8 | Requirements-to-evidence traceability refresh | A2–A7 | OPEN | partial | [ivpf/TRACEABILITY.md](ivpf/TRACEABILITY.md); `tools/ivpf-trace-check.mjs` |
| A9 | IVPF registration, evidence recording, approvals, G14 | A2–A8 + signed principal | GATE:OWNER | blocked(owner) | [ivpf/IVPF_OWNER_RUNBOOK.md](ivpf/IVPF_OWNER_RUNBOOK.md); 0/23 verified |
| A10 | Consolidated owner-action package (private) | A2–A8 | OPEN | ready | Vault private/ |

## B. Security (private detail in Vault; frozen candidate not published)
| ID | Task | Deps | Auth | Status |
|---|---|---|---|---|
| B1 | Independent review of frozen candidate | — | OPEN | partial: 2 model reviews done; external reviewer's review pending (owner relays) |
| B2 | Correct genuine blocking findings only; review exact new revision | B1 | OPEN | blocked(B1) |
| B3 | Apply the owner-authorised temporary production restrictions (private runbook) | B1, backups | GATE:OWNER + GATE:SEC | prepared, tested on stand-in only |
| B4 | Merge candidate to game branch/main | B1, private repo, protected previews | GATE:OWNER | blocked |
| B5 | DEF-34 / DEF-36 before affected online features return; DEF-35 after reproduction (see C13.x for the build rows) | B4 | GATE:G14 + GATE:SEC | not started |
| B6 | Deployment arrangement (private repo → existing host) | B4 | GATE:OWNER | prepared |

## C. V2 roadmap build (ordering by dependency; GATE:G14 unless stated)
Column key: **Review** names the independent second non-author reviewer required by [GOVERNANCE.md](GOVERNANCE.md) §2 (save compatibility, security/trust boundary, economy faucet/sink moves, each phase exit); the review is a written note in the row's evidence, not a chat remark. "no" means the author's own tests suffice. **Closes** lists defect or requirement ids.

### C1. Reliability and save integrity (Phase 2; R3, R5, R10, R11)
Umbrella: C1 is `done` when C1.1–C1.14 are done and the Phase 2 exit review (C1.14) is written. No `SAVE_VERSION` bump anywhere in C1 (a bump needs a recorded decision in DECISIONS.md plus review).
| ID | Work package | Deps | Auth | Acceptance criteria | Evidence | Review | Closes |
|---|---|---|---|---|---|---|---|
| C1.1 | SD-1 failure is visible: throwing/full store sets a persistent "not saved" indicator, retries next tick, clears on success | — | GATE:G14 | `npm run sim:storage` extended with a throwing store and a quota-full store: indicator set, retry observed, cleared on success, exit 0; negative control: the same sim fails against pre-change `writeSave` | evidence/C1.1.md | yes: save code, second reviewer | SD-1 |
| C1.2 | SD-2 never overwrite an unreadable save: quarantine under a separate key, tell the player, no overwrite until chosen | C1.1 | GATE:G14 | corrupt-JSON sim: quarantine key present, primary not replaced by a new write, message shown; negative control with pre-change code overwrites | evidence/C1.2.md | yes: save-format | SD-2 |
| C1.3 | SD-3 two-slot write: backup slot first, then primary; boot loads newest valid slot | C1.2 | GATE:G14 | kill-between-writes sim at every write boundary: always one valid slot loads; slot rotation test; old saves load | evidence/C1.3.md | yes: save-format | SD-3 |
| C1.4 | SD-4 export/import with version + checksum, validated before replacing anything; never silent overwrite | C1.3, C1.8 | GATE:G14 | round-trip sim byte-equal; tampered file rejected (negative control); wrong-version file rejected with message; import preview shown | evidence/C1.4.md | yes: save-format | SD-4 |
| C1.5 | SD-5 request `navigator.storage.persist()` after first meaningful progress; honest result; offer export and cloud save when denied/unsupported | C1.4 | GATE:G14 | unit test with mocked granted/denied/unsupported; copy states the browser can clear storage; no store-text claim until C1.13 | evidence/C1.5.md | no | SD-5 |
| C1.6 | SD-6 local/cloud reconcile core policy (revision and last-synced revision; fast-forward, pull, diverged → stop and ask); additive metadata only | C1.3, C1.8 | GATE:G14 | fixtures: both-newer, equal, one-missing, diverged: no silent overwrite, loser backed up, choice required; cloud write after a failed read stays forbidden | evidence/C1.6.md | yes: save-format + auth, second reviewer | SD-6, DEF-31 (core), AC-5 |
| C1.7 | SD-7 quota awareness: save keys written first, size estimate warns before quota | C1.1 | GATE:G14 | sim fills storage with preference/cache keys: save write still succeeds; warning fires at the ESTIMATE threshold of 80 % of measured quota | evidence/C1.7.md | no | SD-7 |
| C1.8 | Old-save fixture corpus (current saves from `main`, plus pre-V2 shapes found in git history) with load test | — | OPEN (fixtures and loader test, no game-code change) | every fixture loads with zero data loss under the unchanged loader; `npm run sim:storage` runs them; count recorded | evidence/C1.8.md; `sims/fixtures/` | yes: save-format (fixture selection) | AC-6 |
| C1.9 | Validator and sims wired into pre-commit/CI step | — | GATE:G14 | `npm run validate` and `npm run validate:negative` (must fail on injection) run in the hook/CI; `npm run build` clean; a deliberately broken content id blocks the commit | evidence/C1.9.md | no | Phase 2 deliverable |
| C1.10 | Orphan-item triage (35 orphaned items) and unreachable-monster fix; data only, ids unchanged | C1.9 | GATE:G14 | `npm run audit:economy` and `npm run sim:world` show 0 unreachable monsters; every orphaned item has a recorded disposition (source added, or recorded as unreleased); `npm run validate` green | evidence/C1.10.md | no | Phase 0 findings; DEF-24 (part) |
| C1.11 | Bundle code-splitting of the single 1.57 MB chunk | C1.9 | GATE:G14 | `npm run build` reports the chunk sizes; initial chunk below ESTIMATE 500 kB; `npm run test:net` byte count recorded before/after; `tools/check-bundle-boundary.ts` passes | evidence/C1.11.md | no | Phase 2 deliverable |
| C1.12 | Build-tool upgrade patch (vite 6.4.6 + `server.host`, prepared in the Vault); postcss/nanoid | C1.9 | GATE:G14 | `npm audit` shows no high/critical in the dev toolchain; `npm run build` and `npm run test:layout` green; screenshots identical | evidence/C1.12.md | no | A6 residual |
| C1.13 | Storage-blocked boot regression test (fix `35920cf` already merged) plus physical-iOS/Android storage behaviour check | C1.5 | OPEN test for blocked boot (GATE:G14 to commit to `src/`); device pass GATE:OWNER (M-A) | blocked-storage boot sim passes; device run of the storage section of `PHYSICAL_DEVICE_CHECKLIST.md` recorded | evidence/C1.13.md | no | DEF-09 (storage part); offline promise gate |
| C1.14 | Phase 2 exit review and client/server trust-boundary write-up (public-safe summary only; detail stays private) | C1.1–C1.13 | OPEN (write-up) / review written under GATE:G14 | all SD-1..7 tests green in one run; exit review note by a second non-author reviewer | evidence/C1.14.md | yes: phase exit | Phase 2 acceptance |

### C2. Accessibility, zoom and render foundations (Phases 2–3; R8, R9, R17, R18)
| ID | Work package | Deps | Auth | Acceptance criteria | Evidence | Review | Closes |
|---|---|---|---|---|---|---|---|
| C2.1 | DEF-26: canvas systems read reduce-motion, effects and shake settings | C1.9 | GATE:G14 | test: with the setting on, screen shake = 0 and particle count reduced (assert caps); `loop.ts` shake sites gated; `tools/a11y-audit.ts` shows no new axe class | evidence/C2.1.md | no | DEF-26, A8 |
| C2.2 | DEF-25 localised, gradual lightning; flash/motion settings reach the canvas (patch prepared in [SAFETY_REMEDIATION_DEF25.md](SAFETY_REMEDIATION_DEF25.md), not applied) | C2.1 | GATE:G14 (or the owner's knowing governance decision) | `tools/safety-flash-analyse.ts` frame-sequence run passes; its negative control (old output) fails; flash at most 2 per second by schedule sim (design-bible/39 item 21); this is not certified photosensitivity compliance and is not claimed as such | evidence/C2.2.md | yes: safety, second reviewer | DEF-25 |
| C2.3 | DEF-13 production zoom decision: measure viewport usability per integer step (ZOOM_ARCHITECTURE.md; `tools/zoom-geometry.mjs`) and record supported steps | — | OPEN (measurements) / GATE:OWNER (confirm integer steps are acceptable) | table of tiles visible per step at 360×640, 390×844, 768×1024, landscape; owner decision recorded in DECISIONS.md | evidence/C2.3.md | no | DEF-13 (decision) |
| C2.4 | Integer-scale blit and `ArtProvider` seam turned on behind the flag, sign Phase 1 seam | C2.3, C1.9 | GATE:G14 | `npm run test:phase1`: 0 differing pixels across the 72 comparisons (existing result); frame time within 5 % of baseline using `tools/phase1-perf2.ts` (median of ≥ 10 runs, p95 reported; the earlier perf result was inconclusive); `npm run sim:artseam` green | evidence/C2.4.md | yes: phase exit (seam currently unsigned, see PHASE_1_REVIEW.md) | DEF-13 (impl), D-026 |
| C2.5 | DEF-14 separate browser zoom, interface scale and world zoom; lift the viewport lock only after a device test | C2.4 | GATE:G14; lock removal GATE:OWNER (device) | `npm run test:layout` UI-1..UI-11 green at 360×640 up in portrait and landscape with browser zoom 200 % emulated; axe `meta-viewport` clear; physical check recorded | evidence/C2.5.md | no | DEF-14, A2 |
| C2.6 | DOM accessibility quick wins: landmarks (A5), text floor 12 px (A6), high-contrast/`prefers-contrast` (A9), named controls, Escape closes every modal | C1.9 | GATE:G14 | `tools/a11y-audit.ts`: no new violation class and `region` count falls to 0; computed-style scan finds no text below 12 px; touch targets ≥ 24 px floor / 36 px touch (A3 standard); `npm run test:layout` green | evidence/C2.6.md | no | A5, A6, A9 |
| C2.7 | Keyboard play: define and implement keyboard movement/interact (A7) | C2.6 | GATE:G14 | scripted keyboard-only run: reach Aldric, open bank, buy, equip, using keys only; focus indicator on all controls | evidence/C2.7.md | no | A7 |
| C2.8 | Canvas text alternative: accessible live summary of position, nearby NPCs and hazards (A1); scope ESTIMATE, bounded to the slice first | C2.6 | GATE:G14 | screen-reader-announce test with mocked live region lists position and ≥ 3 nearby entities; documented as partial | evidence/C2.8.md | no | A1 |
| C2.9 | Nothing essential by colour or sound alone; audio captions (A10) | C2.6 | GATE:G14 | audit checklist covers HP bars, rarity, quest markers, boss warnings: each has a non-colour and non-sound cue; checklist recorded | evidence/C2.9.md | no | A10 |
| C2.10 | Ten accessibility controls present, persisted and honoured by the canvas (LW-7) | C2.1, C2.2 | GATE:G14 | all 10 controls in settings, persisted across reload, effect verified by test per control | evidence/C2.10.md | no | LW-7 |

### C3. Vertical slice (Phase 4): Knuckle Hills + Ironvale, `hill_wolf`, `apprentice_mark_blade` (Milestone VS)
The slice is a **checkpoint**, not the product. Order below is dependency order; exit criteria are in *Milestone VS*.
| ID | Work package | Deps | Auth | Acceptance criteria | Evidence | Review | Closes |
|---|---|---|---|---|---|---|---|
| C3.1 | G-EQ equipment layering contract (base appearance / worn equipment / earned cosmetic and prestige layers; slot render order; silhouette-identity classes) | design-bible/43 | OPEN draft; approval GATE:OWNER | contract text lists layer order for all 9 slot groups (helmet, armor, legs, boots, cape, mainhand, offhand, ring, necklace); a sample sheet per slot × 3 tiers; recorded as an approved decision | evidence/C3.1.md | no | G-EQ |
| C3.2 | G-CAP content-count budget for equipment and bosses (distinct looks required) | C3.1 | OPEN draft; approval GATE:OWNER | numeric budget table by slot, tier and boss, derived from design-bible/43 and 13; total distinct looks stated | evidence/C3.2.md | no | G-CAP |
| C3.3 | DEF-01 active ore node visibility at dusk (art/lighting change only) | C2.4 | GATE:G14 | `tools/lab-visibility.ts` unchanged thresholds (fgShare ≥ 0.5, edge ≥ 0.5): `ore_node:active` = 0 fail and 0 marginal across all times of day, regions, 1×/2×/3×, both orientations | evidence/C3.3.md | no | DEF-01, G-DEF01 |
| C3.4 | DEF-08 environmental player occlusion: measure (unobstructed contrast and occlusion coverage separately) then mitigate | C2.4 | GATE:G14 | over every walkable slice tile and 4 facings, no tile hides > 50 % of sprite pixels unless the single restrained mitigation applies; before/after screenshots | evidence/C3.4.md | no | DEF-08, G-OCC |
| C3.5 | DEF-02 terrain atlas cold build within budget | C2.4 | GATE:G14 | median of ≥ 10 runs, p95 reported: ≤ 450 ms at 4× CPU throttle, ≤ 150 ms desktop; atlas ≤ 15 MB; pixel-diff 0 vs current output | evidence/C3.5.md | no | DEF-02 |
| C3.6 | [VS] Slice terrain, settlement and buildings in R3: rectangle x142–217, y152–214 (16 tile kinds used, 3×2 small houses, 9 settlement palettes, Ironvale, Ashforge interior) incl. lakes, cobble lattice, hall lighting | C3.5, C2.4 | GATE:G14 | seam contact sheet clean; ≥ 5 lake shapes with no straight edge > 5 tiles; 3× cobble autocorrelation check passes (negative control: old output fails); hall region ≤ 20 % below the luminance floor recorded in the commit; door/collision alignment test against `ENTERABLE.door` | evidence/C3.6.md | no | DEF-04, DEF-05, DEF-06 (slice scope) |
| C3.7 | [VS] Slice resources: ore, trees, fishing, forage in R3 with depleted states and harvest cues independent of colour | C3.3 | GATE:G14 | every slice resource id has a painter, none magenta/blank; blind-frame cue checklist at 1×/2×/3× day/dusk/night with before/after crops | evidence/C3.7.md | no | DEF-07 |
| C3.8 | [VS] Slice characters, NPCs and `hill_wolf`/slice creatures in R3 (Appearance adapter round trip, existing-save visual check) | C3.1, C3.4 | GATE:G14 | creator round trip for all options; saved colour reads as chosen colour; 21 Ironvale NPCs rendered, no two adjacent identical; `hill_wolf`, `mountain_lion`, `red_deer`, `footpad`, `cutpurse`, `bandit`, `town_guard`, `field_farmer` on a sheet; `sim:appearance` green | evidence/C3.8.md | no | slice scope of DEF-11, DEF-12 |
| C3.9 | [VS-pre] Slice gameplay data: SL-2 first weapon within 10 minutes, SL-3 `hill_wolf_elder` as final step of `q_rooks_wolf`, SL-4 `apprentice_mark_blade` slot/style/stats within ~10 % of the ladder piece for its level, SL-5 requirement chips and weakness markers, SL-6 next-unlock line | C4.1, C5.1 | GATE:G14 | `sim:firsthour` and balance sim meet A1–A7 (see Milestone VS); `tools/validate-content.ts` green; zero changed existing ids or coordinates (diff script, A9) | evidence/C3.9.md | yes: economy (named reward and first-weapon faucet) | SL-2..SL-6 |
| C3.10 | [VS] Slice shops, workstations, inventory, dialogue, quest presentation | C3.6 | GATE:G14 | `npm run test:layout` UI-1..UI-11 green at 360×640, 390×844, 768×1024, landscape (shop description visible or scrollable); touch targets ≥ 44 px; screenshots attached | evidence/C3.10.md | no | DEF-03 |
| C3.11 | [VS] Slice animation set (design-bible/39 items 1–10): idle/walk 4 facings, mining, fishing, forestry, forge/anvil/bench, sword, spear, ranged, magic, hurt/death | C6.1, C6.3 | GATE:G14 | per C6 acceptance rows; every checklist item mapped | evidence/C3.11.md | no | LW slice items 1–10 |
| C3.12 | [VS] Slice living world: shared wind, foliage, water, clear/cloudy/rain/mist, day/night, lit windows and fires, wildlife, ambient NPCs, mixer and weather beds | C8.1–C8.8 | GATE:G14 | per C8 acceptance rows | evidence/C3.12.md | no | LW-1..LW-3, LW-6 |
| C3.13 | Slice performance evidence at desktop, 4× emulation and automated headless; physical-phone run listed outstanding until M-A | C3.6–C3.12, C11.1 | GATE:G14; M-A phone pass GATE:OWNER | see C11.1–C11.8: increment ≤ 1.0 ms at 4× emulation for the living-world layer, ≥ 50 fps for 60 s at 4× (design-bible/39 item 20) | evidence/C3.13.md | no | DEF-09 (open until phone) |
| C3.14 | **Milestone VS acceptance**: A1–A10, all R1–R21 evidenced for the slice, first-hour playthrough with friction notes, independent review, owner M-A phone pass | C3.1–C3.13, C1.14, C2.* | GATE:G14; sign-off GATE:OWNER | see *Milestone VS* | evidence/C3.14.md | yes: phase exit, second non-author reviewer | Phase 4 acceptance |

**C3.20–C3.31 R3 full conversion in ordered stages (all [EXP]; follows [CONVERSION_PLAN.md](CONVERSION_PLAN.md) §4 phases 3–10 and §9; zero changes to saves or ids).** Every stage ends with the same exit: affected screenshot set, `npm run test:layout` UI-1..UI-11, `npm run test:phase1` legacy zero-diff when the flag is off, and a heap soak.
| ID | Work package | Deps | Auth | Acceptance criteria | Evidence | Review | Closes |
|---|---|---|---|---|---|---|---|
| C3.20 | Stage 1 terrain, biomes, roads and water: all 16 tile kinds, 5 remaining regions' tilesets, 13 biomes, minimap re-tint | C3.14 | GATE:G14 | seam sheet clean; atlas ≤ 450 ms at 4× and ≤ 15 MB; heap flat over 10-minute soak; one screenshot set per region at 3 times of day | evidence/C3.20.md | no | CP-3, DEF-11 (tiles) |
| C3.21 | Stage 2 resources and depleted states: 14 ore looks, 11 tree species, fishing, forage | C3.20, C3.3 | GATE:G14 | visibility audit `ore_node` no fail and no marginal at unchanged thresholds | evidence/C3.21.md | no | CP-4 |
| C3.22 | Stage 3 characters and equipment layering: Appearance adapter, 9 slot groups × tiers per G-EQ/G-CAP, 72 NPCs, humanoid foes | C3.1, C3.2, C3.14 | GATE:G14 | creator round trip all options; each slot × tier sheet; no two adjacent NPCs identical; old-save visual check | evidence/C3.22.md | yes: save compat (Appearance) | CP-5, DEF-12 |
| C3.23 | Stage 4 creatures and bosses: ~17 body-class painters, 16 bosses | C3.2, C3.22 | GATE:G14 | every monster id on a sheet, none magenta; enemy visibility audit (12 pass / 2 fail baseline → 0 fail); boss scale audit | evidence/C3.23.md | no | CP-6, DEF-11 |
| C3.24 | Stage 5 settlements and interiors: 9 palettes, all 39 footprints, 3 enterable interiors, 3 homes + backyards | C3.20 | GATE:G14 | contact sheet; per-footprint screenshot; door/collision alignment test; enter/exit each interior | evidence/C3.24.md | no | CP-7 |
| C3.25 | Stage 6 dungeons and arenas: 8 dungeons, 5 arenas, dungeon art language, puzzle gate readability | C3.23, C3.20 | GATE:G14 | each dungeon walked once with screenshots; puzzle gates legible in the visibility audit | evidence/C3.25.md | no | CP-8 |
| C3.26 | Stage 7 item icons: 710 items to icon ids (`classify(def)` map), 21 skill icons, UI action icons | C3.2 | GATE:G14 | resolver script: every item id resolves to an icon, 0 blank (negative control: an injected unmapped id fails) | evidence/C3.26.md | no | CP-9 |
| C3.27 | Stage 8 shops, workstations and environmental objects: 17 shops, 7 workstation kinds, 54 object kinds | C3.24 | GATE:G14 | per-kind sheet; every placed object kind painted | evidence/C3.27.md | no | CP-7/9 |
| C3.28 | Stage 9 interface panels and fonts: remaining client panels; web-font decision | C3.26 | GATE:G14 (font rule decision GATE:OWNER) | `npm run test:layout` UI-1..UI-11 each phase; `tools/a11y-audit.ts` no new class | evidence/C3.28.md | no | CP-9 |
| C3.29 | Stage 10 combat and magic effects, hitsplats, level-up, projectile art | C6.11–C6.14 | GATE:G14 | recorded sequence frame review; flash within C2.2 cap | evidence/C3.29.md | no | CP-10 |
| C3.30 | Stage 11 lighting: three-state ambient blend, hearth pools, window light, light-pass cache | C8.5 | GATE:G14 | night frame time at 4× throttle ≥ 50 fps (lab result 52–56 fps is the reference); look preserved by screenshot diff | evidence/C3.30.md | no | CP-10 |
| C3.31 | Stage 12 furniture (535), mounts (25), companions (30), legacy cleanup | C3.27 | GATE:G14; deleting legacy code GATE:OWNER | spot check per category; zero-diff soak; legacy deleted only after owner approval | evidence/C3.31.md | no | CP-10 |

### C4. Combat and defects feeding the slice (Phase 5)
| ID | Work package | Deps | Auth | Acceptance criteria | Evidence | Review | Closes |
|---|---|---|---|---|---|---|---|
| C4.1 | [VS-pre] DEF-20: gather-tool selection never costs the wielded weapon (proposal B preferred: choose best tool from hand/pack without equipping; or A: remember and restore; lead chooses and records) | C1.9 | GATE:G14 | 8 tests (design-bible/21): weapon never lost or left in pack unannounced; no save-format change; sims green | evidence/C4.1.md | no | DEF-20, SL-1 |
| C4.2 | [VS-pre] DEF-19 ammo: flag stat-bearing arrows `ranged: true`, give the other three stats | C1.9 | GATE:G14; tier values GATE:OWNER (record as decision) | real-core sim: arrow tier changes DPS monotonically; derived-bonus tests, validator and all sims green; no formula change | evidence/C4.2.md | yes: economy (power curve) | DEF-19 |
| C4.3 | [EXP] DEF-33 weapon-family identity: niche per family so choice is horizontal | C4.2, C5.1 | GATE:G14 | `sim:matrix` split melee/ranged/magic and per weapon family: no family best in more than 60 % of stage × target cells (ESTIMATE; today spear wins 93–100 %); no new family added merely for coverage | evidence/C4.3.md | yes: economy | DEF-33 |
| C4.4 | [EXP] DEF-24 boss armour: boss slam/cleave stop ignoring defence (doc 41); armour matters to boss survival | C4.3 | GATE:G14 | `sim:ttk` / matrix: damage taken falls with armour tier against each boss; no change to non-boss combat | evidence/C4.4.md | yes: economy | DEF-24 (boss defence) |
| C4.5 | [EXP] Boss readability: telegraph timing real (not constant pulse), one telegraphed mechanic per boss from existing types | C4.4, C6.16 | GATE:G14 | telegraph visible ≥ 1 tick before damage in the deterministic sim; accessibility cues non-colour (C2.9) | evidence/C4.5.md | no | DEF-28 (pulse) |
| C4.6 | [EXP] DEF-28 registry consistency: 27 humanoid-kit foes in `HUMANOID_MONSTERS`, `marrow_flail` swing, 10 weapons without `wepType`, `cr_heron`, shared `DAY_CYCLE_MS` | C1.9 | GATE:G14 (check script itself OPEN) | consistency script lists 0 mismatches; negative control injects one and fails | evidence/C4.6.md | no | DEF-28 |
| C4.7 | [EXP] Random events (WS2.1) | C4.3 | GATE:G14 | deterministic sim of event rates; no soft locks; rewards inside the economy sim (C5.11) | evidence/C4.7.md | yes: economy | WS2.1 |
| C4.8 | [EXP] Enemy behaviour and combat variety; no high-input action combat; every essential action doable on mobile | C4.3 | GATE:G14 | per-zone behaviour table; mobile-only playthrough script reaches a boss kill | evidence/C4.8.md | no | Phase 5 |
| C4.9 | [EXP] Death and gravestone review | C4.4 | GATE:G14 | `sim:death` green; written review of loss rules | evidence/C4.9.md | yes: economy | Phase 5 |
| C4.10 | [EXP] Crafting and workstation UI and shop UI for all stations/shops | C3.10, C5.10 | GATE:G14 | `npm run test:layout`; every recipe reachable on phone | evidence/C4.10.md | no | Phase 5 |

### C5. Progression overhaul (Phase 5; design-bible 10–15, 20–23, 40–44)
Economy changes need independent review (GOVERNANCE §2); no requirement is raised and no existing id changes.
| ID | Work package | Deps | Auth | Acceptance criteria | Evidence | Review | Closes |
|---|---|---|---|---|---|---|---|
| C5.1 | [VS-pre] Equipment ladder gap tiers, ordinary rungs above wield 50; data rows | design-bible/10, 43; C1.9 | GATE:G14; tier targets GATE:OWNER (record) | modelled time-to-unlock curve smooth in the proposed band (design-bible/44 pacing targets) in `tools/design-ladder2.ts`; validator green | evidence/C5.1.md | yes: economy | DEF-22 |
| C5.2 | **DEF-32 voidstone recipes AND smelt gate together (one row; neither ships alone)**: additive voidstone craft recipe and the smelt gate on the hearthite chain | C5.1 | GATE:G14 | recipes craftable end to end in a deterministic run; no item becomes unobtainable; no requirement raised; `audit:economy` shows no unbounded faucet | evidence/C5.2.md | yes: economy | DEF-32 |
| C5.3 | Decide re-timing of the hearthite chain / wield wall (R2 vs R4) | C5.2 | GATE:OWNER (decision) | decision recorded with sim curves for both options | evidence/C5.3.md | no | DEF-32 (decision), DEF-22 |
| C5.4 | 71–90 band: ordinary melee weapon, plate helm, legs, boots | C5.3 | GATE:G14 | each rung exists, craftable or purchasable; sim shows band coverage | evidence/C5.4.md | yes: economy | DEF-32 |
| C5.5 | Ranged and magic ladders (ammo tiers, staffs/robes) per design-bible/43 | C4.2, C5.1 | GATE:G14 | per-style ladder has an obtainable rung per band; DPS monotone by tier | evidence/C5.5.md | yes: economy | DEF-22 |
| C5.6 | Dead levels, part A (data only): 35 of the 38 LS-01..38 proposals in design-bible/20 | C5.1 | GATE:G14 | `audit:skills` shows no run of dead levels > 10 and thieving 40 / draw / faith 21 filled; `sim:rates` green | evidence/C5.6.md | no | DEF-23 |
| C5.7 | Dead levels, part B: the 3 LS proposals that need engine code; gathering outfit `xpPct` read; 6 rare drops given a consumer | C5.6 | GATE:G14 | tests per engine change; outfit bonus measurable in `sim:rates` | evidence/C5.7.md | yes: economy | DEF-23 |
| C5.8 | Boss reward roles and named equipment: boss chain and rewards (doc 13), legendary identity (doc 12), BiS and horizontal progression (doc 11) | C4.4, C3.2 | GATE:G14 | every boss drops a role-distinct reward; `tools/design-boss.ts` coverage; no duplicate role without reason; named items within the power band of doc 14 | evidence/C5.8.md | yes: economy | DEF-24 (reward roles) |
| C5.9 | Quest-prop orphans (10) and starting gold decision | C1.10 | GATE:OWNER decision (unreleased or defect); repro OPEN | clean-profile `?test=1` run records starting gold; owner decision logged | evidence/C5.9.md | no | DEF-24 |
| C5.10 | Crafting interdependencies across skills (doc 20, 21, 22) and profession equipment | C5.6 | GATE:G14 | every skill has ≥ 1 input from or output to another skill; dependency graph generated; no cycle without a sink | evidence/C5.10.md | yes: economy | Phase 5 |
| C5.11 | Economy simulation: faucets and sinks over the whole ladder; inverted buy/sell prices fixed (PROGRESSION_VALIDATION §3) | C5.2–C5.10 | OPEN sim (tools); price fixes GATE:G14 | `npm run audit:economy`, `sim:rates`, `tools/design-economy.ts`: no item is created without a bounded rate, no buy price below sell price; negative control injects an unbounded faucet and fails | evidence/C5.11.md; generated/economy-audit.md | yes: economy, second non-author reviewer | Phase 5 acceptance |
| C5.12 | Per-skill depth pass for the 21 skills (alternatives to the single optimal method); no new skills (D-003) | C5.10 | GATE:G14 | `audit:skills` shows ≥ 2 viable methods per skill band (ESTIMATE of "viable" = within 25 % XP/hour); recorded per skill | evidence/C5.12.md | no | Phase 5 |
| C5.13 | Acquisition-time and pacing standards verified (docs 14, 44, 15): bot time-to-milestone table | C5.8 | OPEN (sim) | `tools/design-pacing.ts` and `sim:firsthour` match doc targets or deviations recorded | evidence/C5.13.md | no | Phase 5 |

### C6. Animation architecture and activity families (design-bible 30–34)
| ID | Work package | Deps | Auth | Acceptance criteria | Evidence | Review | Closes |
|---|---|---|---|---|---|---|---|
| C6.1 | [VS-pre] Tick-stamped intents and impact oracle; visual state derives from authoritative ticks/events (no core damage change) | C1.9 | GATE:G14 | deterministic test: strike visual aligns with damage tick after a 20 s stall (today ~19 s ahead); hit frame within 1 frame of the core hit event; no change to combat maths (`sim:matrix` unchanged) | evidence/C6.1.md | no | DEF-27 S1 |
| C6.2 | DEF-27 S2–S7 confirm or refute by deterministic tests (fishing frozen duration, projectile on any DAMAGE, no event on failed gather/theft/burn, lockstep walk phase, attack option unconsumed, per-client weather windows) | C6.1 | GATE:G14; any core event addition needs separate authorisation | each candidate has a test with a recorded verdict | evidence/C6.2.md | no | DEF-27 |
| C6.3 | [VS-pre] Activity-tool state and frame/animation spec (ch.33); `tools/animation-audit.ts` kept in CI | C6.1 | GATE:G14 | coverage matrix regenerates 249 rows each with a target phase; `--self-test` passes | evidence/C6.3.md | no | LW-0 |
| C6.4 | R3 art-resolution composition (performance prerequisite per design-bible/47) | C2.4 | GATE:G14 | combined-budget scenarios at 4× emulation within the doc 47 budget; `tools/combined-budget.ts --self-test` green | evidence/C6.4.md | no | doc 47 |
| C6.5 | Mining animation (6-beat sequence, silhouette distinct from forestry) | C6.3, C3.7 | GATE:G14 | blind frame-strip test 3 of 3 reviewers recognise it (model/human reviewers recorded as such) | evidence/C6.5.md | no | slice item 2 |
| C6.6 | Fishing animation: cast, wait, bite, reel, catch map 1:1 to existing core events | C6.2 | GATE:G14 | no timing change; fishing frozen-duration candidate resolved | evidence/C6.6.md | no | slice item 3 |
| C6.7 | Forestry animation with falling leaves within emitter caps | C6.3 | GATE:G14 | blind test as mining; caps asserted | evidence/C6.7.md | no | slice item 4 |
| C6.8 | Smithing, crafting and cooking (forge, anvil, benches, fire, sawmill); sparks within caps; light only while working | C6.3 | GATE:G14 | forge, anvil and one bench animate; `litWindows` and light cap ≤ 24 in view | evidence/C6.8.md | no | slice item 5 |
| C6.9 | Farming (18 crops patch intent), thieving, agility (35 obstacles), bounty guides, construction (48 hotspots): poses for instant intents | C6.8 | GATE:G14 | each family has a pose and an event mapping; coverage matrix rows closed | evidence/C6.9.md | no | doc 32 gaps |
| C6.10 | Construction and housing build animation | C6.9 | GATE:G14 | hammer/saw shared poses; dust/chip within caps | evidence/C6.10.md | no | doc 32 |
| C6.11 | Melee weapon families (sword, spear, others per ch.31); attack 4 frames at 115 ms; spear tip extends ≥ 1 tile | C6.1, C3.1 | GATE:G14 | hit frame within 1 frame of core hit event; attack option consumed or documented | evidence/C6.11.md | no | slice items 6–7 |
| C6.12 | Ranged: draw, aim, release, recovery; projectile spawns at release | C6.11, C4.2 | GATE:G14 | projectile spawn within 1 frame of release; DEF-19 closed first | evidence/C6.12.md | no | slice item 8 |
| C6.13 | Magic: cast gesture, bolt, impact; flash alpha inside the cap | C6.11, C2.2 | GATE:G14 | one cast, one bolt, one impact per element family; flash ≤ 2/s | evidence/C6.13.md | no | slice item 9 |
| C6.14 | Defence, block, hurt (2 frames) and death (5 frames); shake/flash obey settings | C6.11, C2.1 | GATE:G14 | frame counts asserted; settings test C2.1 passes | evidence/C6.14.md | no | slice item 10 |
| C6.15 | Creature animations per body class (humanoid foes, wolf, boar, stag, bear, etc.) | C6.11, C3.23 | GATE:G14 | every monster id on an animation sheet; DEF-28 consistency script green | evidence/C6.15.md | no | CP-6 |
| C6.16 | Boss telegraph animations | C6.15, C4.5, C3.2 | GATE:G14 | no per-item bespoke work; G-EQ/G-CAP respected | evidence/C6.16.md | no | CP-6 |
| C6.17 | NPC occupation poses (smith, cook, guard, merchant, farmer, etc.) | C6.8 | GATE:G14 | anchor-window tests pass for all 72 NPCs | evidence/C6.17.md | no | LW-5 |

### C7. World content (Phase 6; R13, R15)
Shared-canon changes are flagged and recorded (R13). No new content before VS passes; every row [EXP].
| ID | Work package | Deps | Auth | Acceptance criteria | Evidence | Review | Closes |
|---|---|---|---|---|---|---|---|
| C7.1 | Region identity passes for the 6 regions plus the central complex | C3.20, C5.1 | GATE:G14 | per-region identity sheet; `sim:world` reachability green | evidence/C7.1.md | no | Phase 6 |
| C7.2 | Settlements: 6 towns + hamlets, NPC routines extended (deterministic, data-driven) | C3.24, C6.17 | GATE:G14 | `sim:towns` and `sim:routines` green; every A0 NPC reachable at all 2,400 sampled phases | evidence/C7.2.md | no | LW-5 |
| C7.3 | Quest rewrites before new quests (49 quests, 147 steps) | C5.9 | GATE:G14 | `sim:quests` and `audit:quests`: every quest completes in a deterministic run; no lost-quest-item soft lock | evidence/C7.3.md | no | R15 |
| C7.4 | New quests, only after rewrites | C7.3 | GATE:G14 | same deterministic completion; owner-visible quest list | evidence/C7.4.md | no | Phase 6 |
| C7.5 | Dungeons: distinctiveness per dungeon (8) and boss rooms | C3.25, C5.8 | GATE:G14 | each dungeon completes in a deterministic run | evidence/C7.5.md | no | Phase 6 |
| C7.6 | Bosses (16) integrated into the chain with rewards | C5.8, C6.16 | GATE:G14 | `sim:feats`, `sim:ttk` per boss; unreachable-monster count 0 | evidence/C7.6.md | yes: economy | Phase 6 |
| C7.7 | Factions: ranks, rep sinks, lore (WS2.3); rep currently earned in ~50 choices and spent in 5 places | C7.3 | GATE:G14 | rep source/sink table balanced in sim; canon change list recorded | evidence/C7.7.md | yes: economy + canon | WS2.3 |
| C7.8 | Shops (17) and banking: stock, prices, bank flows tied to economy | C5.11 | GATE:G14 | economy sim passes with final stock | evidence/C7.8.md | yes: economy | Phase 6 |
| C7.9 | Housing: functional extension (rooms, furniture, stations; housing already functional, so this extends it) | C3.31 | GATE:G14 | save-shape change recorded; round-trip fixtures; no stat bonuses outside marquee sets | evidence/C7.9.md | yes: save-format | WS2.4 |
| C7.10 | Mounts and companions: acquisition sources, cosmetic-or-utility rule, art | C3.31 | GATE:G14 | all 25 mounts / 30 companions obtainable; none power-creeping | evidence/C7.10.md | yes: economy | Phase 6/7 |
| C7.11 | Social features offline-safe parts: friends/chat UI states when offline; online parts under C13 | C10.5 | GATE:G14 | offline state shown; no network call from the offline profile | evidence/C7.11.md | no | R13 |
| C7.12 | Onboarding: first-hour flow, tutorial, guide, entry experience (`visual-bible/ENTRY_EXPERIENCE.md`) | C3.14 | GATE:G14 | `npm run test:onboarding` green; first-hour A1–A6 times hold across all start styles | evidence/C7.12.md | no | Phase 6 |
| C7.13 | Remaining skill/quest/boss content gap-fill against `FEATURE_INVENTORY.md` partials (P/I rows) | C7.3 | GATE:G14 | each partial/incomplete inventory row has a disposition | evidence/C7.13.md | no | Phase 6 |

### C8. Living world (design-bible 34–37, 39; LW-0..LW-8)
| ID | Work package | Deps | Auth | Acceptance criteria | Evidence | Review | Closes |
|---|---|---|---|---|---|---|---|
| C8.1 | Shared `WindState`; moving foliage tied to wind, amplitude ≤ 1 native px, stops under reduce-motion | C2.1, C6.4 | GATE:G14 | single wind variable (grep proves no private wind var); O(1) per frame; determinism test | evidence/C8.1.md | no | LW-1 |
| C8.2 | Animated water (4-frame loop, global phase) and crops/ripples | C8.1 | GATE:G14 | no per-frame allocation; no 24 px lattice at 1× | evidence/C8.2.md | no | LW-4 |
| C8.3 | Weather clock and per-biome table; rain with slant from wind, splashes anchored | C8.1, C3.4 | GATE:G14 | chain checks 0 illegal blends; visibility audit passes with rain; weather derives from shared clock, not per-client wall clock (DEF-27 S7) | evidence/C8.3.md | no | LW-3 |
| C8.4 | Regional weather beyond slice: fog, snow, ash, fog-heavy biomes (LW-8) | C8.3, C3.20 | GATE:G14 | per-biome table implemented; soak with weather | evidence/C8.4.md | no | LW-8 |
| C8.5 | Day/night continuous cycle driving three-state grade; lit windows and fires; calibration decision | C8.3 | GATE:G14; calibration GATE:OWNER (decision) | continuity ≤ 0.1 per second (sim 0.0314 baseline); lights ≤ 24 in view; none on depleted/inactive things | evidence/C8.5.md | no | LW-2 |
| C8.6 | Fire and smoke emitters; chimney smoke | C8.5 | GATE:G14 | emitter caps asserted | evidence/C8.6.md | no | LW slice |
| C8.7 | Wildlife and critters (caps; no decorative fauna clickable; critters distinct from huntables) | C6.15 | GATE:G14 | caps asserted by test | evidence/C8.7.md | no | slice item 18 |
| C8.8 | NPC routines/ambient behaviour (see C6.17, C7.2) | C6.17 | GATE:G14 | anchor-window tests green | evidence/C8.8.md | no | LW-5 |
| C8.9 | Audio framework: independent music/ambient/effects sliders; unlock on first gesture; 0 external files; weather beds; provenance register | C8.3, A5 | GATE:G14 | bus tests; `visibilitychange` suspend test; every sound has a provenance entry; no purchased assets | evidence/C8.9.md | no | LW-6 |

### C9. Endgame and personalisation (Phase 7)
No daily-login mechanics, artificial scarcity or manipulative engagement. All rows [EXP].
| ID | Work package | Deps | Auth | Acceptance criteria | Evidence | Review | Closes |
|---|---|---|---|---|---|---|---|
| C9.1 | Diary tiers and perks (9 diaries × 1 tier today) | C7.3 | GATE:G14 | each diary has tiers and perks; save-shape approval recorded; fixtures | evidence/C9.1.md | yes: save-format + economy | WS2.2 |
| C9.2 | Mastery and collection extensions (collection log, combat achievements, regional mastery); no numeric power ceiling past tier 10 | C5.8 | GATE:G14 | `sim:mastery`, `sim:collection`, `sim:feats` green | evidence/C9.2.md | yes: economy | Phase 7 |
| C9.3 | Achievements: tiered challenge flags (no hits, speed, no food), cosmetic or no reward | C9.2 | GATE:G14 | each boss has a challenge set; rewards cosmetic | evidence/C9.3.md | no | doc 23 |
| C9.4 | Cosmetics: capes, dyes, house items, mounts, titles | C7.9, C7.10 | GATE:G14 | no power effect; no scarcity mechanic | evidence/C9.4.md | yes: economy | doc 23 |
| C9.5 | Optional challenges and endgame network (pinnacle, regional mastery) | C9.2 | GATE:G14 | deterministic completion runs | evidence/C9.5.md | no | Phase 7 |
| C9.6 | Raids design only until the slice proves out | C3.14 | OPEN (design) | design doc; no implementation in V2 | evidence/C9.6.md | no | Vault Ph3 |

### C10. Auth, entry, onboarding, offline and cloud-save UX ([AUTH_ARCHITECTURE.md](AUTH_ARCHITECTURE.md); the build is development against a mock server until B4)
| ID | Work package | Deps | Auth | Acceptance criteria | Evidence | Review | Closes |
|---|---|---|---|---|---|---|---|
| C10.1 | Persistent session: remove the five-minute inactivity sign-out; sessions survive app switching and restart; any idle lock is local only | C1.8 | GATE:G14 (client work against a mock server) | mocked-harness (`tools/auth-audit-harness.mjs`): idle 6+ minutes keeps session (AC-3) | evidence/C10.1.md | yes: auth | DEF-30 |
| C10.2 | Refresh/retry: network drop, 5xx and 429 retried with backoff and never delete a session; only definitive refusal ends it with an honest message | C10.1 | GATE:G14 | harness cases for drop, 5xx, 429 keep the session; invalid/revoked token ends it with the message (AC-2) | evidence/C10.2.md | yes: auth | DEF-30 |
| C10.3 | Sign-in, create-account and in-game entry UI on the current origin, session shape unchanged | C10.2 | GATE:G14 | AC-1 cold launch on phone reaches Sign in, Create account or Play offline without leaving the origin (emulated; device check AC-10 GATE:OWNER) | evidence/C10.3.md | yes: auth | AUTH Stage 2 |
| C10.4 | Signup-confirmation, password-recovery and expired-link handling: link type read and routed per game | C10.3 | GATE:G14 | harness: signup, recovery, expired link each land on a finishing or explaining screen (AC-4) | evidence/C10.4.md | yes: auth | DEF-30 |
| C10.5 | Offline entry: "Play offline" with offline profile labelled "Offline profile, this device only", no network call | C10.3 | GATE:G14 | network-blocked run plays; zero network requests logged for the offline profile | evidence/C10.5.md | yes: auth | rule §7 |
| C10.6 | Character select and legacy-slot import flow (replaces auto-adoption at `main.ts:289-292`): preview, downloadable backup of both sides, import / keep separate / discard, "replace" requires typing the character's name | C1.6, C10.3 | GATE:G14 | AC-5: no local save merged without the import flow; harness cases C1 and C3 fail-closed | evidence/C10.6.md | yes: save-format + auth | DEF-31 |
| C10.7 | Cloud-save conflict UX on the same account (revision-based, both previews, loser backed up, never by clock alone) | C1.6, C10.6 | GATE:G14 | fixtures both-newer, diverged, equal, one-missing through the UI | evidence/C10.7.md | yes: save-format + auth | DEF-31, SD-6 |
| C10.8 | Sign-out semantics: local (default) vs global chosen explicitly | C10.2 | GATE:G14 | tests for both scopes | evidence/C10.8.md | yes: auth | AUTH disposition 6 |
| C10.9 | Account deletion and privacy: delete-account request flow, data export, privacy text hooks (policy text GATE:OWNER) | C10.3 | GATE:G14; policy/legal text GATE:OWNER | deletion request reachable in ≤ 3 taps; export contains character data; no token/email/id in logs or screenshots (AC-9) | evidence/C10.9.md | yes: auth + privacy | AUTH §12, G6 |
| C10.10 | Isolation requirements R-I1..R-I8 each have a test or a recorded owner decision | C10.3 | GATE:G14 (SQL part: owner-applied, GATE:OWNER + GATE:SEC) | table of R-I1..8 with test or decision | evidence/C10.10.md | yes: auth | AC-8 |
| C10.11 | Existing-account compatibility: same password, same character (mock fixtures); additive and flag-gated with rollback | C10.3 | GATE:G14 | AC-7 fixtures pass; flag off reverts | evidence/C10.11.md | yes: auth | AC-7 |
| C10.12 | Physical iPhone Safari, Home Screen and in-app browser passes | C10.3 | GATE:OWNER | recorded in `PHYSICAL_DEVICE_CHECKLIST.md` | evidence/C10.12.md | no | AC-10 |
| C10.13 | PWA install and offline shell (closes DEF-37; PNG 192/512 and maskable icons) (browser-first, installable, offline gameplay) | C1.11 | GATE:G14 | manifest + service worker; airplane-mode launch from installed app on emulated device; save intact | evidence/C10.13.md | no | distribution direction |

### C11. Mobile performance workloads, full-game test and release candidate (Phase 8)
Tiers, always labelled in the evidence: **desktop** (native headless Chromium, software raster) · **emulation** (CDP CPU 4× / 6× throttle; not a phone) · **automated browser** (scripted headless run of a path) · **physical device** (owner, M-A; `PHYSICAL_DEVICE_CHECKLIST.md`). No physical-device claim is made until that tier has data. Run each workload at Milestone VS, at each expansion gate and at C11.9. Method per design-bible/38: `uptime` load below 0.5, 390×844 at DPR 2 or 3, 3 repetitions, median, report frame interval, draw ms, janky % (> 1.45× vsync). Targets: ≥ 50 fps for 60 s at 4× emulation and ≤ 1.0 ms living-world increment (design-bible/39 item 20); frame budget 16.67 ms with 10.0 ms callback assumed (design-bible/47).
| ID | Work package | Deps | Auth | Acceptance criteria | Evidence | Review | Closes |
|---|---|---|---|---|---|---|---|
| C11.1 | Dense settlement workload (Ironvale noon) | C3.6 | OPEN harness (`tools/combined-budget.ts`, `tools/perf.ts`); thresholds apply on built code GATE:G14 | desktop and 4×/6× emulation tables; automated browser run; physical: outstanding until M-A | evidence/C11.1.md; generated/budget/ | no | DEF-09 (partial) |
| C11.2 | Combat workload (night, rain, combat; ironvale night rain + combat cell) | C11.1, C6.11 | as C11.1 | same; ≥ 50 fps for 60 s at 4× | evidence/C11.2.md | no | DEF-09 (partial) |
| C11.3 | Night lighting workload | C8.5 | as C11.1 | 4× throttle ≥ 50 fps (lab reference 52–56 fps); cached light layer | evidence/C11.3.md | no | DEF-09 |
| C11.4 | Rain / regional weather workload | C8.3 | as C11.1 | increment ≤ 1.0 ms at 4× | evidence/C11.4.md | no | DEF-09 |
| C11.5 | UI workload (shop, bank, inventory, dialogue open) | C3.10 | as C11.1 | `npm run test:layout` plus frame time with panels open | evidence/C11.5.md | no | DEF-09 |
| C11.6 | Long soak: ≥ 30 min desktop headless and the phone (≥ 2 h before release) | C11.1 | desktop OPEN harness (`tools/soak.ts`); phone GATE:OWNER | heap after forced GC flat within a stated tolerance; canvases/DOM/listeners flat; p95 within 10 % of minute 1; sampled series reported, not a single number | evidence/C11.6.md; generated/soak-* | no | DEF-10 |
| C11.7 | Background/resume workload (`visibilitychange`, tab restore, 20 s stall) | C6.1, C8.9 | as C11.1 | after resume, visual state re-derives from ticks with no catch-up burst; audio suspends/resumes; no timer drift in save | evidence/C11.7.md | no | DEF-27 |
| C11.8 | Offline/online transition workload (airplane toggle during play, refresh failure, reconnect) | C10.2, C1.6 | as C11.1 | no session loss, no save loss, "not saved" indicator honest (SD-1); no duplicate cloud write | evidence/C11.8.md | yes: save + auth | AC-2, SD-1 |
| C11.9 | Physical-device pass of C11.1–C11.8 (iPhone; low-end Android if available) | C11.1–C11.8 | GATE:OWNER | 60 s benchmark line from the Info tab, frame-time distribution, battery/thermal note, per workload | evidence/C11.9.md | no | DEF-09, DEF-10 |
| C11.10 | Full sweeps: every quest, skill and item (`sim:*`, `audit:*`, `validate`), UI-1..UI-11, accessibility sweep, mobile sweep | C1–C10 | GATE:G14 | all green in one recorded run; no major planned system left a placeholder | evidence/C11.10.md | yes: phase exit | Phase 8 |
| C11.11 | Security regression across development and production surfaces (see *Development vs production*) | C13.*, B1–B6 | GATE:SEC | private checklist all pass; public summary only here | evidence/C11.11.md | yes: security | Phase 8 |
| C11.12 | Honest multiplayer gap analysis (multiplayer out of V2 scope) | — | OPEN | written; no implementation | evidence/C11.12.md | no | Vault Ph4 note |
| C11.13 | Traceability complete and release candidate tagged | C11.10, C11.11, C11.9 | GATE:G14; RC sign-off GATE:OWNER | `tools/ivpf-trace-check.mjs` clean; TRACEABILITY.md every requirement has evidence or a stated gap | evidence/C11.13.md | yes: phase exit | Phase 8 |

### C12. Controlled release (Phase 9) — GATE:OWNER for production and any monetisation
| ID | Work package | Deps | Auth | Acceptance criteria | Evidence | Review | Closes |
|---|---|---|---|---|---|---|---|
| C12.1 | Staged release to the shared studio origin | C11.13, B6 | GATE:OWNER + GATE:SEC | staged rollout checklist (private); smoke after each stage | evidence/C12.1.md | yes: release | Phase 9 |
| C12.2 | Rollback drill to the prior tag | C12.1 | GATE:OWNER | revert executed on a stand-in and recorded | evidence/C12.2.md | yes: release | Phase 9 |
| C12.3 | Telemetry-free feedback collection | C12.1 | GATE:OWNER | no tracking added; manual feedback path | evidence/C12.3.md | no | Phase 9 |
| C12.4 | Monetisation proposal only (no implementation, no payment code, no price chosen) | C11.13 | OPEN (proposal) / NEVER (implementation before owner approval) | proposal doc with options; zero-spend constraint kept | evidence/C12.4.md | no | Phase 9 |
| C12.5 | Future hosting-path note (commercial-use limits of the current host; alternatives not adopted for preference alone) | A4 | OPEN | note linked from G11 research | evidence/C12.5.md | no | G11 |

### C13. Online-feature security defects (build rows; wait for the security disposition; public operation only)
These rows exist so DEF-34/35/36 are scheduled, but they block only the online features they affect. Offline development does not wait for them.
| ID | Work package | Deps | Auth | Acceptance criteria | Evidence | Review | Closes |
|---|---|---|---|---|---|---|---|
| C13.1 | DEF-34 validation of other players' data in core trade/duel resolution paths | B4 | GATE:G14 + GATE:SEC; before trading/duels are restored | malformed-data regression fixture passes; core purity and save compatibility unchanged; fixture fails on unpatched code | evidence/C13.1.md | yes: security, second non-author reviewer | DEF-34 |
| C13.2 | DEF-35 reproduce first, then validate or default remote avatar fields at the presence boundary | B4 | GATE:G14 + GATE:SEC | reproduction recorded (or finding withdrawn); test with a malformed blob in the same zone | evidence/C13.2.md | yes: security | DEF-35 |
| C13.3 | DEF-36 safe recovery/cancellation path for unrecognised Exchange holdings and open orders; nothing deleted or altered | B4 | GATE:G14 + GATE:SEC + GATE:OWNER (mapping/compensation decision); before the Exchange reopens | per-player listing exists; recovery tested on a stand-in; records preserved | evidence/C13.3.md | yes: security + economy | DEF-36 |
| C13.4 | DEF-15/21/29 follow-through in the client after the owner-authorised steps (applied only per the private runbook) | B2–B4 | GATE:SEC + GATE:OWNER | regression test passes patched and fails unpatched; independent review noted | evidence/C13.4.md | yes: security | DEF-15, DEF-21, DEF-29 |

## Milestone VS — vertical slice checkpoint
**What it is:** the first complete, playable, evidenced Knuckle Hills + Ironvale (`hill_wolf`, `hill_wolf_elder`, `apprentice_mark_blade`) at R3 quality. It sets the quality bar and proves the pipeline; it is **a checkpoint, not a stopping point**: nothing in the roadmap pauses for owner approval of the next stage once it passes.
**Exit criteria (all must hold; none changed to obtain a pass):**
1. A1–A10 of design-bible/25 §6: first quest ≤ 5 min (bot 0.4 min reported), first level-up ≤ 3 min, first weapon ≤ 10 min, first crafted upgrade equipped ≤ 15 min, intro encounter first-attempt win rate 60–95 % for a level-matched bot, named reward ≤ 60 min, earlier stab weapon ≥ 5 % ahead of the named blade against stab-weak targets (or reason documented), `npm run test:layout` exit 0 with save round trip, zero changed existing ids or coordinates (diff script), device/human playtest (A10) recorded or listed outstanding.
2. Defect gates closed: DEF-01 (0 fail, 0 marginal), DEF-08 (≤ 50 % hidden per tile), DEF-02 (≤ 450 ms at 4×, ≤ 150 ms desktop), DEF-03, DEF-20, DEF-19, DEF-25, DEF-26, plus SD-1..SD-7 (C1).
3. Performance on desktop, 4× emulation and automated browser per C11.1–C11.8 (≥ 50 fps for 60 s at 4×; ≤ 1.0 ms increment).
4. All R1–R21 evidenced for the slice; first-hour playthrough with measured completion and friction notes; written independent review by a second non-author reviewer.
5. Owner M-A: one physical-phone pass (GATE:OWNER). Until M-A is recorded no physical-device claim is made; criteria 1–4 passing on all non-physical tiers marks the slice `partial(M-A)` and expansion still unlocks (physical device remains a separate open item, not a blocker for offline development).
**Unlock rule:** when C3.14 is `done` (or `partial(M-A)` per item 5) every `[EXP]` row becomes `ready`, subject only to its own deps and Auth column; no new owner request is needed. **Failure rule:** if criteria 1–4 fail, record the failures as defects and re-scope Phases 5–7 before executing them (ROADMAP "Effort honesty"); rows do not unlock.

## Development vs production
The security disposition (section B, private detail in the Vault) gates **public operation**, not offline development. Both tracks run in parallel.
| Track | What can proceed | Condition |
|---|---|---|
| **Isolated offline development (after G14)** | all of C1–C12 build work against local code, mock servers and stand-in data: save durability, accessibility, R3 conversion, animation, living world, progression, content, auth client work against a mock server, performance harnesses, regression tests, documentation | G14 verified or a recorded knowing owner exception; no production credentials, no production Supabase or Exchange access, no deployment, no merge into the deployed branch before B4; spend stays zero |
| **Required for safe public operation** | B1–B6 (review, correction of blocking findings, owner-authorised temporary restrictions, merge, deployment arrangement); C13.1–C13.4 before the affected online features return (player trading, duels, Exchange, presence); C10.10 SQL part owner-applied; C11.11; C12.1–C12.2 | each is GATE:SEC and/or GATE:OWNER; none is needed to continue offline development |
| **Hard stops (all tracks)** | no production change without the named owner action; no schema/RLS change applied outside an isolated or stand-in project; no paid service, asset or spend; no monetisation or payment code; no secrets, tokens or candidate details in this repository | owner-only |
Online features (trading, duels, Exchange, presence, hiscores) stay disabled or read-only in any public build until their C13 row is done and reviewed.

## Autonomous work-package loop
For every row, in order:
1. **Confirm dependencies and authorization.** Deps are `done`; the Auth column is satisfied (G14 verified or recorded exception; owner/security gates met). If not, record the blocker in §Blockers and take the next row.
2. **Review existing implementation.** Read the code, data, tests and docs the row touches; note ids and saves that must not change.
3. **Define acceptance.** Fix the criteria (commands, thresholds, counts) in the row's evidence file before changing anything; never move a threshold to obtain a pass.
4. **Implement.** Smallest change that meets the criteria; additive, flag-gated where the row says so; no `SAVE_VERSION` bump without a recorded decision and review.
5. **Run automated tests.** `npm run build`, `npm run typecheck`, `npm run validate` (and `validate:negative`), the relevant `sim:*`/`audit:*`, `npm run test:layout`; include a negative control where the row names one.
6. **Visual and gameplay checks.** Screenshots at the viewports and times of day named in the row; deterministic gameplay run for gameplay rows; label every performance number desktop / emulation / automated / physical.
7. **Independent review where required.** If the Review column says yes, a second non-author reviewer reads the diff and evidence and writes a note in the evidence file (GOVERNANCE §2). A model review is not human assurance.
8. **Fix defects.** Investigate failures; do not weaken acceptance criteria. Record new defects in [DEFECT_REGISTER.md](DEFECT_REGISTER.md) with criteria set before the fix.
9. **Update records.** This file (status), HANDOFF.md, DECISIONS.md for decisions, generated counts, the traceability table.
10. **Commit verified work.** One verified work package per commit, evidence path in the message; revertable on its own.
11. **Continue.** Return to the selector rule and take the next ready row; stop only at a gate, a genuine owner blocker or context limits (then write fresh-session continuation instructions in HANDOFF.md).

## D. Work that is OPEN now (no owner, no gate) — selector order
1. A2–A4 done to the limit of the sandbox; remaining gaps in [EXTERNAL_RESEARCH_PACKAGE.md](ivpf/research/EXTERNAL_RESEARCH_PACKAGE.md) (owner relays to a browsing reviewer).
2. A6 done except hardware floor (needs devices). Build-tool upgrades (C1.12) wait for G14.
3. A5 draft: rights/provenance gaps list and the single trademark-search request.
4. C1.8 old-save fixture corpus (fixtures and loader test only).
5. C2.3 zoom measurements; C3.1/C3.2 G-EQ and G-CAP drafts; C5.11 and C5.13 economy/pacing sims (read-only against game code); C11.1–C11.8 harnesses (tools only); C11.12 gap analysis; C12.4/C12.5 proposal and hosting note; C9.6 raid design.
6. A10 consolidated owner package.

## Blockers (owner or time)
- Signed IVPF principal, `independent-reviewer` role, system-of-record facts → A9 → G14 (blocks every GATE:G14 row).
- Owner decisions queued by rows: C2.3 zoom steps, C3.1/C3.2 approvals, C4.2 ammo tier values, C5.1/C5.3 ladder timing, C5.9 quest props/starting gold, C8.5 day/night calibration, C3.28 font rule, C10.9 policy text.
- Human playtest (five sessions) and physical devices → G8, DEF-09, C1.13, C10.12, C11.9, M-A.
- Supabase plan/backups, Vercel plan/scope, repo privatisation, containment authorization → B3/B4/B6.
- External reviewer's response on the frozen candidate → B1.
- Network allowlist blocks several primary sources (see research files) → one external research package.

## Not done / not claimed
No V2 content beyond the current build exists; no V2 feature in this registry is implemented, and no C-row is `done`. The Phase 1 art seam exists flag-gated and unsigned (C2.4). The `evidence/` files named above do not exist yet. Nothing here is IVPF-verified, and no physical-device, photosensitivity-compliance or security-assurance claim is made. Row acceptance numbers marked ESTIMATE are proposals.
