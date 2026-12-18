/** STYLE B — Atmospheric modern pixel art. 16px tile, ~27-colour global palette, no outlines, lighting is the star. */
import type { StyleDef } from "../types.ts";
import { C, PALETTE } from "./b-pal.ts";
import { terrainTile } from "./b-terrain.ts";
import { propSprite } from "./b-props.ts";
import { buildingSprite } from "./b-build.ts";
import { characterSprite, creatureSprite } from "./b-char.ts";
import { iconCanvas } from "./b-icons.ts";
import { uiCss, uiVars, FONT } from "./b-ui.ts";

export const style: StyleDef = {
  id: "b", name: "Atmospheric Pixel", tagline: "Quiet, moody, ruin-haunted. Value contrast instead of outlines; light is the hero.",
  description: [
    "A deliberately limited 26-colour world palette (teal-blue shadows, desaturated mid-tones). Warm hues are reserved for fire, lit windows, doorways and the player's scarf, so the player is always the most readable thing on screen.",
    "No outlines anywhere: forms separate by value and silhouette. Long dithered cast shadows fall to the right of every tall object. Ground is 2-3 close values with sparse accents; water is dark with thin moving highlight lines.",
    "Three-quarter top-down, 16 px tile, 24x26 character sheets (~12x21 body). Night uses a deep-blue ambient with hard-banded point lights so torches, the forge and doorways genuinely pop. Interface is near-black translucent hairline panels with thin-stroke monochrome icons.",
  ],
  limitations: [
    "Characters are small and iconic by design: faces are two eye pixels, so expression comes only from posture and silhouette.",
    "Window glow cannot be emissive in the shared engine (everything is multiplied by the night layer); windows are painted brighter than walls but dim with the ambient.",
    "Tall prop shadows are drawn into each sprite and clip at the sprite edge, so shadows on tile seams can look abrupt next to non-sprite ground.",
    "Equipment variety is carried by outfit/weapon/shield silhouettes only; there is no per-item palette (helm slot is not a visible layer).",
    "Fewer terrain accents than a hand-drawn tileset: variants repeat every 4 tiles, hidden mostly by decals and shadows.",
  ],
  tile: 16, preferredTilePx: 42, palette: PALETTE,
  frames: { idle: 2, walk: 6, attack: 4, hurt: 2, death: 4 }, frameMs: { idle: 520, walk: 120, attack: 120, hurt: 160, death: 260 }, waterFrames: 4,
  terrain: (kind, variant, ctx) => terrainTile(kind as Parameters<typeof terrainTile>[0], variant, ctx).c,
  prop: (kind, variant, frame) => propSprite(kind as Parameters<typeof propSprite>[0], variant, frame),
  building: (kind) => buildingSprite(kind as Parameters<typeof buildingSprite>[0]),
  character: (spec, anim, frame, dir) => characterSprite(spec, anim, frame, dir),
  creature: (kind, anim, frame, dir) => creatureSprite(kind, anim, frame, dir),
  icon: (id) => iconCanvas(id as Parameters<typeof iconCanvas>[0]),
  light: {
    ambient: { day: { color: "#c3d2d8", alpha: 0.5 }, dusk: { color: "#b8727e", alpha: 0.8 }, night: { color: "#16275c", alpha: 0.93 } },
    glow: "#a85f26", bands: 4,
  },
  fx: { hit: C.s4, crit: C.a2, heal: C.w3, font: FONT, px: 11 },
  ui: { fontStack: FONT, css: uiCss(), vars: uiVars },
};
