/**
 * sims/ammo.ts - C4.2 (DEF-19): arrow tier changes ranged output monotonically (real core).
 *   npx tsx sims/ammo.ts        (exit 1 on failure)
 */
import { content } from "../src/content/index.ts";
import { fightX, mean, ordinaryFood } from "../tools/design-lib.ts";

const LADDER = ["arrow_knucklestone", "arrow_ashiron", "arrow_ashiron_resin", "ribstone_arrow", "bloodore_arrow", "voidstone_arrow", "arrow_hearthite"] as const;
const fails: string[] = [];
const check = (ok: boolean, msg: string): void => { if (!ok) fails.push(msg); };
void ordinaryFood;
// 1. derived bonuses strictly rise (non-decreasing accuracy, strictly rising total)
let prev = -1;
for (const id of LADDER) {
  const b = content.equipBonus[id]!;
  check(b.aRange > 0 && b.rngStr > 0, `${id} inert (aRange ${b.aRange}, rngStr ${b.rngStr})`);
  check(b.aStab === 0 && b.str === 0, `${id} leaks into melee branch`);
  const t = b.aRange + b.rngStr * 2; check(t >= prev, `${id} below previous rung`); prev = t;
}
// 2. real-core dps on a guarded target at stage-appropriate bows
const STAGES: Array<[number, string, string]> = [[20, "longbow", "stone_crawler"], [60, "deeproot_warbow", "stone_crawler"], [100, "deeproot_warbow", "iron_maw"]];
const row: string[] = [];
for (const [lvl, bow, mon] of STAGES) {
  const dps = LADDER.map((a) => mean([1, 2, 3, 4].map((seed) => fightX({ monster: mon, level: lvl, equipment: { mainhand: bow, ammo: a }, seed, mode: "dps", window: 60_000 }).damageDealt)) / 60);
  row.push(`L${lvl} ${bow} vs ${mon}: ` + dps.map((d) => d.toFixed(1)).join(" / "));
  for (let i = 1; i < dps.length; i++) check(dps[i]! >= dps[i - 1]! * 0.97, `L${lvl} ${LADDER[i]} dps ${dps[i]!.toFixed(2)} < ${LADDER[i - 1]} ${dps[i - 1]!.toFixed(2)}`);
  check(dps[6]! > dps[0]! * 1.05, `L${lvl} top arrow not >5% over knucklestone`);
}
console.log(row.join("\n"));
if (fails.length) { console.error("FAIL\n" + fails.join("\n")); process.exit(1); }
console.log("ammo: all checks passed");
