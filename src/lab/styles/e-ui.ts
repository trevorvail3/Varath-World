/** Style E interface: aged parchment panels, dark ink rules and knotwork corners, rubricated serif headings, wax-seal controls, ledger and manuscript layouts. */
import { Px, rng, toDataURL } from "../kit.ts";
import { C, vnoise } from "./e-kit.ts";

const url = (c: HTMLCanvasElement): string => `url("${toDataURL(c)}")`;
function paper(dark = false): string {
  const N = 64; const p = new Px(N, N); const r = rng(dark ? 9 : 5);
  const base = dark ? "#bfb08a" : "#d3c7a5", lo = dark ? "#a89972" : "#c0b28d", hi = dark ? "#cdbf9b" : "#e0d6b8";
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const n = vnoise(x, y, 16, N, 3) * 0.6 + vnoise(x, y, 5, N, 8) * 0.4; p.set(x, y, n > 0.68 ? hi : n < 0.32 ? lo : base); }
  for (let i = 0; i < 70; i++) { const x = Math.floor(r() * N), y = Math.floor(r() * N), l = 2 + Math.floor(r() * 4), dx = r() < 0.5 ? 1 : 0; for (let k = 0; k < l; k++) p.set((x + k * (dx ? 1 : 0)) % N, (y + k * (dx ? 0 : 1)) % N, r() < 0.55 ? lo : hi); }
  for (let i = 0; i < 90; i++) p.set(Math.floor(r() * N), Math.floor(r() * N), r() < 0.5 ? "#9c8c68" : "#efe6c8");
  for (let i = 0; i < 3; i++) { const cx = Math.floor(r() * N), cy = Math.floor(r() * N); for (let a = 0; a < 18; a++) { const t = (a / 18) * 6.28; p.set((cx + Math.round(Math.cos(t) * 5) + N) % N, (cy + Math.round(Math.sin(t) * 4) + N) % N, "#b5a37a"); } }
  return url(p.c);
}
function frame(): string {
  const p = new Px(7, 7); const ink = C.ink, br = C.br1, rub = C.r2;
  p.rect(0, 0, 7, 7, ink); p.rect(1, 1, 5, 5, br); p.rect(2, 2, 3, 3, rub); p.set(3, 3, "#e0d08a"); p.set(1, 1, "#e0d08a");
  return url(p.c);
}
function divider(): string {
  const W = 56, H = 9, p = new Px(W, H); const cx = W >> 1;
  p.rect(cx - 22, 0, 44, H, "#d3c7a5"); p.hline(cx - 22, 4, 12, C.ink); p.hline(cx + 11, 4, 12, C.ink);
  for (const [x, s] of [[cx - 9, 2], [cx + 9, 2]] as const) { p.set(x, 4, C.ink); p.set(x - 1, 3, C.ink); p.set(x - 1, 5, C.ink); p.set(x + 1, 3, C.ink); p.set(x + 1, 5, C.ink); void s; }
  for (let k = 0; k < 4; k++) { p.hline(cx - 3 + k, 4 - k, 7 - 2 * k, k === 0 ? C.ink : k === 3 ? "#d0a0a0" : C.r2); p.hline(cx - 3 + k, 4 + k, 7 - 2 * k, k === 0 ? C.ink : C.r1); }
  p.set(cx - 14, 4, C.br1); p.set(cx + 14, 4, C.br1); p.set(cx - 16, 3, C.ink); p.set(cx + 16, 3, C.ink);
  return url(p.c);
}
function seal(): string { // wax seal disc 20x20
  const p = new Px(20, 20); p.disc(10, 10, 9, C.ink); p.disc(10, 10, 8, C.r1); p.disc(10, 10, 7, C.r2); p.disc(10, 10, 5, C.r1); p.disc(10, 10, 4, C.r2); p.set(7, 6, C.rust2); p.set(8, 5, C.rust2); p.set(6, 7, C.rust2); p.hline(8, 10, 5, C.r0); p.vline(10, 8, 5, C.r0);
  return url(p.c);
}
function hatchTile(col: string): string { const p = new Px(6, 6); for (let i = 0; i < 6; i++) p.set(i, 5 - i, col); return url(p.c); }

export const FONT = `Georgia, "Palatino Linotype", Palatino, "Book Antiqua", "Times New Roman", serif`;
export function uiVars(): Record<string, string> {
  return { "--paper": paper(false), "--paper2": paper(true), "--frame": frame(), "--div": divider(), "--seal": seal(), "--hatch-r": hatchTile("rgba(36,24,18,0.45)"), "--hatch-l": hatchTile("rgba(255,244,210,0.28)") };
}

const S = `.lab-ui[data-style="e"]`;
export const UI_CSS = `
${S}{--ink:#2a1c14;--ink2:#54392a;--pa:#d3c7a5;--pa2:#bfb08a;--rub:#962f22;--rub2:#6e2a20;--brass:#a08a42;font-family:${FONT};color:var(--ink);font-size:15px;line-height:1.35}
${S} *{box-sizing:border-box}
${S} canvas.icon{width:48px;height:48px;image-rendering:pixelated}
${S} canvas.icon.tiny{width:24px;height:24px}
${S} canvas.icon.head-icon{width:36px;height:36px}
${S} canvas.icon.ghost{opacity:.28;filter:grayscale(1) contrast(.8)}
${S} canvas.figure,${S} canvas.portrait{image-rendering:pixelated;width:112px;height:auto}
/* ---- panel: parchment page in an inked frame ---- */
${S} .panel{background:var(--frame) 0 0/21px 21px no-repeat,var(--frame) 100% 0/21px 21px no-repeat,var(--frame) 0 100%/21px 21px no-repeat,var(--frame) 100% 100%/21px 21px no-repeat,var(--paper) 0 0/128px 128px,var(--pa);image-rendering:pixelated;border:3px solid var(--ink);padding:14px 12px 10px;color:var(--ink);box-shadow:inset 0 0 0 5px var(--pa),inset 0 0 0 6px var(--ink2),inset 0 0 0 8px rgba(160,138,66,.5),0 6px 0 rgba(10,6,2,.55),0 0 24px rgba(0,0,0,.6);top:44px;bottom:80px;max-width:520px;z-index:10}
${S} .panel-head{position:relative;padding:0 0 12px;margin-bottom:6px;gap:8px;z-index:1}
${S} .panel-head::after{content:"";position:absolute;left:0;right:0;bottom:0;height:9px;background:var(--div) center/56px 9px no-repeat,linear-gradient(var(--ink),var(--ink)) center/100% 1px no-repeat;image-rendering:pixelated}
${S} .panel-title{font:700 20px/1.1 ${FONT};font-variant:small-caps;letter-spacing:.06em;color:var(--ink);text-shadow:0 1px 0 rgba(255,244,210,.5)}
${S} .panel-title::first-letter{color:var(--rub);font-size:1.35em;text-shadow:0 1px 0 rgba(255,244,210,.5)}
${S} .panel-body{position:relative;z-index:1;padding:2px 2px 4px}
/* ---- buttons: ink-bordered plates; primary = oxblood; close/quick = wax seals ---- */
${S} .btn{font:700 15px/1 ${FONT};min-height:44px;padding:0 14px;color:var(--ink);background:var(--paper2),var(--pa2);background-size:128px;border:2px solid var(--ink);border-radius:3px;box-shadow:inset 0 0 0 2px rgba(255,244,210,.35),inset 0 -3px 0 rgba(60,40,20,.28),0 2px 0 rgba(20,12,6,.5);text-shadow:0 1px 0 rgba(255,244,210,.5);image-rendering:pixelated;-webkit-tap-highlight-color:transparent}
${S} .btn:active{transform:translateY(2px);box-shadow:inset 0 0 0 2px rgba(255,244,210,.25),inset 0 2px 0 rgba(60,40,20,.3)}
${S} .btn.primary{background:linear-gradient(rgba(150,47,34,.0),rgba(0,0,0,.25)) ,var(--hatch-r),var(--rub);color:#efe3c4;border-color:#241812;text-shadow:0 -1px 0 rgba(0,0,0,.6);box-shadow:inset 0 0 0 2px rgba(214,130,96,.35),inset 0 -3px 0 rgba(30,8,4,.5),0 2px 0 rgba(20,12,6,.5)}
${S} .btn.primary:disabled{background:var(--paper2),var(--pa2);color:#7a6e56;border-color:#6a5a44;box-shadow:none;text-shadow:none}
${S} .btn.big{min-height:52px;font-size:18px;width:100%;font-variant:small-caps;letter-spacing:.08em}
${S} .btn.small{min-height:40px;min-width:40px;padding:0 10px}
${S} .btn.close{width:44px;height:44px;padding:0;border-radius:50%;background:var(--seal) center/36px no-repeat;background-color:transparent;border:0;box-shadow:0 2px 0 rgba(20,12,6,.55);min-width:44px;display:flex;align-items:center;justify-content:center;flex:none}
${S} .btn.close canvas.icon{width:24px;height:24px;filter:invert(1) brightness(.95);width:26px;height:26px}
${S} .btn.quick-btn{width:54px;height:54px;min-width:54px;min-height:54px;border-radius:50%;padding:0;background:radial-gradient(circle at 35% 30%,#b8502e,#962f22 40%,#5a1f20 100%);border:3px solid #241812;box-shadow:inset 0 0 0 2px rgba(214,150,100,.4),inset 0 -4px 0 rgba(30,8,4,.45),0 3px 0 rgba(10,6,2,.6);display:flex;align-items:center;justify-content:center}
${S} .btn.quick-btn canvas.icon{width:36px;height:36px;filter:drop-shadow(0 1px 0 rgba(0,0,0,.5)) brightness(1.5) contrast(.9)}
${S} .quick{right:-58px;gap:8px}
${S} .tabs{gap:0;margin-bottom:8px;border-bottom:2px solid var(--ink)}
${S} .tab{font:700 15px ${FONT};font-variant:small-caps;letter-spacing:.06em;color:var(--ink2);background:transparent;border:2px solid transparent;border-bottom:0;margin-bottom:-2px;border-radius:6px 6px 0 0;padding:0 6px}
${S} .tab.on{background:var(--paper),var(--pa);background-size:128px;border-color:var(--ink);color:var(--rub);box-shadow:inset 0 3px 0 var(--rub)}
/* ---- HUD ---- */
${S} .hud{left:6px;top:6px}
${S} .vitals{min-width:170px;padding:7px 9px 8px;gap:5px;background:var(--paper),var(--pa);background-size:128px;border:2px solid var(--ink);border-radius:3px;box-shadow:inset 0 0 0 2px rgba(255,244,210,.4),inset 0 0 14px rgba(98,64,28,.3),0 3px 0 rgba(10,6,2,.55)}
${S} .hud-name{font:700 16px ${FONT};font-variant:small-caps;letter-spacing:.07em}
${S} .hud-name::first-letter{color:var(--rub);font-size:1.25em}
${S} .bar{height:18px;border:2px solid var(--ink);background:#8a7a5a;border-radius:2px;box-shadow:inset 0 2px 0 rgba(30,18,8,.35)}
${S} .vitals .bar{margin-left:14px}
${S} .bar canvas.icon.tiny{position:absolute;left:-16px;top:-5px;width:24px;height:24px;}
${S} .bar .fill{position:relative;height:100%;background:var(--hatch-r),#962f22;border-right:2px solid var(--ink);transition:width .3s}
${S} .bar.mana .fill{background:var(--hatch-r),#34568c}
${S} .bar.xp .fill,${S} .bar.progress .fill{background:var(--hatch-r),#a08a42}
${S} .bar-n{right:5px;font:700 12px ${FONT};color:#f1e6c6;text-shadow:0 1px 0 #241812,1px 0 0 #241812,-1px 0 0 #241812}
${S} .gold{gap:6px;font:700 16px ${FONT}}
${S} .gold canvas.icon{width:24px;height:24px}
/* ---- inventory ---- */
${S} .grid-slots{gap:6px}
${S} .slot{background:var(--paper2),var(--pa2);background-size:128px;border:2px solid var(--ink);border-radius:2px;box-shadow:inset 0 0 0 2px rgba(255,244,210,.3),inset 3px 3px 0 rgba(60,40,20,.28);min-height:60px;color:var(--ink)}
${S} .slot.empty{opacity:.55;box-shadow:inset 3px 3px 0 rgba(60,40,20,.35)}
${S} .slot.sel{border-color:var(--rub);box-shadow:inset 0 0 0 2px rgba(150,47,34,.7),0 0 0 2px var(--rub)}
${S} .qty{font:700 12px ${FONT};left:4px;top:2px;color:var(--rub2);text-shadow:0 1px 0 rgba(255,244,210,.6)}
${S} .pack-side{display:flex;gap:8px;align-items:stretch;flex-direction:column}
${S} .tooltip{position:relative;display:grid;grid-template-columns:52px 1fr;column-gap:8px;align-items:start;background:var(--paper2),var(--pa2);background-size:128px;border:2px solid var(--ink);border-radius:2px;padding:8px 10px;box-shadow:inset 0 0 0 2px rgba(255,244,210,.3)}
${S} .tooltip canvas.icon{grid-row:1/4}
${S} .tip-name{font:700 17px ${FONT};color:var(--rub2);font-variant:small-caps;letter-spacing:.04em}
${S} .tip-desc{margin:0;font-style:italic;font-size:14px}
${S} .tip-stats{margin:2px 0 0;font:700 14px ${FONT};color:#3a5a2a;grid-column:2}
${S} .tip-price{margin:0;font-size:13px;color:var(--ink2);grid-column:2;border-top:1px dotted var(--ink2);padding-top:3px}
/* ---- equipment ---- */
${S} .gear{gap:12px;align-items:flex-start;justify-content:center}
${S} .paperdoll{padding:8px 10px;background:var(--paper2),var(--pa2);background-size:128px;border:2px solid var(--ink);box-shadow:inset 0 0 0 3px rgba(255,244,210,.3),inset 0 0 16px rgba(98,64,28,.4);display:flex;align-items:flex-end;justify-content:center;min-height:190px;background-image:repeating-linear-gradient(transparent 0 23px,rgba(84,57,42,.28) 23px 24px),var(--paper2)}
${S} .gear-slots{grid-template-columns:repeat(2,62px);gap:8px}
${S} .gear-slot{min-height:62px;width:62px}
${S} dl.bonus{margin:0;flex:1 1 100%;display:grid;grid-template-columns:1fr auto;gap:2px 10px}
${S} dl.bonus dt{font-variant:small-caps;letter-spacing:.05em;font-weight:700;border-bottom:1px dotted var(--ink2)}
${S} dl.bonus dd{margin:0;font-weight:700;text-align:right;border-bottom:1px dotted var(--ink2);color:#3a5a2a}
/* ---- skills ---- */
${S} .skill-grid{gap:8px}
${S} .skill-cell{padding:6px 4px 8px;background:var(--paper2),var(--pa2);background-size:128px;border:2px solid var(--ink);box-shadow:inset 0 0 0 2px rgba(255,244,210,.3);gap:1px;font-size:13px}
${S} .skill-cell .lvl{right:6px;top:3px;font:700 17px ${FONT};color:var(--rub);text-shadow:0 1px 0 rgba(255,244,210,.5)}
${S} .sk-name{font-variant:small-caps;letter-spacing:.04em;font-weight:700;font-size:14px}
${S} .skill-cell .bar{width:92%;height:10px;margin-top:3px}
/* ---- quest journal: manuscript leaf ---- */
${S} .quest-list{display:flex;flex-direction:column;gap:16px}
${S} .quest{padding:6px 6px 6px 22px;background:repeating-linear-gradient(transparent 0 25px,rgba(84,57,42,.22) 25px 26px);position:relative;border-left:2px double var(--ink2);line-height:26px}
${S} .quest::before{content:"";position:absolute;left:4px;top:8px;bottom:8px;width:2px;background:var(--rub);opacity:.55}
${S} .quest-title{font:700 21px/30px ${FONT};margin:0;color:var(--ink);font-variant:small-caps;letter-spacing:.04em}
${S} .quest-title::first-letter{float:left;font:700 46px/38px ${FONT};color:var(--rub);margin:2px 8px 0 -2px;padding:3px 4px 2px;border:2px solid var(--ink);background:rgba(160,138,66,.35);text-shadow:1px 1px 0 var(--brass)}
${S} .quest-desc{margin:0 0 4px;font-style:italic;font-size:15px;line-height:26px}
${S} .steps{list-style:none;margin:0;padding:0;clear:both}
${S} .steps li{position:relative;padding-left:26px;font-size:15px;line-height:26px;color:var(--ink2)}
${S} .steps li::before{content:"";position:absolute;left:3px;top:7px;width:11px;height:11px;border:2px solid var(--ink2);background:transparent}
${S} .steps li.done{color:#6a5e48;text-decoration:line-through;text-decoration-color:var(--rub)}
${S} .steps li.done::before{background:var(--ink2);box-shadow:inset 0 0 0 2px var(--pa)}
${S} .steps li.now{font-weight:700;color:var(--ink)}
${S} .steps li.now::before{border-color:var(--rub);background:var(--rub);transform:rotate(45deg) scale(.8)}
/* ---- dialogue ---- */
${S} .dialog{left:6px;right:6px;bottom:6px;gap:0;align-items:flex-end}
${S} .dialog canvas.portrait{flex:none;width:96px;margin-right:-6px;z-index:2;background:var(--paper2),var(--pa2);background-size:128px;border:3px solid var(--ink);box-shadow:inset 0 0 0 2px rgba(255,244,210,.35),0 3px 0 rgba(10,6,2,.55);padding:4px 2px 0;border-radius:2px 2px 0 0}
${S} .dialog-box{background:var(--frame) 0 0/21px 21px no-repeat,var(--frame) 100% 0/21px 21px no-repeat,var(--frame) 0 100%/21px 21px no-repeat,var(--frame) 100% 100%/21px 21px no-repeat,var(--paper) 0 0/128px 128px,var(--pa);image-rendering:pixelated;border:3px solid var(--ink);padding:12px 14px 10px;box-shadow:inset 0 0 0 5px var(--pa),inset 0 0 0 6px var(--ink2),0 0 24px rgba(0,0,0,.6);position:relative;z-index:10}
${S} .dialog-box .name{display:block;font:700 18px ${FONT};font-variant:small-caps;letter-spacing:.06em;color:var(--rub);border-bottom:1px solid var(--ink);margin-bottom:4px}
${S} .dialog-box .text{margin:0;font-style:italic;font-size:16px;line-height:1.35}
${S} .choices{gap:5px;margin-top:8px}
${S} .choices .btn{text-align:left;font-weight:400;font-size:15px;background:transparent;border:0;border-top:1px dotted var(--ink2);box-shadow:none;padding-left:22px;position:relative;border-radius:0;min-height:42px;text-shadow:none}
${S} .choices .btn::before{content:"";position:absolute;left:6px;top:50%;width:8px;height:8px;margin-top:-4px;background:var(--rub);transform:rotate(45deg);border:1px solid var(--ink)}
/* ---- shop ledger ---- */
${S} .rows{gap:0}
${S} .row-item{padding:4px 2px;gap:8px;border-bottom:1px solid rgba(42,28,20,.5);background:linear-gradient(90deg,rgba(255,244,210,.18),transparent);min-height:62px}
${S} .row-item .name{font:700 16px ${FONT}}
${S} .row-item .desc{font-size:13px;font-style:italic;opacity:1;color:var(--ink2)}
${S} .price{display:flex;align-items:center;gap:3px;font:700 16px ${FONT};min-width:50px;justify-content:flex-end;color:var(--ink)}
${S} .price canvas.icon.tiny{width:24px;height:24px}
${S} .row-item.cant .price{color:var(--rub);text-decoration:line-through}
${S} .row-item.cant canvas.icon{opacity:.6}
${S} .row-item .btn.small{min-width:56px;min-height:44px}
/* ---- workbench ---- */
${S} .wb-body{gap:10px}
${S} .recipes{gap:4px}
${S} .recipe{background:transparent;border:0;border-bottom:1px dotted var(--ink2);font:700 15px ${FONT};color:var(--ink);min-height:56px;padding:2px 4px;width:100%;position:relative}
${S} .recipe .rname{flex:1;text-align:left}
${S} .recipe .rlvl{font-size:13px;color:var(--ink2);font-weight:400}
${S} .recipe.sel{background:rgba(150,47,34,.14);border:2px solid var(--rub);border-radius:2px;box-shadow:inset 0 0 0 1px rgba(255,244,210,.5)}
${S} .detail{padding:8px 10px;background:var(--paper2),var(--pa2);background-size:128px;border:2px solid var(--ink);box-shadow:inset 0 0 0 2px rgba(255,244,210,.3);display:flex;flex-direction:column;gap:6px}
${S} .dname{margin:0;font:700 19px ${FONT};font-variant:small-caps;color:var(--rub2);border-bottom:1px solid var(--ink)}
${S} .req{display:flex;align-items:center;gap:6px;font-size:15px;padding-left:2px}
${S} .req.ok{color:#2f4a22}
${S} .req.ok::after{content:"";width:10px;height:6px;border-left:3px solid #2f6a22;border-bottom:3px solid #2f6a22;transform:rotate(-45deg);margin-left:auto;margin-right:6px}
${S} .req.miss{color:var(--rub)}
${S} .req.miss::after{content:"";width:12px;height:12px;margin-left:auto;margin-right:4px;background:linear-gradient(45deg,transparent 43%,var(--rub) 43% 57%,transparent 57%),linear-gradient(-45deg,transparent 43%,var(--rub) 43% 57%,transparent 57%)}
${S} .dxp{margin:0;font-size:13px;font-style:italic;color:var(--ink2)}
${S} .bar.progress{height:18px}
/* ---- toasts / settings / character ---- */
${S} .toast-demo{gap:10px}
${S} .toast,.lab-toast .toast{background:var(--paper),var(--pa);background-size:128px;border:2px solid var(--ink);border-left:8px solid var(--rub);border-radius:2px;padding:10px 12px;color:var(--ink);font:italic 700 15px ${FONT};box-shadow:0 3px 0 rgba(10,6,2,.55)}
${S} .set-row{border-bottom:1px dotted var(--ink2);font-size:16px}
${S} input.switch{appearance:none;-webkit-appearance:none;width:52px;height:28px;border:2px solid var(--ink);background:var(--pa2);border-radius:2px;position:relative;margin:0;box-shadow:inset 0 2px 0 rgba(30,18,8,.35)}
${S} input.switch::after{content:"";position:absolute;left:2px;top:2px;width:20px;height:20px;background:var(--seal) center/22px no-repeat;filter:grayscale(1) brightness(.8);transition:left .15s}
${S} input.switch:checked{background:#c9b680}
${S} input.switch:checked::after{left:26px;filter:none}
${S} input.slider{appearance:none;-webkit-appearance:none;width:55%;height:26px;background:transparent}
${S} input.slider::-webkit-slider-runnable-track{height:4px;background:var(--ink);border-radius:0}
${S} input.slider::-webkit-slider-thumb{-webkit-appearance:none;width:26px;height:26px;margin-top:-11px;background:var(--seal) center/26px no-repeat}
${S} .charinfo{display:flex;gap:14px;align-items:flex-start;flex-wrap:wrap}
${S} .charinfo dl.bonus{flex:1 1 150px}
@media (max-width:360px){${S} .panel-title{font-size:18px}}
`;
