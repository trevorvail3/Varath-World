/** Style D interface: dark walnut panels with brass studs and an inset paper content area, generated 9-slice art, embossed buttons, gem bars, ribbon titles. */
import { Buf, C, pick, h2, toHex, type RL } from "./d-kit.ts";
import { R } from "./d-pal.ts";

const W = R.wood, B = R.brass, P = R.plaster;
const url = (b: Buf): string => `url(${b.toCanvas().toDataURL("image/png")})`;
const T = 0; // transparent

function frame(): Buf {
  const n = 32, b = new Buf(n, n);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const d = Math.min(x, y, n - 1 - x, n - 1 - y); const topleft = Math.min(x, y) <= Math.min(n - 1 - x, n - 1 - y); let c: number;
    if (d >= 10) c = T;
    else if (d === 0) c = W[0]!; else if (d === 1) c = topleft ? W[4]! : W[1]!; else if (d === 8) c = W[0]!; else if (d === 9) c = topleft ? W[1]! : W[3]!;
    else { const horiz = Math.min(y, n - 1 - y) < Math.min(x, n - 1 - x); const gr = horiz ? Math.sin(x * 0.9 + (y > 16 ? 2 : 0)) * 0.35 + (h2(x >> 1, y, 3) - 0.5) * 0.5 : Math.sin(y * 0.9) * 0.35 + (h2(x, y >> 1, 4) - 0.5) * 0.5; c = pick(W, 2.2 + gr + (topleft ? 0.3 : -0.2), x, y); }
    b.set(x, y, c);
  }
  for (const [cx, cy] of [[4, 4], [27, 4], [4, 27], [27, 27]] as [number, number][]) { for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) if (i * i + j * j <= 5) { b.set(cx + i, cy + j, i + j < -1 ? B[4]! : i + j > 1 ? B[1]! : B[3]!); } b.set(cx - 1, cy - 1, C("#fffbe8")); b.set(cx + 2, cy + 2, W[0]!); b.set(cx + 1, cy + 3 > 31 ? 31 : cy + 3, W[0]!); }
  for (const [x, y] of [[0, 0], [1, 0], [0, 1], [31, 0], [30, 0], [31, 1], [0, 31], [1, 31], [0, 30], [31, 31], [30, 31], [31, 30]] as [number, number][]) b.set(x, y, T);
  return b;
}
function paper(): Buf {
  const n = 16, b = new Buf(n, n);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const d = Math.min(x, y, n - 1 - x, n - 1 - y); const tl = Math.min(x, y) <= Math.min(n - 1 - x, n - 1 - y); let c: number;
    if (d === 0) c = W[0]!; else if (d === 1) c = tl ? P[0]! : P[4]!; else if (d === 2) c = tl ? P[1]! : P[3]!; else if (d === 3) c = tl ? P[2]! : P[4]!; else c = P[4]!;
    b.set(x, y, c);
  }
  for (const [x, y] of [[0, 0], [15, 0], [0, 15], [15, 15]] as [number, number][]) b.set(x, y, T);
  return b;
}
function btn(Rm: RL, pressed: boolean, edge?: RL): Buf {
  const n = 16, b = new Buf(n, n);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const d = Math.min(x, y, n - 1 - x, n - 1 - y); const tl = Math.min(x, y) <= Math.min(n - 1 - x, n - 1 - y); let c: number;
    if (d === 0) c = (edge ?? W)[0]!; else if (d === 1) c = pressed ? Rm[1]! : tl ? Rm[4]! : Rm[1]!; else if (d === 2 && !pressed) c = tl ? Rm[3]! : Rm[1]!; else c = y < 8 ? Rm[pressed ? 1 : 3]! : Rm[pressed ? 1 : 2]!;
    if (pressed && d === 2) c = Rm[0]!; b.set(x, y, c);
  }
  for (const [x, y] of [[0, 0], [1, 0], [0, 1], [15, 0], [14, 0], [15, 1], [0, 15], [1, 15], [0, 14], [15, 15], [14, 15], [15, 14]] as [number, number][]) b.set(x, y, T);
  for (const [x, y] of [[1, 1], [14, 1], [1, 14], [14, 14]] as [number, number][]) b.set(x, y, (edge ?? W)[0]!);
  return b;
}
function slot(sel: boolean): Buf {
  const n = 16, b = new Buf(n, n);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const d = Math.min(x, y, n - 1 - x, n - 1 - y); const tl = Math.min(x, y) <= Math.min(n - 1 - x, n - 1 - y); let c: number;
    if (d === 0) c = sel ? B[1]! : W[0]!; else if (d === 1) c = sel ? B[4]! : tl ? W[0]! : W[3]!; else if (d === 2) c = sel ? B[3]! : tl ? W[1]! : W[2]!; else if (d === 3 && sel) c = B[2]!; else c = y < 8 ? C("#2e2028") : C("#3a2a32");
    b.set(x, y, c);
  }
  for (const [x, y] of [[0, 0], [15, 0], [0, 15], [15, 15]] as [number, number][]) b.set(x, y, T);
  return b;
}
function ribbon(): Buf {
  const w = 48, h = 16, b = new Buf(w, h); const Rd = [C("#3a1220"), C("#6a2030"), C("#a03a40"), C("#cc5c50"), C("#e8826a")];
  for (let y = 2; y < 14; y++) for (let x = 0; x < w; x++) { let c = pick(Rd, 2.2 + (y < 6 ? 0.6 : y > 10 ? -0.9 : 0) + (h2(x, y, 3) - 0.5) * 0.3, x, y); if (y === 2) c = Rd[4]!; if (y === 13) c = Rd[0]!; if (y === 12) c = Rd[1]!; b.set(x, y, c); }
  for (let x = 0; x < 6; x++) for (let y = 2; y < 14; y++) { const notch = Math.abs(y - 7.5) < (6 - x) * 0.9; if (notch) b.set(x, y, T); }
  for (let x = w - 6; x < w; x++) for (let y = 2; y < 14; y++) { const notch = Math.abs(y - 7.5) < (x - (w - 7)) * 0.9; if (notch) b.set(x, y, T); }
  for (let x = 6; x < w - 6; x++) { b.set(x, 3, B[2]!); b.set(x, 12, B[1]!); }
  return b;
}
function toastImg(): Buf {
  const n = 16, b = new Buf(n, n);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const d = Math.min(x, y, n - 1 - x, n - 1 - y); let c = pick([C("#1c1218"), C("#2a1c24"), C("#3a2830")], 1 + (h2(x, y, 6) - 0.5), x, y); if (d === 0) c = B[1]!; else if (d === 1) c = B[3]!; else if (d === 2) c = C("#2a1c24"); b.set(x, y, c); }
  for (const [x, y] of [[0, 0], [15, 0], [0, 15], [15, 15], [1, 0], [0, 1], [14, 0], [15, 1], [0, 14], [1, 15], [15, 14], [14, 15]] as [number, number][]) b.set(x, y, T);
  return b;
}
function tile(c1: number, c2: number, c3: number): string { const b = new Buf(8, 8); for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) b.set(x, y, (x + y * 3) % 8 === 0 ? c3 : (x + y) % 2 === 0 ? c1 : c2); return url(b); }

export function vars(): Record<string, string> {
  return { "--d-frame": url(frame()), "--d-paper": url(paper()), "--d-btn": url(btn(W, false)), "--d-btn-p": url(btn(W, true)), "--d-btn-gold": url(btn(B, false, B)), "--d-btn-gold-p": url(btn(B, true, B)), "--d-slot": url(slot(false)), "--d-slot-sel": url(slot(true)), "--d-ribbon": url(ribbon()), "--d-toast": url(toastImg()), "--d-wood": tile(W[1]!, W[2]!, W[0]!), "--d-dark": tile(C("#2a1c24"), C("#33232c"), C("#241820")), "--d-ink": toHex(C("#2a1a22")) };
}

const INK = "#2a1a22", PAPER = "#efe2c4", BRASS = "#d4a640", CREAM = "#fbf0d4";
export const css = `
.lab-ui[data-style="d"]{--ink:${INK};--paper:${PAPER};--brass:${BRASS};--cream:${CREAM};font-size:14px;color:var(--ink);-webkit-font-smoothing:none}
.lab-ui[data-style="d"],.lab-ui[data-style="d"] *{box-sizing:border-box}
.lab-ui[data-style="d"] canvas{image-rendering:pixelated}
.lab-ui[data-style="d"] button{font-family:inherit;color:var(--cream);-webkit-tap-highlight-color:transparent}
/* HUD */
.lab-ui[data-style="d"] .hud{z-index:5}
.lab-ui[data-style="d"] .hud-name{font:700 15px Georgia,"Palatino Linotype",serif;color:var(--cream);text-shadow:0 2px 0 #2a1018,0 0 3px #2a1018;letter-spacing:.5px}
.lab-ui[data-style="d"] .vitals{padding:6px 8px 6px;border-style:solid;border-width:10px;border-image:var(--d-frame) 10/10px stretch;image-rendering:pixelated;min-width:158px;gap:5px;background:var(--d-dark) 0 0/16px}
.lab-ui[data-style="d"] .bar{height:16px;border-radius:3px;background:#1c1018;box-shadow:inset 0 0 0 2px #14090f,0 0 0 2px #7a5a2c,0 2px 0 2px #3e2820;padding:0 0 0 20px;overflow:hidden;position:relative}
.lab-ui[data-style="d"] .bar .icon.tiny{position:absolute;left:1px;top:-1px;width:16px;height:16px;z-index:2}
.lab-ui[data-style="d"] .bar .fill{height:100%;position:relative;transition:width .25s steps(6)}
.lab-ui[data-style="d"] .bar.hp .fill{background:repeating-linear-gradient(90deg,transparent 0 6px,rgba(20,0,10,.28) 6px 7px),linear-gradient(#ff9aa0 0 2px,#e0586a 2px 7px,#b43048 7px 12px,#7a1c2c 12px)}
.lab-ui[data-style="d"] .bar.mana .fill{background:repeating-linear-gradient(90deg,transparent 0 6px,rgba(0,0,30,.28) 6px 7px),linear-gradient(#bfe8ff 0 2px,#4a86d8 2px 7px,#3260b0 7px 12px,#1e3a78 12px)}
.lab-ui[data-style="d"] .bar.xp .fill{background:linear-gradient(#f6dc78 0 2px,#d4a640 2px 6px,#a4742a 6px)}
.lab-ui[data-style="d"] .bar.progress .fill{background:repeating-linear-gradient(90deg,#f6dc78 0 4px,#d4a640 4px 8px);background-image:linear-gradient(#ffeaa0 0 2px,#d4a640 2px 7px,#a4742a 7px)}
.lab-ui[data-style="d"] .bar.xp,.lab-ui[data-style="d"] .bar.progress{padding-left:0}
.lab-ui[data-style="d"] .bar-n{right:6px;font:700 11px system-ui;color:#fff;text-shadow:0 1px 0 #1c1018,1px 0 0 #1c1018,-1px 0 0 #1c1018,0 -1px 0 #1c1018;z-index:3}
.lab-ui[data-style="d"] .gold{color:var(--cream);font:700 14px Georgia,serif;text-shadow:0 2px 0 #2a1018;gap:6px}
.lab-ui[data-style="d"] .gold .icon{width:20px;height:20px}
.lab-ui[data-style="d"] .quick{right:-54px}
/* buttons */
.lab-ui[data-style="d"] .btn{border:solid transparent;border-width:10px;border-image:var(--d-btn) 5 fill/10px stretch;image-rendering:pixelated;background:none;min-height:44px;padding:0 6px;font:700 14px Georgia,"Palatino Linotype",serif;letter-spacing:.3px;text-shadow:0 2px 0 #2a1018;display:inline-flex;align-items:center;justify-content:center;gap:6px;transition:transform .06s steps(2)}
.lab-ui[data-style="d"] .btn:hover{filter:brightness(1.12)}
.lab-ui[data-style="d"] .btn:active,.lab-ui[data-style="d"] .btn.pressed{border-image-source:var(--d-btn-p);transform:translateY(2px);filter:brightness(.92)}
.lab-ui[data-style="d"] .btn.primary{border-image-source:var(--d-btn-gold);color:#2a1408;text-shadow:0 1px 0 #ffe9a0}
.lab-ui[data-style="d"] .btn.primary:active{border-image-source:var(--d-btn-gold-p)}
.lab-ui[data-style="d"] .btn.small{min-height:40px;min-width:40px}
.lab-ui[data-style="d"] .btn.big{min-height:50px;width:100%;font-size:17px}
.lab-ui[data-style="d"] .btn:disabled{filter:grayscale(.85) brightness(.7);transform:none}
.lab-ui[data-style="d"] .btn.quick-btn{width:48px;height:48px;min-height:48px;padding:0;border-width:10px}
.lab-ui[data-style="d"] .btn.quick-btn .icon{width:28px;height:28px}
.lab-ui[data-style="d"] .btn.close{border-image-source:var(--d-btn-p);min-height:40px;min-width:40px;width:40px;padding:0}
/* panels */
.lab-ui[data-style="d"] .panel{border:solid transparent;border-width:20px 20px 20px;border-image:var(--d-frame) 10/20px stretch;image-rendering:pixelated;background:var(--d-wood) 0 0/16px;z-index:20;padding:0;top:44px;bottom:80px;filter:drop-shadow(0 4px 0 rgba(10,4,12,.55))}
.lab-ui[data-style="d"] .panel-head{margin:-8px -2px 8px;gap:8px;min-height:44px}
.lab-ui[data-style="d"] .panel-head .head-icon{width:28px;height:28px}
.lab-ui[data-style="d"] .panel-title{font:700 17px Georgia,"Palatino Linotype",serif;color:#fff1cc;text-align:center;padding:6px 12px 8px;border:solid transparent;border-width:0 16px;border-image:var(--d-ribbon) 0 16 fill/0 16px stretch;image-rendering:pixelated;text-shadow:0 2px 0 #3a1220;letter-spacing:.6px;margin:0 4px;flex:1}
.lab-ui[data-style="d"] .panel-body{border:solid transparent;border-width:8px;border-image:var(--d-paper) 4 fill/8px stretch;image-rendering:pixelated;padding:8px 8px 10px;color:var(--ink);margin:0 -2px -2px;-webkit-overflow-scrolling:touch}
/* slots */
.lab-ui[data-style="d"] .grid-slots{gap:6px}
.lab-ui[data-style="d"] .slot{border:solid transparent;border-width:8px;border-image:var(--d-slot) 4 fill/8px stretch;image-rendering:pixelated;background:none;padding:0;min-height:50px;transition:transform .05s steps(2)}
.lab-ui[data-style="d"] .slot:active{transform:translateY(1px)}
.lab-ui[data-style="d"] .slot.sel{border-image-source:var(--d-slot-sel);filter:brightness(1.15)}
.lab-ui[data-style="d"] .slot .icon{width:32px;height:32px}
.lab-ui[data-style="d"] .slot.empty{opacity:.85}
.lab-ui[data-style="d"] .slot .icon.ghost{opacity:.25;filter:grayscale(1) brightness(1.5)}
.lab-ui[data-style="d"] .qty{font:700 11px system-ui;color:#fff0a8;text-shadow:1px 1px 0 #1c1018;left:5px;top:4px}
/* tooltip */
.lab-ui[data-style="d"] .tooltip{border:solid transparent;border-width:10px;border-image:var(--d-toast) 5 fill/10px stretch;image-rendering:pixelated;color:var(--cream);padding:2px 4px;display:grid;grid-template-columns:36px 1fr;column-gap:8px}
.lab-ui[data-style="d"] .tooltip .icon{grid-row:span 2;width:32px;height:32px;align-self:start}
.lab-ui[data-style="d"] .tip-name{font:700 15px Georgia,serif;color:#ffe08a}
.lab-ui[data-style="d"] .tip-desc{margin:2px 0;grid-column:1/3;font-size:13px;line-height:1.35;color:#e8dcc4}
.lab-ui[data-style="d"] .tip-stats{margin:2px 0;grid-column:1/3;font:700 13px system-ui;color:#8fe08a}
.lab-ui[data-style="d"] .tip-price{margin:2px 0 0;grid-column:1/3;font-size:12px;color:#d4a640}
.lab-ui[data-style="d"] .pack-side{display:flex;flex-direction:column;gap:8px}
/* tabs */
.lab-ui[data-style="d"] .tabs{gap:4px;border-bottom:3px solid #8a7a80;margin:0 0 8px;padding-bottom:0}
.lab-ui[data-style="d"] .tab{border:0;background:#c8b49a;color:#4a3036;font:700 14px Georgia,serif;min-height:42px;border-radius:6px 6px 0 0;box-shadow:inset 0 2px 0 #e6d6b8,inset 0 -3px 0 #a8927a}
.lab-ui[data-style="d"] .tab.on{background:#47282c;color:#ffe08a;box-shadow:inset 0 2px 0 #6b4230,inset 0 -3px 0 #d4a640}
/* shop rows */
.lab-ui[data-style="d"] .row-item,.lab-ui[data-style="d"] .recipe{background:linear-gradient(#e6d6b6 0 2px,#d8c6a2 2px calc(100% - 3px),#bfa986 calc(100% - 3px));border:2px solid #8a6a4a;border-radius:4px;box-shadow:0 2px 0 #5a4030;min-height:54px;color:var(--ink);padding:4px 8px}
.lab-ui[data-style="d"] .row-item .name,.lab-ui[data-style="d"] .rname{font:700 14px Georgia,serif;color:#2a1a22}
.lab-ui[data-style="d"] .row-item .desc{color:#5a4048;font-size:12px}
.lab-ui[data-style="d"] .row-item.cant .price{color:#a02838}
.lab-ui[data-style="d"] .price{font:700 14px Georgia,serif;display:flex;align-items:center;gap:3px;color:#7a5412}
.lab-ui[data-style="d"] .row-item.cant{opacity:.82}
.lab-ui[data-style="d"] .row-item .icon,.lab-ui[data-style="d"] .recipe .icon{width:32px;height:32px;background:#3a2a32;padding:4px;border-radius:3px;box-shadow:inset 0 0 0 2px #241820,0 1px 0 #f2e6c8;box-sizing:content-box}
.lab-ui[data-style="d"] .row-item .icon.tiny{width:16px;height:16px;background:none;padding:0;box-shadow:none}
.lab-ui[data-style="d"] .recipe{width:100%;text-align:left;cursor:pointer}
.lab-ui[data-style="d"] .recipe .rname{flex:1;color:#2a1a22}.lab-ui[data-style="d"] .rlvl{font:700 12px system-ui;color:#6a4a2a}
.lab-ui[data-style="d"] .recipe.sel{background:linear-gradient(#ffeab0 0 2px,#f2cf78 2px calc(100% - 3px),#c89c3c calc(100% - 3px));border-color:#47282c}
/* workbench */
.lab-ui[data-style="d"] .detail{background:#e2d2b0;border:2px solid #8a6a4a;border-radius:4px;padding:8px 10px;box-shadow:inset 0 2px 0 #f4e8cc}
.lab-ui[data-style="d"] .dname{margin:0 0 6px;font:700 16px Georgia,serif;color:#47282c;border-bottom:2px dotted #8a6a4a;padding-bottom:4px}
.lab-ui[data-style="d"] .req{display:flex;align-items:center;gap:6px;font:600 13px system-ui;padding:3px 6px;border-radius:3px}
.lab-ui[data-style="d"] .req.ok{background:#cfe0a8;color:#24441e;box-shadow:inset 3px 0 0 #3d7a2c}
.lab-ui[data-style="d"] .req.miss{background:#efc0b4;color:#6a1c20;box-shadow:inset 3px 0 0 #b43048}
.lab-ui[data-style="d"] .dxp{margin:4px 0 8px;font:italic 13px Georgia,serif;color:#5a4048}
.lab-ui[data-style="d"] .detail .bar{margin-bottom:10px;padding-left:0}
/* skills */
.lab-ui[data-style="d"] .skill-cell{background:linear-gradient(#e6d6b6 0 2px,#d6c4a0 2px);border:2px solid #8a6a4a;border-radius:4px;box-shadow:0 2px 0 #5a4030;padding:6px 4px 6px;gap:3px;color:var(--ink)}
.lab-ui[data-style="d"] .skill-cell .icon{width:32px;height:32px}
.lab-ui[data-style="d"] .skill-cell .lvl{font:700 15px Georgia,serif;color:#fff1cc;background:#47282c;border-radius:9px;padding:0 6px;right:3px;top:3px;box-shadow:0 0 0 2px #d4a640}
.lab-ui[data-style="d"] .sk-name{font:700 12px Georgia,serif}
.lab-ui[data-style="d"] .skill-cell .bar{width:100%;height:8px;padding:0;box-shadow:inset 0 0 0 1px #14090f,0 0 0 1px #7a5a2c}
/* quests */
.lab-ui[data-style="d"] .quest{margin-bottom:10px;padding:8px 10px;background:#e2d2b0;border:2px solid #8a6a4a;border-radius:4px;box-shadow:inset 0 2px 0 #f4e8cc,0 2px 0 #5a4030}
.lab-ui[data-style="d"] .quest-title{margin:0 0 3px;font:700 16px Georgia,serif;color:#7a2030}
.lab-ui[data-style="d"] .quest-desc{margin:0 0 6px;font:italic 13px/1.4 Georgia,serif;color:#4a3036}
.lab-ui[data-style="d"] .steps{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:3px}
.lab-ui[data-style="d"] .steps li{font:13px system-ui;padding:3px 6px 3px 24px;position:relative;color:#7a6a64}
.lab-ui[data-style="d"] .steps li:before{content:"";position:absolute;left:6px;top:7px;width:10px;height:10px;border:2px solid #8a6a4a;background:#f4e8cc}
.lab-ui[data-style="d"] .steps li.done{text-decoration:line-through;color:#6a7a58}
.lab-ui[data-style="d"] .steps li.done:before{background:#3d7a2c;border-color:#24441e;box-shadow:inset 0 0 0 2px #cfe0a8}
.lab-ui[data-style="d"] .steps li.now{color:var(--ink);font-weight:700;background:#f2cf78;border-radius:3px}
.lab-ui[data-style="d"] .steps li.now:before{border-color:#7a2030;background:#e0586a}
/* gear */
.lab-ui[data-style="d"] .paperdoll{background:radial-gradient(#d6c4a0 0 50%,#c4ae88 50%);border:2px solid #8a6a4a;border-radius:4px;padding:10px 14px 6px;box-shadow:inset 0 0 0 2px #e6d6b6}
.lab-ui[data-style="d"] canvas.figure{width:96px;filter:drop-shadow(2px 3px 0 rgba(42,24,56,.35))}
.lab-ui[data-style="d"] .gear-slots{grid-template-columns:repeat(2,56px)}
.lab-ui[data-style="d"] .gear-slot{width:56px;height:56px}
.lab-ui[data-style="d"] dl.bonus{display:grid;grid-template-columns:1fr auto;gap:4px 14px;margin:0;padding:8px 10px;background:#e2d2b0;border:2px solid #8a6a4a;border-radius:4px;min-width:130px;font:13px system-ui}
.lab-ui[data-style="d"] dl.bonus dt{color:#5a4048}.lab-ui[data-style="d"] dl.bonus dd{margin:0;font:700 14px Georgia,serif;color:#24441e;text-align:right}
/* dialogue */
.lab-ui[data-style="d"] .dialog{filter:drop-shadow(0 4px 0 rgba(10,4,12,.55))}
.lab-ui[data-style="d"] .dialog-box{border:solid transparent;border-width:8px;border-image:var(--d-paper) 4 fill/8px stretch;image-rendering:pixelated;padding:6px 6px 8px;color:var(--ink);min-height:120px}
.lab-ui[data-style="d"] .dialog canvas.portrait{width:96px;height:auto;background:var(--d-dark) 0 0/16px;border:solid transparent;border-width:10px;border-image:var(--d-frame) 10/10px stretch;padding:4px 0 0;align-self:flex-end;filter:none}
.lab-ui[data-style="d"] .dialog .name{display:inline-block;font:700 15px Georgia,serif;color:#fff1cc;background:#6a2030;padding:2px 12px 3px;margin:-14px 0 6px -10px;box-shadow:0 0 0 2px #d4a640,0 2px 0 2px #3a1220;letter-spacing:.5px}
.lab-ui[data-style="d"] .dialog .text{margin:0;font:italic 15px/1.45 Georgia,serif}
.lab-ui[data-style="d"] .choices .btn{justify-content:flex-start;padding:0 10px;font-size:14px}
/* toasts, settings */
.lab-ui[data-style="d"] .toast{border:solid transparent;border-width:10px;border-image:var(--d-toast) 5 fill/10px stretch;image-rendering:pixelated;color:#fbf0d4;font:600 14px system-ui;padding:0 4px;text-shadow:0 1px 0 #1c1018}
.lab-ui[data-style="d"] .toast-demo{gap:8px}
.lab-ui[data-style="d"] .set-row{font:700 14px Georgia,serif;border-bottom:2px dotted #b09a7a;color:var(--ink)}
.lab-ui[data-style="d"] input.switch{appearance:none;-webkit-appearance:none;width:52px;height:28px;border:2px solid #47282c;border-radius:4px;background:linear-gradient(#6a5a60,#8a7a80);position:relative;margin:0;box-shadow:inset 0 3px 0 rgba(0,0,0,.25)}
.lab-ui[data-style="d"] input.switch:after{content:"";position:absolute;left:2px;top:2px;width:20px;height:20px;background:linear-gradient(#ffe9a0 0 3px,#d4a640 3px 16px,#a4742a 16px);border-radius:3px;box-shadow:0 0 0 2px #47282c;transition:left .1s steps(3)}
.lab-ui[data-style="d"] input.switch:checked{background:linear-gradient(#4a8a36,#6aaa44)}
.lab-ui[data-style="d"] input.switch:checked:after{left:26px}
.lab-ui[data-style="d"] input.slider{appearance:none;-webkit-appearance:none;height:14px;border-radius:3px;background:linear-gradient(#2a1c24,#46343a);border:2px solid #47282c;width:150px}
.lab-ui[data-style="d"] input.slider::-webkit-slider-thumb{appearance:none;-webkit-appearance:none;width:22px;height:26px;border-radius:3px;background:linear-gradient(#ffe9a0 0 4px,#d4a640 4px 20px,#a4742a 20px);border:2px solid #47282c}
.lab-ui[data-style="d"] .charinfo{display:flex;gap:12px;align-items:flex-start}
.lab-ui[data-style="d"] .lab-chipset .lab-chip{background:#47282c;color:#fbf0d4;border-color:#d4a640}
`;
