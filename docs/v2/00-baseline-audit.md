# V2 Phase Zero — Baseline Audit (partial, in progress)

Date: 2026-12-14 · Commit: `bf035ab` (branch `claude/zealous-maxwell-gmbk4y`, tree clean) · Node v22.23.5, npm 10.9.9, Linux container, headless Chromium (`/opt/pw-browsers/chromium`).

Status: **Phase Zero is partly done.** (Superseded for planning by [README.md](README.md); this file stays as evidence.) This file records only what was actually run or counted. Anything not listed under "Verified" has not been done.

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

## Content validator (new: `tools/validate-content.ts`, `npm run validate`)

Deterministic, read-only, reads the live `content` bundle. Checks: duplicate ids, item/monster/NPC/quest/shop/crop/furniture/thieving references, drop chances, quest `requires` cycles, quest-gather items with no source, spawn bounds, item hygiene, acquisition sources, overworld walk-reachability (flood fill using the core's own `buildWalkability`).

- **Real data: 0 errors, 141 warnings.** Every cross-reference resolves. `tsc` still exit 0.
- **Negative control (`npm run validate:negative`)**: plants 7 defects (ghost drop, ghost shop item, ghost quest prerequisite, ghost quest giver, ghost recipe input, duplicate object id, orphan item); all 7 CAUGHT, exit 0.
- Not yet covered: dialogue refs, faction relationship refs, asset/icon files, progression-level reachability (can a player of level N obtain X?), save compatibility, per-recipe cost/profit loops, boss-mechanic validity.

### Findings from the validator (each needs human triage; not yet fixed)

1. **35 non-pet items are referenced nowhere except `items.ts` and `types.ts`**, so nothing grants them: 16 profession outfits (`prosp_*`, `lumber_*`, `angler_*`, `farmer_*`), quest-flavoured items (`maret_key`, `sera_lens`, `berric_notes`, `lodge_badge`, `forge_token`, `seam_marker`, `greyoak_bough`, `orun_shard_large`, `lenne_token`, `pale_record_pass`, `sera_cipher_pendant`) and seven `pot_*_1` potion ids. The potion ids may be dose-ladder variants made by code I have not traced. Treat all as "present as data, not playable" until traced. Do **not** delete: player saves may hold them (§16).
2. **25 items are granted only by core code** (caskets, clue scrolls, Pale gear, `ascendant_ember`, capes, `agility_mark`). Plausible and intentional, but nothing automated proves they are reachable. Needs a sim.
3. **Skilling pets (`pet_*`, ~20)** have no data source. They are presumably rolled from a template in core; unverified.
4. **66 items have no sell value** (mostly pets). Not necessarily wrong.
5. **1 monster is unreachable on foot** from spawn: `out_cutthroat_hollow_1` at (171,225). Could be a real map hole or an intentional portal-only spot.
6. **Duplicate display names:** "Venison" (`venison`, `venison_cooked`) and "Knucklestone Ring" (`ring_1`, `craft_ring_1`). Player-facing ambiguity.
7. **Shop arbitrage is already closed by design:** `marketValue()` caps sale price at the cheapest shop buy price, and a 2% sale tax is destroyed. (My first draft flagged 20 "arbitrage" lines; that was a false positive and I removed the check.) Gold faucet/sink balance beyond shops is not yet simulated.

## Unmerged work found on other branches

`origin/castle/worlddev/2026-11-20-add-2a-scope-phase-2-new-skills-systems-` holds one commit (`b8db806`, +209 lines to `docs/OSRS_PARITY.md`) that scopes Phase 2: random events, diary tiers with perks, faction ranks and rep sinks, housing, new skills. It is **not on main**. Notable claim to verify: faction rep is earned in ~50 quest choices but spent in only 5 places. This is the closest thing to a current V2 plan and must be reconciled, not replaced. The second castle branch has no commits beyond main.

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

## Governance documents not found

Full brief received. Not found in either accessible repo, the vault, or any branch: the **IVPF governance docs**, the **World Bible**, the **Canon Transfer Ledger as a vault document** (only the repo's `docs/CANON_LEDGER.md` exists), **Ivy Foundations**, and the **21-requirement roadmap standard**. They may live in repos outside this session's scope (`Varath-Idle`, `ivstudios`, an IronVail governance repo). Roadmap §29 can't claim to address the 21 requirements until I have them. No owner approvals have been recorded as seen; I treat none as granted.
