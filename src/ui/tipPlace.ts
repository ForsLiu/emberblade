// Where the skill info box goes (BACKLOG 80, docs/CLASS.md 技能栏): fixed places, never following the skill it is about
// and never moving to keep off the hero. Pure (no DOM) so it can be tested in Node; ui/skillTip.ts measures and calls it.

export type Box = { x: number; y: number; w: number; h: number };

/** Gap from the edges (CSS px). */
export const TIP_GAP = 6;

/**
 * - `fight`: a key of the skill bar or the skill card — the top right corner of the game view (right of the boss bar).
 * - `panel`: a skill name on a panel — right of the panel, top edges lined up; left of it when the right has no room
 *   (neither side: the roomier one).
 * - `touch`: a long press while paused — the top centre of the game view.
 * Always kept inside the window (`win`).
 */
export type TipAt =
  | { kind: 'fight'; view: Box }
  | { kind: 'touch'; view: Box }
  | { kind: 'panel'; panel: Box };

export function tipPlace(at: TipAt, w: number, h: number, win: { w: number; h: number }): Box {
  const m = TIP_GAP;
  const fit = (x: number, y: number): Box => ({ x: Math.max(m, Math.min(win.w - w - m, x)), y: Math.max(m, Math.min(win.h - h - m, y)), w, h });
  if (at.kind === 'fight') return fit(at.view.x + at.view.w - w - m, at.view.y + m);
  if (at.kind === 'touch') return fit(at.view.x + (at.view.w - w) / 2, at.view.y + m);
  const p = at.panel, right = p.x + p.w + m, left = p.x - w - m;
  // neither side has room: the side with more (the box then overlaps the panel's edge a little)
  const useRight = right + w + m <= win.w || (left < m && win.w - p.x - p.w > p.x);
  return fit(useRight ? right : left, p.y);
}

/**
 * On a phone's skill page (BACKLOG 183b): clear of the skill bar `bar` above all, then of the skill `item` it is about, the
 * first place that covers least of them: under the bar, along the bottom, along the top; left, right, middle.
 */
export function tipClear(bar: Box, item: Box, w: number, h: number, win: { w: number; h: number }): Box {
  const m = TIP_GAP, over = (a: Box, b: Box): number => Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));
  let best: Box | null = null, least = Infinity;
  for (const y of [bar.y + bar.h + m, win.h - h - m, m]) for (const x of [bar.x, win.w - w - m, (win.w - w) / 2]) {
    const b = { x: Math.max(m, Math.min(win.w - w - m, x)), y: Math.max(m, Math.min(win.h - h - m, y)), w, h }, bad = over(b, bar) * 20 + over(b, item);
    if (bad < least) { least = bad; best = b; }
  }
  return best!;
}
