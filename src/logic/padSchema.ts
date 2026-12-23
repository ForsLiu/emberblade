// data/pad.json as a zod schema (BACKLOG 175, SPEC M6 15.): the fixed layout of a gamepad. The numbers are the buttons of the
// browser's standard layout; `dead` is how far the stick goes before it counts and `run` from where the hero runs; `faces` is
// X, Y, B, A, the order the slots of a group are in: with the group's `hold` button down they press those slots of the skill
// bar. `menu`: 按下 and 返回, how far the stick goes to move the focus (or to pick on the 换剑 panel), and how many
// seconds until a held direction repeats, first and then each time.
import { z } from 'zod';

export const PAD_ACTS = ['atk', 'jump', 'roll', 'back', 'pause', 'skills'] as const;
export type PadAct = (typeof PAD_ACTS)[number];
/** The four directions of the cross in the standard layout, not to be used for anything else. */
export const CROSS = { up: 12, down: 13, left: 14, right: 15 } as const;
const btn = z.number().int().min(0).max(11), share = z.number().gt(0).lt(1);
export const PadData = z.strictObject({
  dead: share, run: share,
  buttons: z.strictObject(Object.fromEntries(PAD_ACTS.map((a) => [a, btn])) as Record<PadAct, typeof btn>),
  faces: z.array(btn).length(4),
  groups: z.array(z.strictObject({ hold: btn, slots: z.array(z.number().int().min(0)).min(1).max(4) })).min(1),
  menu: z.strictObject({ ok: btn, no: btn, /** a long list a page back, on (BACKLOG 183b) */ page: z.tuple([btn, btn]), flick: share, first: z.number().positive(), next: z.number().positive() }),
});
export type PadLayout = z.infer<typeof PadData>;

type Issue = { addIssue(i: { code: 'custom'; path: (string | number)[]; message: string }): void };
/** No button does two things, and every slot of the skill bar can be pressed one way. */
export function padChecks(d: { pad: PadLayout; skillbar: { keys: string[][] } }, ctx: Issue): void {
  const P = d.pad, bad = (path: (string | number)[], message: string): void => ctx.addIssue({ code: 'custom', path: ['pad', ...path], message });
  const used = Object.values(P.buttons), holds = P.groups.map((g) => g.hold);
  if (new Set(used).size !== used.length) bad(['buttons'], '里有两个动作用了同一个键');
  if (new Set(P.faces).size !== P.faces.length) bad(['faces'], '里有重复的键');
  if (new Set(holds).size !== holds.length || holds.some((h) => used.includes(h) || P.faces.includes(h))) bad(['groups'], '里按住的键（hold）重复了，或者已经有别的动作在用');
  if (P.menu.ok === P.menu.no) bad(['menu'], '里按下（ok）和返回（no）是同一个键');
  if (new Set([P.menu.ok, P.menu.no, P.buttons.pause, P.buttons.skills, ...P.menu.page]).size !== 6) bad(['menu', 'page'], '里翻页的键和别的键重复了');
  if (P.run <= P.dead) bad(['run'], '要比 dead 大');
  const slots = P.groups.flatMap((g) => g.slots).sort((a, b) => a - b);
  if (slots.length !== d.skillbar.keys.length || slots.some((s, i) => s !== i)) bad(['groups'], `里的格子（slots）要把技能栏 0 到 ${d.skillbar.keys.length - 1} 每格写一次`);
}
