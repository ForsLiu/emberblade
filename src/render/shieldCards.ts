// The 骑士's 动作卡 (BACKLOG 315 to 320, docs/ART.md 剑盾的动作, 动作卡：剑盾), written as they are there and read by swordCards.ts; run by render/swordPose.ts, as the 剑士's. The sword in his
// right hand goes as the 剑士's does; the shield on the left arm has words of its own: `盾` where its middle is, `面` how much of its face is seen (over 1: nearer to us), `转` turned so far in the
// picture; `背` on his back, both hands free, `踩` flat under his feet. What a card says of it holds until the next word of it.
import { card, pose, type Card, type STILL } from './swordCards';
import type { GUARD } from './swordSkills';

const own = (c: Card, more: Partial<Card> = {}): Card => ({ ...c, own: true, ...more });
/** No light of a blade: what strikes is the shield, or has a light of its own (render/held.ts, render/drill.ts). */
const dark = (c: Card): Card => own(c, { light: [] });

export const SHIELD_CARDS: Record<string, Card> = {
  // 普攻: the shield a push ahead, then short and straight down; out flat from behind it, the shield opening; the sword away, all of him behind its face
  atk1: own(card('0.05 竖4.3 伸6 倾-3 沉2 扭-0.7 腿5/-6 盾15,-23 面0.8', '0.085 竖5.75 伸12 倾3 沉3 扭0 腿9/-8 盾11,-21', '0.11! 竖6.28 伸13 倾6 沉4 扭0.3 腿11/-9 盾5,-19', '0.16 竖7.0 伸12 倾7 沉6 扭0.4 腿11/-9 盾3,-18'), { light: [[1, 3, 'swing']] }),
  atk2: own(card('0.06 平-2.1 高22 伸5 倾2 沉6 扭0.9 腿6/-7 盾10,-21 面1', '0.12! 平0 高22 伸14 倾6 沉3 扭0 腿11/-9 盾2,-21 面0.8', '0.17 平1.9 高20 伸12 倾3 沉2 扭-1 腿9/-8 盾-5,-23 面0.6')),
  atk3: dark(card('0.12 握-10,-18 竖2.9 倾-6 沉9 扭0.7 腿5/-8 盾6,-20 面1', '0.17 握-9,-19 竖2.9 倾3 沉6 扭-0.2 腿11/-11 盾14,-23 面0.9', '0.20! 握-9,-23 竖2.9 倾11 沉4 扭-1 腿16/-13 盾26,-26 面0.85', '0.28 握-9,-22 竖2.9 倾10 沉5 扭-1 腿17/-11 盾25,-25 面0.85', '0.42 握-8,-20 竖2.7 倾3 沉5 扭-0.4 腿11/-8 盾13,-19 面0.9')),
  // 冲锋: his chin on the rim, the legs under him going (render/swordPose.ts); then the shield flung up and out, the heels dug in
  dash: dark(card('0.04 握-9,-17 竖2.9 倾10 沉7 扭-0.8 腿9/-10 盾15,-25 面0.75', '0.28! 握-10,-18 竖2.9 倾13 沉6 扭-1 腿13/-12 盾20,-25 面0.75', '0.33 握-9,-18 竖2.8 倾4 沉5 扭-1 腿14/-9 盾23,-36 面0.8 转-0.6', '0.40 握-9,-18 竖2.7 倾-4 沉5 扭-0.8 腿14/-7 盾15,-41 面0.8 转-1.1')),
  // 坠盾: both feet on it; it jumps off the floor and he is down beside it, catching it
  air: { ...dark(card('0.05 竖-1.3 伸10 倾0 沉5 腿5/-5 提6/6 盾0,-2 踩', '0.12! 竖-0.9 伸12 倾4 沉11 腿6/-6 提6/6 盾0,-3 踩', '0.19 竖-0.6 伸11 倾1 沉1 腿4/-5 提7/5 盾9,-9 面0.5 转0.9', '0.27 握-8,-20 竖2.5 倾4 沉6 扭-0.3 腿8/-8 盾13,-19 面0.9 转0')), air: true },
  // 后跳: the shield stays ahead, he goes from behind it; its rim is down first. 前滚翻: about it
  back: { ...dark(card('0.03 握-8,-16 竖2.7 倾4 沉8 扭-0.4 腿8/-5 盾14,-19 面0.9', '0.15 握-10,-22 竖2.9 倾-7 沉1 扭-0.8 腿12/5 提9/11 盾17,-26 面0.8', '0.30 握-9,-17 竖2.7 倾6 沉10 扭-0.4 腿10/-10 盾15,-9 面0.8')), air: true },
  roll: dark(card('0.03 握-6,-14 竖2.8 倾9 沉10 腿4/-11 盾11,-12 面1', '0.15 握-6,-14 竖2.8 倾9 沉10 腿4/-4 盾11,-12 面1', '0.29 握-8,-16 竖2.6 倾5 沉8 扭-0.4 腿9/-9 盾14,-15 面1')),
  // 盾击: the rim from under the knee to over his head, up on his toes; he comes down half a step on
  bash: dark(card('0.06 握-9,-14 竖2.8 倾9 沉11 扭0.3 腿9/-9 盾13,-6 面0.7 转0.6', '0.12! 握-8,-20 竖2.8 倾-1 沉-3 扭-1 腿7/-5 提0/4 盾16,-41 面0.8 转-0.7', '0.20 握-8,-19 竖2.8 倾-4 沉-3 扭-1 腿7/-5 提0/4 盾14,-44 面0.8 转-1', '0.30 握-8,-18 竖2.7 倾5 沉5 扭-0.5 腿14/-7 盾15,-22 面0.9 转0')),
  // 重锤: both hands on it, over his head, the back bent; its rim into the slabs, a knee on it; pulled out
  maul: dark(card('0.07 握15,-11 空 倾7 沉11 腿9/-8 手9,-11 盾13,-10 面0.9', '0.16 握12,-40 空 倾-2 沉-2 腿8/-3 提9/3 手-5,-38 盾4,-48 面1.15', '0.34 握5,-43 空 倾-9 沉-2 腿9/4 提13/10 手-8,-34 盾-5,-46 面1.15 转-0.5', '0.43 握15,-38 空 倾5 沉0 腿9/-3 提10/8 手5,-40 盾16,-42 面1 转0.4', '0.47! 握21,-9 空 倾13 沉7 腿14/-7 提6/0 手3,-16 盾17,-4 面0.5 转1.25', '0.66 握21,-9 空 倾12 沉8 腿14/-7 提6/0 手3,-18 盾17,-4 面0.5 转1.25', '0.80 握16,-20 空 倾3 沉6 腿11/-8 提0/0 手9,-20 盾14,-21 面0.9 转0')),
  // 横扫: the shield on his back, both hands; round at the hip, at the chest, out over the head of them, the whole body going with it (swordPose.ts); the point in the floor stops him
  swath: dark(card('0.14 平-2.5 高14 伸9 倾4 沉9 扭0.9 腿10/-9 双 盾-5,-22 面0.5 背', '0.24! 平0 高13 伸13 倾5 沉9 扭0 腿13/-10 双', '0.56! 平6.28 高22 伸14 倾3 沉4 扭0 腿10/-8 双', '0.92! 平12.57 高33 伸15 倾-3 沉-1 扭0 腿12/-10 双', '1.00 平14.2 高27 伸14 倾4 沉4 扭-0.9 腿14/-11 双', '1.12 插15 倾8 沉9 腿13/-10 双')),
  // 破甲斩: a hand along the back of the blade; aslant down, stuck for a moment; wrenched out, a step back
  sunder: own(card('0.06 握-4,-24 竖-0.05 倾-3 沉4 扭-0.8 腿8/-6 手12,-28 盾-5,-22 面0.5 背', '0.11 握-5,-25 竖-0.05 倾-5 沉3 扭-1 腿10/-5 提4/0 手12,-28', '0.15 斜落-2.2 伸10 倾-3 沉0 扭-0.8 腿13/-5 提5/0 双', '0.20! 斜落0.15 伸14 倾9 沉7 扭0.2 腿17/-12 双', '0.28 斜落0.2 伸14 倾10 沉8 扭0.2 腿17/-12 双', '0.34 斜落1.3 伸13 倾5 沉6 扭-0.6 腿9/-12 双', '0.44 竖0.9 伸10 倾-3 沉4 扭-0.5 腿3/-12 双'), { heavy: true }),
  // 审讯锁链: a handful in each; flung open; wound together and hauled, sitting back on his heels
  chains: dark(card('0.10 握-10,-29 竖2.4 空 倾-7 沉3 扭-1 腿10/-5 提5/0 手-12,-24 盾-5,-22 面0.5 背', '0.18! 握19,-31 竖0 空 倾12 沉3 扭0.5 腿7/-15 提0/4 手16,-18', '0.24 握17,-25 空 倾2 沉7 扭0.2 腿14/-6 提0/0 手16,-20', '0.34 握1,-17 空 倾-12 沉12 扭-0.8 腿19/-1 手5,-14', '0.44 握2,-17 空 倾-9 沉10 扭-0.6 腿17/-3 手6,-14')),
  // 龙息: held level like a pan of fire; he thrown back by it, his feet sliding; two shakes of it
  dragonBreath: dark(card('0.12 握-8,-15 竖2.8 倾7 沉11 扭-0.3 腿8/-8 盾12,-14 面1 转0.4', '0.18 握-10,-20 竖2.8 倾-5 沉7 扭-1 腿12/-9 盾17,-23 面0.8 转0', '0.36 握-10,-20 竖2.8 倾-10 沉8 扭-1 腿15/-8 提3/0 盾15,-24 面0.8', '0.54 握-10,-20 竖2.8 倾-8 沉8 扭-1 腿14/-8 盾16,-23 面0.8', '0.59 握-9,-18 竖2.7 倾2 沉5 扭-0.5 腿9/-7 盾15,-15 面0.8 转0.6', '0.63 握-9,-18 竖2.7 倾1 沉4 扭-0.5 腿8/-7 盾14,-20 面0.8 转-0.4')),
  // 龙突: wound up at the hip; the whole of him goes through the air, turning (swordPose.ts); still on the other side
  dragonRush: dark(card('0.05 刺0 高17 伸3 倾7 沉12 扭-1 腿11/-11 盾8,-16 面0.8', '0.10 刺-0.5 高24 伸13 翻0.5 倾11 沉3 扭0.8 腿-3/-12 提5/9 盾-4,-20 面0.55', '0.40 刺-0.5 高24 伸14 翻0.5 倾11 沉3 扭0.8 腿-5/-14 提5/9 盾-4,-20 面0.55', '0.44! 刺0 高21 伸15 翻0 倾10 沉8 扭0.7 腿17/-12 盾-6,-21 面0.6', '0.56 刺0.05 高21 伸13 倾5 沉6 扭0.4 腿13/-9 盾-2,-21 面0.7')),
  // 审判之锤 let go: the open hand from behind his head down to his knee
  lightHammer: dark(card('0.03 握-4,-40 竖1.57 空 倾-5 沉-1 腿8/-4 提4/0 盾4,-18 面0.8', '0.08 握20,-15 竖1.57 空 倾13 沉10 腿15/-11 盾-2,-16', '0.20 握19,-13 竖1.57 空 倾12 沉11 腿15/-11 盾-2,-16')),
  // 祈祷 done: up, the shield lifted with him (BACKLOG 321)
  pray: dark(card('0.04 握15,-27 竖1.57 空 倾6 沉8 腿9/-8 盾19,-15 面1.1', '0.08 握14,-28 竖1.57 空 倾2 沉3 腿8/-6 盾16,-19 面1', '0.12 握11,-28 竖1.57 空 倾1 沉1 腿6/-5 盾13,-18')),
  // 圣光护盾, 圣域, 光之冲锋 (BACKLOG 330): the blade upright before his face, pressed down; the shield's foot wedged into the floor; flat behind the shield, straight on
  aegis: dark(card('0.05 握8,-26 竖-1.57 倾-2 沉1 扭-0.3 腿6/-5 盾-4,-19 面0.7', '0.10 握9,-31 竖-1.57 倾-3 沉-2 扭-0.4 腿6/-4 提3/0 盾-5,-20', '0.14 握12,-17 竖-1.5 倾5 沉9 扭0.2 腿10/-9 提0/0 盾3,-15 面0.9', '0.22 握12,-17 竖-1.5 倾5 沉8 扭0.2 腿10/-9 盾4,-15', '0.30 握9,-24 竖-1.2 倾1 沉2 扭-0.2 腿7/-6 盾9,-16 面1')),
  sanctum: dark(card('0.08 握-8,-18 竖2.7 倾-5 沉-2 扭-0.5 腿9/-4 提7/0 盾12,-36 面1', '0.15 握-9,-20 竖2.8 倾-6 沉-3 扭-0.6 腿10/-3 提9/2 盾13,-41', '0.20 握-8,-14 竖2.7 倾10 沉12 扭-0.3 腿13/-10 提0/0 盾17,-10 面1.1', '0.30 握-8,-14 竖2.7 倾9 沉12 扭-0.3 腿13/-10 盾17,-10', '0.40 握-8,-18 竖2.6 倾2 沉4 扭-0.4 腿8/-7 盾13,-21 面1')),
  lightRush: dark(card('0.05 握-10,-15 竖2.9 倾4 沉12 扭-0.6 腿8/-11 盾12,-15 面0.9', '0.10 握-12,-19 竖3.0 倾15 沉8 扭-1 腿14/-14 盾24,-21 面0.8', '0.40 握-12,-19 竖3.0 倾16 沉8 扭-1 腿13/-15 盾25,-21', '0.47 握-11,-20 竖2.8 倾-5 沉9 扭-0.7 腿17/-7 盾17,-15 面1', '0.56 握-9,-19 竖2.7 倾1 沉4 扭-0.5 腿9/-7 盾13,-17')),
  // 焚罪, 威压, 处刑 (BACKLOG 331): the sword turned down and into the floor; a knee to the chest and the boot down, both arms back; over his head, held, one line to the floor, a hand let go of it
  burnSin: dark(card('0.07 握7,-31 竖1.57 倾-4 沉-1 扭-0.3 腿8/-5 提4/0 双 盾-5,-22 面0.5 背', '0.16 握9,-42 竖1.57 倾-7 沉-4 扭-0.4 腿9/-4 提7/0 双', '0.22! 握19,-20 竖1.57 倾10 沉12 扭0.2 腿14/-11 提0/0 双', '0.34 握19,-20 竖1.57 倾9 沉13 扭0.2 腿14/-11 双', '0.42 握13,-24 竖1.5 倾2 沉5 腿10/-8 双', '0.50 竖1.2 伸9 倾-1 沉2 腿7/-6 双')),
  dread: dark(card('0.07 握-9,-22 竖2.5 倾-6 沉0 扭-0.6 腿10/-4 提10/0 盾-2,-25 面0.7', '0.12 握-10,-27 竖2.4 倾-9 沉-3 扭-0.8 腿13/-3 提19/0 盾-4,-29 面0.65', '0.16! 握-12,-17 竖2.3 倾8 沉10 扭0.3 腿15/-10 提0/0 盾-6,-17 面0.7', '0.30 握-12,-16 竖2.3 倾7 沉11 扭0.3 腿15/-10 盾-6,-16', '0.40 握-9,-19 竖2.5 倾1 沉3 扭-0.3 腿8/-7 盾6,-18 面0.9')),
  verdict: dark(card('0.08 竖3.3 伸8 倾-2 沉5 扭-0.6 腿7/-7 双 盾-5,-22 面0.5 背', '0.16 竖4.5 伸12 倾-5 沉-4 扭-0.3 腿8/-5 提4/0 双', '0.43 竖4.4 伸12 倾-8 沉-5 扭-0.4 腿9/-4 提6/0 双', '0.50! 竖6.5 伸15 倾14 沉10 扭0.2 腿19/-13 提0/0 双', '0.68 竖6.5 伸15 倾14 沉11 扭0.2 腿19/-13 双', '0.78 竖6.5 伸14 倾6 沉9 扭-0.3 腿17/-12 手-9,-18', '0.90 竖7.4 伸10 倾1 沉4 腿9/-8 盾9,-16 面1')), // (its light is one straight line: render/sinArts.ts)
  // 巡夜者 5 件 (BACKLOG 327): the rim lifted out of the crack and in again; then over his head, and all of him down on it
  stomp: dark(card('0.05 握20,-21 空 倾5 沉4 腿12/-8 提3/0 盾17,-15 面0.65 转0.95', '0.08! 握22,-8 空 倾14 沉10 腿15/-8 提5/0 盾18,-3 面0.5 转1.3', '0.14 握22,-8 空 倾13 沉9 腿15/-8 提5/0 盾18,-3 面0.5 转1.3', '0.22 握21,-10 空 倾11 沉8 腿14/-8 提5/0 盾17,-4 面0.5 转1.25')),
  stompDeep: dark(card('0.03 握10,-40 空 倾-3 沉-2 腿10/-5 提9/0 盾9,-44 面1.1 转0.2', '0.05 握3,-44 空 倾-8 沉-4 腿12/-2 提15/8 盾-3,-50 面1.15 转-0.5', '0.08! 握28,-9 空 倾17 沉9 腿20/-15 提6/3 盾25,-3 面0.6 转1.35', '0.16 握28,-9 空 倾16 沉11 腿20/-15 提6/0 盾25,-3 面0.6 转1.35', '0.24 握26,-11 空 倾13 沉9 腿18/-13 提5/0 盾23,-4 面0.55 转1.3')),
  // 灰烬 5 件: the shield off his back, up, and down on its foot
  finish: dark(card('0.05 平2.2 高13 伸10 倾3 沉9 扭0.9 腿11/-9 双 盾-5,-22 面0.5 背', '0.10 握-9,-23 竖2.8 倾-5 沉-3 扭0.6 腿9/-5 提6/0 盾5,-46 面1.1 转-0.5', '0.15! 握-11,-14 竖2.8 倾9 沉12 扭-0.6 腿13/-13 提0/0 盾12,-7 面1.15 转0', '0.20 握-11,-14 竖2.8 倾8 沉13 扭-0.6 腿13/-13 盾12,-7 面1.15', '0.27 握-10,-16 竖2.7 倾5 沉9 扭-0.4 腿11/-10 盾12,-9 面1.1')),
  // 黄铜 5 件: thrown back by the keg, and on behind the shield; the last as 冲锋 ends
  keg: dark(card('0.03 握-12,-24 竖2.5 倾-6 沉5 扭-0.4 腿9/-10 盾13,-30 面0.95 转-0.4', '0.08 握-10,-17 竖2.9 倾7 沉10 扭-0.8 腿9/-10 盾15,-21 面0.85 转0.15', '0.17 握-10,-18 竖2.9 倾14 沉6 扭-1 腿13/-12 盾21,-25 面0.75 转0')),
  kegLast: dark(card('0.03 握-12,-24 竖2.5 倾-6 沉5 扭-0.4 腿9/-10 盾13,-30 面0.95 转-0.4', '0.08 握-10,-17 竖2.9 倾7 沉10 扭-0.8 腿9/-10 盾15,-21 面0.85 转0.15', '0.17 握-10,-18 竖2.9 倾14 沉6 扭-1 腿13/-12 盾21,-25 面0.75 转0', '0.23 握-9,-18 竖2.8 倾4 沉5 扭-1 腿14/-9 盾23,-36 面0.8 转-0.6', '0.30 握-9,-18 竖2.7 倾-4 沉5 扭-0.8 腿14/-7 盾15,-41 面0.8 转-1.1')),
  // 复苏 done: up on the shield
  revive: dark(card('0.06 握13,-22 竖1.57 空 倾6 沉7 腿9/-7 盾17,-12 面1', '0.11 握11,-23 竖1.57 空 倾3 沉4 腿8/-6 盾14,-18', '0.15 握8,-22 竖1.57 空 倾1 沉2 腿6/-5 盾12,-18')),
};
/** 审判之锤 held: a weight on the open hand over his head, he lower and lower under it. 复苏: on one knee, his brow on the rim; the shoulders up with each beat. */
export const SHIELD_HELD = {
  hammer: [pose('握9,-38 竖1.57 空 倾-3 沉-1 腿6/-6 盾9,-17 面0.9'), pose('握12,-29 竖1.57 空 倾3 沉8 腿12/-11 盾10,-14 面0.9')],
  pray: [pose('握13,-13 竖1.57 空 跪 倾11 沉14 腿8/-8 盾20,-9 面1.15'), pose('握13,-16 竖1.57 空 跪 倾7 沉8 腿8/-8 盾20,-10 面1.15')],
  // 祈祷 (BACKLOG 321): the shield up, and its foot rammed on the floor; on one knee behind it, both hands on its rim, the head down; nothing of him moves but his breath
  holy: [pose('握14,-31 竖1.57 空 倾-3 沉2 腿8/-5 盾16,-25 面1'), pose('握16,-25 竖1.57 空 跪 倾10 沉14 腿8/-8 盾20,-14 面1.1'), pose('握16,-26 竖1.57 空 跪 倾7 沉9 腿8/-8 盾20,-14 面1.1')],
  /** … on the light of a 光之冲锋 (BACKLOG 330): on his feet, the shield held up before him in both hands, his sword home. */ afoot: pose('握15,-27 竖1.57 空 倾3 沉3 腿5/-5 盾16,-20 面1.05'),
} as const;
/** 举盾: rammed down before him, he small behind it, only his eyes and a lock of hair over the rim; a blow taken on it; a 完美 one knocked away. */
export const SHIELD_GUARD: typeof GUARD = {
  up: pose('握-7,-18 竖2.3 倾3 沉6 腿7/-7 盾15,-18 面1.1'), hold: pose('握-5,-16 竖2.1 倾5 沉12 扭-0.4 腿9/-10 盾12,-11 面1.25'),
  hit: pose('握-8,-15 竖2.2 倾0 沉13 扭-0.2 腿12/-12 盾9,-11 面1.25'), perfect: pose('握-10,-20 竖2.9 倾8 沉4 扭-1 腿14/-10 盾23,-27 面0.9 转-0.5'),
};
const land = pose('握-8,-16 竖2.6 倾5 沉10 腿9/-9 盾14,-9 面0.9');
/** The states that are no moves (as swordCards.ts STILL): the shield against the left leg, the sword's point on the floor behind him. */
export const SHIELD_STILL: typeof STILL = {
  idle: ['握-6,-21 竖2.05 倾0 沉0 扭-0.5 腿5/-5 盾10,-14 面1', '握-6,-20 竖2.05 倾0 沉1 扭-0.5 腿5/-5 盾10,-14 面1', '握-6,-20 竖2.05 倾1 沉1 扭-0.6 腿5/-5 盾10,-13 面1', '握-6,-20 竖2.05 倾0 沉1 扭-0.5 腿5/-5 盾10,-14 面1'].map((l) => pose(l)),
  walk: pose('握-8,-19 竖2.6 倾1 沉1 扭-0.5 盾10,-16 面0.9'), run: pose('握-10,-17 竖2.9 倾9 沉4 扭-0.7 盾15,-24 面0.8'), brake: pose('握-9,-19 竖2.7 倾-4 沉6 扭-0.6 腿13/-5 提2/0 盾18,-21 面0.9'),
  jump: { up: pose('握-9,-20 竖2.7 倾1 扭-0.6 腿5/-6 提11/1 盾13,-34 面0.9 转-0.3'), top: pose('握-9,-22 竖2.8 倾2 扭-0.4 腿5/0 提10/8 盾13,-25 面0.9'), fall: pose('握-9,-26 竖-2.6 倾4 扭-0.3 腿6/-5 提4/6 盾12,-13 面0.9'), land, set: land },
  hurt: [pose('握-10,-21 竖2.5 倾-10 沉2 扭-0.5 腿9/-5 盾7,-29 面1 转-0.4'), pose('握-9,-18 竖2.5 倾-6 沉6 扭-0.3 腿9/-8 盾10,-24 面1'), pose('握-8,-19 竖2.3 倾2 沉4 腿7/-7 盾11,-17 面1')],
  air: [pose('竖2.4 伸11 倾-3 腿10/6 提9/6 盾12,-28 面0.9'), pose('竖2.2 伸11 腿7/2 提7/3 盾11,-25 面0.8'), pose('竖2.6 伸12 倾-2 腿8/3 提10/6 盾12,-29 面0.9 转0.3')],
  /** On his back under it. */ down: pose('握-8,-19 竖1.82 腿3/-2 盾8,-18 面0.5'), getup: [pose('握-6,-19 竖2.3 倾9 沉10 跪 腿9/-7 盾16,-11 面0.9'), pose('握-7,-20 竖2.3 倾5 沉6 腿8/-7 盾14,-14 面1')],
};
