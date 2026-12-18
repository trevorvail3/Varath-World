---
title: Pacing targets, dead-level review and session simulation
type: spec
status: draft
created: 2026-12-18
updated: 2026-12-18
---

# 44. Pacing targets (candidate ranges, not final numbers)

Scope: owner direction 2. Design and simulation only. Generator `tools/design-pacing.ts` (self-test 8/8 PASS including negative controls), output `docs/v2/generated/design/pacing.json`. It imports the real progression audit anchors and the ladder2 chain model; it does not duplicate the dead-level work in `life-skills.json`.

**No player data exists.** Every figure is simulation or model. The rule used: present measured current values, give candidate ranges with their justification and uncertainty, and list what playtest data would settle each one. None of these ranges is final.

Evidence tags: verified / sim / model / assumed / outstanding.

## 1. What the model is and how far to trust it

- Hours-to-level come from the audit anchors (L25/50/75/90/100), interpolated piecewise. They assume upper-bound training speed (best method, inputs on hand, no travel, no failure). The new XP/h model in `design-pacing.ts` reproduces the audit anchors within a factor of 0.81 to 1.42 (verified by the self-test), exact for smithing, woodcraft, cooking and farming, 20-40% high for mining, forestry at higher levels; it is used only as a ratio against the audit.
- Session simulation multiplies the upper bound by an assumed effective-time factor f in {1.0, 0.6, 0.35}: the share of a session spent actually acting (walking, banking, reading). f is an assumption with no data.
- Real-core calibration (sim, 3 seeds, L1 character, nearest Knuckle Hills node, 6 minutes, gather restarted after depletion): mining 12.1 ores/min and 228 XP/min; forestry 14 logs/min and 615 XP/min (model assumes 17/min). So the earlier first-hour bot's +19 Mining XP was a bot artefact (it barely mined), not a defect in starting-skill rates. The real core gives 71-82% of the model's gather rate at L1; use the f factors for everything beyond.

## 2. Dead-level runs: review, not duplication

Source: `life-skills.json` (12 runs of more than 10 levels over 9 skills, proposals LS-01..38). Recomputed in hours (model):

- Current runs over 10 levels: 17 in 10 skills as counted by this tool, which also includes the thieving and agility runs; life-skills.json reports 12 runs over 9 skills, and the difference in counting rules was not reconciled (outstanding). Hours inside those runs: median 6.1 h, max 7.75 h, min 0.05 h (verified computation).
- Longest in hours, today: herblore 90-100 14.0 h, woodcraft 90-100 12.0 h, farming 90-100 53.2 h, crafting 92-100 10.2 h, cooking 92-100 9.3 h, forestry 90-100 8.3 h, survivalist 90-100 8.3 h, hunter 90-100 7.9 h, smithing 76-88 7.4 h, fishing 90-100 6.9 h, mining 75-88 6.3 h.
- With all proposals accepted (and the diaries counted): no skill has a run over 10 levels, and the worst gap in hours drops to mining 3.6 h and smithing 3.7 h at 75-88, and herblore 14.0 h to 8.4 h. The 90-100 gaps of forestry, woodcraft, survivalist, hunter, fishing, cooking, crafting, and farming are unchanged by proposals: LS-01..38 give nothing to level 90-100 in those skills (verified from the proposals table).

Review of the proposals (opinions with evidence):

1. Level counts mislead; hours matter. Smithing 9-19 is 0.0-0.1 h (a few minutes of play). LS-04 (Smithing 14) is low priority on pacing grounds. The real smithing gaps are 76-88 (7.4 h) and 97-100.
2. LS-04 "Embercite tier 2" collides with embercite's existing role as the flux ore consumed by every smelt (verified, `actions.ts`). Fill Smithing 9-19 with an existing-item re-tier or accept the minutes-long gap.
3. LS-05/06 (Smithing 80/84, tiers 7/8) and LS-01..03 (Mining 66/70/82) only matter if the ore and bar chain exists at that level; doc 43 R2/R4 already moves voidstone and hearthite chain levels, so these proposals and the doc 43 plan must be sequenced together (they both touch Mining/Smithing 72-90).
4. Agility (12 proposals, 9 shortcuts) and Thieving (7 proposals, 40 dead levels) have no hours model (no action table): outstanding, cannot be priced.
5. Proposed new standard, replacing "no more than 10 levels without an event": no more than about 1-1.5 model hours between accomplishment events through L75 and no more than about 4 h at L90 and above, unless the gap carries a non-level marker (mastery star, kill-count milestone, collection-log slot, diary task). Recorded as a proposal, not a rule.
6. The last 10 levels cost 22-46% of each skill's total hours with no unlocks in many skills. Do not shorten them (it breaks the long-tail feel). Add markers: the diary tasks (verified to exist at some skill levels but not counted by the unlock audit) and the existing 108 achievements are the cheapest vehicle.

## 3. Session simulation (5, 10, 15 minutes)

Table: levels gained in an active skill in a session of m minutes at upper bound (f=1) and f=0.35, plus minutes to the next level and the next unlock (model, upper bound). Extract:

| Skill / start | 5 min f1 | 5 min f0.35 | 15 min f1 | 15 min f0.35 | next level | next unlock |
|---|---|---|---|---|---|---|
| Mining 5 | 9 | 4 | 25 | 10 | 0.4 min | L8 in 2.3 min |
| Mining 30 | 5 | 2 | 12 | 5 | 0.8 min | L35 in 8.4 min |
| Mining 50 | 1 | 0 | 4 | 1 | 2.7 min | L60 in 98 min |
| Mining 70 | 0 | 0 | 1 | 0 | 14.4 min | L75 in 49 min |
| Mining 90 | 0 | 0 | 0 | 0 | 47.8 min | L93 in 157 min |
| Smithing 30 | 6 | 2 | 14 | 7 | 0.5 min | L31 in 1.2 min |
| Smithing 50 | 1 | 0 | 4 | 1 | 3.1 min | L52 in 16 min |
| Smithing 70 | 0 | 0 | 1 | 0 | 11.8 min | L75 in 41 min |
| Smithing 90 | 0 | 0 | 0 | 0 | 50.5 min | L91 in 74 min |
| Herblore 50 | 2 | 0 | 5 | 2 | 2.4 min | L52 in 15 min |
| Farming 30 | 1 | 0 | 5 | 1 | 2.8 min | L32 in 9 min |

Reading (model, f assumed): through about L30 a 5-minute session contains several level-ups and usually an unlock; from L50 a short session often contains no level-up at all (mining 50 at f0.35: 0 levels in 5 minutes, 1 in 15 minutes); by L70-90 a single level takes 12-50 minutes of pure action. That is faithful to the OSRS-inspired feel but it means short mobile sessions at L50+ need non-level feedback (a visible progress bar to the next marker, a kill-count or collection-log tick, a diary task or a daily bounty), which the sim cannot judge but the targets below assume.

Boss session (model, acquisition-times.json bossSets; Bernoulli exact, kill rate upper bound): probability of at least one gear piece in a 10-minute session at entry level: Green Baron 0.97 (100.6 kills/h), Hollow Warden 0.87, Hollow Prophet 0.82, Boneman 0.77, Marrow Keeper 0.76, Spine Warlord 0.59, Pale Warden 0.55, Vorlag 0.55, Delve Horror 0.43, Ashen Wyrm 0.39, Dread Ferryman 0.31, Brann 0.29, Ashen Widow 0.28, Greyback 0.18, Bog Warden 0.06 (7.2 kills/h at entry). Median hours to the full set at entry level 0.2-2.3 h; p90 0.5-6.3 h (Bog Warden is the long one). The coin stack always drops, so no kill is empty.

## 4. Candidate ranges for the seven categories

Each row: measured now, candidate range, justification, uncertainty, playtest data needed.

### 4.1 Early progression (L1-30, first sessions)

- Measured: first quest 0.4 min, first fight won in 23 s (sim, first-hour bot); real-core gather at L1 is 12.1 ores/min, 228 XP/min; L1 to L10 in a gathering skill is 6.7 min mining and 2.3 min smithing (model).
- Candidate range: first level-up at 2 min or less; an unlock event every 3-8 min of play per active skill through L30; first named gear within 30-120 min; first optional boss attempt after 60 or more minutes.
- Justification: a 5-15 min mobile session should contain at least one level-up and one visible new thing. Unlock levels exist at about 1-8, 20-27, 30-37 for smithing, mining and woodcraft (verified, life-skills.json).
- Uncertainty: high (walking time, onboarding friction, reading time unmeasured; f is assumed).
- Playtest: stopwatch of "time to first thing that felt like progress" on a phone; screen-record 10 players for the first hour; log first-session abandonment.

### 4.2 Midgame equipment (wield 30-70)

- Measured: melee kit unlock W30 8.4 h, W40 8.4 h, W50 39.5 h full-chain (model, doc 43); R2 35.9 h at W50, R4 35.0 h; the voidstone kit under R4 at about 8 h.
- Candidate range: step between ordinary kit bands 1.4x-2.5x in hours (never above the existing T-7 of 3x); 2-8 h per new ordinary kit band at upper bound, which is 6-20 real hours at f=0.35; a meaningful ordinary upgrade every 4-10 h of play (about every 1-2 weeks at 3.5-7 h per week).
- Justification: the current 6x step into hearthite is the only break; R4 produces a smooth staircase (doc 43).
- Uncertainty: medium-high (sequential skills are an upper bound; gold, bank and materials gathering are partly modelled only).
- Playtest: players building the W30 and W50 kits unaided: hours per skill and whether they switched to buying.

### 4.3 Profession milestones (skill L25/50/75/99, capes)

- Measured (hours, model): L50 0.4-0.7 h in active skills (farming 2.5 h); L75 2.1-5.1 h; L100 11.5-25.9 h (farming 92.7 h, vitality about 168 h).
- Candidate range: L50 0.4-1.5 h; L75 2-6 h; L99 cape 13-26 h at upper bound for active skills; Farming deliberately longer and passive, with a second milestone path advisable; at most about 4 h between accomplishment events after L90.
- Justification: OSRS-inspired feel: cumulative XP at L50 is 0.98% of L100 (verified), so the first 50 levels fly and the last 25 take most of the time. The finding is the last 10 levels' emptiness, not the XP rate.
- Uncertainty: high: at f=0.35 a 26 h skill is about 75 real hours, or 10-20 weeks at 3.5-7 h per week.
- Playtest: retention of the first players to reach L50 in one skill; time spent per level band.

### 4.4 Ordinary boss farming

- Measured (model): entry-level kill rates 7-100 per hour upper bound; P(any gear piece in 10 min) 0.06 to 0.97 (above); median hours to full set at entry 0.2-2.3; p90 up to 6.3 h (Bog Warden).
- Candidate range: kill cycle 30-120 s including loot; a 10-15 min session holds 3-12 attempts and always shows a reward line; first signature drop median within 1-4 sessions; p90 at or below 5 h (existing T-8).
- Justification: T-8 already sets p90 at or below 5 h for non-chase gear; Bog Warden at 6.3 h and Brann at 2.9 h for the set are the exceptions to review.
- Uncertainty: high for rate (travel, queue, mistakes), low for drop maths (Bernoulli, verified).
- Playtest: kills per hour and deaths on three bosses by 10 players; compare with the model.

### 4.5 Optional rare gear

- Measured (sim and model, docs 11 and 14): baron_longbow +39.8% max (25 kills expected, p90 57), prophet_staff +18.5%, widow_staff +46% (magic L40), spear_9 +57%; classes: optional 2, specialist 16 (verified).
- Candidate range: expected 10-60 kills; p90 at or below 5 h; none mandatory (the ordinary route must clear every fight except designated gear checks); a deterministic shard route priced at p90 kills (doc 14 option A) for non-chase gear; never for pets or mounts.
- Justification: owner rule (no mandatory dependence on exceptionally rare drops); ordinary share of best at least 0.69 in every sampled cell (verified); doc 43 lifts the ordinary share at L60-80 by making spear_9 craftable.
- Uncertainty: medium.
- Playtest: ask whether any item felt required; drop-streak sentiment.

### 4.6 Specialised best-in-slot

- Measured (sim): BiS by category is thin for ranged and magic (one winner per stage), richer for armour by incoming type (3-6 winners per stage); weapon-family niches are not present (spear wins 93-100% in every stage; doc 43 section 5).
- Candidate range: time to full specialist kit 6-30 model hours across 3-5 sources; at least two distinct winners per stage (T-4); niche gain +10-50% inside the niche and -20% or worse outside (S-2).
- Justification: horizontal progression needs items that win somewhere and lose somewhere. Because spear dominates and 1H plus shield is dominated (sim), niches must come from armour, offhand mitigation or a new purpose, not from weapon family.
- Uncertainty: high: the sim bot dodges perfectly and never swaps gear mid-fight.
- Playtest: gear-swap logs; do players keep more than one weapon?

### 4.7 Pinnacle prestige

- Measured (model): Ashen Wyrm pet 32.6 h expected, p99 about 150 h; skill pets 150 h expected (1 per 150,000 actions); Ascendant gear +7.5%/+9.6% over best ordinary (inside the +10% S-3 band) (sim, doc 11).
- Candidate range: expected 30-150 h for a chase with no gear requirement; an account-visible log or title so a long chase has a milestone every 1-2 weeks even with no drop; an optional pity only at or above p99.
- Justification: prestige is a collection chase; only the extreme tail needs a bound, and only cosmetically.
- Uncertainty: high.
- Playtest: survey after 4 or more weeks on whether the chase felt rewarding or punishing.

## 5. Weeks at a given playtime (model)

Weeks to reach, at 3.5 / 7 / 14 hours per week, shown at f=0.6 (3.5 and 7 h) and f=0.35 (14 h):

| Milestone | Model hours | 3.5 h/wk f0.6 | 7 h/wk f0.6 | 14 h/wk f0.35 |
|---|---|---|---|---|
| Mining 50 | 1.0 | 0.5 | 0.2 | 0.2 |
| Smithing 75 | 4.0 | 1.9 | 1.0 | 0.8 |
| Melee kit W30 | 8.4 | 4.0 | 2.0 | 1.7 |
| Edge 50 | 1.3 | 0.6 | 0.3 | 0.3 |
| Melee kit W50 (hearthite, baseline) | 39.5 | 18.8 | 9.4 | 8.1 |
| Smithing 99 | 25.6 | 12.2 | 6.1 | 5.2 |
| Farming 100 | 92.7 | 44.1 | 22.1 | 18.9 |
| Vitality 99 | 167.7 | 79.9 | 39.9 | 34.2 |

At 3.5 h per week the baseline hearthite kit is about 19 weeks away; under R4 it would be about 17-18 weeks (35.0 h), and the voidstone kit (about 8 h) about 4 weeks, a far smoother long-term line. This is the practical case for doc 43.

## 6. What this does not do and what is needed

- No numeric targets are finalised. The ranges above are inputs to a playtest plan, not specifications.
- Real session length, effective-time factor f, abandonment, and the reward value of a non-level marker are unknown; they need data from a first 10-20 player pass.
- Agility and Thieving hours are unmodelled (no action tables).
- Gold, travel and bank time are not included in any hours figure.
