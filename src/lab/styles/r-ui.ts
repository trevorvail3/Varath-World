/**
 * R interface: ONE fantasy interface language, two registers.
 *
 * FUNCTIONAL (HUD, pack, gear, skills, shop, workstations, tooltips, notices, settings, dialogue): walnut frame with brass corner plates and an inlay line,
 * an inset paper content area (ink on paper), embossed buttons with a real pressed state, gem bars, ribbon title. Organised like Style C (table rows,
 * folder tabs, dense stat blocks) but built from the same generated 9-slice art. Each trade keeps the foundations and changes materials:
 *   .trade-merchant warm leather + striped awning + price tags;  .trade-smith soot iron + ember inlay;  .trade-cook warm timber + herb-green inlay.
 * NARRATIVE (.panel.narrative, .discovery): leather-bound frame, aged vellum with a torn edge, ink serif type, illuminated drop-cap, ruled headings with
 * ornament, wax seal, marginalia. Parchment is never used for functional menus.
 *
 * DESIGN TOKENS (css custom properties on the .lab-ui[data-style] root; palette values come from cfg.pal, never random colours)
 *   --ink --ink-2        text on paper (>= 7:1 on --paper); --paper (inset) --paper-2 (cards) --paper-3 (tabs, chips) --edge (darkest outline)
 *   --w0..w4 --b1..b4    walnut ramp, brass ramp;  --cream (text on dark)  --accent (vermilion text on paper)  --ok/--bad (+ -ink, -bg)
 *   --vink --vink-2 --vaccent  ink, marginalia, drop-cap/rubric colour on vellum
 *   spacing --sp1..5 = 4 8 12 16 24 px; one native art pixel = 2 css px (all frames use border-width = 2 x slice); radii: none (corners are notched in the art)
 *   type  --t-xs 12 (labels, min) --t-sm 13 (body min) --t-md 14/15 --t-lg 17 (titles) --t-xl 22 (vellum headings); serif for titles and narrative, system sans for numbers and body
 *   states: default / hover (+brightness) / pressed (art swap + 2px nudge) / disabled (grey, no nudge) / selected (brass card or slot ring + heavier weight)
 *           / locked (hatched, padlock, "Needs n") / focus-visible (cream 2px ring on a dark 5px halo, ink ring on paper inputs)
 *   motion: stepped (steps()) micro-animations only; prefers-reduced-motion turns them all off.
 *   shapes carry meaning as well as colour: met/unmet requirement = tick/cross glyph, compare = up/down triangle, locked = padlock, selected = ring + weight.
 */
import type { StyleDef } from "../types.ts";
import type { RCfg } from "./r-cfg.ts";
import { artVars, toastUrl, tokens } from "./r-ui-art.ts";

const SERIF = `"Iowan Old Style","Palatino Linotype",Palatino,Georgia,serif`;
const SANS = `system-ui,-apple-system,"Segoe UI",Roboto,"Helvetica Neue",sans-serif`;

function build(cfg: RCfg): string {
  const S = `.lab-ui[data-style="${cfg.id}"]`; const t = tokens(cfg); const H = cfg.pal.hex;
  const pickC = (a: string[], i: number): string => a[i]!;
  const tokensCss = `${S}{--ink:${t.ink};--ink-2:${t.ink2};--paper:${t.paper};--paper-2:${t.paper2};--paper-3:${t.paper3};--paper-hi:${t.paperHi};--paper-lo:${t.paperLo};--edge:${t.edge};
--w0:${pickC(t.wood, 0)};--w1:${pickC(t.wood, 1)};--w2:${pickC(t.wood, 2)};--w3:${pickC(t.wood, 3)};--w4:${pickC(t.wood, 4)};--b1:${pickC(t.brass, 1)};--b2:${pickC(t.brass, 2)};--b3:${pickC(t.brass, 3)};--b4:${pickC(t.brass, 4)};
--cream:${t.cream};--cream-2:${H.plaster![3]!};--accent:${t.accent};--accent-hi:${t.accentHi};--ok:${t.ok};--ok-ink:${t.okInk};--ok-bg:${t.okBg};--bad:${t.bad};--bad-ink:${t.badInk};--bad-bg:${t.badBg};
--ok-lit:${H.leaf![4]!};--bad-lit:${H.bloomRed![4]!};--fire:${pickC(t.ember, 3)};--fire-d:${pickC(t.ember, 1)};--herb:${pickC(t.leaf, 3)};--herb-d:${pickC(t.leaf, 1)};
--vink:${t.vink};--vink-2:${t.vink2};--vaccent:${t.vaccent};--vel:${pickC(t.vel, 2)};--vel-d:${pickC(t.vel, 0)};--focus:${t.cream};
--sp1:4px;--sp2:8px;--sp3:12px;--sp4:16px;--sp5:24px;--t-xs:12px;--t-sm:13px;--t-md:15px;--t-lg:17px;--t-xl:22px;--serif:${SERIF};--sans:${SANS};
font:400 14px/1.35 ${SANS};color:var(--ink);-webkit-font-smoothing:none}`;
  const toastCss = `${S} .toast,.lab-toast ${S} .toast{border:solid transparent;border-width:10px;border-image:${toastUrl(cfg)} 5 fill/10px stretch;image-rendering:pixelated;color:var(--cream);font:600 14px/1.3 ${SANS};padding:2px 6px;text-shadow:0 1px 0 var(--edge);background:none;animation:r-pop .2s steps(3) both}`;
  const rules = String.raw`
^,^ *{box-sizing:border-box}
^ canvas{image-rendering:pixelated}
^ button{font-family:inherit;-webkit-tap-highlight-color:transparent}
^ button:focus-visible{outline:2px solid var(--focus);outline-offset:1px;box-shadow:0 0 0 5px var(--edge)}
^ input:focus-visible{outline:2px solid var(--ink);outline-offset:3px}
@keyframes r-pop{from{transform:translateY(8px);opacity:0}to{transform:none;opacity:1}}
@keyframes r-ember{50%{background-position:8px 0}}
@keyframes r-sheen{to{background-position:16px 0}}
/* ================= HUD ================= */
^ .hud-name{font:700 16px var(--serif);color:var(--cream);text-shadow:0 2px 0 var(--edge),0 0 3px var(--edge);letter-spacing:.04em}
^ .vitals{padding:0 4px 4px;gap:12px;min-width:172px;border:solid transparent;border-width:10px;border-image:var(--r-plate-s) 5 fill/10px stretch;background:var(--r-dark) 0 0/32px;background-clip:padding-box;filter:drop-shadow(0 3px 0 rgba(10,4,12,.5))}
^ canvas.icon.tiny{width:32px;height:32px}
^ .bar{height:20px;padding:0 0 0 30px;background:var(--w0);box-shadow:0 0 0 2px var(--edge),0 0 0 4px var(--b1),0 3px 0 4px var(--edge);overflow:visible}
^ .bar .icon.tiny{position:absolute;left:-6px;top:-6px;z-index:2}
^ .bar .fill{position:relative;height:16px;margin:0;image-rendering:pixelated;background-size:16px 16px;transition:width .25s steps(6);box-shadow:inset -2px 0 0 rgba(255,246,220,.4)}
^ .bar.hp .fill{background-image:var(--r-gem-hp)}
^ .bar.mana .fill{background-image:var(--r-gem-mp)}
^ .bar.xp .fill{background-image:var(--r-gem-xp)}
^ .bar.progress .fill{background-image:var(--r-gem-pg);animation:r-sheen .6s steps(4) infinite}
^ .bar.xp,^ .bar.progress{padding-left:0}
^ .bar-n{right:6px;font:700 12px var(--sans);color:#fff;z-index:3;text-shadow:1px 0 0 var(--edge),-1px 0 0 var(--edge),0 1px 0 var(--edge),0 -1px 0 var(--edge);font-variant-numeric:tabular-nums}
^ .gold{gap:6px;color:var(--cream);font:700 15px var(--serif);text-shadow:0 2px 0 var(--edge);font-variant-numeric:tabular-nums}
^ .gold .icon{width:32px;height:32px;margin:-6px 0}
^ .hud .gold{margin-top:-4px}
^ .quick{right:-56px}
/* ================= buttons ================= */
^ .btn{border:solid transparent;border-width:10px;border-image:var(--r-btn) 5 fill/10px stretch;background:none;min-height:44px;padding:0 4px;font:700 15px/1.1 var(--serif);letter-spacing:.02em;color:var(--cream);text-shadow:0 2px 0 var(--edge);display:inline-flex;align-items:center;justify-content:center;gap:6px;cursor:pointer;transition:transform .05s steps(2)}
^ .btn:hover{filter:brightness(1.12)}
^ .btn:active,^ .btn.pressed{border-image-source:var(--r-btn-p);transform:translateY(2px);filter:brightness(.94)}
^ .btn.primary{border-image-source:var(--r-btn-brass);color:var(--ink);text-shadow:0 1px 0 var(--b4)}
^ .btn.primary:active{border-image-source:var(--r-btn-brass-p)}
^ .btn.small{min-height:44px;min-width:44px}
^ .btn.big{min-height:54px;width:100%;font-size:18px;letter-spacing:.04em}
^ .btn:disabled,^ .btn.primary:disabled{border-image-source:var(--r-btn-dis);color:var(--w1);transform:none;cursor:not-allowed;filter:none;text-shadow:0 1px 0 rgba(255,255,255,.3)}
^ .btn.quick-btn{width:50px;height:50px;min-height:50px;min-width:50px;padding:0}
^ .btn.quick-btn .icon,^ .btn.close .icon{width:32px;height:32px;margin:-6px}
^ .btn.close{border-image-source:var(--r-btn-red);width:48px;min-width:48px;height:46px;min-height:46px;padding:0}
^ .btn.close:active{border-image-source:var(--r-btn-red-p)}
/* ================= panel ================= */
^ .panel{border:solid transparent;border-width:20px;border-image:var(--r-frame) 10 fill/20px stretch;background:var(--r-wood) 0 0/32px;background-clip:padding-box;padding:0;top:44px;bottom:80px;z-index:20;filter:drop-shadow(0 5px 0 rgba(10,4,12,.55))}
^ .panel-head{margin:-10px -4px 6px;gap:6px;min-height:46px}
^ .panel-head .head-icon{width:32px;height:32px}
^ .panel-title{font:700 16px/28px var(--serif);height:32px;color:var(--cream);text-align:center;padding:0;border:solid transparent;border-width:0 16px;border-image:var(--r-ribbon) 0 8 fill/0 16px stretch;text-shadow:0 2px 0 var(--edge);letter-spacing:.02em;margin:0 2px;flex:1;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
^ .panel-body{border:solid transparent;border-width:8px;border-image:var(--r-paper) 4 fill/8px stretch;padding:8px 8px 12px;margin:0 -4px -6px;color:var(--ink);scrollbar-width:thin;scrollbar-color:var(--w2) var(--paper-3)}
/* inventory */
^ .pack{gap:10px}
^ .grid-slots{grid-template-columns:repeat(5,1fr);gap:5px}
^ .slot{border:solid transparent;border-width:8px;border-image:var(--r-slot) 4 fill/8px stretch;background:none;aspect-ratio:auto;height:54px;min-height:48px;transition:transform .05s steps(2)}
^ .slot:active{transform:translateY(1px)}
^ .slot.sel{border-image-source:var(--r-slot-sel)}
^ .slot .icon{width:32px;height:32px;margin:-4px}
^ .slot .icon.ghost{opacity:.28;filter:grayscale(1) brightness(1.6)}
^ .qty{left:2px;top:0;font:700 12px var(--sans);color:var(--b4);text-shadow:1px 1px 0 var(--edge),-1px 0 0 var(--edge),0 -1px 0 var(--edge)}
^ .pack-side{display:flex;gap:8px;align-items:stretch;position:sticky;bottom:-4px;z-index:4;background:var(--paper);box-shadow:0 8px 0 8px var(--paper),0 -2px 0 2px var(--paper)}
^ .pack-side .tooltip{flex:1;min-width:0}
^ .pack-side .btn{align-self:flex-end;min-width:84px}
^ .pack>.gold{align-self:flex-end;color:var(--ink);text-shadow:none;padding:2px 10px 2px 6px;border:solid transparent;border-width:8px;border-image:var(--r-card-dark) 4 fill/8px stretch;color:var(--cream)}
^ .pack>.gold .icon{width:32px;height:32px;margin:-6px 0}
/* tooltip */
^ .tooltip{border:solid transparent;border-width:10px;border-image:var(--r-plate-s) 5 fill/10px stretch;color:var(--cream);padding:2px 4px;display:grid;grid-template-columns:36px 1fr;column-gap:8px;align-items:center;background:var(--r-dark) 0 0/32px;background-clip:padding-box}
^ .tooltip .icon{grid-row:1;width:32px;height:32px}
^ .tip-name{font:700 16px var(--serif);color:var(--b4);line-height:1.15}
^ .tip-desc{margin:4px 0 0;grid-column:1/3;font-size:var(--t-sm);line-height:1.35;color:var(--cream-2)}
^ .tip-stats{margin:4px 0 0;grid-column:1/3;font:700 var(--t-sm) var(--sans);color:var(--ok-lit)}
^ .tip-price{margin:4px 0 0;grid-column:1/3;font:600 var(--t-xs) var(--sans);color:var(--b3);display:flex;align-items:center;gap:6px}
^ .tip-price::before{content:"";width:14px;height:14px;background:var(--b1);box-shadow:inset 0 0 0 2px var(--b2),inset 0 0 0 4px var(--b4);clip-path:polygon(4px 0,calc(100% - 4px) 0,100% 4px,100% calc(100% - 4px),calc(100% - 4px) 100%,4px 100%,0 calc(100% - 4px),0 4px)}
/* tabs (folder tabs, notched corners) */
^ .tabs{gap:4px;margin:0 0 8px;border-bottom:3px solid var(--w1);padding:0 2px}
^ .tab{border:0;background:var(--paper-3);color:var(--ink);font:700 14px var(--serif);min-height:44px;clip-path:polygon(0 4px,4px 4px,4px 0,calc(100% - 4px) 0,calc(100% - 4px) 4px,100% 4px,100% 100%,0 100%);box-shadow:inset 0 3px 0 var(--paper-hi),inset 0 -3px 0 var(--paper-lo);cursor:pointer}
^ .tab:hover{filter:brightness(1.06)}
^ .tab.on{background:var(--w1);color:var(--b4);box-shadow:inset 0 3px 0 var(--b3),inset 0 -3px 0 var(--w0)}
/* rows and cards (shop rows, recipes, skills, stat blocks) */
^ .row-item,^ .recipe{position:relative;border:solid transparent;border-width:8px;border-image:var(--r-card) 4 fill/8px stretch;background:none;color:var(--ink);min-height:58px;padding:0 2px;width:100%;cursor:pointer;font:inherit}
^ .row-item:hover,^ .recipe:hover{filter:brightness(1.05)}
^ .row-item:active,^ .recipe:active{transform:translateY(1px)}
^ .row-item.sel,^ .recipe.sel{border-image-source:var(--r-card-sel)}
^ .row-item.sel .name,^ .recipe.sel .rname{text-decoration:underline;text-decoration-thickness:2px;text-underline-offset:3px}
^ .row-item .name,^ .rname{font:700 15px var(--serif);color:var(--ink);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
^ .row-item .desc{color:var(--ink-2);font-size:var(--t-sm);opacity:1;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
^ .row-item>.icon,^ .recipe>.icon,^ .result>.icon{width:32px;height:32px;padding:6px;box-sizing:content-box;background:var(--w0);box-shadow:inset 0 0 0 2px var(--edge),inset 0 0 0 4px var(--w1);flex:none}
^ .row-item .icon.tiny,^ .recipe .icon.tiny{padding:0;background:none;box-shadow:none}
^ .price .icon{display:none}
^ .price::before{content:"";width:14px;height:14px;flex:none;background:var(--b1);box-shadow:inset 0 0 0 2px var(--b2),inset 0 0 0 4px var(--b4);clip-path:polygon(4px 0,calc(100% - 4px) 0,100% 4px,100% calc(100% - 4px),calc(100% - 4px) 100%,4px 100%,0 calc(100% - 4px),0 4px)}
^ .qty-have{font:700 var(--t-sm) var(--sans);color:var(--ink-2);padding:0 4px}
^ .price{display:flex;align-items:center;gap:4px;font:700 14px var(--serif);color:var(--ink);background:var(--b3);padding:3px 8px 3px 12px;clip-path:polygon(6px 0,100% 0,100% 100%,6px 100%,0 50%);min-height:26px;font-variant-numeric:tabular-nums;flex:none}
^ .row-item.cant{filter:saturate(.7)}
^ .row-item.cant .price{background:var(--bad-bg);color:var(--bad-ink);text-decoration:line-through;text-decoration-thickness:2px}
^ .cmp{font:700 var(--t-sm) var(--sans);min-width:28px;text-align:center;padding:2px 4px;border:2px solid var(--ink);background:var(--paper-3);color:var(--ink);flex:none}
^ .cmp.up{background:var(--ok-bg);color:var(--ok-ink);border-color:var(--ok-ink)}
^ .cmp.down{background:var(--bad-bg);color:var(--bad-ink);border-color:var(--bad-ink)}
^ .rlvl{font:700 var(--t-xs) var(--sans);color:var(--cream);background:var(--w1);box-shadow:0 0 0 2px var(--edge);padding:3px 7px;font-variant-numeric:tabular-nums;flex:none}
^ .recipe .rname{flex:1;text-align:left}
^ .recipe.locked{background:repeating-linear-gradient(135deg,transparent 0 6px,rgba(70,40,40,.1) 6px 8px);background-clip:padding-box}
^ .recipe.locked .rname{color:var(--ink-2)}
^ .recipe.locked>.icon{filter:grayscale(1) brightness(.75)}
^ .recipe.locked .rlvl{background:var(--bad-ink)}
^ .recipe.locked::before{content:"";position:absolute;left:36px;top:11px;width:10px;height:8px;border:3px solid var(--edge);border-bottom:0;border-radius:5px 5px 0 0;z-index:2}
^ .recipe.locked::after{content:"";position:absolute;left:33px;top:18px;width:16px;height:11px;background:var(--b3);box-shadow:inset 0 0 0 2px var(--edge);z-index:2}
/* shop + workstation layout: portrait stacks and keeps the action pinned; wide/landscape = list | detail */
^ .shop,^ .workbench{display:flex;flex-direction:column;gap:8px}
^ .shop-body,^ .wb-body{display:flex;flex-direction:column;gap:8px}
^ .item-detail,^ .detail{display:contents}
^ .rows,^ .recipes{gap:6px}
^ .rows{max-height:min(128px,17vh);overflow:auto;padding:2px 2px 4px;scrollbar-width:thin;scrollbar-color:var(--w2) var(--paper-3)}
^ .item-detail>.btn.big,^ .detail>.btn.big{position:sticky;bottom:-4px;z-index:4;box-shadow:0 10px 0 8px var(--paper),0 -2px 0 2px var(--paper)}
^ .item-detail>.btn.big,^ .detail>.btn.big{order:10}
^ .need{order:9;margin:0;font:700 var(--t-sm) var(--sans);color:var(--bad-ink);text-align:center}
^ .empty{margin:12px 0;text-align:center;font:italic 15px var(--serif);color:var(--ink-2)}
/* merchant */
^ .trade-merchant,^ .trade-smith,^ .trade-cook{--tp:var(--r-plate-leather-s);--tbg:var(--r-leather);--tacc:var(--b3);--tacc-d:var(--b1)}
^ .trade-smith{--tp:var(--r-plate-iron-s);--tbg:var(--r-iron);--tacc:var(--fire);--tacc-d:var(--fire-d)}
^ .trade-cook{--tp:var(--r-plate-cook-s);--tbg:var(--r-timber);--tacc:var(--cream);--tacc-d:var(--herb)}
^ .merchant-card,^ .station-banner{position:relative;display:grid;grid-template-columns:auto minmax(0,1fr);align-items:center;column-gap:10px;row-gap:2px;padding:4px;border:solid transparent;border-width:10px;border-image:var(--tp) 5 fill/10px stretch;background:var(--tbg) 0 0/32px;background-clip:padding-box;color:var(--cream)}
^ .merchant-card{padding-top:12px}
^ .merchant-card::before{content:"";position:absolute;left:-2px;right:-2px;top:-2px;height:14px;background:repeating-linear-gradient(90deg,var(--accent-hi) 0 16px,var(--cream) 16px 32px);-webkit-mask:linear-gradient(#000 0 0) top/100% 10px no-repeat,linear-gradient(90deg,#000 50%,transparent 0) 0 10px/16px 4px repeat-x;mask:linear-gradient(#000 0 0) top/100% 10px no-repeat,linear-gradient(90deg,#000 50%,transparent 0) 0 10px/16px 4px repeat-x;filter:drop-shadow(0 2px 0 var(--edge))}
^ .merchant-portrait,^ .keeper-portrait{grid-row:1/3;width:112px;height:84px;object-fit:cover;object-position:50% 100%;background:var(--r-dark) 0 0/32px;box-shadow:0 0 0 2px var(--edge),0 0 0 4px var(--tacc-d),0 0 0 6px var(--edge);flex:none;margin:2px 4px 2px 4px}
^ .merchant-who,^ .station-who{flex:1;min-width:0;display:flex;flex-direction:column;gap:2px}
^ .merchant-name,^ .station-name{font:700 17px/1.15 var(--serif);color:var(--tacc);text-shadow:0 2px 0 var(--edge)}
^ .merchant-line{margin:0;font:italic 13px/1.3 var(--serif);color:var(--cream);display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
^ .station-keeper{font:italic 13px var(--serif);color:var(--cream)}
^ .station-skill{display:inline-flex;align-items:center;gap:6px;font:700 13px var(--sans);color:var(--cream);background:var(--w0);box-shadow:0 0 0 2px var(--edge),0 0 0 4px var(--tacc-d);padding:4px 8px;justify-self:start;margin:2px 0 4px;font-variant-numeric:tabular-nums;white-space:nowrap}
^ .merchant-card>.gold{justify-self:start;background:var(--w0);box-shadow:0 0 0 2px var(--edge),0 0 0 4px var(--b1);padding:0 10px 0 4px;margin:2px 0 4px;min-height:28px}
^ .merchant-card>.gold .icon{width:32px;height:32px;margin:-4px 0}
^ .trade-smith .station-banner::after,^ .trade-cook .station-banner::after{content:"";position:absolute;left:0;right:0;bottom:-4px;height:6px;background:repeating-linear-gradient(90deg,var(--tacc) 0 4px,var(--tacc-d) 4px 12px);box-shadow:0 0 0 2px var(--edge);animation:r-ember 1.1s steps(2) infinite}
^ .trade-cook .station-banner::after{animation:none;background:repeating-linear-gradient(90deg,var(--herb) 0 12px,var(--cream) 12px 16px)}
^ .trade-smith .station-banner,^ .trade-cook .station-banner{margin-bottom:6px}
/* compare table */
^ .cmp-table{width:100%;border-collapse:separate;border-spacing:0 3px;font:var(--t-sm) var(--sans)}
^ .cmp-cap{text-align:left;caption-side:top;font:italic 13px var(--serif);color:var(--ink-2);padding:0 0 3px}
^ .cmp-row th{text-align:left;font:700 14px var(--serif);color:var(--ink);padding:6px 8px;background:var(--paper-2);box-shadow:inset 0 2px 0 var(--paper-hi),inset 0 -2px 0 var(--paper-lo);width:36%}
^ .cmp-row td{padding:6px 8px;text-align:right;background:var(--paper-2);box-shadow:inset 0 2px 0 var(--paper-hi),inset 0 -2px 0 var(--paper-lo);font-variant-numeric:tabular-nums;font-weight:700}
^ .cmp-now::before,^ .cmp-new::before{content:"now";font:600 var(--t-xs) var(--sans);color:var(--ink-2);margin-right:4px}
^ .cmp-new::before{content:"new"}
^ .cmp-row td.cmp{display:table-cell;text-align:center;border:0;width:56px;color:var(--ink)}
^ .cmp-row td.cmp.up{background:var(--ok-bg);color:var(--ok-ink)}
^ .cmp-row td.cmp.down{background:var(--bad-bg);color:var(--bad-ink)}
^ .cmp-row td.cmp.up::before,^ .cmp-row td.cmp.down::before{content:"";display:inline-block;width:0;height:0;margin-right:5px;border:5px solid transparent;vertical-align:middle}
^ .cmp-row td.cmp.up::before{border-bottom:7px solid var(--ok-ink);border-top:0}
^ .cmp-row td.cmp.down::before{border-top:7px solid var(--bad-ink);border-bottom:0}
/* workstation detail */
^ .result{display:grid;grid-template-columns:auto 1fr;column-gap:10px;row-gap:1px;align-items:center;padding:2px 4px;border:solid transparent;border-width:8px;border-image:var(--r-card-dark) 4 fill/8px stretch;color:var(--cream)}
^ .result>.icon{grid-row:1/3;box-shadow:inset 0 0 0 2px var(--edge),inset 0 0 0 4px var(--tacc-d)}
^ .dname{font:700 16px var(--serif);color:var(--tacc);align-self:end}
^ .result-stats{font:600 var(--t-sm) var(--sans);color:var(--cream-2);align-self:start}
^ h4.sub{margin:2px 0 0;display:flex;align-items:center;gap:8px;font:700 var(--t-xs) var(--sans);letter-spacing:.12em;text-transform:uppercase;color:var(--ink-2)}
^ h4.sub::after{content:"";flex:1;height:2px;background:var(--w2);opacity:.55}
^ .reqs{margin:0;gap:4px}
^ .req{display:flex;align-items:center;gap:8px;min-height:32px;padding:3px 8px;font:700 var(--t-sm) var(--sans);font-variant-numeric:tabular-nums}
^ .req::before{content:"";width:14px;height:14px;flex:none;order:-1}
^ .req.ok{background:var(--ok-bg);color:var(--ok-ink);box-shadow:inset 4px 0 0 var(--ok),0 0 0 2px var(--ok-ink)}
^ .req.ok::before{background:var(--ok-ink);clip-path:polygon(0 55%,15% 40%,38% 62%,82% 12%,100% 28%,38% 96%)}
^ .req.miss{background:var(--bad-bg);color:var(--bad-ink);box-shadow:inset 4px 0 0 var(--bad),0 0 0 2px var(--bad-ink)}
^ .req.miss::before{background:var(--bad-ink);clip-path:polygon(14% 0,50% 36%,86% 0,100% 14%,64% 50%,100% 86%,86% 100%,50% 64%,14% 100%,0 86%,36% 50%,0 14%)}
^ .stock{display:flex;flex-wrap:wrap;gap:6px}
^ .stock-item{display:inline-flex;align-items:center;gap:5px;min-height:28px;padding:2px 8px 2px 6px;background:var(--w0);color:var(--cream);box-shadow:0 0 0 2px var(--edge),0 0 0 3px var(--w2)}
^ .stock-item i{font:700 var(--t-sm) var(--sans);font-style:normal;font-variant-numeric:tabular-nums}
^ .dxp{margin:0;font:italic 14px var(--serif);color:var(--ink-2)}
^ .detail .bar,^ .item-detail .bar{padding-left:0}
/* skills */
^ .skill-grid{gap:6px}
^ .skill-cell{border:solid transparent;border-width:8px;border-image:var(--r-card) 4 fill/8px stretch;padding:0 0 2px;gap:2px;color:var(--ink);min-height:84px;justify-content:center}
^ .skill-cell .icon{width:32px;height:32px}
^ .skill-cell .lvl{font:700 15px var(--serif);color:var(--cream);background:var(--w1);box-shadow:0 0 0 2px var(--b2);padding:0 6px;right:-2px;top:-4px;font-variant-numeric:tabular-nums;min-width:24px;text-align:center}
^ .sk-name{font:700 var(--t-xs) var(--serif);color:var(--ink);white-space:nowrap}
^ .skill-cell .bar{width:100%;height:12px;padding:0;box-shadow:0 0 0 2px var(--edge),0 0 0 3px var(--b1)}
^ .skill-cell .bar .fill{height:12px;background-size:12px 12px;margin:0}
/* gear + character */
^ .gear,^ .charinfo{gap:10px}
^ .paperdoll{background:radial-gradient(ellipse 34px 8px at 50% 88%,rgba(0,0,0,.45) 0 60%,transparent 62%),var(--r-dark) 0 0/32px;border:solid transparent;border-width:8px;border-image:var(--r-card-dark) 4 fill/8px stretch;background-clip:padding-box;padding:8px 10px 4px;display:flex;justify-content:center}
^ canvas.figure{width:96px;height:auto;filter:drop-shadow(2px 2px 0 rgba(10,4,12,.35))}
^ .charinfo canvas.figure{background:var(--r-dark) 0 0/32px;box-shadow:0 0 0 2px var(--edge),0 0 0 4px var(--b1);padding:6px 6px 0;width:108px}
^ .gear-slots{grid-template-columns:repeat(2,58px);grid-auto-rows:58px}
^ .gear-slot{width:58px;height:58px;aspect-ratio:auto}
^ dl.bonus{display:grid;grid-template-columns:1fr auto;gap:0;margin:0;min-width:140px;flex:1 1 140px;border:solid transparent;border-width:8px;border-image:var(--r-card) 4 fill/8px stretch}
^ dl.bonus dt,^ dl.bonus dd{margin:0;padding:6px 6px;font-size:14px;border-bottom:2px dotted var(--w2)}
^ dl.bonus dt{color:var(--ink-2);font-weight:600}
^ dl.bonus dd{font:700 15px var(--serif);color:var(--ok-ink);text-align:right;font-variant-numeric:tabular-nums}
^ dl.bonus dt:nth-last-of-type(1),^ dl.bonus dd:nth-last-of-type(1){border-bottom:0}
/* dialogue */
^ .dialog{filter:drop-shadow(0 4px 0 rgba(10,4,12,.55));bottom:8px;gap:6px}
^ .dialog canvas.portrait{width:96px;height:112px;object-fit:cover;object-position:50% 0;border:solid transparent;border-width:10px;border-image:var(--r-plate-s) 5 fill/10px stretch;background:var(--r-dark) 0 0/32px;background-clip:padding-box;flex:none;box-sizing:content-box;padding:0}
^ .dialog-box{border:solid transparent;border-width:8px;border-image:var(--r-paper) 4 fill/8px stretch;padding:8px 8px 8px;color:var(--ink);min-height:120px}
^ .dialog .name{display:inline-block;font:700 15px var(--serif);color:var(--cream);background:var(--accent);padding:2px 12px 3px;margin:-18px 0 8px -12px;box-shadow:0 0 0 2px var(--b3),0 3px 0 2px var(--edge);letter-spacing:.04em;text-shadow:0 1px 0 var(--edge)}
^ .dialog .text{margin:0 0 4px;font:italic 15px/1.45 var(--serif)}
^ .choices{margin-top:8px;gap:4px}
^ .choices .btn{justify-content:flex-start;padding:0 8px;font-size:15px;min-height:46px}
/* toast + settings + tooltips demo */
^ .toast-demo{gap:8px}
^ .set-row{font:700 15px var(--serif);border-bottom:2px dotted var(--w2);color:var(--ink);min-height:50px;gap:12px}
^ input.switch{appearance:none;-webkit-appearance:none;width:64px;height:44px;flex:none;border:2px solid var(--ink);background:var(--paper-lo);position:relative;margin:0;box-shadow:inset 0 3px 0 rgba(0,0,0,.22);cursor:pointer}
^ input.switch::after{content:"";position:absolute;left:2px;top:2px;width:26px;height:36px;background:linear-gradient(var(--b4) 0 3px,var(--b3) 3px 22px,var(--b2) 22px);box-shadow:0 0 0 2px var(--ink);transition:left .1s steps(3)}
^ input.switch:checked{background:var(--ok)}
^ input.switch:checked::after{left:30px}
^ input.slider{appearance:none;-webkit-appearance:none;height:44px;width:min(55%,200px);background:transparent;margin:0}
^ input.slider::-webkit-slider-runnable-track{height:12px;background:var(--w0);border:2px solid var(--ink);box-shadow:inset 0 2px 0 rgba(0,0,0,.4)}
^ input.slider::-webkit-slider-thumb{-webkit-appearance:none;width:22px;height:30px;margin-top:-11px;background:linear-gradient(var(--b4) 0 4px,var(--b3) 4px 24px,var(--b2) 24px);border:2px solid var(--ink)}
^ .lab-chipset .lab-chip{background:var(--w1);color:var(--cream);border-color:var(--b3)}
^ .tip-demo{gap:10px}
/* ================= narrative register ================= */
^ .panel.narrative{border-image-source:var(--r-frame-leather)}
^ .panel.narrative .panel-title{border:0;border-image:none;background:none;height:auto;font:700 15px/32px var(--serif);color:var(--b4);letter-spacing:.05em;text-transform:uppercase;text-shadow:0 2px 0 var(--edge)}
^ .panel.narrative .panel-title::before,^ .panel.narrative .panel-title::after{content:"";display:inline-block;width:8px;height:8px;background:var(--b3);transform:rotate(45deg);margin:0 7px;vertical-align:middle;box-shadow:0 0 0 2px var(--edge)}
^ .panel.narrative .panel-body{background:var(--r-vel) 0 0/96px 96px;background-clip:padding-box;border-width:16px;border-image:var(--r-deckle) 8/16px round;padding:2px 8px 10px;margin:0 -6px -8px;color:var(--vink);scrollbar-color:var(--vink-2) transparent}
^ .manuscript{font:400 15px/1.55 var(--serif);color:var(--vink);position:relative}
^ .panel.narrative .btn.primary,^ .discovery .btn.primary{border-image-source:var(--r-btn-red);color:var(--cream);text-shadow:0 2px 0 var(--edge)}
^ .entry-region{margin:0;font:700 var(--t-xs) var(--serif);letter-spacing:.16em;text-transform:uppercase;color:var(--vaccent)}
^ .entry-title{margin:2px 0 14px;font:700 var(--t-xl)/1.15 var(--serif);color:var(--vink);letter-spacing:.01em}
^ .entry-title::after{content:"";display:block;height:18px;margin-top:6px;background:var(--r-orn) center/66px 18px no-repeat,linear-gradient(var(--vink),var(--vink)) left 50%/calc(50% - 44px) 2px no-repeat,linear-gradient(var(--vink),var(--vink)) right 50%/calc(50% - 44px) 2px no-repeat;opacity:.9}
^ .entry-text{margin:0 0 10px;font-size:15px;hyphens:auto;text-align:left}
^ .entry-title+.entry-text::first-letter,^ .entry-source+.entry-text::first-letter{float:left;font:700 3.3em/.82 var(--serif);color:var(--vaccent);padding:.06em .1em 0 0;text-shadow:2px 2px 0 var(--b3)}
^ .entry-source{margin:0 0 12px;padding:2px 0 2px 12px;border-left:3px solid var(--vaccent);font:italic 14px/1.4 var(--serif);color:var(--vink-2)}
^ .entry-giver{text-align:right;font:italic 15px var(--serif);color:var(--vink-2);margin:6px 0 0}
^ .entry-note{display:inline-block;margin:4px 0 8px;padding:4px 12px;border:2px solid var(--vink);font:italic 700 14px var(--serif);color:var(--vink);transform:rotate(-1deg);background:rgba(255,246,220,.35)}
^ .entry{position:relative;padding:4px 4px 12px}
^ .entry.locked{margin:8px 0 4px;padding:8px 10px 12px;border:2px dashed var(--vink-2);background:rgba(70,40,40,.07)}
^ .entry.locked .entry-title{color:var(--vink-2)}
^ .entry.locked::before{content:"Sealed";position:absolute;right:10px;top:8px;font:700 var(--t-xs) var(--sans);letter-spacing:.14em;text-transform:uppercase;color:var(--vaccent);border:2px solid var(--vaccent);padding:1px 6px;transform:rotate(4deg)}
^ .faded{opacity:.7;font-style:italic}
^ .steps{list-style:none;margin:6px 0 8px;padding:0;display:flex;flex-direction:column;gap:2px}
^ .steps li{position:relative;padding:8px 8px 8px 34px;min-height:36px;font:15px/1.3 var(--serif);color:var(--vink)}
^ .steps li::before{content:"";position:absolute;left:8px;top:10px;width:16px;height:16px;border:2px solid var(--vink);background:rgba(255,246,220,.5)}
^ .steps li.done{color:var(--vink-2);text-decoration:line-through;text-decoration-thickness:2px}
^ .steps li.done::before{background:var(--ok-ink);border-color:var(--ok-ink)}
^ .steps li.done::after{content:"";position:absolute;left:10px;top:12px;width:12px;height:12px;background:var(--vel);clip-path:polygon(0 55%,15% 40%,38% 62%,82% 12%,100% 28%,38% 96%)}
^ .steps li.now{font-weight:700;background:rgba(255,246,220,.55);box-shadow:inset 4px 0 0 var(--vaccent)}
^ .steps li.now::before{background:var(--vaccent);border-color:var(--vink);transform:rotate(45deg) scale(.8)}
^ .codex{display:flex;flex-direction:column;gap:10px}
^ .codex-list{display:flex;flex-direction:column;gap:4px}
^ .codex-item{min-height:44px;text-align:left;padding:0 12px;border:0;border-left:6px solid var(--vink-2);background:rgba(255,246,220,.45);color:var(--vink);font:700 15px var(--serif);cursor:pointer;box-shadow:0 2px 0 rgba(70,40,40,.25)}
^ .codex-item.sel{background:var(--vink);color:var(--vel);border-left-color:var(--vaccent)}
^ .codex-reader{position:relative;min-width:0}
^ .seal{position:relative;display:flex;align-items:center;justify-content:center;width:72px;height:72px;background:var(--r-seal) 0 0/72px 72px no-repeat;image-rendering:pixelated;filter:drop-shadow(2px 3px 0 rgba(10,4,12,.4))}
^ .seal .icon{width:32px;height:32px;opacity:.92;filter:drop-shadow(0 1px 0 rgba(0,0,0,.4))}
^ .codex-reader .seal{margin:8px 0 0 auto;transform:rotate(-8deg)}
^ .seal.big{width:108px;height:108px;background-size:108px 108px;margin:2px auto 6px}
^ .seal.big .icon{width:48px;height:48px}
^ .beast-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-bottom:10px}
^ .beast-card{display:flex;flex-direction:column;align-items:center;gap:4px;min-height:96px;padding:6px 4px;border:2px solid var(--vink-2);background:rgba(255,246,220,.45);color:var(--vink);font:700 var(--t-sm) var(--serif);cursor:pointer;box-shadow:0 3px 0 rgba(70,40,40,.25)}
^ .beast-card.sel{border-color:var(--vaccent);background:rgba(255,246,220,.85);box-shadow:0 0 0 2px var(--vaccent),0 3px 0 2px rgba(70,40,40,.3)}
^ .beast-portrait{width:64px;height:64px;object-fit:contain;object-position:50% 100%;background:radial-gradient(ellipse 22px 6px at 50% 90%,rgba(70,40,40,.3) 0 70%,transparent 72%)}
^ .beast-card.unknown .beast-portrait{filter:brightness(0) opacity(.45)}
^ .timeline{list-style:none;margin:6px 0 10px;padding:0 0 0 22px;position:relative}
^ .timeline::before{content:"";position:absolute;left:6px;top:8px;bottom:8px;width:2px;background:var(--vink)}
^ .tl{position:relative;padding:0 0 14px 10px}
^ .tl::before{content:"";position:absolute;left:-22px;top:5px;width:12px;height:12px;background:var(--vaccent);transform:rotate(45deg) scale(.85);box-shadow:0 0 0 2px var(--vink)}
^ .tl-era{display:block;font:700 var(--t-xs) var(--serif);letter-spacing:.16em;text-transform:uppercase;color:var(--vaccent)}
^ .tl-title{display:block;font:700 18px/1.2 var(--serif);color:var(--vink)}
^ .tl-text{margin:2px 0 0;font:15px/1.5 var(--serif)}
^ .note{margin:10px 0 0;text-align:center;font:italic 14px var(--serif);color:var(--vink-2)}
^ canvas.map-canvas{display:block;width:100%;height:auto;border:3px double var(--vink);box-shadow:0 0 0 4px var(--vel),0 0 0 6px var(--vink-2);filter:sepia(.28) saturate(.9);margin:6px 0 12px;max-width:100%}
^ .legend{list-style:none;margin:0;padding:0;display:flex;flex-wrap:wrap;gap:6px 12px;font:700 var(--t-xs) var(--sans);color:var(--vink)}
^ .legend li{display:flex;align-items:center;gap:6px;min-height:20px}
^ .legend .sw{width:12px;height:12px;display:inline-block;box-shadow:0 0 0 2px var(--vink)}
^ .discovery{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:min(88%,360px);max-height:calc(100% - 16px);overflow:auto;text-align:center;background:var(--r-vel) 0 0/96px 96px;background-clip:padding-box;border:solid transparent;border-width:16px;border-image:var(--r-deckle) 8/16px round;padding:2px 10px 8px;color:var(--vink);filter:drop-shadow(0 6px 0 rgba(10,4,12,.5));z-index:20}
^ .discovery .entry-title{margin-bottom:8px}
^ .discovery .entry-title+.entry-text::first-letter{float:none;font:inherit;color:inherit;padding:0;text-shadow:none}
^ .discovery .entry-text{text-align:center;font-style:italic}
^ .discovery .btn{margin-top:6px;min-width:180px}
@media (max-height:700px){
^ .panel{top:6px;bottom:58px}
^ .btn.big{min-height:48px}
^ .merchant-portrait,^ .keeper-portrait{height:64px;object-position:50% 62%;margin:0 4px}
^ .merchant-line,^ .station-keeper{display:none}
^ .merchant-card,^ .station-banner{row-gap:0}
^ .merchant-card{padding-top:14px}
^ .rows{max-height:min(170px,34vh)}
}
/* small portrait phones (e.g. 360x640): compact trade header so the selected item's tooltip and the Buy/Make button fit without scrolling the list */
@media (max-height:700px) and (min-height:481px){
^ .merchant-portrait,^ .keeper-portrait{width:72px;height:48px;margin:0 2px}
^ .merchant-name,^ .station-name{font-size:15px}
^ .merchant-card>.gold{margin:0;min-height:24px}
^ .tabs{margin-bottom:4px}
^ .rows,^ .recipes{max-height:min(100px,16vh);overflow:auto}
^ .detail .stock,^ .detail h4.sub:nth-of-type(2){display:none}
}
/* ================= short / landscape screens ================= */
@media (max-height:480px){
^ .panel{top:4px;bottom:4px;max-width:760px}
^ .panel-head{min-height:44px;margin-top:-14px;margin-bottom:2px}
^ .shop,^ .workbench{display:grid;grid-template-columns:150px minmax(0,1fr);column-gap:10px;row-gap:6px;align-items:start}
^ .merchant-card,^ .station-banner{grid-column:1;grid-row:1/4;display:flex;flex-direction:column;align-items:center;text-align:center;position:sticky;top:0;padding:4px 2px 8px}
^ .merchant-card{padding-top:16px}
^ .merchant-portrait,^ .keeper-portrait{width:112px;height:56px;margin:0 0 4px;object-position:50% 62%}
^ .station-skill,^ .merchant-card>.gold{align-self:center}
^ .tabs{grid-column:2;grid-row:1;margin-bottom:0}
^ .shop-body,^ .wb-body{grid-column:2;grid-row:2}
^ .rows{max-height:none}
^ .panel-body{padding:6px 8px 8px}
^ .grid-slots{grid-template-columns:repeat(7,1fr)}
^ .slot{height:50px;min-height:48px}
^ .pack{display:grid;grid-template-columns:minmax(0,58%) minmax(0,1fr);gap:8px 10px;align-items:start}
^ .pack .grid-slots{grid-row:1/3}
^ .pack-side{flex-direction:column;position:static;box-shadow:none}
^ .pack-side .btn{align-self:stretch}
^ .pack>.gold{align-self:start;justify-self:end}
^ .skill-grid{grid-template-columns:repeat(4,1fr)}
^ .merchant-portrait,^ .keeper-portrait{height:64px}
^ .merchant-line{display:none}
^ .dialog{bottom:2px}
^ .dialog canvas.portrait{height:96px}
^ .dialog-box{min-height:0}
^ .choices .btn{min-height:44px}
^ .seal.big{width:72px;height:72px;background-size:72px 72px}
^ .seal.big .icon{width:32px;height:32px}
^ .codex-list{flex-direction:row;flex-wrap:wrap}
}
@media (min-width:600px),(max-height:480px){
^ .shop-body,^ .wb-body{display:grid;grid-template-columns:minmax(0,1.25fr) minmax(0,1fr);gap:10px;align-items:start}
^ .item-detail,^ .detail{display:flex;flex-direction:column;gap:8px;min-width:0}
^ .rows{max-height:none;overflow:visible}
^ .codex{flex-direction:row;align-items:flex-start}
^ .codex-list{flex:0 0 180px;flex-direction:column}
}
@media (prefers-reduced-motion:reduce){^ *,^ *::before,^ *::after,.lab-toast ^ .toast{animation:none!important;transition:none!important}}
`;
  return tokensCss + "\n" + toastCss + "\n" + rules.split("^").join(S);
}

const cache = new Map<string, string>();
export function makeUi(cfg: RCfg): StyleDef["ui"] {
  return { css: (() => { let c = cache.get(cfg.id); if (!c) { c = build(cfg); cache.set(cfg.id, c); } return c; })(), vars: () => artVars(cfg), fontStack: SANS };
}
