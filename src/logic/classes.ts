// The five base classes on the 新游戏 class panel (BACKLOG 43, docs/STORY.md M3 用的文案·新游戏选职业); only open ones can be picked.
import { z } from 'zod';
import classes from '../../data/classes.json';

const s = z.string().min(1);
export const ClassesSchema = z.array(z.object({ id: s, name: s, line: s, open: z.boolean() })).min(1)
  .refine((l) => new Set(l.map((c) => c.id)).size === l.length, '职业 id 重复')
  .refine((l) => l.some((c) => c.open), '至少要有一个能选的职业');
export type ClassInfo = z.infer<typeof ClassesSchema>[number];

/** The bundled file, unchecked: main.ts validates it with `classIssues` before starting. */
export const CLASSES = classes as ClassInfo[];

/** Problems with classes.json; empty when usable. */
export function classIssues(c: unknown): string[] {
  const r = ClassesSchema.safeParse(c);
  return r.success ? [] : r.error.issues.map((i) => 'classes' + (i.path.length ? '.' + i.path.join('.') : '') + ' 不对：' + i.message);
}

/** True for a class that can be confirmed on the panel (`open: true`). */
export const canPick = (id: string, list: ClassInfo[] = CLASSES): boolean => list.some((c) => c.id === id && c.open);

/** The class a save should hold: its own when it names a known class, else the first open one (old saves: 剑士). */
export function fixCls(cls: unknown, list: ClassInfo[] = CLASSES): string {
  return typeof cls === 'string' && list.some((c) => c.id === cls) ? cls : (list.find((c) => c.open) ?? list[0]).id;
}
