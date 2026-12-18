---
title: Accessibility audit (Phase 0)
type: output
status: active
created: 2026-12-18
updated: 2026-12-18
---
# Accessibility audit

Method: `tools/a11y-audit.ts` runs axe-core 4.14.1 (WCAG 2.0/2.1/2.2 A+AA and best-practice rules) in headless Chromium on 17 real states: HUD at rest, all nine dock tabs, dialogue, furnace menu, two shops, bank, anvil menu, character creator (real first-run path), at phone emulation (390x844) and desktop (1280x800), plus a keyboard Tab sweep, target-size, unnamed-control, smallest-text and reduced-motion checks. Raw data: `generated/a11y-axe-phone.json`, `generated/a11y-axe-desktop.json`. Standards sources: research log R4, R5 (reported).

**What this cannot tell you (outstanding, not claimed):** axe finds only a fraction of WCAG failures. No real screen reader (VoiceOver/TalkBack/NVDA) was run. Colour contrast over the canvas and gradients is not machine-checkable here; no contrast measurement was made. No user with a disability tested anything. Physical-device touch behaviour is in `PHYSICAL_DEVICE_CHECKLIST.md`.

## Findings

| # | Finding | Evidence | Severity | Status |
|---|---|---|---|---|
| A1 | **The game world is a `<canvas>` with no text alternative.** A player who cannot see the screen gets nothing from the world: no description of position, NPCs, hazards. The HUD, dialogue, shops, bank and menus are DOM and mostly operable. | static + axe (canvas not described) | High for blind players; inherent to the genre | Open. Cheap mitigation: an `aria-live` log mirror of nearby entities/events. Full parity is a Phase 6 design question. |
| A2 | **Page zoom is locked** (`user-scalable=no, maximum-scale=1.0`). axe `meta-viewport` fails in all 17 states. Mitigating fact: the game uses pinch for *world* zoom (slider 0.6-2.4x) and has a UI-scale setting 0.85-1.4x. | axe + `index.html` | Medium (WCAG 1.4.4 intent only partly met by in-game scaling) | **Owner decision** (D-010 candidate): keep lock because pinch is the world zoom, or lift it and rely on `touch-action`. Needs a real phone to decide. |
| A3 | Settings controls were 19-23 px tall; bank tabs/search/deposit-all and workstation tabs 21-23 px; checkboxes 13-16 px; log filter buttons 18 px on desktop (WCAG 2.2 SC 2.5.8 AA = 24 px). | `a11y-audit` size check | Medium | **Fixed this pass**: 28 px minimum, 36 px on touch screens, 20 px checkboxes, 24 px log buttons. Re-run shows phone: only native checkboxes (15-16 px, label click area is larger) remain. |
| A4 | Settings sliders had no accessible name. | axe-adjacent check | Medium | **Fixed** (`aria-label` from the row label). One more settings button is still reported unnamed by my check; I believe it is a false positive from a collapsed `<details>` (both settings `hud-btn`s have text) but did not confirm. |
| A5 | Almost nothing is in a landmark (`region` rule, 155-173 nodes). | axe | Low-moderate | Open; trivial: wrap HUD regions in `nav`/`aside`/`main`. |
| A6 | Text as small as 9-10 px (HP/Grace numbers, log filters, one spell-tab string at 9 px). | computed styles | Medium on phones | Open. Raise the floor to 12 px in the Phase 6 UI pass; the UI-scale setting is the current workaround. |
| A7 | Keyboard: Tab reaches HUD controls (38-39 stops in 40 presses) with a focus indicator on all but 2 on desktop. There is no documented keyboard way to *play* (move/interact) | Tab sweep | Medium | Open: confirm/define keyboard movement; the Game Accessibility Guidelines basic tier expects remappable/alternative input. |
| A8 | `prefers-reduced-motion` is honoured in one CSS block (animation/transition durations). Canvas effects (screen shake, flashes) are not covered by that block; not checked. | CSS scan | Medium | Open: confirm shake/flash respect it. |
| A9 | `prefers-contrast`/high-contrast mode: absent. Colour-only cues (HP bars, rarity, quest markers) not audited. | CSS scan | Medium | Open. |
| A10 | Everything above is the DOM layer. The unmeasured big one is **audio**: whether anything important is conveyed only by sound, and whether captions exist. | not audited | Unknown | Open (Phase 7). |

## What goes into V2
- Permanent acceptance items added to `INTERFACE_STANDARD.md` UI-5 (24 px floor, 36 px touch), plus: text floor 12 px, every interactive control named, every modal closable by Escape and a visible button, nothing essential by colour or sound alone.
- Cheap early wins (A5, A6, A8) are scheduled for the Phase 1 UI pass; A1 and A2 need the owner and a phone.
- Re-run `tools/a11y-audit.ts` on every UI-touching change; it must report no new axe violation classes.
