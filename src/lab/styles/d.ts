import type { StyleDef } from "../types.ts";
import { terrain } from "./d-terrain.ts";
import { prop } from "./d-props.ts";
import { building } from "./d-build.ts";
import { character } from "./d-char.ts";
import { creature } from "./d-crea.ts";
import { icon } from "./d-icons.ts";
import { vars, css } from "./d-ui.ts";
import { worldColours, allColours } from "./d-pal.ts";
export const style: StyleDef = {
  id: "d", name: "Modern Handcrafted 16-bit", tagline: "Hi-bit richness: hue-shifted ramps, selective outlining, animation as the star.",
  description: [
    "24px tiles, three-quarter top-down, light from the top-left everywhere. Every material is a named 4-6 step hue-shifted ramp (cool violet shadows, warm cream highlights) defined once; about " + worldColours().length + " world colours, " + allColours().length + " including all skin, hair and dye ramps.",
    "No black outlines: selective outlining instead. A deep saturated ramp tone on the shadow edge and a bright rim on the light edge. Soft dithered cast shadows and ambient occlusion where objects meet the ground.",
    "Tall 4.3-head characters (about 20x36 native) built on a small 3D joint rig with two-bone IK: 6-frame walk with bob and counter-swing, breathing and blinking idle, attack with anticipation, smear and follow-through, recoil-and-flash hurt, and a 5-frame fall.",
    "Terrain edges are organic and tile-continuous; water has four layered ripple frames with bank reflections; foliage, banners and flames sway on two-frame props. Item and skill icons are 16x16 with a bevel, ramp shading and a tiny drop shadow.",
    "Interface: walnut and leather panels with brass studs and an inset paper content area, ribbon title banners, embossed buttons with a real pressed state, gem-like bars (all generated 9-slice art, no CSS glow).",
  ],
  limitations: [
    "Characters are procedural rigs, not hand-pixelled frames: silhouettes are consistent but lack the micro-detail a pixel artist would add by hand.",
    "Fences are horizontal-only (the engine passes no orientation), so vertical runs read as posts with side rails.",
    "Engine draws a hard rectangular ground shadow under characters; the style's soft dithered shadow cannot replace it.",
    "Richer art costs more atlas build time and memory than a flat style; buildings and tall props are large sprites.",
    "Interface 9-slice art is scaled 2x with border-image; it is crisp on iOS Safari but untested on every Android browser.",
  ],
  tile: 24, preferredTilePx: 40, palette: worldColours(),
  frames: { idle: 4, walk: 6, attack: 4, hurt: 2, death: 5 }, frameMs: { idle: 420, walk: 72, attack: 115, hurt: 170, death: 190 }, waterFrames: 4,
  terrain, prop, building, character, creature, icon,
  light: { ambient: { day: { color: "#fff", alpha: 0 }, dusk: { color: "#e07a68", alpha: 0.5 }, night: { color: "#262e68", alpha: 0.86 } }, glow: "#ffb860", bands: 5 },
  fx: { hit: "#fff4d0", crit: "#ffd040", heal: "#8fe08a", font: "Georgia, serif", px: 13 },
  ui: { css, vars, fontStack: "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif" },
};
