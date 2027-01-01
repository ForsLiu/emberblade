// Numbers of one moment do not run into one another (BACKLOG 249b, docs/ART.md 画面让路 5: two of four digits read as 897767):
// one that comes up less than a digit beside another, on the same line, stands a step higher. Only where it is drawn.
import { countSins } from '../logic/sins'; import { isElite, statusOf } from '../logic/status';
import { dbg, save, W } from '../logic/state';
import { timesOf } from '../logic/numMerge';
import { isPrey } from '../logic/hunt';
import type { Mon, Num, NumKind } from '../logic/types';
import { chainTail } from './chainNum';
import { numLookOf, numRise } from './numLook';

/** A digit's width as a share of its size (as render/hud.ts draws it, weight 900). */
const DIGIT = 0.62;
/** From this many digits on it keeps `SIDE` px free on either side. */
const LONG = 4, SIDE = 4;
/** One this old (s) is going out: nobody makes way for it. */
const OLD = 0.5;
/** Those that are a loss of HP; the words (打断！, 闪避…) have their own places. */
const COUNTS: readonly NumKind[] = ['dmg', 'crit', 'hurt', 'bleed', 'burn', 'poison', 'pct', 'cost', 'transfer', 'link', 'settle'];

/** The row of status icons over a head, with what it keeps free (px, render/ailments.ts). */
const ICONS = 13, /** … and the antlers of a 猎物 (BACKLOG 305c) */ HORNS = 14, lifted = new WeakMap<Num, number>();
/** So much higher a loss of HP comes up over one who has icons over the head (BACKLOG 273: it lay on them); settled as it comes up. */
export function overIcons(n: Num): number {
  if (!COUNTS.includes(n.kind) || dbg.noClear) return 0; let up = lifted.get(n);
  if (up === undefined) { const fx = (n.ref as { fx?: object } | null)?.fx; up = (fx && Object.values(fx).some(Boolean)) || (n.ref as { coat?: object } | null)?.coat ? (save.branch === 'venom' ? ICONS + 4 /* the flower */ : ICONS) : 0; if (save.branch === 'judge' && n.ref && countSins(n.ref as Mon)) { const e = n.ref as Mon; up = ICONS + 3 + (isElite(e) && statusOf(e) === 'armor' ? 11 : 0); } /* the locks, over an elite's shield too (BACKLOG 322) */ if (n.ref && isPrey(n.ref as Mon)) up += HORNS; lifted.set(n, up); }
  return up;
}

/** Where a number stands: its middle, its half width with what it keeps free, its size (logical px). */
export interface Stand { x: number; y: number; half: number; size: number }
export function standOf(n: Num): Stand {
  const L = numLookOf(n), times = timesOf(n) ? `×${n.n}` : chainTail(n), w = n.v.length * L.size * DIGIT, more = times.length * L.size * 0.75 * DIGIT, side = n.v.length >= LONG ? SIDE : 0;
  return { x: n.x + (L.dx ?? 0) + more / 2, y: n.y - n.z - 8 - numRise(n) - overIcons(n), half: (w + more) / 2 + side, size: L.size };
}
/** The two would be read as one: the same line, less than a digit between them. */
export const runsInto = (a: Stand, b: Stand, line: number): boolean => Math.abs(a.y - b.y) < line && Math.abs(a.x - b.x) - a.half - b.half < Math.min(a.size, b.size) * DIGIT;

/** Where to look for room, in this order (BACKLOG 272): up to `HIGH` steps up, then the same beside it, right and left. Ten hits of one moment make a block, not a tower. */
const HIGH = 2, COLUMNS = [0, 1, -1, 2, -2] as const, SLOTS = COLUMNS.flatMap((col) => Array.from({ length: HIGH + 1 }, (_, up) => ({ col, up })));

/** Px a number is drawn above its place, and beside it. */
export interface Shift { up: number; side: number }
/** How far each number was set as it came up, and how long it was then (a merged one grows and is looked at again). */
const set = new WeakMap<Num, Shift & { len: number }>();
/** Where each of `nums` is drawn. The older ones stay where they are, so nothing jumps about. */
export function numShifts(nums: readonly Num[] = W.nums): Map<Num, Shift> {
  const step = W.D.view.clear.num, line = step - 1.5, out = new Map<Num, Shift>(), there: Stand[] = []; if (dbg.noClear) return out; // (the usual stack over one head is 9 apart: already two lines)
  const at = (s: Stand, d: Shift): Stand => ({ ...s, x: s.x + d.side, y: s.y - d.up });
  for (const n of nums) {
    if (!COUNTS.includes(n.kind)) continue;
    const s = standOf(n), len = n.v.length + String(n.n ?? '').length + chainTail(n).length; let d = set.get(n);
    if (!d || d.len !== len || (n.src?.startsWith('tide.') /* those that add up in 瘟疫之潮 stay long, and the others about them grow (BACKLOG 305b) */ && there.some((o) => runsInto(at(s, d!), o, line)))) {
      const was = d ?? { up: 0, side: 0 }, wide = 2 * s.half + s.size * DIGIT + 4, clash = (q: Shift): number => there.filter((o) => runsInto(at(s, q), o, line)).length;
      let best: Shift = was, least = clash(was); // no room anywhere: where the fewest are
      for (const t of SLOTS) { if (!least) break; const q = { up: t.up * step, side: t.col * wide }, c = clash(q); if (c < least) { best = q; least = c; } }
      d = { up: best.up, side: best.side, len }; set.set(n, d);
    }
    if (n.t < OLD) there.push(at(s, d)); out.set(n, d);
  }
  return out;
}
