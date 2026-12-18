---
title: Phase 0.5C — Visual vertical slice specification (Knuckle Hills + Ironvale)
type: output
status: draft
created: 2026-12-18
updated: 2026-12-18
---
# Visual vertical slice: Knuckle Hills and Ironvale to the R3 baseline

**Not started.** This is an implementation specification only. It converts nothing and changes no production file. It is Phase 2 of `CONVERSION_PLAN.md` and needs the same approval gate.

**Index:** 1 One slice, not two · 2 Scope and coordinates · 3 Per-area spec (3.1 environment to 3.13 mobile) · 4 Untouched IDs · 5 Gameplay to layer later · 6 Acceptance harness and gaps

## 1. One slice, not two
This is the **same slice** as the V2 gameplay vertical slice chosen in decision D-006 (Ironvale + Knuckle Hills, `DECISIONS.md`). It is the visual layer of that slice, not a competing one. The gameplay slice will be built on top of this art and on the same region, same content ids, same save. Anything below that would need a new mechanic, quest, item or number is out of scope here and listed in section 5 without design.

## 2. Scope and real coordinates
All coordinates are production tile coordinates from `src/content/*` (read by importing the content registry). `playerSpawn = (160,163)` (spawns.ts:2905, after `remap`).

| Slice element | Content id / source | Position |
|---|---|---|
| Spawn | `playerSpawn` | (160,163) |
| Aldric, opening quest giver (quest `q_ash_and_knuckle`, quests.ts:31) | `aldric` npc, spawns.ts:473 | (161,163) |
| The Knuckle (landmark) | `lm_knuckle` shrine | (160,159) |
| Knuckle ore, 34 rocks in the world, about 17 here | `rock_1..15`, `rock_knuckle`, `rock_knuckle_2`, `poi_cross_rock1/2`; action `mine_knucklestone` | x 156-158, y 156-166 |
| Hill Kiln | `furnace_hill` | (159,164) |
| Gallows Oak and footpads | `lm_gallows_oak`; `out_gallows_oak_0..2` (Footpad x2, Cutpurse) | (166,166); (165-167,165) |
| Scramble course (5 obstacles) | `course_scramble_0..4` | x 153-159, y 168-174 |
| Head-stream pool and fishing | `fish_tarn`, `fish_tarn_2` (`fish_ashfin`) | (171,177), (168,181) |
| Crossing wildlife (in the same area, same budget) | Hill Wolf x4, Mountain Lion x4, Red Deer, Field Farmer, Settlement Guard | x 143-184, y 155-170 |
| Rook, Fieldwarden | `rook` | (149,156) |
| Ironvale gate and walls | `GATES.north (198,185)`; city rect (182,185)-(217,214) | north approach |
| Ashforge (smith) | `ENTERABLE` "The Ashforge", door (189,190); `furnace_1` (188,191), `anvil_1` (190,191) | inside Ironvale |
| Shops | Hespa quartermaster (202,190) general store; Doran's Armoury (208,190); stalls | Ironvale market |
| Cookhouse | Brenna, Cook (201,195), `fire_1` (203,195), `shop_food` | Ironvale |
| Bank / Vault | `bank_1` (194,192), "The Varath Vault" door (194,190) | Ironvale |
| Workstations | workbench (189,195), Artisan's table (191,195), cauldron (208,195) | Ironvale |

Important fact for planning: the lab's "varath" scene (`src/lab/region-varath.json`, 57x39 window, origin (142,152)) ends at y=190, so it contains the Knuckle Hills and only the **north wall** of Ironvale (the city starts at y=185). **No Ironvale street, shop, smithy interior, cookhouse, bank or Vault exists in the lab with real data.** The lab "interiors" scene is invented. Also the lab calls Aldric "Aldric the Smith" (scene.ts:212); in production Aldric is the Knuckle Hills quest giver at (161,163), not a smith. The production smith is not named Aldric. The art spec below follows production.

Slice map to convert: x 142-217, y 152-214 (about 75 x 62 tiles).

## 3. Per-area specification
Format: **Now** (production, file) · **Target** · **Work** · **Accept**. All accept tests run on the R3 provider with the flag on, at 360x640, 390x844 and 844x390.

### 3.1 Environmental presentation
- **Now:** terrain is cached chunks of 8x8 tiles at 40 px (render.ts:179-226) painted by `paintTileStatic` (:519) with `scatterVegetation` (:342) and a smooth gradient grade (`drawBiomeGrade` :2637). Slice tile types: grass, dirt, path, moss, stone, water, sand, wall, plank.
- **Target:** R3 terrain at 24 px native, integer-scaled, clumped meadow, packed-earth road with ruts, stratified rock, layered water; seam-free transitions.
- **Work:** provider seam (plan phase 1); terrain painters already exist for these 9 tile types (lab `r-terrain*.ts`), wire `terrainVariant` from tile coordinates; port chunk cache to the integer-scaled atlas.
- **Accept:** no visible seam on any tile pair that occurs in the slice (screenshot sheet of all adjacent pairs found by script over the slice rect); terrain atlas build under 450 ms desktop (spec rule 10, `R_FAMILY_SPEC.md`); `test:layout` unchanged.

### 3.2 Player and NPC art
- **Now:** `drawPlayer` render.ts:8375 via `drawAvatar` (avatar.ts:186) from saved `Appearance` (free hex colours, 53 style ids); NPCs by `drawNpc` :6790, theme by coordinates (`npcTheme` :6776).
- **Target:** R3 character painters (7 roles in lab) with the player readable in any light; NPCs distinguished by occupation: Aldric (elder farmer-type), Rook (warden), Brenna (cook), Hespa (merchant), Doran (armourer), Wenna (apothecary), the Ashforge smith, 8 or so townsfolk, guards.
- **Work:** `Appearance -> CharSpec` adapter that derives a ramp from each saved hex; role table keyed by content id for the slice's NPCs (21 in Ironvale, 2 in Knuckle Hills box); decide the cobalt/saffron signature rule against the creator's free tunic colour (owner decision).
- **Accept:** creator round trip: every skin, hair, hair style, top, leg, shoe option renders and differs; an existing save keeps its chosen colours (screenshot compare of the same Appearance, legacy vs R3 by eye plus ramp-hue check); visibility audit (`tools/lab-visibility.ts` method) player: no FAIL, with thresholds unchanged (fgShare >= 0.5, edge >= 0.5) in day, dusk, night.

### 3.3 Resource gathering
- **Now:** `drawRock` :6679 (ore by `def.resource`), `drawTree` :6516 by `species`, `drawFishingSpot` :6746; available/depleted states via `available` flag in `drawObject` :3234; gather animation via `actionArmAngle` (avatar.ts:897).
- **Target:** Knuckle ore reads as ore and as harvestable, depleted state visibly different, tiers distinguishable by shape + texture + accent, not colour alone. Slice needs: knucklestone (and the `mine_ashiron`/`mine_silica` seen nearby if any are within the rect, to be verified by script), ashwood/coldpine/stonewood/greyoak/ironbark trees (the Old Wood x 147-162, y 175-189 has 9 species), fishing ripple.
- **Work:** per-resource looks (lab has one ore look: `scene.ts:129`, `r-nature.ts:111`); depleted variant; tree species map beyond the lab's 9 (`scene.ts:116`).
- **Accept:** `lab-visibility` ore_node subject on the slice spots (spawn, knuckle, pool): 0 FAIL, 0 MARGINAL (current r3: 1 pass, 7 marginal, 2 fail of 10; `visibility.json`); a script lists every `rock/tree/fishing_spot` in the rect and asserts each has an R3 look and a depleted look; no decorative rock in the slice shares a silhouette hash with an ore node (script on sprite alpha).

### 3.4 Combat
- **Now:** monsters via `drawMonsterBody` :7058; footpads, cutpurse, bandit, outlaw, guard, farmer through `drawHumanoid` :7615; wolf via `drawWolf`; lion `drawBigCat`; deer `drawStag`; attack swing/lunge `monsterAttack` :8663; hit text in loop.ts (hitsplat :85).
- **Target:** hound-class painter for the 4 Hill Wolves (exists), footpad class for 3 Gallows Oak foes (exists), **new** mountain lion and red deer; hitsplats legible on R3 ground.
- **Work:** 2 creature painters (lion, deer); recolour the humanoid kit; hitsplat styling for the R3 palette; keep scaling (`MONSTER_SCALE`) only for the lion (1.1).
- **Accept:** each monster id placed in the rect renders a non-magenta body at 1x and 2x; `lab-visibility` enemies at gallows spot: 0 FAIL (r3 today 12 pass / 2 fail); combat damage and timing unchanged (`npm run sim:matrix` outputs identical, since no core change).

### 3.5 Equipment
- **Now:** `gearLook.ts` `resolveGear`, metal tiers, `drawKitWeapon` :7760; 710 items, equip slots 12 types.
- **Target:** starter kit visible on the body: bronze-tier weapon, helm, body, boots, shield, pickaxe/axe/rod in hand.
- **Work:** per-item look map for the starter items only (those sold in the slice shops and found in `q_ash_and_knuckle`), the rest fall back to tier-coloured generic.
- **Accept:** script resolves every item sold by `shop_general` and `shop_armoury` to an R3 look or an explicit fallback; screenshots of 5 sample loadouts; all inventory icons for these items non-blank.

### 3.6 Shops
- **Now:** `ShopUI` (shopUI.ts) DOM; stall objects `drawStall` :5590, carts :5633, signs :2413.
- **Target:** R3 shop panel (lab `ui.ts:90`), merchant counters and stalls on the street, hanging signs.
- **Work:** apply the R3 CSS tokens to the shop panel; paint the 4 stalls, 9 carts in Ironvale.
- **Accept:** `npm run test:layout`: panel never hides the player (UI-11), buttons >= 32 px (UI-10); buy/sell round trip unchanged.

### 3.7 Workstations
- **Now:** `drawFurnace` :6364 (Hill Kiln and Ironvale furnace), anvil :6051, fire :6335, cauldron :5836, workbench :5868, crafting table :5802; crafting menu in `hud.ts`.
- **Target:** kiln with warm glow, anvil, cookfire, cauldron, workbench; crafting panel in the smith / cook register.
- **Work:** lab has forge, kiln, anvil, cookfire, cauldron, workbench props; add crafting table; port lab workbench panel.
- **Accept:** each station object in the rect renders at its footprint with no overlap offset (interaction tile unchanged); lit at night via the light pass.

### 3.8 Inventory
- **Now:** inventory in `hud.ts` with `itemIconSVG` (SVG, itemIcon.ts:921) from emoji ids.
- **Target:** R3 pack grid and icons.
- **Work:** item to icon resolver (slice items first: ores, bars, logs, fish, starter gear, coins).
- **Accept:** script over the player's slice-reachable item ids: 0 blank icons; pack open on 360x640 does not cover the avatar (UI-3, UI-5).

### 3.9 Dialogue
- **Now:** `dialogue.ts` box (name, text, "Tap to continue").
- **Target:** R3 dialogue panel (lab functional register) with a portrait slot unchanged.
- **Work:** CSS only; reactive lines (`reactiveLines`) untouched.
- **Accept:** layout check with dialogue open; Aldric's 5 opening lines render and advance; no text clipping at 360 px.

### 3.10 Quest presentation
- **Now:** `questTrack.ts` banner and arrow, `tutorial.ts` "First Steps", quest panel.
- **Target:** manuscript-style quest panel for `q_ash_and_knuckle`; lab narrative register and `q_new/q_active/q_done` icons.
- **Work:** apply narrative CSS to quest log and discovery notices only; keep tutorial compact (UI-6).
- **Accept:** `test:layout` first-run path passes; quest start, step, deliver, complete flow identical in `npm run sim:quests`.

### 3.11 Lighting
- **Now:** `drawLightBloom` :6483 and `drawDaylight` :2446 (smooth radial pools, `discSprite` cached), `sunCast` shadows :6416.
- **Target:** banded point lights at kiln, forge, campfire, cookfire, lamp posts, lit windows (lab `buildingLit`); cached static light layer and low-res buffer (owner direction).
- **Work:** port lab `light()` (`engine.ts:280`) behind the provider; static lights cached per camera-snapped tile; culling to the viewport.
- **Accept:** frame time budget on the slice at night with 4x CPU throttle: p95 no worse than the current legacy path at the same spot (measured with `tools/lab-perf*.ts`-style harness on the real game; target numbers to be set from a fresh baseline, not from the lab). Honest limit: emulation, not a phone.

### 3.12 Day and night
- **Now:** continuous phase (render.ts:2467).
- **Target:** continuous blend between lab day, dusk, night ambients; interiors use the `indoor` ambient (`StyleDef.light.indoor`).
- **Work:** interpolate colour/alpha over `phase`; keep `getBrightness` (render.ts:92) behaviour.
- **Accept:** screenshots at phase 0.0, 0.25, 0.5, 0.75 at spawn, Gallows Oak, Ironvale gate; player visibility audit at the night shot, no tuning of thresholds.

### 3.13 Mobile usability
- **Now:** `test:layout` viewports 360x640, 390x844, 430x932, 844x390, 640x360, 768x1024, 1280x800 (`layout-check.ts:35`); DPR capped at 2 (loop.ts:646); pinch zoom 0.6-2.4.
- **Target:** all UI-1..UI-11 (`INTERFACE_STANDARD.md`) still pass with R3 panels; integer-scaled art at every viewport.
- **Work:** layout run after each work item; zoom steps strategy from the plan.
- **Accept:** `npm run test:layout` exit 0; physical-phone checklist from the plan (section 7).

## 4. Content and gameplay ids that must stay untouched
Every id above (`aldric`, `rook`, `lm_knuckle`, `rock_*`, `poi_cross_*`, `furnace_hill`, `lm_gallows_oak`, `out_gallows_oak_*`, `course_scramble_*`, `fish_tarn*`, `furnace_1`, `anvil_1`, `bank_1`, `fire_1`, `shop_*`, `q_ash_and_knuckle`, monster ids `hill_wolf`, `mountain_lion`, `red_deer`, `footpad`, `cutpurse`, `bandit`, `town_guard`, `field_farmer`, actions `mine_knucklestone`, `fish_ashfin`, `fell_*`), their coordinates, `playerSpawn`, `SAVE_VERSION` 1, `Appearance` field names, `CoreBridge`. A script (to be written in phase 1) diffs `src/content/*` and `src/core/*` against the baseline commit and fails on any change in the slice phase.

## 5. Gameplay to layer on this slice later (not designed here)
Per D-006 and the V2 master directive: reworked early mining/smithing/cooking/fishing loops, Aldric's quest chain extensions, combat tuning and enemy behaviour, item and equipment rebalancing, shop stock and economy, workstation recipes, interface flows, lore text, endgame hooks. This spec only guarantees the art and layout can carry them.

## 6. Acceptance harness and gaps
- **Existing and reusable:** `npm run test:layout`, `tools/lab-visibility.ts` (needs a production variant that draws the real game with the subject hidden; the lab version works only on the lab engine), `tools/shots.ts`, `tools/lab-shot2.ts`, `tools/perf.ts`, `npm run sim:*`, `npm run validate`, `npm run typecheck`.
- **To build (plan phase 1/2):** production visibility audit, screenshot-diff harness for the legacy path (zero-diff), id-coverage scripts named above, an apparatus for night-frame timing on the real renderer.
- **Not determinable from code alone:** whether integer zoom steps are acceptable to the owner; actual frame cost of the R3 night pass on a physical phone; whether the smith in the Ashforge has a name other than the lab's (the `vorn` npc at (189,192) is the nearest, its role was not verified); exact list of items sold in each slice shop (not read).
