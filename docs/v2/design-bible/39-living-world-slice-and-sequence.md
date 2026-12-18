---
title: "V2 Design Bible 39 - Living-world slice and implementation sequence"
type: spec
status: draft
created: 2026-12-18
updated: 2026-12-18
---

# 39 - Living-world slice and implementation sequence

Design only. PROPOSALS, not decisions; this chapter authorises nothing. Evidence tags: verified, sim, inferred, assumed, outstanding, emulation, proposal. Facts come from `docs/v2/generated/living-world/slice-checklist.json` (21 items, all mapped to a CP phase) and the other living-world JSONs (`tools/living-world-audit.ts`, `--self-test` 41/41). Directive section 19 to 21, `D-034` in `DECISIONS.md`. Phase names: CP-0 to CP-10 are Conversion Plan section 4 phases; RM-1, RM-2, RM-4 are the roadmap items in Conversion Plan section 9.1; V2 Roadmap phases are 0 to 9. IVPF compliance is not claimed; Varath World gates G-EQ, G-CAP, G-DEF01, G-OCC, G-IVPF, G8 and G14 are unchanged.

## 1. Governance boundary

| Rule | Source |
|---|---|
| No implementation of living-world features before G14 or an explicit, recorded owner exception | `D-034`, `D-026`, `IVPF_RECONCILIATION` section 3 |
| Design, audit, planning and G14 readiness work only | `D-034` |
| R3 art direction is not reopened | `D-015` |
| No duplicate animation or gameplay engine; the renderer consumes gameplay state | directive section 3 |
| No boss or equipment specific animation before the progression framework (G-EQ, G-CAP) | `D-034` |
| No spend; no purchased or commissioned assets | directive section 15 |
| This is the initial demonstration scope, not the full production inventory | directive section 19 |

## 2. Slice checklist with acceptance criteria

Slice region: Knuckle Hills and Ironvale, rectangle x142-217, y152-214 (farmland 57%, city 22.6%, hills 17%, coast 3.3%, verified). The slice shows clear, cloudy, rain, mist and wind; snow, ash and fog-heavy biomes wait for CP-8. Metrics are proposals.

| # | Directive item | CP | Acceptance metric | Dependency |
|---|---|---|---|---|
| 1 | Idle and movement animations | 5 | 4 facings; idle 4 frames, walk 6 frames; pixel-diff determinism 0 | none for base; G-EQ for worn gear |
| 2 | Distinct mining animation | 4 | 6-beat sequence recognisable in a blind frame-strip test (3 of 3 reviewers), silhouette distinct from forestry | ch.32 |
| 3 | Distinct fishing animation | 4 | cast, wait, bite, reel, catch map 1:1 to existing core events; no timing change | none |
| 4 | Distinct forestry animation | 4 | as mining; falling leaves within emitter caps | none |
| 5 | Representative crafting and smithing | 4 / 7 | forge, anvil and one bench animate; sparks within caps; light active only while working | none |
| 6 | Sword combat | 5 | attack 4 frames at 115 ms; hit frame within 1 frame of the core hit event; zero change to combat maths | ch.31; G-EQ for named weapons |
| 7 | Spear combat | 5 | tip extends at least 1 tile in facing; same sync metric | G-EQ |
| 8 | Ranged combat | 5 (projectile art 10) | draw, aim, release, recovery; projectile spawn within 1 frame of release | DEF-19 (ammo inert) fixed first or documented |
| 9 | Representative magic | 5 (effects 10) | one cast gesture, one bolt, one impact; flash alpha inside the cap | none |
| 10 | Damage and defeat feedback | 10 (frames in 5) | hurt 2 frames, death 5 frames; shake and flash obey the accessibility settings | none |
| 11 | Animated water | 3 | 4-frame loop, global phase, no new per-frame allocation, no 24 px lattice at 1x | none (lab loop exists) |
| 12 | Moving foliage | 2 | frame cadence follows wind intensity; amplitude at most 1 native px; stops at reduce-motion | LW-1 |
| 13 | Wind | 2 then 10 | one shared `WindState`; no consumer owns a private wind variable; O(1) per frame | none |
| 14 | Rain | 2 then 10 | slant follows wind; splashes anchored to ground and water; visibility audit with rain passes | LW-3 |
| 15 | Day and night transitions | 2 | continuous cycle drives the 3-state lab grade; continuity at most 0.1 per second (sim 0.0314); windows and fires follow `litWindows` | calibration decision |
| 16 | Lit windows and campfires | 2 / 7 | windows lit per mapping; lights at most 24 in view; none on depleted or inactive things | none |
| 17 | Ambient NPC behaviour | 5 | anchor-window tests pass for all 72; every A0 NPC reachable at all 2,400 sampled phases | quest set |
| 18 | Appropriate wildlife | 2 (art 6) | caps respected; no decorative fauna clickable; critters distinct from huntables | none |
| 19 | Representative environmental audio | 10 (mixer and 4 weather beds in slice) | independent music, ambient and effects sliders; unlock on first gesture; 0 external files | provenance register |
| 20 | Mobile performance | 2 | increment at most 1.0 ms at 4x emulation; at least 50 fps for 60 s; physical phone outstanding | owner phone, G8 |
| 21 | Accessibility controls | 9 (wiring from 2) | all 10 controls present, persisted, honoured by canvas; flash at most 2 per second by schedule sim | none |

## 3. Production dependencies

| Dependency | Needed by | State |
|---|---|---|
| `ArtProvider` seam and integer-scale blit (CP-1) | everything visual | Phase 1 seam unsigned (`D-026`); outstanding |
| Frame and animation spec (ch.33) | items 1, 6 to 10 | other worker (file present in the working tree, uncommitted; not reviewed here) |
| Weapon and life-skill families (ch.30 to 32) | items 2 to 9 | other worker |
| Equipment layering contract (G-EQ) | worn gear, named weapons, bosses | outstanding |
| Content-count budget (G-CAP) | mass equipment and boss art | outstanding |
| DEF-01 ore visibility (G-DEF01) | CP-4 acceptance | outstanding; baseline ore 6 of 10 pass |
| DEF-08 mitigation (G-OCC) | CP-2 acceptance | outstanding |
| DEF-19 ranged ammo inert | item 8 | outstanding |
| Day/night calibration decision (night 0.46 production vs 0.70 lab) | item 15 | owner decision at CP-2 |
| Provenance register | item 19 | to be created when needed |
| Owner phone and test session | items 20 and parts of 21 | outstanding (G8) |

## 4. Sequence mapped onto CP and RM phases

Sub-steps are named LW-0 to LW-8 so they sit inside existing numbers and do not renumber anything.

| Step | Content | Inside | Entry gate | Exit evidence |
|---|---|---|---|---|
| LW-0 | This design set merged and the audit generator kept in CI; defects listed to owners | G14 readiness (now) | none (design only) | JSON regenerated, `--self-test` passes |
| LW-1 | `WindState` and `AmbientState` in lab only, frame cadence tied to wind | CP-2 | G14 or owner exception; CP-1 signed | determinism test, toggle rate test, atlas unchanged |
| LW-2 | Day/night mapping and lit windows, calibration decision | CP-2 | LW-1; owner decision | continuity at most 0.1/s; visibility audit clear |
| LW-3 | Weather clock and per-biome table, clear/cloudy/rain/mist in the slice | CP-2 | LW-2; G-OCC | chain checks (0 illegal blends), visibility with weather, emulation at 4x within 1.0 ms |
| LW-4 | Animated water, crops and ripples | CP-3 / CP-4 | CP-3 | no per-frame allocation |
| LW-5 | NPC poses and anchor tests, critter and decorative fauna caps | CP-5 / CP-6 | quest set stable; ch.33 accepted | anchor tests green, caps asserted |
| LW-6 | Audio mixer, weather beds, provenance register | CP-2 mixer, CP-10 full | LW-3 | bus tests, visibilitychange suspend test |
| LW-7 | Accessibility wiring (canvas reads reduce-motion, flash, shake, intensity) | CP-2 wiring, CP-9 UI | none | 10 controls honoured; schedule sim |
| LW-8 | Remaining regions and weather (snow, ash, fog heavy), effects, soak, physical phone | CP-8 / CP-10 | G8 owner step | soak with weather; device results recorded or listed outstanding |

RM mapping: LW-0 sits under RM-1 (design bible); RM-2 (reliability) is independent; slice work LW-1 to LW-3 belongs to the combined CP-2 / RM-4 slice and must not start before G14 or an owner exception. IVPF game-track gates G1 to G23 and `G-IVPF` apply unchanged; none is claimed.

## 5. What waits on progression decisions

| Item | Waits on | Why |
|---|---|---|
| Named-weapon swing arcs, boss attack tells | G-EQ, G-CAP, ch.10 to 13 | avoid rework when the equipment ladder and boss ladder settle |
| Worn-equipment overlays on animated poses | G-EQ | layering contract |
| Life-skill tool variants per tier | ch.21 profession equipment | tier count not final |
| NPC role poses that depend on quest givers | quest set | anchor classes derive from it |
| Weather-aware gameplay effects (section 7 of ch.36) | ch.20 to 23 decisions | any odds change is a balance matter |
| Region weather beyond the slice | CP-8 region conversion | art for snow, ash needs the terrain set |

None of these blocks the generic wind, weather, day/night, water and audio mixer work, which is why those lead the sequence.

## 6. Open decisions for the owner

| Decision | Options | Recommendation |
|---|---|---|
| Night grade | production 0.46 or lab 0.70 | take the lab grade with lit windows; confirm on a phone |
| Heartmoor rain | none (production) or widened | widened; matches bog canon |
| Lightning default | Normal 0.08 or Dim 0.04 | Normal, Dim under reduce-motion |
| Weather window | 120 s | keep |
| Provenance register path | `docs/v2/AUDIO_PROVENANCE.md` | create when the first external file is proposed |

## 7. Defects and risks found by the audit (for owners; not fixed here)

| Item | Location |
|---|---|
| Reduce-motion does not reach the canvas; shake and lightning ungated | `hud.ts:81`; `loop.ts:1057, 1076, 1309`; `render.ts:2727` |
| Production lightning above the flash bound at night (alpha 0.16 vs bound 0.119) | `render.ts:2727` |
| Duplicate `DAY_CYCLE_MS` | `audio.ts:41` vs `worldCore.ts:5898` |
| No shared wind; production trees static; rain slant constant | `render.ts:367, 2683` |
| `cr_heron` drawn as a crow | registry |
| Butterflies uncapped (up to 26 per view) | `render.ts` `BUTTERFLY_COUNTRY` |
| Audio has no background suspend and no weather sounds | `audio.ts` |
| Lab headroom is 1.06 ms at 4x night, 6x is below 50 fps | `lab-perf-0_5c-after.json` |
