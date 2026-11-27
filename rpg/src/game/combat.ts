/**
 * Real-time combat for the player: light and power attacks, blocking and
 * bashing, the bow's draw, and Orun's rites. Plus the projectiles everyone
 * shares and the little bursts of blood, bone-dust and sparks that sell a hit.
 *
 * Damage keeps canon's shape — a weapon's canon `dmg`, the target's canon
 * `def`, attack styles and weaknesses (slash/stab/crush) — on a real-time scale.
 */
import * as THREE from "three";
import type { Item, SpellDef } from "../canon.ts";
import { Tex } from "../render/textures.ts";
import * as M from "../render/models.ts";
import type { Actor } from "./actors.ts";
import { angleDiff } from "../util.ts";

export interface Projectile {
  kind: "arrow" | "spark" | "ember" | "wrath" | "enemy_arrow" | "enemy_ember";
  pos: THREE.Vector3; vel: THREE.Vector3; gravity: number; life: number;
  dmg: number; fromPlayer: boolean; owner?: Actor; obj: THREE.Object3D; travelled: number;
  stagger: boolean; splash: number;
}

interface Particle { s: THREE.Sprite; vel: THREE.Vector3; life: number; max: number; grow: number }

export class Effects {
  private pool: Particle[] = [];
  constructor(private scene: THREE.Scene) {}
  burst(at: THREE.Vector3, color: number, n: number, speed = 3, size = 0.25, life = 0.5, additive = false) {
    for (let i = 0; i < n; i++) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: Tex.glow(), color, transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending }));
      s.position.copy(at); s.scale.setScalar(size * (0.6 + Math.random() * 0.8));
      this.scene.add(s);
      const v = new THREE.Vector3(Math.random() - 0.5, Math.random() * 0.8, Math.random() - 0.5).normalize().multiplyScalar(speed * (0.4 + Math.random()));
      this.pool.push({ s, vel: v, life, max: life, grow: additive ? 1.5 : 0.3 });
    }
  }
  update(dt: number) {
    for (let i = this.pool.length - 1; i >= 0; i--) {
      const p = this.pool[i]!;
      p.life -= dt;
      if (p.life <= 0) { this.scene.remove(p.s); p.s.material.dispose(); this.pool.splice(i, 1); continue; }
      p.vel.y -= 6 * dt;
      p.s.position.addScaledVector(p.vel, dt);
      (p.s.material as THREE.SpriteMaterial).opacity = p.life / p.max;
      p.s.scale.multiplyScalar(1 + p.grow * dt);
    }
  }
}

const COLORS: Record<Projectile["kind"], number> = { arrow: 0, spark: 0xfff0a0, ember: 0xff7030, wrath: 0xffe8a0, enemy_arrow: 0, enemy_ember: 0xff5020 };

export function makeProjectileObj(kind: Projectile["kind"]): THREE.Object3D {
  if (kind === "arrow" || kind === "enemy_arrow") {
    const g = new THREE.Group();
    const shaft = new THREE.Mesh(M.boxGeo(0.02, 0.02, 0.75), M.mat(0x8a6a40)); g.add(shaft);
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.025, 0.08, 4), M.mat(0x777777)); tip.rotation.x = Math.PI / 2; tip.position.z = 0.4; g.add(tip);
    const fl = new THREE.Mesh(M.boxGeo(0.06, 0.005, 0.12), M.mat(0xe0e0e0)); fl.position.z = -0.33; g.add(fl);
    return g;
  }
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: Tex.glow(), color: COLORS[kind], transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  s.scale.setScalar(kind === "wrath" ? 1.6 : kind === "ember" || kind === "enemy_ember" ? 0.9 : 0.6);
  return s;
}

/** The weakness multiplier canon uses: a monster weak to a style takes more from it. */
export function styleMultiplier(weapon: Item | undefined, target: Actor): number {
  const style = !weapon ? "crush" : weapon.kind === "dagger" || weapon.kind === "spear" ? "stab" : weapon.kind === "hammer" ? "crush" : weapon.kind === "bow" ? "ranged" : weapon.kind === "staff" ? "magic" : "slash";
  return target.mon?.weakness?.includes(style) ? 1.25 : 1;
}

export function armourFactor(def: number, cursed: boolean, pierce = 0) {
  const d = def * (cursed ? 0.5 : 1) * (1 - pierce);
  return 45 / (45 + d);
}

/** Is the attacker in front of the defender (for blocks)? */
export function facing(defYaw: number, defPos: THREE.Vector3, atk: THREE.Vector3) {
  const a = Math.atan2(atk.x - defPos.x, atk.z - defPos.z);
  return Math.abs(angleDiff(defYaw, a)) < 1.25;
}

export type CastResult = { ok: boolean; reason?: string };
export const SPELL_COLOR: Record<string, number> = { spark: 0xfff0a0, mend: 0x90ff90, emberbolt: 0xff7030, wayfare: 0xa0c0ff, aegis: 0x80c0ff, marrow_grip: 0xc0a0ff, oruns_wrath: 0xffe8a0 };
export type { SpellDef };
