---
title: Consolidated owner package — Phase 1 verification, IVPF, progression architecture, G14 readiness
type: output
status: active
created: 2026-12-18
updated: 2026-12-18
---
# Consolidated owner package (directive 2026-12-18C)

Evidence: **verified** (I ran/read it) · **reported** (a worker ran it; I did not) · **sim** (real-core simulation, not human play) · **outstanding**.

## 0. Escalation first
`ge_deposit_gold` / `ge_deposit_item` (repo schema `server/SUPABASE.md:253,272`) credit any amount/item to the caller (verified in the schema; **production state unverified**); the shipped client calls them directly. A modified client could mint gold/items and trade them to others. Narrow containment recommended, **not applied**: (1) you run the read-only checks in `server/trustfix/owner-inventory.sql`; (2) after your approval and an isolated check that Varath Idle/Hearthkeep don't call them, revoke EXECUTE on those two functions from client roles (reversible with GRANT; stops new deposits only); (3) real fix = `server/trustfix/` server-custody SQL (146/146 checks in a local PGlite stub; **not proof of Supabase behaviour; NOT APPLIED**). DEF-21, D-031.

## 1. Phase 1 verification and disposition
Independent review (another model instance; not a signed principal): no defect affecting rendering/saves/auth; one import-order fix. Pixel equivalence reproduced from clean builds: 0 differing pixels in 72 comparisons; rollback 6/6; negative control caught (terrain hook only). Flag check 18/18; bundle boundary 0 lab hits (+ negative control); tsc/build/sims/validate/onboarding/layout exit 0 (`test:layout` via direct run). **Controlled paired perf (my run, load 0.08, pinned CPUs, 10 rounds × 300 frames):** 14/16 PASS, 2 INCONCLUSIVE (Knuckle 4× emulated: +3.8 % [−2.4, +10.6], sd 11 %), **0 exceed 5 %**; the earlier 6.9/7.2 % were within measurement noise. Threshold unchanged. **Disposition: conditionally accept**, unsigned (needs a human principal; re-measure the noisy cell; gate `?art=seam` when a real provider exists). No physical-device claim.

## 2. IVPF registration and governance
Package in `docs/v2/ivpf/`: schema-2 game-track roadmap **passes `ivpf standard check`** (a check that the document carries G1–G23, not that the game complies), traceability G1–G23 and directive §1–23 (62 cited paths verified by script), Phase 1 exception record, G14 readiness. **Not registered, not approved, nothing verified in IVPF terms.** Conflict: **IVPF has no exception mechanism** (C14 has no override; governance chat approvals are informational). Recommended compliant resolution (EXCEPTION_PHASE1.md): log your governance approval, keep the seam outside any engine-run milestone, no backdating (seam built 15:40Z before any IVPF record), revert `29d8386` if verification ultimately fails. **G14: NOT READY**; G4/G6/G8/G11 have no evidence; G8 needs human play; every verification needs a signed principal.

## 3. Rights, Supabase (details private: Vault `…/varath-world/private/rights-audit.md`)
Repo evidence: 566 commits since 2026-06-25 (sandbox clone shallow: 83); 537 authored by the AI agent, 29 by you; no third-party files, fonts, audio or images ever committed; dependencies all permissive with hashes; production loads Google Fonts (licence unrecorded); `REUSE.md` reads as free reuse (conflicts with proprietary intent); Varath Idle canon copied into this **public** repo since June. No licence added; visibility unchanged. Private-repo implications assessed (Pages/Vercel/Netlify/integrations), not acted on. Supabase: plan/backups **unverified**; 15-item owner checklist in `SUPABASE_BOUNDARY.md`.

## 4. Validated progression findings (`PROGRESSION_VALIDATION.md`, sim not human play)
Arrows: **7/7** inert (not 4/7) — bug vs documented intent. Items without source: **16** (10 true orphans, 5 code-granted, 1 prototype-only). Inverted prices: **not** an NPC currency exploit (sale cap + toll; 211 shop lines looped, 0 profitable). Bosses: 13/16 **not reproduced**; 11/16 under a stated definition, generic rewards. Quest plate ≥ craftable on stats but ~0 % real difference (boss slam/cleave ignore armour). 1.15–1.47× vs 15.6× refined (like-for-like 1.07–1.39× vs 17.2×; armour 2.6–4.3×). Gather tool replacing weapon **confirmed**. Starting gold 30 in code; 95 unreproduced.

## 5. Progression architecture (`design-bible/`, drafts; proposals only)
Standard ladder + wall at wield 50 (no ordinary weapon rung; unlock time 5.7 h → 24.5 h; tiers 2/7/8 missing); BiS: weapon choice effectively vertical, armour/offhand carry horizontal choice, no universal BiS; 140 named items: 48 with lore, 89 without distinct visuals; boss graph 181 edges acyclic, ladder not in nominal-level order, no boss needs another's reward; acquisition: most gear ≤ 2.6 h p90, skills are the long pole; 12 dead-level runs across 9 skills with 38 proposals (3 need engine code); economy: three bosses exceed a 5× gatherer ceiling; slice gaps (no introductory encounter, no named reward, no first-hour weapon) with a concrete proposal and 10 acceptance criteria. Chapters 10–15, 20–25 + generated JSON + generators with negative controls.

## 6. Roadmap and slice
One roadmap (updated); vertical slice spec 25 = same Knuckle Hills + Ironvale slice as the visual spec; no implementation before G14 or a knowing exception. Conversion sequencing unchanged (equipment/boss/mount/per-item art waits).

## 7. Risks, blockers, decisions needed
**Risks:** (1) possible live Exchange exploit; (2) public repo contains private Idle canon and now V2 strategy docs (sensitive ones moved to Vault); (3) IVPF not registered, so nothing is governed; (4) G4/G6/G8/G11 have no evidence; (5) all gameplay numbers are simulation; (6) seam perf residual in one emulated cell.
**Decisions for you:** (1) approve/deny the Exchange containment steps (§0); (2) the registration steps only you can do (IVPF README §4: set the real project root, recompute digest, type your approvals; record the Phase 1 governance approval); (3) answer the 7 rights questions (Vault); (4) Supabase dashboard facts (15-item checklist); (5) gather-tool fix choice (A restore vs B lookup); (6) approve design direction for: ammo fix as data-only, gap tiers, farming pace, boss slam-vs-armour, slice encounter/named reward; (7) G4/G11 do-or-exclude; (8) designate the independent reviewer principal; (9) decide whether the public repo stays public (sensitive docs now live in the Vault).
