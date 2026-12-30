// Which way an enemy faces, and whom it is after (BACKLOG 281, SPEC M10 4.): one function each, so that a rule about either has one place to go. Everything an enemy's `face` is
// set by in a fight comes through turnTo; machines, spirits, the hero himself, people in a scene and how something stands when it is made set their own
// (the list, and the check that nothing else does: tests/unit/face281.test.ts).
import { blinded, staysAs } from './back';
import { lureOf } from './decoy';
import { W } from './state';
import type { Hero, Mon } from './types';

/** `look`: turns to see, empty-handed, walking or at the end of a recovery; `move`: takes its direction for a move; `hit`: a blow turned it round; `other`: a blow that was not the hero's own hand (跟出来的伤害); `spun`: the hook has spun it round (鸦羽 5 件, BACKLOG 300), whatever it stares at. */
export type Why = 'look' | 'move' | 'hit' | 'other' | 'spun';
/** Turns `e` (whoever a blow turns round: the hero as well) to `dir`. All of them just turn, but for a 刺客's enemies (logic/back.ts). */
export function turnTo(e: Mon | Hero, dir: number, why: Why): void { if (e.kind === 'hero' || !staysAs(e, dir, why)) e.face = dir; }

/** What there is to know of whom an enemy is after: where to walk and to aim, not whom a blow lands on (that is asked of the hero). */
export type Aim = Pick<Hero, 'x' | 'y' | 'w'>;
/** Whom `e` walks to and aims at: the hero, or the 影分身 it takes for him (BACKLOG 294). Asked only while there is a hero. */
export const aimOf = (e: Mon): Aim => lureOf(e) ?? W.hero!;
/** Where `e` throws what it throws at a spot: where that one stands; blinded (BACKLOG 285), as far off the way it still faces. */
export const throwAt = (e: Mon): Aim => { const h = aimOf(e); return blinded(e) && (h.x - e.x) * e.face < 0 ? { x: 2 * e.x - h.x, y: h.y, w: h.w } : h; };
