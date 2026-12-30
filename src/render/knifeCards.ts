// The 刺客's 动作卡 (BACKLOG 286, docs/ART.md 匕首的动作), written as they are there and read by swordCards.ts; run by render/swordPose.ts, as the 剑士's.
// A 匕首 in each hand, the left one on `左`. Besides the marks of the others: `反` held the other way round, `空` no 匕首 in that hand, `翻` the whole body
// turned, `跃` so far off the floor, `没` so far into it, `回` the head looking back, `左握`, `左伸`, `左高` the left hand's own.
import type { MoveSpec } from '../logic/data';
import type { Hero } from '../logic/types';
import { diveOver } from '../logic/knives';
import { hookNow, leaping } from '../logic/shade';
import { setFxOf } from '../logic/setMoves';
import { lookBranch, skillSpec } from '../logic/branch';
import { save } from '../logic/state';
import { card, pose, type Card } from './swordCards';
import type { Run } from './swordArts';

/** From the hand to the point: the guard, then 9 px of blade. */
export const KNIFE = 12;
const lit = (light: Card['light'], c: Card, more: Partial<Card> = {}): Card => ({ ...c, light, own: true, ...more });

export const KNIFE_CARDS: Record<string, Card> = {
  // 普攻 close by: a needle's prick, the other hand from below, both in and torn out
  atk1: lit([[0, 1, 'stab']], card('0.025 握-6,-19 竖0.1 倾-2 沉6 扭-1 腿3/-7 左竖2.5 左握6,-20', '0.06! 刺0 伸14 倾9 沉4 扭1 腿13/-9 左竖2.6 左握-7,-18', '0.10 刺0 伸5 倾4 沉3 扭0.2 腿11/-8 左竖2.6 左握-6,-18')),
  atk2: lit([[0, 2, 'swing', true]], card('0.03 握7,-17 竖0.6 倾5 沉8 扭0.9 腿8/-7 左斜挑1.5 左握6,-9', '0.07! 握-4,-19 竖2.5 倾6 沉3 扭-0.8 腿11/-8 左斜挑0 左握18,-24', '0.09 握-6,-19 竖2.5 倾2 沉1 扭-1 腿10/-7 左斜挑-0.9 左握16,-34', '0.12 握-7,-19 竖2.6 倾-2 沉0 扭-1 腿9/-6 左斜挑-1.5 左握13,-38')),
  atk3: lit([[0, 1, 'stab'], [0, 1, 'stab', true], [2, 3, 'swing'], [2, 3, 'swing', true]], card('0.09 握-3,-17 竖0.05 倾-4 沉9 扭-0.5 腿4/-7 左竖0.1 左握-1,-13', '0.16! 刺0 伸14 倾12 沉5 扭0.1 腿15/-11 左刺0.02 左伸14 左高17', '0.22 刺0 伸12 倾11 沉7 扭0.6 腿15/-11 左刺0.02 左伸13 左高17', '0.27 竖-0.9 伸14 倾-3 沉3 扭0.3 腿11/-8 左竖0.42 左伸14 左高19', '0.33 竖-1.2 伸14 倾-7 沉2 扭0 腿8/-4 提3/0 左竖0.65 左伸13 左高19')),
  // far off: the hand wiped along the belt and flicked; then the other; then both, crossed
  far1: lit([], card('0.03 握-6,-14 竖2.6 空 倾-2 沉4 扭-1 腿4/-6 左竖2.5 左握7,-20', '0.06! 平-0.1 高25 伸14 空 倾5 沉2 扭0.9 腿10/-7 左竖2.6 左握-7,-18', '0.12 平-0.6 高27 伸13 空 倾3 沉1 扭1 腿9/-7 左竖2.6 左握-7,-19')),
  far2: lit([], card('0.03 握8,-19 竖0.6 倾-2 沉2 扭0.9 腿5/-6 左竖-2.5 左握-8,-36 左空', '0.06! 握-5,-18 竖2.5 倾6 沉4 扭-0.9 腿10/-8 左竖0.1 左伸14 左空', '0.12 握-6,-18 竖2.5 倾5 沉4 扭-1 腿10/-7 左竖0.7 左伸13 左空')),
  far3: lit([], card('0.06 握-1,-23 竖-1 空 倾-6 沉5 扭-0.2 腿5/-7 左竖-2 左握7,-26 左空', '0.10! 竖-0.5 伸14 空 倾9 沉5 扭0.3 腿14/-10 左竖0.35 左伸14 左高19 左空', '0.16 竖-0.9 伸14 空 倾6 沉4 扭0.2 腿13/-9 左竖0.8 左伸14 左高19 左空')),
  // 突袭: gone past them low, the blade dragged along; then he looks back
  dash: lit([[1, 2, 'swing']], card('0.03 握-7,-9 竖2.95 倾10 沉10 扭-0.6 腿11/-11 左竖3.0 左握-13,-15', '0.10! 平0 高15 伸12 倾13 沉10 扭0.5 腿15/-14 左竖2.95 左握-13,-15', '0.17 平2.6 高14 伸13 倾11 沉9 扭-0.7 腿14/-12 左竖2.9 左握-11,-17', '0.26 平2.8 高13 伸12 倾1 沉8 扭-1 腿11/-10 左竖2.7 左握-9,-18 回')),
  // 坠刺: the knees up, both blades turned down over his head; down on top of them; then over
  air: { ...lit([], card('0.04 握5,-41 竖1.3 倾-3 沉-1 腿6/2 提13/11 左竖1.5 左握-2,-42', '0.06! 竖0.4 伸14 翻0.7 倾4 沉0 腿-1/-6 提8/11 左竖0.6 左伸14', '0.12 竖0.3 伸14 翻0.95 倾4 沉0 腿-3/-8 提6/10 左竖0.55 左伸14')), air: true },
  over: { ...lit([], card('0.01 握11,-15 竖0.4 翻1 倾5 沉2 腿-2/-6 提10/12 左竖0.6 左握7,-17', '0.08 握9,-13 竖0.6 翻1.9 倾3 沉3 腿3/-2 提12/11 左竖2.4 左握-5,-15', '0.17 竖-0.7 伸13 翻4.2 腿4/-3 提10/8 左竖-2.4 左伸12', '0.25 握12,-13 竖0.4 翻6.28 倾5 沉9 腿9/-9 左竖2.9 左握-9,-14')), air: true },
  // 后跳: a somersault backwards, both blades out as his head is down; one hand on the floor
  back: { ...lit([], card('0.03 握10,-13 竖0.5 倾2 沉10 腿6/-6 左竖2.8 左握-8,-13', '0.09 握6,-22 竖0.2 翻-1.4 倾0 沉3 腿5/1 提12/10 左竖2.9 左握-4,-20', '0.16 竖-0.5 伸14 翻-3.14 倾0 腿4/-3 提7/5 左竖-2.6 左伸13', '0.23 握7,-22 竖0.2 翻-4.9 沉3 腿5/0 提11/9 左竖2.9 左握-5,-20', '0.30 握-9,-24 竖-2.5 翻-6.28 倾5 沉10 扭-0.4 腿9/-10 左竖1.57 左握9,-4 左空')), air: true },
  roll: lit([], card('0.03 握8,-12 竖0.3 倾9 沉10 腿4/-11 左竖2.9 左握-6,-13', '0.15 握8,-12 竖0.3 倾9 沉10 腿4/-4 左竖2.9 左握-6,-13', '0.29 握11,-15 竖0.3 倾6 沉9 扭-1 腿9/-10 左竖2.8 左握-7,-15')),
  // 扫腿: a hand on the floor, the leg once round (the body turns with it); no 匕首
  sweep: { ...lit([], card('0.05 握9,-4 竖1.57 空 倾5 沉11 腿5/-5 左竖2.8 左握-7,-14 左空', '0.10! 握-3,-4 竖1.57 空 倾-5 沉12 腿18/3 提2/0 左竖2.8 左握-8,-18 左空', '0.21 握-3,-4 竖1.57 空 倾-5 沉12 腿18/3 提2/0 左竖2.8 左握-8,-18 左空', '0.27 握11,-21 竖0.5 倾3 沉5 腿7/-6 左竖2.6 左握-7,-18')), whirl: [0.05, 0.21, 1] },
  smoke: lit([], card('0.04 握9,-38 竖-1 空 倾-3 沉-1 腿4/-4 提2/0 左竖2.5 左握6,-21', '0.08! 握12,-10 竖1.4 空 倾8 沉7 腿7/-6 左竖2.7 左握-7,-17', '0.14 握7,-8 竖1.4 空 倾6 沉12 腿8/-8 左竖2.9 左握-8,-10')),
  // 甩刀: far back, then over; his head down, both hands flung out from the chest; on one knee, the hands still open
  knifeFan: lit([], card('0.06 握-9,-30 竖-2.6 空 倾-10 沉6 扭-0.6 腿11/-4 提4/0 左竖-2 左握-11,-24 左空', '0.12 握2,-24 竖0 空 翻-0.7 跃18 倾-3 沉1 腿8/2 提9/6 左竖0 左握-2,-22 左空', '0.20 握5,-25 竖0 空 翻-2.1 跃36 倾0 沉0 腿4/1 提12/10 左竖0 左握3,-22 左空', '0.28! 竖-2.1 伸14 空 翻-3.5 跃40 倾0 沉0 腿3/-3 提8/6 左竖-2.6 左伸14 左空', '0.36 竖-2 伸13 空 翻-5.1 跃24 沉1 腿5/0 提10/8 左竖-2.7 左伸13 左空', '0.43 竖-0.2 伸13 空 翻-6.28 跃0 倾6 沉9 腿6/-6 跪 左竖-2.7 左伸13 左空')),
  // 影步: down into the floor, up out of it with the blade already in
  slipBehind: lit([[2, 3, 'stab']], card('0.02 握7,-20 竖1.4 倾1 沉3 腿3/-3 左竖1.8 左握-6,-20', '0.08 握5,-22 竖1.5 沉5 没1 腿2/-2 左竖1.6 左握-5,-22', '0.11 握-5,-21 竖0.1 倾-1 沉4 没0.5 扭-1 腿4/-4 左竖2.4 左握6,-22', '0.14! 刺0 伸14 倾9 沉4 没0 扭1 腿12/-8 左竖2.6 左握-7,-19', '0.20 刺0 伸9 倾6 沉4 扭0.6 腿11/-8 左竖2.6 左握-7,-19'), { heavy: true }),
  // 影印: a toe to his own shadow, back, and it has not come along; the jump: down into the floor, up out of it over there, low
  imprint: lit([], card('0.04 握-7,-19 竖2.4 倾1 沉3 扭-0.3 腿14/-5 左竖2.7 左握7,-20', '0.08! 握-9,-20 竖2.5 倾-7 沉5 扭-0.6 腿11/-10 左竖2.7 左握9,-24', '0.14 握9,-20 竖0.9 倾-4 沉2 扭0 腿6/-9 左竖2.4 左握-7,-19')),
  imprintJump: lit([], card('0.03 握6,-20 竖1.5 倾2 沉7 腿4/-4 左竖1.6 左握-5,-20', '0.07 握4,-21 竖1.5 沉6 没1 腿2/-2 左竖1.6 左握-4,-21', '0.08! 握4,-21 竖1.5 沉6 没0.9 腿2/-2 左竖1.6 左握-4,-21', '0.12 握8,-22 竖0.6 倾5 沉8 没0.25 扭0.3 腿8/-8 左竖2.6 左握-8,-16', '0.17 握12,-19 竖0.4 倾5 沉7 没0 扭0.3 腿11/-9 左竖2.8 左握-9,-15')),
  // 缚链: the chain drawn taut between his hands, one flat swing, then all of it hauled in to the chest
  linkChain: lit([], card('0.05 握-5,-25 竖-1.2 空 倾-3 沉4 扭-0.7 腿6/-7 左竖1.2 左握9,-24 左空', '0.11 握-13,-23 竖2.6 空 倾-7 沉6 扭-1 腿10/-9 左竖2.6 左握-4,-20 左空', '0.16! 平0 高23 伸14 空 倾9 沉4 扭0.7 腿14/-10 左竖2.7 左握-9,-19 左空', '0.24 平-1.1 高24 伸13 空 倾5 沉4 扭1 腿13/-9 左竖2.7 左握-9,-20 左空', '0.32 握1,-20 竖0 空 倾-11 沉8 扭-0.6 腿14/-6 左竖0 左握6,-21 左空', '0.44 握5,-21 竖0 空 倾-4 沉5 扭-0.2 腿10/-7 左竖0 左握8,-20 左空')),
  // 影分身: his eyes on his feet; the shadow kicked up off the floor; back out of its way
  decoy: lit([], card('0.07 握9,-15 竖1.3 倾6 沉6 扭0.2 腿3/-8 左竖2.7 左握-6,-15', '0.16! 握-9,-22 竖2.5 倾-7 沉2 扭-0.4 腿17/-4 提12/0 左竖2.7 左握9,-27', '0.24 握-8,-20 竖2.4 倾-5 沉4 扭-0.5 腿8/-10 左竖2.6 左握8,-23', '0.36 握10,-19 竖0.9 倾-3 沉3 扭0 腿5/-8 左竖2.5 左握-7,-18')),
  // 影杀: the blades put away; a fist, and he does not move at all; let go; then one is out again and wiped
  shadowKill: lit([], card('0.08 握-6,-15 竖2.8 空 倾1 沉2 扭-0.2 腿4/-5 左竖2.8 左握-8,-15 左空', '0.17 握12,-27 竖-0.4 空 倾0 沉1 扭0.2 腿5/-5 左竖2.8 左握-8,-15 左空', '0.24! 握14,-30 竖-0.4 空 倾-2 沉1 扭0.3 腿5/-5 左竖2.8 左握-8,-15 左空', '0.44 握14,-30 竖-0.4 空 倾-2 沉1 扭0.3 腿5/-5 左竖2.8 左握-8,-15 左空', '0.54 握14,-22 竖0.2 空 倾0 沉1 扭0.2 腿5/-5 左竖2.8 左握-8,-15 左空', '0.66 握12,-22 竖0.2 倾1 沉1 扭0.1 腿5/-5 左竖2.6 左握7,-21 左空')),
  // 影缚: his head down, its head comes up; torn off his feet with one hand; and there they stand, back to back. 影葬: the lamp at his belt up to his mouth, blown out; not a move; then it is lit again
  twinShade: lit([], card('0.12 握9,-17 竖1.6 倾5 沉5 扭0.2 腿4/-6 左竖2.7 左握-7,-16', '0.24 握11,-4 竖1.5 空 倾13 沉11 扭0.4 腿8/-8 左竖2.7 左握-8,-13', '0.32! 握-10,-33 竖-2.4 空 倾-8 沉2 扭-0.7 腿12/-9 左竖2.7 左握-9,-17', '0.40 握-11,-34 竖-2.5 空 倾-8 沉3 扭-0.8 腿12/-9 左竖2.7 左握-9,-17', '0.52 握12,-20 竖0.4 倾-1 沉4 扭0.2 腿10/-8 左竖2.6 左握-9,-17')),
  twinShadeOut: lit([], card('0.10 握6,-14 竖1.5 空 倾3 沉3 扭-0.2 腿5/-6 左竖2.8 左握-8,-15 左空', '0.20 握9,-29 竖1.4 空 倾-2 沉2 扭0 腿5/-6 左竖2.8 左握-8,-15 左空', '0.26 握10,-28 竖1.4 空 倾6 沉3 扭0.2 腿6/-6 左竖2.8 左握-8,-15 左空', '0.40! 握13,-29 竖-0.4 空 倾-1 沉1 扭0.3 腿5/-5 左竖2.8 左握-8,-15 左空', '1.85 握13,-29 竖-0.4 空 倾-1 沉1 扭0.3 腿5/-5 左竖2.8 左握-8,-15 左空', '2.00 握6,-14 竖1.2 空 倾2 沉2 扭0 腿5/-5 左竖2.8 左握-8,-15 左空', '2.14 握10,-19 竖1.2 倾0 沉1 扭0.2 腿4/-4 左竖2.2 左握-8,-18')),
  // 毒巢: both hands to the belt, all five corks out at one pull; the vials high over his head, dashed down at his feet; he straightens up in it. 瘟疫之潮: head down, then both arms thrown wide, leaning back into it; it is by, and his fingers are ready
  nest: lit([], card('0.10 握-5,-15 竖2.6 空 倾6 沉6 扭-0.4 腿6/-6 左竖2.6 左握5,-15 左空', '0.22 握7,-42 竖-0.6 空 倾-7 沉-1 扭-0.2 腿5/-7 左竖-0.8 左握-1,-42 左空', '0.30! 握13,-7 竖1.4 空 倾14 沉10 扭0.4 腿11/-9 左竖1.6 左握6,-6 左空', '0.38 握14,-8 竖1.4 空 倾13 沉11 扭0.4 腿11/-9 左竖1.8 左握3,-7 左空', '0.54 握12,-22 竖0.2 空 倾-1 沉3 扭0.2 腿8/-6 左竖2.6 左握-8,-17 左空')),
  nestOut: lit([], card('0.16 握4,-17 竖1.5 空 倾9 沉7 扭0 腿6/-6 左竖1.5 左握-2,-16 左空', '0.32 握13,-32 竖-0.8 空 倾-9 沉3 扭0 腿10/-9 左竖-2.4 左握-15,-31 左空', '0.40! 握15,-35 竖-0.9 空 倾-12 沉2 扭0 腿11/-10 左竖-2.4 左握-17,-34 左空', '1.80 握15,-36 竖-0.9 空 倾-13 沉3 扭0 腿11/-10 左竖-2.4 左握-17,-35 左空', '2.02 握10,-26 竖-0.4 空 倾2 沉4 扭0.2 腿7/-6 左竖2.6 左握-8,-17', '2.16 握13,-33 竖-0.8 空 倾0 沉2 扭0.3 腿7/-6 左竖2.6 左握-8,-17', '2.34 握13,-33 竖-0.8 空 倾0 沉2 扭0.3 腿7/-6 左竖2.6 左握-8,-17')),
  // 锁链钩: two rounds at his side, off; then hand over hand, or off his own feet
  hookChain: lit([], card('0.03 握9,-29 竖-0.8 空 倾-2 沉3 扭-0.6 腿5/-6 左竖2.6 左握-6,-19', '0.06 握6,-23 竖0.8 空 倾-3 沉4 扭-0.8 腿5/-7 左竖2.6 左握-6,-19', '0.09 握11,-28 竖-0.8 空 倾-4 沉4 扭-1 腿5/-7 左竖2.6 左握-6,-19', '0.12! 握17,-25 竖0 空 倾9 沉3 扭1 腿13/-9 左竖2.8 左握-9,-20', '0.36 握16,-24 竖0 空 倾7 沉3 扭0.8 腿12/-9 左竖2.8 左握-9,-20')),
  // (these two by the time since it caught: hookClock)
  hookHaul: lit([], card('0.001 握17,-25 竖0 空 倾9 沉3 扭1 腿13/-9 左竖2 左握-4,-21 左空', '0.035 握1,-20 竖0 空 倾-9 沉6 扭-0.9 腿12/-6 左竖0 左握18,-27 左空', '0.07 握18,-26 竖0 空 倾-2 沉5 扭0.9 腿12/-6 左竖0 左握0,-20 左空', '0.105 握1,-19 竖0 空 倾-11 沉7 扭-0.9 腿12/-7 左竖0 左握18,-26 左空', '0.14 握17,-25 竖0 空 倾-4 沉6 扭0.7 腿12/-7 左竖0 左握0,-19 左空', '0.18 握6,-20 竖0 空 倾-3 沉5 扭0 腿10/-7 左竖0 左握8,-21 左空')),
  hookSelf: lit([], card('0.001 握17,-25 竖0 空 倾9 沉3 扭1 腿13/-9 左竖2 左握-4,-21 左空', '0.025 握17,-24 竖0 空 倾14 沉2 扭0.3 腿-6/-12 提8/11 左竖0 左握15,-22 左空', '0.12 握16,-24 竖0 空 倾14 沉2 扭0.3 腿-8/-14 提7/11 左竖0 左握14,-22 左空', '0.15 握12,-22 竖0 空 倾2 沉7 腿12/-7 提0/0 左竖2.6 左握-6,-18 左空')),
  // 蛇吻: the elbow far back and high, the blade up behind him like a snake's head; the whole arm out, hooked up; a flick of the wrist
  fang: lit([], card('0.045 握-13,-29 竖-1.9 倾-4 沉9 扭-1 腿10/-10 左竖2.7 左握7,-15', '0.09 握-14,-31 竖-1.6 倾-6 沉10 扭-1 腿10/-11 左竖2.7 左握7,-14', '0.12! 斜挑0.1 高17 伸14 倾14 沉6 扭1 腿16/-12 左竖2.8 左握-9,-16', '0.17 斜挑-0.6 高18 伸14 倾12 沉4 扭1 腿15/-11 左竖2.8 左握-9,-17', '0.22 握17,-31 竖-1.2 倾4 沉2 扭0.6 腿11/-8 左竖2.7 左握-7,-18', '0.27 握16,-19 竖1.1 倾2 沉3 扭0.4 腿10/-8 左竖2.7 左握-7,-18')),
  sand: lit([], card('0.04 握9,-4 竖1.4 空 倾9 沉12 扭0.3 腿8/-8 左竖2.7 左握-6,-12 左空', '0.08! 竖-0.5 伸14 空 倾5 沉2 扭0.9 腿11/-7 左竖2.7 左握-9,-20 左空', '0.13 竖-1.1 伸13 空 倾1 沉0 扭1 腿9/-7 左竖2.7 左握-9,-21 左空', '0.20 握11,-30 竖-1 空 倾-4 沉2 扭0.3 腿5/-8 左竖2.7 左握-6,-18 左空')),
  // 引爆: his face turned away, a hand up, the fingers snapped; he walks on without a look at what comes of it
  detonate: lit([], card('0.05 握7,-19 竖-0.5 空 倾2 沉4 扭-0.6 腿6/-5 左竖2.6 左握-8,-16 回', '0.11 握12,-37 竖-1 空 倾-3 沉3 扭0.2 腿8/-6 左竖2.6 左握-8,-17 回', '0.14! 握15,-34 竖-0.8 空 倾-4 沉1 扭0.5 腿9/-6 左竖2.7 左握-9,-18 回', '0.21 握13,-25 竖-0.2 空 倾1 沉3 扭0.1 腿10/-7 左竖2.6 左握-8,-17', '0.28 握11,-22 竖0.3 倾4 沉4 扭0.2 腿4/-9 左竖2.4 左握-8,-16')),
  // 酸液瓶: the cork out with his teeth; lobbed low from under the arm; a hop back, a hand waved before his nose
  acid: lit([], card('0.05 握8,-33 竖-0.6 空 倾-1 沉3 扭-0.4 腿6/-6 左竖2.6 左握-7,-17', '0.09 握-10,-17 竖2.4 空 倾-5 沉6 扭-1 腿11/-7 左竖2.6 左握6,-20', '0.12! 平-0.2 高17 伸14 空 倾7 沉5 扭0.8 腿13/-9 左竖2.7 左握-8,-18', '0.18 握16,-28 竖-0.6 空 倾-3 沉1 扭0.6 腿6/-6 提6/5 左竖2.7 左握-8,-18', '0.24 握11,-36 竖-0.4 空 倾-6 沉5 扭0.2 腿9/-9 左竖2.7 左握-8,-17', '0.28 握14,-32 竖-0.9 空 倾-6 沉5 扭0.2 腿9/-9 左竖2.7 左握-8,-17', '0.33 握10,-36 竖-0.4 空 倾-5 沉4 扭0.1 腿8/-8 左竖2.7 左握-8,-17')),
  // 麻痹针: the pipe out of his sleeve to his lips; the chest filled, one breath, only the shoulders move; round a finger and away
  numbDart: lit([], card('0.05 握12,-28 竖0 空 倾-2 沉3 扭-0.2 腿8/-7 左竖2.6 左握-8,-17', '0.09 握13,-30 竖0 空 倾-6 沉3 扭-0.4 腿8/-7 左竖2.6 左握-9,-18', '0.12! 握14,-30 竖0 空 倾3 沉3 扭0.2 腿8/-7 左竖2.6 左握-8,-17', '0.18 握14,-29 竖0 空 倾2 沉3 扭0.2 腿8/-7 左竖2.6 左握-8,-17', '0.25 握13,-23 竖-0.8 空 倾1 沉3 扭0 腿7/-7 左竖2.6 左握-8,-17')),
  // 捕兽夹: on one knee, both palms press it in, prise it open; a handful of grass over it, and up backwards
  beartrap: lit([], card('0.06 握12,-12 竖1.5 空 倾7 沉9 腿6/-6 跪 左竖1.5 左握8,-12 左空', '0.14! 握17,-4 竖1.5 空 倾12 沉10 腿6/-6 跪 左竖1.5 左握12,-4 左空', '0.18 握21,-7 竖1.5 空 倾11 沉9 腿6/-6 跪 左竖1.5 左握9,-7 左空', '0.22 握17,-15 竖1.5 空 倾6 沉8 腿6/-6 跪 左竖1.5 左握-5,-10 左空', '0.27 握15,-13 竖1.5 空 倾-3 沉6 腿11/-5 跪0 左竖2.6 左握-7,-16 左空')),
  // 箭雨: three arrows between the fingers; right back, the bow at the sky, all let go; a hand at his brow
  // 营火: down on his heels, the palms rubbed together twice; he blows, and it is up; one hand held over it, and he rises
  campfire: lit([], card('0.08 握10,-14 竖1.5 空 倾6 沉10 腿8/-6 左竖1.5 左握6,-15 左空', '0.16 握7,-15 竖1.5 空 倾6 沉10 腿8/-6 左竖1.5 左握10,-14 左空', '0.24 握10,-14 竖1.5 空 倾4 沉10 腿8/-6 左竖1.5 左握6,-15 左空', '0.3! 握11,-19 竖1.5 空 倾14 沉11 腿8/-6 左竖1.5 左握8,-20 左空', '0.38 握17,-16 竖1.5 空 倾5 沉9 腿8/-6 左竖1.5 左握-3,-12 左空', '0.48 握12,-19 竖1.5 空 倾1 沉4 腿7/-6 左竖1.5 左握-6,-15 左空')),
  // 蓄力射击 with a bow that is not his own (render/hunterArts.ts draws it): let go, a step back
  fullDraw: lit([], card('0.02 握14,-24 竖1.5 空 倾-9 沉8 扭-1 腿13/-10 左竖1.5 左握-5,-24 左空', '0.04! 握16,-24 竖1.5 空 倾-10 沉5 扭0.4 腿12/-12 左竖1.5 左握-13,-26 左空', '0.12 握15,-22 竖1.5 空 倾-6 沉4 扭0.5 腿9/-12 左竖1.5 左握-11,-29 左空', '0.2 握12,-20 竖1.5 空 倾-2 沉3 扭0.2 腿7/-8 左竖1.5 左握-8,-20 左空')),
  arrowRain: lit([], card('0.06 握4,-25 竖-1.1 空 倾-3 沉4 扭-0.5 腿7/-7 左竖-1.1 左握8,-32 左空', '0.12 握-3,-26 竖-1.1 空 倾-8 沉4 扭-1 腿10/-7 左竖-1.1 左握8,-36 左空', '0.14! 握-6,-23 竖-1.1 空 倾-9 沉2 扭-0.8 腿10/-7 左竖-1.1 左握8,-37 左空', '0.27 握-6,-22 竖-1.1 空 倾-8 沉2 扭-0.6 腿10/-7 左竖-1.1 左握8,-36 左空', '0.36 握9,-34 竖-1.1 空 倾-3 沉1 扭0.3 腿6/-6 左竖2.6 左握-6,-19 左空')),
  // 甩刀 called back (巡夜者 5 件, BACKLOG 291): both hands flung open at them, then hauled in to the chest, and they are in them
  call: lit([], card('0.04 竖-0.3 伸14 空 倾7 沉4 扭0.6 腿12/-8 左竖0.3 左伸14 左高22 左空', '0.08! 竖-0.2 伸14 空 倾9 沉5 扭0.7 腿13/-9 左竖0.2 左伸14 左高22 左空', '0.14 握-4,-27 竖-1.8 空 倾-8 沉5 扭-0.6 腿14/-7 左竖-1.8 左握-7,-24 左空', '0.27 握-2,-26 竖-1.6 空 倾-7 沉4 扭-0.4 腿13/-7 左竖-1.6 左握-5,-23 左空', '0.32 握10,-20 竖0.5 倾2 沉4 扭0 腿8/-7 左竖2.6 左握-8,-18')),
  // 灰烬 5 件's finisher (BACKLOG 291): both blades hooked out wide, everybody hauled in on them, both in, both out
  finish: lit([[2, 3, 'stab'], [2, 3, 'stab', true], [3, 4, 'swing'], [3, 4, 'swing', true]], card('0.04 竖-0.7 伸14 倾8 沉4 扭0.5 腿13/-9 左竖0.7 左伸14', '0.08 竖-0.4 伸14 倾10 沉5 扭0.6 腿14/-10 左竖0.5 左伸14', '0.115 握-5,-19 竖0.2 倾-8 沉9 扭-0.5 腿13/-8 左竖0.2 左握-3,-15', '0.15! 刺0 伸14 倾13 沉6 扭0.2 腿16/-11 左刺0.02 左伸14 左高17', '0.21 竖-1.1 伸14 倾-4 沉3 扭0.3 腿12/-8 左竖0.6 左伸14 左高19'), { heavy: true }),
};

/** Four heights, near and left hand by turns: [the plane's angle, the hand's height]. */
const JABS = [[-0.12, 24], [0.1, 21], [0.14, 27], [-0.1, 17]] as const;
/** 乱刺: brow to brow, left and right by turns at the moments its many land (render/swordBeats.ts), a small step ahead at each; the last with both, torn out to the sides. No light of its own: that is the points (render/shade.ts). */
export function jabs(d: MoveSpec, Ts: number[]): Run {
  const low = save.cls === 'assassin' && lookBranch() === 'hunter' ? 8 : 0; // a 猎人's bow, held by the middle: under his chin, its blade goes ahead (BACKLOG 305c)
  const keys: Run['keys'] = [], H = d.hits?.[0], last = H?.t ?? d.dur + 0.05, till = last - 0.05, half = Math.min(0.04, ...Ts.slice(1).map((T, i) => (T - Ts[i]) * 0.45));
  Ts.forEach((T, i) => {
    if (T + half * 0.5 >= till) return; const right = i % 2 === 0, [u, y0] = JABS[i % 4], y = y0 - low, step = i % 4 < 2 ? 1 : -1, arms = (out: boolean): string => (right === out ? `刺${u} 高${y} 伸${out ? 14 : 13}` : '握8,-15 竖0.2'), off = right ? '左竖0.3 左握10,-15' : `左刺${u} 左高${y} 左伸14`;
    if (T - half > (keys.at(-1)?.t ?? 0)) keys.push({ t: T - half, key: pose(`握0,-19 竖0.2 倾11 沉7 扭${right ? -0.6 : 0.4} 腿${8 + step}/-8 左竖0.3 左握3,-18`) });
    keys.push({ t: T, key: pose(`${arms(true)} 倾15 沉6 扭${right ? 0.8 : -0.8} 腿${9 + 2 * step}/-8 ${off}`) });
  });
  if (!H) return { keys, cuts: [] }; // (灰烬 5 件: the finisher comes after it, on a card of its own)
  const K = card('0.89 握-4,-19 竖0.1 倾1 沉9 扭0 腿6/-8 左竖0.15 左握-2,-15', '0.94! 刺0 伸14 倾11 沉5 腿14/-10 左刺0.02 左伸14 左高17', '1.02 竖-2.7 伸13 倾-3 沉2 腿10/-7 左竖2.9 左伸12').keys;
  K.forEach((o) => keys.push({ t: last + o.t - 0.94, key: o.key })); return { keys, cuts: [{ at: last, t0: till, t1: last + 0.08, box: H.box, heavy: true, stab: true }] };
}

/** 撕裂 (BACKLOG 295): both blades held the other way round go in; then torn outward by turns, left and right, at each of its moments `Ts`, the whole trunk thrown after it, further each time; the last with both, crossed and flung apart. */
export function rend(_d: MoveSpec, Ts: number[]): Run {
  const keys: Run['keys'] = [{ t: Math.max(0.01, (Ts[0] ?? 0.1) * 0.6), key: pose('握15,-20 竖1.9 倾12 沉8 扭0.1 腿13/-9 左竖1.7 左握14,-25') }];
  Ts.forEach((T, i) => {
    if (i === Ts.length - 1) { const w = T - 0.045; if (w > keys.at(-1)!.t) keys.push({ t: w, key: pose('握8,-18 竖0.3 倾13 沉9 扭0 腿14/-10 左竖-0.3 左握15,-24') }); keys.push({ t: T, key: pose('竖-1.5 伸14 倾-7 沉3 扭0.5 腿14/-10 左竖2.4 左伸14') }, { t: T + 0.1, key: pose('竖-1.9 伸13 倾-6 沉3 扭0.4 腿13/-9 左竖2.7 左伸13') }); return; }
    const far = Math.min(3, i), s = i % 2 ? 1 : -1; if (i) keys.push({ t: T - 0.05, key: pose(`握14,-20 竖1.7 倾12 沉8 扭${0.3 * s} 腿13/-9 左竖1.6 左握14,-24`) });
    keys.push({ t: T, key: pose(s < 0 ? `握15,-19 竖1.7 倾${2 - far} 沉6 扭-${0.7 + far * 0.1} 腿13/-9 左竖2.6 左握-${8 + far},-${26 + far}` : `握-${7 + far},-${24 + far} 竖2.6 倾${3 - far} 沉6 扭-${0.7 + far * 0.1} 腿14/-9 左竖1.7 左握15,-23`) });
  });
  return { keys, cuts: [] };
}
/** The card of what he is doing now where that is not told by the move's name: a 飞刀 or the 匕首, over somebody in a 坠刺, how the hook has met. */
export function knifeCard(h: Hero, k: string): string {
  const un = skillSpec(k)?.unleash; if (un && h.move?.name === un.name) return `${k}Out`; /* 影葬 (BACKLOG 297) */ const fx = setFxOf(h.move)?.kind; if (fx === 'call' || fx === 'finish') return fx; const n = h.move?.knives; if (n) return n.length > 1 ? 'far3' : k === 'atk2' ? 'far2' : 'far1';
  if (k === 'air' && diveOver(h) !== null) return 'over'; if (k === 'imprint' && leaping(h)) return 'imprintJump'; const H = k === 'hookChain' ? hookNow(h) : null; return H?.m ? (H.self ? 'hookSelf' : 'hookHaul') : k === 'blastTrap' ? 'beartrap' /* the same hands (BACKLOG 296) */ : k;
}
/** The hauling itself on its two cards, s, however long the data makes it. */
const HAUL = 0.14;
/** Once the hook has caught: the time on that card, 0 as it catches, HAUL as they are there; and how much later than that card's the move's own clock is from then on. Null: it has not. */
export function hookClock(h: Hero): { t: number; late: number } | null {
  const H = h.mkey === 'hookChain' ? hookNow(h) : null, drag = h.move?.hook?.drag; if (!H?.m || !drag) return null;
  const on = h.mt - H.at; return { t: Math.max(0.002, on < drag ? on / drag * HAUL : HAUL + on - drag), late: H.at + drag - HAUL };
}
/** Over somebody: the time on that card, by how far over he is. */
export const overClock = (h: Hero): number | null => { const u = diveOver(h); return u === null ? null : 0.011 + u * 0.24; };

const land = pose('握11,-14 竖0.6 倾5 沉10 腿9/-9 左竖1.57 左握8,-4 左空');
/** The states that are no moves (as swordCards.ts STILL): half crouched, the weight on the back foot. */
export const KNIFE_STILL = {
  idle: ['握12,-21 竖0.60 倾2 沉3 腿6/-6 左竖1.80 左握-9,-18', '握12,-20 竖0.66 倾2 沉4 扭-0.2 腿6/-6 左竖1.84 左握-9,-17', '握11,-20 竖0.70 倾2 沉4 扭-0.3 腿6/-6 左竖1.88 左握-8,-17', '握12,-20 竖0.66 倾2 沉4 扭-0.2 腿6/-6 左竖1.84 左握-9,-17'].map((l) => pose(l)),
  walk: pose('握10,-20 竖0.8 倾4 沉5 左竖1.9 左握-9,-17'), run: pose('握-5,-10 竖2.8 倾12 沉7 扭-0.5 左竖3.05 左握-11,-15'), brake: pose('握-9,-24 竖-2.5 倾4 沉10 扭-0.4 腿12/-9 左竖1.57 左握10,-4 左空'),
  jump: { up: pose('握9,-24 竖0.7 倾4 沉0 腿5/0 提12/9 左竖2.5 左握-8,-25'), top: pose('握9,-26 竖0.3 倾3 沉0 腿5/1 提13/12 左竖2.8 左握-9,-28'), fall: pose('竖-0.6 伸12 倾2 腿6/-5 提3/6 左竖-2.5 左伸12'), land, set: land },
  hurt: [pose('握-9,-20 竖2.3 倾-9 沉2 扭-0.8 腿8/-5 左竖-2.4 左握-13,-29 左空'), pose('握-8,-17 竖2.2 倾-5 沉6 扭-0.5 腿8/-7 左竖-0.4 左握11,-24 左空'), pose('握10,-19 竖0.5 倾2 沉5 腿7/-7 左竖2.5 左握-6,-18')],
  air: [pose('竖2.2 伸12 倾-3 腿10/6 提9/6 左竖-0.4 左伸12'), pose('竖2.0 伸11 腿7/2 提7/3 左竖0.4 左伸11'), pose('竖2.4 伸12 倾-2 腿8/3 提10/6 左竖-0.8 左伸12')],
  /** On his side, drawn up, as a cat falls. */ down: pose('握9,-18 竖1.6 倾2 沉2 腿8/3 提6/3 左竖-1.5 左握0,-21'), getup: [pose('握-8,-21 竖-2.4 倾5 沉11 腿9/-8 左竖1.57 左握9,-4 左空 回'), pose('握11,-15 竖0.5 倾4 沉7 扭-0.6 腿8/-8 左竖2.7 左握-8,-15 回')],
};
/** 格挡: the two crossed before his face; a 完美格挡 throws them apart. */
export const KNIFE_GUARD = { up: pose('握8,-16 竖-0.6 倾2 沉4 腿6/-6 左竖-2.4 左握13,-15'), hold: pose('握9,-20 竖-0.85 倾-1 沉4 腿8/-8 左竖-2.25 左握16,-19'), hit: pose('握6,-21 竖-1.0 倾-5 沉6 腿10/-10 左竖-2.1 左握12,-20'), perfect: pose('竖-1.2 伸14 倾4 沉2 扭1 腿11/-7 左竖-2.4 左伸13') };
