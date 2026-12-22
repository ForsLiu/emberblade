// 终幕's data (data/endings.json, SPEC M6): `lamps`, the twelve who hold up a lamp, in the order of docs/STORY.md
// 十二个可以点亮的人 (BACKLOG 166); `choice`, the last blow, and `show`, how long each ending plays (BACKLOG 166b, logic/choice.ts);
// the endings' words come with 167. Checked with zod at startup like story.json.
import { z } from 'zod';
import endings from '../../data/endings.json';
import { PEOPLE } from './story';

const num = z.number().positive(), SPOTS = ['hand', 'hollow', 'star'] as const;
/**
 * `choice`: `still` s kneeling down, `quiet` s the hero must let go, `come` s the three take to be there (a blow begun before that does not count); the starlight `dx` px in front of the shadow, `z` px off
 * the floor; the hollow (its whole kneeling body, `heavy`: only a heavy blow counts); its hand, `hits` knocks, open with
 * `shards` 影子碎片; `tie` who takes a blow that finds two as near. `show`: at most 8 s (SPEC M6 8.).
 */
export const EndingsSchema = z.object({
  lamps: z.array(z.string()).length(12),
  choice: z.object({
    still: num, quiet: num, come: num,
    star: z.object({ dx: num, z: z.tuple([num, num]), w: num }).strict(),
    hollow: z.object({ heavy: z.boolean(), w: num, h: num }).strict(),
    hand: z.object({ dx: num, w: num, h: num, hits: z.number().int().positive(), shards: z.number().int().nonnegative() }).strict(),
    tie: z.array(z.enum(SPOTS)).length(3).refine((t) => new Set(t).size === 3),
  }).strict(),
  show: z.object({ star: num.max(8), cut: num.max(8), moon: num.max(8) }).strict(),
}).strict();
export type Endings = z.infer<typeof EndingsSchema>;
export const ENDINGS = endings as Endings;

/** Problems with endings.json (shape, someone unknown or twice, no line for a lamp); empty when usable. */
export function endingsIssues(v: unknown, lines: Record<string, unknown>): string[] {
  const q = EndingsSchema.safeParse(v); if (!q.success) return q.error.issues.map((i) => 'endings.' + i.path.join('.') + ' 不对');
  const L = q.data.lamps, out = L.filter((id) => !PEOPLE[id]).map((id) => `endings.lamps 的 ${id} 不在 people.json 里`);
  if (new Set(L).size !== L.length) out.push('endings.lamps 里有人重复');
  for (const id of L) if (!lines['lamp.' + id]) out.push(`endings.lamps 的 ${id} 没有台词 lamp.${id}`);
  return out;
}
