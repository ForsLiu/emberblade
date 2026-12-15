// 落星镇 ambience voices (BACKLOG 35): synthesized with Web Audio like the sound effects, no files. Every note goes
// through one bus, so leaving town or muting cuts the notes already scheduled.
import { W, game, save } from './logic/state';
import { TownPlayer, townLayers, townSoundOn, type Voice } from './logic/townSound';
import { Sfx } from './audio';
import { fxRandom } from './logic/rng';

let bus: GainNode | null = null;

function tone(t: number, f0: number, f1: number, dur: number, vol: number, type: OscillatorType): void {
  const c = Sfx.ctx!, o = c.createOscillator(), g = c.createGain();
  o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(bus!); o.start(t); o.stop(t + dur + 0.02);
}
function noise(t: number, dur: number, f0: number, f1: number, vol: number, type: BiquadFilterType, q: number): void {
  const c = Sfx.ctx!; if (!Sfx.nb) return;
  const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
  s.buffer = Sfx.nb; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(Math.max(40, f1), t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(f); f.connect(g); g.connect(bus!); s.start(t, fxRandom() * 0.5); s.stop(t + dur + 0.02);
}

const webVoice: Voice = {
  begin() { const c = Sfx.ctx; if (!c || !Sfx.master) return; bus = c.createGain(); bus.gain.value = 1; bus.connect(Sfx.master); },
  end() { if (bus) { try { bus.disconnect(); } catch { /* already gone */ } bus = null; } },
  note(layer, t, beat) {
    const p = W.D.town.sounds[String(layer)]; if (!bus || !Sfx.ctx || !p) return;
    const v = p.vol, hz = p.notes?.length ? p.notes[beat % p.notes.length] : 0;
    try {
      switch (p.voice) {
        // 老霍克's watch clapper: a hollow knock
        case 'block': tone(t, hz || 1100, (hz || 1100) * 0.97, 0.08, v, 'sine'); noise(t, 0.03, 2600, 2000, v * 0.5, 'bandpass', 6); break;
        // 布鲁诺 at the anvil: a ringing strike
        case 'anvil': tone(t, hz || 1300, hz || 1300, 0.4, v, 'triangle'); tone(t, (hz || 1300) * 2.76, (hz || 1300) * 2.76, 0.22, v * 0.35, 'sine'); noise(t, 0.04, 5000, 3500, v * 0.7, 'highpass', 1); break;
        // 蒂莉's calling, as a little bell
        case 'bell': tone(t, hz || 1568, hz || 1568, 0.6, v, 'sine'); tone(t, (hz || 1568) * 2.01, (hz || 1568) * 2.01, 0.3, v * 0.3, 'sine'); break;
        // 哈罗德's gears: tiny ticks
        case 'gear': noise(t, 0.025, 3200, 2800, v, 'bandpass', 9); break;
        // 芬恩's lute: plucked strings
        case 'lute': tone(t, hz || 330, hz || 330, 0.7, v, 'triangle'); tone(t, (hz || 330) * 2, (hz || 330) * 2, 0.3, v * 0.3, 'sine'); break;
        // 莉拉's hand drum
        case 'hand': tone(t, hz || 240, (hz || 240) * 0.6, 0.16, v, 'sine'); noise(t, 0.05, 1600, 900, v * 0.6, 'bandpass', 1.5); break;
        // 格林 banging tin
        case 'tin': noise(t, 0.14, 2400, 1700, v, 'bandpass', 12); tone(t, 880, 860, 0.14, v * 0.3, 'square'); break;
        // 艾米 turning pages: a soft paper swish
        case 'page': noise(t, 0.16, 5200, 2400, v, 'bandpass', 2); break;
        // 玛格 humming at night under the beacon: a soft sine tune
        case 'hum': tone(t, hz || 392, hz || 392, 0.45, v, 'sine'); break;
        // the king's evening prayer: a low held note
        case 'chant': tone(t, hz || 147, (hz || 147) * 0.99, 1.2, v, 'sine'); tone(t, (hz || 147) * 1.5, (hz || 147) * 1.5, 1.0, v * 0.3, 'sine'); break;
        // 赛琳娜's dragon snoring on the gate (BACKLOG 118): a very low breath that swells and falls
        case 'snore': noise(t, 1.4, hz ? hz * 2.5 : 180, hz ? hz * 4.5 : 320, v, 'lowpass', 2); tone(t, hz || 70, (hz || 70) * 1.15, 1.2, v * 0.4, 'sine'); break;
        // 托比's drum at the town gate
        case 'drum': tone(t, hz || 110, 48, 0.28, v, 'sine'); noise(t, 0.1, 700, 120, v * 0.6, 'lowpass', 1); break;
      }
    } catch { /* audio errors never break the game */ }
  },
};

export const townSound = new TownPlayer(webVoice);

/** Called once per frame: plays the layers of the people lit while 落星镇 is on screen. */
export function updateTownSound(): void {
  townSound.tick(Sfx.ctx && Sfx.ctx.state === 'running' ? Sfx.ctx.currentTime : null, townSoundOn(game.mode, game.backdrop, Sfx.muted), townLayers(save.flags));
}
