/** Style C UI theme: dense, information-efficient tan/stone panels, dark brown double borders, rivets, folder tabs, table rows. */
const SC = '.lab-ui[data-style="c"]';
const rules = String.raw`
^{--tan:#d6c297;--tan2:#bda676;--tan3:#a28b5c;--stone:#b9b2a2;--dk:#3b2715;--dk2:#563a20;--dk3:#2a1a0d;--ink:#2a1a0e;--yel:#ffe45a;--ok:#1f7a2a;--bad:#b02a22;--rv:#c7ccd3;--rv2:#6e7682;
  font:600 14px/1.25 "Trebuchet MS","Segoe UI",Verdana,system-ui,sans-serif;color:var(--ink);letter-spacing:.01em}
^ *{box-sizing:border-box}
^ canvas.icon{image-rendering:pixelated;width:32px;height:32px}
^ canvas.icon.tiny{width:16px;height:16px}
^ canvas.icon.ghost{opacity:.38;filter:grayscale(1) brightness(.7)}
/* ---------- buttons ---------- */
^ .btn{font:800 14px/1 "Trebuchet MS","Segoe UI",Verdana,system-ui,sans-serif;color:var(--ink);background:var(--stone);border:2px solid var(--dk);border-bottom-width:5px;border-radius:4px;box-shadow:inset 0 2px 0 #e8e2d4,inset 0 -2px 0 #8c8574;min-height:44px;padding:0 14px;text-shadow:0 1px 0 rgba(255,255,255,.45);transition:none;-webkit-tap-highlight-color:transparent}
^ .btn:active{border-bottom-width:2px;transform:translateY(3px);box-shadow:inset 0 2px 0 #8c8574;background:#a9a291}
^ .btn.small{min-height:40px;min-width:40px;padding:0 10px}
^ .btn.primary{background:#e6b830;color:#2a1a0e;box-shadow:inset 0 2px 0 #fff0a0,inset 0 -2px 0 #b08418}
^ .btn.primary:active{background:#c89a1e}
^ .btn.primary.big{width:100%;min-height:48px;font-size:16px;margin-top:8px;text-transform:uppercase;letter-spacing:.08em}
^ .btn:disabled{background:#8d8678;color:#5a5446;box-shadow:inset 0 2px 0 #a39c8c;border-color:#5a4630;text-shadow:none}
^ .btn.close{min-height:44px;min-width:44px;padding:0;display:flex;align-items:center;justify-content:center}
^ .btn.close canvas.icon{width:32px;height:32px}
^ .btn.quick-btn{width:48px;min-height:48px;padding:0;display:flex;align-items:center;justify-content:center;background:var(--tan2);border-width:3px;border-bottom-width:5px;box-shadow:inset 0 2px 0 #e6d6ae,inset 0 -2px 0 #8c7448}
/* ---------- HUD ---------- */
^ .hud-name{font:900 15px "Trebuchet MS",Verdana,sans-serif;color:var(--yel);text-shadow:1px 1px 0 #000,-1px 1px 0 #000,1px -1px 0 #000,-1px -1px 0 #000;letter-spacing:.04em}
^ .vitals{background:rgba(43,28,14,.86);border:3px solid var(--dk3);border-radius:4px;padding:5px 7px 6px;gap:4px;box-shadow:0 0 0 2px #8a6c44,inset 0 0 0 1px #6a5030;min-width:164px}
^ .bar{height:18px;background:#1a0f08;border:2px solid #000;border-radius:2px}
^ .bar .fill{background:#d03a30;box-shadow:inset 0 3px 0 #f4806c,inset 0 -3px 0 #8a2018}
^ .bar.mana .fill{background:#2f84e0;box-shadow:inset 0 3px 0 #7cc0ff,inset 0 -3px 0 #1c4f9c}
^ .bar canvas.icon.tiny{position:absolute;left:-2px;top:-2px;width:16px;height:16px}
^ .bar-n{color:#fff;font:900 12px sans-serif;text-shadow:1px 1px 0 #000,-1px 1px 0 #000,1px -1px 0 #000,-1px -1px 0 #000;right:5px;line-height:1}
^ .gold{gap:5px;color:var(--yel);font:900 14px "Trebuchet MS",sans-serif;text-shadow:1px 1px 0 #000,-1px 1px 0 #000,1px -1px 0 #000,-1px -1px 0 #000}
^ .gold canvas.icon{width:16px;height:16px}
/* ---------- panel frame ---------- */
^ .panel{background:var(--tan);border:3px solid var(--dk);border-radius:5px;box-shadow:0 0 0 2px #8a6c44,0 0 0 4px var(--dk3),0 6px 0 4px rgba(0,0,0,.35),inset 0 0 0 2px var(--tan2);
  background-image:linear-gradient(var(--rv),var(--rv)),linear-gradient(var(--rv),var(--rv)),linear-gradient(var(--rv),var(--rv)),linear-gradient(var(--rv),var(--rv));background-repeat:no-repeat;background-size:5px 5px;background-position:5px 5px,calc(100% - 5px) 5px,5px calc(100% - 5px),calc(100% - 5px) calc(100% - 5px);padding:0 0 8px}
^ .panel-head{background:var(--dk2);border-bottom:3px solid var(--dk3);margin:0;padding:5px 8px 5px 12px;min-height:48px;border-radius:2px 2px 0 0;box-shadow:inset 0 2px 0 #7a5630}
^ .panel-title{font:900 17px "Trebuchet MS",Verdana,sans-serif;color:var(--yel);text-shadow:1px 1px 0 #000,-1px 1px 0 #000,1px -1px 0 #000,-1px -1px 0 #000;letter-spacing:.05em;text-transform:uppercase}
^ .panel-head canvas.head-icon{width:32px;height:32px}
^ .panel-body{padding:8px 10px 4px;scrollbar-width:thin;scrollbar-color:var(--dk2) var(--tan2)}
/* ---------- inventory ---------- */
^ .grid-slots{gap:3px;grid-auto-rows:48px;background:#3f2c18;padding:4px;border:2px solid var(--dk3);border-radius:3px;box-shadow:inset 0 2px 0 #1e1309}
^ .slot{aspect-ratio:auto;height:48px;min-height:48px;background:#5a4528;border:2px solid #2e1f10;border-radius:2px;box-shadow:inset 2px 2px 0 #3a2a16,inset -2px -2px 0 #7a6240;min-height:46px;cursor:pointer}
^ .slot.empty{background:#4d3a21}
^ .slot.sel{outline:3px solid var(--yel);outline-offset:-3px;background:#6c5230}
^ .slot:active{background:#7a5e36}
^ .slot canvas.icon{width:32px;height:32px}
^ .qty{left:3px;top:2px;color:var(--yel);font:900 12px sans-serif;text-shadow:1px 1px 0 #000,-1px 1px 0 #000,1px -1px 0 #000,-1px -1px 0 #000;line-height:1}
^ .pack-side{display:flex;gap:8px;align-items:stretch}
^ .pack-side .tooltip{flex:1}
^ .pack-side .btn{align-self:flex-end;min-width:76px}
^ .pack>.gold{align-self:flex-end;background:var(--dk2);border:2px solid var(--dk3);padding:3px 8px;border-radius:3px}
/* ---------- tooltip ---------- */
^ .tooltip{display:grid;grid-template-columns:34px 1fr;column-gap:8px;background:#2b1c0e;color:#fff;border:2px solid var(--dk3);box-shadow:0 0 0 2px #8a6c44,inset 0 0 0 1px #5a4026;border-radius:3px;padding:7px 9px;text-shadow:1px 1px 0 #000}
^ .tooltip canvas.icon{grid-row:1/3;align-self:start}
^ .tip-name{color:var(--yel);font:900 14px "Trebuchet MS",sans-serif;align-self:center}
^ .tip-desc{grid-column:1/3;margin:5px 0 0;font:600 13px/1.3 "Trebuchet MS",sans-serif;color:#f1ead6}
^ .tip-stats{grid-column:1/3;margin:4px 0 0;color:#8cf08c;font:800 13px "Trebuchet MS",sans-serif}
^ .tip-price{grid-column:1/3;margin:3px 0 0;color:#ffd05a;font:700 12px "Trebuchet MS",sans-serif}
/* ---------- tabs (file folder) ---------- */
^ .tabs{gap:2px;margin:0 0 -3px;position:relative;z-index:1;padding:0 4px}
^ .tab{flex:0 1 auto;min-width:76px;min-height:40px;font:800 14px "Trebuchet MS",Verdana,sans-serif;color:#3b2715;background:var(--tan3);border:2px solid var(--dk);border-bottom:0;border-radius:7px 7px 0 0;padding:0 14px;box-shadow:inset 0 2px 0 #c8b184;margin-top:4px;cursor:pointer}
^ .tab.on{background:var(--tan);color:var(--dk3);margin-top:0;min-height:44px;box-shadow:inset 0 3px 0 #f0e2b8;position:relative}
^ .tab.on::after{content:"";position:absolute;left:0;right:0;bottom:-3px;height:4px;background:var(--tan)}
^ .shop,^ .workbench{display:flex;flex-direction:column}
/* ---------- table rows (shop) ---------- */
^ .rows{gap:0;border:3px solid var(--dk);background:var(--tan2);border-radius:0 3px 3px 3px;box-shadow:inset 0 0 0 1px var(--tan3)}
^ .row-item{display:grid;grid-template-columns:36px 1fr 62px 62px;align-items:center;gap:6px;min-height:50px;padding:3px 6px;background:var(--tan);border-bottom:2px solid var(--tan3)}
^ .row-item:nth-child(even){background:#cdb888}
^ .row-item>canvas.icon{width:36px;height:36px;background:#4f3b22;border:2px solid #2e1f10;padding:1px}
^ .row-item .price canvas.icon{width:16px;height:16px;background:none;border:0;padding:0}
^ .row-item .name{font:800 14px "Trebuchet MS",sans-serif;color:var(--dk3);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
^ .row-item .desc{font:600 12px "Trebuchet MS",sans-serif;color:#5a4426;opacity:1;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
^ .row-item .price{display:flex;justify-content:flex-end;align-items:center;gap:3px;font:900 14px "Trebuchet MS",sans-serif;color:#6a4a08;font-variant-numeric:tabular-nums}
^ .row-item.cant .price{color:var(--bad)}
^ .row-item.cant{opacity:.9}
^ .row-item .btn.small{min-height:40px;min-width:0;width:100%;padding:0}
^ .shop>.gold{align-self:flex-end;margin-top:6px;background:var(--dk2);border:2px solid var(--dk3);padding:3px 8px;border-radius:3px}
/* ---------- workbench ---------- */
^ .wb-body{display:flex;gap:8px;flex-wrap:wrap;border:3px solid var(--dk);background:var(--tan2);padding:6px;border-radius:0 3px 3px 3px}
^ .recipes{gap:0;border:2px solid var(--dk3);background:var(--tan)}
^ .recipe{display:grid;grid-template-columns:38px 1fr auto;gap:6px;align-items:center;min-height:48px;padding:2px 6px;border:0;border-bottom:2px solid var(--tan3);background:var(--tan);color:var(--dk3);font:800 13px "Trebuchet MS",sans-serif;cursor:pointer;width:100%}
^ .recipe:nth-child(even){background:#cdb888}
^ .recipe canvas.icon{width:32px;height:32px;background:#4f3b22;border:2px solid #2e1f10}
^ .recipe .rname{text-align:left}
^ .recipe .rlvl{font:900 12px "Trebuchet MS",sans-serif;color:#fff;background:var(--dk2);padding:3px 6px;border-radius:2px;text-shadow:1px 1px 0 #000;font-variant-numeric:tabular-nums}
^ .recipe.sel{background:#f3dc7a;outline:3px solid var(--dk);outline-offset:-3px}
^ .detail{background:var(--tan);border:2px solid var(--dk3);padding:8px;box-shadow:inset 0 0 0 2px var(--tan2)}
^ .dname{margin:0 0 6px;font:900 16px "Trebuchet MS",sans-serif;color:var(--dk3);border-bottom:2px solid var(--dk);padding-bottom:4px}
^ .reqs{gap:2px}
^ .req{display:flex;align-items:center;gap:6px;min-height:28px;padding:2px 6px;font:800 13px "Trebuchet MS",sans-serif;background:#c7b184;border-left:6px solid var(--ok);font-variant-numeric:tabular-nums}
^ .req.ok{color:var(--ok)}
^ .req.miss{color:var(--bad);border-left-color:var(--bad);background:#d8b9a0}
^ .dxp{margin:6px 0;font:700 13px "Trebuchet MS",sans-serif;color:#4a361c}
^ .bar.progress{height:20px;background:#1a0f08;border:2px solid #000}
^ .bar.progress .fill{background:#e6b830;box-shadow:inset 0 3px 0 #fff0a0,inset 0 -3px 0 #a87a14}
/* ---------- skills ---------- */
^ .skill-grid{gap:5px;grid-template-columns:repeat(3,1fr)}
^ .skill-cell{display:grid;grid-template-columns:34px 1fr;grid-template-rows:auto auto auto;column-gap:6px;align-items:center;background:#4a3720;border:2px solid var(--dk3);box-shadow:inset 0 0 0 2px #6e5430,inset 0 2px 0 2px #7e6238;padding:5px 5px 6px;min-height:58px;border-radius:3px;position:relative}
^ .skill-cell canvas.icon{grid-row:1/3;width:32px;height:32px}
^ .skill-cell .lvl{position:static;grid-column:2;grid-row:1;justify-self:end;font:900 18px "Trebuchet MS",sans-serif;color:var(--yel);text-shadow:1px 1px 0 #000,-1px 1px 0 #000,1px -1px 0 #000,-1px -1px 0 #000;font-variant-numeric:tabular-nums;line-height:1}
^ .skill-cell .sk-name{grid-column:2;grid-row:2;justify-self:end;font:700 11px "Trebuchet MS",sans-serif;color:#efe4c4;text-shadow:1px 1px 0 #000;white-space:nowrap;letter-spacing:0}
^ .skill-cell .bar.xp{grid-column:1/3;grid-row:3;height:7px;margin-top:4px;border:1px solid #000;background:#1a0f08;width:100%}
^ .skill-cell .bar.xp .fill{background:#4cc84c;box-shadow:inset 0 2px 0 #9cf09c}
/* ---------- equipment ---------- */
^ .gear{gap:8px;align-items:stretch}
^ .paperdoll{background:#4c5a6a;border:3px solid var(--dk3);box-shadow:inset 0 0 0 2px #6a7a8c;border-radius:3px;display:flex;align-items:flex-end;justify-content:center;width:150px;height:174px;padding:4px 0;position:relative;overflow:hidden}
^ .paperdoll::after{content:"";position:absolute;left:14px;right:14px;bottom:10px;height:8px;background:rgba(0,0,0,.3);border-radius:50%}
^ .paperdoll canvas.figure{width:132px;height:162px;position:relative;z-index:1;margin-bottom:-6px}
^ .gear-slots{grid-template-columns:repeat(2,52px);grid-auto-rows:52px;gap:6px;align-content:start}
^ .gear-slot{aspect-ratio:auto;min-height:52px}
^ .gear-slot.head{grid-column:1/3;justify-self:center;width:52px}
^ .bonus{display:grid;grid-template-columns:1fr auto;gap:0;margin:0;flex:1 1 130px;border:2px solid var(--dk3);background:var(--tan2);align-self:flex-start}
^ .bonus dt,^ .bonus dd{margin:0;padding:6px 8px;font:800 13px "Trebuchet MS",sans-serif;border-bottom:2px solid var(--tan3);color:var(--dk3)}
^ .bonus dd{text-align:right;color:#1b6a24;font-variant-numeric:tabular-nums;background:var(--tan)}
^ .bonus dt{background:var(--tan)}
^ .bonus dt:nth-of-type(even),^ .bonus dd:nth-of-type(even){background:#cdb888}
/* ---------- quests ---------- */
^ .quest-list{display:flex;flex-direction:column;gap:8px}
^ .quest{border:2px solid var(--dk3);background:var(--tan2);box-shadow:inset 0 0 0 2px var(--tan)}
^ .quest-title{margin:0;background:var(--dk2);color:var(--yel);font:900 14px "Trebuchet MS",sans-serif;padding:5px 8px;text-shadow:1px 1px 0 #000;letter-spacing:.03em}
^ .quest-desc{margin:0;padding:6px 8px 2px;font:600 13px/1.3 "Trebuchet MS",sans-serif;color:#3e2a14}
^ .steps{list-style:none;margin:0;padding:4px 6px 8px;display:flex;flex-direction:column;gap:2px}
^ .steps li{position:relative;padding:5px 6px 5px 28px;font:700 13px "Trebuchet MS",sans-serif;color:#4a361c;background:rgba(255,255,255,.18);min-height:30px}
^ .steps li::before{content:"";position:absolute;left:6px;top:7px;width:14px;height:14px;border:2px solid var(--dk3);background:#efe4c4}
^ .steps li.done{color:#5a6a50;text-decoration:line-through;background:transparent}
^ .steps li.done::before{background:var(--ok);box-shadow:inset 0 0 0 2px #d4f0c0}
^ .steps li.now{background:#f3dc7a;color:var(--dk3);font-weight:900;border:2px solid var(--dk);padding-left:26px}
^ .steps li.now::before{background:#e6b830;left:4px}
/* ---------- dialogue ---------- */
^ .dialog{left:6px;right:6px;bottom:6px;max-width:620px;gap:8px;align-items:stretch}
^ .dialog .portrait{width:102px;height:auto;align-self:flex-end;background:#4c5a6a;border:3px solid var(--dk3);box-shadow:0 0 0 2px #8a6c44,inset 0 0 0 2px #6a7a8c;padding:6px 4px 0;border-radius:3px}
^ .dialog-box{background:var(--tan);border:3px solid var(--dk);box-shadow:0 0 0 2px #8a6c44,0 0 0 4px var(--dk3),inset 0 0 0 2px var(--tan2);border-radius:4px;padding:8px 10px;color:var(--ink)}
^ .dialog-box .name{display:inline-block;background:var(--dk2);color:var(--yel);font:900 14px "Trebuchet MS",sans-serif;padding:3px 10px;margin:-14px 0 4px -6px;border:2px solid var(--dk3);text-shadow:1px 1px 0 #000;letter-spacing:.03em}
^ .dialog-box .text{margin:2px 0 4px;font:600 14px/1.35 "Trebuchet MS",sans-serif;color:var(--dk3)}
^ .choices{gap:4px}
^ .choices .btn{text-align:left;min-height:42px;border-bottom-width:4px;background:var(--stone);font-weight:800;padding-left:12px}
^ .choices .btn:nth-child(1){background:#f0d46a}
/* ---------- toasts / settings / character ---------- */
^ .toast,.lab-stage:has(^) .lab-toast .toast{background:#2b1c0e;color:#fff;border:3px solid var(--dk3);box-shadow:0 0 0 2px #8a6c44;border-radius:3px;font:800 14px "Trebuchet MS",sans-serif;text-shadow:1px 1px 0 #000;padding:8px 12px}
^ .toast-demo .toast:first-child{color:var(--yel)}
.lab-stage:has(^) .lab-log{font:800 13px "Trebuchet MS",sans-serif;text-shadow:1px 1px 0 #000,-1px 1px 0 #000,1px -1px 0 #000,-1px -1px 0 #000;color:#fff7d0}
^ .settings{border:2px solid var(--dk3);background:var(--tan2)}
^ .set-row{padding:4px 10px;min-height:48px;border-bottom:2px solid var(--tan3);background:var(--tan);font:800 14px "Trebuchet MS",sans-serif;color:var(--dk3)}
^ .set-row:nth-child(even){background:#cdb888}
^ input.switch{appearance:none;-webkit-appearance:none;width:52px;height:28px;background:#6a5a46;border:3px solid var(--dk3);border-radius:2px;position:relative;margin:0;flex:none;box-shadow:inset 0 2px 0 rgba(0,0,0,.4)}
^ input.switch::after{content:"";position:absolute;top:1px;left:1px;width:18px;height:18px;background:var(--stone);border:2px solid var(--dk3);box-shadow:inset 0 2px 0 #e8e2d4}
^ input.switch:checked{background:#2f9a3a}
^ input.switch:checked::after{left:25px;background:#f3dc7a}
^ input.slider{appearance:none;-webkit-appearance:none;height:26px;width:55%;background:transparent}
^ input.slider::-webkit-slider-runnable-track{height:10px;background:#3b2715;border:2px solid #000;border-radius:2px}
^ input.slider::-webkit-slider-thumb{-webkit-appearance:none;width:22px;height:26px;margin-top:-10px;background:var(--stone);border:3px solid var(--dk3);border-radius:2px;box-shadow:inset 0 2px 0 #e8e2d4}
^ .charinfo{display:flex;gap:10px;align-items:flex-start}
^ .charinfo canvas.figure{width:132px;height:162px;background:#4c5a6a;border:3px solid var(--dk3);box-shadow:inset 0 0 0 2px #6a7a8c;padding:6px 0 0}
^ .charinfo .bonus{flex:1}
^ .tip-demo{gap:8px}
@media (max-height:480px){
^ .panel{top:4px;bottom:4px}
^ .panel-head{min-height:42px;padding-top:2px;padding-bottom:2px}
^ .panel-body{padding-top:6px}
^ .grid-slots{grid-auto-rows:40px}
^ .slot{height:40px;min-height:40px}
^ .pack{flex-direction:row;align-items:flex-start}
^ .pack .grid-slots{flex:0 0 56%}
^ .pack-side{flex:1;flex-direction:column;min-width:0}
^ .pack-side .btn{align-self:stretch}
^ .pack>.gold{position:absolute;right:64px;top:8px}
^ .skill-grid{grid-template-columns:repeat(4,1fr)}
^ .dialog{bottom:2px}
}
`;
export const UI_CSS = rules.split("^").join(SC);
