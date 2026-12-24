// 背景音乐 (BACKLOG 173, SPEC M6 13., docs/ART.md 声音) without Web Audio: which loop belongs to where the player is, how far
// it is lowered, and the notes of a stretch of time. src/music.ts plays them.
import { game, save, W } from './state';
import { BAR, pitchOf, type DrumId, type MusicData, type TrackData, type TrackId, type VoiceId } from './musicSchema';
import { sigWind } from './camera';
import { rooms } from './rooms';
import { townTier } from './town';

/** A note at `t` s from the start of the track, `dur` s long. */
export type MusicNote = { t: number; vol: number } & ({ voice: VoiceId; hz: number; dur: number } | { drum: DrumId });

export const beatSecs = (T: TrackData): number => 60 / T.bpm;
export const trackSecs = (T: TrackData): number => T.bars * BAR * beatSecs(T);
/** Every note beginning in [from, to) s, the track going round and round; `tier`: which parts have joined. */
export function notesIn(T: TrackData, from: number, to: number, tier: number): MusicNote[] {
  const out: MusicNote[] = [], b = beatSecs(T), len = trackSecs(T);
  for (let k = Math.max(0, Math.floor(from / len)); k * len < to; k++) {
    const add = (beat: number, n: (t: number) => MusicNote): void => { const t = k * len + beat * b; if (t >= from && t < to) out.push(n(t)); };
    for (const p of T.parts) if ((p.tier ?? 0) <= tier) for (const [at, n, d] of p.notes) add(at, (t) => ({ t, voice: p.voice, hz: 440 * 2 ** ((pitchOf(n) - 69) / 12), dur: d * b, vol: p.vol }));
    for (const [at, drum] of T.drums ?? []) add(at, (t) => ({ t, drum, vol: 1 }));
  }
  return out.sort((p, q) => p.t - q.t);
}

/** The loop for where the player is now, or null for none; `out`: s the one before takes to die away. */
export function musicNow(D: MusicData = W.D.music): { track: TrackId | null; tier: number; out: number } {
  const on = (track: TrackId | null, tier = 0, out = D.fade): { track: TrackId | null; tier: number; out: number } => ({ track, tier, out });
  if (game.mode === 'title') return game.skyEnd ? on(game.skyEnd) : game.backdrop === 'town' ? on('town', townTier(save)) : on('title');
  const c = game.choice;
  if (c) return c.end ? on(c.end) : on(null, 0, D.win); // 三处亮起来: the one long note (logic/choice.ts heldNow) is all there is
  if (game.mode === 'over' || W.hero?.dead) return on(null, 0, D.stop);
  if (game.mode === 'result') return on(null);
  if (game.gate || game.lake) return on('ch2');
  if (game.dojo || game.train || game.yard) return on('ch1');
  const w = game.well, ch = W.D.dungeons[game.dungeon].chapter, last = game.room === rooms().length - 1, b = game.boss;
  if (b && last) return b.dead ? on(null, 0, D.win) : on(b.bid === 'shadow' && !w ? 'shadow' : 'boss');
  if (w) return w.mode === 'rogue' ? on('ch1') : on('deep', D.deep.filter((d) => w.d >= d).length - 1);
  return on(ch === 1 ? 'ch1' : ch === 2 ? 'ch2' : 'hole');
}
/** × its loudness: lowered while a boss winds up its signature move, and while paused. */
export function musicDuck(D: MusicData = W.D.music): number {
  return (game.mode === 'pause' ? D.duck.pause : 1) * (game.mode !== 'title' && sigWind() ? 10 ** (D.duck.sig / 20) : 1);
}

/** What makes the sound: `start` a track (fading in), `end` it (fading out over `out` s), a note at `t` on the audio clock, how loud. */
export interface MusicVoice { start(track: TrackId, t: number): void; end(out: number): void; note(n: MusicNote, t: number): void; duck(k: number): void }

/** Keeps the right loop going, its notes handed over a little ahead of the audio clock. */
export class MusicPlayer {
  track: TrackId | null = null;
  duck = 1;
  /** Notes handed over since the page loaded. */
  notes = 0;
  /** When the track began, and up to where its notes are out (s on the audio clock). */
  private t0 = 0; private upTo = 0;
  constructor(private voice: MusicVoice, private look = 0.3) {}

  /** `now`: the audio clock, null with none; `on` false: silent (muted, or turned down to nothing). */
  tick(now: number | null, on: boolean, want = musicNow(), duck = musicDuck()): void {
    const next = now !== null && on ? want.track : null;
    if (next !== this.track) { if (this.track) this.voice.end(want.out); this.track = next; if (next) { this.t0 = this.upTo = now! + 0.05; this.voice.start(next, now!); } }
    if (duck !== this.duck) { this.duck = duck; this.voice.duck(duck); }
    if (!next || now === null) return;
    const a = Math.max(this.upTo, now), b = now + this.look; if (b <= a) return; // (a page hidden for a while goes on from where it would be)
    for (const n of notesIn(W.D.music.tracks[next], a - this.t0, b - this.t0, want.tier)) { this.voice.note(n, this.t0 + n.t); this.notes++; }
    this.upTo = b;
  }
}
