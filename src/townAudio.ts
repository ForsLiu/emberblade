// 落星镇 ambience voices (BACKLOG 35): synthesized with Web Audio like the sound effects, no files. Every note goes
// through one bus into the 环境声 channel, so leaving town or muting cuts the notes already scheduled.
import { W, game, save } from './logic/state';
import { TownPlayer, townLayers, townSoundOn, type Voice } from './logic/townSound';
import { Sfx, type Mixer } from './audio';

let bus: GainNode | null = null;

function tone(m: Mixer, out: AudioNode, t: number, f0: number, f1: number, dur: number, vol: number, type: OscillatorType): void {
  const o = m.ctx.createOscillator(), g = m.ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + dur);
  g.gain.value = 0; g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(out); o.start(t); o.stop(t + dur + 0.02);
}
function noise(m: Mixer, out: AudioNode, t: number, dur: number, f0: number, f1: number, vol: number, type: BiquadFilterType, q: number): void {
  const s = m.ctx.createBufferSource(), f = m.ctx.createBiquadFilter(), g = m.ctx.createGain();
  s.buffer = m.nb; s.loop = true; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(Math.max(40, f1), t + dur);
  g.gain.value = 0; g.gain.setValueAtTime(vol, t); // (0 before it: one sample at full gain clicked, loudest of all on the anvil)
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(f); f.connect(g); g.connect(out); s.start(t, m.rand() * 0.5); s.stop(t + dur + 0.02);
}

/** One beat of a layer into `out` at `t`, `gain` × its loudness; its main sound lasts the layer's `len`. */
export function townNote(m: Mixer, out: AudioNode, layer: number, t: number, beat: number, gain: number): void {
  const p = W.D.town.sounds[String(layer)]; if (!p) return;
  const v = p.vol * gain, hz = p.notes?.length ? p.notes[beat % p.notes.length] : 0;
  switch (p.voice) {
    // 老霍克's watch clapper: a hollow knock
    case 'block': tone(m, out, t, hz || 1100, (hz || 1100) * 0.97, p.len, v, 'sine'); noise(m, out, t, 0.03, 2600, 2000, v * 0.5, 'bandpass', 6); break;
    // 布鲁诺 at the anvil: a ringing strike
    case 'anvil': tone(m, out, t, hz || 1300, hz || 1300, p.len, v, 'triangle'); tone(m, out, t, (hz || 1300) * 2.76, (hz || 1300) * 2.76, 0.22, v * 0.35, 'sine'); noise(m, out, t, 0.04, 5000, 3500, v * 0.7, 'highpass', 1); break;
    // 蒂莉's calling, as a little bell
    case 'bell': tone(m, out, t, hz || 1568, hz || 1568, p.len, v, 'sine'); tone(m, out, t, (hz || 1568) * 2.01, (hz || 1568) * 2.01, 0.3, v * 0.3, 'sine'); break;
    // 哈罗德's gears: tiny ticks
    case 'gear': tone(m, out, t, hz || 2900, (hz || 2900) * 0.96, p.len, v, 'sine'); noise(m, out, t, 0.025, 3200, 2800, v * 0.8, 'bandpass', 4); break;
    // 芬恩's lute: plucked strings
    case 'lute': tone(m, out, t, hz || 330, hz || 330, p.len, v, 'triangle'); tone(m, out, t, (hz || 330) * 2, (hz || 330) * 2, 0.3, v * 0.3, 'sine'); break;
    // 莉拉's hand drum
    case 'hand': tone(m, out, t, hz || 240, (hz || 240) * 0.6, p.len, v, 'sine'); noise(m, out, t, 0.05, 1600, 900, v * 0.6, 'bandpass', 1.5); break;
    // 格林 banging tin
    case 'tin': noise(m, out, t, p.len, 2400, 1700, v, 'bandpass', 12); tone(m, out, t, 880, 860, 0.14, v * 0.3, 'square'); break;
    // 艾米 turning pages: a soft paper swish
    case 'page': noise(m, out, t, p.len, 5200, 2400, v, 'bandpass', 2); break;
    // 玛格 humming at night under the beacon: a soft sine tune
    case 'hum': tone(m, out, t, hz || 392, hz || 392, p.len, v, 'sine'); break;
    // the king's evening prayer: a low held note
    case 'chant': tone(m, out, t, hz || 147, (hz || 147) * 0.99, p.len, v, 'sine'); tone(m, out, t, (hz || 147) * 1.5, (hz || 147) * 1.5, 1.0, v * 0.3, 'sine'); break;
    // 赛琳娜's dragon snoring at the gate (BACKLOG 118): a very low breath that swells and falls
    case 'snore': noise(m, out, t, p.len, hz ? hz * 2.5 : 180, hz ? hz * 4.5 : 320, v, 'lowpass', 2); tone(m, out, t, hz || 70, (hz || 70) * 1.15, 1.2, v * 0.4, 'sine'); break;
    // 托比's drum at the town gate
    case 'drum': tone(m, out, t, hz || 110, 48, p.len, v, 'sine'); noise(m, out, t, 0.1, 700, 120, v * 0.6, 'lowpass', 1); break;
  }
}

const webVoice: Voice = {
  begin() { const m = Sfx.mix; if (!m) return; bus = m.ctx.createGain(); bus.connect(m.ambient); },
  end() { if (bus) { try { bus.disconnect(); } catch { /* already gone */ } bus = null; } },
  note(layer, t, beat, gain) { if (!bus || !Sfx.mix) return; try { townNote(Sfx.mix, bus, layer, t, beat, gain); } catch { /* audio errors never break the game */ } },
};

export const townSound = new TownPlayer(webVoice);

/** Called once per frame: plays the layers of the people lit while 落星镇 is on screen. */
export function updateTownSound(): void {
  townSound.tick(Sfx.ctx && Sfx.ctx.state === 'running' ? Sfx.ctx.currentTime : null, townSoundOn(game.mode, game.backdrop, Sfx.muted), townLayers(save.flags));
}
