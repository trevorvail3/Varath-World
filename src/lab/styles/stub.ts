/** A deliberately crude placeholder style: proves the pipeline. Each real style file replaces its own stub export. */
import { Px, mk, mix, darken, lighten, hash, rng, type Sprite } from "../kit.ts";
import type { StyleDef, TerrainKind, PropKind, CharSpec, IconId } from "../types.ts";
import { PROP_SHAPES, BUILDING_SHAPES } from "../types.ts";

const T = 16;
const COL: Record<TerrainKind, string> = { grass: "#4f8a3a", forest: "#2f5a2a", dirt: "#8a6a44", cobble: "#8a8a8a", flag: "#6e6e78", water: "#3a6ab0", sand: "#d8c48a", planks: "#8a5a2a", field: "#6a4a2a" };
export function makeStub(id: StyleDef["id"]): StyleDef {
  const sprite = (w: number, h: number, f: (p: Px) => void): Sprite => { const p = new Px(w, h); f(p); return { c: p.c, ax: w >> 1, ay: h }; };
  return {
    id, name: "Stub " + id, tagline: "placeholder", description: ["Placeholder style"], limitations: ["Not a real style"], tile: T, preferredTilePx: 40, palette: Object.values(COL),
    frames: { idle: 2, walk: 4, attack: 3, hurt: 1, death: 4 }, frameMs: { idle: 500, walk: 140, attack: 140, hurt: 300, death: 200 }, waterFrames: 2,
    terrain: (k, v, c) => { const p = new Px(T, T); p.rect(0, 0, T, T, COL[k as keyof typeof COL]); const r = rng(hash(c.x, c.y, v)); p.speckle(0, 0, T, T, [darken(COL[k as keyof typeof COL], .15), lighten(COL[k as keyof typeof COL], .15)], 10, r); return p.c; },
    prop: (k: PropKind) => { const s = PROP_SHAPES[k]; return sprite(s.w * T, (s.h + s.up) * T, (p) => { p.rect(2, p.h - T + 2, p.w - 4, p.h - 4 > 0 ? Math.min(p.h - 4, T) : 1, mix("#664422", "#228833", k.startsWith("tree") || k.startsWith("bush") ? 1 : 0)); }); },
    building: (k) => { const s = BUILDING_SHAPES[k]; return sprite(s.w * T, (s.h + s.up) * T, (p) => { p.rect(0, 0, p.w, p.h, "#7a5a3a"); p.rect(0, 0, p.w, s.up * T, "#a33"); p.rect(s.door * T + 3, p.h - 12, 10, 12, "#321"); }); },
    character: (sp: CharSpec, a, f) => sprite(16, 24, (p) => { p.rect(4, 6 + (a === "idle" ? f % 2 : 0), 8, 12, sp.role === "player" ? "#38c" : "#c83"); p.rect(5, 0, 6, 6, "#eca"); p.rect(4, 18, 3, 6 - (a === "walk" ? f % 2 : 0), "#432"); p.rect(9, 18, 3, 6, "#432"); }),
    creature: (k, a, f) => sprite(k === "golem" ? 24 : 20, k === "golem" ? 32 : 14, (p) => { p.rect(0, 0, p.w, p.h - (a === "idle" ? f % 2 : 0), k === "golem" ? "#889" : "#876"); }),
    icon: (i: IconId) => { const m = mk(16, 16); m.g.fillStyle = `hsl(${hash(i.length, i.charCodeAt(0)) % 360} 40% 50%)`; m.g.fillRect(3, 3, 10, 10); return m.c; },
    light: { ambient: { day: { color: "#fff", alpha: 0 }, dusk: { color: "#d08a60", alpha: 0.6 }, night: { color: "#2a3060", alpha: 0.85 } }, glow: "#ffb050", bands: 3 },
    fx: { hit: "#fff", crit: "#ffd040", heal: "#6f6", font: "monospace", px: 11 },
    ui: { fontStack: "system-ui", css: `` },
  };
}
