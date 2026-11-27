/**
 * The world's solid things, in 2D (XZ) with a height band each — enough for a
 * first-person game where nobody climbs: trees and posts are circles, walls are
 * oriented boxes. A spatial hash keeps every query to a handful of shapes.
 *
 * Ground height comes from one function the scene registers: the terrain
 * outdoors, or the dungeon's floor tiles underground.
 */

export interface Circle { kind: "c"; x: number; z: number; r: number; y0: number; y1: number }
export interface Box { kind: "b"; x: number; z: number; hx: number; hz: number; rot: number; y0: number; y1: number; cos: number; sin: number }
export type Shape = Circle | Box;

const CELL = 8;

export class Collision {
  private cells = new Map<number, Shape[]>();
  private key(cx: number, cz: number) { return (cx + 2048) * 4096 + (cz + 2048); }

  private insert(s: Shape, minX: number, minZ: number, maxX: number, maxZ: number) {
    for (let cx = Math.floor(minX / CELL); cx <= Math.floor(maxX / CELL); cx++)
      for (let cz = Math.floor(minZ / CELL); cz <= Math.floor(maxZ / CELL); cz++) {
        const k = this.key(cx, cz);
        let a = this.cells.get(k);
        if (!a) { a = []; this.cells.set(k, a); }
        a.push(s);
      }
  }
  addCircle(x: number, z: number, r: number, y0 = -1e4, y1 = 1e4) {
    const s: Circle = { kind: "c", x, z, r, y0, y1 };
    this.insert(s, x - r, z - r, x + r, z + r);
    return s;
  }
  /** A box centred on (x,z) with half-extents hx (local x) / hz (local z), turned by rot. */
  addBox(x: number, z: number, hx: number, hz: number, rot = 0, y0 = -1e4, y1 = 1e4) {
    const s: Box = { kind: "b", x, z, hx, hz, rot, y0, y1, cos: Math.cos(rot), sin: Math.sin(rot) };
    const e = Math.hypot(hx, hz);
    this.insert(s, x - e, z - e, x + e, z + e);
    return s;
  }
  remove(s: Shape) {
    for (const a of this.cells.values()) {
      const i = a.indexOf(s);
      if (i >= 0) a.splice(i, 1);
    }
  }

  near(x: number, z: number, r: number): Shape[] {
    const out: Shape[] = [];
    const seen = new Set<Shape>();
    for (let cx = Math.floor((x - r) / CELL); cx <= Math.floor((x + r) / CELL); cx++)
      for (let cz = Math.floor((z - r) / CELL); cz <= Math.floor((z + r) / CELL); cz++) {
        const a = this.cells.get(this.key(cx, cz));
        if (!a) continue;
        for (const s of a) if (!seen.has(s)) { seen.add(s); out.push(s); }
      }
    return out;
  }

  /**
   * Push a cylinder (feet at y, height h) out of everything it overlaps.
   * Mutates and returns p. Two passes settles corners.
   */
  resolve(p: { x: number; z: number }, radius: number, y: number, h: number): boolean {
    let hit = false;
    for (let pass = 0; pass < 2; pass++) {
      for (const s of this.near(p.x, p.z, radius + 2)) {
        if (y + h < s.y0 || y > s.y1) continue;
        if (s.kind === "c") {
          const dx = p.x - s.x, dz = p.z - s.z;
          const d = Math.hypot(dx, dz), min = s.r + radius;
          if (d < min && d > 1e-6) { p.x = s.x + (dx / d) * min; p.z = s.z + (dz / d) * min; hit = true; }
        } else {
          // into box space
          const dx = p.x - s.x, dz = p.z - s.z;
          const lx = dx * s.cos + dz * s.sin, lz = -dx * s.sin + dz * s.cos;
          const cx = Math.max(-s.hx, Math.min(s.hx, lx)), cz = Math.max(-s.hz, Math.min(s.hz, lz));
          let ox = lx - cx, oz = lz - cz;
          const d = Math.hypot(ox, oz);
          let nlx = lx, nlz = lz;
          if (d > 1e-6) {
            if (d >= radius) continue;
            ox /= d; oz /= d;
            nlx = cx + ox * radius; nlz = cz + oz * radius;
          } else {
            // centre is inside: push out along the shallowest axis
            const px = s.hx - Math.abs(lx), pz = s.hz - Math.abs(lz);
            if (px < pz) nlx = Math.sign(lx || 1) * (s.hx + radius);
            else nlz = Math.sign(lz || 1) * (s.hz + radius);
          }
          p.x = s.x + nlx * s.cos - nlz * s.sin;
          p.z = s.z + nlx * s.sin + nlz * s.cos;
          hit = true;
        }
      }
    }
    return hit;
  }

  /** Does the segment a→b at height y pass through a solid? (line of sight, arrows) */
  segmentBlocked(ax: number, az: number, bx: number, bz: number, y: number): number {
    const len = Math.hypot(bx - ax, bz - az);
    const steps = Math.max(1, Math.ceil(len / 1.5));
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      const x = ax + (bx - ax) * t, z = az + (bz - az) * t;
      for (const s of this.near(x, z, 1)) {
        if (y < s.y0 || y > s.y1) continue;
        if (s.kind === "c") { if (Math.hypot(x - s.x, z - s.z) < s.r) return t; }
        else {
          const dx = x - s.x, dz = z - s.z;
          const lx = dx * s.cos + dz * s.sin, lz = -dx * s.sin + dz * s.cos;
          if (Math.abs(lx) < s.hx && Math.abs(lz) < s.hz) return t;
        }
      }
    }
    return -1;
  }
}
