// What the skill info says of the 刺客's own skills (BACKLOG 282, 284, 285; docs/STORY.md 技能信息（刺客）), every number from the data the fight reads (logic/skillInfo.ts asks).
import { W } from './state';
import { fill, TXT } from './text';
import { faithPower, faithTime } from './damage';
import { heroStats } from './heroStats';
import { takesPassives } from './branch';
import { coatPer, coatTicks, pullCoat, SORTS } from './venom';
import { nestSpec, nextSnap } from './nest';
import { knows } from './absorb';
import { plantOf, rollsOf } from './knifeSets';
import { skillBonus } from './sets';
import { passShare, stabUp } from './ravenGear';
import { netOf, preyArrow, preyBite, smallOf } from './hunterGear';
import { snapBlows, settleMore } from './venomGear';
import type { BranchId, MoveSpec, SkillKey } from './data';

const num = (v: number): string => String(Math.round(v * 10) / 10);
/** Held `time` s with his 信仰 (afflict.ts): a small one, an elite (BACKLOG 305c). */
const held = (time: number): string[] => [1, W.D.status.bind.elite ?? 1].map((q) => String(Math.round(faithTime(time * q, heroStats().fai) * 100) / 100));
/** The blows of skill `k` (`own`) as the 通用防具套 make them (BACKLOG 291): 甩刀's knives on their way back too; 乱刺 without its last stab, the finisher stands for it; 烟雾弹 three times. */
export function setBlows<P extends [string, number, number]>(k: string, own: P[]): (P | ['knife' | 'smoke' | 'bog' | 'pearl' | 'net' | 'snare', number, number])[] {
  if (k === 'detonate') return [...own, ...snapBlows()]; // 毒沼, 毒珠 (BACKLOG 301)
  const N = k === 'beartrap' ? netOf() : null, Q = k === 'arrowRain' ? smallOf() : null; if (N) return [...own, ['net', N.hit.mult, 1]]; if (Q) return [...own, ['snare', Q.hit.mult, 1]]; // 罗网, 灰林猎人 5 件 (BACKLOG 302)
  const P = plantOf(k), O = rollsOf(k), R = skillBonus(k).round; if (O) return [['smoke', O.mult, O.n]]; return [...own.filter(([p]) => !(R && p === 'lastJab')), ...(P ? [['knife', P.hit.mult, 1] as ['knife', number, number]] : [])];
}
/** 烟雾弹, 甩刀, 影步, 锁链钩, 撒沙, 捕兽夹, 箭雨: what else they do. */
export function knifeLines(s: MoveSpec, k: string, b: BranchId | null): string[] {
  const T = TXT.tip, stick = s.hits?.find((h) => h.stick)?.stick;
  return [...(s.smoke ? [T.smokeLost, T.smokeBoss, T.smokeCrit] : []), ...venomLines(s, k, b), ...(stick ? [fill(T.fanStick, { 个数: stick }), fill(T.fanDrop, { 秒: num(W.D.moves.assassin.belt.back) })] : []),
    ...(s.slip ? [T.slipSafe, T.slipPlain] : []), ...(s.imprint ? [fill(T.imprintTime, { 秒: num(s.imprint.time) }), T.imprintJump, T.imprintNew] : []),
    ...(s.chain ? [fill(T.chainShare, { 百分比: num(passShare(s.chain.share) * 100) }), fill(T.chainAlone, { 百分比: num(passShare(s.chain.share) * 100) }), T.chainPull, T.chainStare] : []), ...(s.decoy ? [T.decoyLure, fill(T.decoyHits, { 百分比: num(s.decoy.k * 100) })] : []), ...(s.kill ? [T.killHeavy, T.killLured, T.killNone] : []), /* BACKLOG 294 */ ...(s.hook ? [T.hookSelf] : []), ...(s.hits?.some((h) => h.status === 'blind') ? [...(venomOf(k, b) ? [fill(T.ailTime, { 异常名: T.ails.blind, 秒: num(faithTime(W.D.status.blind.time, heroStats().fai)) })] : []), T.blind, fill(T.blindBoss, { 秒: num(faithTime(W.D.status.blind.boss, heroStats().fai)) })] : []),
    ...venomArtLines(s), ...(s.trap?.hold ? [fill(T.trapHold, { 秒: held(s.trap.hold) }), T.trapBoss, ...(k === 'beartrap' && netOf() ? [fill(T.netHold, { 秒: held(netOf()!.hold) })] : [])] : []), ...(s.trap?.blast ? [T.blastHeavy, T.blastChain, fill(T.blastTime, { 秒: num(s.trap.time) })] : []), ...(s.fire ? [fill(T.fireHeal, { 百分比: num(s.fire.heal * 100) }), T.fireBurn, fill(T.fireTraps, { 秒: num(s.fire.again) })] : []), ...(s.rainOf ? [T.arrowStick, T.arrowNear, ...(k === 'arrowRain' && smallOf() ? [fill(T.smallHold, { 秒: [num(smallOf()!.time), ...held(smallOf()!.hold)] })] : [])] : []), ...(s.brand ? brandLines() : [])];
}
/** 酸液瓶, 麻痹针, 撕裂 (BACKLOG 295). */
function venomArtLines(s: MoveSpec): string[] {
  const T = TXT.tip, S = W.D.status, fai = heroStats().fai;
  return [...(s.acid ? [fill(T.acidBreak, { 百分比: num(Math.min(1, S.break.def * faithPower(fai)) * 100) }), fill(T.acidPool, { 秒: num(s.acid.time) })] : []), ...(s.rend ? [T.rendMore, T.rendFill, fill(T.rendOut, { 次数: s.rend.n })] : []),
    ...(s.hits?.some((h) => h.status === 'numb') ? [fill(T.ailTime, { 异常名: T.ails.numb, 秒: num(faithTime(S.numb.time, fai)) }), fill(T.numb, { 秒: num(S.numb.mob) }), fill(T.numbElite, { 秒: num(S.numb.elite) }), T.numbBoss] : [])];
}
/** 标记箭 (BACKLOG 289). */
function brandLines(): string[] { const T = TXT.tip, C = W.D.branches.hunter.core!.hunt!; return [fill(T.brandUp, { 百分比: num(preyArrow(C.arrow) * 100), 倍数: num(preyBite(C.trap)) }), T.brandWalk, T.brandBack]; }
/** The last line of a trap a 猎人 lays (BACKLOG 289). */
export function preyLine(s: MoveSpec, k: string, b: BranchId | null): string | null { const C = b && s.trap && takesPassives(k, b) ? W.D.branches[b]?.core?.hunt : undefined; return C ? fill(TXT.tip.trapPrey, { 倍数: num(preyBite(C.trap)) }) : null; }
/** The 毒牙's numbers for a skill `k` of branch `b`'s (BACKLOG 288); null: another branch's, or none of theirs. */
const venomOf = (k: string, b: BranchId | null) => (b && takesPassives(k, b) ? W.D.branches[b]?.core?.venom ?? null : null);
/** How many of the five a 毒牙 can put on with what he has learned (BACKLOG 293): the blades' own poison, and one for each of these. */
const sorts = (): number => 1 + ['sand', 'acid', 'numbDart', 'rend'].filter((k) => W.D.skills[k] && knows(k as SkillKey)).length;
/** 蛇吻's layers, the fog, 引爆. */
function venomLines(s: MoveSpec, k: string, b: BranchId | null): string[] {
  const T = TXT.tip, C = venomOf(k, b), coat = Math.max(0, s.rend?.coat ?? 0, ...(s.hits ?? []).map((h) => (h.coat ?? 0))), P = s.snap;
  return [...(C && coat > 1 ? [fill(s.multi && s.hits ? T.lastCoat : T.fangCoat, { 层数: coat })] : []), ...(C && coat ? [fill(T.dot, { 名称: T.parts.coat, 数字: num(coatPer(C, null)), 次数: coatTicks(C) })] : []), ...(C && s.smoke ? [T.smokeFog] : []),
    ...(P ? [fill(T.snapRest, { 百分比: num(settleMore(P.more) * 100) }), T.snapKinds, ...(C ? [fill(T.snapFive, { 倍数: num(C.five.full) })] : []), fill(T.snapHeavy, { 个数: P.heavyAt }), nestSpec() ? T.nestKeeps : T.snapUsed, ...(C?.five.after && !nestSpec() ? [fill(T.snapTaint, { 秒: num(C.five.after) })] : []), ...(nextSnap() ? [fill(TXT.status.awake.tide, { 倍数: num(nextSnap()!) })] : []), ...(sorts() < SORTS.length ? [fill(T.snapFew, { 个数: sorts() })] : [])] : [])];
}
/** … of one of a 毒牙's that hurts: 五毒. */
export function fiveLine(k: string, b: BranchId | null): string | null { const C = venomOf(k, b); return C ? fill(TXT.tip.fiveUp, { 百分比: num(C.five.up * 100) }) : null; }
/** 蛇吻 as a 毒牙 has it puts on layers instead (BACKLOG 288). */
export const coatsOver = (s: MoveSpec, k: string, b: BranchId | null): boolean => !!venomOf(k, b) && !!s.hits?.some((h) => h.coat && h.status);
/** The last lines of a move that draws the 飞刀 out; a 毒牙's leaves poison too (BACKLOG 313). */
export function pullLines(s: MoveSpec, b: BranchId | null): string[] {
  if (!s.hits?.some((h) => h.pull)) return []; const B = b ? W.D.branches[b] : null, C = pullCoat(B ?? null), T = TXT.tip;
  return [fill(B?.core?.hunt ? T.pullArrow : T.pullEach, { 百分比: num((C ?? W.D.moves.assassin.pull).mult * 100) }), ...(C ? [fill(T.pullCoat, { 层数: C.coat })] : [])];
}
/** … of a skill of branch `b`'s that hurts, where that branch has 背刺 (BACKLOG 287). */
export function backLine(k: string, b: BranchId | null): string | null { const C = b ? W.D.branches[b]?.core?.back : undefined; return C && takesPassives(k, b) ? fill(TXT.tip.backUp, { 百分比: num(stabUp(C.up) * 100) }) : null; }
