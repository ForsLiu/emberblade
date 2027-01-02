// The 夜罚者's 动作卡 (BACKLOG 323, docs/ART.md 动作卡：夜罚者), read as shieldCards.ts is: a blade taller than a man in both hands, everything a size bigger and half a beat late, the chest open all the
// while. What he has no card of his own for (the skills, 后跳, 前滚翻) he does as the 骑士 does, a leaf of iron off his wing where the shield would be (render/nightOutfit.ts).
import { card, pose, type Card, type STILL } from './swordCards';

const own = (c: Card, more: Partial<Card> = {}): Card => ({ ...c, own: true, ...more });
export const NIGHT_CARDS: Record<string, Card> = {
  // 夜斩: dragged from behind him right across. 反斩: the back of the hand, from over his shoulder aslant down the other way (playtest 323: two flat ones looked the same). 夜劈: up over his head, held, and down; it stays in the floor a beat
  atk1: own(card('0.08 平2.7 高15 伸9 倾-3 沉6 扭-1 腿7/-8 双', '0.14! 平0 高20 伸15 倾8 沉4 扭0 腿16/-11 双', '0.21 平-2.7 高24 伸13 倾6 沉3 扭1 腿15/-10 双')),
  atk2: own(card('0.07 斜落-2.5 伸11 倾-7 沉-2 扭1 腿8/-7 提4/0 双', '0.14! 斜落0.1 伸15 倾9 沉6 扭0 腿17/-11 提0/0 双', '0.22 斜落1.7 伸13 倾7 沉8 扭-1 腿16/-9 双')),
  atk3: own(card('0.13 竖3.7 伸9 倾-8 沉-3 扭-0.5 腿9/-5 提7/0 双', '0.23 竖3.9 伸10 倾-10 沉-4 扭-0.5 腿10/-5 提8/2 双', '0.30! 竖6.45 伸15 倾12 沉7 扭0 腿18/-12 提0/0 双', '0.42 竖6.6 伸14 倾13 沉9 扭0.3 腿18/-12 双', '0.50 竖6.3 伸12 倾7 沉6 腿13/-10 双')),
  // 掠过: low, the wings laid back, the blade going round once as he passes
  dash: own(card('0.04 平2.4 高13 伸10 倾13 沉8 扭-1 腿12/-14 提0/5 双', '0.12! 平0 高16 伸15 倾15 沉8 扭0 腿17/-15 提3/7 双', '0.24 平-2.5 高20 伸13 倾13 沉7 扭1 腿15/-13 提0/3 双', '0.32 平-2.8 高20 伸11 倾-3 沉7 扭1 腿16/-7 双'), { heavy: true }),
  // 夜坠: the blade before him, the whole weight of the wings on it
  air: { ...own(card('0.05 竖4.3 伸10 倾-5 沉0 扭-0.4 腿7/3 提10/8 双', '0.12! 竖7.1 伸14 倾10 沉10 腿13/-9 提0/0 双', '0.20 竖7.0 伸13 倾10 沉11 腿13/-9 双', '0.34 竖6.6 伸12 倾5 沉6 腿10/-8 双'), { heavy: true }), air: true },
  // 末日审判 (BACKLOG 336): his own blade left in its place till the great one stands; 宣判 opens as the 骑士's
  sentenceOut: own(card('0.14 握4,-17 竖1.57 空 倾9 沉10 扭-0.4 腿9/-9', '0.34 握17,-55 竖1.57 空 倾-5 沉-3 扭0.5 腿8/-5 提3/0', '0.80 握16,-55 竖1.57 空 倾-7 沉-3 扭0.5 腿9/-5 提4/0', '1.12 握15,-57 竖1.57 空 倾-10 沉-5 扭0.6 腿10/-4 提7/2', '1.30! 握24,-9 竖1.57 空 倾15 沉11 扭0.5 腿18/-12 提0/0 手-10,-22', '1.50 握24,-8 竖1.57 空 倾14 沉12 扭0.5 腿18/-12 手-10,-21', '1.64 竖2.4 伸7 倾4 沉6 扭-0.8 腿10/-8 手9,-20', '1.74 握14,-55 竖1.57 倾-4 沉-2 扭-0.2 腿9/-6 提4/0 双', '1.84 握19,-33 竖1.57 倾7 沉8 腿12/-9 提0/0 双', '2.10 握17,-36 竖1.57 倾1 沉2 腿8/-7 双', '2.24 握16,-37 竖1.57 倾-1 沉1 腿6/-6 双'), { light: [] }),
  // 焚罪 (BACKLOG 331): as the 骑士 does it, by a blade so much longer
  burnSin: own(card('0.07 握8,-42 竖1.57 倾-4 沉-1 扭-0.3 腿8/-5 提4/0 双', '0.16 握10,-54 竖1.57 倾-7 沉-4 扭-0.4 腿9/-4 提7/0 双', '0.22! 握20,-32 竖1.57 倾10 沉8 扭0.2 腿14/-11 提0/0 双', '0.34 握20,-32 竖1.57 倾9 沉9 扭0.2 腿14/-11 双', '0.42 握14,-38 竖1.5 倾2 沉4 腿10/-8 双', '0.50 竖1.2 伸9 倾-1 沉2 腿7/-6 双'), { light: [] }),
  // 开匣: in upon himself; flung open, arms and lid
  nightOpen: own(card('0.05 竖1.2 伸6 倾10 沉11 扭0.4 腿8/-8 手7,-18', '0.10! 平2.5 高26 伸13 倾-8 沉0 扭-0.5 腿11/-10 手-14,-32', '0.20 平2.6 高25 伸13 倾-8 沉1 扭-0.5 腿11/-10 手-14,-30', '0.30 平2.5 高18 伸10 倾2 沉4 腿8/-7 手6,-20'), { light: [] }),
};
/** 化身: a hand back and the locks torn off; bent double as it goes round him; up, and down with a thud. In the 骑士's deck too: it begins while he is one. */
export const AVATAR: Card = own(card('0.10 握-9,-29 竖2.5 倾-7 沉4 扭-1 腿9/-6 手-12,-30 盾-5,-22 面0.5 背', '0.20 握4,-15 竖1.9 倾11 沉12 扭0.3 腿9/-9 手8,-15', '0.28! 竖4.6 伸13 倾-6 沉-3 扭-0.4 腿9/-9 提0/0 手-14,-36', '0.34 竖4.7 伸13 倾-6 沉-3 扭-0.4 腿9/-9 手-14,-35', '0.40 竖1.3 伸9 倾5 沉8 腿11/-10 双'), { light: [] });

const land = pose('竖0.5 伸9 倾5 沉10 腿10/-10 双');
/** The states that are no moves: the flat end of the blade on the floor before him, both hands on top of it, upright. */
export const NIGHT_STILL: typeof STILL = {
  idle: ['插15 倾-1 沉0 腿6/-6 双', '插15 倾-1 沉1 腿6/-6 双', '插15 倾0 沉1 腿6/-6 双', '插15 倾-1 沉1 腿6/-6 双'].map((l) => pose(l)),
  walk: pose('握-7,-18 竖2.75 倾5 沉2 扭-0.6 双'), run: pose('平2.75 高11 伸10 倾12 沉5 扭-0.8 双'), brake: pose('平2.3 高15 倾-5 沉6 腿14/-6 双'),
  jump: { up: pose('竖2.5 倾2 腿6/-7 提11/1 双'), top: pose('竖3.4 倾-2 腿5/-1 提10/8 双'), fall: pose('竖4.0 倾3 腿7/-5 提4/5 双'), land, set: land },
  hurt: [pose('竖2.6 伸10 倾-10 沉2 扭-1 腿9/-5 双'), pose('竖2.3 倾-6 沉5 扭-0.5 腿9/-8 双'), pose('插14 倾2 沉4 腿7/-7 双')],
  air: [pose('竖2.3 伸11 倾-3 腿10/6 提9/6 手13,-30'), pose('竖2.1 伸11 腿7/2 提7/3 手12,-27'), pose('竖2.5 伸12 倾-2 腿8/3 提10/6 手12,-31')],
  down: pose('握-8,-20 竖1.82 腿3/-2 手6,-16'), getup: [pose('插15 倾8 沉10 腿10/-7 双'), pose('插15 倾4 沉5 腿8/-7 双')],
};
