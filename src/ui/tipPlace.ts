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
  | { kind: 'fight'; view: Box; /** the lower edge of the boss's HP bar while one is up (BACKLOG 271): the box starts under it */ under?: number }
  | { kind: 'touch'; view: Box }
  | { kind: 'panel'; panel: Box };

export function tipPlace(at: TipAt, w: number, h: number, win: { w: number; h: number }): Box {
  const m = TIP_GAP;
  const fit = (x: number, y: number): Box => ({ x: Math.max(m, Math.min(win.w - w - m, x)), y: Math.max(m, Math.min(win.h - h - m, y)), w, h });
  if (at.kind === 'fight') return fit(at.view.x + at.view.w - w - m, Math.max(at.view.y, at.under ?? -Infinity) + m);
  if (at.kind === 'touch') return fit(at.view.x + (at.view.w - w) / 2, at.view.y + m);
  const p = at.panel, right = p.x + p.w + m, left = p.x - w - m;
  // neither side has room: the side with more (the box then overlaps the panel's edge a little)
  const useRight = right + w + m <= win.w || (left < m && win.w - p.x - p.w > p.x);
  return fit(useRight ? right : left, p.y);
}

/** How far (CSS px) a status's box on the HUD reaches out for the mouse (BACKLOG 271): some are 20 px high. */
export const HOT_PAD = 4;
/** The boxes the mouse is over a status in: each `HOT_PAD` px larger all round, two that would lie over each other meeting halfway. */
export function hotZones<T extends Box>(marks: readonly T[], pad = HOT_PAD): T[] {
  const out = marks.map((m) => ({ ...m, x: m.x - pad, y: m.y - pad, w: m.w + 2 * pad, h: m.h + 2 * pad }));
  for (let i = 0; i < out.length; i++) for (let j = i + 1; j < out.length; j++) {
    const a = out[i], b = out[j], ox = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x), oy = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
    if (ox <= 0 || oy <= 0) continue;
    if (ox <= oy) { const [l, r] = a.x + a.w / 2 <= b.x + b.w / 2 ? [a, b] : [b, a], at = (Math.max(l.x, r.x) + Math.min(l.x + l.w, r.x + r.w)) / 2; r.w = r.x + r.w - at; r.x = at; l.w = at - l.x; }
    else { const [u, d] = a.y + a.h / 2 <= b.y + b.h / 2 ? [a, b] : [b, a], at = (Math.max(u.y, d.y) + Math.min(u.y + u.h, d.y + d.h)) / 2; d.h = d.y + d.h - at; d.y = at; u.h = at - u.y; }
  }
  return out;
}

export const inBox = (r: Box, x: number, y: number): boolean => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
type Named = { id: string; who?: string };
export const same = (a: Named, b: Named): boolean => a.id === b.id && a.who === b.who;
/**
 * The status the mouse at (x, y) is on: the one `held` while the mouse stays where it was pointed at (or on where it is now), 'gone' when that
 * one is not drawn any more (nothing comes up in its place under a mouse at rest); else the one there, or null.
 */
export function hotAt<T extends Box & Named>(zones: readonly T[], held: { st: Named; r: Box } | null, x: number, y: number): T | 'gone' | null {
  const z = held && zones.find((s) => same(s, held.st));
  if (held && (inBox(held.r, x, y) || (z && inBox(z, x, y)))) return z ?? 'gone';
  return zones.find((s) => inBox(s, x, y)) ?? null;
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
