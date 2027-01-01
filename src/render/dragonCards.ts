// A 龙骑士's 动作卡 (BACKLOG 324, docs/ART.md 动作卡：龙骑士（324）), the same words as shieldCards.ts: 换形, and the 龙技 as 火花 is; the rest are the 骑士's of no branch. Where it is her that strikes his card has no blow in it.
import { SHIELD_GUARD } from './shieldCards';
import { card, pose, type Card } from './swordCards';

const own = (c: Card): Card => ({ ...c, own: true, light: [] });
export const FREE_CARDS: Record<string, Card> = {
  // the shield drawn in and thrown back over his shoulder: fire flies off it, the round one is left
  shape: own(card('0.05 握-9,-17 竖2.7 倾7 沉8 扭0.3 腿8/-8 盾11,-16 面0.8 转0.4', '0.12 握-9,-21 竖2.8 倾-7 沉0 扭0.6 腿9/-5 提3/0 盾-16,-33 面0.45 转-0.9', '0.17 握-8,-20 竖2.5 倾0 沉2 扭-0.4 腿6/-6 提0/0 盾6,-19 面0.9 转0')),
  // the point up from by his feet: that one
  dragonBreath: own(card('0.05 竖1.75 伸7 倾4 沉6 扭-0.7 腿6/-7 盾11,-16 面0.9', '0.12 竖-0.5 伸14 倾1 沉-2 扭0.6 腿9/-5 提0/3 盾-4,-19 面0.7', '0.22 竖-0.45 伸14 倾2 沉0 扭0.6 腿9/-6 提0/0 盾-4,-18 面0.7', '0.32 竖0.9 伸9 倾1 沉2 扭-0.1 腿7/-6 盾7,-17 面0.9')),
  // low, the empty hand flung out before him as one lets a hawk go
  dragonRush: own(card('0.05 握-10,-17 竖2.9 倾-5 沉9 扭-1 腿8/-9 手-15,-15 盾-5,-22 面0.5 背', '0.10 握-12,-25 竖3.2 倾13 沉8 扭1 腿17/-14 提0/3 手24,-24', '0.18 握-12,-26 竖3.3 倾14 沉10 扭1 腿18/-14 提0/0 手25,-19', '0.30 握-9,-21 竖2.8 倾5 沉6 扭0.2 腿11/-9 手13,-19')),
};
export const WARD_CARDS: Record<string, Card> = {
  // a hand up under her belly behind him; the fire down his arm, and it is the shield before him already
  shape: own(card('0.04 握-9,-20 竖2.6 倾-4 沉3 扭-0.8 腿7/-6 手-16,-36 盾-5,-22 面0.5 背', '0.10 握-9,-19 竖2.7 倾3 沉5 扭-0.3 腿9/-8 手-14,-34', '0.14 握-10,-19 竖2.8 倾5 沉5 扭-0.8 腿11/-9 盾20,-22 面1 转-0.25', '0.17 握-8,-20 竖2.5 倾2 沉3 扭-0.5 腿8/-7 盾14,-17 面1 转0')),
  // 龙盾击: it is she that drags him along, his feet hardly down; then his heels dug in
  dragonRush: own(card('0.05 握-9,-15 竖2.8 倾10 沉12 扭0.3 腿9/-11 盾14,-13 面0.9', '0.12 握-12,-20 竖3.1 倾16 沉9 扭-0.6 腿6/-15 提2/6 盾26,-23 面0.95', '0.34 握-12,-21 竖3.1 倾17 沉9 扭-0.6 腿3/-16 提4/8 盾27,-23 面0.95', '0.40! 握-11,-23 竖3.2 倾10 沉6 扭-1 腿18/-13 提0/0 盾30,-27 面1 转-0.3', '0.46 握-10,-20 竖2.9 倾-4 沉9 扭-0.8 腿17/-7 提2/0 盾21,-24 面1 转-0.15', '0.55 握-9,-19 竖2.7 倾3 沉5 扭-0.5 腿11/-8 提0/0 盾14,-17 面1 转0')),
  // 盾焰喷射 let go: two shakes of it
  dragonBreath: own(card('0.04 握-9,-18 竖2.7 倾3 沉7 扭-0.5 腿9/-8 盾16,-13 面0.9 转0.4', '0.09 握-9,-18 竖2.7 倾1 沉5 扭-0.5 腿8/-7 盾14,-19 面0.9 转-0.3', '0.14 握-8,-19 竖2.5 倾1 沉3 扭-0.5 腿7/-6 盾12,-17 面1 转0')),
};
/** 盾焰喷射 held: drawn in as she takes breath; thrust out. */
export const WARD_HELD = [pose('握-9,-16 竖2.7 倾5 沉9 扭-0.5 腿8/-9 盾10,-15 面1.05 转0.2'), pose('握-10,-19 竖2.8 倾-7 沉9 扭-0.9 腿13/-11 盾18,-17 面1 转-0.12')] as const;
/** 举盾: his eyes beside her head. */
export const WARD_GUARD: typeof SHIELD_GUARD = {
  up: pose('握-7,-18 竖2.3 倾3 沉6 腿7/-7 盾16,-18 面1'), hold: pose('握-5,-16 竖2.1 倾5 沉12 扭-0.4 腿9/-10 盾15,-12 面1.1'), hit: pose('握-8,-15 竖2.2 倾0 沉13 扭-0.2 腿12/-12 盾12,-12 面1.1'), perfect: pose('握-10,-20 竖2.9 倾8 沉4 扭-1 腿14/-10 盾23,-26 面0.9 转-0.3'),
};
/** At rest, his sword in its sheath: a hand out under her chin, to and fro (she has come round before him). */
export const CHIN_IDLE = ['握17,-30 竖1.57 空 倾2 沉0 扭0.4 腿5/-5 盾7,-13 面0.8', '握18,-31 竖1.57 空 倾2 沉0 扭0.4 腿5/-5 盾7,-13 面0.8', '握17,-30 竖1.57 空 倾3 沉1 扭0.4 腿5/-5 盾7,-13 面0.8', '握16,-31 竖1.57 空 倾3 沉1 扭0.4 腿5/-5 盾7,-13 面0.8'].map((l) => pose(l));
/** … with the shield: as the 骑士's, this one a little farther out. */
export const WARD_IDLE = ['握-6,-21 竖2.05 倾0 沉0 扭-0.5 腿5/-5 盾11,-13 面1', '握-6,-20 竖2.05 倾0 沉1 扭-0.5 腿5/-5 盾11,-13 面1', '握-6,-20 竖2.05 倾1 沉1 扭-0.6 腿5/-5 盾11,-12 面1', '握-6,-20 竖2.05 倾0 沉1 扭-0.5 腿5/-5 盾11,-13 面1'].map((l) => pose(l));
/** With 火花 a drill (BACKLOG 325, docs/ART.md 动作卡：龙骑士，剑形): three blows told apart by their height. */
export const DRILL_CARDS: Record<string, Card> = {
  // the sword home; the empty hand scoops her up from behind him, a drill already
  shape: own(card('0.04 握-12,-15 竖2.5 空 倾-3 沉5 扭-1 腿7/-7 盾2,-19 面0.8', '0.10 握-15,-23 竖2.9 空 倾-5 沉5 扭-1 腿8/-7 盾6,-20', '0.14 握3,-16 竖0.2 倾5 沉6 扭0.4 腿11/-9 盾-6,-18 面0.7', '0.17 握6,-19 竖0.38 倾2 沉3 扭0.4 腿8/-7 盾-8,-17 面0.7')),
  // low, one hand, along the belt; the shield flung back
  atk1: own(card('0.04 刺0.1 高15 伸1 倾-2 沉5 扭-1 腿5/-8 盾-9,-20 面0.7', '0.08! 刺0 高15 伸10 倾4 沉5 扭0.5 腿11/-10 盾-10,-20 面0.7', '0.12! 刺0 高15 伸12 倾5 沉6 扭0.7 腿12/-11', '0.16! 刺0 高15 伸14 倾6 沉6 扭0.9 腿13/-11 盾-11,-20', '0.20 刺0.06 高15 伸11 倾4 沉5 扭0.4 腿11/-9 盾-10,-20')),
  // from under his hip aslant up over his head; the shield down before his knee
  atk2: own(card('0.04 握-6,-12 竖-0.3 倾5 沉10 扭1 腿7/-8 盾-10,-20 面0.7', '0.08! 刺-0.5 高23 伸11 倾4 沉5 扭0.5 腿11/-9 盾4,-15 面0.8', '0.125! 刺-0.5 高24 伸13 倾6 沉3 扭0.2 腿12/-9 盾10,-13 面0.85', '0.17! 刺-0.5 高25 伸15 倾8 沉1 扭0 腿14/-8 提0/3 盾12,-12 面0.85', '0.22 刺-0.42 高24 伸12 倾5 沉2 扭-0.2 腿12/-7 提0/0 盾10,-13')),
  // both hands at the shoulder, leaning in farther with every hop
  atk3: own(card('0.09 握-8,-21 竖0.02 倾-6 沉8 扭-1 腿4/-12 双 盾-5,-22 面0.5 背', '0.14! 刺0 高24 伸9 倾5 沉5 扭0 腿14/-11 双 盾-3,-22 背', '0.20! 刺0 高24 伸11 倾7 沉5 扭0.3 腿15/-12 双 盾-2,-22 背', '0.26! 刺0 高24 伸12 倾9 沉5 扭0.5 腿16/-13 双 盾-1,-22 背', '0.32! 刺0 高24 伸13 倾10 沉6 扭0.7 腿17/-13 双 盾0,-21 背', '0.38! 刺0 高24 伸16 倾13 沉6 扭1 腿18/-13 双 盾2,-21 背', '0.46 刺0.03 高23 伸14 倾10 沉6 扭0.7 腿17/-13 双 盾0,-21 背')),
  // the point down, all of him after it; up out of the floor, the point first
  dragonBreath: own(card('0.05 握5,-36 竖1.5 倾-2 沉-3 扭0.3 腿6/-5 提7/4 双 盾-5,-22 面0.5 背 跃5', '0.10 握5,-26 竖1.57 倾6 沉10 扭0.6 腿6/-6 提0/0 双 跃0 没0.9', '0.42! 握4,-38 竖-1.5 倾-2 沉0 扭0.8 腿3/-3 提0/2 双 没0.45', '0.46 握5,-43 竖-1.5 倾-4 沉-3 扭0.8 腿5/-4 提6/10 双 跃14 没0', '0.52 握9,-29 竖-0.8 倾2 沉5 扭0.3 腿8/-7 提0/0 双 跃2')),
  // he and she one flat line in the air, turning
  dragonRush: own(card('0.05 刺0 高19 伸3 倾5 沉12 扭-1 腿10/-12 双 盾-5,-22 面0.5 背', '0.10 刺-1.3 高26 伸14 翻1.3 倾4 沉0 扭0.8 腿-3/-6 提3/6 双', '0.40 刺-1.3 高26 伸14 翻1.3 倾4 沉0 扭0.8 腿-5/-8 提3/6 双', '0.46! 刺0 高21 伸15 翻0 倾12 沉9 扭0.8 腿18/-13 提0/0 双 盾1,-20 背', '0.50 刺0 高21 伸13 倾8 沉8 扭0.5 腿15/-11 双 盾-1,-20 背')),
};
/** … level before him, her point to the floor; running, it trails. */
export const DRILL_STILL = { idle: ['握5,-19 竖0.42 倾1 沉1 扭0.3 腿6/-5 盾-9,-17 面0.7', '握5,-18 竖0.41 倾1 沉2 扭0.3 腿6/-5 盾-9,-17 面0.7', '握5,-18 竖0.4 倾2 沉2 扭0.2 腿6/-5 盾-9,-16 面0.7', '握5,-18 竖0.41 倾1 沉2 扭0.3 腿6/-5 盾-9,-17 面0.7'].map((l) => pose(l)), walk: pose('握4,-18 竖0.25 倾1 沉1 扭0.3 盾-9,-17 面0.7'), run: pose('握-9,-17 竖2.8 倾9 沉4 扭-0.7 盾13,-23 面0.8') };
/** With her his wings (BACKLOG 332, docs/ART.md 动作卡：龙骑士，翼形); what the wings do by the same clock: wingKit.ts. */
export const WING_CARDS: Record<string, Card> = {
  // an arm back over his shoulder for her, bent low; thrown forward, and the wings catch him
  shape: own(card('0.04 握-9,-20 竖2.6 倾-6 沉2 扭-0.8 腿7/-5 手-14,-33 盾-5,-22 面0.5 背', '0.10 握-11,-18 竖2.9 倾7 沉9 扭0.3 腿9/-9 手-10,-26', '0.14 握-13,-26 竖3.2 倾12 沉4 扭-0.6 腿15/-11 提0/4 盾6,-23 面0.8 转-0.3', '0.17 握-9,-21 竖2.7 倾4 沉3 扭-0.5 腿10/-7 提0/0 盾12,-19 面0.9 转0')),
  // the point from the floor to over his head as the wings beat down
  atk3: { ...card('0.07 竖1.9 伸8 倾8 沉12 扭0.6 腿9/-9 盾-4,-16 面0.7', '0.14! 竖-0.7 伸14 倾-1 沉-2 扭-0.2 腿6/-6 提2/5 盾-9,-20 面0.7', '0.19 竖-1.5 伸14 倾-6 沉-4 扭-0.6 腿5/-3 提10/5 盾-7,-21', '0.30 竖-2.0 伸11 倾-4 沉-2 扭-0.5 腿4/-1 提11/8 盾9,-23 面0.9'), own: true, air: true, heavy: true },
  // level, on the way forward
  air: { ...card('0.05 平-2.3 高24 伸7 倾-3 沉0 扭0.9 腿5/-3 提11/7 盾10,-23 面0.9', '0.10! 平0 高22 伸14 倾6 沉2 扭0 腿-1/-7 提6/11 盾-5,-22 面0.7', '0.15 平2.0 高20 伸12 倾4 沉1 扭-1 腿2/-6 提8/10 盾-9,-22 面0.6'), own: true, air: true },
  // backhand, aslant up, drawn in and then flung wide
  air2: { ...card('0.05 斜挑2.4 伸8 倾7 沉7 扭-1 腿6/-4 提9/5 盾-8,-22 面0.6', '0.11! 斜挑0 伸14 倾2 沉0 扭0.1 腿5/-6 提9/9 盾4,-19 面0.8', '0.17 斜挑-1.7 伸13 倾-5 沉-3 扭1 腿8/-3 提12/7 盾12,-17 面0.9'), own: true, air: true },
  // both hands behind his head, and down with both wings
  air3: { ...card('0.09 竖4.1 伸10 倾-9 沉-4 扭-0.5 腿8/3 提13/12 双 盾-5,-22 面0.5 背', '0.16! 竖6.85 伸14 倾12 沉4 扭0.1 腿-1/-8 提4/12 双 盾-2,-20 背', '0.24 竖7.5 伸13 倾14 沉6 扭0.3 腿1/-7 提5/11 双 盾-1,-19 背'), own: true, air: true },
  // up; over; head first, the point before him; the sword in the floor, the wings thrown out to hold him
  dragonBreath: own(card('0.05 竖1.1 伸6 倾7 沉12 扭0.3 腿9/-9 双 盾-5,-22 面0.5 背', '0.13 竖4.3 伸10 倾-9 沉-4 扭-0.4 腿8/1 提13/10 双 盾-5,-23 背', '0.16 刺-1.4 高26 伸14 翻1.95 倾4 沉0 扭0.3 腿-2/-5 提1/3 双 盾-5,-22 背', '0.32 刺-1.4 高26 伸14 翻1.95 倾4 沉0 扭0.3 腿-2/-5 提1/3 双 盾-5,-22 背', '0.34! 竖7.2 高20 伸13 翻0 倾12 沉13 扭0.2 腿15/-12 提0/0 双 盾-1,-20 背', '0.46 竖7.2 高19 伸12 倾10 沉13 扭0.2 腿14/-11 双 盾-1,-20 背', '0.54 竖0.9 伸9 倾2 沉5 扭-0.2 腿9/-7 盾10,-17 面0.9')),
  // the shield foremost, the sword along his side; the wings thrown open to stop
  dragonRush: own(card('0.03 握-8,-19 竖2.8 倾-7 沉5 扭-0.8 腿9/4 提12/8 盾8,-24 面0.8', '0.05 握-13,-20 竖2.2 翻1.15 倾5 沉0 扭-0.6 腿-1/-5 提1/4 盾9,-38 面0.8 转-0.6', '0.26 握-13,-20 竖2.2 翻1.15 倾5 沉0 扭-0.6 腿-2/-6 提1/4 盾9,-38 面0.8 转-0.6', '0.31 握-9,-23 竖2.7 翻0 倾-7 沉0 扭-0.6 腿9/3 提11/8 盾13,-27 面0.9 转0')),
};
/** 举盾, held up by them: his legs hang. */
const UP_HOLD = pose('握-7,-19 竖2.3 倾4 沉3 扭-0.4 腿5/-2 提9/5 盾13,-19 面1.2');
export const WING_GUARD: typeof SHIELD_GUARD = { up: UP_HOLD, hold: UP_HOLD, hit: pose('握-9,-18 竖2.3 倾-1 沉4 扭-0.2 腿7/0 提10/6 盾10,-19 面1.2'), perfect: { ...SHIELD_GUARD.perfect, legA: UP_HOLD.legA, legB: UP_HOLD.legB, liftA: UP_HOLD.liftA, liftB: UP_HOLD.liftB } };
