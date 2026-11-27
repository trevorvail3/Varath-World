/**
 * Everything that walks and is not you: Varath's canon monsters given bodies
 * and minds, and the folk of Redmouth.
 *
 * Canon stats are kept as the source and compressed into real-time numbers:
 * canon HP and max-hit span a 100-level OSRS ladder; a first-person fight wants
 * a bandit to fall in four to six blows. `realtimeStats` is the one place that
 * conversion lives.
 */
import * as THREE from "three";
import { MONSTERS, type MonsterDef } from "../canon.ts";
import * as M from "../render/models.ts";
import { angleDiff, clamp, mulberry32 } from "../util.ts";

export type Archetype = "rat" | "wolf" | "boar" | "bear" | "deer" | "bat" | "human" | "archer" | "caster" | "wraith" | "skeleton" | "king" | "troll" | "villager";

export function archetypeOf(id: string): Archetype {
  if (/rat/.test(id)) return "rat";
  if (/wolf|hound/.test(id)) return "wolf";
  if (/boar/.test(id)) return "boar";
  if (/bear|greyback/.test(id)) return "bear";
  if (/deer/.test(id)) return "deer";
  if (/bat/.test(id)) return "bat";
  if (/archer|poacher/.test(id)) return "archer";
  if (/acolyte|magus|devotee|hexling|prophet/.test(id)) return "caster";
  if (/wraith|wight|shade/.test(id)) return "wraith";
  if (/sentinel/.test(id)) return "skeleton";
  if (/barrow_king/.test(id)) return "king";
  if (/troll|orc/.test(id)) return "troll";
  return "human";
}

export interface RTStats { hp: number; dmg: number; def: number; reach: number; speed: number; interval: number; xp: number; level: number }
export function realtimeStats(m: MonsterDef, arch: Archetype, playerLevel: number, boss: boolean): RTStats {
  const scale = 1 + (playerLevel - 1) * 0.04;
  // Canon HP runs to the thousands for world bosses; past 300 it is compressed
  // hard, so the Greyback is a long fight and not an impossible one.
  const hp = (12 + Math.min(m.hp, 300) * 0.45 + Math.max(0, m.hp - 300) * 0.05) * (boss ? 1.5 : 1) * scale;
  const dmg = (4 + Math.sqrt(m.maxHit) * 3) * (1 + (playerLevel - 1) * 0.03);
  const reach = arch === "troll" || arch === "king" || arch === "bear" ? 2.6 : arch === "rat" ? 1.4 : arch === "bat" ? 1.6 : 2.1;
  const speed = { rat: 5.2, wolf: 7.4, boar: 6.4, bear: 5.6, deer: 8, bat: 6.5, human: 5.4, archer: 5.2, caster: 4.8, wraith: 4.6, skeleton: 4.6, king: 4.4, troll: 4.8, villager: 3 }[arch];
  return { hp, dmg, def: m.def, reach, speed, interval: clamp(m.speed / 1000, 1.6, 4) * 0.62, xp: m.xp, level: m.level };
}

const SKIN = [0xe0b090, 0xc8946a, 0xa06a48, 0xf0c8a8];
const CLOTH = [0x6a5a40, 0x5a4a3a, 0x4a5a3a, 0x6a3a2a, 0x3a4a5a, 0x7a6a50];

export function buildRig(arch: Archetype, seed: number, look?: Partial<M.HumanLook>): M.Rig {
  const r = mulberry32(seed);
  const pick = <T>(a: T[]) => a[Math.floor(r() * a.length)]!;
  switch (arch) {
    case "rat": return M.quadruped({ color: 0x5a4a3a, belly: 0x7a6a5a, len: 0.9, height: 0.28, head: "rat", eyes: 0xff3020 });
    case "wolf": return M.quadruped({ color: seed % 3 ? 0x6a6660 : 0x8a8478, belly: 0xa8a49a, len: 1.4, height: 0.55, head: "wolf", eyes: 0xffd040 });
    case "boar": return M.quadruped({ color: 0x4a3a30, len: 1.4, height: 0.5, head: "boar", tusks: true });
    case "bear": return M.quadruped({ color: 0x4a3426, len: 2.2, height: 0.8, head: "bear" });
    case "deer": return M.quadruped({ color: 0x8a5a38, belly: 0xc8b090, len: 1.5, height: 0.8, head: "wolf" });
    case "bat": {
      const rig = M.quadruped({ color: 0x3a3030, len: 0.5, height: 0.2, head: "rat", eyes: 0xff4030 });
      rig.legL.visible = rig.legR.visible = rig.armL.visible = rig.armR.visible = false;
      for (const s of [-1, 1]) {
        const w = new THREE.Group(); w.position.set(s * 0.15, 0.2, 0);
        const m = new THREE.Mesh(M.boxGeo(0.9, 0.03, 0.4), M.mat(0x2a2424)); m.position.x = s * 0.45; w.add(m);
        rig.body.add(w);
        if (s < 0) rig.armL = w; else rig.armR = w;
      }
      return rig;
    }
    case "wraith": {
      const rig = M.humanoid({ skin: 0x9ab0c0, shirt: 0x6a7a8a, pants: 0x5a6a7a, hood: 0x4a5a6a, eyes: 0x80e0ff, robe: 0x5a6a7a });
      rig.root.traverse((o) => { if (o instanceof THREE.Mesh) { o.material = (o.material as THREE.MeshLambertMaterial).clone(); const mm = o.material as THREE.MeshLambertMaterial; mm.transparent = true; mm.opacity = 0.6; mm.emissive = new THREE.Color(0x203040); } });
      return rig;
    }
    case "skeleton": return M.humanoid({ skin: 0xd8d0bc, shirt: 0, pants: 0, bone: true, helmet: 0x5a5a5e, armor: 0x5a5a5e, eyes: 0x60c0ff, scale: 1.05 });
    case "king": return M.humanoid({ skin: 0xd8d0bc, shirt: 0, pants: 0, bone: true, armor: 0x3a3440, cape: 0x4a2a5a, crown: true, eyes: 0x90e0ff, scale: 1.35, bulk: 1.2 });
    case "troll": return M.humanoid({ skin: 0x7a8a6a, shirt: 0x5a4a3a, pants: 0x4a3a2a, scale: 1.7, bulk: 1.5, eyes: 0xffc040 });
    case "caster": return M.humanoid({ skin: pick(SKIN), shirt: 0x5a2a2a, pants: 0x3a2020, hood: 0x6a2a24, robe: 0x5a2420, ...look });
    case "archer": return M.humanoid({ skin: pick(SKIN), shirt: 0x4a5a3a, pants: 0x3a3a2a, hood: 0x3a4a2a, ...look });
    case "human": return M.humanoid({ skin: pick(SKIN), shirt: pick(CLOTH), pants: pick(CLOTH), hair: 0x3a2a1a, armor: r() < 0.5 ? 0x6a5a48 : undefined, helmet: r() < 0.3 ? 0x5a5a5e : undefined, ...look });
    case "villager": return M.humanoid({ skin: pick(SKIN), shirt: pick(CLOTH), pants: pick(CLOTH), hair: pick([0x3a2a1a, 0x6a4a2a, 0x8a8a8a, 0x2a1a10]), ...look });
  }
}

export type AIState = "idle" | "wander" | "alert" | "chase" | "attack" | "recover" | "stagger" | "flee" | "return" | "dead" | "downed";

export interface ActorWorld {
  player: THREE.Vector3;
  playerSneaking: boolean;
  playerNoise: number;
  stealthBonus: number;
  daylight: number;
  ground(x: number, z: number): number;
  resolve(p: { x: number; z: number }, r: number, y: number): void;
  los(from: THREE.Vector3, to: THREE.Vector3): boolean;
  attackPlayer(a: Actor, dmg: number, style: string): void;
  shoot(a: Actor, kind: "arrow" | "ember", target: THREE.Vector3): void;
  sound(kind: "growl" | "swing", a: Actor): void;
  onAlert(a: Actor): void;
}

let ACTOR_ID = 0;

export interface ActorOpts {
  id?: string; name?: string; monster?: string; arch?: Archetype; pos: THREE.Vector3; hostile: boolean;
  boss?: boolean; carries?: string; playerLevel: number; look?: Partial<M.HumanLook>; weapon?: { kind: "sword" | "dagger" | "claymore" | "hammer" | "spear" | "bow" | "staff"; tier: number };
  npc?: string; essential?: boolean; leash?: number; seed?: number; passive?: boolean;
}

export class Actor {
  readonly uid = ++ACTOR_ID;
  id: string; name: string; arch: Archetype; mon: MonsterDef | null;
  rig: M.Rig; pos: THREE.Vector3; home: THREE.Vector3; yaw = 0;
  hp: number; maxHp: number; stats: RTStats;
  state: AIState = "idle"; stateT = 0;
  hostile: boolean; boss: boolean; essential: boolean; passive: boolean;
  carries?: string; npc?: string;
  awareness = 0; lastSeen = new THREE.Vector3();
  attackCD = 1; animT = 0; moveSpeed = 0;
  wanderTarget = new THREE.Vector3();
  dead = false; deathT = 0; looted = false; loot = new Map<string, number>();
  leash: number;
  /** Seconds left on a Marrow Grip curse (armour softened) and a bleed. */
  cursed = 0; bleed = 0; bleedDps = 0;
  hitFlash = 0; strafeDir = 1; strafeT = 0;
  respawnAt = 0;
  readonly radius: number;
  private weaponObj?: THREE.Object3D;
  talkTarget: THREE.Vector3 | null = null;

  constructor(o: ActorOpts) {
    this.mon = o.monster ? MONSTERS[o.monster] ?? null : null;
    this.arch = o.arch ?? (o.monster ? archetypeOf(o.monster) : "villager");
    this.id = o.id ?? `${o.monster ?? "npc"}_${this.uid}`;
    this.name = o.name ?? this.mon?.name ?? "Stranger";
    this.pos = o.pos.clone(); this.home = o.pos.clone();
    this.hostile = o.hostile; this.boss = !!o.boss; this.essential = !!o.essential; this.passive = !!o.passive || this.arch === "deer";
    if (o.carries) this.carries = o.carries;
    if (o.npc) this.npc = o.npc;
    this.leash = o.leash ?? (this.boss ? 30 : 55);
    const mon = this.mon ?? MONSTERS.ironvale_guard ?? Object.values(MONSTERS)[0]!;
    this.stats = realtimeStats(mon, this.arch, o.playerLevel, this.boss);
    if (!this.mon) this.stats.hp = 120;
    this.hp = this.maxHp = this.stats.hp;
    this.rig = buildRig(this.arch, o.seed ?? this.uid * 7919, o.look);
    this.radius = this.arch === "troll" || this.arch === "king" ? 0.7 : this.arch === "bear" ? 0.8 : this.arch === "rat" || this.arch === "bat" ? 0.3 : 0.4;
    const wk = o.weapon ?? this.defaultWeapon();
    if (wk && this.rig.kind === "human") {
      this.weaponObj = M.weaponMesh(wk.kind, wk.tier, this.boss ? "rare" : "common");
      if (wk.kind === "bow") { this.weaponObj.rotation.set(0, Math.PI / 2, 0); this.rig.foreL.add(this.weaponObj); this.weaponObj.position.set(0, -0.3, 0); }
      else { this.weaponObj.rotation.x = Math.PI / 2; this.rig.hand.add(this.weaponObj); }
    }
    if (this.boss && this.rig.kind === "human") {
      const sh = M.shieldMesh(6); sh.position.set(0, -0.25, 0.1); sh.rotation.y = Math.PI / 2; this.rig.foreL.add(sh);
    }
    this.rig.root.rotation.order = "YXZ";
    this.rig.root.position.copy(this.pos);
    this.wanderTarget.copy(this.pos);
  }

  private defaultWeapon(): ActorOpts["weapon"] | undefined {
    switch (this.arch) {
      case "human": return { kind: (this.uid % 3 === 0 ? "hammer" : this.uid % 3 === 1 ? "sword" : "dagger"), tier: this.mon && this.mon.level > 20 ? 3 : 1 };
      case "archer": return { kind: "bow", tier: 1 };
      case "caster": return { kind: "staff", tier: 1 };
      case "skeleton": return { kind: "sword", tier: 4 };
      case "king": return { kind: "claymore", tier: 6 };
      case "troll": return { kind: "hammer", tier: 1 };
      default: return undefined;
    }
  }

  get ranged(): "arrow" | "ember" | null { return this.arch === "archer" ? "arrow" : this.arch === "caster" ? "ember" : null; }
  get headPos() { return new THREE.Vector3(this.pos.x, this.pos.y + this.rig.height * 0.85, this.pos.z); }
  get chestPos() { return new THREE.Vector3(this.pos.x, this.pos.y + this.rig.height * 0.6, this.pos.z); }
  get flying() { return this.arch === "bat" || this.arch === "wraith"; }

  setState(s: AIState) { this.state = s; this.stateT = 0; }

  /** Returns true if this hit killed it. */
  takeDamage(dmg: number, stagger: boolean, from?: THREE.Vector3): boolean {
    if (this.dead) return false;
    this.hp -= dmg;
    this.hitFlash = 0.15;
    if (from) { this.lastSeen.copy(from); }
    if (!this.hostile && !this.essential) this.hostile = true;
    if (this.hostile && this.state !== "chase" && this.state !== "attack" && !this.passive) this.setState("chase");
    this.awareness = 1;
    if (this.hp <= 0) {
      if (this.essential) { this.hp = 1; this.setState("downed"); return false; }
      this.dead = true; this.setState("dead"); return true;
    }
    if (this.passive || (this.arch !== "human" && this.arch !== "king" && this.hp < this.maxHp * 0.2 && this.arch !== "skeleton" && this.arch !== "wraith" && this.arch !== "troll")) {
      this.setState("flee");
    } else if (stagger && !this.boss) this.setState("stagger");
    else if (stagger && this.boss && Math.random() < 0.3) this.setState("stagger");
    return false;
  }

  update(dt: number, w: ActorWorld) {
    this.animT += dt;
    this.stateT += dt;
    if (this.hitFlash > 0) this.hitFlash -= dt;
    if (this.cursed > 0) this.cursed -= dt;
    if (this.bleed > 0 && !this.dead) { this.bleed -= dt; this.hp -= this.bleedDps * dt; if (this.hp <= 0) { this.hp = 0; } }
    if (this.dead) { this.animateDeath(dt); return; }

    const toP = new THREE.Vector3().subVectors(w.player, this.pos);
    const distP = Math.hypot(toP.x, toP.z);
    const yawToP = Math.atan2(toP.x, toP.z);
    let desiredSpeed = 0;
    let faceYaw: number | null = null;

    // --- perception --------------------------------------------------------
    if (this.hostile && this.state !== "chase" && this.state !== "attack" && this.state !== "recover" && this.state !== "flee" && this.state !== "stagger") {
      const sight = (this.arch === "wraith" || this.arch === "skeleton" || this.arch === "king" ? 18 : 30) * (0.55 + w.daylight * 0.45);
      const fov = Math.abs(angleDiff(this.yaw, yawToP)) < 1.1;
      let vis = 0;
      if (distP < sight && (fov || distP < 4) && w.los(this.headPos, w.player)) {
        vis = (1 - distP / sight) * (w.playerSneaking ? 0.35 * (1 - w.stealthBonus) : 1.4);
      }
      if (distP < 6 + w.playerNoise * 14) vis += w.playerNoise * 0.8;
      this.awareness = clamp(this.awareness + (vis > 0 ? vis * dt * 2.2 : -dt * 0.15), 0, 1);
      if (this.awareness >= 1) { this.lastSeen.copy(w.player); this.setState("chase"); w.onAlert(this); w.sound("growl", this); }
      else if (this.awareness > 0.45 && this.state !== "alert") { this.setState("alert"); this.lastSeen.copy(w.player); }
    }

    // --- behaviour --------------------------------------------------------
    switch (this.state) {
      case "idle":
        if (this.stateT > 3 + (this.uid % 5)) {
          const a = Math.random() * Math.PI * 2, d = 3 + Math.random() * 9;
          this.wanderTarget.set(this.home.x + Math.cos(a) * d, 0, this.home.z + Math.sin(a) * d);
          this.setState("wander");
        }
        if (this.talkTarget) faceYaw = Math.atan2(this.talkTarget.x - this.pos.x, this.talkTarget.z - this.pos.z);
        break;
      case "wander": {
        const d = Math.hypot(this.wanderTarget.x - this.pos.x, this.wanderTarget.z - this.pos.z);
        desiredSpeed = this.stats.speed * 0.3;
        faceYaw = Math.atan2(this.wanderTarget.x - this.pos.x, this.wanderTarget.z - this.pos.z);
        if (d < 0.8 || this.stateT > 12) this.setState("idle");
        break;
      }
      case "alert":
        faceYaw = Math.atan2(this.lastSeen.x - this.pos.x, this.lastSeen.z - this.pos.z);
        desiredSpeed = this.stats.speed * 0.25;
        if (this.stateT > 6 && this.awareness < 0.4) this.setState("idle");
        break;
      case "chase": {
        if (distP > this.leash + 25 || this.pos.distanceTo(this.home) > this.leash + 20) { this.setState("return"); break; }
        faceYaw = yawToP;
        const r = this.ranged;
        if (r) {
          // Hold range, strafe, loose when ready.
          const ideal = r === "arrow" ? 16 : 13;
          if (distP > ideal + 4) desiredSpeed = this.stats.speed;
          else if (distP < ideal - 6) desiredSpeed = -this.stats.speed * 0.7;
          this.strafeT -= dt;
          if (this.strafeT < 0) { this.strafeT = 1.5 + Math.random() * 2; this.strafeDir = Math.random() < 0.5 ? -1 : 1; }
          this.attackCD -= dt;
          if (this.attackCD <= 0 && distP < 34 && w.los(this.headPos, w.player)) { this.setState("attack"); }
          else if (distP < 3.5) { /* too close: fight with what's in hand */ this.attackCD = Math.min(this.attackCD, 0.3); }
        } else {
          desiredSpeed = distP > this.stats.reach * 0.85 ? this.stats.speed : 0;
          this.attackCD -= dt;
          if (distP <= this.stats.reach + 0.3 && this.attackCD <= 0) this.setState("attack");
        }
        break;
      }
      case "attack": {
        faceYaw = yawToP;
        const windup = this.boss ? 0.65 : this.arch === "rat" || this.arch === "bat" ? 0.3 : 0.45;
        if (this.stateT >= windup && this.stateT - dt < windup) {
          const r = this.ranged;
          if (r && distP > 3.5) w.shoot(this, r, w.player);
          else {
            w.sound("swing", this);
            if (distP <= this.stats.reach + 0.7 && Math.abs(angleDiff(this.yaw, yawToP)) < 1.0) {
              const heavy = this.boss && Math.random() < 0.35;
              w.attackPlayer(this, this.stats.dmg * (0.8 + Math.random() * 0.4) * (heavy ? 1.8 : 1), this.mon?.attackStyle ?? "slash");
            }
          }
        }
        if (this.stateT >= windup + 0.25) {
          this.attackCD = this.stats.interval * (0.8 + Math.random() * 0.5);
          this.setState("recover");
        }
        break;
      }
      case "recover":
        faceYaw = yawToP;
        if (!this.ranged && distP < 1.4) desiredSpeed = -2; // give room
        if (this.stateT > 0.5) this.setState("chase");
        break;
      case "stagger":
        desiredSpeed = -1.5;
        if (this.stateT > 0.6) this.setState(this.hostile ? "chase" : "idle");
        break;
      case "flee": {
        faceYaw = yawToP + Math.PI;
        desiredSpeed = this.stats.speed * 1.05;
        if (this.stateT > 6 || distP > 45) this.setState(this.passive ? "idle" : "return");
        break;
      }
      case "return": {
        const d = Math.hypot(this.home.x - this.pos.x, this.home.z - this.pos.z);
        faceYaw = Math.atan2(this.home.x - this.pos.x, this.home.z - this.pos.z);
        desiredSpeed = this.stats.speed * 0.8;
        this.hp = Math.min(this.maxHp, this.hp + this.maxHp * 0.2 * dt);
        if (d < 2) { this.awareness = 0; this.setState("idle"); }
        break;
      }
      case "downed":
        if (this.stateT > 8) { this.hp = this.maxHp * 0.5; this.hostile = false; this.setState("idle"); }
        break;
    }

    // --- movement ---------------------------------------------------------
    if (faceYaw !== null) this.yaw += angleDiff(this.yaw, faceYaw) * Math.min(1, dt * (this.state === "attack" ? 5 : 8));
    let mx = Math.sin(this.yaw) * desiredSpeed, mz = Math.cos(this.yaw) * desiredSpeed;
    if (this.state === "chase" && this.ranged) {
      mx += Math.cos(this.yaw) * this.strafeDir * 2.2; mz += -Math.sin(this.yaw) * this.strafeDir * 2.2;
    }
    if (this.state === "downed" || this.state === "attack") { mx = mz = 0; }
    this.moveSpeed += (Math.hypot(mx, mz) - this.moveSpeed) * Math.min(1, dt * 6);
    const p = { x: this.pos.x + mx * dt, z: this.pos.z + mz * dt };
    w.resolve(p, this.radius, this.pos.y);
    this.pos.x = p.x; this.pos.z = p.z;
    const gy = w.ground(this.pos.x, this.pos.z);
    const hover = this.arch === "bat" ? 1.6 + Math.sin(this.animT * 3) * 0.3 : this.arch === "wraith" ? 0.25 + Math.sin(this.animT * 1.5) * 0.1 : 0;
    this.pos.y = Math.max(gy, -1.2) + hover;
    this.animate(dt);
  }

  private animate(dt: number) {
    const r = this.rig;
    r.root.position.copy(this.pos);
    r.root.rotation.y = this.yaw;
    const sp = this.moveSpeed;
    const cyc = this.animT * (4 + sp * 1.4);
    const sw = Math.min(1, sp / 3) * 0.7;
    if (r.kind === "human") {
      r.legL.rotation.x = Math.sin(cyc) * sw; r.legR.rotation.x = -Math.sin(cyc) * sw;
      r.armL.rotation.x = -Math.sin(cyc) * sw * 0.8;
      r.body.position.y = 0.95 + Math.abs(Math.sin(cyc)) * sw * 0.06;
      let armR = Math.sin(cyc) * sw * 0.8, foreR = -0.3, bodyLean = 0;
      if (this.state === "attack") {
        const wind = this.boss ? 0.65 : 0.45;
        const t = this.stateT / wind;
        if (this.ranged === "arrow") { armR = -1.5; r.armL.rotation.x = -1.5; foreR = 0; }
        else if (this.ranged === "ember") { armR = -1.2 - Math.min(t, 1) * 0.6; foreR = -0.2; }
        else if (t < 1) { armR = -2.6 * t; foreR = -1 * t; bodyLean = -0.15 * t; }
        else { const k = Math.min(1, (this.stateT - wind) / 0.15); armR = -2.6 + 3.4 * k; foreR = -1 + 1 * k; bodyLean = 0.25 * k; }
      } else if (this.state === "chase" && this.ranged === "arrow") { armR = -0.5; }
      else if (this.state === "stagger") { bodyLean = -0.35; armR = 0.6; }
      else if (this.state === "downed") { bodyLean = 1.2; }
      r.armR.rotation.x = armR; r.foreR.rotation.x = foreR; r.body.rotation.x = bodyLean;
      r.head.rotation.y = this.talkTarget && this.state === "idle" ? 0 : Math.sin(this.animT * 0.4) * 0.3 * (this.state === "idle" ? 1 : 0);
    } else {
      if (this.arch === "bat") {
        r.armL.rotation.z = Math.sin(this.animT * 22) * 0.8; r.armR.rotation.z = -Math.sin(this.animT * 22) * 0.8;
      } else {
        r.armL.rotation.x = Math.sin(cyc) * sw; r.armR.rotation.x = -Math.sin(cyc) * sw;
        r.legL.rotation.x = -Math.sin(cyc) * sw; r.legR.rotation.x = Math.sin(cyc) * sw;
      }
      let headX = 0;
      if (this.state === "attack") { const t = this.stateT / 0.45; headX = t < 1 ? -0.4 * t : 0.5; r.body.position.z = t < 1 ? -0.1 * t : 0.3; }
      else r.body.position.z = 0;
      r.head.rotation.x = headX;
    }
    if (this.hitFlash > 0) r.root.position.x += Math.sin(this.animT * 80) * 0.03;
    void dt;
  }

  private animateDeath(dt: number) {
    this.deathT += dt;
    const r = this.rig;
    const k = Math.min(1, this.deathT / 0.6);
    if (r.kind === "human") { r.root.rotation.x = -k * Math.PI / 2 * 0.96; r.root.position.y = this.pos.y + k * 0.2; }
    else { r.root.rotation.z = k * Math.PI / 2; r.root.position.y = this.pos.y + (this.arch === "bat" ? -Math.min(this.pos.y - 0.3, k * 1.6) : k * 0.2); }
    if (this.arch === "wraith" && this.deathT > 0.6) r.root.visible = false;
  }
}
