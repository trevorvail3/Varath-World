/**
 * The game: owns the world, the player, every actor and every system, and
 * runs the frame. Content (quests, dialogue) reaches it only through GameAPI.
 */
import * as THREE from "three";
import { ITEMS, item, MONSTERS, LORE, SPELLS, spell, type Item, type EquipSlot } from "../canon.ts";
import { Terrain, isWater } from "../world/terrain.ts";
import { Collision } from "../world/collision.ts";
import { buildOverworld, type BuiltWorld, type Placement, type Quality } from "../world/build.ts";
import { buildBarrows, type BuiltDungeon } from "../world/dungeon.ts";
import { SITES, site, HALF } from "../world/layout.ts";
import { Sky } from "../render/sky.ts";
import { Input } from "./input.ts";
import { Audio } from "./audio.ts";
import { Player, movePlayer, regen, EYE } from "./player.ts";
import { Progression, PERKS, type SkillId } from "./stats.ts";
import { Inventory } from "./inventory.ts";
import { Actor, type ActorWorld } from "./actors.ts";
import { Viewmodel, type VMState } from "./viewmodel.ts";
import { Effects, makeProjectileObj, styleMultiplier, armourFactor, facing, SPELL_COLOR, type Projectile } from "./combat.ts";
import { NPCS, QUESTS, SPAWNS, LORE_SPOTS, BOUNTIES, chestLoot, START_KIT, quest, type NPCDef } from "./content.ts";
import type { GameAPI, Dialogue, DialogueNode } from "./api.ts";
import { mulberry32, clamp, angleDiff } from "../util.ts";
import * as M from "../render/models.ts";

export type Location = "overworld" | "barrows";
export interface Interactable {
  id: string; name: string; verb: string; pos: THREE.Vector3; radius: number;
  use: () => void; detail?: () => string; enabled?: () => boolean; actor?: Actor;
}
export interface Container { id: string; name: string; items: Map<string, number>; actor?: Actor }
export interface Calling { id: string; name: string; desc: string; skills: Partial<Record<SkillId, number>>; kit: [string, number][]; spells: string[] }

export const CALLINGS: Calling[] = [
  { id: "sellsword", name: "Sellsword", desc: "You have been paid to stand in front of worse things than you. Edge, Vigour and Ward start high; you carry an Ashiron blade and a buckler.",
    skills: { edge: 25, vigour: 22, ward: 25, vitality: 20, smithing: 18 }, kit: [["sword_3", 1], ["shield_1", 1], ["helm_1", 1]], spells: ["spark"] },
  { id: "warden", name: "Lodge-Trained", desc: "The Warden's Lodge taught you the bow and the quiet foot. Draw, Thieving and Agility start high; you carry a Briarwood bow and a dagger.",
    skills: { draw: 27, thieving: 25, agility: 24, edge: 18 }, kit: [["shortbow", 1], ["dagger_3", 1], ["arrow_ashiron", 40], ["hunters_cloak", 1]], spells: ["spark"] },
  { id: "acolyte", name: "Heartmoor Acolyte", desc: "You were raised among the faithful of the warm stone, and left. Devotion starts high; you know Mend and Emberbolt and carry an Ashwood staff.",
    skills: { faith: 28, vitality: 20, ward: 18 }, kit: [["staff_ashwood", 1], ["mag_robe_1", 1], ["mag_hood_1", 1], ["potion_grace", 3]], spells: ["spark", "mend", "emberbolt"] },
];

const SAVE_KEY = "varath-rpg-save-v1";
const SETTINGS_KEY = "varath-rpg-settings-v1";

export interface Settings { quality: "low" | "medium" | "high"; sensitivity: number; fov: number; volume: number; invertY: boolean }
export function loadSettings(): Settings {
  const def: Settings = { quality: "medium", sensitivity: 1, fov: 72, volume: 0.7, invertY: false };
  try { const s = localStorage.getItem(SETTINGS_KEY); if (s) return { ...def, ...JSON.parse(s) }; } catch { /* storage blocked */ }
  return def;
}
export function saveSettings(s: Settings) { try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(s)); } catch { /* ignore */ } }
export function hasSave(): boolean { try { return !!localStorage.getItem(SAVE_KEY); } catch { return false; } }

export const QUALITY: Record<Settings["quality"], Quality> = {
  low: { shadows: 0, grass: 0, trees: 0.6, drawDist: 230, pixelRatio: 0.75 },
  medium: { shadows: 1024, grass: 0.7, trees: 0.85, drawDist: 360, pixelRatio: 1 },
  high: { shadows: 2048, grass: 1.2, trees: 1, drawDist: 520, pixelRatio: Math.min(devicePixelRatio, 1.5) },
};

export interface UIHooks {
  notify(text: string, kind?: "info" | "quest" | "skill" | "level" | "warn" | "discover"): void;
  openDialogue(npc: NPCDef, d: Dialogue): void;
  openShop(npc: NPCDef): void;
  openContainer(c: Container): void;
  openMenu(tab?: string): void;
  showBook(title: string, text: string[]): void;
  showDeath(): void;
  fade(cb: () => void): void;
  isOpen(): boolean;
  closeAll(): void;
  hud(): void;
}

export class Game implements GameAPI {
  renderer: THREE.WebGLRenderer;
  scene = new THREE.Scene();
  camera: THREE.PerspectiveCamera;
  input: Input;
  audio = new Audio();
  settings: Settings;
  q: Quality;
  terrain!: Terrain;
  col = new Collision();
  sky!: Sky;
  world!: BuiltWorld;
  dungeon!: BuiltDungeon;
  vm = new Viewmodel();
  fx!: Effects;
  player = new Player();
  prog = new Progression();
  inv = new Inventory();
  actors: Actor[] = [];
  npcActors = new Map<string, Actor>();
  projectiles: Projectile[] = [];
  interactables: Interactable[] = [];
  containers = new Map<string, Container>();
  ui!: UIHooks;
  location: Location = "overworld";
  name = "Traveller";
  calling = "sellsword";

  // state that saves
  flags = new Set<string>();
  stages = new Map<string, number>();
  completed = new Set<string>();
  discovered = new Set<string>();
  loreRead = new Set<string>();
  opened = new Map<string, [string, number][]>(); // container id -> remaining items
  deadUntil = new Map<string, number>(); // actor id -> in-game day it respawns (Infinity = never)
  reputation = new Map<string, number>();
  spells = new Set<string>(["spark"]);
  readied = "spark";
  favorites: (string | null)[] = [null, null, null, null, null, null, null, null];
  leverSeq: string[] = [];
  bounty: { monster: string; count: number; killed: number; reward: number; where: string } | null = null;
  torchOn = false;
  attrs = { health: 0, grace: 0, stamina: 0 };

  // transient
  private vmState: VMState = { swing: -1, swingSide: 1, power: 0, powerSwing: -1, block: 0, draw: 0, cast: 0, castCharge: 0, moving: 0, sprint: false, bash: -1 };
  private holdT = 0; private holding = false; private swingT = -1; private powerT = -1; private bashT = -1;
  private hitDone = false; private drawT = 0; private castCD = 0; private attackCD = 0;
  private lights: THREE.PointLight[] = [];
  private lightTick = 0; private grassTick = 0; private autosaveT = 0;
  private shake = 0; hurtFlash = 0;
  target: Actor | null = null; targetT = 0;
  focus: Interactable | null = null;
  stealthMeter = 0;
  private torchLight = new THREE.PointLight(0xffa050, 0, 20, 1.2);
  private platforms: { x: number; z: number; hx: number; hz: number; y: number }[] = [];
  private lastSafe = new THREE.Vector3();
  time = 0;
  paused = true;
  started = false;
  fps = 60;
  private stepAcc = 0;
  private noise = 0;

  constructor(canvas: HTMLCanvasElement) {
    this.settings = loadSettings();
    this.q = QUALITY[this.settings.quality];
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: this.settings.quality !== "low", powerPreference: "high-performance" });
    this.renderer.setPixelRatio(this.q.pixelRatio);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.shadowMap.enabled = this.q.shadows > 0;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.autoClear = false;
    this.camera = new THREE.PerspectiveCamera(this.settings.fov, 1, 0.08, 2400);
    this.camera.rotation.order = "YXZ";
    this.scene.fog = new THREE.Fog(0xb8c6d2, 30, this.q.drawDist);
    this.input = new Input(canvas);
    this.input.sensitivity = 0.0022 * this.settings.sensitivity;
    this.input.invertY = this.settings.invertY;
    this.audio.volume = this.settings.volume;
    this.scene.add(this.torchLight);
    addEventListener("resize", () => this.resize());
    this.resize();
  }

  resize() {
    const w = innerWidth, h = innerHeight;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  /** Build everything. Split into steps so the loading bar can move. */
  async build(progress: (t: number, label: string) => void) {
    const tick = () => new Promise((r) => setTimeout(r, 0));
    progress(0.05, "Raising the Knuckle Hills…"); await tick();
    this.terrain = new Terrain();
    progress(0.3, "Cutting the Redrun…"); await tick();
    this.terrain.build(this.scene, this.q.shadows > 0);
    this.sky = new Sky(this.scene, this.q.shadows);
    progress(0.45, "Planting Greyoak…"); await tick();
    this.world = buildOverworld(this.scene, this.terrain, this.col, this.q);
    progress(0.75, "Sealing the barrows…"); await tick();
    this.dungeon = buildBarrows(this.scene, this.col);
    this.fx = new Effects(this.scene);
    for (let i = 0; i < (this.settings.quality === "low" ? 3 : 6); i++) {
      const l = new THREE.PointLight(0xff9a50, 0, 18, 1.2);
      this.scene.add(l); this.lights.push(l);
    }
    progress(0.88, "Waking the folk of Redmouth…"); await tick();
    this.setupInteractables();
    this.spawnAll();
    progress(1, "Ready."); await tick();
  }

  // ---------------------------------------------------------------- world wiring
  ground = (x: number, z: number) => this.location === "overworld" ? this.terrain.heightAt(x, z) : this.dungeon.floorAt(x, z);

  private setupInteractables() {
    const all: Placement[] = [...this.world.placements, ...this.dungeon.placements];
    for (const p of all) {
      if (p.data?.platform) this.platforms.push(p.data.platform as { x: number; z: number; hx: number; hz: number; y: number });
      if (p.data?.silent) continue;
      switch (p.type) {
        case "bed": this.interactables.push({ id: p.id, name: p.id === "bed_player" ? "Your Bed" : "Bed", verb: "Sleep", pos: p.pos, radius: 2.2, use: () => this.sleepAt(p.id) }); break;
        case "shrine": this.interactables.push({ id: p.id, name: p.name, verb: "Pray", pos: p.pos, radius: 2.5, use: () => this.pray() }); break;
        case "sign": {
          const d = p.data ?? {};
          if (d.lever) this.interactables.push({ id: p.id, name: p.name, verb: "Pull", pos: p.pos, radius: 2.2, use: () => this.pullLever(d.lever as string, p.obj!), enabled: () => !this.flags.has("barrow_slab_open") });
          else if (d.gate) this.interactables.push({ id: p.id, name: p.name, verb: d.key ? "Unlock" : "Examine", pos: p.pos, radius: 2.6, enabled: () => !this.dungeon.gates.get(d.gate as string)!.open,
            use: () => {
              if (d.key && this.inv.count(d.key as string)) { this.openGate(d.gate as string); this.ui.notify("The grave-iron lock turns. The King's Door swings inward."); this.advance("wolf", 40, 50); }
              else this.ui.showBook(p.name, [d.text as string]);
            } });
          else this.interactables.push({ id: p.id, name: p.name, verb: "Read", pos: p.pos, radius: 2.4, use: () => this.ui.showBook(p.name, (d.text as string).split("\n")) });
          break;
        }
        case "barrow_door":
          if (p.data?.exit) this.interactables.push({ id: p.id, name: p.name, verb: "Climb", pos: p.pos, radius: 2.5, use: () => this.leaveDungeon() });
          else this.interactables.push({ id: p.id, name: p.name, verb: "Enter", pos: p.pos, radius: 3, use: () => this.enterDungeon() });
          break;
        case "chest": {
          const lock = (p.data?.lock as number) ?? 0, tier = (p.data?.tier as number) ?? 1;
          const cid = p.id;
          this.interactables.push({
            id: cid, name: p.name, verb: "Open", pos: p.pos, radius: 2,
            detail: () => !this.flags.has(`unlocked_${cid}`) && lock ? `Locked: ${["", "Novice", "Apprentice", "Adept", "Expert"][lock]}` : "",
            use: () => this.openChest(cid, p.name, lock, tier, p.obj),
          });
          break;
        }
        case "anvil": this.interactables.push({ id: p.id, name: "Anvil", verb: "Use", pos: p.pos, radius: 2.4, use: () => this.ui.openMenu("smith") }); break;
        case "bounty_board": this.interactables.push({ id: p.id, name: p.name, verb: "Read", pos: p.pos, radius: 2.6, use: () => this.readBoard() }); break;
        case "campfire": break;
        case "relic": this.addRelic(p.id, p.name, p.pos); break;
        case "book": break;
      }
    }
    for (const l of LORE_SPOTS) {
      let x = l.x, z = l.z;
      if (l.id === "lore_underloft_ferry") { const s = site("ferry_stone"); x = s.x; z = s.z + 0.8; }
      const y = this.terrain.heightAt(x, z);
      if (l.id !== "lore_underloft_ferry") {
        const st = M.relicStone(); st.position.set(x, y, z); st.rotation.y = (x * 13 + z) % 6; this.world.root.add(st);
        this.col.addBox(x, z, 0.35, 0.15, -st.rotation.y, y - 1, y + 1.3);
      }
      this.addRelic(l.id, l.name, new THREE.Vector3(x, y + 1, z));
    }
    // The Cold Altar at the seam.
    const seam = site("seam");
    const altarPos = new THREE.Vector3(seam.x + 6, this.terrain.heightAt(seam.x + 6, seam.z - 6) + 1.1, seam.z - 6);
    this.interactables.push({ id: "altar", name: "The Cold Altar", verb: "Take a warm stone", pos: altarPos, radius: 2.6, enabled: () => this.stage("seam") === 10,
      use: () => { this.give("warm_stone", 1); this.advance("seam", 10, 20); this.hostile("cult"); this.ui.notify("The stone is warm in your hand. Behind you, someone begins to chant."); } });
  }

  private addRelic(id: string, name: string, pos: THREE.Vector3) {
    const entry = LORE.find((l) => l.id === id);
    if (!entry) return;
    this.interactables.push({
      id: `relic_${id}`, name, verb: "Read", pos, radius: 2.4,
      use: () => {
        if (id === "lore_underloft_ferry" && this.stage("coin") === 20 && this.inv.count("faced_coin")) {
          this.take("faced_coin", 1); this.setFlag("coin_paid"); this.advance("coin", 20, 30);
          this.ui.notify("You drop the faced coin into the Redrun. It does not float, and it does not sink quite as fast as it should.");
          return;
        }
        if (!this.loreRead.has(id)) {
          this.loreRead.add(id);
          if (entry.gold) { this.inv.add("worn_coin", entry.gold); this.audio.coins(); }
          this.ui.notify(`Lore found: ${entry.title}${entry.gold ? ` (+${entry.gold} coin)` : ""}`, "discover");
        }
        this.ui.showBook(entry.title, entry.text);
      },
      detail: () => (id === "lore_underloft_ferry" && this.stage("coin") === 20 ? "Give the faced coin to the river" : this.loreRead.has(id) ? "Read" : "Unread"),
    });
  }

  private spawnAll() {
    const lvl = this.prog.level;
    for (const s of SPAWNS) {
      if (!MONSTERS[s.monster]) continue;
      const a = new Actor({ id: s.id, monster: s.monster, pos: new THREE.Vector3(s.x, this.terrain.heightAt(s.x, s.z), s.z), hostile: true, boss: s.boss ?? false, carries: s.carries, playerLevel: lvl });
      if (s.group) a.rig.root.userData.group = s.group;
      (a as Actor & { respawns?: boolean }).respawns = !!s.respawn;
      this.addActor(a);
    }
    for (const sp of this.dungeon.spawns) {
      if (!MONSTERS[sp.monster]) continue;
      const a = new Actor({ id: sp.id, monster: sp.monster, pos: sp.pos.clone(), hostile: true, boss: sp.boss ?? false, carries: sp.carries, playerLevel: Math.max(lvl, 4), leash: 40 });
      if (sp.id.startsWith("bw_guard")) a.name = "Honour-Guard";
      if (sp.monster === "deep_bat") a.name = "Barrow Shrieker";
      if (sp.monster === "marrow_wraith" && !sp.id.startsWith("bw_guard")) a.name = "Barrow Wight";
      this.addActor(a, this.dungeon.root);
    }
    for (const n of NPCS) {
      const s = site(n.site);
      const x = s.x + n.dx, z = s.z + n.dz;
      const a = new Actor({ id: `npc_${n.id}`, name: n.name, arch: "villager", pos: new THREE.Vector3(x, this.terrain.heightAt(x, z), z), hostile: false, essential: n.essential, playerLevel: 1, look: n.look, npc: n.id, leash: 12 });
      a.home.set(x, a.pos.y, z);
      this.addActor(a);
      this.npcActors.set(n.id, a);
      this.interactables.push({ id: `talk_${n.id}`, name: `${n.name}`, verb: "Talk", pos: a.pos, radius: 2.6, actor: a, enabled: () => !a.hostile && a.state !== "downed", use: () => this.talk(n, a) });
    }
  }

  private addActor(a: Actor, parent: THREE.Object3D = this.world.root) {
    a.rig.root.traverse((o) => { if (o instanceof THREE.Mesh) o.castShadow = this.q.shadows > 0; });
    parent.add(a.rig.root);
    this.actors.push(a);
    if (this.deadUntil.has(a.id)) this.killSilently(a);
    if (!a.npc) this.interactables.push({ id: `loot_${a.id}`, name: a.name, verb: "Search", pos: a.pos, radius: 2.4, actor: a, enabled: () => a.dead && a.rig.root.visible, use: () => this.lootCorpse(a) });
  }

  private killSilently(a: Actor) {
    a.dead = true; a.state = "dead"; a.deathT = 10; a.looted = true; a.rig.root.visible = false;
  }

  // ---------------------------------------------------------------- new game / save
  newGame(name: string, callingId: string) {
    this.name = name || "Traveller";
    this.calling = callingId;
    const c = CALLINGS.find((c) => c.id === callingId) ?? CALLINGS[0]!;
    for (const [s, v] of Object.entries(c.skills)) this.prog.skills[s as SkillId].level = v!;
    for (const [id, n] of START_KIT) this.inv.add(id, n);
    for (const [id, n] of c.kit) this.inv.add(id, n);
    this.inv.add("torch", 1);
    for (const s of c.spells) this.spells.add(s);
    // Wear the best of what you start with.
    for (const id of ["leath_body", "leath_boots", ...c.kit.map((k) => k[0])]) {
      const it = ITEMS[id]; if (it?.slot) this.inv.equip(id);
    }
    if (!c.kit.some(([id]) => ITEMS[id]?.slot === "mainhand")) this.inv.equip("sword_1");
    this.favorites = [this.inv.equipped.mainhand ?? "sword_1", "crude_shortbow", c.id === "warden" ? "shortbow" : null, "health_elixir", "spell:spark", c.spells.includes("mend") ? "spell:mend" : null, c.spells.includes("emberbolt") ? "spell:emberbolt" : null, "cooked_meat"];
    if (c.id === "warden") this.favorites[1] = "shortbow";
    this.readied = c.spells.includes("emberbolt") ? "emberbolt" : "spark";
    this.recalcPools(true);
    const cr = site("crossroads");
    this.player.pos.set(cr.x + 2, this.terrain.heightAt(cr.x + 2, cr.z - 24), cr.z - 24);
    this.player.yaw = Math.PI * 0.05;
    this.sky.time = 0.29;
    this.setStage("wolf", 10, true);
    this.inv.add("pale_record_pass", 1);
    this.equipChanged();
    this.started = true;
  }

  save(manual = false) {
    if (this.location !== "overworld" && this.location !== "barrows") return;
    const d = {
      v: 1, name: this.name, calling: this.calling, location: this.location,
      p: { x: this.player.pos.x, y: this.player.pos.y, z: this.player.pos.z, yaw: this.player.yaw, h: this.player.health, g: this.player.grace, s: this.player.stamina },
      attrs: this.attrs, prog: this.prog.toJSON(), inv: this.inv.toJSON(), flags: [...this.flags], stages: [...this.stages], completed: [...this.completed],
      discovered: [...this.discovered], lore: [...this.loreRead], opened: [...this.opened], dead: [...this.deadUntil].map(([k, v]) => [k, v === Infinity ? -1 : v]),
      rep: [...this.reputation], spells: [...this.spells], readied: this.readied, fav: this.favorites, levers: this.leverSeq, bounty: this.bounty,
      time: this.sky.time, day: this.sky.day, gates: [...this.dungeon.gates.values()].filter((g) => g.open).map((g) => g.id),
    };
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(d));
      if (manual) this.ui.notify("Game saved.");
    } catch { if (manual) this.ui.notify("Could not save — this browser is blocking storage.", "warn"); }
  }

  load(): boolean {
    let d: any;
    try { const s = localStorage.getItem(SAVE_KEY); if (!s) return false; d = JSON.parse(s); } catch { return false; }
    try {
      this.name = d.name; this.calling = d.calling;
      this.prog.load(d.prog); this.inv.load(d.inv);
      this.flags = new Set(d.flags); this.stages = new Map(d.stages); this.completed = new Set(d.completed);
      this.discovered = new Set(d.discovered); this.loreRead = new Set(d.lore); this.opened = new Map(d.opened);
      this.deadUntil = new Map((d.dead as [string, number][]).map(([k, v]) => [k, v < 0 ? Infinity : v]));
      this.reputation = new Map(d.rep); this.spells = new Set(d.spells); this.readied = d.readied; this.favorites = d.fav; this.leverSeq = d.levers ?? [];
      this.bounty = d.bounty; this.attrs = d.attrs ?? this.attrs;
      this.sky.time = d.time; this.sky.day = d.day;
      for (const g of d.gates ?? []) this.openGate(g, true);
      for (const a of this.actors) {
        const until = this.deadUntil.get(a.id);
        if (until !== undefined && (until === Infinity || until > this.sky.day)) this.killSilently(a);
      }
      for (const id of this.opened.keys()) { const pl = this.dungeon.placements.find((p) => p.id === id); if (pl?.obj?.userData.lid) (pl.obj.userData.lid as THREE.Object3D).rotation.x = -1.2; }
      this.recalcPools(false);
      if (d.location === "barrows") this.setLocation("barrows");
      this.player.pos.set(d.p.x, d.p.y, d.p.z); this.player.yaw = d.p.yaw;
      this.player.health = d.p.h; this.player.grace = d.p.g; this.player.stamina = d.p.s;
      this.equipChanged();
      this.started = true;
      return true;
    } catch (e) { console.error(e); return false; }
  }

  recalcPools(fill: boolean) {
    const p = this.player;
    p.healthMax = 100 + this.attrs.health * 10 + (this.prog.has("vit_1") ? 25 : 0) + (this.prog.get("vitality") - 15) * 1.5;
    p.graceMax = 80 + this.attrs.grace * 10 + (this.prog.get("faith") - 15) * 2;
    p.staminaMax = 100 + this.attrs.stamina * 10 + (this.prog.get("agility") - 15) * 1;
    if (fill) { p.health = p.healthMax; p.grace = p.graceMax; p.stamina = p.staminaMax; }
    p.health = Math.min(p.health, p.healthMax); p.grace = Math.min(p.grace, p.graceMax); p.stamina = Math.min(p.stamina, p.staminaMax);
  }
  carryMax() { return 220 + this.attrs.stamina * 5; }

  equipChanged() {
    const w = this.inv.weapon;
    const torch = this.torchOn && this.inv.count("torch") > 0;
    this.vm.setGear(w, this.inv.shield, w ? this.inv.quality(w.id) : 0, torch);
    this.torchLight.intensity = this.vm.hasTorch ? 1.6 : 0;
  }

  // ---------------------------------------------------------------- GameAPI
  flag(k: string) { return this.flags.has(k); }
  setFlag(k: string, v = true) { if (v) this.flags.add(k); else this.flags.delete(k); }
  give(id: string, n = 1, silent = false) {
    if (!ITEMS[id]) return;
    this.inv.add(id, n);
    if (!silent) { this.ui?.notify(`${item(id).name}${n > 1 ? ` (${n})` : ""} added`); this.audio.pickup(); }
    this.onItem(id);
  }
  take(id: string, n = 1) { return this.inv.remove(id, n); }
  count(id: string) { return this.inv.count(id); }
  stage(q: string) { return this.stages.get(q) ?? 0; }
  setStage(q: string, s: number, silent = false) {
    const prev = this.stage(q);
    this.stages.set(q, s);
    const def = quest(q);
    if (!silent) {
      if (prev === 0) this.ui.notify(`Quest started: ${def.name}`, "quest");
      else this.ui.notify(`${def.name}: ${def.stages[s]?.text ?? ""}`, "quest");
    }
  }
  /** Move a quest from one stage to the next, only if it is at the expected one. */
  advance(q: string, from: number, to: number) { if (this.stage(q) === from) this.setStage(q, to); }
  done(q: string) { return this.completed.has(q); }
  complete(q: string) {
    this.completed.add(q); this.stages.set(q, 999);
    this.ui.notify(`Quest completed: ${quest(q).name}`, "quest");
    this.audio.levelUp();
    this.save();
  }
  notify(t: string) { this.ui.notify(t); }
  openShop(id: string) { const n = NPCS.find((n) => n.id === id); if (n) setTimeout(() => this.ui.openShop(n), 0); }
  rest(hours: number) {
    this.ui.fade(() => {
      this.sky.advance(hours * this.sky.dayLength / 24);
      this.player.health = this.player.healthMax; this.player.grace = this.player.graceMax; this.player.stamina = this.player.staminaMax;
      this.respawnCheck();
      this.ui.notify(`You rest for ${hours} hours. You feel rested.`);
      this.save();
    });
  }
  playerLevel() { return this.prog.level; }
  train(s: SkillId, xp: number) { this.prog.train(s, xp); }
  rep_(f: string) { return this.reputation.get(f) ?? 0; }
  rep(f: string, n: number) { this.reputation.set(f, this.rep_(f) + n); }
  learn(s: string) { this.spells.add(s); }
  hostile(group: string) {
    for (const a of this.actors) if (a.rig.root.userData.group === group && !a.dead) { a.hostile = true; a.awareness = 1; a.lastSeen.copy(this.player.pos); a.setState("chase"); }
  }
  startBounty() {
    const opts = BOUNTIES.filter((b) => MONSTERS[b.monster]);
    const b = opts[Math.floor(Math.random() * opts.length)]!;
    this.bounty = { ...b, killed: 0 };
    this.ui.notify(`Contract taken: slay ${b.count} ${MONSTERS[b.monster]!.name}${b.count > 1 ? "s" : ""} in ${b.where}. (${b.reward} coin)`, "quest");
  }
  bountyStatus() {
    if (!this.bounty) return null;
    const b = this.bounty;
    const nm = MONSTERS[b.monster]!.name;
    return b.killed >= b.count ? `Done, then? ${b.count} ${nm}s. The Lodge pays what it owes.` : `Your contract: ${b.killed} of ${b.count} ${nm}s, in ${b.where}. The hunt isn't over.`;
  }
  claimBounty() {
    if (!this.bounty || this.bounty.killed < this.bounty.count) return false;
    this.give("worn_coin", this.bounty.reward); this.rep("lodge", 3); this.prog.train("draw", 60); this.prog.train("vitality", 60);
    this.ui.notify(`Contract paid: ${this.bounty.reward} coin.`, "quest");
    this.bounty = null;
    return true;
  }

  // ---------------------------------------------------------------- interactions
  private talk(n: NPCDef, a: Actor) {
    a.talkTarget = this.player.pos.clone(); a.setState("idle");
    this.ui.openDialogue(n, n.dialogue);
  }
  dialogueText(node: DialogueNode) { return typeof node.text === "function" ? node.text(this) : node.text; }

  private sleepAt(id: string) {
    if (id !== "bed_player" && id !== "bed_hessa" && !this.flags.has("rented")) {
      this.ui.notify("This isn't your bed.", "warn"); return;
    }
    if (this.nearHostile()) { this.ui.notify("You cannot sleep with enemies nearby.", "warn"); return; }
    this.rest(8);
  }
  nearHostile() { return this.actors.some((a) => a.hostile && !a.dead && a.state !== "idle" && a.state !== "wander" && a.pos.distanceTo(this.player.pos) < 40); }

  private pray() {
    this.player.grace = this.player.graceMax;
    this.player.health = Math.min(this.player.healthMax, this.player.health + this.player.healthMax * 0.5);
    this.ui.notify("Orun's ember warms you. Grace restored.");
    this.audio.cast("heal");
    this.prog.train("faith", 25);
    this.save();
  }

  private readBoard() {
    const lines = [
      "BY ORDER OF THE WARDEN'S LODGE: wolves in the north hills, boar at Greyoak's edge. Contracts from Lenne, at the Edge.",
      "LOST: three lambs. Ask at Hollin's Farm. — B. Hollin",
      "The Pale Record pays for old writing. Ask for Maerwen. Do not ask for Sera.",
      "To whoever keeps taking the jetty rope: I know it's you, Pip.",
    ];
    this.ui.showBook("Bounty Board", lines);
  }

  private pullLever(id: string, obj: THREE.Object3D) {
    const arm = obj.userData.arm as THREE.Object3D;
    arm.rotation.x = 0.6;
    this.audio.lever();
    this.leverSeq.push(id);
    const order = ["wolf", "moon", "crown"];
    const ok = this.leverSeq.every((v, i) => v === order[i]);
    if (!ok) {
      this.ui.notify("Somewhere in the walls, a mechanism grinds — and slackens. The levers reset.", "warn");
      this.leverSeq = [];
      setTimeout(() => { for (const p of this.dungeon.placements) if (p.data?.lever && p.obj) (p.obj.userData.arm as THREE.Object3D).rotation.x = -0.6; }, 900);
      return;
    }
    if (this.leverSeq.length === 3) {
      this.openGate("slab");
      this.setFlag("barrow_slab_open");
      this.ui.notify("Stone grinds on stone. Far off, the sealed slab sinks into the floor.");
      this.audio.rumble();
      this.shake = 0.6;
      this.advance("wolf", 30, 40);
    } else this.ui.notify("The lever locks down with a heavy clunk.");
  }

  openGate(id: string, instant = false) {
    const g = this.dungeon.gates.get(id);
    if (!g || g.open) return;
    g.open = true;
    this.col.remove(g.box);
    if (instant) { g.mesh.visible = false; return; }
    const start = performance.now();
    const y0 = g.mesh.position.y;
    const step = () => {
      const t = (performance.now() - start) / 1800;
      g.mesh.position.y = y0 - Math.min(1, t) * 5.2;
      if (t < 1) requestAnimationFrame(step); else g.mesh.visible = false;
    };
    step();
  }

  private openChest(id: string, name: string, lock: number, tier: number, obj?: THREE.Object3D) {
    if (lock && !this.flags.has(`unlocked_${id}`)) {
      if (!this.inv.count("lockpick")) { this.ui.notify("Locked. You have no lockpicks.", "warn"); return; }
      const th = this.prog.get("thieving");
      const chance = clamp(0.45 + (th - 15) * 0.009 - lock * 0.14 + (this.prog.has("thv_3") ? 0.15 : 0), 0.05, 0.97);
      if (Math.random() < chance) {
        this.flags.add(`unlocked_${id}`);
        this.audio.lockClick(true);
        this.prog.train("thieving", 18 + lock * 14);
        this.ui.notify("The lock gives.");
      } else {
        this.audio.lockClick(false);
        if (!this.prog.has("thv_3") || Math.random() < 0.5) { this.inv.remove("lockpick", 1); this.ui.notify(`The pick snaps. (${this.inv.count("lockpick")} left)`, "warn"); }
        else this.ui.notify("The pick slips, but holds.", "warn");
        this.prog.train("thieving", 4);
        return;
      }
    }
    let contents = this.opened.get(id);
    if (!contents) {
      const r = mulberry32([...id].reduce((a, c) => a * 31 + c.charCodeAt(0), 7));
      contents = chestLoot(tier, r);
      if (id === "chest_barrow_king") contents.push(["tablet_barrow", 1], ["barrow_king_signet", 1], ["blade_of_graves", 1], ["cut_gem", 2]);
      if (id === "chest_barrow_upper") contents.push(["tome_marrow_grip", 1]);
      this.opened.set(id, contents);
    }
    if (obj?.userData.lid) (obj.userData.lid as THREE.Object3D).rotation.x = -1.2;
    const c: Container = { id, name, items: new Map(contents) };
    this.ui.openContainer(c);
  }

  private lootCorpse(a: Actor) {
    if (!a.looted) {
      a.looted = true;
      const m = a.mon;
      if (m) for (const d of m.drops) {
        if (!ITEMS[d.item]) continue;
        if (Math.random() < d.chance) a.loot.set(d.item, (a.loot.get(d.item) ?? 0) + (d.min !== undefined ? d.min + Math.floor(Math.random() * ((d.max ?? d.min) - d.min + 1)) : 1));
      }
      if (a.carries) a.loot.set(a.carries, 1);
      if (a.arch === "archer" && Math.random() < 0.8) a.loot.set("arrow_knucklestone", (a.loot.get("arrow_knucklestone") ?? 0) + 4 + Math.floor(Math.random() * 6));
    }
    this.ui.openContainer({ id: `corpse_${a.id}`, name: a.name, items: a.loot, actor: a });
  }

  /** Take items out of a container (corpse or chest). */
  takeFrom(c: Container, id: string, n: number) {
    const have = c.items.get(id) ?? 0;
    const k = Math.min(have, n);
    if (k <= 0) return;
    if (k === have) c.items.delete(id); else c.items.set(id, have - k);
    this.inv.add(id, k);
    if (id === "worn_coin") this.audio.coins(); else this.audio.pickup();
    if (!c.actor) this.opened.set(c.id, [...c.items]);
    this.onItem(id);
  }

  private onItem(id: string) {
    if (id === "tablet_barrow") this.advance("wolf", 60, 70);
    if (id === "faced_coin") this.advance("coin", 10, 20);
    if (id === "barrow_key" && this.stage("wolf") === 40) this.ui.notify("The Barrow-King's Key. It is cold, and heavier than iron should be.", "quest");
  }

  useItem(id: string) {
    const it = ITEMS[id];
    if (!it || !this.inv.count(id)) return;
    if (it.slot) {
      const r = this.inv.equip(id);
      if (r) this.ui.notify(`${it.name} ${r}`);
      this.equipChanged();
      return;
    }
    const p = this.player;
    if (it.use?.type === "tome") {
      const sp = spell(it.use.spell!);
      if (this.spells.has(sp.id)) { this.ui.notify(`You already know ${sp.name}.`); return; }
      if (this.prog.get("faith") < sp.req) { this.ui.notify(`The rite will not open for you yet. (Devotion ${sp.req})`, "warn"); return; }
      this.spells.add(sp.id); this.inv.remove(id, 1);
      this.ui.notify(`You learn the rite: ${sp.name}`, "skill");
      return;
    }
    if (it.heals || it.use?.type === "heal") {
      const amt = it.use?.amount ?? it.heals * 3;
      p.health = Math.min(p.healthMax, p.health + amt);
      this.inv.remove(id, 1); this.ui.notify(`${it.name}: +${Math.round(amt)} Health`);
      return;
    }
    if (it.use?.type === "grace") { p.grace = Math.min(p.graceMax, p.grace + (it.use.amount ?? 40)); this.inv.remove(id, 1); this.ui.notify(`${it.name}: Grace restored`); return; }
    if (it.use?.type === "stamina") { p.stamina = p.staminaMax; p.buffs.set("energy", 60); this.inv.remove(id, 1); this.ui.notify(`${it.name}: your wind returns`); return; }
    if (it.use?.type === "buff") { p.buffs.set(it.use.buff!, 90); this.inv.remove(id, 1); this.ui.notify(`${it.name}: ${it.use.buff} +15% for 90s`); return; }
    if (id === "torch") { this.torchOn = !this.torchOn; this.equipChanged(); return; }
    this.ui.notify(`You can't use ${it.name}.`);
  }

  dropItem(id: string, n = 1) {
    if (item(id).quest) { this.ui.notify("You can't drop that.", "warn"); return; }
    this.inv.remove(id, n);
  }

  /** Smithing: work a bar of the matching metal into the item. */
  improveCost(id: string): { bar: string; ok: boolean; why?: string } {
    const it = item(id);
    const bars: Record<number, string> = { 1: "knucklestone_bar", 2: "knucklestone_bar", 3: "ashiron_bar", 4: "ribstone_bar", 5: "spinite_bar", 6: "bloodore_bar", 9: "voidstone_bar", 10: "hearthite_bar" };
    const bar = it.armourClass === "light" ? "tanned_leather" : bars[it.tier] ?? "ashiron_bar";
    const q = this.inv.quality(id);
    const sk = this.prog.get("smithing");
    const maxQ = sk >= 75 ? 4 : sk >= 50 ? 3 : sk >= 30 ? 2 : 1;
    if (q >= maxQ) return { bar, ok: false, why: q >= 4 ? "Flawless already." : `Needs Smithing ${[30, 50, 75][q - 1]}` };
    if (!this.inv.count(bar)) return { bar, ok: false, why: `Needs ${item(bar).name}` };
    return { bar, ok: true };
  }
  improve(id: string) {
    const c = this.improveCost(id);
    if (!c.ok) { this.ui.notify(c.why ?? "Can't.", "warn"); return; }
    this.inv.remove(c.bar, 1);
    this.inv.improved.set(id, this.inv.quality(id) + (this.prog.has("smith_1") && this.inv.quality(id) < 3 ? 2 : 1));
    this.inv.improved.set(id, Math.min(4, this.inv.quality(id)));
    this.prog.train("smithing", 60 + item(id).tier * 25);
    this.audio.block();
    this.ui.notify(`${this.inv.displayName(id)}`);
    this.equipChanged();
  }

  buyPrice(id: string) { const v = item(id).value; return Math.max(1, Math.round(v * (1.6 - Math.min(0.3, this.rep_("ashforge") * 0.01)))); }
  sellPrice(id: string) { const v = item(id).value; return Math.max(0, Math.round(v * 0.45 * (1 + this.inv.quality(id) * 0.15))); }

  // ---------------------------------------------------------------- dungeon transitions
  private setLocation(loc: Location) {
    this.location = loc;
    const under = loc === "barrows";
    this.world.root.visible = !under; this.terrain.mesh.visible = !under; this.terrain.water.visible = !under;
    this.dungeon.root.visible = under;
    const iv = this.world.root.userData.ironvale as THREE.Object3D; if (iv) iv.visible = !under;
    const fog = this.scene.fog as THREE.Fog;
    if (under) { fog.color.setHex(0x050404); fog.near = 2; fog.far = 46; this.scene.background = new THREE.Color(0x050404); }
    else { fog.near = 30; fog.far = this.q.drawDist; this.scene.background = null; }
  }
  enterDungeon() {
    this.ui.fade(() => {
      this.setLocation("barrows");
      const e = this.dungeon.entry;
      this.player.pos.set(e.x, 0, e.z); this.player.yaw = -Math.PI / 2; this.player.vel.set(0, 0, 0);
      if (!this.discovered.has("barrows_inside")) { this.discovered.add("barrows_inside"); this.ui.notify("The Hollow Barrows", "discover"); }
      this.advance("wolf", 20, 30);
      if (!this.torchOn && this.inv.count("torch")) { this.torchOn = true; this.equipChanged(); this.ui.notify("You light a torch. (G to put it away)"); }
      this.save();
    });
  }
  leaveDungeon() {
    this.ui.fade(() => {
      this.setLocation("overworld");
      const b = site("barrows");
      this.player.pos.set(b.x, this.terrain.heightAt(b.x, b.z + 9), b.z + 9); this.player.yaw = Math.PI; this.player.vel.set(0, 0, 0);
      this.save();
    });
  }
  fastTravel(siteId: string) {
    const s = SITES.find((x) => x.id === siteId);
    if (!s || !this.discovered.has(s.id)) return;
    if (this.inv.weight() > this.carryMax()) { this.ui.notify("You are carrying too much to fast travel.", "warn"); return; }
    if (this.nearHostile()) { this.ui.notify("You cannot fast travel with enemies nearby.", "warn"); return; }
    const d = Math.hypot(s.x - this.player.pos.x, s.z - this.player.pos.z);
    this.ui.closeAll();
    this.ui.fade(() => {
      if (this.location !== "overworld") this.setLocation("overworld");
      const x = s.x + 4, z = s.z + (s.id === "barrows" ? 12 : 6);
      this.player.pos.set(x, this.terrain.heightAt(x, z), z);
      this.player.vel.set(0, 0, 0);
      this.sky.advance((d / 4.2) * 3 * (this.sky.dayLength / 86400) * 24);
      this.respawnCheck();
      this.ui.notify(`You travel to ${s.name}.`);
    });
  }

  private respawnCheck() {
    for (const a of this.actors) {
      const until = this.deadUntil.get(a.id);
      if (until === undefined || until === Infinity || this.sky.day < until) continue;
      this.deadUntil.delete(a.id);
      a.dead = false; a.looted = false; a.loot.clear(); a.hp = a.maxHp; a.deathT = 0; a.awareness = 0;
      a.pos.copy(a.home); a.rig.root.visible = true; a.rig.root.rotation.set(0, 0, 0); a.setState("idle");
    }
  }

  // ---------------------------------------------------------------- the frame
  update(dt: number) {
    this.time += dt;
    const inp = this.input;
    const menuOpen = this.ui.isOpen();
    if (!this.started || menuOpen || this.paused) {
      this.render(dt, true);
      inp.endFrame();
      return;
    }
    const p = this.player;
    if (p.dead) { this.render(dt, true); inp.endFrame(); return; }

    // --- look
    p.yaw -= inp.mouse.dx * inp.sensitivity;
    p.pitch -= inp.mouse.dy * inp.sensitivity * (inp.invertY ? -1 : 1);
    p.pitch = clamp(p.pitch, -1.5, 1.5);

    // --- hotkeys
    if (inp.hit("Tab") || inp.hit("KeyI")) { this.ui.openMenu("items"); inp.endFrame(); return; }
    if (inp.hit("KeyM")) { this.ui.openMenu("map"); inp.endFrame(); return; }
    if (inp.hit("KeyJ")) { this.ui.openMenu("journal"); inp.endFrame(); return; }
    if (inp.hit("KeyK")) { this.ui.openMenu("skills"); inp.endFrame(); return; }
    if (inp.hit("KeyP")) { this.ui.openMenu("magic"); inp.endFrame(); return; }
    if (inp.hit("KeyT")) { this.ui.openMenu("wait"); inp.endFrame(); return; }
    if (inp.hit("F5")) this.save(true);
    if (inp.hit("F9")) { if (this.load()) this.ui.notify("Game loaded."); }
    if (inp.hit("KeyG")) { if (this.inv.count("torch")) { this.torchOn = !this.torchOn; this.equipChanged(); } }
    for (let i = 0; i < 8; i++) if (inp.hit(`Digit${i + 1}`)) this.useFavorite(i);
    if (inp.mouse.wheel || inp.hit("KeyZ")) this.cycleSpell(inp.mouse.wheel >= 0 ? 1 : -1);

    // --- movement
    const fwd = (inp.down("KeyW") || inp.down("ArrowUp") ? 1 : 0) - (inp.down("KeyS") || inp.down("ArrowDown") ? 1 : 0);
    const side = (inp.down("KeyD") || inp.down("ArrowRight") ? 1 : 0) - (inp.down("KeyA") || inp.down("ArrowLeft") ? 1 : 0);
    if (inp.hit("KeyC") || inp.hit("ControlLeft")) this.flags.has("_sneak") ? this.flags.delete("_sneak") : this.flags.add("_sneak");
    const encumbered = this.inv.weight() > this.carryMax();
    const blocking = inp.mouse.right && this.inv.weapon?.kind !== "bow" && this.inv.weapon?.kind !== "staff";
    const speedMul = (this.prog.has("agi_2") ? 1.1 : 1) * (blocking ? 0.6 : 1) * (this.drawT > 0 ? 0.6 : 1) * (1 - this.inv.heavyPieces() * 0.02);
    const moved = movePlayer(p, dt, { fwd, side, jump: inp.hit("Space"), sprint: inp.down("ShiftLeft") || inp.down("ShiftRight"), sneak: this.flags.has("_sneak") }, {
      ground: this.ground,
      water: (x, z) => this.location === "overworld" && isWater(x, z),
      resolve: (pp, r, y, h) => this.col.resolve(pp, r, y, h),
      platform: (x, z, y) => {
        if (this.location !== "overworld") return null;
        for (const pl of this.platforms) if (Math.abs(x - pl.x) < pl.hx && Math.abs(z - pl.z) < pl.hz && y > pl.y - 0.6) return pl.y;
        return null;
      },
    }, { speed: speedMul, sprintCost: 14 * (this.prog.has("agi_1") ? 0.75 : 1), encumbered });
    if (inp.hit("ShiftLeft") && encumbered) this.ui.notify("You are carrying too much to run.", "warn");
    // fell out of the world? put them back
    if (p.pos.y < -30 || Math.abs(p.pos.x - (this.location === "overworld" ? 0 : 3100)) > 900) p.pos.copy(this.lastSafe);
    else if (p.onGround && this.time % 1 < dt) this.lastSafe.copy(p.pos);
    // keep inside the world
    if (this.location === "overworld") { p.pos.x = clamp(p.pos.x, -HALF + 12, HALF - 12); p.pos.z = clamp(p.pos.z, -HALF + 12, HALF - 12); }
    // footsteps & agility
    if (p.onGround || p.swimming) {
      this.stepAcc += moved;
      const stride = p.sprinting ? 2.2 : 1.6;
      if (this.stepAcc > stride) {
        this.stepAcc = 0;
        const surf = p.swimming ? "water" : this.location === "barrows" ? "stone" : this.platforms.some((pl) => Math.abs(p.pos.x - pl.x) < pl.hx && Math.abs(p.pos.z - pl.z) < pl.hz) ? "wood" : "grass";
        if (!p.sneaking) this.audio.step(surf);
      }
    }
    if (p.sprinting) this.prog.train("agility", moved * 0.35);
    else this.prog.train("agility", moved * 0.05);

    // --- regen
    const fury = p.buffs.has("energy") ? 1.5 : 1;
    regen(p, dt, { healthRate: this.prog.has("vit_2") ? 2 : 1, graceRate: this.prog.has("faith_2") ? 1.5 : 1, staminaRate: fury });

    // --- combat
    this.updateCombat(dt, blocking);

    // --- noise & stealth
    const fighting = p.combatT < 2;
    this.noise = p.sneaking ? (fighting ? 0.3 : 0.03) : p.sprinting ? 1 : moved > 0.001 ? 0.3 + this.inv.heavyPieces() * 0.06 : 0.05;
    if (fighting && !p.sneaking) this.noise = 1;

    // --- actors
    const aw: ActorWorld = {
      player: p.pos, playerSneaking: p.sneaking, playerNoise: this.noise,
      stealthBonus: clamp((this.prog.get("thieving") - 15) * 0.006 + (this.prog.has("thv_1") ? 0.3 : 0), 0, 0.8),
      daylight: this.location === "overworld" ? this.sky.daylight : 0.35,
      ground: this.ground,
      resolve: (pp, r, y) => this.col.resolve(pp, r, y, 1.6),
      los: (a, b) => this.col.segmentBlocked(a.x, a.z, b.x, b.z, Math.min(a.y, b.y + 1.2)) < 0,
      attackPlayer: (a, dmg, style) => this.damagePlayer(dmg, a, style),
      shoot: (a, kind, target) => this.enemyShoot(a, kind, target),
      sound: (k, a) => { if (a.pos.distanceTo(p.pos) < 30) (k === "growl" ? this.audio.growl(a.arch === "troll" || a.arch === "bear" || a.boss) : this.audio.swing(false)); },
      onAlert: (a) => { if (a.boss) this.ui.notify(`${a.name} has seen you.`, "warn"); },
    };
    let meter = 0;
    const loc = this.location;
    for (const a of this.actors) {
      const inLoc = loc === "barrows" ? a.pos.x > 2000 : a.pos.x < 2000;
      if (!inLoc) continue;
      const d = a.pos.distanceTo(p.pos);
      if (d > 140 && !(a.state === "chase")) { a.rig.root.visible = !a.dead && d < this.q.drawDist; continue; }
      a.rig.root.visible = a.dead ? a.rig.root.visible : true;
      a.update(dt, aw);
      if (a.bleed > 0 && a.hp <= 0 && !a.dead) { a.hp = 1; a.takeDamage(5, false); if (a.dead) this.onKill(a); }
      if (a.hostile && !a.dead && d < 40 && a.state !== "chase" && a.state !== "attack" && a.state !== "recover") meter = Math.max(meter, a.awareness);
      if (a.hostile && !a.dead && (a.state === "chase" || a.state === "attack")) meter = 1;
      if (a.npc && a.state === "idle" && a.talkTarget && d > 5) a.talkTarget = null;
      if (p.sneaking && a.hostile && !a.dead && d < 14 && a.awareness < 0.5) this.prog.train("thieving", dt * 1.6);
    }
    this.stealthMeter = meter;

    // --- projectiles & effects
    this.updateProjectiles(dt);
    this.fx.update(dt);

    // --- interaction focus
    this.updateFocus();
    if (inp.hit("KeyE") && this.focus) { this.focus.use(); }

    // --- discovery & quest checks
    if (this.location === "overworld") {
      for (const s of SITES) {
        if (this.discovered.has(s.id)) continue;
        if (Math.hypot(s.x - p.pos.x, s.z - p.pos.z) < Math.max(18, s.flat * 0.8)) {
          this.discovered.add(s.id);
          this.ui.notify(s.name, "discover");
          this.audio.discover();
          this.prog.train("agility", 30);
          if (s.id === "barrows") this.advance("wolf", 20, 20);
        }
      }
    }

    // --- level-ups
    if (this.prog.pendingLevelUps > 0 && !this.flags.has("_lvlnote")) { this.flags.add("_lvlnote"); this.ui.notify("Level up! Open Skills (K) to choose.", "level"); }

    this.autosaveT += dt;
    if (this.autosaveT > 90) { this.autosaveT = 0; if (!this.nearHostile()) this.save(); }
    this.audio.ambience(this.location !== "overworld", p.pos.y, this.time);
    this.render(dt, false);
    this.ui.hud();
    inp.endFrame();
  }

  private useFavorite(i: number) {
    const f = this.favorites[i];
    if (!f) return;
    if (f.startsWith("spell:")) { const s = f.slice(6); if (this.spells.has(s)) { this.readied = s; this.ui.notify(`Readied: ${spell(s).name}`); } return; }
    if (!this.inv.count(f)) { this.ui.notify(`You have no ${item(f).name}.`, "warn"); return; }
    const it = item(f);
    if (it.slot === "mainhand" && this.inv.equipped.mainhand === f) return;
    this.useItem(f);
  }
  private cycleSpell(dir: number) {
    const known = SPELLS.filter((s) => this.spells.has(s.id));
    if (!known.length) return;
    const i = known.findIndex((s) => s.id === this.readied);
    this.readied = known[(i + dir + known.length) % known.length]!.id;
  }

  // ---------------------------------------------------------------- player combat
  private weaponReach(w?: Item) { return !w ? 1.7 : w.kind === "dagger" ? 2.1 : w.kind === "spear" ? 3.3 : w.kind === "claymore" ? 2.9 : w.kind === "staff" ? 2.4 : 2.5; }
  private swingDur(w?: Item, power = false) {
    const base = !w ? 0.36 : clamp(w.speed / 2600, 0.6, 1.5) * 0.48;
    return (power ? base * 1.35 : base) * (this.prog.has("edge_3") && w && !w.twoHand ? 0.85 : 1);
  }

  private updateCombat(dt: number, blocking: boolean) {
    const inp = this.input, p = this.player, w = this.inv.weapon, s = this.vmState;
    this.attackCD -= dt; this.castCD -= dt;
    s.block += ((blocking ? 1 : 0) - s.block) * Math.min(1, dt * 14);
    s.moving = clamp(Math.hypot(p.vel.x, p.vel.z) / 4.2, 0, 1) * (p.onGround ? 1 : 0.2);
    s.sprint = p.sprinting;
    s.cast = Math.max(0, s.cast - dt * 3);

    // Spells on R.
    if (inp.hit("KeyR") || inp.hit("KeyQ")) this.castReadied();
    s.castCharge = (inp.down("KeyR") ? 1 : 0);

    if (w?.kind === "bow") {
      if (inp.mouse.left && this.inv.count(this.bestArrow() ?? "") > 0) {
        if (this.drawT === 0) this.audio.bow();
        this.drawT = Math.min(1, this.drawT + dt / (this.prog.has("draw_3") ? 0.63 : 0.9));
        if (this.drawT > 0.3) p.spendStamina(dt * 2);
      } else if (this.drawT > 0) {
        if (this.drawT > 0.25) this.shootArrow(this.drawT);
        this.drawT = 0;
      }
      if (inp.mouse.leftPressed && !this.bestArrow()) this.ui.notify("You have no arrows.", "warn");
      s.draw = this.drawT;
      const zoom = inp.mouse.right && this.prog.has("draw_2") && this.drawT > 0.2;
      const fov = zoom ? this.settings.fov * 0.6 : this.settings.fov;
      if (Math.abs(this.camera.fov - fov) > 0.1) { this.camera.fov += (fov - this.camera.fov) * Math.min(1, dt * 8); this.camera.updateProjectionMatrix(); }
      s.swing = -1; s.powerSwing = -1; s.power = 0;
      return;
    }
    if (Math.abs(this.camera.fov - this.settings.fov) > 0.1) { this.camera.fov = this.settings.fov; this.camera.updateProjectionMatrix(); }
    s.draw = 0;

    if (w?.kind === "staff") {
      // The basic staff bolt is free (canon); it trains Devotion.
      if (inp.mouse.leftPressed && this.attackCD <= 0) {
        this.attackCD = 0.9;
        const dmg = (6 + w.dmg * 0.9) * (1 + (this.prog.get("faith") - 15) * 0.01);
        this.spawnPlayerBolt("spark", dmg, 34, 0);
        s.cast = 1; this.vm.setGlowColor(0x9ad0ff);
        this.audio.cast("attack");
      }
    }

    // Melee: tap for a light attack, hold for a power attack. Bash while blocking.
    if (w?.kind !== "staff") {
      if (inp.mouse.leftPressed && this.swingT < 0 && this.powerT < 0) {
        if (blocking) {
          const cost = this.prog.has("ward_3") ? 8 : 18;
          if (p.spendStamina(cost)) { this.bashT = 0; this.hitDone = false; this.audio.swing(false); }
        } else { this.holding = true; this.holdT = 0; }
      }
      if (this.holding) {
        this.holdT += dt;
        s.power = clamp((this.holdT - 0.18) / 0.32, 0, 1);
        if (!inp.mouse.left) {
          this.holding = false;
          if (s.power >= 0.6) {
            const cost = 28 * (this.prog.has("vig_2") ? 0.75 : 1) * (w?.twoHand ? 1.2 : 1);
            if (p.spendStamina(cost)) { this.powerT = 0; this.hitDone = false; this.audio.swing(true); }
            else { this.swingT = 0; this.hitDone = false; this.audio.swing(false); }
          } else {
            const cost = this.prog.has("edge_3") && w && !w.twoHand ? 0 : w?.twoHand ? 9 : 5;
            p.spendStamina(cost);
            this.swingT = 0; this.hitDone = false; this.audio.swing(false);
          }
          s.power = 0;
          s.swingSide = -s.swingSide;
        }
      }
      const dur = this.swingDur(w), pdur = this.swingDur(w, true);
      if (this.swingT >= 0) {
        this.swingT += dt / dur; s.swing = Math.min(this.swingT, 1);
        if (!this.hitDone && this.swingT > 0.32) { this.hitDone = true; this.meleeHit(false, false); }
        if (this.swingT >= 1) { this.swingT = -1; s.swing = -1; }
      }
      if (this.powerT >= 0) {
        this.powerT += dt / pdur; s.powerSwing = Math.min(this.powerT, 1);
        if (!this.hitDone && this.powerT > 0.32) { this.hitDone = true; this.meleeHit(true, false); }
        if (this.powerT >= 1) { this.powerT = -1; s.powerSwing = -1; }
      }
      if (this.bashT >= 0) {
        this.bashT += dt / 0.4; s.bash = Math.min(this.bashT, 1);
        if (!this.hitDone && this.bashT > 0.4) { this.hitDone = true; this.meleeHit(false, true); }
        if (this.bashT >= 1) { this.bashT = -1; s.bash = -1; }
      }
    }
  }

  private sneakMult(a: Actor, ranged: boolean) {
    if (!this.player.sneaking || a.state === "chase" || a.state === "attack" || a.state === "recover" || a.awareness >= 0.95) return 1;
    return ranged ? 2 : this.prog.has("thv_2") ? 4 : 2;
  }

  private meleeHit(power: boolean, bash: boolean) {
    const p = this.player, w = this.inv.weapon;
    const reach = bash ? 1.9 : this.weaponReach(w);
    const eye = p.eyePos;
    const fwdYaw = p.yaw + Math.PI; // actors use atan2(dx,dz); player forward is (-sin, -cos)
    let hits = 0;
    const cands = this.actors.filter((a) => !a.dead && (a.hostile || power || bash || true) && a.pos.distanceTo(p.pos) < reach + a.radius + 0.4)
      .sort((a, b) => a.pos.distanceTo(p.pos) - b.pos.distanceTo(p.pos));
    for (const a of cands) {
      const ang = Math.atan2(a.pos.x - p.pos.x, a.pos.z - p.pos.z);
      if (Math.abs(angleDiff(fwdYaw, ang)) > 0.85) continue;
      const dy = a.chestPos.y - eye.y;
      if (dy > 1.8 || dy < -2.4) continue;
      if (a.npc && !a.hostile) {
        if (!power && !bash) continue; // a light swing near a villager is a mistake; don't punish it
      }
      const twoH = !!w?.twoHand;
      const skill: SkillId = twoH ? "vigour" : "edge";
      let dmg: number;
      if (bash) dmg = 4 + this.prog.get("ward") * 0.08;
      else {
        dmg = !w ? 4 + this.prog.get("vigour") * 0.05 : (5 + w.dmg * 1.6) * (1 + this.inv.quality(w.id) * 0.12);
        dmg *= 1 + (this.prog.get(skill) - 15) * 0.012;
        if (this.prog.has(twoH ? "vig_1" : "edge_1")) dmg *= 1.2;
        if (power) dmg *= 2;
        if (this.player.buffs.has(twoH ? "vigour" : "edge")) dmg *= 1.15;
        dmg *= styleMultiplier(w, a);
      }
      const sneak = this.sneakMult(a, false);
      dmg *= sneak;
      dmg *= armourFactor(a.stats.def, a.cursed > 0, power && this.prog.has("vig_3") ? 0.5 : 0);
      const stagger = bash || (power && (this.prog.has("vig_2") || Math.random() < 0.6));
      this.hitActor(a, dmg, stagger, sneak > 1);
      if (!bash && w && !twoH && this.prog.has("edge_2") && w.kind !== "hammer") { a.bleed = 3; a.bleedDps = dmg * 0.15; }
      this.prog.train(bash ? "ward" : skill, dmg * 0.9 + 3);
      hits++;
      if (!(power && twoH) || hits >= 2) break; // a two-handed power attack can cleave two
    }
    if (hits) { this.player.combatT = 0; this.shake = Math.max(this.shake, power ? 0.18 : 0.08); }
  }

  private hitActor(a: Actor, dmg: number, stagger: boolean, sneak: boolean) {
    if (a.npc && !a.hostile && a.essential) { a.hostile = true; }
    const killed = a.takeDamage(dmg, stagger, this.player.pos);
    const flesh = a.arch !== "skeleton" && a.arch !== "king" && a.arch !== "wraith";
    this.fx.burst(a.chestPos, flesh ? 0x8a1010 : a.arch === "wraith" ? 0x80c0ff : 0xd8d0bc, flesh ? 8 : 6, 3, 0.18, 0.45, !flesh);
    this.audio.hit(flesh);
    if (sneak) this.ui.notify(`Sneak attack for ${Math.round(dmg)} damage!`);
    this.target = a; this.targetT = 4;
    if (killed) this.onKill(a);
    else if (a.npc && a.essential && a.state === "downed") this.ui.notify(`${a.name} is down. (Essential)`, "warn");
  }

  private onKill(a: Actor) {
    const respawns = (a as Actor & { respawns?: boolean }).respawns;
    this.deadUntil.set(a.id, respawns ? this.sky.day + 3 : Infinity);
    if (this.bounty && a.mon?.id === this.bounty.monster) {
      this.bounty.killed++;
      if (this.bounty.killed === this.bounty.count) this.ui.notify("Contract complete. Return to Lenne at Greyoak Edge.", "quest");
      else this.ui.notify(`Contract: ${this.bounty.killed}/${this.bounty.count}`);
    }
    if (a.id === "bw_king") { this.advance("wolf", 50, 60); this.ui.notify("The Barrow-King falls, and does not rise. The barrow is very quiet.", "quest"); }
    if (a.id === "greyback") this.advance("lambs", 10, 20);
    if (a.id === "outlaw_captain") this.ui.notify("Something hangs on a cord at the captain's throat.", "quest");
    if (a.mon) this.prog.train("vitality", Math.sqrt(a.mon.xp) * 1.2);
    // Bones of the dead train Devotion when buried — canon: bury bones. Here, prayers for the fallen at shrines do it.
  }

  private bestArrow(): string | null {
    for (const id of ["arrow_hearthite", "voidstone_arrow", "bloodore_arrow", "ribstone_arrow", "arrow_ashiron_resin", "arrow_ashiron", "arrow_knucklestone"]) if (this.inv.count(id)) return id;
    return null;
  }

  private shootArrow(draw: number) {
    const ar = this.bestArrow();
    if (!ar) return;
    this.inv.remove(ar, 1);
    const w = this.inv.weapon!;
    const arrowDmg = item(ar).dmg || ({ arrow_knucklestone: 2, arrow_ashiron: 4, ribstone_arrow: 6, bloodore_arrow: 9, voidstone_arrow: 13, arrow_hearthite: 15, arrow_ashiron_resin: 5 } as Record<string, number>)[ar] || 2;
    let dmg = (6 + w.dmg * 1.5 + arrowDmg * 1.5) * (0.35 + draw * 0.65) * (1 + (this.prog.get("draw") - 15) * 0.012) * (1 + this.inv.quality(w.id) * 0.12);
    if (this.prog.has("draw_1")) dmg *= 1.2;
    if (this.player.buffs.has("draw")) dmg *= 1.15;
    const dir = this.player.forward();
    const pos = this.player.eyePos.addScaledVector(dir, 0.6);
    const obj = makeProjectileObj("arrow");
    this.scene.add(obj);
    this.projectiles.push({ kind: "arrow", pos, vel: dir.multiplyScalar(22 + draw * 40), gravity: 9, life: 6, dmg, fromPlayer: true, obj, travelled: 0, stagger: draw > 0.95, splash: 0 });
    this.audio.bow();
    this.player.combatT = 0;
  }

  private spawnPlayerBolt(kind: Projectile["kind"], dmg: number, speed: number, splash: number) {
    const dir = this.player.forward();
    const pos = this.player.eyePos.addScaledVector(dir, 0.7).add(new THREE.Vector3(0, -0.15, 0));
    const obj = makeProjectileObj(kind);
    this.scene.add(obj);
    this.projectiles.push({ kind, pos, vel: dir.multiplyScalar(speed), gravity: 0, life: 3, dmg, fromPlayer: true, obj, travelled: 0, stagger: kind === "wrath", splash });
    this.player.combatT = 0;
  }

  castReadied() {
    if (this.castCD > 0) return;
    const sp = SPELLS.find((s) => s.id === this.readied);
    if (!sp || !this.spells.has(sp.id)) return;
    const p = this.player;
    const cost = sp.cost * (this.prog.has("faith_1") ? 0.8 : 1) * (1 - (this.prog.get("faith") - 15) * 0.003);
    if (p.grace < cost) { this.ui.notify("Not enough Grace.", "warn"); this.audio.ui(); return; }
    const faith = this.prog.get("faith");
    const power = (8 + faith * 0.3) * (this.prog.has("faith_3") ? 1.25 : 1);
    let ok = true;
    switch (sp.kind) {
      case "attack":
        this.spawnPlayerBolt(sp.id === "oruns_wrath" ? "wrath" : sp.id === "emberbolt" ? "ember" : "spark", power * sp.dmgMult, sp.id === "spark" ? 42 : 30, sp.id === "oruns_wrath" ? 5 : sp.id === "emberbolt" ? 2 : 0);
        this.audio.cast("attack");
        break;
      case "heal":
        p.health = Math.min(p.healthMax, p.health + sp.heal + faith * 0.6);
        this.fx.burst(p.eyePos.add(p.forward().multiplyScalar(0.5)), 0x90ff90, 10, 1.5, 0.2, 0.7, true);
        this.audio.cast("heal");
        break;
      case "ward":
        p.ward = 0.4; p.wardT = 30;
        this.ui.notify("Aegis: blows are turned aside.");
        this.audio.cast("ward");
        break;
      case "curse": {
        const t = this.aimedActor(22);
        if (!t) { this.ui.notify("Marrow Grip needs a target in your sight.", "warn"); ok = false; break; }
        t.cursed = 20; t.hostile = true; if (t.state !== "chase") t.setState("chase");
        this.fx.burst(t.chestPos, 0xc0a0ff, 10, 1, 0.25, 0.8, true);
        this.ui.notify(`${t.name}'s armour softens.`);
        this.audio.cast("attack");
        break;
      }
      case "teleport":
        if (this.nearHostile()) { this.ui.notify("Wayfare will not open with enemies upon you.", "warn"); ok = false; break; }
        this.discovered.add("redmouth");
        this.fastTravel("redmouth");
        break;
    }
    if (!ok) return;
    p.grace -= cost;
    this.prog.train("faith", cost * 0.9 + 2);
    this.vmState.cast = 1;
    this.vm.setGlowColor(SPELL_COLOR[sp.id] ?? 0xffd070);
    this.castCD = 0.55;
  }

  private aimedActor(range: number): Actor | null {
    const eye = this.player.eyePos, f = this.player.forward();
    let best: Actor | null = null, bd = 0.94;
    for (const a of this.actors) {
      if (a.dead || !a.rig.root.visible) continue;
      const to = a.chestPos.sub(eye);
      const d = to.length(); if (d > range) continue;
      const dot = to.normalize().dot(f);
      if (dot > bd) { bd = dot; best = a; }
    }
    return best;
  }

  private enemyShoot(a: Actor, kind: "arrow" | "ember", target: THREE.Vector3) {
    const from = a.headPos.add(new THREE.Vector3(0, -0.2, 0));
    const to = target.clone().add(new THREE.Vector3(0, 1.2, 0));
    const dist = from.distanceTo(to);
    const speed = kind === "arrow" ? 34 : 20;
    const t = dist / speed;
    const dir = to.sub(from);
    // lead a little and lob arrows
    dir.add(this.player.vel.clone().multiplyScalar(t * 0.6));
    const vel = dir.normalize().multiplyScalar(speed);
    if (kind === "arrow") vel.y += 9 * t * 0.5;
    // spread
    vel.x += (Math.random() - 0.5) * 2; vel.y += (Math.random() - 0.5) * 1.5; vel.z += (Math.random() - 0.5) * 2;
    const k: Projectile["kind"] = kind === "arrow" ? "enemy_arrow" : "enemy_ember";
    const obj = makeProjectileObj(k); this.scene.add(obj);
    this.projectiles.push({ kind: k, pos: from, vel, gravity: kind === "arrow" ? 9 : 0, life: 4, dmg: a.stats.dmg * (kind === "arrow" ? 0.9 : 1.1), fromPlayer: false, owner: a, obj, travelled: 0, stagger: false, splash: 0 });
    if (kind === "arrow") this.audio.bow(); else this.audio.cast("attack");
  }

  private updateProjectiles(dt: number) {
    const p = this.player;
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const pr = this.projectiles[i]!;
      pr.life -= dt;
      const prev = pr.pos.clone();
      pr.vel.y -= pr.gravity * dt;
      pr.pos.addScaledVector(pr.vel, dt);
      pr.travelled += pr.vel.length() * dt;
      pr.obj.position.copy(pr.pos);
      if (pr.kind.includes("arrow")) pr.obj.lookAt(pr.pos.clone().add(pr.vel));
      else if (Math.random() < 0.5) this.fx.burst(pr.pos, (pr.obj as THREE.Sprite).material.color.getHex(), 1, 0.5, 0.25, 0.3, true);
      let hit = false;
      // world
      const g = this.ground(pr.pos.x, pr.pos.z);
      if (pr.pos.y < g || (this.location === "barrows" && pr.pos.y > 5)) hit = true;
      if (!hit && this.col.segmentBlocked(prev.x, prev.z, pr.pos.x, pr.pos.z, pr.pos.y) >= 0) hit = true;
      // actors / player
      if (!hit && pr.fromPlayer) {
        for (const a of this.actors) {
          if (a.dead || !a.rig.root.visible) continue;
          const c = a.chestPos;
          const r = a.radius + 0.35;
          if (segPointDist(prev, pr.pos, c) < r + (a.rig.height > 2 ? 0.5 : 0)) {
            let dmg = pr.dmg;
            const sneak = this.sneakMult(a, true);
            dmg *= sneak * armourFactor(a.stats.def, a.cursed > 0);
            if (pr.kind === "arrow") { this.prog.train("draw", dmg * 0.7 + pr.travelled * 0.15 + 3); }
            if (pr.kind === "ember") { a.bleed = 3; a.bleedDps = pr.dmg * 0.12; }
            this.hitActor(a, dmg, pr.stagger, sneak > 1);
            hit = true; break;
          }
        }
      } else if (!hit && !pr.fromPlayer) {
        const c = new THREE.Vector3(p.pos.x, p.pos.y + 1.1, p.pos.z);
        if (segPointDist(prev, pr.pos, c) < 0.7) { this.damagePlayer(pr.dmg, pr.owner ?? null, pr.kind === "enemy_arrow" ? "ranged" : "magic", pr.pos); hit = true; }
      }
      if (hit || pr.life <= 0) {
        if (pr.splash > 0) {
          this.fx.burst(pr.pos, pr.kind === "wrath" ? 0xffe8a0 : 0xff7030, 22, 6, 0.6, 0.7, true);
          this.audio.explode();
          for (const a of this.actors) {
            if (a.dead) continue;
            const d = a.chestPos.distanceTo(pr.pos);
            if (d < pr.splash && d > 0.01) this.hitActor(a, pr.dmg * 0.5 * (1 - d / pr.splash), pr.kind === "wrath", false);
          }
        } else if (hit) {
          if (pr.kind.includes("arrow")) this.audio.arrowHit();
          else this.fx.burst(pr.pos, (pr.obj as THREE.Sprite).material?.color?.getHex?.() ?? 0xffffff, 8, 2, 0.3, 0.4, true);
        }
        this.scene.remove(pr.obj);
        this.projectiles.splice(i, 1);
      }
    }
  }

  damagePlayer(dmg: number, from: Actor | null, style: string, at?: THREE.Vector3) {
    const p = this.player;
    if (p.dead) return;
    const src = at ?? from?.pos ?? p.pos;
    const front = facing(p.yaw + Math.PI, p.pos, src);
    const blocking = this.vmState.block > 0.6 && this.input.mouse.right && style !== "magic";
    p.combatT = 0;
    if (blocking && front) {
      const shield = !!this.inv.shield;
      let red = (shield ? 0.78 : 0.62) + (this.prog.has("ward_1") ? 0.18 : 0) + (this.prog.get("ward") - 15) * 0.002;
      red = Math.min(0.95, red);
      if (p.spendStamina(dmg * (shield ? 0.6 : 0.9))) {
        this.prog.train("ward", dmg * red * 1.4 + 2);
        dmg *= 1 - red;
        this.audio.block();
        this.fx.burst(p.eyePos.add(p.forward().multiplyScalar(0.6)), 0xffe0a0, 6, 3, 0.12, 0.3, true);
        if (from && Math.random() < 0.25 && !from.boss) from.setState("recover");
      } else {
        this.ui.notify("Your guard breaks!", "warn");
        this.shake = 0.3;
      }
    }
    const ar = this.inv.armourDef() * (this.prog.has("ward_2") ? 1.25 : 1) * (1 + (this.prog.get("ward") - 15) * 0.006);
    const red = Math.min(0.8, ar / (ar + 55));
    dmg *= 1 - red;
    if (p.ward > 0) dmg *= 1 - p.ward;
    if (style === "magic" && p.buffs.has("ward")) dmg *= 0.85;
    p.health -= dmg;
    this.hurtFlash = Math.min(1, 0.3 + dmg / 40);
    this.shake = Math.max(this.shake, 0.12 + dmg / 120);
    this.audio.hurt();
    this.prog.train("vitality", dmg * 1.1);
    if (this.inv.heavyPieces()) this.prog.train("ward", dmg * 0.25 * this.inv.heavyPieces() / 5);
    if (from) { this.target = from; this.targetT = 4; }
    if (p.health <= 0) {
      p.health = 0; p.dead = true;
      this.input.unlock();
      this.ui.showDeath();
    }
  }

  // ---------------------------------------------------------------- focus & render
  private updateFocus() {
    const eye = this.player.eyePos, f = this.player.forward();
    let best: Interactable | null = null, bestScore = -1;
    for (const it of this.interactables) {
      if (it.enabled && !it.enabled()) continue;
      const pos = it.actor ? (it.actor.dead ? it.actor.pos.clone().add(new THREE.Vector3(0, 0.3, 0)) : it.actor.chestPos) : it.pos;
      const to = pos.clone().sub(eye);
      const d = to.length();
      if (d > it.radius + 0.6) continue;
      const dot = to.normalize().dot(f);
      const need = d < 1.4 ? 0.55 : 0.85;
      if (dot < need) continue;
      const score = dot - d * 0.05;
      if (score > bestScore) { bestScore = score; best = it; }
    }
    this.focus = best;
    if (this.targetT > 0) this.targetT -= 1 / 60;
    if (this.target?.dead && this.targetT > 1) this.targetT = 1;
  }

  private render(dt: number, paused: boolean) {
    const p = this.player;
    if (!paused) {
      this.shake = Math.max(0, this.shake - dt * 1.5);
      this.hurtFlash = Math.max(0, this.hurtFlash - dt * 1.6);
    }
    const sh = this.shake * this.shake;
    this.camera.position.set(p.pos.x + (Math.random() - 0.5) * sh * 0.3, p.pos.y + p.eye + (Math.random() - 0.5) * sh * 0.3, p.pos.z);
    this.camera.rotation.set(p.pitch, p.yaw, 0);
    const under = this.location !== "overworld";
    this.sky.update(paused ? 0 : dt, this.camera.position, this.scene, under);
    if (under) { this.sky.hemi.intensity = 0.55; this.sky.hemi.color.setHex(0x6a6070); }
    if (!paused) this.terrain.update(this.time);
    // fire flicker
    for (const o of [...this.world.animated, ...this.dungeon.animated]) {
      if (o instanceof THREE.Sprite) { const k = 0.85 + Math.sin(this.time * 13 + o.id) * 0.1 + Math.random() * 0.08; o.scale.y = (o.userData.sy ??= o.scale.y) * k; }
    }
    this.lightTick -= dt;
    if (this.lightTick <= 0) {
      this.lightTick = 0.25;
      const src = under ? this.dungeon.torches : this.world.fires;
      const near = src.map((v) => ({ v, d: v.distanceToSquared(p.pos) })).filter((x) => x.d < 45 * 45).sort((a, b) => a.d - b.d);
      this.lights.forEach((l, i) => { const n = near[i]; if (n) { l.position.copy(n.v); l.userData.on = true; } else l.userData.on = false; });
    }
    const night = under ? 1 : 1 - this.sky.daylight * 0.7;
    for (const l of this.lights) l.intensity = l.userData.on ? (14 + Math.sin(this.time * 9 + l.id) * 2) * night : 0;
    this.torchLight.position.copy(this.camera.position).add(new THREE.Vector3(0, -0.2, 0));
    this.torchLight.intensity = this.vm.hasTorch ? 16 + Math.sin(this.time * 11) * 1.5 : 0;
    // grass streaming
    this.grassTick -= dt;
    if (this.grassTick <= 0 && !under) {
      this.grassTick = 0.4;
      const r2 = (this.settings.quality === "high" ? 90 : 60) ** 2;
      for (const c of this.world.grassChunks) c.mesh.visible = (c.x - p.pos.x) ** 2 + (c.z - p.pos.z) ** 2 < r2;
    }
    // viewmodel lights follow the world's
    this.vm.hemi.color.copy(this.sky.hemi.color); this.vm.hemi.intensity = under ? 0.35 : this.sky.hemi.intensity * 1.1;
    this.vm.sun.color.copy(this.sky.sunLight.color); this.vm.sun.intensity = under ? 0.25 : this.sky.sunLight.intensity * 0.7;
    if (!paused) this.vm.update(dt, this.vmState, { dx: this.input.mouse.dx, dy: this.input.mouse.dy }, this.camera.aspect);
    this.renderer.clear();
    this.renderer.render(this.scene, this.camera);
    if (this.started && !p.dead) {
      this.renderer.clearDepth();
      this.vm.root.position.add(new THREE.Vector3());
      this.vm.scene.position.set(0, 0, 0);
      // viewmodel uses a camera at the origin with the same projection
      vmCam.fov = this.settings.fov; vmCam.aspect = this.camera.aspect; vmCam.updateProjectionMatrix();
      this.renderer.render(this.vm.scene, vmCam);
    }
  }

  /** Called by UI when the player picks a level-up attribute. */
  levelUp(attr: "health" | "grace" | "stamina") {
    if (this.prog.pendingLevelUps <= 0) return;
    this.prog.pendingLevelUps--;
    this.attrs[attr]++;
    this.recalcPools(false);
    const p = this.player;
    if (attr === "health") p.health = p.healthMax; if (attr === "grace") p.grace = p.graceMax; if (attr === "stamina") p.stamina = p.staminaMax;
    this.flags.delete("_lvlnote");
    this.audio.levelUp();
  }
  takePerk(id: string) { const pk = PERKS.find((p) => p.id === id); if (pk && this.prog.take(pk)) { this.recalcPools(false); this.audio.skillUp(); return true; } return false; }

  respawnFromDeath() {
    this.player.dead = false;
    if (!this.load()) {
      const p = this.player; p.health = p.healthMax;
      const rm = site("redmouth"); this.setLocation("overworld"); p.pos.set(rm.x, this.terrain.heightAt(rm.x, rm.z), rm.z);
    }
  }

  wait(hours: number) {
    if (this.nearHostile()) { this.ui.notify("You cannot wait with enemies nearby.", "warn"); return; }
    this.ui.closeAll();
    this.ui.fade(() => { this.sky.advance(hours * this.sky.dayLength / 24); this.respawnCheck(); this.player.stamina = this.player.staminaMax; this.ui.notify(`You wait ${hours} hour${hours > 1 ? "s" : ""}.`); });
  }

  /** Quest marker target for the compass + map. */
  questTarget(): { pos: THREE.Vector3; label: string } | null {
    const order = ["wolf", ...QUESTS.filter((q) => q.id !== "wolf").map((q) => q.id)];
    const focusQ = this.flags.has("track_coin") ? "coin" : this.flags.has("track_seam") ? "seam" : this.flags.has("track_lambs") ? "lambs" : null;
    for (const qid of focusQ ? [focusQ, ...order] : order) {
      const st = this.stage(qid);
      if (!st || this.done(qid)) continue;
      const m = quest(qid).stages[st]?.marker;
      if (!m) continue;
      const pos = this.markerPos(m);
      if (pos) return { pos, label: quest(qid).name };
    }
    return null;
  }
  markerPos(m: string): THREE.Vector3 | null {
    const [kind, id] = m.includes(":") ? m.split(":") as [string, string] : ["place", m];
    let v: THREE.Vector3 | null = null;
    if (kind === "npc") v = this.npcActors.get(id)?.pos.clone() ?? null;
    else if (kind === "boss") v = this.actors.find((a) => a.id === id)?.pos.clone() ?? null;
    else if (kind === "relic") v = this.interactables.find((i) => i.id === `relic_${id}`)?.pos.clone() ?? null;
    else v = this.interactables.find((i) => i.id === id)?.pos.clone() ?? null;
    if (!v) return null;
    // A target underground shows at the barrow door while you're outside, and vice versa.
    const targetUnder = v.x > 2000;
    if (targetUnder && this.location === "overworld") return this.interactables.find((i) => i.id === "barrow_door")!.pos.clone();
    if (!targetUnder && this.location === "barrows") return this.interactables.find((i) => i.id === "barrow_exit")!.pos.clone();
    return v;
  }
}

const vmCam = new THREE.PerspectiveCamera(72, 1, 0.01, 10);

function segPointDist(a: THREE.Vector3, b: THREE.Vector3, p: THREE.Vector3) {
  const ab = b.clone().sub(a), ap = p.clone().sub(a);
  const t = clamp(ap.dot(ab) / (ab.lengthSq() || 1), 0, 1);
  return a.clone().addScaledVector(ab, t).distanceTo(p);
}
export { EYE };
export type { EquipSlot };
