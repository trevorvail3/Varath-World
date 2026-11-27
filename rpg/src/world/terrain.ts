/**
 * The ground: one heightfield mesh, vertex-coloured by biome and multiplied by
 * a tiling detail texture. Height queries read the same grid the mesh is built
 * from (exact triangle interpolation), so feet never float or sink.
 */
import * as THREE from "three";
import { HALF, WORLD_SIZE, terrainHeight, biomeAt, noiseA, noiseB, riverX, riverHalfWidth, WATER_Y } from "./layout.ts";
import { Tex } from "../render/textures.ts";
import { clamp, lerp, smoothstep } from "../util.ts";

export const SEG = 256;
const STEP = WORLD_SIZE / SEG;

export class Terrain {
  readonly heights = new Float32Array((SEG + 1) * (SEG + 1));
  mesh!: THREE.Mesh;
  water!: THREE.Mesh;

  constructor() {
    for (let j = 0; j <= SEG; j++)
      for (let i = 0; i <= SEG; i++)
        this.heights[j * (SEG + 1) + i] = terrainHeight(-HALF + i * STEP, -HALF + j * STEP);
  }

  private h(i: number, j: number) {
    i = clamp(i, 0, SEG); j = clamp(j, 0, SEG);
    return this.heights[j * (SEG + 1) + i]!;
  }

  /** Ground height at any point, matching the rendered triangles. */
  heightAt(x: number, z: number): number {
    const fx = (x + HALF) / STEP, fz = (z + HALF) / STEP;
    const i = Math.floor(fx), j = Math.floor(fz);
    const u = fx - i, v = fz - j;
    // PlaneGeometry splits each quad a-b-d / b-c-d (top-left, bottom-left, ...);
    // we build our own index so the diagonal is known: (i,j)-(i,j+1)-(i+1,j) and (i,j+1)-(i+1,j+1)-(i+1,j)
    const h00 = this.h(i, j), h10 = this.h(i + 1, j), h01 = this.h(i, j + 1), h11 = this.h(i + 1, j + 1);
    if (u + v <= 1) return h00 + (h10 - h00) * u + (h01 - h00) * v;
    return h11 + (h01 - h11) * (1 - u) + (h10 - h11) * (1 - v);
  }

  normalAt(x: number, z: number): THREE.Vector3 {
    const e = 1.5;
    const n = new THREE.Vector3(this.heightAt(x - e, z) - this.heightAt(x + e, z), 2 * e, this.heightAt(x, z - e) - this.heightAt(x, z + e));
    return n.normalize();
  }

  slopeAt(x: number, z: number) { return 1 - this.normalAt(x, z).y; }

  build(scene: THREE.Scene, shadows: boolean) {
    const n = SEG + 1;
    const pos = new Float32Array(n * n * 3);
    const col = new Float32Array(n * n * 3);
    const uv = new Float32Array(n * n * 2);
    const c = new THREE.Color();
    const grassA = new THREE.Color(0x6f8a3c), grassB = new THREE.Color(0x8c9446), dry = new THREE.Color(0xa59a5c);
    const forest = new THREE.Color(0x4a5a2a), rock = new THREE.Color(0x857d70), ash = new THREE.Color(0x5e5852);
    const ashWarm = new THREE.Color(0x6e4a3a), dirt = new THREE.Color(0x8a7150), sand = new THREE.Color(0xa89a74), mud = new THREE.Color(0x5a4c3a);
    for (let j = 0; j < n; j++)
      for (let i = 0; i < n; i++) {
        const k = j * n + i;
        const x = -HALF + i * STEP, z = -HALF + j * STEP;
        const y = this.heights[k]!;
        pos[k * 3] = x; pos[k * 3 + 1] = y; pos[k * 3 + 2] = z;
        uv[k * 2] = x / 7; uv[k * 2 + 1] = z / 7;
        const b = biomeAt(x, z);
        const v = noiseA.fbm(x / 60, z / 60, 2) * 0.5 + 0.5;
        c.copy(grassA).lerp(grassB, v);
        c.lerp(dry, smoothstep(0.55, 0.9, noiseB.fbm(x / 140 + 3, z / 140, 2) * 0.5 + 0.5) * 0.7);
        c.lerp(forest, b.forest * 0.85);
        // rock on steep ground and high knuckles
        const slope = 1 - this.normalLocal(i, j);
        c.lerp(rock, clamp(smoothstep(0.18, 0.42, slope) + smoothstep(34, 52, y) * 0.6, 0, 1));
        c.lerp(ash, b.ash * 0.9);
        if (b.ash > 0.5) c.lerp(ashWarm, smoothstep(0.4, 1, noiseB.noise(x / 18, z / 18)) * 0.5 * b.ash);
        c.lerp(sand, b.river * 0.8);
        if (y < 0.5) c.lerp(mud, 0.7);
        c.lerp(dirt, b.road * 0.9);
        const shade = 0.92 + noiseB.noise(x / 9, z / 9) * 0.08;
        col[k * 3] = c.r * shade; col[k * 3 + 1] = c.g * shade; col[k * 3 + 2] = c.b * shade;
      }
    const idx = new Uint32Array(SEG * SEG * 6);
    let p = 0;
    for (let j = 0; j < SEG; j++)
      for (let i = 0; i < SEG; i++) {
        const a = j * n + i, b = a + 1, d = a + n, e = d + 1;
        // (i,j) (i,j+1) (i+1,j) ; (i,j+1) (i+1,j+1) (i+1,j)
        idx[p++] = a; idx[p++] = d; idx[p++] = b;
        idx[p++] = d; idx[p++] = e; idx[p++] = b;
      }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    geo.setAttribute("color", new THREE.BufferAttribute(col, 3));
    geo.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
    geo.setIndex(new THREE.BufferAttribute(idx, 1));
    geo.computeVertexNormals();
    const mat = new THREE.MeshLambertMaterial({ vertexColors: true, map: Tex.ground() });
    this.mesh = new THREE.Mesh(geo, mat);
    this.mesh.receiveShadow = shadows;
    this.mesh.name = "terrain";
    scene.add(this.mesh);

    // The Redrun: a ribbon that follows the river's line, faintly red.
    const segs = 200, wpos: number[] = [], wuv: number[] = [], widx: number[] = [];
    for (let s = 0; s <= segs; s++) {
      const z = -HALF + (s / segs) * WORLD_SIZE;
      const cx = riverX(z), hw = riverHalfWidth(z) + 6;
      wpos.push(cx - hw, WATER_Y, z, cx + hw, WATER_Y, z);
      wuv.push(0, z / 12, (hw * 2) / 12, z / 12);
      if (s < segs) { const q = s * 2; widx.push(q, q + 2, q + 1, q + 1, q + 2, q + 3); }
    }
    const wg = new THREE.BufferGeometry();
    wg.setAttribute("position", new THREE.Float32BufferAttribute(wpos, 3));
    wg.setAttribute("uv", new THREE.Float32BufferAttribute(wuv, 2));
    wg.setIndex(widx);
    wg.computeVertexNormals();
    const wt = Tex.water().clone(); wt.needsUpdate = true;
    const wm = new THREE.MeshLambertMaterial({ color: 0x6a4a44, map: wt, transparent: true, opacity: 0.82, emissive: 0x1a0c0a, depthWrite: false });
    this.water = new THREE.Mesh(wg, wm);
    this.water.renderOrder = 2;
    scene.add(this.water);
  }

  private normalLocal(i: number, j: number) {
    const dx = this.h(i - 1, j) - this.h(i + 1, j), dz = this.h(i, j - 1) - this.h(i, j + 1);
    const l = Math.hypot(dx, 2 * STEP, dz);
    return (2 * STEP) / l;
  }

  update(t: number) {
    const m = this.water.material as THREE.MeshLambertMaterial;
    if (m.map) { m.map.offset.y = -t * 0.06; m.map.offset.x = Math.sin(t * 0.3) * 0.02; }
  }
}

export const isWater = (x: number, z: number) => Math.abs(x - riverX(z)) < riverHalfWidth(z) + 1;
export { lerp };
