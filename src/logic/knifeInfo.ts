// What the skill info says of the 刺客's own skills (BACKLOG 282, 284, 285; docs/STORY.md 技能信息（刺客）), every number from the data the fight reads (logic/skillInfo.ts asks).
import { W } from './state';
import { fill, TXT } from './text';
import { faithTime } from './damage';
import { heroStats } from './heroStats';
import { takesPassives } from './branch';
import type { BranchId, MoveSpec } from './data';

const num = (v: number): string => String(Math.round(v * 10) / 10);
/** 烟雾弹, 甩刀, 影步, 锁链钩, 撒沙, 捕兽夹, 箭雨: what else they do. */
export function knifeLines(s: MoveSpec): string[] {
  const T = TXT.tip, stick = s.hits?.find((h) => h.stick)?.stick;
  return [...(s.smoke ? [T.smokeLost, T.smokeBoss, T.smokeCrit] : []), ...(stick ? [fill(T.fanStick, { 个数: stick }), fill(T.fanDrop, { 秒: num(W.D.moves.assassin.belt.back) })] : []),
    ...(s.slip ? [T.slipSafe, T.slipPlain] : []), ...(s.imprint ? [fill(T.imprintTime, { 秒: num(s.imprint.time) }), T.imprintJump, T.imprintNew] : []), ...(s.hook ? [T.hookSelf] : []), ...(s.hits?.some((h) => h.status === 'blind') ? [T.blind, fill(T.blindBoss, { 秒: num(faithTime(W.D.status.blind.boss, heroStats().fai)) })] : []),
    ...(s.trap ? [T.trapHold, T.trapBoss] : []), ...(s.rainOf ? [T.arrowStick, T.arrowNear] : [])];
}
/** The last line of a move that draws the 飞刀 out. */
export const pullLine = (s: MoveSpec): string | null => (s.hits?.some((h) => h.pull) ? fill(TXT.tip.pullEach, { 百分比: num(W.D.moves.assassin.pull.mult * 100) }) : null);
/** … of a skill of branch `b`'s that hurts, where that branch has 背刺 (BACKLOG 287). */
export function backLine(k: string, b: BranchId | null): string | null { const C = b ? W.D.branches[b]?.core?.back : undefined; return C && takesPassives(k, b) ? fill(TXT.tip.backUp, { 百分比: num(C.up * 100) }) : null; }
