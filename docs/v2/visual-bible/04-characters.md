---
title: Visual Bible 04 — character and creature artwork
type: spec
status: active
created: 2026-12-18
updated: 2026-12-18
---
# 04 · Characters, creatures, enemies

Painters: `r-char*.ts`, `r-crea*.ts`. Example sheet: `cast.jpg`; in-world: `varath-gallows-night.jpg`, `court-ruin-night.jpg`.

## Proportions and body variation
~4.3 heads tall, 56×60 canvas, feet-centre anchor (28,56). Build 0–2 (slim/average/stocky or broad), height ±3 px by build and a per-spec hash. Hairstyles 0–7, beards 0–3 (men), headwear kinds. **Eyes are never obscured by hair or a bow arm in the front view; faces must read at 1×.** (A malformed female-face defect was found in review on 2026-12-18; see the acceptance package for its status.)

## Clothing, armour, weapons
Role outfits: civilian, light, heavy, robe/magic, guard, footpad, merchant (coif, apron, sash), smith (apron, rolled sleeves), cook. Armour tiers change silhouette (helm, pauldrons, shield) not only colour. Weapons are drawn per frame in the correct hand per facing: sword smear, bow with a nocked arrow, staff orb, spear (guard), dagger (footpad). **Attachment rule:** the held item is in the hand in every frame of every facing; shields on the correct arm; quiver on the back; no T-poses in any animation.

## Bow draw
Side view: off arm extended, string to the cheek, nocked arrow, recoil on release. Front/back views: draw hand to the ear, never across the chin.

## NPC identity
Every NPC has trade + silhouette + one signature item (e.g. merchant apron and coin pouch). Hair colours come from natural palettes (vivid dyes only as deliberate accents). Distinguish two NPC trades by *silhouette*, not just clothing colour.

## Player readability
Cobalt + saffron signature (see 01). No permanent outline or glow. Visible via silhouette, contrast, animation and the light pool at night.

## Creatures and enemies
- **Hound**: three real views (side/front/back), IK legs with hocked hind legs, trot/lunge (open jaws)/yelp/collapse; per-facing lying death poses.
- **Stone golem**: chamfered blocks lit top-left, glowing rune eyes, overhead two-fist slam, rubble death.
- Rule: anatomy must be right from every direction; an enemy's threat level should be readable from silhouette and size (bosses larger, not just rescaled — **production scales bosses 1.4–2.1×, which breaks the pixel-size rule**; each boss needs its own painted sprite, see Conversion Plan).
- Footpads and other dark enemies need a lit-edge ramp from `pal` so they stay visible at night.
- **Missing:** ~17 production creature types (mountain lion, red deer, etc.) have no lab painter yet.

## Animation standards
See 02 §2.7. Death reads from every facing; hurt flash is brief and never hides the sprite; walk cycle has a scarf/cloak follow-through on the player.

## Customisation and layering (owner-accepted 2026-12-18)
**Three separate layers, drawn in this order, each independently replaceable:**
1. **Base appearance**: body, skin, hair, face, plus the player's chosen **accent** (default cobalt + saffron signature).
2. **Worn equipment**: armour, weapons, tools; significant items have a recognisable **silhouette/shape identity** when worn (not only a recolour). The layering contract (slot render order, silhouette classes) is a progression-framework deliverable (gate **G-EQ**, [../CONVERSION_PLAN.md](../CONVERSION_PLAN.md) §9) and is written *before* equipment art.
3. **Earned cosmetic and prestige appearances**: achievement/collection rewards; cosmetic only, never required for readability.

**Rules:**
- Players choose from an **approved set** of accents and character colours. Every approved choice must pass the cohesion check (inside the authored palette ramps) and the readability check (player-sprite visibility audit unchanged thresholds, all times of day).
- **Player visibility must not rely only on clothing colour:** it is carried by silhouette, contrast against terrain, animation, the night light pool and (where DEF-08 requires) a restrained occlusion cue. A chosen accent that fails the audit is not offered.
- Free-hex appearance colours in existing saves are **quantised to the nearest approved ramp at render time only**; the saved values are never rewritten (save compatibility).
- Keep the system small: accent + approved palette choices + layer separation. No per-slot dye studios, no unlockable colour economies, no paid or manipulative cosmetics (no monetisation without approval).
- Progression coordination: equipment look keys follow item ids (never renamed); cosmetics are tied to the progression framework's collection/mastery goals when it exists.
