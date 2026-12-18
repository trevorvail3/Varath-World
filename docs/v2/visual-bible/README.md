---
title: Varath World Visual Design Bible — index
type: index
status: active
created: 2026-12-18
updated: 2026-12-18
---
# Varath World Visual Design Bible (authoritative; R3 locked 2026-12-18)

**Status:** `active — R3 LOCKED` (owner acceptance with conditions, 2026-12-18, D-015). R3 is the authoritative permanent artistic direction; all future environments, characters, creatures, bosses, equipment, resources, icons, interfaces and effects must conform. Individual assets remain open to quality improvement. **Do not reopen competing styles or run broad visual experiments without a material reason.** The acceptance does *not* certify production readiness, physical-device verification, or acceptance of the outstanding defects ([../DEFECT_REGISTER.md](../DEFECT_REGISTER.md)).

**One authority per topic (no competing requirements):**
- Interface *behaviour, layout and mobile acceptance* → [../INTERFACE_STANDARD.md](../INTERFACE_STANDARD.md) (UI-1..UI-11) stays authoritative. This Bible governs interface *appearance* (frames, type, icons, registers) and must never contradict it; where they meet, the Interface Standard wins.
- Painter rules → this Bible, §2–§4. [../R_FAMILY_SPEC.md](../R_FAMILY_SPEC.md) is the working origin; after acceptance the Bible supersedes it.
- Lighting/performance budgets → §2 here; evidence in [../PHASE_0_5C_LIGHTING_PERF.md](../PHASE_0_5C_LIGHTING_PERF.md).

| Section | Covers |
|---|---|
| [01-identity.md](01-identity.md) | Vision, design principles, prohibited treatments, regional identity, environmental storytelling, consistency |
| [02-technical.md](02-technical.md) | Tiles, sprites, pixel density, perspective, camera, scaling, filtering, palette, lighting, shadows, animation, budgets, mobile requirements |
| [03-world.md](03-world.md) | Terrain, paths, vegetation, water, buildings, interiors, resource nodes, props, ruins, dungeons, regional variation |
| [04-characters.md](04-characters.md) | Proportions, body variation, clothing, armour, weapons, attachment, NPCs, creatures, bosses, animation |
| [05-interface.md](05-interface.md) | The two interface registers, every panel, typography, iconography, touch, accessibility |
| [06-production.md](06-production.md) | Reusable systems, naming, organisation, generation methods, provenance, licensing, QC, acceptance, approved examples, hero art |
| [ENTRY_EXPERIENCE.md](ENTRY_EXPERIENCE.md) | Player entry (draft, Directive F): title, Continue Adventure, sign in/create/recover, email verification, characters, offline profile, connection and session states, settings, sign out, delete-account request |

**Approved representative examples** (taken from the lab on 2026-12-18; every rule below cites one): `../generated/0_5c-shots/` — e.g. `varath-gate-dusk.jpg` (buildings, lit windows, lighting), `varath-knuckle-night.jpg` (resources, night readability), `yard-ore-day.jpg` / `yard-trees-day.jpg` / `yard-fish-day.jpg` (resource grammar), `court-ruin-night.jpg` (ruins, forest, player readability), `interior-hall-night.jpg`, `cast.jpg`, `icons.jpg`, `ui-shop.jpg`, `ui-smith.jpg`, `ui-journal.jpg`, `ui-regionmap.jpg`.

**Honest scope note.** The art in these examples is the lab's code-generated R3. Nothing here has been ported to the production renderer yet ([../CONVERSION_PLAN.md](../CONVERSION_PLAN.md)). Where a rule could not be verified (no physical phone, no multi-hour soak) it says so.

## Owner decisions that amend the sections (2026-12-18, D-015..D-019)
| Decision | Rule | Detail |
|---|---|---|
| Zoom | Integer-scaled pixel art; 1×/2×/3× of 24 px art, 2× provisional default; interface scale and world zoom independent; browser accessibility not sacrificed | [../ZOOM_ARCHITECTURE.md](../ZOOM_ARCHITECTURE.md); §02 |
| Player customisation | Cobalt + saffron stays the signature **default**; players may pick approved alternative accents/colours within cohesion + readability limits; **player visibility must not depend only on clothing colour**; base appearance, worn equipment and earned cosmetic/prestige layers are separate; significant equipment has a recognisable worn identity; no needlessly complex cosmetic system | §04 *Customisation and layering* |
| Palette | **450 authored-colour cap** is a governance guideline, not a runtime limit; authored ≠ generated shades ≠ transparency ≠ lighting ≠ runtime effects; no rework just to reach the old ~130 target | §02 *Palette governance* |
| Occlusion | Unobstructed sprite contrast and environmental occlusion are different measures; a restrained foreground-occlusion mitigation is to be evaluated | [../DEFECT_REGISTER.md](../DEFECT_REGISTER.md) DEF-08 |
| Equipment/boss art | Waits for the progression framework (no mass equipment/boss art ahead of it) | [../CONVERSION_PLAN.md](../CONVERSION_PLAN.md) §9 |
| Living world | Animation, wind, weather, ambient life, audio, accessibility and budgets extend this Bible (draft chapters in [../design-bible/](../design-bible/README.md) 30–39; folded in here once approved). R3 identity unchanged | [../OWNER_DIRECTIVE_2026-12-18D.md](../OWNER_DIRECTIVE_2026-12-18D.md) |
