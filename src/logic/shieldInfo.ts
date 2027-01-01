// What the skill info says of a 骑士's 举盾 and of a blow that gives back what is on the shield (BACKLOG 316), and of what he holds the key for (BACKLOG 318; docs/STORY.md M11 技能信息（骑士）). The numbers are the fight's own.
import { fill, TXT } from './text';
import { giftUp } from './gift';
import { lakeTaught } from './absorb';
import { beatHeal, heldTime } from './held';
import { W } from './state';
import { heroStats } from './heroStats';
import { faithPower, faithTime } from './damage';
import { holyCore } from './holy'; import { sinCore, SINS } from './sins';
import { takesPassives } from './branch';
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
/** 破甲斩's cut in their defenses, 审讯锁链's hold (as logic/afflict.ts has them, with the hero's 信仰), what 龙突 ends in (BACKLOG 319). */
export function judgeLines(s: SkillSpec): string[] {
  const S = TXT.tip.shield, K = W.D.status, fai = heroStats().fai, b = s.hits?.[0]; if (!b?.secs && !s.rush) return [];
  const t = faithTime(b?.secs ?? 0, fai); return [...(b?.status === 'break' ? [fill(S.rend, { 百分比: num(Math.min(1, K.break.def * faithPower(fai)) * 100, 1), 秒: num(t) })] : []), ...(s.haul ? [S.haul, fill(S.lock, { 秒: [num(t), num(t * (K.bind.elite ?? 1))] }), S.fast] : []), ...(s.rush ? [S.last] : [])];
}
/** What a 惩戒骑士's blow puts down against whom it strikes, and 惩戒 (BACKLOG 322). `hits`: the skill's blows. */
export function sinLines(hits: MeleeHit[] | undefined, k: string, mine: boolean): string[] {
  const C = mine && takesPassives(k) ? sinCore() : null, S = TXT.tip.shield; if (!C) return []; const b = hits?.[0], pun = hits?.some((h) => h.punish), sin = pun ? 'feeble' : SINS.find((q) => q === b?.status);
  return [...(pun ? [fill(S.punish, { 百分比: num(C.more * 100) })] : []), ...(sin ? [fill(S.sin, { 罪状名: S.sins[sin], 秒: num(faithTime((pun ? undefined : b?.secs) ?? W.D.status[sin].time, heroStats().fai), 1) })] : [])];
}
/** What 圣能 does with skill `k` of a 圣骑士's own, or everybody's: the ray after each blow of one that strikes (the last line). `b`: as that branch has it (BACKLOG 321). */
export function rayLines(s: SkillSpec, k: string, mine: boolean): string[] { const C = mine && takesPassives(k) ? holyCore() : null; return C && s.type ? [fill(TXT.tip.shield.ray, { 百分比: num(C.ray.mult * 100) })] : []; }
/** 重锤's crack; 审判之锤 and 复苏, held down; 祈祷. `k`: as the hero is now (his casting speed); null: by itself. */
export function heldLines(s: SkillSpec, k: string | null): string[] {
  const S = TXT.tip.shield, B = s.beat, t = (k ? heldTime(s, k) : s.held?.full) ?? 0, his = !!k && !!holyCore() && takesPassives(k);
  return [...(s.maul ? [S.split] : []), ...(s.hammer ? [fill(S.hold, { 秒: num(t) }), S.struck, S.full, ...(his ? [S.side] : [])] : []), ...(B ? [fill(S.beat, { 百分比: num(beatHeal(B) * 100), 次数: B.n }), S.beatEnd, ...(his ? [fill(S.beatMore, { 百分比: num(B.holy * faithPower(heroStats().fai) * 100) })] : [])] : []), ...(s.pray ? S.pray : [])];
}
