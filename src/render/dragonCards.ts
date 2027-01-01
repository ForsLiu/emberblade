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
