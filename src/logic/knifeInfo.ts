// What the skill info says of the 刺客's own skills (BACKLOG 282, 284; docs/STORY.md 技能信息（刺客）), every number from the data the fight reads (logic/skillInfo.ts asks).
import { W } from './state';
import { fill, TXT } from './text';
import type { MoveSpec } from './data';

const num = (v: number): string => String(Math.round(v * 10) / 10);
/** 烟雾弹, 甩刀, 影步, 锁链钩: what else they do. */
export function knifeLines(s: MoveSpec): string[] {
  const T = TXT.tip, stick = s.hits?.find((h) => h.stick)?.stick;
  return [...(s.smoke ? [T.smokeLost, T.smokeBoss, T.smokeCrit] : []), ...(stick ? [fill(T.fanStick, { 个数: stick }), fill(T.fanDrop, { 秒: num(W.D.moves.assassin.belt.back) })] : []),
    ...(s.slip ? [T.slipSafe, T.slipPlain] : []), ...(s.hook ? [T.hookSelf] : [])];
}
/** The last line of a move that draws the 飞刀 out. */
export const pullLine = (s: MoveSpec): string | null => (s.hits?.some((h) => h.pull) ? fill(TXT.tip.pullEach, { 百分比: num(W.D.moves.assassin.pull.mult * 100) }) : null);
