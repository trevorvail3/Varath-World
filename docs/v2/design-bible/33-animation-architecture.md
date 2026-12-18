---
title: Animation architecture
type: spec
status: draft
created: 2026-12-18
updated: 2026-12-18
---

# 33 - Animation architecture

Design only. Evidence in `docs/v2/generated/animation/audit-summary.json` and `coverage-matrix.json`. Budgets are labelled proposals; none is measured. Evidence tags: verified, sim, inferred, assumed, outstanding. Related: doc 30 (audit), 31 (weapons), 32 (life skills), `docs/v2/CONVERSION_PLAN.md`.

## 1. Goals and constraints

| Constraint | Source |
|---|---|
| Animation consumes gameplay state and events; never a second source of truth | directive section 3 |
| No second gameplay engine, no engine replacement, no spend | directive section 21 |
| Fits the CP-1 art seam (`src/client/art/provider.ts`) and R3 sprite caching | CONVERSION_PLAN |
| Reusable families, deterministic state machines, authored poses, cached sprites; no per-item code | directive section 3 |
| Reduced-motion and accessibility honoured on canvas | directive; verified gap: 0 canvas references today |

## 2. The seam today (verified)

| Item | Fact |
|---|---|
| `ArtProvider` hooks | `drawObject(ObjectDrawReq, legacy)`, `drawPlayer(PlayerDrawReq, legacy)`, `blitTerrainChunk(TerrainBlitReq)` |
| Providers | `LegacyArtProvider` default; `SeamArtProvider` (`?art=seam`) counting pass-through |
| Allocation | Scratch request objects reused per frame |
| `PlayerDrawReq` fields | `action`, `gear`, `facing`, `mount`, `moving` |
| Gap | No hook for monsters, NPCs, effects or weather; `drawMonster`, `drawNpc` and the weather pass live in `render.ts` |

Proposal: add monster and NPC hooks in the same style as `drawPlayer` (scratch request, legacy fallback). This is CP-1 follow-on work and needs separate authorisation.

## 3. Layers

| Layer | Responsibility | Owns gameplay truth? |
|---|---|---|
| Core (`worldCore.ts`) | State, tick, events | Yes |
| Client event adapter (`loop.ts` `handleEvents`) | Turns events into animation intents | No |
| Animation state machine (new, pure) | Chooses family, clip, frame from (state, events, tick time) | No |
| Family registry (new, data) | Clip, frame counts, anchors, cue timing per AF-* id | No |
| Sprite cache / atlas | Pre-rendered frames keyed by spec | No |
| Art provider | Draws the chosen frame | No |

The matrix `family` column already assigns an AF-* id to every row (examples: AF-COMBAT-SWORD, AF-GATHER-ROCK, AF-CRAFT-ANVIL, AF-ENV-TREE, AF-BOSSFX).

## 4. State machine

Per actor, one active state. States (proposal): Idle, Walk, Run, Work (gather or craft), Attack, Cast, Hurt, Stun, Dead, Interact, Mount. Missing today: run, stun, death (verified).

```
Idle <-> Walk <-> Run
Idle/Walk -> Work   (gather or craft intent accepted)
Idle/Walk -> Attack (swing-started or engage)
Attack -> Idle      (cycle end)
any -> Hurt         (DAMAGE on actor)          [non-blocking overlay on Work/Attack except if stunned]
Hurt -> prior state (after 2 frames)
any -> Stun         (stunnedUntil > now)
any -> Dead         (PLAYER_DIED / MONSTER_KILLED)
Dead -> Idle        (PLAYER_RESPAWNED / OBJECT_RESPAWNED for monsters via respawn)
```

### 4.1 Rules

| Rule | Detail |
|---|---|
| Determinism | State = pure function of (previous state, event list for this tick, tick time). No `Math.random`, no `Date.now()` in the machine. Seeded variation derives from actor id and tick |
| Time base | Discrete `tickNow` (600 ms per tick) for gameplay-aligned cues; render time only interpolates frame index inside a clip |
| Priority | Dead > Stun > Hurt > Attack/Cast > Work > Interact > Run > Walk > Idle |
| Interruption | Higher priority cancels lower at the next frame boundary (at most 115 ms); a cancelled Work or Attack emits no completion cue |
| Hurt | A DAMAGE event never cancels Dead; Hurt resolves to the prior state |
| Transitions | Hard cut for Attack and Hurt; 2-frame blend for Idle, Walk, Run |
| Stall | If render time exceeds the last tick by more than 2 ticks, snap to the current state and skip missed clips (sim: lag 19000 ms after a 20 s stall) |
| Per-actor phase | Walk phase starts at actor spawn plus id hash; replaces the global `now/110` clock (S5) |

## 5. Inputs: events today vs missing

World events: 39, all handled in `loop.ts` (0 unhandled; verified). Mapping of existing events:

| Existing event | Animation use |
|---|---|
| DAMAGE | Hurt, impact frame, hitsplat, projectile (see issue S3) |
| MONSTER_KILLED, PLAYER_DIED, PLAYER_RESPAWNED | Dead, respawn |
| XP_GAINED, ITEM_GAINED, PICKED_UP, RARE_DROP, RICH_FIND | Completion cues |
| OBJECT_DEPLETED, OBJECT_RESPAWNED | Resource state |
| HOOKED_FISH, FISH_LANDED | Fishing beats |
| LEVEL_UP, QUEST_*, ACHIEVEMENT, COMPANION_FOUND | Celebration effects |
| HEALED | Heal effect |
| WORLD_BOSS_MOVED, CONTAINER_OPENED | World effects |
| OPEN_* (13 types) | Interaction poses, not required |

| Missing input | Needed for | Evidence |
|---|---|---|
| Per-roll gather outcome (success/fail) | Failure cues | verified: failed roll is silent (`worldCore.ts:6332`) |
| Swing-started with weapon family and attack option id | Weapon and style animation | verified: client reads 0 of 31 options |
| Special-used | Special flourish | verified: LOG only |
| Cast with spell id | Spell gestures (8 kinds) | verified: LOG only |
| Theft result | Thieving beats | verified: `attemptTheft`, `worldCore.ts:3844` |
| Eat and drink | Eat pose | verified: no event |
| Obstacle traversal | Agility | state `player.agilityHop` exists, client ignores it |
| Craft step and burn | Station beats, burn smoke | verified |
| Damage source id, projectile type, style | Correct projectile origin and type (S3) | verified: DAMAGE has none |
| Tick stamp on events | Align cues to the tick (S1) | verified: none |
| Block flag | Shield reaction | verified: none |

Adding events changes `src/core/`, which is outside this task; each addition needs separate authorisation. The client must degrade to today's behaviour when an event is absent.

## 6. Family registry

| Field | Meaning |
|---|---|
| id | AF-* family id (from the matrix) |
| clips | name, frame count, ms per frame, loop flag |
| anchors | per-frame hand, head, feet points for equipment layering |
| cues | per-clip event frames (impact, release, completion), sound id, particle id |
| reduced | static fallback frame per clip |
| budget | max particles, max frame count |

The 249 matrix rows map to 146 distinct AF-* ids (checked by a one-off query of `coverage-matrix.json`; the generator does not emit this count). Most are per-object-kind or per-creature-class ids; the authored pose shells they share are far fewer (docs 31 and 32).

## 7. Layering order

| Order | Layer |
|---|---|
| 1 | Shadow |
| 2 | Mount (if any) |
| 3 | Base body (family clip, facing) |
| 4 | Equipment per slot (legs, torso, head, cape), anchored per frame |
| 5 | Weapon and off-hand (item look on family anchors) |
| 6 | Cosmetic and legendary overlays |
| 7 | Tool-in-hand overlay (visual only, never written to equipment) |
| 8 | Effects (hit spark, glow, projectile) |

Item look is a sprite sheet per item keyed to the family anchors; family is animation, item is look (doc 31).

## 8. Sprite caching and atlas

| Item | Design |
|---|---|
| Key | R3 pattern `c|spec|anim|frame|dir`, where spec = hash of (body, equipment looks, palette) |
| Facings | d, u, l authored; r mirrored at draw (verified in the lab) |
| Frames per actor | idle 4 + walk 6 + attack 4 + hurt 2 + death 5 = 21 per facing, 63 for 3 facings (verified from lab frame counts; arithmetic derived from the summary) |
| Lazy build | Frames render on first use, then reused; LRU eviction |
| Atlas | Bake per spec into pooled atlas pages; static-prop and terrain atlases separate |
| Quality tier | Lab "Low" drops additive glow and motes (verified); keep this in production |
| Build-time | Golden hashes per frame from a headless render (section 11) |

## 9. Budgets (proposals; assumed, not measured)

| Budget | Proposed limit | Rationale |
|---|---|---|
| Frame time on target phone | 16.7 ms at 60 fps; animation share under 4 ms | assumed |
| Live particles | 150 mobile, 400 desktop | assumed |
| Animated props on screen | 60, drop to 2-frame or static beyond | assumed; lab has 22 animated kinds |
| Cached sprite memory | 64 MB mobile | assumed |
| New draw calls from animation | 0 net; stay on the canvas path | assumed |
| Weather and ambient particles | Part of the 150 particle budget | assumed |

Measurement is outstanding: physical-device runs on a low-end phone are required and are not done.

## 10. Reduced motion and accessibility

| Setting | Behaviour (proposal) |
|---|---|
| Reduced motion | Skip walk bob and idle, show static pose per action, keep cue frames (impact, completion) as single-frame flashes, disable screen shake, weather becomes static tint |
| Today | HUD CSS class only; 0 canvas references (verified) |
| Source | `prefers-reduced-motion` plus a game setting |
| Photosensitivity | No flashes over 3 per second; lightning and boss telegraphs are capped |
| Colour independence | Boss telegraphs use shape and outline as well as red |
| Audio | Every key cue has a visual cue and vice versa; mute and per-channel volume |
| Tool and style information | Never conveyed only by animation |

## 11. Determinism and golden frames

| Test | Method |
|---|---|
| Golden frame | Render each clip frame headlessly from a spec, hash pixels; any change shows as a hash diff (code GF) |
| Sequence replay | Feed a recorded event list through the state machine; assert the (tick, state, frame) list (code SEQ) |
| Sim | Harness runs the core with a seeded RNG, replays the events, and asserts animation alignment (code SIM; see probes P1 to P3 in doc 30) |
| Generator | `tools/animation-audit.ts --self-test` has negative controls for the registry parsers, binding drops and the sim probes (executed) |
| Visual | Owner review on device (VIS) |

## 12. What not to build

| Do not build | Reason |
|---|---|
| A second combat or gather clock in the client | Duplicates truth; the S1 to S3 defects arise from this |
| Per-item animation code | Directive section 3 |
| Client-side damage or accuracy | Core is authoritative |
| Retries or delays of core outcomes for animation | Animation follows the result |
| A new rendering engine, WebGL rewrite or physics | No engine replacement |
| Per-boss animation now | Waits for the progression framework |
| A second source for weapon family | Single `wepType` per item (see marrow_flail) |
| Duplicated literals such as 2400 | Read `COMBAT.playerMeleeSpeed` |

## 13. Migration order

| Step | Content | Phase |
|---|---|---|
| 1 | Pure state machine and registry behind the seam, legacy fallback intact | CP-1 follow-on |
| 2 | Player clips: idle, walk, run, attack, hurt, death with R3 timing | CP-5 |
| 3 | Gather and station clips (doc 32) | CP-5 |
| 4 | Monster hook, creature classes, humanoid fix (27 lunge-only humanoids) | CP-6 |
| 5 | Object and environment animation (22 lab prop kinds, water 4 frames) | CP-7 |
| 6 | Weather, ambient and effects (13 biome profiles) with server-synchronised windows | CP-10 |
| 7 | Event additions in core (section 5), authorised separately | with 2 to 6 |

Slice (CP-2) scope per directive section 19: idle and move, mining, fishing, forestry, representative crafting, sword, spear, ranged, one magic, hurt and defeat, water, foliage, wind, rain, day and night, lit windows and campfires. 81 matrix rows fall inside the slice rectangle.

## 14. Acceptance (measurable)

| Check | Pass condition | Status |
|---|---|---|
| Matrix coverage | 0 rows with no phase or validation | checked once by a one-off query: 0 rows lacking either; not a generator assertion |
| Weapon clip sync | Impact frame within one tick of DAMAGE across SEQ replays | outstanding |
| Stall recovery | After a 20 s stall the visual state equals the core state within one tick | outstanding (sim shows a 19000 ms lag today) |
| Golden frames | All hashes stable across two builds | outstanding |
| Reduced motion | No looping canvas animation when enabled | outstanding |
| Budgets | Section 9 limits met on a physical low-end phone | outstanding |
