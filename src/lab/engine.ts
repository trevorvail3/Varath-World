/**
 * Lab engine: draws the SAME scene with any StyleDef. Integer scaling, nearest-neighbour, cached atlases, y-sorted sprites,
 * tap-to-move (BFS), a small deterministic combat demo, day/dusk/night banded lighting. Not the production renderer; it exists so
 * styles are compared on identical state.
 */
import { SCENES, type NpcInst, type EnemyInst, type SceneData } from "./scene.ts";
import { PROP_SHAPES, BUILDING_SHAPES, PROP_FALLBACK, BUILDING_FALLBACK, TERRAIN_FALLBACK, ICON_FALLBACK, DECAL_PROPS, ANIMATED_PROPS, type Anim, type CharSpec, type Dir, type StyleDef, type Tod, type TerrainKindX, type TerrainCtx, type PropKindX, type BuildingKindX, type PropCtx, type AnyIcon, type IconId, type LitSprite } from "./types.ts";
import { flipH, hash, mk, type Canvas, type Sprite } from "./kit.ts";

interface FloatText { x: number; y: number; t0: number; text: string; col: string }
interface Spark { x: number; y: number; vx: number; vy: number; t0: number; life: number; col: string }
type Face = "d" | "u" | "l" | "r";
const TILE_MS = 210;

export interface Stats { frameMs: number; drawMs: number; fps: number; atlasSprites: number; atlasMB: number; buildMs: number; tilePx: number; devScale: number; colours: number }

export class LabEngine {
  scene!: SceneData; sceneId = "varath";
  style!: StyleDef; tod: Tod = "day"; zoom = 1; paused = false; fireflies = true;
  /** Audit hook: tokens "player" | "enemies" | "npcs" | any PropKind are not drawn (lets the visibility audit diff a frame with/without the subject). */
  hide = new Set<string>(); get hidePlayer(): boolean { return this.hide.has("player"); } set hidePlayer(v: boolean) { if (v) this.hide.add("player"); else this.hide.delete("player"); }
  player = { x: 0, y: 0, face: "d" as Face, path: [] as { x: number; y: number }[], moveT: 0, hp: 20, max: 20, anim: "idle" as Anim, animT: 0, hurtT: 0, atkT: 0, target: "" as string, atkCool: 0,
    spec: { sex: "m", skin: 1, hair: 1, hairStyle: 0, outfit: "civil", weapon: "sword", shield: false, role: "player", accent: 0 } as CharSpec };
  enemies: (EnemyInst & { face: Face; dieT: number; hurtT: number; atkT: number; cool: number; home: { x: number; y: number }; fx: number; fy: number })[] = [];
  texts: FloatText[] = []; sparks: Spark[] = []; log: string[] = [];
  onLog: (s: string) => void = () => {}; onNpc: (n: NpcInst) => void = () => {};
  private cache = new Map<string, Map<string, Canvas | Sprite>>();
  private buildMs = new Map<string, number>();
  private last = 0; private frameAvg = 16; private drawAvg = 4;
  /** Perf diagnostics (debug query flags `off=terrain,props,...` and `prof=1`). JS-side command-recording time per pass; raster/GPU time shows up as frame interval, not here. */
  off = new Set<string>(); prof = false; passMs: Record<string, number> = {}; passN = 0;
  /** Persistent offscreen buffers (resized only when the size changes; never allocated per frame). */
  private bufs = new Map<string, { c: HTMLCanvasElement; g: CanvasRenderingContext2D }>();
  private buf(k: string, w: number, h: number): { c: HTMLCanvasElement; g: CanvasRenderingContext2D } {
    let b = this.bufs.get(k); if (!b) { const c = document.createElement("canvas"); const g = c.getContext("2d")!; b = { c, g }; this.bufs.set(k, b); }
    if (b.c.width !== w || b.c.height !== h) { b.c.width = w; b.c.height = h; } b.g.imageSmoothingEnabled = false; return b;
  }
  /** Release offscreen buffers (width=0 frees the backing store immediately instead of waiting for GC). */
  private releaseBufs(): void { for (const b of this.bufs.values()) { b.c.width = 0; b.c.height = 0; } this.bufs.clear(); }
  /** Quality tier: "auto" starts High and drops to Low (no additive glow pass, no ambient motes) when draw time stays over budget; retries High after a dwell. */
  quality: "auto" | "high" | "low" = "auto"; qEff: "high" | "low" = "high"; private qOver = 0; private qUnder = 0; private qSince = 0; private qFails = 0; qSwitches = 0;
  private ivEma = 16.7; private ivSlow = 16.7; private vsync = 16.7;
  /** Uses the real frame interval (rAF cadence), not JS draw time: raster/GPU cost is invisible to JS timers. vsync = fastest sustained cadence seen. */
  private adapt(now: number, dtRaw: number): void {
    if (this.quality !== "auto") { this.qEff = this.quality; return; }
    if (dtRaw > 250) return; this.ivEma += (dtRaw - this.ivEma) * 0.25; this.ivSlow += (dtRaw - this.ivSlow) * 0.04; if (this.ivEma < this.vsync && this.ivEma > 7) this.vsync = this.ivEma;
    const over = this.ivSlow > Math.max(this.vsync * 1.45, this.vsync + 9);
    if (this.qEff === "high") { this.qOver = over ? this.qOver + 1 : 0; if (this.qOver > 45) { this.qEff = "low"; this.qSince = now; this.qOver = 0; this.qSwitches++; if (now - this.qHighSince < 5000) this.qFails++; } }
    else { this.qUnder = this.ivSlow < this.vsync * 1.2 ? this.qUnder + 1 : 0; if (this.qUnder > 180 && now - this.qSince > 8000 * (1 + this.qFails * 4)) { this.qEff = "high"; this.qHighSince = now; this.qUnder = 0; this.qSwitches++; } }
  }
  private qHighSince = -1e9;
  private tp(): number { return this.prof ? performance.now() : 0; }
  private te(k: string, t: number): void { if (this.prof) this.passMs[k] = (this.passMs[k] ?? 0) + performance.now() - t; }
  private cam = { x: 0, y: 0 }; private view = { w: 0, h: 0, dev: 1, scale: 1 };
  private g: CanvasRenderingContext2D;
  t0 = performance.now();

  constructor(readonly canvas: HTMLCanvasElement, style: StyleDef) {
    this.g = canvas.getContext("2d")!; this.setScene(this.sceneId); this.setStyle(style);
    canvas.addEventListener("pointerdown", (e) => this.tap(e));
  }
  setScene(id: string): void { this.ver++; const def = SCENES.find((s) => s.id === id) ?? SCENES[0]!; this.sceneId = def.id; this.scene = def.build(); this.resetEnemies(); this.reset(); }
  resetEnemies(): void { this.enemies = this.scene.enemies.map((e) => ({ ...e, hp: e.max, face: "l" as Face, dieT: 0, hurtT: 0, atkT: 0, cool: 0, home: { x: e.x, y: e.y }, fx: e.x, fy: e.y })); }
  reset(): void { Object.assign(this.player, { x: this.scene.start.x, y: this.scene.start.y, path: [], hp: this.player.max, target: "", anim: "idle", hurtT: 0, atkT: 0 }); this.resetEnemies(); this.texts = []; this.log = []; }
  setStyle(s: StyleDef): void { this.style = s; if (!this.cache.has(s.id)) this.cache.set(s.id, new Map()); }
  /** Drop a style's atlas (measures disposal + regeneration). */
  dispose(id: string = this.style.id): void { this.ver++; this.terrKey = this.maskSig = this.glowSig = ""; this.releaseBufs(); this.cache.delete(id); this.buildMs.delete(id); this.shCache.clear(); if (id === this.style.id) this.cache.set(id, new Map()); }
  private shCache = new Map<string, Canvas>();
  private store(): Map<string, Canvas | Sprite> { return this.cache.get(this.style.id)!; }
  private timed<T>(key: string, f: () => T): T {
    const m = this.store(); const hit = m.get(key); if (hit) return hit as T; const t = performance.now(); const v = f(); m.set(key, v as Canvas | Sprite);
    this.buildMs.set(this.style.id, (this.buildMs.get(this.style.id) ?? 0) + performance.now() - t); return v;
  }

  // ---------- painters via cache ----------
  private nb(x: number, y: number, raw = false): TerrainCtx["nbx"] {
    const T = this.scene.terrain; const W = this.scene.w, H = this.scene.h; const k = (dx: number, dy: number): TerrainKindX => { const t = T[Math.min(H - 1, Math.max(0, y + dy))]![Math.min(W - 1, Math.max(0, x + dx))]!; return raw ? t : TERRAIN_FALLBACK[t] ?? t; };
    return { n: k(0, -1), ne: k(1, -1), e: k(1, 0), se: k(1, 1), s: k(0, 1), sw: k(-1, 1), w: k(-1, 0), nw: k(-1, -1) };
  }
  /** Effective terrain kind for this style (extended kinds fall back for non-R styles). */
  private tk(k: TerrainKindX): TerrainKindX { return this.style.ext ? k : (TERRAIN_FALLBACK[k] ?? k); }
  private terrainTile(x: number, y: number, frame: number): Canvas {
    const kind = this.tk(this.scene.terrain[y]![x]!); const nb = this.nb(x, y, !!this.style.ext); const v = this.style.terrainVariant ? this.style.terrainVariant(kind, x, y) : hash(x, y) % 4;
    const same = Object.values(nb).every((k) => k === kind);
    const key = same ? `t|${kind}|${v}|${kind === "water" ? frame : 0}` : `t|${kind}|${v}|${Object.values(nb).join("")}|${kind === "water" ? frame : 0}`;
    return this.timed(key, () => this.style.terrain(kind, v, { x, y, nb: nb as TerrainCtx["nb"], nbx: nb, frame, scene: this.sceneId }));
  }
  private propSprite(kind: PropKindX, v: number, frame: number, ctx?: PropCtx): Sprite {
    const k: PropKindX = this.style.ext ? kind : (PROP_FALLBACK[kind] ?? kind); const conn = ctx?.conn ?? 0;
    return this.timed(`p|${k}|${v}|${frame}|${conn}`, () => this.style.prop(k, v, frame, ctx ?? { conn: 0, x: 0, y: 0 }));
  }
  private buildingSprite(kind: BuildingKindX): Sprite { const k: BuildingKindX = this.style.ext ? kind : (BUILDING_FALLBACK[kind] ?? kind); return this.timed(`b|${k}`, () => this.style.building(k)) as Sprite; }
  private litSprite(kind: BuildingKindX): LitSprite | null { if (!this.style.buildingLit) return null; const m = this.store(); const key = `bl|${kind}`; if (m.has(key)) return (m.get(key) as unknown as { lit: LitSprite | null }).lit; const lit = this.style.buildingLit(kind); m.set(key, { lit } as unknown as Canvas); return lit; }
  /** Cast shadow silhouette for a tall sprite: sheared by time of day, cached per sprite. */
  private castShadow(key: string, spr: Sprite): Canvas | null {
    if (this.tod === "night") return null; const kx = this.tod === "dusk" ? 1.15 : 0.5, ky = this.tod === "dusk" ? 0.3 : 0.16; const ck = `${this.style.id}|${key}|${this.tod}`; const hit = this.shCache.get(ck); if (hit) return hit;
    const src = spr.c, w = src.width, h = src.height; const sg = src.getContext("2d")!.getImageData(0, 0, w, h).data; const ow = w + Math.ceil(h * kx) + 2, oh = Math.ceil(h * ky) + 4; const m = mk(ow, oh); const id = m.g.createImageData(ow, oh);
    for (let j = 0; j < h; j++) { const hgt = spr.ay - j; if (hgt < 2) continue; for (let i = 0; i < w; i++) { if (sg[(j * w + i) * 4 + 3]! < 128) continue; const dx = i + Math.round(hgt * kx), dy = Math.round(hgt * ky); if (dx < 0 || dx >= ow || dy < 0 || dy >= oh) continue; const o = (dy * ow + dx) * 4; id.data[o] = 22; id.data[o + 1] = 18; id.data[o + 2] = 44; id.data[o + 3] = 255; } }
    m.g.putImageData(id, 0, 0); this.shCache.set(ck, m.c); return m.c;
  }
  private char(spec: CharSpec, anim: Anim, frame: number, dir: Face): Sprite {
    const d: Dir = dir === "r" ? "l" : dir; const key = `c|${spec.sex}${spec.skin}${spec.hair}${spec.hairStyle}${spec.outfit}${spec.weapon}${spec.shield ? 1 : 0}${spec.role}${spec.accent}|${anim}|${frame}|${d}`;
    const s = this.timed(key, () => this.style.character(spec, anim, frame, d)) as Sprite;
    return dir === "r" ? (this.timed(key + "|r", () => ({ c: flipH(s.c), ax: s.c.width - s.ax, ay: s.ay })) as Sprite) : s;
  }
  private crea(kind: "hound" | "golem", anim: Anim, frame: number, dir: Face): Sprite {
    const d: Dir = dir === "r" ? "l" : dir; const key = `k|${kind}|${anim}|${frame}|${d}`; const s = this.timed(key, () => this.style.creature(kind, anim, frame, d)) as Sprite;
    return dir === "r" ? (this.timed(key + "|r", () => ({ c: flipH(s.c), ax: s.c.width - s.ax, ay: s.ay })) as Sprite) : s;
  }
  characterSprite(spec: CharSpec, anim: Anim, frame: number, dir: Face): Sprite { return this.char(spec, anim, frame, dir); }
  creatureSprite(kind: "hound" | "golem", anim: Anim, frame: number, dir: Face): Sprite { return this.crea(kind, anim, frame, dir); }
  iconCanvas(id: AnyIcon): Canvas { const k = this.style.ext ? id : ((ICON_FALLBACK as Record<string, IconId>)[id] ?? id); return this.timed(`i|${k}`, () => this.style.icon(k)); }
  /** Build every sprite the scene can ask for (measures the cost of a full atlas build). */
  warm(): void {
    const s = this.style; const R = this.scene;
    const W = R.w, H = R.h; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { this.terrainTile(x, y, 0); }
    if (s.waterFrames > 1) for (let f = 1; f < s.waterFrames; f++) for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (R.terrain[y]![x] === "water") this.terrainTile(x, y, f);
    for (const p of R.props) for (let f = 0; f < 2; f++) this.propSprite(p.kind, p.v, f, this.pctx(p));
    for (const b of R.buildings) { this.buildingSprite(b.kind); this.litSprite(b.kind); }
    for (const a of ["idle", "walk", "attack", "hurt", "death"] as Anim[]) for (let f = 0; f < s.frames[a]; f++) for (const d of ["d", "u", "l", "r"] as Face[]) { this.char(this.player.spec, a, f, d); for (const n of R.npcs) this.char(n.spec, a, f, d); this.char(R.enemies[0]!.spec!, a, f, d); this.crea("hound", a, f, d); this.crea("golem", a, f, d); }
  }

  /** Neighbour-connection context for fences / walls / gates / bridges. */
  private pctx(p: { kind: PropKindX; x: number; y: number }): PropCtx {
    const k = p.kind; if (!(k === "fence" || k === "gate" || k === "wall_ruin" || k === "fence_post" || k === "bridge")) return { conn: 0, x: p.x, y: p.y };
    const has = (x: number, y: number): boolean => this.scene.props.some((q) => q.x === x && q.y === y && (q.kind === "fence" || q.kind === "gate" || q.kind === "fence_post" || q.kind === k));
    return { conn: (has(p.x, p.y - 1) ? 1 : 0) | (has(p.x + 1, p.y) ? 2 : 0) | (has(p.x, p.y + 1) ? 4 : 0) | (has(p.x - 1, p.y) ? 8 : 0), x: p.x, y: p.y };
  }

  // ---------- input ----------
  private tap(e: PointerEvent): void {
    const r = this.canvas.getBoundingClientRect(); const px = (e.clientX - r.left) / r.width * this.canvas.width, py = (e.clientY - r.top) / r.height * this.canvas.height;
    const wx = (px / this.view.scale + this.cam.x) / this.style.tile, wy = (py / this.view.scale + this.cam.y) / this.style.tile; this.tapTile(wx, wy);
  }
  tapTile(wx: number, wy: number): void {
    const tx = Math.floor(wx), ty = Math.floor(wy);
    for (const n of this.scene.npcs) if (Math.abs(n.x + 0.5 - wx) < 0.9 && Math.abs(n.y + 0.2 - wy) < 1.3) { this.walkNear(n.x, n.y, () => this.onNpc(n)); return; }
    for (const en of this.enemies) if (en.dieT === 0 && Math.abs(en.fx + 0.5 - wx) < 1 && Math.abs(en.fy - wy) < 1.3) { this.player.target = en.id; this.walkNear(en.fx, en.fy); return; }
    this.player.target = ""; this.walkTo(tx, ty);
  }
  private path(sx: number, sy: number, tx: number, ty: number): { x: number; y: number }[] {
    const W = this.scene.w, H = this.scene.h; const B = this.scene.blocked; if (tx < 0 || ty < 0 || tx >= W || ty >= H) return []; const prev = new Map<number, number>(); const q = [sy * W + sx]; prev.set(q[0]!, -1);
    const goal = ty * W + tx; const ok = (x: number, y: number): boolean => x >= 0 && y >= 0 && x < W && y < H && !B[y]![x];
    if (!ok(tx, ty)) return [];
    for (let i = 0; i < q.length; i++) { const c = q[i]!; if (c === goal) break; const cx = c % W, cy = Math.floor(c / W); for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) { const nx = cx + dx, ny = cy + dy; const k = ny * W + nx; if (ok(nx, ny) && !prev.has(k)) { prev.set(k, c); q.push(k); } } }
    if (!prev.has(goal)) return []; const out: { x: number; y: number }[] = []; for (let c = goal; c !== -1 && c !== sy * W + sx; c = prev.get(c)!) out.push({ x: c % W, y: Math.floor(c / W) }); return out.reverse();
  }
  walkTo(tx: number, ty: number, then?: () => void): void { this.player.path = this.path(Math.round(this.player.x), Math.round(this.player.y), tx, ty); this.after = then; }
  private after: (() => void) | undefined;
  walkNear(x: number, y: number, then?: () => void): void {
    let best: { x: number; y: number }[] | null = null;
    for (const [dx, dy] of [[0, 1], [1, 0], [-1, 0], [0, -1], [1, 1], [-1, 1]] as const) { const p = this.path(Math.round(this.player.x), Math.round(this.player.y), Math.round(x) + dx, Math.round(y) + dy); if (p.length || (Math.round(this.player.x) === Math.round(x) + dx && Math.round(this.player.y) === Math.round(y) + dy)) { if (!best || p.length < best.length) best = p; } }
    this.player.path = best ?? []; this.after = then; if (best && best.length === 0 && then) then();
  }
  attackNearest(): void { let b: (typeof this.enemies)[number] | null = null, bd = 99; for (const e of this.enemies) { if (e.dieT) continue; const d = Math.hypot(e.fx - this.player.x, e.fy - this.player.y); if (d < bd) { bd = d; b = e; } } if (b) { this.player.target = b.id; this.walkNear(b.fx, b.fy); } }
  teleport(x: number, y: number): void { this.player.x = x; this.player.y = y; this.player.path = []; }

  // ---------- simulation ----------
  private say(s: string): void { this.log.unshift(s); this.log.length = Math.min(this.log.length, 6); this.onLog(s); }
  private step(dt: number, now: number): void {
    const p = this.player; const S = this.style;
    if (p.hurtT > 0) p.hurtT -= dt; if (p.atkT > 0) p.atkT -= dt; if (p.atkCool > 0) p.atkCool -= dt;
    // movement
    if (p.hp > 0 && p.path.length && p.atkT <= 0) {
      const n = p.path[0]!; const dx = n.x - p.x, dy = n.y - p.y; const d = Math.hypot(dx, dy); const stepLen = dt / TILE_MS;
      p.face = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "r" : "l") : dy > 0 ? "d" : "u";
      if (d <= stepLen) { p.x = n.x; p.y = n.y; p.path.shift(); if (!p.path.length) { const f = this.after; this.after = undefined; f?.(); } } else { p.x += dx / d * stepLen; p.y += dy / d * stepLen; }
      p.anim = "walk";
    } else if (p.atkT > 0) p.anim = "attack"; else if (p.hurtT > 0) p.anim = "hurt"; else p.anim = p.hp <= 0 ? "death" : "idle";
    p.animT += dt;
    // combat: player
    const tgt = this.enemies.find((e) => e.id === p.target && !e.dieT);
    if (tgt && p.hp > 0 && !p.path.length) {
      const d = Math.hypot(tgt.fx - p.x, tgt.fy - p.y); if (d < 1.6 && p.atkCool <= 0) {
        p.face = Math.abs(tgt.fx - p.x) > Math.abs(tgt.fy - p.y) ? (tgt.fx > p.x ? "r" : "l") : tgt.fy > p.y ? "d" : "u"; p.atkT = S.frameMs.attack * S.frames.attack; p.atkCool = 900; p.animT = 0;
        const dmg = 2 + Math.floor(hash(Math.floor(now / 100), 7) % 5); const crit = dmg >= 6; tgt.hp -= dmg; tgt.hurtT = 320; this.text(tgt.fx, tgt.fy - 1.2, String(dmg), crit ? S.fx.crit : S.fx.hit, now); this.burst(tgt.fx + 0.5, tgt.fy - 0.4, S.fx.hit, now);
        this.say(`You hit ${tgt.name} for ${dmg}.`);
        if (tgt.hp <= 0) { tgt.dieT = now; this.say(`${tgt.name} is defeated.`); p.target = ""; }
      } else if (d >= 1.6 && !p.path.length) this.walkNear(tgt.fx, tgt.fy);
    }
    // enemies
    for (const e of this.enemies) {
      if (e.hurtT > 0) e.hurtT -= dt; if (e.atkT > 0) e.atkT -= dt; if (e.cool > 0) e.cool -= dt;
      if (e.dieT) { if (now - e.dieT > 6500) { e.dieT = 0; e.hp = e.max; e.fx = e.home.x; e.fy = e.home.y; } continue; }
      if (p.hp <= 0) continue; const dx = p.x - e.fx, dy = p.y - e.fy, d = Math.hypot(dx, dy);
      if (d < (e.aggro || 5.5) && d > 1.4 && (e.kind !== "golem" || d < 3.5) && e.atkT <= 0) { const sp = (e.kind === "hound" ? 0.0055 : e.kind === "golem" ? 0.0018 : 0.0034) * dt; const nx = e.fx + dx / d * sp, ny = e.fy + dy / d * sp; if (!this.scene.blocked[Math.round(ny)]?.[Math.round(nx)]) { e.fx = nx; e.fy = ny; } e.face = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "r" : "l") : dy > 0 ? "d" : "u"; }
      else if (d <= 1.4 && e.cool <= 0) { e.atkT = S.frameMs.attack * S.frames.attack; e.cool = 1500; const dmg = 1 + (hash(Math.floor(now / 50), 3) % 3); p.hp = Math.max(0, p.hp - dmg); p.hurtT = 320; p.animT = 0; this.text(p.x, p.y - 1.2, String(dmg), "#ff5d5d", now); this.burst(p.x + 0.5, p.y - 0.4, "#ff5d5d", now); this.say(`${e.name} hits you for ${dmg}.`); if (p.hp <= 0) { this.say("You are defeated."); p.animT = 0; setTimeout(() => { p.hp = p.max; p.x = this.scene.start.x; p.y = this.scene.start.y; p.target = ""; p.path = []; }, 2800); } }
    }
    this.texts = this.texts.filter((t) => now - t.t0 < 900); this.sparks = this.sparks.filter((s) => now - s.t0 < s.life);
  }
  private text(x: number, y: number, text: string, col: string, now: number): void { this.texts.push({ x: x + 0.5, y, t0: now, text, col }); }
  private burst(x: number, y: number, col: string, now: number): void { for (let i = 0; i < 6; i++) { const a = (i / 6) * 6.283 + (hash(i, Math.floor(now)) % 100) / 100; this.sparks.push({ x, y, vx: Math.cos(a) * 0.004, vy: Math.sin(a) * 0.004 - 0.002, t0: now, life: 380, col }); } }

  // ---------- drawing ----------
  resize(cssW: number, cssH: number): void {
    const dev = Math.min(3, window.devicePixelRatio || 1); const S = this.style;
    const dscale = Math.max(1, Math.round((S.preferredTilePx * this.zoom * dev) / S.tile));
    this.canvas.width = Math.round(cssW * dev); this.canvas.height = Math.round(cssH * dev); this.canvas.style.width = cssW + "px"; this.canvas.style.height = cssH + "px";
    this.view = { w: this.canvas.width, h: this.canvas.height, dev, scale: dscale }; this.g.imageSmoothingEnabled = false;
  }
  frame(now: number): void {
    const dtRaw = this.last ? now - this.last : 16; this.last = now; this.frameAvg += (dtRaw - this.frameAvg) * 0.05;
    const t0 = performance.now(); const dt = Math.min(64, dtRaw); if (!this.paused) this.step(dt, now);
    this.adapt(now, dtRaw); this.draw(now); this.drawAvg += (performance.now() - t0 - this.drawAvg) * 0.05;
  }
  private draw(now: number): void {
    const S = this.style, SC = this.view.scale, T = S.tile; const lw = Math.ceil(this.view.w / SC), lh = Math.ceil(this.view.h / SC);
    // The whole world incl. lighting is composed at NATIVE pixel-art resolution (1 px = 1 art px) in a persistent offscreen, then integer-upscaled once.
    // Pixel-identical to drawing every sprite at device scale (all positions are integer multiples of the scale) but ~SC^2 fewer pixels for the full-screen lighting blends.
    const lo = this.buf("lo", lw, lh); const g = lo.g, sc = 1; g.imageSmoothingEnabled = false; const post: (() => void)[] = []; const W = this.scene.w, H = this.scene.h; const ext = !!S.ext;
    const vw = this.view.w / SC, vh = this.view.h / SC; const mapW = W * T, mapH = H * T; const p = this.player;
    let cx = p.x * T + T / 2 - vw / 2, cy = p.y * T + T / 2 - vh / 2 - T * 0.5; cx = mapW <= vw ? (mapW - vw) / 2 : Math.max(0, Math.min(mapW - vw, cx)); cy = mapH <= vh ? (mapH - vh) / 2 : Math.max(0, Math.min(mapH - vh, cy));
    this.cam.x = Math.round(cx); this.cam.y = Math.round(cy);
    g.fillStyle = "#000"; g.fillRect(0, 0, lw, lh);
    const D = (c: Canvas, x: number, y: number): void => { g.drawImage(c, Math.round((x - this.cam.x) * sc), Math.round((y - this.cam.y) * sc), c.width * sc, c.height * sc); };
    const wf = Math.floor(now / 450) % Math.max(1, S.waterFrames);
    const x0 = Math.max(0, Math.floor(this.cam.x / T)), y0 = Math.max(0, Math.floor(this.cam.y / T)), x1 = Math.min(W - 1, Math.ceil((this.cam.x + vw) / T)), y1 = Math.min(H - 1, Math.ceil((this.cam.y + vh) / T));
    let _t = this.tp();
    // Static background layer: terrain is only repainted when the camera, water frame, style or scene changes (idle / paused camera = one blit).
    if (!this.off.has("terrain")) {
      const tl = this.buf("terr", lw, lh); const tkey = `${S.id}|${this.sceneId}|${this.ver}|${this.cam.x},${this.cam.y}|${wf}|${lw}x${lh}`;
      if (tkey !== this.terrKey || this.off.has("nocache")) { this.terrKey = tkey; const q = tl.g; q.fillStyle = "#000"; q.fillRect(0, 0, lw, lh); for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const c = this.terrainTile(x, y, wf); q.drawImage(c, x * T - this.cam.x, y * T - this.cam.y); } this.terrRebuilds++; }
      g.drawImage(tl.c, 0, 0);
    }
    this.te("terrain", _t); _t = this.tp();
    // y-sorted drawables
    type Dr = { y: number; draw: () => void };
    const list: Dr[] = []; const lights: { x: number; y: number; r: number; col?: string }[] = []; const lit: { c: Canvas; x: number; y: number; ph: number }[] = [];
    const shadows: { c: Canvas; x: number; y: number }[] = [];
    const FIRE = "#ff9a40", WINDOW = "#ffd27a", LAMP = "#ffe0a0";
    for (const pr of this.scene.props) {
      const sh = PROP_SHAPES[pr.kind]; const px = pr.x * T; if (px > this.cam.x + vw + 3 * T || (pr.x + sh.w) * T < this.cam.x - 3 * T || (pr.y + sh.h) * T < this.cam.y - 4 * T || pr.y * T > this.cam.y + vh + 4 * T) continue;
      if (this.hide.has(pr.kind) || (pr.kind === "ore_node" && this.hide.has((pr.v & 8) ? "ore_node:depleted" : "ore_node:active"))) continue; const decal = DECAL_PROPS.includes(pr.kind);
      const fr = ANIMATED_PROPS.includes(pr.kind) ? (Math.floor(now / 520 + hash(pr.x, pr.y) % 7) % 2) : 0;
      const spr = this.propSprite(pr.kind, pr.v, fr, this.pctx(pr));
      if (sh.light && !(pr.kind === "ore_node" && (pr.v & 8))) lights.push({ x: (pr.x + sh.light.dx) * T, y: (pr.y + sh.light.dy) * T, r: sh.light.r * T, col: pr.kind === "lamp_post" || pr.kind === "hanging_lamp" ? LAMP : FIRE });
      const dx = px + (sh.w * T) / 2 - spr.ax, dy = (pr.y + sh.h) * T - spr.ay;
      if (ext && !this.scene.indoor && (sh.up >= 2 && pr.kind !== "banner" && pr.kind !== "lamp_post" && pr.kind !== "hanging_lamp" || pr.kind === "kiln" || pr.kind === "cairn")) { const sc2 = this.castShadow(`p|${pr.kind}|${pr.v}|0|${this.pctx(pr).conn}`, spr); if (sc2) shadows.push({ c: sc2, x: px + (sh.w * T) / 2 - spr.ax, y: (pr.y + sh.h) * T }); }
      list.push({ y: decal ? -1 : pr.y + sh.h, draw: () => D(spr.c, dx, dy) });
    }
    for (const b of this.scene.buildings) {
      const sh = BUILDING_SHAPES[b.kind]; const spr = this.buildingSprite(b.kind); const by = (b.y + sh.h) * T - spr.ay;
      if (sh.light) lights.push({ x: (b.x + sh.light.dx) * T, y: (b.y + sh.h - sh.light.dy) * T, r: sh.light.r * T, col: FIRE }); lights.push({ x: (b.x + sh.door + 0.5) * T, y: (b.y + sh.h - 0.5) * T, r: 3 * T, col: LAMP });
      const lt = ext ? this.litSprite(b.kind) : null; if (lt) { lit.push({ c: lt.c, x: b.x * T, y: by, ph: hash(b.x, b.y) % 997 }); for (const l of lt.lights) lights.push({ x: b.x * T + l.x, y: by + l.y, r: l.r, col: WINDOW }); }
      if (ext && !this.scene.indoor) { const c2 = this.castShadow(`b|${b.kind}`, spr); if (c2) shadows.push({ c: c2, x: b.x * T, y: (b.y + sh.h) * T - 0 }); }
      list.push({ y: b.y + sh.h, draw: () => D(spr.c, b.x * T, by) });
    }
    const afr = (a: Anim, t: number): number => Math.floor(t / S.frameMs[a]) % S.frames[a];
    if (this.tod !== "day") lights.push({ x: (p.x + 0.5) * T, y: (p.y + 0.4) * T, r: 3.2 * T * 2 });
    if (!this.hide.has("npcs")) for (const n of this.scene.npcs) { const spr = this.char(n.spec, "idle", afr("idle", now + hash(n.x) % 500), n.dir); list.push({ y: n.y + 1, draw: () => { this.shadow(g, n.x, n.y, sc, T); D(spr.c, (n.x + 0.5) * T - spr.ax, (n.y + 1) * T - spr.ay); } }); }
    if (!this.hide.has("enemies")) for (const e of this.enemies) {
      const anim: Anim = e.dieT ? "death" : e.hurtT > 0 ? "hurt" : e.atkT > 0 ? "attack" : (Math.hypot(e.fx - p.x, e.fy - p.y) < (e.aggro || 5.5) ? "walk" : "idle");
      const fr = e.dieT ? Math.min(S.frames.death - 1, Math.floor((now - e.dieT) / S.frameMs.death)) : afr(anim, now + hash(e.home.x) % 300);
      const spr = e.kind === "footpad" ? this.char(e.spec!, anim, fr, e.face) : this.crea(e.kind, anim, fr, e.face);
      const fade = e.dieT ? Math.max(0, 1 - Math.max(0, now - e.dieT - 3500) / 2500) : 1;
      list.push({ y: e.fy + 1, draw: () => { if (!e.dieT) this.shadow(g, e.fx, e.fy, sc, T); g.globalAlpha = fade; D(spr.c, (e.fx + 0.5) * T - spr.ax, (e.fy + 1) * T - spr.ay); g.globalAlpha = 1; if (!e.dieT) post.push(() => this.bar(this.g, e.fx + 0.5, e.fy - (e.kind === "golem" ? 1.5 : 0.6), e.hp / e.max, "#c44", SC, T)); } });
    }
    let ghost: { spr: Canvas; x: number; y: number } | null = null;
    { const fr = p.anim === "death" ? Math.min(S.frames.death - 1, Math.floor(p.animT / S.frameMs.death)) : p.anim === "attack" ? Math.min(S.frames.attack - 1, Math.floor(p.animT / S.frameMs.attack)) : p.anim === "hurt" ? Math.min(S.frames.hurt - 1, Math.floor(p.animT / S.frameMs.hurt)) : afr(p.anim, now);
      const spr = this.char(p.spec, p.anim, fr, p.face); const pdx = Math.round((p.x + 0.5) * T) - spr.ax, pdy = Math.round((p.y + 1) * T) - spr.ay; this.pbox = { x: pdx, y: pdy, w: spr.c.width, h: spr.c.height };
      const noSpr = this.hide.has("player-sprite"); if (!this.hidePlayer) list.push({ y: p.y + 1 + 0.01, draw: () => { if (p.anim !== "death") this.shadow(g, p.x, p.y, sc, T); if (!noSpr) D(spr.c, pdx, pdy); } });
      ghost = this.hidePlayer || noSpr ? null : { spr: spr.c, x: pdx, y: pdy }; }
    this.te("collect", _t); _t = this.tp();
    // cast shadows (ground layer, under every sprite)
    if (!this.off.has("shadows")) for (const sd of shadows) { g.globalAlpha = this.tod === "dusk" ? 0.3 : 0.26; D(sd.c, sd.x, sd.y); } g.globalAlpha = 1; this.te("shadows", _t); _t = this.tp();
    list.sort((a, b) => a.y - b.y); if (!this.off.has("sprites")) for (const d of list) d.draw(); this.te("sprites", _t); _t = this.tp();
    // occlusion ghost: when something taller stands in front of the player, a faint silhouette stays readable (no outline, no glow)
    if (ghost && ext && !this.off.has("ghost")) { const gx = ghost.x, gy = ghost.y, gw = ghost.spr.width, gh = ghost.spr.height; let front = false; for (const pr of this.scene.props) { const sh = PROP_SHAPES[pr.kind]; if (!sh.blocks || sh.up < 1 || pr.y + sh.h <= p.y + 1) continue; const rx = pr.x * T, rw = sh.w * T, top = (pr.y + sh.h - sh.h - sh.up) * T, bot = (pr.y + sh.h) * T; if (gx + gw > rx && gx < rx + rw && gy + gh > top && gy < bot) { front = true; break; } }
      if (!front) for (const b of this.scene.buildings) { const sh = BUILDING_SHAPES[b.kind]; if (b.y + sh.h <= p.y + 1) continue; if (gx + gw > b.x * T && gx < (b.x + sh.w) * T && gy + gh > (b.y - sh.up) * T && gy < (b.y + sh.h) * T) { front = true; break; } }
      if (front) { g.globalAlpha = 0.42; D(ghost.spr, ghost.x, ghost.y); g.globalAlpha = 1; } }
    this.te("ghost", _t); _t = this.tp();
    // sparks + chimney smoke / fire embers (tiny squares)
    if (!this.off.has("sparks")) for (const s of this.sparks) { const a = (now - s.t0); g.fillStyle = s.col; const x = (s.x + s.vx * a) * T, y = (s.y + s.vy * a + 0.000006 * a * a) * T; g.fillRect(Math.round((x - this.cam.x) * sc), Math.round((y - this.cam.y) * sc), sc, sc); }
    if (!this.off.has("sparks")) for (const l of lights) { if (hash(Math.round(l.x), Math.round(l.y)) % 3 === 0) continue; const k = (now / 300 + l.x) % 3; const x = l.x + Math.sin(now / 700 + l.x) * 2, y = l.y - k * 6; g.fillStyle = "rgba(220,200,170,0.55)"; g.fillRect(Math.round((x - this.cam.x) * sc), Math.round((y - this.cam.y) * sc), sc, sc); }
    this.te("sparks", _t); _t = this.tp();
    // lighting
    if (!this.off.has("light")) this.light(g, now, lights, lw, lh); this.te("light", _t); _t = this.tp();
    // lit windows (above the night multiply so panes stay warm; dusk partial)
    if (lit.length && this.tod !== "day" && !this.off.has("windows")) { const k = this.tod === "dusk" ? 0.7 : 1; for (const l of lit) { g.globalAlpha = k * (0.9 + 0.1 * Math.sin(now / 900 + l.ph)); D(l.c, l.x, l.y); } g.globalAlpha = 1; }
    this.te("windows", _t); _t = this.tp();
    if (ext && !this.off.has("motes") && this.qEff !== "low") this.motes(g, now, sc, T); this.te("motes", _t);
    this.passN++;
    this.g.imageSmoothingEnabled = false; this.g.drawImage(lo.c, 0, 0, lw * SC, lh * SC);
    // device-resolution overlays (crisp at device scale, not dimmed by the night grade): enemy/player bars, floating text
    for (const f of post) f();
    { const g = this.g, sc = SC;
    // in-world scene labels (Resource yard): drawn over the lighting so they stay legible
    if (this.scene.labels) { g.textAlign = "center"; g.textBaseline = "middle"; for (const lb of this.scene.labels) { if (!lb.text) continue; const lx = Math.round((lb.x * T - this.cam.x) * sc), ly = Math.round((lb.y * T - this.cam.y) * sc); if (lx < -200 || ly < -20 || lx > this.view.w + 200 || ly > this.view.h + 20) continue; g.font = `bold ${Math.round((lb.big ? 7 : 5) * sc)}px ${S.fx.font}`; g.lineWidth = Math.max(2, Math.round(sc * 0.9)); g.strokeStyle = "#1c1228"; g.strokeText(lb.text, lx, ly); g.fillStyle = lb.big ? "#ffe9a8" : "#fff4d0"; g.fillText(lb.text, lx, ly); } g.textBaseline = "alphabetic"; }
    // floating text
    for (const t of this.texts) { const a = (now - t.t0) / 900; g.globalAlpha = 1 - a * a; const px = Math.round((t.x * T - this.cam.x) * sc), py = Math.round((t.y * T - this.cam.y - a * 14) * sc); g.font = `bold ${Math.max(10, S.fx.px) * Math.max(1, sc / 2)}px ${S.fx.font}`; g.textAlign = "center"; g.lineWidth = Math.max(2, sc); g.strokeStyle = "#000"; g.strokeText(t.text, px, py); g.fillStyle = t.col; g.fillText(t.text, px, py); g.globalAlpha = 1; }
    // player hp bar above head only when hurt
    if (p.hp < p.max) this.bar(g, p.x + 0.5, p.y - 1.0, p.hp / p.max, "#5c5", sc, T);
    }
  }
  /** Sparse ambient life: fireflies on summer nights near water/moss, dust motes in ruins and indoors. Deterministic, ~14 squares. */
  private motes(g: CanvasRenderingContext2D, now: number, sc: number, T: number): void {
    if (!this.fireflies) return; const W = this.scene.w, H = this.scene.h; const night = this.tod === "night" || (this.tod === "dusk" && !this.scene.indoor);
    for (let i = 0; i < 16; i++) {
      const bx = (hash(i, 11) % (W * T)), by = (hash(i, 17) % (H * T)); const wx = bx + Math.sin(now / (1800 + i * 90) + i) * 14, wy = by + Math.cos(now / (2300 + i * 70) + i * 2) * 8;
      if (wx < this.cam.x - 8 || wy < this.cam.y - 8 || wx > this.cam.x + this.view.w / this.view.scale + 8 || wy > this.cam.y + this.view.h / this.view.scale + 8) continue;
      const tx = Math.floor(wx / T), ty = Math.floor(wy / T); const t = this.scene.terrain[ty]?.[tx]; if (!t) continue;
      if (this.scene.indoor) { if (this.tod === "night" || i % 2) continue; g.fillStyle = "rgba(255,232,190,0.35)"; }
      else if (night && (t === "moss" || t === "forest" || t === "grass") && this.nearWater(tx, ty)) { const bl = 0.35 + 0.65 * Math.max(0, Math.sin(now / 420 + i * 3)); g.fillStyle = `rgba(214,255,140,${(0.8 * bl).toFixed(2)})`; }
      else continue;
      g.fillRect(Math.round((wx - this.cam.x) * sc), Math.round((wy - this.cam.y) * sc), sc, sc);
    }
  }
  private nearWater(x: number, y: number): boolean { for (let j = -4; j <= 4; j++) for (let i = -4; i <= 4; i++) if (this.scene.terrain[y + j]?.[x + i] === "water") return true; return false; }
  pbox = { x: 0, y: 0, w: 0, h: 0 };
  /** Screen-space (device px) bounding box of the player sprite, for the visibility audit. */
  playerScreenBox(): { x: number; y: number; w: number; h: number } { const sc = this.view.scale; return { x: Math.round((this.pbox.x - this.cam.x) * sc), y: Math.round((this.pbox.y - this.cam.y) * sc), w: this.pbox.w * sc, h: this.pbox.h * sc }; }
  private shadow(g: CanvasRenderingContext2D, x: number, y: number, sc: number, T: number): void {
    g.fillStyle = "rgba(0,0,0,0.24)"; const cx = Math.round(((x + 0.5) * T - this.cam.x) * sc), cy = Math.round(((y + 0.96) * T - this.cam.y) * sc); const rw = Math.round(T * 0.34 * sc), rows = Math.max(2, Math.round(T * 0.1));
    for (let r = -rows; r <= rows; r++) { const hw = Math.round(rw * Math.sqrt(1 - (r * r) / ((rows + 0.5) * (rows + 0.5)))); g.fillRect(cx - hw, cy + r * sc, hw * 2, sc); }
  }
  private bar(g: CanvasRenderingContext2D, x: number, y: number, f: number, col: string, sc: number, T: number): void { const w = Math.round(T * 0.9 * sc), h = Math.max(2, Math.round(sc * 1.5)); const px = Math.round((x * T - this.cam.x) * sc - w / 2), py = Math.round((y * T - this.cam.y) * sc); g.fillStyle = "#000"; g.fillRect(px - 1, py - 1, w + 2, h + 2); g.fillStyle = "#3a1414"; g.fillRect(px, py, w, h); g.fillStyle = col; g.fillRect(px, py, Math.round(w * Math.max(0, f)), h); }
  /** Ambient grade + banded point lights + warm glow. Native-res buffers; the mask and glow layers are only REBUILT when their exact disc geometry
   *  (integer centres and band radii, incl. the light flicker) changes, otherwise the cached layer is composited (lossless: identical pixels). */
  private maskSig = ""; private glowSig = ""; private terrKey = ""; private ver = 0; terrRebuilds = 0;
  private light(g: CanvasRenderingContext2D, now: number, lights: { x: number; y: number; r: number; col?: string }[], w: number, h: number): void {
    const L = this.style.light; const a = (this.scene.indoor && L.indoor ? L.indoor : L.ambient)[this.tod]; if (a.alpha <= 0) return;
    let _l = this.tp();
    const discOn = (q: CanvasRenderingContext2D, cx: number, cy: number, r: number): void => { const ry = Math.max(1, Math.round(r * 0.8)); for (let dy = -ry; dy <= ry; dy++) { const hw = Math.round(r * Math.sqrt(Math.max(0, 1 - (dy * dy) / (ry * ry)))); q.fillRect(cx - hw, cy + dy, 2 * hw, 1); } };
    const cull = (l: { x: number; y: number; r: number }): boolean => l.x + l.r < this.cam.x || l.y + l.r < this.cam.y || l.x - l.r > this.cam.x + w || l.y - l.r > this.cam.y + h;
    const vis = L.bands > 0 ? lights.filter((l) => !cull(l)) : [];
    // mask layer (ambient colour with banded holes)
    const m = this.buf("mask", w, h); const mr = vis.map((l) => { const fl = 1 + Math.sin(now / 130 + l.x) * 0.05; const rs: number[] = []; for (let i = 0; i < L.bands; i++) rs.push(Math.round((l.r * 0.5 * fl * (L.bands - i)) / L.bands)); return { cx: Math.round(l.x - this.cam.x), cy: Math.round(l.y - this.cam.y), rs }; });
    const msig = `${this.style.id}|${this.sceneId}|${this.tod}|${w}x${h}|${a.color}|` + mr.map((o) => o.cx + "," + o.cy + ":" + o.rs.join(".")).join(";");
    if (msig !== this.maskSig || this.off.has("nocache")) {
      this.maskSig = msig; const lg = m.g; lg.globalCompositeOperation = "source-over"; lg.globalAlpha = 1; lg.clearRect(0, 0, w, h); lg.fillStyle = a.color; lg.fillRect(0, 0, w, h);
      lg.globalCompositeOperation = "destination-out"; lg.globalAlpha = 1 / L.bands + 0.15; for (const o of mr) for (const r of o.rs) discOn(lg, o.cx, o.cy, r); lg.globalAlpha = 1; lg.globalCompositeOperation = "source-over";
    }
    this.te("light.maskBuild", _l); _l = this.tp(); if (!this.off.has("multiply")) { g.save(); g.globalAlpha = a.alpha; g.globalCompositeOperation = "multiply"; g.drawImage(m.c, 0, 0); g.restore(); } this.te("light.multiply", _l); _l = this.tp();
    if (L.bands > 0 && this.tod !== "day" && !this.off.has("glow") && this.qEff !== "low") {
      const gl = this.buf("glow", w, h); const gsig = `${this.style.id}|${w}x${h}|` + vis.map((l) => Math.round(l.x - this.cam.x) + "," + Math.round(l.y - this.cam.y) + "," + l.r + (l.col ?? "")).join(";");
      if (gsig !== this.glowSig || this.off.has("nocache")) {
        this.glowSig = gsig; const q = gl.g; q.clearRect(0, 0, w, h);
        for (const l of vis) { q.fillStyle = l.col ?? L.glow; const cx = Math.round(l.x - this.cam.x), cy = Math.round(l.y - this.cam.y); for (let i = 0; i < L.bands; i++) { const r = Math.round((l.r * 0.5 * (L.bands - i)) / L.bands * 0.7); q.globalAlpha = 0.5 + 0.5 * (i / L.bands); discOn(q, cx, cy, r); } }
      }
      this.te("light.glowBuild", _l); _l = this.tp(); g.save(); g.globalAlpha = this.style.ext ? 0.2 : 0.16; g.globalCompositeOperation = "lighter"; g.drawImage(gl.c, 0, 0); g.restore(); this.te("light.glowDraw", _l);
    }
  }
  stats(): Stats {
    const m = this.store(); let bytes = 0, n = 0; const cols = new Set<string>(); for (const v of m.values()) { const c = (v as Sprite).c ?? (v as Canvas); bytes += c.width * c.height * 4; n++; }
    for (const col of this.style.palette) cols.add(col);
    return { frameMs: this.frameAvg, drawMs: this.drawAvg, fps: 1000 / this.frameAvg, atlasSprites: n, atlasMB: bytes / 1048576, buildMs: this.buildMs.get(this.style.id) ?? 0, tilePx: this.style.tile * this.view.scale / this.view.dev, devScale: this.view.scale, colours: cols.size };
  }
}
