// How loud the game's sounds come out (BACKLOG 172): the same mixer and synthesis as in the game, rendered into a buffer
// instead of the speakers. Used by the tests and `__game.loud`; the game itself never calls it.
import { W } from './logic/state';
import { makeRng } from './logic/rng';
import { TownPlayer } from './logic/townSound';
import { lengthOf, loudness, notesOf, withVolumes } from './logic/mix';
import type { HeldName, SfxName, SfxOpts, Volumes } from './logic/data';
import { makeMixer, playSfx, startHeld } from './audio';
import { townNote } from './townAudio';
import { notesIn, trackSecs } from './logic/music';
import { playMusicNote } from './music';
import type { TrackId } from './logic/musicSchema';

/**
 * What to render: one sound effect, a held sound, a `track` of music with its parts up to `tier` (once through), or 落星镇 with `layers` lit (`only`: these of them are let through).
 * `vol` changes the default volumes, `raw` leaves the limiter out, `span` [from, to] s is the stretch measured.
 */
export interface LoudOpts { sfx?: SfxName; step?: number; copy?: boolean; held?: HeldName; track?: TrackId; tier?: number; layers?: number[]; only?: number[]; secs?: number; vol?: Partial<Volumes>; raw?: boolean; span?: [number, number] }
/** dBFS: the highest sample, and the loudness while it sounds (logic/mix.ts loudness); −Infinity for silence. `at`: when each note of 落星镇 begins, by layer. */
export interface Loud { peak: number; loud: number; at: Record<number, number[]> }

const RATE = 44100;
export async function measure(o: LoudOpts): Promise<Loud> {
  const D = W.D.sfx, so: SfxOpts = { step: o.step, copy: o.copy }, at: Loud['at'] = {};
  const secs = o.secs ?? (o.sfx ? lengthOf(notesOf(D, o.sfx, so)) + 0.1 : o.layers ? 20 : o.track ? trackSecs(W.D.music.tracks[o.track]) : 4);
  const T = o.track ? W.D.music.tracks[o.track] : null;
  const ctx = new OfflineAudioContext(1, Math.ceil(secs * RATE), RATE), m = makeMixer(ctx, withVolumes(D.mix.vol, o.vol ?? {}), D, makeRng(172), !o.raw);
  if (o.sfx) playSfx(m, D, o.sfx, so, 0);
  if (o.held) startHeld(m, D, o.held);
  if (T) for (const n of notesIn(T, 0, secs, o.tier ?? 9)) playMusicNote(m, m.music, n, n.t, T.vol);
  if (o.layers) {
    const p = new TownPlayer({ begin() {}, end() {}, note(l, t, b, k) { if (t >= secs) return; (at[l] ??= []).push(t); if (!o.only || o.only.includes(l)) townNote(m, m.ambient, l, t, b, k); } });
    for (let t = 0; t < secs; t += 0.1) p.tick(t, true, o.layers);
  }
  const d = (await ctx.startRendering()).getChannelData(0), s = o.span ?? [0, secs], cut = d.subarray(Math.floor(s[0] * RATE), Math.ceil(s[1] * RATE));
  let peak = 0; for (const x of cut) peak = Math.max(peak, Math.abs(x));
  return { peak: 20 * Math.log10(peak), loud: loudness(cut, RATE), at };
}
