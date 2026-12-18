---
title: Varath World Visual Design Bible — index
type: index
status: active
created: 2026-12-18
updated: 2026-12-18
---
# Varath World Visual Design Bible (authoritative from owner acceptance of Phase 0.5C)

**Status:** `draft-pending-acceptance`. It becomes the permanent visual standard when the owner accepts the Phase 0.5C package ([../PHASE_0_5C_ACCEPTANCE.md](../PHASE_0_5C_ACCEPTANCE.md)). Until then R3 is the *provisional* selected direction. As of 2026-12-18.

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

**Approved representative examples** (taken from the lab on 2026-12-18; every rule below cites one): `../generated/0_5c-shots/` — e.g. `varath-gate-dusk.jpg` (buildings, lit windows, lighting), `varath-knuckle-night.jpg` (resources, night readability), `yard-ore-day.jpg` / `yard-trees-day.jpg` / `yard-fish-day.jpg` (resource grammar), `court-ruin-night.jpg` (ruins, forest, player readability), `interior-hall-night.jpg`, `cast.jpg`, `icons.jpg`, `ui-shop.jpg`, `ui-smith.jpg`, `ui-journal.jpg`, `ui-regionmap.jpg`.

**Honest scope note.** The art in these examples is the lab's code-generated R3. Nothing here has been ported to the production renderer yet ([../CONVERSION_PLAN.md](../CONVERSION_PLAN.md)). Where a rule could not be verified (no physical phone, no multi-hour soak) it says so.
