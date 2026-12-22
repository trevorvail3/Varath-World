---
title: Progression decisions log (owner delegated numeric balance)
type: log
status: active
created: 2026-12-22
updated: 2026-12-22
---
# Progression decisions
- 2026-12-22 C4.1: gather tool = stateless lookup, never equipped (design-bible/42 option B). Why: no save change, weapon never displaced. Evidence: evidence/C4.1.md.
- 2026-12-22 C4.2: arrow tiers 3/5, 8/10, 10/10, 14/12, 18/13, 23/14, 28/16 via rngAcc/rngDmg (not `ranged:true`). Why: design-bible/40 profile passed K1-K5; `ranged:true` would make arrows read as bows. Evidence: evidence/C4.2.md, `npm run sim:ammo`.
- 2026-12-22 C1.10: 11 quest-prop orphans recorded unreleased (reserved, not removed). Evidence: evidence/C1.10.md.
- 2026-12-22 C5.1: added spear_5 (33/16, speed 1800, smithing 47, 2 spinite bars), hammer_5 (15/26, speed 3500, smithing 45, 2 spinite bars), legs_9 (def 52, smithing 90, 4 voidstone bars). Why: tier-5 stab/crush rungs missing (dagger_5 and sword_5 exist); stats interpolated between tier 4 and 6 (design-bible/43 sketched 1.08x, which would leave a 2x tier 4 to 6 jump unfilled); legs_9 completes the voidstone plate set (def between armor_9/armor_10 scaled by the legs_8 ratio). legs_9 recipe level 90 sits above the voidstone smelt (88) so it is reachable the moment bars are; the R2 ease-only chain re-timing is deliberately left to C5.2/C5.3 (one row, decision).
- 2026-12-22 C4.3: weapon-family power rebalanced (see evidence/C4.3.md for multipliers). Why: spear won 59 % of matrix cells (68 % of melee), sword/hammer/claymore trailed by 15-35 %; family choice now decided by target weakness and style rather than raw stats. Evidence: sim:matrix + sim:dominance max 38 %; ttk baseline re-recorded.
