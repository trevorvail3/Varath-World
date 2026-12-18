import "./base.css";
import { LabEngine } from "./engine.ts";
import { STYLES } from "./styles/index.ts";
import { PANELS, PANEL_LABELS, hud, state, type Ctx } from "./ui.ts";
import type { Anim, CharSpec, Tod } from "./types.ts";
import { LAB_VERSION } from "./version.ts";

const root = document.getElementById("lab")!;
const q = new URLSearchParams(location.search);
const BASE = "base";
let styleId = q.get("style") ?? "a"; let tab = q.get("tab") ?? "world";
const el = (t: string, c = "", h = ""): HTMLElement => { const e = document.createElement(t); if (c) e.className = c; if (h) e.innerHTML = h; return e; };

root.append(el("header", "lab-top"), el("nav", "lab-tabs"), el("main", "lab-stage"));
const top = root.children[0] as HTMLElement, tabsEl = root.children[1] as HTMLElement, stage = root.children[2] as HTMLElement;
let eng: LabEngine | null = null; let raf = 0; let openName = q.get("panel") ?? ""; let tod: Tod = (q.get("tod") as Tod) ?? "day";
const injected = new Set<string>();

function chips(): void {
  top.innerHTML = ""; const all: [string, string][] = [[BASE, "Current"], ...STYLES.map((s) => [s.id, `${s.id.toUpperCase()} · ${s.name}`] as [string, string])];
  for (const [id, label] of all) { const b = el("button", "lab-chip" + (id === styleId ? " on" : ""), label); b.onclick = () => { styleId = id; history.replaceState(null, "", url()); chips(); view(); }; top.append(b); }
}
function tabsBar(): void {
  tabsEl.innerHTML = ""; for (const [id, label] of [["world", "World"], ["chars", "Characters"], ["ui", "Interface"], ["info", "Info"]] as [string, string][]) { const b = el("button", "lab-tab" + (id === tab ? " on" : ""), label); b.onclick = () => { tab = id; history.replaceState(null, "", url()); tabsBar(); view(); }; tabsEl.append(b); }
}
const url = (): string => { const u = new URLSearchParams({ style: styleId, tab }); if (openName) u.set("panel", openName); if (tod !== "day") u.set("tod", tod); return "?" + u.toString(); };

function ensureStyleCss(): void {
  for (const s of STYLES) if (!injected.has(s.id)) { injected.add(s.id); const t = document.createElement("style"); t.textContent = s.ui.css; document.head.append(t); }
}
function stop(): void { cancelAnimationFrame(raf); raf = 0; }

function view(): void {
  stop(); stage.innerHTML = ""; ensureStyleCss();
  if (styleId === BASE) return baseline();
  const s = STYLES.find((x) => x.id === styleId)!;
  if (!eng) eng = new LabEngine(document.createElement("canvas"), s); eng.setStyle(s); eng.tod = tod;
  if (tab === "chars") return chars(s); if (tab === "info") return info(s); return world(s);
}

function toast(msg: string): void { const t = el("div", "lab-toast"); const w = el("div", "lab-ui"); w.dataset["style"] = styleId; w.style.cssText = "position:static;inset:auto;pointer-events:none"; w.style.fontFamily = STYLES.find((x) => x.id === styleId)?.ui.fontStack ?? ""; w.append(el("div", "toast", msg)); t.append(w); stage.append(t); setTimeout(() => t.remove(), 2200); }

function world(s: typeof STYLES[number]): void {
  const e = eng!; const cv = e.canvas; cv.className = "world"; stage.append(cv);
  const ui = el("div", "lab-ui"); ui.dataset["style"] = s.id; ui.style.fontFamily = s.ui.fontStack; for (const [k, v] of Object.entries(s.ui.vars?.() ?? {})) ui.style.setProperty(k, v); stage.append(ui);
  const log = el("div", "lab-log"); stage.append(log); e.onLog = () => { log.innerHTML = e.log.slice(0, 4).map((l) => `<div>${l}</div>`).join(""); };
  const ctx: Ctx = { eng: e, close: () => { openName = ""; paint(); }, toast, refresh: () => paint(), openPanel: (n) => { openName = n; paint(); } };
  e.onNpc = (n) => { openName = n.id === "merchant" ? "dialogue-merchant" : n.id === "smith" ? "dialogue" : ""; if (!openName) toast(`${n.name}: ${n.line}`); paint(); };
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
  const act = el("div", "lab-act"); for (const [t, f] of [["Attack", () => e.attackNearest()], ["Teleport: ruin", () => e.teleport(36, 11)], ["Teleport: fight", () => e.teleport(36, 19)], ["Home", () => { e.reset(); }]] as [string, () => void][]) { const b = el("button", "", t); b.style.padding = "0 10px"; b.onclick = f; act.append(b); } stage.append(act);
  if (q.get("act") === "fight") e.teleport(35, 19);
  if (q.get("act") === "ruin") e.teleport(36, 11);
  if (q.get("act") === "market") e.teleport(18, 13);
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
    <p><button class="lab-chip" id="bench">Run 5 s benchmark</button> <span id="benchout">${benchTxt}</span></p><h3>Known prototype limitations</h3><ul>${s.limitations.map((d) => `<li>${d}</li>`).join("")}</ul><p style="opacity:.6">Lab build ${LAB_VERSION}. Numbers from a phone are device measurements; numbers from a desktop are not phone numbers.</p>`;
    (w.querySelector("#bench") as HTMLElement).onclick = () => { const out = w.querySelector("#benchout") as HTMLElement; out.textContent = "running…"; benchTxt = "running…"; bench(e).then((r) => { benchTxt = r; out.textContent = r; }); };
  };
  render(); raf = window.setInterval(render, 4000) as unknown as number;
}
async function bench(e: LabEngine): Promise<string> {
  const r = stage.getBoundingClientRect(); e.resize(r.width, r.height); e.warm(); const d: number[] = []; const t0 = performance.now(); let n = 0;
  while (performance.now() - t0 < 5000) { const a = performance.now(); e.frame(a); d.push(performance.now() - a); n++; await new Promise((res) => requestAnimationFrame(res)); }
  d.sort((x, y) => x - y); const mean = d.reduce((x, y) => x + y, 0) / d.length; return `${n} frames, draw cost mean ${mean.toFixed(2)} ms, p95 ${d[Math.floor(d.length * 0.95)]!.toFixed(2)} ms, max ${d[d.length - 1]!.toFixed(1)} ms (${r.width.toFixed(0)}×${r.height.toFixed(0)} CSS px)`;
}

function baseline(): void {
  const f = document.createElement("iframe"); f.src = "./index.html?test=1&lab=1"; f.title = "Current Varath baseline"; stage.append(f);
  const note = el("div", "lab-chipset"); note.style.top = "auto"; note.style.bottom = "0"; note.innerHTML = `<span style="font:12px system-ui;color:#ccc">Current game (production renderer, offline test character). Same engine and rules; scene is the real starting region, not the lab scene.</span>`;
  for (const [label, x, y, obj, mode] of [["Shop", 202, 190, "shop_quartermaster", "shop"], ["Dialogue", 161, 163, "aldric", "talk"], ["Anvil", 190, 191, "anvil_1", ""], ["Bank", 194, 192, "bank_1", ""]] as [string, number, number, string, string][]) {
    const b = el("button", "lab-chip", label); b.onclick = () => { const w = f.contentWindow as unknown as { __varath?: { game: { teleport(x: number, y: number): void; dispatch(i: unknown): void } } }; w.__varath?.game.teleport(x + 1, y); setTimeout(() => w.__varath?.game.dispatch({ type: "INTERACT", objId: obj, path: [], ...(mode ? { mode } : {}) }), 500); }; note.append(b);
  }
  stage.append(note);
}

chips(); tabsBar(); view();
