/** Style A — Classic 16-bit Fantasy ("SNES-era craftsmanship"). 16px tile, three-quarter top-down, hue-shifted ramps, coloured outlines. */
import type { StyleDef, TerrainKind } from "../types.ts";
import { R, skin, hair, cloth } from "./a-pal.ts";
import { terrain } from "./a-terrain.ts";
import { prop } from "./a-props.ts";
import { building } from "./a-buildings.ts";
import { character } from "./a-chars.ts";
import { creature } from "./a-creatures.ts";
import { icon } from "./a-icons.ts";
import { css, vars } from "./a-ui.ts";

const palette = [...new Set([R.grass, R.leaf, R.dirt, R.stone, R.wood, R.sand, R.water, R.roofRed, R.slate, R.thatch, R.plaster, R.steel, R.gold, R.fire, R.soil, skin(1), skin(3), hair(1), cloth(0), cloth(1)].flat())];
void ({} as TerrainKind);
export const style: StyleDef = {
  id: "a", name: "Classic 16-bit Fantasy", tagline: "Warm, rich, SNES-era craftsmanship: coloured outlines, hue-shifted ramps, designed towns.",
  description: [
    "Native 16px tile, three-quarter top-down. Characters are 16x24 (about 2.7 heads) with large readable heads, 1px coloured (never black) outlines, and 3-tone shading plus a highlight pixel.",
    "Hue-shifted ramps: shadows lean cool violet, highlights lean warm yellow. Layered leaf masses, shingled and thatched roofs with visible rows, half-timbered plaster, lit windows, hanging signs, awnings, banded shields.",
    "Terrain is blended per pixel: grass, dirt, sand and water meet with organic edges and a foamed, animated (4-frame) shore. UI is a navy double-gold-border JRPG window set with studded corners, bevelled buttons and parchment tooltips, all generated from the same pixel code.",
  ],
  limitations: [
    "Windows are painted lit but are not emissive: the lab's night multiply dims them (they only brighten from the building's door glow).",
    "Hound front/back views are simpler than the side view; the hound back reads as a blob at small size.",
    "Oak variants differ mostly by cluster jitter, so a dense forest still shows family resemblance. Repetition is hidden by variants, not by procedural placement.",
    "UI uses system fonts (no pixel font allowed); titles use a serif stack so letterforms vary by device.",
    "Roles share one rig: faces are 8x5 px, so expression is limited to eyes/brows/mouth pixels.",
  ],
  tile: 16, preferredTilePx: 40, palette,
  frames: { idle: 4, walk: 6, attack: 4, hurt: 2, death: 4 }, frameMs: { idle: 420, walk: 105, attack: 110, hurt: 150, death: 260 }, waterFrames: 4,
  terrain, prop, building, character, creature, icon,
  light: { ambient: { day: { color: "#ffffff", alpha: 0 }, dusk: { color: "#f09a62", alpha: 0.55 }, night: { color: "#2a3470", alpha: 0.74 } }, glow: "#ffb860", bands: 3 },
  fx: { hit: "#fff4d0", crit: "#ffd040", heal: "#7aff8a", font: "Georgia, 'Times New Roman', serif", px: 12 },
  ui: { fontStack: 'ui-rounded, "Trebuchet MS", "Segoe UI", system-ui, sans-serif', get css(): string { return css(); }, vars },
};
