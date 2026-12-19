# Varath World — feature inventory (V2 Phase 0)

*As of 2026-12-14, commit range `bf035ab`..HEAD of `claude/zealous-maxwell-gmbk4y` (later verified baseline: [ivpf/evidence/G1_BASELINE_RECORD.md](ivpf/evidence/G1_BASELINE_RECORD.md), commit `6dc96a5`). Counts come from `docs/v2/generated/counts.md`.*

**How to read the classes.** "Verified" means a deterministic check that exercises the feature *passes today* (a sim, the validator, or the quest bot) and I ran it. It does **not** mean "feels good" — nobody has played this build interactively in this audit yet (first-hour playthrough is still open). "Not independently verified" means it exists in code and content but no check I ran exercises it. Source paths are under `src/`.

Classes: **V** fully implemented and verified · **I** implemented, not independently verified · **P** partial · **D** data present, not playable · **S** placeholder/stub · **N** planned, not implemented · **B** broken · **O** obsolete/duplicated · **R** requires further design.

| # | Feature | Class | Sources | Evidence / known limits | V2 treatment |
|---|---|---|---|---|---|
| 1 | Deterministic core: ticks, intents/events, injected `now`/`rng` | V | `core/worldCore.ts`, `types.ts` | `sims/tick.ts`, all 26 `sim:*` scripts exit 0 (G1 record; was 20 at 2026-12-14) | Keep. Split `worldCore.ts` (~9k lines) by system when touched; no behaviour change |
| 2 | Save format, versioning, load clamping | V | `core/save.ts`, `client/storage.ts` | `sims/storage.ts` (blocked-storage boot). **No old-save fixtures exist**; `SAVE_VERSION` 1 ignores older saves | Add fixture set + migration test before any save change (Phase 1) |
| 3 | Cloud save (Supabase) | I | `client/cloudSave.ts`, `tools/cloud-test.ts` | Offline/sign-in/refused states handled in code. Not run: sandbox cannot reach Supabase | Test from an unrestricted machine; keep never-overwrite-after-offline rule |
| 4 | Movement, pathfinding, run energy, mounts | V | `client/pathfinding.ts`, core `MOVE`, `TOGGLE_RUN` | `sims/tick.ts`, `sims/world.ts` (reachability) | Keep |
| 5 | World map, 400 wide, regions, towns, zones, camps | V | `content/map.ts`, `towns.ts`, `zones.ts`, `camps.ts` | `sims/world.ts`, `towns.ts`, `zones.ts`, `camps.ts`, validator flood-fill. 1 monster unreachable on foot (`out_cutthroat_hollow_1`) | Fix or relocate that spawn |
| 6 | 21 skills, 355 actions | V | `content/skills.ts`, `actions.ts` | `sims/rates.ts`, `tools/audit-skills.ts`. 8 skills have no unlock for the last 8–15 levels; tool tiers barely change gather rate (lead) | Fill late-level gaps (design); investigate tool tiers |
| 7 | Gathering, crafting, cooking, smithing, herblore | V | core + `content/actions.ts` | `sims/rates.ts` | Keep; rebalance per economy audit |
| 8 | Thieving | V | `content/thieving.ts` | `sims/thieving.ts` | Keep |
| 9 | Farming plots/crops | I | `content/crops.ts`, `CLAIM_PLOT`, `PLANT`, `FERTILIZE` | Quest bot drives `CLAIM_PLOT` only. Growth, yield and fertilizer not covered | Add a farming sim |
| 10 | Melee combat, styles, attack options | V | core combat, `weaponStyles.ts` | `sims/ttk.ts`, `styles.ts`, `combatMatrix.ts`. Spear dominates; hammer/sword lag (see weapons audit) | Rebalance (design pass) |
| 11 | Ranged combat | P | core, `equipBonus.ts` | Works (matrix). One untiered family; quiver bookkeeping only | Tier the family |
| 12 | Magic: bolts, autocast, spells, Grace | P | `content/spells.ts` | Works. Free bolt weak by design. Heal/ward/curse/teleport/enchant spells not exercised by any sim | Cover non-attack spells in a sim |
| 13 | Blessings (protection and offensive) | P | `spells.ts` | Offensive ones used in kit pass. **Deflect blessings cannot be matched to monsters** (monsters carry no melee/ranged/magic style) | Add monster combat style to data (design) |
| 14 | Special attacks | I | `SPECIAL`, `SPEC_MAX` | Fires in kit pass; per-family finishers not asserted | Add per-family special test |
| 15 | Status effects: poison/venom | V | core | `sims/status.ts` | Keep |
| 16 | Bosses and mechanics (slam, enrage, lifedrain, heavy, scaleguard, wardshift) | I | `content/monsters.ts`, core | Survivable only by dodging (97%→1% deaths). Slam can exceed a full bar (63×2.4=151 vs 110 HP) | **R**: slam damage cap and mobile tell length (decision pending) |
| 17 | Combat achievements, boss milestones, pets | V | `combatAchievements.ts`, `feats` | `sims/feats.ts`. ~20 skilling pets rolled by template, not individually checked | Check pet roll table |
| 18 | Death, gravestone, respawn | V | core | `sims/death.ts`. Penalty severity not reviewed | Review in design pass |
| 19 | Ironman / account modes | V | core `ironGuard` | `sims/ironman.ts` | Keep |
| 20 | Mastery (above level 100) and gated gear | V | `content`, core | `sims/mastery.ts`. `equipRequirement` ignores `equipMastery` — a sim-visible gap | Decide: enforce in core (changes behaviour) |
| 21 | Quests: 49, 147 steps, choices, flags | V | `content/quests.ts`, core | `sims/quests.ts`: 48/49 complete, 102 choice options clean. 1 UNVERIFIED (`q_roof_of_your_own`, build step). Lenne quest was unreachable; fixed. 41/49 ≤3 steps; 3 fetch-only | Vertical slice rewrites a few; add build-step support to the bot |
| 22 | NPC dialogue, routines | V | `dialogue.ts`, `routines.ts` | `sims/routines.ts` | Keep |
| 23 | Factions and reputation | P | `content/factions.ts` (36 lines) | Rep gates some dialogue/shop lines. **No rank ladder, no rep sinks** | **R**: full design (Phase 4) |
| 24 | Achievement diaries | P | `content/diaries.ts` | 9 diaries; reward is a single XP lamp. **No tiers or perks** | **R**: tiers and perks |
| 25 | Bounty / slayer-style task system | I | `content/bounty.ts`, `BOUNTY_*` | Content reachable per validator. No sim drives task assign/claim/skip/block | Add a bounty sim |
| 26 | Clue trails | I | `content/clues.ts` | Not driven by a sim | Add a clue sim |
| 27 | Dungeons / delves | I | `content/dungeons.ts`, `START_DELVE` | Not driven by a sim; reachability only by validator | Add a delve sim |
| 28 | Collection log | V | `collectionLog.ts` | `sims/collection.ts`. 123 entries | Keep |
| 29 | Items (710) | V/O | `content/items.ts` | Validator: 0 errors, 141 warnings. **~35 non-pet items referenced nowhere**; 25 granted only by core code; 66 without sell value; 2 duplicate display names | Trace each, then grant or mark obsolete (never delete) |
| 30 | Shops (17), stock tiers | V | `shops.ts` | Validator; economy audit | Keep |
| 31 | Economy sinks | P | core | 2% tax, waypoint tithe, 4 furniture (950k gold total). Amulet loop ≈245k gold/hr; boss EV 1–2.8M/hr | **R**: sinks and faucets (Phase 5) |
| 32 | Housing: rooms, furniture, stations (bank, shrine, crafting) | V/P | `furniture.ts`, core `BUILD_ROOM`, `USE_FURNITURE` | Functional (older vault notes calling it unbuilt are **wrong**). 535 pieces, but only a handful act as stations; the rest are decoration. `q_roof_of_your_own` unverified | Keep; decide which furniture gets real function |
| 33 | Random events | N | none | grep finds none | **R** (design) |
| 34 | New skills (Phase 2 scope) | N | merged scope in `docs/OSRS_PARITY.md` | Deferred by D-003 | Decide after vertical slice |
| 35 | Grand Exchange | P | `exchange.ts`, `exchangeUI.ts`, `server/SUPABASE.md` | Server matching authoritative; **deposits client-trusted — gold/items can be minted**. Not run (no network) | Trust-boundary fix (decision pending) |
| 36 | Player trade, duels | P | `trade.ts`, `duel.ts`, `duelCore.ts` | Client-applied; forgeable. Not run (no network) | Same |
| 37 | Presence, chat, friends, hiscores, name registry | I | `presence.ts`, `chat.ts`, `friends.ts`, `social.ts` | Public read; hiscores forgeable; no rate limit/moderation. Not run | Label as trust-based; harden cheaply |
| 38 | Authoritative multiplayer server | S | `server/serverStub.ts` | Documentation only | Out of V2 scope (gap analysis only) |
| 39 | Character creator, avatar, gear look | V | `characterCreator.ts`, `avatar.ts` | `sims/appearance.ts`, `art.ts` | Keep |
| 40 | Rendering: procedural canvas art, 100% generated | I | `client/render.ts` (~5k+ lines) | 68 screenshots taken, 2 viewed. **No image assets exist** (only an SVG icon) — no image licensing risk, but fonts Cinzel and EB Garamond load at runtime from Google Fonts (`index.html:32-35`, see FONT_LICENCES.md, DEF-38), but a ceiling on visual richness | Art guide + review of all shots (Phase 6) |
| 41 | Audio: fully procedural Web Audio (SFX, ambience, music) | I | `client/audio.ts` | Cannot be heard in this sandbox; never evaluated | Human listen-through; accessibility mute/volume exists |
| 42 | HUD, panels, mobile layout | I | `hud.ts`, `*UI.ts` | Phone portrait: chat and HUD cover much of the playfield (2 shots viewed) | UI inventory and mobile pass (Phase 6) |
| 43 | Tutorial, primer, guide, intro | I | `tutorial.ts`, `primer.ts`, `guide.ts`, `intro.ts` | Never played through | First-hour playthrough (open) |
| 44 | Bug reports, telemetry | I | `ops.ts`, `server/ops.sql` | Insert policies wide open (spam vector) | Harden (additive SQL) |
| 45 | Founder program | I | `founder.ts`, `server/FOUNDER.md` | Not exercised | Review with monetisation (no change without approval) |
| 46 | `rpg/` first-person Three.js prototype | O | `rpg/` | Separate from the game; D-005 says move to own repo | Move (pending) |
| 47 | Hand-written counts in old docs | O | `README.md`, vault notes | Superseded by generated counts | Done for README |

**Tally (47 rows):** verified 18 (+2 dual-classed V/O, V/P) · implemented-unverified 14 · partial 8 · planned 2 · stub 1 · obsolete 2 · broken 0.

**Honest caveats**
- **No feature is classed Broken** because nothing I ran fails at the time of writing (2026-12-14); in the later G1 run `test:net` and `perf` hit the 300 s cap in the sandbox, cause unknown, not shown to be a feature failure. That is a statement about coverage, not quality: 14 rows are unexercised, and the biggest untested areas are the player-facing client (UI, audio, tutorial, mobile layout) and everything that needs Supabase.
- Two previously-"unbuilt" items turned out to exist (housing function; most of the Phase 2 combat parity), so the old vault plan understated the game. Conversely, factions and diaries are thinner than their names suggest.
- A source-code TODO scan found no real TODO/FIXME markers (the "46" I noted earlier were substring matches such as `placeholder=` and "stubble"). The only true placeholders are some legacy spawn coordinates in `content/spawns.ts` (lines ~767, ~791) that a fix-up overrides.

**Gaps this inventory exposes (feeds Phase 1):** sims for farming, bounty, clues, delves, non-attack spells and per-family specials; old-save fixtures; a monster combat-style field; a decision on slam cap; the GE trust fix.
