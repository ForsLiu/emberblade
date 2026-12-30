// 连锁's "×{次数}" (BACKLOG 306b, docs/ART.md 合并的数字): logic/reaction.ts pops it as a number of its own beside the enemy; drawn so, two or three
// of them drifted about alone. Here each is tied to the reaction's own number of the same moment and drawn as a part of it: close on its right, up and
// out with it. One with no such number (蒸汽 hurts a moment later) is drawn as it was.
import { game } from '../logic/state';
import { REACT_NUM } from '../logic/numMerge';
import type { Num } from '../logic/types';

/** The same moment, s; so near where it was struck, px (it may have been knocked a little by now); logic/reaction.ts pops the count this far beside it. */
const SAME = 0.02, NEAR = 9, BESIDE = 14;
/** Whom a number is about: where they are, without the few px at random it is drawn off them (in a crowd the neighbour's was nearer; review 306b). */
const at = (n: Num): { x: number; y: number } => (n.ref as { x: number; y: number } | undefined) ?? n;
/** Whose each is, settled the first time it is seen; and the last one tied to a number, which is the highest. */
const tied = new WeakMap<Num, Num | null>(), tail = new WeakMap<Num, string>();

/** Ties every new one among `nums`; before any is drawn. */
export function tieChains(nums: readonly Num[]): void {
  for (const c of nums) {
    if (c.kind !== 'chain' || tied.has(c)) continue; const born = game.atime - c.t; const p = at(c); let best: Num | null = null, d = NEAR;
    for (const n of nums) if (n.src === REACT_NUM && n.at !== undefined && Math.abs(n.at - born) <= SAME) { const q = at(n), r = Math.hypot(q.x + BESIDE - p.x, q.y - p.y); if (r < d) { best = n; d = r; } }
    tied.set(c, best); if (best) tail.set(best, c.v);
  }
}
/** It is drawn as part of another number. */
export const isTied = (n: Num): boolean => !!tied.get(n);
/** What stands close on the right of number `n`: '' nothing. */
export const chainTail = (n: Num): string => tail.get(n) ?? '';
