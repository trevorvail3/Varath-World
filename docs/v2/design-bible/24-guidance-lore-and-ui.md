---
title: "V2 Design Bible 24 - Player guidance, lore integration and interface"
type: spec
status: draft
created: 2026-12-18
updated: 2026-12-18
---

# 24 - Player guidance, lore integration and interface

Design only; no code or UI is changed. Evidence tags: verified (read in `src/client` or `src/content`), sim, inferred, assumed, outstanding. All proposals respect `INTERFACE_STANDARD.md` (UI-1 to UI-11: secondary menus closed at start, chat compact, avatar never covered, no HUD overlap, touch targets 32 px minimum, all functions reachable) and the R3 Visual Bible (guidance surfaces use existing frames, no new art assumed). Nothing in this chapter authorises implementation before G14 or an explicit owner exception.

## 1. Lore and world integration plan

Verified starting point: `src/content/lore.ts` holds found-lore fragments (readable relics, grave-rubbings, markers) that deepen the central mystery without settling it; voice is always a witness's. Boss entries carry lore text, weakness and "where to find" (hud boss Info toggle, verified).

| Principle (PROPOSAL) | Rule |
|---|---|
| Equipment identity is told by an item, not a cutscene | Every named item gets one line of description and one found-lore link, written in the witness voice |
| Progression rewards carry a place | A named weapon names its smith, region or boss; the reward quest hands over the reason |
| No fact is added to the shared mystery | New text may add witnesses, rumours and places; it never confirms what lore keeps open (the Two, the Underloft dead, Orun's warm stone, the fall of Old Varath) |
| Originals only | No borrowed names or text; names follow the existing tier vocabulary (Knucklestone, Ashiron, Ribstone, Goldbound...) |
| One line per item at launch of content | The text budget is one description sentence plus optional lore page; no long scripts |

Equipment lore sits in the registry (`items.ts` description) and `lore.ts`; no new system. Boss and equipment lore ownership: `12-legendary-identity` and `13-boss-ladder-and-rewards`.

**Shared-canon flag.** Varath World, Varath Idle and Nostos share the Verothic universe. Any new lore that names a god, a founding event or the Underloft counts as shared canon and needs a DECISIONS entry that names the affected games (Varath-Idle, Varath-World, and any sibling reading the shared lore). Proposals in this chapter that touch canon: none introduces a god or event; the "witness" rule keeps new text inside the existing canon. If the owner wants a new lore beat (for example the origin of the Ashforge Brotherhood), log it as a shared-canon change first.

## 2. Guidance: what exists versus the gaps

Verified in `src/client`:

| Capability | Exists today | Where |
|---|---|---|
| Skill unlock ladder (what each level unlocks) | Yes: actions, tools, gear, spells, courses, crops, bounty ranks | `skillDetail.ts` |
| Thieving targets and Construction furniture in that ladder | No | gap |
| Collection log by source | Yes | `hud.ts`, collection log registry |
| Boss info: lore, weakness, where to find | Yes (Info toggle) | `hud.ts` |
| Inspect and equip via context menu | Yes | `hud.ts`, `contextMenu.ts` |
| Coach and contextual tips; First Steps checklist | Yes | `guide.ts`, `tutorial.ts` |
| Tracked quest arrow | Yes | `questTrack.ts` |
| Bounty board, shop, records, hiscores UIs | Yes | `bountyUI.ts`, `shopUI.ts`, `recordsUI.ts`, `hiscoresUI.ts` |
| Exchange guide price | Yes (`marketValue`) | `exchangeUI.ts` |
| Item comparison against equipped gear | Not found (outstanding re-check) | gap |
| Where an item comes from (acquisition source) on the item | Not found | gap |
| Boss readiness (am I strong enough) | Not found | gap |
| Requirement display for gear and tools | Partial: equip refusal messages (`equipRequirement`) | partial |
| Profession milestones and "next unlock" nudges | No | gap |
| Recommended opportunities (what to do next) | Tips only, no data-driven suggestions | gap |

## 3. Proposed guidance features

Each feature is a read-only view over registries that already exist, so none changes game state or saves. Priority is by value for the slice (see `25-vertical-slice-spec`).

| Id | Feature | Data source | UI home | Effort (inferred) | Priority |
|---|---|---|---|---|---|
| GD-1 | Requirement chips on items ("Smithing 30", "Attack 20") shown red when unmet | `equipRequirement`, recipe `levelReq` | item tooltip, shop, recipe list | small | P1 |
| GD-2 | Next unlock per skill ("Mining 20: Ribstone") with a hours estimate | `skillDetail` ladder | skill panel top line | small | P1 |
| GD-3 | Acquisition sources on an item ("Smith it; dropped by X at 0.5%; sold by Y") | registry inverse index (the audit already builds one) | item inspect | medium | P1 |
| GD-4 | Item comparison: stat delta versus the equipped item in that slot | `equipBonus`, speed | inspect and shop | medium | P1 |
| GD-5 | Weakness markers on monsters: icon for style weak against | monster `weakness` | monster examine and target frame | small | P1 |
| GD-6 | Boss readiness: a plain-language "recommended: combat level N and style" | boss level plus the sim output (`15-simulation-and-balance-targets`) | boss Info toggle | small | P2 |
| GD-7 | Collection log goals: percent complete per source, pinned goal | existing log | hud | small | P2 |
| GD-8 | Profession milestones: stars and cape progress | mastery state | skill panel | small | P2 |
| GD-9 | Recommended opportunities: top three "good next activities" from the current levels | registry plus rules | coach panel | medium | P3 |
| GD-10 | Thieving targets and furniture added to the skill unlock ladder | `thieving.ts`, `furniture` | `skillDetail` | small | P1 (fixes a verified gap) |

Rules for all of them:

- They follow UI-1 and UI-5: nothing opens at start; the First Steps card stays the only onboarding surface.
- No new floating HUD element; extend the existing panels and tooltips.
- Colour is never the only signal (accessibility audit, outstanding).
- Text is generated from data, so adding an item or boss never needs hand-written guidance.

## 4. What each guidance feature answers for a new player

| Question | Feature |
|---|---|
| "Why can't I use this?" | GD-1 |
| "What do I get next, and how long?" | GD-2 |
| "Where do I get that sword?" | GD-3 |
| "Is it better than mine?" | GD-4 |
| "What should I hit this with?" | GD-5 |
| "Can I beat this boss?" | GD-6 |
| "What is left to collect?" | GD-7 |

## 5. Consistency with the visual direction

- Guidance reuses the R3 interface frames (panels, tooltip frame, chips) planned in the conversion plan; none requires new art beyond tint changes.
- Icons for weaknesses reuse the style glyphs already used for attack styles (stab, slash, crush, ranged, magic); no asset is commissioned.
- Visual conversion phases after Phase 1 remain unauthorised; this chapter only names the frames, it does not request them.

## 6. Risks and limits

| Risk | Note |
|---|---|
| Info overload on phones | Keep each feature one tap; test at the supported viewport set (physical devices outstanding) |
| Spoilers | Show weaknesses and sources after first discovery or after the first kill if the owner prefers; owner decision |
| Stale numbers | All text is derived from the registry, never typed |
| Item comparison correctness | Needs tests for dual-wield, two-handed, ammo and tool-in-hand cases (after the tool fix in `21-profession-equipment`) |

## 7. Open items

| Item | State |
|---|---|
| Re-check hud.ts for any comparison already present | outstanding |
| Boss readiness formula | depends on `15-simulation-and-balance-targets` |
| Owner decision on spoilers | open |
| Shared-canon entries | none needed for this chapter; log one if new lore is added |
