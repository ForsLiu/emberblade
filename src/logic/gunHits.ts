// How the many small blows of a 枪手 or a 魔法师 land (BACKLOG 242, `many` of classRules.ts; combat.hitTarget asks). A 剑士: nothing here changes anything.
// - a follow-up (a machine's, a set's, 史诗's or 残光's, a 觉醒技's: neither a 重击 nor a launch) never undoes what the hero's own hand
//   did: it neither shortens the stagger an enemy is in nor presses down one going up;
// - a blow that flashes for less than a frame or two (`flash` in the data: 加特林, 枪舞, 双枪连射, 电弧, 弹雨) flashes white as any other, but
//   one enemy at most every data/view.json `flashGap` s: more often, a boss would be white half the time and its weak spot lost.
import { game, W } from './state';
import { strikingNow } from './machines';
import type { HitSpec } from './data';
import type { Actor } from './types';
import { classRules } from './classRules';

/** The flash of any plain hit, s. */
const FLASH = 0.1;
/** Is this blow with skill `key` a follow-up that keeps what the hero did (`extra`: 跟出来的)? */
export const softHit = (h: HitSpec, key: string, extra: boolean): boolean => classRules().many && !h.heavy && !h.lift && (extra || strikingNow() || !!W.D.skills[key]?.awaken);

/** When each enemy last flashed, game time. */
const flashed = new WeakMap<Actor, number>();
/** How long the blow `h` of the hero's turns `t` white. */
export function hitFlash(h: HitSpec, t: Actor, fromHero: boolean): number {
  if (!fromHero || !classRules().many) return h.flash ?? FLASH;
  if (h.flash !== undefined && h.flash < FLASH && game.atime - (flashed.get(t) ?? -Infinity) < W.D.view.flashGap - 1e-9) return Math.max(t.flash, h.flash); // the white of the one before runs out by itself
  flashed.set(t, game.atime); return FLASH;
}
