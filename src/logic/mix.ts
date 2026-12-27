// The sums behind the sound (BACKLOG 172, SPEC M6 12.), without Web Audio: how loud a volume is, the curve that keeps the
// output from clipping, and a sound effect of data/sfx.json turned into the notes src/audio.ts plays.
import { VOL_MAX, type SfxData, type SfxName, type SfxOpts, type Volumes } from './sfxSchema';

/** One sweep: `v0` → `v1` loudness (a reversed one swells), `f0` → `f1` Hz, `at` s after the start. */
export type Note = { at: number; dur: number; f0: number; f1: number; v0: number; v1: number } & ({ k: 'tone'; wave: OscillatorType } | { k: 'noise'; filter: BiquadFilterType; q: number });
/** What a sweep dies down to. */
const END = 0.001;

/** The gain of volume `v` (0 to 10): 0 is silence. */
export const volGain = (v: number, M: SfxData['mix']): number => Math.pow(Math.min(VOL_MAX, Math.max(0, v)) / VOL_MAX, M.curve);
export const masterGain = (v: number, M: SfxData['mix']): number => volGain(v, M) * M.base;
/** `v` with the numbers of `p` put in (whole, 0 to 10; anything else is left out). */
export function withVolumes(v: Volumes, p: Partial<Volumes>): Volumes {
  const out = { ...v };
  for (const k of Object.keys(out) as (keyof Volumes)[]) { const n = p[k]; if (typeof n === 'number' && Number.isFinite(n)) out[k] = Math.min(VOL_MAX, Math.max(0, Math.round(n))); }
  return out;
}

/** The output for input `x`: itself up to `knee`, then bending over, never past `ceil`. */
export function limit(x: number, M: SfxData['mix']): number {
  const a = Math.abs(x); if (a <= M.knee) return x;
  const room = M.ceil - M.knee; return Math.sign(x) * (M.knee + room * Math.tanh((a - M.knee) / room));
}

/** The sweeps of `parts` (a sound, a drum of data/music.json), `k` × as high. */
export const sweepsOf = (parts: SfxData['sounds'][SfxName]['parts'], k = 1): Note[] => parts.map((p) => 'tone' in p
    ? { k: 'tone', wave: p.wave, at: p.at, f0: p.tone[0] * k, f1: p.tone[1] * k, dur: p.tone[2], v0: p.tone[3], v1: END }
    : { k: 'noise', filter: p.filter, q: p.q, at: p.at, dur: p.noise[0], f0: p.noise[1] * k, f1: p.noise[2] * k, v0: p.noise[3], v1: END });

/** The notes of sound `n`: `step` picks the pitch of its `scale` (the last one from then on), `copy` halves the pitch and turns it round. */
export function notesOf(D: SfxData, n: SfxName, o: SfxOpts = {}): Note[] {
  const S = D.sounds[n], up = S.scale ? S.scale[Math.min(S.scale.length - 1, Math.max(0, o.step ?? 0))] : 1, k = up * (o.copy ? D.copy.pitch : 1) * (o.past ? D.past.pitch : 1);
  const all = sweepsOf(S.parts, k), out = o.past ? all.map((p) => ({ ...p, v0: p.v0 * D.past.vol, v1: p.v1 * D.past.vol })) : all;
  if (!!S.rev === !!o.copy) return out; // (turned round twice is the right way again)
  const T = lengthOf(out);
  return out.map((p) => ({ ...p, at: T - p.at - p.dur, f0: p.f1, f1: p.f0, v0: p.v1, v1: p.v0 }));
}
export const lengthOf = (ns: Note[]): number => Math.max(...ns.map((p) => p.at + p.dur));

/** Loudness gates: blocks of 0.4 s every 0.1 s; those under −70 dBFS are silence, then those 10 dB under the rest are left out (as broadcast loudness is measured, without its ear weighting). */
const BLOCK = 0.4, HOP = 0.1, FLOOR = 1e-7, BELOW = 0.1;
/** How loud `d` is while it sounds, in dBFS (−Infinity: silent): the gaps between far-apart notes do not count. */
export function loudness(d: Float32Array, rate: number): number {
  const n = Math.min(d.length, Math.round(BLOCK * rate)), e: number[] = [];
  for (let i = 0; i + n <= d.length; i += Math.round(HOP * rate)) { let s = 0; for (let j = i; j < i + n; j++) s += d[j] * d[j]; if (s / n > FLOOR) e.push(s / n); }
  const mean = (a: number[]): number => a.reduce((p, q) => p + q, 0) / a.length;
  if (!e.length) return -Infinity;
  const m = mean(e); return 10 * Math.log10(mean(e.filter((x) => x >= m * BELOW)));
}
