# V2 Phase Zero — Baseline Audit (partial, in progress)

Date: 2026-12-14 · Commit: `bf035ab` (branch `claude/zealous-maxwell-gmbk4y`, tree clean) · Node v22.23.5, npm 10.9.9, Linux container, headless Chromium (`/opt/pw-browsers/chromium`).

Status: **Phase Zero is partly done.** This file records only what was actually run or counted. Anything not listed under "Verified" has not been done.

## Verified (commands run, exit codes)

| Check | Command | Result |
|---|---|---|
| Typecheck | `npx tsc --noEmit` | exit 0, ~5.8 s |
| Build | `npx vite build` | exit 0; JS bundle 1,565 kB (458 kB gzip), single chunk, Vite warns >500 kB |
| Sims (20 of 20 runnable) | `npx tsx sims/<name>.ts` | all exit 0: tick, ttk, rates, world, appearance, art, bonus, camps, collection, death, feats, ironman, mastery, routines, status, storage, styles, thieving, towns, zones |
| Browser tour | `npx tsx tools/shots.ts --out baseline-2026-12-14` | 68 PNGs written (desktop + phone UI panels, 4 times of day, 9 locations). The command hit my 540 s timeout (exit 124) after writing all shots; I did not confirm whether it would have exited cleanly. |

Sim "PASS/OK" means the sim's own assertions passed. It does not mean the game is fun.

Not run: `npm run perf`, `npm run test:cloud` (needs Supabase), `sim:ttk`/`rates` regression diffs against `baseline.*.json`. 20 shot-time connections to Supabase were refused by the sandbox proxy, so **cloud save, sign-in and social features are untested in this baseline.**

## Actual counts (generated from `src/content/index.ts`, not from docs)

| Registry | README says | Actual |
|---|---|---|
| Items | 467 | **710** |
| Monsters | 33 | **85** (16 bosses) |
| Skills | 21 | 21 (matches) |
| Quests | 49 | 49 (147 steps total) |
| Skill actions | — | 355 |
| Spells | — | 14 |
| Shops | — | 17 |
| Achievements / diaries | — | 108 / 9 |
| Collection log entries | — | 123 |
| Furniture / surfaces | — | 535 / 45 |
| Crops | — | 18 |
| Placed world objects | — | 1,709 |
| Factions | — | 4 |
| Overworld | "8 zones, 6 towns" | 400 wide × 400 overworld height (plus arena/interior/dungeon bands) |

Two other stale sources: `The-Vault/.../varath-world/_index.md` says 626 items / 18 skills / 85 monsters, and says Phase 0–1 are "not yet built". The repo's `docs/OSRS_PARITY.md` and git log show **combat parity, thieving, collection log, combat achievements, Ironman modes, mastery-beyond-max, the 400×400 canvas, 14 camps, 6 towns with NPC routines and 8 wild zones were all built on 2026-08-30.** The vault's "V2" plan is therefore largely already implemented; the vault index is the stale document.

## Authoritative-document findings

- **V2 plan:** `The-Vault/Projects/Brands/ironvail-studios/varath-world/2.0/` (master vision + phases 0–4) and, for what actually landed, `Varath-World/docs/OSRS_PARITY.md` (1,017 lines). Phase numbering differs between them (vault Phase 1 "Greater World" = repo Phase 4). Authoritative for status: the repo doc plus git log. Remaining unbuilt per those docs: Phase 5 (real multiplayer) and the 22–24 skill / housing / raid targets in the vault vision.
- **Canon ledger** `docs/CANON_LEDGER.md` still points at `varath_21.html`; the idle game file is now `varath.html` (per vault note). Not yet re-verified against the Varath-Idle repo.
- **21-requirement IronVail roadmap standard:** a vault search for "21-requirement" / "roadmap standard" returned nothing. **I could not locate it.** I will not invent its contents. Needs the file path from Trevor, or the IVPF location.
- **IVPF governance docs:** not yet searched for.
- **Scope issue:** `rpg/` (a first-person Three.js app, commit `bf035ab`) lives inside this repo and its own README says it should move to its own repo. That conflicts with "do not merge Varath World with other IronVail games without authorization." Recommend: leave untouched, flag to Trevor, don't build V2 work on top of it.

## Observations from the screenshots (two viewed so far, not a full UX review)

- Desktop city view renders and looks coherent: named NPCs, fountain, stable, minimap, pack panel.
- Phone portrait: the chat panel and HUD cover a large share of the playfield, and the skill grid shows every skill at level 1 with only icons. These are candidate mobile-UX issues. I have viewed 2 of 68 images, so treat as leads rather than findings.
- Code smell worth noting: 46 TODO/FIXME/placeholder/stub hits in `src/`; not yet triaged.

## Not done yet (Phase Zero remaining)

1. Feature inventory with the nine classifications, per system.
2. Interactive browser gameplay (not just screenshots); early/mid/late test characters via the `?test=1` seam.
3. Performance, memory, load time and save-reliability baselines (`tools/perf.ts`, `sim:storage` is only a check).
4. Per-quest audit of all 49 quests, plus a quest-dependency validator.
5. Per-skill progression audit and time-to-level simulation for all 21 skills.
6. Triage of the 46 TODO-style markers, and of asset/audio inventory.
7. Traceability matrix (vault V2 plan → repo reality → revised roadmap).
8. External research with cited sources (no web research done yet).
9. Locating the 21-requirement standard and IVPF governance.

## Open question (blocks nothing yet)

Your brief was cut off at section 13 ("Do not turn the game…"). Sections 14 onward (probably economy, art, UI, audio, accessibility, testing, deliverables, approvals) are missing, so I have not planned against them.
