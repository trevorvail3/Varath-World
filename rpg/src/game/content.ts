/**
 * The people, quests, shops and spawns of the slice. The voice is canon's: a
 * witness's, never the game's — nobody explains the Two, the Underloft or the
 * warm stone, and everyone has an opinion about them.
 *
 * Quest spine (canon: Varath World's Maerwen quest, Act IV, "The Wolf"):
 *   Maerwen of the Pale Record wants the first tablet of the Pale script out of
 *   the Hollow Barrows. Side work: Old Calder's faced coin, Tobin's warm stone,
 *   Brannoc Hollin's lambs, and the bounty board.
 */
import type { Dialogue } from "./api.ts";
import type { HumanLook } from "../render/models.ts";

// --- Quests ----------------------------------------------------------------------
export interface QuestStage { text: string; marker?: string }
export interface QuestDef { id: string; name: string; giver: string; main?: boolean; stages: Record<number, QuestStage>; summary: string }

export const QUESTS: QuestDef[] = [
  {
    id: "wolf", name: "The Wolf in the Barrow", giver: "Maerwen", main: true,
    summary: "Maerwen of the Pale Record has a rubbing of Pale script from the Hollow Barrows, and wants the stone it came from.",
    stages: {
      10: { text: "Find Maerwen of the Pale Record in Redmouth.", marker: "npc:maerwen" },
      20: { text: "Find the Hollow Barrows, north-west in the hills.", marker: "barrow_door" },
      30: { text: "Open the sealed slab. The funeral plaques will know the order of the levers.", marker: "slab_note" },
      40: { text: "Find the key to the King's Door. The sentinels of these halls would carry it.", marker: "kings_door_note" },
      50: { text: "Lay the Barrow-King to rest.", marker: "boss:bw_king" },
      60: { text: "Take the Wolf tablet from the Barrow-King's chest.", marker: "chest_barrow_king" },
      70: { text: "Bring the Wolf tablet to Maerwen in Redmouth.", marker: "npc:maerwen" },
    },
  },
  {
    id: "coin", name: "Debts Re-Opened", giver: "Old Calder",
    summary: "Old Calder says the outlaws at Cutpurse Hollow have been digging up the Underloft dead for their coins. One coin had a face on it.",
    stages: {
      10: { text: "Recover the faced coin from the outlaw captain at Cutpurse Hollow.", marker: "boss:outlaw_captain" },
      20: { text: "Pay the faced coin to the river at the Ferry Stone — or keep it.", marker: "relic:lore_underloft_ferry" },
      30: { text: "Tell Old Calder what you did with the coin.", marker: "npc:calder" },
    },
  },
  {
    id: "seam", name: "The Warm Seam", giver: "Tobin",
    summary: "Tobin of the Ashforge Brotherhood wants a stone from the altar of the seam-tenders, to see what it does in a forge.",
    stages: {
      10: { text: "Take a warm stone from the Cold Altar at the Warm Seam, south-east in the ash.", marker: "altar" },
      20: { text: "Bring the warm black stone to Tobin in Redmouth.", marker: "npc:tobin" },
    },
  },
  {
    id: "lambs", name: "Something Takes the Lambs", giver: "Brannoc Hollin",
    summary: "Brannoc Hollin is losing lambs to a wolf that does not move like a wolf.",
    stages: {
      10: { text: "Hunt the Greyback at the Kill-Cairn, north in the hills.", marker: "boss:greyback" },
      20: { text: "Tell Brannoc Hollin the Greyback is dead.", marker: "npc:hollin" },
    },
  },
];
export const quest = (id: string) => QUESTS.find((q) => q.id === id)!;

// --- NPCs ---------------------------------------------------------------------------
export interface NPCDef {
  id: string; name: string; title: string; site: string; dx: number; dz: number;
  look: Partial<HumanLook>; shop?: { stock: [string, number][]; buys: "all" | "gear" | "magic" | "food" };
  dialogue: Dialogue; essential: boolean; barks: string[];
}

const back = { text: "(Leave)", end: true };

export const NPCS: NPCDef[] = [
  {
    id: "maerwen", name: "Maerwen", title: "of the Pale Record", site: "redmouth", dx: 18, dz: 4, essential: true,
    look: { shirt: 0xd8d4c8, pants: 0x6a6a72, hood: 0xe8e4da, skin: 0xe8c8a8, cape: 0xcfcac0 },
    shop: { stock: [["tome_emberbolt", 1], ["tome_aegis", 1], ["tome_wayfare", 1], ["tome_marrow_grip", 1], ["tome_oruns_wrath", 1], ["potion_grace", 4], ["staff_ashwood", 1], ["staff_coldpine", 1], ["mag_robe_1", 1], ["mag_hood_1", 1]], buys: "magic" },
    barks: ["The Record keeps what the world forgets. Somebody has to.", "Mind the shelves. Mind the dust. The dust is older than you.", "A running wolf, cut over and over. Why would anyone carve a thing that many times?"],
    dialogue: {
      start: {
        text: (g) => g.stage("wolf") === 10 ? "You have the look of someone who goes down into places. Good — sit. I'm Maerwen. Sera keeps the Record's shelves; I fill them."
          : g.stage("wolf") === 70 && g.count("tablet_barrow") ? "Is that — let me see it. Let me SEE it."
          : g.done("wolf") ? "Verse one of five. I have written to the Record. They have not written back, which means they are frightened, which means I am right."
          : "Back already? The barrow will still be there. That is rather the point of barrows.",
        options: [
          { text: "What do you need?", next: "job", cond: (g) => g.stage("wolf") === 10 },
          { text: "Here is the Wolf tablet.", next: "outro", cond: (g) => g.stage("wolf") === 70 && g.count("tablet_barrow") > 0 },
          { text: "Tell me about the Hollow Barrows.", next: "barrows", cond: (g) => g.stage("wolf") >= 20 && !g.done("wolf") },
          { text: "What is the Pale Record?", next: "record" },
          { text: "Tell me about the Two.", next: "two" },
          { text: "Show me your rites.", act: (g) => g.openShop("maerwen"), end: true },
          back,
        ],
      },
      job: {
        text: "A grave-digger out of the grove hamlets sold me a charcoal rubbing: Pale script, the old north-folk's hand, off a tablet in the Hollow Barrows. A running wolf, cut over and over, and a road going north. The rubbing is worthless — I need the stone.",
        options: [{ text: "Where is the stone?", next: "job2" }],
      },
      job2: {
        text: "It lies in the resting hall of the barrow's king, behind his levers and his locks and his honour-guard. Lay him down and bring me the Wolf. The barrows are north-west — follow the Ironvale road north from the crossroads and take the old track left.",
        options: [
          { text: "I'll bring you the tablet.", end: true, act: (g) => { g.setStage("wolf", 20); g.give("maerwen_rubbing", 1); g.give("health_elixir", 2); g.notify("Maerwen gives you her rubbing and two Health Potions."); } },
          { text: "What's in it for me?", next: "pay" },
        ],
      },
      pay: {
        text: "Eight hundred in coin, and whatever the King was buried with — I want words, not silver. And the Record remembers who helped it. That is worth more than coin, though I would not tell a creditor so.",
        options: [{ text: "Done.", end: true, act: (g) => { g.setStage("wolf", 20); g.give("maerwen_rubbing", 1); g.give("health_elixir", 2); g.notify("Maerwen gives you her rubbing and two Health Potions."); } }],
      },
      barrows: {
        text: "A burial warren of the old north-folk. Three carved levers — wolf, moon and crown — and the funeral plaques recite their order. Throw them wrong and the mechanism resets. The doors were sealed from the inside, if you believe the doors.",
        options: [{ text: "Back to other matters.", next: "start" }],
      },
      record: {
        text: "The Order that remembers what the world forgets. We copy. We keep. We do not decide. Deciding is how records get burned.",
        options: [{ text: "Back to other matters.", next: "start" }],
      },
      two: {
        text: "There were Two before there was a Before. One struck, one fell, and the stone under your boots is the one that fell — or it's rock, and the moon is a moon. The Record holds both readings. I hold the one that pays.",
        options: [{ text: "Back to other matters.", next: "start" }],
      },
      outro: {
        text: "Oh — look at the cut of it. This isn't grave-verse. It's a PSALM. Listen: 'First ran the WOLF, ahead of all the host, and the road closed behind her.' A warding psalm, in five verses — this is verse one. The wolf didn't flee down that road. She carried the ORDER to shut it. Someone closed the north on purpose.",
        options: [{
          text: "And my payment?", end: true,
          act: (g) => {
            g.take("tablet_barrow", 1); g.give("worn_coin", 800); g.rep("pale_record", 10); g.give("tome_aegis", 1);
            g.complete("wolf");
            g.notify("Maerwen pays 800 coin and presses a rite-book on you: 'Aegis. You will want it, where the second verse is.'");
          },
        }],
      },
    },
  },
  {
    id: "hessa", name: "Hessa", title: "Alewife of the Net & Barrel", site: "redmouth", dx: -6, dz: -22, essential: true,
    look: { shirt: 0x7a3a2a, pants: 0x4a3a2a, hair: 0x8a5a2a, skin: 0xe0b090 },
    shop: { stock: [["cooked_meat", 8], ["wolf_meat_cooked", 5], ["greyfin_cooked", 6], ["redgill_cooked", 4], ["health_elixir", 5], ["pot_runner", 3], ["lockpick", 10], ["arrow_knucklestone", 60]], buys: "food" },
    barks: ["Boots off the table.", "The river's running red again. It does that. Don't drink from it.", "Room's ten coin. Sheets are clean. Mostly."],
    dialogue: {
      start: {
        text: "Net & Barrel. Ale, a bed, and no questions I can't answer. What'll it be?",
        options: [
          { text: "Let me see what you've got.", act: (g) => g.openShop("hessa"), end: true },
          { text: "I need a room. (10 coin)", cond: (g) => g.count("worn_coin") >= 10, act: (g) => { g.take("worn_coin", 10); g.rest(8); }, end: true },
          { text: "Any news?", next: "rumour" },
          { text: "Why does the river run red?", next: "river" },
          back,
        ],
      },
      rumour: {
        text: (g) => !g.done("lambs") ? "Brannoc Hollin up the farm lane's lost three lambs this spring. Says it's a wolf that's no wolf. Says it with a straight face, too." :
          !g.done("coin") ? "Old Calder's been sitting on the jetty three nights running. Won't say what about. Something about coins." :
          "Bounty board's got fresh paper on it. The Lodge pays for wolves and the farms pay for rats. Nobody pays for outlaws, so they keep.",
        options: [{ text: "Anything else?", next: "start" }],
      },
      river: {
        text: "Rust in the hills, my father said. The old fisher says other. They paid the dead's coins to that river once, and now the rats dig the coins up and the river runs red and gives nothing back. Draw your own line.",
        options: [{ text: "Anything else?", next: "start" }],
      },
    },
  },
  {
    id: "tobin", name: "Tobin", title: "of the Ashforge Brotherhood", site: "redmouth", dx: -18, dz: 12, essential: true,
    look: { shirt: 0x4a3a30, pants: 0x3a3028, hair: 0x2a1a10, skin: 0xc8946a, armor: 0x6a4a30, bulk: 1.2 },
    shop: { stock: [["sword_1", 2], ["sword_3", 1], ["dagger_1", 2], ["dagger_3", 1], ["hammer_1", 1], ["hammer_3", 1], ["claymore_1", 1], ["claymore_3", 1], ["spear_1", 1], ["spear_3", 1], ["crude_shortbow", 1], ["shortbow", 1], ["shield_1", 2], ["shield_3", 1], ["helm_1", 2], ["helm_3", 1], ["armor_1", 2], ["armor_3", 1], ["legs_1", 2], ["legs_3", 1], ["boot_1", 2], ["boot_3", 1], ["leath_body", 1], ["leath_helm", 1], ["leath_legs", 1], ["leath_boots", 1], ["knucklestone_bar", 10], ["ashiron_bar", 6], ["ribstone_bar", 3], ["arrow_knucklestone", 80], ["arrow_ashiron", 40]], buys: "gear" },
    barks: ["Heat, hammer, patience. In that order.", "Brotherhood earns its trust at the anvil. Yours too, if you've a mind.", "That edge wants work. Bring me bars and I'll show you how."],
    dialogue: {
      start: {
        text: (g) => g.stage("seam") === 20 && g.count("warm_stone") ? "Is that — give it here. Careful. CAREFUL." : "Steel, mail, bars. Anything you can't find here you can't afford.",
        options: [
          { text: "Show me your wares.", act: (g) => g.openShop("tobin"), end: true },
          { text: "Here's your warm stone.", next: "seam_done", cond: (g) => g.stage("seam") === 20 && g.count("warm_stone") > 0 },
          { text: "Any work going?", next: "seam", cond: (g) => g.stage("seam") === 0 },
          { text: "Teach me to work the anvil.", next: "anvil" },
          back,
        ],
      },
      seam: {
        text: "There's ash country south of here, along the bank, and in it a seam the Heartmoor faithful 'tend'. They say the stone's warm because a god's still bleeding. I say a warm stone in a forge would save me a cart of embercite a week. Bring me one off their altar and we'll see who's right.",
        options: [
          { text: "I'll get you a stone.", end: true, act: (g) => g.setStage("seam", 10) },
          { text: "Won't they object?", next: "seam2" },
        ],
      },
      seam2: {
        text: "Loudly. With knives. Brotherhood doesn't hold with the cult, and the cult doesn't hold with anyone. Three hundred coin and the best blade on my rack, if you come back.",
        options: [{ text: "I'll do it.", end: true, act: (g) => g.setStage("seam", 10) }, back],
      },
      seam_done: {
        text: "Feel that. Warm right through. It'll take the forge hotter than embercite and it'll never burn down. Either a god's bleeding, or this is the best rock in Varath. I don't need to know which. Here — and take this, you've earned it.",
        options: [{ text: "Thank you.", end: true, act: (g) => { g.take("warm_stone", 1); g.give("worn_coin", 300); g.give("sword_4", 1); g.rep("ashforge", 10); g.train("smithing", 400); g.complete("seam"); g.notify("Tobin gives you 300 coin and a Ribstone Sword."); } }],
      },
      anvil: {
        text: "An anvil, a bar of the same metal, and an afternoon. Work a bar into a blade or a plate and it comes out Fine; better hands make it Superior. Ashiron needs ashiron, ribstone needs ribstone. I sell bars. Use the anvil out back.",
        options: [{ text: "Back to business.", next: "start" }],
      },
    },
  },
  {
    id: "calder", name: "Old Calder", title: "a fisher", site: "redmouth", dx: -32, dz: -4, essential: true,
    look: { shirt: 0x4a5a6a, pants: 0x3a3a3a, hair: 0x9a9a9a, skin: 0xc8946a },
    barks: ["Tide's no clock on a river. Doesn't stop me watching it.", "Salt your lines. Stay in the shallows past dusk.", "A coin paid is a debt closed."],
    dialogue: {
      start: {
        text: (g) => g.stage("coin") === 0 ? "You'll be the one Maerwen's paying to go poking at graves. Sit a minute. I've a grave of my own to talk about."
          : g.stage("coin") === 30 ? "Well? What did you do with it?" : g.done("coin") ? "River's quieter. Or I'm deafer. One of the two." : "The coin. Have you got it yet?",
        options: [
          { text: "Go on.", next: "job", cond: (g) => g.stage("coin") === 0 },
          { text: "I paid it to the river at the Ferry Stone.", next: "paid", cond: (g) => g.stage("coin") === 30 && g.flag("coin_paid") },
          { text: "I kept it.", next: "kept", cond: (g) => g.stage("coin") === 30 && !g.flag("coin_paid") },
          { text: "The Underloft — what is it?", next: "underloft" },
          back,
        ],
      },
      job: {
        text: "The Underloft laid their dead with three coins struck smooth — so the watcher couldn't single them out. The outlaws in Cutpurse Hollow have been digging the old graves for those coins. And one of them came up with a FACE on it. A man sent down named, on purpose.",
        options: [{ text: "What do you want done?", next: "job2" }],
      },
      job2: {
        text: "Their captain wears it on a cord, I'm told. Get it back. Then take it to the Ferry Stone, south along the bank, and give it to the river. A coin paid is a debt closed. A coin dug up is a debt re-opened. I'd like this one closed before I die.",
        options: [{ text: "I'll find the coin.", end: true, act: (g) => g.setStage("coin", 10) }, back],
      },
      paid: {
        text: "Then it's closed. Thank you. I don't know who he was, and now nobody will. That was the point of it. Here — it isn't much. It's all the river's given me back in forty years.",
        options: [{ text: "Rest easy, Calder.", end: true, act: (g) => { g.give("worn_coin", 250); g.give("redrun_pearl", 1); g.complete("coin"); g.notify("Calder gives you 250 coin and a Redrun Pearl."); } }],
      },
      kept: {
        text: "...Well. It's your neck the watcher looks at, not mine. Tobin'll give you good silver for an old coin like that. Go on. Go on, then.",
        options: [{ text: "(Leave him to the river.)", end: true, act: (g) => { g.complete("coin"); g.setFlag("calder_cold"); } }],
      },
      underloft: {
        text: "The people under the people. They were here before Ironvale had a charter. Three coins: for the stone he came from, the road he walked, and the watcher he goes to answer. We don't understand it. We do it.",
        options: [{ text: "Back.", next: "start" }],
      },
    },
  },
  {
    id: "hollin", name: "Brannoc Hollin", title: "a hill farmer", site: "hollin_farm", dx: 4, dz: 0, essential: true,
    look: { shirt: 0x8a7a5a, pants: 0x5a4a30, hair: 0x6a4a2a, skin: 0xd0a070 },
    barks: ["More stone in these fields than barley. Always has been.", "Count the flock twice. Sleep the less for it.", "Four generations on this hill, and the hill's still winning."],
    dialogue: {
      start: {
        text: (g) => g.stage("lambs") === 20 ? "You're back. And you've the look of someone who did a thing." : g.done("lambs") ? "Flock's whole. First spring in three." : "Lost three lambs this spring. Something takes them clean and leaves no track.",
        options: [
          { text: "A wolf?", next: "job", cond: (g) => g.stage("lambs") === 0 },
          { text: "The Greyback is dead.", next: "done", cond: (g) => g.stage("lambs") === 20 },
          back,
        ],
      },
      job: {
        text: "Old Rook down the hills calls it a wolf that's no wolf. I've seen the print. Bigger than any wolf, and it walks like it's thinking. The Lodge calls it the Greyback — a beast older than the roads. There's a cairn of bones north of the watchtower, stacked like somebody's counting. That's where it lies up. Kill it, and I'll pay what I've got.",
        options: [{ text: "I'll hunt it.", end: true, act: (g) => g.setStage("lambs", 10) }, back],
      },
      done: {
        text: "Then I'll sleep tonight. Here — four hundred, and the hide's yours by right. My grandmother would have made a mantle of it. Maybe you will.",
        options: [{ text: "Keep your flock safe.", end: true, act: (g) => { g.give("worn_coin", 400); g.rep("lodge", 5); g.complete("lambs"); g.notify("Brannoc pays you 400 coin."); } }],
      },
    },
  },
  {
    id: "lenne", name: "Lenne", title: "a Hunt Guide of the Lodge", site: "greyoak_edge", dx: -4, dz: 6, essential: true,
    look: { shirt: 0x3a4a2a, pants: 0x3a3a2a, hood: 0x2a3a22, skin: 0xd8a888, cape: 0x2a3a22 },
    shop: { stock: [["crude_shortbow", 1], ["shortbow", 1], ["longbow", 1], ["arrow_knucklestone", 120], ["arrow_ashiron", 60], ["rng_body_1", 1], ["rng_hood_1", 1], ["rng_legs_1", 1], ["rng_boots_1", 1], ["hunters_cloak", 1], ["venison_cooked", 6]], buys: "all" },
    barks: ["The hunt ends. You track it, you take it, you thank it, you stop.", "Any fool with a nose finds the beast.", "The Lodge watches the wood. And you."],
    dialogue: {
      start: {
        text: (g) => g.bountyStatus() ?? "You'll want something from the Lodge. Everybody does. Bows, arrows, a contract?",
        options: [
          { text: "Show me what you sell.", act: (g) => g.openShop("lenne"), end: true },
          { text: "I want a contract.", cond: (g) => !g.bountyStatus(), act: (g) => g.startBounty(), end: true },
          { text: "I've finished the contract.", cond: (g) => g.bountyStatus()?.startsWith("Done") ?? false, act: (g) => { g.claimBounty(); }, end: true },
          { text: "What is the Lodge?", next: "lodge" },
          back,
        ],
      },
      lodge: {
        text: "Keepers of Greyoak. The guides aren't here to help you find the beast. We're here to make sure you come back UP. A hunt that doesn't stop is a hunger, and hungers go to the Warrens to grow.",
        options: [{ text: "Back.", next: "start" }],
      },
    },
  },
  {
    id: "nel", name: "Nel", title: "a net-mender", site: "redmouth", dx: 8, dz: -6, essential: true,
    look: { shirt: 0x6a7a8a, pants: 0x4a4a4a, hair: 0x3a2a1a },
    barks: ["Everything in this hamlet is made of something the river gave back.", "Don't step on the nets. I mean it.", "The Watch shut the Ironvale road again. Third time this year."],
    dialogue: {
      start: {
        text: "Mind the nets. Something you need?",
        options: [
          { text: "Why is the Ironvale road closed?", next: "road" },
          { text: "What's this place?", next: "place" },
          back,
        ],
      },
      road: { text: "Watch says bandits. Watch always says bandits. Ironvale builds walls again and won't write down what against. A man doesn't raise a wall against a rumour.", options: [{ text: "Hm.", next: "start" }] },
      place: { text: "Redmouth. Fish, nets, and a river that runs the wrong colour. Hessa's for ale, Tobin's for steel, Maerwen's for dusty questions. The shrine's by the green if you need Orun's light.", options: [{ text: "Thanks.", next: "start" }] },
    },
  },
];

// --- Bounty contracts (the Lodge pays) ------------------------------------------------
export const BOUNTIES = [
  { monster: "hill_wolf", count: 4, reward: 120, where: "the hills north of the crossroads" },
  { monster: "moor_rat", count: 6, reward: 60, where: "the fields around Hollin's Farm" },
  { monster: "wild_boar", count: 3, reward: 140, where: "the edge of Greyoak" },
  { monster: "bandit", count: 3, reward: 200, where: "Cutpurse Hollow" },
  { monster: "cult_zealot", count: 2, reward: 220, where: "the Warm Seam" },
];

// --- Spawns ---------------------------------------------------------------------------------
export interface SpawnDef { id: string; monster: string; x: number; z: number; boss?: boolean; carries?: string; group?: string; name?: string; respawn?: boolean }
export const SPAWNS: SpawnDef[] = [
  // Cutpurse Hollow
  ...["footpad", "cutpurse", "bandit", "bandit", "outlaw_archer", "outlaw_archer", "footpad"].map((m, i) => ({
    id: `cp_${i}`, monster: m, x: -150 + Math.cos(i * 0.9) * 12, z: 230 + Math.sin(i * 0.9) * 12, group: "outlaws", respawn: true,
  })),
  { id: "outlaw_captain", monster: "outlaw_captain", x: -148, z: 222, boss: true, carries: "faced_coin", group: "outlaws" },
  // The Warm Seam
  ...["cult_acolyte", "cult_zealot", "cult_acolyte", "cult_zealot", "cult_devotee"].map((m, i) => ({
    id: `cult_${i}`, monster: m, x: 300 + Math.cos(i * 1.3) * 10, z: 300 + Math.sin(i * 1.3) * 10, group: "cult", respawn: true,
  })),
  { id: "cult_magus", monster: "cult_magus", x: 306, z: 292, boss: true, group: "cult" },
  // Wolves and the Greyback
  ...[0, 1, 2, 3].map((i) => ({ id: `wolf_cairn_${i}`, monster: "hill_wolf", x: -40 + Math.cos(i * 1.6) * 14, z: -360 + Math.sin(i * 1.6) * 14, respawn: true })),
  { id: "greyback", monster: "greyback", x: -34, z: -352, boss: true },
  ...[0, 1, 2].map((i) => ({ id: `wolf_n_${i}`, monster: "hill_wolf", x: 140 + i * 5, z: -300 + i * 4, respawn: true })),
  ...[0, 1].map((i) => ({ id: `wolf_b_${i}`, monster: "hill_wolf", x: -200 + i * 6, z: -320, respawn: true })),
  // Rats in the fields
  ...[0, 1, 2, 3, 4].map((i) => ({ id: `rat_${i}`, monster: "moor_rat", x: 40 + i * 6, z: 150 + (i % 2) * 8, respawn: true })),
  ...[0, 1, 2].map((i) => ({ id: `rat_h_${i}`, monster: "moor_rat", x: -60 + i * 9, z: 60 + i * 5, respawn: true })),
  // Greyoak's edge
  ...[0, 1, 2, 3].map((i) => ({ id: `boar_${i}`, monster: "wild_boar", x: -360 + i * 14, z: -40 + i * 30, respawn: true })),
  { id: "bear_1", monster: "forest_bear", x: -430, z: 120, respawn: true },
  { id: "poacher_1", monster: "poacher", x: -390, z: 200, respawn: true },
  // Deer, wandering
  ...[0, 1, 2, 3, 4].map((i) => ({ id: `deer_${i}`, monster: "red_deer", x: -120 + i * 60, z: -120 + (i % 3) * 70, respawn: true })),
  // The road
  { id: "highwayman_1", monster: "highwayman", x: -70, z: 160, respawn: true },
  { id: "highwayman_2", monster: "highwayman", x: 205, z: 150, respawn: true },
  // A troll in the high knuckles, for the brave
  { id: "troll_1", monster: "mountain_troll", x: 300, z: -280, boss: true, respawn: true },
];

// --- Lore stones in the overworld (the dungeon holds two more) ------------------------------
export const LORE_SPOTS: { id: string; x: number; z: number; name: string }[] = [
  { id: "lore_two_quarrel", x: 30, z: -30, name: "Scratch-Marked Stone" },
  { id: "lore_trail_runner", x: -10, z: 8, name: "A Note Under a Stone" },
  { id: "lore_varath_muster", x: 72, z: -186, name: "Muster Roll, Nailed Up" },
  { id: "lore_two_moonwatch", x: 220, z: -360, name: "Wind-Side Verse" },
  { id: "lore_two_dreaming", x: -246, z: -276, name: "Pressed Page in a Niche" },
  { id: "lore_underloft_ferry", x: 0, z: 0, name: "The Ferry Stone" }, // positioned at the Ferry Stone at runtime
  { id: "lore_underloft_bog", x: 90, z: 330, name: "A Cutter's Note" },
  { id: "lore_orun_catechism", x: 236, z: 214, name: "Note by a Warm Stone" },
  { id: "lore_orun_heresy", x: 290, z: 312, name: "Half-Burned Page" },
  { id: "lore_hunt_first_guide", x: -336, z: 46, name: "The Guides' Board" },
  { id: "lore_hunt_warrens_dig", x: -160, z: 238, name: "Folded Confession" },
  { id: "lore_seal_toll", x: 6, z: -470, name: "Ruined Toll-Ledger" },
  { id: "lore_seal_warden_watch", x: -46, z: -366, name: "A Rubbing" },
  { id: "lore_eyeless_chart", x: 150, z: 38, name: "Salt-Stiff Chart" },
];

// --- Chest loot ---------------------------------------------------------------------------
export function chestLoot(tier: number, rng: () => number): [string, number][] {
  const out: [string, number][] = [["worn_coin", Math.round(15 + rng() * 40 * (tier + 1))]];
  const t = tier <= 1 ? 1 : tier <= 3 ? 3 : tier <= 4 ? 4 : 6;
  const gear = [`sword_${t}`, `dagger_${t}`, `helm_${t}`, `armor_${t}`, `legs_${t}`, `boot_${t}`, `shield_${t}`, `hammer_${t}`, `claymore_${t}`, `spear_${t}`];
  if (rng() < 0.55) out.push([gear[Math.floor(rng() * gear.length)]!, 1]);
  if (rng() < 0.6) out.push(["health_elixir", 1 + Math.floor(rng() * 2)]);
  if (rng() < 0.35) out.push(["potion_grace", 1]);
  if (rng() < 0.4) out.push(["lockpick", 1 + Math.floor(rng() * 3)]);
  if (rng() < 0.3) out.push([["uncut_sapphire", "uncut_emerald", "cut_gem", "gold_ring", "tarnished_amulet"][Math.floor(rng() * 5)]!, 1]);
  if (tier >= 3 && rng() < 0.25) out.push([["ring_3", "craft_neck_power", "craft_neck_shield"][Math.floor(rng() * 3)]!, 1]);
  return out;
}

export const START_KIT: [string, number][] = [
  ["sword_1", 1], ["leath_body", 1], ["leath_boots", 1], ["crude_shortbow", 1], ["arrow_knucklestone", 30],
  ["cooked_meat", 4], ["health_elixir", 1], ["lockpick", 3], ["worn_coin", 60],
];
