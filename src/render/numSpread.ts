// Numbers of one moment do not run into one another (BACKLOG 249b, docs/ART.md 画面让路 5: two of four digits read as 897767):
// one that comes up less than a digit beside another, on the same line, stands a step higher. Only where it is drawn.
import { dbg, W } from '../logic/state';
import { timesOf } from '../logic/numMerge';
import type { Num, NumKind } from '../logic/types';
import { numLookOf, numRise } from './numLook';

/** A digit's width as a share of its size (as render/hud.ts draws it, weight 900). */
const DIGIT = 0.62;
/** From this many digits on it keeps `SIDE` px free on either side. */
const LONG = 4, SIDE = 4;
/** Steps up at most: past that the pile is taller than anybody can read. */
const STEPS = 4;
/** One this old (s) is going out: nobody makes way for it. */
const OLD = 0.5;
/** Those that are a loss of HP; the words (打断！, 闪避…) have their own places. */
const COUNTS: readonly NumKind[] = ['dmg', 'crit', 'hurt', 'bleed', 'burn', 'poison', 'pct', 'cost', 'transfer', 'settle'];

/** Where a number stands: its middle, its half width with what it keeps free, its size (logical px). */
export interface Stand { x: number; y: number; half: number; size: number }
export function standOf(n: Num): Stand {
  const L = numLookOf(n), times = timesOf(n) ? `×${n.n}` : '', w = n.v.length * L.size * DIGIT, more = times.length * L.size * 0.75 * DIGIT, side = n.v.length >= LONG ? SIDE : 0;
  return { x: n.x + (L.dx ?? 0) + more / 2, y: n.y - n.z - 8 - numRise(n), half: (w + more) / 2 + side, size: L.size };
}
/** The two would be read as one: the same line, less than a digit between them. */
export const runsInto = (a: Stand, b: Stand, line: number): boolean => Math.abs(a.y - b.y) < line && Math.abs(a.x - b.x) - a.half - b.half < Math.min(a.size, b.size) * DIGIT;

/** How far up each number was set as it came up, and how long it was then (a merged one grows and is looked at again). */
const set = new WeakMap<Num, { up: number; len: number }>();
/** Px each of `nums` is drawn above its place. The older ones stay where they are, so nothing jumps about. */
export function numUps(nums: readonly Num[] = W.nums): Map<Num, number> {
  const step = W.D.view.clear.num, line = step - 1.5, out = new Map<Num, number>(), there: Stand[] = []; if (dbg.noClear) return out; // (the usual stack over one head is 9 apart: already two lines)
  for (const n of nums) {
    if (!COUNTS.includes(n.kind)) continue;
    const s = standOf(n), len = n.v.length + String(n.n ?? '').length, was = set.get(n); let up = was?.up ?? 0;
    if (!was || was.len !== len) { let i = 0; while (i++ < STEPS && there.some((o) => runsInto({ ...s, y: s.y - up }, o, line))) up += step; set.set(n, { up, len }); }
    if (n.t < OLD) there.push({ ...s, y: s.y - up }); out.set(n, up);
  }
  return out;
}
