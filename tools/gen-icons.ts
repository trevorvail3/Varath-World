/**
 * tools/gen-icons.ts  (registry C1.16)
 * Renders the existing public/icon.svg design to PNG with a tiny software rasteriser (no dependencies,
 * no network, no external assets): the artwork below is the SVG's shapes transcribed to code.
 *   npx tsx tools/gen-icons.ts
 * Writes public/icon-192.png, icon-512.png, icon-maskable-192.png, icon-maskable-512.png, apple-touch-icon.png.
 * "any" icons keep the SVG's rounded tile; "maskable" icons are full-bleed with the art scaled into the
 * 80 % safe zone so any platform mask can crop them.
 */
import { writeFileSync } from "node:fs";
import { deflateSync } from "node:zlib";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const OUT = join(dirname(fileURLToPath(import.meta.url)), "..", "public");
type P = [number, number];
const hex = (h: string): [number, number, number] => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];

const OUTER: P[] = [[32, 9], [52, 21], [52, 43], [32, 55], [12, 43], [12, 21]];
const INNER: P[] = [[32, 16], [45, 24], [45, 40], [32, 48], [19, 40], [19, 24]];
const SMILE: P[] = Array.from({ length: 41 }, (_, i) => { const t = i / 40; return [(1 - t) * (1 - t) * 22 + 2 * (1 - t) * t * 32 + t * t * 42, (1 - t) * (1 - t) * 44 + 2 * (1 - t) * t * 39 + t * t * 44] as P; });

const inPoly = (p: P, poly: P[]): boolean => {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i]!, [xj, yj] = poly[j]!;
    if ((yi > p[1]) !== (yj > p[1]) && p[0] < ((xj - xi) * (p[1] - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
};
const segDist = (p: P, a: P, b: P): number => {
  const dx = b[0] - a[0], dy = b[1] - a[1], l2 = dx * dx + dy * dy;
  const t = l2 === 0 ? 0 : Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l2));
  return Math.hypot(p[0] - (a[0] + t * dx), p[1] - (a[1] + t * dy));
};
const polyDist = (p: P, pts: P[], closed: boolean): number => {
  let d = Infinity;
  for (let i = 0; i < pts.length - (closed ? 0 : 1); i++) d = Math.min(d, segDist(p, pts[i]!, pts[(i + 1) % pts.length]!));
  return d;
};
const inRoundRect = (p: P, r: number): boolean => {
  const cx = Math.max(r, Math.min(64 - r, p[0])), cy = Math.max(r, Math.min(64 - r, p[1]));
  return p[0] >= 0 && p[0] <= 64 && p[1] >= 0 && p[1] <= 64 && Math.hypot(p[0] - cx, p[1] - cy) <= r;
};

/** Colour of the artwork at a point in 64-unit space, or null for transparent. `scale` shrinks the art about the centre. */
function shade(px: P, maskable: boolean): [number, number, number] | null {
  const bgOk = maskable ? true : inRoundRect(px, 12);
  if (!bgOk) return null;
  const s = maskable ? 0.82 : 1;
  const p: P = [(px[0] - 32) / s + 32, (px[1] - 32) / s + 32];
  let c = hex("#13100d");
  if (polyDist(p, OUTER, true) <= 1.5) c = hex("#4a3d2c");
  if (inPoly(p, INNER)) c = hex("#1c1712");
  if (Math.hypot(p[0] - 32, p[1] - 30) <= 7) c = hex("#d2742c");
  if (Math.hypot(p[0] - 34.5, p[1] - 27.5) <= 2.4) c = hex("#f0b070");
  if (polyDist(p, SMILE, false) <= 1.2) c = hex("#c9a24a");
  return c;
}

function render(size: number, maskable: boolean): Buffer {
  const SS = 4;
  const raw = Buffer.alloc((size * 4 + 1) * size);
  for (let y = 0; y < size; y++) {
    raw[y * (size * 4 + 1)] = 0;
    for (let x = 0; x < size; x++) {
      let r = 0, g = 0, b = 0, a = 0;
      for (let sy = 0; sy < SS; sy++) for (let sx = 0; sx < SS; sx++) {
        const c = shade([((x + (sx + 0.5) / SS) / size) * 64, ((y + (sy + 0.5) / SS) / size) * 64], maskable);
        if (c) { r += c[0]; g += c[1]; b += c[2]; a++; }
      }
      const o = y * (size * 4 + 1) + 1 + x * 4;
      const n = SS * SS;
      raw[o] = a ? Math.round(r / a) : 0; raw[o + 1] = a ? Math.round(g / a) : 0; raw[o + 2] = a ? Math.round(b / a) : 0; raw[o + 3] = Math.round((a / n) * 255);
    }
  }
  const crcTable = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
  const crc = (buf: Buffer): number => { let c = 0xffffffff; for (const byte of buf) c = crcTable[(c ^ byte) & 0xff]! ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  const chunk = (type: string, data: Buffer): Buffer => {
    const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
    const td = Buffer.concat([Buffer.from(type), data]);
    const c = Buffer.alloc(4); c.writeUInt32BE(crc(td));
    return Buffer.concat([len, td, c]);
  };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(size, 0); ihdr.writeUInt32BE(size, 4); ihdr[8] = 8; ihdr[9] = 6;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", ihdr), chunk("IDAT", deflateSync(raw, { level: 9 })), chunk("IEND", Buffer.alloc(0))]);
}

const jobs: [string, number, boolean][] = [
  ["icon-192.png", 192, false], ["icon-512.png", 512, false],
  ["icon-maskable-192.png", 192, true], ["icon-maskable-512.png", 512, true],
  ["apple-touch-icon.png", 180, true],
];
for (const [name, size, mask] of jobs) {
  const png = render(size, mask);
  writeFileSync(join(OUT, name), png);
  console.log(`${name} ${size}x${size}${mask ? " maskable" : ""} ${png.length} bytes`);
}
