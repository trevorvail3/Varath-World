---
title: Package B — integrated V2 design and G14 readiness (2026-12-18)
type: output
status: active
created: 2026-12-18
updated: 2026-12-18
---
# Package B — Integrated V2 design and G14 readiness

Public-safe. Security specifics, rights/exposure findings and owner directives are in the private Vault (Package A is separate). **All figures are model/sim output unless marked; no human play data and no physical-device data exist.** Nothing here is IVPF-verified. Worker-reported results were re-run by the coordinator where noted ("re-run").

## 1. Verification status of this package
Re-run by the coordinator on 2026-12-18: `npx tsc --noEmit` exit 0; `npm run build` exit 0; `npm run check:bundle` OK (128 lab markers, 0 in main, negative control PASS); design self-tests ammo 7/7, armour-boss 10/10, gather-tool 31/31, ladder 17/17, pacing 8/8, slice-encounter 12/12; budget 11/11; sync-core 29 controls; flash-analyser self-test OK (incl. mutation); `ivpf standard check` compliant; `ivpf-trace-check` PASS (existence only); IVPF repo unmodified. Containment SQL stub 138/0 and trust-fix stub 146/0 (private/stand-in only); markup-fix regression test re-run in a clean checkout (patched 26/26, unpatched control 19 pass / 7 fail). **Not** verified: production anything, physical devices, human play, WebKit, legal conclusions.

## 2. Progression framework (design-bible 10–15, 20–25, 40–45)
- **Ladder and the "wield-50 wall" (43):** the wall is the hearthite bar/recipe chain (Smithing 95/Mining 93), not the wield level (~1.3 h). Voidstone gear has no craft recipe, so the 71–90 band has no ordinary melee weapon, plate helm, legs or boots. 14 ordinary items carry hidden gates. Recommendation: **R1** (additive craft routes for 9 existing voidstone ids) regardless; **R2** (ease-only re-timing) is the minimum fix; **R4** meets the ≤3× staircase target but moves voidstone away from idle-game canon (owner decision). No wield level lowered, no requirement raised, no id changed.
- **Horizontal choice (43):** spear wins 93–100% of fights at every stage; weapon choice is vertical today. Do not add a combat axe or any family merely because a matrix shows a gap; evaluate through this framework.
- **Ammunition (40):** all 7 arrows are inert (accuracy/damage land in the melee channel the ammo slot discards). **Data-only fix:** `rngAcc/rngDmg` per arrow (knucklestone 3/5 … hearthite 28/16); do not use the `ranged` flag. Best arrow vs inert quiver +12–18%; melee/magic bit-identical; ids preserved. Risk: cheap bow + top arrow ≈ better bow (optional equip gate).
- **Armour and boss damage (41):** slam/cleave bypassing defence is intentional and well telegraphed — keep. Armour matters for ordinary swings (0.27–0.65× damage rate best-vs-none). Quest plate ≈ best craftable (±noise). Three bosses' armour-mitigable heavy attack has only a log tell (communication gap). No blanket armour increase or boss-damage cut is supported. Optional owner choices: partial slam soak (engine change), plate def 60–70 (feel only).
- **Gathering tool (42):** pure selector picks the best usable tool from equipment + pack; never touches the weapon slot; activity-tool state is ephemeral (no save change); events on cancel/move/combat/death/depletion; renderer reads the activity tool. Data gaps: no tier-2/8 hatchet or pickaxe, rod tiers irregular, ladder stalls at tier 10 from L50.
- **Pacing (44):** no numeric targets finalised. Measured dead-level runs (17 runs over 10 skills; median 6.1 h) and candidate standard (≤1–1.5 h between events through L75, ~4 h at L90+). Short sessions from L50 often contain no level-up → non-level markers needed. Baseline hearthite kit ≈ 19 weeks at 3.5 h/week (assumed activity factor).
- **Life skills and economy (20–25):** see chapters; 38 dead-level proposals (LS-01..38); three bosses exceed the gatherer gold ceiling; starting gold 30 in code.

## 3. Integrated vertical slice (25, 45)
Encounter: **`hill_wolf` ×5 via `q_rooks_wolf`** (existing; no new boss). Reward: **`apprentice_mark_blade`** (existing id, currently stat-less; additive stats proposed: quick slash sword, equip level 20, tier 4) — changes behaviour for existing owners of the prop, needs a changelog flag. Fallback encounter: bandit camp via `q_sq_courier`; fallback reward `bounty_helm` (no data change). Caveat: stab-heavy weaknesses make weapon-family choice only weakly horizontal in the slice. Required slice visuals unchanged: distinct mining/fishing/forestry, representative crafting, sword + spear, ranged, animated water, moving foliage, wind, rain, day/night.

## 4. Animation, living world, safety, lighting, sync, budget (30–39, 46, 47)
- **Coverage matrix:** 249 rows (accepted as a planning tool, not quality evidence). Quality standards per owner item 4 apply to every family.
- **DEF-25 (corrected):** the earlier "exceeds safe flash bound" claim was **not reproduced** (measured luminance step 0.02–0.07; ≤3/s; recalled-threshold basis). The defect stands on abruptness, ungated reduce-motion (DEF-26) and design standard. Prepared patch (localised gradual lightning; reduce motion / reduce flashes / shake level; OS preference as default only) is **not applied**; patched max per-frame step ~80× lower. Not certified compliance.
- **IVPF path for the safety patch:** C14 holds build work until G14. Option A (compliant): register → plan → first build milestone "SAFE-0" → G14. Option B: the owner records a bounded governance decision knowingly (in effect an exception; not recommended while the owner's instruction is not to invent one). `SAFETY_REMEDIATION_DEF25.md`.
- **Day/night (46):** neither 0.46 nor 0.70 is universal. Proposed (R3 lab scale): lit settlements/open country night 0.50, dusk 0.42; closed canopy/ruins/fen night 0.40; indoors 0.56 (kept); caves no time-of-day veil; storm replaces (cap min(night+storm, 0.58)). Measured proxies; physical-device/human review outstanding. Ore nodes fail contrast at every veil → art-contrast fix.
- **Sync investigation (`SYNC_INVESTIGATION.md`):** reproduced: intents stamped with wall clock while the core runs on discrete ticks (after a 20 s stall: first mining XP ~3.6 s → ~20.6 s; real client produced 0 events in 15 s); fishing interval frozen at cast; projectile spawned on every DAMAGE kind; silent failed gather rolls; stale `actionInterval` after weapon swap; per-client weather diverges under clock skew (1 s: 0.16% … 300 s: 46.5% of time); attack option invisible to renderer. Not reproduced: cancel-mid-strike, depletion tick, 2400 literal. Proposed fix (not applied): stamp intents with `state.tickNow`; derive visual impact from the tick oracle (max error 8–10 ms).
- **Combined budget (47):** production renderer has no 4× headroom (≈35 ms desktop callback); new systems at doc-38 caps ≈ +5.2 ms at 4× → they fit only on the R3 art-resolution composition, so the **R3 renderer conversion is a prerequisite** for new animation/atmosphere work. Allocation is arithmetic, not a measured scene; audio cost is a desktop proxy.

## 5. Conversion dependencies (work packages, not phase numbers)
Preserved plan and IVPF roadmap structure. Dependency order: **1 safety/accessibility** (DEF-25/26, DEF-29 markup fix — security path) → **2 shared animation foundations** (tick-stamped intents/impact oracle, activity-tool state, shared wind, R3 art-resolution composition) → **3 player activity animations** → **4 weapon/spell/creature** (coordinated with ladder; no per-item bespoke work) → **5 environmental** → **6 dynamic weather + atmospheric audio** → **7 NPC routines + wildlife** → **8 integrated slice acceptance**. Gates unchanged: G-IVPF, G-EQ, G-CAP, G-DEF01, G-OCC. Phase 2 is not expanded; equipment- and boss-specific animation waits for the ladder decision.

## 6. Rendering seam disposition
Conversion Phase 1 seam retained provisionally: default-off, original renderer intact, independent model review + 72/72 pixel-identical comparisons + paired benchmark (14/16 pass, 2 inconclusive, 0 over threshold) = credible evidence, **not** IVPF verification and **not** IVPF-approved. Recorded as pre-G14, owner-authorised (`ivpf/EXCEPTION_PHASE1.md` §0); rollback = default-off flag / revert. Two inconclusive perf cells remain outstanding.

## 7. Authentication and account architecture
`AUTH_ARCHITECTURE.md`, `AUTH_LOGIN_INVESTIGATION.md`, `visual-bible/ENTRY_EXPERIENCE.md` (R3 entry spec, screens E0–E15). Direction approved for planning (owner dispositions in `AUTH_ARCHITECTURE.md`). Shared Supabase identity + game-branded entry; fix verified session defects first (additive, flagged); offline = separate local profile, explicit import only; no custom auth engine. Defect IDs DEF-30/31. No production root cause claimed.

## 8. Rights and repository recommendation (sanitised)
Direction: private (owner preference). Preconditions and exact owner action are prepared privately. Public-safe facts: no licence file exists; `REUSE.md` reads as permitting reuse and conflicts with D-027 (proprietary) — recommend withdrawing/replacing with an all-rights-reserved statement and a dated record; withdrawal does not revoke anything already granted; fonts Cinzel + EB Garamond are SIL OFL 1.1 (`FONT_LICENCES.md`; Google pages unverified); notices file needed even for closed distribution (`PROVENANCE.md`); no secrets in history (scan counts only). Visibility change does not remove historical exposure; no history rewrite is authorised or recommended.

## 9. IVPF registration and verification requirements
`ivpf/G14_READINESS.md` (0 of 23 verified; NOT READY), `ivpf/OWNER_COMMANDS.md` (exact commands verified against CLI help; stateful ones only in a scratch copy), `ivpf/REVIEWERS.md` (ChatGPT = confirmed advisory reviewer; tiers advisory / independent model / signed), `ivpf/EXCEPTION_PHASE1.md`, `ivpf/IVPF_OBSERVATIONS.md` (verify-without-approval behaviour; for separate review; IVPF untouched). Requirement status: **G8** needs real human sessions on build B0 (`ivpf/G8_PLAYTEST_PROTOCOL.md`; not excludable; no circularity); **G4, G6, G11** → one research brief **`ivpf/RESEARCH_BRIEF_G4_G6_G11.md`** (exact questions, evidence, markets, sources, output tables) for ChatGPT to run — owner only supplies plan/jurisdiction facts; skeleton positions in `ivpf/GATES_G4_G6_G8_G11.md`. G1–G3, G5, G7, G9, G10, G12, G13 evidence listing in `G14_READINESS.md`.

## 10. Owner checklist (ordinary governance and product; security is in Package A)
| # | Action | Needed for | Effort |
|---|---|---|---|
| 1 | Run **Package A** steps (private) | security | per Package A |
| 2 | Hand `ivpf/RESEARCH_BRIEF_G4_G6_G11.md` to ChatGPT; return its tables (advisory) | G4, G6, G11 | 15 min |
| 3 | Decide G8: session count (default 5), recruit players; run on B0 offline | G8 | recruiting + 5×35 min |
| 4 | Install IVPF on the system-of-record computer; follow `ivpf/OWNER_COMMANDS.md` (project root, digest, CA records) | registration | ~1 h |
| 5 | Decide: voidstone/hearthite re-timing R2 vs R4 (canon); soak 0.5 / plate def 60–70 (optional); `apprentice_mark_blade` stats | design | 20 min |
| 6 | Decide day/night proposal acceptance (delegated; no action unless you object) | — | 0 |
| 7 | Auth owner checks C1–C8 (dashboard) and decisions: canonical origin per game, domain for mail, guest accounts, legal text/age rules, delete-account policy | auth | 1–2 h |
| 8 | Answer rights questions (private list: production host/plans, GitHub account control, AI terms, entity/IP assignment, trademark search, OSRS-derived tables) | G3 | 30 min |
| 9 | Confirm physical-device test window (deferred to slice milestone) | G8/G17 | later |
| 10 | G10 weekly hours; G12 Supabase plan/backups | G10, G12 | 10 min |

## 11. Remaining material decisions (consolidated)
Voidstone/hearthite canon re-timing; whether to add soak/plate changes; Exchange restoration route (S1→S3 vs S4); IVPF route for safety patch (A recommended); privatisation timing; REUSE.md disposition; font hosting (link vs self-host); auth origin/mail/guest policy; slice reward stats on an existing item; G8 count; monetisation (none approved → G11 option A default).

## 12. Limitations
No production access; no device/human data; sim results use bots; several design numbers are placeholders by intent; performance runs shared a loaded machine (±25%); WebKit/iPhone behaviour unmeasured; legal statements are not legal advice.
