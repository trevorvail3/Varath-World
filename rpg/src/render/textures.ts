/**
 * Every texture in the game is painted at boot on a canvas — no image files to
 * download, and a 2005 look for free: tiling detail maps that the vertex
 * colours tint. Each is small (64–256 px) so low-end GPUs never notice them.
 */
import * as THREE from "three";
import { mulberry32 } from "../util.ts";

function canvas(size: number) {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  return { c, g: c.getContext("2d")! };
}

function finish(c: HTMLCanvasElement, repeat = true, srgb = true): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(c);
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.needsUpdate = true;
  return t;
}

/** Speckled value noise around mid-grey: multiplies a vertex colour. */
function speckle(g: CanvasRenderingContext2D, size: number, seed: number, base: number, spread: number, blobs = 900, maxR = 3) {
  const r = mulberry32(seed);
  g.fillStyle = `rgb(${base},${base},${base})`;
  g.fillRect(0, 0, size, size);
  for (let i = 0; i < blobs; i++) {
    const v = Math.round(base + (r() - 0.5) * spread);
    g.fillStyle = `rgba(${v},${v},${v},${0.35 + r() * 0.5})`;
    const x = r() * size, y = r() * size, rad = 0.5 + r() * maxR;
    g.beginPath(); g.arc(x, y, rad, 0, Math.PI * 2); g.fill();
    // wrap so it tiles
    if (x < maxR) { g.beginPath(); g.arc(x + size, y, rad, 0, Math.PI * 2); g.fill(); }
    if (y < maxR) { g.beginPath(); g.arc(x, y + size, rad, 0, Math.PI * 2); g.fill(); }
  }
}

const cache = new Map<string, THREE.Texture>();
const memo = (k: string, f: () => THREE.Texture) => {
  let t = cache.get(k);
  if (!t) { t = f(); cache.set(k, t); }
  return t;
};

export const Tex = {
  ground: () => memo("ground", () => {
    const { c, g } = canvas(256);
    speckle(g, 256, 11, 200, 90, 2600, 2.5);
    // grass blade strokes
    const r = mulberry32(12);
    for (let i = 0; i < 1400; i++) {
      const v = 150 + r() * 105;
      g.strokeStyle = `rgba(${v},${v},${v},0.5)`;
      const x = r() * 256, y = r() * 256;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + (r() - 0.5) * 3, y - 2 - r() * 5); g.stroke();
    }
    return finish(c, true, false);
  }),
  stone: () => memo("stone", () => {
    const { c, g } = canvas(256);
    speckle(g, 256, 21, 175, 70, 1200, 3);
    // coursed blocks
    g.strokeStyle = "rgba(60,60,60,0.55)"; g.lineWidth = 2;
    const r = mulberry32(22);
    for (let row = 0; row < 8; row++) {
      const y = row * 32;
      g.beginPath(); g.moveTo(0, y); g.lineTo(256, y); g.stroke();
      let x = (row % 2) * 24 - 24;
      while (x < 256) { const w = 40 + r() * 30; g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + 32); g.stroke(); x += w; }
    }
    return finish(c);
  }),
  wood: () => memo("wood", () => {
    const { c, g } = canvas(128);
    g.fillStyle = "rgb(190,190,190)"; g.fillRect(0, 0, 128, 128);
    const r = mulberry32(31);
    for (let i = 0; i < 160; i++) {
      const v = 120 + r() * 110; g.strokeStyle = `rgba(${v},${v},${v},0.55)`; g.lineWidth = 1 + r() * 2;
      const y = r() * 128; g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(40, y + (r() - 0.5) * 6, 90, y + (r() - 0.5) * 6, 128, y); g.stroke();
    }
    g.fillStyle = "rgba(50,50,50,0.6)";
    for (let i = 0; i < 4; i++) g.fillRect(0, i * 32, 128, 2); // plank seams
    return finish(c);
  }),
  thatch: () => memo("thatch", () => {
    const { c, g } = canvas(128);
    g.fillStyle = "rgb(170,170,170)"; g.fillRect(0, 0, 128, 128);
    const r = mulberry32(41);
    for (let i = 0; i < 900; i++) {
      const v = 110 + r() * 140; g.strokeStyle = `rgba(${v},${v},${v},0.6)`;
      const x = r() * 128, y = r() * 128; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (r() - 0.5) * 2, y + 6 + r() * 8); g.stroke();
    }
    return finish(c);
  }),
  plaster: () => memo("plaster", () => {
    const { c, g } = canvas(128);
    speckle(g, 128, 51, 215, 40, 500, 4);
    return finish(c);
  }),
  bark: () => memo("bark", () => {
    const { c, g } = canvas(64);
    g.fillStyle = "rgb(170,170,170)"; g.fillRect(0, 0, 64, 64);
    const r = mulberry32(61);
    for (let i = 0; i < 90; i++) {
      const v = 70 + r() * 120; g.strokeStyle = `rgba(${v},${v},${v},0.7)`; g.lineWidth = 1 + r() * 2;
      const x = r() * 64; g.beginPath(); g.moveTo(x, 0); g.lineTo(x + (r() - 0.5) * 6, 64); g.stroke();
    }
    return finish(c);
  }),
  leaves: () => memo("leaves", () => {
    const { c, g } = canvas(128);
    speckle(g, 128, 71, 180, 120, 1500, 4);
    return finish(c);
  }),
  rock: () => memo("rock", () => {
    const { c, g } = canvas(128);
    speckle(g, 128, 81, 180, 110, 900, 5);
    g.strokeStyle = "rgba(70,70,70,0.5)";
    const r = mulberry32(82);
    for (let i = 0; i < 14; i++) { g.beginPath(); let x = r() * 128, y = r() * 128; g.moveTo(x, y); for (let k = 0; k < 4; k++) { x += (r() - 0.5) * 30; y += (r() - 0.5) * 30; g.lineTo(x, y); } g.stroke(); }
    return finish(c);
  }),
  grassBlade: () => memo("grassBlade", () => {
    const { c, g } = canvas(64);
    g.clearRect(0, 0, 64, 64);
    const r = mulberry32(91);
    for (let i = 0; i < 26; i++) {
      const x = 4 + r() * 56, h = 30 + r() * 32, lean = (r() - 0.5) * 14;
      const v = 150 + r() * 100;
      g.strokeStyle = `rgb(${v * 0.75},${v},${v * 0.55})`; g.lineWidth = 1.5 + r() * 1.5;
      g.beginPath(); g.moveTo(x, 64); g.quadraticCurveTo(x + lean * 0.3, 64 - h * 0.6, x + lean, 64 - h); g.stroke();
    }
    return finish(c, false);
  }),
  water: () => memo("water", () => {
    const { c, g } = canvas(128);
    g.fillStyle = "rgb(200,200,200)"; g.fillRect(0, 0, 128, 128);
    const r = mulberry32(101);
    for (let i = 0; i < 120; i++) {
      const v = 200 + r() * 55; g.strokeStyle = `rgba(${v},${v},${v},0.6)`; g.lineWidth = 1;
      const x = r() * 128, y = r() * 128; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 6, y - 2, x + 12 + r() * 10, y); g.stroke();
    }
    return finish(c);
  }),
  /** A soft radial glow, for fire, spells and the sun. */
  glow: () => memo("glow", () => {
    const { c, g } = canvas(64);
    const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(0.35, "rgba(255,255,255,0.5)"); gr.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
    return finish(c, false);
  }),
  /** The moon — the Sister who watches. Mottled, and very slightly wrong. */
  moon: () => memo("moon", () => {
    const { c, g } = canvas(128);
    const gr = g.createRadialGradient(64, 64, 40, 64, 64, 64);
    gr.addColorStop(0, "rgba(235,236,245,1)"); gr.addColorStop(0.92, "rgba(215,218,232,1)"); gr.addColorStop(1, "rgba(215,218,232,0)");
    g.fillStyle = gr; g.beginPath(); g.arc(64, 64, 62, 0, Math.PI * 2); g.fill();
    const r = mulberry32(111);
    for (let i = 0; i < 26; i++) {
      const a = r() * Math.PI * 2, d = r() * 44;
      g.fillStyle = `rgba(150,155,175,${0.15 + r() * 0.3})`;
      g.beginPath(); g.arc(64 + Math.cos(a) * d, 64 + Math.sin(a) * d, 3 + r() * 11, 0, Math.PI * 2); g.fill();
    }
    return finish(c, false);
  }),
};
