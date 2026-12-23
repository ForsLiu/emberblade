// data/keys.json as a zod schema (BACKLOG 174, SPEC M6 14.): the default key codes of every action but the 14 slots of the
// skill bar, which stay in data/skillbar.json. The first code of an action is its main key, the rest are spares.
import { z } from 'zod';

export const FIXED_ACTS = ['left', 'right', 'up', 'down', 'atk', 'jump', 'roll', 'back', 'gear', 'skills', 'pause', 'mute'] as const;
export type FixedAct = (typeof FIXED_ACTS)[number];
export const KeysData = z.strictObject(Object.fromEntries(FIXED_ACTS.map((a) => [a, z.array(z.string().min(1)).min(1)])) as Record<FixedAct, z.ZodArray<z.ZodString>>);

type Issue = { addIssue(i: { code: 'custom'; path: (string | number)[]; message: string }): void };
/** No key does two things (the slots of the skill bar included). */
export function keyChecks(d: { keys: Record<FixedAct, string[]>; skillbar: { keys: string[][] } }, ctx: Issue): void {
  const seen = new Set<string>(d.skillbar.keys.flat());
  for (const a of FIXED_ACTS) for (const c of d.keys[a]) {
    if (seen.has(c)) ctx.addIssue({ code: 'custom', path: ['keys', a], message: `里的键 ${JSON.stringify(c)} 已经有别的动作在用` });
    seen.add(c);
  }
}
