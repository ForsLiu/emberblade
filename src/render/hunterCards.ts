// The 猎人's 动作卡 (BACKLOG 289, docs/ART.md 动作卡：猎人), beside those of knifeCards.ts. 握 is where the hand on the middle of the bow is, the angle the way its upper half points
// (竖-1.57: upright); 左握 the other hand, on the string or beside the first. Of the 刺客's other moves he has the same cards, the bow for the 匕首 in his right hand.
import type { MoveSpec } from '../logic/data';
import { skillSpec } from '../logic/branch';
import { card, pose, type Card } from './swordCards';

const lit = (light: Card['light'], c: Card, more: Partial<Card> = {}): Card => ({ ...c, light, own: true, ...more });
export const HUNT_CARDS: Record<string, Card> = {
  // 射箭: up before his eye, let go, the hand already at the quiver; the second lower, across the body, the hand dropped to the hip
  bow1: lit([], card('0.04 握14,-28 竖-1.57 倾-2 沉3 扭-0.5 腿8/-7 左竖0 左握3,-28 左空', '0.07 握15,-28 竖-1.57 倾-3 沉3 扭-0.6 腿9/-7 左竖0 左握1,-28 左空', '0.08! 握16,-28 竖-1.42 倾1 沉3 扭0.1 腿9/-7 左竖0 左握-6,-28 左空', '0.14 握16,-27 竖-1.35 倾2 沉3 扭0.2 腿9/-7 左竖0 左握-8,-34 左空')),
  bow2: lit([], card('0.04 握13,-23 竖-1.2 倾3 沉6 扭-0.6 腿10/-8 左竖0 左握2,-22 左空', '0.07 握15,-23 竖-1.15 倾3 沉6 扭-0.7 腿11/-8 左竖0 左握0,-22 左空', '0.08! 握16,-23 竖-0.95 倾5 沉6 扭0.2 腿11/-8 左竖0 左握-7,-19 左空', '0.14 握16,-22 竖-0.9 倾5 沉5 扭0.3 腿10/-8 左竖0 左握-9,-13 左空')),
  // 满弓: he sits back into it, the bow a half circle; it is let go and the fur on his shoulders flies
  bow3: lit([], card('0.08 握14,-29 竖-1.57 倾-4 沉5 扭-0.7 腿11/-8 左竖0 左握2,-29 左空', '0.20 握15,-30 竖-1.57 倾-9 沉9 扭-1 腿13/-10 左竖0 左握-6,-30 左空', '0.22! 握18,-29 竖-1.3 倾5 沉4 扭0.6 腿13/-9 左竖0 左握-13,-31 左空', '0.32 握16,-25 竖-1.0 倾3 沉4 扭0.6 腿11/-8 左竖0 左握-11,-35 左空')),
  // the blades at its ends, as a short staff: the upper one in, the lower one up, then all of it in with a twist and out
  bowJab: lit([[0, 1, 'stab']], card('0.025 握1,-20 竖0.1 倾-2 沉6 扭-0.8 腿4/-7 左竖0 左握-6,-17 左空', '0.06! 刺0 伸12 高22 倾9 沉4 扭0.8 腿13/-9 左竖0 左握4,-20 左空', '0.10 刺0 伸7 高21 倾5 沉3 扭0.3 腿11/-8 左竖0 左握0,-19 左空')),
  bowRip: lit([[0, 2, 'swing']], card('0.03 握3,-15 竖1.5 倾4 沉8 扭-0.5 腿8/-7 左竖0 左握-3,-20 左空', '0.07! 竖0.2 伸12 倾6 沉3 扭0.4 腿11/-8 左竖0 左握2,-19 左空', '0.09 竖-0.8 伸12 倾3 沉1 扭0.8 腿10/-7 左竖0 左握0,-20 左空', '0.12 竖-1.4 伸11 倾-1 沉0 扭1 腿9/-6 左竖0 左握-1,-21 左空')),
  bowTwist: lit([[0, 1, 'stab'], [2, 3, 'swing']], card('0.09 握-3,-18 竖0.05 倾-4 沉9 扭-0.8 腿4/-7 左竖0 左握-10,-17 左空', '0.16! 刺0 伸14 倾12 沉5 扭0.6 腿15/-11 左竖0 左握6,-20 左空', '0.22 刺0.12 伸12 倾11 沉7 扭0.9 腿15/-11 左竖0 左握4,-18 左空', '0.27 竖-0.9 伸12 倾-3 沉3 扭0.3 腿11/-8 左竖0 左握2,-22 左空', '0.33 竖-1.45 伸12 倾-7 沉2 扭0 腿8/-4 提3/0 左竖0 左握0,-22 左空')),
  // 标记箭: the string tied on with his teeth, a step, straight out; two fingers to his lips, and he waves it over
  brand: lit([], card('0.05 握11,-19 竖-1.57 倾1 沉3 扭-0.4 腿5/-6 左竖0 左握7,-32 左空', '0.11 握15,-29 竖-1.57 倾-4 沉4 扭-0.7 腿11/-8 左竖0 左握0,-29 左空', '0.14! 握18,-29 竖-1.45 倾7 沉3 扭0.6 腿16/-10 左竖0 左握-8,-29 左空', '0.20 握12,-20 竖-1.4 倾0 沉2 扭0 腿10/-7 左竖0 左握8,-31 左空', '0.27 握11,-20 竖-1.45 倾-1 沉2 扭-0.3 腿8/-7 左竖0 左握13,-36 左空')),
  // 蓄力射击: the bow's foot on the floor and his own against it; let go he is thrown back a step, the wood still humming
  bowFull: lit([], card('0.02 握15,-20 竖-1.57 倾-10 沉9 扭-1 腿15/-10 左竖0 左握-7,-21 左空', '0.04! 握17,-21 竖-1.42 倾-11 沉6 扭0.4 腿14/-13 左竖0 左握-14,-24 左空', '0.08 握16,-22 竖-1.66 倾-9 沉5 扭0.5 腿11/-14 左竖0 左握-13,-28 左空', '0.12 握16,-22 竖-1.46 倾-7 沉4 扭0.5 腿10/-13 左竖0 左握-11,-30 左空', '0.2 握13,-20 竖-1.57 倾-2 沉3 扭0.2 腿7/-8 左竖0 左握-8,-20 左空')),
  // 围猎: two fingers to his mouth, a breath, the whistle with his head thrown back; an open hand after it. 终猎: down on a knee, the bow set across before him, all of him back on the string, down to the floor; it throws him over
  hunt: lit([], card('0.12 握12,-19 竖-1.5 倾4 沉5 扭0.1 腿6/-6 左竖0 左握6,-28 左空', '0.26 握11,-19 竖-1.5 倾-3 沉3 扭-0.3 腿7/-6 左竖0 左握7,-27 左空', '0.30! 握12,-20 竖-1.4 倾-9 沉1 扭-0.5 腿9/-7 左竖0 左握3,-29 左空', '0.44 握12,-20 竖-1.4 倾-8 沉1 扭-0.5 腿9/-7 左竖0 左握3,-29 左空', '0.56 握13,-20 竖-1.5 倾3 沉3 扭0.3 腿9/-7 左竖0 左握16,-30 左空')),
  huntOut: lit([], card('0.18 握13,-22 竖-1.3 倾6 沉10 扭0.2 腿10/-9 左竖0 左握8,-18 左空', '0.40 握15,-29 竖-1.57 倾2 沉8 扭-0.2 腿14/-9 左竖0 左握9,-27 左空', '0.80 握16,-30 竖-1.57 倾-7 沉9 扭-0.8 腿15/-9 左竖0 左握-3,-26 左空', '1.16 握18,-30 竖-1.57 倾-22 沉14 扭-1.1 腿19/-9 提4/0 左竖0 左握-22,-17 左空', '1.20! 握19,-31 竖-1.42 倾-22 沉11 扭0.4 腿18/-11 左竖0 左握-24,-24 左空', '1.30 握15,-28 竖-1.7 倾-13 沉6 扭0.5 腿13/-13 左竖0 左握-14,-30 左空', '1.66 握13,-15 竖-1.2 倾9 沉12 扭0.2 腿13/-12 左竖0 左握9,-7 左空', '1.90 握12,-18 竖-1.4 倾5 沉8 扭0.1 腿9/-8 左竖0 左握4,-14 左空', '2.14 握12,-20 竖-1.57 倾1 沉2 扭0.1 腿5/-6 左竖0 左握-7,-18 左空')),
  // 箭雨: right back, the bow at the sky, a handful let go; a hand at his brow to see them come down
  bowRain: lit([], card('0.06 握8,-33 竖-2.3 倾-3 沉4 扭-0.5 腿7/-7 左竖0 左握3,-25 左空', '0.12 握8,-38 竖-2.65 倾-8 沉4 扭-1 腿10/-7 左竖0 左握-1,-25 左空', '0.14! 握9,-39 竖-2.6 倾-9 沉2 扭-0.8 腿10/-7 左竖0 左握-6,-21 左空', '0.27 握9,-37 竖-2.5 倾-8 沉2 扭-0.6 腿10/-7 左竖0 左握-7,-20 左空', '0.36 握12,-20 竖-1.6 倾-3 沉1 扭0.3 腿6/-6 左竖0 左握8,-34 左空')),
};
const NEAR: Record<string, string> = { atk1: 'bowJab', atk2: 'bowRip', atk3: 'bowTwist', arrowRain: 'bowRain', fullDraw: 'bowFull' };
/** 蓄力射击 held (BACKLOG 296): just begun, drawn full; without the wood in their hands for anybody else. */
export const BOW_HELD = [pose('握14,-19 竖-1.57 倾-1 沉5 扭-0.4 腿13/-8 提3/0 左竖0 左握5,-20 左空'), pose('握16,-20 竖-1.57 倾-12 沉9 扭-1 腿16/-10 提4/0 左竖0 左握-11,-21 左空')] as const;
/** The card of a 猎人's move `d` of key `k` where he has his own. */
export const huntCard = (k: string, d: MoveSpec | null): string | null => (d?.knives ? { atk1: 'bow1', atk2: 'bow2', atk3: 'bow3' }[k] ?? null : NEAR[k] ?? (k === 'brand' ? k : k === 'hunt' ? (d?.name === skillSpec(k)?.unleash?.name ? 'huntOut' : k) : null));

/** At rest he leans on the bow, its foot on the floor, and listens. */
export const HUNT_IDLE = ['握12,-20 竖-1.57 倾1 沉2 扭0.1 腿5/-6 左竖0 左握-7,-18 左空', '握12,-20 竖-1.56 倾1 沉3 扭0.1 腿5/-6 左竖0 左握-7,-17 左空', '握12,-20 竖-1.55 倾2 沉3 扭0 腿5/-6 左竖0 左握-7,-17 左空', '握12,-20 竖-1.56 倾1 沉3 扭0.1 腿5/-6 左竖0 左握-7,-17 左空'].map((l) => pose(l));
export const HUNT_WALK = pose('握9,-18 竖-0.9 倾3 沉3 左竖0 左握-8,-17 左空'), HUNT_RUN = pose('握-3,-15 竖-0.25 倾11 沉6 扭-0.4 左竖0 左握-11,-17 左空');
/** 格挡: the bow held across before him, both hands on it. */
export const HUNT_GUARD = { up: pose('握10,-18 竖-0.9 倾2 沉4 腿6/-6 左竖0 左握7,-13 左空'), hold: pose('握13,-21 竖-1.25 倾-1 沉4 腿8/-8 左竖0 左握11,-14 左空'), hit: pose('握9,-21 竖-1.35 倾-5 沉6 腿10/-10 左竖0 左握7,-14 左空'), perfect: pose('竖-0.7 伸14 倾4 沉2 扭1 腿11/-7 左竖0 左握6,-20 左空') };
