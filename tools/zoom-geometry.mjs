// Deterministic geometry for the integer-zoom decision (Phase 0.5C acceptance item 2).
// Pure arithmetic: it says what FITS, not what is USABLE. Usability needs a physical device (DEF-09).
const ART = 24; // native art px per tile
const views = [
  { n: "phone-small 360x640 portrait", w: 360, h: 640, dpr: 3 },
  { n: "phone 390x844 portrait", w: 390, h: 844, dpr: 3 },
  { n: "phone 844x390 landscape", w: 844, h: 390, dpr: 3 },
  { n: "android 412x915 dpr2.625", w: 412, h: 915, dpr: 2.625 },
  { n: "tablet 768x1024 dpr2", w: 768, h: 1024, dpr: 2 },
  { n: "desktop 1440x900 dpr1", w: 1440, h: 900, dpr: 1 },
  { n: "desktop 1440x900 dpr1.5 (Windows)", w: 1440, h: 900, dpr: 1.5 },
];
const HUD_PORTRAIT = 0.70; // fraction of height left for the world (assumption, label as such)
const rows = [];
for (const v of views) {
  for (const s of [1, 2, 3]) {
    const devPerArt = s * v.dpr; // device px per art px if CSS scale = s
    const integerDevice = Number.isInteger(+devPerArt.toFixed(6));
    const cssTile = ART * s;
    const tilesW = v.w / cssTile, tilesH = (v.h * (v.w < v.h ? HUD_PORTRAIT : 0.85)) / cssTile;
    rows.push({ view: v.n, cssScale: s, devPxPerArtPx: +devPerArt.toFixed(3), integerDevicePx: integerDevice,
      cssTilePx: cssTile, tilesAcross: +tilesW.toFixed(1), tilesDown: +tilesH.toFixed(1) });
  }
}
// Production reference: TILE 40, zoom 1.0 -> 40 css px per tile
const prod = views.map(v => ({ view: v.n, tilesAcross: +(v.w / 40).toFixed(1), tilesDown: +((v.h * (v.w < v.h ? HUD_PORTRAIT : 0.85)) / 40).toFixed(1) }));
const out = { note: "geometry only; HUD fraction is an assumption (0.70 portrait, 0.85 landscape/desktop)", rows, productionAtZoom1: prod };
console.log(JSON.stringify(out, null, 1));
