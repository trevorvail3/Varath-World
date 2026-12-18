/** Style B — refined minimalist interface: near-black translucent panels, hairline teal borders, thin-stroke icons, solid 4px bars, single accent underline for selection. */
import { Px, toDataURL } from "../kit.ts";

const SERIF = `ui-serif, "Iowan Old Style", "Palatino Linotype", Palatino, Georgia, serif`;
export const FONT = `ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", sans-serif`;

const RULES = `
@ { --line:#2f4b53; --line2:#1d3037; --ink:#d3dfd9; --dim:#86a09c; --faint:#52696b; --acc:#e2792b; --gold:#e3bf72; --ok:#8bbdb6; --miss:#e0795a; --bg:rgba(7,13,17,.95); --bg2:rgba(255,255,255,.028); color:var(--ink); font-size:14px; line-height:1.4; letter-spacing:.01em; -webkit-font-smoothing:antialiased }
@ button { font-family:inherit; color:inherit; -webkit-tap-highlight-color:transparent }
@ .icon { image-rendering:pixelated; flex:none }
@ canvas.icon.tiny { width:16px; height:16px }
@ canvas.icon.head-icon { width:16px; height:16px; opacity:.85 }

@ .btn { min-height:44px; padding:0 16px; background:var(--bg2); border:1px solid var(--line); border-radius:0; font-size:14px; letter-spacing:.06em; color:var(--ink); text-align:center }
@ .btn:active { background:rgba(255,255,255,.08) }
@ .btn.primary { border-color:var(--acc); color:#f3d8a4; background:rgba(226,121,43,.1) }
@ .btn.primary:active { background:rgba(226,121,43,.28) }
@ .btn:disabled { opacity:.38 }
@ .btn.small { min-height:44px; min-width:44px; padding:0 14px }
@ .btn.big { width:100%; min-height:48px; margin-top:12px; font-variant:small-caps; font-size:16px; letter-spacing:.2em }
@ .btn.close { border-color:transparent; background:transparent; padding:0 }
@ .btn.close .icon { width:16px; height:16px }

/* HUD */
@ .vitals { padding:9px 12px 8px; background:var(--bg); border:1px solid var(--line); min-width:164px }
@ .hud-name { font-family:${SERIF}; font-variant:small-caps; letter-spacing:.2em; font-size:14px; font-weight:400; color:#b5c2b4; display:block; padding-bottom:3px; border-bottom:1px solid var(--line2) }
@ .bar { height:4px; margin:16px 0 4px 24px; background:#15262c; display:block; position:relative }
@ .bar .icon.tiny { position:absolute; left:-24px; top:-6px }
@ .bar .fill { display:block; height:100%; background:#879a95 }
@ .bar.hp .fill { background:#d6592b }
@ .bar.mana .fill { background:#4f98a4 }
@ .bar .bar-n { position:absolute; right:0; top:-16px; font-size:11px; color:var(--dim); letter-spacing:.08em }
@ .bar.progress { margin:14px 0 4px 0 }
@ .bar.progress .fill { background:var(--acc) }
@ .gold { display:flex; align-items:center; gap:6px; margin-top:8px; color:var(--gold); font-size:14px; letter-spacing:.08em }
@ .gold .icon { width:16px; height:16px }
@ .quick { gap:4px }
@ .quick-btn { background:var(--bg); border:1px solid var(--line); padding:0; display:flex; align-items:center; justify-content:center }
@ .quick-btn .icon { width:32px; height:32px }

/* panels */
@ .panel { background:var(--bg) var(--b-grain); background-size:auto, 4px 4px; border:1px solid var(--line); box-shadow:0 12px 40px rgba(0,0,0,.55); backdrop-filter:blur(2px) }
@ .panel-head { padding:2px 4px 2px 16px; border-bottom:1px solid var(--line); gap:10px; min-height:48px }
@ .panel-title { font-family:${SERIF}; font-variant:small-caps; text-transform:lowercase; letter-spacing:.2em; font-size:17px; font-weight:400; color:#c4d0c6 }
@ .panel-body { padding:14px 16px 16px }

/* inventory */
@ .grid-slots { gap:6px; grid-template-columns:repeat(5,1fr) }
@ .pack { gap:12px }
@ .pack-side { order:-1 }
@ .slot { background:var(--bg2); border:1px solid var(--line2); color:var(--ink); border-radius:0; min-height:52px; aspect-ratio:1 }
@ .slot.empty { background:transparent; border-color:#142228 }
@ .slot.sel { border-color:var(--line); box-shadow:inset 0 -2px 0 var(--acc) }
@ .slot .icon { width:32px; height:32px }
@ .slot .icon.ghost { opacity:.22 }
@ .qty { font-size:11px; color:var(--gold); left:4px; top:3px }
@ .pack-side { display:flex; flex-direction:column; gap:10px }
@ .tooltip { display:grid; grid-template-columns:40px 1fr; column-gap:10px; row-gap:2px; padding:12px 12px 10px; background:rgba(255,255,255,.025); border:1px solid var(--line2); border-left:2px solid var(--line) }
@ .tooltip .icon { grid-row:1/3; width:32px; height:32px; margin-top:2px }
@ .tip-name { font-family:${SERIF}; font-weight:400; font-size:16px; color:#d6e0d4; letter-spacing:.03em }
@ .tooltip p { margin:0; grid-column:2 }
@ .tip-desc { font-size:13px; color:var(--dim); line-height:1.45 }
@ .tip-stats { font-size:13px; color:var(--gold); letter-spacing:.04em; margin-top:4px !important }
@ .tip-price { font-size:12px; color:var(--faint); letter-spacing:.08em; text-transform:uppercase }

/* equipment */
@ .gear { gap:14px; align-items:stretch }
@ .paperdoll { background:#0a1317; border:1px solid var(--line2); padding:14px 16px 0; position:relative; display:flex; align-items:flex-end; min-height:132px }
@ .paperdoll::after { content:""; position:absolute; left:10px; right:10px; bottom:12px; height:1px; background:var(--line2) }
@ .figure, @ .portrait { image-rendering:pixelated }
@ canvas.figure { width:96px; margin-bottom:11px; position:relative; z-index:1 }
@ .gear-slots { grid-template-columns:repeat(2,56px); gap:6px }
@ .gear-slot { min-height:56px; aspect-ratio:1 }
@ .bonus { margin:0; display:grid; grid-template-columns:1fr auto; flex:1 1 140px; align-content:start; align-self:flex-start }
@ .bonus dt, @ .bonus dd { margin:0; padding:9px 0; border-bottom:1px solid var(--line2); font-size:13px }
@ .bonus dt { color:var(--dim); letter-spacing:.1em; text-transform:uppercase; font-size:12px; align-self:center }
@ .bonus dd { text-align:right; color:#d6e0d4; font-family:${SERIF}; font-size:15px }

/* skills */
@ .skill-grid { gap:6px }
@ .skill-cell { background:var(--bg2); border:1px solid var(--line2); padding:10px 6px 9px; align-items:center; gap:2px }
@ .skill-cell .icon { width:32px; height:32px }
@ .skill-cell .lvl { font-family:${SERIF}; font-size:18px; color:#d6e0d4; font-weight:400; right:7px; top:4px }
@ .sk-name { font-size:12px; letter-spacing:.1em; text-transform:uppercase; color:var(--dim); margin-top:3px }
@ .skill-cell .bar { margin:8px 0 0; width:84% ; height:3px }
@ .skill-cell .bar .fill { background:#4f98a4 }

/* quests */
@ .quest-list { display:flex; flex-direction:column; gap:18px }
@ .quest { border-left:1px solid var(--line); padding:0 0 0 14px }
@ .quest-title { margin:0 0 4px; font-family:${SERIF}; font-variant:small-caps; letter-spacing:.14em; font-weight:400; font-size:17px; color:#d6e0d4 }
@ .quest-desc { margin:0 0 10px; color:var(--dim); font-size:13px; line-height:1.5 }
@ .steps { list-style:none; margin:0; padding:0; display:flex; flex-direction:column; gap:7px }
@ .steps li { position:relative; padding-left:20px; font-size:14px; color:var(--faint) }
@ .steps li::before { content:""; position:absolute; left:2px; top:.45em; width:7px; height:7px; border:1px solid var(--faint) }
@ .steps li.done { text-decoration:line-through; text-decoration-color:var(--faint) }
@ .steps li.done::before { background:var(--faint) }
@ .steps li.now { color:#e6efe6 }
@ .steps li.now::before { border-color:var(--acc); background:var(--acc) }

/* dialogue */
@ .dialog { background:var(--bg) var(--b-grain); background-size:auto, 4px 4px; border:1px solid var(--line); gap:0; align-items:flex-end; box-shadow:0 -8px 32px rgba(0,0,0,.5) }
@ canvas.portrait { width:120px; height:130px; flex:none; align-self:flex-end; margin:12px 0 12px 12px; background:#0a1317; border:1px solid var(--line2); image-rendering:pixelated }
@ .dialog-box { padding:12px 14px 10px }
@ .dialog-box .name { display:inline-block; font-family:${SERIF}; font-variant:small-caps; letter-spacing:.2em; font-weight:400; font-size:15px; color:var(--gold); padding-bottom:3px; border-bottom:1px solid var(--acc) }
@ .dialog-box .text { margin:9px 0 6px; font-size:15px; line-height:1.55; color:#dbe5dc }
@ .choices { gap:0; margin-top:6px }
@ .choices .btn { text-align:left; background:transparent; border:0; border-top:1px solid var(--line2); min-height:44px; padding:0 4px 0 22px; position:relative; font-size:14px; letter-spacing:.03em; color:#c4d0c6 }
@ .choices .btn::before { content:""; position:absolute; left:6px; top:50%; margin-top:-4px; width:0; height:0; border-left:6px solid var(--acc); border-top:4px solid transparent; border-bottom:4px solid transparent }

/* tabs / shop / workbench */
@ .tabs { gap:0; border-bottom:1px solid var(--line2); margin-bottom:10px }
@ .tab { background:transparent; border:0; border-bottom:2px solid transparent; color:var(--dim); font-variant:small-caps; letter-spacing:.2em; font-size:15px; min-height:44px; margin-bottom:-1px }
@ .tab.on { color:#eef4ea; border-bottom-color:var(--acc) }
@ .rows { gap:0 }
@ .row-item { gap:12px; padding:6px 0; border-bottom:1px solid var(--line2); min-height:56px }
@ .row-item .icon { width:32px; height:32px }
@ .row-item .name { font-size:15px; font-weight:400; color:#dbe5dc }
@ .row-item .desc { font-size:12px; color:var(--dim); letter-spacing:.03em }
@ .price { display:flex; align-items:center; gap:5px; color:var(--gold); font-size:14px; min-width:44px; justify-content:flex-end }
@ .price .icon { width:16px; height:16px }
@ .row-item.cant { opacity:.5 }
@ .row-item.cant .price { color:var(--miss) }
@ .row-item .btn { min-width:60px; padding:0 12px }
@ .recipes { gap:4px }
@ .recipe { background:var(--bg2); border:1px solid var(--line2); color:var(--ink); gap:10px; min-height:52px; padding:4px 10px; font-size:14px }
@ .recipe .icon { width:32px; height:32px }
@ .recipe .rname { flex:1; line-height:1.25 }
@ .recipe .rlvl { color:var(--faint); font-size:12px; letter-spacing:.08em; white-space:nowrap }
@ .recipe.sel { border-color:var(--line); box-shadow:inset 0 -2px 0 var(--acc) }
@ .detail { padding:2px 0 0 4px }
@ .dname { margin:0 0 8px; font-family:${SERIF}; font-variant:small-caps; letter-spacing:.14em; font-weight:400; font-size:18px; color:#e2ebe0 }
@ .reqs { gap:0; margin:0 }
@ .req { display:flex; align-items:center; gap:8px; padding:7px 0; border-bottom:1px solid var(--line2); font-size:14px }
@ .req .icon { width:16px; height:16px }
@ .req.ok { color:var(--ok) }
@ .req.miss { color:var(--miss) }
@ .req.miss::after { content:""; margin-left:auto; width:8px; height:8px; border:1px solid var(--miss) }
@ .req.ok::after { content:""; margin-left:auto; width:8px; height:8px; background:var(--ok) }
@ .dxp { margin:10px 0 0; font-size:12px; color:var(--dim); letter-spacing:.1em; text-transform:uppercase }

/* toasts, settings */
@ .toast-demo { gap:8px }
@ .toast { background:rgba(7,13,17,.96); border:1px solid var(--line2); border-left:2px solid var(--acc); padding:11px 14px; font-size:14px; color:#dbe5dc }
@ .set-row { border-bottom:1px solid var(--line2); font-size:15px; color:#cfdcd4; gap:16px }
@ .switch { -webkit-appearance:none; appearance:none; width:40px; height:20px; border:1px solid var(--line); background:transparent; position:relative; margin:0; flex:none }
@ .switch::after { content:""; position:absolute; left:3px; top:3px; width:12px; height:12px; background:var(--faint) }
@ .switch:checked { border-color:var(--acc) }
@ .switch:checked::after { left:23px; background:var(--acc) }
@ .slider { -webkit-appearance:none; appearance:none; flex:1; max-width:60%; height:44px; background:transparent; margin:0 }
@ .slider::-webkit-slider-runnable-track { height:2px; background:var(--line) }
@ .slider::-webkit-slider-thumb { -webkit-appearance:none; width:10px; height:22px; background:#b5c2b4; margin-top:-10px; border:0 }
@ .charinfo { display:flex; gap:14px; align-items:flex-start; flex-wrap:wrap }
@ .charinfo .figure { width:96px; background:#0a1317; border:1px solid var(--line2); padding:12px 14px 6px; box-sizing:content-box }
`;

export const uiCss = (): string => RULES.replace(/@ /g, '.lab-ui[data-style="b"] ').replace(/^\.lab-ui\[data-style="b"\] \{/m, '.lab-ui[data-style="b"] {');
export function uiVars(): Record<string, string> {
  const g = new Px(4, 4); g.set(0, 0, "rgba(255,255,255,0.045)"); g.set(2, 2, "rgba(255,255,255,0.03)");
  return { "--b-grain": `url(${toDataURL(g.c)})` };
}
