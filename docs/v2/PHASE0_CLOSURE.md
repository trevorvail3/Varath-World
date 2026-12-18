---
title: Phase 0 closure package
type: output
status: active
created: 2026-12-18
updated: 2026-12-18
---
# Phase 0 closure package

**Reviewed commit:** code and tools are at the last commit before this file (`git log -- docs/v2/PHASE0_CLOSURE.md` shows the closing commit; `git rev-parse HEAD~0` on branch `claude/zealous-maxwell-gmbk4y`). Prior baseline: `86f80dc`. Evidence classes: **V**erified (I ran it), **R**eported (read from a source, not reproduced), **I**nferred, **A**ssumed, **O**utstanding.

## 1. Verification run at closing (all V)
`tsc --noEmit` ok; `npm run build` ok; `validate` 0 errors / 141 warnings; `validate:negative` catches injected faults; 21 sims exit 0 (quests, storage, tick, world, towns, routines, death, status, bonus, mastery, ironman, collection, feats, thieving, camps, zones, styles, ttk, rates, appearance, art); `tools/cloud-test.ts` 12/12 (includes 2 new non-adoption cases that fail on the old code); `tools/layout-check.ts` no hard failures at 7 viewports (it caught one regression from my own CSS edit during closing, fixed); axe audit 17 states x 2 modes. **Not run / not claimed:** any real-Supabase test (host blocked), any physical device, any human playtest.

## 2. Remediation results
| Item | Before | After | Evidence |
|---|---|---|---|
| Phone start layout | avatar occluded 6/6 hit-test points on all portrait phones; 3 overlaps in landscape | 0 occluded, 0 overlaps at 7 viewports; Pack closed, chat 2 lines, checklist compact+dismissible, free playfield 64-79 % | V, screenshots `generated/screens/*-before/after.png`, hit-test not camera inference |
| Offline | not offered; README claimed it | offered, isolated; non-adoption bug fixed | V, D-009 |
| Network (requests/60 s) | idle 193, active 194, social 227, background 195 | 82, 83-88, 130-137, 17-18 | V (mocked), `NETWORK_INVENTORY.md` |
| Invitation latency | trade 0.5 s, chat 1.5 s | 3.8 s, 4.3 s | V |
| Touch/targets/names | 19-23 px controls, unnamed sliders | 28/36 px, named | V |
| Checklist copy | named a non-existent "moor beast" | names Footpads + Cookhouse | V |

## 3. Feature inventory (V)
`FEATURE_INVENTORY.md`: 47 rows; 18 verified, 14 implemented-untested, 8 partial, 2 not built, 1 stub, 2 orphaned, 0 broken. Registry counts are generated (`generated/counts.md`): 710 items, 85 monsters, 16 bosses, 21 skills, 49 quests, 535 furniture pieces.

## 4. Existing V2 plan reconciliation (V)
The unmerged Phase 2 scope was merged into `ROADMAP.md` (D-002); traceability table there. No contradiction found with the vertical-slice choice (D-006).

## 5. Baseline gameplay (V sim / I judgement)
`FIRST_HOUR_ASSESSMENT.md`: excellent first 20 minutes (0.4-min first quest, 4 % walking), weak direction afterwards; no melee weapon in the opening, tools silently become weapons, XP-rate disparity across gathering skills. Quests: 49 quests all completable in a deterministic run (V, `sim:quests`). Combat matrix, economy, skills, weapons audits in `00-baseline-audit.md` and `generated/`.

## 6. Extended session / performance (V on desktop and emulation; O on phone)
`EXTENDED_SESSION.md`: 7 min each, no errors, heap flat after warm-up (+3 MB), DOM/listener growth stepped then flat, saves valid, reload boots. 2-hour soak and any physical measurement: **O**.

## 7. Accessibility and research (V / R)
`ACCESSIBILITY_AUDIT.md` (A1-A10) and `RESEARCH_LOG.md` (R1-R8, all **R**: web search summaries, not full-page reads).

## 8. Updated risk register
| Risk | Level | Evidence | Mitigation / next |
|---|---|---|---|
| Shared Supabase project on a plan that pauses after idle and has no automatic backups; also shared by Idle and Hearthkeep | **High** | R3 (reported), plan unconfirmed | Owner to confirm plan; backup/export path before any schema change |
| Client-authoritative Exchange/trade/hiscores: a modified client can mint gold or post any score | **High** | trust audit (V) | additive SQL package (D-008 follow-up), server-side validation; never claim secure |
| Mobile performance unknown | **High** | no device data (O) | physical checklist; frame budget in UI standard |
| First hour has no direction after minute 20 | Medium | sim + reading (I) | Phase 4 vertical slice quest chain |
| Slam one-shot design (63x2.4 = 151 vs 110 HP) and no monster combat-style field | Medium | combat matrix (V) | Phase 5 decision |
| No old-save fixtures; save-format changes unproven | Medium | (V) absence | Phase 2: build fixtures before any change |
| 35 orphaned items, unreachable monster, thin sinks, amulet loop, late-level unlock gaps | Medium | audits (V) | Phase 5 backlog |
| Pinch-zoom/page-zoom decision and canvas has no text alternative | Medium | A1, A2 | owner decision + Phase 6 |
| Polling still ~1.4 req/s idle per player | Low-Med | V | inbox RPC (needs SQL) |
| Test seams (`?test=1`, `?probe=1`) ship in production | Low | I | gate them behind a build flag before release |
| Starting gold shown as 95 in one browser run vs `STARTING_GOLD = 30` | Low | unexplained (O) | trace the creator/boot path |

## 9. Consolidated executive assessment
Varath World is much more finished than a "V1 prototype": a large, internally consistent content set (all quests completable, validator clean), a sound architecture (pure core, deterministic sims) and a fast, low-friction opening. Its weaknesses are not breadth. They are (1) **trust and operations**, since the shared cloud project is unbacked-up and the economy is client-authoritative; (2) **mobile reality**, the stated primary platform has never been measured on a phone and its first screen was broken until today; (3) **direction**, since the first hour ends at minute 20; and (4) **depth over breadth in skills/items**, since many of the 710 items and 21 skills lack purpose or progression gaps. Adding new content on top of those four would compound them. I recommend V2 spend its first effort on trust, a phone-proven interface and one dense vertical slice, and only then expand.

## 10. Recommended revised V2 roadmap
0. **Close Phase 0 (this package)** after owner answers in `DECISIONS.md` (4 questions).
1. **Phase 1: design bible** (docs only) including the first-hour/second-hour progression, weapon and tool rules, skill-curve targets.
2. **Phase 2: reliability** before content: old-save fixtures, the additive trust-fix SQL (with rollback and Idle/Hearthkeep regression proof), backup path, inbox RPC.
3. **Phase 3: interface foundation** to the UI standard on a real device, text/target floors, unified menu chrome.
4. **Phase 4: vertical slice** at Ironvale + Knuckle Hills: quest chain 2-6, first weapon, shops/workstation menus rebuilt, sound, dungeon, a boss; judged by human playtest, not sims.
5. Phases 5-9 as in `ROADMAP.md`, in the order balance, narrative, endgame, release.
No change to the nine non-negotiables; no spend assumed.

## 11. Material owner decisions
See `DECISIONS.md` "Open owner questions" (zoom lock, Supabase plan, phone check, trust-fix go).

## 12. Outstanding limitations (O)
Physical device; human playtest; real-Supabase behaviour and latency; 2-hour soak; screen-reader testing; contrast measurement; audio audit; two-client presence test; the original IVPF governance/roadmap standard (never found; new docs ratified, D-007).
