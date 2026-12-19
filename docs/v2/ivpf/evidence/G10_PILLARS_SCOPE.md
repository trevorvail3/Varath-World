---
title: G10 design pillars and scope (draft)
type: output
status: draft
created: 2026-12-18
updated: 2026-12-18
---
# G10 design pillars, target player, core loop and scope (draft, not IVPF-verified)

Summarises and ranks what the approved documents already say; no new design. Sources: [visual-bible/01-identity.md](../../visual-bible/01-identity.md), [design-bible/README.md](../../design-bible/README.md), [ROADMAP.md](../../ROADMAP.md), [DECISIONS.md](../../DECISIONS.md) (D-057, D-058), [GOVERNANCE.md](../../GOVERNANCE.md), [FIRST_HOUR_ASSESSMENT.md](../../FIRST_HOUR_ASSESSMENT.md), [G4 draft](../research/G4_MARKET_RESEARCH.md), [G9_BACKLOG.md](G9_BACKLOG.md). The pillar wording below is this draft's compression of those sources; the owner has not approved it as pillars.

## Evidence position (read first)
- **G4:** a comparables table exists (5 games with verified live store listings, 7 listing rows; Tibia reported only). It shows comparables are all monetised and shows no title combining a classic skill-based RPG, mobile-first installable web play and offline play; it states that "does not show whether players value or demand it". No Google Play or itch.io page could be read.
- **G8:** **no human evidence exists.** No playtest session has run. Where a G8 trace is required, this document traces to the first-hour assessment instead, which is a scripted bot ("measures pacing and friction, not fun") and is labelled **SIMULATED** below.
- **Owner weekly hours:** not supplied (G14_READINESS.md lists it as an outstanding owner input). Scope is therefore sized in agent sessions, not owner hours.

## Pillars (5)
| # | Pillar | Taken from |
|---|---|---|
| P1 | **Readable, original medieval pixel world.** Gameplay readability beats mood; shape before colour; R3 identity locked | visual-bible/01-identity principles 1-2, 7; D-015 |
| P2 | **Deep, interconnected, bounded progression.** Skills, gear, bosses and economy feed each other; no dominant loadout; no unbounded faucet | OWNER_DIRECTIVE_2026-12-18C; design-bible/README; ROADMAP Phase 5 acceptance; D-051 |
| P3 | **Mobile-first and offline-capable, installable from the browser.** Every essential action possible on a phone; local profile; saves never silently lost | D-057; GOVERNANCE R8, R3; ROADMAP Phase 2 SD-1..SD-7 |
| P4 | **Respectful of the player.** Free during development, no purchasable random rewards, no real-money trading, no daily-login or scarcity mechanics, accessible | D-058; ROADMAP Phase 7 rule; GOVERNANCE R9 |
| P5 | **A lived-in, living world.** Weather, day and night, NPC routines, wildlife, audio that make settlements feel inhabited, within performance budgets | OWNER_DIRECTIVE_2026-12-18D; design-bible chapters 30-39 |

## Target player
- **Evidenced (G4, VERIFIED listings):** players of long-running skill-based RPGs and idle RPGs, shown by the comparables' review counts (OSRS 18,551 English Steam reviews; Melvor Idle 8,721) and by mobile reviews that praise touch controls and desktop parity (OSRS) and depth with a choice of idle or active play (Melvor). The mobile review sample is eight excerpts, hand-picked by Apple, not representative.
- **Persona (ESTIMATE, no evidence):** an adult or teenage player who already knows OSRS-style skilling, plays on a phone in short sessions and on desktop in longer ones, and dislikes paywalled progression. Age, session length, device mix and willingness to use a free offline-first browser game are all unknown (G4: "Session length and control complaints ... UNKNOWN"). The "dislikes paywalls" element rests on one two-star Melvor review plus one search snippet (REPORTED).

## Core loop (one paragraph)
The player talks to a quest-giver, gathers raw resources (mining, woodcutting, fishing) with one tap per continuous action, processes them (smelting, cooking), crafts or buys gear, fights monsters whose weakness and speed roles reward matching a style to a foe, sells or banks the haul, and the resulting skill levels and quest rewards unlock the next gear tier, boss and region; collection log, diaries and mastery give long-term goals. The first twenty minutes of this loop were run by a bot and are friction-free (19 game minutes, 17 taps, 0 deaths, `generated/first-hour.md`, SIMULATED); the same assessment finds the next forty undirected, which is the gap the must-list targets.

## Ranked feature list for the first release
"First release" here means the V2 release candidate of ROADMAP Phase 8, delivered through the Phase 4 vertical slice. Effort uses ROADMAP phase figures (ESTIMATES in that document) and the backlog ranks in G9_BACKLOG.md.

### Must (each traced to a pillar and evidence)
| # | Feature | Pillar | Evidence trace | WP |
|---|---|---|---|---|
| M1 | Reliable local save: visible failure, quarantine, two slots, export/import, persist request, explicit cloud/local reconcile (SD-1..7, DEF-31) | P3 | G4: reviews report connection errors stopping play (2 App Store excerpts, OSRS). G5 rows 10-12 (storage failure feedback gap). G8: none | C1 |
| M2 | Offline-first core (D-061): cold launch with no network, play, save and recovery from damaged/missing saves; service worker, installable manifest, no third-party request at boot (registry C1.15-C1.18) | P3 | G4 gap statement (no comparable combines mobile-first web with offline); G5 row 20; no service worker present (G12). G8: none | C1, C10 |
| M3 | Phone-usable zoom, interface scale and accessibility floor (integer zoom steps, page-zoom lock lifted, reduce-motion on canvas, no full-screen flash) | P3, P4, P1 | G4: mobile reviews praise touch controls. `generated/zoom-geometry.json`, ACCESSIBILITY_AUDIT. No G8 | C2 |
| M4 | Vertical slice of Ironvale and Knuckle Hills at R3 quality, with an introductory encounter and a named reward (both absent today per design-bible/25) | P1, P5 | First-hour assessment finding 2 and 3, SIMULATED (G8 none). G4: no direct trace | C3 |
| M5 | Directed early game: quest chain to a first weapon, first purchase, first sale, visible "what next" | P2 | First-hour verdict, SIMULATED. G4: Melvor reviews praise depth. No G8 | C3 |
| M6 | Progression fixes that remove defects, not add content: ammo, gather-tool swap, wield-50 wall via voidstone recipes, no dominant weapon family | P2 | `generated/progression-validation.json` (sim). G4: one Melvor review cites slow combat. No G8 | C4, C5 |
| M7 | Physical-device pass and budgets met on a real phone | P3 | G4: reviews of freezes and connection failures on iPhone. DEF-09. No G8 | C8, M-A |
| M8 | Honest "no purchases, no manipulative mechanics" guard held through release | P4 | G4 gap: all verified comparables monetise, demand for free play not shown. D-058 | all |
| M9 | Security preconditions (Exchange containment, untrusted-string fix, DEF-34/36) before any online feature returns | P3 | Not a G4/G8 trace; owner directive and D-055. Listed for completeness | B-rows |

### Should
S1 living world: weather, day and night, wildlife, audio (C8, P5). S2 animation architecture and sync (C6, P5). S3 world, factions, quests, dungeons and NPC routines (C7, P2, P5). S4 cloud-save and account entry UX (C10, P3). S5 endgame: diaries, housing, mastery, cosmetics (C9, P2, P4). S6 economy sim and boss reward roles (C5, P2).

### Will-not (this release)
- New skills beyond the existing 21 (deferred, D-003).
- Real multiplayer (out of V2 scope; Phase 8 writes a gap analysis only).
- Any price, ads, subscriptions, premium currency, purchasable random rewards or real-money trading (D-058).
- Native store builds, wrappers, registrations (D-057).
- The first-person `rpg/` prototype (D-005).
- Mass equipment or boss art before the layering contract and content budget exist (ROADMAP Phase 1 note).
- Daily-login mechanics, artificial scarcity (ROADMAP Phase 7 rule).

## Scope sized to agent sessions (ESTIMATE, from ROADMAP.md)
| Phase | Sessions (ROADMAP estimate) | Covers |
|---|---|---|
| 2 reliability and saves | 4-6 | M1, M2, parts of M3 |
| 3 art and interface foundation | 5-7 | M3 |
| 4 vertical slice | 10-15 | M4, M5 |
| 5 gameplay core | 15-25 | M6, S6 |
| 6 world, quests, factions | 20-30 | S3 |
| 7 endgame | 10-15 | S5 |
| 8 full test and release candidate | 10-15 | M7, regression |
| Sum of phases 2-8 | 74-113 | The roadmap's whole-programme figure is 95-150 including phases 0, 1 and 9 |

The ROADMAP does not split Phase 5 or 6 into must and should, so a must-only total is **not estimated here**. If the owner supplies weekly hours, the owner-side load is the M-A phone pass, the human playtest sessions (IVPF default 5) and decisions; hours per touchpoint are **UNKNOWN**. Dependency: the roadmap's own gate says Phase 4 failing its bar re-scopes Phases 5-7.

## Not claimed
- Not IVPF-verified; pillars, persona and the must/should/will-not ranking need the owner and a signed principal.
- No human player evidence (G8) exists; every "must" traces to simulated, audit or market evidence only. The target persona is an ESTIMATE.
- Owner weekly hours are not known, so the scope-to-owner-hours sizing required by G10 is not met; agent-session ranges are roadmap estimates, not measurements.
- G4 cannot show demand for the product; the gap statement is based on two listings and Google Play, itch.io and own-site pages were unreachable.
- Security items are owner-directed preconditions and carry no G4/G8 trace.
