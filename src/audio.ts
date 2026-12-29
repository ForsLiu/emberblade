// Sound (WebAudio, no files loaded; BACKLOG 172): the mixer — 总音量 over 音乐, 音效 and 环境声 — and the sound effects of
// data/sfx.json. The sums are in logic/mix.ts; the 落星镇 layers in src/townAudio.ts play into the 环境声 channel.
import { W, type HeldName, type SfxName, type SfxOpts } from './logic/state';
import { limit, masterGain, notesOf, volGain, withVolumes, type Note } from './logic/mix';
import type { SfxData, Volumes } from './logic/data';
import { fxRandom } from './logic/rng';

/** One way out to the speakers (or, for measuring, into a buffer): the channels' inputs, the master above them, the noise every sweep is cut from. */
export interface Mixer { ctx: BaseAudioContext; nb: AudioBuffer; rand: () => number; master: GainNode; music: GainNode; sfx: GainNode; ambient: GainNode; }
/** How far past full scale the limiter's curve is drawn, and its points. */
const OVER = 4, POINTS = 4097;

/** `bent` false: straight out, no limiter (measuring how loud a sound is by itself). */
export function makeMixer(ctx: BaseAudioContext, vol: Volumes, D: SfxData, rand: () => number = fxRandom, bent = true): Mixer {
  const nb = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate), d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = rand() * 2 - 1;
  const g = (to: AudioNode): GainNode => { const n = ctx.createGain(); n.connect(to); return n; };
  let out: AudioNode = ctx.destination;
  if (bent) {
    const sh = ctx.createWaveShaper(), c = new Float32Array(POINTS); for (let i = 0; i < POINTS; i++) c[i] = limit((i / (POINTS - 1) * 2 - 1) * OVER, D.mix);
    sh.curve = c; sh.connect(out); const pre = g(sh); pre.gain.value = 1 / OVER; out = pre;
  }
  const master = g(out), m = { ctx, nb, rand, master, music: g(master), sfx: g(master), ambient: g(master) };
  setVolumes(m, vol, D); return m;
}
export function setVolumes(m: Mixer, v: Volumes, D: SfxData): void {
  m.master.gain.value = masterGain(v.master, D.mix);
  for (const k of ['music', 'sfx', 'ambient'] as const) m[k].gain.value = volGain(v[k], D.mix);
}

/** Plays one sweep into `out`, `t` being when its sound starts. */
export function playNote(m: Mixer, out: AudioNode, p: Note, t: number): void {
  const c = m.ctx, t0 = t + p.at, t1 = t0 + p.dur, g = c.createGain();
  g.gain.value = 0; g.gain.setValueAtTime(p.v0, t0); // (0 before it: the sample just ahead of `t0` would come out at full gain)
  g.gain.exponentialRampToValueAtTime(p.v1, t1);
  if (p.v1 > p.v0) g.gain.linearRampToValueAtTime(0, t1 + 0.015); // a swell is not cut off with a click
  g.connect(out);
  if (p.k === 'tone') {
    const o = c.createOscillator(); o.type = p.wave; o.frequency.setValueAtTime(p.f0, t0); o.frequency.exponentialRampToValueAtTime(Math.max(30, p.f1), t1);
    o.connect(g); o.start(t0); o.stop(t1 + 0.02);
  } else {
    const s = c.createBufferSource(), f = c.createBiquadFilter(); s.buffer = m.nb; s.loop = true; // the noise is 1 s long, begun up to half way in
    f.type = p.filter; f.Q.value = p.q; f.frequency.setValueAtTime(p.f0, t0); f.frequency.exponentialRampToValueAtTime(Math.max(40, p.f1), t1);
    s.connect(f); f.connect(g); s.start(t0, m.rand() * 0.5); s.stop(t1 + 0.02);
  }
}
/** Plays sound `n` at `t` on the 音效 channel. */
export function playSfx(m: Mixer, D: SfxData, n: SfxName, o: SfxOpts, t: number): void { for (const p of notesOf(D, n, o)) playNote(m, m.sfx, p, t); }

/** Starts a held sound; returns what stops it. */
export function startHeld(m: Mixer, D: SfxData, n: HeldName): () => void {
  const H = D.held[n], c = m.ctx, g = c.createGain(), t = c.currentTime; g.gain.value = 0; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(1, t + H.in); g.connect(m.sfx);
  const os = H.tones.map((p) => { const o = c.createOscillator(), v = c.createGain(); o.type = p.wave; o.frequency.value = p.f; v.gain.value = p.vol; o.connect(v); v.connect(g); o.start(t); return o; });
  return () => { const e = c.currentTime, v = g.gain.value; g.gain.cancelScheduledValues(e); g.gain.setValueAtTime(v, e); g.gain.linearRampToValueAtTime(0, e + H.out); for (const o of os) o.stop(e + H.out + 0.02); };
}

export const Sfx = {
  ctx: null as AudioContext | null, mix: null as Mixer | null, muted: false, vol: null as Volumes | null, last: {} as Record<string, number>,
  /** Sounds played since the page loaded, by name (tests; a panel click is silent when its button made a sound of its own). */
  played: {} as Partial<Record<SfxName, number>>, count: 0,
  held: null as { n: HeldName; stop: () => void } | null,
  /** Creates (or resumes) the audio context; called on the first user input. */
  init(): void {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {}); return; }
    try {
      const C = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext; if (!C) return;
      const c = new C(); this.mix = makeMixer(c, this.volumes(), W.D.sfx); this.ctx = c; this.mute(this.muted);
    } catch { this.ctx = null; this.mix = null; }
  },
  /** Muted, what is still sounding is cut too. */
  mute(m: boolean): void { this.muted = m; if (this.mix) setVolumes(this.mix, { ...this.volumes(), ...(m || this.hidden ? { master: 0 } : {}) }, W.D.sfx); },
  /** The page is out of sight: silent until it is back (a long note of the music would ring on). */
  hidden: false,
  hide(h: boolean): void { this.hidden = h; this.mute(this.muted); },
  volumes(): Volumes { return { ...(this.vol ?? W.D.sfx.mix.vol) }; },
  /** Sets some of the four volumes (0 to 10); returns all four. */
  setVol(p: Partial<Volumes>): Volumes { this.vol = withVolumes(this.volumes(), p); this.mute(this.muted); return this.volumes(); },
  play(n: SfxName, o: SfxOpts = {}): void {
    if (!this.ctx || !this.mix || this.muted) return;
    const D = W.D.sfx, now = this.ctx.currentTime, k = o.copy ? n + '~' : n, l = this.last[k];
    if (l !== undefined && now - l < (D.sounds[n].gap ?? D.gap)) return;
    this.last[k] = now; this.count++; this.played[n] = (this.played[n] ?? 0) + 1;
    try { playSfx(this.mix, D, n, o, now); } catch { /* audio errors never break the game */ }
  },
  /** Everything a step duller (inside the 烟雾弹's smoke, BACKLOG 282); called once per frame. */
  veil: null as BiquadFilterNode | null,
  muffle(on: boolean): void {
    const m = this.mix; if (!m || on === !!this.veil) return;
    try {
      const f = on ? m.ctx.createBiquadFilter() : null; if (f) { f.type = 'lowpass'; f.frequency.value = W.D.sfx.muffle; f.connect(m.master); }
      for (const g of [m.music, m.sfx, m.ambient]) { g.disconnect(); g.connect(f ?? m.master); } this.veil?.disconnect(); this.veil = f;
    } catch { /* audio errors never break the game */ }
  },
  /** The held sound that should be on now (null: none); called once per frame. */
  hold(n: HeldName | null): void {
    const want = this.muted || !this.mix ? null : n; if ((this.held?.n ?? null) === want) return;
    try { this.held?.stop(); this.held = want ? { n: want, stop: startHeld(this.mix!, W.D.sfx, want) } : null; } catch { this.held = null; }
  },
};
