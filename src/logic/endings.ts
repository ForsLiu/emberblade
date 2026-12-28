// 终幕's data (data/endings.json, SPEC M6): `lamps`, the twelve who hold up a lamp, in the order of docs/STORY.md
// 十二个可以点亮的人 (BACKLOG 166); `choice`, the last blow, and `show`, how long each ending plays (BACKLOG 166b, logic/choice.ts);
// `star`, `cut`, `moon`, each ending's words, and `world`, 世界记得的事, after any of them (BACKLOG 167). Checked with zod at startup like story.json.
import { z } from 'zod';
import endings from '../../data/endings.json';
import { save, type Save } from './state';
import { BRANCH_IDS } from './branchSchema';
import { heroName, PEOPLE } from './story';
import { fill, lampCount } from './text';

const num = z.number().positive(), SPOTS = ['hand', 'hollow', 'star'] as const;
/** What a sentence of the endings can ask of the save: who was lit, all twelve or not, the cage smashed, the 大主教's three questions heard out, 雷纳德 left alone in his three seconds, any fall; or (BRANCH_IDS) whether that is the branch. */
const IFS = ['king', 'tilly', 'allLit', 'someLit', 'cage', 'heard', 'waited', 'fell', 'neverFell'] as const;
type If = (typeof IFS)[number];
const isBranch = (v: string): v is (typeof BRANCH_IDS)[number] => (BRANCH_IDS as readonly string[]).includes(v);
const Page = z.array(z.union([z.string().min(1), z.object({ if: z.enum([...IFS, ...BRANCH_IDS]), say: z.string().min(1) }).strict()])).min(1), Pages = z.array(Page).min(1);
const Words = z.object({ title: z.string().min(1), pages: Pages }).strict();
/**
 * `choice`: `still` s kneeling down, `quiet` s the hero must let go, `come` s the three take to be there (a blow begun before that does not count), `look` s the hero stands before the camera goes over to them again (BACKLOG 183b); the starlight `dx` px in front of the shadow, `z` px off
 * the floor; the hollow (its whole kneeling body, `heavy`: only a heavy blow counts); its hand, `hits` knocks, open with
 * `shards` 影子碎片; `tie` who takes a blow that finds two as near. `show`: at most 8 s (SPEC M6 8.).
 */
export const EndingsSchema = z.object({
  lamps: z.array(z.string()).length(12),
  choice: z.object({
    still: num, quiet: num, come: num, look: num, /** a 魔法师's 飞弹 strikes them only this near him, px (BACKLOG 270) */ near: num,
    star: z.object({ dx: num, z: z.tuple([num, num]), w: num }).strict(),
    hollow: z.object({ heavy: z.boolean(), w: num, h: num }).strict(),
    hand: z.object({ dx: num, w: num, h: num, hits: z.number().int().positive(), shards: z.number().int().nonnegative() }).strict(),
    tie: z.array(z.enum(SPOTS)).length(3).refine((t) => new Set(t).size === 3),
  }).strict(),
  show: z.object({ star: num.max(8), cut: num.max(8), moon: num.max(8) }).strict(),
  star: Words, cut: Words, moon: Words, world: Pages,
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

/** The people of the twelve lit in save `s`, in the order of docs/STORY.md. */
export const litOf = (s: Save = save): string[] => ENDINGS.lamps.filter((id) => s.flags.rescued[id]);
const holds: Record<If, (s: Save) => boolean> = {
  king: (s) => !!s.flags.rescued.king, tilly: (s) => !!s.flags.rescued.tilly,
  allLit: (s) => litOf(s).length === ENDINGS.lamps.length, someLit: (s) => litOf(s).length < ENDINGS.lamps.length,
  cage: (s) => s.flags.cage_broken, heard: (s) => s.flags.augustine_heard >= 3, waited: (s) => s.flags.reynard_waited === true,
  fell: (s) => s.forgotLog.length > 0, neverFell: (s) => !s.forgotLog.length,
};
/** The pages of ending `end` for save `s`: its own, then 世界记得的事; a sentence whose condition fails is left out, a page with none left too. */
export function endingPages(end: 'star' | 'cut' | 'moon', s: Save = save): string[][] {
  const v = { 人数: lampCount(litOf(s).length), 次数: s.forgotLog.length, 名字: heroName() };
  return [...ENDINGS[end].pages, ...ENDINGS.world]
    .map((p) => p.filter((l) => typeof l === 'string' || (isBranch(l.if) ? s.branch === l.if : holds[l.if](s))).map((l) => fill(typeof l === 'string' ? l : l.say, v)))
    .filter((p) => p.length > 0);
}
