---
title: Weapon animation family specification
type: spec
status: draft
created: 2026-12-18
updated: 2026-12-18
---

# 31 - Weapon animation family specification

Design only. Counts come from `docs/v2/generated/animation/audit-summary.json` and `coverage-matrix.json`. Everything labelled "proposal" is a design choice for approval, not a measured fact. Evidence tags: verified, sim, inferred, assumed, outstanding. Audit findings: doc 30. Architecture: doc 33.

## 1. Principles

| Rule | Basis |
|---|---|
| Family = animation, item = look. A family owns poses and timing; an item supplies only the sprite layer drawn on top | verified direction of G-EQ and CP-1 seam (`PlayerDrawReq.gear`) |
| Animation consumes events and ticks. It never changes damage, accuracy, speed or targeting | directive section 3 |
| The attack clock comes from the authoritative weapon speed (`nextActionAt`, `playerSpeed` = mainhand `speed`, else 2400) | verified, `worldCore.ts` |
| The swing is a fixed 460 ms burst inside the longer attack interval; slower weapons idle-hold longer, they do not stretch frames | proposal, matches R3 and `STRIKE_MS` (`render.ts:130`) |
| Legendary items may override look and add effects, never pose timing or family | proposal (policy, section 8) |
| Boss-specific animation waits for the progression framework | governance |

## 2. R3 timing budget (verified, `src/lab/styles/r.ts:45`)

| Phase | Frame | ms | Cue |
|---|---|---|---|
| Prep (anticipation) | 1 | 115 | Weapon draws back, weight shifts |
| Release | 2 | 115 | Fast travel, smear frame |
| Impact | 3 | 115 | Contact pose, hold; hit spark and hitsplat align here |
| Recovery | 4 | 115 | Return to guard |
| Total | 4 | 460 | equals production `STRIKE_MS` |

Hurt: 2 frames at 170 ms. Death: 5 frames at 190 ms. Idle 4 at 420, walk 6 at 72. Facings d/u/l, r mirrored.

## 3. Current state by family (verified)

| Family | Items | Attack styles (options) | Lab R3 | Production class |
|---|---|---|---|---|
| sword | 11 | 4 | weapon kind | generic-insufficient |
| claymore | 7 | 4 | none | generic-insufficient |
| dagger | 9 | 4 | role flag only | generic-insufficient |
| spear | 7 | 4 | role flag only | generic-insufficient |
| hammer | 9 | 4 | none (partial) | inconsistent (`marrow_flail`) |
| bow | 10 | 3 | weapon kind | generic-insufficient |
| staff | 10 | 3 | weapon kind | generic-insufficient |
| unarmed | 0 | 3 | none | generic-insufficient |
| tool (gathering, as weapon) | 23 | 2 | pickaxe kind | generic-insufficient |
| shield | 17 | not an attack family | static | generic-insufficient |
| axe (combat) | 0 | none | none | missing, no data to animate |
| ammo | 7 | n/a | none | generic-insufficient, DEF-19 ammo inert |

Totals: 63 weapon items, 9 attack-style families, 31 options, 0 consumed by the client (verified). 10 weapons lack an explicit `wepType`; the swing family is guessed from the damage type (verified).

## 4. Melee pose sets (proposal)

All melee use the 4-frame shell in section 2. Differences are pose content, not frame count. Item art is layered per frame; the family supplies hand anchors per frame.

| Family | Prep | Release | Impact | Recovery | Speed and weight cue |
|---|---|---|---|---|---|
| sword | Blade raised to shoulder, off-hand back | Diagonal slash, smear | Blade across torso line, brief hold | Return to guard | Medium. Small body lean |
| claymore | Two-hand raise overhead, feet widen | Heavy overhead or wide arc | Deep impact, ground puff, longer hold in frame 3 | Slow lift, shoulders drop | Heavy. Frame 3 hold plus camera nudge (reduced-motion off) |
| dagger | Crouch, blade low and back | Quick forward stab, low smear | Short thrust, arm extended | Snap back | Light. Extra-fast release, minimal body travel |
| spear | Draw back, point forward | Linear thrust | Full reach, tip highlighted | Pull back, reset | Reach. Body shift one pixel forward; hit spark at longer range |
| hammer | Raise overhead, torso arches | Overhead drop | Ground-strike with dust puff | Lean on haft | Heavy and blunt. Distinct from claymore: vertical only, no arc |
| unarmed | Fist cocked | Straight punch | Contact | Return | Light. Alternates left and right on successive swings |
| tool-as-weapon | Tool raised in work grip | Chop | Contact | Return | Awkward. Reuses the life-skill overhead pose (doc 32) |

Reuse: sword, claymore, hammer share the overhead and arc skeleton with different anchors and a hold length (3 poses, 1 shell). Dagger and spear share the thrust skeleton. Proposal, count of authored shells: overhead/arc, thrust, punch, bow, cast = 5.

## 5. Attack-style variants

The core defines 31 options across 9 families (`src/content/weaponStyles.ts`; verified). The client reads none of them. Proposal: a style changes only an additive cue, never the base pose.

| Family | Options | Visual cue (proposal) |
|---|---|---|
| sword | 4 | Stance accents: slash arc, stab line, block flash, lunge step |
| claymore | 4 | Wide arc vs overhead vs guard vs reaping sweep |
| dagger | 4 | Flicker stab, off-hand slash, low sweep, backstab step |
| spear | 4 | Thrust, sweep, set-and-brace, long reach |
| hammer | 4 | Overhead, side swing, guarded stance, ground slam |
| bow | 3 | Quick draw, full draw, steady aim |
| staff | 3 | Cast poke, sweep, defensive ward stance |
| unarmed | 3 | Jab, hook, guard |
| tool | 2 | Chop, careful swing |

Required event (missing today): swing-started carrying family and option id. Without it the client can only read the equipped weapon, not which option the player chose (verified gap; see doc 33).

## 6. Shield and block reactions

17 shields exist (verified); shield art is drawn via `gearLook.shieldShape` and is static.

| Moment | Pose and cue (proposal) |
|---|---|
| Idle | Shield held in off-hand, small bob with walk |
| Hit absorbed (reduced damage) | 2-frame brace: shield rises, one-pixel recoil, spark on shield edge |
| Hit taken with no shield | Standard hurt (2 frames, 170 ms) |
| Block is never shown unless the DAMAGE event shows reduction or a block flag | Core owns outcome (event gap: no block flag today) |

## 7. Ranged and magic

| Item | Spec (proposal unless stated) |
|---|---|
| Bow draw | Prep 115 ms: nock and draw; release frame: string snap; impact frame: follow-through; recovery: lower bow |
| Aim hold | While the target is engaged between shots, idle-with-bow pose (looped) |
| Projectile | Launches from the release frame, but the `DAMAGE` event arrives at impact time. Presently the arrow spawns at the DAMAGE event and flies 170 ms afterwards (S3, `loop.ts:2404`). Fix by pre-spawning at the swing-started event, with flight time derived from distance, or by shortening the visual so it finishes at the event |
| Ammo type | Visual arrow variant by ammo item; 7 ammo items (DEF-19: ammo is inert in core, so cosmetic only until fixed) |
| Staff cast | Prep: raise staff; release: gesture; impact: bolt or glow at target; recovery: lower |
| Spell kinds | attack 3 (generic), blessing 5, curse 1, enchant 1, heal 1, kindle 1, teleport 1, ward 1 (7 of 8 kinds missing, verified) |
| Gesture families | Bolt (attack), Raise (blessing, heal, ward), Point (curse, kindle, enchant), Circle (teleport). 4 authored gestures cover 8 kinds |
| Spell effects | Colour-coded glow from the kind, particle burst at target. Cast event with spell id is missing; today only a LOG event exists (doc 33) |

## 8. Layering and legendary policy

| Layer order (back to front) | Source |
|---|---|
| Base body | Family pose (skeleton) |
| Equipment: legs, torso, head, cape | Item look per frame |
| Weapon and off-hand | Item look, family anchors |
| Cosmetic overlay and effects | Cosmetic slot, legendary glow |

| Policy | Rule |
|---|---|
| Item look | Authored once per item as a sprite sheet keyed to the family anchor set; no per-item animation code (directive section 3) |
| Legendary override | May replace weapon sprite, add trail and idle glow, and a unique sound; may not alter pose timing, family, hitbox or DAMAGE sync |
| Mismatch | An item with disagreeing derivations (`marrow_flail`: hammer vs sword swing) must declare one explicit `wepType` before CP-5; the 10 items with no explicit `wepType` need the same |
| Tool display | Gathering tool in hand is a visual overlay that must not mutate equipment (doc 32, DEF-20) |

## 9. Sync rules

| Rule | Reason |
|---|---|
| Swing start is triggered by the authoritative attack tick or a swing-started event, not by reading `nextActionAt - now` against wall time | S1: wall clock and `tickNow` diverge after a stall |
| Impact frame (frame 3) aligns with the DAMAGE event within one tick; if the event arrives with no preceding swing, play a compressed impact-only frame | sim: intent-start offset 400 ms in P2 |
| Animation never retries or delays damage | directive section 3 |
| After a stall greater than 2 ticks, drop to the latest state; do not replay missed swings | sim: lag 19000 ms after 20 s stall |
| Eating delays the next swing (`EAT_DELAY_MS` 1800) | verified; show eat pose, not a swing |
| Duel UI consumes the same families later (own clock at 600 ms) | outstanding |

## 10. Validation per family

Codes: GF golden-frame hash per frame, SEQ event-sequence replay, SIM harness check, VIS owner review on device. Each family has one test of each kind that applies.

| Family | Validation test |
|---|---|
| sword | GF: 4 poses x 3 facings hash; SEQ: swing-started then DAMAGE within 1 tick yields impact frame 3 at the event |
| claymore | GF plus: frame 3 hold longer than sword; SEQ: speed change mid-fight does not alter 460 ms burst |
| dagger | SIM: faster weapon speed produces more swings per minute with identical frames |
| spear | GF: reach anchor at frame 3 matches item hand anchor |
| hammer | SEQ: `marrow_flail` resolves to a single declared family, test fails on disagreement |
| bow | SEQ: projectile arrives at or before the DAMAGE event (fix for S3) |
| staff | SEQ: cast event with spell id picks the right gesture for each of the 8 spell kinds |
| unarmed | GF: alternating fists, left and right |
| tool | SEQ: equipping a gathering tool leaves the weapon unchanged (DEF-20 regression) |
| shield | SEQ: block pose only on events with reduced damage or a block flag |

## 11. Phase placement

| Item | Phase |
|---|---|
| Melee, bow, staff families, hurt, death (weapon rows) | CP-5 (12 weapon-family rows, 31 attack-style rows) |
| Spell kinds 8 rows | CP-10 |
| Ammo variants | CP-10 |
| Boss-specific poses | CP-6, waits on progression framework |

Slice scope (CP-2) must include sword, spear, bow and one staff or magic cast (directive section 19); claymore, dagger, hammer and the remaining spell kinds follow in CP-5.

Physical-device acceptance remains outstanding for every row.
