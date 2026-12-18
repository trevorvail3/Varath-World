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

---

## Update 2026-12-14 (b): quests, skills, weapons, gathering (commit see git log)

New generators, all deterministic and structural: `npm run audit:quests`, `audit:skills`, `audit:weapons` → `docs/v2/generated/*.md`. They flag leads for human review; they do not judge fun or writing.

**Quests (49).** Average length is **3.0 steps** (147 steps / 49). 41 of 49 have ≤3 steps; 25 have ≤2 step types; 3 are fetch-only; none has a kill count ≥15 and none lacks a reward. Step mix: choice 40, kill 38, talk 24, gather 17, deliver 12, visit 6, reach 4, learn 4, claim 1, build 1. Read: the quest set is wide but thin. It is dialogue-choice heavy and short, with little exploration (6 `visit` steps), no multi-stage investigations, puzzles beyond riddle choices, or skill-driven steps. This is the strongest evidence for the brief's "improve shallow quests before adding new ones". Caveat: a short quest can still be good; this is structure, not quality.

**Skills (21).** 9 skills have no registry actions (farming, bounty, thieving, agility, vitality, edge, vigour, ward, draw, faith are trained by other systems; mining, forestry, fishing and hunter nodes do have actions). Of the skills with actions, **eight stop unlocking anything 8–15 levels before 99** (forestry, hunter, fishing, survivalist, herblore at L90; construction at L85; crafting L92; cooking L92). Biggest unlock gaps are 12–18 levels (e.g. woodcraft L75→88, hunter L75→90, construction L60→75, forestry L30→45). The upper tail of these skills has no new content to chase. An earlier draft of this audit that estimated hours from XP/baseTime was misleading for gathering and was dropped.

**Gathering throughput** (`sim:rates`, TICK_MS 600, single node, ±10% noise): at level 100 a tier-1 pickaxe yields 17.9 ore/min and a tier-10 pickaxe 22.8/min, only ~27% more, though swing time falls from 1500 ms to 675 ms. Node depletion and respawn, not swing speed, appear to cap throughput, so **tool tiers barely change gathering rate**. Lead, not proven: needs a multi-node sim to confirm it is the depletion model and not the harness.

**Weapons (63 non-tool mainhand: 43 melee / 10 ranged / 10 magic).**
- Ranged and magic are each only **one family** with 10 weapons, all untiered (tier 0); melee has six families across tiers 1–10. Ranged and magic have no tier ladder in this view, so "audit melee, ranged and magic separately" starts from the fact that two of the three styles are thin.
- **Real dominance:** at tiers 4, 6, 9 and 10, `spear_N` has the same speed as `dagger_N` (1800 ms) with higher accuracy (23 vs 18 at T4) and strength (11 vs 6). Daggers are strictly worse stabbers unless they carry a special or a different attack option the data doesn't show. **Claymores beat hammers the same way** (same 3400 ms, 25 vs 18 strength at T4), but hammers deal crush, so the weakness triangle may justify them against crush-weak enemies. 20 static dominance pairs in total.
- Static stats only. Specials, attack options, enemy weakness mix and real fights are not modelled yet; the combat sims (`sim:styles`, `sim:ttk`) are the next stop.

**Next in Phase 0:** feature inventory with the nine classifications; combat sims split melee/ranged/magic including consumables; quest completion by deterministic run (the real test of dependency and soft-lock risk); economy faucet/sink sim; first-hour playthrough; perf, memory, save reliability; TODO triage; asset/audio and accessibility audits; read-only review of `server/ops.sql`.

---

## Update 2026-12-14 (c): deterministic quest-completion run (`npm run sim:quests`)

A scripted bot drives the real core (same `INTERACT` / `CHOOSE` intents a client sends) through every quest in dependency order, then repeats under two branch policies (first / last non-wrong option) because the graph has mutually exclusive choices. It runs in ~3 s.

**Result: 48 of 49 quests completed (union of both branch policies); 1 unverified; exit 0** after the fix below. Before the fix it was 47/49 with one real failure.

- **Defect found and fixed: `q_lodge_lenne` could never be offered.** It required `lenne_became_contact` (set only by the wolf-killing branch of `q_white_in_the_trees`) but was blocked by `guild_lodge_contacted`, which that same quest grants to **every** finisher. Wolf-killers, the only players meant to get this quest, were locked out forever, so the "repair" quest meant to give them a road into the Lodge did nothing. Fixed in `src/content/quests.ts` by blocking on `guild_lodge_rank_2` instead (also granted by the Lodge Trial, so the two stay mutually exclusive). Verified by the sim: reachable after the change.
- **Unverified: `q_roof_of_your_own`** has a `build` step the bot does not drive. Not a pass, not a fail.
- **Two mutually-exclusive lockouts are intended-looking but worth a design review:** killing Maret's white wolf closes `q_lodge_trial`; selling the Skritt shipment closes `q_skritt_partner`.
- **102 choice options** inspected; no option references a missing item.

Two bugs in my own bot were found and fixed along the way (it ignored creatures wandering off their spawn tile, and filled its own pack). Both are noted because an earlier version of this entry's numbers (20/49, then 32/49) were bot failures, not game failures.

**Limits of this evidence:** gather steps are *granted* to the bot (acquisition is the validator's job, and it flagged items with no source); the bot is level 100 and invincible (level-gate comfort and difficulty are untested); it proves the graph completes, not that any quest is good or that a real player can find the NPCs.

Regression after the quest fix: collection, towns, zones, feats, mastery, routines, storage sims exit 0; validator 0 errors; negative control still catches all planted defects; build passes.

---

## Update 2026-12-14 (d): melee vs ranged vs magic (`npm run sim:matrix`, ~45 s)

Output: `docs/v2/generated/combat-matrix.md`. Seeded (4 seeds), single-target, best *wearable* weapon per family at levels 20/50/80/100, same armour for every loadout, 5 targets per band (including bosses), offence pass (unkillable player) plus survival pass (20 food, eats at 55%).

**A bug in my first run, caught by reading the rows:** the harness equipped mastery-gated Ascendant weapons at level 50 because `equipRequirement` checks level only. Those numbers were discarded; the sim now excludes `equipMastery` gear. The shared `levelMatchedPlayer` helper that the older sims use has the same blind spot (it picks by tier and ignores mastery); worth fixing before anyone trusts those fixtures for high bands.

**Findings (median TTK relative to the fastest melee family on the same target; 1.00 = fastest):**

| Band | sword | dagger | spear | hammer | claymore | bow | staff (free bolt) | staff (autocast) |
|---|---|---|---|---|---|---|---|---|
| L20 | 1.55 | 1.00 | 1.00 | 2.61 | 2.40 | 1.97 | 3.59 | 1.44 |
| L50 | 2.13 | 1.33 | 1.00 | 3.11 | 2.00 | 1.86 | 3.59 | 1.49 |
| L80 | 1.33 | 1.86 | 1.00 | 2.14 | 1.00 | 1.33 | 3.63 | 1.08 |
| L100 | 3.72 | 1.45 | 1.00 | 3.78 | 2.99 | 2.66 | 5.77 | 1.44 |

1. **Spear is the fastest melee family at every band** (and it is the tier-10 weapon wearable at only Edge 50). Sword, hammer and claymore are 1.3–3.8× slower on the same target. This matches the static finding that daggers are outclassed by spears, and extends it to every non-spear family. Whether hammer/claymore earn their place through crush/slash weakness is **not tested**: this sim does not pick weakness-matched targets or switch attack options.
2. **Ranged is 1.3–2.7× slower than best melee, and uses ammo** (median 1–18 arrows per kill; real costs not yet priced).
3. **Magic's free bolt is 3.6–5.8× slower**; autocast is competitive (1.1–1.5×) but spends Grace (12–60 per kill) and depends on altar refills. The code comment says this is deliberate ("magic's sustained DPS under melee"). The result is a style that is mostly a Grace-management minigame, not a free alternative.
4. **Survival is about the target, not the style.** All eight loadouts die in 22–27 of 80 survival fights (28–34%). At L100 every loadout dies 8/8 against the Greyback, Cindrath, the Delve Horror, the Dread Ferryman and the Gaunt Below with food alone; the L60 Spine Warlord kills 7 of 8. **This does not show these bosses are unfair.** The bot uses no blessings, potions, specials or prayer-style prep, which the game intends players to use. Re-run with consumables before drawing a conclusion.
5. **The gear ladder tops out early.** Tier-10 melee weapons require only Edge 50. Between level 50 and 100 the weapon progression is a handful of boss uniques and the mastery-gated Ascendant tier, so levels 50–100 add accuracy/strength only through the level itself. This is a progression-design lead for Phase 5, matching the skills finding of unlocks ending 8–15 levels early.
6. **Armour is style-agnostic** in this harness (one best set for all). Armour-triangle depth was not tested.

**Not yet done in combat:** consumable/blessing/special use; weakness-matched targets and attack-option switching; enemy behaviour variety; death penalty and gravestone recovery; ranged/magic *progression* across tiers (both families are untiered, ~10 weapons each).

---

## Update 2026-12-14 (e): economy faucets and sinks (`npm run audit:economy`)

Output: `docs/v2/generated/economy-audit.md`. Static expected-value analysis of a **local, client-side economy**. It is not a measurement of player behaviour, and nothing here says the Grand Exchange (a shared, Supabase-backed order book) is secure; see the trust-boundary review still to come.

**How gold works:** no monster drops coins. Gold enters only by selling items to NPCs at `marketValue` (sell value, capped at the cheapest shop price, minus a 2% destroyed tax). That cap already closes the simple buy-low/sell-high shop flip (the first draft of this audit wrongly flagged that; removed earlier).

**Findings**

1. **One shop-fed crafting loop is a standout faucet:** `craft_neck_orun_make` (Crafting 92) buys 3 gold bars + 2 cut gems from `shop_builder` for ~1,632 and the Orunwrought Amulet sells for 5,000 (4,900 after tax): **+3,268 gold per craft, no gathering**. Unlimited it would pay ~905k/hr, but shop stock (30 units, 12-minute restock) caps it at **~245k gold/hr**, comparable to the best L100 gathering (250k–350k/hr) and available with zero gathering and zero risk. It also grants 560 Crafting XP per craft. 17 shop-fed loops are profitable; the rest are small (≤25k/hr stock-capped).
2. **Boss farming out-earns everything on paper:** expected drop value gives ~1–2.8M gold/hr for L76–L125 bosses vs a median of ~117k/hr across all 80 monsters and 250k–350k/hr for L100 gathering. Several of those bosses killed the bot 100/100 times with food alone, so the rate is only reachable with preparation; this is consistent with a prestige-boss design, but it makes gold income spread 10× between playstyles.
3. **Sinks are thin.** The explicit gold sinks found: the 2% sale tax, a waypoint tithe, shop purchases, and **4 furniture pieces costing 950,000 gold in total** (the largest single sink, about 4 hours of top gathering). No upkeep, repair or decay system exists. Quest gold is only 16,020 in total. A late-game player earning 250k+/hr has almost nothing to spend it on except Grand Exchange trades, which points to **inflation risk in the shared economy** if gold is a shared currency, and to a design opportunity (cosmetics, housing tiers, rationed consumables) rather than a tax-heavy fix.
4. Gathering gold/hr at L100 ranges from ~84k (hunter) to ~348k (forestry), a 4× spread between gathering skills at the same level. Not necessarily wrong, but it means some skills are not worth training for gold.

**Limits:** per-minute gather rate is an assumed 15/min, upper bound (ignores banking, depletion, competition); combat income ignores food and potion costs and deaths; Grand Exchange prices are player-set and not modelled; quest and diary XP/item rewards are not valued.

## Update 2026-12-14 (f): Supabase and trust boundaries (read-only review)

**Scope and limits.** Read from the repo only: `server/SUPABASE.md`, `server/ops.sql`, `server/README.md`, `server/serverStub.ts`, `src/client/{exchange,trade,cloudSave}.ts`, and the `GE_MOVE`, `TRADE_APPLY`, `DUEL_STAKE` cases in `src/core/worldCore.ts`. **The deployed database was not inspected**: the sandbox cannot reach Supabase, so the RLS policies and functions actually live may differ from the repo's SQL. Nothing was changed. Every item below is a *documented-design* finding, not a live exploit confirmed against production.

**Trust model in one line:** the game is single-player with the client as the authority. The only server-authoritative component is the Grand Exchange's order matching. `server/serverStub.ts` is documentation, not a running server.

| Surface | Authority | Finding |
|---|---|---|
| `world_saves` | client | RLS is own-row only (good). The `data` jsonb is client-authored; `save.ts` load validates types and clamps, but it cannot tell a legitimate save from an edited one. Any player can give themselves any XP, items or gold. Acceptable for single-player, not for anything shared. |
| `world_hiscores` | client | A user can upsert any stats on their own row, so hiscores can be forged. Public read. |
| GE (`ge_*`) | server for matching only | `ge_deposit_gold` and `ge_deposit_item` take any amount or item id with no proof of ownership. Core `GE_MOVE` `give`-direction just *adds* gold/items locally. A modified client can mint gold or items into the wallet and sell them. This is the **highest-severity item**, because it affects other players (market prices, buyers' real gold). No qty/price upper bound visible, so `qty*price` overflow of bigint is worth a test. `p_item` is unvalidated text. No GE fee. |
| `trades` | client | Goods live in each save; each client applies its own half via `TRADE_APPLY`. The `get` side comes from the intent the client dispatches, not from the server row, so a modified client can claim to have received anything. Duplication is possible. `tradesApplied` stops accidental replay only. |
| Duels | client | `DUEL_STAKE` validates against local state; the settle path is likewise client-applied. Same model. |
| `world_presence`, `world_chat`, `world_names` | mixed | Public read. Chat insert is limited to own user id and 200 chars, with no rate limit or moderation. |
| `bug_reports`, `telemetry` (`ops.sql`) | open insert | `with check (true)` for anon and authenticated: spam vector, `user_id` not bound to `auth.uid()`, no size limit on `description` or `state` jsonb. |

**What this means for V2.**
1. Single-player progression is fine as it is. Do not spend effort anti-cheating it.
2. Anything *shared* (GE, trade, duels, hiscores) is forgeable. The roadmap must not describe any of these as secure (directive §27/§34). Until fixed, GE and trade should be treated as "friendly, trust-based".
3. The cheapest real fix for the GE is **server-side**: make the GE wallet the *only* place GE gold lives (deposit becomes a one-way, rate-limited conversion with a server-held cap per day), or drop deposits-from-client and credit GE gold only from GE sales. This is a design decision for Trevor (it changes how the GE feels), so it is logged as an open decision rather than done.
4. Cheap hardening with no gameplay change: `check` constraints on `ge_*` quantities/prices; size limits and `user_id = auth.uid()` on `bug_reports`/`telemetry`; a per-user daily deposit cap.
5. Authoritative multiplayer would need the core running server-side (the architecture already allows it: pure core, injected `now`/`rng`, intents in/events out) plus per-player intent validation. That is a Phase-9 question, out of V2 scope.

**Constraint for any SQL change** (GOVERNANCE §2a): the Supabase project and `auth.users` are shared with Varath Idle and Hearthkeep. Changes must be additive, reviewed, proven not to break those games, and have a rollback script. Nothing was applied; no SQL file was edited. Next step if approved: write `server/migrations/` proposals, test them in a local Postgres, and apply only after Trevor confirms.

## Update 2026-12-14 (g): combat re-run with consumables, blessing, special and slam-dodging

Outputs: `docs/v2/generated/combat-matrix-kit.md` (`npm run sim:matrix:kit`) and `combat-matrix-kit-dodge.md` (`npm run sim:matrix:dodge`). Same seeds, targets and loadouts as update (c). Offence numbers (TTK) are unchanged by design; this changes only the survival pass.

**Kit pass:** 14 food plus the style's buff potions (Vigour/Edge for melee, Draw for ranged, Ward and Brace for all) drunk before the fight, an offensive blessing held when Faith allows (Zealot's Fury, else Keen Devotion), and the special armed whenever the bar is full. **Dodge pass:** the same, and the bot steps out of an armed boss slam, then walks back.

Mean death rate across the 40 loadout/target fights per band:

| Band | Food only | + kit | + kit and dodge |
|---|---|---|---|
| L20 | 1% | 2% | 2% |
| L50 | 19% | 17% | 0% |
| L80 | 4% | 3% | 3% |
| L100 | 100% | 97% | 1% |

**Findings (what the evidence supports, and what it does not)**
1. **The earlier L100 result was a bot limitation, not an unfair game.** Consumables alone changed almost nothing (100% to 97%). Dodging the slam is what separates death from survival (97% to 1%). The slam is a position-based mechanic with a 2.2 s windup, so a bot that never moves cannot win. My earlier note that "all loadouts die 8/8 at L100" should be read that way.
2. **Slam damage can exceed a full health bar.** Dread Ferryman: max hit 63 x 2.4 slam = 151, against 110 HP for a level-100 Vitality character. Standing in a slam is a guaranteed one-shot death at that level. That is a legitimate design (it is telegraphed), but it makes the game a *reaction check* for these bosses, and the directive says not to drift towards high-input action. Open question for the design bible: is a 2.2 s tell on a phone enough, and should a slam be capped at a fraction of max HP (e.g. 75%) so a mistake costs food, not the run?
3. **With a perfect dodge the bosses look easy.** Zero deaths in 40 L100 fights with kills in 14 to 65 s. Caveat: `levelMatchedPlayer` hands the bot best-wearable tier-10 gear for free and an unlimited quiver and Grace, and the bot has a perfect, instant dodge. The real difficulty sits between the two extremes and needs a human playtest or a dodge model with reaction latency. I am not claiming bosses are too easy, only that this sim cannot show they are hard.
4. The L50 band is the only place the kit matters (19% to 17%, 0% with dodge): mid-game bosses with slams are where an undodged mistake costs the most.
5. **Not measured:** deflect blessings (monsters have no melee/ranged/magic field, only `attackRange` and a weapon-style string, so the right protection cannot be chosen from data; itself a finding), weakness-matched attack-style switching, prayers' Grace drain over long fights, and potion/food cost.

**Next for combat:** add a reaction-latency option to the dodge model (e.g. 600 to 1200 ms), then decide on the slam cap and whether monsters should declare a combat style.

## Update 2026-12-14 (h): first-run path on a phone, frame cost, network chatter

**Method.** `tools/onboarding-smoke.ts` (`npm run test:onboarding`, optional `--landscape`) drives the *real* first-run path that `?test=1` skips: sign-in gate, character creator, intro, controls primer, opening coach and First Steps checklist, with touch input at 390x844 (portrait) and 844x390 (landscape). Supabase is **mocked at the network layer** with a fake local session; reads return empty, writes succeed. No real account was used and nothing left the machine. It therefore tests onboarding and client behaviour, not cloud behaviour. Screenshots are kept out of git (scratch only). Commit: HEAD of this branch at run time, built `dist/` served by `vite preview`, headless Chromium (software rendering).

**Results (one run per orientation; not statistically meaningful, so treat as a smoke test)**
- Cold load to first screen about 3.1 s; to standing in the world about 16 s, most of it intro and primer that I clicked through. 0 page errors, 0 console errors in both orientations.
- Creator, intro, primer, coach and First Steps all appear and advance. A tap-to-walk completed the "Take a walk" step; the checklist then pointed at the old man in the clearing. The first-run guidance works.
- **Frame cost** (`tools/perf.ts`, desktop 1280x800, software rendering): 8.1 to 12.4 ms mean per frame across six scenes, worst peak 15.1 ms. Inside the 16.7 ms budget here, but this is a desktop-class CPU in a headless browser, not a phone. **No mobile or low-end measurement exists**; the real mobile frame cost is unknown. In-game meter on the phone-sized run read 3.7 to 4.7 ms (smaller canvas).
- Not measured yet: memory growth over time, long-session behaviour, load of a late-game save, real-device performance.

**Findings**
1. **Portrait phone layout hides the playfield (likely, not pixel-confirmed).** At 390x844 the opening screen shows the First Steps card, a 143 px chat log and the open 8-tab Pack panel together. The camera centres the player at canvas centre (about y=422), which is exactly where the chat log sits; I found no camera offset in `render.ts`, `loop.ts` or `main.ts`, and no avatar is visible anywhere in the frame. In landscape the avatar is visible at centre. My attempt to collapse the chat in the script failed (wrong selector), so the hidden-avatar claim rests on layout geometry plus absence in the image. This matters: the game is mobile-first and a new player's first view may not show their own character.
2. **Panels overlap in landscape.** The First Steps card sits on top of the chat header, and the open Pack covers about 40% of the width. 390 px of height leaves little world.
3. **The Pack opens by default** on a fresh character, on a phone. A new player starts with the most intrusive panel open.
4. **Sign-in is mandatory for first play.** Outside `?test=1`, `start()` shows the gate unless a session exists, and I found no guest or offline path in `login.ts`. After a first sign-in the game can play from a local copy when the cloud is unreachable. This conflicts with a literal reading of "offline-capable"; treat it as a design decision, because a guest mode would affect saves, names and the shared account.
5. **Background network chatter.** In about 50 s of idle play the client made roughly 130 requests, about 2.6 per second, mostly polling `trades` (26), `duel_msgs` (32), `world_presence` (26 reads + 26 writes) and `world_chat` (11). At about one call per 1.5 s per table, 100 simultaneous players would be around 260 requests per second on a free-tier Supabase project, and it costs battery on mobile. Polling for trades and duels when the player is not trading or duelling looks avoidable (poll only while a trade or duel is open, back off when idle). Caveat: the mock returned instantly with empty bodies, so real latency and error backoff are untested.
6. The mocked run also confirms the first-run *write* path: save, name registration, hiscore and telemetry posts fire as designed.

**Not yet done in Phase 0:** a real play session beyond the first minute (first quest through first level-ups); early/mid/late test characters via `?test=1` for UI at each stage; memory/long-session profile; real-device mobile check (needs a physical phone or an unrestricted emulator); accessibility audit; asset inventory is complete (none exist); external research log.

## Update 2026-12-18 (i): Phase 0 remediation and completion

Superseded findings from (h): finding 1-3 (phone layout) **fixed and re-measured**; finding 4 (no offline) **resolved by D-009** (offline had been removed deliberately in `1d3b51a`; restored, isolated); finding 5 (network chatter) **reduced 57-91 %** (`NETWORK_INVENTORY.md`). `tools/firsthour.ts` is now `tools/onboarding-smoke.ts` because it is an onboarding smoke test; progression is assessed by `sims/firsthour.ts` and `FIRST_HOUR_ASSESSMENT.md`. New: soak (`EXTENDED_SESSION.md`), accessibility (`ACCESSIBILITY_AUDIT.md`), research (`RESEARCH_LOG.md`). Everything is summarised, with the risk register and roadmap recommendation, in `PHASE0_CLOSURE.md`.
