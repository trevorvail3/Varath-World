/**
 * Lab interface panels. Markup (class names) is the CONTRACT between this file and every style's CSS: styles restyle freely
 * (borders, frames via generated images, fonts, spacing) but never change behaviour. Panels run real interactions
 * (buy, craft, equip, select) on a tiny shared state so every style is judged on identical flows.
 */
import type { IconId, AnyIcon, CharSpec } from "./types.ts";
import type { LabEngine } from "./engine.ts";

interface Item { id: string; icon: AnyIcon; bonus?: { atk?: number; def?: number; rng?: number; mag?: number }; heal?: number; name: string; desc: string; price: number; slot?: "weapon" | "shield" | "body" | "head" | "feet"; stats?: string; spec?: { weapon?: "sword" | "bow" | "staff" | "pickaxe" | "none"; shield?: boolean; outfit?: "civil" | "light" | "heavy" | "robe" } }
export const ITEMS: Record<string, Item> = {
  sword: { id: "sword", bonus: { atk: 4 }, icon: "sword", name: "Knucklestone Sword", desc: "A blunt, heavy blade. Better than fists, barely.", price: 60, slot: "weapon", stats: "Slash +4  Speed 4", spec: { weapon: "sword" } },
  bow: { id: "bow", bonus: { rng: 5 }, icon: "bow", name: "Ashwood Shortbow", desc: "Light and quick. Needs arrows in the Ammo slot.", price: 85, slot: "weapon", stats: "Ranged +5  Speed 3", spec: { weapon: "bow" } },
  staff: { id: "staff", bonus: { mag: 6 }, icon: "staff", name: "Ashwood Staff", desc: "Carved from a lightning-struck tree.", price: 80, slot: "weapon", stats: "Magic +6  Speed 5", spec: { weapon: "staff" } },
  pickaxe: { id: "pickaxe", bonus: { atk: 1 }, icon: "pickaxe", name: "Iron Pickaxe", desc: "Mining tool. Also swings, badly.", price: 20, slot: "weapon", stats: "Mining 1  Crush +1", spec: { weapon: "pickaxe" } },
  shield: { id: "shield", bonus: { def: 4 }, icon: "shield", name: "Oak Shield", desc: "Banded oak. Turns a blade, not a hammer.", price: 45, slot: "shield", stats: "Defence +4", spec: { shield: true } },
  plate: { id: "plate", bonus: { def: 14 }, icon: "plate", name: "Knucklestone Plate", desc: "Heavy, forgiving, loud.", price: 300, slot: "body", stats: "Defence +14  Weight 12", spec: { outfit: "heavy" } },
  leather: { id: "leather", bonus: { def: 6 }, icon: "leather", name: "Hunter's Leathers", desc: "Supple and quiet.", price: 120, slot: "body", stats: "Defence +6", spec: { outfit: "light" } },
  robe: { id: "robe", bonus: { mag: 3, def: 1 }, icon: "scroll", name: "Hedge Robe", desc: "Threadbare, but it channels.", price: 70, slot: "body", stats: "Magic +3", spec: { outfit: "robe" } },
  tunic: { id: "tunic", bonus: { def: 0 }, icon: "boots", name: "Plain Tunic", desc: "Wool and hope.", price: 5, slot: "body", stats: "—", spec: { outfit: "civil" } },
  helm: { id: "helm", bonus: { def: 3 }, icon: "helm", name: "Iron Helm", desc: "Dented already.", price: 90, slot: "head", stats: "Defence +3" },
  fish: { id: "fish", icon: "fish", name: "Cooked Ashfin", desc: "Restores 4 Hitpoints.", price: 10 }, bread: { id: "bread", icon: "bread", name: "Brenna's Loaf", desc: "Restores 3 Hitpoints.", price: 6 },
  potion: { id: "potion", icon: "potion", name: "Draught of Vigour", desc: "Restores 8 Hitpoints.", price: 40 }, ore: { id: "ore", icon: "ore", name: "Knucklestone Ore", desc: "Heavy grey ore with a rust-red vein.", price: 12 },
  bar: { id: "bar", icon: "bar", name: "Knucklestone Bar", desc: "Smelted at a furnace.", price: 30 }, log: { id: "log", icon: "log", name: "Ashwood Log", desc: "Dry and straight.", price: 8 }, gem: { id: "gem", icon: "gem", name: "Cut Garnet", desc: "A fine red stone.", price: 150 },
  raw: { id: "raw", icon: "fish_raw", name: "Raw Ashfin", desc: "Silver-grey and cold from the head-stream.", price: 4 }, cheese: { id: "cheese", icon: "cheese", name: "Hill Cheese", desc: "Sharp, waxed, keeps all winter.", price: 9, heal: 3 }, apple: { id: "apple", icon: "apple", name: "Orchard Apple", desc: "Crisp and a little sour.", price: 3, heal: 2 }, stew: { id: "stew", icon: "meat", name: "Brenna's Stew", desc: "Barley, onion and whatever was nearest.", price: 14, heal: 6 }, dagger: { id: "dagger", icon: "dagger", bonus: { atk: 2 }, name: "Footpad's Knife", desc: "Short, quick, and not yours.", price: 25, slot: "weapon", stats: "Stab +2  Speed 2", spec: { weapon: "sword" } },
  arrow: { id: "arrow", icon: "arrow", name: "Flint Arrows", desc: "Stack of 25.", price: 1 }, hammer: { id: "hammer", icon: "hammer", name: "Smith's Hammer", desc: "Needed at the anvil.", price: 15 }, coin: { id: "coin", icon: "coin", name: "Coins", desc: "Worn Varath coin.", price: 1 },
};
export const state = { gold: 142, pack: ["sword", "shield", "fish", "fish", "ore", "ore", "ore", "bar", "log", "log", "potion", "hammer", "arrow", "gem", "bread", "pickaxe", "tunic", "leather", "plate", "robe", "bow", "staff", "helm", "raw", "raw", "apple", "apple", "cheese"] as (string | null)[], equipped: { weapon: "sword", shield: "shield", body: "tunic", head: null as string | null }, sel: 0, hp: 18, quest: 1, smith: { recipe: 0, progress: 0, running: false }, shopTab: 0, shopSel: "sword" as string | null, tab: { smith: 1, cook: 0 } as Record<string, number>, recipe: { smith: 0, cook: 0 } as Record<string, number>, prog: { smith: 0, cook: 0 } as Record<string, number>, running: { smith: false, cook: false } as Record<string, boolean>, codexSel: 0, beastSel: 0 };

const el = (tag: string, cls = "", html = ""): HTMLElement => { const e = document.createElement(tag); if (cls) e.className = cls; if (html) e.innerHTML = html; return e; };
const icon = (eng: LabEngine, id: AnyIcon, cls = "icon"): HTMLCanvasElement => { const c = eng.iconCanvas(id); const n = document.createElement("canvas"); n.width = c.width; n.height = c.height; n.className = cls; n.getContext("2d")!.drawImage(c, 0, 0); return n; };

export interface Ctx { eng: LabEngine; close: () => void; toast: (s: string) => void; refresh: () => void; openPanel: (n: string) => void }

function frame(ctx: Ctx, title: string, iconId: AnyIcon, body: HTMLElement, cls = ""): HTMLElement {
  const p = el("section", `panel ${cls}`); const head = el("header", "panel-head"); head.append(icon(ctx.eng, iconId, "icon head-icon"), el("h2", "panel-title", title));
  const x = el("button", "btn small close"); x.setAttribute("aria-label", "Close"); x.append(icon(ctx.eng, "ui_close", "icon")); x.onclick = ctx.close; head.append(x);
  const b = el("div", "panel-body"); b.append(body); p.append(head, b); return p;
}
function tabs(names: string[], on: number, f: (i: number) => void): HTMLElement { const t = el("nav", "tabs"); names.forEach((n, i) => { const b = el("button", "tab" + (i === on ? " on" : ""), n); b.onclick = () => f(i); t.append(b); }); return t; }
function tip(ctx: Ctx, it: Item): HTMLElement { const t = el("div", "tooltip"); t.append(icon(ctx.eng, it.icon, "icon"), el("b", "tip-name", it.name), el("p", "tip-desc", it.desc)); if (it.stats) t.append(el("p", "tip-stats", it.stats)); t.append(el("p", "tip-price", `Value ${it.price} coins`)); return t; }
const goldBadge = (ctx: Ctx): HTMLElement => { const g = el("div", "gold"); g.append(icon(ctx.eng, "coin", "icon"), el("span", "gold-n", String(state.gold))); return g; };

function pack(ctx: Ctx): HTMLElement {
  const wrap = el("div", "pack"); const grid = el("div", "grid-slots");
  for (let i = 0; i < 28; i++) { const id = state.pack[i] ?? null; const s = el("button", "slot" + (i === state.sel ? " sel" : "") + (id ? "" : " empty")); if (id) { s.append(icon(ctx.eng, ITEMS[id]!.icon)); if (id === "arrow") s.append(el("span", "qty", "25")); } s.onclick = () => { state.sel = i; ctx.refresh(); }; grid.append(s); }
  wrap.append(grid); const id = state.pack[state.sel]; const side = el("div", "pack-side"); if (id) { const it = ITEMS[id]!; side.append(tip(ctx, it)); if (it.slot) { const b = el("button", "btn primary", "Equip"); b.onclick = () => equip(ctx, id); side.append(b); } else if (/fish|bread|potion/.test(id)) { const b = el("button", "btn primary", "Eat"); b.onclick = () => { state.hp = Math.min(20, state.hp + 4); ctx.eng.player.hp = state.hp; state.pack[state.sel] = null; ctx.toast(`You eat the ${it.name}. +4 HP`); ctx.refresh(); }; side.append(b); } } wrap.append(side); wrap.append(goldBadge(ctx)); return frame(ctx, "Pack", "ui_pack", wrap);
}
function equip(ctx: Ctx, id: string): void { const it = ITEMS[id]!; Object.assign(ctx.eng.player.spec, it.spec ?? {}); if (it.slot === "weapon") { state.equipped.weapon = id; if (id === "bow" || id === "staff") ctx.eng.player.spec.shield = false; } if (it.slot === "shield") { state.equipped.shield = id; if (ctx.eng.player.spec.weapon === "bow" || ctx.eng.player.spec.weapon === "staff") ctx.eng.player.spec.weapon = "sword"; } if (it.slot === "body") state.equipped.body = id; if (it.slot === "head") state.equipped.head = id; ctx.toast(`Equipped ${it.name}`); ctx.refresh(); }
function gear(ctx: Ctx): HTMLElement {
  const w = el("div", "gear"); const paper = el("div", "paperdoll"); const eq = state.equipped; const sp = ctx.eng.player.spec;
  const fig = document.createElement("canvas"); const s = ctx.eng.characterSprite({ ...sp }, "idle", 0, "d"); fig.width = s.c.width; fig.height = s.c.height; fig.className = "figure"; fig.getContext("2d")!.drawImage(s.c, 0, 0); paper.append(fig);
  const slots: [string, string | null, string][] = [["head", eq.head, "helm"], ["weapon", eq.weapon, "sword"], ["body", eq.body, "leather"], ["shield", eq.shield, "shield"]];
  const col = el("div", "gear-slots"); for (const [n, id, ph] of slots) { const b = el("button", "slot gear-slot " + n + (id ? "" : " empty")); b.title = n; b.append(icon(ctx.eng, (id ? ITEMS[id]!.icon : ITEMS[ph]!.icon) as IconId, id ? "icon" : "icon ghost")); b.onclick = () => { if (id) { if (n === "weapon") { sp.weapon = "none"; eq.weapon = ""; } if (n === "shield") { sp.shield = false; eq.shield = ""; } if (n === "body") { sp.outfit = "civil"; eq.body = "tunic"; } ctx.refresh(); } }; col.append(b); }
  const stats = el("dl", "bonus"); const bonus: [string, string][] = [["Attack", sp.weapon === "none" ? "+0" : "+4"], ["Defence", sp.outfit === "heavy" ? "+14" : sp.outfit === "light" ? "+6" : "+0"], ["Ranged", sp.weapon === "bow" ? "+5" : "+0"], ["Magic", sp.weapon === "staff" ? "+6" : "+0"]]; for (const [k, v] of bonus) stats.append(el("dt", "", k), el("dd", "", v));
  w.append(paper, col, stats); return frame(ctx, "Equipment", "ui_gear", w);
}
const SK: [IconId, string, number, number][] = [["s_attack", "Attack", 14, .4], ["s_strength", "Strength", 12, .7], ["s_defence", "Defence", 9, .2], ["s_hitpoints", "Hitpoints", 15, .5], ["s_ranged", "Ranged", 5, .6], ["s_magic", "Magic", 3, .3], ["s_mining", "Mining", 18, .8], ["s_smithing", "Smithing", 11, .1], ["s_woodcutting", "Woodcutting", 8, .5], ["s_fishing", "Fishing", 21, .9], ["s_cooking", "Cooking", 7, .35], ["s_crafting", "Crafting", 4, .55]];
function skills(ctx: Ctx): HTMLElement { const g = el("div", "skill-grid"); for (const [i, n, l, p] of SK) { const c = el("div", "skill-cell"); c.append(icon(ctx.eng, i), el("span", "lvl", String(l)), el("span", "sk-name", n)); const b = el("div", "bar xp"); const f = el("i", "fill"); f.style.width = p * 100 + "%"; b.append(f); c.append(b); g.append(c); } return frame(ctx, "Skills", "ui_skills", g); }

// ---------------------------------------------------------------------------------------------------------------------------------
// Shared portraits (so merchant / smith / cook have the same identity in every scene)
const SPEC = (o: Partial<CharSpec>): CharSpec => ({ sex: "m", skin: 1, hair: 1, hairStyle: 0, outfit: "civil", weapon: "none", shield: false, role: "villager", accent: 0, ...o });
const PORTRAIT: Record<string, { name: string; title: string; spec: CharSpec; line: string }> = {
  merchant: { name: "Hespa", title: "Quartermaster", spec: SPEC({ sex: "f", role: "merchant", skin: 2, hair: 3, hairStyle: 2, accent: 2, build: 1 }), line: "Tools, seeds and sundries. Sell me your odds and ends, too." },
  smith: { name: "Aldric", title: "Smith of the Knuckle", spec: SPEC({ sex: "m", role: "smith", skin: 3, hair: 4, hairStyle: 1, accent: 4, beard: 2, build: 2 }), line: "Knucklestone takes a patient hand. Bring me bars and I'll show you." },
  cook: { name: "Brenna", title: "Cookhouse keeper", spec: SPEC({ sex: "f", role: "cook", skin: 0, hair: 5, hairStyle: 3, accent: 5, build: 2 }), line: "Cooked fish is ten coins. Don't fight hungry." },
};
function portraitCanvas(ctx: Ctx, spec: CharSpec, cls = "portrait"): HTMLCanvasElement { const c = document.createElement("canvas"); const s = ctx.eng.characterSprite(spec, "idle", 0, "d"); c.width = s.c.width; c.height = s.c.height; c.className = cls; c.getContext("2d")!.drawImage(s.c, 0, 0); return c; }
function dialogue(ctx: Ctx, who = "smith"): HTMLElement {
  const n = PORTRAIT[who] ?? PORTRAIT["smith"]!; const d = el("section", "dialog");
  const box = el("div", "dialog-box"); box.append(el("b", "name", `${n.name}, ${n.title}`), el("p", "text", n.line)); const ch = el("div", "choices");
  for (const [t, f] of [["I need work.", () => ctx.toast("Quest started: Ash and Knuckle")], ["Show me your wares.", () => ctx.openPanel(who === "merchant" ? "shop" : who === "cook" ? "crafting" : "smith")], ["Goodbye.", ctx.close]] as [string, () => void][]) { const b = el("button", "btn", t); b.onclick = f; ch.append(b); }
  box.append(ch); d.append(portraitCanvas(ctx, n.spec), box); return d;
}

// ---------------------------------------------------------------------------------------------------------------------------------
// FUNCTIONAL interfaces: merchant shop (buy / sell / compare), workstations (smith / cook): shared foundations, distinct trade identity.
const STOCK = ["pickaxe", "hammer", "dagger", "sword", "bow", "shield", "leather", "helm", "potion", "bread", "cheese", "apple", "arrow"];
const STATS: [keyof NonNullable<Item["bonus"]>, string][] = [["atk", "Attack"], ["def", "Defence"], ["rng", "Ranged"], ["mag", "Magic"]];
const sellPrice = (it: Item): number => Math.max(1, Math.floor(it.price * 0.4));
function compare(it: Item): HTMLElement | null {
  if (!it.bonus || !it.slot) return null; const eq = state.equipped[it.slot as keyof typeof state.equipped]; const cur = eq ? ITEMS[eq]?.bonus : undefined; const t = el("table", "cmp-table");
  t.append(el("caption", "cmp-cap", eq ? `Compared with your ${ITEMS[eq]!.name}` : "Nothing equipped in this slot"));
  for (const [k, label] of STATS) { const a = cur?.[k] ?? 0, b = it.bonus[k] ?? 0; if (!a && !b) continue; const d = b - a; const tr = el("tr", "cmp-row"); tr.append(el("th", "", label), el("td", "cmp-now", String(a)), el("td", "cmp-new", String(b)), el("td", "cmp " + (d > 0 ? "up" : d < 0 ? "down" : "same"), d === 0 ? "=" : (d > 0 ? "+" : "") + d)); t.append(tr); }
  return t;
}
function shop(ctx: Ctx): HTMLElement {
  const w = el("div", "shop trade-merchant"); const m = PORTRAIT["merchant"]!;
  const card = el("div", "merchant-card"); const who = el("div", "merchant-who"); who.append(el("b", "merchant-name", `${m.name}, ${m.title}`), el("p", "merchant-line", m.line)); card.append(portraitCanvas(ctx, m.spec, "portrait merchant-portrait"), who, goldBadge(ctx)); w.append(card);
  w.append(tabs(["Buy", "Sell"], state.shopTab, (i) => { state.shopTab = i; state.shopSel = null; ctx.refresh(); }));
  const body = el("div", "shop-body"); const list = el("div", "rows");
  const ids = state.shopTab === 0 ? STOCK : [...new Set(state.pack.filter((x): x is string => !!x && x !== "coin"))];
  if (!state.shopSel || !ids.includes(state.shopSel)) state.shopSel = ids[0] ?? null;
  for (const id of ids) {
    const it = ITEMS[id]; if (!it) continue; const buy = state.shopTab === 0; const price = buy ? it.price : sellPrice(it); const r = el("button", "row-item" + (id === state.shopSel ? " sel" : "") + (buy && state.gold < price ? " cant" : ""));
    const info = el("span", "info"); info.append(el("b", "name", it.name), el("span", "desc", it.stats ?? it.desc)); const p = el("span", "price"); p.append(icon(ctx.eng, "coin", "icon tiny"), String(price));
    r.append(icon(ctx.eng, it.icon), info); if (!buy) r.append(el("span", "qty-have", "×" + count(id))); if (buy && it.bonus && it.slot) { const eq = state.equipped[it.slot as keyof typeof state.equipped]; const cur = eq ? ITEMS[eq]?.bonus : undefined; let d = 0; for (const [k] of STATS) d += (it.bonus[k] ?? 0) - (cur?.[k] ?? 0); r.append(el("span", "cmp " + (d > 0 ? "up" : d < 0 ? "down" : "same"), d > 0 ? "▲" : d < 0 ? "▼" : "=")); }
    r.append(p); r.onclick = () => { state.shopSel = id; ctx.refresh(); }; list.append(r);
  }
  const det = el("div", "item-detail"); const sel = state.shopSel ? ITEMS[state.shopSel] : null;
  if (sel) {
    const buy = state.shopTab === 0; const price = buy ? sel.price : sellPrice(sel); det.append(tip(ctx, sel)); const c = compare(sel); if (c) det.append(c);
    const b = el("button", "btn primary big", buy ? `Buy for ${price}` : `Sell for ${price}`) as HTMLButtonElement; b.disabled = buy && state.gold < price;
    b.onclick = () => { if (buy) { if (state.gold < price) { ctx.toast("Not enough coins."); return; } const free = state.pack.findIndex((x) => !x); if (free < 0 && state.pack.length >= 28) { ctx.toast("Your pack is full."); return; } state.gold -= price; if (free >= 0) state.pack[free] = sel.id; else state.pack.push(sel.id); ctx.toast(`Bought ${sel.name} for ${price}.`); } else { const ix = state.pack.indexOf(sel.id); if (ix < 0) return; state.pack[ix] = null; state.gold += price; ctx.toast(`Sold ${sel.name} for ${price}.`); } ctx.refresh(); };
    det.append(b); if (buy && state.gold < price) det.append(el("p", "need", `You need ${price - state.gold} more coins.`));
  } else det.append(el("p", "empty", state.shopTab === 0 ? "Nothing for sale." : "You have nothing to sell."));
  body.append(list, det); w.append(body); return frame(ctx, "Ironvale General Store", "coin", w, "shop-panel");
}

interface Recipe { name: string; icon: AnyIcon; lvl: number; xp: number; needs: [string, number][]; out: string; cat: number }
const STATION = {
  smith: { title: "The Ashforge", skill: "Smithing", skillIcon: "s_smithing" as AnyIcon, lvl: 7, verb: "Smithing…", make: "Make", cats: ["Smelt", "Forge", "Armour"], keeper: "smith",
    recipes: [
      { name: "Knucklestone Bar", icon: "bar", lvl: 1, xp: 12, needs: [["ore", 2]], out: "bar", cat: 0 },
      { name: "Footpad's Knife", icon: "dagger", lvl: 1, xp: 14, needs: [["bar", 1]], out: "dagger", cat: 1 }, { name: "Smith's Hammer", icon: "hammer", lvl: 2, xp: 14, needs: [["bar", 1], ["log", 1]], out: "hammer", cat: 1 }, { name: "Knucklestone Sword", icon: "sword", lvl: 3, xp: 25, needs: [["bar", 2], ["log", 1]], out: "sword", cat: 1 },
      { name: "Oak Shield", icon: "shield", lvl: 5, xp: 35, needs: [["bar", 1], ["log", 2]], out: "shield", cat: 2 }, { name: "Iron Helm", icon: "helm", lvl: 8, xp: 50, needs: [["bar", 3]], out: "helm", cat: 2 }, { name: "Knucklestone Plate", icon: "plate", lvl: 14, xp: 120, needs: [["bar", 6], ["gem", 1]], out: "plate", cat: 2 },
    ] as Recipe[] },
  cook: { title: "Brenna's Cookhouse", skill: "Cooking", skillIcon: "s_cooking" as AnyIcon, lvl: 3, verb: "Cooking…", make: "Cook", cats: ["Fish", "Bakes", "Stews"], keeper: "cook",
    recipes: [
      { name: "Cooked Ashfin", icon: "fish", lvl: 1, xp: 30, needs: [["raw", 1]], out: "fish", cat: 0 },
      { name: "Brenna's Loaf", icon: "bread", lvl: 2, xp: 40, needs: [["apple", 2]], out: "bread", cat: 1 },
      { name: "Brenna's Stew", icon: "meat", lvl: 4, xp: 75, needs: [["raw", 1], ["apple", 1], ["cheese", 1]], out: "stew", cat: 2 },
    ] as Recipe[] },
};
const count = (id: string): number => state.pack.filter((x) => x === id).length;
function station(ctx: Ctx, kind: "smith" | "cook"): HTMLElement {
  const S = STATION[kind]; const k = PORTRAIT[S.keeper]!; const w = el("div", `workbench trade-${kind}`);
  const banner = el("div", "station-banner"); const who = el("div", "station-who"); who.append(el("b", "station-name", S.title), el("span", "station-keeper", `${k.name}, ${k.title}`)); const lv = el("span", "station-skill"); lv.append(icon(ctx.eng, S.skillIcon, "icon tiny"), `${S.skill} ${S.lvl}`);
  banner.append(portraitCanvas(ctx, k.spec, "portrait keeper-portrait"), who, lv); w.append(banner);
  w.append(tabs(S.cats, state.tab[kind]!, (i) => { state.tab[kind] = i; state.recipe[kind] = 0; ctx.refresh(); }));
  const shown = S.recipes.filter((r) => r.cat === state.tab[kind]); if (state.recipe[kind]! >= shown.length) state.recipe[kind] = 0;
  const list = el("div", "recipes"); shown.forEach((r, i) => { const locked = r.lvl > S.lvl; const b = el("button", "recipe" + (i === state.recipe[kind] ? " sel" : "") + (locked ? " locked" : "")); b.append(icon(ctx.eng, r.icon), el("span", "rname", r.name), el("span", "rlvl", locked ? `Needs ${r.lvl}` : `Lv ${r.lvl}`)); b.onclick = () => { state.recipe[kind] = i; ctx.refresh(); }; list.append(b); });
  const r = shown[state.recipe[kind]!]; const det = el("div", "detail");
  if (r) {
    const out = ITEMS[r.out]!; const res = el("div", "result"); res.append(icon(ctx.eng, out.icon), el("b", "dname", out.name), el("span", "result-stats", out.stats ?? (out.heal ? `Restores ${out.heal} Hitpoints` : out.desc))); det.append(res);
    const reqs = el("ul", "reqs"); let ok = true; const lock = r.lvl > S.lvl; if (lock) { ok = false; const li = el("li", "req miss"); li.append(icon(ctx.eng, S.skillIcon, "icon tiny"), `${S.skill} ${S.lvl}/${r.lvl}`); reqs.append(li); }
    for (const [id, n] of r.needs) { const have = count(id); const good = have >= n; ok = ok && good; const li = el("li", "req " + (good ? "ok" : "miss")); li.append(icon(ctx.eng, ITEMS[id]!.icon, "icon tiny"), `${ITEMS[id]!.name} ${have}/${n}`); reqs.append(li); }
    det.append(el("h4", "sub", "Requires"), reqs);
    const stock = el("div", "stock"); const have = new Map<string, number>(); for (const id of state.pack) if (id) have.set(id, (have.get(id) ?? 0) + 1); for (const [id, n] of have) { const it = ITEMS[id]; if (!it || !["ore", "bar", "log", "gem", "raw", "apple", "cheese"].includes(id)) continue; const c = el("span", "stock-item"); c.append(icon(ctx.eng, it.icon, "icon tiny"), el("i", "", String(n))); stock.append(c); }
    det.append(el("h4", "sub", "In your pack"), stock, el("p", "dxp", `${r.xp} ${S.skill} XP`));
    const bar = el("div", "bar progress"); const f = el("i", "fill"); f.style.width = state.prog[kind]! * 100 + "%"; bar.append(f); det.append(bar);
    const mk = el("button", "btn primary big", state.running[kind] ? S.verb : S.make) as HTMLButtonElement; mk.disabled = !ok || !!state.running[kind];
    mk.onclick = () => { state.running[kind] = true; state.prog[kind] = 0; const t = setInterval(() => { state.prog[kind] = state.prog[kind]! + 0.12; if (state.prog[kind]! >= 1) { clearInterval(t); state.running[kind] = false; state.prog[kind] = 0; for (const [id, n] of r.needs) for (let q = 0; q < n; q++) { const ix = state.pack.indexOf(id); if (ix >= 0) state.pack[ix] = null; } const fr = state.pack.findIndex((x) => !x); if (fr >= 0) state.pack[fr] = r.out; else state.pack.push(r.out); ctx.toast(`You make ${out.name}. +${r.xp} XP`); } ctx.refresh(); }, 120); ctx.refresh(); };
    det.append(mk);
  } else det.append(el("p", "empty", "No recipes here yet."));
  const body = el("div", "wb-body"); body.append(list, det); w.append(body); return frame(ctx, S.title, S.skillIcon, w, `workbench-panel trade-${kind}`);
}
const smith = (ctx: Ctx): HTMLElement => station(ctx, "smith"), crafting = (ctx: Ctx): HTMLElement => station(ctx, "cook");

// ---------------------------------------------------------------------------------------------------------------------------------
// NARRATIVE interfaces: artefacts of Varath (canon text is excerpted verbatim from src/content/quests.ts, lore.ts, monsters.ts)
const manuscript = (kind: string, ...kids: (HTMLElement | string)[]): HTMLElement => { const m = el("div", `manuscript ${kind}`); m.append(...kids); return m; };
function journal(ctx: Ctx): HTMLElement {
  const e = el("article", "entry active"); e.append(el("p", "entry-region", "Knuckle Hills · Act I"), el("h3", "entry-title", "Ash and Knuckle"));
  for (const t of ["You're new — I can tell, because you're watching me work instead of doing any.", "East wall's gone soft and I'm too old to quarry it. Know stone at all? Bring me a worked bar and I'll make it worth your while."]) e.append(el("p", "entry-text", t));
  const ul = el("ul", "steps"); ["Mine 3 pieces of Knucklestone", "Smelt a Knucklestone Bar at the furnace", "Bring the bar to Aldric"].forEach((t, i) => ul.append(el("li", i < 1 ? "done" : i === 1 ? "now" : "", t))); e.append(ul, el("p", "entry-giver", "— Aldric, at the outcrop"));
  const e2 = el("article", "entry locked"); e2.append(el("p", "entry-region", "Knuckle Hills · Act I"), el("h3", "entry-title", "The First Shard"), el("p", "entry-text faded", "Complete Ash and Knuckle to open this page."));
  return frame(ctx, "Quest Journal", "ui_book", manuscript("journal", e, e2), "narrative");
}
const LORE = [
  { t: "The Quarrel of the Two", cat: "The Two", src: "— copied from the scratch-marks worked into the Knuckle, by a hand that did not sign it —", p: ["There were Two before there was a Before. They did not love and they did not hate; those came later, and from them. They only disagreed, the way a thing disagrees with its own reflection.", "One struck. One fell. And where the fallen one lies is the stone under your boots, the river at your back, the mountain at your north — his body, and it remembers being a god."] },
  { t: "The Moon-Watcher's Verse", cat: "The Two", src: "— a verse cut into the wind-side of the Spine, the letters nearly gone —", p: ["She does not blink. Mark that, if you mark nothing else.", "A guilty thing watches. So does a grieving one. So does a guard. The verse does not choose for you."] },
  { t: "A Dead King's Money", cat: "Old Varath", src: "— Aldric, turning the coin over —", p: ["Old Varath mintage, worn smooth, and no coin I've ever known. The moor rats keep turning the things up. A dead king's money, in a rat's hole. Why?"] },
];
function lore(ctx: Ctx): HTMLElement {
  const wrap = el("div", "codex"); const list = el("nav", "codex-list"); const sel = state.codexSel % LORE.length; const L = LORE[sel]!;
  LORE.forEach((x, i) => { const b = el("button", "codex-item" + (i === sel ? " sel" : ""), x.t); b.onclick = () => { state.codexSel = i; ctx.refresh(); }; list.append(b); });
  const rd = el("article", "codex-reader"); rd.append(el("p", "entry-region", L.cat), el("h3", "entry-title", L.t), el("p", "entry-source", L.src)); for (const t of L.p) rd.append(el("p", "entry-text", t)); const seal = el("span", "seal"); seal.append(icon(ctx.eng, "q_done", "icon")); rd.append(seal);
  wrap.append(list, rd); return frame(ctx, "Archive · Lore", "scroll", manuscript("lore", wrap), "narrative");
}
function history(ctx: Ctx): HTMLElement {
  const ol = el("ol", "timeline"); for (const [era, t, d] of [["Before", "The Quarrel of the Two", "One struck, one fell. The stone remembers being a god."], ["Old Varath", "The Dead King's Mint", "Worn coin still surfaces in moor-rat holes: a king nobody now names."], ["Now", "The Knuckle Hills", "Aldric quarries what Old Varath left; footpads work the roads."]] as [string, string, string][]) { const li = el("li", "tl"); li.append(el("span", "tl-era", era), el("b", "tl-title", t), el("p", "tl-text", d)); ol.append(li); }
  return frame(ctx, "World History", "ui_book", manuscript("history", ol, el("p", "note", "As witnessed. Nothing here is stated as fact.")), "narrative");
}
const BEASTS = [
  { id: "hill_wolf", name: "Hill Wolf", lvl: 5, hp: 30, weak: "Stab", desc: "A lean grey wolf that hunts the Knuckle Hills in the cold months. Quick and wary.", seen: true },
  { id: "footpad", name: "Footpad", lvl: 4, hp: 25, weak: "Slash, Ranged", desc: "A nervy cutpurse working the hill roads — quick with a knife, quicker to run.", seen: true },
  { id: "unknown", name: "Unrecorded", lvl: 0, hp: 0, weak: "—", desc: "Something stalks the Old Wood. Nobody has lived to describe it.", seen: false },
];
function bestiary(ctx: Ctx): HTMLElement {
  const sel = state.beastSel % BEASTS.length; const wrap = el("div", "codex bestiary"); const grid = el("div", "beast-grid");
  BEASTS.forEach((b, i) => { const c = el("button", "beast-card" + (i === sel ? " sel" : "") + (b.seen ? "" : " unknown")); const cv = document.createElement("canvas"); const spr = b.id === "hill_wolf" ? ctx.eng.creatureSprite("hound", "idle", 0, "l") : b.id === "footpad" ? ctx.eng.characterSprite(SPEC({ role: "footpad", outfit: "light", weapon: "sword", skin: 2, accent: 3 }), "idle", 0, "d") : ctx.eng.creatureSprite("golem", "idle", 0, "d"); cv.width = spr.c.width; cv.height = spr.c.height; cv.className = "beast-portrait"; cv.getContext("2d")!.drawImage(spr.c, 0, 0); c.append(cv, el("span", "beast-name", b.seen ? b.name : "???")); c.onclick = () => { state.beastSel = i; ctx.refresh(); }; grid.append(c); });
  const B = BEASTS[sel]!; const rd = el("article", "codex-reader"); rd.append(el("p", "entry-region", B.seen ? `Level ${B.lvl} · ${B.hp} hitpoints` : "Undiscovered"), el("h3", "entry-title", B.seen ? B.name : "Unrecorded"), el("p", "entry-text", B.desc)); if (B.seen) rd.append(el("p", "entry-note", `Weak to: ${B.weak}`));
  wrap.append(grid, rd); return frame(ctx, "Bestiary", "s_hunter", manuscript("bestiary", wrap), "narrative");
}
function regionmap(ctx: Ctx): HTMLElement {
  const sc = ctx.eng.scene; const K = 4; const cv = document.createElement("canvas"); cv.width = sc.w * K; cv.height = sc.h * K; cv.className = "map-canvas"; const g = cv.getContext("2d")!; g.imageSmoothingEnabled = false;
  const INK: Record<string, string> = { grass: "#cdbb8c", moss: "#b9ae82", forest: "#a4a074", dirt: "#d9c598", road: "#a58a5c", rock: "#9d8a70", water: "#86a0a2", wall: "#6a5846", sand: "#e3d3a4", field: "#c2b078", planks: "#b8966a", cobble: "#b2a288", flag: "#b2a288" };
  for (let y = 0; y < sc.h; y++) for (let x = 0; x < sc.w; x++) { g.fillStyle = INK[sc.terrain[y]![x]!] ?? "#cdbb8c"; g.fillRect(x * K, y * K, K, K); }
  for (const p of sc.props) { if (p.kind.startsWith("tree")) { g.fillStyle = "#6f7a4e"; g.fillRect(p.x * K, p.y * K, K, K); } else if (p.kind === "ore_node") { g.fillStyle = "#a8503a"; g.fillRect(p.x * K + 1, p.y * K + 1, 2, 2); } else if (p.kind === "standing_stone" || p.kind === "gallows_oak" || p.kind === "kiln" || p.kind === "chest") { g.fillStyle = "#3e2e24"; g.fillRect(p.x * K, p.y * K, K, K); } else if (p.kind === "fishing_spot") { g.fillStyle = "#f4f0e0"; g.fillRect(p.x * K + 1, p.y * K + 1, 2, 2); } }
  for (const b of sc.buildings) { g.fillStyle = "#7a3a2e"; g.fillRect(b.x * K, b.y * K, 5 * K, 3 * K); g.strokeStyle = "#2a1c14"; g.strokeRect(b.x * K + .5, b.y * K + .5, 5 * K - 1, 3 * K - 1); }
  for (const n of sc.npcs) { g.fillStyle = "#2e4a8c"; g.fillRect(n.x * K, n.y * K, K, K); } for (const e of ctx.eng.enemies) { g.fillStyle = "#8a2a26"; g.fillRect(Math.round(e.fx) * K, Math.round(e.fy) * K, K, K); }
  g.fillStyle = "#e0902a"; const px = Math.round(ctx.eng.player.x) * K, py = Math.round(ctx.eng.player.y) * K; g.fillRect(px - 2, py - 2, K + 4, K + 4); g.fillStyle = "#1c2c58"; g.fillRect(px, py, K, K);
  const lg = el("ul", "legend"); for (const [c, t] of [["#e0902a", "You"], ["#2e4a8c", "Folk"], ["#8a2a26", "Hostile"], ["#a8503a", "Knucklestone"], ["#3e2e24", "Landmark"], ["#7a3a2e", "Building"]] as [string, string][]) { const li = el("li", ""); const sw = el("i", "sw"); sw.style.background = c; li.append(sw, t); lg.append(li); }
  return frame(ctx, sc.label, "ui_map", manuscript("regionmap", cv, lg, el("p", "note", "Drawn from the real tile data. Pins and legend are survey marks, not game art.")), "narrative");
}
function discovery(ctx: Ctx): HTMLElement {
  const d = el("section", "discovery"); const seal = el("span", "seal big"); seal.append(icon(ctx.eng, "q_new", "icon")); d.append(seal, el("p", "entry-region", "New discovery"), el("h3", "entry-title", "The Knuckle"), el("p", "entry-text", "Scratch-marks are worked into the stone, deep and deliberate. Whoever made them wanted it read."));
  const b = el("button", "btn primary", "Add to Archive"); b.onclick = () => { ctx.toast("Added to your Archive."); ctx.close(); }; d.append(b); return d;
}
function tooltipDemo(ctx: Ctx): HTMLElement { const w = el("div", "tip-demo"); w.append(tip(ctx, ITEMS.plate!), tip(ctx, ITEMS.potion!)); return frame(ctx, "Tooltips", "scroll", w); }
function toasts(ctx: Ctx): HTMLElement { const w = el("div", "toast-demo"); for (const s of ["Level up! Mining is now 19.", "You find a Cut Garnet.", "Quest complete: Ash and Knuckle", "You cannot reach that."]) w.append(el("div", "toast", s)); const b = el("button", "btn", "Fire a notification"); b.onclick = () => ctx.toast("Aldric nods. “That will do.”"); w.append(b); return frame(ctx, "Notifications", "ui_chat", w); }
function settings(ctx: Ctx): HTMLElement { const w = el("div", "settings"); for (const [n, on] of [["Sound effects", true], ["Music", false], ["Large text", false], ["Reduced motion", false], ["Show loot labels", true]] as [string, boolean][]) { const r = el("label", "set-row"); const i = document.createElement("input"); i.type = "checkbox"; i.checked = on; i.className = "switch"; r.append(el("span", "", n), i); w.append(r); } const sl = el("label", "set-row"); const s = document.createElement("input"); s.type = "range"; s.min = "60"; s.max = "240"; s.value = "100"; s.className = "slider"; s.oninput = () => { ctx.eng.zoom = Number(s.value) / 100; window.dispatchEvent(new Event("resize")); }; sl.append(el("span", "", "Zoom"), s); w.append(sl); return frame(ctx, "Settings", "ui_gear", w); }
function charinfo(ctx: Ctx): HTMLElement { const w = el("div", "charinfo"); const sp = ctx.eng.player.spec; const fig = document.createElement("canvas"); const s = ctx.eng.characterSprite(sp, "idle", 0, "d"); fig.width = s.c.width; fig.height = s.c.height; fig.className = "figure"; fig.getContext("2d")!.drawImage(s.c, 0, 0); const t = el("dl", "bonus"); for (const [k, v] of [["Name", "Wren"], ["Combat level", "11"], ["Total level", "127"], ["Coins", String(state.gold)], ["Playtime", "3h 12m"]]) t.append(el("dt", "", k), el("dd", "", v)); w.append(fig, t); return frame(ctx, "Character", "ui_gear", w); }
export function hud(ctx: Ctx): HTMLElement {
  const h = el("div", "hud"); const p = ctx.eng.player; const v = el("div", "vitals"); const hp = el("div", "bar hp"); hp.append(icon(ctx.eng, "ui_heart", "icon tiny")); const f = el("i", "fill"); f.style.width = (p.hp / p.max) * 100 + "%"; hp.append(f, el("span", "bar-n", `${Math.ceil(p.hp)}/${p.max}`)); const mp = el("div", "bar mana"); mp.append(icon(ctx.eng, "ui_mana", "icon tiny")); const f2 = el("i", "fill"); f2.style.width = "70%"; mp.append(f2, el("span", "bar-n", "21/30")); v.append(el("b", "hud-name", "Wren"), hp, mp, goldBadge(ctx)); h.append(v);
  const q = el("div", "quick"); for (const [id, n] of [["ui_pack", "pack"], ["ui_gear", "gear"], ["ui_skills", "skills"], ["ui_quest", "quests"], ["ui_chat", "settings"]] as [IconId, string][]) { const b = el("button", "btn quick-btn"); b.setAttribute("aria-label", n); b.append(icon(ctx.eng, id)); b.onclick = () => ctx.openPanel(n); q.append(b); } h.append(q); return h;
}
export const PANELS: Record<string, (c: Ctx) => HTMLElement> = { pack, gear, skills, quests: journal, journal, lore, history, bestiary, regionmap, discovery, dialogue: (c) => dialogue(c, "smith"), "dialogue-merchant": (c) => dialogue(c, "merchant"), "dialogue-cook": (c) => dialogue(c, "cook"), shop, smith, crafting, tooltips: tooltipDemo, toasts, settings, character: charinfo };
export const PANEL_LABELS: [string, string][] = [["pack", "Inventory"], ["gear", "Equipment"], ["skills", "Skills"], ["shop", "Merchant"], ["smith", "Blacksmith"], ["crafting", "Cooking"], ["tooltips", "Tooltips"], ["toasts", "Notices"], ["settings", "Settings"], ["character", "Character"], ["dialogue", "Dialogue"], ["journal", "Journal"], ["lore", "Lore"], ["history", "History"], ["bestiary", "Bestiary"], ["regionmap", "Region map"], ["discovery", "Discovery"]];
