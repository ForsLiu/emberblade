// Movement and cooldown helpers shared by the monster and boss AIs.
import { W } from './state';
import { rnd } from './util';
import type { AttackData } from './data';
import type { Mon } from './types';

/**
 * Walks toward the hero until within `gap` px horizontally, lining up in depth. Closer than `gap` it holds its ground:
 * monsters never back away (docs/PILLARS.md 怪物不逃跑, BACKLOG 18).
 */
export function approach(e: Mon, gap: number, sp: number): void {
  const h = W.hero!, dx = h.x - e.x, dy = h.y - e.y;
  e.vx = Math.abs(dx) > gap + 3 ? Math.sign(dx) * sp : 0; e.vy = Math.abs(dy) > 2 ? Math.sign(dy) * sp * 0.6 : 0;
}

/** A cooldown drawn from the attack's `cd` range (0 without one). */
export const cdOf = (A: AttackData): number => (A.cd ? rnd(A.cd[0], A.cd[1]) : 0);
