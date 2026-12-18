---
title: "V2 Design Bible 37 - Audio framework"
type: spec
status: draft
created: 2026-12-18
updated: 2026-12-18
---

# 37 - Audio framework

Design only. PROPOSALS, not decisions. Evidence tags: verified, sim, inferred, assumed, outstanding, proposal. Facts come from `docs/v2/generated/living-world/audio-audit.json` (source scan of `src/client/audio.ts`, `prefs.ts`, `hud.ts`, `loop.ts`; generator `tools/living-world-audit.ts`, `--self-test` 41/41). Directive section 15. No spend, no purchased assets, no implementation before G14 or an explicit owner exception. Audio behaviour on a physical phone is outstanding.

## 1. Audit of `audio.ts` (verified)

| Item | Finding |
|---|---|
| Engine | procedural WebAudio only; 0 external audio files |
| Sound effects | 32 ids: hit, miss, bow, magic, kill, hurt, death, chop, mine, splash, sizzle, smith, craft, brew, dig, vault, pray, rustle, gather, levelup, quest, achieve, teleport, pickup, heal, drink, coin, bank, equip, ui, open, error |
| Scenes | 9 keys: hills, city, greyoak, spine, marrow, ashfen, heartmoor, redrun, menu |
| Creature voices | 12: wolf, boar, bear, cat, small, insect, serpent, undead, brute, human, orc, dragon |
| Footsteps | 5 surfaces: grass, stone, sand, wood, water |
| Private ambient voices | 16 (birdChirp, owlHoot, cricket, caveDrip, bubble, frogCroak, gullMewl, woodpecker, squirrelChitter, distantHowl, cicadaShimmer, ravenCaw, batFlutter, fishJump, cityHammer, distantToll) |
| Buses | sfx 1.0, ambient 0.8 (0.4 indoors), music 1.7: fixed, only master volume and mute are user controls |
| Preference keys | `varath-audio-vol`, `varath-audio-mute` only |
| Unlock | `pointerdown`, `keydown`, `touchstart` |
| Background tab | no handling: no suspend, timers keep running (verified absence) |
| Weather link | none: no rain, thunder or fire loop; production draws rain, audio ignores it |
| Day cycle constant | `audio.ts:41` duplicates `DAY_CYCLE_MS = 420000` instead of importing `worldCore.ts:5898` (drift risk, defect) |
| Timing | swing sound fires at hit resolution as `miss`; no wind-up or release sound |
| Skills without a sound | survivalist, bounty, thieving, vitality, edge, vigour, ward, draw |
| Skills mapped | forestry chop, mining mine, fishing splash, hunter rustle, smithing smith, cooking sizzle, crafting craft, herblore brew, construction craft, woodcraft craft, farming dig, agility vault, faith pray |

Per-scene load (beds / interval timers / drones): city 2/2/0, greyoak 1/6/0, spine 2/0/0, marrow 0/2/0, ashfen 2/2/0, heartmoor 1/4/0, redrun 1/3/0, hills 1/4/2, menu 1/0/2.

## 2. Directive section 15 coverage (verified)

Present 8, partial 9, missing 4.

| Category | Status | Existing | Gap |
|---|---|---|---|
| Weapon swings | partial | `miss` at resolution | per-family swing at wind-up |
| Impacts | partial | `hit` | per damage type and material |
| Shield blocks | missing | none | block thud, parry |
| Spellcasting | partial | `magic` | per-school cast and impact |
| Bows, projectiles | partial | `bow` (release) | draw, whoosh, arrow impact |
| Mining | present | `mine` | ore type variants optional |
| Forestry | present | `chop` | tree fall |
| Smithing | present | `smith` | quench, bellows |
| Fishing | partial | `splash` | cast, bite, reel |
| Cooking | present | `sizzle` | none |
| Crafting | present | `craft` | shared with construction, woodcraft |
| Footsteps | present | 5 surfaces | snow, mud |
| Water | partial | city fountain, river rush | lake lap, waterfall |
| Wind | partial | spine, greyoak, hills beds | not weather driven |
| Rain | missing | none | light, heavy, on roof |
| Thunder | missing | none | distant, near |
| Fire | missing | none | campfire, forge, torch loops |
| Wildlife | present | 5 scenes | density by time |
| Settlement ambience | partial | city only | other towns |
| Dungeon ambience | partial | marrow | other dungeons |
| Night ambience | present | 4 scenes | none |

## 3. Event to sound mapping (proposal)

Audio consumes gameplay events and the world clock. It never decides outcomes. A generator check that every section 15 category has a mapped trigger is a proposed addition.

| Category | Trigger (existing event or clock) | Sound source | Timing |
|---|---|---|---|
| Weapon swing | attack animation wind-up beat (animation event from ch.31) | procedural swish per family (blade, spear, blunt, unarmed) | at wind-up, not resolution |
| Impact | hit event with damage type | thud plus material layer | at hit frame |
| Shield block | block outcome in combat result | short metal or wood clack | at hit frame |
| Spell | cast beat, then impact event | filtered noise plus tone per school | cast and impact |
| Bow | draw beat, release, impact | creak, twang, thunk | on beats |
| Mining, forestry, smithing, fishing, cooking, crafting | skill action beat from animation | existing id, plus fishing cast and reel, tree fall, quench | on beats |
| Footsteps | movement tick plus tile surface | existing 5 plus snow | on step frames |
| Water | region plus tile adjacency | bed per scene; lake lap near shore | continuous |
| Wind | `WindState` intensity (ch.34) | filtered noise, gain by I | continuous |
| Rain, thunder | weather blend (ch.35) | noise bed (light, heavy), roof variant indoors; thunder at flash plus 0.3 to 2 s | continuous / lightning schedule |
| Fire | visible fire emitter | crackle loop, gain by distance, ducked in rain outdoors | continuous |
| Wildlife | decorative fauna spawn (ch.36) and clock | existing voices; time-of-day density | on spawn |
| Settlement | settlement id plus phase | murmur, hammer, toll | by phase |
| Dungeon | region id | drone, drips, bats | continuous |
| Night | clock | crickets, owls, howls | by phase |

## 4. Bus architecture

| Bus | Content | Default gain | Control |
|---|---|---|---|
| Music | scene music | 1.7 internal | independent slider, new key |
| Ambient | weather beds, wind, water, fire, wildlife, settlement | 0.8 (0.4 indoors) | independent slider, new key |
| Effects | combat, skills, UI, footsteps | 1.0 | independent slider, new key |
| Master | sum | existing `varath-audio-vol` | kept |

New preference keys follow the `varath-` pattern (proposal). Per-bus mute is stored beside the global mute. Ducking: music drops 30% during level-up and quest jingles (proposal; unmeasured).

## 5. Autoplay, mobile and lifecycle rules

| Rule | Detail | Tag |
|---|---|---|
| Unlock | create context on the first user gesture; resume on every gesture until `running`; keep the existing three events | proposal |
| iOS unlock via `pointerdown` and `touchstart` | likely sufficient but unverified | inferred / outstanding (physical device) |
| Background tab | on `visibilitychange` hidden: suspend the context and stop interval timers; on visible: resume | proposal; gap is verified |
| Interruptions (call, other app) | handle `statechange` to `interrupted`, resume on gesture | proposal / outstanding |
| No extra requests | no audio network fetch; 0 external files today and kept | verified / proposal |
| Voice cap | at most 16 concurrent one-shots; ambient loops at most 6 sources | proposal, unmeasured |
| Constant | import `DAY_CYCLE_MS` from core instead of duplicating | proposal fix for the drift defect |

## 6. Synchronisation with gameplay events

| Principle | Detail |
|---|---|
| Source of truth | gameplay events and the world clock; audio is a pure consumer |
| Alignment | animation event frames drive the sound call (one table shared with ch.33), so the sound lands within one animation frame of the visible beat (115 ms combat frame, proposal) |
| Authority | no sound is played for an outcome the engine has not emitted; a block sound only on a block result |
| Latency | scheduled with `AudioContext.currentTime` plus a small look-ahead; mobile output latency is outstanding |
| Determinism | thunder and lightning share the same schedule from ch.35 |

## 7. Sources and provenance

Procedural synthesis only unless provenance is recorded. No purchase, commission or paid service is authorised, and a new paid or licensed sound requires an owner decision with a recorded source and licence before it enters the build.

Provenance register (proposal), one row per sound or sample in `docs/v2/AUDIO_PROVENANCE.md` when the first non-procedural file is proposed:

| Field | Meaning |
|---|---|
| id | the sound id in code |
| origin | procedural (function name) or external |
| author | who made it |
| source URL | where it came from |
| licence | name and URL |
| obtained | date, by whom |
| attribution text | required wording, if any |
| modifications | edits made |
| approver | owner decision reference |
| file hash | sha256 if external |

All 32 current effects and 16 ambient voices are procedural (verified: no audio file in the repo build), so the register starts empty.

## 8. Toggles

| Control | Behaviour |
|---|---|
| Ambient sounds | on/off and slider, applies to weather, fire, wildlife, settlement |
| Reduced | removes thunder boom and high-frequency noise beds, caps ambient gain at 0.4 |
| Mute all | existing |
| Respect reduced-motion default | does not mute; audio is a separate preference |
| Captions | thunder, fire, and block events show a small icon in the combat log (proposal, owner decision) |

## 9. Validation

| Check | Method |
|---|---|
| Every section 15 category has a mapped trigger | generator check (to be added) |
| No external audio file in the build | scan |
| Bus independence | unit test of gain nodes |
| Background suspend | headless test with `visibilitychange` |
| Latency and unlock on iOS and Android | physical device, outstanding |
| Loudness balance | owner listening review, outstanding |
