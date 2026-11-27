/**
 * The body you walk around in: position, look, movement physics and the three
 * pools (Health, Grace, Stamina). Combat lives in combat.ts; this file only
 * moves you and keeps you out of walls.
 */
import * as THREE from "three";
import { clamp } from "../util.ts";

export const EYE = 1.62;
export const EYE_SNEAK = 1.1;
export const RADIUS = 0.35;

export class Player {
  pos = new THREE.Vector3(0, 10, 0);
  vel = new THREE.Vector3();
  yaw = 0;
  pitch = 0;
  onGround = true;
  sneaking = false;
  sprinting = false;
  swimming = false;
  eye = EYE;
  // pools
  health = 100; healthMax = 100;
  grace = 80; graceMax = 80;
  stamina = 100; staminaMax = 100;
  /** Seconds since you last took or dealt damage — gates regeneration. */
  combatT = 99;
  staminaDelay = 0;
  stepT = 0;
  distanceRun = 0;
  ward = 0; wardT = 0; // Aegis
  buffs = new Map<string, number>(); // id -> seconds left
  dead = false;

  forward(out = new THREE.Vector3()) {
    return out.set(-Math.sin(this.yaw) * Math.cos(this.pitch), Math.sin(this.pitch), -Math.cos(this.yaw) * Math.cos(this.pitch));
  }
  get eyePos() { return new THREE.Vector3(this.pos.x, this.pos.y + this.eye, this.pos.z); }

  spendStamina(n: number): boolean {
    if (this.stamina <= 0) return false;
    this.stamina = Math.max(0, this.stamina - n);
    this.staminaDelay = 1.1;
    return true;
  }
}

export interface MoveInput { fwd: number; side: number; jump: boolean; sprint: boolean; sneak: boolean }
export interface MoveWorld {
  ground(x: number, z: number): number;
  water(x: number, z: number): boolean;
  resolve(p: { x: number; z: number }, r: number, y: number, h: number): void;
  platform(x: number, z: number, y: number): number | null;
}

export function movePlayer(p: Player, dt: number, inp: MoveInput, w: MoveWorld, mods: { speed: number; sprintCost: number; encumbered: boolean }) {
  p.sneaking = inp.sneak && !p.swimming;
  const wantSprint = inp.sprint && inp.fwd > 0 && !p.sneaking && p.stamina > 1 && !mods.encumbered;
  p.sprinting = wantSprint;
  let speed = 4.2 * mods.speed;
  if (p.sneaking) speed *= 0.5;
  if (p.sprinting) speed *= 1.75;
  if (p.swimming) speed *= 0.55;
  if (mods.encumbered) speed *= 0.45;
  const len = Math.hypot(inp.fwd, inp.side) || 1;
  const fx = -Math.sin(p.yaw), fz = -Math.cos(p.yaw);
  const rx = Math.cos(p.yaw), rz = -Math.sin(p.yaw);
  const tx = (fx * inp.fwd + rx * inp.side) / len * speed;
  const tz = (fz * inp.fwd + rz * inp.side) / len * speed;
  const accel = p.onGround || p.swimming ? 14 : 2.5;
  p.vel.x += (tx - p.vel.x) * Math.min(1, accel * dt);
  p.vel.z += (tz - p.vel.z) * Math.min(1, accel * dt);
  if (p.sprinting && (Math.abs(inp.fwd) + Math.abs(inp.side)) > 0) p.spendStamina(mods.sprintCost * dt);

  // Gravity & jumping.
  if (p.swimming) {
    p.vel.y += (0 - p.vel.y) * Math.min(1, dt * 4);
  } else {
    p.vel.y -= 22 * dt;
    if (inp.jump && p.onGround && p.stamina > 5) { p.vel.y = 7.2; p.onGround = false; p.spendStamina(8); }
  }

  const next = { x: p.pos.x + p.vel.x * dt, z: p.pos.z + p.vel.z * dt };
  w.resolve(next, RADIUS, p.pos.y + 0.35, 1.5);
  // Step limit: don't walk up cliffs faster than you could climb them.
  const gNow = w.ground(p.pos.x, p.pos.z), gNext = w.ground(next.x, next.z);
  const rise = gNext - gNow;
  const stepDist = Math.hypot(next.x - p.pos.x, next.z - p.pos.z);
  if (p.onGround && stepDist > 1e-4 && rise / stepDist > 1.6 && rise > 0.3) {
    // too steep: slide back along the slope
    next.x = p.pos.x; next.z = p.pos.z;
  }
  p.pos.x = next.x; p.pos.z = next.z;
  p.pos.y += p.vel.y * dt;

  let ground = w.ground(p.pos.x, p.pos.z);
  const plat = w.platform(p.pos.x, p.pos.z, p.pos.y);
  if (plat !== null && plat > ground) ground = plat;
  const inWater = w.water(p.pos.x, p.pos.z) && ground < -0.9;
  if (inWater) {
    p.swimming = true;
    const surface = -1.25;
    if (p.pos.y < surface) { p.pos.y += (surface - p.pos.y) * Math.min(1, dt * 5); }
    if (p.pos.y < ground) p.pos.y = ground;
    p.onGround = false;
  } else {
    p.swimming = false;
    if (p.pos.y <= ground) {
      p.pos.y = ground; p.vel.y = 0; p.onGround = true;
    } else if (p.onGround && p.pos.y - ground < 0.45 && p.vel.y <= 0) {
      p.pos.y = ground; p.vel.y = 0; // stick to slopes going down
    } else p.onGround = false;
  }
  const targetEye = p.sneaking ? EYE_SNEAK : EYE;
  p.eye += (targetEye - p.eye) * Math.min(1, dt * 10);
  const moved = Math.hypot(p.vel.x, p.vel.z) * dt;
  p.distanceRun += moved;
  return moved;
}

export function regen(p: Player, dt: number, mods: { healthRate: number; graceRate: number; staminaRate: number }) {
  p.combatT += dt;
  const out = p.combatT > 6;
  p.health = clamp(p.health + p.healthMax * (out ? 0.012 : 0.002) * mods.healthRate * dt, 0, p.healthMax);
  p.grace = clamp(p.grace + p.graceMax * 0.025 * mods.graceRate * dt, 0, p.graceMax);
  if (p.staminaDelay > 0) p.staminaDelay -= dt;
  else if (!p.sprinting) p.stamina = clamp(p.stamina + p.staminaMax * 0.16 * mods.staminaRate * dt, 0, p.staminaMax);
  if (p.wardT > 0) { p.wardT -= dt; if (p.wardT <= 0) p.ward = 0; }
  for (const [k, v] of p.buffs) { if (v - dt <= 0) p.buffs.delete(k); else p.buffs.set(k, v - dt); }
}
