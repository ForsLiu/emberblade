// The base classes (data/classes.json; the 新游戏 class panel, BACKLOG 43, docs/STORY.md M3 用的文案·新游戏选职业) and what
// belongs to each (BACKLOG 201): its branches, the weapon it starts with, its masters in the 训练场. Nothing here reads
// the save; "the hero's class" is logic/heroClass.ts.
import { z } from 'zod';
import classes from '../../data/classes.json';
import people from '../../data/people.json';
import story from '../../data/story.json';
import { BRANCH_IDS } from './branchSchema';

const s = z.string().min(1);
/**
 * The masters of a class: where each stands in the 训练场 (people.json id → [x, y], left to right); `keys` starts their
 * line keys in story.json (`m3.ulf`, `m3.ulf.why`, `m3.pick.ulf`); `wait` / `ready`: the line said on coming in while
 * 拜师 cannot happen yet / can (said by its speaker).
 */
const Masters = z.object({ at: z.record(s, z.tuple([z.number(), z.number()])), keys: s, wait: s, ready: s }).strict();
/** What a class may still have closed (`shut`, SPEC M8 4.): the 训练场 and its masters, 百星井, chapter two, the 镜湖 and what comes after it. */
const Shut = z.enum(['train', 'well', 'ch2', 'lake']);
/**
 * `open`: can be picked on 新游戏; `"dev"` only with ?dev. `branches`: its own (data/branches.json); `weapon`: index into
 * `equipment` of the weapon a new character holds (none: the class is not made yet); `atk`: what its blows and weapons go by
 * (left out: 物理攻击; `mag`: 魔法攻击 and 智力, BACKLOG 246); `shut`: the doors not made yet.
 */
export const ClassesSchema = z.array(z.object({ id: s, name: s, line: s, open: z.union([z.boolean(), z.literal('dev')]), branches: z.array(z.enum(BRANCH_IDS)), weapon: z.number().int().min(0).optional(), atk: z.enum(['phys', 'mag']).optional(), masters: Masters.optional(), shut: z.array(Shut).optional() })).min(1)
  .refine((l) => new Set(l.map((c) => c.id)).size === l.length, '职业 id 重复')
  .refine((l) => l.some((c) => c.open === true), '至少要有一个能选的职业')
  .refine((l) => { const b = l.flatMap((c) => c.branches); return new Set(b).size === b.length; }, '一个分支只能属于一个职业')
  .refine((l) => l.every((c) => !c.open || c.weapon !== undefined), '能选的职业要写 weapon（开局的武器）');
export type ClassInfo = z.infer<typeof ClassesSchema>[number];
export type ClassMasters = z.infer<typeof Masters>;

/** The bundled file, unchecked: main.ts validates it with `classIssues` before starting. */
export const CLASSES = classes as unknown as ClassInfo[];

/** Problems with classes.json (its masters: people and lines that exist, too); empty when usable. */
export function classIssues(c: unknown): string[] {
  const r = ClassesSchema.safeParse(c);
  if (!r.success) return r.error.issues.map((i) => 'classes' + (i.path.length ? '.' + i.path.join('.') : '') + ' 不对：' + i.message);
  const out: string[] = [], P = people as Record<string, unknown>, L = story.lines as Record<string, unknown>;
  for (const { id, masters: M } of r.data) if (M) {
    for (const who of Object.keys(M.at)) {
      if (!P[who]) out.push(`classes.${id}.masters.at.${who} 不在 people.json 里`);
      for (const k of [`${M.keys}.${who}`, `${M.keys}.${who}.why`, `${M.keys}.pick.${who}`]) if (!L[k]) out.push(`classes.${id}.masters 的台词 ${k} 在 story.lines 里没有`);
    }
    for (const k of [M.wait, M.ready]) if (!L[k]) out.push(`classes.${id}.masters 的台词 ${k} 在 story.lines 里没有`);
  }
  return out;
}

/** True for a class that can be confirmed on the panel: `open: true`, or `"dev"` on a page opened with ?dev (`dev`). */
export const canPick = (id: string, dev = false, list: ClassInfo[] = CLASSES): boolean => list.some((c) => c.id === id && (c.open === true || (dev && c.open === 'dev')));

/** The class a save should hold: its own when it names a known class, else the first open one (old saves: 剑士). */
export function fixCls(cls: unknown, list: { id: string; name?: string; line?: string; open: boolean | 'dev' }[] = CLASSES): string {
  return typeof cls === 'string' && list.some((c) => c.id === cls) ? cls : (list.find((c) => c.open === true) ?? list[0]).id;
}
/** Class `id`'s data (an unknown id: the class `fixCls` gives). */
export const classOf = (id: unknown): ClassInfo => { const k = fixCls(id); return CLASSES.find((c) => c.id === k)!; };
/** What class `cls` strikes with, and which attack its weapons give (growth.json `slots`: `weapon`, or `staff`). */
export const atkType = (cls: unknown): 'phys' | 'mag' => classOf(cls).atk ?? 'phys';
/** Class `cls` has not got through this door yet (SPEC M8 4.): its button is greyed and says 后续版本. */
export const isShut = (cls: unknown, what: z.infer<typeof Shut>): boolean => !!classOf(cls).shut?.includes(what);
/** The masters of class `cls`; none while its 训练场 is shut. */
export const mastersOf = (cls: unknown): ClassMasters | undefined => (isShut(cls, 'train') ? undefined : classOf(cls).masters);
