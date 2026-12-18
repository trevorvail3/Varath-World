/**
 * R-family icons: an original 16x16 hand-drawn pixel-art icon system.
 * Every icon is authored as a character grid (one letter = one palette tone) so silhouettes are deliberate, then a shared finishing
 * pass adds the selective outline (deep violet on the shadow edge, warm rim on the light edge) and a 1px soft drop shadow.
 * Light from the top-left; weapons point up-right; the same material always uses the same ramp (steel, brass, wood, leather ...).
 * Colours come ONLY from cfg.pal (plus a few mixes of palette ramps), so R1/R2/R3 grade them automatically.
 */
import type { StyleDef, AnyIcon } from "../types.ts";
import type { Canvas } from "../kit.ts";
import { Buf, ball, mixC, C, SHADOW, CREAM, type RL, type Ramp } from "./d-kit.ts";
import type { RCfg } from "./r-cfg.ts";

type G = string[];
/** ---------------------------------------------------------------- item art (16x16 grids) */
const ITEM: Record<string, G> = {
  // ---- weapons
  sword: [
    "................", ".............Z3.", "............431.", "...........431..", "..........431...", ".........431....", "........431.....", "....ij.431......",
    ".....ij31.......", "......ij........", ".....klij.......", "....kl..ij......", "...kl...........", "..kl............", ".ij.............", "................"],
  dagger: [
    "................", "................", "................", "...........Z....", "..........43....", ".........431....", "........431.....", "...ij..431......",
    "....ij31........", ".....ij.........", "...BC.ij........", "..BC...ij.......", ".hCB............", ".ij.............", "................", "................"],
  axe: [
    "................", "....4444433.....", "..4444444332....", "..4Z444443321...", "..444444432221..", "..4cb.4333221...", "...dcb.33221....", "...dcbb.221.....",
    "...dcb..........", "...dcb..........", "...dcb..........", "...dcb..........", "...dcb..........", "...fhg..........", "...gh...........", "................",
  ],
  mace: [
    "................", ".......4Z3......", "......4Z433.....", ".....4Z43321....", "....3.4332.1....", ".....3333221....", "......3221.1....", ".......bb.......",
    "......dcb.......", ".....dcb........", "....dcb.........", "...dcb..........", "..dcb...........", ".fcb............", ".gh.............", "................"],
  hammer: [
    "................", "......44444433..", ".....4444444321.", ".....44444433221", ".....4444433221.", "......33333221..", ".......dcb......", "......dcb.......",
    ".....dcb........", "....dcb.........", "...dcb..........", "..dcb...........", ".fdcb...........", ".gh.............", "................", "................"],
  bow: [
    "................", ".........dcq....", "........dcb.q...", ".......dcb..q...", "......dcb...q...", ".....dcb....q...", ".....dcb....q...", ".....kl.....q...",
    ".....kl.....q...", ".....dcb....q...", ".....dcb....q...", "......dcb...q...", ".......dcb..q...", "........dcb.q...", ".........dcq....", "................",
  ],
  crossbow: [
    "................", ".......43.......", ".......43.......", ".......43.......", ".dc....43....cb.", "..dc...43...cb..", "...dccc43cccb...", "....bbbbbbbb....",
    ".q..q.bdcb.q..q.", "..qq..bdcb.qqq..", ".......dcb......", ".......kl.......", ".......kl.......", ".......mn.......", "................", "................",
  ],
  arrow: [
    "................", "...........4....", "..........434...", ".........4.3.1..", "........dc......", ".......dc.......", "......dc........", ".....dc.........",
    "....dc..........", "...dc.A.........", "..ABA.A.........", ".AB.BA..........", "..B.............", "................", "................", "................"],
  staff: [
    "................", "......@#$.......", ".....#ZZ#$......", ".....@ZZ#$......", "......@#$.......", ".......fg.......", "......dcb.......", ".....dcb........",
    "....dcb.........", "...dcb..........", "..dcb...........", ".dcb............", "fdcb............", "gh..............", "................", "................"],
  // ---- armour
  helm: [
    ".......DE.......", "......CDDE......", ".....444432.....", "....44444321....", "...4444443321...", "...4444333221...", "...43uuuuuu21...", "...4322222211...",
    "...4322u2u211...", "...4322222111...", "....43222211....", "....jiihhhhg....", "................", "................", "................", "................"],
  plate: [
    "................", "..4443....3221..", ".44443u..u32221.", ".4444433332221..", "..4443j33j3221..", "...4433333321...", "...4433333321...", "...4333333221...",
    "...kkkkjjkkkk...", "...4333333221...", "....43333221....", "....43332221....", ".....433221.....", "................", "................", "................",
  ],
  leather: [
    "................", "................", "..mmnn...llkk...", ".mnnoonnnnooll..", ".mnooookkoooll..", "..nooonkkooll...", "...noonkkooll...", "...nooonoolll...",
    "...nonkkknnll...", "...noonkknlll...", "...noonkknlll...", "...nkkkjkkkk....", "...nnonkknll....", "....noonkll.....", "................", "................"],
  boots: [
    "................", "...ooooool......", "...onnnnnl......", "...onnjnnl......", "...onnnnnl......", "...onnnnnl......", "...onnnnnl......", "...onnnnnnllll..",
    "...oonnnnnnnnll.", "...onnnnnnnnnnl.", "..kkkkkkkkkkkkk.", "..kkkkkkkkkkkk..", "................", "................", "................", "................",
  ],
  gloves: [
    "................", "......om.oo.....", ".....onmoonm....", ".....onmnonm....", "....oonmnonml...", "....onmmnnmml...", "..o.onnnnnnml...", ".onoonnnnnnml...",
    ".onnnnnnnnnl....", "..onnnnnnnll....", "...onnnnnll.....", "....kkjjjjk.....", "....nnnnnnl.....", "................", "................", "................"],
  cape: [
    "................", "....BEEEEEEC....", "...BEEEjjEEDC...", "..BEEDCEEEDCB...", "..BEEDCEEEDCB...", ".BEEEDCBEEEDCB..", ".BEEEDCBEEEDCB..", ".BEEEDCBEEEDCB..",
    ".BEEDDCBEEEDCBA.", "BEEEDCBEEEDCCBA.", "BEEEDCBEEEDCCBA.", ".BEDCBEDCBEDCBA.", "..A.A.A.A.A.A.A.", "................", "................", "................",
  ],
  shield: [
    "................", "..444444444443..", "..4NMMMihLLLL1..", "..4NMMMihLLLL1..", "..4iiiijjhhhh1..", "..4hhhhjjhhhh1..", "..4NMMMihLLLL1..", "..4NMMMihLLLL1..",
    "...4NMMihLLL1...", "...4NMMihLLL1...", "....4MMihLL1....", ".....4MihL1.....", "......3ih1......", ".......11.......", "................", "................"],
  ring: [
    "................", "......Z.........", ".....BEC........", "....BEEDC.......", ".....BCC........", "....hiijjf......", "...ij....gh.....", "..ij......gh....",
    "..ij......gh....", "..hi......fg....", "..fh......fg....", "...fgh...ghf....", "....fgggghf.....", ".....fffff......", "................", "................"],
  // ---- tools
  pickaxe: [
    "................", "...44443........", "..4443332.......", ".4433..333.....1", ".33.....4331...1", "........d431..1.", ".......dc.321.1.", "......dcb..21...",
    ".....dcb........", "....dcb.........", "...dcb..........", "..dcb...........", ".dcb............", "fcb.............", "gh..............", "................"],
  hatchet: [
    "................", "................", "..........433...", ".........44432..", "........444421..", "......d.4443221.", ".....dc.33221...", "....dc.4321.....",
    "...dcb..........", "..dcb...........", ".dcb............", ".kl.............", "kmk.............", "................", "................", "................",
  ],
  rod: [
    "................", "...............d", "..............dc", ".............dcb", "............dcb.", "...........dcb.4", "..........dcb.4.", ".........dcb.4..",
    "........dcb.3...", ".......dcb..3...", "...kkdcb....3...", "..klldcb....1j..", "..lkkdb.......g.", ".fghj...........", "................", "................"],
  knife: [
    "................", "................", "................", "................", "..........4Z....", ".........4331...", "........4321....", ".......4321.....",
    "......4321......", ".....jhh1.......", "....nmmj........", "...nmmj.........", "..nmmj..........", "..km............", "................", "................"],
  tongs: [
    "................", "................", ".....UWWWWWWU...", ".....VXXYYXXV...", ".....44....22...", "......44..22....", ".......4422.....", "........jj......",
    ".......2244.....", "......22..44....", ".....22....44...", "....kl......mn..", "...kl........mn.", "..kl..........mn", "................", "................",
  ],
  key: [
    "................", "....hiijj.......", "...ij...jg......", "..ij.....gh.....", "..ij.....gh.....", "..hi....ghf.....", "...hgjjjgf......", ".....ghh........",
    "......ghh.......", ".......ghh......", "........ghhj....", ".........ghg....", "........ghfhj...", "................", "................", "................"],
  // ---- food & potions
  fish: [
    "................", "........LMM.....", "....<<>>>>=.....", "..<<>>>>>>>=..OM", ".<>0Z>>>>===.OMM", ".<>>>>>>>===OMM.", ".~>>>>^^^^^^.OMM", "..~~^^^^^^^...OM",
    "....~~^^^~......", ".......MM.......", "................", "................", "................", "................", "................", "................",
  ],
  fish_raw: [
    "................", "................", ".......KL.......", "......LMM.....OL", "..<<<<<<LMM..OMM", ".<>>>ZZ>>>>>>MM.", "<>>=~~~~====>MM.", "<>>=~~~~~===>M..",
    ".<>>><<<<<=>>...", "..zz~~<<<>~~.MM.", "......~~~~......", "................", "................", "................", "................", "................"],
  bread: [
    "................", "................", "................", ".....jiiiih.....", "...jiiihhhhhg...", "..jiihhgihhhhg..", ".jiihhgihhhhhhg.", ".jihhgihhhhhhhg.",
    ".ghhhhhhhhhhhhg.", ".fgghhhhhhhhgf..", "..ffggggggggf...", "................", "................", "................", "................", "................"],
  meat: [
    "................", ".....BEECC......", "....BEEEDCCB....", "...BEEEDDCCBB...", "..BEEDDDCCCBB...", "..BEDDDCCCBBA.pq", "..BDDDCCCBBA.pq.", "...BDCCCBBA.pq..",
    "....BCCBBAApq...", ".....BBBAA.q....", "................", "................", "................", "................", "................", "................"],
  apple: [
    "................", ".......dFG......", "......dFGG......", "....BEEdEEB.....", "...BEEEEDDCB....", "..BEEZEDDDCCB...", "..BEEEDDDCCCB...", "..BEEDDDDCCCB...",
    "..BEDDDDCCCBB...", "...BDDDCCCCBA...", "....BDCCCCBA....", ".....ABBBAA.....", "................", "................", "................", "................"],
  cheese: [
    "................", "................", "................", "..........jjh...", "......jjjiiihg..", "...jjiiiihhhhhg.", ".jiiiihhhghhhhg.", ".fhhhfhhhhhfhgg.",
    ".fggghhhghhhggf.", "..ffgggggggggf..", "................", "................", "................", "................", "................", "................",
  ],
  herb: [
    "................", ".........GH.....", "........GIIJ....", "...GH...FHIJ....", "..GIIJ...GJ.....", "..FHIJ..GH......", "...GJ..GH.......", "....FG.F....GH..",
    ".....FFF...GIIJ.", "......GF...FHIJ.", ".......F....GJ..", ".......F........", "......GF........", "......FF........", "................", "................"],
  potion: [
    "................", "......dccb......", "......dccb......", "......4331......", "......4331......", ".....4DDCB1.....", "....4EDDDCB1....", "...4EDDDDCCB1...",
    "...4ZDDDDCCB1...", "...4ZDDDDCCB1...", "...4DDDDDCCB1...", "...4DDDDCCBB1...", "....4DDCCCBB1...", ".....4CCCBB1....", "......0BBB0.....", "................"],
  potion_mana: [
    "................", "......dccb......", "......dccb......", "......4331......", "......4331......", ".....4NMLK1.....", "....4OMMLLK1....", "...4OMMMLLKK1...",
    "...4ZMMMLLLK1...", "...4ZMMMLLLK1...", "...4MMMMLLKK1...", "...4MMMLLLKK1...", "....4MMLLKKK1...", ".....4LLKKK1....", "......0KKK0.....", "................"],
  // ---- materials
  ore: [
    "................", ".....QRSR.......", "...QQRSSRRQ.....", "..QRRSSRRRRRQ...", "..QRSSRRR8RRPQ..", ".QRSSRRPRRRRRPQ.", ".QRRRRPR87RRSPQ.", ".QRRRPRRRRRRRPQ.",
    ".QPRRP8RRRRQPPQ.", "..QPPRPRRRPPPQ..", "..QQPPPPPPPQQ...", "....QQQQQQ......", "................", "................", "................", "................",
  ],
  ore_coal: [
    "................", ".....uwwv.......", "...uuwyywwu.....", "..uvwyywwwwvu...", "..uwyywwwZwwvu..", ".uvwywwvwwwwwvu.", ".uvwwwwvwwxwwvu.", ".uvwwwvwwwwwwvu.",
    ".uvwwwwwwwwuvvu.", "..uuvwvwwwvvvu..", "..uuvvvvvvvuu...", "....uuuuuuu.....", "................", "................", "................", "................",
  ],
  ore_copper: [
    "................", ".....QRSR.......", "...QQRSSRRQ.....", "..QRRSSRRRRRQ...", "..QRS8RRRGRRPQ..", ".QRS87RPRGHRRPQ.", ".QRRRRPRR87RSPQ.", ".QRGGPRRRR8RRPQ.",
    ".QPGHRP8RRRQPPQ.", "..QPPRPRRGPPPQ..", "..QQPPPPPPPQQ...", "....QQQQQQ......", "................", "................", "................", "................",
  ],
  bar: [
    "................", "................", "................", "....4444443.....", "...44444443221..", "..444444332211..", "..4Z44332211....", ".44433222211....",
    ".4433222211.....", ".44322221100....", ".33222211000....", "..11111100......", "................", "................", "................", "................"],
  log: [
    "................", "................", "...bbbbbbbbbb...", "..cdddccccccbb..", ".ceeqrqdccccbbb.", ".ceqrqrqdcccbba.", ".dprppqpcccbbbaa", ".dqpqrqpcccbbbaa",
    ".dprqrpqcbbbbaa.", ".dqrpqrqcbbbbaa.", ".cdeqpqdccbbaa..", "..cdddcccbbbaa..", "...aaaaaaaaa....", "................", "................", "................"],
  log_oak: [
    "................", "................", "...aaaaaaaaaa...", "..bcdccccbbbaa..", ".bdeeqpqcccbbaa.", ".beqpppqdcccbaa.", ".bdpqpqpcbccbbaa", ".bdqpqpqcccbbbaa",
    ".bdpqppqcbccbba.", ".bdeqpqdcccbbaa.", ".bcdeeedccbbaa..", "..bbdddcccbaa...", "...aaaaaaaaa....", "................", "................", "................"],
  gem: [
    "................", "................", "................", ".....CEEEC......", "....CEZEEDC.....", "...CEEEEDDDC....", "..CEEEEDDDDDC...", "..CDEEEDDDDDB...",
    "...CDEEDDDDB....", "....CDEDDDB.....", ".....ADDDB......", "......ABB.......", ".......A........", "................", "................", "................"],
  scroll: [
    "................", "...pttttttttp...", "..ppqqqqqqqqrp..", "...pqqqqqqqr....", "....qllllllr....", "....qqqqqqqr....", "....qlllllqr....", "....qqqqqqqr....",
    "....qllllqBEC...", "....qqqqqqBEDC..", "..ptttttttBDCC..", "...pqqqqqqrp....", "................", "................", "................", "................",
  ],
  coin: [
    "................", "................", ".....hjjjh......", "....hjiiihg.....", "...hjiiiiihg....", "..hjigggiiihg...", "..jiighhgiihg...", "..jigghhggihg...",
    "..jiigggiihhg...", "...jiiiiihhg....", "....jhhhhhg.....", ".....ffggf......", "................", "................", "................", "................"],
  coin_stack: [
    "................", "................", "................", "......hjjjh.....", ".....hjiiihg....", "......fhhhgf....", "...hjjjgg.......", "..hjiiihg.hjjh..",
    "...fhhhgf.jiihg.", "..hjjjhg..fhhgf.", ".hjiiihg...hjjh.", "..fhhhgf..hjiihg", "...fffgf...fhgf.", "................", "................", "................"],
};

ITEM["cape"] = ITEM["cape"]!.map((r) => [...r].map((c) => ({ A: "(", B: ")", C: ")", D: "{", E: "}" } as Record<string, string>)[c] ?? c).join(""));
ITEM["ore_coal"] = ITEM["ore_coal"]!.map((r) => [...r].map((c) => ({ y: "x", x: "w", w: "v", v: "u" } as Record<string, string>)[c] ?? c).join(""));
ITEM["crossbow"] = ["................", ".......43.......", ".......43.......", ".d.....43....c..", ".dc....43...cb..", ".qdcc..43..ccbq.", "..q.dcccccbb.q..", "...q.bbbbbb.q...", "....q.bdcb.q....", ".....q.dcb.q....", ".......dcb......", ".......kl.......", ".......kl.......", ".......mn.......", "................", "................"];
ITEM["fish_raw"] = ITEM["fish"]!.map((r) => [...r].map((c) => ({ "<": "1", ">": "3", "=": "2", "~": "0", "^": "4", L: "C", M: "B", O: "D" } as Record<string, string>)[c] ?? c).join(""));
const GAUNTLET = ITEM["gloves"]!.map((r) => [...r].map((c) => ({ o: "4", n: "3", m: "2", l: "1", k: "g" } as Record<string, string>)[c] ?? c).join(""));
const ARROW_DOWN = [".###.", ".###.", "#####", ".###.", "..#.."];
const ARROW_UP = ["..#..", ".###.", "#####", ".###.", ".###."];

/** ---------------------------------------------------------------- skill glyphs (cream emblems inside the shared medallion)
 * '#' main cream, '+' shaded cream, '*' bright highlight.  Glyphs are centred in a ~9x9 box. */
const GLYPH: Record<string, G> = {
  s_attack: [".......*#", "......*##", ".....*##.", "....*##..", ".#.*##...", "..###....", "..##.....", ".##......", "##......."],
  s_strength: [".#.#.#.#.", ".#.#.#.#.", ".#######.", ".#######+", ".#######+", "..+#####.", "...+###..", "..+++++..", "..+++++.."],
  s_defence: ["#########", "#.......#", "#...#...#", "#.#####.#", "#...#...#", ".#..#..#.", "..#...#..", "...#.#...", "....#...."],
  s_hitpoints: [".........", ".###.###.", "*########", "#########", "#########", ".#######.", "..+###+..", "...+#+...", "....+...."],
  s_ranged: ["..#####..", ".#.....#.", "#..###..#", "#.#...#.#", "#.#.*.#.#", "#.#...#.#", "#..###..#", ".#.....#.", "..#####.."],
  s_magic: ["....#....", "....#....", "...###...", "#########", "...###...", "....#....", "....#....", ".#.....#.", "........."],
  s_prayer: ["....#....", "...###...", "....#....", ".#######.", "....#....", "....#....", "....#....", "...###...", "........."],
  s_mining: ["..#####..", ".##.#.##.", "#...#...#", "....#....", "....#....", "....#....", "....#....", "....#....", "....#...."],
  s_smithing: ["########.", "#########", ".+######.", "..+####..", "...####..", "..######.", ".########", "+++++++++", "........."],
  s_woodcutting: ["..##.##..", ".###.##..", "####.##..", "####.##..", ".###.##..", "..##.##..", ".....##..", ".....##..", ".....##.."],
  s_fishing: ["....###..", "....#.#..", "....#....", "....#....", "#...#....", "##..#....", ".#..#....", "..###....", "........."],
  s_cooking: ["....#....", "...##....", "...###.#.", "..#####..", ".#######.", ".###.###.", "..##.##..", ".+++++++.", "+++++++++"],
  s_crafting: ["..#####..", ".#.#.#.#.", "#########", ".#..#..#.", "..#.#.#..", "...###...", "....#....", ".........", "........."],
  s_thieving: [".###.....", "#...#....", "#...#....", ".###.....", "..#......", "..##.....", "..#......", "..###....", "........."],
  s_agility: ["....###..", "....###..", "##..###..", "....###..", ".##.####.", "....#####", "#...#####", "....+++++", "........."],
  s_farming: [".........", ".##...##.", "####.####", ".###.###.", "...#.#...", "....#....", "....#....", "+++++++++", "........."],
  s_hunter: [".........", "..##.##..", "..##.##..", "##.....##", "##.....##", "...###...", "..#####..", "..#####..", "...+#+..."],
};
const SK_BG: Record<string, string> = { s_attack: "roof", s_strength: "clay", s_defence: "steel", s_hitpoints: "bloomRed", s_ranged: "moss", s_magic: "mage", s_prayer: "bloomBlue", s_mining: "stone", s_smithing: "ember", s_woodcutting: "leaf", s_fishing: "water", s_cooking: "fire", s_crafting: "leather", s_thieving: "dark", s_agility: "sand", s_farming: "meadow", s_hunter: "bark" };

/** ---------------------------------------------------------------- interface action icons (grids) */
const UI: Record<string, G> = {
  ui_pack: [
    "................", "......kkkk......", ".....kl..ll.....", "....kl....ll....", "...oonnnnnnll...", "..onnnoonnnnll..", "..onnnonnnnnll..", "..onnnnnnnnnll..",
    "..onkkkkkkkkl...", "..onnhijjhnnl...", "..onnnnnnnnnl...", "..onnnnnnnnll...", "...onnnnnnll....", "....kkkkkkk.....", "................", "................"],
  ui_gear: [
    "................", "..4Z4...........", ".4444.4443......", ".4Z44444433.....", ".444444444321...", "..44444444321...", "..444.44444321..", "..34..4444321...",
    "...3.43333221...", "...34333322211..", "....4332221.1...", "....jjjjjjhg....", "....kkkkkkkl....", "................", "................", "................"],
  ui_quest: [
    "................", "...ppppppppp....", "..pqqqqqqqqrp...", "..pqrrrrrqqrp...", "...pqqqqqqrp....", "...pqrrrrqrp....", "...pqqqqqqrp....", "...pqrrrqqrp....",
    "..pqqqqqqqrrp...", "..pqqqqqBEBr....", "...ppppBEDCB....", "........BDCCB...", "........ABBBA...", ".........A.A....", "................", "................"],
  ui_skills: [
    "................", ".......ij.......", "......ijjg......", "..hiijjjjjgghg..", "...hijjjjjjg....", "....hjjjjjg.....", "....ijjjjjjg....", "...ij.jjg.gj....",
    ".IJ.......IJ....", "IJH.......HIJ...", "IH.........HJ...", "IJH.......HIJ...", ".IJH.....HIJ....", "..IJHHHHHIJ.....", "................", "................"],
  ui_chat: [
    "................", "..pppppppppppp..", ".pqqqqqqqqqqrp..", ".pqrrrqrrrqqrp..", ".pqqqqqqqqqqrp..", ".pqrrqrrrqrqrp..", ".pqqqqqqqqqqrp..", ".pqrrrqrrqqqrp..",
    "..ppqqqqqqrrp...", "....pqqrrppp....", ".....pqrp.......", "......pp........", "................", "................", "................", "................"],
  ui_heart: [
    "................", "................", "...BEEC..BEEC...", "..BEZEDCBEEDCB..", ".BEZEEDDDEEDDCB.", ".BEEEDDDDDDDCCB.", ".BEEDDDDDDDCCCB.", ".BEDDDDDDDDCCCB.",
    "..BDDDDDDDCCCB..", "...BDDDDDCCCB...", "....BDDDDCCB....", ".....BCDDCB.....", "......BCCB......", ".......BB.......", "................", "................"],
  ui_mana: [
    "................", ".......ZO.......", "......OOMK......", ".....OOMMLK.....", "....OOMMMLLK....", "...OOMMMMLLKK...", "..OZMMMMMLLLKK..", "..OMMMMMMLLLKK..",
    "..OMMMMMLLLKKK..", "...OMMMMLLLKK...", "....OMMLLLKK....", ".....OLLLKK.....", "......KKKK......", "................", "................", "................"],
  ui_lock: [
    "................", ".....44433......", "....44...33.....", "...44.....3.....", "...43.....31....", "...43.....31....", "..jiiiiiijjhh...", "..jiiiihhhhhg...",
    "..jiiggghhhhg...", "..jihguughhhg...", "..jihhuuhhhhg...", "..jihhgghhhhg...", "..jhhhhhhhhgg...", "..fgggggggggf...", "................", "................"],
  ui_close: [
    "................", "....BEEEEEC.....", "...BEEEEEEEC....", "..BEZEEEDDECC...", "..BEzDEEEDzDC...", "..BEEzDEDzDCC...", "..BEEEzDzDCCC...", "..BEEEDzDCCCC...",
    "..BEEDzDzDCCC...", "..BEDzDDDzCCC...", "..BEzDDDDDzCC...", "...BDDDDDDCC....", "....ABBBBBA.....", "................", "................", "................"],
  ui_buy: [
    "................", "..hjjjh.........", ".hjiiihg.hgf....", ".jiggihg.hggf...", ".jighhig.fhhf...", "..jhhhg..........", "...fff....f.....", "......jjjjjjj...",
    ".......UUUUV....", "......ZZZZZ.....", ".......jjj......", "................", "................", "................", "................", "................"],
  ui_sell: [
    "................", "................", "................", "................", "................", "................", "................", "................",
    "................", "................", "................", "................", "................", "................", "................", "................"],
  ui_equip: [
    "................", "................", "................", "................", "................", "................", "................", "................",
    "................", "................", "................", "................", "................", "................", "................", "................"],
  ui_check: [
    "................", "................", "................", "................", "................", "................", "................", "................",
    "................", "................", "................", "................", "................", "................", "................", "................"],
  ui_info: [
    "................", "................", "................", "................", "................", "................", "................", "................",
    "................", "................", "................", "................", "................", "................", "................", "................"],
  ui_map: [
    "................", "................", "................", "................", "................", "................", "................", "................",
    "................", "................", "................", "................", "................", "................", "................", "................"],
  ui_book: [
    "................", "..oonnnnnnnnl...", "..monnnnnnnnlst.", "..monnjjjjnnlst.", "..monjiBEjnnlst.", "..monjjEDjnnlst.", "..monnjjjjnnlst.", "..monnnnnnnnlst.",
    "..monnnnnnnnlst.", "..monnnnnnnnlst.", "..mooonnnnnnlst.", "..mnnnnnnnnnlqq.", "..kkkkkkkkkkkq..", "................", "................", "................",
  ],
  ui_up: [
    "................", ".......ij.......", "......IJJG......", ".....IJJJJG.....", "....IJJJJJJG....", "...IJJJJJJJJG...", "..IJJJJJJJJJJG..", "......IJJG......",
    "......IJJG......", "......IJJG......", "......IJJG......", "......IJJG......", "......IHGG......", "................", "................", "................",
  ],
};

const CACHE = new Map<string, Map<string, Canvas>>();
export function makeIcon(cfg: RCfg): StyleDef["icon"] {
  let mine = CACHE.get(cfg.id); if (!mine) { mine = new Map(); CACHE.set(cfg.id, mine); }
  const cache = mine; const P = cfg.pal; const R = P.R as Record<string, Ramp>;
  const leg = buildLegend(cfg);
  const finish = (b: Buf): Canvas => {
    b.selout(R["wood"]![0]!, 0.2, 0.5);
    const s = b.d.slice(); const A = (x: number, y: number): boolean => x >= 0 && y >= 0 && x < b.w && y < b.h && (s[y * b.w + x]! >>> 24) > 200;
    for (let y = 0; y < b.h; y++) for (let x = 0; x < b.w; x++) { if (A(x, y)) continue; if (A(x - 1, y - 1) || A(x, y - 1) || A(x - 1, y)) b.blend(x, y, SHADOW, 0.4); }
    return b.toCanvas();
  };
  const paint = (b: Buf, g: G, ox = 0, oy = 0): void => { for (let y = 0; y < g.length; y++) { const r = g[y]!; for (let x = 0; x < r.length; x++) { const c = leg[r[x]!]; if (c !== undefined) b.set(ox + x, oy + y, c); } } };
  const skillBg = (name: string): RL => {
    const m = P.R as unknown as Record<string, RL>;
    if (name === "mage") return P.CLOTH[4]!; if (name === "dark") return P.DARKCLOTH; if (name === "meadow") return m["meadow"]!;
    return m[name]!;
  };
  const draw = (id: AnyIcon): Canvas => {
    const b = new Buf(16, 16);
    if (id.startsWith("s_")) {
      const Rm = skillBg(SK_BG[id] ?? "stone"); const B = R["brass"]!;
      ball(b, 8, 8, 7.4, 7.4, B, { bias: 0.15 });
      ball(b, 8, 8, 5.7, 5.7, [Rm[0]!, Rm[1]!, Rm[1]!, Rm[1]!, Rm[2]!], { rim: false, bias: 0 });
      const g = GLYPH[id]; if (g) {
        const ink = mixC(Rm[0]!, SHADOW, 0.5); const cream = mixC(CREAM, R["plaster"]![3]!, 0.3), creamD = R["plaster"]![2]!, hi = C("#ffffff");
        const ox = 4, oy = 4; const put = (dx: number, dy: number, c: number, over: boolean): void => { const x = ox + dx, y = oy + dy; if (over || !b.has(x, y) || true) b.set(x, y, c); };
        g.forEach((r, y) => [...r].forEach((ch, x) => { if (ch !== "." && ch !== " ") put(x + 1, y + 1, ink, true); }));
        g.forEach((r, y) => [...r].forEach((ch, x) => { if (ch === "#") put(x, y, cream, true); else if (ch === "+") put(x, y, creamD, true); else if (ch === "*") put(x, y, hi, true); }));
      }
      return finish(b);
    }
    if (id === "q_new") return finish(quest(b, "new")); if (id === "q_active") return finish(quest(b, "active")); if (id === "q_done") return finish(quest(b, "done"));
    const B = R["brass"]!, Lt = R["leather"]!, Gr = R["leaf"]!;
    const coin = (cx: number, cy: number, r: number): void => {
      ball(b, cx, cy, r, r, B, { bias: 0.35 }); const ri = Math.max(1.2, r - 1.9);
      if (r >= 4) for (let a = 0; a < 6.283; a += 0.1) b.set(cx + Math.cos(a) * ri, cy + Math.sin(a) * ri, Math.cos(a) + Math.sin(a) > 0.2 ? B[4]! : B[1]!);
      b.set(cx, cy, B[1]!); b.set(cx - 1, cy, B[1]!); b.set(cx + 1, cy, B[1]!); b.set(cx, cy - 1, B[1]!); b.set(cx, cy + 1, B[1]!); b.set(cx - 1, cy - 1, B[4]!);
    };
    const pile = (cx: number, base: number, n: number, rx: number, ry: number): void => {
      for (let i = 0; i < n; i++) {
        const cy = base - i * 2.5;
        for (let dx = -Math.floor(rx); dx <= Math.floor(rx); dx++) { const e = ry * Math.sqrt(Math.max(0, 1 - (dx / rx) ** 2)); const yb = Math.round(cy + e) + 2; for (let y = Math.round(cy); y <= yb; y++) b.set(cx + dx, y, y === yb ? B[0]! : dx < -rx * 0.35 ? B[3]! : dx > rx * 0.45 ? B[1]! : B[2]!); }
        ball(b, cx, cy, rx, ry, B, { bias: 0.55, rim: false }); b.set(cx - 2, cy - 1, B[4]!); b.set(cx - 1, cy - 1, B[4]!); b.set(cx + 1, cy, B[2]!);
      }
    };
    const pouch = (cx: number, cy: number): void => { ball(b, cx, cy + 1, 5.2, 4.4, Lt, { bias: 0.2 }); b.rect(cx - 1, cy - 4, 3, 2, Lt[3]!); b.hline(cx - 2, cy - 2, 5, B[3]!); b.hline(cx - 2, cy - 1, 5, B[1]!); b.set(cx - 2, cy - 3, Lt[4]!); b.set(cx + 2, cy - 3, Lt[1]!); b.set(cx - 3, cy + 1, Lt[4]!); };
    const arrow = (g: string[], x: number, y: number, R2: RL): void => g.forEach((r, j) => [...r].forEach((ch, i) => { if (ch === "#") b.set(x + i, y + j, j < 2 ? R2[4]! : j < 4 ? R2[3]! : R2[1]!); }));
    if (id === "coin") { coin(8, 8, 6); return finish(b); }
    if (id === "coin_stack") { pile(5.5, 12, 3, 4.5, 2.1); pile(11, 14, 2, 4, 1.9); return finish(b); }
    if (id === "ui_buy" || id === "ui_sell") { pouch(8, 11); coin(id === "ui_buy" ? 11 : 11, 4, 3.2); if (id === "ui_buy") arrow(ARROW_DOWN, 2, 1, Gr); else arrow(ARROW_UP, 2, 1, R["bloomRed"]!); return finish(b); }
    if (id === "ui_equip") { paint(b, ITEM["shield"]!, -1, 2); paint(b, ITEM["sword"]!, 1, -1); return finish(b); }
    if (id === "ui_gear") { paint(b, GAUNTLET); return finish(b); }
    if (id === "ui_check") { const pts: [number, number][] = [[1, 8], [2, 9], [3, 10], [4, 11], [5, 12], [6, 11], [7, 10], [8, 9], [9, 8], [10, 7], [11, 6], [12, 5], [13, 4]]; pts.forEach(([x, y]) => { b.set(x, y, Gr[4]!); b.set(x, y + 1, Gr[3]!); b.set(x, y + 2, Gr[2]!); b.set(x + 1, y + 1, Gr[3]!); b.set(x, y + 3, Gr[0]!); }); b.set(2, 9, C("#ffffff")); b.set(10, 7, Gr[4]!); return finish(b); }
    if (id === "ui_info") { const Cl = P.CLOTH[0]!; ball(b, 8, 8, 7, 7, [Cl[0]!, Cl[1]!, Cl[1]!, Cl[2]!, Cl[3]!], { bias: 0.3 }); const cr = R["plaster"]!; b.rect(7, 3, 2, 2, cr[4]!); b.set(8, 4, cr[3]!); b.rect(7, 7, 2, 5, cr[4]!); b.set(8, 11, cr[3]!); b.rect(6, 7, 1, 1, cr[3]!); b.rect(6, 12, 4, 1, cr[3]!); b.set(7, 12, cr[4]!); return finish(b); }
    if (id === "ui_map") {
      const Pl = R["plaster"]!; for (let y = 3; y <= 12; y++) for (let x = 1; x <= 14; x++) { const pn = x < 5 ? 0 : x < 10 ? 1 : 2; const edge = y === 3 ? 4 : y === 12 ? 1 : 3; b.set(x, y, x === 5 || x === 10 ? Pl[1]! : pn === 1 ? Pl[edge - 1 < 0 ? 0 : Math.max(1, edge - 1)]! : Pl[edge]!); }
      const W = R["water"]!; for (const [x, y] of [[3, 4], [3, 5], [4, 6], [4, 7], [3, 8], [4, 9], [5, 10], [6, 11]] as [number, number][]) b.set(x, y, W[3]!); for (const [x, y] of [[7, 5], [7, 6], [8, 7], [11, 5], [12, 6], [12, 7]] as [number, number][]) b.set(x, y, R["leaf"]![2]!);
      const Rd = R["bloomRed"]!; for (const [x, y] of [[6, 10], [8, 9], [9, 8], [10, 9], [12, 9]] as [number, number][]) b.set(x, y, Rd[2]!); b.set(12, 10, Rd[3]!); b.set(13, 11, Rd[3]!); b.set(12, 11, Rd[1]!); b.set(13, 10, Rd[1]!); b.set(2, 3, Pl[4]!);
      return finish(b);
    }
    const g = ITEM[id] ?? UI[id]; if (g) paint(b, g);
    return finish(b);
  };
  const quest = (b: Buf, k: "new" | "active" | "done"): Buf => {
    if (k === "done") { ball(b, 8, 8, 7, 7, R["leaf"]!, { bias: 0.35 }); const G = R["leaf"]!; const ink = mixC(G[1]!, SHADOW, 0.25); for (const [x, y] of [[4, 8], [5, 9], [6, 10], [7, 9], [8, 8], [9, 7], [10, 6], [11, 5]] as [number, number][]) { b.set(x, y + 1, ink); } for (const [x, y] of [[4, 8], [5, 9], [6, 10], [7, 9], [8, 8], [9, 7], [10, 6], [11, 5]] as [number, number][]) { b.set(x, y, R["plaster"]![4]!); b.set(x, y - 1, R["plaster"]![3]!); } return b; }
    const Rm = k === "new" ? R["brass"]! : P.CLOTH[0]!; const hi = Rm[Rm.length - 1]!; const mid = Rm[Rm.length - 2]!; const lo = Rm[1]!; const dk = Rm[0]!;
    const rows = k === "new" ? ["..bbbb..", ".bhhhhb.", ".bhhhhb.", ".bhhhhb.", ".bhhhhb.", "..bhhb..", "..bhhb..", "...bb...", "........", "..bbbb..", ".bhhhhb.", ".bhhhhb.", "..bbbb.."]
      : ["..bbbbbb..", ".bhhhhhhb.", ".bh....hhb", "......hhb.", "....hhb...", "...hhb....", "...hhb....", "...bb.....", "..........", "...bbb....", "..bhhhb...", "..bhhhb...", "...bbb..."];
    const w = rows[0]!.length; const ox = Math.round((16 - w) / 2), oy = 1;
    rows.forEach((r, y) => [...r].forEach((ch, x) => { if (ch === "h") b.set(ox + x, oy + y, y < 5 ? hi : mid); else if (ch === "b") b.set(ox + x, oy + y, x < w / 2 ? mid : lo); }));
    void dk; return b;
  };
  return (id) => { let c = cache.get(id); if (!c) { c = draw(id); cache.set(id, c); } return c; };
}

function buildLegend(cfg: RCfg): Record<string, number> {
  const P = cfg.pal, R = P.R as Record<string, Ramp>; const m: Record<string, number> = {};
  const put = (chars: string, ramp: ArrayLike<number>): void => { for (let i = 0; i < chars.length; i++) m[chars[i]!] = ramp[Math.min(i, ramp.length - 1)]!; };
  put("01234", R["steel"]!); put("abcde", R["wood"]!); put("fghij", R["brass"]!); put("klmno", R["leather"]!); put("pqrst", R["plaster"]!);
  put("ABCDE", R["bloomRed"]!); put("FGHIJ", R["leaf"]!); put("KLMN", P.CLOTH[0]!); m["O"] = R["bloomBlue"]![3]!; put("PQRST", R["stone"]!); put("UVWXY", R["fire"]!); put("uvwxy", R["iron"]!);
  put("(){}|", R["roof"]!); put("@#$%&", [...P.CLOTH[4]!, R["bloomWhite"]![3]!]); put("56789", R["clay"]!); put("<>=~^", R["water"]!); m["Z"] = C("#ffffff"); m["z"] = CREAM;
  m["0"] = R["steel"]![0]!;
  return m;
}
