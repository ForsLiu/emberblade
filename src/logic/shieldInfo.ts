// What the skill info says of a 骑士's 举盾 and of a blow that gives back what is on the shield (BACKLOG 316), and of what he holds the key for (BACKLOG 318; docs/STORY.md M11 技能信息（骑士）). The numbers are the fight's own.
import { fill, TXT } from './text';
import { giftUp } from './gift';
import { lakeTaught } from './absorb';
import { beatHeal, heldTime } from './held';
import type { MeleeHit, SkillSpec } from './data';

const num = (v: number, d = 2): string => String(Number(v.toFixed(d)));
/** 举盾: `open` s of it are 完美, `cd` its cooldown. */
export function raisedLines(g: NonNullable<SkillSpec['guard']>, open: number, cd: number): string[] {
  const T = TXT.tip, S = T.shield;
  return [fill(S.perfect, { 秒: num(open, 1) }), ...(g.throwBack ? [S.back] : []), fill(T.guardTake, { 百分比: num(g.take * 100, 1) }), S.give, fill(S.keep, { 百分比: num(g.gift!.keep * 100, 1) }), fill(S.cold, { 秒: num(g.gift!.time) }), T.guardBack, ...(g.faces ? [S.turn] : []), ...(lakeTaught() ? [S.slow] : []), fill(S.cd, { 秒: num(cd, 1) })];
}
/** A blow's: how long it leaves them dizzy; what goes out with it. `mine`: as the hero is now. */
export function blowLines(hits: MeleeHit[] | undefined, mine: boolean): string[] {
  const S = TXT.tip.shield, d = hits?.find((h) => h.daze)?.daze, up = mine ? giftUp({ hits }) : 0;
  return [...(d ? [fill(S.daze, { 秒: [num(d.mob), num(d.elite)] })] : []), ...(hits?.some((h) => h.gift) ? [up ? fill(S.gift, { 百分比: num(up * 100, 0) }) : S.none] : [])];
}
/** 重锤's crack; 审判之锤 and 复苏, held down. `k`: as the hero is now (his casting speed); null: by itself. */
export function heldLines(s: SkillSpec, k: string | null): string[] {
  const S = TXT.tip.shield, B = s.beat, t = (k ? heldTime(s, k) : s.held?.full) ?? 0;
  return [...(s.maul ? [S.split] : []), ...(s.hammer ? [fill(S.hold, { 秒: num(t) }), S.struck, S.full] : []), ...(B ? [fill(S.beat, { 百分比: num(beatHeal(B) * 100), 次数: B.n }), S.beatEnd] : [])];
}
