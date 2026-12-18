/** Style D icons: 16x16, ramp-shaded, lit top-left, selective outline + tiny drop shadow so the whole set reads as one family. */
import type { IconId } from "../types.ts";
import type { Canvas } from "../kit.ts";
import { Buf, ball, capsule, poly, lamb, lt, pick, C, mixC, SHADOW, CREAM, type RL } from "./d-kit.ts";
import { R, CLOTH, LINEN } from "./d-pal.ts";

const S = R.steel, W = R.wood, B = R.brass, L = R.leather;
function finish(b: Buf): Canvas {
  const s = b.d.slice(); const A = (x: number, y: number): boolean => x >= 0 && y >= 0 && x < b.w && y < b.h && (s[y * b.w + x]! >>> 24) > 200;
  for (let y = 0; y < b.h; y++) for (let x = 0; x < b.w; x++) { if (A(x, y)) continue; if (A(x - 1, y - 1) || A(x, y - 1) || A(x - 1, y)) b.blend(x, y, SHADOW, 0.42); }
  for (let y = 0; y < b.h; y++) for (let x = 0; x < b.w; x++) { if (!A(x, y)) continue; const c = s[y * b.w + x]!; const ob = !A(x, y + 1), or = !A(x + 1, y), ot = !A(x, y - 1), ol = !A(x - 1, y); if (ob || or) b.d[y * b.w + x] = ((c & 0xff000000) | (mixC(c, C("#1a1030"), 0.55) & 0xffffff)) >>> 0; else if (ot || ol) b.d[y * b.w + x] = ((c & 0xff000000) | (mixC(c, CREAM, 0.2) & 0xffffff)) >>> 0; }
  return b.toCanvas();
}
const line = (b: Buf, x0: number, y0: number, x1: number, y1: number, Rm: RL, r = 1.1, r1?: number): void => capsule(b, x0, y0, x1, y1, r, Rm, { r1: r1 ?? r, edge: false });
const diamond = (b: Buf, cx: number, cy: number, rx: number, ry: number, Rm: RL): void => { poly(b, [[cx, cy - ry], [cx + rx, cy - ry * 0.25], [cx, cy + ry], [cx - rx, cy - ry * 0.25]], (x, y) => { const nx = (x + 0.5 - cx) / rx, ny = (y + 0.5 - cy) / ry; let t = 2 + (nx < -0.1 ? 1.2 : -0.9) + (ny < -0.3 ? 0.9 : -0.2); if (Math.abs(nx) < 0.12) t += 0.8; return pick(Rm, t, x, y, 0.2); }); b.set(cx - 1, cy - 2, C("#ffffff")); };

function item(id: IconId, b: Buf): void {
  switch (id) {
    case "sword": line(b, 4, 11, 12, 3, S, 1.4, 0.6); line(b, 3.6, 10.6, 11.6, 2.6, [S[3]!, S[4]!, S[4]!, S[4]!, S[4]!], 0.4); line(b, 3.5, 9.5, 6.5, 12.5, B, 0.8); b.set(6, 9, B[4]!); b.set(3, 12, B[2]!); line(b, 2.6, 12.4, 4.2, 10.8, L, 0.9); ball(b, 2, 13.5, 1.3, 1.3, B, { rim: false }); break;
    case "shield": ball(b, 8, 8.4, 6, 6.6, W, { bias: 0.2 }); for (let a = 0; a < 6.3; a += 0.1) b.set(8 + Math.cos(a) * 5.6, 8.4 + Math.sin(a) * 6.2, a > 2.4 && a < 5 ? S[4]! : S[2]!); b.vline(8, 3, 11, W[1]!); b.hline(3, 8, 11, W[1]!); ball(b, 8, 8, 2.2, 2.2, S, { rim: false }); b.set(7, 7, S[4]!); b.set(8, 12, CLOTH[5]![3]!); break;
    case "bow": for (let i = 0; i <= 26; i++) { const t = i / 26; const x = 11 - Math.sin(t * Math.PI) * 5.5; const y = 1.5 + t * 13; b.set(x, y, t < 0.5 ? W[4]! : W[3]!); b.set(x + 1, y, W[1]!); } b.line(11, 1.5, 11, 14.5, LINEN[3]!); b.set(7, 8, L[2]!); b.set(7, 9, L[1]!); b.set(6, 8, W[4]!); line(b, 4, 11, 12, 6, W, 0.5); b.set(12, 6, S[4]!); b.set(13, 5, S[3]!); break;
    case "staff": line(b, 3, 14, 11, 6, W, 1.0); b.set(3, 13, W[4]!); ball(b, 12, 4.2, 3, 3, [C("#3a1c50"), C("#7a44b0"), C("#b888e8"), C("#e8d0ff"), C("#ffffff")], { bias: 0.6 }); b.set(11, 3, C("#ffffff")); for (const [x, y] of [[8, 5], [13, 8], [9, 2]]) b.set(x!, y!, C("#c8a0f0")); b.set(9, 8, B[3]!); b.set(10, 7, B[2]!); break;
    case "helm": ball(b, 8, 8, 6, 5.6, S, { clipBottom: 11 }); b.hline(3, 11, 11, S[1]!); b.hline(2, 12, 12, S[3]!); b.hline(3, 13, 11, S[0]!); b.rect(6, 8, 5, 2, C("#14101e")); b.vline(8, 5, 8, S[3]!); b.set(8, 2, B[4]!); b.vline(8, 3, 2, R.fire[2]!); b.set(5, 4, S[4]!); b.set(4, 5, S[4]!); break;
    case "plate": ball(b, 8, 9, 5.2, 5.6, S, {}); ball(b, 3.2, 5, 2.6, 2.4, S, {}); ball(b, 12.8, 5, 2.6, 2.4, S, {}); b.rect(6, 3, 4, 2, C("#14101e")); b.vline(8, 6, 7, S[0]!); b.hline(4, 11, 9, L[2]!); b.set(8, 11, B[4]!); b.hline(5, 13, 7, S[1]!); b.set(5, 7, S[4]!); b.set(6, 8, S[4]!); b.hline(6, 9, 4, S[3]!); break;
    case "leather": ball(b, 8, 9, 5.6, 5.8, L, {}); ball(b, 3, 5.5, 2.2, 2.2, LINEN, { rim: false }); ball(b, 13, 5.5, 2.2, 2.2, LINEN, { rim: false }); b.rect(6, 3, 4, 2, C("#2a1a22")); for (let i = 0; i < 4; i++) { b.set(7, 5 + i * 2, L[4]!); b.set(9, 5 + i * 2, L[4]!); b.line(7, 5 + i * 2, 9, 6 + i * 2, L[0]!); } b.hline(4, 12, 8, L[0]!); b.set(5, 8, L[4]!); break;
    case "boots": for (const [ox, oy] of [[0, 0], [7, 1]] as [number, number][]) { capsule(b, 3.2 + ox, 3 + oy, 3.2 + ox, 9 + oy, 2.2, L, { edge: true }); capsule(b, 3.2 + ox, 10 + oy, 6.2 + ox, 11 + oy, 1.9, L, { r1: 1.7, edge: true }); b.hline(1 + ox, 3 + oy, 5, L[4]!); b.hline(2 + ox, 13 + oy, 5, L[0]!); b.set(2 + ox, 6 + oy, B[3]!); } break;
    case "ring": for (let a = 0; a < 6.3; a += 0.1) { const x = 8 + Math.cos(a) * 4.4, y = 10 + Math.sin(a) * 4.2; b.set(x, y, a > 2.8 && a < 4.9 ? B[4]! : a < 1.5 || a > 5.9 ? B[1]! : B[3]!); b.set(x + Math.cos(a) * -0.9, y + Math.sin(a) * -0.9, B[2]!); } diamond(b, 8, 4.5, 2.6, 3, [C("#4a1020"), C("#9a2038"), C("#d84a58"), C("#ff9aa0"), C("#ffe0e0")]); break;
    case "potion": ball(b, 8, 10, 5, 4.8, [C("#4a1630"), C("#a8283c"), C("#e0586a"), C("#ff98a0"), C("#ffd8d8")], { bias: 0.3 }); b.rect(6, 4, 4, 3, S[3]!); b.vline(6, 4, 3, S[4]!); b.vline(9, 4, 3, S[1]!); b.rect(6, 2, 4, 2, W[3]!); b.set(6, 2, W[4]!); b.set(9, 3, W[1]!); b.set(5, 8, C("#ffffff")); b.set(5, 9, C("#fff0f0")); b.hline(5, 7, 6, S[2]!); break;
    case "fish": ball(b, 7.5, 8, 5.6, 3.4, [C("#1a2848"), C("#2e5a8a"), C("#5a98b8"), C("#a0d0d0"), C("#e8f4e0")], {}); poly(b, [[12, 8], [15.5, 4.5], [15.5, 11.5]], (x, y) => ((x + y) % 2 ? C("#5a98b8") : C("#2e5a8a"))); b.set(4, 7, C("#101018")); b.set(3, 7, C("#f4ecd0")); b.hline(5, 10, 6, C("#e8f4e0")); b.set(8, 5, C("#2e5a8a")); b.set(9, 4, C("#2e5a8a")); b.line(7, 7, 10, 8, C("#1a2848")); break;
    case "bread": ball(b, 8, 9, 6.6, 4.4, R.thatch, { bias: 0.4 }); for (let i = 0; i < 3; i++) { b.line(4 + i * 3, 6, 6 + i * 3, 9, R.thatch[1]!); b.set(5 + i * 3, 7, R.thatch[4]!); } b.hline(4, 12, 9, R.thatch[0]!); break;
    case "ore": ball(b, 8, 9, 6, 5, R.stone, { rough: 0.1, seed: 3 }); ball(b, 12, 11, 2.6, 2.4, R.stone, { rough: 0.1, seed: 4 }); b.line(4, 8, 7, 12, R.ember[3]!); b.line(5, 7, 8, 11, R.ember[2]!); b.line(9, 6, 12, 9, R.ember[3]!); b.set(10, 5, C("#fff4d0")); b.set(5, 8, C("#fff4d0")); break;
    case "bar": poly(b, [[2, 7], [11, 5], [14, 7], [5, 9]], (x, y) => pick(S, 3.2 + (x < 6 ? 0.6 : -0.3), x, y, 0.3)); poly(b, [[2, 7], [5, 9], [5, 13], [2, 11]], (x, y) => pick(S, 1.8, x, y, 0.3)); poly(b, [[5, 9], [14, 7], [14, 11], [5, 13]], (x, y) => pick(S, 1.2 + (y < 10 ? 0.5 : 0), x, y, 0.3)); b.line(2, 7, 11, 5, S[4]!); b.line(5, 9, 5, 13, S[0]!); b.set(7, 7, C("#ffffff")); break;
    case "log": capsule(b, 5, 9, 13, 9, 4.2, R.bark, { edge: true }); ball(b, 4.5, 9, 3.4, 4.2, [W[1]!, W[2]!, W[3]!, W[4]!, C("#d8a860")], { hard: true, rim: false }); for (const r of [2.6, 1.2]) for (let a = 0; a < 6.3; a += 0.3) b.set(4.5 + Math.cos(a) * r * 0.8, 9 + Math.sin(a) * r, W[1]!); for (let i = 0; i < 4; i++) b.set(8 + i * 1.4, 5.5, R.moss[2]!); break;
    case "coin": ball(b, 8, 8, 6, 6, B, { bias: 0.4 }); for (let a = 0; a < 6.3; a += 0.12) b.set(8 + Math.cos(a) * 4.2, 8 + Math.sin(a) * 4.2, B[1]!); ball(b, 8, 8, 3.6, 3.6, B, { bias: 0.9, rim: false }); b.vline(8, 6, 5, B[1]!); b.hline(6, 8, 5, B[1]!); b.set(7, 7, B[4]!); b.set(5, 5, B[4]!); break;
    case "scroll": capsule(b, 3, 8, 13, 8, 2.6, R.plaster, { r1: 2.6 }); b.rect(2, 5, 2, 7, LINEN[2]!); ball(b, 3, 8, 1.6, 3.6, R.plaster, { rim: true }); ball(b, 13, 8, 1.6, 3.6, R.plaster, { rim: true }); for (let i = 0; i < 3; i++) b.hline(5, 6 + i * 2, 6 - (i === 2 ? 2 : 0), R.plaster[0]!); ball(b, 10, 11, 2, 2, [C("#3a1020"), C("#8a2030"), C("#c0384a"), C("#e8707a"), C("#ffb0b0")], { rim: false }); break;
    case "gem": diamond(b, 8, 8.5, 6, 6.5, [C("#3a1030"), C("#982050"), C("#d8486a"), C("#ff90a0"), C("#fff0f0")]); b.line(3, 6, 13, 6, C("#ff90a0")); b.set(5, 5, C("#ffffff")); b.set(6, 5, C("#fff0f0")); b.line(8, 6, 8, 13, C("#982050")); break;
    case "pickaxe": line(b, 3, 14, 11, 5, W, 0.9); capsule(b, 5, 2.5, 14, 8, 1.3, S, { r1: 0.5 }); b.set(5, 2, S[4]!); b.set(7, 3, S[4]!); b.set(11, 4, S[3]!); b.set(10, 6, S[0]!); break;
    case "hatchet": line(b, 3, 14, 11, 4, W, 0.9); poly(b, [[8, 2], [14, 3], [13, 9], [10, 7]], (x, y) => pick(S, 2.4 + (x < 10 ? 1.2 : -0.6) + (y < 4 ? 0.8 : 0), x, y, 0.3)); b.line(13, 3, 13, 9, S[4]!); b.set(9, 4, S[4]!); b.line(10, 7, 13, 9, S[0]!); break;
    case "hammer": line(b, 3, 14, 10, 7, W, 0.9); poly(b, [[6, 2], [14, 5], [12, 9], [4, 6]], (x, y) => pick(S, 2.2 + (y < 5 ? 1 : -0.6) + (x < 8 ? 0.4 : 0), x, y, 0.3)); b.line(6, 2, 14, 5, S[4]!); b.line(4, 6, 12, 9, S[0]!); b.set(10, 4, C("#ffffff")); break;
    case "rod": line(b, 2, 14, 13, 3, W, 0.7, 0.4); b.set(2, 14, L[3]!); b.line(13, 3, 14, 11, LINEN[3]!); b.set(14, 12, S[4]!); b.set(13, 12, S[3]!); b.set(14, 13, S[3]!); b.rect(5, 10, 2, 2, B[3]!); b.set(4, 11, B[1]!); break;
    case "key": ball(b, 5, 5, 3.4, 3.4, B, {}); ball(b, 5, 5, 1.4, 1.4, [C("#00000000"), 0, 0, 0, 0].map(() => 0), {}); b.set(4, 4, 0); b.set(5, 4, 0); b.set(4, 5, 0); b.set(5, 5, 0); line(b, 7, 7, 13, 13, B, 1.0); b.line(11, 13, 13, 11, B[2]!); b.set(10, 12, B[1]!); b.set(12, 14, B[1]!); b.set(3, 3, B[4]!); break;
    case "herb": line(b, 8, 14, 8, 6, R.moss, 0.7); for (const [x, y, dx] of [[8, 9, -1], [8, 7, 1], [8, 11, 1]] as [number, number, number][]) { ball(b, x + dx * 3.2, y - 1, 3, 1.8, R.leaf, { rim: true }); b.line(x, y, x + dx * 4, y - 1, R.leaf[0]!); } ball(b, 8, 4, 1.8, 2.6, R.moss, {}); b.set(7, 3, R.moss[4]!); b.set(10, 10, C("#f0d060")); break;
    case "arrow": line(b, 3, 13, 12, 4, W, 0.6); poly(b, [[12, 2], [14.5, 1.5], [13.5, 4.5], [11, 4]], () => S[3]!); b.set(13, 2, S[4]!); for (const [x, y] of [[3, 12], [4, 13], [2, 11], [3, 10], [5, 14]] as [number, number][]) b.set(x, y, [LINEN[3]!, LINEN[2]!, CLOTH[5]![2]!][(x + y) % 3]!); break;
    default: break;
  }
}
const cream = C("#f6ecd0"), creamD = C("#c8b894"), ink = C("#2a1a22");
const GL: Record<string, string[]> = {
  s_mining: ["  ...... ", " .######.", "     ##  ", "    ##   ", "   ##    ", "  ##     ", " ##      "],
  s_smithing: ["########.", " ######  ", "  ####   ", "  ####   ", " ######  ", "#########"],
  s_woodcutting: ["   ##    ", "  ####   ", " ######  ", "########.", "  ####   ", "   ##    ", "   ##    "],
  s_fishing: ["  ####   ", " ######.#", "########.", " ######.#", "  ####   "],
  s_cooking: ["   #     ", "  ##  #  ", "  ### ## ", " ####### ", "#########", " ####### "],
  s_attack: ["      ###", "     ### ", "    ###  ", " # ###   ", "  ###    ", "  ###    ", " # #     "],
  s_strength: [" ## ## ", "#######", "#######", "#######", " ##### ", "  ###  "],
  s_defence: ["#######", "#######", "#######", " ##### ", " ##### ", "  ###  ", "   #   "],
  s_magic: ["   #   ", "   #   ", "#######", " ##### ", "  ###  ", " ## ## ", " #   # "],
  s_ranged: ["  ###   ", " #   #  ", "#    ####", "#    ####", " #   #  ", "  ###   "],
  s_hitpoints: [" ##  ## ", "########", "########", " ###### ", "  ####  ", "   ##   "],
  s_crafting: ["  # #  ", " ##### ", "#######", "### ###", "#######", " ##### ", "  # #  "],
};
const SK_COL: Record<string, RL> = { s_mining: R.stone, s_smithing: R.steel, s_woodcutting: R.leaf, s_fishing: R.water, s_cooking: R.fire, s_attack: R.roof, s_strength: R.roof, s_defence: R.steel, s_magic: CLOTH[4]!, s_ranged: R.moss, s_hitpoints: R.roof, s_crafting: R.leather };
function skill(id: IconId, b: Buf): void {
  const Rm = SK_COL[id]!; ball(b, 8, 8, 7.2, 7.2, B, { bias: 0.2 }); ball(b, 8, 8, 5.6, 5.6, [Rm[0]!, Rm[0]!, Rm[1]!, Rm[2]!, Rm[2]!], { hard: false, bias: 0.6, rim: false });
  const g = GL[id]!; const w = Math.max(...g.map((r) => r.length)); const ox = Math.round(8 - w / 2), oy = Math.round(8 - g.length / 2);
  g.forEach((r, y) => [...r].forEach((ch, x) => { if (ch === "#") { b.set(ox + x + 1, oy + y + 1, ink); } })); g.forEach((r, y) => [...r].forEach((ch, x) => { if (ch === "#") b.set(ox + x, oy + y, y < g.length / 2 ? cream : creamD); else if (ch === ".") b.set(ox + x, oy + y, Rm[4]!); }));
}
const UI: Record<string, string[]> = {
  ui_close: ["##....##", "###..###", ".######.", "..####..", "..####..", ".######.", "###..###", "##....##"],
  ui_gear: ["...##...", ".#.##.#.", "..####..", "###..###", "###..###", "..####..", ".#.##.#.", "...##..."],
  ui_pack: ["..####..", ".#....#.", "########", "########", "#.####.#", "########", "########", ".######."],
  ui_quest: [".######.", "#.####.#", "##....##", ".######.", "..####..", "..####..", ".######.", "..####.."],
  ui_skills: ["....#...", "...###..", "#.#####.", "########", ".######.", "..####..", ".##..##.", ".#....#."],
  ui_chat: [".#######", "########", "########", "########", ".#######", "..###...", "...##...", "....#..."],
  ui_heart: [".##..##.", "########", "########", "########", ".######.", "..####..", "...##...", "........"],
  ui_mana: ["...##...", "..####..", "..####..", ".######.", ".######.", "########", ".######.", "..####.."],
  ui_lock: ["..####..", ".##..##.", ".#....#.", "########", "########", "###..###", "########", "########"],
};
const UI_C: Record<string, number[]> = { ui_heart: [C("#7a1c2c"), C("#e0586a"), C("#ffa0a8")], ui_mana: [C("#1e3a78"), C("#4a86d8"), C("#a8e0ff")], ui_close: [C("#7a1c2c"), C("#e0586a"), C("#ffa0a8")] };
function ui(id: IconId, b: Buf): void {
  const g = UI[id]!; const col = UI_C[id] ?? [B[1]!, B[3]!, B[4]!]; const ox = 4, oy = 4;
  g.forEach((r, y) => [...r].forEach((ch, x) => { if (ch === "#") { b.set(ox + x, oy + y, y < 3 ? col[2]! : y < 6 ? col[1]! : col[0]!); } }));
  if (id === "ui_gear") { b.set(ox + 3, oy + 3, 0); b.set(ox + 4, oy + 3, 0); b.set(ox + 3, oy + 4, 0); b.set(ox + 4, oy + 4, 0); } if (id === "ui_lock") b.set(ox + 3, oy + 5, ink); if (id === "ui_quest") { b.set(ox + 3, oy + 3, ink); b.set(ox + 4, oy + 3, ink); }
  if (id === "ui_close") { for (let i = 0; i < 8; i++) { b.set(ox + i, oy + i, i < 3 ? col[2]! : col[1]!); b.set(ox + 7 - i, oy + i, i < 3 ? col[2]! : col[1]!); } }
}
export function icon(id: IconId): Canvas {
  const b = new Buf(16, 16); if (id.startsWith("s_")) skill(id, b); else if (id.startsWith("ui_")) ui(id, b); else item(id, b);
  void lamb; void lt; return finish(b);
}
