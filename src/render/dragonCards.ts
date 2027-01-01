// A 龙骑士's 动作卡 (BACKLOG 324, docs/ART.md 动作卡：龙骑士), the same words as shieldCards.ts: 换形, and the 龙技 as 火花 is; the rest are the 骑士's of no branch.
import { card, pose, type Card } from './swordCards';

const own = (c: Card): Card => ({ ...c, own: true, light: [] });
/** His hand out to her, the fire running over, closed on what she is now. */
const shape = own(card('0.05 握-9,-18 竖2.8 倾-3 沉1 扭-0.7 腿6/-5 盾4,-24 面0.7', '0.11! 握-9,-19 竖2.8 倾5 沉4 扭0.2 腿10/-7 盾17,-27 面0.7', '0.18 握-8,-19 竖2.7 倾1 沉3 扭-0.4 腿8/-6 盾12,-20 面1'));
/** Over his head and down: there; … flung from behind him, low, after her. */
export const FREE_CARDS: Record<string, Card> = {
  shape,
  dragonBreath: own(card('0.06 竖3.9 伸7 倾-5 沉1 扭-0.6 腿7/-5 盾6,-18 面0.8', '0.12! 竖5.5 伸14 倾4 沉2 扭0.3 腿10/-8 盾1,-19', '0.24 竖5.6 伸14 倾4 沉2 扭0.3 腿10/-8 盾1,-19', '0.34 竖6.9 伸10 倾1 沉2 扭-0.2 腿7/-6 盾8,-17')),
  dragonRush: own(card('0.05 平-2.6 高15 伸8 倾-2 沉9 扭0.9 腿7/-9 盾8,-20 面0.9', '0.10! 平0.2 高18 伸15 倾10 沉7 扭-0.3 腿15/-11 盾-4,-22 面0.6', '0.24 平0.5 高19 伸14 倾9 沉7 扭-0.4 腿15/-11 盾-4,-22', '0.34 平1.6 高17 伸10 倾2 沉4 扭-0.4 腿9/-7 盾8,-18 面0.9')),
};
export const WARD_CARDS: Record<string, Card> = {
  shape,
  // 龙盾击: behind her head, down low; all the way; thrown open
  dragonRush: own(card('0.05 握-9,-17 竖2.9 倾8 沉9 扭-0.8 腿8/-10 盾12,-21 面0.9', '0.22 握-10,-18 竖2.9 倾14 沉7 扭-1 腿14/-13 盾21,-24 面0.8', '0.40! 握-9,-20 竖2.9 倾12 沉5 扭-1 腿17/-13 盾26,-27 面0.85', '0.48 握-9,-20 竖2.8 倾3 沉6 扭-0.8 腿15/-9 盾22,-30 面0.85 转-0.4', '0.58 握-8,-19 竖2.7 倾1 沉4 腿9/-7 盾13,-20 面0.9 转0')),
  // 盾焰喷射 let go: two shakes of it
  dragonBreath: own(card('0.05 握-9,-18 竖2.7 倾2 沉6 扭-0.5 腿10/-8 盾16,-16 面0.9 转0.4', '0.10 握-9,-18 竖2.7 倾1 沉4 扭-0.5 腿8/-7 盾14,-21 面0.9 转-0.3', '0.16 握-8,-19 竖2.6 倾1 沉2 腿6/-6 盾11,-18 面1 转0')),
};
/** 盾焰喷射 held: the shield drawn in as she takes breath; thrust out, he leaning back against it. */
export const WARD_HELD = [pose('握-8,-15 竖2.8 倾6 沉10 扭-0.3 腿8/-8 盾10,-17 面1 转0.2'), pose('握-10,-20 竖2.8 倾-7 沉7 扭-1 腿14/-9 盾18,-22 面0.95')] as const;
