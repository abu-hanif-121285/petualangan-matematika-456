/* Chiptune audio engine — WebAudio synth, no external files. */
type TrackKind = 'adventure' | 'boss' | 'none';

const midi = (n: number) => 440 * Math.pow(2, (n - 69) / 12);

// 32-step melodies (midi note, 0 = rest)
const ADV_LEAD = [72, 0, 76, 79, 0, 76, 72, 0, 74, 0, 77, 81, 0, 77, 74, 0, 72, 0, 76, 79, 0, 81, 84, 0, 83, 81, 79, 77, 76, 0, 72, 0];
const ADV_BASS = [48, 0, 55, 0, 48, 0, 55, 0, 50, 0, 57, 0, 50, 0, 57, 0, 45, 0, 52, 0, 45, 0, 52, 0, 43, 0, 50, 0, 43, 0, 55, 0];
const BOSS_LEAD = [69, 69, 0, 69, 72, 0, 71, 0, 69, 0, 68, 0, 69, 0, 76, 0, 69, 69, 0, 69, 72, 0, 74, 0, 76, 0, 74, 72, 71, 0, 68, 0];
const BOSS_BASS = [33, 33, 45, 33, 33, 33, 45, 33, 32, 32, 44, 32, 32, 32, 44, 32, 33, 33, 45, 33, 33, 33, 45, 33, 35, 35, 47, 35, 36, 36, 48, 36];

class ChipAudio {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private timer: number | null = null;
  private nextTime = 0;
  private step = 0;
  private track: TrackKind = 'none';
  private wantTrack: TrackKind = 'none';
  private vol = 0.8;
  private muted = false;

  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.connect(this.ctx.destination);
      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = 0.5;
      this.musicGain.connect(this.master);
      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = 0.9;
      this.sfxGain.connect(this.master);
      this.applyVolume();
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume();
    if (this.wantTrack !== this.track) this.startMusic(this.wantTrack);
  }

  setVolume(v: number) { this.vol = v; this.applyVolume(); }
  setMuted(m: boolean) { this.muted = m; this.applyVolume(); }
  private applyVolume() {
    if (this.master && this.ctx) this.master.gain.setTargetAtTime(this.muted ? 0 : this.vol * this.vol, this.ctx.currentTime, 0.02);
  }

  startMusic(kind: TrackKind) {
    this.wantTrack = kind;
    if (!this.ctx) return;
    if (this.track === kind && this.timer !== null) return;
    this.stopScheduler();
    this.track = kind;
    if (kind === 'none') return;
    this.step = 0;
    this.nextTime = this.ctx.currentTime + 0.06;
    this.timer = window.setInterval(() => this.schedule(), 90);
  }
  private stopScheduler() { if (this.timer !== null) { clearInterval(this.timer); this.timer = null; } }

  private schedule() {
    if (!this.ctx || !this.musicGain) return;
    const stepDur = this.track === 'boss' ? 0.125 : 0.16;
    const lead = this.track === 'boss' ? BOSS_LEAD : ADV_LEAD;
    const bass = this.track === 'boss' ? BOSS_BASS : ADV_BASS;
    while (this.nextTime < this.ctx.currentTime + 0.22) {
      const i = this.step % 32;
      const t = this.nextTime;
      if (lead[i]) this.note(lead[i], t, stepDur * 0.9, 'square', 0.045, this.musicGain);
      if (bass[i]) this.note(bass[i], t, stepDur * 0.95, 'triangle', 0.09, this.musicGain);
      if (i % 4 === 2) this.noise(t, 0.03, 0.018, this.musicGain);
      this.nextTime += stepDur;
      this.step++;
    }
  }

  private note(n: number, t: number, dur: number, type: OscillatorType, gain: number, dest: AudioNode) {
    if (!this.ctx) return;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = type; o.frequency.value = midi(n);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(gain, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(dest);
    o.start(t); o.stop(t + dur + 0.02);
  }
  private sweep(f0: number, f1: number, t: number, dur: number, type: OscillatorType, gain: number, dest: AudioNode) {
    if (!this.ctx) return;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + dur);
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(dest);
    o.start(t); o.stop(t + dur + 0.02);
  }
  private noise(t: number, dur: number, gain: number, dest: AudioNode) {
    if (!this.ctx) return;
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const g = this.ctx.createGain(); g.gain.value = gain;
    src.connect(g); g.connect(dest);
    src.start(t);
  }

  sfx(name: string) {
    if (!this.ctx || !this.sfxGain) return;
    const t = this.ctx.currentTime;
    const N = (n: number, dt: number, dur = 0.12, type: OscillatorType = 'square', g = 0.08) => this.note(n, t + dt, dur, type, g, this.sfxGain!);
    switch (name) {
      case 'click': N(84, 0, 0.06, 'square', 0.05); break;
      case 'coin': N(88, 0, 0.07); N(93, 0.07, 0.16); break;
      case 'jump': this.sweep(220, 660, t, 0.14, 'square', 0.05, this.sfxGain); break;
      case 'correct': N(72, 0, 0.09); N(76, 0.08, 0.09); N(79, 0.16, 0.09); N(84, 0.24, 0.2); break;
      case 'wrong': this.sweep(220, 90, t, 0.32, 'sawtooth', 0.09, this.sfxGain); N(45, 0.02, 0.25, 'square', 0.06); break;
      case 'laser': this.sweep(1400, 180, t, 0.22, 'sawtooth', 0.07, this.sfxGain); break;
      case 'hit': this.noise(t, 0.18, 0.12, this.sfxGain); this.sweep(300, 60, t, 0.2, 'square', 0.07, this.sfxGain); break;
      case 'hurt': this.sweep(300, 100, t, 0.25, 'square', 0.08, this.sfxGain); break;
      case 'chest': [72, 76, 79, 84].forEach((n, i) => N(n, i * 0.09, 0.12)); break;
      case 'star': N(96, 0, 0.18, 'triangle', 0.1); N(100, 0.05, 0.2, 'triangle', 0.07); break;
      case 'levelup': [72, 76, 79, 84, 88].forEach((n, i) => N(n, i * 0.1, 0.16)); N(91, 0.55, 0.4); break;
      case 'victory': [72, 72, 72, 76, 79, 76, 79, 84].forEach((n, i) => N(n, i * 0.13, 0.15)); [48, 55, 60].forEach(n => N(n, 1.05, 0.7, 'triangle', 0.09)); break;
      case 'defeat': [64, 60, 57, 52].forEach((n, i) => N(n, i * 0.22, 0.28, 'triangle', 0.1)); break;
      case 'roar': this.sweep(140, 45, t, 0.7, 'sawtooth', 0.12, this.sfxGain); this.noise(t, 0.5, 0.06, this.sfxGain); break;
      case 'unlock': N(69, 0, 0.1); N(76, 0.1, 0.1); N(81, 0.2, 0.24); break;
      case 'tick': N(96, 0, 0.04, 'square', 0.03); break;
      case 'explode': this.noise(t, 0.5, 0.16, this.sfxGain); this.sweep(500, 40, t, 0.5, 'sawtooth', 0.1, this.sfxGain); break;
    }
  }
}

export const audio = new ChipAudio();