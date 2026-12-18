/** Style E — DARK MEDIEVAL STORYBOOK. Ink-and-wash, 32px native tiles, Knuckle Hills grey stone + rust-red ore + heather. */
import type { StyleDef } from "../types.ts";
import { paintTerrain } from "./e-terrain.ts";
import { paintProp } from "./e-props.ts";
import { paintBuilding } from "./e-build.ts";
import { paintChar } from "./e-chars.ts";
import { paintCreature } from "./e-creatures.ts";
import { paintIcon } from "./e-icons.ts";
import { UI_CSS, uiVars, FONT } from "./e-ui.ts";
import { PALETTE } from "./e-kit.ts";

export const style: StyleDef = {
  id: "e", name: "Dark Medieval Storybook", tagline: "Ink-and-wash illustration; grey hill stone, torchlight, parchment.",
  description: [
    "Native 32px tiles (the densest style): the extra pixels go into material texture - coursed dry-stone, grained timber, patched thatch, mossy slate.",
    "No pure-black outline: a warm dark-brown ink line, thin on top edges and heavy on the ground side, plus diagonal hatching for shadow and a paper-grain speckle.",
    "Muted earth palette; saturation is reserved for fire/embers, one rubric red and the player's lapis cloak, which is the single cool accent on screen.",
    "Regional identity (Knuckle Hills): grey stone, rust-red ore veins, heather, dry-stone walls, moss-streaked slate roofs.",
    "Characters ~44px tall, 6-head proportions, grounded kit (brigandine, nasal helm, kite shield, shortbow); restrained weighty animation.",
    "UI is a manuscript: aged parchment, inked frames with knotwork corners, rubricated serif headings, ledger shop, ruled quest leaf, wax-seal controls.",
  ],
  limitations: [
    "Character parts are procedural primitives, not hand-placed pixels: faces are 2-3 px of information and arm poses in front view are approximate.",
    "Side-view attack arcs are indicated by short pixel trails rather than full smear frames; bow draw is foreshortened in front/back views.",
    "32px tiles make atlas and sprite counts heavier than the 16px styles; cobble/flagstone read busy at small zoom.",
    "The lab's toast container sits outside the themed UI root, so in-world toasts use shared default styling (the notices panel is themed).",
    "Night relies on the engine's multiply layer, so lit windows read as warm spots rather than true glow.",
  ],
  tile: 32, preferredTilePx: 64, palette: PALETTE,
  frames: { idle: 4, walk: 6, attack: 4, hurt: 2, death: 4 }, frameMs: { idle: 420, walk: 130, attack: 150, hurt: 160, death: 260 }, waterFrames: 2,
  terrain: paintTerrain, prop: paintProp, building: paintBuilding, character: paintChar, creature: paintCreature, icon: paintIcon,
  light: { ambient: { day: { color: "#ffffff", alpha: 0 }, dusk: { color: "#c88c64", alpha: 0.6 }, night: { color: "#1c2748", alpha: 0.9 } }, glow: "#ffb45c", bands: 4 },
  fx: { hit: "#e8dfc2", crit: "#e0802a", heal: "#9ab070", font: FONT, px: 12 },
  ui: { css: UI_CSS, vars: uiVars, fontStack: FONT },
};
