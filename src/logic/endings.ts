// 终幕's data (data/endings.json, SPEC M6): so far only `lamps`, the twelve who hold up a lamp, in the order of docs/STORY.md
// 十二个可以点亮的人 (BACKLOG 166); the three endings come with 166b and 167. Checked with zod at startup like story.json.
import { z } from 'zod';
import endings from '../../data/endings.json';
import { PEOPLE } from './story';

export const EndingsSchema = z.object({ lamps: z.array(z.string()).length(12) }).strict();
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
