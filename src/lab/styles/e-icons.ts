/** Style E icons: 24x24 inked illustrations — flat muted wash, auto bevel (light top-left / shade bottom-right), dark brown ink contour. */
import { Px, mix, rgb, hex, type Canvas } from "../kit.ts";
import type { IconId } from "../types.ts";
import { C, RAMP, inkOutline } from "./e-kit.ts";

function bevel(p: Px): void {
  const d = p.g.getImageData(0, 0, p.w, p.h); const s = d.data; const o = new Uint8ClampedArray(s);
  const A = (x: number, y: number): number => (x < 0 || y < 0 || x >= p.w || y >= p.h ? 0 : s[(y * p.w + x) * 4 + 3]!);
  for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) {
    if (!A(x, y)) continue; const i = (y * p.w + x) * 4; const lit = !A(x - 1, y) || !A(x, y - 1), dk = !A(x + 1, y) || !A(x, y + 1);
    if (lit === dk) continue; const [r, g, b] = [s[i]!, s[i + 1]!, s[i + 2]!]; const c = lit ? mix(hex(r, g, b), "#fff4d0", 0.32) : mix(hex(r, g, b), "#1a0e06", 0.38); const q = rgb(c); o[i] = q[0]; o[i + 1] = q[1]; o[i + 2] = q[2];
  }
  p.g.putImageData(new ImageData(o, p.w, p.h), 0, 0);
}
const th = (p: Px, x0: number, y0: number, x1: number, y1: number, col: string, w = 2): void => { for (let k = 0; k < w; k++) p.line(x0 + (k > 0 ? 1 : 0), y0, x1 + (k > 0 ? 1 : 0), y1, col); };
const hole = (p: Px, cx: number, cy: number, r: number): void => { for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) if (x * x + y * y <= r * r + 1) p.g.clearRect(cx + x, cy + y, 1, 1); };
const steel = "#9a9c92", steelD = "#6a6e68", brass = C.br2, wood = C.t2, woodD = C.t1;
const heart = (p: Px, cx: number, cy: number, s: number, col: string): void => { p.disc(cx - s * 0.5, cy - s * 0.3, s * 0.55, col); p.disc(cx + s * 0.5, cy - s * 0.3, s * 0.55, col); for (let y = 0; y < s * 1.3; y++) p.hline(Math.round(cx - s + y * 0.78), Math.round(cy + y - s * 0.2), Math.max(1, Math.round(s * 2 - y * 1.56)), col); };

const D: Record<IconId, (p: Px) => void> = {
  sword: (p) => { th(p, 6, 17, 18, 5, steel, 2); th(p, 7, 18, 19, 6, steelD, 1); th(p, 17, 5, 19, 3, "#e0e0d6", 1); p.rect(4, 15, 6, 2, brass); th(p, 4, 20, 8, 16, wood, 2); p.disc(4, 20, 1, brass); p.line(6, 15, 9, 18, brass); },
  shield: (p) => { for (let y = 3; y < 22; y++) { const w = y < 14 ? 14 : Math.max(2, 14 - (y - 13) * 1.6); p.hline(Math.round(12 - w / 2), y, Math.round(w), y % 7 === 3 ? woodD : wood); } p.vline(12, 4, 17, steel); p.hline(6, 11, 12, steel); p.disc(12, 11, 2, brass); p.set(12, 11, C.br0); p.rect(6, 4, 12, 2, steelD); p.set(7, 8, C.r2); p.set(17, 8, C.r2); },
  bow: (p) => { for (let k = -9; k <= 9; k++) { const x = Math.round(16 - Math.cos((k / 9) * 1.3) * 7); p.set(x, 12 + k, wood); p.set(x + 1, 12 + k, woodD); } p.line(16, 3, 16, 21, "#d8d0b8"); th(p, 5, 12, 21, 12, "#b89a6a", 1); p.rect(2, 11, 3, 3, steel); p.set(20, 11, C.b2); p.set(20, 13, C.b2); },
  staff: (p) => { th(p, 5, 21, 17, 7, wood, 2); p.set(8, 17, woodD); p.set(12, 13, woodD); p.rect(15, 3, 6, 5, woodD); p.set(18, 2, wood); p.disc(18, 5, 2, C.o2); p.set(17, 4, C.o3); p.set(19, 6, C.f0); p.set(14, 8, C.t3); },
  helm: (p) => { p.disc(12, 11, 8, steel); p.rect(4, 11, 17, 9, steel); p.rect(4, 17, 17, 4, steelD); p.rect(11, 12, 3, 8, "#b8baae"); p.hline(5, 15, 6, "#2a2420"); p.hline(14, 15, 6, "#2a2420"); p.hline(5, 14, 6, "#14100c"); p.hline(14, 14, 6, "#14100c"); p.set(7, 8, "#c8c9bf"); p.set(8, 7, "#e0e0d6"); p.hline(4, 12, 17, brass); p.set(12, 5, brass); },
  plate: (p) => { p.rect(6, 5, 12, 16, "#6e4a30"); p.rect(2, 4, 6, 6, steel); p.rect(16, 4, 6, 6, steel); p.rect(9, 3, 6, 3, "#c8a884"); for (let y = 8; y < 20; y += 3) for (let x = 8 + (y % 2); x < 17; x += 3) p.set(x, y, brass); p.hline(6, 19, 12, steelD); p.vline(12, 6, 13, "#3a2418"); },
  leather: (p) => { p.rect(6, 5, 12, 16, "#7a5233"); p.rect(2, 5, 5, 9, "#7a5233"); p.rect(17, 5, 5, 9, "#7a5233"); p.rect(9, 3, 6, 3, "#c8a884"); for (let y = 7; y < 13; y += 2) { p.set(11, y, "#d8c8a0"); p.set(13, y, "#d8c8a0"); } p.hline(6, 17, 12, "#3a2418"); p.set(12, 17, brass); },
  boots: (p) => { p.rect(7, 3, 7, 13, "#6b4a2e"); p.rect(7, 14, 14, 6, "#6b4a2e"); p.rect(7, 3, 7, 3, "#8a6340"); p.hline(6, 20, 16, "#2e1d12"); p.rect(19, 15, 2, 5, "#3a2418"); p.set(9, 9, brass); p.set(9, 12, brass); p.hline(7, 6, 7, "#4c3220"); },
  ring: (p) => { p.disc(12, 14, 7, brass); hole(p, 12, 14, 4); p.rect(10, 5, 4, 5, C.r2); p.rect(10, 4, 4, 1, C.rust2); p.set(11, 6, "#d08a58"); p.vline(7, 12, 5, C.br1); },
  potion: (p) => { p.disc(12, 15, 7, "#9aa89a"); p.disc(12, 15, 5, C.r2); p.rect(10, 5, 4, 6, "#9aa89a"); p.rect(10, 11, 4, 2, C.r2); p.rect(9, 3, 6, 3, C.t3); p.rect(10, 2, 4, 1, C.t2); p.set(9, 14, C.rust2); p.set(9, 13, "#d08a58"); p.hline(8, 11, 8, "#b8c0b0"); },
  fish: (p) => { p.ellipse(11, 12, 8, 4, "#6a8a8a"); p.rect(10, 8, 4, 2, "#587a76"); p.line(18, 12, 22, 8, "#587a76"); p.line(18, 12, 22, 16, "#587a76"); p.vline(21, 9, 7, "#587a76"); p.ellipse(10, 14, 6, 1, "#b8c8c0"); p.set(6, 11, C.ink); p.line(7, 14, 7, 10, "#3a5656"); p.rect(10, 15, 3, 2, "#587a76"); },
  bread: (p) => { p.ellipse(12, 14, 9, 6, "#b8863a"); p.ellipse(12, 12, 8, 4, "#d4a24a"); for (const x of [8, 12, 16]) p.line(x - 1, 9, x + 1, 13, "#8a5e22"); p.hline(5, 18, 14, "#8a5e22"); p.set(9, 11, "#ecd08a"); },
  ore: (p) => { p.ellipse(12, 14, 9, 7, "#767a73"); p.rect(4, 14, 16, 6, "#767a73"); p.line(6, 12, 12, 16, C.rust); p.line(12, 16, 17, 10, C.rust2); p.line(12, 16, 14, 20, C.rust); p.set(8, 13, "#d08a58"); p.set(16, 11, "#d08a58"); p.ellipse(9, 11, 3, 2, "#9a9c8e"); },
  bar: (p) => { p.rect(3, 15, 18, 5, "#8a8e86"); p.rect(5, 8, 15, 4, "#b4b6aa"); p.hline(5, 8, 15, "#e0e0d6"); p.hline(3, 19, 18, "#555a57"); p.vline(10, 9, 3, "#8a8e86"); },
  log: (p) => { p.rect(3, 8, 18, 10, wood); p.hline(3, 9, 18, C.t3); p.ellipse(18, 13, 4, 5, C.o2); p.ellipse(18, 13, 2, 3, C.o1); p.set(18, 13, C.o3); p.rect(4, 17, 14, 1, C.t1); p.hline(6, 12, 6, C.t1); p.line(8, 8, 10, 5, wood); },
  coin: (p) => { p.disc(12, 12, 8, brass); p.disc(12, 12, 6, C.br1); p.vline(12, 8, 8, C.br0); p.hline(10, 10, 5, C.br0); p.hline(10, 14, 5, C.br0); p.set(9, 9, "#e0d08a"); p.set(10, 8, "#e0d08a"); },
  scroll: (p) => { p.rect(5, 6, 14, 13, C.b2); p.ellipse(5, 12, 2, 7, C.b3); p.ellipse(19, 12, 2, 7, C.b1); p.hline(7, 9, 9, C.inkL); p.hline(7, 12, 10, C.inkL); p.hline(7, 15, 6, C.inkL); p.disc(16, 17, 3, C.r2); p.set(15, 16, C.rust2); p.line(14, 19, 13, 22, C.r1); p.line(17, 19, 18, 22, C.r1); },
  gem: (p) => { for (let y = 5; y < 20; y++) { const w = y < 9 ? 8 + (y - 5) * 2 : Math.max(2, 16 - (y - 9) * 1.5); p.hline(Math.round(12 - w / 2), y, Math.round(w), y < 9 ? C.rust2 : C.r2); } p.hline(7, 9, 10, C.r1); p.line(8, 9, 12, 19, C.r1); p.line(16, 9, 12, 19, C.r1); p.set(9, 7, "#e8a87a"); p.set(10, 6, "#e8a87a"); },
  pickaxe: (p) => { th(p, 6, 21, 17, 8, wood, 2); for (let k = -8; k <= 8; k++) { const bend = Math.round(k * k * 0.06); p.set(15 + Math.round(k * 0.75) - bend, 7 - Math.round(k * 0.75) - bend + 1, Math.abs(k) > 5 ? "#c8c9bf" : steel); p.set(16 + Math.round(k * 0.75) - bend, 7 - Math.round(k * 0.75) - bend + 1, steelD); } },
  hatchet: (p) => { th(p, 6, 21, 15, 6, wood, 2); p.rect(12, 4, 8, 8, steel); p.rect(18, 3, 4, 10, "#c8c9bf"); p.rect(12, 9, 8, 2, steelD); p.set(13, 5, "#e0e0d6"); p.rect(11, 6, 3, 4, steelD); },
  rod: (p) => { th(p, 3, 21, 19, 4, wood, 2); p.line(19, 4, 21, 12, "#d8d0b8"); p.line(21, 12, 21, 17, "#d8d0b8"); p.set(20, 18, steel); p.set(20, 19, steel); p.set(21, 19, steel); p.rect(6, 17, 4, 3, steelD); p.disc(8, 18, 1, brass); },
  key: (p) => { p.disc(7, 8, 5, brass); hole(p, 7, 8, 2); th(p, 10, 11, 20, 21, brass, 2); p.rect(16, 17, 3, 2, brass); p.rect(18, 19, 3, 2, brass); },
  herb: (p) => { th(p, 12, 21, 12, 5, C.m2, 1); for (const [x, y, dx] of [[12, 8, -1], [12, 11, 1], [12, 14, -1], [12, 17, 1]] as const) { p.ellipse(x + dx * 4, y, 4, 2, C.m3); p.ellipse(x + dx * 4, y + 1, 3, 1, C.m2); p.hline(x + dx * 2, y, 2, C.m1); } p.ellipse(12, 4, 2, 3, C.m3); p.set(12, 3, C.m4); },
  arrow: (p) => { th(p, 4, 20, 19, 5, "#b89a6a", 1); p.line(5, 20, 20, 5, wood); p.rect(18, 3, 4, 3, "#c8c9bf"); p.set(21, 2, "#e0e0d6"); p.rect(3, 17, 5, 5, C.b2); p.line(3, 19, 7, 23, C.b3); p.line(4, 17, 8, 21, C.b1); },
  hammer: (p) => { th(p, 6, 21, 16, 9, wood, 2); p.rect(10, 3, 12, 7, steel); p.rect(10, 3, 12, 2, "#c8c9bf"); p.rect(10, 8, 12, 2, steelD); p.vline(10, 4, 5, steelD); },
  s_mining: (p) => { p.ellipse(13, 18, 8, 5, "#767a73"); p.line(8, 17, 12, 19, C.rust); p.line(14, 17, 17, 20, C.rust2); th(p, 5, 14, 17, 5, wood, 2); p.rect(12, 3, 8, 3, steel); p.rect(18, 3, 3, 8, steel); p.set(14, 3, "#e0e0d6"); },
  s_smithing: (p) => { p.rect(5, 12, 16, 4, steelD); p.rect(3, 9, 18, 4, steel); p.rect(18, 10, 4, 2, steel); p.rect(8, 16, 8, 6, steelD); p.hline(4, 9, 16, "#c8c9bf"); th(p, 6, 8, 11, 2, wood, 2); p.rect(9, 2, 7, 4, steel); p.set(19, 6, C.f2); p.set(20, 7, C.f1); p.set(17, 5, C.f3); },
  s_woodcutting: (p) => { p.rect(3, 15, 18, 6, wood); p.ellipse(19, 18, 3, 3, C.o2); p.hline(3, 15, 18, C.t3); th(p, 5, 14, 15, 3, wood, 2); p.rect(12, 2, 7, 6, steel); p.rect(17, 2, 3, 8, "#c8c9bf"); p.set(13, 3, "#e0e0d6"); p.set(20, 12, C.o3); },
  s_fishing: (p) => { for (let y = 4; y < 14; y++) p.set(12 + Math.round(Math.sin(y * 0.6) * 1), y, "#d8d0b8"); p.line(12, 13, 12, 17, "#d8d0b8"); for (let a = 0; a < 12; a++) { const t = a / 11 * 3.14; p.set(Math.round(12 + Math.sin(t) * 5), Math.round(17 + Math.cos(t) * 4 + 1), steel); } p.set(12, 21, steel); p.ellipse(16, 8, 5, 2, "#6a8a8a"); p.line(20, 8, 23, 5, "#587a76"); p.line(20, 8, 23, 11, "#587a76"); p.set(14, 7, C.ink); },
  s_cooking: (p) => { p.ellipse(12, 12, 8, 6, "#3a3d3b"); p.rect(4, 12, 16, 5, "#3a3d3b"); p.rect(2, 11, 3, 2, "#555a57"); p.rect(19, 11, 3, 2, "#555a57"); p.ellipse(12, 9, 7, 2, C.o1); p.set(9, 9, C.o3); for (const x of [6, 12, 17]) { p.line(x, 22, x - 1, 19, C.f1); p.set(x, 20, C.f2); } p.hline(5, 17, 14, "#555a57"); },
  s_attack: (p) => { th(p, 4, 19, 19, 4, steel, 2); th(p, 19, 19, 4, 4, steel, 2); p.rect(3, 17, 5, 2, brass); p.rect(16, 17, 5, 2, brass); th(p, 3, 21, 7, 17, wood, 2); th(p, 20, 21, 16, 17, wood, 2); p.set(3, 3, "#e0e0d6"); p.set(20, 3, "#e0e0d6"); },
  s_strength: (p) => { p.rect(6, 8, 12, 12, "#c69272"); p.rect(7, 4, 3, 5, "#c69272"); p.rect(11, 3, 3, 6, "#c69272"); p.rect(15, 4, 3, 5, "#c69272"); p.rect(4, 11, 4, 5, "#c69272"); for (const x of [10, 14]) p.vline(x, 4, 5, "#8e5e44"); p.hline(7, 12, 11, "#8e5e44"); p.rect(6, 19, 12, 3, C.r2); p.hline(6, 19, 12, C.rust2); },
  s_defence: (p) => { for (let y = 3; y < 22; y++) { const w = y < 13 ? 14 : Math.max(2, 14 - (y - 12) * 1.6); p.hline(Math.round(12 - w / 2), y, Math.round(w), "#8a8e86"); } p.vline(12, 4, 16, C.r2); p.hline(6, 10, 12, C.r2); p.rect(6, 4, 12, 2, steelD); p.set(12, 10, brass); },
  s_magic: (p) => { const pts: [number, number][] = [[12, 2], [14, 9], [22, 12], [14, 15], [12, 22], [10, 15], [2, 12], [10, 9]]; for (let y = 2; y < 23; y++) for (let x = 2; x < 23; x++) { const dx = Math.abs(x - 12), dy = Math.abs(y - 12); if (dx / 10 + dy / 10 < 1 && (dx < 2.5 || dy < 2.5 || dx + dy < 7)) p.set(x, y, dx < 2 && dy < 2 ? C.b3 : C.l2); } void pts; p.hline(4, 12, 16, C.l1); p.vline(12, 4, 16, C.l1); p.disc(12, 12, 2, C.b3); },
  s_ranged: (p) => { p.disc(12, 12, 9, C.b2); p.disc(12, 12, 7, C.r2); p.disc(12, 12, 5, C.b2); p.disc(12, 12, 3, C.r2); p.disc(12, 12, 1, C.o2); th(p, 3, 21, 12, 12, wood, 1); p.rect(2, 19, 5, 4, C.b3); },
  s_hitpoints: (p) => heart(p, 12, 10, 6.5, C.r2),
  s_crafting: (p) => { th(p, 5, 20, 15, 6, wood, 2); p.rect(12, 2, 6, 5, steel); p.rect(13, 7, 3, 3, steelD); th(p, 19, 21, 11, 12, steel, 2); p.rect(18, 19, 4, 3, wood); p.disc(8, 9, 3, C.b1); p.set(8, 9, C.ink); },
  ui_close: (p) => { th(p, 5, 5, 19, 19, "#3a281c", 3); th(p, 19, 5, 5, 19, "#3a281c", 3); p.set(5, 4, "#3a281c"); p.set(20, 4, "#3a281c"); },
  ui_gear: (p) => { p.disc(12, 12, 8, "#8a8e86"); for (let a = 0; a < 8; a++) { const t = (a / 8) * 6.283; p.rect(Math.round(12 + Math.cos(t) * 9) - 2, Math.round(12 + Math.sin(t) * 9) - 2, 4, 4, "#8a8e86"); } hole(p, 12, 12, 3); },
  ui_pack: (p) => { p.rect(5, 9, 14, 12, "#7a5233"); p.rect(5, 6, 14, 6, "#8a6340"); p.rect(10, 11, 4, 4, brass); p.hline(5, 12, 14, "#3a2418"); p.line(7, 6, 9, 2, "#4c3220"); p.line(17, 6, 15, 2, "#4c3220"); p.hline(9, 2, 7, "#4c3220"); p.hline(5, 20, 14, "#3a2418"); },
  ui_quest: (p) => { p.rect(3, 5, 9, 15, C.b2); p.rect(12, 5, 9, 15, C.b3); p.vline(12, 5, 15, C.t1); for (let y = 8; y < 18; y += 3) { p.hline(5, y, 6, C.inkL); p.hline(14, y, 6, C.inkL); } p.set(5, 7, C.r2); p.rect(3, 19, 18, 2, C.t2); },
  ui_skills: (p) => { p.rect(3, 17, 18, 4, "#8a8e86"); p.rect(6, 13, 12, 4, "#767a73"); p.rect(9, 9, 6, 4, "#9a9c8e"); p.set(12, 3, brass); for (let y = 3; y < 9; y++) p.hline(12 - Math.min(y - 3, 5 - (y - 3) / 1) , y, 1 + Math.min(y - 3, 5) * 2 - (y > 6 ? (y - 6) * 2 : 0), C.br2); },
  ui_chat: (p) => { p.rect(3, 4, 18, 12, C.b2); p.rect(5, 16, 5, 4, C.b2); p.hline(6, 8, 12, C.inkM); p.hline(6, 11, 9, C.inkM); p.set(5, 7, C.r2); p.hline(3, 15, 18, C.b0); },
  ui_heart: (p) => heart(p, 12, 10, 6.5, C.r2),
  ui_mana: (p) => { for (let y = 3; y < 21; y++) { const t = (y - 3) / 18; const w = t < 0.55 ? Math.round(t * 2 * 10) : Math.round(Math.sqrt(Math.max(0, 1 - ((t - 0.55) / 0.45) ** 2)) * 9) + 1; p.hline(12 - (w >> 1), y, Math.max(1, w), C.l1); } p.rect(8, 14, 2, 4, C.l2); p.set(9, 13, "#a8c0e0"); p.set(9, 12, "#a8c0e0"); p.ellipse(12, 16, 6, 4, C.l1); p.set(9, 14, "#a8c0e0"); },
  ui_lock: (p) => { p.rect(5, 10, 14, 11, brass); p.rect(5, 10, 14, 2, "#e0d08a"); for (let a = 0; a < 20; a++) { const t = (a / 19) * 3.14; p.set(Math.round(12 - Math.cos(t) * 5), Math.round(10 - Math.sin(t) * 6), steel); p.set(Math.round(12 - Math.cos(t) * 5) + (a % 2 ? 0 : 1), Math.round(10 - Math.sin(t) * 6), steelD); } p.set(12, 15, C.ink); p.vline(12, 16, 3, C.ink); },
};
void RAMP;
export function paintIcon(id: IconId): Canvas {
  const p = new Px(24, 24); D[id](p); bevel(p); inkOutline(p, { top: C.inkM, side: C.ink, bot: C.ink }); return p.c;
}
