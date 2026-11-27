/**
 * Procedural sound: every effect is synthesised with WebAudio — noise bursts
 * through filters, a few oscillators. No files to load. A low wind bed plays
 * outdoors, a drip-and-drone underground.
 */
export class Audio {
  ctx: AudioContext | null = null;
  master!: GainNode;
  private noise!: AudioBuffer;
  private bed: { src: AudioBufferSourceNode; gain: GainNode; filter: BiquadFilterNode } | null = null;
  volume = 0.7;

  start() {
    if (this.ctx) { void this.ctx.resume(); return; }
    try {
      this.ctx = new AudioContext();
    } catch { return; }
    const c = this.ctx;
    this.master = c.createGain(); this.master.gain.value = this.volume; this.master.connect(c.destination);
    this.noise = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const src = c.createBufferSource(); src.buffer = this.noise; src.loop = true;
    const filter = c.createBiquadFilter(); filter.type = "lowpass"; filter.frequency.value = 400;
    const gain = c.createGain(); gain.gain.value = 0.05;
    src.connect(filter).connect(gain).connect(this.master); src.start();
    this.bed = { src, gain, filter };
  }
  setVolume(v: number) { this.volume = v; if (this.ctx) this.master.gain.value = v; }

  /** Wind outdoors (stronger on hilltops), a low hum below ground. */
  ambience(underground: boolean, height: number, t: number) {
    if (!this.ctx || !this.bed) return;
    const target = underground ? 0.035 : 0.03 + Math.min(height / 60, 1) * 0.05 + Math.sin(t * 0.21) * 0.015;
    this.bed.gain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.5);
    this.bed.filter.frequency.setTargetAtTime(underground ? 160 : 380 + Math.sin(t * 0.13) * 120, this.ctx.currentTime, 0.5);
  }

  private burst(dur: number, freq: number, q: number, vol: number, type: BiquadFilterType = "bandpass", sweep = 0) {
    if (!this.ctx) return;
    const c = this.ctx, t = c.currentTime;
    const s = c.createBufferSource(); s.buffer = this.noise;
    const f = c.createBiquadFilter(); f.type = type; f.frequency.setValueAtTime(freq, t); f.Q.value = q;
    if (sweep) f.frequency.exponentialRampToValueAtTime(Math.max(40, freq * sweep), t + dur);
    const g = c.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    s.connect(f).connect(g).connect(this.master);
    s.start(t, Math.random() * 1.5); s.stop(t + dur + 0.05);
  }
  private tone(freq: number, dur: number, vol: number, type: OscillatorType = "sine", glide = 1) {
    if (!this.ctx) return;
    const c = this.ctx, t = c.currentTime;
    const o = c.createOscillator(); o.type = type; o.frequency.setValueAtTime(freq, t);
    if (glide !== 1) o.frequency.exponentialRampToValueAtTime(freq * glide, t + dur);
    const g = c.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g).connect(this.master); o.start(t); o.stop(t + dur + 0.05);
  }

  step(surface: "grass" | "stone" | "wood" | "water") {
    const f = surface === "stone" ? 900 : surface === "wood" ? 500 : surface === "water" ? 1400 : 650;
    this.burst(surface === "water" ? 0.18 : 0.09, f * (0.8 + Math.random() * 0.4), 1.2, surface === "grass" ? 0.12 : 0.16);
  }
  swing(heavy = false) { this.burst(heavy ? 0.32 : 0.2, heavy ? 500 : 900, 0.8, 0.22, "bandpass", heavy ? 0.4 : 0.5); }
  hit(flesh = true) { this.burst(0.14, flesh ? 260 : 1800, flesh ? 1 : 6, 0.5, flesh ? "lowpass" : "bandpass"); if (!flesh) this.tone(1600 + Math.random() * 400, 0.25, 0.08, "triangle"); }
  block() { this.burst(0.1, 2200, 4, 0.35); this.tone(900 + Math.random() * 200, 0.3, 0.12, "square", 0.98); }
  bow() { this.tone(180, 0.15, 0.2, "triangle", 0.6); this.burst(0.08, 3000, 2, 0.1); }
  arrowHit() { this.burst(0.08, 600, 2, 0.3); }
  cast(kind: string) {
    if (kind === "heal") { this.tone(520, 0.6, 0.12, "sine", 1.5); this.tone(780, 0.6, 0.08, "sine", 1.5); }
    else if (kind === "ward") { this.tone(300, 0.5, 0.12, "triangle", 1.3); }
    else { this.burst(0.45, 1200, 1, 0.25, "bandpass", 0.3); this.tone(220, 0.3, 0.1, "sawtooth", 0.5); }
  }
  explode() { this.burst(0.6, 300, 0.7, 0.5, "lowpass", 0.2); }
  hurt() { this.burst(0.2, 200, 1, 0.4, "lowpass"); }
  growl(big = false) { this.tone(big ? 70 : 120, 0.5, 0.15, "sawtooth", 0.7); this.burst(0.4, big ? 200 : 400, 2, 0.12); }
  pickup() { this.tone(660, 0.08, 0.1, "square"); this.tone(990, 0.1, 0.08, "square"); }
  coins() { for (let i = 0; i < 3; i++) setTimeout(() => this.tone(2200 + Math.random() * 800, 0.12, 0.06, "triangle"), i * 60); }
  ui() { this.tone(440, 0.05, 0.06, "triangle"); }
  levelUp() { [392, 523, 659, 784].forEach((f, i) => setTimeout(() => this.tone(f, 0.5, 0.12, "triangle"), i * 120)); }
  skillUp() { this.tone(660, 0.25, 0.08, "triangle"); setTimeout(() => this.tone(880, 0.35, 0.08, "triangle"), 100); }
  lever() { this.burst(0.3, 300, 3, 0.4); this.tone(110, 0.4, 0.15, "square", 0.8); }
  rumble() { this.burst(1.6, 90, 0.5, 0.6, "lowpass"); }
  lockClick(ok: boolean) { this.burst(0.05, ok ? 3000 : 1500, 8, 0.3); }
  discover() { [330, 440, 554].forEach((f, i) => setTimeout(() => this.tone(f, 0.9, 0.07, "sine"), i * 180)); }
}
