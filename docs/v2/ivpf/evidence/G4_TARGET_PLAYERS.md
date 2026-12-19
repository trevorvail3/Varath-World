# G4 target player types (hypotheses, not findings)

Gate text (roadmap.json G4): "a sourced report naming 2 to 3 target player types ... a statement on demand with its evidence." This document supplies the player types. Sources used, and only these: [G10_PILLARS_SCOPE.md](G10_PILLARS_SCOPE.md) (pillars P1-P5 and the persona), the comparables table in [../research/G4_MARKET_RESEARCH.md](../research/G4_MARKET_RESEARCH.md), [../../design-bible/README.md](../../design-bible/README.md), [../../DECISIONS.md](../../DECISIONS.md) (D-057, D-058), the root README, and [../G8_OWNER_TEST_PACKAGE.md](../G8_OWNER_TEST_PACKAGE.md) for the playtest questions.

## Status (read first)
- **These are hypotheses to be tested by the five G8 playtests. They are not findings.** No playtest has run and no player data exists for Varath World, so **nothing in this document is VERIFIED.**
- Labels: **DESIGN-INTENT** = what the approved design documents say the game is built to offer (a statement about the game, not about players). **ESTIMATE** = a guess about who the player is or what they want, derived from the design and the comparables; no evidence. Every claim below carries one of the two labels, or cites the G4 table, whose own labels (VERIFIED listing, REPORTED, UNKNOWN) are quoted as they stand.
- The G4 comparables table shows what comparable games charge and how they are reviewed. It does not show that these players exist in numbers, that they would choose a free offline-first browser game, or that they would choose Varath over a comparable. The G4 demand statement stays as written there ("does not show whether players value or demand it").
- The G8 package default is five sessions and its observer sheet already lists the player types RPG fan, idle fan, classic-MMO player, non-RPG, other. The three types below map onto the first three of those labels so a session can be tagged without new paperwork.

## Type A: the phone-first classic-skilling returner
| Field | Content | Label |
|---|---|---|
| Who | An adult or teenager who already knows OSRS-style skilling and has played a long-running skill-based RPG; now has less desk time. | ESTIMATE (G10 persona) |
| Wants | The familiar loop (gather, process, craft, fight, level) with one-tap actions on a phone, and progress that is not paywalled. | ESTIMATE; the "no paywall" element rests on one two-star Melvor review and one search snippet (G4/G10, REPORTED) |
| Session pattern | Short phone sessions through the day, occasionally longer on desktop. Length and frequency unknown (G4: "Session length and control complaints ... UNKNOWN"). | ESTIMATE |
| Device | Phone browser or installed PWA first, desktop second. | DESIGN-INTENT (P3, D-057: mobile-first, installable) for what the game targets; which device this person actually uses is ESTIMATE |
| What Varath offers | A classic skill-based progression (21 skills, original medieval pixel world), touch-first controls, a local profile that works offline, no purchases (D-058). | DESIGN-INTENT (P1, P2, P3, P4; README) |
| Comparable they would otherwise use | Old School RuneScape (Steam and App Store rows: free entry plus membership, 4.8 of 5 on 94K iOS ratings, 82% positive on 18,551 English Steam reviews). | G4 table rows, VERIFIED listings through a model-written extract; the choice of OSRS as this person's alternative is ESTIMATE |
| What would confirm | Participant of this type finishes the gather-craft-equip loop unprompted, uses touch without stalling, and says they would play again on a phone. G8 session steps 2 and 7 (loop; rotate/switch app and return) and the interview "Would you play again, and why or why not?" | test design |
| What would refute | Repeated touch or readability failures, loss of progress after app switch, or a stated preference to stay on the OSRS client because of its scale or social content. | test design |

## Type B: the idle-game player who wants some active play
| Field | Content | Label |
|---|---|---|
| Who | A player of idle or incremental RPGs, comfortable with long-horizon skill progression and economies, who also wants to take direct control sometimes. | ESTIMATE |
| Wants | Depth, a progression that is bounded and legible, and a choice between low-attention and active play. The Melvor Idle reviews praise exactly this (G4: "depth, and the choice of idle or active play", 2021 and 2024 reviews, a hand-picked sample of eight excerpts). | ESTIMATE; the review sample is not representative (G4) |
| Session pattern | Frequent short check-ins plus occasional focused sessions. | ESTIMATE |
| Device | Phone and desktop; browser play is familiar to this group (free browser idle games exist, per the second-pass notes, REPORTED/unverified). | ESTIMATE |
| What Varath offers | One continuous action per tap for gathering, a deep interconnected progression with a bounded economy, a collection log, diaries and mastery as long-term goals. The idle-style "leave it running" mode is **not** a stated design feature; only continuous single-tap gathering is. | DESIGN-INTENT (P2; G10 core loop) |
| Comparable they would otherwise use | Melvor Idle (Steam: premium one-time purchase, 92% positive on 8,721 English reviews, 87 in last 30 days; App Store 4.8 of 5 on 9.1K ratings) or Idle Clans (Steam Early Access, 74% positive on 1,762). | G4 table rows, VERIFIED listings; the substitution claim is ESTIMATE |
| What would confirm | Participant finds the "what next" direction (G10 M5), keeps playing through the free-play block, and describes the loop as satisfying or deep in their own words. G8 steps 2, 4 (Skills and Journal panels), 6 (free play) and the interview "What did you enjoy most?" | test design |
| What would refute | The participant expects automation or offline progress the game does not provide and says so; or finds active play tedious; or cannot tell what to do next (the first-hour assessment, a scripted bot and labelled SIMULATED in G10, already flags the undirected stretch after the first twenty minutes). | test design plus G10 SIMULATED finding |

## Type C: the reliability-sensitive casual player (offline, low connectivity, accessibility needs)
| Field | Content | Label |
|---|---|---|
| Who | A player who plays where the connection is poor or absent (commute, travel, shared device) or who needs accessibility options (reduced motion, larger text, keyboard play, non-colour cues). Not necessarily an RPG veteran. | ESTIMATE |
| Wants | To launch, play, save and resume without a connection or an account, and without losing progress; options that make the game usable. G4 notes that reviews of comparables report connection errors stopping play (two App Store excerpts, OSRS). | ESTIMATE; the review excerpts are REPORTED and few |
| Session pattern | Unplanned, interrupted sessions; app switching and lock screens mid-play. | ESTIMATE |
| Device | A phone, possibly an older or low-end one; installed from the browser. | ESTIMATE; physical-device performance is not yet verified (DEF-09) |
| What Varath offers | A local profile, two save slots, export and import, reduce-motion, interface scaling and keyboard play, and an installable offline shell. **Not yet delivered:** the service worker and the 192/512 PNG icons do not exist (DEF-37), so offline cold-start launch is currently not supported; the accessibility and save-durability work is planned (task-registry rows C1 and C2). | DESIGN-INTENT (P3, P4; D-057), explicitly "not built" today |
| Comparable they would otherwise use | A free browser idle or RPG game with local saves (the second-pass notes list two itch.io examples, listing-level only), or simply a different game. G4 states no comparable combines a classic skill-based RPG, mobile-first installable web play and offline play, and states this is "a potential differentiator, not proof of demand or uniqueness". | G4 gap statement; the comparison is ESTIMATE |
| What would confirm | Session step 7 (phones: rotate, lock the screen for a minute, return) with progress intact; a participant who needs a setting finds it (step 5) and keeps playing. Offline launch itself cannot be tested by the G8 package until DEF-37 is built; a separate airplane-mode check is tracked in registry row C10.13. | test design |
| What would refute | Progress lost after app switch or reload, settings not found or not effective, or a participant who says they would not play without an account or a store listing. | test design |

## What the playtests must record to settle this
For each of the five G8 sessions the observer sheet already records player type, device, actions, stuck points, and quotes. To test this document, tag each session A, B, C or other, and record verbatim the answers to "Would you play again, and why or why not?" and "What would you tell a friend?". Five sessions cannot establish how many players of each type exist; at most they show whether the type's confirm and refute signals appear. Types may be dropped, merged or replaced after the sessions; that is the intended outcome of a hypothesis.

## Remaining uncertainties
- Age, device mix, session length and willingness to use a free offline-first browser game: all UNKNOWN (G10, G4).
- Android ratings and installs, own-site Tibia and Idle Clans prices, and a broader mobile review sample remain UNKNOWN (second-pass advisory notes, which are not independently verified).
- Whether a person of any type is reachable without paid acquisition: no evidence; marketing is out of scope for this gate.
