import "./base.css";
import { LabEngine } from "./engine.ts";
import { STYLES } from "./styles/index.ts";
import { PANELS, PANEL_LABELS, hud, state, type Ctx } from "./ui.ts";
import { SCENES } from "./scene.ts";
import { ICON_IDS_BASE, ICON_IDS_EXT, type Anim, type CharSpec, type Tod, type AnyIcon } from "./types.ts";
import { LAB_VERSION } from "./version.ts";

const root = document.getElementById("lab")!;
const q = new URLSearchParams(location.search);
const BASE = "base";
let styleId = q.get("style") ?? "r3"; let tab = q.get("tab") ?? "world"; let sceneId = q.get("scene") ?? "varath"; let showArchive = false;
const ORDER = ["d", "r1", "r2", "r3", "a", "b", "c", "e"]; const ARCHIVE = ["a", "b", "c", "e"];
const SHORT: Record<string, string> = { d: "D · Original", r1: "R1 · Classic", r2: "R2 · Atmospheric", r3: "R3 · Premium" };
const el = (t: string, c = "", h = ""): HTMLElement => { const e = document.createElement(t); if (c) e.className = c; if (h) e.innerHTML = h; return e; };

root.append(el("header", "lab-top"), el("nav", "lab-tabs"), el("main", "lab-stage"));
const top = root.children[0] as HTMLElement, tabsEl = root.children[1] as HTMLElement, stage = root.children[2] as HTMLElement;
let spotId = q.get("spot") ?? ""; let eng: LabEngine | null = null; let raf = 0; let openName = q.get("panel") ?? ""; let tod: Tod = (q.get("tod") as Tod) ?? "day";
const injected = new Set<string>();

function chips(): void {
  top.innerHTML = ""; const byId = (id: string) => STYLES.find((x) => x.id === id)!;
  const all: [string, string][] = [[BASE, "Current game"], ...ORDER.filter((id) => !ARCHIVE.includes(id) || showArchive || ARCHIVE.includes(styleId) && id === styleId).map((id) => [id, SHORT[id] ?? `${id.toUpperCase()} · ${byId(id).name}`] as [string, string])];
  for (const [id, label] of all) { const b = el("button", "lab-chip" + (id === styleId ? " on" : ""), label); b.onclick = () => { styleId = id; history.replaceState(null, "", url()); chips(); view(); }; top.append(b); }
  const more = el("button", "lab-chip", showArchive ? "– archive" : "+ A·B·C·E"); more.onclick = () => { showArchive = !showArchive; chips(); }; top.append(more);
}
function tabsBar(): void {
  tabsEl.innerHTML = ""; for (const [id, label] of [["world", "World"], ["compare", "Compare"], ["chars", "Cast"], ["icons", "Icons"], ["ui", "Interface"], ["info", "Info"]] as [string, string][]) { const b = el("button", "lab-tab" + (id === tab ? " on" : ""), label); b.onclick = () => { tab = id; history.replaceState(null, "", url()); tabsBar(); view(); }; tabsEl.append(b); }
}
const url = (): string => { const u = new URLSearchParams({ style: styleId, tab, scene: sceneId }); if (spotId) u.set("spot", spotId); if (openName) u.set("panel", openName); if (tod !== "day") u.set("tod", tod); return "?" + u.toString(); };

function ensureStyleCss(): void {
  for (const s of STYLES) if (!injected.has(s.id)) { injected.add(s.id); const t = document.createElement("style"); t.textContent = s.ui.css; document.head.append(t); }
}
function stop(): void { cancelAnimationFrame(raf); raf = 0; }

function view(): void {
  stop(); stage.innerHTML = ""; ensureStyleCss();
  if (styleId === BASE) return baseline();
  const s = STYLES.find((x) => x.id === styleId)!;
  if (!eng) { eng = new LabEngine(document.createElement("canvas"), s); eng.setScene(sceneId); } eng.setStyle(s); eng.off = new Set((q.get("off") ?? "").split(",").filter(Boolean)); eng.prof = q.get("prof") === "1"; if (q.has("quality")) eng.quality = q.get("quality") as "auto" | "high" | "low"; (window as unknown as Record<string, unknown>)["__labEng"] = eng; (window as unknown as Record<string, unknown>)["__labCycle"] = async (ids: string[], disp: boolean) => { const e2 = eng!; const keep = e2.style; const r0 = stage.getBoundingClientRect(); for (const id of ids) { const st = STYLES.find((x) => x.id === id)!; if (disp) e2.dispose(id); e2.setStyle(st); e2.resize(r0.width, r0.height); e2.warm(); e2.frame(performance.now()); await new Promise((res) => setTimeout(res, 5)); } e2.setStyle(keep); }; eng.tod = tod; eng.paused = false; if (eng.sceneId !== sceneId) eng.setScene(sceneId);
  if (tab === "chars") return chars(s); if (tab === "info") return info(s); if (tab === "icons") return icons(s); if (tab === "compare") return compare(); return world(s);
}

function toast(msg: string): void { const t = el("div", "lab-toast"); const w = el("div", "lab-ui"); w.dataset["style"] = styleId; w.style.cssText = "position:static;inset:auto;pointer-events:none"; w.style.fontFamily = STYLES.find((x) => x.id === styleId)?.ui.fontStack ?? ""; w.append(el("div", "toast", msg)); t.append(w); stage.append(t); setTimeout(() => t.remove(), 2200); }

function world(s: typeof STYLES[number]): void {
  const e = eng!; const cv = e.canvas; cv.className = "world"; stage.append(cv);
  const ui = el("div", "lab-ui"); ui.dataset["style"] = s.id; ui.style.fontFamily = s.ui.fontStack; for (const [k, v] of Object.entries(s.ui.vars?.() ?? {})) ui.style.setProperty(k, v); stage.append(ui);
  const log = el("div", "lab-log"); stage.append(log); e.onLog = () => { log.innerHTML = e.log.slice(0, 4).map((l) => `<div>${l}</div>`).join(""); };
  const ctx: Ctx = { eng: e, close: () => { openName = ""; paint(); }, toast, refresh: () => paint(), openPanel: (n) => { openName = n; paint(); } };
  e.onNpc = (n) => { openName = n.id === "merchant" ? "dialogue-merchant" : n.id === "smith" ? "dialogue" : n.id === "cook" ? "dialogue-cook" : ""; if (!openName) toast(`${n.name}: ${n.line}`); paint(); };
  const sizeIt = (): void => { const r = stage.getBoundingClientRect(); e.resize(r.width, r.height); };
  const paint = (): void => {
    ui.innerHTML = ""; if (tab === "world" || tab === "ui") ui.append(hud(ctx));
    const f = PANELS[openName]; if (f) ui.append(f(ctx));
    if (tab === "ui" && !openName) { const c = el("div", "lab-chipset"); c.style.top = "auto"; c.style.bottom = "0"; for (const [id, label] of PANEL_LABELS) { const b = el("button", "lab-chip", label); b.onclick = () => ctx.openPanel(id); c.append(b); } ui.append(c); }
    history.replaceState(null, "", url());
  };
  paint(); sizeIt(); window.onresize = sizeIt;
  // controls
  const ctl = el("div", "lab-ctl"); const mkb = (t: string, f: () => void, label?: string): void => { const b = el("button", "", t); if (label) b.setAttribute("aria-label", label); b.onclick = f; ctl.append(b); };
  mkb("＋", () => { e.zoom = Math.min(2.5, e.zoom + 0.25); sizeIt(); }, "Zoom in"); mkb("－", () => { e.zoom = Math.max(0.5, e.zoom - 0.25); sizeIt(); }, "Zoom out");
  mkb(tod === "day" ? "☀" : tod === "dusk" ? "◐" : "☾", () => { tod = tod === "day" ? "dusk" : tod === "dusk" ? "night" : "day"; e.tod = tod; view(); }, "Time of day");
  stage.append(ctl);
  const act = el("div", "lab-act"); const sc = SCENES.find((x) => x.id === sceneId)!; const sdat = e.scene;
  const mkA = (t: string, f: () => void): void => { const b = el("button", "", t); b.style.padding = "0 10px"; b.onclick = f; act.append(b); };
  mkA("Attack", () => e.attackNearest()); mkA("Home", () => { e.reset(); });
  const spotSel = el("select", "lab-scene") as HTMLSelectElement; { const o0 = document.createElement("option"); o0.textContent = "Go to…"; o0.value = ""; spotSel.append(o0); for (const [id, sp] of Object.entries(sdat.spots)) { const o = document.createElement("option"); o.value = id; o.textContent = sp.label; o.selected = id === spotId; spotSel.append(o); } }
  spotSel.onchange = () => { const sp = sdat.spots[spotSel.value]; if (sp) { spotId = spotSel.value; e.teleport(sp.x, sp.y); history.replaceState(null, "", url()); } }; act.append(spotSel);
  const sel = el("select", "lab-scene") as HTMLSelectElement; for (const x of SCENES) { const o = document.createElement("option"); o.value = x.id; o.textContent = x.label; o.selected = x.id === sceneId; sel.append(o); } sel.onchange = () => { sceneId = sel.value; spotId = ""; eng!.setScene(sceneId); history.replaceState(null, "", url()); view(); }; void sc;
  act.append(sel); stage.append(act);
  const legacy: Record<string, string> = { fight: "fight", ruin: "ruin", market: "market" }; const wantSpot = spotId || legacy[q.get("act") ?? ""] || ""; if (wantSpot && sdat.spots[wantSpot]) { spotId = wantSpot; e.teleport(sdat.spots[wantSpot]!.x, sdat.spots[wantSpot]!.y); }
  const loop = (now: number): void => { e.frame(now); raf = requestAnimationFrame(loop); }; raf = requestAnimationFrame(loop);
  (window as unknown as Record<string, unknown>)["__lab"] = { eng: e, state, setSpec: (p: Partial<CharSpec>) => Object.assign(e.player.spec, p), open: (n: string) => ctx.openPanel(n) };
}

function chars(s: typeof STYLES[number]): void {
  const e = eng!; const wrap = el("div", "lab-chars"); stage.append(wrap); let anim: Anim = "idle"; let dir: "d" | "u" | "l" | "r" = "d";
  const bar = el("div", "row"); for (const a of ["idle", "walk", "attack", "hurt", "death"] as Anim[]) { const b = el("button", "lab-chip" + (a === anim ? " on" : ""), a); b.onclick = () => { anim = a; draw(); }; bar.append(b); } for (const d of ["d", "u", "l", "r"] as const) { const b = el("button", "lab-chip", "face " + d); b.onclick = () => { dir = d; draw(); }; bar.append(b); } wrap.append(bar);
  const stageEl = el("div"); wrap.append(stageEl); const cards: { c: HTMLCanvasElement; get: () => { c: HTMLCanvasElement } }[] = [];
  const row = (title: string): HTMLElement => { stageEl.append(el("h4", "", title)); const r = el("div", "row"); stageEl.append(r); return r; };
  const add = (r: HTMLElement, label: string, get: () => { c: HTMLCanvasElement }): void => { const c = el("div", "card"); const cv = document.createElement("canvas"); c.append(cv, document.createTextNode(label)); r.append(c); cards.push({ c: cv, get }); };
  const P = (o: Partial<CharSpec>): CharSpec => ({ sex: "m", skin: 1, hair: 1, hairStyle: 0, outfit: "civil", weapon: "none", shield: false, role: "player", accent: 0, ...o });
  const r1 = row("Player — male / female, civil · light · heavy · robe");
  for (const sex of ["m", "f"] as const) for (const outfit of ["civil", "light", "heavy", "robe"] as const) add(r1, `${sex === "m" ? "Male" : "Female"} ${outfit}`, () => e.characterSprite(P({ sex, outfit, hair: sex === "m" ? 1 : 5, hairStyle: sex === "m" ? 0 : 3, weapon: outfit === "robe" ? "staff" : outfit === "light" ? "bow" : outfit === "heavy" ? "sword" : "none", shield: outfit === "heavy" }), anim, frameOf(anim), dir));
  const r2 = row("Weapons"); for (const [label, w, sh] of [["Sword", "sword", false], ["Sword + shield", "sword", true], ["Bow", "bow", false], ["Staff", "staff", false], ["Pickaxe", "pickaxe", false]] as const) add(r2, label, () => e.characterSprite(P({ weapon: w, shield: sh, outfit: w === "staff" ? "robe" : w === "bow" ? "light" : "heavy" }), anim, frameOf(anim), dir));
  const r3 = row("NPCs"); for (const n of e.scene.npcs) add(r3, n.name.split(",")[0]!, () => e.characterSprite(n.spec, anim, frameOf(anim), dir));
  const r4 = row("Enemies"); add(r4, "Footpad (human)", () => e.characterSprite(e.scene.enemies[0]!.spec!, anim, frameOf(anim), dir)); add(r4, "Moor Hound (animal)", () => e.creatureSprite("hound", anim, frameOf(anim), dir)); add(r4, "Stone Golem (creature)", () => e.creatureSprite("golem", anim, frameOf(anim), dir));
  const frameOf = (a: Anim): number => Math.floor(performance.now() / s.frameMs[a]) % s.frames[a];
  const draw = (): void => { for (const k of bar.children) k.classList.toggle("on", k.textContent === anim || k.textContent === "face " + dir); };
  const loop = (): void => { for (const c of cards) { const sp = c.get().c; const k = Math.max(1, Math.min(6, Math.floor(150 / sp.height))); const w = sp.width * k, h = sp.height * k; if (c.c.width !== w) { c.c.width = w; c.c.height = h; } const g = c.c.getContext("2d")!; g.clearRect(0, 0, w, h); g.imageSmoothingEnabled = false; g.drawImage(sp, 0, 0, w, h); } raf = requestAnimationFrame(loop); }; draw(); loop();
}

function info(s: typeof STYLES[number]): void {
  let benchTxt = "";
  const e = eng!; const w = el("div", "lab-info"); stage.append(w);
  const t0 = performance.now(); e.warm(); const warm = performance.now() - t0;
  const render = (): void => {
    e.resize(stage.getBoundingClientRect().width, stage.getBoundingClientRect().height); const st = e.stats(); w.innerHTML = `<h2>${s.id.toUpperCase()} · ${s.name}</h2><p><i>${s.tagline}</i></p>${s.description.map((d) => `<p>${d}</p>`).join("")}<h3>Palette (${s.palette.length} declared)</h3><p>${s.palette.map((c) => `<span class="sw" style="background:${c}"></span>`).join("")}</p>
    <h3>Technical</h3><table><tr><th>Native tile</th><td>${s.tile}px</td></tr><tr><th>Integer scale</th><td>x${st.devScale} device px (≈${st.tilePx.toFixed(0)} CSS px per tile)</td></tr><tr><th>Full atlas build</th><td>${warm.toFixed(0)} ms, ${st.atlasSprites} sprites, ${st.atlasMB.toFixed(1)} MB canvas memory</td></tr><tr><th>Frame (this device, live)</th><td>${st.frameMs.toFixed(1)} ms/frame, draw ${st.drawMs.toFixed(1)} ms</td></tr></table>
    <p><button class="lab-chip" id="bench">Run 5 s benchmark</button> <button class="lab-chip" id="bench60">Run 60 s sustained</button> <button class="lab-chip" id="benchsw">Style-switch test</button> <button class="lab-chip" id="qual">Quality: ${e.quality}</button> <span id="benchout">${benchTxt}</span></p><h3>Known prototype limitations</h3><ul>${s.limitations.map((d) => `<li>${d}</li>`).join("")}</ul><p style="opacity:.6">Lab build ${LAB_VERSION}. Numbers from a phone are device measurements; numbers from a desktop are not phone numbers.</p>`;
    (w.querySelector("#qual") as HTMLElement).onclick = (ev) => { e.quality = e.quality === "auto" ? "high" : e.quality === "high" ? "low" : "auto"; (ev.target as HTMLElement).textContent = `Quality: ${e.quality}`; };
    (w.querySelector("#bench60") as HTMLElement).onclick = () => { const out = w.querySelector("#benchout") as HTMLElement; benchTxt = "running 60 s…"; out.textContent = benchTxt; bench(e, 60000).then((r) => { benchTxt = r; out.textContent = r; }); };
    (w.querySelector("#benchsw") as HTMLElement).onclick = () => { const out = w.querySelector("#benchout") as HTMLElement; benchTxt = "switching…"; out.textContent = benchTxt; switchTest(e).then((r) => { benchTxt = r; out.textContent = r; }); };
    (w.querySelector("#bench") as HTMLElement).onclick = () => { const out = w.querySelector("#benchout") as HTMLElement; out.textContent = "running…"; benchTxt = "running…"; bench(e).then((r) => { benchTxt = r; out.textContent = r; }); };
  };
  render(); raf = window.setInterval(render, 4000) as unknown as number;
}
async function bench(e: LabEngine, ms = 5000): Promise<string> {
  const r = stage.getBoundingClientRect(); e.resize(r.width, r.height); e.warm(); const d: number[] = []; const t0 = performance.now(); let n = 0; const heap = (): number => ((performance as unknown as { memory?: { usedJSHeapSize: number } }).memory?.usedJSHeapSize ?? 0) / 1048576; const h0 = heap(); let jank = 0, last = t0; const iv: number[] = []; e.passMs = {}; e.passN = 0; e.terrRebuilds = 0; const sw0 = e.qSwitches;
  while (performance.now() - t0 < ms) { const nowT = performance.now(); if (nowT - last > 34) jank++; if (n > 0) iv.push(nowT - last); last = nowT; const a = performance.now(); e.frame(a); d.push(performance.now() - a); n++; await new Promise((res) => requestAnimationFrame(res)); }
  iv.sort((x, y) => x - y); const ivp = (p: number): number => iv.length ? iv[Math.min(iv.length - 1, Math.floor(iv.length * p))]! : 0; d.sort((x, y) => x - y); const mean = d.reduce((x, y) => x + y, 0) / d.length; const pc = (p: number): number => d[Math.min(d.length - 1, Math.floor(d.length * p))]!; const h1 = heap();
  return `${n} frames over ${(ms / 1000).toFixed(0)} s · draw ms mean ${mean.toFixed(2)} / p95 ${pc(0.95).toFixed(2)} / p99 ${pc(0.99).toFixed(2)} / max ${d[d.length - 1]!.toFixed(1)} · frames >34 ms apart: ${jank} (${(jank / n * 100).toFixed(1)}%) · fps ${(n / (ms / 1000)).toFixed(1)} · quality ${e.quality}→${e.qEff} (${e.qSwitches - sw0} switches) · terrain rebuilds ${e.terrRebuilds} · frame interval p50 ${ivp(0.5).toFixed(1)} / p95 ${ivp(0.95).toFixed(1)} / p99 ${ivp(0.99).toFixed(1)} ms` + (h0 ? ` · JS heap ${h0.toFixed(0)}→${h1.toFixed(0)} MB` : " · heap n/a") + ` · ${r.width.toFixed(0)}×${r.height.toFixed(0)} CSS px`;
}

function baseline(): void {
  const f = document.createElement("iframe"); f.src = "./index.html?test=1&lab=1"; f.title = "Current Varath baseline"; stage.append(f);
  const note = el("div", "lab-chipset"); note.style.top = "auto"; note.style.bottom = "0"; note.innerHTML = `<span style="font:12px system-ui;color:#ccc">Current game (production renderer, offline test character). Same engine and rules; scene is the real starting region, not the lab scene.</span>`;
  for (const [label, x, y, obj, mode] of [["Shop", 202, 190, "shop_quartermaster", "shop"], ["Dialogue", 161, 163, "aldric", "talk"], ["Anvil", 190, 191, "anvil_1", ""], ["Bank", 194, 192, "bank_1", ""]] as [string, number, number, string, string][]) {
    const b = el("button", "lab-chip", label); b.onclick = () => { const w = f.contentWindow as unknown as { __varath?: { game: { teleport(x: number, y: number): void; dispatch(i: unknown): void } } }; w.__varath?.game.teleport(x + 1, y); setTimeout(() => w.__varath?.game.dispatch({ type: "INTERACT", objId: obj, path: [], ...(mode ? { mode } : {}) }), 500); }; note.append(b);
  }
  stage.append(note);
}


/** Dispose + regenerate each style's atlas repeatedly: build time and heap drift when styles are switched. */
async function switchTest(e: LabEngine): Promise<string> {
  const heap = (): number => ((performance as unknown as { memory?: { usedJSHeapSize: number } }).memory?.usedJSHeapSize ?? 0) / 1048576; const ids = ["d", "r1", "r2", "r3"]; const times: Record<string, number[]> = {}; const h0 = heap(); const keep = e.style;
  const r = stage.getBoundingClientRect(); for (let cycle = 0; cycle < 6; cycle++) for (const id of ids) { const st = STYLES.find((x) => x.id === id)!; e.dispose(id); e.setStyle(st); e.resize(r.width, r.height); const t = performance.now(); e.warm(); (times[id] ??= []).push(performance.now() - t); await new Promise((res) => setTimeout(res, 30)); }
  e.setStyle(keep); const m = (a: number[]): string => `${(a.reduce((x, y) => x + y, 0) / a.length).toFixed(0)} ms (first ${a[0]!.toFixed(0)}, last ${a[a.length - 1]!.toFixed(0)})`;
  return "atlas rebuild after dispose, 6 cycles: " + ids.map((id) => `${id}: ${m(times[id]!)}`).join(" · ") + (h0 ? ` · heap ${h0.toFixed(0)}→${heap().toFixed(0)} MB` : "");
}

const ICON_GROUPS: [string, string[]][] = [
  ["Weapons", ["sword", "dagger", "axe", "mace", "bow", "crossbow", "staff", "arrow", "hammer"]], ["Armour", ["helm", "plate", "leather", "boots", "gloves", "cape", "shield", "ring"]],
  ["Tools", ["pickaxe", "hatchet", "rod", "knife", "tongs", "key"]], ["Food & potions", ["fish", "fish_raw", "bread", "meat", "apple", "cheese", "potion", "potion_mana", "herb"]],
  ["Materials & currency", ["ore", "ore_coal", "ore_copper", "bar", "log", "log_oak", "gem", "scroll", "coin", "coin_stack"]],
  ["Skills", ["s_attack", "s_strength", "s_defence", "s_hitpoints", "s_ranged", "s_magic", "s_prayer", "s_mining", "s_smithing", "s_woodcutting", "s_fishing", "s_cooking", "s_crafting", "s_thieving", "s_agility", "s_farming", "s_hunter"]],
  ["Quest markers", ["q_new", "q_active", "q_done"]], ["Interface actions", ["ui_close", "ui_gear", "ui_pack", "ui_quest", "ui_skills", "ui_chat", "ui_heart", "ui_mana", "ui_lock", "ui_buy", "ui_sell", "ui_equip", "ui_check", "ui_info", "ui_map", "ui_book", "ui_up"]],
];
function icons(s: typeof STYLES[number]): void {
  const e = eng!; const w = el("div", "lab-icons"); stage.append(w); const have = new Set<string>([...ICON_IDS_BASE, ...(s.ext ? ICON_IDS_EXT : [])]);
  w.append(el("p", "note", `${s.ext ? "Full set" : "Base set only (the original prototype has no extended icons)"} · native ${e.iconCanvas("sword").width}px, shown at 3× integer scale, no smoothing · pixel density, perspective and light direction shared by every icon`));
  for (const [title, ids] of ICON_GROUPS) {
    const list = ids.filter((i) => have.has(i)); if (!list.length) continue; w.append(el("h4", "", title)); const row = el("div", "row");
    for (const id of list) { const c = el("div", "card"); const cv = document.createElement("canvas"); const ic = e.iconCanvas(id as AnyIcon); cv.width = ic.width; cv.height = ic.height; cv.getContext("2d")!.drawImage(ic, 0, 0); cv.style.width = ic.width * 3 + "px"; cv.style.height = ic.height * 3 + "px"; cv.style.imageRendering = "pixelated"; c.append(cv, document.createTextNode(id)); row.append(c); }
    w.append(row);
  }
}

/** Same camera, same state, every style: stacked full-width cells. One shared paused engine renders each cell in turn. */
function compare(): void {
  const wrap = el("div", "lab-compare"); stage.append(wrap); const sdat = SCENES.find((x) => x.id === sceneId)!.build(); const sp = sdat.spots[spotId] ?? Object.values(sdat.spots)[0]!;
  const bar = el("div", "lab-cmpbar"); wrap.append(bar);
  const sel = el("select", "lab-scene") as HTMLSelectElement; for (const x of SCENES) { const o = document.createElement("option"); o.value = x.id; o.textContent = x.label; o.selected = x.id === sceneId; sel.append(o); } sel.onchange = () => { sceneId = sel.value; spotId = ""; history.replaceState(null, "", url()); view(); }; bar.append(sel);
  for (const [id, spt] of Object.entries(sdat.spots)) { const b = el("button", "lab-chip" + (spt === sp ? " on" : ""), spt.label); b.onclick = () => { spotId = id; history.replaceState(null, "", url()); view(); }; bar.append(b); }
  for (const t of ["day", "dusk", "night"] as Tod[]) { const b = el("button", "lab-chip" + (tod === t ? " on" : ""), t); b.onclick = () => { tod = t; history.replaceState(null, "", url()); view(); }; bar.append(b); }
  const ids = ["current", "d", "r1", "r2", "r3"]; const cells: { id: string; cv: HTMLCanvasElement; box: HTMLElement }[] = [];
  const names: Record<string, string> = { current: "Current production visuals", d: "Style D (original prototype)", r1: "R1 · Classic Medieval Fantasy", r2: "R2 · Atmospheric Medieval Fantasy", r3: "R3 · Premium Medieval Fantasy (recommended)" };
  for (const id of ids) {
    const box = el("section", "lab-cell"); box.append(el("h4", "", names[id]!)); const wr = el("div", "lab-cellbox"); box.append(wr);
    if (id === "current") { const b = el("button", "lab-chip", sceneId === "varath" ? "Load the live game here (heavy)" : "The live game only exists for the Varath region") as HTMLButtonElement; b.disabled = sceneId !== "varath"; b.onclick = () => { b.remove(); const f = document.createElement("iframe"); f.src = "./index.html?test=1&lab=1"; f.title = "Current Varath"; wr.append(f); f.onload = () => setTimeout(() => { const w2 = f.contentWindow as unknown as { __varath?: { game: { teleport(x: number, y: number): void } } }; w2.__varath?.game.teleport(142 + sp.x, 152 + sp.y); }, 2500); }; wr.append(b); }
    else { const cv = document.createElement("canvas"); cv.className = "lab-cmpcv"; wr.append(cv); cells.push({ id, cv, box: wr }); }
    wrap.append(box);
  }
  const ce = new LabEngine(document.createElement("canvas"), STYLES.find((x) => x.id === "d")!); ce.setScene(sceneId); ce.paused = true; ce.tod = tod; ce.fireflies = true; let i = 0; let last = 0;
  const loop = (now: number): void => { raf = requestAnimationFrame(loop); if (now - last < 70) return; last = now; const c = cells[i++ % cells.length]!; const st = STYLES.find((x) => x.id === c.id)!; const r = c.box.getBoundingClientRect(); if (r.width < 10) return;
    ce.setStyle(st); ce.tod = tod; ce.resize(r.width, Math.round(r.width * 0.78)); ce.teleport(sp.x, sp.y); ce.frame(now); const dw = ce.canvas.width, dh = ce.canvas.height; if (c.cv.width !== dw) { c.cv.width = dw; c.cv.height = dh; c.cv.style.width = "100%"; } const g = c.cv.getContext("2d")!; g.imageSmoothingEnabled = false; g.drawImage(ce.canvas, 0, 0); };
  raf = requestAnimationFrame(loop); (window as unknown as Record<string, unknown>)["__lab"] = { ceng: ce };
}

chips(); tabsBar(); view();
