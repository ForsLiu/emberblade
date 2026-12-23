// The touch joystick steps aside (SPEC M5 1d, docs/ART.md 界面·虚拟摇杆): while the circle it is drawn as lies over a
// boss, an elite or a boss's ground warning, it drops to data/view.json `padFade` opacity; once clear it comes back to
// full over `padBack` s. Where the finger can press does not change. Shapes are in buffer px: x along the room, y down
// the screen (a body stands from y − z − h to y − z; a ground warning lies at its row).
import { ROOM, ROOM_EDGE } from './consts';
import { game, W } from './state';
import { bossWarnings } from './echo';
import { lampNow } from './tide';
import { isElite } from './status';
import { choiceLit, spotOf } from './choice';

import type { Ellipse, Lane } from './zones';

export interface Rect { x0: number; y0: number; x1: number; y1: number }

/** Circle (x, y, r) and rectangle overlap. */
export function circleHits(c: { x: number; y: number; r: number }, b: Rect): boolean {
  const nx = Math.max(b.x0, Math.min(c.x, b.x1)), ny = Math.max(b.y0, Math.min(c.y, b.y1));
  return (c.x - nx) ** 2 + (c.y - ny) ** 2 < c.r * c.r;
}

const lane = (l: Lane): Rect => ({ x0: Math.min(l.x0, l.x1), x1: Math.max(l.x0, l.x1), y0: l.y - l.depth, y1: l.y + l.depth });
const oval = (z: Ellipse): Rect => ({ x0: z.x - z.rx, x1: z.x + z.rx, y0: z.y - z.ry, y1: z.y + z.ry });

/** How wide 天洞's light falls (render/choice.ts drawStarlight). */
export const BEAM = 30;
/** 天洞's light and the shadow's hand while they wait to be struck (BACKLOG 183b): what no key should hide. */
export function choiceRects(): Rect[] {
  const r = game.choice; if (!r || !choiceLit()) return [];
  const s = spotOf(r, 'star'), h = spotOf(r, 'hand');
  return [{ x0: s.x - BEAM / 2, x1: s.x + BEAM / 2, y0: 0, y1: s.y }, { x0: h.x - h.w / 2, x1: h.x + h.w / 2, y0: h.y - h.h, y1: h.y }];
}

/** What the joystick should not hide now: the bodies of living bosses and elites and of the 影子孩子, the light a lamp throws up, and the boxes round every boss ground warning. */
export function dangerRects(): Rect[] {
  const out: Rect[] = choiceRects(), L = lampNow(1); if (L) out.push({ x0: L.x - 15, x1: L.x + 15, y0: L.y - 90, y1: L.y }); // the light of 举灯的人 (BACKLOG 166)
  for (const e of W.ents) {
    if (e.dead || (e.kind !== 'boss' && !isElite(e) && e.prop?.kind !== 'shade')) continue; // the 影子孩子 comes out right under it (BACKLOG 163)
    out.push({ x0: e.x - e.w / 2, x1: e.x + e.w / 2, y0: e.y - e.z - e.h, y1: e.y - e.z });
    if (e.kind !== 'boss') continue;
    for (const w of bossWarnings(e)) if ('lane' in w) out.push(lane(w.lane));
    else if ('ring' in w) out.push(oval(w.ring));
    else if ('marks' in w) for (const m of w.marks) out.push(oval(m.z));
    else if ('pull' in w) out.push(lane(w.pull.box));
    else if ('floor' in w) {
      const [a, b] = w.floor.safe;
      out.push({ x0: ROOM_EDGE, x1: a, y0: ROOM.top, y1: ROOM.bot }, { x0: b, x1: ROOM.w - ROOM_EDGE, y0: ROOM.top, y1: ROOM.bot });
    }
  }
  return out;
}

/** The joystick's opacity after `dt` s of real time from `cur`: straight down to `padFade` while `under`, back up to 1 over `padBack` s otherwise. */
export function padAlpha(cur: number, under: boolean, dt: number): number {
  const V = W.D.view;
  if (under) return V.padFade;
  return Math.min(1, cur + (1 - V.padFade) / V.padBack * dt);
}
