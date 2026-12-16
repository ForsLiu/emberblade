// Synthesized sound effects (WebAudio, no files loaded).
import type { SfxName } from './logic/state';
import { fxRandom } from './logic/rng';

export const Sfx = {
  ctx: null as AudioContext | null, muted: false, nb: null as AudioBuffer | null, master: null as GainNode | null, last: {} as Record<string, number>,
  /** Creates (or resumes) the audio context; called on the first user input. */
  init(): void {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {}); return; }
    try {
      const C = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext; if (!C) return;
      const c = new C(); const n = c.createBuffer(1, c.sampleRate, c.sampleRate), d = n.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = fxRandom() * 2 - 1;
      this.nb = n; this.master = c.createGain(); this.master.gain.value = 0.45; this.master.connect(c.destination); this.ctx = c;
    } catch { this.ctx = null; }
  },
  noise(dur: number, f0: number, f1: number, vol: number, type?: BiquadFilterType, q?: number): void {
    const c = this.ctx!, t = c.currentTime, s = c.createBufferSource(), f = c.createBiquadFilter(), gn = c.createGain();
    s.buffer = this.nb; f.type = type || 'bandpass'; f.Q.value = q || 1.2; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(Math.max(40, f1), t + dur);
    gn.gain.setValueAtTime(vol, t); gn.gain.exponentialRampToValueAtTime(0.001, t + dur); s.connect(f); f.connect(gn); gn.connect(this.master!); s.start(t, fxRandom() * 0.5); s.stop(t + dur + 0.02);
  },
  tone(f0: number, f1: number, dur: number, vol: number, type?: OscillatorType, delay?: number): void {
    const c = this.ctx!, t = c.currentTime + (delay || 0), o = c.createOscillator(), gn = c.createGain();
    o.type = type || 'square'; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + dur);
    gn.gain.setValueAtTime(vol, t); gn.gain.exponentialRampToValueAtTime(0.001, t + dur); o.connect(gn); gn.connect(this.master!); o.start(t); o.stop(t + dur + 0.02);
  },
  play(n: SfxName): void {
    if (!this.ctx || this.muted) return; const now = this.ctx.currentTime; if (this.last[n] && now - this.last[n] < (n === 'hit' ? 0.035 : 0.05)) return; this.last[n] = now;
    try {
      switch (n) {
        case 'lvup': [523, 784, 1046, 1568].forEach((f, i) => this.tone(f, f * 1.005, 0.32, 0.11, 'triangle', i * 0.06)); this.tone(2093, 2093, 0.5, 0.05, 'sine', 0.24); break;
        case 'swing': this.noise(0.13, 2400, 700, 0.22); break;
        case 'heavy': this.noise(0.22, 1600, 300, 0.32); break;
        case 'brk': this.noise(0.12, 3600, 900, 0.34); this.tone(880, 1320, 0.22, 0.2, 'triangle'); this.tone(1320, 1760, 0.18, 0.12, 'triangle', 0.06); break;
        case 'hit': this.noise(0.07, 1200, 400, 0.38, 'bandpass', 0.8); this.tone(160, 60, 0.09, 0.22); break;
        case 'crit': this.noise(0.1, 3000, 800, 0.38); this.tone(320, 90, 0.14, 0.22, 'sawtooth'); break;
        case 'hurt': this.tone(220, 90, 0.18, 0.25, 'sawtooth'); break;
        case 'jump': this.tone(300, 600, 0.1, 0.1, 'triangle'); break;
        case 'land': this.noise(0.08, 500, 120, 0.22, 'lowpass'); break;
        case 'skill': this.tone(400, 900, 0.18, 0.13, 'triangle'); this.noise(0.2, 3000, 1200, 0.1); break;
        case 'boom': this.noise(0.6, 1400, 60, 0.55, 'lowpass', 0.7); this.tone(90, 30, 0.4, 0.3, 'sine'); break;
        case 'slam': this.noise(0.45, 900, 50, 0.55, 'lowpass', 0.7); this.tone(70, 30, 0.35, 0.35, 'sine'); break;
        case 'coin': this.tone(1300, 1300, 0.05, 0.1); this.tone(1750, 1750, 0.08, 0.1, 'square', 0.05); break;
        case 'pick': this.tone(660, 990, 0.12, 0.13, 'triangle'); break;
        case 'equip': [523, 659, 784, 1046].forEach((f, i) => this.tone(f, f, 0.12, 0.1, 'triangle', i * 0.07)); break;
        case 'clear': [392, 523, 659, 784, 1046].forEach((f, i) => this.tone(f, f * 1.01, 0.18, 0.12, 'square', i * 0.09)); break;
        case 'fail': this.tone(300, 120, 0.4, 0.18, 'sawtooth'); break;
        case 'ding': this.tone(2093, 2093, 0.35, 0.14, 'sine'); this.tone(3136, 3136, 0.22, 0.06, 'sine', 0.01); break; // 完美格挡 (SPEC M5 1a)
        // 史诗 lands (SPEC M5 5.): a 星鸣, two high sines (~1320 and ~1980 Hz) with a 1.2 s tail and a little twinkling noise on top
        case 'star': this.tone(1320, 1320, 1.2, 0.12, 'sine'); this.tone(1980, 1980, 1.2, 0.08, 'sine', 0.02); [0, 0.12, 0.27].forEach((d) => this.tone(3960, 3960, 0.1, 0.025, 'sine', d)); this.noise(0.5, 7000, 5000, 0.04, 'highpass'); break;
        // 神器 lands: a lighter bell
        case 'bell': this.tone(1568, 1568, 0.6, 0.07, 'sine'); this.tone(2352, 2352, 0.35, 0.03, 'sine', 0.01); break;
        case 'roar': this.noise(0.7, 400, 90, 0.45, 'lowpass', 2); this.tone(110, 70, 0.6, 0.22, 'sawtooth'); break;
      }
    } catch { /* audio errors never break the game */ }
  },
};
