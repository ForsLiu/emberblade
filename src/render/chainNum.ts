// 连锁's "×{次数}" (BACKLOG 306b, docs/ART.md 合并的数字): logic/reaction.ts pops it as a number of its own beside the enemy; drawn so, two or three
// of them drifted about alone. Here each is tied to the reaction's own number of the same moment and drawn as a part of it: close on its right, up and
// out with it. One with no such number (蒸汽 hurts a moment later) is drawn as it was.
import { game } from '../logic/state';
import { REACT_NUM } from '../logic/numMerge';
import type { Num } from '../logic/types';

/** The same moment, s; so near it, px. */
const SAME = 0.02, NEAR = 40;
/** Whose each is, settled the first time it is seen; and the last one tied to a number, which is the highest. */
const tied = new WeakMap<Num, Num | null>(), tail = new WeakMap<Num, string>();

/** Ties every new one among `nums`; before any is drawn. */
export function tieChains(nums: readonly Num[]): void {
  for (const c of nums) {
    if (c.kind !== 'chain' || tied.has(c)) continue; const born = game.atime - c.t; let best: Num | null = null, d = NEAR;
    for (const n of nums) if (n.src === REACT_NUM && n.at !== undefined && Math.abs(n.at - born) <= SAME && Math.abs(n.y - c.y) < 12 && Math.abs(n.x - c.x) < d) { best = n; d = Math.abs(n.x - c.x); }
    tied.set(c, best); if (best) tail.set(best, c.v);
  }
}
/** It is drawn as part of another number. */
export const isTied = (n: Num): boolean => !!tied.get(n);
/** What stands close on the right of number `n`: '' nothing. */
export const chainTail = (n: Num): string => tail.get(n) ?? '';
