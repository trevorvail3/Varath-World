/**
 * Sky, sun, the Sister (the moon), stars, and the clock that drives them.
 *
 * Canon: the moon is the god who did not fall. "She does not blink." She is
 * up by day as well as night here, pale and large, and she never quite sets.
 */
import * as THREE from "three";
import { Tex } from "./textures.ts";
import { clamp, lerp, smoothstep } from "../util.ts";

const KEYS: { t: number; top: number; horizon: number; fog: number; sun: number; amb: number; sunI: number; ambI: number }[] = [
  { t: 0.0, top: 0x05070f, horizon: 0x141a2c, fog: 0x10141f, sun: 0x8898c8, amb: 0x8a98c8, sunI: 0.6, ambI: 0.95 }, // midnight
  { t: 0.22, top: 0x0b1020, horizon: 0x2a2a3a, fog: 0x1e2030, sun: 0x8898c8, amb: 0x8a98c8, sunI: 0.6, ambI: 0.95 },
  { t: 0.27, top: 0x3a4a78, horizon: 0xd8885a, fog: 0x9a7a68, sun: 0xffb070, amb: 0x9a8a90, sunI: 0.9, ambI: 0.7 }, // dawn
  { t: 0.35, top: 0x5f8fc8, horizon: 0xc8d4dc, fog: 0xb4c0c8, sun: 0xfff0d8, amb: 0x9aa8b8, sunI: 1.5, ambI: 0.75 },
  { t: 0.5, top: 0x4d82c4, horizon: 0xc4d2de, fog: 0xb8c6d2, sun: 0xfff6e8, amb: 0xa8b4c4, sunI: 1.7, ambI: 0.8 }, // noon
  { t: 0.68, top: 0x5a84bc, horizon: 0xd8c8b0, fog: 0xbcb8b0, sun: 0xffe0b8, amb: 0x9ca4b0, sunI: 1.4, ambI: 0.72 },
  { t: 0.75, top: 0x3a3a6a, horizon: 0xe07a48, fog: 0x9a6a5a, sun: 0xff9050, amb: 0xb09aa8, sunI: 1.0, ambI: 0.9 }, // dusk
  { t: 0.8, top: 0x10142a, horizon: 0x3a2a3a, fog: 0x24202c, sun: 0x8898c8, amb: 0x8a98c8, sunI: 0.6, ambI: 0.952 },
  { t: 1.0, top: 0x05070f, horizon: 0x141a2c, fog: 0x10141f, sun: 0x8898c8, amb: 0x8a98c8, sunI: 0.6, ambI: 0.95 },
];

const tmpA = new THREE.Color(), tmpB = new THREE.Color();
function lerpHex(a: number, b: number, t: number, out: THREE.Color) {
  return out.copy(tmpA.setHex(a)).lerp(tmpB.setHex(b), t);
}

export class Sky {
  /** 0..1, 0 = midnight, 0.5 = noon. */
  time = 0.34;
  /** Real seconds per in-game day. */
  dayLength = 24 * 60;
  day = 1;
  readonly group = new THREE.Group();
  readonly sunLight: THREE.DirectionalLight;
  readonly hemi: THREE.HemisphereLight;
  private dome: THREE.Mesh;
  private sunSprite: THREE.Sprite;
  private moonSprite: THREE.Sprite;
  private stars: THREE.Points;
  private uTop = new THREE.Color();
  private uHorizon = new THREE.Color();
  readonly fogColor = new THREE.Color();
  sunDir = new THREE.Vector3();
  /** 0 by night .. 1 by day — read by the AI (night favours stealth). */
  daylight = 1;

  constructor(scene: THREE.Scene, shadowSize: number) {
    const geo = new THREE.SphereGeometry(900, 24, 12);
    const mat = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: { top: { value: this.uTop }, horizon: { value: this.uHorizon }, sunDir: { value: this.sunDir } },
      vertexShader: `varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
      fragmentShader: `uniform vec3 top; uniform vec3 horizon; uniform vec3 sunDir; varying vec3 vP;
        void main(){ float h = max(vP.y, 0.0); vec3 c = mix(horizon, top, pow(h, 0.55));
          if (vP.y < 0.0) c = horizon * 0.85;
          float s = max(dot(vP, normalize(sunDir)), 0.0); c += vec3(1.0,0.8,0.55) * pow(s, 12.0) * 0.35 * clamp(sunDir.y*3.0+0.6,0.0,1.0);
          gl_FragColor = vec4(c, 1.0); }`,
    });
    this.dome = new THREE.Mesh(geo, mat);
    this.dome.renderOrder = -10;
    this.group.add(this.dome);

    this.sunSprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: Tex.glow(), color: 0xfff0d0, fog: false, depthWrite: false, transparent: true }));
    this.sunSprite.scale.setScalar(140);
    this.group.add(this.sunSprite);
    this.moonSprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: Tex.moon(), color: 0xffffff, fog: false, depthWrite: false, transparent: true }));
    this.moonSprite.scale.setScalar(120);
    this.group.add(this.moonSprite);

    const sp: number[] = [];
    for (let i = 0; i < 900; i++) {
      const u = Math.random() * 2 - 1, a = Math.random() * Math.PI * 2;
      const r = Math.sqrt(1 - u * u);
      if (u < 0.05) continue;
      sp.push(Math.cos(a) * r * 850, u * 850, Math.sin(a) * r * 850);
    }
    const sg = new THREE.BufferGeometry();
    sg.setAttribute("position", new THREE.Float32BufferAttribute(sp, 3));
    this.stars = new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xffffff, size: 2, sizeAttenuation: false, fog: false, transparent: true, depthWrite: false }));
    this.group.add(this.stars);
    scene.add(this.group);

    this.hemi = new THREE.HemisphereLight(0xa8b4c4, 0x4a4030, 0.8);
    scene.add(this.hemi);
    this.sunLight = new THREE.DirectionalLight(0xffffff, 1.6);
    if (shadowSize > 0) {
      this.sunLight.castShadow = true;
      this.sunLight.shadow.mapSize.set(shadowSize, shadowSize);
      const c = this.sunLight.shadow.camera;
      c.left = -60; c.right = 60; c.top = 60; c.bottom = -60; c.near = 1; c.far = 400;
      this.sunLight.shadow.bias = -0.0008;
      this.sunLight.shadow.normalBias = 0.6;
    }
    scene.add(this.sunLight);
    scene.add(this.sunLight.target);
  }

  get hour() { return this.time * 24; }
  timeString() {
    const h = Math.floor(this.hour), m = Math.floor((this.hour - h) * 60);
    return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
  }

  advance(seconds: number) {
    this.time += seconds / this.dayLength;
    while (this.time >= 1) { this.time -= 1; this.day++; }
  }

  update(dt: number, cam: THREE.Vector3, scene: THREE.Scene, indoorsDark: boolean) {
    this.advance(dt);
    let i = 0;
    while (i < KEYS.length - 2 && KEYS[i + 1]!.t <= this.time) i++;
    const a = KEYS[i]!, b = KEYS[i + 1]!;
    const t = clamp((this.time - a.t) / (b.t - a.t), 0, 1);
    lerpHex(a.top, b.top, t, this.uTop);
    lerpHex(a.horizon, b.horizon, t, this.uHorizon);
    lerpHex(a.fog, b.fog, t, this.fogColor);
    lerpHex(a.sun, b.sun, t, this.sunLight.color);
    lerpHex(a.amb, b.amb, t, this.hemi.color);
    const sunI = lerp(a.sunI, b.sunI, t), ambI = lerp(a.ambI, b.ambI, t);

    // Sun path: rises in the east (+x), sets in the west, leaning south.
    const ang = (this.time - 0.25) * Math.PI * 2;
    this.sunDir.set(Math.cos(ang), Math.sin(ang), 0.35).normalize();
    const moonAng = ang + Math.PI * 0.85;
    const moonDir = new THREE.Vector3(Math.cos(moonAng) * 0.8, Math.max(0.18, Math.sin(moonAng)), -0.55).normalize();
    this.daylight = smoothstep(-0.05, 0.2, this.sunDir.y);

    this.group.position.copy(cam);
    this.sunSprite.position.copy(this.sunDir).multiplyScalar(800);
    this.moonSprite.position.copy(moonDir).multiplyScalar(780);
    (this.sunSprite.material as THREE.SpriteMaterial).opacity = smoothstep(-0.1, 0.05, this.sunDir.y);
    (this.moonSprite.material as THREE.SpriteMaterial).opacity = lerp(0.55, 1, 1 - this.daylight);
    (this.stars.material as THREE.PointsMaterial).opacity = 1 - smoothstep(0.0, 0.25, this.sunDir.y + 0.1);

    // Light comes from the sun by day, from the moon by night.
    const lightDir = this.sunDir.y > -0.02 ? this.sunDir : moonDir;
    this.sunLight.intensity = indoorsDark ? 0 : sunI;
    this.hemi.intensity = indoorsDark ? 0.05 : ambI;
    this.sunLight.position.copy(cam).addScaledVector(lightDir, 200);
    this.sunLight.target.position.copy(cam);
    this.sunLight.target.updateMatrixWorld();
    if (scene.fog && !indoorsDark) (scene.fog as THREE.Fog).color.copy(this.fogColor);
    this.group.visible = !indoorsDark;
  }
}
