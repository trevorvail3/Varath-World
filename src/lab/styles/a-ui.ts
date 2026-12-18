/** Style A UI theme: traditional fantasy-RPG windows. Frames, buttons and slots are 9-slice images generated from Px code (drawn at 1x, stored 6x so they stay crisp). */
import { Buf, type Col } from "./a-pal.ts";

const UP = 6; // storage scale; displayed at 2 css px per native pixel
function url(b: Buf): string { const o = new Buf(b.w * UP, b.h * UP); for (let y = 0; y < o.h; y++) for (let x = 0; x < o.w; x++) o.d[y * o.w + x] = b.d[((y / UP) | 0) * b.w + ((x / UP) | 0)]!; return `url("${o.toCanvas().toDataURL("image/png")}")`; }

/** 24x24 window frame, 6px border: [outline, gold light, gold dark, navy dark, cream, inner]. */
function frame(p: Col[], gem: [Col, Col]): Buf {
  const b = new Buf(24, 24);
  for (let y = 0; y < 24; y++) for (let x = 0; x < 24; x++) {
    const d = Math.min(x, y, 23 - x, 23 - y); const c = d < 6 ? p[d]! : p[5]!; b.set(x, y, c);
    const inCorner = (x < 6 || x > 17) && (y < 6 || y > 17); if (!inCorner && d < 6) { const t = (x < 6 || x > 17) ? y : x; if (d === 1 && t % 12 === 9) b.set(x, y, p[2]!); }
  }
  b.clear(0, 0).clear(23, 0).clear(0, 23).clear(23, 23);
  for (const [gx, gy] of [[2, 2], [20, 2], [2, 20], [20, 20]] as [number, number][]) { b.rect(gx, gy, 2, 2, gem[0]).set(gx === 2 ? gx : gx, gy, gem[1]); b.set(gx - 1, gy - 1, p[1]!).set(gx + 2, gy - 1, p[1]!).set(gx - 1, gy + 2, p[1]!).set(gx + 2, gy + 2, p[1]!); b.set(gx - 1, gy, p[1]!).set(gx - 1, gy + 1, p[1]!).set(gx + 2, gy, p[2]!).set(gx + 2, gy + 1, p[2]!).set(gx, gy - 1, p[1]!).set(gx + 1, gy - 1, p[1]!).set(gx, gy + 2, p[2]!).set(gx + 1, gy + 2, p[2]!); }
  return b;
}
/** 12x12 bevelled button, 3px border: outline, bevel hi, bevel 2, face. */
function button(o: Col, hi: Col, hi2: Col, lo: Col, lo2: Col, face: Col, face2: Col, down = false): Buf {
  const b = new Buf(12, 12);
  for (let y = 0; y < 12; y++) for (let x = 0; x < 12; x++) {
    const d = Math.min(x, y, 11 - x, 11 - y); let c: Col; const tl = Math.min(x, y) <= Math.min(11 - x, 11 - y);
    if (d === 0) c = o; else if (d === 1) c = (tl !== down) ? hi : lo; else if (d === 2) c = (tl !== down) ? hi2 : lo2; else c = y < 6 ? face : face2;
    b.set(x, y, c);
  }
  b.clear(0, 0).clear(11, 0).clear(0, 11).clear(11, 11); b.set(1, 1, o).set(10, 1, o).set(1, 10, o).set(10, 10, o); return b;
}
/** 12x12 recessed slot. */
function slot(o: Col, shade: Col, light: Col, face: Col, sel?: Col): Buf {
  const b = new Buf(12, 12);
  for (let y = 0; y < 12; y++) for (let x = 0; x < 12; x++) {
    const d = Math.min(x, y, 11 - x, 11 - y); const tl = Math.min(x, y) <= Math.min(11 - x, 11 - y); let c: Col;
    if (d === 0) c = sel ?? o; else if (d === 1) c = sel ? sel : (tl ? shade : light); else if (d === 2) c = sel ? (tl ? shade : o) : (tl ? shade : face); else c = face; b.set(x, y, c);
  }
  b.clear(0, 0).clear(11, 0).clear(0, 11).clear(11, 11); return b;
}
function dither(a: Col, b2: Col): Buf { const b = new Buf(4, 4); for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) b.set(x, y, (x + y) % 4 === 0 ? b2 : a); return b; }

let cached: string | null = null;
export function css(): string {
  if (cached) return cached;
  const F = url(frame(["#120a24", "#f6cc3c", "#9a5c26", "#0c1038", "#f4e6c0", "#1a2468"], ["#e8504a", "#ffc0b8"]));
  const FP = url(frame(["#2a1410", "#a8743a", "#6a4228", "#e0c890", "#f8ecd0", "#f4e6c0"], ["#8a2a2a", "#e08a7a"]));
  const BT = url(button("#120a24", "#a8bcff", "#6a84e8", "#161e60", "#2a3a98", "#4a64d8", "#3a52c8"));
  const BTD = url(button("#120a24", "#161e60", "#2a3a98", "#a8bcff", "#6a84e8", "#3a52c8", "#4a64d8", true));
  const BG = url(button("#2a1008", "#fff4b0", "#f6cc3c", "#7a3a10", "#b86a18", "#e8a428", "#d8901c"));
  const BGD = url(button("#2a1008", "#7a3a10", "#b86a18", "#fff4b0", "#f6cc3c", "#d8901c", "#e8a428", true));
  const BR = url(button("#240808", "#ffb0a0", "#e8604a", "#5a1418", "#8a2a2a", "#c83a3a", "#b02a30"));
  const SL = url(slot("#120a24", "#0a0e30", "#3a4aa8", "#0e1448"));
  const SLS = url(slot("#120a24", "#f6cc3c", "#f6cc3c", "#1c2a78", "#f6cc3c"));
  const DI = url(dither("#222f7a", "#26358a"));
  const toastBg = F;
  return `
.lab-ui[data-style="a"]{--cream:#f4ead0;--gold:#ffd870;--ink:#120a24;--mut:#b8b4e8;color:var(--cream);font:600 14px/1.3 ui-rounded,"Trebuchet MS","Segoe UI",system-ui,sans-serif;image-rendering:pixelated}
.lab-ui[data-style="a"] *{box-sizing:border-box;image-rendering:pixelated}
.lab-ui[data-style="a"] canvas{image-rendering:pixelated}
.lab-ui[data-style="a"] .panel,.lab-ui[data-style="a"] .dialog-box,.lab-ui[data-style="a"] .toast,.lab-ui[data-style="a"] .vitals-wrap{border:12px solid transparent;border-image:${F} 36 / 12px round;background:${DI},linear-gradient(#25328a,#141c58);background-size:8px 8px,auto;background-clip:padding-box;color:var(--cream);text-shadow:1px 1px 0 var(--ink);box-shadow:0 6px 0 rgba(8,4,20,.45)}
.lab-ui[data-style="a"] .panel{padding:0 6px 6px;bottom:auto;max-height:calc(100% - 140px)}
.lab-ui[data-style="a"] .panel-head{padding:4px 2px 6px;margin-bottom:8px;border-bottom:2px solid #9a5c26;box-shadow:0 1px 0 #f6cc3c;gap:8px}
.lab-ui[data-style="a"] .panel-title{font:700 19px/1.1 Georgia,"Palatino Linotype",Palatino,serif;letter-spacing:.5px;color:var(--gold);text-shadow:2px 2px 0 var(--ink)}
.lab-ui[data-style="a"] .panel-head canvas.head-icon{width:32px;height:32px}
.lab-ui[data-style="a"] .panel-body{padding:2px 2px 4px}
/* buttons */
.lab-ui[data-style="a"] .btn,.lab-ui[data-style="a"] .tab{border:6px solid transparent;border-image:${BT} 18 / 6px stretch;background:linear-gradient(#5a76e8 0 50%,#4a64d8 50%);background-clip:padding-box;color:#fff;font:700 14px/1.1 ui-rounded,"Trebuchet MS",system-ui,sans-serif;text-shadow:1px 1px 0 #121a58;padding:0 10px;min-height:40px;display:inline-flex;align-items:center;justify-content:center;gap:6px;cursor:pointer;-webkit-tap-highlight-color:transparent}
.lab-ui[data-style="a"] .btn:active,.lab-ui[data-style="a"] .tab:active{border-image-source:${BTD};padding-top:2px;background:#3a52c8;background-clip:padding-box}
.lab-ui[data-style="a"] .btn.primary,.lab-ui[data-style="a"] .tab.on{border-image-source:${BG};background:linear-gradient(#f6cc3c 0 50%,#e8a428 50%);background-clip:padding-box;color:#2a1008;text-shadow:1px 1px 0 #ffe890;min-height:44px}
.lab-ui[data-style="a"] .btn.primary:active{border-image-source:${BGD};background:#d8901c;background-clip:padding-box}
.lab-ui[data-style="a"] .btn.small{min-height:40px;min-width:40px;padding:0 8px}
.lab-ui[data-style="a"] .btn.big{min-height:48px;font-size:16px;width:100%}
.lab-ui[data-style="a"] .btn:disabled{filter:grayscale(.85) brightness(.75);opacity:.75;cursor:default}
.lab-ui[data-style="a"] .btn.close{border-image-source:${BR};background:linear-gradient(#e8604a 0 50%,#c83a3a 50%);background-clip:padding-box;min-width:44px;min-height:44px;padding:0}
.lab-ui[data-style="a"] .btn.close canvas.icon{width:24px;height:24px}
.lab-ui[data-style="a"] .btn.quick-btn{min-width:48px;min-height:48px;padding:0}
.lab-ui[data-style="a"] .btn.quick-btn canvas.icon{width:32px;height:32px}
.lab-ui[data-style="a"] .tabs{gap:4px}
.lab-ui[data-style="a"] .tab{flex:1;font-size:13px}
/* HUD */
.lab-ui[data-style="a"] .vitals{padding:6px 8px 6px 28px;min-width:168px;border:12px solid transparent;border-image:${F} 36 / 12px round;background:${DI},linear-gradient(#25328a,#141c58);background-size:8px 8px,auto;background-clip:padding-box;gap:5px;margin:-6px 0 0 -6px;box-shadow:0 4px 0 rgba(8,4,20,.45)}
.lab-ui[data-style="a"] .hud-name{font:700 15px/1 Georgia,serif;color:var(--gold);text-shadow:1px 1px 0 var(--ink);margin-left:-20px}
.lab-ui[data-style="a"] .bar{height:16px;background:#120a24;box-shadow:0 0 0 2px #120a24,0 0 0 3px #7a6aa8;border-radius:1px;margin-left:0}
.lab-ui[data-style="a"] .bar canvas.icon.tiny{position:absolute;left:-24px;top:50%;margin-top:-8px;width:16px;height:16px;filter:drop-shadow(1px 1px 0 #120a24)}
.lab-ui[data-style="a"] .bar .fill{background:linear-gradient(#ffb0a0 0 2px,#e8404a 2px 9px,#a82838 9px 100%);border-right:2px solid #5a1020;min-width:2px}
.lab-ui[data-style="a"] .bar.mana .fill{background:linear-gradient(#b0e0ff 0 2px,#3a8ae0 2px 9px,#2450a8 9px 100%);border-right-color:#102060}
.lab-ui[data-style="a"] .bar.xp,.lab-ui[data-style="a"] .bar.progress{height:10px}
.lab-ui[data-style="a"] .bar.xp .fill{background:linear-gradient(#d8ffa0 0 2px,#6ad04a 2px 6px,#2a8a3a 6px 100%);border-right-color:#104a20}
.lab-ui[data-style="a"] .bar.progress{height:16px}
.lab-ui[data-style="a"] .bar.progress .fill{background:linear-gradient(#fff4b0 0 2px,#f6cc3c 2px 9px,#c8841c 9px 100%);border-right-color:#6a3a10}
.lab-ui[data-style="a"] .bar-n{font:700 11px/1 ui-rounded,system-ui,sans-serif;color:#fff;text-shadow:1px 1px 0 #120a24,-1px 0 0 #120a24,0 -1px 0 #120a24;right:4px}
.lab-ui[data-style="a"] .gold{font:700 15px/1 Georgia,serif;color:var(--gold);text-shadow:1px 1px 0 var(--ink);gap:6px}
.lab-ui[data-style="a"] .gold canvas.icon{width:24px;height:24px}
.lab-ui[data-style="a"] .quick{flex-direction:row;gap:6px;right:auto;left:-6px;top:calc(100% + 10px)}
/* slots */
.lab-ui[data-style="a"] .slot,.lab-ui[data-style="a"] .skill-cell,.lab-ui[data-style="a"] .row-item,.lab-ui[data-style="a"] .recipe,.lab-ui[data-style="a"] .paperdoll,.lab-ui[data-style="a"] .quest,.lab-ui[data-style="a"] .detail,.lab-ui[data-style="a"] .charinfo .bonus,.lab-ui[data-style="a"] .portrait-wrap{border:6px solid transparent;border-image:${SL} 18 / 6px stretch;background:#0e1448;color:var(--cream);text-shadow:1px 1px 0 var(--ink);background-clip:padding-box}
.lab-ui[data-style="a"] .slot{padding:0;cursor:pointer}
.lab-ui[data-style="a"] .slot.sel,.lab-ui[data-style="a"] .recipe.sel{border-image-source:${SLS}}
.lab-ui[data-style="a"] .slot.empty{opacity:.55}
.lab-ui[data-style="a"] .slot canvas.icon{width:32px;height:32px;filter:drop-shadow(1px 2px 0 rgba(8,4,20,.6))}
.lab-ui[data-style="a"] .slot canvas.icon.ghost{opacity:.28;filter:grayscale(1) brightness(1.4)}
.lab-ui[data-style="a"] .qty{font:700 11px/1 ui-rounded,system-ui;color:var(--gold);left:3px;top:2px}
.lab-ui[data-style="a"] .grid-slots{gap:6px;grid-template-columns:repeat(6,1fr)}
.lab-ui[data-style="a"] .pack{gap:10px}
.lab-ui[data-style="a"] .pack-side{display:flex;flex-direction:column;gap:8px}
/* tooltip (parchment) */
.lab-ui[data-style="a"] .tooltip{border:12px solid transparent;border-image:${FP} 36 / 12px round;background:#f4e6c0;background-clip:padding-box;color:#3a2418;text-shadow:none;padding:0 2px 2px 40px;position:relative;min-height:52px}
.lab-ui[data-style="a"] .tooltip canvas.icon{position:absolute;left:0;top:0;width:32px;height:32px;filter:drop-shadow(1px 1px 0 rgba(58,36,24,.4))}
.lab-ui[data-style="a"] .tip-name{display:block;font:700 15px/1.2 Georgia,serif;color:#5a2a14}
.lab-ui[data-style="a"] .tip-desc{margin:2px 0 4px;font-weight:600;font-size:13px;color:#4a3426}
.lab-ui[data-style="a"] .tip-stats{margin:2px 0;font-size:13px;color:#2a6a2a}
.lab-ui[data-style="a"] .tip-price{margin:2px 0 0;font-size:12px;color:#8a5a14}
.lab-ui[data-style="a"] .tip-demo{gap:12px}
/* gear */
.lab-ui[data-style="a"] .gear{gap:10px;align-items:flex-start}
.lab-ui[data-style="a"] .paperdoll{padding:6px;background:radial-gradient(circle at 50% 70%,#2c3a9a,#0e1448 70%);display:flex;align-items:center;justify-content:center}
.lab-ui[data-style="a"] canvas.figure{width:96px;filter:drop-shadow(0 3px 0 rgba(8,4,20,.5))}
.lab-ui[data-style="a"] .gear-slots{grid-template-columns:repeat(2,56px);gap:8px}
.lab-ui[data-style="a"] .gear-slots .slot{min-height:56px}
.lab-ui[data-style="a"] dl.bonus{display:grid;grid-template-columns:auto auto;gap:4px 14px;margin:0;padding:8px 10px;align-content:start}
.lab-ui[data-style="a"] dl.bonus dt{color:var(--mut);font-size:13px}
.lab-ui[data-style="a"] dl.bonus dd{margin:0;text-align:right;color:var(--gold);font-weight:700}
/* skills */
.lab-ui[data-style="a"] .skill-grid{gap:8px}
.lab-ui[data-style="a"] .skill-cell{padding:6px 4px 6px;gap:3px}
.lab-ui[data-style="a"] .skill-cell canvas.icon{width:32px;height:32px}
.lab-ui[data-style="a"] .skill-cell .lvl{font:700 15px/1 Georgia,serif;color:var(--gold);right:6px;top:4px}
.lab-ui[data-style="a"] .sk-name{font-size:12px;color:var(--cream)}
.lab-ui[data-style="a"] .skill-cell .bar{width:100%;margin-top:2px}
/* quests */
.lab-ui[data-style="a"] .quest-list{display:flex;flex-direction:column;gap:10px}
.lab-ui[data-style="a"] .quest{padding:6px 6px 8px}
.lab-ui[data-style="a"] .quest-title{margin:0 0 2px;font:700 16px/1.2 Georgia,serif;color:var(--gold)}
.lab-ui[data-style="a"] .quest-desc{margin:0 0 8px;font-size:13px;color:var(--mut)}
.lab-ui[data-style="a"] ul.steps{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:6px}
.lab-ui[data-style="a"] ul.steps li{position:relative;padding-left:24px;font-size:14px;color:#9a98c8}
.lab-ui[data-style="a"] ul.steps li::before{content:"";position:absolute;left:3px;top:3px;width:10px;height:10px;border:2px solid #5a5ea8;background:#161e60}
.lab-ui[data-style="a"] ul.steps li.done{color:#8ee66a;text-decoration:line-through;text-decoration-color:#4a9a3a}
.lab-ui[data-style="a"] ul.steps li.done::before{border-color:#4a9a3a;background:#8ee66a;box-shadow:inset 0 0 0 2px #1c4a28}
.lab-ui[data-style="a"] ul.steps li.now{color:#fff}
.lab-ui[data-style="a"] ul.steps li.now::before{border-color:#f6cc3c;background:#f6cc3c;transform:rotate(45deg) scale(.85);box-shadow:0 0 0 2px #120a24}
/* dialogue */
.lab-ui[data-style="a"] .dialog{gap:6px;align-items:flex-end}
.lab-ui[data-style="a"] .dialog canvas.portrait{width:96px;height:96px;flex:none;border:6px solid transparent;border-image:${SLS} 18 / 6px stretch;background:radial-gradient(circle at 50% 80%,#3a4ab0,#0e1448 75%);margin-bottom:6px;padding:0}
.lab-ui[data-style="a"] .dialog-box{padding:8px 6px 6px;position:relative;margin-top:14px}
.lab-ui[data-style="a"] .dialog-box .name{position:absolute;top:-24px;left:-4px;padding:3px 12px 3px;font:700 14px/1.2 Georgia,serif;color:#2a1008;text-shadow:1px 1px 0 #ffe890;border:6px solid transparent;border-image:${BG} 18 / 6px stretch;background:#e8a428;background-clip:padding-box}
.lab-ui[data-style="a"] .dialog-box .text{margin:4px 0 4px;font:600 15px/1.35 ui-rounded,"Trebuchet MS",system-ui,sans-serif}
.lab-ui[data-style="a"] .choices .btn{justify-content:flex-start;padding-left:22px;position:relative;text-align:left}
.lab-ui[data-style="a"] .choices .btn::before{content:"";position:absolute;left:8px;top:50%;margin-top:-5px;border-left:7px solid #f6cc3c;border-top:5px solid transparent;border-bottom:5px solid transparent}
/* shop + workbench */
.lab-ui[data-style="a"] .rows,.lab-ui[data-style="a"] .recipes{gap:6px}
.lab-ui[data-style="a"] .row-item{min-height:52px;padding:2px 4px}
.lab-ui[data-style="a"] .row-item canvas.icon{width:32px;height:32px}
.lab-ui[data-style="a"] .row-item canvas.icon.tiny,.lab-ui[data-style="a"] .price canvas.icon.tiny{width:16px;height:16px}
.lab-ui[data-style="a"] .row-item .name,.lab-ui[data-style="a"] .rname{font-weight:700;font-size:14px;color:var(--cream)}
.lab-ui[data-style="a"] .row-item .desc{color:var(--mut);font-size:12px;opacity:1}
.lab-ui[data-style="a"] .price{display:flex;align-items:center;gap:4px;font:700 14px/1 Georgia,serif;color:var(--gold);min-width:44px;justify-content:flex-end}
.lab-ui[data-style="a"] .row-item.cant .price{color:#ff8a7a}
.lab-ui[data-style="a"] .shop .gold{margin-top:8px;justify-content:flex-end}
.lab-ui[data-style="a"] .recipe{padding:2px 6px;cursor:pointer;width:100%}
.lab-ui[data-style="a"] .recipe canvas.icon{width:32px;height:32px}
.lab-ui[data-style="a"] .recipe canvas.icon.tiny,.lab-ui[data-style="a"] .req canvas.icon.tiny{width:16px;height:16px}
.lab-ui[data-style="a"] .recipe .rname{flex:1;text-align:left}
.lab-ui[data-style="a"] .rlvl{font-size:12px;color:var(--gold)}
.lab-ui[data-style="a"] .detail{padding:8px 8px 10px;display:flex;flex-direction:column;gap:6px}
.lab-ui[data-style="a"] .dname{margin:0;font:700 17px/1.2 Georgia,serif;color:var(--gold)}
.lab-ui[data-style="a"] ul.reqs{margin:2px 0}
.lab-ui[data-style="a"] .req{display:flex;align-items:center;gap:6px;padding:3px 6px;background:#0a0e30;border-left:4px solid #5a5ea8;font-size:13px}
.lab-ui[data-style="a"] .req.ok{border-left-color:#6ad66a;color:#c8ffb0}
.lab-ui[data-style="a"] .req.miss{border-left-color:#e8604a;color:#ffb0a0}
.lab-ui[data-style="a"] .dxp{margin:0;font-size:12px;color:var(--mut)}
/* settings */
.lab-ui[data-style="a"] .set-row{padding:2px 6px;border-bottom:2px dotted #3a4aa8;font-size:15px}
.lab-ui[data-style="a"] input.switch{appearance:none;-webkit-appearance:none;width:56px;height:30px;margin:0;background:#0e1448;border:3px solid #120a24;box-shadow:0 0 0 2px #7a6aa8;position:relative;flex:none;cursor:pointer}
.lab-ui[data-style="a"] input.switch::before{content:"";position:absolute;left:0;top:0;width:22px;height:24px;background:linear-gradient(#a8bcff 0 3px,#4a64d8 3px 100%);box-shadow:inset -2px -2px 0 #1a2268}
.lab-ui[data-style="a"] input.switch:checked{background:#2a7a3a}
.lab-ui[data-style="a"] input.switch:checked::before{left:26px;background:linear-gradient(#fff4b0 0 3px,#e8a428 3px 100%);box-shadow:inset -2px -2px 0 #7a3a10}
.lab-ui[data-style="a"] input.slider{appearance:none;-webkit-appearance:none;width:55%;height:30px;background:transparent;margin:0}
.lab-ui[data-style="a"] input.slider::-webkit-slider-runnable-track{height:10px;background:#0e1448;border:3px solid #120a24;box-shadow:0 0 0 2px #7a6aa8}
.lab-ui[data-style="a"] input.slider::-webkit-slider-thumb{-webkit-appearance:none;width:22px;height:28px;margin-top:-11px;background:linear-gradient(#fff4b0 0 3px,#e8a428 3px 100%);border:3px solid #120a24;box-shadow:inset -2px -2px 0 #7a3a10}
.lab-ui[data-style="a"] input.slider::-moz-range-track{height:10px;background:#0e1448;border:3px solid #120a24}
.lab-ui[data-style="a"] input.slider::-moz-range-thumb{width:16px;height:22px;background:#e8a428;border:3px solid #120a24;border-radius:0}
/* toasts */
.lab-ui[data-style="a"] .toast-demo{gap:10px}
.lab-ui[data-style="a"] .toast,.lab-ui[data-style="a"] ~ .lab-toast .toast{padding:2px 8px;font:700 14px/1.3 ui-rounded,"Trebuchet MS",system-ui,sans-serif;text-align:center;color:var(--cream);text-shadow:1px 1px 0 var(--ink)}
.lab-ui[data-style="a"] ~ .lab-toast .toast{border:12px solid transparent;border-image:${toastBg} 36 / 12px round;background:linear-gradient(#25328a,#141c58);background-clip:padding-box;box-shadow:0 5px 0 rgba(8,4,20,.45)}
.lab-ui[data-style="a"] .charinfo{display:flex;gap:12px;align-items:center}
.lab-ui[data-style="a"] .charinfo canvas.figure{width:96px}
`;
}
export const vars = (): Record<string, string> => ({});
