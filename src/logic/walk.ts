// Movement and cooldown helpers shared by the monster and boss AIs.
import { rnd } from './util';
import { runDiff } from './difficulty';
import { aimOf } from './face';
import type { AttackData } from './data';
import type { Mon } from './types';

/**
 * Walks toward the hero until within `gap` px horizontally, lining up in depth. Closer than `gap` it holds its ground:
 * monsters never back away (docs/PILLARS.md 怪物不逃跑, BACKLOG 18).
 */
export function approach(e: Mon, gap: number, sp: number): void {
  const h = aimOf(e), dx = h.x - e.x, dy = h.y - e.y;
  e.vx = Math.abs(dx) > gap + SLACK ? Math.sign(dx) * sp : 0; e.vy = Math.abs(dy) > 2 ? Math.sign(dy) * sp * 0.6 : 0;
}

/** How far past `gap` approach still holds its ground. */
const SLACK = 3;
/** Steps in until the melee attack `A` reaches the hero (its `reach` less approach's slack), never backing off (星塔傀儡, BACKLOG 108). */
export const stepIn = (e: Mon, A: AttackData, sp: number): void => approach(e, (A.reach ?? 0) - SLACK - 1, sp);

/** A cooldown drawn from the attack's `cd` range (0 without one), × the run's difficulty `cd` (王者 0.85, SPEC M5 2.). */
export const cdOf = (A: AttackData): number => (A.cd ? rnd(A.cd[0], A.cd[1]) * runDiff().cd : 0);
