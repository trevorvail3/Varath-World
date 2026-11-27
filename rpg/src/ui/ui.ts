/**
 * All of the interface: the HUD over the world, and every menu. Plain DOM — no
 * framework — built once and refreshed when opened. The look is the house
 * style: jet and gold, Cinzel caps over Garamond text.
 */
import * as THREE from "three";
import type { Game, UIHooks, Container } from "../game/game.ts";
import { CALLINGS, hasSave, saveSettings } from "../game/game.ts";
import { ITEMS, item, LORE, SPELLS, spell, EQUIP_SLOTS, type Item } from "../canon.ts";
import { SKILLS, SKILL_ORDER, PERKS, skillXpFor, levelUpsFor, type SkillId } from "../game/stats.ts";
import { QUESTS, type NPCDef } from "../game/content.ts";
import type { Dialogue, DialogueNode } from "../game/api.ts";
import { SITES, HALF, WORLD_SIZE, ROADS, riverX, riverHalfWidth, biomeAt } from "../world/layout.ts";
import { angleDiff, fmtNum, clamp } from "../util.ts";

const $ = <T extends HTMLElement = HTMLElement>(html: string): T => {
  const t = document.createElement("template");
  t.innerHTML = html.trim();
  return t.content.firstElementChild as T;
};
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

type Tab = "items" | "magic" | "skills" | "map" | "journal" | "lore" | "wait" | "smith" | "system";

export class UI implements UIHooks {
  root: HTMLElement;
  private hudEl!: HTMLElement;
  private compass!: HTMLElement;
  private compassStrip!: HTMLElement;
  private notes!: HTMLElement;
  private banner!: HTMLElement;
  private prompt!: HTMLElement;
  private eye!: HTMLElement;
  private bars!: { health: HTMLElement; grace: HTMLElement; stamina: HTMLElement; wrap: HTMLElement };
  private enemy!: { wrap: HTMLElement; name: HTMLElement; fill: HTMLElement };
  private spellEl!: HTMLElement;
  private vignette!: HTMLElement;
  private overlay!: HTMLElement;
  private fadeEl!: HTMLElement;
  private open: "none" | "menu" | "dialogue" | "shop" | "container" | "book" | "death" | "pause" | "title" = "title";
  private tab: Tab = "items";
  private itemFilter = "All";
  private hoverItem: string | null = null;
  private hoverSpell: string | null = null;
  private selSkill: SkillId = "edge";
  private mapBase: ImageData | null = null;
  private lastBars = { h: -1, g: -1, s: -1 };

  constructor(private g: Game) {
    this.root = document.getElementById("ui")!;
    this.buildHud();
    this.overlay = $(`<div class="overlay hidden"></div>`);
    this.fadeEl = $(`<div class="fade"></div>`);
    this.root.append(this.overlay, this.fadeEl);
    addEventListener("keydown", (e) => this.key(e));
    document.addEventListener("pointerlockchange", () => {
      if (!document.pointerLockElement && this.open === "none" && this.g.started && !this.g.player.dead) this.showPause();
    });
  }

  // ======================================================================== HUD
  private buildHud() {
    this.hudEl = $(`<div class="hud hidden">
      <div class="compass"><div class="compass-strip"></div><div class="compass-tick"></div></div>
      <div class="enemy hidden"><div class="enemy-name"></div><div class="bar enemy-bar"><i></i></div></div>
      <div class="notes"></div>
      <div class="banner"></div>
      <div class="crosshair"></div>
      <div class="eye"><span></span></div>
      <div class="prompt"></div>
      <div class="bars">
        <div class="bar grace"><i></i></div>
        <div class="bar health"><i></i></div>
        <div class="bar stamina"><i></i></div>
      </div>
      <div class="spell"></div>
      <div class="vignette"></div>
    </div>`);
    this.root.append(this.hudEl);
    const q = (s: string) => this.hudEl.querySelector(s) as HTMLElement;
    this.compass = q(".compass"); this.compassStrip = q(".compass-strip");
    this.notes = q(".notes"); this.banner = q(".banner"); this.prompt = q(".prompt"); this.eye = q(".eye");
    this.bars = { health: q(".bar.health i"), grace: q(".bar.grace i"), stamina: q(".bar.stamina i"), wrap: q(".bars") };
    this.enemy = { wrap: q(".enemy"), name: q(".enemy-name"), fill: q(".enemy-bar i") };
    this.spellEl = q(".spell"); this.vignette = q(".vignette");
  }

  showHud(on: boolean) { this.hudEl.classList.toggle("hidden", !on); }

  hud() {
    const g = this.g, p = g.player;
    // bars: shown when not full, always in combat
    const set = (el: HTMLElement, v: number, max: number, key: "h" | "g" | "s") => {
      const pct = clamp(v / max, 0, 1) * 100;
      if (Math.abs(pct - this.lastBars[key]) > 0.2) { el.style.width = `${pct}%`; this.lastBars[key] = pct; }
      el.parentElement!.classList.toggle("dim", pct >= 99.5 && p.combatT > 4);
    };
    set(this.bars.health, p.health, p.healthMax, "h");
    set(this.bars.grace, p.grace, p.graceMax, "g");
    set(this.bars.stamina, p.stamina, p.staminaMax, "s");
    // compass
    const heading = -p.yaw;
    const W = this.compass.clientWidth || 520;
    const span = Math.PI * 0.9;
    const items: string[] = [];
    const place = (bearing: number, html: string, cls: string) => {
      const rel = angleDiff(heading, bearing);
      if (Math.abs(rel) > span / 2) return;
      const x = W / 2 + (rel / (span / 2)) * (W / 2);
      items.push(`<span class="${cls}" style="left:${x.toFixed(1)}px">${html}</span>`);
    };
    ["N", "NE", "E", "SE", "S", "SW", "W", "NW"].forEach((d, i) => place((i * Math.PI) / 4, d, d.length === 1 ? "cdir major" : "cdir"));
    const pp = p.pos;
    const bearingTo = (x: number, z: number) => Math.atan2(x - pp.x, -(z - pp.z));
    if (g.location === "overworld") for (const s of SITES) {
      const d = Math.hypot(s.x - pp.x, s.z - pp.z);
      if (d > 260 || d < 8) continue;
      place(bearingTo(s.x, s.z), g.discovered.has(s.id) ? "◆" : "◇", `cmark ${g.discovered.has(s.id) ? "known" : ""}`);
    }
    const qt = g.questTarget();
    if (qt) place(bearingTo(qt.pos.x, qt.pos.z), "▼", "cmark quest");
    for (const a of g.actors) {
      if (a.dead || !a.hostile || (a.state !== "chase" && a.state !== "attack" && a.state !== "recover")) continue;
      if (a.pos.distanceTo(pp) > 60) continue;
      place(bearingTo(a.pos.x, a.pos.z), "•", "cmark foe");
    }
    this.compassStrip.innerHTML = items.join("");
    // enemy bar
    const t = g.target;
    if (t && g.targetT > 0 && !(t.npc && !t.hostile)) {
      this.enemy.wrap.classList.remove("hidden");
      this.enemy.name.textContent = t.name + (t.boss ? " ✦" : "");
      this.enemy.fill.style.width = `${clamp(t.hp / t.maxHp, 0, 1) * 100}%`;
    } else this.enemy.wrap.classList.add("hidden");
    // prompt
    const f = g.focus;
    if (f) {
      const det = f.detail?.() ?? "";
      this.prompt.innerHTML = `<b>E</b> ${esc(f.verb)} <span class="pname">${esc(f.name)}</span>${det ? `<div class="pdet">${esc(det)}</div>` : ""}`;
      this.prompt.style.opacity = "1";
    } else this.prompt.style.opacity = "0";
    // stealth eye
    this.eye.style.opacity = p.sneaking ? "1" : "0";
    const m = g.stealthMeter;
    (this.eye.firstElementChild as HTMLElement).style.height = `${Math.round(m * 100)}%`;
    this.eye.classList.toggle("seen", m >= 1);
    // spell
    const sp = SPELLS.find((s) => s.id === g.readied);
    this.spellEl.innerHTML = sp && g.spells.has(sp.id) ? `<span class="k">R</span> ${sp.icon} ${esc(sp.name)} <span class="cost">${Math.round(sp.cost * (g.prog.has("faith_1") ? 0.8 : 1))}</span>` : "";
    this.vignette.style.opacity = String(Math.max(g.hurtFlash, p.health / p.healthMax < 0.25 ? 0.35 + Math.sin(performance.now() / 200) * 0.1 : 0));
  }

  notify(text: string, kind: "info" | "quest" | "skill" | "level" | "warn" | "discover" = "info") {
    if (kind === "discover" || kind === "level") {
      this.banner.innerHTML = kind === "discover" ? `<small>Discovered</small>${esc(text)}` : `<small>Level Up</small>${esc(text)}`;
      this.banner.classList.remove("show"); void this.banner.offsetWidth; this.banner.classList.add("show");
      if (kind === "discover" && !text.startsWith("Lore")) return;
    }
    const n = $(`<div class="note ${kind}">${esc(text)}</div>`);
    this.notes.append(n);
    while (this.notes.children.length > 6) this.notes.firstElementChild!.remove();
    setTimeout(() => n.classList.add("out"), kind === "quest" ? 6000 : 4200);
    setTimeout(() => n.remove(), kind === "quest" ? 6800 : 5000);
  }

  fade(cb: () => void) {
    this.fadeEl.classList.add("on");
    setTimeout(() => { cb(); setTimeout(() => this.fadeEl.classList.remove("on"), 120); }, 420);
  }

  isOpen() { return this.open !== "none"; }

  closeAll() {
    this.overlay.classList.add("hidden");
    this.overlay.innerHTML = "";
    const wasTitle = this.open === "title";
    this.open = "none";
    this.g.input.pressed.clear();
    if (!wasTitle) { this.g.input.lock(); }
    for (const a of this.g.npcActors.values()) a.talkTarget = null;
  }

  private show(kind: UI["open"], html: string | HTMLElement) {
    this.g.input.unlock();
    this.open = kind;
    this.overlay.classList.remove("hidden");
    this.overlay.innerHTML = "";
    this.overlay.className = `overlay ov-${kind}`;
    if (typeof html === "string") this.overlay.innerHTML = html; else this.overlay.append(html);
  }

  private key(e: KeyboardEvent) {
    if (this.open === "none" || this.open === "title") return;
    const k = e.code;
    if (this.open === "dialogue") {
      const n = parseInt(e.key, 10);
      if (n >= 1 && n <= 9) { const b = this.overlay.querySelectorAll<HTMLButtonElement>(".dopt")[n - 1]; b?.click(); }
      if (k === "Escape" || k === "Tab") { e.preventDefault(); this.closeAll(); }
      return;
    }
    if (this.open === "death") return;
    if (this.open === "pause") { if (k === "Escape" || k === "Tab") { e.preventDefault(); this.closeAll(); } return; }
    if (this.open === "container" && (k === "KeyR")) { (this.overlay.querySelector(".takeall") as HTMLButtonElement | null)?.click(); return; }
    if (this.open === "menu") {
      const tabKeys: Record<string, Tab> = { KeyI: "items", KeyM: "map", KeyJ: "journal", KeyK: "skills", KeyP: "magic" };
      if (tabKeys[k] && this.tab !== tabKeys[k]) { this.setTab(tabKeys[k]!); return; }
      const d = parseInt(e.key, 10);
      if (d >= 1 && d <= 8) {
        const fav = this.hoverItem ?? (this.hoverSpell ? `spell:${this.hoverSpell}` : null);
        if (fav) { this.g.favorites[d - 1] = fav; this.notify(`Favourite ${d}: ${fav.startsWith("spell:") ? spell(fav.slice(6)).name : item(fav).name}`); this.render(); }
        return;
      }
    }
    if (k === "Tab" || k === "Escape" || k === "KeyE" || (this.open === "menu" && tabKeyMatches(k, this.tab)) || (this.open === "book" && k === "KeyE")) {
      e.preventDefault();
      if (k === "Escape" && this.open === "menu") { this.closeAll(); return; }
      this.closeAll();
    }
  }

  // ======================================================================== title & creation
  showTitle(onNew: (name: string, calling: string) => void, onContinue: () => void) {
    this.open = "title";
    this.overlay.className = "overlay ov-title";
    this.overlay.classList.remove("hidden");
    const can = hasSave();
    this.overlay.innerHTML = `
      <div class="title">
        <div class="t-kicker">IronVail Studios</div>
        <h1>VARATH</h1>
        <div class="t-sub">The Wolf in the Barrow</div>
        <p class="t-line">"There were Two before there was a Before. One struck. One fell. And where the fallen one lies is the stone under your boots."</p>
        <div class="t-buttons">
          ${can ? `<button class="btn primary" data-a="continue">Continue</button>` : ""}
          <button class="btn ${can ? "" : "primary"}" data-a="new">New Game</button>
          <button class="btn" data-a="settings">Settings</button>
        </div>
        <div class="t-foot">Desktop browser · mouse &amp; keyboard · WASD to move, mouse to look</div>
      </div>`;
    this.overlay.querySelector('[data-a="continue"]')?.addEventListener("click", () => onContinue());
    this.overlay.querySelector('[data-a="new"]')!.addEventListener("click", () => this.showCreate(onNew, onContinue));
    this.overlay.querySelector('[data-a="settings"]')!.addEventListener("click", () => {
      const back = () => this.showTitle(onNew, onContinue);
      this.overlay.innerHTML = `<div class="panel narrow"><h2>Settings</h2>${this.settingsHtml()}<div class="row end"><button class="btn primary" data-a="back">Back</button></div></div>`;
      this.wireSettings();
      this.overlay.querySelector('[data-a="back"]')!.addEventListener("click", back);
    });
  }

  private showCreate(onNew: (name: string, calling: string) => void, onContinue: () => void) {
    let sel = "sellsword";
    const draw = () => {
      this.overlay.innerHTML = `
        <div class="panel create">
          <h2>Who comes down the Ironvale road?</h2>
          <label class="field">Name <input id="cname" maxlength="20" placeholder="Traveller" value="${esc((document.getElementById("cname") as HTMLInputElement | null)?.value ?? "")}"></label>
          <div class="callings">${CALLINGS.map((c) => `
            <button class="calling ${c.id === sel ? "sel" : ""}" data-c="${c.id}">
              <b>${esc(c.name)}</b><span>${esc(c.desc)}</span>
            </button>`).join("")}</div>
          <p class="hint">Every skill rises with use, whatever you start as. A calling is only where you begin.</p>
          <div class="row end"><button class="btn" data-a="back">Back</button><button class="btn primary" data-a="go">Begin</button></div>
        </div>`;
      this.overlay.querySelectorAll<HTMLButtonElement>(".calling").forEach((b) => b.addEventListener("click", () => { sel = b.dataset.c!; draw(); }));
      this.overlay.querySelector('[data-a="back"]')!.addEventListener("click", () => this.showTitle(onNew, onContinue));
      this.overlay.querySelector('[data-a="go"]')!.addEventListener("click", () => onNew((document.getElementById("cname") as HTMLInputElement).value.trim(), sel));
    };
    draw();
  }

  showIntro(name: string, onGo: () => void) {
    this.open = "title";
    this.overlay.className = "overlay ov-title";
    this.overlay.classList.remove("hidden");
    this.overlay.innerHTML = `
      <div class="panel narrow intro">
        <h2>The Knuckle Hills, south of Ironvale</h2>
        <p>You came down the Ironvale road with a letter from the Pale Record, ${esc(name)}, and the Watch turned you back at the gate. <i>Bandits</i>, they said. The Watch always says bandits.</p>
        <p>The letter is short. <i>"A delver is wanted at Redmouth, on the Redrun. Ask for Maerwen. Bring a lamp."</i></p>
        <p>It is not quite dawn. The moon is still up. She does not blink.</p>
        <div class="controls">${controlsHtml()}</div>
        <div class="row end"><button class="btn primary" data-a="go">Walk on (click to look around)</button></div>
      </div>`;
    this.overlay.querySelector('[data-a="go"]')!.addEventListener("click", () => { onGo(); });
  }

  // ======================================================================== pause / death
  showPause() {
    this.show("pause", `<div class="panel narrow pause"><h2>Paused</h2>
      <div class="col">
        <button class="btn primary" data-a="resume">Resume</button>
        <button class="btn" data-a="items">Inventory &amp; Character</button>
        <button class="btn" data-a="save">Save</button>
        <button class="btn" data-a="load">Load last save</button>
        <button class="btn" data-a="system">Settings &amp; Controls</button>
        <button class="btn" data-a="quit">Quit to title</button>
      </div></div>`);
    const on = (a: string, f: () => void) => this.overlay.querySelector(`[data-a="${a}"]`)!.addEventListener("click", f);
    on("resume", () => this.closeAll());
    on("items", () => this.openMenu("items"));
    on("save", () => { this.g.save(true); });
    on("load", () => { if (this.g.load()) { this.notify("Game loaded."); this.closeAll(); } });
    on("system", () => this.openMenu("system"));
    on("quit", () => { this.g.save(); location.reload(); });
  }

  showDeath() {
    this.show("death", `<div class="death"><h1>You have fallen</h1><p>The stone under you is warm. It remembers being a god. It does not remember you.</p><button class="btn primary" data-a="load">Load last save</button></div>`);
    this.overlay.querySelector('[data-a="load"]')!.addEventListener("click", () => { this.g.respawnFromDeath(); this.closeAll(); });
  }

  // ======================================================================== books, dialogue
  showBook(title: string, text: string[]) {
    this.show("book", `<div class="book"><h2>${esc(title)}</h2>${text.map((t) => `<p>${esc(t)}</p>`).join("")}<div class="row end"><button class="btn" data-a="close">Close (E)</button></div></div>`);
    this.overlay.querySelector('[data-a="close"]')!.addEventListener("click", () => this.closeAll());
  }

  openDialogue(npc: NPCDef, d: Dialogue) {
    const g = this.g;
    const draw = (node: DialogueNode) => {
      const opts = node.options.filter((o) => !o.cond || o.cond(g));
      this.show("dialogue", `<div class="dialogue">
        <div class="dname">${esc(npc.name)} <span>${esc(npc.title)}</span></div>
        <p class="dtext">${esc(g.dialogueText(node))}</p>
        <div class="dopts">${opts.map((o, i) => `<button class="dopt" data-i="${i}"><b>${i + 1}</b> ${esc(o.text)}</button>`).join("")}</div>
      </div>`);
      this.overlay.querySelectorAll<HTMLButtonElement>(".dopt").forEach((b) => b.addEventListener("click", () => {
        const o = opts[+b.dataset.i!]!;
        this.g.audio.ui();
        o.act?.(g);
        if (this.open !== "dialogue") return; // the action opened something else
        if (o.end || !o.next) this.closeAll();
        else draw((d as Record<string, DialogueNode>)[o.next] ?? d.start);
      }));
    };
    draw(d.start);
  }

  // ======================================================================== shop & containers
  private accepts(npc: NPCDef, it: Item) {
    if (it.quest || it.id === "worn_coin") return false;
    const b = npc.shop!.buys;
    if (b === "all") return true;
    if (b === "gear") return ["Weapons", "Apparel", "Ammo"].includes(it.group) || /Bars|Ores|Gems|Jewellery|Drops|Rare/.test(it.cat);
    if (b === "magic") return it.group === "Books" || it.group === "Potions" || /Gems|Drops|Rare|Legendary|Quest/.test(it.cat) || it.kind === "staff" || it.armourClass === "robe" || /faced_coin/.test(it.id);
    return it.group === "Food" || it.group === "Potions" || /Fish|Meat|Drops|Herbs|Forage/.test(it.cat);
  }

  openShop(npc: NPCDef) {
    const g = this.g;
    const stock = new Map<string, number>(npc.shop!.stock.filter(([id]) => ITEMS[id]));
    const key = `shop_${npc.id}`;
    const saved = (g as unknown as { shopState?: Map<string, Map<string, number>> });
    saved.shopState ??= new Map();
    const st = saved.shopState.get(key) ?? stock;
    saved.shopState.set(key, st);
    const draw = () => {
      const mine = [...g.inv.counts].filter(([id]) => this.accepts(npc, item(id)) && !(g.inv.isEquipped(id) && g.inv.count(id) <= 1));
      this.show("shop", `<div class="panel shop">
        <h2>${esc(npc.name)} <small>${esc(npc.title)}</small></h2>
        <div class="gold">Your coin: <b>${fmtNum(g.inv.gold)}</b></div>
        <div class="cols">
          <div><h3>Buy</h3><div class="list">${[...st].filter(([, n]) => n > 0).map(([id, n]) => this.row(id, n, `${fmtNum(g.buyPrice(id))}`, "buy")).join("") || '<p class="empty">Sold out.</p>'}</div></div>
          <div><h3>Sell</h3><div class="list">${mine.map(([id, n]) => this.row(id, n, `${fmtNum(g.sellPrice(id))}`, "sell")).join("") || '<p class="empty">Nothing they want.</p>'}</div></div>
        </div>
        <div class="detail" id="detail"></div>
        <div class="row end"><button class="btn" data-a="close">Done (E)</button></div></div>`);
      this.overlay.querySelector('[data-a="close"]')!.addEventListener("click", () => this.closeAll());
      this.wireRows((id, act) => {
        if (act === "buy") {
          const price = g.buyPrice(id);
          if (g.inv.gold < price) { this.notify("You can't afford that.", "warn"); return; }
          g.inv.remove("worn_coin", price); g.inv.add(id, 1); st.set(id, (st.get(id) ?? 1) - 1); g.audio.coins();
        } else {
          const price = g.sellPrice(id);
          if (g.inv.isEquipped(id) && g.inv.count(id) <= 1) return;
          g.inv.remove(id, 1); g.inv.add("worn_coin", price); st.set(id, (st.get(id) ?? 0) + 1); g.audio.coins();
          if (id === "faced_coin" && g.stage("coin") === 20) { g.setStage("coin", 30); }
        }
        draw();
      });
    };
    draw();
  }

  openContainer(c: Container) {
    const g = this.g;
    const draw = () => {
      const rows = [...c.items].filter(([id, n]) => n > 0 && ITEMS[id]);
      this.show("container", `<div class="panel narrow container">
        <h2>${esc(c.name)}</h2>
        <div class="list">${rows.map(([id, n]) => this.row(id, n, "", "take")).join("") || '<p class="empty">Empty.</p>'}</div>
        <div class="detail" id="detail"></div>
        <div class="row end">${rows.length ? '<button class="btn primary takeall">Take all (R)</button>' : ""}<button class="btn" data-a="close">Close (E)</button></div></div>`);
      this.overlay.querySelector('[data-a="close"]')!.addEventListener("click", () => this.closeAll());
      this.overlay.querySelector(".takeall")?.addEventListener("click", () => { for (const [id, n] of rows) g.takeFrom(c, id, n); this.closeAll(); });
      this.wireRows((id) => { g.takeFrom(c, id, c.items.get(id) ?? 1); draw(); });
    };
    draw();
  }

  private row(id: string, n: number, price: string, act: string) {
    const it = item(id), g = this.g;
    const eq = g.inv.isEquipped(id) ? '<span class="eq">◆</span>' : "";
    const stat = it.kind ? `<span class="st">⚔ ${statDmg(it, g.inv.quality(id))}</span>` : it.def ? `<span class="st">🛡 ${Math.round(it.def * (1 + g.inv.quality(id) * 0.12))}</span>` : it.heals ? `<span class="st">+${it.heals * 3}</span>` : "";
    return `<button class="irow ${it.rarity} ${it.quest ? "quest" : ""}" data-id="${id}" data-act="${act}">
      <span class="ic">${it.icon}</span><span class="nm">${eq}${esc(g.inv.displayName(id))}${n > 1 ? ` <i>(${n})</i>` : ""}</span>${stat}
      ${price ? `<span class="pr">${price}</span>` : `<span class="wt">${it.weight ? it.weight.toFixed(it.weight < 1 ? 1 : 0) : "–"}</span>`}</button>`;
  }
  private wireRows(cb: (id: string, act: string, e: MouseEvent) => void) {
    this.overlay.querySelectorAll<HTMLButtonElement>(".irow").forEach((b) => {
      b.addEventListener("click", (e) => cb(b.dataset.id!, b.dataset.act!, e));
      b.addEventListener("contextmenu", (e) => { e.preventDefault(); cb(b.dataset.id!, `${b.dataset.act!}:alt`, e); });
      b.addEventListener("mouseenter", () => { this.hoverItem = b.dataset.id!; this.detail(b.dataset.id!); });
      b.addEventListener("mouseleave", () => { this.hoverItem = null; });
    });
  }
  private detail(id: string) {
    const el = this.overlay.querySelector("#detail");
    if (!el) return;
    const it = item(id), g = this.g;
    const lines: string[] = [];
    if (it.kind) lines.push(`Damage ${statDmg(it, g.inv.quality(id))} · ${it.twoHand ? "Two-handed" : "One-handed"} ${it.kind}`);
    if (it.def) lines.push(`Armour ${Math.round(it.def * (1 + g.inv.quality(id) * 0.12))}${it.armourClass ? ` · ${it.armourClass}` : ""}`);
    if (it.heals) lines.push(`Restores ${it.heals * 3} Health`);
    if (it.use?.type === "tome") { const sp = spell(it.use.spell!); lines.push(`Teaches ${sp.name} (Devotion ${sp.req})`); }
    lines.push(`Weight ${it.weight} · Value ${it.value}`);
    el.innerHTML = `<b>${esc(g.inv.displayName(id))}</b><p>${esc(it.desc)}</p><small>${lines.map(esc).join("<br>")}</small>`;
  }

  // ======================================================================== the menu
  openMenu(tab?: string) {
    if (tab) this.tab = tab as Tab;
    this.show("menu", `<div class="menu">
      <nav>${(["items", "magic", "skills", "map", "journal", "lore", "wait", "system"] as Tab[]).map((t) => `<button data-t="${t}" class="${t === this.tab ? "on" : ""}">${TAB_NAMES[t]}</button>`).join("")}
      ${this.tab === "smith" ? '<button data-t="smith" class="on">Anvil</button>' : ""}</nav>
      <section class="body"></section>
      <footer><span>${esc(this.g.name)} · Level ${this.g.prog.level}</span><span>Day ${this.g.sky.day}, ${this.g.sky.timeString()}</span><span>Coin ${fmtNum(this.g.inv.gold)}</span><span>Tab / Esc to close</span></footer>
    </div>`);
    this.overlay.querySelectorAll<HTMLButtonElement>("nav button").forEach((b) => b.addEventListener("click", () => this.setTab(b.dataset.t as Tab)));
    this.render();
  }
  private setTab(t: Tab) { this.tab = t; this.openMenu(); }

  private render() {
    const body = this.overlay.querySelector(".menu .body") as HTMLElement | null;
    if (!body) return;
    const fn = { items: this.tabItems, magic: this.tabMagic, skills: this.tabSkills, map: this.tabMap, journal: this.tabJournal, lore: this.tabLore, wait: this.tabWait, smith: this.tabSmith, system: this.tabSystem }[this.tab];
    fn.call(this, body);
  }

  private tabItems(body: HTMLElement) {
    const g = this.g;
    const groups = ["All", "Weapons", "Apparel", "Potions", "Food", "Ammo", "Books", "Keys", "Misc"];
    const rows = [...g.inv.counts].filter(([id]) => this.itemFilter === "All" || item(id).group === this.itemFilter)
      .sort((a, b) => (g.inv.isEquipped(b[0]) ? 1 : 0) - (g.inv.isEquipped(a[0]) ? 1 : 0) || item(a[0]).group.localeCompare(item(b[0]).group) || item(b[0]).value - item(a[0]).value);
    const w = g.inv.weapon;
    const ar = Math.round(g.inv.armourDef() * (g.prog.has("ward_2") ? 1.25 : 1));
    body.innerHTML = `<div class="items">
      <div class="filters">${groups.map((x) => `<button class="${x === this.itemFilter ? "on" : ""}" data-f="${x}">${x}</button>`).join("")}</div>
      <div class="list">${rows.map(([id, n]) => this.row(id, n, "", "use")).join("") || '<p class="empty">Nothing here.</p>'}</div>
      <aside>
        <div class="detail" id="detail"><p class="hint">Click to use or equip. Right-click to drop. Hover and press 1–8 to set a favourite.</p></div>
        <div class="paper">
          <div><span>Weapon</span><b>${w ? esc(g.inv.displayName(w.id)) : "Fists"}</b></div>
          <div><span>Damage</span><b>${w ? statDmg(w, g.inv.quality(w.id)) : 4}</b></div>
          <div><span>Armour</span><b>${ar}</b></div>
          <div><span>Carry</span><b class="${g.inv.weight() > g.carryMax() ? "bad" : ""}">${Math.round(g.inv.weight())} / ${g.carryMax()}</b></div>
          <div><span>Health</span><b>${Math.round(g.player.health)} / ${Math.round(g.player.healthMax)}</b></div>
          <div><span>Grace</span><b>${Math.round(g.player.grace)} / ${Math.round(g.player.graceMax)}</b></div>
          <div><span>Stamina</span><b>${Math.round(g.player.stamina)} / ${Math.round(g.player.staminaMax)}</b></div>
        </div>
        <div class="slots">${EQUIP_SLOTS.map((s) => `<div><span>${s}</span>${g.inv.equipped[s] ? esc(item(g.inv.equipped[s]!).name) : "—"}</div>`).join("")}</div>
        <div class="favs">${g.favorites.map((f, i) => `<div><b>${i + 1}</b> ${f ? esc(f.startsWith("spell:") ? spell(f.slice(6)).name : item(f).name) : "—"}</div>`).join("")}</div>
      </aside></div>`;
    body.querySelectorAll<HTMLButtonElement>(".filters button").forEach((b) => b.addEventListener("click", () => { this.itemFilter = b.dataset.f!; this.render(); }));
    this.wireRows((id, act) => {
      if (act === "use:alt") { g.dropItem(id, 1); this.render(); return; }
      g.useItem(id); this.render();
    });
  }

  private tabMagic(body: HTMLElement) {
    const g = this.g;
    const known = SPELLS.filter((s) => g.spells.has(s.id));
    body.innerHTML = `<div class="magic"><p class="hint">Rites of Orun spend Grace. Press <b>R</b> to cast the readied rite; scroll the mouse wheel to change it. Grace returns slowly, and all at once at a wayshrine.</p>
      <div class="list">${known.map((s) => `<button class="srow ${s.id === g.readied ? "on" : ""}" data-s="${s.id}"><span class="ic">${s.icon}</span><span class="nm">${esc(s.name)}</span><span class="st">${s.cost} Grace</span><span class="ds">${esc(s.blurb)}</span></button>`).join("")}</div>
      <h3>Unlearned rites</h3><div class="list dim">${SPELLS.filter((s) => !g.spells.has(s.id)).map((s) => `<div class="srow"><span class="ic">${s.icon}</span><span class="nm">${esc(s.name)}</span><span class="st">Devotion ${s.req}</span><span class="ds">Learned from a rite-book.</span></div>`).join("")}</div></div>`;
    body.querySelectorAll<HTMLButtonElement>("button.srow").forEach((b) => {
      b.addEventListener("click", () => { g.readied = b.dataset.s!; this.render(); });
      b.addEventListener("mouseenter", () => { this.hoverSpell = b.dataset.s!; });
      b.addEventListener("mouseleave", () => { this.hoverSpell = null; });
    });
  }

  private tabSkills(body: HTMLElement) {
    const g = this.g, pr = g.prog;
    const pending = pr.pendingLevelUps;
    body.innerHTML = `<div class="skills">
      <div class="lvl"><b>Level ${pr.level}</b><div class="bar xp"><i style="width:${(pr.progress / levelUpsFor(pr.level)) * 100}%"></i></div><span>${pr.perkPoints} perk point${pr.perkPoints === 1 ? "" : "s"}</span></div>
      ${pending ? `<div class="levelup"><b>Level up!</b> Choose what grows: <button class="btn" data-l="health">+10 Health</button><button class="btn" data-l="grace">+10 Grace</button><button class="btn" data-l="stamina">+10 Stamina (+5 carry)</button></div>` : ""}
      <div class="sgrid">${SKILL_ORDER.map((s) => {
        const st = pr.skills[s];
        return `<button class="skill ${s === this.selSkill ? "on" : ""}" data-s="${s}"><span class="ic">${SKILLS[s].icon}</span><b>${SKILLS[s].name}</b><span class="sl">${st.level}</span><div class="bar xp"><i style="width:${(st.xp / skillXpFor(st.level)) * 100}%"></i></div></button>`;
      }).join("")}</div>
      <div class="perks"><h3>${SKILLS[this.selSkill].icon} ${SKILLS[this.selSkill].name}</h3><p>${esc(SKILLS[this.selSkill].blurb)}</p>
        ${PERKS.filter((p) => p.skill === this.selSkill).map((p) => {
          const has = pr.has(p.id), can = pr.canTake(p);
          return `<div class="perk ${has ? "has" : can ? "can" : ""}"><b>${esc(p.name)}</b> <small>${p.req ? `needs ${SKILLS[p.skill].name} ${p.req}` : "any level"}${p.needs ? ` · after ${PERKS.find((x) => x.id === p.needs)!.name}` : ""}</small><p>${esc(p.desc)}</p>${has ? "<span>Taken</span>" : can ? `<button class="btn" data-p="${p.id}">Take perk</button>` : ""}</div>`;
        }).join("")}</div></div>`;
    body.querySelectorAll<HTMLButtonElement>(".skill").forEach((b) => b.addEventListener("click", () => { this.selSkill = b.dataset.s as SkillId; this.render(); }));
    body.querySelectorAll<HTMLButtonElement>("[data-p]").forEach((b) => b.addEventListener("click", () => { g.takePerk(b.dataset.p!); this.render(); }));
    body.querySelectorAll<HTMLButtonElement>("[data-l]").forEach((b) => b.addEventListener("click", () => { g.levelUp(b.dataset.l as "health" | "grace" | "stamina"); this.render(); }));
  }

  private tabJournal(body: HTMLElement) {
    const g = this.g;
    const active = QUESTS.filter((q) => g.stage(q.id) > 0 && !g.done(q.id));
    const done = QUESTS.filter((q) => g.done(q.id));
    body.innerHTML = `<div class="journal">
      ${active.map((q) => `<div class="quest ${q.main ? "main" : ""}"><h3>${esc(q.name)}${q.main ? " <small>main</small>" : ""}</h3><p class="sum">${esc(q.summary)}</p><p class="obj">◇ ${esc(q.stages[g.stage(q.id)]?.text ?? "")}</p>${!q.main ? `<button class="btn small" data-tr="${q.id}">${g.flag(`track_${q.id}`) ? "Tracking" : "Track on compass"}</button>` : ""}</div>`).join("") || '<p class="empty">No open quests.</p>'}
      ${g.bounty ? `<div class="quest"><h3>Lodge Contract</h3><p class="obj">◇ ${esc(g.bountyStatus() ?? "")}</p></div>` : ""}
      ${done.length ? `<h3 class="sub">Completed</h3>${done.map((q) => `<div class="quest done"><h3>${esc(q.name)}</h3></div>`).join("")}` : ""}
      <h3 class="sub">Standing</h3><div class="rep">${["pale_record", "ashforge", "lodge", "heartmoor_cult"].map((f) => `<div><span>${{ pale_record: "The Pale Record", ashforge: "Ashforge Brotherhood", lodge: "The Warden's Lodge", heartmoor_cult: "The Heartmoor" }[f]}</span><b>${g.rep_(f)}</b></div>`).join("")}</div>
    </div>`;
    body.querySelectorAll<HTMLButtonElement>("[data-tr]").forEach((b) => b.addEventListener("click", () => {
      for (const q of QUESTS) g.setFlag(`track_${q.id}`, false);
      g.setFlag(`track_${b.dataset.tr}`); this.render();
    }));
  }

  private tabLore(body: HTMLElement) {
    const g = this.g;
    const cats = [...new Set(LORE.map((l) => l.category))];
    body.innerHTML = `<div class="lore"><p class="hint">${g.loreRead.size} of ${LORE.length} fragments found. They are a witness's words, never the truth.</p>
      ${cats.map((c) => `<h3>${esc(c)}</h3><div class="list">${LORE.filter((l) => l.category === c).map((l) => g.loreRead.has(l.id) ? `<button class="lrow" data-l="${l.id}">${esc(l.title)}</button>` : `<div class="lrow dim">— unfound —</div>`).join("")}</div>`).join("")}</div>`;
    body.querySelectorAll<HTMLButtonElement>(".lrow[data-l]").forEach((b) => b.addEventListener("click", () => { const l = LORE.find((x) => x.id === b.dataset.l)!; this.showBook(l.title, l.text); }));
  }

  private tabWait(body: HTMLElement) {
    body.innerHTML = `<div class="wait"><h3>Wait</h3><p>It is ${this.g.sky.timeString()} on day ${this.g.sky.day}.</p>
      <input type="range" min="1" max="24" value="4" id="wh"><div id="whl">4 hours</div>
      <button class="btn primary" data-a="w">Wait</button><p class="hint">You cannot wait with enemies hunting you. Sleeping in a bed restores everything and saves.</p></div>`;
    const r = body.querySelector("#wh") as HTMLInputElement, l = body.querySelector("#whl")!;
    r.addEventListener("input", () => { l.textContent = `${r.value} hour${r.value === "1" ? "" : "s"}`; });
    body.querySelector('[data-a="w"]')!.addEventListener("click", () => this.g.wait(+r.value));
  }

  private tabSmith(body: HTMLElement) {
    const g = this.g;
    const gear = [...g.inv.counts.keys()].filter((id) => { const it = item(id); return (it.kind && it.kind !== "tool") || (it.def && it.slot && it.slot !== "ring" && it.slot !== "necklace"); });
    body.innerHTML = `<div class="smith"><p class="hint">Work a bar of the same metal into a piece (leather for leather) to improve it: Fine → Superior → Exquisite → Flawless. Smithing ${g.prog.get("smithing")}.</p>
      <div class="list">${gear.map((id) => {
        const c = g.improveCost(id);
        return `<button class="irow ${c.ok ? "" : "dim"}" data-id="${id}" data-act="imp"><span class="ic">${item(id).icon}</span><span class="nm">${esc(g.inv.displayName(id))}</span><span class="st">${esc(item(c.bar).name)} (${g.inv.count(c.bar)})</span><span class="pr">${c.ok ? "Improve" : esc(c.why ?? "")}</span></button>`;
      }).join("") || '<p class="empty">You carry nothing to improve.</p>'}</div><div class="detail" id="detail"></div></div>`;
    this.wireRows((id) => { g.improve(id); this.render(); });
  }

  private settingsHtml() {
    const s = this.g.settings;
    return `<div class="settings">
      <label>Graphics <select id="sq"><option value="low"${s.quality === "low" ? " selected" : ""}>Low — old laptops</option><option value="medium"${s.quality === "medium" ? " selected" : ""}>Medium</option><option value="high"${s.quality === "high" ? " selected" : ""}>High</option></select></label>
      <label>Mouse sensitivity <input type="range" id="ss" min="0.3" max="2.5" step="0.05" value="${s.sensitivity}"></label>
      <label>Field of view <input type="range" id="sf" min="60" max="95" step="1" value="${s.fov}"></label>
      <label>Volume <input type="range" id="sv" min="0" max="1" step="0.05" value="${s.volume}"></label>
      <label><input type="checkbox" id="si"${s.invertY ? " checked" : ""}> Invert mouse Y</label>
      <p class="hint">Graphics changes apply the next time the game loads.</p></div>`;
  }
  private wireSettings() {
    const g = this.g, s = g.settings;
    const v = (id: string) => this.overlay.querySelector(`#${id}`) as HTMLInputElement;
    const upd = () => {
      s.quality = (v("sq") as unknown as HTMLSelectElement).value as typeof s.quality;
      s.sensitivity = +v("ss").value; s.fov = +v("sf").value; s.volume = +v("sv").value; s.invertY = v("si").checked;
      g.input.sensitivity = 0.0022 * s.sensitivity; g.input.invertY = s.invertY;
      g.camera.fov = s.fov; g.camera.updateProjectionMatrix(); g.audio.setVolume(s.volume);
      saveSettings(s);
    };
    for (const id of ["sq", "ss", "sf", "sv", "si"]) v(id).addEventListener("input", upd);
  }

  private tabSystem(body: HTMLElement) {
    body.innerHTML = `<div class="system"><div class="col2"><div><h3>Settings</h3>${this.settingsHtml()}
      <div class="row"><button class="btn" data-a="save">Save (F5)</button><button class="btn" data-a="load">Load (F9)</button><button class="btn" data-a="quit">Quit to title</button></div></div>
      <div><h3>Controls</h3>${controlsHtml()}</div></div></div>`;
    this.wireSettings();
    body.querySelector('[data-a="save"]')!.addEventListener("click", () => this.g.save(true));
    body.querySelector('[data-a="load"]')!.addEventListener("click", () => { if (this.g.load()) { this.notify("Game loaded."); this.closeAll(); } });
    body.querySelector('[data-a="quit"]')!.addEventListener("click", () => { this.g.save(); location.reload(); });
  }

  // ---------------------------------------------------------------- the map
  private tabMap(body: HTMLElement) {
    const g = this.g;
    body.innerHTML = `<div class="map"><canvas width="640" height="640"></canvas><aside><h3>The Knuckle Hills</h3><p class="hint">Click a discovered place marked ◆ to travel there. Time passes as if you walked.</p>
      <div class="legend"><div><b class="lq">▼</b> Quest</div><div><b class="lk">◆</b> Discovered</div><div><b class="lu">◇</b> Rumoured</div><div><b class="lp">▲</b> You</div></div>
      ${g.location !== "overworld" ? '<p class="warn">You are underground. The map shows the land above.</p>' : ""}</aside></div>`;
    const c = body.querySelector("canvas") as HTMLCanvasElement;
    this.drawMap(c);
    c.addEventListener("click", (e) => {
      const r = c.getBoundingClientRect();
      const mx = ((e.clientX - r.left) / r.width) * c.width, my = ((e.clientY - r.top) / r.height) * c.height;
      const toMap = (x: number, z: number) => [((x + HALF) / WORLD_SIZE) * c.width, ((z + HALF) / WORLD_SIZE) * c.height] as const;
      for (const s of SITES) {
        if (!s.travel || !g.discovered.has(s.id)) continue;
        const [sx, sy] = toMap(s.x, s.z);
        if (Math.hypot(sx - mx, sy - my) < 14) { if (confirm(`Travel to ${s.name}?`)) g.fastTravel(s.id); return; }
      }
    });
  }
  private drawMap(c: HTMLCanvasElement) {
    const g = this.g, ctx = c.getContext("2d")!;
    const W = c.width;
    if (!this.mapBase) {
      const img = ctx.createImageData(W, W);
      for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
        const wx = -HALF + (x / W) * WORLD_SIZE, wz = -HALF + (y / W) * WORLD_SIZE;
        const h = g.terrain.heightAt(wx, wz), hx = g.terrain.heightAt(wx + 3, wz), hz = g.terrain.heightAt(wx, wz + 3);
        const shade = clamp(0.75 + (h - hx) * 0.08 + (h - hz) * 0.08, 0.35, 1.25);
        const b = biomeAt(wx, wz);
        let r = 150, gg = 140, bb = 105;
        r = r * (1 - b.forest * 0.35); gg = gg * (1 - b.forest * 0.15); bb = bb * (1 - b.forest * 0.35);
        if (b.ash > 0.3) { r = 120; gg = 112; bb = 104; }
        if (Math.abs(wx - riverX(wz)) < riverHalfWidth(wz)) { r = 90; gg = 70; bb = 66; }
        if (h > 40) { r += 25; gg += 25; bb += 25; }
        const i = (y * W + x) * 4;
        img.data[i] = r * shade; img.data[i + 1] = gg * shade; img.data[i + 2] = bb * shade; img.data[i + 3] = 255;
      }
      this.mapBase = img;
    }
    ctx.putImageData(this.mapBase, 0, 0);
    const toMap = (x: number, z: number) => [((x + HALF) / WORLD_SIZE) * W, ((z + HALF) / WORLD_SIZE) * W] as const;
    ctx.strokeStyle = "rgba(90,60,30,0.7)"; ctx.lineWidth = 2; ctx.setLineDash([5, 4]);
    for (const r of ROADS) { ctx.beginPath(); r.forEach(([x, z], i) => { const [mx, my] = toMap(x, z); if (i) ctx.lineTo(mx, my); else ctx.moveTo(mx, my); }); ctx.stroke(); }
    ctx.setLineDash([]);
    ctx.font = "13px 'EB Garamond', Georgia, serif"; ctx.textAlign = "center";
    for (const s of SITES) {
      const [mx, my] = toMap(s.x, s.z);
      const known = g.discovered.has(s.id);
      ctx.fillStyle = known ? "#1a140c" : "rgba(26,20,12,0.45)";
      ctx.fillText(known ? "◆" : "◇", mx, my + 4);
      if (known) { ctx.fillStyle = "#1a140c"; ctx.fillText(s.name, mx, my - 8); }
    }
    const qt = g.questTarget();
    if (qt) { const [mx, my] = toMap(qt.pos.x > 2000 ? g.interactables.find((i) => i.id === "barrow_door")!.pos.x : qt.pos.x, qt.pos.x > 2000 ? g.interactables.find((i) => i.id === "barrow_door")!.pos.z : qt.pos.z); ctx.fillStyle = "#c89020"; ctx.font = "18px serif"; ctx.fillText("▼", mx, my - 2); }
    // player
    const pp = g.location === "overworld" ? g.player.pos : g.interactables.find((i) => i.id === "barrow_door")!.pos;
    const [px, py] = toMap(pp.x, pp.z);
    ctx.save(); ctx.translate(px, py); ctx.rotate(-g.player.yaw + Math.PI);
    ctx.fillStyle = "#b02010"; ctx.beginPath(); ctx.moveTo(0, 9); ctx.lineTo(6, -6); ctx.lineTo(-6, -6); ctx.closePath(); ctx.fill();
    ctx.restore();
    ctx.fillStyle = "rgba(30,25,20,0.55)"; ctx.font = "italic 15px 'EB Garamond', Georgia, serif"; ctx.fillText("to Ironvale ↑", W / 2, 18);
  }
}

const TAB_NAMES: Record<Tab, string> = { items: "Items", magic: "Rites", skills: "Skills", map: "Map", journal: "Journal", lore: "Lore", wait: "Wait", smith: "Anvil", system: "System" };
function tabKeyMatches(k: string, t: Tab) { return (k === "KeyI" && t === "items") || (k === "KeyM" && t === "map") || (k === "KeyJ" && t === "journal") || (k === "KeyK" && t === "skills") || (k === "KeyP" && t === "magic"); }

function statDmg(it: Item, q: number) {
  if (it.kind === "bow") return Math.round(6 + it.dmg * 1.5);
  if (it.kind === "staff") return Math.round(6 + it.dmg * 0.9);
  return Math.round((5 + it.dmg * 1.6) * (1 + q * 0.12));
}

export function controlsHtml() {
  return `<table class="keys">
    <tr><td>WASD</td><td>Move</td><td>Mouse</td><td>Look</td></tr>
    <tr><td>Left click</td><td>Attack · hold for a power attack · hold to draw a bow</td><td>Right click</td><td>Block (bash: click while blocking)</td></tr>
    <tr><td>R / Q</td><td>Cast readied rite</td><td>Wheel / Z</td><td>Change readied rite</td></tr>
    <tr><td>E</td><td>Talk · take · open · read</td><td>Shift</td><td>Sprint</td></tr>
    <tr><td>C / Ctrl</td><td>Sneak</td><td>Space</td><td>Jump</td></tr>
    <tr><td>Tab / I</td><td>Inventory</td><td>M · J · K · P</td><td>Map · Journal · Skills · Rites</td></tr>
    <tr><td>1–8</td><td>Favourites</td><td>G</td><td>Torch</td></tr>
    <tr><td>T</td><td>Wait</td><td>F5 / F9</td><td>Quicksave / load</td></tr>
  </table>`;
}

export { THREE };
