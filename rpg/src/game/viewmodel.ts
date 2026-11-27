/**
 * The first-person hands. Rendered in their own pass over a cleared depth
 * buffer so a blade never clips into a wall. Every pose is procedural: the
 * combat code sets a handful of 0..1 values and this file turns them into arcs.
 */
import * as THREE from "three";
import * as M from "../render/models.ts";
import { Tex } from "../render/textures.ts";
import type { Item } from "../canon.ts";
import { lerp } from "../util.ts";

export interface VMState {
  swing: number;      // 0..1 progress of a light swing, -1 = none
  swingSide: number;  // alternate left/right arcs
  power: number;      // 0..1 wind-up of a power attack
  powerSwing: number; // 0..1 release of a power attack, -1 none
  block: number;      // 0..1
  draw: number;       // 0..1 bow draw
  cast: number;       // 0..1 cast flash
  castCharge: number; // 0..1 hand glow while readying
  moving: number;     // 0..1
  sprint: boolean;
  bash: number;       // -1 none
}

export class Viewmodel {
  readonly scene = new THREE.Scene();
  readonly root = new THREE.Group();
  private right = new THREE.Group();
  private left = new THREE.Group();
  private weapon: THREE.Object3D | null = null;
  private shield: THREE.Object3D | null = null;
  private arrow: THREE.Object3D;
  private glow: THREE.Sprite;
  private kind: Item["kind"] | "fists" = "fists";
  private bobT = 0;
  readonly hemi = new THREE.HemisphereLight(0xffffff, 0x404040, 1);
  readonly sun = new THREE.DirectionalLight(0xffffff, 1);
  private torch: THREE.Object3D | null = null;
  readonly torchLight = new THREE.PointLight(0xffa050, 0, 10, 1.6);

  constructor() {
    this.scene.add(this.root, this.hemi, this.sun);
    this.sun.position.set(0.5, 1, 0.3);
    const skin = M.mat(0xd8a888), sleeve = M.mat(0x5a4a3a);
    const arm = (g: THREE.Group, side: number) => {
      const fore = new THREE.Mesh(M.boxGeo(0.085, 0.085, 0.42), sleeve); fore.position.set(0, 0, 0.2); g.add(fore);
      const hand = new THREE.Mesh(M.boxGeo(0.1, 0.09, 0.11), skin); hand.position.set(0, 0, -0.03); g.add(hand);
      void side;
    };
    arm(this.right, 1); arm(this.left, -1);
    this.root.add(this.right, this.left);
    this.arrow = new THREE.Group();
    const shaft = new THREE.Mesh(M.boxGeo(0.012, 0.012, 0.7), M.mat(0x8a6a40)); shaft.position.z = -0.25; this.arrow.add(shaft);
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.02, 0.06, 4), M.mat(0x777777)); tip.rotation.x = -Math.PI / 2; tip.position.z = -0.62; this.arrow.add(tip);
    this.glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: Tex.glow(), color: 0xffd070, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 }));
    this.glow.scale.setScalar(0.3);
    this.left.add(this.glow); this.glow.position.set(0, 0.05, -0.08);
    this.root.add(this.torchLight);
    this.torchLight.position.set(-0.3, 0.1, -0.4);
  }

  setGear(weapon: Item | undefined, shield: Item | undefined, quality: number, torch: boolean) {
    if (this.weapon) this.right.remove(this.weapon);
    if (this.shield) this.left.remove(this.shield);
    if (this.torch) this.left.remove(this.torch);
    this.weapon = this.shield = this.torch = null;
    this.kind = weapon?.kind ?? "fists";
    if (weapon && weapon.kind) {
      const w = M.weaponMesh(weapon.kind, weapon.tier, quality >= 3 ? "rare" : weapon.rarity);
      if (weapon.kind === "bow") {
        w.rotation.set(0, Math.PI / 2, 0);
        w.position.set(0, 0, -0.04);
        this.left.add(w);
      } else {
        // Held upright and leaning forward, the way a sword rests in a hand.
        w.rotation.x = -0.55;
        w.position.set(0, 0.02, -0.03);
        w.scale.setScalar(weapon.kind === "spear" ? 0.75 : 0.62);
        if (weapon.kind === "spear") w.rotation.x = -Math.PI / 2;
        this.right.add(w);
      }
      this.weapon = w;
    }
    if (shield && !weapon?.twoHand) {
      const s = M.shieldMesh(shield.tier); s.scale.setScalar(0.5); s.position.set(-0.02, 0.1, -0.12); s.rotation.set(0.15, 0.55, 0.1); this.left.add(s); this.shield = s;
    } else if (torch && !weapon?.twoHand && weapon?.kind !== "bow") {
      const t = M.weaponMesh("torch", 0); t.rotation.x = -0.3; t.scale.setScalar(0.8); this.left.add(t); this.torch = t;
    }
    this.torchLight.intensity = this.torch ? 1.5 : 0;
    if (this.kind === "bow") this.right.add(this.arrow); else this.right.remove(this.arrow);
  }

  get hasTorch() { return !!this.torch; }

  update(dt: number, s: VMState, look: { dx: number; dy: number }, aspect: number) {
    this.bobT += dt * (s.sprint ? 13 : 8) * s.moving;
    const bobX = Math.sin(this.bobT) * 0.018 * s.moving * (s.sprint ? 1.8 : 1);
    const bobY = Math.abs(Math.cos(this.bobT)) * 0.016 * s.moving * (s.sprint ? 1.8 : 1);
    const swayX = lerp(0, -look.dx * 0.0006, 1), swayY = look.dy * 0.0006;
    this.root.position.set(bobX + swayX, -bobY + swayY, 0);
    const wide = Math.min(1.25, aspect / 1.6);
    // Rest poses.
    const R = { x: 0.3 * wide, y: -0.34, z: -0.58, rx: 0, ry: 0, rz: 0 };
    const L = { x: -0.34 * wide, y: -0.38, z: -0.6, rx: 0, ry: 0, rz: 0 };
    const twoH = this.kind === "claymore" || this.kind === "spear" || this.kind === "staff";
    if (this.kind === "fists") { R.rx = 0.2; L.rx = 0.2; }
    if (twoH) { R.x = 0.18; R.y = -0.32; R.rz = 0.3; L.x = 0.04; L.y = -0.38; L.z = -0.42; }
    if (this.kind === "staff") { R.x = 0.24; R.rz = 0.1; L.x = -0.3 * wide; L.y = -0.33; L.z = -0.5; }
    if (this.kind === "spear") { R.rx = -1.2; R.y = -0.26; R.x = 0.2; L.rx = -1.2; L.x = 0.05; L.z = -0.62; }
    if (s.sprint) { R.rx += 0.5; R.y -= 0.06; L.rx += 0.5; L.y -= 0.06; }

    if (this.kind === "bow") {
      L.x = -0.05; L.y = -0.18; L.z = -0.55; L.ry = 0.05;
      R.x = 0.02 + 0.0 * s.draw; R.y = -0.16; R.z = -0.55 + s.draw * 0.32; R.rx = 0;
      this.arrow.visible = s.draw > 0.02;
      this.arrow.position.set(-0.06, 0, -0.06 + s.draw * 0.0);
    }

    // Block: weapon or shield across the face.
    if (s.block > 0) {
      if (this.shield) { L.x = lerp(L.x, -0.1, s.block); L.y = lerp(L.y, -0.2, s.block); L.z = lerp(L.z, -0.5, s.block); L.ry = lerp(0, -0.3, s.block); }
      else if (this.kind !== "bow") { R.x = lerp(R.x, 0.05, s.block); R.y = lerp(R.y, -0.15, s.block); R.rz = lerp(R.rz, 1.35, s.block); R.rx = lerp(R.rx, -0.3, s.block); }
    }
    // Power-attack wind-up: draw the weapon back over the shoulder.
    if (s.power > 0) { R.x += 0.08 * s.power; R.y += 0.2 * s.power; R.z += 0.12 * s.power; R.rx += 1.1 * s.power; R.rz -= 0.3 * s.power; if (twoH) { L.y += 0.15 * s.power; L.rx += 1 * s.power; } }
    // Light swing: a diagonal arc across the view.
    const arc = (t: number, side: number, heavy: boolean) => {
      const e = t < 0.35 ? t / 0.35 : 1 - (t - 0.35) / 0.65 * 0.0;
      const k = Math.sin(Math.min(1, t * 1.25) * Math.PI);
      const across = t < 1 ? (t < 0.25 ? -t / 0.25 : -1 + (t - 0.25) / 0.75 * 2) : 1;
      void e;
      if (this.kind === "spear") { R.z -= k * 0.45; L.z -= k * 0.45; return; }
      R.x += side * across * -0.28 * (heavy ? 1.3 : 1);
      R.y += k * 0.12 - across * 0.04;
      R.rx += (heavy ? -1.6 : -1.2) * k + 0.6 * (t < 0.25 ? t / 0.25 : 0);
      R.rz += side * across * 0.9;
      R.z -= k * 0.12;
      if (twoH) { L.x += side * across * -0.22; L.y += k * 0.1; L.rx += -1.0 * k; }
    };
    if (s.swing >= 0) arc(s.swing, s.swingSide, false);
    if (s.powerSwing >= 0) arc(s.powerSwing, s.swingSide, true);
    if (s.bash >= 0) { const k = Math.sin(s.bash * Math.PI); L.z -= k * 0.3; L.x += k * 0.1; }
    // Casting: the left hand thrusts forward and the glow flares.
    const cm = this.glow.material as THREE.SpriteMaterial;
    cm.opacity = Math.max(s.castCharge * 0.7, s.cast);
    this.glow.scale.setScalar(0.25 + s.cast * 0.5 + s.castCharge * 0.1);
    if (s.cast > 0 || s.castCharge > 0) { const k = Math.max(s.cast, s.castCharge * 0.3); L.z -= k * 0.15; L.y += k * 0.1; L.x += k * 0.08; }

    this.right.position.lerp(new THREE.Vector3(R.x, R.y, R.z), Math.min(1, dt * 22));
    this.left.position.lerp(new THREE.Vector3(L.x, L.y, L.z), Math.min(1, dt * 22));
    const qr = new THREE.Quaternion().setFromEuler(new THREE.Euler(R.rx, R.ry, R.rz));
    const ql = new THREE.Quaternion().setFromEuler(new THREE.Euler(L.rx, L.ry, L.rz));
    this.right.quaternion.slerp(qr, Math.min(1, dt * 22));
    this.left.quaternion.slerp(ql, Math.min(1, dt * 22));
    if (this.torch) this.torchLight.intensity = 1.4 + Math.sin(this.bobT * 3 + performance.now() * 0.01) * 0.25;
  }

  setGlowColor(c: number) { (this.glow.material as THREE.SpriteMaterial).color.setHex(c); }
}
