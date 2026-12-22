---
title: Visual and living-world implementation audit (wave 1, visual agent)
type: note
status: active
created: 2026-12-22
updated: 2026-12-22
---
# Visual audit against owner directive sections 5-6

Method: code reading plus `tools/animation-audit.ts` (249 rows: 66 implemented-in-production, 5 lab-only, 106 generic-insufficient, 64 missing, 4 inconsistent, 4 incorrectly-synchronised). File:line refs are at commit ca1ad9e/this branch, approximate after edits. Ranked by player-visible value per effort (1 = do first). Automated review only; no human or device validation.

| Rank | Area | Exists today | Missing or weak | Status this wave |
|---|---|---|---|---|
| 1 | Settings reach the canvas (C2.1) | reduce-motion was a DOM class only (`hud.ts` toggle) | shake (`loop.ts` shakeOffset), sparks, weather, ambient, low-HP pulse, boss slam pulse ignored it | DONE (`fx.ts`, evidence/C2.1.md) |
| 2 | Strike visual vs damage (C6.1, DEF-27 S1) | swing phase = `nextActionAt - wallNow` (`render.ts` playerAction, monsterAttack) | ran up to ~19 s ahead after a stall | DONE (`impactClock.ts`, evidence/C6.1.md); S2-S7 not done |
| 3 | Weapon-family attack identity (C6.11) | one overhead curve for all melee; tool sprite differed (`avatar.ts` actionArmAngle) | spear thrust, dagger, hammer, claymore, axe timing | PARTIAL (arm curves only; evidence/C6.11.md) |
| 4 | Activity animations (C6.5-C6.9) | mining/forestry/fishing share overhead or sway; crafting = one stir for every station; foraging had no pose (render.ts TOOL map) | smithing, sawmill, cooking, foraging, farming, thieving, agility, construction poses | PARTIAL: anvil/bench taps, saw stroke, stir, forage stoop; farming/thieving/agility/construction/bounty not done |
| 5 | Shared wind (C8.1) | per-tile private `sin(now/900)` sways, banner ripple `now/420`; rain fixed slant (`render.ts` drawWeather) | single wind variable, foliage lean, rain slant | PARTIAL: `wind.ts` drives reeds and rain slant; trees, ground flora (inside cached chunks), banners not converted |
| 6 | Weather clock (C8.3, DEF-27 S7) | deterministic 5-minute windows from `Date.now()` (drawWeather) | not tick/shared-clock derived; no fog/snow tables beyond biome particle sets | not done |
| 7 | Lightning (DEF-25 / C2.2) | full-screen alpha 0.16 wash (drawWeather) | localised, gradual flash | not applied (gated off under reduce-motion / reduced effects only); needs the prepared patch and the owner decision it already has under D-062 |
| 8 | Creature hit/death/boss telegraph (C6.14-C6.16) | hit pop and knockback (`hitPop`), humanoid swing vs animal lunge, boss slam tiles pulse | 5-frame death, per-class creature animation, boss telegraph set | not done |
| 9 | Water flow (C8.2) | ripples, `drawWaterLife`, water tile wave in terrain chunk cache | 4-frame global-phase loop; no per-frame allocation proof | not done |
| 10 | Day/night and lights (C8.5, C3.30) | `drawDaylight` plus `lights[]` bloom list (lamps, braziers, fires, windows partly) | continuous cycle calibration, lit-window cap <= 24, work-only forge light | not done |
| 11 | Fire/smoke (C8.6) | smithy chimney smoke (render ~2208), house chimney smoke, campfire, torches | emitter caps asserted by test | not done |
| 12 | Wildlife/ambient NPC (C8.7, C8.8) | butterflies, water life, fireflies in `drawAmbientLife`; NPC wander in core | critters distinct from huntables, routine poses | not done |
| 13 | Audio (C8.9) | procedural Web Audio: ambient scenes per biome, bird/cricket/howl, boss loop, 32 Sfx (`audio.ts`) | independent music/ambient/effects sliders (one master `setVolume`), rain/weather beds, provenance register | not done |

Notes: hot spots for mobile cost are the weather particle loops (<= 110 strokes per frame) and the light pass; both are already skipped in performance mode and now also in the "minimal" effects level. The registry's 4x-emulation increments (C8 acceptance) were not measured; only desktop headless frame cost was (see report).
