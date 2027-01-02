// What the skill info says of a 骑士's 举盾 and of a blow that gives back what is on the shield (BACKLOG 316), and of what he holds the key for (BACKLOG 318; docs/STORY.md M11 技能信息（骑士）). The numbers are the fight's own.
import { sentenceSpec } from './sentence';
import { fill, TXT } from './text';
import { giftUp } from './gift';
import { lakeTaught } from './absorb'; import { fellsShown } from './judgeGear';
import { beatHeal, heldTime } from './held';
import { W } from './state';
import { heroStats } from './heroStats';
import { faithPower, faithTime, heroUp, plainDmg } from './damage';
import { holyCore } from './holy'; import { glowHeal } from './sanctum'; import { sinCore, SINS } from './sins';
import { takesPassives } from './branch'; import { leaks, nightNow } from './night';
import type { SkillInfo } from './skillInfo';
import type { MeleeHit, MoveSpec, SkillSpec } from './data';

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
/** 焚罪, 威压, 处刑 (BACKLOG 331). `mine`: as the hero is now; 处刑 counts nothing in anybody else's hand. */
export function sinArtLines(s: SkillSpec, mine: boolean): string[] {
  const S = TXT.tip.shield, F = W.D.status.fear, { sinFire: K, burst: B, fells } = s, b = s.hits?.[0]; if (B?.blast.status === 'fear') { const t = faithTime(F.time, heroStats().fai); return S.fear.map((l) => fill(l, { 秒: [num(t), num(t * F.elite)] })); }
  return [...(K ? [...S.sinFire.slice(0, 1), mine && sentenceSpec() ? S.sinFireAll : S.sinFire[1]].map((l) => fill(l, { 百分比: num(K.more * 100) })) : []), ...(b?.sin && fells && !(mine && !sinCore()) ? [fill(S.verdict[0], { 百分比: num((b.sin / (b.mult ?? 1)) * 100, 0) }), fill(S.verdict[1], { 百分比: num(((mine ? fellsShown(fells.box) : fells.box) / W.D.branches.judge.core!.sins!.box.max) * 100) })] : [])];
}
/** What a 惩戒骑士's blow puts down against whom it strikes, and 惩戒 (BACKLOG 322). `hits`: the skill's blows. */
export function sinLines(hits: MeleeHit[] | undefined, k: string, mine: boolean): string[] {
  const C = mine && takesPassives(k) ? sinCore() : null, S = TXT.tip.shield; if (!C) return []; const b = hits?.[0], pun = hits?.some((h) => h.punish), sin = pun ? (hits!.some((h) => h.punish === true) ? 'feeble' : undefined) : SINS.find((q) => q === b?.status);
  return [...(pun ? [fill(S.punish, { 百分比: num(C.more * 100) })] : []), ...(sin ? [fill(S.sin, { 罪状名: S.sins[sin], 秒: num(faithTime((pun ? undefined : sin === 'bind' || sin === 'fear' ? W.D.status[sin].count /* held or not (BACKLOG 329) */ : b?.secs) ?? W.D.status[sin].time, heroStats().fai), 1) })] : [])];
}
/** What 圣能 does with skill `k` of a 圣骑士's own, or everybody's: the ray after each blow of one that strikes (the last line). `b`: as that branch has it (BACKLOG 321). */
export function rayLines(s: SkillSpec, k: string, mine: boolean): string[] { const C = mine && takesPassives(k) ? holyCore() : null; return C && s.type && !s.ground /* (the floor's own light brings none) */ ? [fill(TXT.tip.shield.ray, { 百分比: num(C.ray.mult * 100) })] : []; }
/** 重锤's crack; 审判之锤 and 复苏, held down; 祈祷. `k`: as the hero is now (his casting speed); null: by itself. */
export function heldLines(s: SkillSpec, k: string | null): string[] {
  const S = TXT.tip.shield, B = s.beat, t = (k ? heldTime(s, k) : s.held?.full) ?? 0, his = !!k && !!holyCore() && takesPassives(k);
  return [...(s.maul ? [S.split] : []), ...(s.hammer ? [fill(S.hold, { 秒: num(t) }), S.struck, S.full, ...(his ? [S.side] : [])] : []), ...(B ? [fill(S.beat, { 百分比: num(beatHeal(B) * 100), 次数: B.n }), S.beatEnd, ...(his ? [fill(S.beatMore, { 百分比: num(B.holy * faithPower(heroStats().fai) * 100) })] : [])] : []), ...(s.pray ? S.pray : []), ...lightLines(s)];
}
/** 圣光护盾, 圣域, 光之冲锋 (BACKLOG 330). */
function lightLines(s: SkillSpec): string[] {
  const S = TXT.tip.shield, { ward: A, ground: G, trail: P } = s;
  return [...(A ? [fill(S.ward[0], { 百分比: num(A.holy / A.hp * 100, 0) }), ...S.ward.slice(1), S.bursts] : []), ...(G ? S.ground.map((l) => fill(l, { 百分比: num(glowHeal(G) * 100) })) : []), ...(P ? S.trail.map((l) => fill(l, { 秒: num(P.time) })) : [])];
}
/** 化身 (BACKLOG 323): what it makes of him; 开匣 and any other burst that is a 重击. */
export function nightLines(s: Pick<MoveSpec, 'burst'>): string[] {
  const C = sinCore()?.night ?? W.D.branches.judge.core!.sins!.night, T = TXT.tip.shield, K = s.burst; if (!K) return [];
  return [...(K.night ? T.night.map((l, i) => fill(l, { 百分比: num((i ? C.big - 1 : C.up) * 100), 个数: i === 3 ? num(leaks(C), 1) : W.D.moves.knight.nightOpen.cost })) : []), ...(K.blast.heavy ? [T.bursts] : [])];
}
/** 举盾's key while he is the 夜罚者: what 开匣 says of itself, in place of 举盾's words; null: he has his shield. */
export function openInfo(): SkillInfo | null {
  if (!nightNow()?.on) return null; const K = W.D.moves.knight.nightOpen, T = TXT.tip, key = 'nightOpen', mult = K.burst!.blast.mult!, dmg = plainDmg(mult, 'phys', heroUp(null, key)), part = T.parts.openBox;
  const say = [fill(T.head, { 派别: W.D.branches.judge.name, 类别: T.cats.punish, 类型: T.phys }), fill(T.one, { 部分: part, 倍率: num(mult * 100, 1), 数字: dmg }), ...nightLines(K), ...sinLines([K.burst!.blast as never], key, true), fill(T.shield.night[5], { 个数: K.cost }), fill(T.cd, { 秒: num(K.cd) })];
  return { name: K.name, lines: say.map((text) => ({ text })), parts: [{ part, mult, n: 1, dmg }], mp: 0, hp: 0, cd: K.cd, armor: null, inv: null };
}
