# Physical-device acceptance checklist (owner, one consolidated pass, ~30 minutes)

**Scheduling (owner direction 2026-12-18: no repeated minor testing).** Do this **once**, at milestone **M-A: the Knuckle Hills + Ironvale slice preview** (it will carry the seam flag, integer zoom, the occlusion cue and the slice's miniature progression). This is the single list; sections A–F cover performance, readability, controls, equipment interaction and progression. If you want a baseline on today's build sooner, run only A and the Info-tab benchmark (5 minutes) — that one number is the most valuable missing data point.

**Status: OUTSTANDING.** Nothing in Phase 0 was measured on a physical phone. All layout, frame-time and soak numbers come from desktop Chromium (software rendering) and headless mobile *emulation*. Emulation proves layout logic, not safe-area geometry, touch feel, GPU cost, thermals, audio or iOS Safari quirks. Do not treat any phone claim as verified until this list is filled in.

Test on a real iPhone (Safari **and** "Add to Home Screen" standalone) and, if you have one, a mid-range Android. Use a **fresh** character (new account or offline slot) for 1–5.

Report each line as PASS / FAIL / NOTE (+ device model, iOS version, orientation).

## First 60 seconds (UI-1…UI-4 in INTERFACE_STANDARD.md)
1. Fresh character: can you see your avatar immediately, not under chat / checklist / dock? (PASS only if you can point at it without scrolling or closing anything)
2. Bag/menu tabs start closed; chat shows ~2 lines; First Steps card is small and has a working ▾ and Skip.
3. Notch / Dynamic Island / home-indicator: no HUD element is clipped or sits under them. Check portrait **and** both landscape directions.
4. Rotate portrait ↔ landscape three times: avatar stays visible, nothing overlaps, nothing needs a reload.

## Touch (UI-5)
5. Tap-to-walk lands where you tapped, including near the edges and under your thumb.
6. You can hit every dock tab, chat filter, ▾ and Skip first time without mis-taps.
7. Open Shop, Bank, a workstation and dialogue: each fits the screen, scrolls with a thumb, closes with an obvious control.
8. Pinch-zoom: note whether the page zooms (it is currently blocked by `user-scalable=no`; see ACCESSIBILITY_AUDIT.md). Is the in-game UI scale control enough for your eyes?

## Performance and battery
9. Walk and fight for 5 minutes: is it smooth (no visible stutter)? Does the phone get warm?
10. Battery drop over 15 minutes of play: ___ %.
11. Background the tab for 1 minute and return: game resumes, no error, character not teleported or duplicated.
12. Lock the phone for 5 minutes and return: same.

## Audio (if the game plays sound)
13. Sound starts only after a tap; mute works; silent-switch behaviour noted.

## Offline and network
14. "Play offline" creates a character without sign-in; Exchange refuses politely; reload keeps the character.
15. Airplane mode mid-session: game keeps running, no data loss message that is alarming or unclear; reconnect recovers.

Send the filled list back; results go into `docs/v2/generated/physical-device-results.md` and move the matching rows in FEATURE_INVENTORY from Outstanding to Verified.

---
## Added 2026-12-18 (consolidated milestone checklist)
**Section A — Benchmark (2 min).** Open `<preview>/lab.html`, Info tab → run the 60 s benchmark in R3 at night; send the one result line, plus device model, iOS/Android version, battery % before/after, whether the phone felt warm.

**Section B — Readability (outdoors if possible, brightness ~50 %).**
16. Can you find yourself instantly in: open ground, forest, ruins, Ironvale streets, at day, dusk and night? Note any place you lose the character (DEF-08).
17. Ore nodes: tell active from depleted and tier from tier at a glance on the grey Knuckle plateau at dusk (DEF-01). Trees: harvestable vs decorative. Fishing spots.
18. Enemies and NPCs: spot an enemy before it is adjacent; tell a shopkeeper from a guard.
19. Text: read the shop, bag and journal at arm's length; is any description clipped? (DEF-03; try a small phone if you have one.)

**Section C — Zoom and controls.**
20. Try each world-zoom step (1×/2×/3×) in portrait and landscape: are tiles tappable; can you see enough world; is pixel art crisp and does it scroll smoothly (no shimmer or wobble)?
21. Change the interface scale (S/M/L) and the browser text size: does the game still lay out? Is browser pinch-zoom usable (if the lock has been lifted in the build) and does it fight with world zoom?

**Section D — Equipment interaction.**
22. Equip, unequip and compare a weapon and an armour piece: is the worn look recognisable on the character; do you understand why one is better?
23. Change your accent/colour within the approved set: does the character stay readable?

**Section E — Progression (play 10–15 minutes from a fresh character).**
24. Does the first 15 minutes feel rapid and clear (what to do next, first level-ups, first gear upgrade)? Write down where you were bored or lost.
25. Gather → craft/buy → equip → fight: does each step lead to a visible, felt improvement?

**Section F — Reliability.** Re-run items 11, 12, 14 and 15 above once; a 30-minute continuous session: any slowdown, crash, reload or lost progress? (feeds DEF-10).

Results go to `docs/v2/generated/physical-device-results.md`. **Until this is returned, no document may claim physical-device verification.**
