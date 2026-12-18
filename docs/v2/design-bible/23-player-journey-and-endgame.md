---
title: "V2 Design Bible 23 - Long-term player journey and permanent endgame"
type: spec
status: draft
created: 2026-12-18
updated: 2026-12-18
---

# 23 - Long-term player journey and permanent endgame

Design only. Evidence tags: verified, sim, inferred, assumed, outstanding. Hours are ESTIMATES from the audit model (`docs/v2/generated/progression-audit.json`) and `life-skills.json`, never measured play. All content here is a PROPOSAL; nothing changes the level cap (L100 = 12,000,000 XP), the XP curve, or save data. Combat numbers, boss ladders and acquisition times are owned by `13-boss-ladder-and-rewards`, `14-acquisition-time-and-power-standards` and `15-simulation-and-balance-targets`.

## 1. What the long game is built on (verified)

- Level cap 100 per skill; XP cap 100M. Mastery stars at 25M, 50M and 100M XP each mint one Ascendant Ember (flag-guarded, once per milestone).
- Ascendant tier needs 25 embers in total; 63 are mintable across all skills (verified), so the pool has headroom of 38 for choices.
- Hours to L100 per skill (ESTIMATE): fishing 13, forestry 16, hunter 15, construction 16, survivalist 17, cooking 21, mining 21, crafting 22, woodcraft 22, smithing 26, herblore 26, farming 93. Combat is separate.
- 22 capes, a collection log, combat achievements, diaries and per-skill pets (2-5% bonus) already exist as registries (verified).
- Nothing resets. No prestige loop exists, and none is proposed here.

## 2. Journey phases (PROPOSAL)

Phases are defined by what the player can newly do, not by hours; the hours are ESTIMATES of an engaged player.

| Phase | Levels (skill and combat) | Approx. hours (ESTIMATE) | New capabilities | Gear shape |
|---|---|---|---|---|
| 1. First steps | 1-15 | 0-2 | Gather, smelt, craft, first fight, first quest, first named reward | Single linear ladder: tier 1 kit to a first crafted piece |
| 2. Early ladder | 15-40 | 2-12 | Tier 3-5 tools and gear, first boss, first region, first house tier | Ladder with the first branch: melee, ranged or magic |
| 3. Branching midgame | 40-70 | 12-45 | Style specialists, boss components, regional marks, shortcuts, farming loop | Three equal-time routes to near-BiS (see `11-bis-and-horizontal-progression`) |
| 4. Late game | 70-90 | 45-100 | Tier 7-9, prep potions, pinnacle bosses, cape of a trade | Choose a build identity; legendary variants |
| 5. Endgame network | 90-100 and mastery stars | 100+ (open) | Collection, pinnacle, regional mastery, combat achievements, cosmetics | No new numeric power ceiling past tier 10 |

The range 100+ is open by design: Farming alone is about 93 hours, so a full-skill player spends several hundred hours (ESTIMATE; the audit model assumes optimal play).

## 3. Phase design rules (PROPOSAL)

1. **Every phase must hold at least three unlocks the player can name** (a tool, a route, a recipe family, a boss), tied to a visible goal in the interface (`24-guidance-lore-and-ui`).
2. **Earlier content stays relevant.** Early gear remains useful through a weakness-triangle reason (hill wolves are stab-weak, so a dagger or spear beats a slash blade there; see `25-vertical-slice-spec`) or a role (fast dagger for chip, shield for tank).
3. **No dead zones above 10 levels** in any skill (`20-life-skills`).
4. **Trading and gathering stay useful** because boss gold is capped by EC-S1 and rare drops have consumers (`22-economy-integration`).
5. **A player can skip a skill.** No boss gate demands more than two life skills above 60 (assumed target; verify per boss in `13-boss-ladder-and-rewards`).

## 4. Permanent endgame framework (PROPOSAL)

The directive requires an endgame that is permanent: no resets, no infinite numeric escalation. Seven pillars, each a registry that already exists or has an existing shape:

| Pillar | What it is | Reuses | New content shape | Power effect |
|---|---|---|---|---|
| Collection log | Per-source completion (boss, skill, region) | `collectionLog` (derived from registry, verified) | Per-category rewards: titles, cosmetics | none |
| Pinnacle encounters | A handful of optional hard variants of existing bosses with new mechanics | `monsters` mechanic types (lifedrain, slam, wardshift, enrage, summon, selfheal, cleave, recoil, scaleguard, heavy) | Data rows plus a modifier; no new combat formulas | sidegrade or cosmetic only |
| Profession mastery | Stars at 25M, 50M, 100M XP per skill | Mastery stars and embers (verified) | A visible ladder per skill, cape tiers | cosmetic, plus the embers choice |
| Regional mastery | A set of region tasks (diaries) | `diaries` registry (verified) | More tasks per region, a regional title and a pet | convenience |
| Combat achievements | Per-boss challenges | `achievements` (derived, verified) | Tiered challenge flags (no hits, speed, no food) | none or cosmetic |
| Pets | Rare drops with a small bonus | per-skill pets (2-5% bonus each, verified) | Boss and skill pets | small, capped (see section 6) |
| Cosmetics | Capes, dyes, house items, mounts, titles | `furniture`, mounts, capes | Dyes and trophies as Construction/Crafting sinks | none |

**Prestige** is rejected as a reset. The only prestige-like surface is the prestige lap (LS-38, Agility) and the master draught (LS-14): late content with a new reward, not a new run.

## 5. Why the endgame does not escalate numerically

- The tier ladder ends at tier 10; endgame adds sidegrades, specialists and cosmetics rather than tier 11 (`14-acquisition-time-and-power-standards` holds the power-creep standards).
- Mastery stars mint embers, which spend on Ascendant gear at a fixed cost (25 embers) with no scaling.
- Pet bonuses are capped; the cap and the stacking rule go to `15-simulation-and-balance-targets`.
- New content added over time should land as a side branch or a new region, using the standards, not as a higher number.

## 6. Open questions and risks

| Item | State |
|---|---|
| Real hours to each phase | outstanding; needs bot runs and human playtests (G8 and owner count; physical device deferred) |
| Pet stacking cap | PROPOSAL to cap total pet bonus at the highest single bonus (5%) |
| Pinnacle encounter count | proposal 5 to 8, no more; each gets a sim target in `15-simulation-and-balance-targets` |
| Farming at 93 hours | owner decision (see `20-life-skills`) |
| Endgame content before G14 | not authorised; design preparation only |

## 7. Journey checklist (what a reviewer can verify)

1. Does every phase name three unlocks? (section 2)
2. Is there a goal visible in the UI for each phase? (`24-guidance-lore-and-ui`)
3. Does the endgame have no tier above 10? (section 5)
4. Do early items retain a use? (section 3, rule 2)
5. Is there any reset or irreversible save change? No.
