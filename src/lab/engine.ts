/**
 * Lab engine: draws the SAME scene with any StyleDef. Integer scaling, nearest-neighbour, cached atlases, y-sorted sprites,
 * tap-to-move (BFS), a small deterministic combat demo, day/dusk/night banded lighting. Not the production renderer; it exists so
 * styles are compared on identical state.
 */
import { buildScene, PLAYER_START, W, H, type NpcInst, type EnemyInst } from "./scene.ts";
import { PROP_SHAPES, BUILDING_SHAPES, type Anim, type CharSpec, type Dir, type StyleDef, type Tod, type TerrainKind, type TerrainCtx } from "./types.ts";
import { flipH, hash, mk, type Canvas, type Sprite } from "./kit.ts";

interface FloatText { x: number; y: number; t0: number; text: string; col: string }
interface Spark { x: number; y: number; vx: number; vy: number; t0: number; life: number; col: string }
type Face = "d" | "u" | "l" | "r";
const TILE_MS = 210;

export interface Stats { frameMs: number; drawMs: number; fps: number; atlasSprites: number; atlasMB: number; buildMs: number; tilePx: number; devScale: number; colours: number }

export class LabEngine {
  readonly scene = buildScene();
  style!: StyleDef; tod: Tod = "day"; zoom = 1; paused = false;
  player = { x: PLAYER_START.x, y: PLAYER_START.y, face: "d" as Face, path: [] as { x: number; y: number }[], moveT: 0, hp: 20, max: 20, anim: "idle" as Anim, animT: 0, hurtT: 0, atkT: 0, target: "" as string, atkCool: 0,
    spec: { sex: "m", skin: 1, hair: 1, hairStyle: 0, outfit: "civil", weapon: "sword", shield: false, role: "player", accent: 0 } as CharSpec };
  enemies: (EnemyInst & { face: Face; dieT: number; hurtT: number; atkT: number; cool: number; home: { x: number; y: number }; fx: number; fy: number })[] = [];
  texts: FloatText[] = []; sparks: Spark[] = []; log: string[] = [];
  onLog: (s: string) => void = () => {}; onNpc: (n: NpcInst) => void = () => {};
  private cache = new Map<string, Map<string, Canvas | Sprite>>();
  private buildMs = new Map<string, number>();
  private last = 0; private frameAvg = 16; private drawAvg = 4;
  private cam = { x: 0, y: 0 }; private view = { w: 0, h: 0, dev: 1, scale: 1 };
  private g: CanvasRenderingContext2D;
  t0 = performance.now();

  constructor(readonly canvas: HTMLCanvasElement, style: StyleDef) {
    this.g = canvas.getContext("2d")!; this.resetEnemies(); this.setStyle(style);
    canvas.addEventListener("pointerdown", (e) => this.tap(e));
  }
  resetEnemies(): void { this.enemies = this.scene.enemies.map((e) => ({ ...e, hp: e.max, face: "l" as Face, dieT: 0, hurtT: 0, atkT: 0, cool: 0, home: { x: e.x, y: e.y }, fx: e.x, fy: e.y })); }
  reset(): void { Object.assign(this.player, { x: PLAYER_START.x, y: PLAYER_START.y, path: [], hp: this.player.max, target: "", anim: "idle", hurtT: 0, atkT: 0 }); this.resetEnemies(); this.texts = []; this.log = []; }
  setStyle(s: StyleDef): void { this.style = s; if (!this.cache.has(s.id)) this.cache.set(s.id, new Map()); }
  private store(): Map<string, Canvas | Sprite> { return this.cache.get(this.style.id)!; }
  private timed<T>(key: string, f: () => T): T {
    const m = this.store(); const hit = m.get(key); if (hit) return hit as T; const t = performance.now(); const v = f(); m.set(key, v as Canvas | Sprite);
    this.buildMs.set(this.style.id, (this.buildMs.get(this.style.id) ?? 0) + performance.now() - t); return v;
  }

  // ---------- painters via cache ----------
  private nb(x: number, y: number): TerrainCtx["nb"] {
    const T = this.scene.terrain; const k = (dx: number, dy: number): TerrainKind => T[Math.min(H - 1, Math.max(0, y + dy))]![Math.min(W - 1, Math.max(0, x + dx))]!;
    return { n: k(0, -1), ne: k(1, -1), e: k(1, 0), se: k(1, 1), s: k(0, 1), sw: k(-1, 1), w: k(-1, 0), nw: k(-1, -1) };
  }
  private terrainTile(x: number, y: number, frame: number): Canvas {
    const kind = this.scene.terrain[y]![x]!; const nb = this.nb(x, y); const v = hash(x, y) % 4;
    const same = Object.values(nb).every((k) => k === kind);
    const key = same ? `t|${kind}|${v}|${kind === "water" ? frame : 0}` : `t|${kind}|${v}|${Object.values(nb).join("")}|${kind === "water" ? frame : 0}`;
    return this.timed(key, () => this.style.terrain(kind, v, { x, y, nb, frame }));
  }
  private propSprite(kind: Parameters<StyleDef["prop"]>[0], v: number, frame: number): Sprite { return this.timed(`p|${kind}|${v}|${frame}`, () => this.style.prop(kind, v, frame)); }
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
  iconCanvas(id: Parameters<StyleDef["icon"]>[0]): Canvas { return this.timed(`i|${id}`, () => this.style.icon(id)); }
  /** Build every sprite the scene can ask for (measures the cost of a full atlas build). */
  warm(): void {
    const s = this.style; const R = this.scene;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { this.terrainTile(x, y, 0); }
    if (s.waterFrames > 1) for (let f = 1; f < s.waterFrames; f++) for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (R.terrain[y]![x] === "water") this.terrainTile(x, y, f);
    for (const p of R.props) for (let f = 0; f < 2; f++) this.propSprite(p.kind, p.v, f);
    for (const b of R.buildings) this.timed(`b|${b.kind}`, () => s.building(b.kind));
    for (const a of ["idle", "walk", "attack", "hurt", "death"] as Anim[]) for (let f = 0; f < s.frames[a]; f++) for (const d of ["d", "u", "l", "r"] as Face[]) { this.char(this.player.spec, a, f, d); for (const n of R.npcs) this.char(n.spec, a, f, d); this.char(R.enemies[0]!.spec!, a, f, d); this.crea("hound", a, f, d); this.crea("golem", a, f, d); }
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
    const B = this.scene.blocked; if (tx < 0 || ty < 0 || tx >= W || ty >= H) return []; const prev = new Map<number, number>(); const q = [sy * W + sx]; prev.set(q[0]!, -1);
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
      if (d < 5.5 && d > 1.4 && (e.kind !== "golem" || d < 3.5) && e.atkT <= 0) { const sp = (e.kind === "hound" ? 0.0055 : e.kind === "golem" ? 0.0018 : 0.0034) * dt; const nx = e.fx + dx / d * sp, ny = e.fy + dy / d * sp; if (!this.scene.blocked[Math.round(ny)]?.[Math.round(nx)]) { e.fx = nx; e.fy = ny; } e.face = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "r" : "l") : dy > 0 ? "d" : "u"; }
      else if (d <= 1.4 && e.cool <= 0) { e.atkT = S.frameMs.attack * S.frames.attack; e.cool = 1500; const dmg = 1 + (hash(Math.floor(now / 50), 3) % 3); p.hp = Math.max(0, p.hp - dmg); p.hurtT = 320; p.animT = 0; this.text(p.x, p.y - 1.2, String(dmg), "#ff5d5d", now); this.burst(p.x + 0.5, p.y - 0.4, "#ff5d5d", now); this.say(`${e.name} hits you for ${dmg}.`); if (p.hp <= 0) { this.say("You are defeated."); p.animT = 0; setTimeout(() => { p.hp = p.max; p.x = PLAYER_START.x; p.y = PLAYER_START.y; p.target = ""; p.path = []; }, 2800); } }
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
    this.draw(now); this.drawAvg += (performance.now() - t0 - this.drawAvg) * 0.05;
  }
  private draw(now: number): void {
    const g = this.g, S = this.style, sc = this.view.scale, T = S.tile; g.imageSmoothingEnabled = false;
    const vw = this.view.w / sc, vh = this.view.h / sc; const mapW = W * T, mapH = H * T; const p = this.player;
    let cx = p.x * T + T / 2 - vw / 2, cy = p.y * T + T / 2 - vh / 2 - T * 0.5; cx = mapW <= vw ? (mapW - vw) / 2 : Math.max(0, Math.min(mapW - vw, cx)); cy = mapH <= vh ? (mapH - vh) / 2 : Math.max(0, Math.min(mapH - vh, cy));
    this.cam.x = Math.round(cx); this.cam.y = Math.round(cy);
    g.fillStyle = "#000"; g.fillRect(0, 0, this.view.w, this.view.h);
    const D = (c: Canvas, x: number, y: number): void => { g.drawImage(c, Math.round((x - this.cam.x) * sc), Math.round((y - this.cam.y) * sc), c.width * sc, c.height * sc); };
    const wf = Math.floor(now / 450) % Math.max(1, S.waterFrames);
    const x0 = Math.max(0, Math.floor(this.cam.x / T)), y0 = Math.max(0, Math.floor(this.cam.y / T)), x1 = Math.min(W - 1, Math.ceil((this.cam.x + vw) / T)), y1 = Math.min(H - 1, Math.ceil((this.cam.y + vh) / T));
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) D(this.terrainTile(x, y, wf), x * T, y * T);
    // y-sorted drawables
    type Dr = { y: number; draw: () => void };
    const list: Dr[] = []; const lights: { x: number; y: number; r: number }[] = [];
    for (const pr of this.scene.props) {
      const sh = PROP_SHAPES[pr.kind]; const px = pr.x * T; if (px > this.cam.x + vw + 3 * T || (pr.x + sh.w) * T < this.cam.x - 3 * T || (pr.y + sh.h) * T < this.cam.y - 4 * T || pr.y * T > this.cam.y + vh + 4 * T) continue;
      const decal = !sh.blocks && sh.up === 0 && (pr.kind === "tuft" || pr.kind === "flowers" || pr.kind === "pebbles" || pr.kind === "mushrooms" || pr.kind === "bridge");
      const fr = (pr.kind.startsWith("tree") || pr.kind === "bush" || pr.kind === "bush_berry" || pr.kind === "flowers" || pr.kind === "tuft" || pr.kind === "reeds" || pr.kind === "banner" || pr.kind === "torch" || pr.kind === "campfire" || pr.kind === "cookfire" || pr.kind === "forge" || pr.kind === "fishing_spot" || pr.kind === "lamp_post") ? (Math.floor(now / 520 + hash(pr.x, pr.y) % 7) % 2) : 0;
      const spr = this.propSprite(pr.kind, pr.v, fr);
      if (sh.light) lights.push({ x: (pr.x + sh.light.dx) * T, y: (pr.y + sh.light.dy) * T, r: sh.light.r * T });
      list.push({ y: decal ? -1 : pr.y + sh.h, draw: () => D(spr.c, px + (sh.w * T) / 2 - spr.ax, (pr.y + sh.h) * T - spr.ay) });
    }
    for (const b of this.scene.buildings) { const sh = BUILDING_SHAPES[b.kind]; const spr = this.timed(`b|${b.kind}`, () => S.building(b.kind)) as Sprite; if (sh.light) lights.push({ x: (b.x + sh.light.dx) * T, y: (b.y + sh.h - sh.light.dy) * T, r: sh.light.r * T }); lights.push({ x: (b.x + sh.door + 0.5) * T, y: (b.y + sh.h - 0.5) * T, r: 3 * T }); list.push({ y: b.y + sh.h, draw: () => D(spr.c, b.x * T, (b.y + sh.h) * T - spr.ay) }); }
    const afr = (a: Anim, t: number): number => Math.floor(t / S.frameMs[a]) % S.frames[a];
    if (this.tod !== "day") lights.push({ x: (p.x + 0.5) * T, y: (p.y + 0.4) * T, r: 3.2 * T * 2 });
    for (const n of this.scene.npcs) { const spr = this.char(n.spec, "idle", afr("idle", now + hash(n.x) % 500), n.dir); list.push({ y: n.y + 1, draw: () => { this.shadow(g, n.x, n.y, sc, T); D(spr.c, (n.x + 0.5) * T - spr.ax, (n.y + 1) * T - spr.ay); } }); }
    for (const e of this.enemies) {
      const anim: Anim = e.dieT ? "death" : e.hurtT > 0 ? "hurt" : e.atkT > 0 ? "attack" : (Math.hypot(e.fx - p.x, e.fy - p.y) < 5.5 ? "walk" : "idle");
      const fr = e.dieT ? Math.min(S.frames.death - 1, Math.floor((now - e.dieT) / S.frameMs.death)) : afr(anim, now + hash(e.home.x) % 300);
      const spr = e.kind === "footpad" ? this.char(e.spec!, anim, fr, e.face) : this.crea(e.kind, anim, fr, e.face);
      const fade = e.dieT ? Math.max(0, 1 - Math.max(0, now - e.dieT - 3500) / 2500) : 1;
      list.push({ y: e.fy + 1, draw: () => { if (!e.dieT) this.shadow(g, e.fx, e.fy, sc, T); g.globalAlpha = fade; D(spr.c, (e.fx + 0.5) * T - spr.ax, (e.fy + 1) * T - spr.ay); g.globalAlpha = 1; if (!e.dieT) this.bar(g, e.fx + 0.5, e.fy - (e.kind === "golem" ? 1.5 : 0.6), e.hp / e.max, "#c44", sc, T); } });
    }
    { const fr = p.anim === "death" ? Math.min(S.frames.death - 1, Math.floor(p.animT / S.frameMs.death)) : p.anim === "attack" ? Math.min(S.frames.attack - 1, Math.floor(p.animT / S.frameMs.attack)) : p.anim === "hurt" ? Math.min(S.frames.hurt - 1, Math.floor(p.animT / S.frameMs.hurt)) : afr(p.anim, now);
      const spr = this.char(p.spec, p.anim, fr, p.face); list.push({ y: p.y + 1 + 0.01, draw: () => { if (p.anim !== "death") this.shadow(g, p.x, p.y, sc, T); D(spr.c, Math.round((p.x + 0.5) * T) - spr.ax, Math.round((p.y + 1) * T) - spr.ay); } }); }
    list.sort((a, b) => a.y - b.y); for (const d of list) d.draw();
    // sparks + chimney smoke / fire embers (tiny squares)
    for (const s of this.sparks) { const a = (now - s.t0); g.fillStyle = s.col; const x = (s.x + s.vx * a) * T, y = (s.y + s.vy * a + 0.000006 * a * a) * T; g.fillRect(Math.round((x - this.cam.x) * sc), Math.round((y - this.cam.y) * sc), sc, sc); }
    for (const l of lights) { if (hash(Math.round(l.x), Math.round(l.y)) % 3 === 0) continue; const k = (now / 300 + l.x) % 3; const x = l.x + Math.sin(now / 700 + l.x) * 2, y = l.y - k * 6; g.fillStyle = "rgba(220,200,170,0.55)"; g.fillRect(Math.round((x - this.cam.x) * sc), Math.round((y - this.cam.y) * sc), sc, sc); }
    // lighting
    this.light(g, now, lights, sc);
    // floating text
    for (const t of this.texts) { const a = (now - t.t0) / 900; g.globalAlpha = 1 - a * a; const px = Math.round((t.x * T - this.cam.x) * sc), py = Math.round((t.y * T - this.cam.y - a * 14) * sc); g.font = `bold ${Math.max(10, S.fx.px) * Math.max(1, sc / 2)}px ${S.fx.font}`; g.textAlign = "center"; g.lineWidth = Math.max(2, sc); g.strokeStyle = "#000"; g.strokeText(t.text, px, py); g.fillStyle = t.col; g.fillText(t.text, px, py); g.globalAlpha = 1; }
    // player hp bar above head only when hurt
    if (p.hp < p.max) this.bar(g, p.x + 0.5, p.y - 1.0, p.hp / p.max, "#5c5", sc, T);
  }
  private shadow(g: CanvasRenderingContext2D, x: number, y: number, sc: number, T: number): void {
    g.fillStyle = "rgba(0,0,0,0.24)"; const cx = Math.round(((x + 0.5) * T - this.cam.x) * sc), cy = Math.round(((y + 0.96) * T - this.cam.y) * sc); const rw = Math.round(T * 0.34 * sc), rows = Math.max(2, Math.round(T * 0.1));
    for (let r = -rows; r <= rows; r++) { const hw = Math.round(rw * Math.sqrt(1 - (r * r) / ((rows + 0.5) * (rows + 0.5)))); g.fillRect(cx - hw, cy + r * sc, hw * 2, sc); }
  }
  private bar(g: CanvasRenderingContext2D, x: number, y: number, f: number, col: string, sc: number, T: number): void { const w = Math.round(T * 0.9 * sc), h = Math.max(2, Math.round(sc * 1.5)); const px = Math.round((x * T - this.cam.x) * sc - w / 2), py = Math.round((y * T - this.cam.y) * sc); g.fillStyle = "#000"; g.fillRect(px - 1, py - 1, w + 2, h + 2); g.fillStyle = "#3a1414"; g.fillRect(px, py, w, h); g.fillStyle = col; g.fillRect(px, py, Math.round(w * Math.max(0, f)), h); }
  private light(g: CanvasRenderingContext2D, now: number, lights: { x: number; y: number; r: number }[], sc: number): void {
    const L = this.style.light, a = L.ambient[this.tod]; if (a.alpha <= 0) return;
    const w = Math.ceil(this.view.w / sc), h = Math.ceil(this.view.h / sc); const m = mk(w, h); const lg = m.g; lg.fillStyle = a.color; lg.globalAlpha = 1; lg.fillRect(0, 0, w, h);
    // point lights punch bands into the ambient layer
    const disc = (cx: number, cy: number, r: number): void => { const ry = Math.max(1, Math.round(r * 0.8)); for (let dy = -ry; dy <= ry; dy++) { const hw = Math.round(r * Math.sqrt(Math.max(0, 1 - (dy * dy) / (ry * ry)))); lg.fillRect(cx - hw, cy + dy, 2 * hw, 1); } };
    if (L.bands > 0) for (const l of lights) { const cx = Math.round(l.x - this.cam.x), cy = Math.round(l.y - this.cam.y); const fl = 1 + Math.sin(now / 130 + l.x) * 0.05; lg.globalCompositeOperation = "destination-out"; for (let i = 0; i < L.bands; i++) { const r = Math.round((l.r * 0.5 * fl * (L.bands - i)) / L.bands); lg.globalAlpha = 1 / L.bands + 0.15; disc(cx, cy, r); } lg.globalAlpha = 1; lg.globalCompositeOperation = "source-over"; }
    g.save(); g.globalAlpha = a.alpha; g.globalCompositeOperation = "multiply"; g.drawImage(m.c, 0, 0, w * sc, h * sc); g.restore();
    if (L.bands > 0 && this.tod !== "day") { const gl = mk(w, h); const q = gl.g; q.fillStyle = L.glow; for (const l of lights) { const cx = Math.round(l.x - this.cam.x), cy = Math.round(l.y - this.cam.y); for (let i = 0; i < L.bands; i++) { const r = Math.round((l.r * 0.5 * (L.bands - i)) / L.bands * 0.7); const ry = Math.max(1, Math.round(r * 0.8)); for (let dy = -ry; dy <= ry; dy++) { const hw = Math.round(r * Math.sqrt(Math.max(0, 1 - (dy * dy) / (ry * ry)))); q.fillRect(cx - hw, cy + dy, 2 * hw, 1); } } } g.save(); g.globalAlpha = 0.16; g.globalCompositeOperation = "lighter"; g.drawImage(gl.c, 0, 0, w * sc, h * sc); g.restore(); }
  }
  stats(): Stats {
    const m = this.store(); let bytes = 0, n = 0; const cols = new Set<string>(); for (const v of m.values()) { const c = (v as Sprite).c ?? (v as Canvas); bytes += c.width * c.height * 4; n++; }
    for (const col of this.style.palette) cols.add(col);
    return { frameMs: this.frameAvg, drawMs: this.drawAvg, fps: 1000 / this.frameAvg, atlasSprites: n, atlasMB: bytes / 1048576, buildMs: this.buildMs.get(this.style.id) ?? 0, tilePx: this.style.tile * this.view.scale / this.view.dev, devScale: this.view.scale, colours: cols.size };
  }
}
