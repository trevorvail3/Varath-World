# Physical-device acceptance checklist (owner, ~15 minutes)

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
