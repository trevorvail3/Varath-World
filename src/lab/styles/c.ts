/** Style C — CLASSIC ONLINE RPG: instant readability, bold outlines, flat 2-tone colour, dense practical UI. All art is original, code-generated. */
import type { StyleDef } from "../types.ts";
import { K, OL, SKIN, HAIR, ACC } from "./c-pal.ts";
import { paintTerrain } from "./c-terrain.ts";
import { paintProp } from "./c-props.ts";
import { paintBuilding } from "./c-bldg.ts";
import { paintChar } from "./c-chars.ts";
import { paintCreature } from "./c-crea.ts";
import { paintIcon } from "./c-icons.ts";
import { UI_CSS } from "./c-ui.ts";

const palette = [...new Set([OL, ...Object.values(K), ...SKIN.flat(), ...HAIR.flat(), ...ACC.flat()])];

export const style: StyleDef = {
  id: "c", name: "Classic Online RPG", tagline: "Bold outlines, flat colour, instant readability — a practical MMO you can read at a glance.",
  description: [
    "Native 24px tiles, three-quarter top-down. Every object and character carries a bold near-black 1px outline (8-connected); shading is exactly two flat tones plus a sparse highlight, with fully saturated, clearly separated local colours. No dithering, no gradients, no glow.",
    "World objects are exaggerated so they read in a glance: ore veins are chunky bright crystals coloured by metal (copper, tin, gold, mithril), trees have a pale axe-cut notch at the trunk base, fishing spots are rippling rings with a leaping fish.",
    "Characters are ~18x30 with a large blocky head and wide shoulders; gear is read from silhouette and colour (helm + plume, shield emblem, long blades, bow arc, glowing staff orb). Buildings are boxy with one strong roof colour per type and a big sign icon over the door.",
    "The interface is built for depth rather than decoration: tan/stone panels, dark brown double borders with rivets, folder tabs, table rows with aligned columns, 4-column pack with quantity overlays, numbered skill tiles with XP bars. Text is 13px or larger; touch targets are 40px or larger.",
  ],
  limitations: [
    "Rows of identical 24px tiles repeat visibly (4 variants per kind); large grass fields look tiled. A production version needs more variants and decals.",
    "Characters are generated procedurally: every outfit/weapon combination shares one body template, so faces and hands are simple and silhouettes differ mostly by gear, hair and colour.",
    "Bow shots in the front/back view are a foreshortened abstraction; death animation rotates the standing sprite rather than being hand-posed.",
    "Heavy outlines at this density cost atmosphere: the look is clear and practical, deliberately less moody or painterly than the other directions.",
    "Night lighting reuses the shared banded multiply; windows are always painted lit.",
  ],
  tile: 24, preferredTilePx: 48, palette,
  frames: { idle: 3, walk: 4, attack: 4, hurt: 2, death: 4 }, frameMs: { idle: 420, walk: 130, attack: 110, hurt: 160, death: 260 }, waterFrames: 4,
  terrain: paintTerrain, prop: paintProp, building: paintBuilding, character: paintChar, creature: paintCreature, icon: paintIcon,
  light: { ambient: { day: { color: "#ffffff", alpha: 0 }, dusk: { color: "#f0a060", alpha: 0.5 }, night: { color: "#2a3a86", alpha: 0.88 } }, glow: "#ffc060", bands: 3 },
  fx: { hit: "#ffffff", crit: "#ffe040", heal: "#70ff70", font: '"Trebuchet MS", Verdana, system-ui, sans-serif', px: 12 },
  ui: { css: UI_CSS, fontStack: '"Trebuchet MS", "Segoe UI", Verdana, system-ui, sans-serif' },
};
