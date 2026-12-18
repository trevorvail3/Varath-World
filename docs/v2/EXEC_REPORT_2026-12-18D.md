---
title: Living-world and animation design package (directive 2026-12-18D)
type: output
status: active
created: 2026-12-18
updated: 2026-12-18
---
# Living-world / animation package

Design and audit only (D-034). Evidence: **verified** (code read/run) · **sim/emulation** (not a phone) · **reported** · **outstanding**. Workers' results; I spot-checked: `HUMANOID_MONSTERS` at `render.ts:8673`, the literal `2400` fallback at `render.ts:8649`, matrix totals. Not independently re-run.

**Coverage matrix (generated, 249 rows):** 66 implemented in production, 5 lab-only, 106 generic/insufficient, 64 missing, 4 inconsistent, 4 incorrectly synchronised; 81 rows fall in the slice rectangle; every row has a target phase and validation code. Headline gaps: the client reads **0 of 31** attack-style options (all melee uses one overhead strike); no combat axe in the data; 7 of 8 spell kinds have no visible effect; farming, thieving, agility, bounty, construction and foraging have no pose; **no death animation** for players or monsters; run/stun poses unused; 27 humanoid foes animate like animals; reduce-motion never reaches the canvas.
**Safety flag (DEF-25):** lightning is a full-screen 0.16-alpha flash at ~1.77 Hz, ungated; modelled above a general-flash bound. Sim/reported, not a certified photosensitivity test. Smallest safe fix is a few lines; **not applied** — needs your authorisation (outside the approved scope).
**Sync candidates (DEF-27):** wall-clock intents vs discrete ticks (visual up to ~19 s ahead after a 20 s stall, in sim), frozen fishing interval, projectiles spawned off any damage, missing failure events, per-client weather windows.
**Living world specs:** one shared wind state; deterministic world-clock weather chain (13 biomes × 10 types, 0 illegal transitions in 12,000 windows per biome); weather must not regress the visibility audit (flat wash ≥ 0.20 alpha does; thresholds unchanged); today's `drawWeather` costs 0.7 ms (1×) to 3.0 ms (4× emulated) and exceeds the lab's 1.06 ms night headroom, so a cached art-resolution fog layer is proposed; only 12 townfolk have routines, none for quest/shop NPCs; audio: 8 of 21 categories present, 4 missing; all proposals.
**Owner decisions:** (1) authorise the small lightning/screen-shake/reduce-motion safety patch now, or leave to LW-0; (2) day/night calibration (production night veil 0.46 vs lab 0.70); (3) approve DEF-27 test-first investigation; (4) the earlier open decisions stand.
**Not done / outstanding:** no implementation, no physical-device data, no human review of these chapters, IVPF unregistered.
