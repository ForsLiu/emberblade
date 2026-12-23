// Where the gamepad's focus goes on a menu (BACKLOG 175): from the box it is on, the nearest one that way. Boxes in the same
// row (or column) come first; how far off the line a box is counts double.
import type { Dir } from './swap';

export interface NavBox { x: number; y: number; w: number; h: number }
/** The index in `boxes` the focus moves to from `from`, or -1 when nothing lies that way. */
export function nextBox(from: NavBox, boxes: readonly NavBox[], dir: Dir): number {
  const flat = dir === 'left' || dir === 'right', s = dir === 'left' || dir === 'up' ? -1 : 1;
  // `a`: along the way asked for, `b`: across it
  const mid = (r: NavBox): [number, number] => (flat ? [r.x + r.w / 2, r.y + r.h / 2] : [r.y + r.h / 2, r.x + r.w / 2]);
  const side = (r: NavBox): [number, number] => (flat ? [r.y, r.y + r.h] : [r.x, r.x + r.w]), far = (r: NavBox): [number, number] => (flat ? [r.x, r.x + r.w] : [r.y, r.y + r.h]);
  const [fa, fb] = mid(from), [f0, f1] = side(from), [e0, e1] = far(from);
  let best = -1, least = Infinity;
  boxes.forEach((r, i) => {
    const [a, b] = mid(r), go = (a - fa) * s; if (go <= 1) return;
    const [r0, r1] = side(r), [n0, n1] = far(r), gap = Math.max(0, s > 0 ? n0 - e1 : e0 - n1);
    const off = Math.max(0, r0 - f1, f0 - r1); // 0 while they share part of the row
    const score = gap + off * 2 + (off > 0 ? 40 : 0) + Math.abs(b - fb) * 0.1 + go * 0.05;
    if (score < least) { least = score; best = i; }
  });
  return best;
}
