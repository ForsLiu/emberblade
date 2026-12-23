// data/music.json as a zod schema (BACKLOG 173, SPEC M6 13.; put into the game data by logic/schema.ts): eleven loops, each
// a tempo, a scale, a few parts and light drums. logic/music.ts turns them into notes, src/music.ts plays them.
import { z } from 'zod';
import { num } from './schemaBase';
import { Noise, Tone } from './sfxSchema';

/** docs/ART.md 声音's table: 标题, 落星镇, 第一章, 第二章, 首领, 天洞, 你的影子, 深处的井, and the three endings. */
export const TRACKS = ['title', 'town', 'ch1', 'ch2', 'boss', 'hole', 'shadow', 'deep', 'star', 'cut', 'moon'] as const;
/** 管风琴, 羽管键琴, 钟, 低音弦 (bowed, plucked), 哼鸣. */
export const VOICES = ['organ', 'harpsichord', 'bell', 'bass', 'pizz', 'hum'] as const;
export const DRUMS = ['boom', 'tick', 'step'] as const;
/** Semitones above the key note. */
export const MODES: Record<string, number[]> = { dorian: [0, 2, 3, 5, 7, 9, 10], aeolian: [0, 2, 3, 5, 7, 8, 10], harmonic: [0, 2, 3, 5, 7, 8, 11] };
const NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];

/** Semitones of a note name (A4 = 69); NaN for anything else. */
export function pitchOf(n: string): number { const m = /^([A-G]#?)(\d)$/.exec(n), i = m ? NAMES.indexOf(m[1]) : -1; return i < 0 ? NaN : i + 12 * (Number(m![2]) + 1); }
/** The note is one of `scale`'s ("D dorian"). */
export function inScale(n: string, scale: string): boolean { const [key, mode] = scale.split(' '); return !!MODES[mode]?.includes((((pitchOf(n) - NAMES.indexOf(key)) % 12) + 12) % 12); }

/** Beats in a bar. */
export const BAR = 4;
/** [beat it starts, note, beats it lasts] */
const NoteAt = z.tuple([num.min(0), z.string().refine((s) => pitchOf(s) > 0, '不是音名（像 D4、A#3）'), num.positive()]);
/** `tier`: joins from that tier on (落星镇's window light, how deep in the well). */
const Part = z.strictObject({ voice: z.enum(VOICES), vol: num.positive().max(1), tier: num.int().min(1).optional(), notes: z.array(NoteAt).min(1) });
const Track = z.strictObject({ bpm: num.positive(), scale: z.string().refine((s) => /^[A-G]#? \w+$/.test(s) && !!MODES[s.split(' ')[1]], '不认识的调'), bars: num.int().positive(), vol: num.positive().max(4), parts: z.array(Part).min(1).max(4), drums: z.array(z.tuple([num.min(0), z.enum(DRUMS)])).optional() })
  .superRefine((t, ctx) => {
    const end = t.bars * BAR;
    t.parts.forEach((p, i) => p.notes.forEach(([b, n, d], j) => {
      if (b + d > end + 1e-9) ctx.addIssue({ code: 'custom', path: ['parts', i, 'notes', j], message: '超出了这一段的最后一拍' });
      if (!inScale(n, t.scale)) ctx.addIssue({ code: 'custom', path: ['parts', i, 'notes', j], message: `里的 ${n} 不在 ${t.scale} 里` });
    }));
    t.drums?.forEach(([b], i) => { if (b >= end) ctx.addIssue({ code: 'custom', path: ['drums', i], message: '超出了这一段的最后一拍' }); });
  });
/** `partials`: [× the pitch, loudness, wave]; `pluck`: dies away over that many s from the attack on, else held for its beats and let go over `release`. */
const VoiceSpec = z.strictObject({ partials: z.array(z.tuple([num.positive(), num.positive(), z.enum(['sine', 'square', 'sawtooth', 'triangle'])])).min(1), attack: num.positive(), release: num.positive(), pluck: num.positive().optional() });
export const MusicData = z.strictObject({
  /** Seconds one track gives way to the next, a beaten boss's dies away (`win`), the hero's fall cuts it (`stop`). */
  fade: num.positive(), win: num.positive(), stop: num.positive(),
  /** A boss's signature wind-up lowers it by `sig` dB, a pause to `pause` ×; both over `time` s. */
  duck: z.strictObject({ sig: num.max(0), pause: num.min(0).max(1), time: num.positive() }),
  /** 捞星, 探底: the floors its tiers 0, 1, 2 begin on. */
  deep: z.array(num.int().min(1)).min(1),
  voices: z.record(z.enum(VOICES), VoiceSpec), drums: z.record(z.enum(DRUMS), z.array(z.union([Noise, Tone])).min(1)),
  tracks: z.record(z.enum(TRACKS), Track),
});
export type MusicData = z.infer<typeof MusicData>;
export type TrackId = (typeof TRACKS)[number];
export type TrackData = z.infer<typeof Track>;
export type VoiceId = (typeof VOICES)[number];
export type DrumId = (typeof DRUMS)[number];
