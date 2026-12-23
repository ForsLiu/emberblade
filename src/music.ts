// 背景音乐's synthesis (BACKLOG 173): data/music.json's voices as a few partials each, into the 音乐 channel of src/audio.ts.
// Every track has a gain of its own, so one fades out under the next.
import { W } from './logic/state';
import { MusicPlayer, type MusicNote, type MusicVoice } from './logic/music';
import { sweepsOf } from './logic/mix';
import { playNote, Sfx, type Mixer } from './audio';

/** One note into `out` at `t`. */
export function playMusicNote(m: Mixer, out: AudioNode, n: MusicNote, t: number, vol: number): void {
  if ('drum' in n) { for (const p of sweepsOf(W.D.music.drums[n.drum])) playNote(m, out, { ...p, v0: p.v0 * n.vol * vol }, t); return; }
  const V = W.D.music.voices[n.voice], g = m.ctx.createGain(), v = n.vol * vol, up = t + Math.min(V.attack, n.dur / 2), off = t + n.dur;
  g.gain.value = 0; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, up);
  let end = off + V.release;
  if (V.pluck) { end = Math.min(end, up + V.pluck); g.gain.setTargetAtTime(0, up, V.pluck / 5); g.gain.setTargetAtTime(0, Math.max(up, end - V.release), V.release / 5); }
  else { g.gain.setValueAtTime(v, off); g.gain.linearRampToValueAtTime(0, end); }
  g.connect(out);
  for (const [k, w, wave] of V.partials) { const o = m.ctx.createOscillator(), a = m.ctx.createGain(); o.type = wave; o.frequency.value = n.hz * k; a.gain.value = w; o.connect(a); a.connect(g); o.start(t); o.stop(end + 0.02); }
}

/** All tracks go through one gain (`low`, the lowering), each through its own (`bus`, its fades). */
let low: GainNode | null = null, bus: GainNode | null = null, vol = 1;
const webVoice: MusicVoice = {
  start(track, t) {
    const m = Sfx.mix!; if (!low) { low = m.ctx.createGain(); low.gain.value = music.duck; low.connect(m.music); }
    vol = W.D.music.tracks[track].vol; bus = m.ctx.createGain(); bus.gain.value = 0; bus.gain.setValueAtTime(0, t); bus.gain.linearRampToValueAtTime(1, t + W.D.music.fade); bus.connect(low);
  },
  end(out) {
    const b = bus, m = Sfx.mix; bus = null; if (!b || !m) return;
    const t = m.ctx.currentTime, v = b.gain.value; b.gain.cancelScheduledValues(t); b.gain.setValueAtTime(v, t); b.gain.linearRampToValueAtTime(0, t + out);
    setTimeout(() => b.disconnect(), (out + 0.1) * 1000);
  },
  note(n, t) { if (bus && Sfx.mix) try { playMusicNote(Sfx.mix, bus, n, t, vol); } catch { /* audio errors never break the game */ } },
  duck(k) { if (low && Sfx.mix) low.gain.setTargetAtTime(k, Sfx.mix.ctx.currentTime, W.D.music.duck.time / 3); },
};
export const music = new MusicPlayer(webVoice);
/** Called once per frame. */
export function updateMusic(): void { const v = Sfx.volumes(); music.tick(Sfx.ctx?.state === 'running' ? Sfx.ctx.currentTime : null, !Sfx.muted && v.music > 0 && v.master > 0); }
