// data/town.json as a zod schema (split out of logic/schema.ts, which puts it into the game data).
import { z } from 'zod';
import { num } from './schemaBase';

/**
 * 落星镇 picture (BACKLOG 27): window-light tiers as [lit people at least, share of windows lit], 老霍克's patrol
 * [from, to] x, walking speed and how much nearer the viewer his lane is, and the street depth the people stand at.
 */
/** Voices the 落星镇 ambience can play (BACKLOG 35); the synthesis is in src/townAudio.ts. */
export const TOWN_VOICES = ['block', 'anvil', 'bell', 'gear', 'lute', 'hand', 'tin', 'drum', 'page', 'hum', 'chant', 'snore'] as const;
/**
 * One ambience layer (people.json `town.sound` → this key): a voice played at `beats` (s) of every `every` s cycle,
 * the first cycle `at` s after the sound starts; `notes` are the pitches (Hz) per beat, `vol` the loudness (past 1 for noise cut thin by its filter),
 * `len` how long one note sounds (s). `solo` (国王's 祷词, BACKLOG 172, docs/ART.md 环境声): the other layers hold still while it sounds.
 */
const TownSound = z.object({ voice: z.enum(TOWN_VOICES), every: num.positive(), at: num.min(0), beats: z.array(num.min(0)).min(1),
  notes: z.array(num.positive()).optional(), vol: num.positive().max(4), len: num.positive(), solo: z.boolean().optional() })
  .refine((p) => p.beats.every((b) => b < p.every), '每拍都要在一圈之内（小于 every）')
  .refine((p) => Math.max(...p.beats) + p.len < p.every, '最后一拍要在一圈之内响完（小于 every）');
export const TownData = z.object({ sounds: z.record(z.string(), TownSound), tiers: z.array(z.tuple([num.int().min(0), num.min(0).max(1)])).min(1)
  .refine((t) => t[0]?.[0] === 0 && t.every((r, i) => i === 0 || r[0] > t[i - 1][0]), '要从 0 人开始、人数从小到大排'), patrol: z.tuple([num, num]), walk: num.min(0), y: num, lane: num });
