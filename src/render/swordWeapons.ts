// 剑圣's four weapons on their 动作卡 (BACKLOG 240, docs/ART.md 动作卡：四把兵器), written as they are there: 巨剑 slow and wide
// with the whole body behind it, 太刀 one flash and home into the sheath, 双刀 right and left in turn, 光剑 light, its blade
// running out to where it strikes. 普攻, 冲刺斩, 拔刀术 and 剑气斩 are each weapon's own; any other card is done with the
// weapon in hand (`inHands`).
import type { WeaponId } from '../logic/data';
import { card, pose, type Card, type Key } from './swordCards';

const as = (c: Card, more: Partial<Card> = {}): Card => ({ ...c, own: true, ...more });
/** 拔刀术 and 剑气斩: 剑圣's own skills, in his white gold. */
const gold = (c: Card, more: Partial<Card> = {}): Card => as(c, { ink: 'gold', ...more });

export const WEAPON_CARDS: Record<WeaponId, Record<string, Card>> = {
  great: {
    atk1: as(card('0.05 斜落-2.5 伸8 倾-5 沉0 扭1 腿7/-4 双', '0.10! 斜落0 伸12 倾9 沉4 扭0 腿13/-9 双', '0.15 斜落1.3 伸11 倾9 沉7 扭-0.8 腿13/-9 双')),
    atk2: as(card('0.06 平2.7 伸8 倾3 沉6 扭-1 腿9/-8 双', '0.11! 平0 伸12 倾8 沉5 扭0 腿13/-10 双', '0.16 平-2.6 伸12 倾6 沉5 扭1 腿11/-9 双')),
    atk3: as(card('0.15 竖-2.9 伸8 倾-9 沉-2 扭-0.6 腿9/-6 提9/5 双', '0.22! 竖0.2 伸12 倾12 沉5 扭0 腿15/-11 双', '0.28 竖0.40 伸12 倾13 沉9 扭0.4 腿16/-12 双')),
    dash: as(card('0.03 刺0.25 伸5 倾6 沉7 扭0.5 腿10/-10 双', '0.09! 刺0 伸8 倾8 沉6 扭0.6 腿14/-12 双', '0.14 斜挑1.5 伸9 倾7 沉7 扭-0.6 腿13/-11 双', '0.19! 斜挑0 伸12 倾6 沉3 扭0 腿12/-9 双', '0.24 斜挑-1.0 伸12 倾-2 沉-1 扭1 腿8/-7 双')),
    draw: gold(card('0.10 竖-3.4 伸12 倾13 沉7 扭-0.8 腿16/-14 双', '0.18 竖-2.8 伸12 倾4 沉1 扭-0.6 腿11/-7 提4/0 双', '0.26! 竖0.42 伸12 倾12 沉8 腿15/-12 双', '0.36 竖0.42 伸11 倾9 沉7 腿14/-11 双'), { heavy: true, light: [[1, 2, 'swing']] }),
    slash: gold(card('0.05 竖-2.2 伸8 倾-5 沉1 扭-0.5 腿8/-5 双', '0.10! 竖0 伸12 倾9 沉5 扭0 腿14/-10 双', '0.15 竖0.42 伸12 倾10 沉8 腿14/-11 双'), { heavy: true }),
  },
  tachi: {
    atk1: as(card('0.03 平2.8 高17 伸5 倾3 沉4 扭-1 腿7/-7 手3,-17', '0.07! 斜挑-0.1 伸14 倾6 沉3 扭0 腿12/-9 手-10,-20', '0.10 斜挑-1.5 伸13 倾4 沉1 扭1 腿10/-8 手-12,-20')),
    atk2: as(card('0.04 斜落-1.9 伸9 倾2 沉1 扭1 腿8/-5 手-8,-20', '0.08! 斜落0 伸14 倾7 沉4 扭0 腿13/-10 手-6,-22', '0.11 斜落1.5 伸13 倾7 沉5 扭-1 腿12/-9 手9,-24')),
    atk3: as(card('0.10 平2.9 高17 伸5 倾6 沉7 扭-1 腿10/-10 手3,-16', '0.14! 平0 伸14 倾10 沉5 扭0 腿16/-12 手-13,-22', '0.18 平-1.8 伸13 倾8 沉5 扭1 腿15/-11 手-12,-20', '0.26 平-3.38 高17 伸5 倾1 沉2 扭-0.6 腿8/-7 手3,-17'), { home: 0.26 }),
    dash: as(card('0.03 刺0.05 伸4 倾6 沉6 扭-1 腿10/-10 手12,-24', '0.08! 刺0 伸14 倾10 沉5 扭1 腿16/-13 手-14,-23', '0.14 刺-0.05 伸11 倾7 沉5 扭0.5 腿14/-11 手-12,-22', '0.22 平0.8 伸12 倾3 沉4 扭-0.6 腿11/-9 手-6,-22')),
    draw: gold(card('0.06 斜挑0 伸14 倾12 沉6 扭0 腿16/-14 手-13,-21', '0.14 斜挑-1.3 伸14 倾9 沉5 扭1 腿15/-12 手-13,-20', '0.26! 平-3.38 高17 伸5 倾1 沉3 扭-0.8 腿9/-8 手3,-17'), { light: [[0, 1, 'swing']], home: 0.26 }),
    slash: gold(card('0.05 平2.8 高14 伸5 倾4 沉5 扭-1 腿8/-8 手3,-16', '0.10! 平0 高12 伸14 倾8 沉5 扭0.3 腿13/-11 手-12,-21', '0.13 平-0.9 高14 伸13 扭0.8 倾6 沉4 腿12/-10', '0.20 平-3.38 高17 伸5 倾1 沉2 扭-0.6 腿8/-7 手3,-17'), { home: 0.2 }),
  },
  dual: {
    atk1: as(card('0.03 平2.0 伸8 倾2 沉3 扭-1 腿7/-7 左斜落-1.8', '0.07! 平0 伸13 倾5 沉3 扭0.4 腿10/-9 左斜落-2.2', '0.10 平-1.4 伸11 倾5 沉3 扭0.9 腿10/-9 左斜落-2.0', '0.13! 平-1.8 伸9 倾5 沉3 扭-0.2 腿11/-9 左斜落0', '0.17 平-2.6 伸8 倾4 沉3 扭-1 腿10/-8 左斜落1.2')),
    atk2: as(card('0.03 斜挑2.1 伸8 倾3 沉5 扭-1 腿8/-8 左平-1.9', '0.08! 斜挑0 伸13 倾5 沉2 扭0.6 腿11/-9 左平-2.3', '0.11 斜挑-1.5 伸11 倾5 沉2 扭0.9 腿11/-9 左平-2.2', '0.14! 斜挑-1.7 伸9 倾6 沉3 扭-0.1 腿11/-9 左平0', '0.18 斜挑-1.8 伸8 倾4 沉3 扭-1 腿10/-8 左平1.5')),
    atk3: as(card('0.07 斜落-2.0 伸8 倾-1 沉1 扭0.6 腿6/-5 左斜挑1.5', '0.12! 斜落0 伸13 倾5 沉3 扭0 腿10/-8 左斜挑1.8', '0.15 斜落1.4 伸11 倾5 沉3 扭-0.9 腿10/-8 左斜挑1.8', '0.18! 斜落1.5 伸9 倾5 沉3 扭-0.1 腿10/-8 左斜挑0', '0.22 竖3.9 伸9 倾-2 沉-1 扭-0.4 腿8/-6 提4/2 左竖-2.4', '0.26! 竖6.48 伸13 倾9 沉5 扭0 腿14/-10 左竖0', '0.31 竖6.80 伸12 倾9 沉7 腿14/-10 左竖0.6'), { whirl: [0.18, 0.23, 1] }),
    dash: as(card('0.03 刺0.1 伸5 倾6 沉6 扭-1 腿10/-10 左平-2.2', '0.07! 刺0 伸12 倾8 沉6 扭0.8 腿14/-12 左平-2.7', '0.13! 斜挑2.2 伸9 倾8 沉6 扭-0.3 腿13/-11 左平0', '0.16 斜挑1.9 伸9 倾7 沉6 扭-0.9 腿13/-11 左平1.8', '0.19! 斜挑0 伸13 倾7 沉4 扭0.2 腿13/-10 左平2.3', '0.23 斜挑-1.0 伸11 倾4 沉3 扭1 腿12/-9 左平2.0')),
    draw: gold(card('0.08 平0 伸13 倾12 沉6 扭0 腿16/-14 左平-2.6', '0.26! 平2.4 伸11 倾3 沉6 扭-1 腿12/-10 左平-0.5', '0.28 倾0', '0.31 倾3', '0.33 倾0', '0.36 倾3', '0.41 平2.8 伸13 倾-2 沉5 扭-1 腿12/-10 左平-0.1'), { light: [[0, 1, 'swing']], whirl: [0.03, 0.17, 2] }),
    slash: gold(card('0.05 平-2.0 伸8 倾2 沉3 扭0.3 腿8/-6 左平2.0', '0.10! 平0 伸13 倾6 沉3 扭0 腿12/-9 左平0', '0.14 平2.3 伸12 倾5 沉3 扭-0.4 腿11/-8 左平-2.5')),
  },
  light: {
    atk1: as(card('0.04 斜挑1.5 伸8 倾0 沉1 扭-0.6 腿6/-5 手8,-24', '0.08! 斜挑0.1 伸13 倾3 沉1 扭0 腿10/-7 手-8,-24', '0.12 斜挑-1.4 伸12 倾1 沉0 扭0.6 腿9/-6 手-11,-23')),
    atk2: as(card('0.04 竖-2.0 伸9 倾-1 沉-1 扭0.4 腿7/-4 手-9,-22', '0.09! 竖0 伸13 倾4 沉1 扭0 腿11/-7 手-9,-24', '0.13 竖0.55 伸12 倾4 沉2 扭-0.3 腿11/-7 手-8,-23')),
    atk3: as(card('0.10 刺-0.05 伸4 倾-4 沉3 扭-1 腿4/-7 手14,-25', '0.16! 刺0 伸14 倾7 沉4 扭1 腿16/-10 手-14,-27', '0.20 刺0 伸14 倾8 沉5 扭1 腿17/-10 手-14,-28')),
    dash: as(card('0.03 平2.4 伸8 倾4 沉3 扭-1 腿9/-9 手10,-24', '0.08! 平0 伸13 倾6 沉3 扭0 腿13/-11 手-8,-24', '0.13 平-3.1 伸14 倾4 沉3 扭1 腿12/-9 手-12,-24')),
    draw: gold(card('0.02! 刺0 伸14 倾6 沉3 扭1 腿15/-10 手-13,-26', '0.05 刺0 伸12 倾4 沉3 扭1 腿15/-10 手-13,-26', '0.10 刺0 伸14 倾6 沉3 扭1 腿15/-10 手-13,-26', '0.20 刺0 伸14 倾6 沉3 扭1 腿15/-10 手-13,-26', '0.30 平2.4 伸10 倾0 沉1 扭-0.6 腿7/-6 手-6,-20'), { light: [] }),
    slash: gold(card('0.05 竖-1.7 伸9 倾-2 沉0 扭-0.4 腿7/-5 手9,-25', '0.10! 竖0 伸14 倾5 沉1 扭0.2 腿12/-8 手-10,-25', '0.14 竖0.3 伸13 倾5 沉2 扭0.3 腿12/-8 手-11,-25')),
  },
};

/** Standing with each in hand, as breathed out. */
const STAND: Record<WeaponId, Key> = {
  great: pose('握4,-22 竖-2.3 沉1 腿6/-5 手9,-20'), tachi: pose('平2.3 高16 倾1 腿5/-5 手4,-17'),
  dual: pose('竖0.2 沉3 腿7/-6 左竖2.6'), light: pose('竖0.6 倾0 腿4/-4 手-7,-20'),
};
/** `q` with the body `d` px lower, the hand with it. */
const lower = (q: Key, d: number): Key => ({ ...q, crouch: q.crouch + d, cy: q.cy + d, ...(q.grip ? { grip: [q.grip[0], q.grip[1] + d] as [number, number] } : {}) });
/** The four frames of a breath with each. */
export const STANDS = Object.fromEntries(Object.entries(STAND).map(([w, q]) => [w, [lower(q, -1), q, { ...q, twist: q.twist - 0.1 }, q]])) as Record<WeaponId, Key[]>;
/** 太刀 home in its sheath, a hand still on the hilt; how long he stands so before it is out again (s). */
export const HOME = pose('平2.9 高17 伸5 倾1 沉2 扭-0.6 腿8/-7 手3,-17'), HOME_TIME = 0.5;
/** 拔刀术 held, from the first moment to filled. */
export const HOLDS: Record<WeaponId, readonly [Key, Key]> = {
  great: [pose('握2,-24 竖-2.75 倾2 沉5 扭-0.8 腿9/-10 双'), pose('握2,-21 竖-2.75 倾3 沉8 扭-0.8 腿10/-11 双')],
  tachi: [pose('平2.9 高15 伸4 倾5 沉6 扭-1 腿9/-11 手2,-16'), pose('平2.9 高15 伸4 倾5 沉6 扭-1 腿9/-11 手2,-16')],
  dual: [pose('平2.7 高18 伸7 倾5 沉6 扭-0.6 腿9/-11 左平-2.9'), pose('平2.7 高18 伸7 倾6 沉8 扭-0.6 腿10/-12 左平-2.9')],
  light: [pose('平2.9 高16 伸5 倾2 沉4 扭-1 腿8/-8 手12,-25'), pose('平2.9 高16 伸5 倾2 沉5 扭-1 腿9/-8 手12,-25')],
};
/** 换剑: the panel open, the empty hand at the one pointed at; the new one drawn. */
export const SWAP = { wait: pose('竖0.54 倾1 沉2 腿5/-5 手-4,-19'), at: { great: [-12, -40], tachi: [13, -13], dual: [12, -25], light: [-14, -17] } as Record<WeaponId, [number, number]>, out: pose('竖-0.9 伸13 倾3 扭-1 腿8/-6 手-10,-22'), outTime: 0.08, time: 0.25 };

/** A pose written for one sword as the weapon in hand does it: 太刀 and 光剑 let go with the other hand, which is thrown the other way; 双刀's hangs its 短剑 behind, point down, or holds it by the other where that is held in both. */
export function inHands(q: Key, w: WeaponId | null): Key {
  if (!w || w === 'great' || q.left) return q; const two = q.both > 0;
  if (w !== 'dual') return two ? { ...q, both: 0, far: [Math.round(-2 - 9 * Math.cos(q.u)), Math.round(-24 - 6 * Math.sin(q.u))] } : q;
  return { ...q, both: 0, left: two && q.grip ? { k: q.k, th: q.th, u: q.u, reach: 9, cy: q.cy, grip: [q.grip[0] - 6, q.grip[1] + 1] } : { k: 1, th: 0, u: 2.6, reach: 9 } };
}
/** 双刀's 短剑 following half a beat behind on the way of `q`, the pose of a moment ago. */
export const follows = (q: Key): Key['left'] => ({ k: q.k, th: q.th, u: q.u, reach: Math.max(5, q.reach - 2), cy: q.cy, ...(q.grip ? { grip: [q.grip[0] - 6, q.grip[1] + 1] as [number, number] } : {}) });
/** 格挡 with 双刀: the two crossed in front. */
export const crossed = (q: Key): Key => ({ ...q, left: { k: 1, th: 0, u: -Math.PI - q.u, reach: 9, grip: [q.grip ? q.grip[0] + 7 : 14, q.grip ? q.grip[1] : -14] } });
